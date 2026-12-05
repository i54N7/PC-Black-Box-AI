"""Authenticated evidence primitives. Not yet wired into the live recorder.

Only seal data captured in a trusted recording flow; never certify a legacy
archive merely by signing its current contents. The caller must retain the
seal and expected session identity independently to detect rollback.
"""
import hashlib
import hmac
import json

MAX_SAMPLES = 16000
MAX_PAYLOAD_BYTES = 48000
DOMAIN = b"BBA-evidence-v1\x00"


def _encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False,
                      separators=(",", ":")).encode("utf-8")


def _integer(value, minimum=1):
    if type(value) is not int or not minimum <= value < 2**63:
        raise ValueError("invalid_integer")
    return value


def _stamp(value):
    if not isinstance(value, str) or len(value) != 24 or not value.endswith("Z"):
        raise ValueError("invalid_timestamp")
    from datetime import datetime
    if datetime.strptime(value, "%Y-%m-%dT%H:%M:%S.%fZ").strftime(
            "%Y-%m-%dT%H:%M:%S.%f")[:23] + "Z" != value:
        raise ValueError("invalid_timestamp")
    return value


def _mac(key, kind, value):
    return hmac.digest(key, DOMAIN + kind + b"\x00" + _encode(value), "sha256").hex()


class EvidenceChain:
    """One session, strict sequence order; exact stored payload bytes are bound."""
    def __init__(self, key, session, started_at):
        if not isinstance(key, bytes) or len(key) != 32:
            raise ValueError("invalid_key")
        self._key = key
        self.session = _integer(session)
        self.started_at = _stamp(started_at)
        self.count = 0
        self.last_sequence = 0
        self.head = _mac(key, b"genesis", [self.session, self.started_at])
        self.closed = False

    def append(self, sequence, timestamp, gap_ms, payload):
        if self.closed or self.count >= MAX_SAMPLES:
            raise ValueError("chain_closed_or_full")
        sequence = _integer(sequence)
        if sequence <= self.last_sequence:
            raise ValueError("invalid_sequence")
        timestamp = _stamp(timestamp)
        if gap_ms is not None:
            _integer(gap_ms)
        if not isinstance(payload, str) or len(payload.encode("utf-8")) > MAX_PAYLOAD_BYTES:
            raise ValueError("invalid_payload")
        self.head = _mac(self._key, b"sample", [
            self.session, self.count + 1, sequence, timestamp, gap_ms,
            hashlib.sha256(payload.encode("utf-8")).hexdigest(), self.head])
        self.last_sequence = sequence
        self.count += 1
        return self.head

    def seal(self, ended_at, reason):
        if self.closed:
            raise ValueError("chain_closed")
        ended_at = _stamp(ended_at)
        if reason not in ("user", "shutdown", "interrupted", "storage-error"):
            raise ValueError("invalid_reason")
        self.closed = True
        body = [1, self.session, self.started_at, ended_at, reason,
                self.count, self.last_sequence, self.head]
        return {"body": body, "tag": _mac(self._key, b"seal", body)}


def verify(key, session, started_at, ended_at, reason, rows, seal):
    """Rows must be ordered (sequence, timestamp, gap_ms, exact payload text).
    False means the supplied evidence does not match the authenticated seal.
    """
    try:
        if type(seal) is not dict or set(seal) != {"body", "tag"}:
            return False
        if not isinstance(seal["tag"], str) or len(seal["tag"]) != 64:
            return False
        chain = EvidenceChain(key, session, started_at)
        for row in rows:
            chain.append(*row)
        expected = chain.seal(ended_at, reason)
        return (_encode(seal["body"]) == _encode(expected["body"])
                and hmac.compare_digest(seal["tag"], expected["tag"]))
    except (ValueError, TypeError, OverflowError, UnicodeError, RecursionError):
        return False


def sample_tag(key, session, started_at, sequence, timestamp, gap_ms, payload):
    """Authenticate a retained row independently of retention and page boundaries."""
    if not isinstance(key, bytes) or len(key) != 32:
        raise ValueError("invalid_key")
    if gap_ms is not None:
        _integer(gap_ms)
    if not isinstance(payload, str) or len(payload.encode("utf-8")) > MAX_PAYLOAD_BYTES:
        raise ValueError("invalid_payload")
    return _mac(key, b"retained-row", [
        _integer(session), _stamp(started_at), _integer(sequence),
        _stamp(timestamp), gap_ms, hashlib.sha256(payload.encode("utf-8")).hexdigest()])


def verify_sample(key, tag, *fields):
    try:
        return (isinstance(tag, str) and len(tag) == 64
                and hmac.compare_digest(tag, sample_tag(key, *fields)))
    except (ValueError, TypeError, UnicodeError, OverflowError):
        return False
