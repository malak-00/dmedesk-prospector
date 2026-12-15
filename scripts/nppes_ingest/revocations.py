"""Load CMS's "Revoked Medicare Providers and Suppliers" list.

    python -m nppes_ingest.revocations --dry-run
    python -m nppes_ingest.revocations --apply --no-alerts   (the first time)
    python -m nppes_ingest.revocations --apply

Pages the free, keyless CMS data API into `medicare_revocation_staging` under
one `refresh_runs` row, then -- with --apply -- calls
`apply_medicare_revocations` (sql/063_medicare_revocations.sql), which makes
`medicare_revocations` match the list, records every change, and raises a
review alert for each claimed lead that is newly on it. The first load never
raises alerts.

The list replaces the previous one, so a supplier CMS drops is treated as
reinstated. That makes a cut-off download dangerous: the run stops unless the
number of rows read matches what CMS reports, and the database refuses a list
under 90% of the size of the current one.
"""

from __future__ import annotations

import argparse
import json
import re
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable

from .config import ConfigError, load_supabase_config
from .medicare import DEFAULT_BATCH_SIZE, DEFAULT_PAGE_SIZE, FetchJson, discover_latest_dataset, fetch_rows, fetch_total_rows, http_fetch_json
from .supabase_rest import SupabaseClient
from .validate import is_valid_npi

DATASET_TITLE = "Revoked Medicare Providers and Suppliers"
DEFAULT_DATASET_ID = "a6496a7d-4e19-479a-a9ad-d4c0a49e07c3"
REFRESH_RUNS_TABLE = "refresh_runs"
STAGING_TABLE = "medicare_revocation_staging"
RUN_TYPE = "medicare-revocations"

ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}")


def parse_date(value: Any) -> str | None:
    """A CMS date as YYYY-MM-DD, or None when it is blank or not a date."""
    text = str(value or "").strip()
    if not ISO_DATE.match(text):
        return None
    try:
        return date.fromisoformat(text[:10]).isoformat()
    except ValueError:
        return None


def _text(value: Any) -> str | None:
    return " ".join(str(value or "").split()) or None


def to_row(raw: dict[str, Any]) -> dict[str, Any]:
    return {
        "npi": str(raw.get("NPI") or "").strip(),
        "enrollment_id": _text(raw.get("ENRLMT_ID")),
        "provider_type": _text(raw.get("PROVIDER_TYPE_DESC")),
        "reason": _text(raw.get("REVOCATION_RSN")),
        "revoked_on": parse_date(raw.get("REVOCATION_EFCTV_DT")),
        "bar_expires_on": parse_date(raw.get("REENROLLMENT_BAR_EXPRTN_DT")),
        "state": _text(raw.get("STATE_CD")),
    }


def _recency(row: dict[str, Any]) -> tuple[str, str, str]:
    """Orders one NPI's revocations; the highest is the one kept."""
    return (row["revoked_on"] or "", row["bar_expires_on"] or "", row["enrollment_id"] or "")


@dataclass
class RevocationOptions:
    output_dir: Path
    dataset_id: str | None = None
    page_size: int = DEFAULT_PAGE_SIZE
    batch_size: int = DEFAULT_BATCH_SIZE
    dry_run: bool = False
    apply: bool = False
    alerts: bool = True
    label: str | None = None


@dataclass
class RevocationResult:
    dataset_id: str
    dataset_label: str
    source_rows: int = 0
    providers: int = 0
    staged_rows: int = 0
    rejected: dict[str, int] = field(default_factory=dict)
    refresh_run_id: str | None = None
    applied: dict[str, Any] | None = None
    manifest_path: Path | None = None


