const params = new URLSearchParams(location.search);
const views = ['flight', 'story', 'console', 'notebook', 'enterprise'];
const requested = params.get('view');
const view = views.includes(requested) ? requested : 'flight';
const ar = params.get('lang') === 'ar';
const locale = ar ? 'ar' : 'en';
const t = (arabic, english) => ar ? arabic : english;
const link = (to, lang = locale) => './?view=' + to + '&amp;lang=' + lang;
const logo = '../../BBA_V25_Deploy/web/saker-official.jpg';
const names = {
  flight: t('قمرة الطيران', 'Flight deck'),
  story: t('قصة الحادثة', 'Incident story'),
  console: t('مركز التسجيل', 'Recorder console'),
  notebook: t('دفتر الحوادث', 'Incident notebook'),
  enterprise: 'Enterprise',
};
const phase = [
  { name: t('قبل الارتفاع', 'Before the spike'), time: '12:04:09', cpu: 34, ram: 51, body: t('القراءات مستقرة في بداية العينة.', 'Readings are steady at the start of the sample.') },
  { name: t('وقت الارتفاع', 'During the spike'), time: '12:04:31', cpu: 97, ram: 68, body: t('ارتفع CPU في هذا المثال. راجع تزامن النشاط قبل استنتاج السبب.', 'CPU rises in this sample. Review activity alongside the spike before drawing a conclusion.') },
  { name: t('بعد الارتفاع', 'After the spike'), time: '12:05:00', cpu: 43, ram: 56, body: t('تراجع الاستهلاك واقترب من بداية العينة.', 'Utilization falls toward the beginning of the sample.') },
];
document.documentElement.lang = locale;
document.documentElement.dir = ar ? 'rtl' : 'ltr';
document.body.dataset.view = view;

const simulated = t('عينة اصطناعية', 'Synthetic sample');
const preview = t('تصوّر للمراجعة', 'Design for review');
const roleNote = t('البيانات والصلاحيات في هذي الشاشة للتوضيح فقط.', 'The displayed data and roles are illustrative.');
const skip = `<a class="skip" href="#main">${t('انتقل للمحتوى', 'Skip to content')}</a>`;
const brand = `<a class="brand" href="${link('flight')}" aria-label="PC Black Box AI"><b dir="ltr">BB<i>A</i></b><span dir="ltr">PC BLACK BOX AI</span></a>`;
const language = `<a class="locale" href="${link(view, ar ? 'en' : 'ar')}" lang="${ar ? 'en' : 'ar'}">${t('English', 'العربية')}</a>`;
const themeToggle = `<button class="theme-toggle" type="button" aria-pressed="${['story', 'notebook'].includes(view)}">${t('المظهر الفاتح', 'Light appearance')}</button>`;
const nav = `<nav class="directions" aria-label="${t('خيارات المعاينة', 'Preview directions')}">${views.map(key =>
  `<a href="${link(key)}"${key === view ? ' aria-current="page"' : ''}>${names[key]}</a>`).join('')}${themeToggle}</nav>`;

function frameHeader(label, compact = false) {
  return `<div class="frame-header"><div class="app-title"><img src="${logo}" alt="" width="28" height="28"><strong dir="ltr">BBA Windows</strong><span>${label}</span></div>
    <span class="${compact ? 'mini-badge' : 'frame-badge'}">${simulated}</span><span aria-hidden="true" class="window-ornament">−　□　×</span></div>`;
}

function plot(theme = 'night') {
  return `<div class="plot" dir="ltr"><div class="axis" aria-hidden="true"><span>100</span><span>50</span><span>0%</span></div>
    <canvas data-plot="${theme}" role="img" aria-label="${t('منحنى اصطناعي لارتفاع CPU وRAM في منتصف العينة.', 'Synthetic CPU and RAM rise near the middle of the sample.')}"></canvas>
    <div class="ticks" aria-hidden="true"><span>12:04:00</span><span>12:04:30</span><span>12:05:00</span></div></div>`;
}

function smallWindow(theme) {
  return `<section class="mock ${theme}" aria-label="${t('تصوّر بنافذة Windows', 'Windows window mockup')}">
    ${frameHeader(t('وضع محلي', 'Local mode'), true)}
    <div class="mock-body"><div class="mock-side"><span>SAKER</span><b>${t('مسجل الحوادث', 'Incident recorder')}</b><p>${t('الجهاز التجريبي', 'Demo device')}</p></div>
    <div class="mock-main"><header><p>${t('الحادثة المعروضة', 'Incident in view')}</p><strong>${t('ارتفاع CPU، الدقيقة الأخيرة', 'CPU spike, last minute')}</strong></header>
    ${plot(theme)}<div class="mock-caption"><span>CPU</span><strong dir="ltr">97%</strong><span>${t('ذروة العينة', 'Sample peak')}</span></div></div></div></section>`;
}

