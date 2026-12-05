"""Explicit local recording lifecycle and bounded replay storage."""

import csv
import json
import sqlite3
import uuid
from pathlib import Path

from evidence import sample_tag, verify_sample


MAX_SAMPLES = 16_000
MAX_PAYLOAD_BYTES = 48_000
DEFAULT_INTERVAL_MS = 1000
DEFAULT_RETENTION_HOURS = 2
SCHEMA_VERSION = 2
SCHEMA = """
CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  interval_ms INTEGER NOT NULL CHECK(interval_ms BETWEEN 1000 AND 10000),
  retention_hours INTEGER NOT NULL CHECK(retention_hours BETWEEN 1 AND 168)
);
INSERT INTO settings VALUES (1, 1000, 2);
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  end_reason TEXT CHECK(end_reason IN ('user', 'shutdown', 'interrupted', 'storage-error'))
);
CREATE TABLE samples (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  session INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  timestamp TEXT NOT NULL,
  gap_ms INTEGER,
  payload TEXT NOT NULL
);
CREATE INDEX samples_session_sequence ON samples(session, sequence DESC);
CREATE INDEX samples_timestamp ON samples(timestamp);
"""



def write_pdf(stream, rows, session, integrity):
    """Bounded, dependency-free PDF report of retained replay readings (English)."""
    def literal(value):
        value = str(value).encode("ascii", "replace").decode("ascii")
        return "(" + value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)").replace("\r", " ").replace("\n", " ") + ")"

    def metric(value):
        if type(value) not in (int, float):
            return "-"
        return f"{value:.2f}"[:12]

    def line(x, y, size, value, font="F1"):
        return f"BT /{font} {size} Tf 1 0 0 1 {x} {y} Tm {literal(value)} Tj ET\n"

    page_size = 33
    page_count = (len(rows) + page_size - 1) // page_size
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"", b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
               b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"]
    pages = []
    missing = sum(1 for row in rows if any(row.get(k) is None for k in ("cpu", "ram", "gpu", "storage", "cpuTempC")))
    gaps = sum(1 for row in rows if row.get("gap_ms"))
    def peak(k):
        values = [row[k] for row in rows if type(row.get(k)) in (int, float)]
        return metric(max(values)) if values else "-"
    peak_line = f"Peak CPU {peak('cpu')}% | RAM {peak('ram')}% | GPU {peak('gpu')}% | Disk {peak('storage')}% | CPU {peak('cpuTempC')} C"
    for number, start in enumerate(range(0, len(rows), page_size), 1):
        page_id = len(objects) + 1
        pages.append(f"{page_id} 0 R")
        commands = [
            "0.07 0.16 0.24 rg 0 520 842 75 re f\n1 1 1 rg\n",
            line(34, 565, 19, "BBA | PC BLACK BOX AI", "F2"),
            line(34, 540, 11, "SAKER - Local recording report", "F2"),
            "0.08 0.15 0.21 rg\n",
            line(34, 500, 10, f"Session {session} | Retained samples: {len(rows)} | Page {number}/{page_count}"),
            line(34, 485, 10, f"Source: local Windows telemetry | Source integrity: {integrity}"),
            line(34, 470, 9, "Ordinary exported copy; not independently authenticated evidence."),
            line(34, 455, 9, f"Gap-marked samples: {gaps} | Samples missing a metric: {missing} | '-' = unavailable"),
            line(34, 440, 9, peak_line),
            "0.88 0.93 0.96 rg 30 409 782 21 re f\n0.08 0.15 0.21 rg\n",
            line(34, 416, 9, f"{'Sequence':>10}  {'Timestamp (UTC)':<31} {'CPU %':>8} {'RAM %':>8} {'GPU %':>8} {'Disk %':>8} {'CPU C':>8} {'Gap ms':>10}"),
        ]
        for offset, row in enumerate(rows[start:start + page_size]):
            y = 397 - offset * 11
            if offset % 2 == 0:
                commands.append(f"0.95 0.97 0.98 rg 30 {y-3} 782 11 re f\n0.08 0.15 0.21 rg\n")
            stamp = str(row.get("timestamp", "-"))[:31]
            values = [metric(row.get(k)) for k in ("cpu", "ram", "gpu", "storage", "cpuTempC")]
            gap = row.get("gap_ms")
            gap = str(gap) if type(gap) is int else "-"
            commands.append(line(34, y, 9, f"{row['sequence']:>10}  {stamp:<31} " + " ".join(f"{value:>8}" for value in values) + f" {gap:>10}"))
        commands.append(line(34, 20, 8, "BBA | Recorded values only. A missing reading is not zero. PDF report rounds metrics to two decimals."))
        content = "".join(commands).encode("ascii")
        objects.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {page_id+1} 0 R >>".encode("ascii"))
        objects.append(f"<< /Length {len(content)} >>\nstream\n".encode("ascii") + content + b"endstream")
    objects[1] = f"<< /Type /Pages /Count {len(pages)} /Kids [{' '.join(pages)}] >>".encode("ascii")
    stream.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for number, obj in enumerate(objects, 1):
        offsets.append(stream.tell())
        stream.write(f"{number} 0 obj\n".encode("ascii") + obj + b"\nendobj\n")
    xref = stream.tell()
    stream.write(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for offset in offsets[1:]:
        stream.write(f"{offset:010d} 00000 n \n".encode("ascii"))
    stream.write(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode("ascii"))


class Recording:
    def __init__(self, path, now, evidence_key=None):
        self.evidence_key = evidence_key
        self.export_dir = Path(path).parent / 'exports'
        self.db = sqlite3.connect(path, timeout=3, isolation_level="IMMEDIATE")
        self.active = None
        self.last_clock = None
        self.last_prune = -float("inf")
        try:
            if self.db.execute("PRAGMA quick_check(1)").fetchone()[0] != "ok":
                raise sqlite3.DatabaseError("integrity")
            version = self.db.execute("PRAGMA user_version").fetchone()[0]
            if version not in (0, 1, SCHEMA_VERSION):
                raise sqlite3.DatabaseError("schema")
            if version == 0:
                self.db.executescript("BEGIN IMMEDIATE;\n" + SCHEMA + "\nPRAGMA user_version=1;\nCOMMIT;")
                version = 1
            if version == 1:
                # Add metadata only. Never certify any existing readings.
                self.db.executescript(
                    "BEGIN IMMEDIATE;"
                    "ALTER TABLE sessions ADD COLUMN evidence_version INTEGER NOT NULL DEFAULT 0;"
                    "ALTER TABLE samples ADD COLUMN evidence_tag TEXT;"
                    "PRAGMA user_version=2;COMMIT;")
            self.db.execute("PRAGMA foreign_keys = ON")
            self.db.execute("PRAGMA journal_mode = WAL")
            self.db.execute("PRAGMA synchronous = FULL")
            self.db.execute("PRAGMA journal_size_limit = 4194304")
            self.db.execute("PRAGMA wal_autocheckpoint = 128")
            self.db.execute("PRAGMA max_page_count = 65536")
            self.interval_ms, self.retention_hours = self.db.execute(
                "SELECT interval_ms, retention_hours FROM settings WHERE id=1"
            ).fetchone()
            with self.db:
                self.db.execute(
                    """UPDATE sessions SET ended_at=COALESCE(
                       (SELECT MAX(timestamp) FROM samples WHERE session=sessions.id), started_at),
                       end_reason='interrupted' WHERE ended_at IS NULL"""
                )
                self.prune(now, self.retention_hours)
        except Exception:
            self.db.close()
            raise

    def configure(self, interval_ms, retention_hours, now):
        if self.active is not None:
            raise ValueError("recording_active")
        with self.db:
            self.db.execute("UPDATE settings SET interval_ms=?,retention_hours=? WHERE id=1",
                            (interval_ms, retention_hours))
            self.prune(now, retention_hours)
        self.interval_ms, self.retention_hours = interval_ms, retention_hours

    def start(self, now):
        if self.active is None:
            if not isinstance(self.evidence_key, bytes) or len(self.evidence_key) != 32:
                raise ValueError("evidence_key_unavailable")
            with self.db:
                session = self.db.execute(
                    "INSERT INTO sessions(started_at,evidence_version) VALUES (?,1)", (now,)).lastrowid
            self.started_at = now
            self.active = session
            self.last_clock = None
        return self.active

    def stop(self, now, reason):
        if self.active is None:
            return
        with self.db:
            self.db.execute("UPDATE sessions SET ended_at=?,end_reason=? WHERE id=?", (now, reason, self.active))
        self.active = None
        self.last_clock = None

    def save(self, sample, clock):
        if self.active is None:
            return
        previous = self.last_clock
        elapsed = round((clock - previous) * 1000) if previous is not None else None
        gap = elapsed if elapsed is not None and elapsed > self.interval_ms * 1.75 else None
        payload = json.dumps(sample, allow_nan=False, separators=(",", ":"))
        if len(payload.encode("utf-8")) > MAX_PAYLOAD_BYTES:
            raise ValueError("sample_too_large")
        with self.db:
            sequence = self.db.execute(
                "INSERT INTO samples(session,timestamp,gap_ms,payload) VALUES (?,?,?,?)",
                (self.active, sample["timestamp"], gap, payload)).lastrowid
            tag = sample_tag(self.evidence_key, self.active, self.started_at,
                             sequence, sample["timestamp"], gap, payload)
            self.db.execute("UPDATE samples SET evidence_tag=? WHERE sequence=?", (tag, sequence))
            if clock - self.last_prune >= 10:
                self.prune(sample["timestamp"], self.retention_hours)
        if clock - self.last_prune >= 10:
            self.last_prune = clock
        self.last_clock = clock

    def prune(self, now, retention_hours):
        self.db.execute(
            """DELETE FROM samples WHERE timestamp < strftime('%Y-%m-%dT%H:%M:%fZ', ?, ?)
               OR sequence <= COALESCE((SELECT MAX(sequence)-? FROM samples), 0)""",
            (now, f"-{retention_hours} hours", MAX_SAMPLES),
        )
        self.db.execute(
            """DELETE FROM sessions WHERE ended_at IS NOT NULL
               AND (ended_at < strftime('%Y-%m-%dT%H:%M:%fZ', ?, ?)
                  OR (id <= COALESCE((SELECT MAX(id)-256 FROM sessions), 0)
                     AND NOT EXISTS (SELECT 1 FROM samples WHERE session=sessions.id)))""",
            (now, f"-{retention_hours} hours"),
        )

    def status(self):
        return {"active_session": self.active, "interval_ms": self.interval_ms,
                "retention_hours": self.retention_hours}

    def sessions(self):
        return [
            {"id": row[0], "started_at": row[1], "ended_at": row[2], "end_reason": row[3],
             "samples": row[4]}
            for row in self.db.execute(
                """SELECT id, started_at, ended_at, end_reason,
                   (SELECT COUNT(*) FROM samples WHERE session=sessions.id)
                   FROM sessions ORDER BY id DESC LIMIT 40"""
            )
        ]

    def history(self, session, before=None, limit=60):
        # Send only the replay series and its evidence, independent of detailed sensor inventory.
        meta = self.db.execute(
            "SELECT started_at,evidence_version FROM sessions WHERE id=?", (session,)).fetchone()
        def blocked(status):
            return {"samples": [], "before": None, "integrity": status}
        if meta is None:
            return blocked("empty")
        started_at, version = meta
        if version not in (0, 1):
            return blocked("mismatch")
        if version == 1 and self.evidence_key is None:
            return blocked("key_unavailable")
        rows = list(self.db.execute(
            """SELECT sequence, timestamp, gap_ms, payload, evidence_tag FROM samples
               WHERE session=? AND sequence < ? ORDER BY sequence DESC LIMIT ?""",
            (session, before if before is not None else 2**63 - 1, limit + 1),
        ))
        if not rows:
            return blocked("empty")
        result = []
        for seq, stamp, gap, payload, tag in reversed(rows[:limit]):
            if version == 1 and not verify_sample(
                    self.evidence_key, tag, session, started_at, seq, stamp, gap, payload):
                return blocked("mismatch")
            if version == 0 and tag is not None:
                return blocked("mismatch")
            try:
                sample = json.loads(payload)
                result.append({"sequence": seq, "timestamp": stamp, "gap_ms": gap,
                               "cpuTempC": sample.get("cpu_detail", {}).get("temperature_c"),
                               "gpuTempC": max((g["temperature_c"] for g in (sample.get("gpus") or [])
                                                if isinstance(g, dict) and type(g.get("temperature_c")) in (int, float)
                                                and 0 <= g["temperature_c"] <= 130), default=None),
                               **{field: sample[field] for field in ("cpu", "ram", "gpu", "storage")}})
            except (ValueError, TypeError, KeyError, AttributeError, RecursionError):
                return blocked("mismatch")
        return {"samples": result, "before": result[0]["sequence"] if len(rows) > limit else None,
                "integrity": "authenticated_rows" if version == 1 else "legacy_unverified"}

    def export(self, session, format):
        """Export all retained replay rows; never export keys or private inventory."""
        if self.active is not None:
            raise ValueError("recording_active")
        if format not in ("json", "csv", "pdf"):
            raise ValueError("export_failed")
        pages = []
        cursor = None
        count = 0
        integrity = None
        while True:
            page = self.history(session, cursor, 120)
            if page["integrity"] not in ("authenticated_rows", "legacy_unverified"):
                raise ValueError("export_unverified")
            if integrity is not None and integrity != page["integrity"]:
                raise ValueError("export_unverified")
            integrity = page["integrity"]
            count += len(page["samples"])
            if count > MAX_SAMPLES:
                raise ValueError("export_failed")
            pages.append(page["samples"])
            next_cursor = page["before"]
            if next_cursor is None:
                break
            if cursor is not None and next_cursor >= cursor:
                raise ValueError("export_failed")
            cursor = next_cursor
        rows = []
        for batch in reversed(pages):
            for sample in batch:
                rows.append({**sample, "disk": sample["storage"], "source_integrity": integrity})
        if not rows:
            raise ValueError("export_unverified")
        self.export_dir.mkdir(parents=True, exist_ok=True)
        name = f"BBA-recording-{session}-{uuid.uuid4().hex[:12]}.{format}"
        target = self.export_dir / name
        # Unique temporary file; publish only a complete export.
        temporary = target.with_suffix(target.suffix + ".tmp")
        try:
            if format == "pdf":
                with temporary.open("xb") as stream:
                    write_pdf(stream, rows, session, integrity)
            else:
                with temporary.open("x", encoding="utf-8", newline="") as stream:
                    if format == "json":
                        json.dump(rows, stream, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
                    else:
                        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
                        writer.writeheader()
                        writer.writerows(rows)
            temporary.rename(target)
        finally:
            temporary.unlink(missing_ok=True)
        return {"filename": name, "samples": count, "integrity": integrity}

    def close(self):
        try:
            self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        finally:
            self.db.close()
