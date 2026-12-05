"""Capture/replay integration and migration tests, without hardware dependencies."""
from contextlib import closing
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from recording import Recording, SCHEMA
from evidence_key import load_for_archive

KEY = bytes(range(32))
T0 = "2026-12-05T12:00:00.000Z"
T1 = "2026-12-05T12:00:01.000Z"
T2 = "2026-12-05T12:00:02.000Z"


def sample(stamp=T1):
    return dict(timestamp=stamp, cpu=10, ram=20, gpu=None, storage=30)


class FakeProtector:
    def protect(self, data):
        return b"test:" + data

    def unprotect(self, data):
        if not data.startswith(b"test:"):
            raise ValueError("invalid")
        return data[5:]


class EvidenceRecordingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "recordings.sqlite3"

    def open(self, key=KEY):
        store = Recording(self.path, T0, key)
        self.addCleanup(store.close)
        return store

    def test_capture_and_tamper(self):
        store = self.open()
        session = store.start(T0)
        store.save(sample(), 1)
        store.stop(T2, "user")
        self.assertEqual(store.history(session)["integrity"], "authenticated_rows")
        with store.db:
            store.db.execute("UPDATE samples SET payload=?", ('{"cpu":99}',))
        self.assertEqual(store.db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        self.assertEqual(store.history(session), dict(samples=[],before=None,integrity="mismatch"))

    def test_tag_and_metadata_tampering(self):
        for sql in ("UPDATE samples SET evidence_tag=NULL",
                    "UPDATE samples SET gap_ms=123",
                    "UPDATE sessions SET started_at='2026-12-05T12:00:09.000Z'"):
            with self.subTest(sql=sql):
                with tempfile.TemporaryDirectory() as root:
                    store = Recording(Path(root)/"recordings.sqlite3", T0, KEY)
                    try:
                        ident = store.start(T0)
                        store.save(sample(), 1)
                        with store.db:
                            store.db.execute(sql)
                        self.assertEqual(store.history(ident)["integrity"], "mismatch")
                    finally:
                        store.close()

    def test_legacy_migration_does_not_sign(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executescript(SCHEMA + "PRAGMA user_version=1;")
            db.execute("INSERT INTO sessions(started_at,ended_at,end_reason) VALUES (?,?,?)",(T0,T2,"user"))
            db.execute("INSERT INTO samples(session,timestamp,payload) VALUES (1,?,?)",
                       (T1,'{"cpu":10,"ram":20,"gpu":null,"storage":30}'))
        store = self.open()
        self.assertEqual(store.history(1)["integrity"], "legacy_unverified")
        self.assertIsNone(store.db.execute("SELECT evidence_tag FROM samples").fetchone()[0])
        self.assertEqual(store.db.execute("PRAGMA user_version").fetchone()[0], 2)
        ident = store.start(T2)
        store.save(sample(T2), 1)
        self.assertEqual(store.history(ident)["integrity"], "authenticated_rows")

    def test_retention_does_not_invalidate_surviving_rows(self):
        store = self.open()
        with patch("recording.MAX_SAMPLES", 2):
            ident = store.start(T0)
            for clock in (1, 12, 23):
                store.save(sample(), clock)
        page = store.history(ident)
        self.assertEqual(page["integrity"], "authenticated_rows")
        self.assertEqual([r["sequence"] for r in page["samples"]], [2,3])

    def test_missing_key_no_recording_and_no_reprovision(self):
        root = self.path.parent
        key = load_for_archive(root, FakeProtector())
        store = Recording(self.path, T0, key)
        try:
            ident = store.start(T0)
            store.save(sample(), 1)
        finally:
            store.close()
        (root/"evidence-key.dpapi").unlink()
        with self.assertRaisesRegex(ValueError,"evidence_key_missing"):
            load_for_archive(root, FakeProtector())
        self.assertFalse((root/"evidence-key.dpapi").exists())
        store = self.open(None)
        self.assertEqual(store.history(ident)["integrity"], "key_unavailable")
        with self.assertRaisesRegex(ValueError,"evidence_key_unavailable"):
            store.start(T2)

    def test_interrupted_session_retains_authenticated_rows(self):
        store = Recording(self.path,T0,KEY)
        ident = store.start(T0)
        store.save(sample(),1)
        store.close()
        store = self.open()
        self.assertEqual(store.sessions()[0]["end_reason"],"interrupted")
        self.assertEqual(store.history(ident)["integrity"],"authenticated_rows")


if __name__ == "__main__":
    unittest.main()
