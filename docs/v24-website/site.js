(() => {
  'use strict';

  const root = document.documentElement;
  const all = (selector) => [...document.querySelectorAll(selector)];
  const one = (selector) => document.querySelector(selector);
  const query = new URL(location.href).searchParams;
  const localized = all('[data-ar]').map((el) => [el, el.textContent, el.dataset.ar]);
  const labels = all('[data-ar-label]').map((el) => [el, el.getAttribute('aria-label'), el.dataset.arLabel]);
  const localeButton = one('[data-language-toggle]');
  const themeButton = one('[data-theme-toggle]');
  const englishTitle = document.title;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phases = [
    { time: '12:04:00', value: '34%', x: 0, title: ['Baseline', 'قبل الارتفاع'], copy: ['CPU is steady at 34% in the sample.', 'حمل المعالج مستقر عند 34% في العينة.'] },
    { time: '12:04:30', value: '97%', x: 8, title: ['The spike', 'لحظة الارتفاع'], copy: ['CPU reaches 97% in the sample. The cause remains unconfirmed.', 'وصل حمل المعالج إلى 97% في العينة. السبب ما تأكد.'] },
    { time: '12:05:00', value: '39%', x: 16, title: ['Recovery', 'بعد الارتفاع'], copy: ['CPU settles near the earlier baseline at 39%.', 'رجع حمل المعالج قريب من قراءته الأولى واستقر عند 39%.'] },
  ];
  const endpoints = {
    'lab-ws-01': { title: ['Protection state unknown', 'حالة الحماية غير مؤكدة'], copy: ['The sample is missing its last protection check result. This flags evidence to review.', 'آخر نتيجة لفحص الحماية مفقودة في العينة. تحتاج إلى مراجعة الدليل.'] },
    'lab-ws-02': { title: ['Sample check complete', 'اكتمل فحص العينة'], copy: ['The fictional record includes a complete result for the selected time window.', 'السجل الاصطناعي يحتوي على نتيجة مكتملة للفترة المحددة.'] },
    'lab-ws-03': { title: ['Heartbeat missing', 'إشارة الجهاز مفقودة'], copy: ['The fictional device stopped reporting. The sample has no evidence about the cause.', 'الجهاز الافتراضي توقف عن إرسال الإشارات. العينة ما توضح السبب.'] },
    'lab-ws-04': { title: ['Update evidence is stale', 'دليل التحديث قديم'], copy: ['The sample contains an older update record. It cannot establish the present state.', 'العينة فيها سجل تحديث قديم وما يثبت وضع الجهاز الحالي.'] },
  };
  let locale = query.get('lang') === 'ar' ? 'ar' : 'en';
  let theme = query.get('theme') === 'light' ? 'light' : 'dark';
  let phase = 1;
  let endpoint = 'lab-ws-01';
  let manualPause = false;
  let benchmarkActive = false;
  const t = (tuple) => tuple[locale === 'ar' ? 1 : 0];
  const phaseButtons = all('[data-phase]');
  const endpointButtons = all('[data-endpoint]');
  const pauseButton = one('[data-motion-toggle]');
  const benchmarkButton = one('[data-benchmark-toggle]');
  const sceneRoot = one('[data-aircraft-scene]');
  const scene = sceneRoot ? new AircraftScene(sceneRoot) : null;
  const hero = one('.hero');
  const story = one('.story');
  const replay = one('.replay');
  const charts = all('[data-chart]');

  function updateLinks() {
    const urls = new URL(location.href);
    urls.searchParams.set('lang', locale);
    urls.searchParams.set('theme', theme);
    try { history.replaceState(null, '', urls); } catch { /* Local file previews still update in-page. */ }
    for (const link of all('[data-locale-link]')) {
      const next = new URL(link.href, location.href);
      next.searchParams.set('lang', locale);
      next.searchParams.set('theme', theme);
      link.href = next.href;
    }
  }

  function selectPhase(next) {
    if (!phaseButtons.length) return;
    phase = next;
    const reading = phases[phase];
    for (const button of phaseButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.phase) === phase));
    one('[data-replay-time]').textContent = reading.time;
    one('[data-replay-value]').textContent = reading.value;
    one('[data-replay-title]').textContent = t(reading.title);
    one('[data-replay-copy]').textContent = t(reading.copy);
    drawCharts();
  }

  function selectEndpoint(next) {
    if (!endpointButtons.length || !endpoints[next]) return;
    endpoint = next;
    const selected = endpoints[endpoint];
    for (const button of endpointButtons) button.setAttribute('aria-pressed', String(button.dataset.endpoint === endpoint));
    one('[data-endpoint-id]').textContent = endpoint.toUpperCase();
    one('[data-endpoint-title]').textContent = t(selected.title);
    one('[data-endpoint-copy]').textContent = t(selected.copy);
  }

  function setLocale() {
    root.lang = locale;
    root.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.title = locale === 'ar' ? document.body.dataset.arTitle : englishTitle;
    for (const [el, en, ar] of localized) el.textContent = t([en, ar]);
    for (const [el, en, ar] of labels) el.setAttribute('aria-label', t([en, ar]));
    localeButton.textContent = t(['العربية', 'English']);
    localeButton.lang = locale === 'ar' ? 'en' : 'ar';
    selectPhase(phase);
    selectEndpoint(endpoint);
    updateMotion();
    updateLinks();
    window.dispatchEvent(new Event('bba:locale'));
  }

  function setTheme() {
    root.dataset.theme = theme;
    themeButton.setAttribute('aria-pressed', String(theme === 'light'));
    updateLinks();
    drawCharts();
    window.dispatchEvent(new Event('bba:theme'));
  }

  function drawCharts() {
    for (const canvas of charts) {
      const context = canvas.getContext('2d');
      if (!context) continue;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) continue;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bright = canvas.dataset.chart === 'hero' || theme === 'dark';
      const palette = bright ? { line: '#70eddf', fill: '#70eddf', grid: '#33485b' } : { line: '#006961', fill: '#006961', grid: '#ccd9e3' };
      drawTrace(context, width, height, palette, canvas.dataset.chart === 'hero' ? 1 : phase);
    }
  }

  function drawTrace(ctx, width, height, palette, selected) {
    const fixture = [34, 38, 35, 37, 51, 43, 63, 67, 97, 82, 74, 53, 58, 45, 40, 42, 39];
    const x = (i) => 4 + (width - 8) * i / (fixture.length - 1);
    const y = (value) => 4 + (height - 8) * (100 - value) / 82;
    ctx.strokeStyle = palette.grid;
    for (const line of [100, 75, 50, 25]) {
      ctx.beginPath(); ctx.moveTo(0, y(line)); ctx.lineTo(width, y(line)); ctx.stroke();
    }
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, `${palette.fill}53`);
    gradient.addColorStop(1, `${palette.fill}00`);
    const trace = new Path2D();
    fixture.forEach((reading, i) => i ? trace.lineTo(x(i), y(reading)) : trace.moveTo(x(i), y(reading)));
    const area = new Path2D(trace);
    area.lineTo(x(fixture.length - 1), height); area.lineTo(x(0), height); area.closePath();
    ctx.fillStyle = gradient; ctx.fill(area);
    ctx.strokeStyle = palette.line; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(trace);
    const index = phases[selected].x;
    ctx.strokeStyle = `${palette.line}a6`; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(x(index), 2); ctx.lineTo(x(index), height); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = palette.line; ctx.beginPath(); ctx.arc(x(index), y(fixture[index]), 4, 0, 2 * Math.PI); ctx.fill();
  }

  let motionFrame = 0;
  function drawMotion() {
    motionFrame = 0;
    if (!hero || root.dataset.motion !== 'active') return;
    const first = hero.getBoundingClientRect();
    const next = story.getBoundingClientRect();
    const clamp = (value) => Math.min(1, Math.max(0, value));
    const heroProgress = clamp(-first.top / first.height);
    const heroVisible = first.bottom > 0 && first.top < innerHeight;
    const storyProgress = clamp((innerHeight - next.top) / (innerHeight + next.height));
    scene.setActive(heroVisible);
    if (heroVisible) {
      scene.setProgress(heroProgress);
      hero.style.setProperty('--copy-y', `${heroProgress * -24}px`);
      hero.style.setProperty('--product-y', `${heroProgress * 22}px`);
    }
    if (next.bottom > 0 && next.top < innerHeight) replay.style.setProperty('--story-y', `${(1 - storyProgress) * 13}px`);
  }

  function scheduleMotion() {
    if (hero && root.dataset.motion === 'active' && !motionFrame) motionFrame = requestAnimationFrame(drawMotion);
  }

  function updateMotion() {
    if (!hero) return;
    const paused = manualPause || reduce.matches || benchmarkActive || document.hidden;
    root.dataset.motion = paused ? 'paused' : 'active';
    pauseButton.setAttribute('aria-pressed', String(manualPause || reduce.matches));
    pauseButton.disabled = reduce.matches;
    const label = reduce.matches ? ['System reduced motion', 'الحركة مخفّضة من النظام'] : manualPause ? ['Resume effects', 'استئناف الحركة'] : ['Pause effects', 'إيقاف الحركة'];
    pauseButton.firstElementChild.textContent = t(label);
    benchmarkButton.setAttribute('aria-pressed', String(benchmarkActive));
    one('[data-benchmark-status]').hidden = !benchmarkActive;
    if (paused) {
      cancelAnimationFrame(motionFrame); motionFrame = 0;
      scene.setActive(false);
      hero.style.removeProperty('--copy-y');
      hero.style.removeProperty('--product-y');
      replay.style.removeProperty('--story-y');
    } else scheduleMotion();
  }

  localeButton.addEventListener('click', () => { locale = locale === 'ar' ? 'en' : 'ar'; setLocale(); });
  themeButton.addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; setTheme(); });
  phaseButtons.forEach((button) => button.addEventListener('click', () => selectPhase(Number(button.dataset.phase))));
  endpointButtons.forEach((button) => button.addEventListener('click', () => selectEndpoint(button.dataset.endpoint)));
  one('[data-endpoint-filter]')?.addEventListener('change', (event) => {
    const target = event.currentTarget.value;
    const rows = all('[data-endpoint-state]');
    rows.forEach((row) => { row.hidden = target !== 'all' && row.dataset.endpointState !== target; });
    const selected = endpointButtons.find((button) => button.dataset.endpoint === endpoint);
    if (selected.closest('li').hidden) selectEndpoint(rows.find((row) => !row.hidden).querySelector('button').dataset.endpoint);
  });
  if (hero) {
    pauseButton.addEventListener('click', () => { manualPause = !manualPause; updateMotion(); });
    benchmarkButton.addEventListener('click', () => window.dispatchEvent(new CustomEvent('bba:benchmark-state', { detail: { active: !benchmarkActive } })));
    window.addEventListener('bba:benchmark-state', (event) => {
      if (typeof event.detail?.active !== 'boolean') return;
      benchmarkActive = event.detail.active;
      updateMotion();
    });
    reduce.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateMotion);
    window.addEventListener('scroll', scheduleMotion, { passive: true });
    window.addEventListener('resize', () => { drawCharts(); scheduleMotion(); });
  }
  setTheme();
  setLocale();
})();
