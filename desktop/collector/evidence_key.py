"""Local evidence key storage. Windows user DPAPI, no plaintext fallback."""
import ctypes
from ctypes import wintypes
import os
from pathlib import Path
import secrets
import sqlite3
import tempfile


class _Blob(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_ubyte))]


class WindowsEvidenceProtection:
    def _transform(self, data, decrypt):
        if os.name != "nt":
            raise OSError("dpapi_unavailable")
        crypt = ctypes.WinDLL("crypt32", use_last_error=True)
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        ptr = ctypes.POINTER(_Blob)
        function = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
        function.argtypes = [ptr, ctypes.c_void_p, ptr, ctypes.c_void_p,
                             ctypes.c_void_p, wintypes.DWORD, ptr]
        function.restype = wintypes.BOOL
        kernel.LocalFree.argtypes = [ctypes.c_void_p]
        kernel.LocalFree.restype = ctypes.c_void_p
        raw = (ctypes.c_ubyte * len(data)).from_buffer_copy(data)
        domain = b"BBA evidence key v1"
        entropy = (ctypes.c_ubyte * len(domain)).from_buffer_copy(domain)
        source = _Blob(len(data), raw)
        extra = _Blob(len(domain), entropy)
        output = _Blob()
        try:
            # CRYPTPROTECT_UI_FORBIDDEN, user scope (not LOCAL_MACHINE).
            if not function(ctypes.byref(source), None, ctypes.byref(extra),
                            None, None, 1, ctypes.byref(output)):
                raise OSError("dpapi_failed")
            if not 0 < output.size <= 65536:
                raise OSError("dpapi_invalid_output")
            return ctypes.string_at(output.data, output.size)
        finally:
            ctypes.memset(raw, 0, len(data))
            if output.data:
                ctypes.memset(output.data, 0, output.size)
                kernel.LocalFree(output.data)

    def protect(self, data):
        return self._transform(data, False)

    def unprotect(self, data):
        return self._transform(data, True)


class EvidenceKeyStore:
    """Caller must explicitly provision a new key, never silently replace one.
    Production caller must distinguish a fresh archive from missing key material.
    """
    def __init__(self, directory, protector=None):
        self.path = Path(directory) / "evidence-key.dpapi"
        self.protector = protector if protector is not None else WindowsEvidenceProtection()

    def load(self):
        with self.path.open("rb") as stream:
            blob = stream.read(65537)
        if not 0 < len(blob) <= 65536:
            raise ValueError("invalid_key_blob")
        key = self.protector.unprotect(blob)
        if not isinstance(key, bytes) or len(key) != 32:
            raise ValueError("invalid_key")
        return key

    def create_new(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        key = secrets.token_bytes(32)
        blob = self.protector.protect(key)
        if not isinstance(blob, bytes) or not 0 < len(blob) <= 65536:
            raise ValueError("invalid_key_blob")
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(dir=self.path.parent, delete=False) as stream:
                temporary = Path(stream.name)
                stream.write(blob)
                stream.flush()
                os.fsync(stream.fileno())
            # Same-directory hard link publishes atomically without overwriting an
            # existing key. Fail closed on unsupported filesystems.
            os.link(temporary, self.path)
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)
        return key


def load_for_archive(directory, protector=None):
    """Only provision for a new/v1 archive. Missing v2 key is never replaced."""
    directory = Path(directory)
    store = EvidenceKeyStore(directory, protector)
    try:
        return store.load()
    except FileNotFoundError:
        path = directory / "recordings.sqlite3"
        if path.exists():
            from contextlib import closing
            with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
                version = db.execute("PRAGMA user_version").fetchone()[0]
                if version not in (0, 1):
                    raise ValueError("evidence_key_missing")
        return store.create_new()
