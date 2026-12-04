/* Public chapters share the selected reading and track native document scrolling. */
(() => {
  'use strict';
  const story = document.getElementById('story');
  const tabs = [...story.querySelectorAll('[data-ig-step]')];
  const panels = [...story.querySelectorAll('[data-ig-panel]')];
  const primaryRange = document.getElementById('sr-range');
  const replay = document.getElementById('ig-replay-range');
  const en = {
    read:'Read', replay:'Replay', investigate:'Investigate',
    recordTitle:'Read the record.',
    recordText:'Move through the sample and see how CPU, GPU, and memory use changed during the recording.',
    next:'Continue to replay',
    replayTitle:'Return to the instant.',
    replayText:'Carry the selected moment into the workspace. Step backwards or forwards to see the readings around it.',
    openReplay:'Open selected moment', replayLabel:'Recorded instant',
  };
  const ar = {
    read:'القراءة', replay:'إعادة العرض', investigate:'الاستقصاء',
    recordTitle:'اقرأ السجل.',
    recordText:'تصفّح العيّنة وشوف كيف تغيّر استخدام المعالج والرسوم والذاكرة أثناء التسجيل.',
    next:'تابع لإعادة العرض',
    replayTitle:'ارجع للحظة المسجّلة.',
    replayText:'افتح اللحظة المختارة في مساحة العمل. تقدر ترجع أو تتقدم لمراجعة القراءات اللي حولها.',
    openReplay:'افتح اللحظة المختارة', replayLabel:'اللحظة المسجّلة',
  };
  const fleetEn = {
    read:'Survey', replay:'Inspect', recordTitle:'Survey the endpoints.',
    recordText:'Explore the labeled sample and see which endpoints are online, need review, or are offline.',
    next:'Continue to inventory', replayTitle:'Inspect the fleet.',
    replayText:'Open the actual inventory view. Organization data requires verified access and an approved integration.',
    openReplay:'Open endpoint inventory', replayLabel:'Sample endpoint',
  };
  const fleetAr = {
    read:'نظرة عامة', replay:'الجرد', recordTitle:'استعرض الأجهزة.',
    recordText:'تصفّح العيّنة المعلّمة وشوف الأجهزة المتصلة واللي تحتاج مراجعة واللي ما هي متصلة.',
    next:'تابع إلى الجرد', replayTitle:'راجع جرد الأجهزة.',
    replayText:'افتح واجهة الجرد الفعلية. بيانات المؤسسة تحتاج صلاحية موثقة وربط معتمد.',
    openReplay:'افتح جرد الأجهزة', replayLabel:'جهاز من العيّنة',
  };
  let selected = 0;
  let renderState = {};
  let chapterAnimation;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function show(index, focus = false) {
    const changed = selected !== index;
    selected = index;
    for (const [position, tab] of tabs.entries()) {
      const active = index === position;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[position].hidden = !active;
    }
    story.dataset.chapter = String(index);
    if (focus) tabs[index].focus({preventScroll:true});
    if (changed && document.body.classList.contains('sr-motion')) {
      chapterAnimation?.cancel();
      chapterAnimation = panels[index].animate([
        { transform:'translateY(12px)', clipPath:'inset(0 0 13% 0)' },
        { transform:'none', clipPath:'inset(0)' },
      ], {duration:390, easing:'cubic-bezier(.2,.8,.2,1)'});
    }
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => show(index, true));
    tab.addEventListener('keydown', event => {
      const direction = document.documentElement.dir === 'rtl' ? -1 : 1;
      const targets = {Home:0, End:tabs.length-1, ArrowLeft:index-direction, ArrowRight:index+direction};
      if (!(event.key in targets)) return;
      event.preventDefault();
      show((targets[event.key] + tabs.length) % tabs.length, true);
    });
  }
  story.querySelector('[data-ig-next]').addEventListener('click', () => show(1, true));
  if (location.hash === '#ig-evidence') show(2);
  if (location.hash === '#ig-replay') show(1);

  const rail = document.querySelector('.sr-progress');
  const progress = document.getElementById('sr-progress');
  const number = document.getElementById('sr-chapter-number');
  const title = document.getElementById('sr-chapter-title');
  const chapters = [...rail.querySelectorAll('.sr-chapter-jump')].map(link => {
    const section = document.querySelector(link.hash);
    return {link, section, scene:section.querySelector('[data-sr-scene]')};
  });
  const clamp = value => Math.min(1, Math.max(0, value));
  let pendingFrame = 0;

  function paintProgress() {
    pendingFrame = 0;
    if (document.body.classList.contains('workspace-open')) return;
    const threshold = Math.min(innerHeight * .24, 192);
    const scrollRange = document.documentElement.scrollHeight - innerHeight;
    const bounds = chapters.map(item => item.section.getBoundingClientRect());
    const fraction = scrollRange > 0 ? clamp(scrollY / scrollRange) : 0;
    progress.value = fraction * progress.max;
    rail.style.setProperty('--sr-progress-position', `${fraction * 100}%`);
    const moving = document.body.classList.contains('sr-motion');
    let active = chapters[0];
    for (const [index, item] of chapters.entries()) {
      const {top, bottom} = bounds[index];
      if (top <= threshold) active = item;
      if (moving) {
        const entering = index === 0 ? 0 : 1 - clamp((innerHeight - top) / (innerHeight * .39));
        const leaving = index === chapters.length - 1 ? 0 : 1 - clamp(bottom / (innerHeight * .3));
        item.scene.style.setProperty('--sr-scene-y', `${(15 * entering - 9 * leaving).toFixed(2)}px`);
        item.scene.style.setProperty('--sr-scene-opacity', (1 - .12 * Math.max(entering, leaving)).toFixed(3));
      }
    }
    if (scrollRange > 0 && scrollY >= scrollRange - 2) active = chapters.at(-1);
    if (active.link.getAttribute('aria-current') !== 'location') {
      rail.querySelector('[aria-current]')?.removeAttribute('aria-current');
      active.link.setAttribute('aria-current','location');
      number.textContent = active.link.firstElementChild.textContent;
    }
    const name = active.link.lastElementChild.textContent;
    if (title.textContent !== name) title.textContent = name;
  }

  function scheduleProgress() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(paintProgress);
  }
  window.addEventListener('scroll', scheduleProgress, {passive:true});
  window.addEventListener('resize', scheduleProgress, {passive:true});
  reduced.addEventListener('change', scheduleProgress);
  const observer = new ResizeObserver(scheduleProgress);
  observer.observe(document.querySelector('main'));
  observer.observe(rail);
  document.addEventListener('bba:cockpit-render', scheduleProgress);
  new MutationObserver(scheduleProgress).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  scheduleProgress();

  const menus = [...document.querySelectorAll('details.sr-menu')];
  document.addEventListener('click', event => {
    for (const menu of menus) {
      if (menu.open && (!menu.contains(event.target) || event.target.closest('.sr-menu-links :is(a,button)'))) menu.open = false;
    }
  });
  document.addEventListener('keydown', event => {
    const menu = event.target.closest('details.sr-menu[open]');
    if (event.key !== 'Escape' || !menu) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
  function localize() {
    const arabic = document.documentElement.lang === 'ar';
    const edition = document.body.dataset.overview;
    const fleet = edition === 'enterprise';
    const copy = {
      ...(arabic ? ar : en),
      ...(fleet ? (arabic ? fleetAr : fleetEn) : {}),
    };
    for (const element of story.querySelectorAll('[data-ig-copy]')) {
      element.textContent = copy[element.dataset.igCopy];
    }
    ['read','replay','investigate'].forEach((key,index) => {
      tabs[index].querySelector('[data-step-label]').textContent = copy[key];
    });
  }

  replay.addEventListener('input', () => {
    primaryRange.value = replay.value;
    primaryRange.dispatchEvent(new Event('input', {bubbles:true}));
  });
  document.addEventListener('bba:public-reading', ({detail}) => {
    replay.max = detail.max;
    replay.value = detail.index;
    replay.disabled = detail.disabled;
    replay.setAttribute('aria-valuetext', detail.description);
    document.getElementById('ig-replay-value').textContent = detail.value;
    document.getElementById('ig-replay-time').textContent = detail.time;
    const angle = detail.max > 0 ? 300 * detail.index / Number(detail.max) - 150 : 0;
    const pointer = document.getElementById('ig-dial-pointer');
    pointer.setAttribute('transform', `rotate(${angle} 120 120)`);
    pointer.setAttribute('visibility', detail.disabled ? 'hidden' : 'visible');
    story.classList.toggle('ig-no-reading',detail.disabled);
  });
  document.addEventListener('bba:cockpit-render', ({detail}) => {
    if (renderState.lang === detail.lang && renderState.mode === detail.mode) return;
    renderState = detail;
    localize();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) chapterAnimation?.cancel(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) chapterAnimation?.cancel(); });
  localize();
})();
