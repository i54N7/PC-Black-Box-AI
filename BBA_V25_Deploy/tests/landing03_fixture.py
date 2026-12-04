"""Offline browser fixture. Calls the real WSGI routes with a fake Supabase peer."""

import base64
import io
import json
import os
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, os.environ.get('BBA_FIXTURE_APP_ROOT') or str(Path(__file__).resolve().parents[1]))
os.environ.pop('GROQ_API_KEY', None)

import account_api
import landing03_preview


HOST = 'bba-landing-review.test'
ORIGIN = f'https://{HOST}'
USERS = {name: {'id': f'fixture-{name}', 'email': f'{name}@bba.test'} for name in ('alice', 'bob')}


def client_session(name):
    return {'user': USERS[name], 'access_token': f'fixture-access-{name}',
            'refresh_token': f'fixture-refresh-{name}', 'expires_in': 600}


class Peer:
    def __init__(self):
        self.archives = {name: {} for name in USERS}

    def __call__(self, path, body=None, token=None, method='POST'):
        body = body or {}
        if path == '/auth/v1/token?grant_type=password':
            name = body['email'].split('@')[0]
            if name not in USERS or body.get('password') != 'Review-fixture-Only1':
                raise account_api.ApiError(401, 'auth_failed')
            return client_session(name)
        if path in ('/auth/v1/signup', '/auth/v1/recover', '/auth/v1/resend'):
            return {}
        if path == '/auth/v1/verify':
            name = body['email'].split('@')[0]
            if body.get('token') != '123456' or name not in USERS:
                raise account_api.ApiError(401, 'auth_failed')
            return client_session(name)
        if path == '/auth/v1/token?grant_type=refresh_token':
            raise account_api.ApiError(401, 'sign_in')
        owner = (token or '').removeprefix('fixture-access-')
        if owner not in USERS:
            raise account_api.ApiError(401, 'sign_in')
        if path == '/auth/v1/user':
            return USERS[owner]
        if path == '/auth/v1/logout?scope=local':
            return {}
        if path == '/rest/v1/rpc/bba_memory':
            action = body['p_action']
            archived = self.archives[owner]
            data = body['p_data']
            if action == 'list':
                return {'profile': {}, 'preferences': {}, 'devices': [],
                        'incidents': [row['incident'] for row in archived.values()]}
            if action == 'save':
                ident = data['id']
                report = {'incident': {'id': ident, 'scenario': data['scenario'],
                                       'created_at': data['samples'][0]['recorded_at']},
                          'samples': [dict(row, sample_index=index)
                                      for index, row in enumerate(data['samples'])],
                          'report': {'status': 'demo'}}
                archived[ident] = report
                previous_id = f'00000000-0000-4000-8000-00000000000{1 if owner == "alice" else 2}'
                archived.setdefault(previous_id, {
                    'incident': dict(report['incident'], id=previous_id, scenario='normal'),
                    'samples': [dict(row, cpu=24) for row in report['samples']],
                    'report': {'status': 'demo'},
                })
                return {'id': ident}
            if action == 'read':
                if data['id'] == f'fixture-report-{owner}':
                    return {'id': f'fixture-report-{owner}'}
                if data['id'] in archived:
                    return archived[data['id']]
            raise account_api.ApiError(403, 'denied')
        raise AssertionError(f'Unconfigured fixture route: {path}')


def no_google(_):
    raise account_api.ApiError(503, 'google_unavailable')


def dispatch(app, request):
    method = request.get('method', 'GET')
    raw = request.get('body', '').encode()
    environ = {'REQUEST_METHOD': method, 'PATH_INFO': request['path'],
               'QUERY_STRING': request.get('query', ''), 'HTTP_HOST': HOST,
               'CONTENT_LENGTH': str(len(raw)), 'CONTENT_TYPE': 'application/json',
               'wsgi.input': io.BytesIO(raw), 'HTTP_SEC_FETCH_SITE': 'same-origin'}
    if method == 'POST':
        environ['HTTP_ORIGIN'] = request.get('origin', ORIGIN)
    if request.get('cookie'):
        environ['HTTP_COOKIE'] = request['cookie']
    response = {}

    def start(status, headers):
        response.update(status=int(status.split()[0]), headers=headers)

    response['body'] = base64.b64encode(b''.join(app(environ, start))).decode()
    return response


def main():
    os.environ.pop('RENDER_EXTERNAL_URL', None)
    os.environ['BBA_PUBLIC_ORIGIN'] = ORIGIN
    app = landing03_preview.create_app(sys.argv[1])
    with patch.object(account_api, 'upstream', Peer()), patch.object(account_api, 'google_start', no_google):
        for line in sys.stdin:
            print(json.dumps(dispatch(app, json.loads(line))), flush=True)


if __name__ == '__main__':
    main()
