"""Normal-user hardware readings. Network counters contain no addresses or traffic."""

import ctypes
import datetime as dt
import json
import math
import os
import platform
import re
import subprocess
import threading
import time
import winreg
from subprocess import CREATE_NO_WINDOW

import psutil


def utc_now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def number(value, upper=None):
    if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
        return None
    return value if upper is None or value <= upper else None


def label(value):
    if not isinstance(value, str):
        return None
    return "".join(c for c in value if c.isprintable())[:128].strip() or None


def try_read(reader, *args, **kwargs):
    try:
        return reader(*args, **kwargs)
    except (OSError, RuntimeError, NotImplementedError, psutil.Error):
        return None


def cpu_name():
    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as key:
        return label(winreg.QueryValueEx(key, "ProcessorNameString")[0])


def rate(counter, previous, field, elapsed):
    if previous is None or elapsed is None:
        return None
    difference = getattr(counter, field) - getattr(previous, field)
    return round(difference / elapsed) if difference >= 0 else None


def sensors(payload):
    if not isinstance(payload, dict) or payload.get("version") != 1:
        raise ValueError("sensor protocol")

    def read_rows(key, numeric_fields, text_fields=()):
        rows = payload.get(key, [])
        if not isinstance(rows, list) or len(rows) > 32:
            raise ValueError("sensor rows")
        return [
            {**{k: number(row.get(k), limits) for k, limits in numeric_fields.items()},
             **{k: label(row.get(k)) for k in text_fields}}
            for row in rows if isinstance(row, dict)
        ]

    return {
        "cpu": read_rows("cpu", {"temperature_c": 130, "package_w": 2000}),
        "gpus": read_rows("gpus", {"utilization_pct": 100, "vram_used_mb": None,
                                  "vram_total_mb": None, "temperature_c": 130,
                                  "core_mhz": None, "memory_mhz": None, "power_w": 2000}, ("model",)),
        "drives": read_rows("drives", {"temperature_c": 130, "activity_pct": 100}, ("model",)),
        "memory_modules": read_rows("memory_modules", {"capacity_bytes": None, "speed_mt_s": None}),
    }



