/* The public scene and the workspace share the actual dashboard DOM. */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const hero = document.getElementById('top');
  const product = document.getElementById('product');
  const shell = document.getElementById('shell');
  const intro = hero.querySelector('.intro');
  const dock = hero.querySelector('.nav');
  const sidebar = document.getElementById('sidebar');
  const content = document.getElementById('content');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const paused = new Set();
  const transitions = new Set();
  const locale = (en, ar) => root.lang === 'ar' ? ar : en;
  const make = (tag, className, text = '') => {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  };

  const sequence = make('div', 'cinema-sequence');
  const stage = make('div', 'cinema-stage');
  const plate = make('div', 'cinema-plate');
  const grid = make('div', 'cinema-grid');
  const chapter = make('aside', 'cinema-chapter');
  const chapterTitle = make('h2', 'cinema-chapter-title');
  const chapterCopy = make('p', 'cinema-chapter-copy');
  const waypoint = make('a', 'cinema-waypoint');
  const start = make('button','primary cinema-enter');
  const indicator = make('span','cinema-indicator');
  const progress = make('span','cinema-progress');
  const anchor = make('span','cinema-target');
  const appbar = product.querySelector('.appbar');
  const previewStatus = make('span','cinema-preview-caption');
  const about = document.querySelector('#intelligence');
  const editionLinks = document.querySelector('.l03-overview-links');
  anchor.id = 'product-reveal';
  waypoint.href = '#product-reveal';
  start.type = 'button';
  plate.setAttribute('aria-hidden','true');
  grid.setAttribute('aria-hidden','true');
  progress.setAttribute('aria-hidden','true');
  indicator.setAttribute('aria-hidden','true');
  chapter.append(chapterTitle,chapterCopy,start,progress);
  dock.prepend(make('span','cinema-brand-rule'));
  product.querySelector('.showhead').append(previewStatus);
  hero.append(sequence);
  sequence.append(stage,anchor);
  stage.append(plate,grid,intro,product,chapter,waypoint);
  hero.classList.add('cinema-hero');

  let timeline = [];
  let frame = 0;
  let visual = {};
  let snapshot = null;
  let entranceAt = 0;

  const enabled = () => !reduced.matches && !document.hidden && paused.size === 0 && visual.view !== 'Benchmark';
  const clamp = (n) => Math.min(1,Math.max(0,n));

  function language() {
    const enterprise = body.dataset.overview === 'enterprise';
    const personal = body.dataset.overview === 'personal';
    const title = enterprise ? locale('The operations view','مشهد العمليات') : locale('Step into the console','ادخل مساحة العمل');
    chapterTitle.textContent = title;
    chapterCopy.textContent = enterprise
      ? locale('Review endpoint status and the events that need attention.','راجع حالة الأجهزة والأحداث اللي تحتاج متابعة.')
      : locale('Read the timeline, follow a spike and review the evidence with SAKER.','استعرض خط القراءات، تتبّع الارتفاع، وراجع الأدلة مع الحُرّ.');
    waypoint.textContent = locale('Explore the console ↓','استعرض لوحة التحكم ↓');
    start.textContent = locale('Open workspace','افتح مساحة العمل');
    previewStatus.textContent = enterprise ? locale('Endpoint operations','عمليات الأجهزة') : personal
      ? locale('Device console','لوحة الجهاز') : locale('Interactive product view','عرض المنتج التفاعلي');
    if (!enterprise && !personal && about) {
      about.querySelector('.evidence').setAttribute('aria-label',locale('SAKER analysis workflow','خطوات التحليل مع الحُرّ'));
    }
    editionLinks?.querySelectorAll('a').forEach(link=>{
      link.title = link.dataset.l03PublicOverview === 'enterprise'
        ? locale('Explore the workspace for IT teams','استعرض مساحة فرق تقنية المعلومات')
        : locale('Explore the device performance workspace','استعرض مساحة تحليل أداء جهازك');
    });
  }

  const cues = [
    [plate, [{transform:'scale(1.04) translateY(0)'},{transform:'scale(1.17) translateY(-6%)',offset:.62},
      {transform:'scale(1.12) translateY(-10%)',opacity:.29}]],
    [grid, [{transform:'translateY(10%)',opacity:.16},{transform:'translateY(-8%)',opacity:.65}]],
    [intro, [{transform:'translateY(0)',opacity:1},{transform:'translateY(-13vh)',opacity:.15,offset:.52},
      {transform:'translateY(-20vh)',opacity:0}]],
    [product, [{transform:'perspective(1200px) translateY(4vh) scale(.82) rotateX(12deg)'},
      {transform:'perspective(1200px) translateY(-17vh) scale(.95) rotateX(5deg)',offset:.48},
      {transform:'perspective(1200px) translateY(-47vh) scale(1) rotateX(0deg)'}]],
    [chapter, [{transform:'translateY(44px)',opacity:0},{transform:'translateY(30px)',opacity:0,offset:.51},
      {transform:'translateY(0)',opacity:1}]],
    [progress, [{transform:'scaleX(.08)'},{transform:'scaleX(1)'}]],
  ];

  function paint() {
    frame = 0;
    if (!timeline.length) return;
    const bounds = sequence.getBoundingClientRect();
    const span = Math.max(1,bounds.height-stage.clientHeight);
    const point = clamp(-bounds.top/span);
    for (const animation of timeline) animation.currentTime = point * 1000;
    stage.classList.toggle('cinema-revealed',point > .56);
  }

  function schedule() {
    if (timeline.length && !frame) frame = requestAnimationFrame(paint);
  }

  function sync() {
    const active = enabled();
    body.classList.toggle('cinema-motion-enabled',active);
    hero.querySelectorAll('a:is([href="#product"],[href="#product-reveal"])').forEach(link=>{
      link.href=active?'#product-reveal':'#product';
    });
    if (!active) for (const animation of transitions) animation.cancel();
    if (!active || body.classList.contains('workspace-open')) {
      for (const animation of timeline) animation.cancel();
      timeline = [];
      stage.classList.remove('cinema-revealed');
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    } else if (!timeline.length) {
      timeline = cues.map(([element,keyframes]) => {
        const animation = element.animate(keyframes,{duration:1000,fill:'both'});
        animation.pause();
        return animation;
      });
      paint();
    }
  }

  function animate(element, keyframes, duration=330) {
    if (!enabled() || !element) return;
    const animation = element.animate(keyframes,{duration,easing:'cubic-bezier(.19,.76,.24,1)'});
    transitions.add(animation);
    animation.finished.then(()=>transitions.delete(animation),()=>transitions.delete(animation));
  }

  function morph(element, before, after, duration) {
    if (!before || !after?.width || !after.height) return;
    animate(element,[{transformOrigin:'top left',transform:`translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width},${before.height/after.height})`},
      {transformOrigin:'top left',transform:'none'}],duration);
  }

  function inspect(chart, state) {
    const rows = state.rows.slice(-state.period);
    if (rows.length < 2) return;
    const inspector = make('div','cinema-inspector');
    const label = make('label','cinema-range-label',locale('Inspect a reading','استعرض قراءة'));
    const scrub = make('input','cinema-scrub');
    const output = make('output','cinema-reading');
    const facts = make('dl','cinema-sample-values');
    const cursor = chart.querySelector('#cursor');
    scrub.type='range';
    scrub.id='cinema-reading-index';
    scrub.min='0';
    scrub.max=String(rows.length-1);
    scrub.value=scrub.max;
    label.htmlFor=scrub.id;
    output.htmlFor=scrub.id;
    output.setAttribute('dir','ltr');
    inspector.append(label,scrub,output,facts);
    const plot = make('div','cinema-plot');
    chart.before(plot);
    plot.append(chart,inspector);
    function select() {
      const i = Number(scrub.value);
      const row = rows[i];
      const x = 37 + i*420/(rows.length-1);
      cursor.setAttribute('x1',x);
      cursor.setAttribute('x2',x);
      cursor.setAttribute('visibility','visible');
      const time = new Date(row.timestamp).toISOString().slice(11,16);
      const keys = ['cpu','gpu','ram'];
      const values = keys.map(key=>Number.isFinite(row[key])?`${row[key]}%`:'—');
      output.textContent = `${time} UTC`;
      facts.replaceChildren(...keys.flatMap((key,index)=>[make('dt','',key.toUpperCase()),make('dd','',values[index])]));
      scrub.setAttribute('aria-valuetext',[output.textContent,...keys.map((key,index)=>`${key.toUpperCase()} ${values[index]}`)].join(' · '));
    }
    scrub.addEventListener('input',select);
    select();
  }

  document.addEventListener('bba:cockpit-render',({detail})=>{
    const previous = visual;
    visual = detail;
    content.dataset.cinemaView = detail.view;
    sync();
    const selected = sidebar.querySelector('button.selected');
    sidebar.querySelectorAll('button[data-view]').forEach(button=>{
      if (button===selected) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    if (selected) selected.prepend(indicator);
    const chart = content.querySelector('.chart');
    if (chart) inspect(chart,detail);
    if (!snapshot) return;
    const before = snapshot;
    snapshot = null;
    requestAnimationFrame(()=>{
      if (detail.workspace !== previous.workspace) {
        const next = product.getBoundingClientRect();
        if (detail.workspace) {
          morph(product,before.product,next,560);
          selected?.focus({preventScroll:true});
        } else {
          dock.querySelector('#openApp')?.focus({preventScroll:true});
          if (entranceAt) window.scrollTo(0,entranceAt);
          schedule();
        }
        return;
      }
      if (before.control.dataset.view || before.control.dataset.mode) {
        morph(indicator,before.indicator,indicator.getBoundingClientRect(),320);
        morph(content.querySelector('.dashheader h2'),before.heading,content.querySelector('.dashheader h2')?.getBoundingClientRect(),340);
        animate(content.querySelector('.dashheader + *'),[{clipPath:'inset(0 0 34% 0)'},{clipPath:'inset(0 0 0 0)'}]);
        if (before.sidebar) selected?.focus({preventScroll:true});
      } else if (before.control.dataset.period) {
        animate(content.querySelector('.chart svg'),[{clipPath:'inset(0 22% 0 0)'},{clipPath:'inset(0 0 0 0)'}],300);
        content.querySelector(`[data-period="${detail.period}"]`)?.focus({preventScroll:true});
      }
    });
  });

  document.addEventListener('click',(event)=>{
    const action = event.target.closest('button');
    if (!action?.matches('#openApp,#openApp2,#back,[data-view],[data-period],[data-mode]')) return;
    if (action.id === 'openApp' || action.id === 'openApp2') entranceAt = window.scrollY;
    snapshot = {
      product:product.getBoundingClientRect(),indicator:indicator.isConnected?indicator.getBoundingClientRect():null,
      heading:content.querySelector('.dashheader h2')?.getBoundingClientRect(),sidebar:sidebar.contains(action),control:action,
    };
  },true);

  start.addEventListener('click',()=>document.getElementById('openApp').click());
  document.addEventListener('click',(event)=>{
    const trigger = event.target.closest('button[data-cinema-workspace],#sakerExplore');
    if (!trigger) return;
    event.stopImmediatePropagation();
    const view = trigger.dataset.cinemaWorkspace || 'SAKER AI';
    if (!body.classList.contains('workspace-open')) document.getElementById('openApp').click();
    [...sidebar.querySelectorAll('[data-view]')].find(button=>button.dataset.view===view)?.click();
  },true);
  new MutationObserver(language).observe(root,{attributes:true,attributeFilter:['lang']});
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('bba:benchmark-state',({detail})=>{
    if (detail === true) paused.add('benchmark');
    else paused.delete('benchmark');
    sync();
  });
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  language();
  sync();
})();
