const query = new URLSearchParams(window.location.search);
const ar = query.get('lang') === 'ar';
const other = ar ? 'en' : 'ar';
const t = (arabic, english) => ar ? arabic : english;
const productViews = ['landing', 'personal', 'benchmark', 'process'];
const requested = query.get('view');
const enterprise = document.body.dataset.space === 'enterprise';
const current = enterprise ? 'enterprise' : productViews.includes(requested) ? requested : 'landing';
const artwork = '../../BBA_V25_Deploy/web/saker-official.jpg';
document.documentElement.lang = ar ? 'ar' : 'en';
document.documentElement.dir = ar ? 'rtl' : 'ltr';

const titles = {
  landing: t('الصفحة العامة', 'BBA Home'),
  personal: 'BBA Personal',
  benchmark: 'BBA Benchmark',
  process: 'Process Intelligence',
  enterprise: 'Enterprise Security',
};

function page(view, language = ar ? 'ar' : 'en') {
  if (view === 'enterprise') return 'enterprise.html?lang=' + language;
  return 'index.html?view=' + view + '&lang=' + language;
}

function navLink(view, label = titles[view]) {
  const active = view === current ? ' aria-current="page"' : '';
  return '<a href="' + page(view) + '"' + active + '>' + label + '</a>';
}

function brand() {
  return '<a class="brand" href="' + page('landing') + '" aria-label="PC Black Box AI">' +
    '<span class="wordmark" dir="ltr">BB<span>A</span></span><span dir="ltr">PC BLACK BOX AI</span></a>';
}

function locale() {
  return '<a class="locale" hreflang="' + other + '" lang="' + other + '" href="' + page(current, other) +
    '">' + t('English', 'العربية') + '</a>';
}

const skip = '<a class="skip" href="#main">' + t('انتقل للمحتوى', 'Skip to content') + '</a>';
const concept = t('معاينة تصميم V24', 'V24 design concept');
const source = t('بيانات محاكاة', 'Simulated data');
const noLink = t('ما فيه جهاز متصل', 'No device connected');

function landing() {
  const areas = [
    ['personal', t('سجّل القراءات وارجع للحظة اللي تغيّر فيها الأداء.', 'Record readings and replay the moment performance changed.')],
    ['benchmark', t('اختبارات متصفح محدودة بقياس ومنهج واضح.', 'Bounded browser workloads with a visible measurement method.')],
    ['process', t('صمّمنا عرض تزامن العمليات مع الارتفاع لعميل Windows اختياري.', 'A view of process activity around a spike, planned for an optional Windows companion.')],
    ['enterprise', t('مساحة مستقلة لفرق IT المخوّلة.', 'An isolated workspace for authorized IT teams.')],
  ];
  return `${skip}<header class="public-head">
    ${brand()}<nav aria-label="${t('الصفحات العامة', 'Public navigation')}">
      <a href="#workspaces">${t('مساحات العمل', 'Workspaces')}</a>
      <a href="#privacy">${t('الخصوصية', 'Privacy')}</a>
      ${locale()}
    </nav>
  </header>
  <main id="main" class="landing-main">
    <section class="splash">
      <div class="land-copy"><p class="intent">${concept}</p>
        <h1>${t('أداء جهازك<br>في الصورة.', 'Your PC,<br>in view.')}</h1>
        <p class="lede">${t('سجّل مؤشرات الأداء. ارجع للحظة التغيّر. وشوف الأدلة مع الحُرّ.', 'Record performance. Replay the moment. See what changed with SAKER AI.')}</p>
        <div class="land-actions"><a class="primary" href="${page('personal')}">${t('استكشف مساحة Personal', 'Explore Personal')}</a>
          <span>${t('القراءات في المعاينة محاكاة', 'The preview uses simulated readings')}</span></div>
      </div>
      <div class="hero-foot"><span dir="ltr">SAKER AI — الحُرّ</span><span>Security First. Privacy Always.</span></div>
    </section>
    <section class="product-index" id="workspaces">
      <header><h2>${t('مساحات عمل BBA', 'BBA workspaces')}</h2><p>${t('تعرّف على اتجاه V24', 'Explore the V24 direction')}</p></header>
      <div class="index-grid">${areas.map(([key, description]) => `<article>
        ${navLink(key)}<p>${description}</p></article>`).join('')}</div>
    </section>
    <footer id="privacy"><p>${t('نراقب أداء جهازك، وخصوصيتك لك.', 'We monitor your device, not your life.')}</p></footer>
  </main>`;
}

function sectionTitle(title, note, right = '') {
  return '<header class="section-title"><div><h2>' + title + '</h2><p>' + note +
    '</p></div>' + right + '</header>';
}

