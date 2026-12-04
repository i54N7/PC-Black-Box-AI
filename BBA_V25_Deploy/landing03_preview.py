"""Opt-in WSGI preview over the unchanged BBA application and account routes."""

import argparse
import hashlib
import io
import re
import webbrowser
from http.cookies import CookieError, SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs
from wsgiref.simple_server import WSGIRequestHandler, make_server
from wsgiref.util import setup_testing_defaults
from zipfile import ZipFile

import public_app


PREFIX = '/landing-03/'
BASELINE_SHA256 = '4f4964a3021d4a3b127e79195824df5b03e56bb1dc3b82b3f6de3c1942031e81'
BASELINE_SIZE = 289537
ASSET_ROOT = Path(__file__).parent / 'web'
INLINE_STYLE = re.compile(r' style="([^"]*)"')
STYLED_TAG = re.compile(r'<[A-Za-z][^<>]* style="[^"]*"[^<>]*>')
SERIES = ('#74c8cb', '#80a8e2', '#b2a5d3')
MIME = {'html': 'text/html; charset=utf-8', 'js': 'application/javascript; charset=utf-8',
        'css': 'text/css; charset=utf-8', 'jpg': 'image/jpeg', 'woff2': 'font/woff2'}
PREVIEW_CSP = public_app.CSP + "; font-src 'self'"
FONTS = ('inter.woff2', 'plex-ar-400.woff2', 'plex-ar-600.woff2', 'plex-ar-700.woff2')


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('The verified preview no longer matches an integration anchor')
    return text.replace(old, new, 1)


def externalize_styles(html, script):
    """Keep approved declarations while operating under the existing CSP."""
    declarations = {}

    def replace(tag):
        current = tag.group(0)
        style = INLINE_STYLE.search(current)
        value = style.group(1)
        if value == 'background:${colors[j]}':
            name = 'l03-series-${j}'
        else:
            name = declarations.setdefault(value, f'l03-original-{len(declarations)}')
        current = current[:style.start()] + current[style.end():]
        if ' class="' in current:
            return current.replace(' class="', f' class="{name} ', 1)
        return current[:-1] + f' class="{name}">'

    html = STYLED_TAG.sub(replace, html)
    script = STYLED_TAG.sub(replace, script)
    if INLINE_STYLE.search(html) or INLINE_STYLE.search(script):
        raise ValueError('Unexpected inline style in the preview')
    # Preserve the original inline declarations' precedence over the design selectors.
    scope = 'body#l03-root'
    css = '\n'.join(f'{scope} .{name}{{{value}}}' for value, name in declarations.items())
    css += '\n' + '\n'.join(f'{scope} .l03-series-{index}{{background:{color}}}' for index, color in enumerate(SERIES))
    return html, script, css


def account_markup():
    original = (ASSET_ROOT / 'index.html').read_text(encoding='utf-8')
    dialog = re.search(r'<dialog id="bba-account"(?=\s|>).*?</dialog>', original, re.S)
    if not dialog:
        raise ValueError('The original account dialog is missing')
    controls = (
        '<div hidden><button id="enter-app" type="button"></button>'
        '<button id="bba-top-profile" type="button"><span id="bba-top-profile-label"></span></button>'
        '<button id="bba-top-devices" type="button"><span id="bba-top-devices-label"></span></button>'
        '<button id="skip-startup" type="button"></button><button id="language" type="button"></button>'
        '<button id="welcome-language" type="button"></button><button id="settings-language" type="button"></button>'
        '<dialog id="settings-dialog"></dialog></div>'
    )
    return controls + dialog.group(0)


