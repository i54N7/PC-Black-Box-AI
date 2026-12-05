"""Package the approved workspace without changing any website files."""

import argparse
from pathlib import Path
import shutil
import struct
import sys


ROOT = Path(__file__).resolve().parent


def desktop_design(script, replace):
    script = replace(script, "point=3,workspace=false,", "point=3,workspace=true,")
    script = replace(script, "const isDemo=()=>!imported&&!l03SignedIn&&!document.body.hasAttribute('data-account-pending');",
                     "const isDemo=()=>mode==='enterprise';")
    script = replace(script, "const data=()=>imported&&mode!=='enterprise'?imported:isDemo()&&mode!=='enterprise'?demo:[];",
                     "const data=()=>mode==='enterprise'?[]:BbaDesktop.rows(view);")
    script = replace(script, '<div class="metric"><div class="metric-top">',
                     '<div class="metric" data-desktop-metric="${key}"><div class="metric-top">')
    script = replace(script, "${sub||t(d.length?(isDemo()?'Demo only':'Local file'):'Not connected')}",
                     "${sub||BbaDesktop.copy('Local telemetry','قراءات محلية')}")
    script = replace(script, "${t(imported&&mode!=='enterprise'?'Imported file':isDemo()?'Design sample':'No device connected')}",
                     "${mode==='enterprise'?t('Design sample'):BbaDesktop.copy('This PC','هذا الجهاز')}")
    script = replace(script, "t(imported&&mode!=='enterprise'?'Source: local imported file':isDemo()?'Source: illustrative design dataset':'Source: none — disconnected')",
                     "mode==='enterprise'?t('Source: illustrative design dataset'):BbaDesktop.copy('Source: local Windows telemetry','المصدر: قراءات Windows المحلية')")
    script = replace(script, "${t('Offline')}</strong></div><div><span>${lang==='ar'?'القياسات':'Telemetry'}",
                     "${BbaDesktop.copy('Local','محلي')}</strong></div><div><span>${lang==='ar'?'القياسات':'Telemetry'}")
    script = replace(script, "</span><strong>${d.length?(isDemo()?t('Demo only'):t('Local file')):'—'}",
                     "</span><strong data-desktop-telemetry-state>—")
    script = replace(script, "t(imported?'Imported file':'Not connected')",
                     "BbaDesktop.copy('Local collector','المجمّع المحلي')")
    script = replace(script, "lang==='ar'?'تصميم نافذة المسجل، وليس تطبيق Windows مثبتاً.':'Recorder interface concept, not an installed Windows app.'",
                     "BbaDesktop.copy('Recordings remain on this PC.','التسجيلات تبقى على هالجهاز.')")
    script = replace(script, "t('No device connected')}</p>`:table",
                     "BbaDesktop.copy('This PC is the local telemetry source.','قراءاتك من هالجهاز فقط.')}</p>`:table")
    no_recording = "BbaDesktop.copy('No local readings are available yet.','ما فيه قراءات محلية متاحة للحين.')"
    script = replace(script, "return t('No recorded data. Import a log to explore actual readings.');",
                     f"return {no_recording};")
    script = replace(script, "${t('No recorded data. Import a log to explore actual readings.')}",
                     "${" + no_recording + "}")
    script = replace(script, "else modal(a==='details'?t(titleText()):'SAKER AI / الحُرّ',`<p>${esc(summary())}</p>`)",
                     "else if(mode!=='enterprise'&&(a==='explain'||a==='evidence'))BbaDesktop.showAnalysis(data(),b);"
                     "else modal(a==='details'?t(titleText()):'SAKER AI / الحُرّ',`<p>${esc(summary())}</p>`)")
    script = replace(script, "t('Design sample'):t('Imported file')", "t('Design sample'):BbaDesktop.copy('Local telemetry','قراءات محلية')")
    script = replace(script, "lang==='ar'?'اختبار الأداء الحقيقي يحتاج تطبيق Windows وموافقة المستخدم. لم يتم الربط في هذه المعاينة.':'Actual benchmark execution requires the Windows agent and user consent. Not connected in this preview.'",
                     "BbaDesktop.copy('Benchmark is planned for a later phase.','اختبار الأداء ضمن مرحلة لاحقة.')")
    return script + "\ndocument.addEventListener('bba:desktop-replay', () => { if (view === 'Incident replay') render(); });\n"


def desktop_signalroom(script, replace):
    script = replace(script, "[row.timestamp.slice(11, 16) + ' UTC', ...values]",
                     "[row.timestamp.slice(11, 19) + ' UTC', ...values]")
    return replace(
        script, "  function animate(element, keyframes, duration = 275) {",
        """  document.addEventListener('bba:desktop-telemetry', () => {
    if (current.mode === 'enterprise' || !['Overview', 'Performance', 'Sensors', 'Recorder'].includes(current.view)) return;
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
    start = script.index('function localizeAssistantDisclosure()')
    end = script.index('function localizeOriginal()', start)
    return script[:start] + """function localizeAssistantDisclosure() {
  assistantPanel.querySelector('.ai-disclosure').textContent = BbaDesktop.copy(
    'Local help. Your message and readings stay on this PC.',
    'مساعدة محلية. رسالتك وقراءاتك تبقى على هالجهاز.'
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


def prepare(archive, deploy):
    sys.path.insert(0, str(deploy))
    from landing03_preview import preview_assets, replace_once

    files = preview_assets(archive)
    files["design.js"] = desktop_design(files["design.js"].decode(), replace_once).encode()
    files["signalroom.js"] = desktop_signalroom(files["signalroom.js"].decode(), replace_once).encode()
    files["chart.js"] = desktop_chart(files["chart.js"].decode(), replace_once).encode()
    files["mvp.js"] = replace_once(files["mvp.js"].decode(), "return { render, addTemperature };",
                                   "return { render, addTemperature, findEvents };").encode()
    files["public-original.js"] = desktop_assistant(files["public-original.js"].decode(), replace_once).encode()
    original = files["index.html"].decode()
    original = replace_once(original, '<body id="l03-root">', '<body id="l03-root" class="workspace-open bba-desktop">')
    original = replace_once(original, '<link rel="stylesheet" href="dual.css">',
                            '<link rel="stylesheet" href="dual.css">\n  <link rel="stylesheet" href="desktop.css">')
    original = replace_once(original, '<script src="gauges.js" defer></script>', '')
    original = replace_once(original, '<script src="mvp.js" defer></script>',
                            '<script src="gauges.js" defer></script>\n  <script src="desktop.js" defer></script>\n'
                            '  <script src="mvp.js" defer></script>')
    original = replace_once(original, '<script src="legacy-account.js" defer></script>', '')
    original = replace_once(original, '<script src="integration.js" defer></script>', '')
    files["index.html"] = original.encode()
    for name in ("integration.js", "legacy-account.js", "personal", "enterprise", "download/", "download.js"):
        files.pop(name)
    for name in ("favicon.svg", "account.css"):
        files[name] = (deploy / "web" / name).read_bytes()
    for name in ("desktop.css", "desktop.js"):
        files[name] = (ROOT / "frontend" / name).read_bytes()
    # The shared SAKER evidence renderer references this approved path.
    files["landing-03/saker-official.jpg"] = files["saker-official.jpg"]
    target = ROOT / "dist"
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
    parser.add_argument("--icon-png", type=Path, default=ROOT / "frontend" / "bba-icon.png")
    args = parser.parse_args()
    prepare(args.archive.resolve(), args.deploy.resolve())
    write_icon(args.icon_png, ROOT / "src-tauri" / "icons" / "icon.ico")
