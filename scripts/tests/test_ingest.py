"""Tests for the NPPES ingestion CLI.

Run from the repository root:

    python3 -m unittest discover -s scripts/tests -t scripts
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
TEST_TMP = Path(os.environ.get('NPPES_TEST_TMP', r'C:\\tmp\\dmedesk-nppes-tests'))
TEST_TMP.mkdir(parents=True, exist_ok=True)
tempfile.tempdir = str(TEST_TMP)

from nppes_ingest import exclusions, normalize, validate  # noqa: E402
from nppes_ingest.ingest import (  # noqa: E402
    RUN_TYPE_DEACTIVATION,
    RUN_TYPE_MONTHLY_FULL,
    IngestOptions,
    read_source_rows,
    run_ingest,
)
from nppes_ingest.mapping import HeaderIndex, map_deactivation_row, map_provider_row  # noqa: E402
from nppes_ingest.validate import (  # noqa: E402
    REASON_BAD_NPI_CHECKSUM,
    REASON_DUPLICATE_NPI,
    REASON_MISSING_NAME,
    REASON_TAXONOMY_FILTERED,
    RowCountError,
    check_expected_row_count,
)

FIXTURES = Path(__file__).resolve().parent / "fixtures"
SAMPLE = FIXTURES / "nppes_sample.csv"
DEACTIVATION_SAMPLE = FIXTURES / "nppes_deactivation_sample.csv"
DME_TAXONOMY = frozenset({"332B00000X"})


def quiet(_message: str) -> None:
    """Swallow CLI progress output during tests."""


class FakeSupabaseClient:
    """Records what would have been written, so staging can be asserted on."""

    def __init__(self, *, fail_on_insert_batch: int | None = None, fail_on_complete_update: bool = False) -> None:
        self.runs: list[dict] = []
        self.staged: list[dict] = []
        self.updates: list[tuple[dict, dict]] = []
        self.deletes: list[dict] = []
        self._insert_calls = 0
        self._fail_on_insert_batch = fail_on_insert_batch
        self._fail_on_complete_update = fail_on_complete_update
        self.staging_conflict_keys: set = set()

    def insert(self, table: str, rows, *, returning: bool = False, ignore_duplicates_on=None):
        if table == "refresh_runs":
            self.runs.append(rows[0])
            return [{"id": "00000000-0000-4000-8000-000000000001"}]
        self.staging_conflict_keys.add(ignore_duplicates_on)
        self._insert_calls += 1
        if self._fail_on_insert_batch is not None and self._insert_calls == self._fail_on_insert_batch:
            raise RuntimeError("simulated staging failure")
        self.staged.extend(rows)
        return []

    def update(self, table: str, filters, values) -> None:
        if (self._fail_on_complete_update and table == 'refresh_runs'
                and values.get('metadata', {}).get('staging_state') == 'complete'):
            raise RuntimeError('simulated finalization failure')
        self.updates.append((filters, values))

    def delete(self, table: str, filters) -> None:
        self.deletes.append(filters)


class NpiValidationTests(unittest.TestCase):
    def test_accepts_real_npis(self) -> None:
        for npi in ("1881462752", "1548921265", "1831477868", "1598747552", "1891506093"):
            self.assertTrue(validate.is_valid_npi(npi), npi)

    def test_rejects_bad_check_digit_and_shape(self) -> None:
        for npi in ("1881462725", "1234567890", "188146275", "18814627XX", ""):
            self.assertFalse(validate.is_valid_npi(npi), npi)


class NormalizationTests(unittest.TestCase):
    def test_first_phone_takes_first_valid_ten_digits(self) -> None:
        self.assertEqual(normalize.first_phone("858-665-2120 / 858-665-0000"), "8586652120")
        self.assertEqual(normalize.first_phone("1-858-665-2120"), "8586652120")
        self.assertEqual(normalize.first_phone("(858) 665-2120 ext 4"), "8586652120")

    def test_first_phone_falls_through_to_later_values(self) -> None:
        self.assertEqual(normalize.first_phone("ext 44", "2035550147"), "2035550147")

    def test_first_phone_rejects_non_phone_numerics(self) -> None:
        self.assertIsNone(normalize.first_phone("92121"))
        self.assertIsNone(normalize.first_phone(""))
        self.assertIsNone(normalize.first_phone(None))

    def test_identity_text_is_punctuation_free_and_uppercased(self) -> None:
        self.assertEqual(normalize.normalize_name(" Genome  Insight, Inc. "), "GENOME INSIGHT INC")

    def test_dates_and_postal_codes(self) -> None:
        self.assertEqual(normalize.date_to_iso(normalize.parse_date("07/06/2026")), "2026-07-06")
        self.assertEqual(normalize.date_to_iso(normalize.parse_date("2026-07-06")), "2026-07-06")
        self.assertIsNone(normalize.parse_date("not a date"))
        self.assertEqual(normalize.normalize_postal_code("921211234"), "92121-1234")
        self.assertEqual(normalize.normalize_postal_code("23434"), "23434")


class MappingTests(unittest.TestCase):
    def _first_row(self) -> tuple[HeaderIndex, dict, int]:
        for number, row, index in read_source_rows(SAMPLE):
            return index, row, number
        raise AssertionError("fixture is empty")

    def test_maps_organization_row(self) -> None:
        index, row, number = self._first_row()
        provider = map_provider_row(index, row, number)
        self.assertEqual(provider.npi, "1881462752")
        self.assertEqual(provider.name, "INOCRAS INC")
        self.assertEqual(provider.normalized_name, "INOCRAS INC")
        self.assertTrue(provider.isorganization)
        self.assertEqual(provider.enumerationtype, "NPI-2")
        self.assertEqual(provider.address_state, "CA")
        self.assertEqual(provider.address_postal_code, "92121-1234")
        self.assertEqual(provider.phone, "8586652120")
        self.assertEqual(provider.authorizedofficial_phone, "8586652120")
        self.assertEqual(provider.lastupdated, "2026-07-06")
        self.assertEqual(provider.status, "active")

    def test_primary_taxonomy_follows_the_switch_not_slot_order(self) -> None:
        index, row, number = self._first_row()
        provider = map_provider_row(index, row, number)
        self.assertEqual(provider.taxonomy_code, "332B00000X")
        self.assertEqual(provider.taxonomy_codes, ["291U00000X", "332B00000X"])

    def test_deactivation_before_reactivation_still_reads_as_deactivated(self) -> None:
        rows = {number: (index, row) for number, row, index in read_source_rows(SAMPLE)}
        index, row = rows[4]  # ADVANCED HOME MEDICAL SUPPLIES INC.
        provider = map_provider_row(index, row, 4)
        self.assertEqual(provider.status, "deactivated")
        self.assertEqual(provider.deactivation_date, "2026-06-01")

    def test_individual_provider_name_comes_from_person_fields(self) -> None:
        rows = {number: (index, row) for number, row, index in read_source_rows(SAMPLE)}
        index, row = rows[5]
        provider = map_provider_row(index, row, 5)
        self.assertEqual(provider.name, "RICK NELSON")
        self.assertFalse(provider.isorganization)

    def test_header_lookup_is_spacing_and_case_insensitive(self) -> None:
        index = HeaderIndex(["  npi  ", "entity type code"])
        self.assertEqual(index.resolve("npi"), "  npi  ")
        self.assertEqual(index.resolve("entity_type_code"), "entity type code")

    def test_deactivation_report_nppes_header_keeps_the_date(self) -> None:
        index = HeaderIndex(["NPI", "NPPES Deactivation Date"])
        provider = map_deactivation_row(index, {"NPI": "1407028269", "NPPES Deactivation Date": "11/08/2026"}, 2)
        self.assertEqual(provider.status, "deactivated")
        self.assertEqual(provider.deactivation_date, "2026-11-08")


class RowCountGuardTests(unittest.TestCase):
    def test_within_tolerance_passes(self) -> None:
        check_expected_row_count(9800, 10000, 5.0)

    def test_outside_tolerance_raises(self) -> None:
        with self.assertRaises(RowCountError):
            check_expected_row_count(4000, 10000, 5.0)

    def test_no_expectation_is_a_no_op(self) -> None:
        check_expected_row_count(1, None, 5.0)


class IngestRunTests(unittest.TestCase):
    def _options(self, tmp: str, **overrides) -> IngestOptions:
        defaults = dict(
            source_path=SAMPLE,
            run_type=RUN_TYPE_MONTHLY_FULL,
            output_dir=Path(tmp),
            taxonomy_codes=DME_TAXONOMY,
            label="test-run",
        )
        defaults.update(overrides)
        return IngestOptions(**defaults)

    def test_stages_only_valid_in_scope_rows(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp), client, log=quiet)

            staged_npis = [row["npi"] for row in client.staged]
            self.assertEqual(staged_npis, ["1881462752", "1598747552", "1831477868"])
            self.assertEqual(result.manifest.status, "staged")
            self.assertEqual(result.manifest.staged_rows, 3)

            reasons = result.manifest.rejections_by_reason
            self.assertEqual(reasons.get(REASON_TAXONOMY_FILTERED), 1)  # the VA podiatry row
            self.assertEqual(reasons.get(REASON_DUPLICATE_NPI), 1)
            self.assertEqual(reasons.get(REASON_BAD_NPI_CHECKSUM), 1)
            self.assertEqual(reasons.get(REASON_MISSING_NAME), 1)

    def test_every_staged_row_carries_the_refresh_run_id(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            run_ingest(self._options(tmp), client, log=quiet)
            run_ids = {row["refresh_run_id"] for row in client.staged}
            self.assertEqual(run_ids, {"00000000-0000-4000-8000-000000000001"})

    def test_staging_insert_survives_a_retried_batch(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            run_ingest(self._options(tmp), client, log=quiet)
            self.assertEqual(client.staging_conflict_keys, {"refresh_run_id,npi"})

    def test_staging_metadata_moves_from_uploading_to_complete(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            run_ingest(self._options(tmp), client, log=quiet)
            self.assertEqual(client.runs[0]['metadata']['staging_state'], 'uploading')
            complete = [values for _filters, values in client.updates
                        if values['metadata']['staging_state'] == 'complete']
            self.assertEqual(len(complete), 1)
            self.assertEqual(complete[0]['metadata']['expected_staged_rows'], 3)
            self.assertEqual(complete[0]['metadata']['staged_rows'], 3)

    def test_finalization_failure_cleans_up_and_marks_run_failed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient(fail_on_complete_update=True)
            with self.assertRaises(RuntimeError):
                run_ingest(self._options(tmp), client, log=quiet)
            self.assertEqual(client.deletes, [{'refresh_run_id': 'eq.00000000-0000-4000-8000-000000000001'}])
            failed = [values for _filters, values in client.updates if values.get('status') == 'failed']
            self.assertEqual(len(failed), 1)
            self.assertEqual(failed[0]['metadata']['staging_state'], 'failed')

    def test_state_filter_narrows_the_release(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            run_ingest(self._options(tmp, states=frozenset({"CT"})), client, log=quiet)
            self.assertEqual([row["npi"] for row in client.staged], ["1598747552"])

    def test_manifest_and_rejects_are_written(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp), client, log=quiet)

            self.assertTrue(result.manifest_path.is_file())
            manifest = json.loads(result.manifest_path.read_text(encoding="utf-8"))
            self.assertEqual(manifest["run_type"], RUN_TYPE_MONTHLY_FULL)
            self.assertEqual(len(manifest["source_checksum"]), 64)
            self.assertEqual(manifest["source_rows"], 7)
            self.assertEqual(manifest["accepted_rows"], 3)
            self.assertEqual(manifest["rejected_rows"], 4)

            self.assertIsNotNone(result.rejects_path)
            rejects = result.rejects_path.read_text(encoding="utf-8").splitlines()
            self.assertEqual(rejects[0], "source_row_number,npi,reason,detail")
            self.assertEqual(len(rejects), 5)

    def test_dry_run_writes_nothing_to_supabase(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            result = run_ingest(self._options(tmp, dry_run=True), None, log=quiet)
            self.assertEqual(result.manifest.status, "dry-run")
            self.assertEqual(result.manifest.staged_rows, 0)
            self.assertIsNone(result.manifest.refresh_run_id)

    def test_failed_staging_is_rolled_back_and_marked_failed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient(fail_on_insert_batch=1)
            with self.assertRaises(RuntimeError):
                run_ingest(self._options(tmp, batch_size=1), client, log=quiet)

            self.assertEqual(client.deletes, [{"refresh_run_id": "eq.00000000-0000-4000-8000-000000000001"}])
            self.assertTrue(any(values.get("status") == "failed" for _filters, values in client.updates))

    def test_truncated_release_is_refused_before_staging(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            with self.assertRaises(RuntimeError):
                run_ingest(self._options(tmp, expect_rows=10000), client, log=quiet)
            self.assertEqual(client.runs, [])
            self.assertEqual(client.staged, [])

    def test_deactivation_file_stages_npi_and_date_only(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(
                self._options(
                    tmp,
                    source_path=DEACTIVATION_SAMPLE,
                    run_type=RUN_TYPE_DEACTIVATION,
                    taxonomy_codes=None,
                ),
                client,
                log=quiet,
            )
            self.assertEqual([row["npi"] for row in client.staged], ["1598747552", "1881462752"])
            self.assertTrue(all(row["status"] == "deactivated" for row in client.staged))
            self.assertTrue(all(row["name"] is None for row in client.staged))
            self.assertEqual(result.manifest.rejections_by_reason.get(REASON_BAD_NPI_CHECKSUM), 1)

    def test_run_type_and_missing_file_are_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                run_ingest(self._options(tmp, run_type="nonsense"), FakeSupabaseClient(), log=quiet)
            with self.assertRaises(FileNotFoundError):
                run_ingest(self._options(tmp, source_path=Path(tmp) / "missing.csv"), FakeSupabaseClient(), log=quiet)


class StreamingIngestTests(unittest.TestCase):
    """The release is staged in batches as it is read, not held in memory."""

    def _options(self, tmp: str, **overrides) -> IngestOptions:
        defaults = dict(
            source_path=SAMPLE,
            run_type=RUN_TYPE_MONTHLY_FULL,
            output_dir=Path(tmp),
            taxonomy_codes=DME_TAXONOMY,
            label="stream-run",
        )
        defaults.update(overrides)
        return IngestOptions(**defaults)

    def test_batches_are_staged_while_reading_under_one_run(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp, batch_size=1), client, log=quiet)
            self.assertEqual(len(client.runs), 1)
            self.assertEqual(client._insert_calls, 3)
            self.assertEqual(result.manifest.staged_rows, 3)
            complete = [v for _f, v in client.updates if v["metadata"]["staging_state"] == "complete"]
            self.assertEqual(complete[0]["metadata"]["expected_staged_rows"], 3)

    def test_no_accepted_rows_creates_no_run(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            with self.assertRaises(RuntimeError):
                run_ingest(self._options(tmp, taxonomy_codes=frozenset({"000000000X"})), client, log=quiet)
            self.assertEqual(client.runs, [])
            self.assertEqual(client.staged, [])

    def test_rejects_file_only_written_when_there_are_rejections(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            result = run_ingest(self._options(tmp, limit=1), FakeSupabaseClient(), log=quiet)
            self.assertIsNone(result.rejects_path)
            self.assertFalse((Path(tmp) / "stream-run.rejects.csv").exists())

    def test_organizations_only_rejects_individuals(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp, organizations_only=True), client, log=quiet)
            self.assertEqual([row["npi"] for row in client.staged], ["1881462752", "1598747552"])
            self.assertEqual(result.manifest.rejections_by_reason.get("individual_provider"), 1)
            self.assertTrue(result.manifest.filters["organizations_only"])

    def test_organizations_only_is_ignored_for_deactivation_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            run_ingest(
                self._options(tmp, source_path=DEACTIVATION_SAMPLE, run_type=RUN_TYPE_DEACTIVATION,
                              taxonomy_codes=None, organizations_only=True),
                client, log=quiet,
            )
            self.assertEqual([row["npi"] for row in client.staged], ["1598747552", "1881462752"])

    def test_exclude_keywords_reject_matching_names(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp, organizations_only=True, exclude_keywords=("inocras",)), client, log=quiet)
            self.assertNotIn("1881462752", [row["npi"] for row in client.staged])
            self.assertEqual(result.manifest.rejections_by_reason.get("keyword_excluded"), 2)  # fixture has a duplicate INOCRAS row
            self.assertEqual(result.manifest.filters["exclude_keywords"], ["inocras"])

    def test_exclude_keywords_are_ignored_for_deactivation_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            run_ingest(
                self._options(tmp, source_path=DEACTIVATION_SAMPLE, run_type=RUN_TYPE_DEACTIVATION,
                              taxonomy_codes=None, exclude_keywords=("inocras",)),
                client, log=quiet,
            )
            self.assertEqual([row["npi"] for row in client.staged], ["1598747552", "1881462752"])

    def test_load_exclude_keywords_merges_inline_and_file(self) -> None:
        from nppes_ingest.cli import load_exclude_keywords

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "kw.txt"
            path.write_text("# comment\nHospital\n\n  Lin Care Inc \n", encoding="utf-8")
            self.assertEqual(load_exclude_keywords("Clinic, hospital", path), ("clinic", "hospital", "lin care inc"))
            self.assertIsNone(load_exclude_keywords(None, None))

    def test_cli_applies_the_default_keyword_file_unless_disabled(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        captured = {}

        def fake_run_ingest(options, client):
            captured["options"] = options
            raise RuntimeError("stop")

        base = [str(SAMPLE), "--run-type", RUN_TYPE_MONTHLY_FULL, "--taxonomy-codes", "332B00000X", "--dry-run"]
        with mock.patch.object(cli, "run_ingest", side_effect=fake_run_ingest), mock.patch("builtins.print"):
            cli.main(base)
            self.assertIn("hospital", captured["options"].exclude_keywords)
            cli.main(base + ["--no-exclude-keywords"])
            self.assertIsNone(captured["options"].exclude_keywords)
            cli.main([str(DEACTIVATION_SAMPLE), "--run-type", RUN_TYPE_DEACTIVATION, "--dry-run"])
            self.assertIsNone(captured["options"].exclude_keywords)

    def test_cli_defaults_to_organizations_only(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        captured = {}

        def fake_run_ingest(options, client):
            captured["options"] = options
            raise RuntimeError("stop")

        with mock.patch.object(cli, "run_ingest", side_effect=fake_run_ingest), mock.patch("builtins.print"):
            cli.main([str(SAMPLE), "--run-type", RUN_TYPE_MONTHLY_FULL, "--taxonomy-codes", "332B00000X", "--dry-run"])
            self.assertTrue(captured["options"].organizations_only)
            cli.main([str(SAMPLE), "--run-type", RUN_TYPE_MONTHLY_FULL, "--taxonomy-codes", "332B00000X", "--dry-run", "--include-individuals"])
            self.assertFalse(captured["options"].organizations_only)

    def test_skip_checksum_identifies_the_file_without_hashing_it(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp, skip_checksum=True), client, log=quiet)
            checksum = result.manifest.source_checksum
            self.assertTrue(checksum.startswith("nohash:nppes_sample.csv:"), checksum)
            self.assertNotEqual(checksum, "")
            self.assertEqual(result.manifest.staged_rows, 3)

    def test_skip_checksum_still_refuses_a_truncated_file_after_reading(self) -> None:
        """Without a pre-pass there is no line count, so the guard runs after reading.

        Whatever was staged on the way is rolled back, so a truncated release
        still never ends up looking like a complete one.
        """
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            with self.assertRaises(RuntimeError):
                run_ingest(self._options(tmp, skip_checksum=True, expect_rows=10000, batch_size=1), client, log=quiet)
            self.assertEqual(client.deletes, [{"refresh_run_id": "eq.00000000-0000-4000-8000-000000000001"}])
            self.assertTrue(any(values.get("status") == "failed" for _f, values in client.updates))
            self.assertFalse(
                any(values.get("metadata", {}).get("staging_state") == "complete" for _f, values in client.updates)
            )

    def test_matching_expected_row_count_is_accepted(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = FakeSupabaseClient()
            result = run_ingest(self._options(tmp, expect_rows=7, row_count_tolerance=0), client, log=quiet)
            self.assertEqual(result.manifest.status, "staged")


class ChecksumProgressTests(unittest.TestCase):
    def test_reports_progress_and_matches_plain_checksum(self) -> None:
        from unittest import mock

        from nppes_ingest import manifest

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "big.csv"
            path.write_bytes(b"header\n" + b"row,1\n" * 50_000)
            messages: list[str] = []
            with mock.patch.object(manifest, "PROGRESS_EVERY_BYTES", 64 * 1024), \
                    mock.patch.object(manifest, "CHECKSUM_CHUNK_BYTES", 32 * 1024):
                checksum, lines = manifest.file_checksum_and_lines(path, log=messages.append)
            self.assertEqual(lines, 50_001)
            self.assertEqual(checksum, manifest.file_checksum(path))
            self.assertTrue(messages and "checksummed" in messages[0] and "min left" in messages[0])


SYNC_DONE = {"processed": 0, "leads_updated": 0, "alerts": 0, "remaining": 0, "done": True}


class FakeApplyClient:
    def __init__(self, batches, lead_sync=None) -> None:
        self.batches = list(batches)
        self.lead_sync = list(lead_sync) if lead_sync is not None else [SYNC_DONE]
        self.calls: list[tuple[str, dict]] = []

    def rpc(self, function: str, params=None):
        self.calls.append((function, params))
        if function == "apply_nppes_refresh_batch":
            return self.batches.pop(0)
        if function == "finish_nppes_apply":
            return {"status": "applied"}
        if function == "apply_provider_changes_to_leads":
            return self.lead_sync.pop(0)
        if function == "reset_lead_sync":
            return {"run_id": params["p_run_id"], "cleared_cursor": "1999999999", "was_complete": True}
        if function == "refresh_npi_identity_keys":
            return {"processed": 0, "written": 0, "last_npi": None, "done": True}
        if function == "start_registry_match_build":
            return "build-1"
        if function == "build_registry_match_shard":
            return {"shard": params["p_shard"], "pairs": 0, "big_buckets": 0}
        if function == "finish_registry_match_build":
            return {"pairs": 0, "new_pairs": 0, "removed_pairs": 0, "big_buckets": 0}
        if function == "restore_merged_groups":
            return {"dry_run": False, "found": 3, "joined": 2, "skipped": [{"reason": "different owners"}]}
        if function == "clear_applied_nppes_staging":
            return {"mode": "truncate", "removed": 3, "kept": 0}
        raise AssertionError(function)


class RegistryMatchTests(unittest.TestCase):
    def test_keys_are_refreshed_in_batches_then_every_shard_is_built_then_finished(self) -> None:
        from nppes_ingest.registry_match import run_registry_match

        class Client(FakeApplyClient):
            def __init__(self) -> None:
                super().__init__([])
                self.key_batches = [
                    {"processed": 2, "written": 2, "last_npi": "1000000002", "done": False},
                    {"processed": 1, "written": 0, "last_npi": "1000000003", "done": True},
                ]

            def rpc(self, function: str, params=None):
                if function == "refresh_npi_identity_keys":
                    self.calls.append((function, params))
                    return self.key_batches.pop(0)
                return super().rpc(function, params)

        client = Client()
        summary = run_registry_match(client, key_batch_size=2, shards=3, log=quiet)
        self.assertEqual(summary["pairs"], 0)
        self.assertEqual([c[0] for c in client.calls], [
            "refresh_npi_identity_keys", "refresh_npi_identity_keys",
            "start_registry_match_build",
            "build_registry_match_shard", "build_registry_match_shard", "build_registry_match_shard",
            "finish_registry_match_build",
        ])
        # The second key batch resumes after the first batch's last NPI.
        self.assertEqual(client.calls[1][1], {"p_after": "1000000002", "p_batch_size": 2})
        self.assertEqual([c[1]["p_shard"] for c in client.calls[3:6]], [0, 1, 2])

    def test_missing_sql_is_skipped_not_failed(self) -> None:
        from nppes_ingest.registry_match import run_registry_match

        class NoSql(FakeApplyClient):
            def rpc(self, function: str, params=None):
                raise RuntimeError("PGRST202: Could not find the function public.refresh_npi_identity_keys")

        messages: list[str] = []
        self.assertIsNone(run_registry_match(NoSql([]), log=messages.append))
        self.assertTrue(any("sql/030" in m for m in messages), messages)

    def test_a_key_batch_without_a_cursor_is_refused(self) -> None:
        from nppes_ingest.registry_match import run_registry_match

        class Stuck(FakeApplyClient):
            def rpc(self, function: str, params=None):
                return {"processed": 5, "written": 0, "last_npi": None, "done": False}

        with self.assertRaises(RuntimeError):
            run_registry_match(Stuck([]), log=quiet)

    def test_cli_runs_it_after_apply_unless_skipped(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        for extra, expected in (([], True), (["--skip-registry-match"], False)):
            fake = FakeApplyClient([{"processed": 1, "remaining": 0}])
            with mock.patch.object(cli, "load_supabase_config", return_value=object()), \
                    mock.patch.object(cli, "SupabaseClient", return_value=fake), \
                    mock.patch("builtins.print"):
                self.assertEqual(cli.main(["--apply-run", "run-9", *extra]), 0)
            self.assertEqual("refresh_npi_identity_keys" in [c[0] for c in fake.calls], expected)

    def test_match_registry_is_used_on_its_own(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        with mock.patch("builtins.print"):
            self.assertEqual(cli.main(["--match-registry", "--apply-run", "x"]), 2)


class ApplyRunTests(unittest.TestCase):
    def test_loops_until_nothing_remains_then_finishes(self) -> None:
        from nppes_ingest.apply import run_apply

        client = FakeApplyClient([
            {"processed": 2, "inserted": 1, "updated": 1, "unchanged": 0, "skipped": 0, "changed_fields": 3, "remaining": 1},
            {"processed": 1, "inserted": 0, "updated": 0, "unchanged": 1, "skipped": 0, "changed_fields": 0, "remaining": 0},
        ])
        result = run_apply(client, "run-1", batch_size=2, log=quiet)
        self.assertEqual(result.batches, 2)
        self.assertEqual(result.totals["processed"], 3)
        self.assertEqual(result.totals["changed_fields"], 3)
        self.assertEqual(result.finish, {"status": "applied"})
        self.assertEqual(client.calls[0], ("apply_nppes_refresh_batch", {"p_run_id": "run-1", "p_batch_size": 2}))
        # The run is finished before the claimed-lead sync reads from npi_records.
        self.assertEqual([call[0] for call in client.calls], [
            "apply_nppes_refresh_batch", "apply_nppes_refresh_batch",
            "finish_nppes_apply", "apply_provider_changes_to_leads",
            "restore_merged_groups", "clear_applied_nppes_staging",
        ])

    def test_staging_is_freed_after_apply_and_a_missing_sql_060_does_not_fail_it(self) -> None:
        from nppes_ingest.apply import run_apply

        class NoSql060(FakeApplyClient):
            def rpc(self, function: str, params=None):
                if function == "clear_applied_nppes_staging":
                    raise RuntimeError("PGRST202: Could not find the function public.clear_applied_nppes_staging")
                return super().rpc(function, params)

        messages: list[str] = []
        result = run_apply(NoSql060([{"processed": 1, "remaining": 0}]), "run-1", log=messages.append)
        self.assertEqual(result.finish, {"status": "applied"})
        self.assertTrue(any("sql/060" in m for m in messages), messages)

        messages.clear()
        run_apply(FakeApplyClient([{"processed": 1, "remaining": 0}]), "run-1", log=messages.append)
        self.assertTrue(any("Freed staging: 3 rows" in m for m in messages), messages)

    def test_earlier_merges_are_restored_and_a_failure_does_not_fail_the_apply(self) -> None:
        from nppes_ingest.apply import run_apply

        class Broken(FakeApplyClient):
            error = ""

            def rpc(self, function: str, params=None):
                if function == "restore_merged_groups":
                    raise RuntimeError(self.error)
                return super().rpc(function, params)

        messages: list[str] = []
        client = FakeApplyClient([{"processed": 1, "remaining": 0}])
        run_apply(client, "run-1", log=messages.append)
        self.assertIn(("restore_merged_groups", {"p_dry_run": False}), client.calls)
        self.assertTrue(any("2 pairs re-joined, 1 left" in m for m in messages), messages)

        for error, expected in (
            ("PGRST202: Could not find the function public.restore_merged_groups", "sql/062"),
            ("connection reset", "the apply itself is done"),
        ):
            messages.clear()
            broken = Broken([{"processed": 1, "remaining": 0}])
            broken.error = error
            result = run_apply(broken, "run-1", log=messages.append)
            self.assertEqual(result.finish, {"status": "applied"})
            self.assertTrue(any(expected in m for m in messages), messages)
            self.assertEqual(broken.calls[-1][0], "clear_applied_nppes_staging")

    def test_unexpected_response_and_batch_cap(self) -> None:
        from nppes_ingest.apply import run_apply

        with self.assertRaises(RuntimeError):
            run_apply(FakeApplyClient([[]]), "run-1", log=quiet)
        with self.assertRaises(RuntimeError):
            run_apply(FakeApplyClient([{"processed": 1, "remaining": 5}] * 3), "run-1", log=quiet, max_batches=2)
        with self.assertRaises(ValueError):
            run_apply(FakeApplyClient([]), "run-1", batch_size=0, log=quiet)

    def test_statement_timeout_reduces_batch_size_and_retries(self) -> None:
        from nppes_ingest.apply import run_apply

        class TimeoutClient(FakeApplyClient):
            def __init__(self) -> None:
                super().__init__([{"processed": 1, "remaining": 0}])
                self.timed_out = False

            def rpc(self, function: str, params=None):
                if function == "apply_nppes_refresh_batch" and not self.timed_out:
                    self.calls.append((function, params))
                    self.timed_out = True
                    raise RuntimeError("canceling statement due to statement timeout (57014)")
                return super().rpc(function, params)

        client = TimeoutClient()
        result = run_apply(client, "run-1", batch_size=200, log=quiet)
        self.assertEqual(result.batches, 1)
        # First call timed out with size 200; second call retried with size 100
        self.assertEqual(client.calls[0], ("apply_nppes_refresh_batch", {"p_run_id": "run-1", "p_batch_size": 200}))
        self.assertEqual(client.calls[1], ("apply_nppes_refresh_batch", {"p_run_id": "run-1", "p_batch_size": 100}))



class LeadSyncTests(unittest.TestCase):
    """The second half of a refresh: claimed leads follow the release."""

    def test_apply_syncs_claimed_leads_when_it_finishes(self) -> None:
        from nppes_ingest.apply import run_apply

        client = FakeApplyClient(
            [{"processed": 1, "remaining": 0}],
            lead_sync=[
                {"processed": 2, "leads_updated": 2, "alerts": 1, "remaining": 1, "done": False},
                {"processed": 1, "leads_updated": 1, "alerts": 0, "remaining": 0, "done": True},
            ],
        )
        result = run_apply(client, "run-1", batch_size=10, log=quiet)
        self.assertEqual(result.lead_sync, {"processed": 3, "leads_updated": 3, "alerts": 1})
        # The sync runs only once npi_records is up to date.
        self.assertEqual(client.calls[-5][0], "finish_nppes_apply")
        self.assertEqual(client.calls[-3][0], "apply_provider_changes_to_leads")
        # Staging is freed only after everything that could still need it.
        self.assertEqual(client.calls[-1][0], "clear_applied_nppes_staging")

    def test_sync_can_be_skipped(self) -> None:
        from nppes_ingest.apply import run_apply

        client = FakeApplyClient([{"processed": 1, "remaining": 0}])
        result = run_apply(client, "run-1", log=quiet, sync_leads=False)
        self.assertIsNone(result.lead_sync)
        self.assertNotIn("apply_provider_changes_to_leads", [call[0] for call in client.calls])

    def test_an_uninstalled_sync_does_not_fail_the_apply(self) -> None:
        from nppes_ingest.apply import run_apply

        class NoSyncFunction(FakeApplyClient):
            def rpc(self, function: str, params=None):
                if function == "apply_provider_changes_to_leads":
                    self.calls.append((function, params))
                    raise RuntimeError(
                        "PGRST202: Could not find the function public.apply_provider_changes_to_leads "
                        "in the schema cache"
                    )
                return super().rpc(function, params)

        messages: list[str] = []
        client = NoSyncFunction([{"processed": 1, "remaining": 0}])
        result = run_apply(client, "run-7", log=messages.append)
        self.assertEqual(result.totals["processed"], 1)  # the apply itself still succeeded
        self.assertIsNone(result.lead_sync)
        self.assertTrue(any("sql/015" in m and "--apply-run run-7" in m for m in messages), messages)

    def test_applying_a_finished_run_syncs_its_leads_instead_of_failing(self) -> None:
        """How a release applied before the sync existed gets its alerts."""
        from nppes_ingest.apply import run_apply

        class AlreadyApplied(FakeApplyClient):
            def rpc(self, function: str, params=None):
                if function == "apply_nppes_refresh_batch":
                    self.calls.append((function, params))
                    raise RuntimeError(
                        "refresh run 45cff87f must be a staged, complete NPPES run to apply"
                    )
                return super().rpc(function, params)

        client = AlreadyApplied([], lead_sync=[{"processed": 3, "leads_updated": 3, "alerts": 2, "remaining": 0, "done": True}])
        result = run_apply(client, "45cff87f", log=quiet)
        self.assertTrue(result.already_applied)
        self.assertEqual(result.lead_sync, {"processed": 3, "leads_updated": 3, "alerts": 2})
        self.assertNotIn("finish_nppes_apply", [call[0] for call in client.calls])

    def test_a_mid_run_apply_failure_still_raises(self) -> None:
        """Only the very first batch can mean "this run is already done"."""
        from nppes_ingest.apply import run_apply

        class FailsLater(FakeApplyClient):
            def rpc(self, function: str, params=None):
                if function == "apply_nppes_refresh_batch" and self.calls:
                    raise RuntimeError("refresh run x must be a staged, complete NPPES run to apply")
                return super().rpc(function, params)

        with self.assertRaises(RuntimeError):
            run_apply(FailsLater([{"processed": 1, "remaining": 1}] * 2), "run-1", log=quiet)

    def test_a_real_sync_failure_is_not_swallowed(self) -> None:
        from nppes_ingest.apply import run_apply

        class BrokenSync(FakeApplyClient):
            def rpc(self, function: str, params=None):
                if function == "apply_provider_changes_to_leads":
                    raise RuntimeError("deadlock detected")
                return super().rpc(function, params)

        with self.assertRaises(RuntimeError):
            run_apply(BrokenSync([{"processed": 1, "remaining": 0}]), "run-1", log=quiet)

    def test_a_second_sync_says_how_to_run_it_again(self) -> None:
        """The cursor can't tell "nothing to do" from "done before"."""
        from nppes_ingest.apply import run_lead_sync

        messages: list[str] = []
        totals = run_lead_sync(FakeApplyClient([]), "run-5", log=messages.append)
        self.assertEqual(totals, {"processed": 0, "leads_updated": 0, "alerts": 0})
        self.assertTrue(any("--sync-run run-5 --restart" in m for m in messages), messages)
        self.assertFalse(any("refreshed from the release" in m for m in messages), messages)

    def test_restart_clears_the_cursor_first(self) -> None:
        from nppes_ingest.apply import run_lead_sync

        messages: list[str] = []
        client = FakeApplyClient([], lead_sync=[{"processed": 2, "leads_updated": 2, "alerts": 1, "remaining": 0, "done": True}])
        totals = run_lead_sync(client, "run-5", log=messages.append, restart=True)
        self.assertEqual([call[0] for call in client.calls], ["reset_lead_sync", "apply_provider_changes_to_leads"])
        self.assertEqual(totals["leads_updated"], 2)
        self.assertTrue(any("1999999999" in m for m in messages), messages)

    def test_restart_without_sql_017_says_so(self) -> None:
        from nppes_ingest.apply import run_lead_sync

        class NoReset(FakeApplyClient):
            def rpc(self, function: str, params=None):
                if function == "reset_lead_sync":
                    raise RuntimeError("PGRST202: Could not find the function public.reset_lead_sync")
                return super().rpc(function, params)

        with self.assertRaises(RuntimeError) as caught:
            run_lead_sync(NoReset([]), "run-5", log=quiet, restart=True)
        self.assertIn("sql/017", str(caught.exception))

    def test_an_unexpected_sync_response_is_refused(self) -> None:
        from nppes_ingest.apply import run_lead_sync

        with self.assertRaises(RuntimeError):
            run_lead_sync(FakeApplyClient([], lead_sync=[["not", "a", "dict"]]), "run-1", log=quiet)


