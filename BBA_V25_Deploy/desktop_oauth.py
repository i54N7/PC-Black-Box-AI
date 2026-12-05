"""First-party Desktop OAuth consent. Browser session stays server-side."""
import json
import os
import re
from urllib.parse import urlsplit, parse_qs
import account_api
from request_json import read_wsgi_object

CALLBACK = 'http://127.0.0.1:43817/callback'
SCOPES = {'openid', 'email', 'profile'}
UUID = re.compile(r'[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}')
IDENT = re.compile(r'[A-Za-z0-9_-]{16,256}')
HTML = """<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BBA Desktop — ربط الحساب</title><link rel="stylesheet" href="/oauth/consent.css"><script src="/oauth/consent.js" defer></script></head><body><main><p class="brand" dir="ltr">BBA · PC BLACK BOX AI</p><h1>ربط حسابك بتطبيق BBA</h1><p>مشاركة هوية حسابك مع تطبيق BBA Desktop فقط. تسجيلات الجهاز تبقى محلية.</p><p id="status" role="status">جاري التحقق من طلب الربط…</p><p id="identity" dir="ltr"></p><p id="scopes" dir="ltr"></p><a id="login" href="/landing-03/" target="_blank" rel="noopener noreferrer" hidden>سجّل الدخول في الموقع (فتح تبويب جديد)</a><div class="actions"><button id="retry" hidden>تحقق من تسجيل الدخول</button><button id="approve" hidden>موافقة ومتابعة</button><button id="deny" hidden>رفض</button></div><small dir="ltr">Security First. Privacy Always.</small></main></body></html>"""
CSS = """*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c101a;color:#eef3f8;font:16px system-ui,sans-serif;padding:24px}main{width:min(100%,540px);border:1px solid #354355;border-radius:20px;background:#161d29;padding:32px;line-height:1.8}h1{font-size:26px}.brand,small{color:#9ac6d4;letter-spacing:1px}button,a{font:inherit;color:#eef3f8}button{padding:10px 18px;border:1px solid #5c7585;background:#273e4a;border-radius:10px;cursor:pointer}button:disabled{opacity:.5}.actions{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0}a{color:#a7d8eb}small{display:block;margin-top:26px}[hidden]{display:none!important}"""
JS = """'use strict';
const $=id=>document.getElementById(id);
const id=new URLSearchParams(location.search).get('authorization_id');
let user=null, redirect=null, busy=false;
function show(el,yes){$(el).hidden=!yes;}
function safeRedirect(value){const u=new URL(value);if(u.origin!=='http://127.0.0.1:43817'||u.pathname!=='/callback'||u.username||u.password||u.hash)throw Error('redirect');location.assign(u.href);}
async function call(action){const r=await fetch('/oauth/consent/api',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({authorization_id:id,action,user_id:user})});const data=await r.json();if(!r.ok)throw Error(data.error||'failed');return data;}
async function load(){if(busy)return;busy=true;user=null;redirect=null;for(const name of ['login','retry','approve','deny'])show(name,false);$('identity').textContent='';$('scopes').textContent='';$('status').textContent='جاري التحقق…';try{const d=await call('details');user=d.user.id;redirect=d.redirect_url||null;$('identity').textContent=d.user.email;$('scopes').textContent=d.scope||'Previously authorized';$('status').textContent=redirect?'سبق أن وافقت على الربط. تابع للعودة إلى التطبيق.':'راجع حسابك والصلاحيات قبل الموافقة.';show('approve',true);show('deny',!redirect);}catch(e){$('status').textContent=e.message==='sign_in'?'سجّل الدخول أولاً، ثم ارجع لهذا التبويب واضغط تحقق.':'تعذر التحقق. ابدأ طلب ربط جديد من التطبيق.';show('login',e.message==='sign_in');show('retry',true);}finally{busy=false;}}
async function decide(action){if(busy||!user)return;busy=true;show('approve',false);show('deny',false);try{if(redirect){safeRedirect(redirect);return;}const d=await call(action);safeRedirect(d.redirect_url);}catch(e){$('status').textContent='تعذر إكمال الربط. ابدأ طلباً جديداً من التطبيق.';}finally{busy=false;}}
$('retry').addEventListener('click',load);$('approve').addEventListener('click',()=>decide('approve'));$('deny').addEventListener('click',()=>decide('deny'));load();"""