function chronicle() {
  return `<section class="chronicle" id="evidence"><header><p class="eyebrow">${simulated}</p><h2>${t('اقرأ الحادثة من بدايتها', 'Read the whole incident')}</h2></header>
    <ol>${phase.map(event => `<li><time dir="ltr">${event.time}</time><h3>${event.name}</h3><p>${event.body}</p></li>`).join('')}</ol></section>`;
}

function method() {
  return `<section class="method"><div><p class="eyebrow">BBA BENCHMARK</p><h2>${t('كل نتيجة لها طريقة', 'Every result needs a method')}</h2>
    <p>${t('الموقع يقيس ضمن قدرات المتصفح. تطبيق Windows يقيس بأحمال أصلية مستقلة. ما ظهر أي قياس في المعاينة.', 'The website measures within browser limits. Windows uses separate native workloads. This preview contains no benchmark result.')}</p></div>
    <ol><li><b>${t('اختيار الحمل', 'Select workload')}</b><span>CPU · RAM · GPU</span></li><li><b>${t('تكرار مضبوط وإلغاء', 'Bounded runs & cancel')}</b><span>${t('منهج ومدّة معلنان', 'Published method and duration')}</span></li><li><b>${t('عرض القياس بعد اكتماله', 'Report after completion')}</b><span>${t('بدون نتائج تقديرية', 'No estimated scores')}</span></li></ol></section>`;
}

const assessment = [
  [t('الألعاب', 'Gaming'), t('GPU وVRAM وتوقيت الإطارات بإعدادات ودقة معلنة.', 'GPU, VRAM and frame timings at a stated resolution and preset.')],
  [t('التصميم', 'Graphic design'), t('RAM وسرعة فتح مشروع مرجعي وحجم الملفات.', 'RAM and the time to open a reference project at a known size.')],
  [t('المونتاج', 'Video editing'), t('الترميز المدعوم واختبار تصدير ثابت.', 'Codec support and a fixed export workload.')],
  [t('التصيير ثلاثي الأبعاد', '3D rendering'), t('زمن تصيير مشهد ثابت وذروة VRAM.', 'Render time and peak VRAM for a fixed scene.')],
  [t('تطوير البرمجيات', 'Software development'), t('زمن بناء نظيف واستهلاك الذاكرة والتخزين.', 'Clean build time, memory pressure and storage usage.')],
  [t('نماذج AI المحلية', 'Local AI models'), t('متطلبات الذاكرة الفعلية للنموذج وإعداداته ومعدل المعالجة بعد القياس.', 'Model memory requirements, configuration and measured throughput.')],
  [t('الأحمال الثقيلة', 'Heavy workloads'), t('استقرار حمل مقاس مع حدود الحرارة والذاكرة ومدة العمل.', 'Stability under a measured, bounded run with thermal and memory limits.')],
];

function showcase() {
  return `<section class="showcase" id="showcase"><header><p class="eyebrow">${preview}</p><h2>${t('من القراءة إلى التقييم', 'From readings to an assessment')}</h2>
    <p>${t('اختر استخدامك وشوف وش نقيس قبل ما نعطي توصية.', 'Choose a workload and see what would be measured before making a recommendation.')}</p></header>
    <div class="showcase-layout"><section class="assessment"><h3>${t('منهج تقييم الجهاز', 'Device assessment method')}</h3>
      <div class="assessment-options" role="group" aria-label="${t('أنواع الاستخدام', 'Workload types')}">${assessment.map(([name], i) => `<button type="button" data-assessment="${i}" aria-pressed="${i === 0}">${name}</button>`).join('')}</div>
      <p data-assessment-note aria-live="polite">${assessment[0][1]}</p>
      <p>${t('القوة والقيود والترقية المناسبة تظهر بعد قراءة الدعم والقياس. حالة المعاينة: غير مقاس.', 'Strengths, limits and upgrades depend on supported readings and measured evidence. Preview status: no measurement.')}</p>
    </section><section class="saker-evidence"><div><img src="${logo}" alt="" width="40" height="40"><h3 dir="ltr">SAKER AI — الحُرّ</h3></div>
      <dl><div><dt>${t('الدليل', 'Evidence')}</dt><dd>${t('في العينة الاصطناعية ارتفع CPU من 34٪ إلى 97٪.', 'In the synthetic sample, CPU rose from 34% to 97%.')}</dd></div>
      <div><dt>${t('المحتمل', 'Hypothesis')}</dt><dd>${t('قد يكون فيه عبء متزامن. تحديد العملية يحتاج رصد محلي.', 'A concurrent workload is possible. Attribution would require local observations.')}</dd></div>
      <div><dt>${t('السبب المثبت', 'Confirmed cause')}</dt><dd>${t('ما فيه دليل كافٍ في العينة.', 'The sample provides insufficient evidence.')}</dd></div></dl>
      <a href="${link('console')}">${t('راجع خط الحادثة', 'Review the timeline')}</a>
    </section></div></section>`;
}

