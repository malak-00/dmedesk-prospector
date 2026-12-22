"""Tests for the Medicare Advantage network loader.

Run from the repository root:

    python -m unittest discover -s scripts/tests -t scripts
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import unittest
import urllib.error
import urllib.parse
from datetime import date
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
TEST_TMP = Path(os.environ.get("NPPES_TEST_TMP", r"C:\\tmp\\dmedesk-nppes-tests"))
TEST_TMP.mkdir(parents=True, exist_ok=True)
tempfile.tempdir = str(TEST_TMP)

from nppes_ingest import ma_networks  # noqa: E402
from nppes_ingest.ma_networks import (  # noqa: E402
    Listing, Progress, RefusedError, ServerFaultError, Summary, UhcDirectory, http_fetch, iter_json_array, read_fhir_api, read_fhir_files, read_files, read_uhc, stage,
)

NPIS = ["1598747552", "1831477868", "1881462752"]
TODAY = date(2026, 12, 16)


class FakeClient:
    def __init__(self, suppliers=None, *, fail_staging=False, fail_apply=False):
        self.suppliers = suppliers or {}
        self.runs, self.staged, self.calls, self.rpcs = [], [], [], []
        self.fail_staging, self.fail_apply = fail_staging, fail_apply

    def select(self, table, *, columns="*", filters=None):
        assert table == "npi_records" and filters["deactivation_date"] == "is.null"
        rows = [{"npi": n, "address_state": s} for n, s in sorted(self.suppliers.items())]
        if filters["npi"].startswith("in."):
            wanted = filters["npi"][4:-1].split(",")
            return [r for r in rows if r["npi"] in wanted]
        return [r for r in rows if r["npi"] > filters["npi"][3:]][:2]  # two per page, to exercise paging

    def insert(self, table, rows, *, returning=False, ignore_duplicates_on=None):
        if table == "refresh_runs":
            self.runs.append(rows[0])
            return [{"id": "run-1"}]
        if self.fail_staging:
            raise RuntimeError("simulated staging failure")
        self.staged.extend(rows)
        return []

    def update(self, table, filters, values):
        self.calls.append(("update", values))

    def delete(self, table, filters):
        self.calls.append(("delete", table, filters))

    def rpc(self, function, params=None):
        self.rpcs.append((function, params))
        if self.fail_apply:
            raise RuntimeError("refused")
        return {"status": "applied"}


def facility(npi, states, plans=("H1-001",), year="2027", kind="Facility"):
    return {"npi": npi, "type": kind, "plans": [
        {"maPlanId": p, "year": [year], "addresses": [{"state": s} for s in states]} for p in plans]}


class FileTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)

    def write(self, name, text):
        (self.tmp / name).write_text(text, encoding="utf-8")
        return self.tmp / name

    def test_big_arrays_are_read_in_pieces_whatever_the_piece_size(self):
        items = [{"a": i, "t": 'x],{ "é'} for i in range(30)]
        path = self.write("a.json", " " + json.dumps(items, indent=1) + "\n")
        for size in (1, 7, 64, 1 << 20):
            self.assertEqual(list(iter_json_array(path, size)), items)
        self.assertEqual(list(iter_json_array(self.write("e.json", "[]"))), [])

    def test_a_cut_off_file_is_refused(self):
        for text in ('[{"a":1},', '[{"a":1},{"a"', "", '[{"a":1}'):
            with self.assertRaisesRegex(ValueError, "cut off"):
                list(iter_json_array(self.write("c.json", text)))
        with self.assertRaisesRegex(ValueError, "not a JSON array"):
            list(iter_json_array(self.write("o.json", '{"a":1}')))

    def test_only_our_facilities_listed_in_their_own_state_are_kept(self):
        one = self.write("1.json", json.dumps([
            facility(NPIS[0], ["SD", "ND"], ("H1-001", "H1-002")),
            facility(NPIS[1], ["SD"]),                      # we have it in TX
            facility("1881462725", ["SD"]),                 # bad check digit
            facility(NPIS[2], ["SD"], kind="Individual"),
        ]))
        two = self.write("2.json", json.dumps([facility(NPIS[0], ["SD"], ("H1-003",))]))
        got = read_files([one, two], FakeClient({NPIS[0]: "SD", NPIS[1]: "TX", NPIS[2]: "SD"}), "Plan", lambda _m: None)
        self.assertEqual(got.kept, {NPIS[0]: Listing(2027, 3)})
        self.assertEqual((got.checked, got.listed), (2, 2))


class FhirTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.plans = [self.plan("H1-001", "n1"), self.plan("H1-002", "n1"), self.plan("H1-003", "n2", status="retired"), self.plan("Z", "n3", system="other")]
        self.orgs = [self.org("a", NPIS[0], "MD"), self.org("b", NPIS[1], "MD"), self.org("c", NPIS[2], "MD"), self.org("d", "1881462725", "MD"), {"resourceType": "Organization", "id": "n1"}]
        self.places = [{"resourceType": "Location", "id": "p1", "address": {"state": "VA"}}]

    def plan(self, pid, network, *, system="http://cms.gov/medicare/ma-plan-id", status="active"):
        return {"resourceType": "InsurancePlan", "id": pid, "status": status, "identifier": [{"system": "own", "value": "x"}, {"system": system, "value": pid}],
                "period": {"start": "2027-01-01"}, "network": [{"reference": f"Organization/{network}"}]}

    def org(self, oid, npi, state):
        return {"resourceType": "Organization", "id": oid, "identifier": [{"system": "http://hl7.org/fhir/sid/us-npi", "value": npi}], "address": [{"state": state}]}

    def link(self, org, network, *, active=True, places=()):
        return {"resourceType": "OrganizationAffiliation", "id": org + network, "active": active, "participatingOrganization": {"reference": f"Organization/{org}"},
                "network": [{"reference": f"Organization/{network}"}], "location": [{"reference": f"Location/{p}"} for p in places]}

    def read(self, links, ours, *, leave_out=()):
        paths = []
        for name, rows in (("plans", self.plans), ("orgs", self.orgs), ("places", self.places), ("links", links)):
            if name not in leave_out:
                paths.append(self.tmp / f"{name}.json")
                paths[-1].write_text(json.dumps({"resourceType": "Bundle", "entry": [{"resource": r} for r in rows]}), encoding="utf-8")
        return read_fhir_files(paths, FakeClient(ours), "Plan", lambda _m: None)

    def test_only_suppliers_in_a_current_advantage_network_in_their_state_are_kept(self):
        ours = {NPIS[0]: "MD", NPIS[1]: "MD", NPIS[2]: "MD"}
        got = self.read([self.link("a", "n1"), self.link("b", "n2"), self.link("b", "n3"), self.link("c", "n1", active=False), self.link("d", "n1"), self.link("gone", "n1")], ours)
        self.assertEqual(got.kept, {NPIS[0]: Listing(2027, 2)})
        self.assertEqual((got.checked, got.listed), (1, 1))

    def test_the_places_a_listing_names_come_before_the_office_address(self):
        named = [self.link("a", "n1", places=["p1"]), self.link("b", "n1", places=["unknown"])]
        self.assertEqual(self.read(named, {NPIS[0]: "MD", NPIS[1]: "MD"}).kept, {NPIS[1]: Listing(2027, 2)})
        self.assertEqual(self.read(named, {NPIS[0]: "VA"}).kept, {NPIS[0]: Listing(2027, 2)})

    def test_when_plans_name_their_state_only_plans_sold_in_ours_count(self):
        for plan, name in zip(self.plans, ("CORE 1 MD (HMO)", "CORE 2 VA (PPO)", "OLD 3 MD (HMO)", "X")):
            plan["name"] = name
        ours = {NPIS[0]: "MD", NPIS[1]: "TX", NPIS[2]: "VA"}
        self.assertEqual(self.read([self.link(o, "n1") for o in "abc"], ours).kept, {NPIS[0]: Listing(2027, 1), NPIS[2]: Listing(2027, 1)})

    def service(self, links, *, total=None, elsewhere=False):
        """Two listings a page; supplier records are not included, so they have to be asked for."""
        self.urls = []

        def fetch(url):
            self.urls.append(url)
            path = url.split("/fhir", 1)[1]
            rows, nxt = [], None
            if "_summary=count" in path:
                return {"resourceType": "Bundle", "total": len(links) if total is None else total}
            if path.startswith("/InsurancePlan"):
                rows = self.plans
            elif path.startswith(("/OrganizationAffiliation", "?page=")):
                at = int(path[6:]) if path.startswith("?page=") else 0
                rows = links[at:at + 2]
                nxt = f"https://{'evil' if elsewhere else 'x'}/fhir?page={at + 2}" if at + 2 < len(links) else None
            else:
                ids = path.split("_id=")[1].split("&")[0].split(",")
                rows = [r for r in self.orgs + self.places if r["id"] in ids]
            return {"resourceType": "Bundle", "entry": [{"resource": r} for r in rows], "link": [{"relation": "next", "url": nxt}] if nxt else []}
        return fetch

    def test_a_public_service_gives_the_same_answer_as_the_files(self):
        links = [self.link("a", "n1", places=["p1"]), self.link("b", "n1"), self.link("c", "n2"), self.link("gone", "n1")]
        ours = {NPIS[0]: "VA", NPIS[1]: "MD", NPIS[2]: "MD"}
        ask = lambda **k: read_fhir_api("https://x/fhir/", FakeClient(ours), "Plan", lambda _m: None, fetch=self.service(links, **k))  # noqa: E731
        got = ask()
        self.assertEqual(got.kept, self.read(links, ours).kept)
        self.assertEqual(set(got.kept), {NPIS[0], NPIS[1]})
        self.assertEqual((got.notes["organizations_not_found"], got.notes["locations_not_found"]), (1, 0))
        with self.assertRaisesRegex(RuntimeError, "4 of 5 listings"):
            ask(total=5)
        with self.assertRaisesRegex(RuntimeError, "another address"):
            ask(elsewhere=True)

    def test_a_missing_or_wrong_file_is_refused(self):
        for name in ("plans", "orgs", "links"):
            with self.assertRaisesRegex(ValueError, "one is missing"):
                self.read([self.link("a", "n1")], {}, leave_out=(name,))
        (self.tmp / "array.json").write_text("[]", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "not a FHIR bundle"):
            read_fhir_files([self.tmp / "array.json"], FakeClient(), "Plan", lambda _m: None)


class FakeUhc:
    """A small directory. listed: npi -> networks."""

    def __init__(self, listed, *, batches_work=True):
        self.listed, self.batches_work, self.urls = listed, batches_work, []

    def bundle(self, resources, nxt=None):
        return {"resourceType": "Bundle", "entry": [{"resource": r} for r in resources], "link": [{"relation": "next", "url": nxt}] if nxt else []}

    def plan(self, pid, name, network, counties, *, system="urn:cms:medicare-advantage-contract", start="2026-01-01", end="2026-12-31"):
        return {"resourceType": "InsurancePlan", "status": "active", "name": name, "identifier": [{"system": system, "value": pid}],
                "period": {"start": start, "end": end}, "network": [{"reference": network}], "coverageArea": [{"reference": f"Location/{c}"} for c in counties]}

    def __call__(self, url):
        self.urls.append(url)
        path = url.split("/R4/", 1)[1]
        if path.startswith("InsurancePlan?"):
            return self.bundle([self.plan("H1", "AARP from UHC TX-26 (HMO)", "N/tx", ["c1"]), self.plan("X", "Commercial", "N/com", ["c1"], system="other")], "https://x/R4/more")
        if path == "more":
            return self.bundle([
                self.plan("H2", "UHC Group (PPO)", "N/all", [str(i) for i in range(2500)]),
                self.plan("H3", "UHC ST-4 (HMO)", "N/la", ["la1", "ms1"]),
                self.plan("H4", "Old FL-1", "N/old", ["c1"], start="2025-01-01", end="2025-12-31"),
            ])
        if path.startswith("Location/"):
            return {"resourceType": "Location", "address": {"state": {"la1": "LA", "ms1": "MS"}[path.split("/")[1]]}}
        query = urllib.parse.parse_qs(path.split("?", 1)[1])
        if path.startswith("Organization?"):
            asked = query["identifier"]
            if len(asked) > 1 and not self.batches_work:
                asked = asked[:1]
            return self.bundle([{"id": "org" + n, "identifier": [{"value": n}]} for n in asked if n in self.listed])
        npi = query["participating-organization"][0].split("org")[1]
        return self.bundle([{"active": True, "network": [{"reference": n} for n in self.listed[npi]]}, {"active": False, "network": [{"reference": "N/all"}]}])


class UhcTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "p.json"
        self.ours = {str(1000000000 + i): "TX" for i in range(60)}
        self.ours["1000000005"] = "LA"
        self.listed = {"1000000000": ["N/tx", "N/com"], "1000000003": ["N/la"], "1000000005": ["N/la", "N/all"], "1000000040": ["N/all"], "1000000059": ["N/com", "N/old"]}

    def run_it(self, uhc, **options):
        return read_uhc(FakeClient(self.ours), UhcDirectory(uhc, pause=0, today=TODAY), Progress(self.path, today=TODAY), log=lambda _m: None, **options)

    def test_only_current_advantage_plans_serving_the_suppliers_state_count(self):
        got = self.run_it(FakeUhc(self.listed))
        self.assertEqual((got.checked, got.listed), (60, 5))
        self.assertEqual(got.kept, {"1000000000": Listing(2026, 1), "1000000005": Listing(2026, 2), "1000000040": Listing(2026, 1)})

    def test_batches_are_used_only_once_proven(self):
        good, bad = FakeUhc(self.listed), FakeUhc(self.listed, batches_work=False)
        lookups = lambda u: sum("/Organization?" in x for x in u.urls)  # noqa: E731
        first = self.run_it(good)
        self.path.unlink()
        second = self.run_it(bad)
        self.assertEqual(first.kept, second.kept)
        self.assertEqual((first.notes["lookup_batch"], second.notes["lookup_batch"]), (25, 1))
        self.assertEqual((lookups(good), lookups(bad)), (4 + 1 + 3, 60 + 1))

    def test_a_stopped_run_carries_on(self):
        uhc = FakeUhc(self.listed)
        expected = self.run_it(uhc).kept
        again = FakeUhc(self.listed)
        self.assertEqual(self.run_it(again).kept, expected)
        self.assertFalse([u for u in again.urls if "Organization" in u or "/Location/" in u], "neither suppliers nor counties are asked for again")
        old = Progress(self.path, today=date(2027, 3, 1))
        self.assertEqual(old.data["checked"], {}, "answers older than two weeks are not reused")

    def broken(self, bad_rows, *, down=False):
        """A supplier with 71 network records, some of which make any page holding them fail."""
        uhc = FakeUhc({"1000000000": []})
        plain = uhc.__class__.__call__
        records = [{"active": True, "network": [{"reference": "N/tx" if i == 70 else "N/com"}]} for i in range(71)]

        def fetch(url):
            if "OrganizationAffiliation" not in url and "_getpages=" not in url:
                if down and "/Organization/" in url:
                    raise ServerFaultError("down")
                return {"resourceType": "Organization"} if "/Organization/" in url else plain(uhc, url)
            query = urllib.parse.parse_qs(url.split("?", 1)[1])
            size, offset = int(query["_count"][0]), int(query.get("_getpagesoffset", ["0"])[0])
            if any(offset <= bad < offset + size for bad in bad_rows):
                raise ServerFaultError("HTTP Error 500")
            more = offset + size < 71
            return {**uhc.bundle(records[offset:offset + size], f"https://x/R4?_getpages=a&_getpagesoffset={offset + size}&_count={size}" if more else None), "total": 71}
        return fetch

    def test_a_record_their_server_cannot_send_is_stepped_around(self):
        self.ours = {"1000000000": "TX"}
        for bad_rows in ([55], [3], [55, 57, 12]):
            self.path.unlink(missing_ok=True)
            got = self.run_it(self.broken(bad_rows))
            self.assertEqual(got.kept, {"1000000000": Listing(2026, 1)}, "the plan in the last record is still found")
            self.assertEqual((got.notes["unreadable_records"], got.notes["left_out_with_unreadable"]), (len(bad_rows), []))
        self.path.unlink()
        got = self.run_it(self.broken([0]))
        self.assertEqual((got.kept, got.notes["left_out_with_unreadable"]), ({}, ["1000000000"]), "left out, but reported")

    def test_a_service_that_is_down_still_stops_the_run(self):
        self.ours = {"1000000000": "TX"}
        with self.assertRaises(ServerFaultError):
            self.run_it(self.broken(range(71), down=True))
        with self.assertRaises(ServerFaultError):
            self.run_it(self.broken([55], down=True))

    def test_only_a_server_fault_counts_as_one(self):
        with mock.patch("time.sleep"):
            for error, fault in ((urllib.error.HTTPError("u", 500, "no", {}, None), True), (urllib.error.URLError("offline"), False)):
                with mock.patch("urllib.request.urlopen", side_effect=error):
                    with self.assertRaises(RuntimeError) as caught:
                        http_fetch("https://example.invalid/")
                self.assertEqual(isinstance(caught.exception, ServerFaultError), fault)

    def test_a_trial_is_never_staged(self):
        got = self.run_it(FakeUhc(self.listed), limit=10)
        self.assertEqual((got.checked, got.partial), (10, True))
        client = FakeClient()
        with self.assertRaises(ValueError):
            stage(client, got)
        self.assertEqual(client.runs, [])

    def test_a_refusal_stops_at_once(self):
        with mock.patch("urllib.request.urlopen", side_effect=urllib.error.HTTPError("u", 403, "no", {}, None)) as call:
            with self.assertRaises(RefusedError):
                http_fetch("https://example.invalid/")
        self.assertEqual(call.call_count, 1)


class StageTests(unittest.TestCase):
    summary = Summary(insurer="Plan", checked=3, listed=2, kept={NPIS[1]: Listing(2027, 1), NPIS[0]: Listing(2027, 2)})

    def test_stages_under_one_run(self):
        client = FakeClient()
        self.assertEqual(stage(client, self.summary, log=lambda _m: None), "run-1")
        self.assertEqual(client.staged[0], {"refresh_run_id": "run-1", "npi": NPIS[0], "plan_year": 2027, "plans_in_state": 2})
        self.assertEqual(client.runs[0]["source"], "medicare")
        final = client.calls[-1][1]
        self.assertEqual((final["row_count"], final["metadata"]["staging_state"], final["metadata"]["run_type"], final["metadata"]["insurer"]), (2, "complete", "ma-networks", "Plan"))

    def test_a_failure_marks_the_run_failed_then_deletes_its_rows(self):
        client = FakeClient(fail_staging=True)
        with self.assertRaises(RuntimeError):
            stage(client, self.summary, log=lambda _m: None)
        self.assertEqual([c[0] for c in client.calls], ["update", "delete"])
        self.assertEqual(client.calls[0][1]["status"], "failed")

    def test_nothing_found_stages_nothing(self):
        client = FakeClient()
        with self.assertRaises(RuntimeError):
            stage(client, Summary(insurer="Plan"))
        self.assertEqual(client.runs, [])


class CommandTests(unittest.TestCase):
    def run_main(self, argv, client):
        with mock.patch.object(ma_networks, "load_supabase_config", return_value=object()), \
                mock.patch.object(ma_networks, "SupabaseClient", return_value=client), mock.patch("builtins.print"):
            return ma_networks.main(argv)

    def test_refused_combinations(self):
        for argv in (["uhc"], ["uhc", "--apply"], ["uhc", "--limit", "5", "--apply"], ["uhc", "--limit", "0"], ["file", "--path", "x"],
                     ["file", "--insurer", " ", "--path", "x"], ["fhir", "--insurer", "P", "--path", "x"], ["fhir", "--path", "x", "--terms-checked", "me"], ["fhir-api", "--insurer", "P", "--base", "https://x"], ["fhir-api", "--insurer", "P", "--base", "http://x", "--terms-checked", "me"], ["apply-run"], ["abort-run", "--run", "r"]):
            client = FakeClient()
            self.assertEqual(self.run_main(argv, client), 2, argv)
            self.assertEqual((client.runs, client.rpcs), ([], []))

    def test_file_to_apply(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "f.json"
            path.write_text(json.dumps([facility(NPIS[0], ["SD"])]), encoding="utf-8")
            base = ["file", "--insurer", "Plan", "--path", str(path), "--output-dir", tmp]
            dry = FakeClient({NPIS[0]: "SD"})
            self.assertEqual(self.run_main([*base, "--dry-run"], dry), 0)
            self.assertEqual((dry.runs, dry.staged, dry.rpcs), ([], [], []))
            client = FakeClient({NPIS[0]: "SD"})
            self.assertEqual(self.run_main([*base, "--apply"], client), 0)
            self.assertEqual(client.rpcs, [("apply_ma_network_listings", {"p_run_id": "run-1"})])

    def test_abort(self):
        client = FakeClient()
        self.assertEqual(self.run_main(["abort-run", "--run", "r", "--reason", "bad"], client), 0)
        self.assertEqual(client.rpcs, [("abort_medicare_refresh", {"p_run_id": "r", "p_reason": "bad"})])
        self.assertEqual(client.calls, [("delete", "ma_network_listing_staging", {"refresh_run_id": "eq.r"})])


if __name__ == "__main__":
    unittest.main()
