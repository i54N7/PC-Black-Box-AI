(() => {
  const root = document.querySelector('#main');
  const founder = t('مؤيد احمد المحمادي', 'Moayad Ahmed Almihmadi');
  const credit = t('المؤسس ومطوّر المشروع', 'Founder and developer');
  const chapters = [
    [t('الصندوق الأسود', 'The black box'), t('سجّل لحظة تغيّر الأداء', 'Capture the moment performance changes'),
      t('V23.4 يسجّل المحاكاة ويعرض الحوادث. تطبيق Windows المخطط يجمع محليًا CPU وRAM وGPU حسب الدعم.', 'V23.4 records and replays simulations. The planned Windows app records supported CPU, RAM and GPU readings locally.'),
      t('محاكاة مختبرة في الويب · القياس المحلي قيد التطوير', 'Tested web simulation · local measurement planned')],
    [t('قبل وأثناء وبعد', 'Before, during and after'), t('ارجع للحظة الارتفاع', 'Replay the spike'),
      t('راجع خط الحادثة ثم قياسات العمليات المرتبطة زمنيًا بالارتفاع. تحليل العمليات يحتاج محرك Windows محليًا بموافقتك.', 'Review the incident timeline and process readings around the spike. Actual process measurements require an opt-in local Windows engine.'),
      t('إعادة عرض المحاكاة متاحة · رصد العمليات قيد التطوير', 'Simulated replay available · process monitoring planned')],
    [t('قدرات الجهاز', 'Device capabilities'), t('قياس واضح لكل استخدام', 'Measurements that fit the workload'),
      t('تقييم الألعاب والتصميم والمونتاج والأحمال الثقيلة يوضح البيانات الناقصة. اختبار المتصفح والاختبار الأصلي لكل منهما منهج مستقل.', 'Gaming, design, editing and heavy-workload assessments identify missing evidence. Browser and native benchmarks use separate methods.'),
      t('الاختبارات والتقييم المحلي قيد التطوير', 'Benchmarks and local assessment planned')],
    [t('الأدلة والخصوصية', 'Evidence and privacy'), t('خلّ الأدلة تقود التحليل', 'Start with the evidence'),
      t('الحُرّ يفرّق بين الملاحظة والسبب المحتمل. مساحة Enterprise مستقلة ببيانات اصطناعية حتى اختبار الصلاحيات والعزل.', 'SAKER distinguishes observations from possible causes. Enterprise uses synthetic data until authorization and isolation are tested.'),
      t('تحليل المحاكاة متاح · Enterprise نموذج تصميم', 'Simulation analysis available · Enterprise design prototype')],
  ];
  function about() {
    return `<section class="motion-about" id="about-bba"><h2>${t('عن مشروع BBA', 'About BBA')}</h2>
      <p>${t('اخترنا F‑15SA رمزًا بصريًا لسرعة الاستجابة والدقة والجاهزية. المعاينة ما تمثل ارتباطًا أو رعاية رسمية.', 'The F‑15SA is a visual reference to responsiveness, precision and readiness. No official affiliation or endorsement is implied.')}</p>
      <p><strong>${founder}</strong> · ${credit}</p></section>`;
  }
  if (view === 'console' || view === 'notebook') {
    root.querySelector('.native-status').insertAdjacentHTML('beforeend',
      `<details class="native-about"><summary>${t('عن التطبيق', 'About this app')}</summary><p>${founder} · ${credit}</p></details>`);
  }
  if (view === 'story') {
    document.body.dataset.appearance = 'dark';
    document.querySelector('.theme-toggle').setAttribute('aria-pressed', 'false');
    const hero = root.querySelector('.hero');
    const sequence = document.createElement('div');
    sequence.className = 'motion-sequence';
    hero.before(sequence);
    sequence.append(hero);
    hero.classList.add('motion-hero');
    hero.insertAdjacentHTML('afterbegin', '<div class="scene-plate" aria-hidden="true"></div><div class="scene-light" aria-hidden="true"></div>');
    const art = hero.querySelector('.hero-art');
    art.insertAdjacentHTML('afterbegin', `<figure class="airframe"><div class="airframe-viewport"><picture>
      <source media="(max-width: 680px)" srcset="f15sa-compact.webp">
      <img class="airframe-image" src="f15sa-wide.webp" width="3840" height="2564" fetchpriority="high" decoding="async" alt="${t('لقطة جوية لطائرة F‑15SA سعودية تظهر جانبها وذيليها.', 'Air-to-air photograph of a Saudi F-15SA showing its side and twin tails.')}">
      </picture></div><figcaption><span>F‑15SA</span><a href="#airframe-credit">${t('مصدر الصورة', 'Photo credit')}</a></figcaption></figure>`);
    hero.querySelector('.hero-text .eyebrow').textContent = 'PC Black Box AI · SAKER AI — الحُرّ';
    hero.querySelector('.hero-action').insertAdjacentHTML('beforeend',
      `<button class="motion-toggle" type="button" aria-pressed="false">${t('إيقاف المؤثرات', 'Pause motion')}</button>`);
    hero.querySelector('.hero-action a').setAttribute('href', '#product-story');
    hero.insertAdjacentHTML('beforeend', `<aside class="scene-title" aria-live="off"><span id="scene-label">${chapters[0][0]}</span><strong id="scene-heading">${chapters[0][1]}</strong></aside>`);
    sequence.insertAdjacentHTML('beforeend', `<div class="motion-chapters" id="product-story">${chapters.map(([name,title,desc,status],i)=>
      `<section class="motion-chapter" data-chapter="${i}"><div><p class="eyebrow">${name}</p><h2>${title}</h2><p>${desc}</p><p class="delivery-label">${status}</p></div></section>`).join('')}</div>`);
    root.querySelector('.release').insertAdjacentHTML('afterend', about());
    root.querySelector('.motion-about').insertAdjacentHTML('beforeend', `<p id="airframe-credit">${t('الصورة', 'Photograph')} · Ronnie Macdonald · <a href="https://commons.wikimedia.org/wiki/File:Boeing_F-15SA_Eagle_Royal_Saudi_Air_Force_5D4_2291_(53919688252).jpg">${t('الأصل', 'Original')}</a> · <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a> · ${t('ترميز WebP وتأطير للعرض', 'WebP encoding and display framing')}</p>`);
    root.querySelector('.public-footer').insertAdjacentHTML('beforeend', `<span>${founder} · ${credit}</span>`);

    const limit = matchMedia('(prefers-reduced-motion: reduce)');
    const control = hero.querySelector('.motion-toggle');
    let paused = false, visible = false, frame = 0, current = -1, sceneTop = 0, span = 1;
    const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
    const stops = [[1.01,0,0],[1.09,-1.8,0],[1.22,2.6,-1.5],[1.24,3.4,-.5],[1.03,0,0]];
    const photo = hero.querySelector('.airframe-image');
    function measure() {
      sceneTop = sequence.getBoundingClientRect().top + window.scrollY;
      span = Math.max(1, sequence.offsetHeight - innerHeight);
    }
    function render() {
      frame = 0;
      const p = clamp((window.scrollY - sceneTop) / span, 0, 1);
      const chapterMode = p >= .27 ? 'on' : 'off';
      if (hero.dataset.chapterMode !== chapterMode) hero.dataset.chapterMode = chapterMode;
      const pos = p * 4, index = Math.min(3, Math.floor(pos)), offset = pos - index;
      if (current !== index) {
        current = index;
        hero.querySelector('#scene-label').textContent = chapters[index][0];
        hero.querySelector('#scene-heading').textContent = chapters[index][1];
        hero.dataset.scene = String(index);
        selectedPhase = Math.min(2, index);
        const gauge = hero.querySelector('.mock-caption');
        gauge.querySelector('strong').textContent = phase[selectedPhase].cpu + '%';
        gauge.lastElementChild.textContent = t('قراءة في عينة محاكاة', 'Reading from a simulated sample');
        const chart = hero.querySelector('canvas');
        redraw(chart);
        if (!paused && !limit.matches) {
          chart.getAnimations().forEach(animation => animation.cancel());
          chart.animate([{opacity:.65, transform:'translateY(3px)'},{opacity:1, transform:'translateY(0)'}],
            {duration:180,easing:'ease-out'});
        }
      }
      if (paused || limit.matches || !visible || document.hidden) return;
      const ease = offset * offset * (3 - 2 * offset);
      const [scale, x, y] = stops[index].map((a,i) => a + (stops[index+1][i]-a)*ease);
      hero.querySelector('.scene-plate').style.transform = `translate3d(${x*.4}%,${y*.35}%,0)`;
      photo.style.transform = `translate3d(${x}%,${y}%,0) scale(${scale})`;
    }
    function request() {
      if (visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
    }
    function sync() {
      const active = visible && !document.hidden && !paused && !limit.matches;
      hero.dataset.motion = active ? 'on' : 'off';
      if (!active && frame) { cancelAnimationFrame(frame); frame = 0; }
      if (active) request();
    }
    control.addEventListener('click', () => {
      paused = !paused;
      control.setAttribute('aria-pressed', String(paused));
      control.textContent = paused ? t('تشغيل المؤثرات', 'Resume motion') : t('إيقاف المؤثرات', 'Pause motion');
      sync();
    });
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(sequence);
    limit.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', () => { measure(); request(); }, { passive: true });
    measure();
    sync();
  }

  if (view === 'enterprise') {
    const endpoints = [
      { id:'E-014', state:'review', label:t('تأخر فحص الحالة', 'Posture check overdue'), time:'12:04', evidence:t('موعد الفحص مرّ بدون نتيجة جديدة. راجع آخر تقرير قبل تصنيف الخطر.', 'The scheduled check passed without a new result. Review the last report before assigning risk.') },
      { id:'E-029', state:'offline', label:t('غير متصل', 'Offline'), time:'11:51', evidence:t('آخر اتصال ظاهر في العينة 11:51. سبب الانقطاع غير معروف.', 'The synthetic last contact was 11:51. Cause of the disconnect is unknown.') },
      { id:'E-042', state:'seen', label:t('آخر فحص مكتمل', 'Latest check complete'), time:'12:09', evidence:t('الفحص الأخير اكتمل في العينة. ما نقدر نستنتج خلو الجهاز من المخاطر.', 'The latest sample check completed. This does not establish absence of risk.') },
    ];
    const content = root.querySelector('.enterprise-content');
    content.querySelector('.endpoint').outerHTML = `<div class="posture"><p><b>3</b>${t('أجهزة اصطناعية', 'Synthetic endpoints')}</p><p><b>1</b>${t('فحص يحتاج مراجعة', 'Check needs review')}</p><p><b>1</b>${t('جهاز غير متصل', 'Endpoint offline')}</p></div>
      <section class="endpoint"><header><h2>${t('أجهزة المؤسسة', 'Organization endpoints')}</h2><label>${t('الحالة', 'Status')} <select id="endpoint-filter"><option value="all">${t('الكل', 'All')}</option><option value="review">${t('يحتاج مراجعة', 'Review')}</option><option value="offline">${t('غير متصل', 'Offline')}</option><option value="seen">${t('الفحص مكتمل', 'Check complete')}</option></select></label></header>
      <div class="posture-detail"><ul></ul><section class="endpoint-evidence" aria-live="polite"></section></div></section>`;
    const pane = root.querySelector('.endpoint-evidence');
    const list = root.querySelector('.endpoint ul');
    function choose(row) {
      pane.innerHTML = `<p class="eyebrow">${simulated} · SAKER AI</p><h3 dir="ltr">${row.id}</h3><strong>${row.label}</strong><p>${row.evidence}</p><p><time dir="ltr">${row.time}</time> · ${t('حدث في نموذج العرض', 'Illustrative timeline event')}</p>`;
      list.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.endpoint === row.id)));
    }
    function filter(state) {
      const rows = endpoints.filter(row => state === 'all' || row.state === state);
      list.innerHTML = rows.map(row => `<li><button data-endpoint="${row.id}" type="button"><b dir="ltr">${row.id}</b><span>${row.label}</span></button></li>`).join('');
      list.querySelectorAll('button').forEach((button,i) => button.addEventListener('click', () => choose(rows[i])));
      choose(rows[0]);
    }
    root.querySelector('#endpoint-filter').addEventListener('change', ({target}) => filter(target.value));
    root.querySelector('#audit').insertAdjacentHTML('beforebegin', `<section class="incident-log"><h2>${t('سجل الحوادث', 'Incident log')}</h2><p><time dir="ltr">12:04</time> · E-014 · ${t('تأخر فحص الحالة، بانتظار مراجعة الأدلة.', 'Posture check overdue, awaiting evidence review.')}</p></section>`);
    filter('all');
  }
})();
