import os
import tempfile
import unittest
from pathlib import Path
from auth_client import AuthError
from managed_session import ManagedSession
from session_store import SessionStore, WindowsProtection
from test_auth_client import FakeTransport, UID


class TestProtector:
    # Fake codec ONLY for testing file lifecycle, not encryption.
    def protect(self, raw):
        return b'test:' + raw[::-1]

    def unprotect(self, raw):
        if not raw.startswith(b'test:'):
            raise AuthError('invalid')
        return raw[5:][::-1]


class ManagedTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.store = SessionStore(self.directory.name, TestProtector())
        self.transport = FakeTransport()
        self.transport.response['expires_in'] = 60
        self.now = 100
        self.auth = ManagedSession(self.transport, self.store, lambda: self.now)

    def login(self):
        return self.auth.login('test@example.invalid', 'test-password')

    def test_persist_refresh_only(self):
        self.assertTrue(self.login()['authenticated'])
        self.assertEqual(self.store.load(), (UID, 'fake-refresh'))
        raw = self.store.protector.unprotect(self.store.path.read_bytes())
        self.assertNotIn(b'fake.access', raw)
        self.assertNotIn(b'test-password', raw)

    def test_restore_revalidates_and_rotates(self):
        self.login()
        self.transport.response['refresh_token'] = 'rotated'
        restarted = ManagedSession(self.transport, self.store, lambda: self.now)
        self.assertFalse(restarted.status()['authenticated'])
        self.assertTrue(restarted.restore()['authenticated'])
        self.assertEqual(self.store.load(), (UID, 'rotated'))
        self.assertEqual([c[0] for c in self.transport.calls[-2:]], ['refresh', 'user'])

    def test_expiry_requires_refresh(self):
        self.login()
        self.now += 55
        self.assertFalse(self.auth.status()['authenticated'])
        self.assertTrue(self.auth.refresh()['authenticated'])

    def test_invalid_expiry_rejected(self):
        self.transport.response['expires_in'] = True
        with self.assertRaisesRegex(AuthError, 'invalid_expiry'):
            self.login()
        self.assertIsNone(self.store.load())

    def test_mismatched_restore_clears(self):
        self.login()
        self.transport.user['id'] = 'a88894e4-a1d3-49fe-8c69-8de04d6621b1'
        restarted = ManagedSession(self.transport, self.store)
        with self.assertRaisesRegex(AuthError, 'identity_changed'):
            restarted.restore()
        self.assertFalse(restarted.status()['authenticated'])
        self.assertIsNone(self.store.load())

    def test_corrupt_file_clears(self):
        self.store.path.write_bytes(b'bad data')
        with self.assertRaisesRegex(AuthError, 'storage_invalid'):
            self.auth.restore()
        self.assertIsNone(self.store.load())

    def test_network_failure_on_restore_clears(self):
        self.login()
        self.transport.failure = 'refresh'
        restarted = ManagedSession(self.transport, self.store)
        with self.assertRaises(AuthError): restarted.restore()
        self.assertIsNone(self.store.load())
        self.assertFalse(restarted.status()['authenticated'])

    def test_logout_clears_on_remote_failure(self):
        self.login()
        self.transport.failure = 'logout'
        with self.assertRaises(AuthError): self.auth.logout()
        self.assertIsNone(self.store.load())
        self.assertFalse(self.auth.status()['authenticated'])

    def test_opt_out_does_not_write(self):
        session = ManagedSession(self.transport)
        self.assertTrue(session.login('test@example.invalid', 'test-password')['authenticated'])
        self.assertFalse(self.store.path.exists())

    def test_storage_failure_does_not_authenticate(self):
        self.store.save = lambda *a: (_ for _ in ()).throw(AuthError('storage_write_failed'))
        with self.assertRaisesRegex(AuthError, 'storage_write_failed'): self.login()
        self.assertFalse(self.auth.status()['authenticated'])

    def test_refresh_before_restore_does_not_delete(self):
        self.login()
        restarted = ManagedSession(self.transport, self.store)
        with self.assertRaisesRegex(AuthError, 'sign_in_required'): restarted.refresh()
        self.assertEqual(self.store.load(), (UID, 'fake-refresh'))

    def test_failed_clear_reported_and_remote_logout_attempted(self):
        self.login()
        self.store.clear = lambda: (_ for _ in ()).throw(AuthError('storage_clear_failed'))
        self.transport.failure = 'logout'
        with self.assertRaisesRegex(AuthError, 'storage_clear_failed'): self.auth.logout()
        self.assertFalse(self.auth.status()['authenticated'])
        self.assertEqual(self.transport.calls[-1][0], 'logout')

    @unittest.skipUnless(os.name == 'nt', 'Requires Windows DPAPI')
    def test_windows_dpapi_roundtrip(self):
        protector = WindowsProtection('https://test.supabase.co')
        raw = b'test-session-token'
        encrypted = protector.protect(raw)
        self.assertNotEqual(encrypted, raw)
        self.assertEqual(protector.unprotect(encrypted), raw)
        with self.assertRaises(AuthError):
            WindowsProtection('https://other.supabase.co').unprotect(encrypted)
