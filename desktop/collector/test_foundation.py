import json
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

from recording import Recording
from telemetry import rate, sensors
from worker import parse_request


T0 = "2026-12-05T07:05:00.000Z"
T1 = "2026-12-05T07:05:01.000Z"
T2 = "2026-12-05T07:05:03.500Z"
END = "2026-12-05T07:05:04.000Z"


def fixture(timestamp):
    return {"timestamp": timestamp, "cpu": 0, "ram": 32, "gpu": None, "storage": 50}


class RecordingTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "recordings.sqlite3"
        self.store = Recording(self.path,T0,bytes(range(32)))
        self.addCleanup(lambda: self.store.close())

    def test_explicit_lifecycle_and_gap(self):
        self.store.save(fixture(T0),0)
        self.assertEqual(self.store.sessions(),[])
        ident = self.store.start(T0)
        self.assertEqual(self.store.start(T0),ident)
        self.store.save(fixture(T1),1)
        self.store.save(fixture(T2),3.5)
        self.store.stop(END,"user")
        rows = self.store.history(ident)["samples"]
        self.assertEqual([r["sequence"] for r in rows],[1,2])
        self.assertEqual([r["timestamp"] for r in rows],[T1,T2])
        self.assertEqual([r["gap_ms"] for r in rows],[None,2500])
        self.assertEqual([r["gpu"] for r in rows],[None,None])
        self.assertEqual(self.store.sessions()[0]["end_reason"],"user")

    def test_recover_unclosed_session_without_claiming_new_samples(self):
        ident = self.store.start(T0)
        self.store.save(fixture(T1),1)
        self.store.close()
        self.store = Recording(self.path,T2,bytes(range(32)))
        self.assertIsNone(self.store.active)
        self.assertEqual(self.store.sessions(),[
            dict(id=ident,started_at=T0,ended_at=T1,end_reason="interrupted",samples=1),
        ])
        self.assertEqual(self.store.db.execute("PRAGMA quick_check").fetchone()[0],"ok")

    def test_cursor_and_maximum_samples(self):
        with patch("recording.MAX_SAMPLES",4):
            ident = self.store.start(T0)
            for clock in range(7):
                self.store.save(fixture(T1),1 + clock*11)
            page = self.store.history(ident,limit=2)
            self.assertEqual([r["sequence"] for r in page["samples"]],[6,7])
            older = self.store.history(ident,before=page["before"],limit=2)
            self.assertEqual([r["sequence"] for r in older["samples"]],[4,5])
            self.assertIsNone(older["before"])

    def test_retention_and_settings_survive_reopen(self):
        self.store.configure(2000,1,T0)
        ident = self.store.start(T0)
        with self.assertRaisesRegex(ValueError,"recording_active"):
            self.store.configure(3000,5,T1)
        self.store.save(fixture(T1),1)
        self.store.stop(END,"user")
        self.store.close()
        self.store = Recording(self.path,"2026-12-05T08:06:00.000Z",bytes(range(32)))
        self.assertEqual(self.store.status(),dict(active_session=None,interval_ms=2000,retention_hours=1))
        self.assertEqual(self.store.history(ident)["samples"],[])
        self.assertEqual(self.store.sessions(),[])


class ProtocolTests(unittest.TestCase):
    def test_rejects_invalid_and_unknown_requests(self):
        for v, op, args in [(2,"start",{}),(True,"start",{}),(1,"shell",{}),(1,"start",{"path":"C:/"}),
                            (1,"configure",{"interval_ms":500,"retention_hours":0}),
                            (1,"history",{"session":1,"before":None,"limit":121})]:
            with self.subTest(op=op,v=v), self.assertRaises(ValueError):
                parse_request(json.dumps(dict(v=v,id=1,op=op,args=args)).encode('utf-8'))
        self.assertEqual(parse_request(b'{"v":1,"id":14,"op":"stop","args":{}}'),(14,"stop",{}))

    def test_invalid_sensors_do_not_become_valid_zeroes(self):
        results = sensors({"version":1,"gpus":[{"utilization_pct":-1,"power_w":None,"core_mhz":300,
                                                "temperature_c":float("inf"),"model":"sample\n"}]})
        self.assertEqual(results["gpus"][0]["model"],"sample")
        self.assertEqual(results["gpus"][0]["core_mhz"],300)
        for key in ("utilization_pct","power_w","temperature_c"):
            self.assertIsNone(results["gpus"][0][key])
        with self.assertRaises(ValueError):
            sensors({"version":2})
        self.assertIsNone(rate(None,None,"bytes_sent",None))


@unittest.skipUnless(os.environ.get("BBA_TEST_WINDOWS_ENGINE"),"opt in to live Windows counters")
class WindowsEngineTests(unittest.TestCase):
    def test_real_cpu_and_ram_record_restart_and_replay(self):
        with tempfile.TemporaryDirectory() as root:
            bridge = os.environ.get("BBA_TEST_HARDWARE_BRIDGE")
            argv = [sys.executable,"-B","-u",str(Path(__file__).with_name("worker.py")),"--data",root]
            if bridge:
                argv.extend(("--bridge",bridge))

            def start():
                return subprocess.Popen(argv,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding="utf-8")

            def request(process, op, **args):
                process.stdin.write(json.dumps(dict(v=1,id=7,op=op,args=args))+"\n")
                process.stdin.flush()
                response = json.loads(process.stdout.readline())
                self.assertEqual((response["v"],response["id"],response["error"]),(1,7,None))
                return response["result"]

            with start() as first:
                try:
                    session = request(first,"start")["active_session"]
                    time.sleep(3.2)
                    live = request(first,"snapshot")["latest"]
                    self.assertIsNotNone(live["cpu"])
                    self.assertIsNotNone(live["ram"])
                    self.assertTrue(live["cpu_detail"]["per_core_pct"])
                    if not bridge:
                        self.assertIsNone(live["gpu"])
                finally:
                    first.kill()
            with start() as second:
                archive = request(second,"sessions")[0]
                self.assertEqual(archive["end_reason"],"interrupted")
                history = request(second,"history",session=session,before=None,limit=120)["samples"]
                self.assertGreaterEqual(len(history),2)
                self.assertEqual([r["sequence"] for r in history],sorted(r["sequence"] for r in history))
                request(second,"shutdown")
                second.stdin.close()
                self.assertEqual(second.wait(timeout=12),0)
            with closing(sqlite3.connect(Path(root)/"recordings.sqlite3")) as database:
                self.assertEqual(database.execute("PRAGMA quick_check").fetchone()[0],"ok")


if __name__ == "__main__":
    unittest.main()
