"""Tests for the CMS revoked-supplier loader.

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
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
TEST_TMP = Path(os.environ.get("NPPES_TEST_TMP", r"C:\\tmp\\dmedesk-nppes-tests"))
TEST_TMP.mkdir(parents=True, exist_ok=True)
tempfile.tempdir = str(TEST_TMP)

from nppes_ingest import revocations  # noqa: E402
from nppes_ingest.medicare import CATALOG_URL  # noqa: E402
from nppes_ingest.revocations import DEFAULT_DATASET_ID, RevocationOptions, parse_date, run_revocation_refresh  # noqa: E402

NEW_ID = "11111111-1111-1111-1111-111111111111"
OLD_ID = "22222222-2222-2222-2222-222222222222"
OTHER_ID = "33333333-3333-3333-3333-333333333333"
NPIS = ["1598747552", "1831477868", "1881462752"]


def _entry(title, dataset_id, description=""):
    return {"title": title, "distribution": [{
        "title": title, "description": description, "temporal": "2026-01-01/2026-12-31",
        "accessURL": f"https://data.cms.gov/data-api/v1/dataset/{dataset_id}/data"}]}


CATALOG = {"dataset": [
    _entry("Medicare Durable Medical Equipment, Devices & Supplies - by Supplier : 2026-01-01", OTHER_ID, "latest"),
    _entry("Revoked Medicare Providers and Suppliers : 2026-06-01", OLD_ID),
    _entry("Revoked Medicare Providers and Suppliers : 2026-09-01", NEW_ID, "latest"),
]}


def cms_row(npi, revoked="2025-03-01", bar="2028-03-01", enrollment="O1", reason="424.535(A)(5) On-Site Review"):
    return {"ENRLMT_ID": enrollment, "NPI": npi, "ORG_NAME": "X", "STATE_CD": "FL", "PROVIDER_TYPE_DESC": "DME SUPPLIER - OTHER",
            "REVOCATION_RSN": reason, "REVOCATION_EFCTV_DT": revoked, "REENROLLMENT_BAR_EXPRTN_DT": bar}


ROWS = [
    cms_row(NPIS[2], revoked="2024-01-01", enrollment="OLD"),
    cms_row(NPIS[0]),
    cms_row("1881462725"),  # bad check digit
    cms_row(NPIS[2], revoked="2026-02-01", enrollment="NEW"),
    cms_row(NPIS[1], bar=""),
]


class FakeCms:
    def __init__(self, rows, *, reported=None, catalog_fails=False):
        self.rows, self.catalog_fails = rows, catalog_fails
        self.reported = len(rows) if reported is None else reported
        self.urls: list[str] = []

    def __call__(self, url):
        self.urls.append(url)
        if url == CATALOG_URL:
            if self.catalog_fails:
                raise RuntimeError("catalog down")
            return CATALOG
        if url.endswith("/data-viewer/stats"):
            return {"data": {"found_rows": self.reported, "total_rows": self.reported}}
        params = dict(part.split("=") for part in url.split("?", 1)[1].split("&"))
        size, offset = int(params["size"]), int(params["offset"])
        return self.rows[offset:offset + size]


class FakeClient:
    def __init__(self, *, fail_staging=False, fail_apply=False):
        self.runs, self.staged, self.calls, self.rpcs = [], [], [], []
        self.fail_staging, self.fail_apply = fail_staging, fail_apply

    def insert(self, table, rows, *, returning=False, ignore_duplicates_on=None):
        if table == "refresh_runs":
            self.runs.append(rows[0])
            return [{"id": "run-1"}]
        assert table == "medicare_revocation_staging" and ignore_duplicates_on == "refresh_run_id,npi"
        if self.fail_staging:
            raise RuntimeError("simulated staging failure")
        self.staged.extend(rows)
        return []

    def update(self, table, filters, values):
        self.calls.append(("update", filters, values))

    def delete(self, table, filters):
        self.calls.append(("delete", table, filters))

    def rpc(self, function, params=None):
        self.rpcs.append((function, params))
        if self.fail_apply:
            raise RuntimeError("refused")
        return {"status": "applied"}


class RevocationTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)

    def run_it(self, client, cms, log=lambda _m: None, **options):
        values = dict(output_dir=self.tmp, page_size=2, batch_size=2, label="t")
        values.update(options)
        return run_revocation_refresh(RevocationOptions(**values), client, fetch_json=cms, log=log)

    def manifest(self):
        return json.loads((self.tmp / "t.manifest.json").read_text())

    def test_stages_the_latest_revocation_of_each_valid_npi(self):
        client, cms = FakeClient(), FakeCms(ROWS)
        result = self.run_it(client, cms)
        self.assertEqual(result.dataset_id, NEW_ID)
        self.assertEqual([r["npi"] for r in client.staged], NPIS)
        kept = client.staged[2]
        self.assertEqual((kept["enrollment_id"], kept["revoked_on"]), ("NEW", "2026-02-01"))
        self.assertIsNone(client.staged[1]["bar_expires_on"])
        self.assertEqual(client.staged[0]["reason"], "424.535(A)(5) On-Site Review")
        self.assertEqual(result.rejected, {"bad_npi": 1, "older_revocation_of_same_npi": 1})
        self.assertEqual(client.runs[0]["source"], "medicare")
        final = client.calls[-1][2]
        self.assertEqual((final["row_count"], final["metadata"]["staging_state"], final["metadata"]["run_type"]), (3, "complete", "medicare-revocations"))
        self.assertEqual(client.rpcs, [], "staging alone applies nothing")

    def test_the_order_of_the_rows_does_not_decide_which_revocation_is_kept(self):
        client = FakeClient()
        self.run_it(client, FakeCms(list(reversed(ROWS))))
        self.assertEqual(client.staged[2]["enrollment_id"], "NEW")

    def test_apply_passes_on_whether_to_alert(self):
        for alerts in (True, False):
            client = FakeClient()
            self.run_it(client, FakeCms(ROWS), apply=True, alerts=alerts)
            self.assertEqual(client.rpcs, [("apply_medicare_revocations", {"p_run_id": "run-1", "p_alerts": alerts})])
        self.assertEqual(self.manifest()["status"], "applied")

    def test_a_cut_off_list_is_refused_before_anything_is_written(self):
        client = FakeClient()
        with self.assertRaisesRegex(RuntimeError, "partial list"):
            self.run_it(client, FakeCms(ROWS, reported=50), apply=True)
        self.assertEqual((client.runs, client.staged, client.calls, client.rpcs), ([], [], [], []))
        self.assertEqual(self.manifest()["status"], "failed")

    def test_an_empty_list_is_refused(self):
        with self.assertRaisesRegex(RuntimeError, "No valid rows"):
            self.run_it(FakeClient(), FakeCms([]), apply=True)

    def test_a_staging_failure_marks_the_run_failed_then_deletes_its_rows(self):
        client = FakeClient(fail_staging=True)
        with self.assertRaises(RuntimeError):
            self.run_it(client, FakeCms(ROWS), apply=True)
        self.assertEqual([c[0] for c in client.calls], ["update", "delete"])
        self.assertEqual(client.calls[0][2]["status"], "failed")
        self.assertEqual(client.rpcs, [])

    def test_a_refused_apply_keeps_the_rows_and_says_how_to_retry(self):
        client, messages = FakeClient(fail_apply=True), []
        with self.assertRaises(RuntimeError):
            self.run_it(client, FakeCms(ROWS), log=messages.append, apply=True)
        self.assertNotIn("delete", [c[0] for c in client.calls])
        self.assertTrue(any("--apply-run run-1" in m and "--abort-run run-1" in m for m in messages))
        self.assertEqual(self.manifest()["status"], "staged")

    def test_dry_run_needs_no_client_and_writes_only_the_manifest(self):
        result = self.run_it(None, FakeCms(ROWS), dry_run=True)
        self.assertEqual((result.providers, result.staged_rows, result.refresh_run_id), (3, 0, None))
        self.assertEqual(self.manifest()["status"], "dry-run")

    def test_falls_back_to_the_known_dataset_and_honours_a_pinned_one(self):
        self.assertEqual(self.run_it(None, FakeCms(ROWS, catalog_fails=True), dry_run=True).dataset_id, DEFAULT_DATASET_ID)
        cms = FakeCms(ROWS)
        self.assertEqual(self.run_it(None, cms, dry_run=True, dataset_id=OLD_ID).dataset_id, OLD_ID)
        self.assertNotIn(CATALOG_URL, cms.urls)

    def test_dates(self):
        self.assertEqual(parse_date("2026-02-01"), "2026-02-01")
        self.assertEqual(parse_date("2026-02-01T00:00:00"), "2026-02-01")
        for bad in ("", None, "2026-02-31", "n/a"):
            self.assertIsNone(parse_date(bad))


class CommandTests(unittest.TestCase):
    def run_main(self, argv, client):
        with mock.patch.object(revocations, "load_supabase_config", return_value=object()), \
                mock.patch.object(revocations, "SupabaseClient", return_value=client), mock.patch("builtins.print"):
            return revocations.main(argv)

    def test_apply_run(self):
        client = FakeClient()
        self.assertEqual(self.run_main(["--apply-run", "run-9", "--no-alerts"], client), 0)
        self.assertEqual(client.rpcs, [("apply_medicare_revocations", {"p_run_id": "run-9", "p_alerts": False})])

    def test_abort_run_closes_the_run_and_drops_its_rows(self):
        client = FakeClient()
        self.assertEqual(self.run_main(["--abort-run", "run-9", "--reason", "bad list"], client), 0)
        self.assertEqual(client.rpcs, [("abort_medicare_refresh", {"p_run_id": "run-9", "p_reason": "bad list"})])
        self.assertEqual(client.calls, [("delete", "medicare_revocation_staging", {"refresh_run_id": "eq.run-9"})])

    def test_refused_combinations(self):
        for argv in (["--apply", "--dry-run"], ["--abort-run", "x"], ["--no-alerts"], ["--apply-run", "a", "--abort-run", "b", "--reason", "r"]):
            client = FakeClient()
            self.assertEqual(self.run_main(argv, client), 2, argv)
            self.assertEqual(client.rpcs, [])


if __name__ == "__main__":
    unittest.main()
