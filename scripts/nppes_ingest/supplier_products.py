"""Load what each of our suppliers bills Medicare for (CGM, orthotics & prosthetics, lymphedema).

    python -m nppes_ingest.supplier_products --dry-run
    python -m nppes_ingest.supplier_products            (stages only)
    python -m nppes_ingest.supplier_products --apply

Pages CMS's free, keyless "DME, Devices & Supplies - by Supplier and Service"
file (one row per supplier and HCPCS code, a new one each year), adds up the
payments per product, keeps the suppliers in `npi_records`, stages them under
one `refresh_runs` row, then -- with --apply -- calls `apply_supplier_products`
(sql/070_supplier_products.sql), which makes `supplier_products` match.

The products and their codes are the ones the opened lead card uses
(VERTICALS in worker/src/lib/productMix.js). scripts/tests/product_codes.json
is checked against both, so they can't drift apart unnoticed.

CMS answers "too many requests" when read quickly, so pages are read one at a
time and a refusal of that kind is waited out. The run stops when the rows read
are not exactly the number CMS reports, or when a row comes twice.
"""

from __future__ import annotations

import argparse
import json
import re
import time
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterable

from .config import ConfigError, load_supabase_config
from .medicare import API_URL, DEFAULT_BATCH_SIZE, DEFAULT_PAGE_SIZE, FetchJson, discover_latest_dataset, fetch_total_rows, http_fetch_json, parse_number
from .supabase_rest import SupabaseClient
from .validate import is_valid_npi

DATASET_TITLE = "Medicare Durable Medical Equipment, Devices & Supplies - by Supplier and Service"
REFRESH_RUNS_TABLE = "refresh_runs"
STAGING_TABLE = "supplier_products_staging"
RUN_TYPE = "supplier-products"
# Only these columns are asked for: a tenth of the size, and much faster.
COLUMNS = ("Suplr_NPI", "HCPCS_Cd", "Suplr_Rentl_Ind", "Tot_Suplr_Srvcs", "Avg_Suplr_Mdcr_Pymt_Amt")
LOOKUP_SIZE = 150
WAITS = (15, 30, 60, 120)

CODE = re.compile(r"^([A-Z])(\d{4})$")
CGM_CODES = frozenset({"A4238", "A4239", "E2102", "E2103", "A9276", "A9277", "A9278", "K0553", "K0554"})


def product_of(hcpcs: Any) -> str | None:
    """'cgm', 'ort', 'lymph' or None. Keep in step with VERTICALS in worker/src/lib/productMix.js."""
    code = str(hcpcs or "").strip().upper()
    match = CODE.match(code)
    if not match:
        return None
    letter, number = match.group(1), int(match.group(2))
    if letter == "L":
        return "ort"
    if code in CGM_CODES:
        return "cgm"
    if letter == "E" and (650 <= number <= 652 or 655 <= number <= 673):
        return "lymph"
    if letter == "A" and 6530 <= number <= 6549:
        return "lymph"
    return None


def patient(fetch_json: FetchJson, log: Callable[[str], None], sleep: Callable[[float], None] = time.sleep) -> FetchJson:
    """The same fetch, waiting out "too many requests" (HTTP 429). Any other refusal stops the run."""
    def fetch(url: str) -> Any:
        for wait in WAITS:
            try:
                return fetch_json(url)
            except RuntimeError as err:
                if "HTTP 429" not in str(err):
                    raise
                log(f"  CMS asked us to slow down; waiting {wait} seconds")
                sleep(wait)
        return fetch_json(url)
    return fetch


@dataclass
class ProductOptions:
    output_dir: Path
    dataset_id: str | None = None
    data_year: int | None = None
    page_size: int = DEFAULT_PAGE_SIZE
    batch_size: int = DEFAULT_BATCH_SIZE
    dry_run: bool = False
    apply: bool = False


@dataclass
class ProductResult:
    dataset_id: str = ""
    dataset_label: str = ""
    data_year: int = 0
    source_rows: int = 0
    suppliers_in_file: int = 0
    suppliers_kept: int = 0
    by_product: dict[str, int] = field(default_factory=dict)
    rejected: dict[str, int] = field(default_factory=dict)
    staged_rows: int = 0
    refresh_run_id: str | None = None
    applied: Any = None
    manifest_path: Path | None = None


def _dataset(options: ProductOptions, fetch_json: FetchJson) -> tuple[str, str, int]:
    if options.dataset_id:
        if not options.data_year:
            raise ValueError("--dataset-id needs --data-year: the rows don't say which year they are")
        return options.dataset_id, options.dataset_id, options.data_year
    found = discover_latest_dataset(fetch_json, DATASET_TITLE)
    if not found:
        raise RuntimeError("Couldn't find the file in the CMS catalog; pass --dataset-id and --data-year to pin one")
    # Titled "<title> : 2024-01-01": the year the services were in.
    year = re.search(r" : (20\d{2})-\d{2}-\d{2}", found[1])
    if not (year or options.data_year):
        raise RuntimeError(f"Couldn't tell the year of {found[1]!r}; pass --data-year")
    return found[0], found[1], options.data_year or int(year.group(1))


