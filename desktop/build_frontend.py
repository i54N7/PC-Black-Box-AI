"""Package the approved workspace without changing any website files."""

import argparse
from pathlib import Path
import shutil
import struct
import subprocess
import os
import tempfile
import sys


ROOT = Path(__file__).resolve().parent


def desktop_navigation(script, replace):
    # The offline application has no verified organization session. Keep the
    # workspace fixed in the generated script, independent of DOM attributes.
    script = replace(script, "let lang='en',mode='personal',", "const mode='personal';let lang='en',")
    script = replace(script, "mode=document.body.dataset.overview||mode;", "")
    start, end = script.index("const navs={"), script.index("function spark(values)")
    script = script[:start] + """const personalViews = [
  ['Overview','home'],['Performance','chart'],['Processes','process'],['Benchmark','bolt'],
  ['SAKER AI','ai'],['Devices','device'],['Recorder','clock'],['Incident replay','clock'],
  ['Sensors','cpu'],['System log','process'],['Settings','settings']
];
function titleText(){return 'Device overview'}
function workspaceLinks(){
  return personalViews.map(([name,glyph])=>{
    const group = name === 'Recorder' ? `<div class="navgroup">${BbaDesktop.copy('Local recording','التسجيل المحلي')}</div>` : '';
    return `${group}<button data-view="${name}" class="${view===name?'selected':''}">${icon(glyph)}<span>${t(name)}</span></button>`;
  }).join('');
}
""" + script[end:]
    start, end = script.index("function render(){"), script.index("<div class=\"bottom\"><div class=\"inline\">")
    script = script[:start] + """function render(){ $('#sidebar').innerHTML=`<span class="brand"><span>BB<em>A</em></span></span><div class="edition">${BbaDesktop.copy('BBA Personal','BBA للأفراد')}</div><div class="navgroup">${t('Workspace')}</div>${workspaceLinks()}""" + script[end:]
    script = replace(script, "function changeMode(m){mode=m;view='Overview';render()}", "")
    script = replace(script, "if(b.dataset.mode)changeMode(b.dataset.mode);else if(b.dataset.view){view=b.dataset.view;render();",
                     "if(b.dataset.view){if(b.dataset.view!=='Notifications'&&!personalViews.some(([name])=>name===b.dataset.view))return;view=b.dataset.view;render();")
    script = replace(script, "else if(b.id==='enterpriseExplore'){changeMode('enterprise');$('#product').scrollIntoView()}", "")
    script = replace(script, "BbaLandingWorkspaces.render({lang,mode,view,workspace,demo:isDemo(),signedIn:l03SignedIn});", "")

    start = script.index("if(view==='Overview'){if(mode==='enterprise'){")
    personal = script.index('inner=`<div class="personal-layout">', start)
    script = script[:start] + "if(view==='Overview'){" + script[personal:]
    return replace(script, "${healthPanel()}</aside></div>`}}else if", "${healthPanel()}</aside></div>`}else if")