def run_revocation_refresh(
    options: RevocationOptions,
    client: Any,
    *,
    fetch_json: FetchJson = http_fetch_json,
    log: Callable[[str], None] = print,
) -> RevocationResult:
    if client is None and not options.dry_run:
        raise ValueError("A Supabase client is required unless --dry-run is set")
    if options.apply and options.dry_run:
        raise ValueError("--apply can't be combined with --dry-run")

    dataset_id = label = options.dataset_id or ""
    if not dataset_id:
        found = discover_latest_dataset(fetch_json, DATASET_TITLE)
        if found:
            dataset_id, label = found
            log(f"Newest revoked-supplier list in the CMS catalog: {label} ({dataset_id})")
        else:
            dataset_id, label = DEFAULT_DATASET_ID, f"default ({DEFAULT_DATASET_ID})"
            log("Couldn't find the list in the CMS catalog; using the last known version")

    result = RevocationResult(dataset_id=dataset_id, dataset_label=label)
    run_id: str | None = None
    metadata: dict[str, Any] = {"run_type": RUN_TYPE, "dataset_id": dataset_id, "dataset_label": label}

    try:
        expected = fetch_total_rows(fetch_json, dataset_id)
        log(f"Reading dataset {dataset_id}" + (f" ({expected:,} rows reported)" if expected is not None else ""))

        # The whole list is small (~8,600 rows), so it is read and checked
        # before anything is written.
        latest: dict[str, dict[str, Any]] = {}
        for raw in fetch_rows(fetch_json, dataset_id, options.page_size):
            result.source_rows += 1
            row = to_row(raw)
            if not is_valid_npi(row["npi"]):
                result.rejected["bad_npi"] = result.rejected.get("bad_npi", 0) + 1
                continue
            held = latest.get(row["npi"])
            if held is not None:
                result.rejected["older_revocation_of_same_npi"] = result.rejected.get("older_revocation_of_same_npi", 0) + 1
            if held is None or _recency(row) > _recency(held):
                latest[row["npi"]] = row
        result.providers = len(latest)

        if expected is not None and result.source_rows < expected:
            raise RuntimeError(f"CMS API returned {result.source_rows:,} rows but reports {expected:,}; refusing a partial list")
        if not latest:
            raise RuntimeError("No valid rows were returned by the CMS API")

        if options.dry_run:
            log(f"Dry run: {len(latest):,} revoked providers ({result.source_rows:,} rows read, not kept: {result.rejected or 'none'}). Nothing written.")
            result.manifest_path = _write_manifest(options, result, "dry-run")
            return result

        created = client.insert(REFRESH_RUNS_TABLE, [{
            "source": "medicare",
            "source_version": label or dataset_id,
            "status": "staged",
            "row_count": 0,
            "metadata": {**metadata, "staging_state": "uploading"},
        }], returning=True)
        if not created or "id" not in created[0]:
            raise RuntimeError("Creating the refresh_runs row returned no id")
        run_id = result.refresh_run_id = str(created[0]["id"])
        log(f"Created refresh run {run_id}")

        rows = [dict(latest[npi], refresh_run_id=run_id) for npi in sorted(latest)]
        for start in range(0, len(rows), options.batch_size):
            batch = rows[start:start + options.batch_size]
            # Each NPI is staged once; a conflict is a retried batch.
            client.insert(STAGING_TABLE, batch, ignore_duplicates_on="refresh_run_id,npi")
            result.staged_rows += len(batch)

        client.update(REFRESH_RUNS_TABLE, {"id": f"eq.{run_id}"}, {
            "row_count": result.staged_rows,
            "metadata": {**metadata, "staging_state": "complete", "source_rows": result.source_rows,
                         "staged_rows": result.staged_rows, "expected_rows": expected, "rejected": result.rejected},
        })
        log(f"Staged {result.staged_rows:,} revoked providers under refresh run {run_id}")
    except Exception as err:
        if run_id is not None:
            log(f"Staging failed ({err}); rolling back run {run_id}")
            # Marked failed first, so a failed delete can't leave a run that looks applyable.
            try:
                client.update(REFRESH_RUNS_TABLE, {"id": f"eq.{run_id}"}, {
                    "status": "failed", "metadata": {**metadata, "staging_state": "failed", "failure_reason": str(err)},
                })
            except Exception as cleanup_err:  # pragma: no cover - best effort
                log(f"Could not mark run {run_id} failed: {cleanup_err}")
            try:
                client.delete(STAGING_TABLE, {"refresh_run_id": f"eq.{run_id}"})
            except Exception as cleanup_err:  # pragma: no cover - best effort
                log(f"Could not delete the staged rows of run {run_id}: {cleanup_err}")
        result.manifest_path = _write_manifest(options, result, "failed", str(err))
        raise

    if options.apply:
        try:
            result.applied = apply_run(client, run_id, alerts=options.alerts)
        except Exception as err:
            log(
                f"Staged run {run_id} could not be applied ({err}). Once the cause is dealt with, retry with "
                f"--apply-run {run_id}, or close the run out with --abort-run {run_id} --reason \"...\"."
            )
            result.manifest_path = _write_manifest(options, result, "staged", str(err))
            raise
        log(f"Applied: {result.applied}")
    result.manifest_path = _write_manifest(options, result, "applied" if options.apply else "staged")
    return result