def safe_redirect(value):
    if not isinstance(value, str) or len(value)>4096:
        raise account_api.ApiError(403, 'denied')
    u=urlsplit(value)
    if (u.scheme,u.netloc,u.path,u.fragment)!=('http','127.0.0.1:43817','/callback',''):
        raise account_api.ApiError(403,'denied')
    q=parse_qs(u.query,max_num_fields=8,keep_blank_values=True)
    if set(q)-{'code','state','error','error_description'} or any(len(v)!=1 for v in q.values()):
        raise account_api.ApiError(403,'denied')
    if not IDENT.fullmatch(q.get('state',[''])[0]) or ('code' in q)==('error' in q):
        raise account_api.ApiError(403,'denied')
    if 'code' in q and not IDENT.fullmatch(q['code'][0]):
        raise account_api.ApiError(403,'denied')
    return value


def application(env,start):
    headers=[]
    def reply(status,body,mime='application/json; charset=utf-8'):
        raw=body.encode('utf-8') if isinstance(body,str) else json.dumps(body,ensure_ascii=False).encode('utf-8')
        reason={200:'OK',400:'Bad Request',401:'Unauthorized',403:'Forbidden',404:'Not Found',429:'Too Many Requests',502:'Bad Gateway',503:'Service Unavailable'}.get(status,'Error')
        start(f'{status} {reason}', [('Content-Type',mime),('Content-Length',str(len(raw))),('Cache-Control','no-store'),('Referrer-Policy','no-referrer'),('X-Content-Type-Options','nosniff'),('X-Frame-Options','DENY'),('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"),*headers])
        return [raw]
    path=env.get('PATH_INFO','')
    allowed=account_api.request_origin(env)
    if not allowed: return reply(403,{'error':'denied'})
    if env.get('REQUEST_METHOD')=='GET':
        pages={'/oauth/consent':(HTML,'text/html; charset=utf-8'),'/oauth/consent.js':(JS,'application/javascript; charset=utf-8'),'/oauth/consent.css':(CSS,'text/css; charset=utf-8')}
        if path in pages: return reply(200,*pages[path])
    if path!='/oauth/consent/api' or env.get('REQUEST_METHOD')!='POST' or env.get('HTTP_ORIGIN')!=allowed or env.get('HTTP_SEC_FETCH_SITE') not in (None,'same-origin') or env.get('CONTENT_TYPE','').split(';')[0]!='application/json':
        return reply(403,{'error':'denied'})
    try:
        client_id=os.environ.get('BBA_DESKTOP_OAUTH_CLIENT_ID','')
        if not UUID.fullmatch(client_id): raise account_api.ApiError(503,'not_configured')
        data=read_wsgi_object(env,4096)
        aid,action=data.get('authorization_id'),data.get('action')
        if not isinstance(aid,str) or not IDENT.fullmatch(aid) or action not in ('details','approve','deny'):
            raise account_api.ApiError(400,'invalid_input')
        try: token,user,headers=account_api.session(env)
        except account_api.ApiError as exc:
            if exc.status in (400,401,403): raise account_api.ApiError(401,'sign_in') from None
            raise
        identity=account_api.public_user(user)
        if action!='details' and data.get('user_id')!=identity['id']:
            raise account_api.ApiError(403,'denied')
        upstream_path='/auth/v1/oauth/authorizations/'+aid
        details=account_api.upstream(upstream_path,token=token,method='GET')
        # Supabase may return a code immediately for an existing grant. Only allow our fixed callback.
        if 'redirect_url' in details:
            if action=='deny': raise account_api.ApiError(403,'denied')
            return reply(200,{'user':identity,'redirect_url':safe_redirect(details['redirect_url'])})
        if (details.get('client',{}).get('id')!=client_id or details.get('redirect_uri')!=CALLBACK or details.get('user',{}).get('id')!=identity['id'] or set(details.get('scope','').split())!=SCOPES):
            raise account_api.ApiError(403,'denied')
        if action=='details': return reply(200,{'user':identity,'scope':'openid email profile'})
        result=account_api.upstream(upstream_path+'/consent',{'action':action},token=token)
        return reply(200,{'user':identity,'redirect_url':safe_redirect(result.get('redirect_url'))})
    except account_api.ApiError as exc: return reply(exc.status,{'error':exc.code})
    except (ValueError,TypeError,KeyError,AttributeError): return reply(400,{'error':'invalid_input'})