def integrate_design(original):
    css = re.search(r'<style>(.*?)</style>', original, re.S)
    script = re.search(r'<script>(.*?)</script>', original, re.S)
    if not css or not script:
        raise ValueError('The verified baseline is missing its style or script')
    body = replace_once(original, css.group(0),
                        '<link rel="stylesheet" href="design.css"><link rel="stylesheet" href="/account.css">'
                        '<link rel="stylesheet" href="integration.css"><link rel="stylesheet" href="cinematic.css">'
                        '<link rel="stylesheet" href="typography.css"><link rel="stylesheet" href="flightdeck.css">')
    body = replace_once(body, script.group(0), account_markup() +
                        '<script src="mvp.js" defer></script><script src="workspaces.js" defer></script>'
                        '<script src="design.js" defer></script><script src="overview.js" defer></script>'
                        '<script src="integration.js" defer></script><script src="chart.js" defer></script>'
                        '<script src="flight-motion.js" defer></script><script src="product-story.js" defer></script>'
                        '<script src="cinematic.js" defer></script>'
                        '<script src="legacy-account.js" defer></script>')
    body = replace_once(body, '<body>', '<body id="l03-root">')
    body = replace_once(body, '<button class="lang" id="lang">',
                        '<button class="lang" id="l03-sign-in" type="button" aria-haspopup="dialog">Sign in</button>'
                        '<button class="lang" id="lang">')
    body = replace_once(body, '<button id="import" data-t="Import log">',
                        '<button id="bba-account-open" class="outline" type="button" aria-haspopup="dialog">Account</button>'
                        '<button id="import" data-t="Import log">')
    body = replace_once(body, '<div class="content"',
                        '<p id="l03-session-notice" class="notice" role="status" hidden></p><div class="content"')
    body = replace_once(body, '<a class="secondary" href="#intelligence" data-t="Meet SAKER">Meet SAKER</a>',
                        '<a class="secondary" href="#intelligence" data-t="Meet SAKER">Meet SAKER</a>'
                        '<a class="secondary" id="l03-windows-download" href="download/">Windows download</a>')
    body = replace_once(body, '<a href="#enterprise" data-t="Enterprise">Enterprise</a>',
                        '<a href="/landing-03/personal" data-l03-public-overview="personal">Personal</a>'
                        '<a href="/landing-03/enterprise" data-l03-public-overview="enterprise">Enterprise</a>')
    body = replace_once(body, '<div class="below">',
                        '<div class="below"><nav class="l03-overview-links" aria-label="BBA product editions">'
                        '<a class="secondary" href="/landing-03/personal" data-l03-public-overview="personal">BBA Personal</a>'
                        '<a class="secondary" href="/landing-03/enterprise" data-l03-public-overview="enterprise">BBA Enterprise</a>'
                        '</nav>')

    js = replace_once(script.group(1),
                      "const data=()=>imported&&mode!=='enterprise'?imported:workspace?[]:mode==='enterprise'?[]:demo;const isDemo=()=>!workspace&&!imported;",
                      "let l03SignedIn=false,l03SessionVersion=0,l03ContextChanged=false;"
                      "const isDemo=()=>!imported&&!l03SignedIn&&!document.body.hasAttribute('data-account-pending');"
                      "const data=()=>imported&&mode!=='enterprise'?imported:isDemo()&&mode!=='enterprise'?demo:[];"
                      "function clearLandingReadings(){l03SessionVersion++;imported=null;$('#detail').hidden=true}"
                      "document.addEventListener('bba:account-context-changed',()=>{l03ContextChanged=true;clearLandingReadings()});"
                      "document.addEventListener('bba:landing-session',e=>{if(l03ContextChanged||l03SignedIn!==e.detail){"
                      "l03ContextChanged=false;l03SignedIn=e.detail;render()}});"
                      "document.addEventListener('bba:landing-session-ready',()=>{document.body.removeAttribute('data-account-pending');render()});")
    js = replace_once(js, 'const demoCPU=', 'mode=document.body.dataset.overview||mode;const demoCPU=')
    # A signed-in user can still open an explicitly local JSON file. Guests see the fixture.
    js = replace_once(js, "else if(b.id==='import')modal(", "else if(b.id==='import'&&l03SignedIn)modal(")
    js = replace_once(js, "else if(b.id==='chooseFile')", "else if(b.id==='chooseFile'&&l03SignedIn)")
    js = replace_once(js, "$('#import').disabled=mode==='enterprise';", "$('#import').disabled=mode==='enterprise'||!l03SignedIn;")
    js = replace_once(js, "let f=e.target.files[0];if(!f)return;", "let f=e.target.files[0];if(!f||!l03SignedIn)return;const sessionVersion=l03SessionVersion;")
    js = replace_once(js, "let raw=JSON.parse(await f.text()),arr=", "const text=await f.text();if(!l03SignedIn||sessionVersion!==l03SessionVersion)return;let raw=JSON.parse(text),arr=")
    js = replace_once(js, "if(!Object.keys(o).some(k=>k!=='timestamp'))", "BbaLandingMvp.addTemperature(a,o);if(!Object.keys(o).some(k=>k!=='timestamp'))")
    js = replace_once(js, "$('#content').innerHTML=head+inner;bindChart()", "$('#content').innerHTML=head+inner;"
                      "BbaLandingMvp.render({lang,mode,view,workspace,rows:data(),demo:isDemo(),imported:!!imported,signedIn:l03SignedIn});"
                      "BbaLandingWorkspaces.render({lang,mode,view,workspace,demo:isDemo(),signedIn:l03SignedIn});"
                      "document.dispatchEvent(new CustomEvent('bba:cockpit-render',{detail:{lang,mode,view,period,point,workspace,rows:data(),"
                      "sample:isDemo()?demo:[],endpoints:isDemo()?ep:[]}}))")
    js = replace_once(js, "function openWorkspace(){workspace=true;document.body.classList.add('workspace-open');$('#back').hidden=false;render();window.scrollTo(0,0)}"
                      "function closeWorkspace(){workspace=false;document.body.classList.remove('workspace-open');$('#back').hidden=true;render();window.scrollTo(0,0)}",
                      "function presentWorkspace(open){const apply=()=>{workspace=open;document.body.classList.toggle('workspace-open',open);"
                      "$('#back').hidden=!open;render()};if(document.dispatchEvent(new CustomEvent('bba:workspace-request',{cancelable:true,detail:{open,apply}})))apply()}"
                      "function openWorkspace(){presentWorkspace(true)}function closeWorkspace(){presentWorkspace(false)}")
    js = replace_once(js, 'else if(b.dataset.view){view=b.dataset.view;render()}',
                      'else if(b.dataset.view){view=b.dataset.view;render();if(b.dataset.journey)'
                      '$(\'.l03-mvp-nav [aria-current="step"]\')?.focus()}')
    body, js, style_utilities = externalize_styles(body, js)
    js += '\ndocument.addEventListener("DOMContentLoaded",render,{once:true});'
    return body, js, css.group(1) + '\n' + style_utilities