def desktop_design(script, replace):
    script = desktop_navigation(script, replace)
    script = replace(script, "point=3,workspace=false,", "point=3,workspace=true,")
    script = replace(script, "const isDemo=()=>!imported&&!l03SignedIn&&!document.body.hasAttribute('data-account-pending');",
                     "const isDemo=()=>false;")
    script = replace(script, "const data=()=>imported&&mode!=='enterprise'?imported:isDemo()&&mode!=='enterprise'?demo:[];",
                     "const data=()=>BbaDesktop.rows(view);")
    script = replace(script, '<div class="metric"><div class="metric-top">',
                     '<div class="metric" data-desktop-metric="${key}"><div class="metric-top">')
    script = replace(script, "${sub||t(d.length?(isDemo()?'Demo only':'Local file'):'Not connected')}",
                     "${sub||BbaDesktop.copy('Local telemetry','قراءات محلية')}")
    script = replace(script, "${t(imported&&mode!=='enterprise'?'Imported file':isDemo()?'Design sample':'No device connected')}",
                     "${BbaDesktop.copy('This PC','هذا الجهاز')}")
    script = replace(script, "t(imported&&mode!=='enterprise'?'Source: local imported file':isDemo()?'Source: illustrative design dataset':'Source: none — disconnected')",
                     "BbaDesktop.copy('Source: local Windows telemetry','المصدر: قراءات Windows المحلية')")
    script = replace(script, "${t('Offline')}</strong></div><div><span>${lang==='ar'?'القياسات':'Telemetry'}",
                     "${BbaDesktop.copy('Local','محلي')}</strong></div><div><span>${lang==='ar'?'القياسات':'Telemetry'}")
    script = replace(script, "</span><strong>${d.length?(isDemo()?t('Demo only'):t('Local file')):'—'}",
                     "</span><strong data-desktop-telemetry-state>—")
    script = replace(script, "else if(['Performance','Sensors','Recorder'].includes(view))",
                     """else if(view==='Recorder'){
  inner=`<section class="panel fullpanel">${panelHead('Recorder','clock')}
    <div id="desktop-recorder-panel"></div>
    <button class="outline" data-view="Incident replay">${BbaDesktop.copy('Open recording archive','افتح أرشيف التسجيلات')} ↗</button></section>`;
}else if(view==='Sensors'){
  inner=`<section class="panel fullpanel">${panelHead('Sensors','cpu')}</section>`;
}else if(view==='Performance')""")
    start = script.index("else if(['Processes','System log','Devices','Security events','Audit history'].includes(view))")
    end = script.index("else if(view==='Incident replay')",start)
    script = script[:start] + """else if(view==='Devices'){
  inner=`<section class="panel fullpanel">${panelHead('Devices','device')}
    <p>${BbaDesktop.copy('This PC is the local telemetry source.','قراءاتك من هالجهاز فقط.')}</p>
    <button class="outline" data-view="Sensors">${t('Sensors')} ↗</button></section>`;
}else if(view==='System log'){
  inner=`<section class="panel fullpanel">${panelHead('System log','process')}
    <p class="notice">${BbaDesktop.copy('Windows event logs are not connected. Recorded telemetry is available in Incident replay.','سجل أحداث Windows غير مربوط. القراءات المسجّلة موجودة في إعادة الحوادث.')}</p></section>`;
}else if(view==='Notifications'){
  inner=`<section class="panel fullpanel"><div id="desktop-notifications"></div></section>`;
}else if(view==='Processes'){
  inner=`<section class="panel fullpanel">${panelHead('Processes','process')}<div id="desktop-processes"></div></section>`;
}""" + script[end:]
    no_recording = "BbaDesktop.copy('No local readings are available yet.','ما فيه قراءات محلية متاحة للحين.')"
    script = replace(script, "return t('No recorded data. Import a log to explore actual readings.');",
                     f"return {no_recording};")
    script = replace(script, "${t('No recorded data. Import a log to explore actual readings.')}",
                     "${" + no_recording + "}")
    script = replace(script, "else modal(a==='details'?t(titleText()):'SAKER AI / الحُرّ',`<p>${esc(summary())}</p>`)",
                     "else if(a==='explain'||a==='evidence')BbaDesktop.showAnalysis(data(),b);"
                     "else modal(a==='details'?t(titleText()):'SAKER AI / الحُرّ',`<p>${esc(summary())}</p>`)")
    script = replace(script, "t('Design sample'):t('Imported file')", "t('Design sample'):BbaDesktop.copy('Local telemetry','قراءات محلية')")
    script = replace(script, "lang==='ar'?'اختبار الأداء الحقيقي يحتاج تطبيق Windows وموافقة المستخدم. لم يتم الربط في هذه المعاينة.':'Actual benchmark execution requires the Windows agent and user consent. Not connected in this preview.'",
                     "BbaDesktop.copy('Benchmark is planned for a later phase.','اختبار الأداء ضمن مرحلة لاحقة.')")
    return script + "\ndocument.addEventListener('bba:desktop-replay', () => { if (view === 'Incident replay') render(); });\n"