def read_payments(fetch_json: FetchJson, dataset_id: str, page_size: int, result: ProductResult) -> dict[str, dict[str, float]]:
    """npi -> {product: payment, "": all payments}. Refuses a cut-off or shuffled read."""
    expected = fetch_total_rows(fetch_json, dataset_id)
    if expected is None:
        raise RuntimeError("CMS didn't report how many rows the file has, so a cut-off read couldn't be noticed")
    payments: dict[str, dict[str, float]] = {}
    seen: set[tuple[str, str, str]] = set()
    offset = 0
    while True:
        page = fetch_json(f"{API_URL.format(dataset_id=dataset_id)}?size={page_size}&offset={offset}&column={','.join(COLUMNS)}")
        if not isinstance(page, list):
            raise RuntimeError(f"Unexpected CMS API response at offset {offset}")
        if page and any(name not in page[0] for name in COLUMNS):
            raise RuntimeError(f"The CMS file no longer has the expected columns: {sorted(page[0])}")
        for raw in page:
            result.source_rows += 1
            npi, code = str(raw["Suplr_NPI"] or "").strip(), str(raw["HCPCS_Cd"] or "").strip().upper()
            key = (npi, code, str(raw["Suplr_Rentl_Ind"] or ""))
            if key in seen:
                raise RuntimeError(f"CMS sent {key} twice, so pages overlapped and others may be missing; run it again")
            seen.add(key)
            if not is_valid_npi(npi):
                result.rejected["bad_npi"] = result.rejected.get("bad_npi", 0) + 1
                continue
            services, average = parse_number(raw["Tot_Suplr_Srvcs"]), parse_number(raw["Avg_Suplr_Mdcr_Pymt_Amt"])
            if services is None or average is None:
                result.rejected["no_amount"] = result.rejected.get("no_amount", 0) + 1
            paid = max(0.0, (services or 0.0) * (average or 0.0))
            mine = payments.setdefault(npi, {"": 0.0})
            mine[""] += paid
            product = product_of(code)
            if product:
                mine[product] = mine.get(product, 0.0) + paid
        if len(page) < page_size:
            break
        offset += len(page)
    if result.source_rows != expected:
        raise RuntimeError(f"CMS API returned {result.source_rows:,} rows but reports {expected:,}; refusing a partial file")
    return payments


def held_npis(client: Any, npis: Iterable[str]) -> set[str]:
    ordered, held = sorted(npis), set()
    for start in range(0, len(ordered), LOOKUP_SIZE):
        chunk = ordered[start:start + LOOKUP_SIZE]
        held.update(str(row["npi"]) for row in client.select("npi_records", columns="npi", filters={"npi": f"in.({','.join(chunk)})"}))
    return held


