"""Independent evidence tests; real DPAPI test is Windows-only."""
import copy
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest

from evidence import EvidenceChain, verify
from evidence_key import EvidenceKeyStore

KEY = bytes(range(32))
START = "2026-12-05T12:00:00.000Z"
END = "2026-12-05T12:00:04.000Z"
ROWS = [
    (1, "2026-12-05T12:00:01.000Z", None, '{"cpu":20}'),
    (2, "2026-12-05T12:00:02.000Z", None, '{"cpu":40}'),
    (3, "2026-12-05T12:00:03.000Z", 2000, '{"cpu":80}'),
]


def sealed():
    chain = EvidenceChain(KEY, 1, START)
    for row in ROWS:
        chain.append(*row)
    return chain.seal(END, "interrupted")


class ChainTests(unittest.TestCase):
    def check(self, rows, seal=None, **kw):
        args = dict(key=KEY, session=1, started_at=START, ended_at=END,
                    reason="interrupted", rows=rows, seal=sealed() if seal is None else seal)
        args.update(kw)
        return verify(**args)

    def test_valid(self):
        self.assertTrue(self.check(ROWS))

    def test_edit_delete_insert_reorder(self):
        edited = list(ROWS)
        edited[1] = (*edited[1][:3], '{"cpu":99}')
        for rows in (edited, ROWS[1:], ROWS[:-1], [ROWS[0], ROWS[2]],
                     [ROWS[1], ROWS[0], ROWS[2]], ROWS + [
                         (4, END, None, '{"cpu":1}')]):
            with self.subTest(rows=rows):
                self.assertFalse(self.check(rows))

    def test_metadata_and_key(self):
        self.assertFalse(self.check(ROWS, reason="user"))
        self.assertFalse(self.check(ROWS, session=2))
        self.assertFalse(self.check(ROWS, key=b"x" * 32))
        self.assertFalse(self.check(ROWS, ended_at=START))
        rows = list(ROWS)
        rows[2] = (3, END, None, rows[2][3])
        self.assertFalse(self.check(rows))

    def test_seal_tamper(self):
        seal = copy.deepcopy(sealed())
        seal["body"][5] = True
        self.assertFalse(self.check(ROWS, seal))
        seal = sealed()
        seal["tag"] = "0" * 64
        self.assertFalse(self.check(ROWS, seal))
        self.assertFalse(self.check(ROWS, {}))

    def test_sqlite_structurally_valid_tampering(self):
        with sqlite3.connect(":memory:") as db:
            db.execute("CREATE TABLE samples(sequence INTEGER PRIMARY KEY, timestamp TEXT, gap_ms INTEGER, payload TEXT)")
            db.executemany("INSERT INTO samples VALUES(?,?,?,?)", ROWS)
            seal = sealed()
            db.execute("UPDATE samples SET payload=? WHERE sequence=2", ('{"cpu":99}',))
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertFalse(self.check(db.execute("SELECT * FROM samples ORDER BY sequence"), seal))


class FakeProtector:
    # Test double only. Never use for production or claim this is encryption.
    def protect(self, data):
        return b"test:" + data

    def unprotect(self, data):
        if not data.startswith(b"test:"):
            raise ValueError("invalid_blob")
        return data[5:]


class KeyTests(unittest.TestCase):
    def test_missing_existing_and_corrupt_key(self):
        with tempfile.TemporaryDirectory() as directory:
            store = EvidenceKeyStore(directory, FakeProtector())
            with self.assertRaises(FileNotFoundError):
                store.load()
            first = store.create_new()
            self.assertEqual(store.load(), first)
            with self.assertRaises(FileExistsError):
                store.create_new()
            self.assertEqual(store.load(), first)
            store.path.write_bytes(b"invalid")
            with self.assertRaises(ValueError):
                store.load()

    @unittest.skipUnless(os.name == "nt", "requires real Windows DPAPI")
    def test_real_dpapi_roundtrip(self):
        with tempfile.TemporaryDirectory() as directory:
            store = EvidenceKeyStore(directory)
            key = store.create_new()
            self.assertNotIn(key, store.path.read_bytes())
            self.assertEqual(EvidenceKeyStore(directory).load(), key)
            with self.assertRaises(FileExistsError):
                store.create_new()


if __name__ == "__main__":
    unittest.main()