function workspace(body) {
  const label = enterprise ? t('مساحة مؤسسية مستقلة', 'Isolated enterprise workspace') : t('المساحة الشخصية', 'Personal workspace');
  const aside = enterprise ? `<p class="sidebar-label">${t('العرض المؤسسي', 'Enterprise demo')}</p>
      <a href="#main" aria-current="page">${t('حالة الأجهزة', 'Fleet posture')}</a>
      <a href="#audit">${t('سجل التدقيق', 'Audit activity')}</a>
      <a href="#investigate">${t('الأدلة والتحقيق', 'Evidence & investigations')}</a>` :
    ['personal', 'benchmark', 'process'].map(v => navLink(v)).join('');
  const back = enterprise ? navLink('landing') : navLink('enterprise', t('المساحة المؤسسية ↗', 'Enterprise workspace ↗'));
  return `${skip}<div class="workspace ${enterprise ? 'enterprise' : 'individual'}">
    <aside class="sidebar">${brand()}<nav aria-label="${label}">${aside}</nav><div class="sidebar-back">${back}</div></aside>
    <div class="workplane"><header class="toolbar">
      <p><span>${label}</span><strong>${titles[current]}</strong></p>
      <div class="toolbar-actions"><span class="source">${concept}</span>${locale()}</div>
    </header>
    <main class="workspace-main" id="main">${body}</main></div>
  </div>`;
}

function introduction(kicker, title, note, state) {
  return `<header class="introduction"><div><p class="intent">${kicker}</p><h1>${title}</h1><p class="lede">${note}</p></div>
    <p class="state"><span></span>${state}</p></header>`;
}

function metrics(rows) {
  return '<dl class="metrics">' + rows.map(([label, value, note]) =>
    `<div><dt>${label}</dt><dd dir="ltr">${value}</dd><dd class="metric-note">${note}</dd></div>`).join('') + '</dl>';
}

function chart(kind, label) {
  return `<div class="chart-frame" dir="ltr"><div class="chart-axis" aria-hidden="true"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
    <div><canvas data-chart="${kind}" role="img" aria-label="${label}"></canvas>
    <div class="time" aria-hidden="true"><span>12:04:00</span><span>12:04:30</span><span>12:05:00</span></div></div></div>`;
}

function personal() {
  return workspace(`${introduction(t('BBA PERSONAL', 'BBA PERSONAL'), t('لوحة الأداء', 'Performance overview'),
    t('شوف كيف تغيّرت القراءات على جهاز العرض خلال دقيقة.', 'Inspect a minute of readings from the demo workstation.'), noLink)}
    <div class="status-band"><strong>${t('جهاز العرض', 'Demo workstation')}</strong><span>${source}</span><span>${t('العينة ثابتة والتسجيل متوقف', 'Static sample · recording paused')}</span></div>
    ${metrics([['CPU','62<span>%</span>',t('الذروة 97٪', '97% recorded peak')],['RAM','54<span>%</span>',t('الذروة 78٪', '78% recorded peak')],['GPU','29<span>%</span>',t('الذروة 42٪', '42% recorded peak')]])}
    <div class="work-grid"><section class="panel telemetry">
      ${sectionTitle(t('اتجاه الأداء', 'Performance trace'), t('القراءات من عينة محاكاة محددة', 'One recorded simulation sample'), '<span class="panel-unit">%</span>')}
      ${chart('personal', t('CPU يصل إلى 97 بالمئة قرب منتصف العينة، ثم ينخفض إلى 62 بالمئة.', 'CPU reaches 97 percent near the middle of the sample and ends at 62 percent.'))}
      <p class="legend" dir="ltr"><span>CPU</span><span>RAM</span><span>GPU</span></p>
    </section><section class="panel assistant">
      <div class="assistant-title"><img src="${artwork}" alt="" width="44" height="44"><div><span dir="ltr">SAKER AI — الحُرّ</span>
      <h2>${t('ملخص الأدلة', 'Evidence summary')}</h2></div></div>
      <p>${t('وصل CPU إلى 97٪ في منتصف العينة تقريبًا، ثم نزل إلى 62٪. المقارنة توضح التغيّر وقت الحادثة المحاكاة.', 'CPU reached 97% around the middle of the sample and returned to 62%. The comparison shows what changed in the simulated incident.')}</p>
      <p class="muted">${t('الارتفاع لحاله ما يكفي لتحديد السبب.', 'Utilization alone does not establish a cause.')}</p>
      <a href="#timeline">${t('الرجوع للعينة', 'Review the sample')}</a>
    </section></div>
    <section class="panel timeline" id="timeline">
      ${sectionTitle(t('خط الحادثة', 'Incident timeline'), t('اختر حدث للمراجعة في لقطة المحاكاة', 'Select an event in the simulated recording'))}
      <div class="event-row">
        <button type="button" class="event-choice" aria-pressed="true" data-event="peak"><time dir="ltr">12:04:31</time>${t('ذروة CPU', 'CPU spike')}</button>
        <button type="button" class="event-choice" aria-pressed="false" data-event="end"><time dir="ltr">12:05:00</time>${t('آخر عينة', 'Last sample')}</button>
      </div>
      <p class="event-detail muted" aria-live="polite">${t('أعلى قراءة CPU في اللقطة: 97٪.', 'Highest CPU reading in the sample: 97%.')}</p>
    </section>`);
}

