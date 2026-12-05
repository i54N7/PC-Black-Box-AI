"""Opt-in refresh token persistence. Windows user-scope DPAPI; no plaintext fallback."""
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import tempfile
from uuid import UUID

from auth_client import AuthError, AuthSession


class _Blob(ctypes.Structure):
    _fields_ = [('size', wintypes.DWORD), ('data', ctypes.POINTER(ctypes.c_ubyte))]


class WindowsProtection:
    def __init__(self, origin):
        if os.name != 'nt':
            raise AuthError('windows_protection_unavailable')
        self.entropy = ('BBA Desktop session v1:' + origin).encode('utf-8')

    def _transform(self, data, decrypt):
        crypt = ctypes.WinDLL('crypt32', use_last_error=True)
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        ptr = ctypes.POINTER(_Blob)
        kernel.LocalFree.argtypes = [ctypes.c_void_p]
        kernel.LocalFree.restype = ctypes.c_void_p
        function = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
        function.argtypes = [ptr, ctypes.c_void_p, ptr, ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ptr]
        function.restype = wintypes.BOOL
        source = (ctypes.c_ubyte * len(data)).from_buffer_copy(data)
        entropy = (ctypes.c_ubyte * len(self.entropy)).from_buffer_copy(self.entropy)
        incoming = _Blob(len(data), source)
        extra = _Blob(len(self.entropy), entropy)
        output = _Blob()
        try:
            # UI_FORBIDDEN; deliberately never use LOCAL_MACHINE scope.
            if not function(ctypes.byref(incoming), None, ctypes.byref(extra), None, None, 1, ctypes.byref(output)):
                raise AuthError('storage_protection_failed')
            return ctypes.string_at(output.data, output.size)
        finally:
            ctypes.memset(source, 0, len(data))
            if output.data:
                ctypes.memset(output.data, 0, output.size)
                kernel.LocalFree(output.data)

    def protect(self, data):
        return self._transform(data, False)

    def unprotect(self, data):
        return self._transform(data, True)


class SessionStore:
    """Use a trusted app-local directory; the protector is injectable for unit tests."""
    def __init__(self, directory, protector):
        self.path = Path(directory) / 'auth-session.dpapi'
        self.protector = protector

    def save(self, uid, refresh):
        uid = str(UUID(uid))
        refresh = AuthSession._token(refresh)
        raw = json.dumps({'v': 1, 'uid': uid, 'refresh': refresh}, separators=(',', ':')).encode()
        encrypted = self.protector.protect(raw)
        if not isinstance(encrypted, bytes) or not 0 < len(encrypted) <= 65536:
            raise AuthError('storage_protection_failed')
        temporary = None
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=self.path.parent, delete=False) as stream:
                temporary = Path(stream.name)
                stream.write(encrypted)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(temporary, self.path)
        except OSError:
            raise AuthError('storage_write_failed') from None
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)

    def load(self):
        try:
            with self.path.open('rb') as stream:
                encrypted = stream.read(65537)
        except FileNotFoundError:
            return None
        except OSError:
            raise AuthError('storage_read_failed') from None
        if not 0 < len(encrypted) <= 65536:
            raise AuthError('storage_invalid')
        try:
            value = json.loads(self.protector.unprotect(encrypted))
            if not isinstance(value, dict) or value.get('v') != 1 or set(value) != {'v', 'uid', 'refresh'}:
                raise ValueError()
            return str(UUID(value['uid'])), AuthSession._token(value['refresh'])
        except (ValueError, TypeError, KeyError, AttributeError, AuthError):
            raise AuthError('storage_invalid') from None

    def clear(self):
        try:
            self.path.unlink(missing_ok=True)
        except OSError:
            raise AuthError('storage_clear_failed') from None