def preview_assets(archive):
    data = Path(archive).read_bytes()
    if len(data) != BASELINE_SIZE or hashlib.sha256(data).hexdigest() != BASELINE_SHA256:
        raise ValueError('Landing 03 archive size or SHA-256 did not match the approved baseline')
    with ZipFile(io.BytesIO(data)) as zipfile:
        read = lambda name: zipfile.read(f'BBA-Landing-03/{name}')
        html, script, css = integrate_design(read('index.html').decode('utf-8'))
        assets = {'index.html': html.encode(), 'design.js': script.encode(), 'design.css': css.encode(),
                  'night-flight.jpg': read('night-flight.jpg'), 'saker-official.jpg': read('saker-official.jpg')}
    for edition in ('personal', 'enterprise'):
        page = replace_once(html, '<body id="l03-root">',
                            f'<body id="l03-root" class="l03-overview-page" data-overview="{edition}">')
        assets[edition] = replace_once(page, '<title>BBA — Every spike has a story</title>',
                                       f'<title>BBA {edition.title()}</title>').encode()
    account = (ASSET_ROOT / 'account.js').read_text(encoding='utf-8')
    account = replace_once(account, 'user=next;}',
                           "user=next;document.dispatchEvent(new CustomEvent('bba:landing-session',{detail:!!user}));}")
    account = replace_once(account, ' // The callback has already exchanged the code on the server.',
                           " if(document.body.hasAttribute('data-account-pending')&&!googleResult)run(async()=>{"
                           "try{setAccountUser((await api('me')).user);}catch(e){"
                           "if(!['sign_in','auth_failed'].includes(e.code))throw e;setAccountUser(null);}});\n"
                           " // The callback has already exchanged the code on the server.")
    assets['legacy-account.js'] = account.encode()
    assets['integration.js'] = (ASSET_ROOT / 'landing03-integration.js').read_bytes()
    assets['integration.css'] = (ASSET_ROOT / 'landing03-integration.css').read_bytes()
    assets['mvp.js'] = (ASSET_ROOT / 'landing03-mvp.js').read_bytes()
    assets['cinematic.js'] = (ASSET_ROOT / 'landing03-cinematic.js').read_bytes()
    assets['cinematic.css'] = (ASSET_ROOT / 'landing03-cinematic.css').read_bytes()
    assets['chart.js'] = (ASSET_ROOT / 'landing03-cinematic-chart.js').read_bytes()
    assets['flight-motion.js'] = (ASSET_ROOT / 'landing03-flight-motion.js').read_bytes()
    assets['product-story.js'] = (ASSET_ROOT / 'landing03-product-story.js').read_bytes()
    assets['typography.css'] = (ASSET_ROOT / 'landing03-typography.css').read_bytes()
    assets['flightdeck.css'] = (ASSET_ROOT / 'landing03-flightdeck.css').read_bytes()
    assets.update({f'fonts/{name}': (ASSET_ROOT / 'fonts' / name).read_bytes() for name in FONTS})
    assets['workspaces.js'] = (ASSET_ROOT / 'landing03-workspaces.js').read_bytes()
    assets['overview.js'] = (ASSET_ROOT / 'landing03-overview.js').read_bytes()
    assets['download/'] = (ASSET_ROOT / 'landing03-download.html').read_bytes()
    assets['download.js'] = (ASSET_ROOT / 'landing03-download.js').read_bytes()
    return assets