def desktop_signalroom(script, replace):
    script = replace(script, "[row.timestamp.slice(11, 16) + ' UTC', ...values]",
                     "[row.timestamp.slice(11, 19) + ' UTC', ...values]")
    script = replace(script, """    if (detail.lang === 'ar') {
      sidebar.querySelector('.edition').textContent = {
        personal:'مساحة الأفراد', enterprise:'مساحة الشركات', windows:'مسجّل Windows',
      }[detail.mode];
    }
""", "")
    script = replace(script, "document.querySelector('[data-home]').href = '/landing-03/' + (ar ? '?lang=ar' : '');", "")
    start = script.index("      const mode = workspaceView ?")
    end = script.index("      if (body.classList.contains('workspace-open')) {", start)
    script = script[:start] + """      const timestamp = trigger.dataset.evidenceTime ||
        (workspaceView === 'Incident replay' ? publicSample?.[reading]?.timestamp : null);
      const view = trigger.id === 'sakerExplore' ? 'SAKER AI' :
        trigger.dataset.evidenceTime ? 'Incident replay' : workspaceView;
      const navigate = () => openView(view, timestamp);
""" + script[end:]
    return replace(
        script, "  function animate(element, keyframes, duration = 275) {",
        """  document.addEventListener('bba:desktop-telemetry', () => {
    if (!['Overview', 'Performance'].includes(current.view)) return;
    const chart = content.querySelector('.chart');
    const plot = chart?.closest('.cinema-plot') ?? chart;
    if (plot && !plot.matches(':hover,:focus-within')) {
      const rows = BbaDesktop.rows(current.view);
      if (BbaCinematicChart.update(chart, rows.slice(-current.period))) return;
      const fresh = chart.cloneNode(true);
      fresh.querySelector('.emptychart')?.remove();
      plot.replaceWith(fresh);
      drawTelemetry(fresh, {...current, rows}, current);
    }
  });

  function animate(element, keyframes, duration = 275) {""")


def desktop_chart(script, replace):
    script = replace(script, 'slice(11,16)', 'slice(11,19)')
    # SVG text-anchor start/end must use left-to-right geometry even in Arabic.
    script = replace(script, "'text-anchor':align},time(rows[i].timestamp)", "'text-anchor':align,direction:'ltr'},time(rows[i].timestamp)")
    script = replace(script, "'text-anchor':'end'},String(value)", "'text-anchor':'end',direction:'ltr'},String(value)")
    script = replace(script, '  function render(chart, rows,',
                     '  const updates = new WeakMap();\n\n  function render(chart, rows,')
    return replace(script, '    draw();\n  }\n\n  return { render };',
                   """    draw();
    if (hasSamples && !replay) {
      updates.set(chart, next => {
        rows = next;
        selected = rows.length - 1;
        range.max = String(selected);
        range.disabled = rows.length < 2;
        draw();
      });
    }
  }

  function update(chart, rows) {
    const refresh = updates.get(chart);
    if (!refresh || !rows.length) return false;
    refresh(rows);
    return true;
  }

  return { render, update };""")


