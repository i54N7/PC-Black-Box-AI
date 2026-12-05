"""Portable release checks for local export (no Windows hardware required)."""
import csv
import json
import tempfile
import unittest
from pathlib import Path

from recording import Recording


class ExportTests(unittest.TestCase):
    def test_full_session_and_integrity(self):
        with tempfile.TemporaryDirectory() as directory:
            stamp = "2026-12-05T12:00:00.000Z"
            store = Recording(Path(directory) / "recordings.sqlite3", stamp, b"x" * 32)
            try:
                session = store.start(stamp)
                for i in range(241):
                    store.save({"timestamp": stamp, "cpu": i % 101, "ram": 40,
                                "gpu": None, "storage": 20,
                                "cpu_detail": {"temperature_c": 60}}, i)
                with self.assertRaisesRegex(ValueError, "recording_active"):
                    store.export(session, "json")
                store.stop(stamp, "user")
                result = store.export(session, "json")
                rows = json.loads((store.export_dir / result["filename"]).read_text())
                self.assertEqual(result["samples"], 241)
                self.assertEqual(len(rows), 241)
                self.assertEqual([r["sequence"] for r in rows], sorted(r["sequence"] for r in rows))
                self.assertIsNone(rows[0]["gpu"])
                self.assertEqual(rows[0]["disk"], 20)
                self.assertEqual(rows[0]["cpuTempC"], 60)
                result = store.export(session, "csv")
                with (store.export_dir / result["filename"]).open(newline="", encoding="utf-8") as stream:
                    self.assertEqual(len(list(csv.DictReader(stream))), 241)
                with store.db:
                    store.db.execute("UPDATE samples SET evidence_tag='bad' WHERE sequence=(SELECT MIN(sequence) FROM samples)")
                before = set(store.export_dir.iterdir())
                with self.assertRaisesRegex(ValueError, "export_unverified"):
                    store.export(session, "json")
                self.assertEqual(set(store.export_dir.iterdir()), before)
            finally:
                store.close()


if __name__ == "__main__":
    unittest.main()
