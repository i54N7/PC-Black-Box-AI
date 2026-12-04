/* The public trace and the workspace use the same recorded-data contract. */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const byId = id => document.getElementById(id);
  const product = byId('product');
  const content = byId('content');
  const sidebar = byId('sidebar');
  const openButton = byId('openApp');
  const range = byId('sr-range');
  const trace = document.querySelector('.sr-trace');
  const hosts = document.querySelector('.sr-hosts');
  const edition = body.dataset.overview ?? 'home';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const labels = {
    home: ['Every spike', 'leaves a trace.', 'See when performance changed, replay the recorded moment, and review the evidence with SAKER AI.',
      'كل ارتفاع', 'يترك أثر.', 'اعرف متى تغيّر أداء جهازك، وأعد عرض اللحظة المسجلة، وراجع الأدلة مع الحُرّ.'],
    personal: ['Know what changed.', 'Read the record.', 'Inspect recorded CPU, GPU, and memory readings. Replay the moment that needs a closer look.',
      'اعرف وش تغيّر.', 'واقرأ السجل.', 'تفحّص قراءات المعالج والرسوم والذاكرة المسجلة، وأعد عرض اللحظة اللي تحتاج تراجعها.'],
    enterprise: ['See the fleet.', 'Follow the signal.', 'Review endpoint health and the events that need attention. This preview uses a labeled sample fleet.',
      'شوف حالة أجهزتك.', 'وتتبّع الإشارة.', 'راجع حالة الأجهزة والأحداث اللي تحتاج متابعة. هالمعاينة تستخدم عينة أجهزة موضّحة.'],
  };

  let current = {};
  let publicSample;
  let instrumentLanguage;
  let reading = 0;
  let entry;
  let snapshot;
  let evidenceTime = '';
  let replayIndex = null;
  let benchmarkRunning = false;
  const readingByView = new Map();
  const animations = new Set();
  const indicator = document.createElement('span');
  indicator.className = 'sr-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  const locale = (en, ar) => root.lang === 'ar' ? ar : en;
  const enabled = () => !reduced.matches && !document.hidden && !benchmarkRunning && current.view !== 'Benchmark';

  const flight = BbaFlightMotion.create({
    product,
    allowMotion: enabled,
    repaint: updateMotion,
    focus(open, origin) {
      const target = open ? sidebar.querySelector('.selected') :
        origin?.isConnected && origin.getClientRects().length ? origin : openButton;
      target?.focus({preventScroll:true});
    },
  });

  function updateMotion() {
    body.classList.toggle('sr-motion', enabled());
    if (!enabled()) {
      for (const animation of animations) animation.cancel();
    }
  }

  function localize() {
    const ar = root.lang === 'ar';
    document.querySelectorAll('[data-en]').forEach(element => {
      element.textContent = ar ? element.dataset.ar : element.dataset.en;
    });
    document.querySelectorAll('[data-en-label]').forEach(element => {
      element.setAttribute('aria-label', ar ? element.dataset.arLabel : element.dataset.enLabel);
    });
    const copy = labels[edition];
    const offset = ar ? 3 : 0;
    for (const [index, part] of ['first', 'second', 'summary'].entries()) {
      document.querySelector(`[data-hero="${part}"]`).textContent = copy[offset + index];
    }
    for (const link of document.querySelectorAll('[data-l03-public-overview]')) {
      const target = link.dataset.l03PublicOverview;
      link.href = '/landing-03/' + target + (ar ? '?lang=ar' : '');
      if (target === edition) link.setAttribute('aria-current', 'page');
    }
    document.querySelector('[data-home]').href = '/landing-03/' + (ar ? '?lang=ar' : '');
    byId('lang').lang = ar ? 'en' : 'ar';
  }

  function paintReading() {
    const row = publicSample?.[reading];
    const enterprise = edition === 'enterprise';
    const stamp = row ? (enterprise ? row[3] : row.timestamp.slice(11, 16)) + ' UTC' : '—';
    const value = row ? enterprise ? row[0] : row.cpu + '% CPU' : '—';
    byId('sr-reading').textContent = stamp;
    byId('sr-value').textContent = value;
    range.setAttribute('aria-valuetext', row ? `${stamp} · ${value}` : locale('No data', 'لا توجد بيانات'));
    if (enterprise) {
      for (const [index, host] of [...hosts.children].entries()) {
        host.setAttribute('aria-pressed', String(index === reading));
      }
    } else if (row) {
      const x = 640 * reading / Math.max(1, publicSample.length - 1);
      const cursor = trace.querySelector('.sr-trace-cursor');
      const point = trace.querySelector('.sr-trace-point');
      cursor.setAttribute('x1', x);
      cursor.setAttribute('x2', x);
      point.setAttribute('cx', x);
      point.setAttribute('cy', 212 - 2 * row.cpu);
    }
  }

  function paintInstrument({sample = [], endpoints = []}) {
    const enterprise = edition === 'enterprise';
    const rows = enterprise ? endpoints : sample;
    if (publicSample === rows && instrumentLanguage === root.lang) return;
    instrumentLanguage = root.lang;
    const available = rows.length > 0;
    const source = available ? locale('Illustrative recording', 'تسجيل توضيحي') : locale('No recording', 'ما فيه تسجيل');
    document.querySelector('[data-instrument="source"]').textContent = source;
    document.querySelector('[data-instrument="title"]').textContent = enterprise ?
      locale('Endpoint status', 'حالة الأجهزة') : locale('Performance trace', 'مسار الأداء');
    const status = document.querySelector('[data-instrument="status"]');
    status.hidden = !enterprise;
    status.textContent = locale('Inventory', 'الجرد');
    document.querySelector('.sr-signal-legend').hidden = enterprise;
    trace.hidden = enterprise || !available;
    hosts.hidden = !enterprise || !available;
    document.querySelector('.sr-trace-empty').hidden = available;
    if (rows !== publicSample) {
      publicSample = rows;
      reading = Math.max(0, rows.length - 1);
    }
    range.max = String(Math.max(0, rows.length - 1));
    range.value = String(reading);
    range.disabled = rows.length < 2;
    if (enterprise) {
      const arabic = {Connected:'متصل', 'Needs review':'بحاجة لمراجعة', Offline:'غير متصل'};
      const preserve = hosts.contains(document.activeElement) ? document.activeElement.dataset.index : null;
      const buttons = rows.map(([name, , status], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.index = index;
        const identifier = document.createElement('strong');
        identifier.textContent = name;
        identifier.dir = 'ltr';
        const state = document.createElement('span');
        state.textContent = locale(status, arabic[status] ?? status);
        button.append(identifier, state);
        return button;
      });
      hosts.replaceChildren(...buttons);
      if (preserve !== null) buttons[Number(preserve)]?.focus({preventScroll:true});
    } else {
      for (const path of trace.querySelectorAll('[data-trace]')) {
        const series = path.dataset.trace;
        path.setAttribute('d', rows.map((row, index) => {
          const x = 640 * index / Math.max(1, rows.length - 1);
          return `${index ? 'L' : 'M'}${x.toFixed(1)} ${(212 - 2 * row[series]).toFixed(1)}`;
        }).join(' '));
      }
    }
    paintReading();
  }

  range.addEventListener('input', () => {
    reading = Number(range.value);
    paintReading();
  });
  hosts.addEventListener('click', event => {
    const button = event.target.closest('[data-index]');
    if (!button) return;
    reading = Number(button.dataset.index);
    range.value = reading;
    paintReading();
  });

  function drawTelemetry(chart, detail, previous, control) {
    if (detail.rows !== previous.rows) {
      replayIndex = null;
      readingByView.clear();
    }
    if (!chart || detail.view !== 'Incident replay' || !detail.rows.length) {
      const rows = detail.rows.slice(-detail.period);
      const key = `${detail.mode}:${detail.view}`;
      const selected = rows.findIndex(row => row.timestamp === readingByView.get(key));
      BbaCinematicChart.render(chart, rows, {
        ar: detail.lang === 'ar', initial: selected < 0 ? rows.length - 1 : selected,
        onRead: row => readingByView.set(key, row.timestamp),
      });
      return;
    }
    const {rows, period} = detail;
    const last = rows.length - 1;
    const anchor = point => Math.round(Number(point) * last / 3);
    const requested = evidenceTime ? rows.findIndex(row => row.timestamp === evidenceTime) : -1;
    evidenceTime = '';
    if (requested >= 0) replayIndex = requested;
    else if (replayIndex === null || control?.hasAttribute('data-point')) replayIndex = anchor(detail.point);
    const start = Math.max(0, Math.min(last + 1 - period, replayIndex - Math.floor(period / 2)));
    const checkpoints = content.querySelectorAll('.timeline button[data-point]');
    const line = content.querySelector('.eventline');
    BbaCinematicChart.render(chart, rows.slice(start, start + period), {
      ar: detail.lang === 'ar', initial: replayIndex - start, replay: true,
      onRead(row, index) {
        replayIndex = start + index;
        const values = ['cpu', 'gpu', 'ram'].filter(key => Number.isFinite(row[key])).map(key => `${key.toUpperCase()} ${row[key]}%`);
        if (line) line.textContent = [row.timestamp.slice(11, 16) + ' UTC', ...values].join(' · ');
        for (const button of checkpoints) {
          const selected = anchor(button.dataset.point) === replayIndex;
          button.classList.toggle('on', selected);
          button.setAttribute('aria-pressed', String(selected));
        }
      },
    });
  }

  function compose(detail) {
    if (detail.mode === 'personal' && detail.view === 'Performance') {
      const panel = content.querySelector('#l03-mvp');
      const chart = content.querySelector('.chart')?.closest('.panel');
      if (panel && chart) chart.after(panel);
    }
    if (detail.view !== 'Overview') return;
    if (detail.mode === 'personal') {
      const layout = content.querySelector('.personal-layout');
      const first = layout.firstElementChild;
      const [chart, processes] = first.querySelector('.workgrid').children;
      const metrics = first.querySelector('.metrics');
      const timeline = first.querySelector('.bottomgrid > .panel');
      chart.classList.add('sr-personal-chart');
      layout.prepend(metrics, chart, timeline, processes);
      first.remove();
      const source = content.querySelector('#l03-mvp');
      if (source) layout.after(source);
    } else if (detail.mode === 'enterprise') {
      const layout = content.querySelector('.workgrid');
      const low = content.querySelector('.bottomgrid');
      layout.classList.add('sr-enterprise-grid');
      layout.append(...low.children);
      low.remove();
    }
  }

  function animate(element, keyframes, duration = 275) {
    if (!element || !enabled()) return;
    const animation = element.animate(keyframes, {duration, easing:'cubic-bezier(.2,.75,.22,1)'});
    animations.add(animation);
    animation.finished.then(() => animations.delete(animation), () => animations.delete(animation));
  }

  function moveFrom(element, first) {
    if (!element || !first) return;
    const last = element.getBoundingClientRect();
    animate(element, [
      {transform:`translate(${first.left - last.left}px,${first.top - last.top}px)`},
      {transform:'none'},
    ]);
  }

  document.addEventListener('bba:cockpit-render', ({detail}) => {
    const previous = current;
    current = detail;
    content.dataset.cinemaView = detail.view;
    localize();
    paintInstrument(detail);
    document.querySelector('.showhead .hint').textContent = detail.workspace ?
      locale('Workspace', 'مساحة العمل') : locale('Interactive workspace preview', 'معاينة تفاعلية لمساحة العمل');
    const selected = sidebar.querySelector('button.selected');
    if (selected) {
      selected.setAttribute('aria-current', 'page');
      selected.prepend(indicator);
    }
    const sidebarBrand = sidebar.querySelector('.brand');
    const logo = document.createElement('img');
    logo.src = '/favicon.svg';
    logo.alt = 'BBA';
    logo.width = logo.height = 36;
    sidebarBrand.replaceChildren(logo);
    if (detail.lang === 'ar') {
      sidebar.querySelector('.edition').textContent = {
        personal:'مساحة الأفراد', enterprise:'مساحة الشركات', windows:'مسجّل Windows',
      }[detail.mode];
    }
    compose(detail);
    if (edition === 'home' && !detail.workspace) {
      const label = detail.mode === 'enterprise' ? 'Open endpoint inventory' : 'Open replay';
      document.querySelector('.sr-bridge button').textContent = detail.mode === 'enterprise' ?
        locale(label, 'افتح جرد الأجهزة') : locale(label, 'افتح إعادة العرض');
    }
    for (const button of content.querySelectorAll('button[data-view]')) {
      if (button.textContent.trim() === '↗') {
        button.setAttribute('aria-label', button.closest('.panel').querySelector('h3').textContent);
      }
    }
    drawTelemetry(content.querySelector('.chart'), detail, previous, snapshot?.control);
    updateMotion();
    if (!snapshot) return;
    const before = snapshot;
    snapshot = null;
    if (before.control.dataset.view || before.control.dataset.mode) {
      if (!flight.moving) {
        moveFrom(indicator, before.indicator);
        animate(content.querySelector('.dashheader h2'), [
          {clipPath:'inset(0 0 68% 0)', transform:'translateY(6px)'},
          {clipPath:'inset(0 0 0 0)', transform:'none'},
        ]);
      }
      if (before.sidebar) selected?.focus({preventScroll:true});
      else if (before.content && !before.control.hasAttribute('data-journey')) {
        const heading = content.querySelector('.dashheader h2');
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
      }
    } else if (before.control.dataset.period) {
      content.querySelector(`[data-period="${detail.period}"]`)?.focus({preventScroll:true});
    } else if (before.control.dataset.point) {
      content.querySelector(`.timeline [data-point="${detail.point}"]`)?.focus({preventScroll:true});
    }
  });

  function openView(view, timestamp) {
    const button = [...sidebar.querySelectorAll('[data-view]')].find(node => node.dataset.view === view);
    if (!button) return;
    evidenceTime = timestamp || '';
    button.click();
    if (timestamp) content.querySelector('#cinema-reading-index')?.focus({preventScroll:true});
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-cinema-entry],button[data-cinema-workspace],button[data-evidence-time],#sakerExplore');
    if (trigger && !(trigger.matches('a') && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const workspaceView = trigger.dataset.cinemaWorkspace;
      const mode = workspaceView && edition !== 'home' ? edition : current.mode;
      const timestamp = trigger.dataset.evidenceTime ||
        (workspaceView && mode !== 'enterprise' ? publicSample?.[reading]?.timestamp : null);
      const view = trigger.id === 'sakerExplore' ? 'SAKER AI' :
        trigger.dataset.evidenceTime ? 'Incident replay' :
        workspaceView && mode === 'enterprise' ? 'Devices' : workspaceView;
      const navigate = () => {
        if (mode !== current.mode) document.querySelector(`.switch [data-mode="${mode}"]`).click();
        openView(view, timestamp);
      };
      if (body.classList.contains('workspace-open')) {
        if (view) navigate();
      } else {
        entry = {origin:trigger, after:view ? navigate : null};
        openButton.click();
      }
      return;
    }
    const action = event.target.closest('button');
    if (action === openButton && !entry) entry = {origin:action};
    if (!action?.matches('[data-view],[data-mode],[data-period],[data-point]')) return;
    snapshot = {
      indicator:indicator.isConnected ? indicator.getBoundingClientRect() : null,
      sidebar:sidebar.contains(action), content:content.contains(action), control:action,
    };
    for (const animation of animations) animation.cancel();
  }, true);

  document.addEventListener('bba:workspace-request', event => {
    event.preventDefault();
    const request = entry;
    entry = null;
    flight.request({...event.detail, ...request});
  });

  function interrupt() {
    flight.interrupt();
    updateMotion();
  }
  reduced.addEventListener('change', interrupt);
  document.addEventListener('visibilitychange', interrupt);
  document.addEventListener('bba:benchmark-state', ({detail}) => {
    benchmarkRunning = detail === true;
    interrupt();
  });
  if (edition === 'enterprise') {
    const replay = document.querySelector('[data-cinema-workspace]');
    replay.dataset.en = 'Open endpoint inventory';
    replay.dataset.ar = 'افتح جرد الأجهزة';
    const copy = replay.closest('.sr-bridge').querySelectorAll('[data-en]');
    copy[0].dataset.en = 'From fleet to endpoint.';
    copy[0].dataset.ar = 'من المؤسسة إلى الجهاز.';
    copy[1].dataset.en = 'Open the workspace and inspect individual endpoint records.';
    copy[1].dataset.ar = 'افتح مساحة العمل وراجع سجلات الأجهزة بالتفصيل.';
  }
  localize();
})();