const workloads = {
  cpu: ['CPU', t('عمل حسابي معلوم داخل Web Worker. التحقق يقارن checksum المتوقع بالمحسوب.', 'A bounded computation in a Web Worker. A checksum verifies that the workload completed.'), t('عمليات في الثانية', 'Operations per second')],
  memory: ['Memory', t('عمل لمس ونسخ TypedArray، بحجم معلن قبل التشغيل.', 'Touch and copy a TypedArray, with a workload size disclosed before starting.'), 'MiB/s'],
  gpu: ['GPU', t('رسم مشهد ثابت حسب توفر WebGPU. توقيت الإطار يُوسم إذا غاب توقيت GPU.', 'Render a fixed scene when WebGPU is available. Frame timing is labeled separately when GPU timings are unavailable.'), 'ms'],
};

function benchmark() {
  return workspace(`${introduction(t('القياس داخل المتصفح', 'BROWSER MEASUREMENT'), t('جهّز اختبار الأداء', 'Configure a benchmark'),
    t('اختر حمل القياس وشوف الطريقة قبل تشغيل الاختبار.', 'Choose a workload and review how it would measure performance.'), t('الاختبارات لم تُنفّذ', 'No workloads have run'))}
    <div class="work-grid benchmark-grid"><section class="panel run-panel">
      ${sectionTitle(t('حمل الاختبار', 'Workload'), t('اختيار تجريبي في التصميم فقط', 'Preview configuration only'))}
      <div class="workload-list" role="group" aria-label="${t('اختيار الحمل', 'Select workload')}">
        ${Object.keys(workloads).map((key, i) => `<button class="workload" type="button" data-workload="${key}" aria-pressed="${i === 0}">${workloads[key][0]}</button>`).join('')}
      </div>
      <div class="method" aria-live="polite"><h3 data-method-title>CPU</h3><p data-method-copy>${workloads.cpu[1]}</p>
        <p class="muted"><span>${t('وحدة القياس', 'Measurement unit')}</span> <strong data-method-unit>${workloads.cpu[2]}</strong></p></div>
      <div class="runbar"><div><label for="run">${t('لم يبدأ', 'Not started')}</label><progress id="run" max="100" value="0"></progress></div>
        <button class="primary" type="button" disabled>${t('تشغيل الاختبار', 'Start benchmark')}</button>
        <button class="secondary" type="button" disabled>${t('إلغاء', 'Cancel')}</button></div>
      <p class="muted">${t('المعاينة تعرض الخطوات فقط. حفظ أي نتيجة في المنتج يحتاج موافقتك.', 'The preview shows the steps only. Saving future results requires your consent.')}</p>
    </section>
    <section class="panel evidence-panel">
      ${sectionTitle(t('شروط القياس', 'Measurement rules'), t('يظهر التقرير بعد تشغيل مقاس', 'Results appear after a measured run'))}
      <dl class="specs"><div><dt>${t('الدعم', 'Capability')}</dt><dd>${t('غير مفحوص في المعاينة', 'Not checked in preview')}</dd></div>
        <div><dt>${t('مدة مقترحة', 'Proposed limit')}</dt><dd>${t('30 ثانية كحد أقصى', '30 seconds maximum')}</dd></div>
        <div><dt>${t('المقارنة', 'Method')}</dt><dd>${t('نسخة الطريقة، المتصفح والتشتت', 'Method version, browser and variance')}</dd></div>
      </dl>
    </section></div>
    <section class="panel empty"><h2>${t('ما فيه نتيجة إلى الآن', 'No result yet')}</h2>
      <p>${t('وقت التنفيذ، التقرير يوضح قياس المتصفح وحدود مقارنته بقياس Native.', 'A completed result will show browser measurements and their limits for native comparisons.')}</p></section>`);
}