class ElevatedCpuBridge:
    """Opt-in CPU-only helper. The worker stays at normal integrity."""
    def __init__(self):
        self._lock = threading.Lock()
        self._thread = None
        self._stop = None
        self._state = "off"
        self._snapshot = None

    def status(self):
        with self._lock:
            return {"state": self._state}

    def latest(self):
        with self._lock:
            snap = self._snapshot
            return snap[1] if snap and time.monotonic() - snap[0] < 9 else None

    def enable(self):
        with self._lock:
            if self._thread and self._thread.is_alive():
                return {"state": self._state}
            self._stop = threading.Event()
            self._snapshot = None
            self._state = "starting"
            self._thread = threading.Thread(target=self._run, args=(self._stop,), daemon=True)
            self._thread.start()
            return {"state": self._state}

    def disable(self):
        with self._lock:
            if self._stop:
                self._stop.set()
            self._snapshot = None
            self._state = "off"
            return {"state": self._state}

    def _set(self, stop, state, snapshot=None):
        with self._lock:
            if self._stop is stop and not stop.is_set():
                self._state = state
                self._snapshot = snapshot

    def _run(self, stop):
        import uuid
        from pathlib import Path
        from ctypes import wintypes as w

        k = ctypes.WinDLL("kernel32", use_last_error=True)
        shell = ctypes.WinDLL("shell32", use_last_error=True)
        ole = ctypes.WinDLL("ole32", use_last_error=True)
        H, D, B, P = w.HANDLE, w.DWORD, w.BOOL, ctypes.c_void_p
        invalid = ctypes.c_void_p(-1).value

        def api(lib, name, result, args):
            fn = getattr(lib, name)
            fn.restype = result
            fn.argtypes = args
            return fn

        close = api(k, "CloseHandle", B, [H])
        attributes = api(k, "GetFileAttributesW", D, [w.LPCWSTR])
        open_file = api(k, "CreateFileW", H, [w.LPCWSTR, D, D, P, D, D, H])
        create_pipe = api(k, "CreateNamedPipeW", H, [w.LPCWSTR, D, D, D, D, D, D, P])
        connect = api(k, "ConnectNamedPipe", B, [H, P])
        client_pid = api(k, "GetNamedPipeClientProcessId", B, [H, ctypes.POINTER(D)])
        process_id = api(k, "GetProcessId", D, [H])
        read = api(k, "ReadFile", B, [H, P, D, ctypes.POINTER(D), P])
        wait = api(k, "WaitForSingleObject", D, [H, D])
        known_folder = api(shell, "SHGetKnownFolderPath", ctypes.c_long, [P, D, H, ctypes.POINTER(ctypes.c_wchar_p)])
        free = api(ole, "CoTaskMemFree", None, [P])

        class ExecuteInfo(ctypes.Structure):
            _fields_ = [
                ("cbSize", D), ("fMask", ctypes.c_ulong), ("hwnd", H),
                ("lpVerb", w.LPCWSTR), ("lpFile", w.LPCWSTR),
                ("lpParameters", w.LPCWSTR), ("lpDirectory", w.LPCWSTR),
                ("nShow", ctypes.c_int), ("hInstApp", H), ("lpIDList", P),
                ("lpClass", w.LPCWSTR), ("hkeyClass", H), ("dwHotKey", D),
                ("hIconOrMonitor", H), ("hProcess", H)
            ]

        execute = api(shell, "ShellExecuteExW", B, [ctypes.POINTER(ExecuteInfo)])
        co_init = api(ole, "CoInitializeEx", ctypes.c_long, [P, D])
        co_uninit = api(ole, "CoUninitialize", None, [])
        pipe = process = None
        initialized = False
        terminal = "failed"

        def protected(path):
            # Conservative, read-only check: do not elevate binaries or DLLs
            # that the current unelevated token can change or replace.
            attr = attributes(str(path))
            if attr == 0xffffffff or attr & 0x400:
                return False
            rights = [0x2, 0x4, 0x10, 0x100, 0x10000, 0x40000, 0x80000]
            if attr & 0x10:
                rights.append(0x40)
            for right in rights:
                handle = open_file(str(path), right, 7, None, 3, 0x02200000, None)
                if handle not in (None, invalid):
                    close(handle)
                    return False
                if ctypes.get_last_error() != 5:
                    return False
            return True

        try:
            folder = ctypes.c_wchar_p()
            guid = ctypes.create_string_buffer(uuid.UUID("905e63b6-c1bf-494e-b29c-65b732d3d21a").bytes_le)
            if known_folder(guid, 0, None, ctypes.byref(folder)) != 0:
                return
            try:
                root = Path(folder.value)
            finally:
                free(ctypes.cast(folder, P))
            product = root / "BBA"
            directory = product / "AdvancedSensors"
            executable = directory / "HardwareBridge.exe"
            if not executable.is_file():
                terminal = "not_installed"
                return
            # Check the installed tree, including the runtime and all DLLs.
            # The installer must additionally establish administrator-only
            # write permissions; this is a fail-closed defense in depth.
            for parent in (root, product, directory):
                if not protected(parent):
                    terminal = "unprotected"
                    return
            count = 0
            for entry in directory.rglob("*"):
                count += 1
                if count > 1024 or stop.is_set() or not protected(entry):
                    terminal = "unprotected"
                    return
            if stop.is_set():
                return
            name = "BBA-Cpu-" + uuid.uuid4().hex
            # First instance, local-only, nonblocking, inbound only.
            pipe = create_pipe(r"\\.\pipe" + "\\" + name, 0x00080001, 0x00000009,
                               1, 0, 16384, 0, None)
            if pipe in (None, invalid):
                return
            info = ExecuteInfo()
            info.cbSize = ctypes.sizeof(info)
            info.fMask = 0x40 | 0x100
            info.lpVerb = "runas"
            info.lpFile = str(executable)
            info.lpParameters = "--cpu-pipe " + name
            info.lpDirectory = str(directory)
            info.nShow = 0
            if co_init(None, 6) not in (0, 1):
                return
            initialized = True
            if not execute(ctypes.byref(info)):
                terminal = "denied" if ctypes.get_last_error() == 1223 else "failed"
                return
            process = info.hProcess
            if not process:
                return
            pid = process_id(process)
            if not pid:
                return
            deadline = time.monotonic() + 15
            while not stop.is_set() and time.monotonic() < deadline:
                if connect(pipe, None) or ctypes.get_last_error() == 535:
                    break
                if ctypes.get_last_error() != 536 or wait(process, 0) != 258:
                    return
                stop.wait(.1)
            else:
                return
            peer = D()
            if not client_pid(pipe, ctypes.byref(peer)) or peer.value != pid:
                return
            buf = ctypes.create_string_buffer(8192)
            pending = b""
            last = time.monotonic()
            while not stop.is_set() and wait(process, 0) == 258:
                received = D()
                if read(pipe, buf, len(buf), ctypes.byref(received), None):
                    if received.value:
                        pending += buf.raw[:received.value]
                        if len(pending) > 16384:
                            return
                        while b"\n" in pending:
                            frame, pending = pending.split(b"\n", 1)
                            if len(frame) > 8192:
                                return
                            payload = json.loads(frame)
                            if not isinstance(payload, dict) or set(payload) != {"version", "cpu"}:
                                return
                            rows = sensors(payload)["cpu"]
                            if not rows:
                                return
                            last = time.monotonic()
                            valid = any(r["temperature_c"] is not None or r["package_w"] is not None for r in rows)
                            self._set(stop, "active" if valid else "unavailable", (last, rows))
                elif ctypes.get_last_error() not in (232,):
                    return
                if time.monotonic() - last > 12:
                    return
                stop.wait(.15)
        except (OSError, ValueError, TypeError, RecursionError):
            pass
        finally:
            if pipe not in (None, invalid):
                close(pipe)
            if process:
                close(process)
            if initialized:
                co_uninit()
            self._set(stop, terminal)


