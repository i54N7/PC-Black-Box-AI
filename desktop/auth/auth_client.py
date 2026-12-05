"""Unwired native auth prototype. No UI, disk persistence or production configuration."""
import json
import re
import threading
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler
from urllib.error import HTTPError, URLError
from uuid import UUID


class AuthError(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class SupabaseTransport:
    def __init__(self, origin, publishable_key):
        if not re.fullmatch(r'https://[a-z0-9]+\.supabase\.co', origin):
            raise AuthError('invalid_origin')
        if not re.fullmatch(r'sb_publishable_[A-Za-z0-9_-]+', publishable_key):
            raise AuthError('invalid_key')
        self._origin = origin
        self._key = publishable_key
        self._opener = build_opener(ProxyHandler({}), NoRedirect())

    def __call__(self, operation, body=None, token=None):
        paths = {'login': ('POST', '/token?grant_type=password'),
                 'refresh': ('POST', '/token?grant_type=refresh_token'),
                 'user': ('GET', '/user'), 'logout': ('POST', '/logout?scope=local')}
        if operation not in paths:
            raise AuthError('invalid_operation')
        method, path = paths[operation]
        headers = {'apikey': self._key, 'Accept': 'application/json'}
        if token:
            headers['Authorization'] = 'Bearer ' + token
        raw = None if body is None else json.dumps(body).encode('utf-8')
        if raw is not None:
            headers['Content-Type'] = 'application/json'
        try:
            req = Request(self._origin + '/auth/v1' + path, raw, headers, method=method)
            with self._opener.open(req, timeout=8) as response:
                raw = response.read(262145)
                if len(raw) > 262144:
                    raise AuthError('invalid_response')
                result = json.loads(raw) if raw else {}
                if not isinstance(result, dict):
                    raise AuthError('invalid_response')
                return result
        except HTTPError as exc:
            raise AuthError('denied' if exc.code in (400, 401, 403) else
                            'rate_limit' if exc.code == 429 else 'unavailable') from None
        except (URLError, OSError, ValueError):
            raise AuthError('unavailable') from None


class AuthSession:
    """Serialized session operations; credentials never returned to UI or stored on disk."""
    def __init__(self, transport):
        self._transport = transport
        self._lock = threading.RLock()
        self._tokens = None
        self._user = None

    @staticmethod
    def _token(value):
        if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_.~-]{1,8192}', value):
            raise AuthError('invalid_response')
        return value

    def _accept(self, response, expected_id=None):
        access = self._token(response.get('access_token'))
        refresh = self._token(response.get('refresh_token'))
        user = self._transport('user', token=access)
        try:
            uid = str(UUID(user.get('id', '')))
        except (ValueError, TypeError, AttributeError):
            raise AuthError('invalid_identity') from None
        email = user.get('email')
        if user.get('is_anonymous') is True or not isinstance(email, str) or not 3 <= len(email) <= 254 or '@' not in email:
            raise AuthError('invalid_identity')
        if expected_id is not None and uid != expected_id:
            raise AuthError('identity_changed')
        self._tokens = (access, refresh)
        self._user = {'id': uid, 'email': email}
        return self.status()

    def status(self):
        with self._lock:
            if self._user is None:
                return {'authenticated': False, 'enterprise': False}
            return {'authenticated': True, 'enterprise': False, 'user': dict(self._user)}

    def login(self, email, password):
        with self._lock:
            if self._tokens is not None:
                raise AuthError('logout_required')
            if not isinstance(email, str) or not 3 <= len(email.strip()) <= 254 or '@' not in email or not isinstance(password, str) or not 12 <= len(password) <= 128:
                raise AuthError('invalid_input')
            return self._accept(self._transport('login', {'email': email.strip(), 'password': password}))

    def refresh(self):
        with self._lock:
            if self._tokens is None:
                raise AuthError('sign_in_required')
            _, refresh = self._tokens
            expected_id = self._user['id']
            try:
                return self._accept(self._transport('refresh', {'refresh_token': refresh}), expected_id)
            except Exception:
                # Fail closed: never present stale or switched identity as authenticated.
                self._tokens = self._user = None
                raise

    def logout(self):
        with self._lock:
            tokens = self._tokens
            self._tokens = self._user = None
            if tokens is not None:
                self._transport('logout', token=tokens[0])
            return self.status()