function landing() {
  const dark = view === 'flight';
  return `<header class="web-head">${brand}<div>${language}<a class="small-cta" href="${link(dark ? 'console' : 'notebook')}">${t('معاينة Windows', 'Windows concept')}</a></div></header>
    <main id="main"><section class="hero ${dark ? 'flight' : 'story'}"><div class="hero-text">
      <p class="eyebrow">${dark ? t('مسجّل رحلة جهازك', 'Your PC flight recorder') : t('من سجلّ جهازك', 'From your device record')}</p>
      <h1>${dark ? t('وقت الارتفاع،<br>الدليل عندك.', 'When it spikes,<br>keep the evidence.') : t('كل ارتفاع<br>له قصة.', 'Every spike<br>has a story.')}</h1>
      <p>${t('BBA يصمم لك رحلة من لحظة تغيّر الأداء إلى مراجعة الأدلة، على Windows 11. القياسات الظاهرة أمثلة.', 'Follow a change in PC performance from the first spike to the evidence review. Designed for Windows 11. All readings shown are examples.')}</p>
      <div class="hero-action"><a class="cta" href="#evidence">${t('استعرض الحادثة', 'Explore the incident')}</a><span>Security First. Privacy Always.</span></div>
    </div><div class="hero-art">${smallWindow(dark ? 'night' : 'paper')}<p class="mock-note">${t('تصوّر مستقل لنافذة Windows 11', 'Independent Windows 11 window concept')}</p></div></section>
    ${chronicle()}${showcase()}${method()}
    <section class="release"><div><h2>${t('BBA على Windows', 'BBA for Windows')}</h2><p>${t('رابط التحميل يظهر بعد اعتماد حزمة Windows 11 x64 مختبرة.', 'The download appears once a tested Windows 11 x64 package is approved.')}</p><button disabled>${t('التحميل غير متاح في المعاينة', 'Download unavailable in preview')}</button></div>
    <div><h2>Enterprise Security</h2><p>${t('مساحة مستقلة للأجهزة والأدلة والتدقيق، ببيانات اصطناعية في المعاينة.', 'A separate workspace for devices, evidence and audit activity, shown with synthetic data.')}</p><a href="${link('enterprise')}">${t('استعرض مساحة المؤسسة', 'Explore Enterprise')}</a></div></section>
    <footer class="public-footer"><img src="${logo}" alt="" width="38" height="38"><strong dir="ltr">SAKER AI — الحُرّ</strong><span>${preview}</span></footer></main>`;
}

function picker() {
  return `<div class="state-tools"><label for="status">${t('حالة العرض', 'Preview state')}</label>
    <select id="status"><option value="loaded">${t('عينة جاهزة', 'Sample ready')}</option><option value="loading">${t('تحميل', 'Loading')}</option>
    <option value="empty">${t('بدون سجل', 'Empty')}</option><option value="error">${t('قراءة غير متاحة', 'Read error')}</option></select></div>`;
}

function eventChoices(stacked = false) {
  return `<div class="event-options ${stacked ? 'stacked' : ''}" role="group" aria-label="${t('مراحل الحادثة', 'Incident phases')}">
    ${phase.map((event, i) => `<button type="button" data-phase="${i}" aria-pressed="${i === 1}"><time dir="ltr">${event.time}</time><strong>${event.name}</strong></button>`).join('')}</div>`;
}