def run_product_refresh(
    options: ProductOptions, client: Any, *,
    fetch_json: FetchJson = http_fetch_json, log: Callable[[str], None] = print, sleep: Callable[[float], None] = time.sleep,
) -> ProductResult:
    if options.apply and options.dry_run:
        raise ValueError("--apply can't be combined with --dry-run")
    fetch = patient(fetch_json, log, sleep)
    result = ProductResult()
    run_id: str | None = None
    metadata: dict[str, Any] = {}
    try:
        result.dataset_id, result.dataset_label, result.data_year = _dataset(options, fetch)
        log(f"Reading {result.dataset_label} ({result.dataset_id}), {result.data_year} data")
        payments = read_payments(fetch, result.dataset_id, options.page_size, result)
        result.suppliers_in_file = len(payments)
        selling = {npi for npi, paid in payments.items() if len(paid) > 1}
        kept = held_npis(client, selling)
        result.suppliers_kept = len(kept)
        rows = [
            {"npi": npi, "product": product, "payment": round(paid, 2), "data_year": result.data_year,
             "share": round(min(1.0, paid / payments[npi][""]), 4) if payments[npi][""] > 0 else 0}
            for npi in sorted(kept) for product, paid in sorted(payments[npi].items()) if product
        ]
        result.by_product = dict(sorted(Counter(row["product"] for row in rows).items()))
        log(f"{len(selling):,} suppliers bill one of these products, {len(kept):,} of them ours: {result.by_product}")
        if not rows:
            raise RuntimeError("None of our suppliers were found in the file")
        if options.dry_run:
            log(f"Dry run: {len(rows):,} rows would be staged. Nothing written.")
            result.manifest_path = _write_manifest(options, result, "dry-run")
            return result

        metadata = {"run_type": RUN_TYPE, "dataset_id": result.dataset_id, "dataset_label": result.dataset_label, "data_year": result.data_year}
        created = client.insert(REFRESH_RUNS_TABLE, [{
            "source": "medicare", "source_version": result.dataset_label, "status": "staged", "row_count": 0,
            "metadata": {**metadata, "staging_state": "uploading"},
        }], returning=True)
        if not created or "id" not in created[0]:
            raise RuntimeError("Creating the refresh_runs row returned no id")
        run_id = result.refresh_run_id = str(created[0]["id"])
        for start in range(0, len(rows), options.batch_size):
            batch = [dict(row, refresh_run_id=run_id) for row in rows[start:start + options.batch_size]]
            # Each supplier and product is staged once; a conflict is a retried batch.
            client.insert(STAGING_TABLE, batch, ignore_duplicates_on="refresh_run_id,npi,product")
            result.staged_rows += len(batch)
        client.update(REFRESH_RUNS_TABLE, {"id": f"eq.{run_id}"}, {
            "row_count": result.staged_rows,
            "metadata": {**metadata, "staging_state": "complete", "source_rows": result.source_rows,
                         "suppliers": result.suppliers_kept, "by_product": result.by_product, "rejected": result.rejected},
        })
        log(f"Staged {result.staged_rows:,} rows under refresh run {run_id}")
    except Exception as err:
        if run_id is not None:
            log(f"Staging failed ({err}); rolling back run {run_id}")
            # Marked failed first, so a failed delete can't leave a run that looks applyable.
            for what, undo in (
                ("mark it failed", lambda: client.update(REFRESH_RUNS_TABLE, {"id": f"eq.{run_id}"}, {
                    "status": "failed", "metadata": {**metadata, "staging_state": "failed", "failure_reason": str(err)}})),
                ("delete its staged rows", lambda: client.delete(STAGING_TABLE, {"refresh_run_id": f"eq.{run_id}"})),
            ):
                try:
                    undo()
                except Exception as cleanup_err:  # pragma: no cover - best effort
                    log(f"Could not {what}: {cleanup_err}")
        result.manifest_path = _write_manifest(options, result, "failed", str(err))
        raise

    if options.apply:
        try:
            result.applied = apply_run(client, run_id)
        except Exception as err:
            log(f"Staged run {run_id} could not be applied ({err}). Retry with --apply-run {run_id}, "
                f"or close it with --abort-run {run_id} --reason \"...\".")
            result.manifest_path = _write_manifest(options, result, "staged", str(err))
            raise
        log(f"Applied: {result.applied}")
    result.manifest_path = _write_manifest(options, result, "applied" if options.apply else "staged")
    return result


def apply_run(client: Any, run_id: str) -> Any:
    return client.rpc("apply_supplier_products", {"p_run_id": run_id})


def abort_run(client: Any, run_id: str, reason: str) -> Any:
    """Mark a staged run failed (sql/016), then drop the rows it staged."""
    closed = client.rpc("abort_medicare_refresh", {"p_run_id": run_id, "p_reason": reason})
    client.delete(STAGING_TABLE, {"refresh_run_id": f"eq.{run_id}"})
    return closed


def _write_manifest(options: ProductOptions, result: ProductResult, status: str, error: str | None = None) -> Path:
    path = options.output_dir / f"supplier-products-{datetime.now(timezone.utc).strftime('%Y%m%d')}.manifest.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {key: value for key, value in vars(result).items() if key != "manifest_path"}
    payload.update(status=status, error=error, finished_at=datetime.now(timezone.utc).isoformat())
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m nppes_ingest.supplier_products", description=__doc__.split("\n\n")[0])
    parser.add_argument("--dry-run", action="store_true", help="Read and count only; write nothing to the database")
    parser.add_argument("--apply", action="store_true", help="Make supplier_products match the staged rows")
    parser.add_argument("--apply-run", help="Apply an already staged run (by UUID) -- no download")
    parser.add_argument("--abort-run", help="Close out a staged run (by UUID) that can't be applied; needs --reason")
    parser.add_argument("--reason", help="Required reason for --abort-run")
    parser.add_argument("--dataset-id", help="Pin a CMS dataset version UUID; needs --data-year")
    parser.add_argument("--data-year", type=int)
    parser.add_argument("--output-dir", type=Path, default=Path("scripts/out"))
    parser.add_argument("--env-file", type=Path)
    args = parser.parse_args(argv)
    if sum(map(bool, (args.dry_run, args.apply, args.apply_run, args.abort_run))) > 1:
        print("error: choose only one of --dry-run, --apply, --apply-run and --abort-run", flush=True)
        return 2
    if args.abort_run and not args.reason:
        print("error: --abort-run requires --reason", flush=True)
        return 2
    try:
        client = SupabaseClient(load_supabase_config(args.env_file))
        if args.apply_run:
            print(apply_run(client, args.apply_run), flush=True)
        elif args.abort_run:
            print(abort_run(client, args.abort_run, args.reason), flush=True)
        else:
            run_product_refresh(ProductOptions(output_dir=args.output_dir, dataset_id=args.dataset_id, data_year=args.data_year,
                                               dry_run=args.dry_run, apply=args.apply), client, log=lambda m: print(m, flush=True))
    except (ConfigError, RuntimeError, ValueError) as err:
        print(f"error: {err}", flush=True)
        return 1
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
