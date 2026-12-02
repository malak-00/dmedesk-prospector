"""Merge every eligible duplicate pair, in Leads and in All providers.

Same rules as the Admin tab, run from the command line instead of the browser:

  Leads          every pending pair in identity_review_queue (what the Admin
                 "Leads" view lists; "Select all eligible" + "Merge selected").
  All providers  every pending pair in registry_match_candidates whose match is
                 one of AUTO_MERGE_KEYS (what "Merge all eligible..." merges).

Every merge goes through merge_identity_pair_if_safe (sql/035 + sql/036), which
in one transaction skips pairs an admin already decided and pairs whose groups
are owned by more than one agent, then calls resolve_identity_match. Nothing
else is written; ownership never changes. Merges cannot be undone from the app.

Dry run by default (read-only counts). Add --apply to merge.

  python scripts/merge_duplicates.py --admin "Caroline Richards"
  python scripts/merge_duplicates.py --admin "Caroline Richards" --apply
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from nppes_ingest.config import load_supabase_config  # noqa: E402
from nppes_ingest.supabase_rest import SupabaseClient, SupabaseError  # noqa: E402

# Must match worker/src/repos/adminRepo.js AUTO_MERGE_KEYS.
AUTO_MERGE_KEYS = ["name+state+phone", "name+state+official", "state+official+phone", "official+phone"]
REGISTRY_BATCH = 200
QUEUE_PAGE = 1000


def find_admin(client: SupabaseClient, name: str) -> dict:
    rows = client.select("app_users", columns="id, display_name, username, is_admin")
    wanted = name.strip().lower()
    matches = [r for r in rows if wanted in ((r.get("display_name") or "").lower(), (r.get("username") or "").lower())]
    if len(matches) != 1:
        raise SystemExit(f"Expected exactly one user named {name!r}, found {len(matches)}.")
    user = matches[0]
    if not user.get("is_admin"):
        raise SystemExit(f"{user['display_name']} is not an admin.")
    return user


def merge_pair(client: SupabaseClient, admin_id: str, left: str, right: str, tier, keys: str | None, reason: str) -> tuple[str, str]:
    try:
        result = client.rpc(
            "merge_identity_pair_if_safe",
            {
                "p_left_npi": left,
                "p_right_npi": right,
                "p_decided_by": admin_id,
                "p_reason": reason,
                "p_tier": tier if isinstance(tier, int) else None,
                "p_matched_keys": keys or None,
            },
        )
    except SupabaseError as err:
        message = str(err)
        if "already been decided" in message:
            return "skipped", "Already decided."
        return "failed", message
    if isinstance(result, dict) and result.get("skipped"):
        return "skipped", result.get("reason") or "Not eligible."
    return "merged", ""


def read_leads_queue(client: SupabaseClient) -> list[dict]:
    rows: list[dict] = []
    offset = 0
    while True:
        page = client._request(  # noqa: SLF001 - need Range-free paging via limit/offset
            "GET",
            "identity_review_queue",
            params={
                "select": "tier,matched_keys,left_npi,right_npi,source",
                "order": "tier,left_npi,right_npi",
                "limit": str(QUEUE_PAGE),
                "offset": str(offset),
            },
        ) or []
        rows.extend(page)
        if len(page) < QUEUE_PAGE:
            return rows
        offset += QUEUE_PAGE


def run_leads(client: SupabaseClient, admin_id: str, apply: bool, log) -> dict:
    pairs = read_leads_queue(client)
    by_tier: dict = {}
    for p in pairs:
        by_tier[p.get("tier")] = by_tier.get(p.get("tier"), 0) + 1
    log(f"Leads: {len(pairs):,} pending pairs in the review queue (by tier: {by_tier}).")
    counts = {"pending": len(pairs), "merged": 0, "skipped": 0, "failed": 0}
    if not apply:
        return counts

    seen = set()
    for i, p in enumerate(sorted(pairs, key=lambda r: (r["left_npi"], r["right_npi"])), 1):
        left, right = sorted([str(p["left_npi"]), str(p["right_npi"])])
        if (left, right) in seen or left == right:
            continue
        seen.add((left, right))
        status, why = merge_pair(
            client, admin_id, left, right, p.get("tier"), p.get("matched_keys"),
            "Bulk merge of eligible lead match (script); no other agent owns anything in either group.",
        )
        counts[status] += 1
        if status == "failed":
            log(f"  FAILED {left}/{right}: {why}")
        if i % 50 == 0:
            log(f"  leads: {i:,}/{len(pairs):,} done, {counts['merged']:,} merged, {counts['skipped']:,} held back")
    log(f"Leads done: {counts['merged']:,} merged, {counts['skipped']:,} held back, {counts['failed']:,} failed.")
    return counts


def run_registry(client: SupabaseClient, admin_id: str, apply: bool, log) -> dict:
    preview = client.rpc("registry_merge_preview", {"p_keys": AUTO_MERGE_KEYS}) or {}
    log(
        f"All providers: {int(preview.get('total') or 0):,} pending matching pairs, "
        f"{int(preview.get('mergeable') or 0):,} mergeable, {int(preview.get('blocked') or 0):,} blocked (different owners)."
    )
    counts = {"preview": preview, "merged": 0, "skipped": 0, "failed": 0}
    if not apply:
        return counts

    after_left = after_right = None
    batches = 0
    while True:
        rows = client.rpc(
            "registry_merge_next_batch",
            {"p_keys": AUTO_MERGE_KEYS, "p_after_left": after_left, "p_after_right": after_right, "p_limit": REGISTRY_BATCH},
        ) or []
        for row in rows:
            status, why = merge_pair(
                client, admin_id, row["left_npi"], row["right_npi"], row.get("tier"), row.get("matched_keys"),
                f"Automatic merge of eligible registry match ({row.get('matched_keys')}) (script); "
                "no other agent owns anything in either group.",
            )
            counts[status] += 1
            if status == "failed":
                log(f"  FAILED {row['left_npi']}/{row['right_npi']}: {why}")
        batches += 1
        log(f"  providers: batch {batches}, {counts['merged']:,} merged, {counts['skipped']:,} held back, {counts['failed']:,} failed")
        if len(rows) < REGISTRY_BATCH:
            break
        after_left, after_right = rows[-1]["left_npi"], rows[-1]["right_npi"]
    log(f"All providers done: {counts['merged']:,} merged, {counts['skipped']:,} held back, {counts['failed']:,} failed.")
    return counts


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--admin", required=True, help="Display name or username of the admin the merges are recorded under")
    parser.add_argument("--apply", action="store_true", help="Actually merge (default is a read-only dry run)")
    parser.add_argument("--only", choices=["leads", "providers"], help="Run just one scope")
    parser.add_argument("--env-file", type=Path, help="dotenv file with SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY")
    args = parser.parse_args(argv)

    def log(msg: str) -> None:
        print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)

    client = SupabaseClient(load_supabase_config(args.env_file), timeout=120)
    admin = find_admin(client, args.admin)
    log(f"{'APPLY' if args.apply else 'DRY RUN'}: merges recorded under {admin['display_name']}.")

    if args.only in (None, "leads"):
        run_leads(client, admin["id"], args.apply, log)
    if args.only in (None, "providers"):
        run_registry(client, admin["id"], args.apply, log)
    if not args.apply:
        log("Dry run only; nothing was changed. Re-run with --apply to merge.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