function selected() {
  return `<section class="event-data" aria-live="polite"><p class="eyebrow">${t('القراءة المحددة', 'Selected reading')}</p><h3 data-event-title>${phase[1].name}</h3>
    <dl><div><dt>CPU</dt><dd data-event-cpu dir="ltr">97%</dd></div><div><dt>RAM</dt><dd data-event-ram dir="ltr">68%</dd></div></dl>
    <p data-event-note>${phase[1].body}</p></section>`;
}

function workspace() {
  const dark = view === 'console';
  const nativeTitle = dark ? t('مركز تسجيل الحوادث', 'Recorder console') : t('دفتر الحوادث', 'Incident notebook');
  const chart = `<section class="main-trace"><header><h2>${t('خط أداء الحادثة', 'Incident trace')}</h2><p>${t('آخر دقيقة في العينة، CPU وRAM', 'Last minute of the example, CPU and RAM')}</p></header>
    ${plot(dark ? 'night' : 'paper')}<div class="legend" dir="ltr"><span>CPU</span><span>RAM</span></div></section>`;
  return `<main id="main" class="native-stage ${dark ? 'console' : 'notebook'}">
    <header class="stage-top"><div>${brand}<p>${t('تصوّر واجهة أصلية لـ Windows 11 x64', 'Native Windows 11 x64 interface concept')}</p></div>${language}</header>
    <div class="native-window ${dark ? 'night' : 'paper'}" data-window>${frameHeader(nativeTitle)}
    <div class="native-body"><header class="workspace-top"><div><p class="eyebrow">${t('تخزين محلي · بدون اتصال', 'Local storage · offline')}</p><h1>${nativeTitle}</h1><p>${t('لقطة ثابتة تعرض قبل وأثناء وبعد. ما فيه جهاز متصل.', 'A fixed before/during/after example. No device is connected.')}</p></div>${picker()}</header>
    <div data-workspace-loaded>${dark ? `<div class="console-grid">${chart}${selected()}</div><section class="replay"><h2>${t('خط الحادثة', 'Incident timeline')}</h2>${eventChoices()}</section>` :
    `<div class="notebook-grid"><aside><h2>${t('محطات الحادثة', 'Incident chapters')}</h2>${eventChoices(true)}</aside><section>${selected()}${chart}</section></div>`}</div>
    <section class="state-display" data-state-display aria-live="polite" hidden><h2></h2><p></p></section>
    <footer class="native-status"><span>SAKER AI — الحُرّ</span><span>${t('قراءة فقط، وتفسير الأدلة داخل حدود المستخدم', 'Read-only evidence within user scope')}</span></footer></div></div>
    <p class="mobile-hint">${t('هذي معاينة ويب لنافذة سطح المكتب؛ تطبيق الجوال مؤجل.', 'This web preview depicts a desktop window. A mobile app is deferred.')}</p></main>`;
}

function enterprise() {
  const assets = [
    ['E-014', t('تأخر الفحص', 'Check overdue'), t('فتح نطاق التحقيق', 'Review scope')],
    ['E-029', t('بدون اتصال', 'Offline'), t('عرض آخر فحص', 'View last check')],
    ['E-042', t('ضمن النطاق', 'In scope'), t('عرض حدث التدقيق', 'View audit event')],
  ];
  return `<main id="main" class="enterprise-stage"><header class="enterprise-head">${brand}<div><strong>Enterprise Security</strong>${language}</div></header>
    <article class="enterprise-layout"><aside><p class="eyebrow">${t('مؤسسة عرض اصطناعية', 'Synthetic demo organization')}</p><h2>${t('النطاق الحالي', 'Current scope')}</h2>
    <dl><dt>${t('الدور المعروض', 'Displayed role')}</dt><dd>Analyst</dd><dt>${t('الوصول', 'Access')}</dt><dd>${t('الأدلة والتدقيق للقراءة', 'Evidence and audit · read only')}</dd></dl>
    <a href="#audit">${t('سجل التدقيق', 'Audit trail')}</a></aside>
    <div class="enterprise-content"><p class="eyebrow">${simulated}</p><h1>${t('حالة الأجهزة المؤسسية', 'Endpoint posture')}</h1><p>${roleNote}</p>
    <section class="endpoint"><h2>${t('الأجهزة في النطاق', 'Endpoints in scope')}</h2><ul>${assets.map(([id, state, action]) => `<li><b dir="ltr">${id}</b><span>${state}</span><a href="#audit">${action}</a></li>`).join('')}</ul></section>
    <section id="audit" class="audit"><div><h2>${t('آخر أنشطة التدقيق', 'Recent audit activity')}</h2><p>${t('فتح Analyst أدلة الجهاز الاصطناعي E-014 للقراءة.', 'Analyst opened evidence for synthetic endpoint E-014.')}</p></div>
    <div><img src="${logo}" alt="" width="38" height="38"><h2>SAKER AI</h2><p>${t('يعرض أدلة النطاق المصرّح بها في التصميم. ما فيه Endpoint متصل.', 'Displays role-scoped evidence in this design. No endpoint is connected.')}</p></div></section></div></article></main>`;
}

