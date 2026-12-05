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
        'css': 'text/css; charset=utf-8', 'jpg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp',
        'woff2': 'font/woff2'}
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
        '<button id="skip-startup" type="button"></button><button id="language" type="button"></button>'
        '<button id="welcome-language" type="button"></button><button id="settings-language" type="button"></button>'
        '<dialog id="settings-dialog"></dialog></div>'
    )
    return controls + dialog.group(0)


def original_public_markup(body):
    """Mount the original controls once, without the old welcome shell and header."""
    original = (ASSET_ROOT / 'index.html').read_text(encoding='utf-8')

    def section(name, end):
        return original[original.index(f'<section id="{name}"'):original.index(end)].strip()

    logs = section('logs', '<section id="assistant"')
    replay_start = logs.index('<div class="replay-box"')
    replay_end = logs.rindex('</div></section>')
    logs, replay = logs[:replay_start] + logs[replay_end:], logs[replay_start:replay_end]
    alerts = section('alerts', '<section id="privacy"')
    diagnostic = section('assistant', '<section id="alerts"')
    privacy = section('privacy', '<section id="identity"')
    toast = original[original.index('<aside id="alert-toast"'):original.index('<dialog id="settings-dialog"')]
    chat = original[original.index('<button id="ai-launch"'):original.index('<footer dir="ltr">')]
    chat = replace_once(chat, '<div class="ai-head">', '<div class="sr-ai-content"><div class="ai-head">')
    chat = replace_once(chat, '<div class="saker-heading"><img class="saker-mark" src="/saker-official.jpg" alt="" width="40" height="40"><div>',
                        '<div class="saker-heading"><div><img class="saker-chat-banner" src="/landing-03/saker-brand-banner.png" width="2172" height="724" alt="">')
    chat = replace_once(chat, '<div id="ai-form">', '</div><div id="ai-form">')
    for marker, content in {
        'original data': logs + alerts,
        'original intelligence': replay + diagnostic,
        'original privacy': privacy,
        'original overlays': toast + chat,
    }.items():
        content = re.sub(r'<(/?)h1(?=[ >])', r'<\1h3', content)
        body = replace_once(body, f'<!-- BBA {marker} -->', content)
    return body


def original_public_script():
    """Retain the original simulation, replay and assistant logic in the preview shell."""
    source = (ASSET_ROOT / 'app.js').read_text(encoding='utf-8')
    start = source.index('function renderGreeting()')
    end = source.index('function svgNode(')
    render = source[start:source.index('const sections =', start)]
    render = render[render.index('function renderLanguage()'):]
    fields = render[render.index("const container=$('fields')"):]
    render = ('function renderLanguage(){language=document.documentElement.lang;'
              "document.querySelectorAll('.l03-original [data-key]').forEach(node=>{node.textContent=tr(node.dataset.key);});"
              + fields.replace('renderGreeting();', ''))
    source = source[:start] + render + source[end:]

    start = source.index("for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',()=>{")
    end = source.index('const AI_PREVIEW=', start)
    wiring = source[start:source.index('let launchTimer;', start)]
    wiring = wiring[wiring.index("$('sample').addEventListener"):]
    wiring = wiring.replace("$('sample').addEventListener('click',nextSample);", '')
    wiring = wiring.replace("for(const id of ['record','log-record'])$(id).addEventListener", "$('log-record').addEventListener")
    source = source[:start] + wiring + source[end:]

    start = source.index('function dialPoint(')
    end = source.index('function nextSample()', start)
    source = (source[:start] + 'const publicGauges = mountOriginalGauges();\n'
              'function renderTelemetry(){ publicGauges.log(values); }\n' + source[end:])
    source = replace_once(source, "['cpu','ram','gpu'].forEach((v,i)=>$('replay-'+v).textContent=pct(row.values[i]));",
                          'publicGauges.replay(row.values);')
    source = replace_once(source, "['record','log-record']", "['log-record']")
    source = replace_once(source, "['record-status','log-record-status']", "['log-record-status']")
    source = replace_once(source, "if($('app-shell').hidden || $('app-shell').inert || settings.open)return;",
                          "if(!publicDemo()||$('bba-account').open)return;")
    source = replace_once(source, 'let autoStarted=false;\n', '')
    source = replace_once(source, "for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',aiMode);", '')
    source = replace_once(source, 'telemetry:{current:[...values],samples:samples.slice(-12).map(x=>x.values),recording}',
                          'telemetry:chatTelemetry()')
    source = replace_once(source, 'consent:true,current:[...values]', 'consent:true,current:publicDemo()?[...values]:[null,null,null]')
    bridge = (ASSET_ROOT / 'landing03-public-original.js').read_text(encoding='utf-8')
    return ('(() => {\n' + source + '\n' + bridge + '\n})();').encode()


