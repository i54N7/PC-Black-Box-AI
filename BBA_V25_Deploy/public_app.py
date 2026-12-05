import json
import os
import time
import threading
from collections import deque
from pathlib import Path
import ai_server as ai
import account_api
import desktop_oauth
from request_json import read_wsgi_object
import agent

ROOT = Path(__file__).parent / 'web'
ASSETS = {'/about':'about.html','/privacy':'privacy.html','/terms':'terms.html','/legal.css':'legal.css','/':'index.html','/index.html':'index.html','/app.js':'app.js','/account.js':'account.js','/account.css':'account.css','/style.css':'style.css','/welcome.jpg':'welcome.jpg','/night-flight.jpg':'night-flight.jpg','/dashboard.jpg':'dashboard.jpg','/favicon.svg':'favicon.svg','/saker-email.png':'saker-email.png','/saker-official.jpg':'saker-official.jpg'}
TYPES = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'}
LOCK = threading.Lock()
MINUTE = deque()
DAY = deque()
SLOTS = threading.BoundedSemaphore(2)
CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

def application(env, start):
    method, path = env.get('REQUEST_METHOD'), env.get('PATH_INFO')
    def reply(status, body, kind='application/json; charset=utf-8', extra=()):
        if not isinstance(body, bytes): body=json.dumps(body,ensure_ascii=False).encode()
        start(status,[('Content-Type',kind),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('X-Frame-Options','DENY'),('Content-Security-Policy',CSP),*extra])
        return [b'' if method=='HEAD' else body]
    if method in ('GET','HEAD') and path=='/healthz': return reply('200 OK',{'ok':True})
    if method in ('GET','HEAD') and path in ASSETS:
        f=ROOT/ASSETS[path]
        return reply('200 OK',f.read_bytes(),TYPES[f.suffix])
    if path in ('/oauth/consent', '/oauth/consent.js', '/oauth/consent.css', '/oauth/consent/api'):
        return desktop_oauth.application(env,start)
    if path and path.startswith('/api/account/'):
        return account_api.application(env,start)
    desktop = path == '/api/desktop/chat'
    desktop_origin = desktop and env.get('HTTP_ORIGIN') == 'http://tauri.localhost' and env.get('HTTP_HOST') == 'bbasaker.com'
    desktop_headers = [('Access-Control-Allow-Origin', 'http://tauri.localhost'), ('Vary', 'Origin')] if desktop_origin else []
    if desktop and method == 'OPTIONS':
        if not desktop_origin or env.get('HTTP_ACCESS_CONTROL_REQUEST_METHOD') != 'POST':
            return reply('403 Forbidden', {'error':'denied'})
        return reply('200 OK', {}, extra=[*desktop_headers, ('Access-Control-Allow-Methods','POST'), ('Access-Control-Allow-Headers','Content-Type'), ('Access-Control-Max-Age','600')])
    if method!='POST' or path not in ('/api/chat','/api/incident-analysis','/api/agent','/api/desktop/chat'): return reply('404 Not Found',{'error':'not found'})
    host=env.get('HTTP_HOST','')
    origin=env.get('HTTP_ORIGIN','')
    allowed=account_api.request_origin(env)
    if desktop:
        if not desktop_origin or env.get('CONTENT_TYPE','').split(';')[0] != 'application/json':
            return reply('403 Forbidden', {'error':'denied'})
    elif not allowed or origin!=allowed or host!=allowed.split('://',1)[-1] or env.get('HTTP_SEC_FETCH_SITE') not in (None,'same-origin') or env.get('CONTENT_TYPE','').split(';')[0]!='application/json':
        return reply('403 Forbidden',{'error':'denied'})
    incident=path=='/api/incident-analysis'
    is_agent=path=='/api/agent'
    session_headers=list(desktop_headers)
    try:
        payload=read_wsgi_object(env,4096 if desktop else 12000 if incident else 40000)
        messages=ai.desktop_messages(payload) if desktop else agent.validate(payload) if is_agent else ai.incident_messages(payload) if incident else ai.build_messages(payload)
    except (ValueError,TypeError,KeyError): return reply('400 Bad Request',{'error':'invalid request'},extra=session_headers)
    if incident or is_agent:
        try:
            token,_,session_headers=account_api.session(env)
        except account_api.ApiError as e:
            return reply('401 Unauthorized' if e.status in (401,403) else '503 Service Unavailable',{'error':'sign_in' if e.status in (401,403) else 'unavailable'})
    if not ai.TOKEN: return reply('503 Service Unavailable',{'error':'not_configured'},extra=session_headers)
    if not SLOTS.acquire(blocking=False): return reply('503 Service Unavailable',{'error':'busy'},extra=session_headers)
    try:
        with LOCK:
            now=time.monotonic()
            while MINUTE and MINUTE[0]<=now-60: MINUTE.popleft()
            while DAY and DAY[0]<=now-86400: DAY.popleft()
            if len(MINUTE)>=8 or len(DAY)>=150: return reply('429 Too Many Requests',{'error':'rate limit'},extra=session_headers)
            MINUTE.append(now); DAY.append(now)
        return reply('200 OK',ai.desktop_answer(messages) if desktop else agent.answer(messages,token) if is_agent else ai.incident_answer(messages) if incident else ai.scoped_answer(messages),extra=session_headers)
    except account_api.ApiError as e:
        return reply('401 Unauthorized' if e.status in (401,403) else '503 Service Unavailable',{'error':'sign_in' if e.status in (401,403) else 'unavailable'},extra=session_headers)
    except ai.ModelError as e:
        return reply('503 Service Unavailable',{'error':e.code},extra=session_headers)
    except Exception:
        return reply('503 Service Unavailable',{'error':'model unavailable'},extra=session_headers)
    finally: SLOTS.release()


# The approved public bundle is generated separately from the private design archive.
# Keep existing API routes and legacy behavior unchanged when no release is installed.
legacy_application = application
RELEASE_BUNDLE = Path(__file__).with_name('landing03-release.zip')

from functools import lru_cache


@lru_cache(maxsize=1)
def release_application():
    from web_release import production_app
    return production_app(legacy_application)


def application(env, start):
    path = env.get('PATH_INFO', '')
    if (env.get('REQUEST_METHOD') in ('GET', 'HEAD')
            and (path in ('/', '/index.html', '/landing-03') or path.startswith('/landing-03/'))
            and RELEASE_BUNDLE.is_file()):
        return release_application()(env, start)
    return legacy_application(env, start)
