(() => {
  'use strict';

  const all = (selector) => [...document.querySelectorAll(selector)];
  const one = (selector) => document.querySelector(selector);
  const t = (pair) => pair[document.documentElement.lang === 'ar' ? 1 : 0];
  const studio = {
    ram: 12.4,
    cpu: [30,36,31,34,41,39,39,49,45,54,57,71,65,78,89,97,77,67,73,69,60,46,50,42,44,42,36,38,30,34,35,34],
    gpu: [54,58,56,61,53,58,64,56,65,63,65,67,66,68,74,76,69,72,66,64,62,63,64,59,62,62,58,57,60,64,64,62],
    frames: [14,16,14,17,15,13,17,16,19,15,18,22,18,23,32,29,22,25,18,20,17,19,16,15,18,14,16,15,17,14,17,16],
    title: ['CPU load spike', 'ارتفاع حمل المعالج'],
  };
  const exportRun = {
    ram: 17.2,
    cpu: [34,40,43,38,44,47,45,42,50,45,49,49,48,52,56,60,57,54,58,54,51,50,48,52,46,44,43,45,43,40,41,41],
    gpu: [40,45,41,46,53,58,56,62,73,78,74,80,83,90,86,95,93,91,86,88,90,87,76,78,73,69,65,71,70,72,70,71],
    frames: [15,17,19,16,20,18,22,17,24,22,24,23,26,24,36,33,29,38,30,28,32,26,21,24,23,21,20,22,17,19,18,20],
    title: ['GPU load increase', 'ارتفاع حمل الرسوم'],
  };
  const samples = { studio, export: exportRun };
  const states = {
    loading: [['Loading the fixture', 'جاري عرض العينة'], ['A preview of the loading state.', 'معاينة لحالة تحميل البيانات.']],
    empty: [['Capture history is empty', 'سجل التسجيلات فارغ'], ['Choose the ready state to restore the sample.', 'اختر الحالة الجاهزة لعرض العينة.']],
    error: [['The sample did not load', 'تعذّر عرض العينة'], ['This simulated error can be reset locally.', 'هذي حالة خطأ محاكاة وتقدر تعيد ضبطها محليًا.']],
  };
  const params = new URL(location.href).searchParams;
  const view = ['dashboard', 'performance', 'windows'].includes(params.get('view')) ? params.get('view') : 'dashboard';
  const captureSelectors = all('[data-fixture]');
  const plotCanvases = all('[data-plot]');
  const analysisTabs = all('[data-analysis]');
  let capture = 'studio';
  let nativeCapture = 'studio';
  let state = 'ready';
  let analysis = 'frame';

  function mountView() {
    for (const section of all('[data-workspace-view]')) section.hidden = section.dataset.workspaceView !== view;
    for (const link of all('[data-workspace-link]')) if (link.dataset.workspaceLink === view) link.setAttribute('aria-current', 'page');
  }

  function describeFrames(series) {
    const sorted = [...series].sort((a, b) => a-b);
    const mid = Math.floor(sorted.length / 2);
    const count = (match) => sorted.filter(match).length;
    return { median: sorted.length % 2 ? sorted[mid] : (sorted[mid-1] + sorted[mid]) / 2,
      p95: sorted[Math.ceil(sorted.length * .95) - 1], peak: sorted.at(-1), count: sorted.length,
      fast: count((x) => x <= 16.7), middle: count((x) => x > 16.7 && x <= 25), slow: count((x) => x > 25) };
  }

  function render() {
    if (captureSelectors.length) {
      const sample = samples[capture];
      const frames = describeFrames(sample.frames);
      const used = Math.round(sample.ram / 32 * 100);
      const values = {
        cpu: `${sample.cpu.at(-1)}%`, gpu: `${sample.gpu.at(-1)}%`, ram: `${sample.ram.toFixed(1)} GB`, available: `${(32-sample.ram).toFixed(1)} GB`,
        p95: `${frames.p95} ms`, median: `${frames.median} ms`, peak: `${frames.peak} ms`,
        'sample-count': frames.count, fast: frames.fast, middle: frames.middle, slow: frames.slow, 'memory-share': `${used}%`,
      };
      for (const node of all('[data-metric]')) node.textContent = values[node.dataset.metric];
      one('[data-ring="memory"]').style.setProperty('--ring-first', `${used}%`);
      one('[data-ring="memory"]').style.setProperty('--ring-second', `${used}%`);
      const frameRing = one('[data-ring="frames"]');
      frameRing.style.setProperty('--ring-first', `${frames.fast / frames.count * 100}%`);
      frameRing.style.setProperty('--ring-second', `${(frames.fast+frames.middle) / frames.count * 100}%`);
      frameRing.style.setProperty('--ring-third', 'var(--plot-amber)');
      for (const bar of all('[data-bar]')) bar.style.setProperty('--bar', `${frames[bar.dataset.bar] / 45 * 100}%`);
      one('[data-native-title]').textContent = t(samples[nativeCapture].title);
      for (const button of all('[data-native]')) button.setAttribute('aria-pressed', String(button.dataset.native === nativeCapture));
    }
    drawCharts();
  }

  function setState(next) {
    state = next;
    const ready = state === 'ready';
    one('[data-data-region]').hidden = !ready;
    const panel = one('[data-state-panel]');
    panel.hidden = ready;
    if (ready) { drawCharts(); return; }
    const heading = document.createElement('h2');
    const description = document.createElement('p');
    const reset = document.createElement('button');
    heading.textContent = t(states[state][0]);
    description.textContent = t(states[state][1]);
    reset.type = 'button'; reset.className = 'button subtle';
    reset.textContent = t(['Restore sample', 'استرجع العينة']);
    reset.addEventListener('click', () => { const selector = one('[data-state]'); selector.value = 'ready'; setState('ready'); selector.focus(); });
    panel.replaceChildren(heading, description, reset);
  }

  function setAnalysis(next) {
    analysis = next;
    for (const panel of all('[data-analysis-panel]')) panel.hidden = panel.dataset.analysisPanel !== analysis;
    for (const button of analysisTabs) {
      const selected = button.dataset.analysis === analysis;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    drawCharts();
  }

  function bindAnalysisTabs() {
    for (const [index, button] of analysisTabs.entries()) {
      const panel = one(`[data-analysis-panel="${button.dataset.analysis}"]`);
      panel.id = `${button.id}-panel`;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', button.id);
      panel.tabIndex = 0;
      button.setAttribute('aria-controls', panel.id);
      button.addEventListener('click', () => setAnalysis(button.dataset.analysis));
      button.addEventListener('keydown', (event) => {
        const step = document.documentElement.dir === 'rtl' ? -1 : 1;
        const keys = { ArrowLeft: index-step, ArrowRight: index+step, Home: 0, End: analysisTabs.length-1 };
        if (!Object.hasOwn(keys, event.key)) return;
        event.preventDefault();
        const next = analysisTabs[(keys[event.key]+analysisTabs.length) % analysisTabs.length];
        setAnalysis(next.dataset.analysis);
        next.focus();
      });
    }
  }

  function plotDefinition(type) {
    const sample = samples[capture];
    const native = samples[nativeCapture];
    if (type === 'load' || type === 'native') {
      const data = type === 'load' ? sample : native;
      return { series: [data.cpu, data.gpu], tones: ['mint','blue'], max: 100, labels: ['0s','15s','30s','45s','60s'], unit: '%' };
    }
    if (type === 'frame') return { series: [sample.frames], tones: ['violet'], max: 40, labels: ['0s','15s','30s','45s','60s'], unit: ' ms', marker: describeFrames(sample.frames).p95 };
    if (type === 'compare') return { series: [studio.frames, exportRun.frames], tones: ['mint','violet'], max: 40, labels: ['0s','15s','30s','45s','60s'], unit: ' ms' };
    return { series: [[2,2,1,1],[1,1,2,2]], tones: ['violet','amber'], max: 4, labels: ['09:00','10:00','11:00','12:00'], unit: '' };
  }

  function drawCharts() {
    for (const canvas of plotCanvases) {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) continue;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawPlot(ctx, width, height, plotDefinition(canvas.dataset.plot));
    }
  }

  function drawPlot(ctx, w, h, data) {
    const style = getComputedStyle(document.body);
    const color = (name) => style.getPropertyValue(name).trim();
    const left = 48, right = 19, top = 13, bottom = 28;
    const chartW = w - left - right;
    const chartH = h - top - bottom;
    const x = (i, length) => left + chartW * i / (length - 1);
    const y = (value) => top + chartH * (1 - value / data.max);
    ctx.font = '11px Consolas, monospace';
    ctx.strokeStyle = color('--line');
    ctx.fillStyle = color('--muted');
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i += 1) {
      const value = data.max * i / 4;
      ctx.beginPath(); ctx.moveTo(left, y(value)); ctx.lineTo(w-right, y(value)); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(`${value}${data.unit}`, left-7, y(value));
    }
    ctx.textAlign = 'center';
    for (const [i,label] of data.labels.entries()) ctx.fillText(label, x(i,data.labels.length), h-9);
    if (data.marker) {
      ctx.strokeStyle = color('--plot-amber');
      ctx.setLineDash([5,5]); ctx.beginPath(); ctx.moveTo(left,y(data.marker)); ctx.lineTo(w-right,y(data.marker)); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const [seriesIndex, series] of data.series.entries()) {
      const tone = color(`--plot-${data.tones[seriesIndex]}`);
      const curve = new Path2D();
      for (const [i, v] of series.entries()) i === 0 ? curve.moveTo(x(i,series.length),y(v)) : curve.lineTo(x(i,series.length),y(v));
      if (seriesIndex === 0) {
        const area = new Path2D(curve);
        area.lineTo(w-right,h-bottom); area.lineTo(left,h-bottom); area.closePath();
        const shading = ctx.createLinearGradient(0,top,0,h-bottom);
        shading.addColorStop(0, `${tone}48`); shading.addColorStop(1, `${tone}04`);
        ctx.fillStyle = shading; ctx.fill(area);
      }
      ctx.lineWidth = 1.7;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = tone; ctx.stroke(curve);
    }
  }

  mountView();
  captureSelectors.forEach((select) => select.addEventListener('change', () => { capture = select.value; for (const other of captureSelectors) other.value = capture; render(); }));
  all('[data-native]').forEach((button) => button.addEventListener('click', () => { nativeCapture = button.dataset.native; render(); }));
  bindAnalysisTabs();
  one('[data-state]')?.addEventListener('change', (event) => setState(event.currentTarget.value));
  window.addEventListener('resize', drawCharts);
  window.addEventListener('bba:theme', drawCharts);
  window.addEventListener('bba:locale', () => { if (state !== 'ready') setState(state); render(); });
  render();
})();