def create_app(archive, original_app=public_app.application):
    assets = preview_assets(archive)
    pages = {'index.html', 'personal', 'enterprise'}

    def has_session_hint(env):
        cookies = SimpleCookie()
        try:
            cookies.load(env.get('HTTP_COOKIE', ''))
        except CookieError:
            return False
        return public_app.account_api.ACCESS in cookies or public_app.account_api.REFRESH in cookies

    def application(env, start_response):
        url = env.get('PATH_INFO', '')
        method = env.get('REQUEST_METHOD', '')
        redirects = {PREFIX[:-1]: PREFIX, PREFIX + 'download': PREFIX + 'download/',
                     PREFIX + 'personal/': PREFIX + 'personal', PREFIX + 'enterprise/': PREFIX + 'enterprise'}
        if method in ('GET', 'HEAD') and url in redirects:
            query = parse_qs(env.get('QUERY_STRING', ''))
            lang = '?lang=ar' if query.get('lang') == ['ar'] else ''
            start_response('308 Permanent Redirect', [('Location', redirects[url] + lang), ('Cache-Control', 'no-store')])
            return [b'']
        if method not in ('GET', 'HEAD') or not url.startswith(PREFIX):
            return original_app(env, start_response)
        name = url[len(PREFIX):] or 'index.html'
        if name not in assets:
            return original_app(env, start_response)
        data = assets[name]
        if name in pages and has_session_hint(env):
            data = data.replace(b'<body id="l03-root"', b'<body data-account-pending id="l03-root"', 1)
        start_response('200 OK', [
            ('Content-Type', MIME[name.rsplit('.', 1)[-1] if '.' in name else 'html']),
            ('Content-Length', str(len(data))),
            ('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff'),
            ('Referrer-Policy', 'no-referrer'), ('X-Frame-Options', 'DENY'),
            ('X-Robots-Tag', 'noindex, nofollow'), ('Content-Security-Policy', PREVIEW_CSP),
        ])
        return [data if method == 'GET' else b'']

    return application


class PreviewRequestHandler(WSGIRequestHandler):
    def log_message(self, *_):
        # OAuth callbacks can include transient codes in request URLs.
        pass


def check_preview(app):
    for path in (PREFIX, PREFIX + 'personal', PREFIX + 'enterprise', PREFIX + 'download/',
                 PREFIX + 'fonts/inter.woff2', PREFIX + 'chart.js', PREFIX + 'flight-motion.js',
                 PREFIX + 'product-story.js', PREFIX + 'flightdeck.css'):
        environ = {'PATH_INFO': path}
        setup_testing_defaults(environ)
        response = []
        body = b''.join(app(environ, lambda status, headers: response.append((status, dict(headers)))))
        status, headers = response[0]
        if status != '200 OK' or not body or headers.get('Content-Security-Policy') != PREVIEW_CSP:
            raise RuntimeError(f'Preview startup check failed at {path}')
    print('BBA preview routes, local font assets and CSP are ready.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--port', type=int, default=4173)
    parser.add_argument('--open', action='store_true', help='Open the local site in your browser after the server binds.')
    parser.add_argument('--check', action='store_true', help='Verify the preview bundle without opening a port.')
    options = parser.parse_args()
    app = create_app(options.archive)
    if options.check:
        check_preview(app)
    else:
        with make_server('127.0.0.1', options.port, app, handler_class=PreviewRequestHandler) as server:
            url = f'http://127.0.0.1:{server.server_port}{PREFIX}'
            print(url, flush=True)
            if options.open:
                webbrowser.open(url)
            server.serve_forever()