const render = view === 'enterprise' ? enterprise : ['flight', 'story'].includes(view) ? landing : workspace;
// All rendered strings and view names originate from static, closed sets in this file.
document.querySelector('#preview').innerHTML = skip + nav + render();

const theme = document.querySelector('.theme-toggle');
const setTheme = light => {
  document.body.dataset.appearance = light ? 'light' : 'dark';
  theme.setAttribute('aria-pressed', String(light));
};
setTheme(theme.getAttribute('aria-pressed') === 'true');
theme.addEventListener('click', () => {
  setTheme(theme.getAttribute('aria-pressed') !== 'true');
  canvasList.forEach(redraw);
});
for (const button of document.querySelectorAll('[data-assessment]')) {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-assessment]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelector('[data-assessment-note]').textContent = assessment[Number(button.dataset.assessment)][1];
  });
}

const canvasList = [...document.querySelectorAll('canvas[data-plot]')];
let selectedPhase = 1;
const traces = [[31, 38, 37, 43, 48, 64, 97, 83, 57, 60, 42, 43], [45, 49, 47, 54, 57, 61, 68, 69, 62, 59, 53, 56]];
function redraw(canvas) {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(r.width * scale);
  canvas.height = Math.round(r.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const style = getComputedStyle(canvas);
  const paper = style.getPropertyValue('--window-ink').trim().startsWith('#1');
  ctx.fillStyle = paper ? '#21453518' : '#b6e6681b';
  const widths = [0.25, 0.26, 0.23];
  ctx.fillRect(r.width * [0.01, 0.37, 0.76][selectedPhase], 0, r.width * widths[selectedPhase], r.height);
  ctx.strokeStyle = paper ? '#aeb7a5' : '#3c5148';
  for (const fraction of [0.01, 0.25, 0.5, 0.75, 0.99]) {
    const y = r.height * fraction;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(r.width, y); ctx.stroke();
  }
  ctx.lineWidth = 2.4;
  traces.forEach((trace, i) => {
    ctx.strokeStyle = style.getPropertyValue(i === 0 ? '--plot-one' : '--plot-two').trim();
    ctx.beginPath();
    trace.forEach((value, index) => {
      const x = r.width * index / (trace.length - 1), y = r.height * (1 - value / 100);
      if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
}
const observer = new ResizeObserver(entries => entries.forEach(e => redraw(e.target)));
canvasList.forEach(canvas => observer.observe(canvas));

for (const button of document.querySelectorAll('[data-phase]')) {
  button.addEventListener('click', () => {
    selectedPhase = Number(button.dataset.phase);
    const event = phase[selectedPhase];
    document.querySelectorAll('[data-phase]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelector('[data-event-title]').textContent = event.name;
    document.querySelector('[data-event-cpu]').textContent = event.cpu + '%';
    document.querySelector('[data-event-ram]').textContent = event.ram + '%';
    document.querySelector('[data-event-note]').textContent = event.body;
    canvasList.forEach(redraw);
  });
}

document.querySelector('#status')?.addEventListener('change', ({ target }) => {
  const states = {
    loading: [t('جاري تجهيز عينة محلية', 'Loading a local sample'), t('تظهر الأدلة عند اكتمال قراءة السجل.', 'Evidence appears when the local read finishes.')],
    empty: [t('ما فيه حادثة محفوظة', 'No incident saved'), t('ابدأ تسجيلًا محليًا من شاشة الجهاز بعد التنفيذ.', 'Start a local recording from the device screen once implemented.')],
    error: [t('العينة غير قابلة للقراءة', 'Sample could not be read'), t('راجع صلاحية الملف وأعد المحاولة من سجلّ الجهاز.', 'Check file access and retry from the device log.')],
  };
  const selected = states[target.value];
  const display = document.querySelector('[data-state-display]');
  document.querySelector('[data-workspace-loaded]').hidden = Boolean(selected);
  display.hidden = !selected;
  if (selected) {
    display.querySelector('h2').textContent = selected[0];
    display.querySelector('p').textContent = selected[1];
  }
});
