"""Apply a staged refresh run to npi_records, in batches.

The work itself happens in SQL (sql/007_nppes_refresh_lifecycle.sql):
`apply_nppes_refresh_batch` applies one short transaction's worth of staged
rows and marks them applied, and `finish_nppes_apply` marks the run applied
once nothing is left. This module only drives that loop and reports progress,
so an interrupted apply can simply be run again and continues where it
stopped.

Once npi_records is up to date, `apply_provider_changes_to_leads`
(sql/015_provider_change_alerts.sql) does the second half: it refreshes the
provider-owned snapshot on claimed leads and raises a review alert for each
lead whose provider changed in a way its rep needs to know about. It is
batched and resumable in the same way. A release that has not had sql/015
installed yet still applies -- the sync is reported as skipped. It can be run
later on its own (`--sync-run <id>`, or `--apply-run <id>` on a run that is
already applied), because it works from provider_field_history rather than
the staging rows.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable

DEFAULT_APPLY_BATCH_SIZE = 500
DEFAULT_LEAD_SYNC_BATCH_SIZE = 500
COUNTERS = ("processed", "inserted", "updated", "unchanged", "skipped", "changed_fields")
LEAD_SYNC_COUNTERS = ("processed", "leads_updated", "alerts")


@dataclass
class ApplyResult:
    run_id: str
    batches: int = 0
    totals: dict[str, int] = field(default_factory=lambda: {key: 0 for key in COUNTERS})
    finish: dict[str, Any] | None = None
    lead_sync: dict[str, int] | None = None  # None when sql/015 isn't installed
    already_applied: bool = False  # the run had already been applied before this call


def _is_missing_function(err: Exception) -> bool:
    """PostgREST answers PGRST202 for a function it can't find; Postgres 42883."""
    message = str(err)
    return "PGRST202" in message or "42883" in message or "Could not find the function" in message


def run_lead_sync(
    client: Any,
    run_id: str,
    *,
    batch_size: int = DEFAULT_LEAD_SYNC_BATCH_SIZE,
    log: Callable[[str], None] = print,
    restart: bool = False,
) -> dict[str, int] | None:
    """Refresh claimed leads from the applied release and raise change alerts.

    The sync resumes from a cursor on the run, so a second call over a run
    that already finished has nothing below the cursor and does nothing.
    `restart` clears the cursor first, which is safe: the snapshot copy is
    idempotent and an alert for one lead in one run can only exist once.

    Returns the totals, or None when sql/015 has not been installed.
    """
    if restart:
        try:
            cleared = client.rpc("reset_lead_sync", {"p_run_id": run_id})
            if isinstance(cleared, dict) and cleared.get("cleared_cursor"):
                log(f"Starting again from the beginning (was stopped at NPI {cleared['cleared_cursor']}).")
        except Exception as err:
            if _is_missing_function(err):
                raise RuntimeError(
                    "--restart needs sql/017_lead_sync_restart.sql. Run it, then try again."
                ) from err
            raise

    totals = {key: 0 for key in LEAD_SYNC_COUNTERS}
    batches = 0
    while True:
        try:
            batch = client.rpc("apply_provider_changes_to_leads", {"p_run_id": run_id, "p_batch_size": batch_size})
        except Exception as err:
            if batches == 0 and _is_missing_function(err):
                log(
                    "Skipping the claimed-lead sync: apply_provider_changes_to_leads isn't installed. "
                    "Run sql/015_provider_change_alerts.sql, then re-run this command with "
                    f"--apply-run {run_id} to pick it up."
                )
                return None
            raise
        if not isinstance(batch, dict):
            raise RuntimeError(f"Unexpected lead sync response: {batch!r}")
        batches += 1
        for key in LEAD_SYNC_COUNTERS:
            totals[key] += int(batch.get(key) or 0)
        if batch.get("done"):
            break
        log(
            f"  lead sync batch {batches}: {int(batch.get('processed') or 0):,} NPIs, "
            f"{int(batch.get('alerts') or 0):,} alerts -- {int(batch.get('remaining') or 0):,} remaining"
        )

    if totals["processed"] == 0:
        # Either nobody holds a lead for anything this release touched, or
        # this run has been synced before -- the cursor can't tell them apart,
        # so say both rather than implying there was nothing to do.
        log(
            "Nothing to sync for this run: no claimed lead is affected, or it has been synced already. "
            f"To run it again from the start: --sync-run {run_id} --restart"
        )
        return totals

    log(
        f"Claimed leads: {totals['leads_updated']:,} refreshed from the release, "
        f"{totals['alerts']:,} change alert(s) raised for their owners"
    )
    return totals