def enterprise_status_markup(script):
    script = replace_once(
        script, "function table(kind){",
        'function endpointStatus(status,label=t(status)){'
        'return `<span data-endpoint-status="${esc(status)}">${esc(label)}</span>`}'
        'function table(kind){')
    script = replace_once(
        script, '<td class="${enterprise&&r[2]!==\'Connected\'?\'off\':\'accent\'}">${t(r[2])}</td>',
        '${enterprise?`<td>${endpointStatus(r[2])}</td>`:`<td class="accent">${t(r[2])}</td>`}')
    script = replace_once(script, 'function metric(label,key,ico,val,sub){',
                          'function metric(label,key,ico,val,sub,status){')
    script = replace_once(script, '${icon(ico)}${t(label)}</div><div class="value">',
                          '${icon(ico)}${status?endpointStatus(status,t(label)):t(label)}</div><div class="value">')
    script = replace_once(
        script, "['Online','shield',2],['Review','alert',1],['Offline','clock',1]].map(([l,i,v])=>metric(l,'',i,isDemo()?v:'—',isDemo()?t('Demo only'):t('Not connected')))",
        "['Online','shield',2,'Connected'],['Review','alert',1,'Needs review'],['Offline','clock',1,'Offline']]"
        ".map(([l,i,v,s])=>metric(l,'',i,isDemo()?v:'—',isDemo()?t('Demo only'):t('Not connected'),s))")
    for status, count, color in (('Connected', 2, '#8cb4c0'), ('Needs review', 1, '#c4aa83'), ('Offline', 1, '#2b3849')):
        script = replace_once(
            script, f"<div>{count} · ${{t('{status}')}}</div>",
            f"<div>{count} ${{endpointStatus('{status}')}}</div>")
        script = replace_once(
            script, f'r="39" stroke="{color}"', f'r="39" data-endpoint-status="{status}"')
    return replace_once(
        script, "modal(r[0],`<p>${esc(r.join(' · '))}</p><p>${t('Demo only')}</p>`)",
        "const detail=mode==='enterprise'"
        "?`<p>${esc(r[0])} · ${esc(r[1])} · ${endpointStatus(r[2],r[2])} · ${esc(r[3])}</p>`"
        ":`<p>${esc(r.join(' · '))}</p>`;"
        "modal(r[0],`${detail}<p>${t('Demo only')}</p>`)")


def integrate_design(original):
    symbols = re.search(r'<svg\b[^>]*><defs>.*?</defs></svg>', original, re.S)
    script = re.search(r'<script>(.*?)</script>', original, re.S)
    if not symbols or not script:
        raise ValueError('The verified baseline is missing its symbols or script')
    body = (ASSET_ROOT / 'landing03-signalroom.html').read_text(encoding='utf-8')
    body = original_public_markup(body)
    # Brand art is not a draggable attachment: prevent the browser's ghost image.
    body = re.sub(r'<img\\b[^>]*>', lambda match: match.group(0).replace('<img ', '<img draggable="false" ', 1) if ('brand-banner.png' in match.group(0) or 'brand-amethyst.png' in match.group(0) or 'saker-official.' in match.group(0)) and 'draggable=' not in match.group(0) else match.group(0), body)
    body = replace_once(body, '<!-- BBA symbols -->', symbols.group(0))
    body = replace_once(body, '<!-- BBA account dialog -->', account_markup())
    body = body.replace('src="/saker-official.jpg"', 'src="/landing-03/saker-official.png"')

    js = replace_once(script.group(1),
                      "const data=()=>imported&&mode!=='enterprise'?imported:workspace?[]:mode==='enterprise'?[]:demo;const isDemo=()=>!workspace&&!imported;",
                      "let l03SignedIn=false,l03SessionVersion=0,l03ContextChanged=false,l03ExplicitDemo=false;"
                      "const isDemo=()=>!imported&&(!l03SignedIn||(l03ExplicitDemo&&mode!=='enterprise'))&&!document.body.hasAttribute('data-account-pending');"
                      "const data=()=>imported&&mode!=='enterprise'?imported:isDemo()&&mode!=='enterprise'?demo:[];"
                      "function clearLandingReadings(){l03SessionVersion++;imported=null;l03ExplicitDemo=false;$('#detail').hidden=true}"
                      "document.addEventListener('bba:account-context-changed',()=>{l03ContextChanged=true;clearLandingReadings()});"
                      "document.addEventListener('bba:landing-session',e=>{if(l03ContextChanged||l03SignedIn!==e.detail){"
                      "l03ContextChanged=false;l03SignedIn=e.detail;render()}});"
                      "document.addEventListener('bba:landing-session-ready',()=>{document.body.removeAttribute('data-account-pending');render()});")
    js = replace_once(js, 'const demoCPU=', 'mode=document.body.dataset.overview||mode;const demoCPU=')
    js += "\ndocument.addEventListener('bba:open-public-sample',()=>{if(!imported&&mode!=='enterprise'&&!document.body.hasAttribute('data-account-pending')){l03ExplicitDemo=true;render()}});"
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
                      "document.dispatchEvent(new CustomEvent('bba:cockpit-render',{detail:{lang,mode,view,period,point,workspace,demo:isDemo(),rows:data(),"
                      "sample:demo,endpoints:ep}}))")
    js = replace_once(js, "function openWorkspace(){workspace=true;document.body.classList.add('workspace-open');$('#back').hidden=false;render();window.scrollTo(0,0)}"
                      "function closeWorkspace(){workspace=false;document.body.classList.remove('workspace-open');$('#back').hidden=true;render();window.scrollTo(0,0)}",
                      "function presentWorkspace(open){const apply=()=>{workspace=open;if(!open)l03ExplicitDemo=false;document.body.classList.toggle('workspace-open',open);"
                      "$('#back').hidden=!open;render()};if(document.dispatchEvent(new CustomEvent('bba:workspace-request',{cancelable:true,detail:{open,apply}})))apply()}"
                      "function openWorkspace(){presentWorkspace(true)}function closeWorkspace(){presentWorkspace(false)}")
    js = replace_once(js, 'else if(b.dataset.view){view=b.dataset.view;render()}',
                      'else if(b.dataset.view){view=b.dataset.view;render();if(b.dataset.journey)'
                      '$(\'.l03-mvp-nav [aria-current="step"]\')?.focus()}')
    js = replace_once(js, '<small style="font-size:10px">', '<small class="sr-timeline-source">')
    js = replace_once(js, '<span style="font-size:11px">BBA</span>', '<span>BBA</span>')
    js = replace_once(js, '<div style="font-size:11px;line-height:2.4;color:#adbdcb">', '<div class="sr-health-legend">')
    js = replace_once(js, 'text-anchor="middle" fill="#e3edf5" font-size="23"', 'text-anchor="middle" class="sr-health-count"')
    js = enterprise_status_markup(js)
    body, js, style_utilities = externalize_styles(body, js)
    js += '\ndocument.addEventListener("DOMContentLoaded",render,{once:true});'
    return body, js, style_utilities


