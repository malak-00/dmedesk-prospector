"""SupabaseClient request shaping (no network)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from nppes_ingest.config import SupabaseConfig  # noqa: E402
from nppes_ingest.supabase_rest import SupabaseClient  # noqa: E402


class InsertTests(unittest.TestCase):
    def _client(self):
        client = SupabaseClient(SupabaseConfig(url="https://example.supabase.co", service_role_key="test"))
        calls = []
        client._request = lambda method, path, **kw: calls.append((method, path, kw)) or None
        return client, calls

    def test_plain_insert_fails_on_conflict(self):
        client, calls = self._client()
        client.insert("t", [{"a": 1}])
        method, path, kw = calls[0]
        self.assertEqual((method, path), ("POST", "t"))
        self.assertEqual(kw["prefer"], "return=minimal")
        self.assertIsNone(kw["params"])

    def test_ignore_duplicates_sets_on_conflict_and_resolution(self):
        client, calls = self._client()
        client.insert("staging", [{"npi": "1"}], ignore_duplicates_on="refresh_run_id,npi")
        _, _, kw = calls[0]
        self.assertEqual(kw["params"], {"on_conflict": "refresh_run_id,npi"})
        self.assertEqual(kw["prefer"], "return=minimal,resolution=ignore-duplicates")


if __name__ == "__main__":
    unittest.main()
