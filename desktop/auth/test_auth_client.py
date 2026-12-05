import unittest
from auth_client import AuthError, AuthSession, SupabaseTransport

UID = 'b88894e4-a1d3-49fe-8c69-8de04d6621b1'


class FakeTransport:
    def __init__(self):
        self.calls = []
        self.user = {'id': UID, 'email': 'test@example.invalid', 'app_metadata': {'role': 'admin'}}
        self.failure = None
        self.response = {'access_token': 'fake.access', 'refresh_token': 'fake-refresh'}

    def __call__(self, op, body=None, token=None):
        self.calls.append((op, body, token))
        if self.failure == op:
            raise AuthError('unavailable')
        return self.user if op == 'user' else self.response if op in ('login', 'refresh') else {}


class Tests(unittest.TestCase):
    def setUp(self):
        self.transport = FakeTransport()
        self.auth = AuthSession(self.transport)

    def login(self):
        return self.auth.login('test@example.invalid', 'test-password')

    def test_login_checks_server_identity_and_redacts_tokens(self):
        result = self.login()
        self.assertEqual(result, {'authenticated': True, 'enterprise': False, 'user': {'id': UID, 'email': 'test@example.invalid'}})
        self.assertEqual([c[0] for c in self.transport.calls], ['login', 'user'])

    def test_invalid_input_no_network(self):
        with self.assertRaises(AuthError):
            self.auth.login('invalid', 'short')
        self.assertEqual(self.transport.calls, [])

    def test_login_failure_closed(self):
        self.transport.failure = 'user'
        with self.assertRaises(AuthError): self.login()
        self.assertFalse(self.auth.status()['authenticated'])

    def test_refresh_rotates(self):
        self.login()
        self.transport.response = {'access_token': 'new.access', 'refresh_token': 'new-refresh'}
        self.auth.refresh()
        self.auth.refresh()
        self.assertEqual(self.transport.calls[-2][1]['refresh_token'], 'new-refresh')

    def test_refresh_identity_mismatch(self):
        self.login()
        self.transport.user['id'] = 'a88894e4-a1d3-49fe-8c69-8de04d6621b1'
        with self.assertRaisesRegex(AuthError, 'identity_changed'): self.auth.refresh()
        self.assertFalse(self.auth.status()['authenticated'])

    def test_refresh_failure(self):
        self.login()
        self.transport.failure = 'refresh'
        with self.assertRaises(AuthError): self.auth.refresh()
        self.assertFalse(self.auth.status()['authenticated'])

    def test_logout_failure_clears_local_state(self):
        self.login()
        self.transport.failure = 'logout'
        with self.assertRaises(AuthError): self.auth.logout()
        self.assertFalse(self.auth.status()['authenticated'])

    def test_switch_requires_logout(self):
        self.login()
        with self.assertRaisesRegex(AuthError, 'logout_required'): self.login()
        self.auth.logout()
        self.assertTrue(self.login()['authenticated'])

    def test_anonymous_denied(self):
        self.transport.user['is_anonymous'] = True
        with self.assertRaises(AuthError): self.login()
        self.assertFalse(self.auth.status()['authenticated'])

    def test_origin_and_key_allowlist(self):
        for origin, key in [('http://test.supabase.co', 'sb_publishable_test'), ('https://test.supabase.co.evil.invalid', 'sb_publishable_test'), ('https://test.supabase.co', 'sb_secret_test')]:
            with self.assertRaises(AuthError): SupabaseTransport(origin, key)


if __name__ == '__main__': unittest.main()
