/* Public chapters share the selected reading and track native document scrolling. */
(() => {
  'use strict';
  const story = document.getElementById('story');
  const tabs = [...story.querySelectorAll('[data-ig-step]')];
  const panels = [...story.querySelectorAll('[data-ig-panel]')];
  const primaryRange = document.getElementById('sr-range');
  const replay = document.getElementById('ig-replay-range');
  const replayGauge = BbaPublicGauges.mount(story.querySelector('.ig-dial-face'));
  replayGauge.dial.classList.add('ig-dial-orbit');
  const replayNumber = document.getElementById('ig-replay-number');
  const replayUnit = document.getElementById('ig-replay-unit');
  const replayTime = document.getElementById('ig-replay-time');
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function show(index, focus = false) {
    selected = index;
    for (const [position, tab] of tabs.entries()) {
      const active = index === position;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[position].hidden = !active;
    }
    story.dataset.chapter = String(index);
    if (focus) tabs[index].focus({preventScroll:true});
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

  // The live recorder keeps its bounded table and native scroll chaining.
  const logTable = document.querySelector('#logs .table-wrap');
  if (logTable) {
    logTable.tabIndex = 0;
    logTable.setAttribute('role', 'region');
    const label = logTable.closest('.story-section').querySelector('.story-intro h3');
    if (label) {
      label.id ||= 'sr-log-title';
      logTable.setAttribute('aria-labelledby', label.id);
    }
  }

  const rail = document.querySelector('.sr-progress');
  const progress = document.getElementById('sr-progress');
  const number = document.getElementById('sr-chapter-number');
  const title = document.getElementById('sr-chapter-title');
  const chapters = [...rail.querySelectorAll('.sr-chapter-jump')].map(link => {
    const section = document.querySelector(link.hash);
    const frame = section.querySelector(':scope > .sr-frame');
    const tail = document.querySelector('[data-sr-tail="' + section.id + '"]');
    const heading = document.getElementById(section.getAttribute('aria-labelledby'));
    return {link, section, frame, heading, tail, lastPart:tail?.lastElementChild};
  });
  const main = document.querySelector('main');
  const environment = main.querySelector('.sr-environment');
  // Keep a neutral layout anchor for each original scene. The actual scene
  // sticks at its bottom edge (or top for a viewport-sized scene), while the
  // next opaque scene naturally scrolls over it. No wheel interception.
  const stackHeader = document.querySelector('.sr-header');
  const stackScenes = [...main.children].filter(node =>
    node.matches('#origin,#story,#intelligence,#product-entry,#download-entry,.l03-original.sr-public')
  ).map((scene,index) => {
    const anchor = document.createElement('div');
    anchor.className = 'flight-stack-anchor';
    anchor.setAttribute('aria-hidden','true');
    scene.before(anchor);
    scene.classList.add('flight-stack-scene');
    const optics=document.createElement('div');
    optics.className='flight-transition-optics';
    optics.setAttribute('aria-hidden','true');
    scene.append(optics);
    scene.style.setProperty('--flight-stack-order',String(index+1));
    return {scene,anchor};
  });
  let stackHeaderInset = 0;
  let stackEnabled = false;
  let stackNeedsLayout = true;
  const canStack = CSS.supports('position','sticky') && CSS.supports('overflow','clip');
  function updateStack() {
    const enabled = canStack && !reduced.matches && !document.body.classList.contains('workspace-open') && !document.body.classList.contains('fd-enabled');
    if (enabled !== stackEnabled) {
      stackEnabled = enabled;
      main.toggleAttribute('data-flight-stack',enabled);
      stackNeedsLayout = true;
    }
    if (!enabled || !stackNeedsLayout) return enabled;
    stackNeedsLayout = false;
    const position = getComputedStyle(stackHeader).position;
    stackHeaderInset = position === 'sticky' || position === 'fixed' ? stackHeader.offsetHeight : 0;
    const viewport = Math.max(1,innerHeight-stackHeaderInset);
    main.style.setProperty('--flight-stack-viewport',viewport+'px');
    const heights = stackScenes.map(({scene})=>scene.offsetHeight);
    for (const [index,{scene}] of stackScenes.entries()) {
      const inset = stackHeaderInset + Math.min(0,viewport-heights[index]);
      const value = inset+'px';
      if (scene.style.getPropertyValue('--flight-stack-top')!==value) scene.style.setProperty('--flight-stack-top',value);
    }
    return true;
  }
  // One reversible handoff at a time. Geometry is taken from neutral anchors,
  // never from the pinned or transformed scene itself.
  let flightPair = [];
  let flightSignature = '';
  function clearFlightMotion() {
    for (const scene of flightPair) scene.removeAttribute('data-flight-phase');
    flightPair = [];
    flightSignature = '';
  }
  function paintFlightMotion(stacked) {
    if (!stacked || document.hidden) { clearFlightMotion(); return; }
    const height = Math.max(1,innerHeight-stackHeaderInset);
    const visible = stackScenes.filter(({scene})=>scene.offsetHeight>0);
    let boundary = -1;
    let raw = 0;
    for (let i=1;i<visible.length;i++) {
      const top = visible[i].anchor.getBoundingClientRect().top-stackHeaderInset;
      if (top>0 && top<height) {boundary=i;raw=1-top/height;break;}
    }
    if (boundary<1) {clearFlightMotion();return;}
    const outgoing=visible[boundary-1].scene;
    const incoming=visible[boundary].scene;
    const t=raw*raw*(3-2*raw);
    const key=[stackScenes.indexOf(visible[boundary-1]),stackScenes.indexOf(visible[boundary]),t.toFixed(4)].join(':');
    if (flightSignature===key) return;
    if (flightPair[0]!==outgoing || flightPair[1]!==incoming) {
      clearFlightMotion();
      flightPair=[outgoing,incoming];
      outgoing.dataset.flightPhase='depart';
      incoming.dataset.flightPhase='arrive';
    }
    flightSignature=key;
    const tall=scene=>scene.offsetHeight>height*1.12;
    outgoing.style.setProperty('--flight-content-y',(-Math.min(height*.095,tall(outgoing)?26:82)*t).toFixed(2)+'px');
    outgoing.style.setProperty('--flight-content-scale',(1-(tall(outgoing)?.018:.065)*t).toFixed(4));
    outgoing.style.setProperty('--flight-veil',(.62*t).toFixed(4));
    incoming.style.setProperty('--flight-content-y',(-Math.min(height*.27,tall(incoming)?36:200)*(1-t)).toFixed(2)+'px');
    incoming.style.setProperty('--flight-content-scale',(1-(tall(incoming)?.012:.045)*(1-t)).toFixed(4));
    incoming.style.setProperty('--flight-edge',(.85*Math.sin(Math.PI*raw)).toFixed(4));
  }

  function stackPosition(target) {
    const item = stackScenes.find(({scene}) => scene.contains(target));
    if (!item || !item.scene.offsetHeight) return null;
    const local = target.getBoundingClientRect().top-item.scene.getBoundingClientRect().top;
    return scrollY+item.anchor.getBoundingClientRect().top+local-stackHeaderInset-12;
  }
  function revealStackTarget(target) {
    if (!main.hasAttribute('data-flight-stack')) return;
    const top = stackPosition(target);
    if (top !== null) window.scrollTo({top:Math.max(0,top),behavior:'instant'});
  }
  // Native anchor jumps to a previously pinned section must go to its
  // original place in the document, not to its covered sticky position.
  document.addEventListener('click', event => {
    const link=event.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-cinema-entry') || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target=document.getElementById(link.hash.slice(1));
    if (!target || !main.hasAttribute('data-flight-stack') || stackPosition(target)===null) return;
    event.preventDefault();
    if (location.hash!==link.hash) history.pushState(history.state,'',link.hash);
    revealStackTarget(target);
    if (target.hasAttribute('tabindex')) target.focus({preventScroll:true});
  });
  function revealHash() {
    const target=document.getElementById(location.hash.slice(1));
    if (target) requestAnimationFrame(()=>revealStackTarget(target));
  }
  window.addEventListener('hashchange',revealHash);
  window.addEventListener('popstate',revealHash);
  document.addEventListener('focusin', event => {
    const target=event.target;
    if (!main.hasAttribute('data-flight-stack') || !stackScenes.some(({scene})=>scene.contains(target))) return;
    const box=target.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x=Math.min(innerWidth-1,Math.max(0,box.left+box.width/2));
    const y=box.top+Math.min(box.height/2,24);
    const hit=y>=stackHeaderInset && y<innerHeight ? document.elementFromPoint(x,y) : null;
    if (!hit || !(target.contains(hit) || hit.contains(target))) revealStackTarget(target);
  });

  let environmentGeometry = '';
  const clamp = value => Math.min(1, Math.max(0, value));
  const smooth = value => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };
  let pendingFrame = 0;
  let handoff;

  function clearHandoff() {
    if (!handoff) return;
    handoff.incoming.section.classList.remove('sr-scene-enter');
    handoff.outgoing.section.classList.remove('sr-scene-exit');
    handoff.outgoingFrame.classList.remove('sr-scene-trailing');
    handoff = undefined;
  }

  function paintHandoff(bounds, scrollRange, y) {
    // A bounded runway around each neutral section anchor. The normal flow
    // supplies the whole runway; there is no pinned content or spacer.
    const height = innerHeight;
    const center = height * .59;
    for (let index = 1; index < bounds.length; index++) {
      const top = bounds[index].top;
      const before = top - bounds[index - 1].top;
      const after = index + 1 < bounds.length ? bounds[index + 1].top - top : Infinity;
      const half = Math.min(height * .4, before * .47, after * .47);
      const start = index === 1 ? Math.min(center + half, top + y - 8) : center + half;
      const end = index === bounds.length - 1 ? Math.max(center - half, top + y - scrollRange + 24) : center - half;
      const distance = start - end;
      if (top >= start || top <= end) continue;
      scrubBoundary(index, (start - top) / distance, distance, bounds[index - 1].top);
      return;
    }
    clearHandoff();
  }

  function scrubBoundary(index, phase, distance, previousTop) {
    const incoming = chapters[index];
    const outgoing = chapters[index - 1];
    const outgoingFrame = outgoing.lastPart && !outgoing.tail.hidden ? outgoing.lastPart : outgoing.frame;
    if (handoff?.incoming !== incoming || handoff.outgoingFrame !== outgoingFrame) {
      clearHandoff();
      handoff = {incoming, outgoing, outgoingFrame};
      incoming.section.classList.add('sr-scene-enter');
      outgoing.section.classList.add('sr-scene-exit');
      outgoingFrame.classList.add('sr-scene-trailing');
    }

    // Both live compositions share an eased trajectory: first hold, then release.
    // Their separation is always nonnegative, so their original reading order
    // is preserved even when an instrument or a translated title is taller.
    const clock = phase + .15 * Math.sin(Math.PI * phase);
    const envelope = Math.sin(Math.PI * phase);
    const eased = Math.sin(Math.PI * clock);
    const drift = distance * .14 * eased * Math.sin(2 * Math.PI * clock);
    const separation = distance * .045 * eased ** 2;
    const leadingY = drift + separation * .64;
    const trailingY = drift - separation * .36;
    const imageY = index === 1 ? Math.min(trailingY, Math.max(0, -previousTop)) : trailingY;
    incoming.section.style.setProperty('--sr-entry-shift', leadingY + 'px');
    outgoing.section.style.setProperty('--sr-recede', envelope);
    outgoing.section.style.setProperty('--sr-scene-lag', imageY + 'px');
    outgoingFrame.style.setProperty('--sr-trailing-shift', trailingY + 'px');
    outgoingFrame.style.setProperty('--sr-recede', envelope);
  }

  // Each row attaches phases to existing elements, without creating another
  // scene, changing reading order, or moving any form control independently.
  const focusTracks = [
    ['origin','#origin .intro','h1','[data-hero="summary"]','.eyebrow',''],
    ['data','#story .ig-story-heading','h2',':scope > p','.dual-overline',''],
    ['trace','#ig-record .sr-instrument','[data-instrument="title"]','[data-instrument="source"]','.sr-trace [data-trace],.sr-trace-grid','.sr-readout output'],
    ['record','#ig-record .ig-chapter-copy','h3','p','',''],
    ['replay-tab','#ig-replay','h3','.ig-chapter-copy p','',''],
    ['investigate','#ig-evidence','h3','.ig-chapter-copy p','.ig-saker-mark img',''],
    ['logs','#logs .story-intro','h3','.section-explain','.explain-list','.section-note'],
    ['readings','#logs .story-content','h2','.log-live .sub','',''],
    ['log-table','#logs .table-wrap','','','',''],
    ['alerts','#alerts .story-intro','h3','.section-explain','.explain-list','.section-note'],
    ['alert-status','#alerts .story-content','h2','.section-note','','#alert-list'],
    ['intelligence','#intelligence .dual-intelligence-copy','h2','p:not(.dual-overline)','.dual-saker-logo,.dual-overline',''],
    ['incident','#incident-replay',':scope > h2','.sub[data-key="replayHint"]','.eyebrow','#replay-storage'],
    ['replay-record','#replay-detail','#replay-source','','.replay-chart svg','.replay-metrics,#replay-time'],
    ['report','#replay-detail .readout','h3','[data-key="replayEvidence"]','','#replay-analysis,#replay-point-analysis'],
    ['report-tools','#replay-detail .replay-actions','','','',''],
    ['diagnostics','#assistant .story-intro','h3','.section-explain','.explain-list','.section-note'],
    ['diagnostic-reading','#assistant .story-content','[data-key="scenarioLabel"]','[data-key="rulesNote"]','','#diagnostic'],
    ['privacy','#privacy .story-intro','h3','.section-explain','.explain-list','.section-note'],
    ['fields','#privacy .story-content',':scope > h2','','',''],
    ['field-readings','#fields','','','',''],
    ['boundaries','#privacy .story-content .readout','h2','p','',''],
    ['product','#product-entry .dual-product-inner','h2','p:not(.dual-overline)','.dual-overline',''],
    ['footer','.sr-footer','strong','p','',''],
  ].flatMap(([name, selector, heading, copy, visual, values]) => {
    const node = document.querySelector(selector);
    if (!node) return [];
    node.dataset.srFocusTrack = name;
    for (const [role, match] of Object.entries({heading, copy, visual, values})) {
      if (!match) continue;
      for (const element of node.querySelectorAll(match)) element.dataset.srFocusRole = role;
    }
    return [{node, previous:''}];
  });

  function alignEnvironment(bounds, canvas) {
    // Fixed anchors on the document give the light its own continuous geography.
    const anchors = bounds.slice(1).map(bound => Math.round(bound.top - canvas.top));
    const widths = anchors.map((start, i) => (anchors[i + 1] ?? canvas.height) - start);
    const stamp = [...anchors, ...widths.map(Math.round)].join(',');
    if (stamp === environmentGeometry) return;
    environmentGeometry = stamp;
    for (const [i, field] of ['data','intel','product'].entries()) {
      const length = widths[i];
      const center = anchors[i] + length * (i === 2 ? .39 : .28);
      environment.style.setProperty('--sr-world-' + field, Math.round(center) + 'px');
      environment.style.setProperty('--sr-world-' + field + '-radius',
        Math.round(Math.max(innerHeight * .61, length * .84)) + 'px');
    }
  }

  function followReadingPosition(boxes, canvas) {
    const eye = innerHeight * .48;
    const reach = innerHeight * .38;
    let horizontal = 0;
    let vertical = 0;
    let total = 0;
    for (const box of boxes) {
      if (!box.height) continue;
      const y = Math.max(box.top, Math.min(eye, box.bottom));
      const weight = Math.max(0, 1 - Math.abs(y - eye) / reach) ** 3;
      horizontal += (box.left + box.width / 2 - canvas.left) * weight;
      vertical += y * weight;
      total += weight;
    }
    const lightHeight = Math.min(850, innerHeight * .86);
    const x = total ? horizontal / total - canvas.width / 2 : 0;
    const y = total ? vertical / total : eye;
    environment.style.setProperty('--sr-light-height', Math.round(lightHeight) + 'px');
    environment.style.setProperty('--sr-light-x', Math.round(x * .64) + 'px');
    environment.style.setProperty('--sr-light-y', Math.round(y - canvas.top - lightHeight / 2) + 'px');
  }

  function paintFocus(y, scrollRange, canvas) {
    const height = innerHeight;
    const remaining = scrollRange - y;
    // Read all live positions before applying phase styles to child visuals.
    const boxes = focusTracks.map(({node}) => node.getBoundingClientRect());
    followReadingPosition(boxes, canvas);
    for (const [index, track] of focusTracks.entries()) {
      const {top, bottom, height:span} = boxes[index];
      if (!span) continue;
      const finalTop = top - remaining;
      const start = Math.max(height * .965, finalTop + height * .12);
      const settle = Math.max(start - Math.min(height * .53, Math.max(height * .29, span * .76)), finalTop + 2);
      const arrival = clamp((start - top) / (start - settle));
      const departure = smooth((height * .29 - bottom) / (height * .26));
      const phases = [
        smooth(arrival / .55),
        smooth((arrival - .19) / .59),
        smooth((arrival - .39) / .61),
        smooth((arrival - .54) / .46),
        arrival * (1 - departure),
        departure,
      ].map(value => value.toFixed(3));
      const key = phases.join(',');
      if (track.previous === key) continue;
      track.previous = key;
      for (const [phase, value] of ['heading','copy','visual','values','focus','departure'].map((name, i) => [name, phases[i]])) {
        track.node.style.setProperty('--sr-' + phase, value);
      }
    }
  }

  function paintProgress() {
    pendingFrame = 0;
    const stacked = updateStack();
    paintFlightMotion(stacked);
    if (document.body.classList.contains('workspace-open')) {
      main.removeAttribute('data-sr-focus-live');
      clearHandoff();
      return;
    }
    const focusLine = innerHeight * .47;
    const scrollRange = document.documentElement.scrollHeight - innerHeight;
    const y = scrollY;
    const bounds = chapters.map(item => stacked ? stackScenes.find(({scene})=>scene===item.section).anchor.getBoundingClientRect() : item.section.getBoundingClientRect());
    const canvas = main.getBoundingClientRect();
    alignEnvironment(bounds, canvas);
    const fraction = scrollRange > 0 ? clamp(y / scrollRange) : 0;
    progress.value = fraction * progress.max;
    rail.style.setProperty('--sr-progress-position', `${fraction * 100}%`);
    const moving = !reduced.matches && document.body.classList.contains('sr-motion');
    if (moving && !stacked && !document.body.classList.contains('fd-enabled') && !document.body.hasAttribute('data-overview')) paintHandoff(bounds, scrollRange, y);
    else clearHandoff();
    const useLegacyFocus = moving && !stacked && !document.body.classList.contains('fd-enabled');
    main.toggleAttribute('data-sr-focus-live', useLegacyFocus);
    if (useLegacyFocus) paintFocus(y, scrollRange, canvas);
    // The active label follows the on-screen title after the handoff transform.
    // It stays with that chapter while its subsections pass through the viewport.
    let active = chapters[0];
    for (const item of chapters.slice(1)) {
      if ((stacked ? stackScenes.find(({scene})=>scene===item.section).anchor.getBoundingClientRect().top : item.heading.getBoundingClientRect().top) <= focusLine) active = item;
    }
    // The last title may never reach the reading line before the footer.
    const last = chapters.at(-1);
    if (scrollRange > 0 && scrollRange - y <= innerHeight * .055
        && last.heading.getBoundingClientRect().top <= innerHeight * .76) active = last;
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
  window.addEventListener('resize', () => {stackNeedsLayout=true;scheduleProgress();}, {passive:true});
  reduced.addEventListener('change', scheduleProgress);
  const observer = new ResizeObserver(() => {stackNeedsLayout=true;scheduleProgress();});
  observer.observe(main);
  for (const {node} of focusTracks) observer.observe(node);
  for (const {section} of chapters) observer.observe(section);
  observer.observe(rail);
  for (const {scene} of stackScenes) observer.observe(scene);
  observer.observe(stackHeader);
  document.addEventListener('bba:cockpit-render', () => {stackNeedsLayout=true;scheduleProgress();});
  new MutationObserver(scheduleProgress).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  scheduleProgress();
  if (location.hash) revealHash();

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
    replayGauge.set(detail.metric);
    replayNumber.textContent = detail.metric === null ? detail.value : `${detail.metric}%`;
    replayUnit.textContent = detail.metric === null ? '' : ' CPU';
    replayUnit.hidden = detail.metric === null;
    replayTime.textContent = detail.time;
    story.classList.toggle('ig-no-reading',detail.disabled);
  });
  document.addEventListener('bba:cockpit-render', ({detail}) => {
    if (renderState.lang === detail.lang && renderState.mode === detail.mode) return;
    renderState = detail;
    localize();
  });
  document.addEventListener('visibilitychange', scheduleProgress);
  localize();
})();