class HardwareBridge:
    """Receive bounded snapshots from a fixed companion executable over a private pipe."""

    def __init__(self, executable):
        self.advanced = ElevatedCpuBridge()
        self.process = None
        self._snapshot = None
        self._thread = None
        if not executable or not executable.is_file():
            return
        try:
            self.process = subprocess.Popen(
                [str(executable)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL, cwd=executable.parent,
                creationflags=CREATE_NO_WINDOW,
            )
        except OSError:
            return
        self._thread = threading.Thread(target=self._read, daemon=True)
        self._thread.start()

    def _read(self):
        stream = self.process.stdout
        try:
            while line := stream.readline(65537):
                if len(line) > 65536 or not line.endswith(b"\n"):
                    self.process.kill()
                    break
                try:
                    clean = sensors(json.loads(line))
                except (ValueError, UnicodeError, RecursionError):
                    continue
                self._snapshot = time.monotonic(), clean
        except OSError:
            pass

    def latest(self):
        snapshot = self._snapshot
        baseline = snapshot[1] if snapshot and time.monotonic() - snapshot[0] < 9 else None
        elevated = self.advanced.latest()
        if elevated is not None:
            return {**(baseline or {"gpus": [], "drives": [], "memory_modules": []}), "cpu": elevated}
        return baseline

    def close(self):
        self.advanced.disable()
        if not self.process:
            return
        self.process.stdin.close()
        try:
            self.process.wait(timeout=4)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait(timeout=2)
        if self._thread:
            self._thread.join(timeout=2)
        self.process.stdout.close()


class Collector:
    def __init__(self, bridge):
        self.bridge = bridge
        self.model = try_read(cpu_name)
        self.physical = try_read(psutil.cpu_count, logical=False)
        self.logical = try_read(psutil.cpu_count)
        self.os = label(platform.platform(aliased=True))
        self.boot = try_read(psutil.boot_time)
        self.clock = None
        self.last_disk = {}
        self.last_network = {}
        self.mounts = []
        self.volume_refresh = -float("inf")
        psutil.cpu_percent(percpu=True)

    def collect(self):
        started = time.monotonic()
        tick = time.perf_counter()
        elapsed = started - self.clock if self.clock is not None else None
        self.clock = started
        measured = try_read(psutil.cpu_percent, percpu=True)
        cores = [number(x, 100) for x in measured[:512]] if elapsed and measured else []
        cpu_pct = round(sum(cores) / len(cores), 1) if cores and all(x is not None for x in cores) else None
        freq = try_read(psutil.cpu_freq)
        core_freq = [number(value.current) for value in (try_read(psutil.cpu_freq, percpu=True) or [])[:512]]
        mem = try_read(psutil.virtual_memory)
        supplemental = self.bridge.latest()
        optional = supplemental or {"cpu": [], "gpus": [], "drives": [], "memory_modules": []}
        if started - self.volume_refresh >= 30:
            disks = try_read(psutil.disk_partitions) or []
            self.mounts = [d.mountpoint for d in disks
                           if re.fullmatch(r"[A-Za-z]:\\", d.mountpoint)
                           and ctypes.windll.kernel32.GetDriveTypeW(ctypes.c_wchar_p(d.mountpoint)) == 3][:32]
            self.volume_refresh = started
        volumes = []
        for mount in self.mounts:
            usage = try_read(psutil.disk_usage, mount)
            volumes.append({"drive": mount[:2], "capacity_bytes": usage.total if usage else None,
                            "available_bytes": usage.free if usage else None,
                            "utilization_pct": number(usage.percent, 100) if usage else None})
        system_drive = os.environ.get("SystemDrive", "C:").casefold()
        primary_volume = next((v for v in volumes if v["drive"].casefold() == system_drive), None)
        disk_io = try_read(psutil.disk_io_counters, perdisk=True) or {}
        devices = []
        for name, io in list(disk_io.items())[:32]:
            old = self.last_disk.get(name)
            busy = rate(io, old, "busy_time", elapsed) if hasattr(io, "busy_time") else None
            devices.append({
                "device": label(name), "read_bytes_s": rate(io, old, "read_bytes", elapsed),
                "write_bytes_s": rate(io, old, "write_bytes", elapsed),
                "activity_pct": number(round(busy / 10, 1), 100) if busy is not None else None,
            })

        def aggregate(field):
            measures = [device[field] for device in devices]
            return sum(measures) if measures and all(value is not None for value in measures) else None

        disk = {
            "read_bytes_s": aggregate("read_bytes_s"), "write_bytes_s": aggregate("write_bytes_s"),
            "volumes": volumes,
            "devices": devices,
            "sensors": optional["drives"],
        }
        self.last_disk = disk_io
        net = try_read(psutil.net_io_counters, pernic=True) or {}
        links = try_read(psutil.net_if_stats) or {}
        net_data = [{
            "adapter": label(name), "connected": stats.isup,
            "upload_bytes_s": rate(net[name], self.last_network.get(name), "bytes_sent", elapsed) if name in net else None,
            "download_bytes_s": rate(net[name], self.last_network.get(name), "bytes_recv", elapsed) if name in net else None,
        } for name, stats in list(links.items())[:32]]
        self.last_network = net
        gpu_pct = next((g["utilization_pct"] for g in optional["gpus"] if g["utilization_pct"] is not None), None)
        package = next((row for row in optional["cpu"] if row.get("temperature_c") is not None), optional["cpu"][0] if optional["cpu"] else {})
        return {
            "timestamp": utc_now(),
            "cpu": cpu_pct, "ram": number(mem.percent, 100) if mem else None, "gpu": gpu_pct,
            "storage": primary_volume["utilization_pct"] if primary_volume else None,
            "cpu_detail": {"model": self.model, "physical_cores": self.physical, "logical_processors": self.logical,
                           "per_core_pct": cores, "frequency_mhz": number(freq.current) if freq else None,
                           "per_core_mhz": core_freq if self.logical == len(core_freq) else [],
                           "temperature_c": package.get("temperature_c"), "package_w": package.get("package_w")},
            "gpus": optional["gpus"],
            "memory": {"capacity_bytes": mem.total if mem else None,
                       "used_bytes": mem.total - mem.available if mem else None,
                       "available_bytes": mem.available if mem else None,
                       "modules": optional["memory_modules"]},
            "storage_detail": disk, "network": net_data,
            "system": {"os": self.os, "uptime_s": max(0, int(time.time() - self.boot)) if self.boot else None},
            "health": {"state": "partial" if any(x is None for x in (cpu_pct, mem, gpu_pct, primary_volume)) else "ok",
                       "sensor_bridge": "available" if supplemental else "unavailable",
                       "latency_ms": round((time.perf_counter() - tick) * 1000, 2)},
        }


class ProcessSampler:
    """Demand-driven, read-only process snapshots; never stored in the archive."""
    def __init__(self):
        self._lock = threading.Lock()
        self._running = False
        self._last_start = -100.0
        self._previous = {}
        self._result = {"timestamp": None, "total": 0, "rows": []}

    def snapshot(self):
        with self._lock:
            now = time.monotonic()
            if not self._running and now - self._last_start >= 2.0:
                self._running = True
                self._last_start = now
                threading.Thread(target=self._scan, daemon=True).start()
            return self._result

    def _scan(self):
        try:
            now = time.monotonic()
            logical = psutil.cpu_count() or 1
            previous, current, rows = self._previous, {}, []
            # Fresh process objects avoid reuse of a cached PID after exit.
            psutil.process_iter.cache_clear()
            for proc in psutil.process_iter(["pid", "name", "create_time", "cpu_times", "memory_info"], ad_value=None):
                try:
                    data = proc.info
                    pid = data["pid"]
                    name = label(data["name"])
                    if name is None or not 1 <= pid <= 0xffffffff:
                        continue
                    name = name[:72]
                    key = (pid, data["create_time"])
                    times = data["cpu_times"]
                    cpu = None
                    if times is not None and key[1] is not None:
                        total = times.user + times.system
                        current[key] = (now, total)
                        prior = previous.get(key)
                        if prior and .5 <= now - prior[0] <= 12 and total >= prior[1]:
                            cpu = round(min(100.0, (total - prior[1]) * 100 / ((now - prior[0]) * logical)), 2)
                    memory = data["memory_info"]
                    ram = memory.rss if memory is not None else None
                    rows.append({"pid": pid, "name": name, "cpu": cpu, "ram_bytes": ram})
                except (psutil.Error, OSError, ValueError, TypeError, AttributeError):
                    continue
            self._previous = current
            # PID 0 represents idle CPU time, not resource consumption.
            # Bound the wire payload without cutting off ordinary desktop inventories.
            ranked = sorted(rows, key=lambda r: (-(r["cpu"] or 0), -(r["ram_bytes"] or 0), r["pid"]))
            chosen = []
            wire_bytes = 0
            for row in ranked[:512]:
                size = len(json.dumps(row, ensure_ascii=True, separators=(",", ":")).encode("ascii")) + 1
                if wire_bytes + size > 100_000:
                    break
                chosen.append(row)
                wire_bytes += size
            result = {"timestamp": utc_now(), "total": len(rows), "rows": chosen}
            with self._lock:
                self._result = result
        except (psutil.Error, OSError, RuntimeError, ValueError, AttributeError):
            with self._lock:
                self._result = {"timestamp": None, "total": 0, "rows": []}
        finally:
            with self._lock:
                self._running = False