def preview_assets(archive):
    data = Path(archive).read_bytes()
    if len(data) != BASELINE_SIZE or hashlib.sha256(data).hexdigest() != BASELINE_SHA256:
        raise ValueError('Landing 03 archive size or SHA-256 did not match the approved baseline')
    with ZipFile(io.BytesIO(data)) as zipfile:
        read = lambda name: zipfile.read(f'BBA-Landing-03/{name}')
        html, script, css = integrate_design(read('index.html').decode('utf-8'))
        assets = {'index.html': html.encode(), 'design.js': script.encode(), 'design.css': css.encode(),
                  'saker-official.jpg': (ASSET_ROOT / 'saker-official.jpg').read_bytes(), 'night-flight.jpg': read('night-flight.jpg')}
    assets['saker-official.png'] = (ASSET_ROOT / 'saker-official.png').read_bytes()
    for edition in ('personal', 'enterprise'):
        page = replace_once(html, '<body id="l03-root">',
                            f'<body id="l03-root" class="l03-overview-page" data-overview="{edition}">')
        assets[edition] = replace_once(page, '<title>BBA — PC Black Box AI</title>',
                                       f'<title>BBA {edition.title()}</title>').encode()
    account = (ASSET_ROOT / 'account.js').read_text(encoding='utf-8')
    account = replace_once(account, 'user=next;}',
                           "user=next;document.dispatchEvent(new CustomEvent('bba:landing-session',{detail:!!user}));}")
    account = replace_once(account, ' // The callback has already exchanged the code on the server.',
                           " if(document.body.hasAttribute('data-account-pending')&&!googleResult)run(async()=>{"
                           "try{setAccountUser((await api('me')).user);}catch(e){"
                           "if(!['sign_in','auth_failed'].includes(e.code))throw e;setAccountUser(null);}});\n"
                           " // The callback has already exchanged the code on the server.")
    account = replace_once(account, "typeof selectedIncident==='function'?selectedIncident():null",
                           'window.BbaPublicOriginal?.selectedIncident() ?? null')
    assets['legacy-account.js'] = account.encode()
    assets['integration.js'] = (ASSET_ROOT / 'landing03-integration.js').read_bytes()
    assets['integration.css'] = (ASSET_ROOT / 'landing03-integration.css').read_bytes()
    assets['mvp.js'] = (ASSET_ROOT / 'landing03-mvp.js').read_bytes()
    assets['chart.js'] = (ASSET_ROOT / 'landing03-cinematic-chart.js').read_bytes()
    assets['flight-motion.js'] = (ASSET_ROOT / 'landing03-flight-motion.js').read_bytes()
    assets['typography.css'] = (ASSET_ROOT / 'landing03-typography.css').read_bytes()
    assets['signalroom.css'] = (ASSET_ROOT / 'landing03-signalroom.css').read_bytes()
    assets['signalroom.js'] = (ASSET_ROOT / 'landing03-signalroom.js').read_bytes()
    for name in ('immersive.css', 'immersive-story.js'):
        assets[name] = (ASSET_ROOT / f'landing03-{name}').read_bytes()
    assets['immersive-story.js'] += b'\n' + (ASSET_ROOT / 'landing03-flight-deck.js').read_bytes()
    for name in ('identity.css', 'identity.js'):
        assets[name] = (ASSET_ROOT / f'landing03-{name}').read_bytes()
    assets['dual.css'] = ((ASSET_ROOT / 'landing03-dual.css').read_bytes() + b'\n' +
                          (ASSET_ROOT / 'landing03-aero-flight.css').read_bytes() + b'\n' +
                          (ASSET_ROOT / 'landing03-flight-deck.css').read_bytes() + b'\n' +
                          (ASSET_ROOT / 'landing03-final-palette.css').read_bytes())
    assets['gauges.js'] = (ASSET_ROOT / 'landing03-gauges.js').read_bytes()
    assets['public-original.js'] = original_public_script()
    original_css = (ASSET_ROOT / 'style.css').read_text(encoding='utf-8')
    assets['public-original.css'] = ('@scope (.l03-original) {\n' + original_css + '\n}').encode()
    assets.update({f'fonts/{name}': (ASSET_ROOT / 'fonts' / name).read_bytes() for name in FONTS})
    assets['workspaces.js'] = (ASSET_ROOT / 'landing03-workspaces.js').read_bytes()
    assets['download/'] = (ASSET_ROOT / 'landing03-download.html').read_bytes()
    assets['download.js'] = (ASSET_ROOT / 'landing03-download.js').read_bytes()
    # Generate lossless WebP directly from the approved originals at full resolution.
    # Import Pillow only during local bundle creation, not production serving.
    from PIL import Image
    for brand in ('bba-brand-banner', 'bba-brand-amethyst', 'saker-brand-banner', 'saker-official'):
        source = (ASSET_ROOT / (brand + '.png')).read_bytes()
        output = io.BytesIO()
        with Image.open(io.BytesIO(source)) as original:
            rgba = original.convert('RGBA')
            rgba.save(output, 'WEBP', lossless=True, quality=100, method=6, exact=True)
            with Image.open(io.BytesIO(output.getvalue())) as decoded:
                if decoded.size != rgba.size or decoded.convert('RGBA').tobytes() != rgba.tobytes():
                    raise ValueError(f'Lossless artwork verification failed: {brand}')
        assets[brand + '.webp'] = output.getvalue()
        print(f'{brand}: {len(source):,} -> {len(output.getvalue()):,} bytes; exact RGBA PASS')
    assets['welcome.jpg'] = (ASSET_ROOT / 'welcome.jpg').read_bytes()
    for key, payload in list(assets.items()):
        if key in ('index.html', 'personal', 'enterprise', 'download/') or key.endswith(('.js', '.css')):
            for brand in ('bba-brand-banner', 'bba-brand-amethyst', 'saker-brand-banner', 'saker-official'):
                payload = payload.replace((brand + '.png').encode(), (brand + '.webp').encode())
            payload = payload.replace(b'/welcome.jpg', b'/landing-03/welcome.jpg')
            assets[key] = payload
    return assets


def create_app(archive, original_app=None):
    if original_app is None:
        original_app = getattr(public_app, 'legacy_application', public_app.application)
    return create_app_from_assets(preview_assets(archive), original_app)


def create_app_from_assets(assets, original_app, *, production=False):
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
            ('Cache-Control', 'public, max-age=300' if production and (name.endswith('.webp') or name == 'welcome.jpg') else 'no-store'), ('X-Content-Type-Options', 'nosniff'),
            ('Referrer-Policy', 'no-referrer'), ('X-Frame-Options', 'DENY'),
            *([] if production else [('X-Robots-Tag', 'noindex, nofollow')]),
            ('Content-Security-Policy', PREVIEW_CSP),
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
                 PREFIX + 'signalroom.js', PREFIX + 'signalroom.css',
                 PREFIX + 'immersive.css', PREFIX + 'immersive-story.js', PREFIX + 'public-original.js',
                 PREFIX + 'identity.css', PREFIX + 'identity.js', PREFIX + 'dual.css', PREFIX + 'gauges.js',
                 PREFIX + 'night-flight.jpg', PREFIX + 'public-original.css'):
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
