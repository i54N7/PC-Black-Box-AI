import json
import os
import time
import threading
from collections import deque
from pathlib import Path
import ai_server as ai
import account_api

ROOT = Path(__file__).parent / 'web'
ASSETS = {'/':'index.html','/index.html':'index.html','/app.js':'app.js','/account.js':'account.js','/account.css':'account.css','/style.css':'style.css','/welcome.jpg':'welcome.jpg','/night-flight.jpg':'night-flight.jpg','/dashboard.jpg':'dashboard.jpg','/favicon.svg':'favicon.svg','/saker-email.png':'saker-email.png'}
TYPES = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'}
LOCK = threading.Lock()
MINUTE = deque()
DAY = deque()
SLOTS = threading.BoundedSemaphore(2)
CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

def application(env, start):
    method, path = env.get('REQUEST_METHOD'), env.get('PATH_INFO')
    def reply(status, body, kind='application/json; charset=utf-8'):
        if not isinstance(body, bytes): body=json.dumps(body,ensure_ascii=False).encode()
        start(status,[('Content-Type',kind),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('X-Frame-Options','DENY'),('Content-Security-Policy',CSP)])
        return [b'' if method=='HEAD' else body]
    if method in ('GET','HEAD') and path=='/healthz': return reply('200 OK',{'ok':True})
    if method in ('GET','HEAD') and path in ASSETS:
        f=ROOT/ASSETS[path]
        return reply('200 OK',f.read_bytes(),TYPES[f.suffix])
    if path and path.startswith('/api/account/'):
        return account_api.application(env,start)
    if method!='POST' or path!='/api/chat': return reply('404 Not Found',{'error':'not found'})
    host=env.get('HTTP_HOST','')
    origin=env.get('HTTP_ORIGIN','')
    allowed=os.environ.get('RENDER_EXTERNAL_URL','').rstrip('/') or os.environ.get('BBA_PUBLIC_ORIGIN','').rstrip('/')
    if not allowed or origin!=allowed or host!=allowed.split('://',1)[-1] or env.get('HTTP_SEC_FETCH_SITE') not in (None,'same-origin') or env.get('CONTENT_TYPE','').split(';')[0]!='application/json':
        return reply('403 Forbidden',{'error':'denied'})
    try:
        n=int(env.get('CONTENT_LENGTH') or '0')
        if not 0<n<=40000: raise ValueError('length')
        messages=ai.build_messages(json.loads(env['wsgi.input'].read(n)))
    except (ValueError,TypeError,KeyError): return reply('400 Bad Request',{'error':'invalid request'})
    if not ai.TOKEN: return reply('503 Service Unavailable',{'error':'not_configured'})
    if not SLOTS.acquire(blocking=False): return reply('503 Service Unavailable',{'error':'busy'})
    try:
        with LOCK:
            now=time.monotonic()
            while MINUTE and MINUTE[0]<=now-60: MINUTE.popleft()
            while DAY and DAY[0]<=now-86400: DAY.popleft()
            if len(MINUTE)>=8 or len(DAY)>=150: return reply('429 Too Many Requests',{'error':'rate limit'})
            MINUTE.append(now); DAY.append(now)
        return reply('200 OK',ai.scoped_answer(messages))
    except ai.ModelError as e:
        return reply('503 Service Unavailable',{'error':e.code})
    except Exception:
        return reply('503 Service Unavailable',{'error':'model unavailable'})
    finally: SLOTS.release()
