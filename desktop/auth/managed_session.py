"""Prototype for opt-in persistence and expiry; not exposed over desktop IPC."""
import time
from auth_client import AuthError, AuthSession


class ManagedSession(AuthSession):
    def __init__(self, transport, store=None, clock=time.monotonic):
        super().__init__(transport)
        self._store = store
        self._clock = clock
        self._deadline = 0

    def _clear(self):
        self._tokens = self._user = None
        self._deadline = 0
        if self._store is not None:
            self._store.clear()

    def _accept(self, response, expected_id=None):
        expires = response.get('expires_in')
        if type(expires) is not int or expires <= 5:
            raise AuthError('invalid_expiry')
        deadline = self._clock() + min(expires, 3600) - 5
        try:
            super()._accept(response, expected_id)
            if self._clock() >= deadline:
                raise AuthError('session_expired')
            if self._store is not None:
                self._store.save(self._user['id'], self._tokens[1])
            self._deadline = deadline
            return self.status()
        except Exception:
            self._clear()
            raise

    def status(self):
        with self._lock:
            if self._clock() >= self._deadline:
                return {'authenticated': False, 'enterprise': False}
            return super().status()

    def login(self, email, password):
        with self._lock:
            if self._tokens is not None:
                raise AuthError('logout_required')
            # Never leave a previous account's persisted session behind.
            self._clear()
            return super().login(email, password)

    def refresh(self):
        with self._lock:
            if self._tokens is None:
                raise AuthError('sign_in_required')
            try:
                return super().refresh()
            except Exception:
                self._clear()
                raise

    def restore(self):
        with self._lock:
            if self._tokens is not None:
                raise AuthError('logout_required')
            if self._store is None:
                return self.status()
            try:
                saved = self._store.load()
                if saved is None:
                    return self.status()
                uid, refresh = saved
                response = self._transport('refresh', {'refresh_token': refresh})
                return self._accept(response, uid)
            except Exception:
                self._clear()
                raise

    def logout(self):
        with self._lock:
            tokens = self._tokens
            clear_error = None
            try:
                self._clear()
            except AuthError as error:
                clear_error = error
            try:
                if tokens is not None:
                    self._transport('logout', token=tokens[0])
            finally:
                # A failed local deletion must never be reported as successful logout.
                if clear_error is not None:
                    raise clear_error from None
            return self.status()