def desktop_assistant(script, replace):
    script = replace(script, 'const AI_PREVIEW=false;', 'const AI_PREVIEW=true;')
    start, end = script.index('function offlineAnswer(q)'), script.index('async function askAssistant(')
    script = script[:start] + 'function offlineAnswer(q){return BbaDesktop.answer(q);}\n' + script[end:]
    start = script.index('async function askAssistant(')
    end = script.index('async function askAgent(', start)
    script = script[:start] + """async function askAssistant(q){
  q=q.trim();if(!q||aiBusy)return;
  if(q.length>500){aiMessage('assistant',say('اختصر سؤالك إلى 500 حرف.','Please limit your question to 500 characters.'));return;}
  const connected=confirm(say('توافق على إرسال سؤالك وآخر قراءات رقمية للمعالج والرام وكرت الشاشة والتخزين والحرارة إلى خادم BBA وGroq؟ إلغاء = رد محلي فقط.','Send your question and latest numeric CPU, RAM, GPU, storage and temperature readings to BBA and Groq? Cancel = local help only.'));
  aiBusy=true;const epoch=aiEpoch;
  $('ai-send').disabled=true;$('ai-input').value='';aiMessage('user',q);
  const pending=aiMessage('assistant',connected?say('جاري تحليل القراءات…','Analyzing readings…'):say('جاري تجهيز الرد المحلي','Preparing local response'));
  pending.classList.add('ai-pending');
  let answer,mode='offline',timer;
  try{
    if(connected){
      aiController=new AbortController();timer=setTimeout(()=>aiController?.abort(),28000);
      try{answer=await BbaDesktop.cloudAnswer(q,aiController.signal);mode='model';}
      catch{answer=say('تعذر الاتصال بالحُرّ. هذا رد محلي بدون نموذج ذكاء اصطناعي.','SAKER connection unavailable. This is local help, not a model response.')+'\\n\\n'+offlineAnswer(q);}
    }else answer=offlineAnswer(q);
    if(epoch!==aiEpoch||!pending.isConnected)return;
    await aiRevealAnswer(pending,answer,epoch);
    if(epoch===aiEpoch&&pending.isConnected)$('ai-mode').textContent=mode==='model'?say('الحُرّ — نموذج متصل','SAKER — connected model'):say('مساعدة محلية — النموذج غير متصل','Local help — model disconnected');
  }finally{clearTimeout(timer);if(epoch===aiEpoch){aiBusy=false;aiController=null;$('ai-send').disabled=false;}}
}

""" + script[end:]
    # Keep the existing conversation dock on the SAKER page. Elsewhere the same
    # assistant instance is a floating launcher rather than a second transcript.
    start = script.index('function syncAssistant(publicPage)')
    end = script.index('function layoutFloatingAssistant()', start)
    script = script[:start] + """function syncAssistant(publicPage) {
  const dock = document.querySelector('#product .br-saker-dock');
  if (dock) {
    if (assistantPanel.parentElement !== dock) dock.append(assistantPanel);
    assistantPanel.setAttribute('data-saker-docked','');
    assistantPanel.setAttribute('role','region');
    launcher.hidden=true;
    localizeAssistantDisclosure();
    openAssistant(false);
    return;
  }
  const wasDocked=assistantPanel.hasAttribute('data-saker-docked');
  if (assistantPanel.parentElement !== assistantHost) assistantHost.append(assistantPanel);
  assistantPanel.removeAttribute('data-saker-docked');
  assistantPanel.removeAttribute('role');
  if(wasDocked){assistantPanel.hidden=true;assistantPanel.inert=true;launcher.setAttribute('aria-expanded','false');}
  localizeAssistantDisclosure();
  if(launcher.hidden)showAssistantLauncher();
}

""" + script[end:]
    start = script.index('function localizeAssistantDisclosure()')
    end = script.index('function localizeOriginal()', start)
    return script[:start] + """function localizeAssistantDisclosure() {
  assistantPanel.querySelector('.ai-disclosure').textContent = BbaDesktop.copy(
    'Choose local help or explicitly send your question and numeric readings to BBA and Groq.',
    'اختر المساعدة المحلية أو وافق على إرسال سؤالك والقراءات الرقمية إلى BBA وGroq.'
  );
}

""" + script[end:]


def write_icon(image, destination):
    # An ICO may contain an embedded 256px PNG under a single image directory.
    png = image.read_bytes()
    if png[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack(">II", png[16:24]) != (256, 256):
        raise ValueError("Expected the 256px raster of the approved BBA logo")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(struct.pack("<HHHBBBBHHII", 0, 1, 1, 0, 0, 0, 0, 1, 32, len(png), 22) + png)



def write_brand_icon(deploy, destination):
    """Render the approved ocean emblem in Windows icon sizes using GDI+."""
    banner = (deploy / "web" / "bba-brand-banner.png").resolve()
    sizes = (16, 24, 32, 48, 64, 128, 256)
    script = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Image]::FromFile($env:BBA_ICON_SOURCE)
