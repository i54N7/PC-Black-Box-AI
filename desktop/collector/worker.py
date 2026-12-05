"""BBA version 1. One request/response stream. No listening sockets."""

import argparse
from collections import deque
import json
import msvcrt
from pathlib import Path
import queue
import sqlite3
import sys
import threading
import time

from recording import Recording
from evidence_key import load_for_archive
from request_json import decode_object
from telemetry import Collector, HardwareBridge, ProcessSampler, utc_now


MAX_REQUEST = 1024
FIELDS = {
    "snapshot": {}, "processes": {}, "advanced_sensors_enable": {}, "advanced_sensors_disable": {}, "advanced_sensors_status": {}, "start": {}, "stop": {}, "sessions": {}, "shutdown": {},
    "export_json": {"session": (1, 2**53 - 1)}, "export_csv": {"session": (1, 2**53 - 1)}, "export_pdf": {"session": (1, 2**53 - 1)},
    "configure": {"interval_ms": (1000, 10000), "retention_hours": (1, 168)},
    "history": {"session": (1, 2**53 - 1), "before": (1, 2**53 - 1), "limit": (1, 120)},
}


def parse_request(raw):
    request = decode_object(raw, MAX_REQUEST)
    if not isinstance(request, dict) or set(request) != {"v", "id", "op", "args"}:
        raise ValueError("invalid_request")
    version, request_id, op, args = request["v"], request["id"], request["op"], request["args"]
    if type(version) is not int or version != 1 or type(request_id) is not int or not 1 <= request_id < 2**53:
        raise ValueError("invalid_request")
    if not isinstance(op, str) or op not in FIELDS or not isinstance(args, dict) or set(args) != set(FIELDS[op]):
        raise ValueError("invalid_operation")
    for key, (low, high) in FIELDS[op].items():
        value = args[key]
        if key == "before" and value is None:
            continue
        if type(value) is not int or not low <= value <= high:
            raise ValueError("invalid_argument")
    return request_id, op, args


def input_loop(stream, pending, closed):
    try:
        while line := stream.readline(MAX_REQUEST + 1):
            if len(line) > MAX_REQUEST or not line.endswith(b"\n"):
                break
            pending.put(line, timeout=3)
    except (OSError, queue.Full):
        pass
    finally:
        closed.set()


def reply(request_id, *, result=None, error=None):
    body = {"v": 1, "id": request_id, "result": result, "error": error}
    sys.stdout.write(json.dumps(body, allow_nan=False, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def snapshot(recording, latest, recent, failure):
    return {"latest": latest, "recent": list(recent), "recording": recording.status(), "error": failure}


def run(data, bridge_path):
    data.mkdir(parents=True, exist_ok=True)
    with (data / "recorder.lock").open("a+b") as guard:
        try:
            guard.seek(0)
            msvcrt.locking(guard.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            return 2
        try:
            evidence_key = load_for_archive(data)
        except (OSError, ValueError, sqlite3.DatabaseError):
            # Leave the archive untouched when key material cannot be opened.
            return 3
        store = Recording(data / "recordings.sqlite3", utc_now(), evidence_key)
        bridge = HardwareBridge(bridge_path)
        try:
            engine = Collector(bridge)
            return serve(store, engine)
        finally:
            try:
                bridge.close()
            finally:
                store.close()


def serve(store, engine):
    pending = queue.Queue(maxsize=8)
    closed = threading.Event()
    recent = deque(maxlen=90)
    processes = ProcessSampler()
    latest, failure = None, None
    deadline = time.monotonic()
    stream = open(sys.stdin.fileno(), "rb", buffering=0, closefd=False)
    threading.Thread(target=input_loop, args=(stream, pending, closed), daemon=True).start()
    while not closed.is_set():
        clock = time.monotonic()
        if clock >= deadline:
            deadline = clock + store.interval_ms / 1000
            latest = engine.collect()
            view = {field: latest[field] for field in ("timestamp", "cpu", "ram", "gpu", "storage")}
            temperatures = [g["temperature_c"] for g in latest["gpus"] if g.get("temperature_c") is not None]
            recent.append({**view, "cpuTempC": latest["cpu_detail"]["temperature_c"],
                           "gpuTempC": max(temperatures, default=None)})
            try:
                store.save(latest, clock)
            except (sqlite3.DatabaseError, ValueError):
                failure = "storage_error"
                try:
                    store.stop(utc_now(), "storage-error")
                except sqlite3.DatabaseError:
                    store.active = None
        try:
            raw = pending.get(timeout=max(0, min(.25, deadline - time.monotonic())))
        except queue.Empty:
            continue
        try:
            request_id, op, args = parse_request(raw)
        except (ValueError, UnicodeError, RecursionError):
            reply(None, error="invalid_request")
            continue
        now = utc_now()
        try:
            if op == "snapshot":
                result = snapshot(store, latest, recent, failure)
            elif op == "processes":
                result = processes.snapshot()
            elif op == "advanced_sensors_enable":
                result = engine.bridge.advanced.enable()
            elif op == "advanced_sensors_disable":
                result = engine.bridge.advanced.disable()
            elif op == "advanced_sensors_status":
                result = engine.bridge.advanced.status()
            elif op == "sessions":
                result = store.sessions()
            elif op == "history":
                result = store.history(**args)
            elif op in ("export_json", "export_csv", "export_pdf"):
                result = store.export(args["session"], op.split("_")[1])
            elif op == "start":
                store.start(now)
                failure = None
                result = store.status()
            elif op in ("stop", "shutdown"):
                store.stop(now, "shutdown" if op == "shutdown" else "user")
                result = store.status()
            else:  # configure
                store.configure(now=now, **args)
                result = store.status()
            reply(request_id, result=result)
            if op == "shutdown":
                return 0
        except (OSError, sqlite3.DatabaseError, ValueError) as error:
            if op in ("export_json", "export_csv", "export_pdf"):
                code = str(error)
                reply(request_id, error=code if code in ("recording_active", "export_unverified") else "export_failed")
            else:
                reply(request_id, error="recording_active" if op == "configure" and store.active else "storage_error")
    store.stop(utc_now(), "interrupted")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--bridge", type=Path)
    cli = parser.parse_args()
    try:
        raise SystemExit(run(cli.data, cli.bridge))
    except (OSError, ValueError, sqlite3.DatabaseError):
        raise SystemExit(1) from None