function processView() {
  const rows = [
    [t('محاكاة الرسم', 'Render fixture'), '9%', '48%', '11%', '381 MiB'],
    [t('محاكاة فهرسة', 'Index fixture'), '3%', '14%', '5%', '168 MiB'],
    [t('محاكاة خدمة خلفية', 'Background fixture'), '4%', '6%', '4%', '92 MiB'],
  ];
  return workspace(`${introduction('PROCESS INTELLIGENCE', t('وش تزامن مع الارتفاع؟', 'What changed during the spike?'),
    t('راجع قياسات قبل الارتفاع وأثناءه وبعده في مثال محلي.', 'Review before, during and after measurements in a local example.'), t('Windows companion غير متصل', 'Windows companion disconnected'))}
    <div class="status-band"><strong>${source}</strong><span>${t('عرض خاص بالتصميم', 'Design fixture')}</span><span>${t('ما فيه جمع أو إرسال', 'No collection or upload')}</span></div>
    <div class="work-grid"><section class="panel telemetry">
      ${sectionTitle(t('نافذة الارتفاع', 'Spike window'), t('CPU وRAM في عينة واحدة', 'CPU and RAM from the same sample'))}
      ${chart('process', t('عينة محاكاة تظهر ارتفاعًا قريبًا من منتصف الدقيقة واستخدام RAM أقل.', 'Simulated CPU spike near the middle of the minute with a smaller rise in RAM.'))}
      <div class="time phases" dir="ltr"><span>${t('قبل', 'Before')}</span><span>${t('أثناء', 'During')}</span><span>${t('بعد', 'After')}</span></div>
      <p class="legend" dir="ltr"><span>CPU</span><span>RAM</span></p>
    </section><section class="panel evidence-panel">
      ${sectionTitle(t('إشارات النشاط', 'Activity evidence'), t('ملاحظات من بيانات اصطناعية', 'Observations from fictional data'))}
      <p>${t('ارتفاع محاكاة الرسم تزامن مع نافذة ارتفاع CPU. هذا يحدد وين تبدأ المراجعة، وما يكفي يثبت السبب.', 'The render fixture rises during the CPU window. That identifies a starting point for review without establishing a cause.')}</p>
      <p class="muted">${t('في المنتج، يتطلب القياس Windows companion محلي اختياري. المتصفح ما يقرأ عمليات النظام.', 'Actual measurements require an opt-in local Windows companion. The browser cannot inspect operating-system processes.')}</p>
    </section></div>
    <section class="panel timeline">
      ${sectionTitle(t('المساهمة حسب العملية', 'Process contribution'), t('أسماء العمليات أمثلة اصطناعية', 'Process labels are fictional'))}
      <div class="table-wrap"><table><thead><tr><th scope="col">${t('مثال', 'Fixture')}</th><th scope="col">${t('قبل', 'Before')}</th><th scope="col">${t('أثناء', 'During')}</th><th scope="col">${t('بعد', 'After')}</th><th scope="col">RAM</th></tr></thead>
      <tbody>${rows.map(([name, ...metrics]) => `<tr><th scope="row">${name}</th>${metrics.map(m => `<td dir="ltr">${m}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    </section>`);
}

function organization() {
  const rows = [
    ['BBA-LAB-01', t('سليم', 'Healthy'), t('آخر فحص ناجح', 'Latest check completed')],
    ['BBA-LAB-02', t('تحتاج مراجعة', 'Review needed'), t('مثال على فحص متأخر', 'Example of an overdue device check')],
    ['BBA-LAB-03', t('غير متصل', 'Offline'), t('مثال على جهاز غير متاح', 'Example of an unavailable endpoint')],
  ];
  return workspace(`${introduction('ENTERPRISE SECURITY', t('حالة الأجهزة المؤسسية', 'Fleet posture'),
    t('نموذج مستقل لمراجعة حالة الأجهزة والأدلة حسب صلاحية الدور.', 'An isolated concept for reviewing endpoint health and authorized evidence.'), t('المؤسسة والبيانات اصطناعية', 'Synthetic organization & data'))}
    <div class="status-band"><strong>${t('مؤسسة العرض فقط', 'Demo organization only')}</strong><span>${t('الدور المعروض: Analyst', 'Displayed role: Analyst')}</span><span>${t('ما فيه Endpoint متصل', 'No endpoints connected')}</span></div>
    ${metrics([[t('أجهزة المثال', 'Example devices'), '18', t('البيانات اصطناعية', 'Synthetic dataset')], [t('تحتاج مراجعة', 'Needs review'), '3', t('حالات توضيحية', 'Illustrative findings')], [t('بدون اتصال', 'Offline'), '2', t('حالات توضيحية', 'Illustrative devices')]])}
    <div class="work-grid enterprise-grid"><section class="panel">
      ${sectionTitle(t('حالة Endpoint', 'Endpoint posture'), t('عينة من أجهزة المؤسسة الاصطناعية', 'A sample of fictional organization endpoints'))}
      <div class="table-wrap"><table><thead><tr><th scope="col">${t('الجهاز', 'Endpoint')}</th><th scope="col">${t('الحالة', 'State')}</th><th scope="col">${t('الملاحظة', 'Observation')}</th></tr></thead>
       <tbody>${rows.map(([endpoint, state, note], i) => `<tr><th scope="row" dir="ltr">${endpoint}</th><td><span class="status-word status-${i}">${state}</span></td><td>${note}</td></tr>`).join('')}</tbody></table></div>
    </section><section class="panel evidence-panel" id="investigate">
      ${sectionTitle(t('مسار التحقيق', 'Investigation path'), t('أدلة حسب الدور', 'Role-scoped evidence'))}
      <p>${t('راجع حالة الفحص، وافتح خط الحادثة. يشرح الحُرّ الأدلة الظاهرة ضمن صلاحية القراءة.', 'Review the check status and open the incident timeline. SAKER would summarize visible evidence within read permissions.')}</p>
      <p class="muted">${t('المعاينة تعرض مؤشرات الأجهزة فقط. ما فيها بيانات نشاط موظفين أو تحكم عن بعد.', 'The preview shows endpoint posture only. It contains no employee activity or remote controls.')}</p>
    </section></div>
    <section class="panel timeline" id="audit">
      ${sectionTitle(t('سجل التدقيق', 'Audit activity'), t('أمثلة لأثر الوصول المصرّح به', 'Examples of recorded authorized access'))}
      <div class="audit-lines"><p><time dir="ltr">12:01</time><span>${t('فتح Analyst خط حادثة Demo 02', 'Analyst opened demo incident 02')}</span></p>
      <p><time dir="ltr">12:03</time><span>${t('راجع Auditor سجل المؤسسة', 'Auditor reviewed the organization log')}</span></p></div>
    </section>`);
}

const views = { landing, personal, benchmark, process: processView, enterprise: organization };
document.querySelector('#concept').innerHTML = views[current]();

for (const button of document.querySelectorAll('.workload')) {
  button.addEventListener('click', () => {
    for (const other of document.querySelectorAll('.workload')) other.setAttribute('aria-pressed', String(other === button));
    const [title, copy, unit] = workloads[button.dataset.workload];
    document.querySelector('[data-method-title]').textContent = title;
    document.querySelector('[data-method-copy]').textContent = copy;
    document.querySelector('[data-method-unit]').textContent = unit;
  });
}

for (const button of document.querySelectorAll('.event-choice')) {
  button.addEventListener('click', () => {
    for (const other of document.querySelectorAll('.event-choice')) other.setAttribute('aria-pressed', String(other === button));
    const end = button.dataset.event === 'end';
    document.querySelector('.event-detail').textContent = end
      ? t('قراءة CPU الأخيرة: 62٪.', 'Final CPU sample: 62%.')
      : t('أعلى قراءة CPU في اللقطة: 97٪.', 'Highest CPU reading in the sample: 97%.');
  });
}

const traces = {
  personal: [[40,46,37,45,60,66,97,88,65,71,57,62],[44,49,47,57,55,61,71,78,64,59,57,54],[25,30,28,35,32,36,42,39,34,32,30,29]],
  process: [[18,20,17,24,38,64,94,81,43,27,25,23],[34,35,38,38,40,47,56,59,50,43,41,40]],
};

function draw(canvas) {
  const size = canvas.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(size.width * scale);
  canvas.height = Math.round(size.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const { width, height } = size;
  ctx.fillStyle = '#61dacf12';
  ctx.fillRect(width * 0.45, 0, width * 0.16, height);
  ctx.strokeStyle = '#253847';
  ctx.lineWidth = 1;
  for (let row = 0; row < 5; row++) {
    const y = Math.max(1, Math.min(height - 1, height * row / 4));
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  const colors = ['#6be3d7', '#ecb675', '#9bb1ff'];
  traces[canvas.dataset.chart].forEach((values, index) => {
    ctx.strokeStyle = colors[index];
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    values.forEach((value, position) => {
      const x = width * position / (values.length - 1);
      const y = height * (1 - value / 100);
      if (position === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
}
for (const canvas of document.querySelectorAll('[data-chart]')) {
  new ResizeObserver(() => draw(canvas)).observe(canvas);
}