try {
    if ($source.Width -ne 2172 -or $source.Height -ne 724) {
        throw 'Expected the approved BBA ocean banner (2172 x 724).'
    }
    $crop = [System.Drawing.Rectangle]::new(0, 0, 795, 724)
    foreach ($size in @(16,24,32,48,64,128,256)) {
        $bitmap = [System.Drawing.Bitmap]::new($size,$size,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.Clear([System.Drawing.Color]::Transparent)
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
            $height = [int][Math]::Round($size * $crop.Height / $crop.Width)
            $target = [System.Drawing.Rectangle]::new(0,[int][Math]::Floor(($size-$height)/2),$size,$height)
            $graphics.DrawImage($source,$target,$crop,[System.Drawing.GraphicsUnit]::Pixel)
            $bitmap.Save((Join-Path $env:BBA_ICON_OUTPUT "$size.png"),[System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
    }
} finally { $source.Dispose() }
"""
    with tempfile.TemporaryDirectory(prefix="bba-icon-") as folder:
        subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
            env={**os.environ, "BBA_ICON_SOURCE": str(banner), "BBA_ICON_OUTPUT": folder},
            check=True,
        )
        entries, images = [], []
        offset = 6 + 16 * len(sizes)
        for size in sizes:
            png = (Path(folder) / f"{size}.png").read_bytes()
            if png[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack(">II", png[16:24]) != (size, size):
                raise ValueError("Invalid rendered BBA icon")
            dimension = size % 256
            entries.append(struct.pack("<BBBBHHII", dimension, dimension, 0, 0, 1, 32, len(png), offset))
            images.append(png)
            offset += len(png)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(struct.pack("<HHH", 0, 1, len(sizes)) + b"".join(entries + images))


def source_text(raw):
    """Normalize checkout line endings for strict, multiline integration anchors."""
    return raw.decode("utf-8").replace("\r\n", "\n")


def prepare(archive, deploy):
    sys.path.insert(0, str(deploy))
    from landing03_preview import preview_assets, replace_once

    files = preview_assets(archive)
    files["design.js"] = desktop_design(files["design.js"].decode(), replace_once).encode()
    files["signalroom.js"] = desktop_signalroom(source_text(files["signalroom.js"]), replace_once).encode()
    files["chart.js"] = desktop_chart(source_text(files["chart.js"]), replace_once).encode()
    files["mvp.js"] = replace_once(files["mvp.js"].decode(), "return { render, addTemperature };",
                                   "return { render, addTemperature, findEvents };").encode()
    files["public-original.js"] = desktop_assistant(files["public-original.js"].decode(), replace_once).encode()
    original = files["index.html"].decode()
    original = replace_once(original, '<body id="l03-root">', '<body id="l03-root" class="workspace-open bba-desktop">')
    entry_markup = "<dialog id=\"l03-intro\" aria-labelledby=\"l03-intro-title\">\n    <div class=\"l03-launch-halo\" aria-hidden=\"true\"></div>\n    <div class=\"l03-launch-full\" dir=\"ltr\" aria-hidden=\"true\"><div class=\"l03-intro-brand\"><span class=\"l03-logo-fallback\">PC BLACK BOX AI</span><img class=\"bba-logo-ocean\" src=\"/landing-03/bba-brand-banner.png\" width=\"2172\" height=\"724\" alt=\"\" draggable=\"false\"><img class=\"bba-logo-amethyst\" src=\"/landing-03/bba-brand-amethyst.png\" width=\"2172\" height=\"724\" alt=\"\" draggable=\"false\"></div><p dir=\"rtl\">مساعدك الذكي وين مارحت موجود معك</p></div>\n    <div class=\"l03-launch-short\" dir=\"ltr\"><strong id=\"l03-intro-title\" class=\"l03-brand-accessible\">PC Black Box AI</strong><div class=\"l03-intro-emblem\" aria-hidden=\"true\"><span class=\"l03-logo-fallback\">BBA</span><img class=\"bba-logo-ocean\" src=\"/landing-03/bba-brand-banner.png\" width=\"2172\" height=\"724\" alt=\"\" draggable=\"false\"><img class=\"bba-logo-amethyst\" src=\"/landing-03/bba-brand-amethyst.png\" width=\"2172\" height=\"724\" alt=\"\" draggable=\"false\"></div><p>Security First. Privacy Always.</p></div>\n    <button id=\"l03-intro-skip\" type=\"button\" class=\"outline\" data-en=\"Skip intro\" data-ar=\"تخطي المقدمة\">Skip intro</button>\n  </dialog>\n  <dialog id=\"l03-welcome\" aria-labelledby=\"l03-welcome-title\">\n    <div class=\"l03-welcome-art\"><img src=\"/welcome.jpg\" fetchpriority=\"high\" decoding=\"async\" alt=\"رجل بالزي السعودي وصقر أمام طائرة مقاتلة وقت الغروب\"></div>\n    <div class=\"l03-welcome-copy\">\n      <div class=\"l03-welcome-brand\" dir=\"ltr\"><span class=\"l03-logo-fallback\">PC BLACK BOX AI</span><img class=\"bba-logo-ocean\" src=\"/landing-03/bba-brand-banner.png\" width=\"2172\" height=\"724\" alt=\"PC Black Box AI\" draggable=\"false\"><img class=\"bba-logo-amethyst\" src=\"/landing-03/bba-brand-amethyst.png\" width=\"2172\" height=\"724\" alt=\"PC Black Box AI\" draggable=\"false\"></div>\n      <h1 id=\"l03-welcome-title\" data-en=\"Welcome to BBA.\" data-ar=\"أرحب، حيّاك الله.\">Welcome to BBA.</h1>\n      <p class=\"l03-welcome-lead\" data-en=\"Review your device performance and focus on what matters.\" data-ar=\"خل مراقبة أداء جهازك علينا، وتفرّغ للي يهمك.\">Review your device performance and focus on what matters.</p>\n      <ul class=\"l03-welcome-values\">\n        <li><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6zM8 12l3 3 5-6\"/></svg><span data-en=\"Your privacy comes first\" data-ar=\"خصوصيتك أولويتنا\">Your privacy comes first</span></li>\n        <li><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M9 2v4m6-4v4m-6 12v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4\"/></svg><span data-en=\"Performance readings only\" data-ar=\"نراقب أداء المكونات فقط\">Performance readings only</span></li>\n        <li><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3m-4 4v3\"/></svg><span data-en=\"Your device stays under your control\" data-ar=\"جهازك تحت سيطرتك دائمًا\">Your device stays under your control</span></li>\n      </ul>\n      <button id=\"l03-welcome-enter\" class=\"primary\" type=\"button\" data-en=\"Let's get started\" data-ar=\"حيّاك، خلنا نبدأ\">Let's get started</button>\n      <p class=\"l03-welcome-note\" data-en=\"Windows readings stay on this device unless you explicitly share them.\" data-ar=\"قراءات Windows تبقى على جهازك ما لم تشاركها بنفسك.\">Windows readings stay on this device unless you explicitly share them.</p>\n      \n      <p class=\"l03-welcome-motto\" dir=\"ltr\">Security First. Privacy Always.</p>\n    </div>\n    <button id=\"l03-welcome-lang\" class=\"outline\" type=\"button\">العربية</button>\n  </dialog>\n<dialog id=\"desktop-entry\" aria-labelledby=\"desktop-entry-title\">\n  <img class=\"bba-logo-ocean\" src=\"/landing-03/bba-brand-banner.png\" alt=\"BBA\" width=\"2172\" height=\"724\">\n  <img class=\"bba-logo-amethyst\" src=\"/landing-03/bba-brand-amethyst.png\" alt=\"BBA\" width=\"2172\" height=\"724\">\n  <h2 id=\"desktop-entry-title\" data-en=\"Welcome to your workspace\" data-ar=\"حيّاك في مساحة عملك\">Welcome to your workspace</h2>\n  <p data-en=\"Sign in to your BBA web account in your browser, or continue with local recording.\" data-ar=\"سجّل دخولك لحساب BBA بالموقع من المتصفح، أو تابع التسجيل محلياً.\">Sign in to your BBA web account in your browser, or continue with local recording.</p>\n  <button type=\"button\" id=\"desktop-web-signin\" class=\"primary\" data-en=\"Sign in on bbasaker.com\" data-ar=\"سجّل دخولك في bbasaker.com\">Sign in on bbasaker.com</button>\n  <button type=\"button\" id=\"desktop-local-enter\" class=\"outline\" data-en=\"Continue locally\" data-ar=\"متابعة محلياً\">Continue locally</button>\n  <p class=\"desktop-entry-note\" data-en=\"The browser account is not linked to this PC yet. Local recording does not require an account.\" data-ar=\"حساب المتصفح غير مربوط بهالجهاز للحين. التسجيل المحلي ما يحتاج حساب.\">The browser account is not linked to this PC yet. Local recording does not require an account.</p>\n  <p id=\"desktop-entry-status\" role=\"status\"></p>\n</dialog>"
    original = replace_once(original, '<body id="l03-root" class="workspace-open bba-desktop">',
                            '<body id="l03-root" class="workspace-open bba-desktop">\n' + entry_markup)
    start = original.index('      <div class="navlinks">')
    end = original.index('        <button id="lang"', start)
    original = original[:start] + '      <div class="navright">\n' + original[end:]
    original = replace_once(original, '<a class="sr-brand" href="/landing-03/" data-home><img src="/favicon.svg" width="44" height="44" alt="BBA"><span>PC BLACK<br>BOX AI</span></a>',
        '<a class="sr-brand bba-brand-header" href="#product" data-home draggable="false">'
        '<img class="bba-logo-ocean" src="/landing-03/bba-brand-banner.png" width="2172" height="724" alt="PC Black Box AI" draggable="false">'
        '<img class="bba-logo-amethyst" src="/landing-03/bba-brand-amethyst.png" width="2172" height="724" alt="PC Black Box AI" draggable="false"></a>')
    original = replace_once(original, '        <button id="lang"', '        <button type="button" class="outline bba-theme-control" data-bba-accent-switch aria-pressed="false">Amethyst theme</button>\n        <button id="lang"')
    original = replace_once(original, 'href="#story" data-en="Skip to the experience" data-ar="انتقل للتجربة">Skip to the experience',
                            'href="#product" data-en="Skip to workspace" data-ar="انتقل لمساحة العمل">Skip to workspace')
    original = replace_once(original, '<link rel="stylesheet" href="dual.css">',
                            '<link rel="stylesheet" href="dual.css">\n  <link rel="stylesheet" href="desktop.css">')
    original = replace_once(original, '<script src="gauges.js" defer></script>', '')
    original = replace_once(original, '<script src="mvp.js" defer></script>',
                            '<script src="gauges.js" defer></script>\n  <script src="desktop.js" defer></script>\n'
                            '  <script src="mvp.js" defer></script>')
    original = replace_once(original, '<script src="legacy-account.js" defer></script>', '')
    original = replace_once(original, '<script src="integration.js" defer></script>', '')
    original = replace_once(original, '<script src="workspaces.js" defer></script>', '')
    files["index.html"] = original.encode()
    for name in ("integration.js", "legacy-account.js", "workspaces.js", "personal", "enterprise", "download/", "download.js"):
        files.pop(name)
    for name in ("favicon.svg", "account.css", "welcome.jpg"):
        files[name] = (deploy / "web" / name).read_bytes()
    for name in ("desktop.css", "desktop.js"):
        files[name] = (ROOT / "frontend" / name).read_bytes()
    # The shared SAKER evidence renderer references this approved path.
    files["landing-03/saker-official.jpg"] = files["saker-official.jpg"]
    for name in ("bba-brand-banner.png", "bba-brand-amethyst.png", "saker-brand-banner.png", "saker-official.png"):
        artwork = (deploy / "web" / name).read_bytes()
        files["landing-03/" + name] = artwork
        files[name] = artwork
    # Use the new approved emblem across the local shell; no network requests.
    for name, data in list(files.items()):
        if name == "index.html" or name.endswith((".js", ".css")):
            files[name] = data.replace(b'/saker-official.jpg', b'/landing-03/saker-official.png').replace(
                b'/landing-03/landing-03/saker-official.png', b'/landing-03/saker-official.png')
    target = ROOT / "dist"
    (target / "workspaces.js").unlink(missing_ok=True)
    for name, data in files.items():
        destination = target / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
    shutil.copyfile(deploy / "web" / "fonts" / "Inter-OFL.txt", target / "fonts" / "Inter-OFL.txt")
    shutil.copyfile(deploy / "web" / "fonts" / "Plex-OFL.txt", target / "fonts" / "Plex-OFL.txt")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("--deploy", type=Path, default=ROOT.parent / "BBA_V25_Deploy")
    parser.add_argument("--icon-png", type=Path, default=None)
    args = parser.parse_args()
    prepare(args.archive.resolve(), args.deploy.resolve())
    destination = ROOT / "src-tauri" / "icons" / "icon.ico"
    if args.icon_png:
        write_icon(args.icon_png, destination)
    else:
        write_brand_icon(args.deploy.resolve(), destination)