def apply_run(client: Any, run_id: str, *, alerts: bool = True) -> Any:
    return client.rpc("apply_medicare_revocations", {"p_run_id": run_id, "p_alerts": alerts})


def abort_run(client: Any, run_id: str, reason: str) -> Any:
    """Mark a staged run failed (sql/016), then drop the rows it staged."""
    closed = client.rpc("abort_medicare_refresh", {"p_run_id": run_id, "p_reason": reason})
    client.delete(STAGING_TABLE, {"refresh_run_id": f"eq.{run_id}"})
    return closed


def _write_manifest(options: RevocationOptions, result: RevocationResult, status: str, error: str | None = None) -> Path:
    stem = options.label or f"revocations-{datetime.now(timezone.utc).strftime('%Y%m%d')}"
    path = options.output_dir / f"{stem}.manifest.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "status": status, "error": error, "dataset_id": result.dataset_id, "dataset_label": result.dataset_label,
        "source_rows": result.source_rows, "providers": result.providers, "staged_rows": result.staged_rows,
        "rejected": result.rejected, "refresh_run_id": result.refresh_run_id, "applied": result.applied,
        "finished_at": datetime.now(timezone.utc).isoformat(),
    }
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m nppes_ingest.revocations", description=__doc__.split("\n\n")[0])
    parser.add_argument("--dataset-id", help="Pin a CMS dataset version UUID instead of discovering the newest")
    parser.add_argument("--apply", action="store_true", help="Make medicare_revocations match the staged list")
    parser.add_argument("--no-alerts", action="store_true", help="Apply without raising review alerts on claimed leads")
    parser.add_argument("--apply-run", help="Apply an already staged run (by UUID) -- no download")
    parser.add_argument("--abort-run", help="Close out a staged run (by UUID) that can't be applied; needs --reason")
    parser.add_argument("--reason", help="Required reason for --abort-run")
    parser.add_argument("--dry-run", action="store_true", help="Read and validate only; write nothing (needs no credentials)")
    parser.add_argument("--page-size", type=int, default=DEFAULT_PAGE_SIZE)
    parser.add_argument("--batch-size", type=int, default=DEFAULT_BATCH_SIZE)
    parser.add_argument("--label", help="Names the manifest file")
    parser.add_argument("--output-dir", type=Path, default=Path("scripts/out"))
    parser.add_argument("--env-file", type=Path)
    args = parser.parse_args(argv)

    problem = None
    if args.apply and args.dry_run:
        problem = "--apply can't be combined with --dry-run"
    elif args.apply_run and args.abort_run:
        problem = "choose only one run command"
    elif args.abort_run and not args.reason:
        problem = "--abort-run requires --reason"
    elif args.no_alerts and not (args.apply or args.apply_run):
        problem = "--no-alerts only means something with --apply or --apply-run"
    if problem:
        print(f"error: {problem}", flush=True)
        return 2

    try:
        client = None if args.dry_run else SupabaseClient(load_supabase_config(args.env_file))
        if args.apply_run:
            print(apply_run(client, args.apply_run, alerts=not args.no_alerts), flush=True)
        elif args.abort_run:
            print(abort_run(client, args.abort_run, args.reason), flush=True)
        else:
            run_revocation_refresh(RevocationOptions(
                output_dir=args.output_dir, dataset_id=args.dataset_id, page_size=args.page_size,
                batch_size=args.batch_size, dry_run=args.dry_run, apply=args.apply, alerts=not args.no_alerts,
                label=args.label,
            ), client)
    except (ConfigError, RuntimeError, ValueError) as err:
        print(f"error: {err}", flush=True)
        return 1
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