class CliApplyTests(unittest.TestCase):
    def test_apply_run_drives_the_batches(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        fake = FakeApplyClient([{"processed": 1, "remaining": 0}])
        with mock.patch.object(cli, "load_supabase_config", return_value=object()), \
                mock.patch.object(cli, "SupabaseClient", return_value=fake), \
                mock.patch("builtins.print"):
            code = cli.main(["--apply-run", "run-9", "--apply-batch-size", "250"])
        self.assertEqual(code, 0)
        self.assertEqual(fake.calls[0], ("apply_nppes_refresh_batch", {"p_run_id": "run-9", "p_batch_size": 250}))
        self.assertIn("apply_provider_changes_to_leads", [call[0] for call in fake.calls])

    def test_skip_lead_sync_leaves_claimed_leads_alone(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        fake = FakeApplyClient([{"processed": 1, "remaining": 0}])
        with mock.patch.object(cli, "load_supabase_config", return_value=object()), \
                mock.patch.object(cli, "SupabaseClient", return_value=fake), \
                mock.patch("builtins.print"):
            code = cli.main(["--apply-run", "run-9", "--skip-lead-sync"])
        self.assertEqual(code, 0)
        self.assertNotIn("apply_provider_changes_to_leads", [call[0] for call in fake.calls])

    def test_sync_run_only_syncs(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        fake = FakeApplyClient([])
        with mock.patch.object(cli, "load_supabase_config", return_value=object()),                 mock.patch.object(cli, "SupabaseClient", return_value=fake),                 mock.patch("builtins.print"):
            code = cli.main(["--sync-run", "45cff87f"])
        self.assertEqual(code, 0)
        self.assertEqual([call[0] for call in fake.calls], ["apply_provider_changes_to_leads"])

    def test_sync_run_reports_when_the_sql_is_missing(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        class NoSyncFunction(FakeApplyClient):
            def rpc(self, function: str, params=None):
                raise RuntimeError("PGRST202: Could not find the function public.apply_provider_changes_to_leads")

        with mock.patch.object(cli, "load_supabase_config", return_value=object()),                 mock.patch.object(cli, "SupabaseClient", return_value=NoSyncFunction([])),                 mock.patch("builtins.print"):
            code = cli.main(["--sync-run", "45cff87f"])
        self.assertEqual(code, 1)

    def test_restart_belongs_to_sync_run(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        with mock.patch("builtins.print"):
            self.assertEqual(cli.main(["--apply-run", "run-9", "--restart"]), 2)

    def test_sync_run_passes_restart_through(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        fake = FakeApplyClient([])
        with mock.patch.object(cli, "load_supabase_config", return_value=object()),                 mock.patch.object(cli, "SupabaseClient", return_value=fake),                 mock.patch("builtins.print"):
            code = cli.main(["--sync-run", "run-9", "--restart"])
        self.assertEqual(code, 0)
        self.assertEqual(fake.calls[0][0], "reset_lead_sync")

    def test_sync_run_is_used_on_its_own(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        with mock.patch("builtins.print"):
            self.assertEqual(cli.main(["--sync-run", "a", "--apply-run", "b"]), 2)

    def test_unreadable_source_is_a_clean_error(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        denied = PermissionError(5, "Access is denied", r"\\server\share\file.csv")
        with mock.patch.object(cli, "run_ingest", side_effect=denied), mock.patch("builtins.print") as printed:
            code = cli.main([str(SAMPLE), "--run-type", RUN_TYPE_MONTHLY_FULL, "--taxonomy-codes", "332B00000X", "--dry-run"])
        self.assertEqual(code, 1)
        self.assertIn("permission denied", printed.call_args[0][0])

    def test_apply_is_refused_with_dry_run_and_with_a_source(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        with mock.patch("builtins.print"):
            self.assertEqual(cli.main(["--apply-run", "run-9", str(SAMPLE)]), 2)
        with mock.patch.object(cli, "load_supabase_config", return_value=object()), \
                mock.patch.object(cli, "SupabaseClient", return_value=object()), \
                mock.patch("builtins.print"):
            code = cli.main([str(SAMPLE), "--run-type", RUN_TYPE_MONTHLY_FULL, "--taxonomy-codes", "332B00000X", "--dry-run", "--apply"])
        self.assertEqual(code, 2)


class ExclusionHelperTests(unittest.TestCase):
    class Client:
        """Stands in for sql/042 and sql/044: counts down as batches are applied."""

        def __init__(self, to_exclude=12, removable=7, installed=True):
            self.to_exclude, self.removable, self.installed = to_exclude, removable, installed
            self.calls = []

        def rpc(self, function, params=None):
            self.calls.append((function, dict(params or {})))
            if not self.installed:
                raise RuntimeError("PGRST202 Could not find the function")
            params = params or {}
            if function == "apply_exclusion_keywords":
                done = 0
                if not params["p_dry_run"]:
                    done = min(params["p_batch"], self.to_exclude)
                    self.to_exclude -= done
                return {"to_exclude": self.to_exclude + done, "skipped_rep_held": 2, "to_release": 0,
                        "excluded_this_call": done, "released_this_call": 0, "remaining_to_exclude": self.to_exclude}
            deleted = 0
            if not params["p_dry_run"]:
                assert params["p_confirm"] == "delete excluded providers"
                deleted = min(params["p_batch"], self.removable)
                self.removable -= deleted
            return {"removable_now": self.removable + deleted, "kept_because_of_leads_or_groups": 3,
                    "deleted_npi_records": deleted, "remaining": self.removable}

    def test_apply_exclusions_batches_until_nothing_remains(self) -> None:
        client = self.Client(to_exclude=12)
        result = exclusions.run_apply_exclusions(client, ("a", "b"), batch_size=5, log=quiet)
        self.assertEqual(result["remaining_to_exclude"], 0)
        real = [c for c in client.calls if not c[1]["p_dry_run"]]
        self.assertEqual(len(real), 3)  # 5 + 5 + 2

    def test_apply_exclusions_dry_run_changes_nothing(self) -> None:
        client = self.Client()
        exclusions.run_apply_exclusions(client, ("a",), dry_run=True, log=quiet)
        self.assertTrue(all(c[1]["p_dry_run"] for c in client.calls))

    def test_missing_sql_is_reported_not_raised(self) -> None:
        self.assertIsNone(exclusions.run_apply_exclusions(self.Client(installed=False), ("a",), log=quiet))
        self.assertIsNone(exclusions.run_remove_excluded(self.Client(installed=False), log=quiet))

    def test_remove_excluded_is_a_preview_unless_confirmed(self) -> None:
        client = self.Client(removable=7)
        exclusions.run_remove_excluded(client, log=quiet)
        self.assertTrue(all(c[1]["p_dry_run"] for c in client.calls))
        exclusions.run_remove_excluded(client, confirmed=True, batch_size=3, log=quiet)
        self.assertEqual(client.removable, 0)

    def test_cli_modes(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        client = self.Client()
        with mock.patch.object(cli, "load_supabase_config", return_value=object()),                 mock.patch.object(cli, "SupabaseClient", return_value=client), mock.patch("builtins.print"):
            self.assertEqual(cli.main(["--apply-exclusions", "--dry-run"]), 0)
            self.assertTrue(all(c[1]["p_dry_run"] for c in client.calls))
            client.calls.clear()
            self.assertEqual(cli.main(["--remove-excluded"]), 0)  # preview only
            self.assertTrue(all(c[1]["p_dry_run"] for c in client.calls))
            self.assertEqual(cli.main(["--apply-exclusions", "--remove-excluded"]), 2)
            self.assertEqual(cli.main(["--apply-exclusions", "--yes-delete"]), 2)
            self.assertEqual(cli.main(["--apply-exclusions", str(SAMPLE)]), 2)

    def test_apply_run_flags_renames_unless_skipped(self) -> None:
        from unittest import mock

        from nppes_ingest import cli

        for extra, expect_flagging in (([], True), (["--skip-exclusions"], False), (["--no-exclude-keywords"], False)):
            client = self.Client()
            with mock.patch.object(cli, "load_supabase_config", return_value=object()),                     mock.patch.object(cli, "SupabaseClient", return_value=client),                     mock.patch.object(cli, "run_apply"), mock.patch.object(cli, "run_registry_match"),                     mock.patch("builtins.print"):
                self.assertEqual(cli.main(["--apply-run", "run-9", *extra]), 0)
            self.assertEqual(any(c[0] == "apply_exclusion_keywords" for c in client.calls), expect_flagging, extra)


if __name__ == "__main__":
    unittest.main()



