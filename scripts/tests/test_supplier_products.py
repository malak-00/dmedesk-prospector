"""Tests for the supplier products loader.

Run from the repository root:

    python -m unittest discover -s scripts/tests -t scripts
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
TEST_TMP = Path(os.environ.get("NPPES_TEST_TMP", r"C:\\tmp\\dmedesk-nppes-tests"))
TEST_TMP.mkdir(parents=True, exist_ok=True)
tempfile.tempdir = str(TEST_TMP)

from nppes_ingest.medicare import CATALOG_URL  # noqa: E402
from nppes_ingest.supplier_products import DATASET_TITLE, ProductOptions, abort_run, main, product_of, run_product_refresh  # noqa: E402

NEW_ID, OLD_ID, OTHER_ID = ("%s-1111-1111-1111-111111111111" % (d * 8) for d in "123")
OURS, OURS_TOO, NOT_OURS = "1598747552", "1831477868", "1881462752"


def entry(title, dataset_id, description=""):
    return {"title": title, "distribution": [{"title": title, "description": description,
                                              "accessURL": f"https://data.cms.gov/data-api/v1/dataset/{dataset_id}/data"}]}


CATALOG = {"dataset": [
    entry("Medicare Durable Medical Equipment, Devices & Supplies - by Supplier : 2025-01-01", OTHER_ID, "latest"),
    entry(f"{DATASET_TITLE} : 2023-01-01", OLD_ID),
    entry(f"{DATASET_TITLE} : 2024-01-01", NEW_ID, "latest"),
]}


def row(npi, code, services="10", average="5", rental="N"):
    return {"Suplr_NPI": npi, "HCPCS_Cd": code, "Suplr_Rentl_Ind": rental, "Tot_Suplr_Srvcs": services, "Avg_Suplr_Mdcr_Pymt_Amt": average}


ROWS = [
    row(OURS, "A4239", "1,000", "2.5"), row(OURS, "E2103", rental="Y"), row(OURS, "E2103"), row(OURS, "L1852", "2", "200"), row(OURS, "E0601", "1", "2000"),
    row(OURS_TOO, "E0601"),  # sells nothing we label
    row(NOT_OURS, "L0651"), row("1881462725", "L0651"),  # the last has a bad check digit
]


class FakeCms:
    def __init__(self, rows=ROWS, *, reported=None, busy=0, catalog=CATALOG):
        self.rows, self.busy, self.catalog, self.urls = rows, busy, catalog, []
        self.reported = len(rows) if reported is None else reported

    def __call__(self, url):
        self.urls.append(url)
        if url == CATALOG_URL:
            return self.catalog
        if url.endswith("/stats"):
            return {"data": {"found_rows": self.reported}}
        if self.busy:
            self.busy -= 1
            raise RuntimeError(f"GET {url} failed with HTTP 429")
        q = parse_qs(urlsplit(url).query)
        size, offset = int(q["size"][0]), int(q["offset"][0])
        return [{k: r[k] for k in q["column"][0].split(",") if k in r} for r in self.rows[offset:offset + size]]


class FakeClient:
    def __init__(self, *, fail=""):
        self.fail, self.runs, self.staged, self.updates, self.deleted, self.rpcs = fail, [], [], [], [], []

    def select(self, table, *, columns="*", filters=None):
        assert table == "npi_records"
        return [{"npi": n} for n in (OURS, OURS_TOO) if n in filters["npi"]]

    def insert(self, table, rows, *, returning=False, ignore_duplicates_on=None):
        if table == "refresh_runs":
            self.runs += rows
            return [{"id": "run-1"}]
        assert (table, ignore_duplicates_on) == ("supplier_products_staging", "refresh_run_id,npi,product")
        if self.fail == "staging":
            raise RuntimeError("simulated")
        self.staged += rows

    def update(self, table, filters, values):
        self.updates.append(values)

    def delete(self, table, filters):
        self.deleted.append((table, filters))

    def rpc(self, name, params=None):
        if self.fail == "apply":
            raise RuntimeError("refused")
        self.rpcs.append((name, params))
        return {"status": "applied"}


class SupplierProductsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.waits = []

    def run_it(self, cms, client, **options):
        return run_product_refresh(ProductOptions(output_dir=Path(self.tmp.name), **options), client,
                                   fetch_json=cms, log=lambda _: None, sleep=self.waits.append)

    def test_products_match_the_list_shared_with_the_lead_card(self):
        codes = json.loads((Path(__file__).parent / "product_codes.json").read_text(encoding="utf-8"))
        self.assertGreater(sum(map(len, codes.values())), 1000)
        for product, members in codes.items():
            for code in members:
                self.assertEqual(product_of(code), None if product == "none" else product, code)
        self.assertEqual([product_of(x) for x in (None, "", " l1852 ", "L185", "LL852")], [None, None, "ort", None, None])

    def test_adds_up_products_and_keeps_only_our_suppliers(self):
        cms, client = FakeCms(), FakeClient()
        result = self.run_it(cms, client, page_size=3, apply=True)
        self.assertEqual([(r["npi"], r["product"], r["payment"], r["share"], r["data_year"], r["refresh_run_id"]) for r in client.staged],
                         [(OURS, "cgm", 2600.0, 0.52, 2024, "run-1"), (OURS, "ort", 400.0, 0.08, 2024, "run-1")])
        self.assertEqual((result.dataset_id, result.by_product, result.rejected), (NEW_ID, {"cgm": 1, "ort": 1}, {"bad_npi": 1}))
        self.assertEqual(client.updates[-1]["row_count"], 2)
        self.assertEqual(client.updates[-1]["metadata"]["staging_state"], "complete")
        self.assertEqual(client.runs[0]["metadata"]["run_type"], "supplier-products")
        self.assertEqual(client.rpcs, [("apply_supplier_products", {"p_run_id": "run-1"})])
        self.assertEqual(json.loads(result.manifest_path.read_text())["status"], "applied")

    def test_dry_run_and_plain_run_never_apply(self):
        client = FakeClient()
        self.run_it(FakeCms(), client, dry_run=True)
        self.assertEqual((client.runs, client.staged, client.rpcs), ([], [], []))
        self.run_it(FakeCms(), client)
        self.assertEqual((len(client.staged), client.rpcs), (2, []))

    def test_waits_when_cms_is_busy_but_stops_on_other_refusals(self):
        self.run_it(FakeCms(busy=2), FakeClient(), dry_run=True)
        self.assertEqual(self.waits, [15, 30])
        with self.assertRaisesRegex(RuntimeError, "429"):
            self.run_it(FakeCms(busy=99), FakeClient(), dry_run=True)

        def refuse(url):
            if "/data?" in url:
                raise RuntimeError("failed with HTTP 403")
            return FakeCms()(url)
        self.waits.clear()
        with self.assertRaisesRegex(RuntimeError, "403"):
            self.run_it(refuse, FakeClient(), dry_run=True)
        self.assertEqual(self.waits, [])

    def test_refuses_a_read_that_is_not_the_whole_file(self):
        renamed = [{("Code" if k == "HCPCS_Cd" else k): v for k, v in ROWS[0].items()}]
        for cms, message in ((FakeCms(reported=9), "partial"), (FakeCms(ROWS + [ROWS[0]]), "twice"), (FakeCms(renamed), "columns"),
                             (FakeCms([row(NOT_OURS, "L0651")]), "None of our")):
            client = FakeClient()
            with self.assertRaisesRegex(RuntimeError, message):
                self.run_it(cms, client, apply=True)
            self.assertEqual((client.runs, client.rpcs), ([], []))

    def test_a_failed_upload_is_rolled_back_and_a_refused_apply_keeps_the_run(self):
        client = FakeClient(fail="staging")
        with self.assertRaises(RuntimeError):
            self.run_it(FakeCms(), client, apply=True)
        self.assertEqual(client.updates[-1]["status"], "failed")
        self.assertEqual(client.deleted, [("supplier_products_staging", {"refresh_run_id": "eq.run-1"})])
        client = FakeClient(fail="apply")
        with self.assertRaises(RuntimeError):
            self.run_it(FakeCms(), client, apply=True)
        self.assertEqual(client.deleted, [])

    def test_the_year_must_be_known(self):
        with self.assertRaisesRegex(RuntimeError, "catalog"):
            self.run_it(FakeCms(catalog={}), FakeClient(), dry_run=True)
        with self.assertRaisesRegex(ValueError, "data-year"):
            self.run_it(FakeCms(), FakeClient(), dry_run=True, dataset_id=OLD_ID)
        self.assertEqual(self.run_it(FakeCms(), FakeClient(), dry_run=True, dataset_id=OLD_ID, data_year=2023).data_year, 2023)

    def test_commands(self):
        self.assertEqual(main(["--apply", "--dry-run"]), 2)
        self.assertEqual(main(["--abort-run", "x"]), 2)
        client = FakeClient()
        abort_run(client, "run-1", "why")
        self.assertEqual(client.rpcs[0][0], "abort_medicare_refresh")
        self.assertEqual(client.deleted[0][0], "supplier_products_staging")


if __name__ == "__main__":
    unittest.main()
