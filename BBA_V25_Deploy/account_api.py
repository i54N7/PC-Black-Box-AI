"""BBA V22 development: same-origin Supabase Auth, no privileged API key."""
import json
import os
import re
import time
import threading
from collections import deque
from http.cookies import SimpleCookie
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError

ACCESS = '__Host-bba-access'
REFRESH = '__Host-bba-refresh'
LOCK = threading.Lock()
LIMIT = deque()
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None
OPENER = build_opener(NoRedirect())
class ApiError(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code

def upstream(path, body=None, token=None, method='POST'):
    url = os.environ.get('SUPABASE_URL','').rstrip('/')
    key = os.environ.get('SUPABASE_PUBLISHABLE_KEY','')
    if not re.fullmatch(r'https://[a-z0-9]+\.supabase\.co',url) or not key.startswith('sb_publishable_'):
        raise ApiError(503,'not_configured')
    headers = {'apikey':key,'Accept':'application/json'}
    if token:
        headers['Authorization']='Bearer '+token
    data = None if body is None else json.dumps(body,ensure_ascii=False).encode()
    if data is not None:
        headers['Content-Type']='application/json'
    request=Request(url+path,data=data,headers=headers,method=method)
    try:
        with OPENER.open(request,timeout=8) as response:
            raw=response.read(262145)
            if len(raw)>262144: raise ApiError(502,'upstream')
            return json.loads(raw) if raw else {}
    except HTTPError as e:
        raise ApiError(e.code if e.code in (400,401,403,409,422,429) else 502,
                       'rate_limit' if e.code==429 else 'auth_failed' if e.code in (400,401,403,422) else 'upstream') from None
    except (URLError,TimeoutError,ValueError):
        raise ApiError(502,'upstream') from None

def cookie(name,value='',age=0):
    if not isinstance(value,str) or not re.fullmatch(r'[A-Za-z0-9_.~-]*',value) or len(value)>3800:
        raise ApiError(502,'invalid_session')
    return ('Set-Cookie',f'{name}={value}; Path=/; Max-Age={age}; Secure; HttpOnly; SameSite=Strict')

def session_headers(result):
    a,r=result.get('access_token'),result.get('refresh_token')
    if not a or not r: raise ApiError(401,'auth_failed')
    age=result.get('expires_in',3600)
    if not isinstance(age,int): age=3600
    return a,[cookie(ACCESS,a,max(1,min(age,3600))),cookie(REFRESH,r,604800)]

def session(env):
    jar=SimpleCookie()
    try: jar.load(env.get('HTTP_COOKIE',''))
    except Exception: raise ApiError(401,'sign_in')
    a=jar[ACCESS].value if ACCESS in jar else ''
    r=jar[REFRESH].value if REFRESH in jar else ''
    headers=[]
    if a:
        try: return a,upstream('/auth/v1/user',token=a,method='GET'),headers
        except ApiError as e:
            if e.status not in (401,403): raise
    if not r: raise ApiError(401,'sign_in')
    result=upstream('/auth/v1/token?grant_type=refresh_token',{'refresh_token':r})
    a,headers=session_headers(result)
    user=result.get('user')
    if not isinstance(user,dict) or not user.get('id'): raise ApiError(401,'sign_in')
    return a,user,headers

def public_user(user):
    if not isinstance(user,dict) or not user.get('id'): raise ApiError(401,'sign_in')
    return {'id':user['id'],'email':user.get('email','')}

def email_password(data,need_password=True):
    email=data.get('email','')
    password=data.get('password','')
    if not isinstance(email,str) or not 3<=len(email.strip())<=254 or '@' not in email:
        raise ApiError(400,'invalid_input')
    if need_password and (not isinstance(password,str) or not 12<=len(password)<=128):
        raise ApiError(400,'invalid_input')
    return email.strip(),password

def application(env,start):
    path=env.get('PATH_INFO','')
    def reply(status,body,headers=()):
        raw=json.dumps(body,ensure_ascii=False).encode()
        reason={200:'OK',400:'Bad Request',401:'Unauthorized',403:'Forbidden',404:'Not Found',409:'Conflict',422:'Unprocessable Content',429:'Too Many Requests',502:'Bad Gateway',503:'Service Unavailable'}.get(status,'Error')
        start(f'{status} {reason}', [('Content-Type','application/json; charset=utf-8'),('Cache-Control','no-store'),('Content-Length',str(len(raw))),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('X-Frame-Options','DENY'),*headers])
        return [raw]
    allowed=(os.environ.get('RENDER_EXTERNAL_URL') or os.environ.get('BBA_PUBLIC_ORIGIN','')).rstrip('/')
    if env.get('REQUEST_METHOD')!='POST' or not allowed.startswith('https://') or env.get('HTTP_ORIGIN')!=allowed or env.get('HTTP_HOST')!=allowed.split('://',1)[1] or env.get('HTTP_SEC_FETCH_SITE') not in (None,'same-origin') or env.get('CONTENT_TYPE','').split(';')[0]!='application/json':
        return reply(403,{'error':'denied'})
    headers=[]
    try:
        size=int(env.get('CONTENT_LENGTH') or '0')
        if not 1<=size<=(26000 if path=='/api/account/memory' else 8192): raise ValueError()
        data=json.loads(env['wsgi.input'].read(size))
        if not isinstance(data,dict): raise ValueError()
        if path in ('/api/account/signup','/api/account/login','/api/account/verify','/api/account/recover','/api/account/resend'):
            with LOCK:
                now=time.monotonic()
                while LIMIT and LIMIT[0]<now-60: LIMIT.popleft()
                if len(LIMIT)>=30: raise ApiError(429,'rate_limit')
                LIMIT.append(now)
        if path=='/api/account/memory':
            action=data.get('action')
            payload=data.get('data',{})
            if action not in ('list','settings','device_add','device_update','device_delete','save','read','delete') or not isinstance(payload,dict):
                raise ApiError(400,'invalid_input')
            a,user,headers=session(env)
            result=upstream('/rest/v1/rpc/bba_memory',{'p_action':action,'p_data':payload},token=a)
            return reply(200,{'memory':result},headers)
        if path=='/api/account/resend':
            email,_=email_password(data,False)
            upstream('/auth/v1/resend',{'email':email,'type':'signup'})
            return reply(200,{'ok':True})
        if path=='/api/account/signup':
            email,password=email_password(data)
            upstream('/auth/v1/signup',{'email':email,'password':password})
            return reply(200,{'ok':True})
        if path=='/api/account/login':
            email,password=email_password(data)
            result=upstream('/auth/v1/token?grant_type=password',{'email':email,'password':password})
            a,headers=session_headers(result)
            return reply(200,{'user':public_user(result.get('user'))},headers)
        if path=='/api/account/recover':
            email,_=email_password(data,False)
            upstream('/auth/v1/recover',{'email':email})
            return reply(200,{'ok':True})
        if path=='/api/account/verify':
            email,_=email_password(data,False)
            token=data.get('token','')
            kind=data.get('type')
            if kind not in ('email','recovery') or not isinstance(token,str) or not re.fullmatch(r'\d{6,8}',token): raise ApiError(400,'invalid_input')
            result=upstream('/auth/v1/verify',{'email':email,'token':token,'type':kind})
            a,headers=session_headers(result)
            return reply(200,{'user':public_user(result.get('user'))},headers)
        if path=='/api/account/logout':
            headers=[cookie(ACCESS),cookie(REFRESH)]
            try:
                a,_,_=session(env)
                upstream('/auth/v1/logout?scope=local',token=a)
            except ApiError: pass
            return reply(200,{'ok':True},headers)
        if path=='/api/account/me':
            a,user,headers=session(env)
            return reply(200,{'user':public_user(user)},headers)
        if path=='/api/account/password':
            password=data.get('password')
            if not isinstance(password,str) or not 12<=len(password)<=128: raise ApiError(400,'invalid_input')
            a,user,headers=session(env)
            upstream('/auth/v1/user',{'password':password},token=a,method='PUT')
            return reply(200,{'ok':True},headers)
        return reply(404,{'error':'not_found'})
    except (ValueError,TypeError,KeyError):
        return reply(400,{'error':'invalid_input'},headers)
    except ApiError as e:
        return reply(e.status,{'error':e.code},headers)