def _already_applied(err: Exception) -> bool:
    """sql/007 refuses a run it has already finished applying."""
    return "must be a staged, complete NPPES run to apply" in str(err)


def run_apply(
    client: Any,
    run_id: str,
    *,
    batch_size: int = DEFAULT_APPLY_BATCH_SIZE,
    log: Callable[[str], None] = print,
    max_batches: int | None = None,
    sync_leads: bool = True,
) -> ApplyResult:
    """Apply every remaining staged row of `run_id`, then finish the run."""
    if batch_size < 1:
        raise ValueError("batch size must be at least 1")

    result = ApplyResult(run_id=run_id)
    current_batch_size = batch_size
    while True:
        if max_batches is not None and result.batches >= max_batches:
            raise RuntimeError(f"Stopped after {max_batches} batches with rows still remaining")
        try:
            batch = client.rpc("apply_nppes_refresh_batch", {"p_run_id": run_id, "p_batch_size": current_batch_size})
        except Exception as err:
            # Re-running a finished apply is how an operator asks for the lead
            # sync a release never got -- that step was added after the first
            # release was applied -- so it lands there instead of failing.
            if result.batches == 0 and _already_applied(err):
                log(f"Run {run_id} is already applied; bringing claimed leads up to date instead.")
                result.already_applied = True
                if sync_leads:
                    result.lead_sync = run_lead_sync(client, run_id, batch_size=batch_size, log=log)
                return result
            err_msg = str(err).lower()
            if ("statement timeout" in err_msg or "57014" in err_msg) and current_batch_size > 50:
                new_size = max(current_batch_size // 2, 50)
                log(f"  statement timeout with batch size {current_batch_size}; reducing to {new_size} and retrying...")
                current_batch_size = new_size
                continue
            raise
        if not isinstance(batch, dict):
            raise RuntimeError(f"Unexpected apply response: {batch!r}")
        result.batches += 1
        for key in COUNTERS:
            result.totals[key] += int(batch.get(key) or 0)
        remaining = int(batch.get("remaining") or 0)
        log(
            f"  batch {result.batches}: {int(batch.get('processed') or 0):,} rows "
            f"(+{int(batch.get('inserted') or 0):,} new, {int(batch.get('updated') or 0):,} updated, "
            f"{int(batch.get('changed_fields') or 0):,} field changes) -- {remaining:,} remaining"
        )
        if remaining == 0:
            break

    result.finish = client.rpc("finish_nppes_apply", {"p_run_id": run_id})
    totals = result.totals
    log(
        f"Applied run {run_id}: {totals['inserted']:,} new providers, {totals['updated']:,} updated, "
        f"{totals['unchanged']:,} unchanged, {totals['skipped']:,} skipped, "
        f"{totals['changed_fields']:,} field changes recorded in provider_field_history"
    )

    if sync_leads:
        result.lead_sync = run_lead_sync(client, run_id, log=log)
    restore_merged_groups(client, log=log)
    clear_applied_staging(client, log=log)
    return result


def restore_merged_groups(client: Any, *, log: Callable[[str], None] = print) -> dict[str, Any] | None:
    """Re-join providers an admin already merged that this release brought back without their group (sql/062).

    Never changes who owns a lead. Never fails the apply: a database without sql/062, or an error, is
    reported and skipped.
    """
    try:
        restored = client.rpc("restore_merged_groups", {"p_dry_run": False})
    except Exception as err:
        if _is_missing_function(err):
            log("Earlier merges were not checked: run sql/062_restore_merged_groups.sql to keep merged providers together.")
        else:
            log(f"Could not restore earlier merges (the apply itself is done): {err}")
        return None
    if isinstance(restored, dict):
        log(
            f"Earlier merges: {int(restored.get('joined') or 0):,} pairs re-joined, "
            f"{len(restored.get('skipped') or []):,} left for manual review."
        )
        return restored
    return None


def clear_applied_staging(client: Any, *, log: Callable[[str], None] = print) -> dict[str, Any] | None:
    """Free the staging rows of applied runs (sql/060); an applied run never reads them again.

    Left out of the database, they kept the project hundreds of MB over its size limit.
    Never fails the apply: a database without sql/060, or an error, is reported and skipped.
    """
    try:
        cleared = client.rpc("clear_applied_nppes_staging", {})
    except Exception as err:
        if _is_missing_function(err):
            log("Staging rows were left in place: run sql/060_clear_applied_staging.sql to free that space.")
        else:
            log(f"Could not clear applied staging rows (the apply itself is done): {err}")
        return None
    if isinstance(cleared, dict):
        log(f"Freed staging: {int(cleared.get('removed') or 0):,} rows of applied runs removed ({cleared.get('mode')}).")
        return cleared
    return None
