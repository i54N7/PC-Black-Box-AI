/* Compose motion over the existing Landing 03 layout, within the original CSP. */
(() => {
  'use strict';

  const hero = document.getElementById('top');
  const content = document.getElementById('content');
  const shell = document.getElementById('shell');
  const crumb = document.getElementById('crumb');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animated = new Set();
  const revealed = new WeakSet();
  let nearHero = true;
  let runningBenchmark = false;
  let frame = 0;

  function enabled() {
    return !reduced.matches && !document.hidden && !runningBenchmark &&
      !shell.querySelector('[data-view="Benchmark"].selected');
  }

  function sync() {
    const active = enabled();
    document.body.classList.toggle('l03-motion-enabled', active);
    hero.classList.toggle('l03-hero-motion', active && nearHero && !document.body.classList.contains('workspace-open'));
    if (!active) {
      for (const animation of animated) animation.cancel();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function play(element, distance, opacity, duration) {
    if (!element || !enabled() || typeof element.animate !== 'function') return;
    const animation = element.animate([
      { transform: `translate3d(0, ${distance}px, 0)`, opacity },
      { transform: 'translate3d(0, 0, 0)', opacity: 1 },
    ], { duration, easing: 'cubic-bezier(.2,.7,.3,1)' });
    animated.add(animation);
    animation.finished.then(() => animated.delete(animation), () => animated.delete(animation));
  }

  if ('IntersectionObserver' in window) {
    const heroVisibility = new IntersectionObserver(([entry]) => {
      nearHero = entry.isIntersecting;
      sync();
    }, { threshold: 0.15 });
    heroVisibility.observe(hero.querySelector('.intro'));
    const features = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || revealed.has(target) || !enabled()) continue;
        revealed.add(target);
        features.unobserve(target);
        play(target, 14, 0.72, 420);
      }
    }, { threshold: 0.22 });
    document.querySelectorAll('.below .feature').forEach((feature) => features.observe(feature));
  }

  const changes = new MutationObserver(sync);
  changes.observe(crumb, { childList: true });
  changes.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('bba:benchmark-state', ({ detail }) => {
    runningBenchmark = detail === true;
    sync();
  });

  document.addEventListener('click', (event) => {
    const control = event.target.closest('button');
    if (!control || frame || !enabled()) return;
    const chartOnly = control.hasAttribute('data-period');
    const workspaceEntry = ['openApp', 'openApp2'].includes(control.id);
    if (!chartOnly && !workspaceEntry && !control.matches('[data-view], [data-mode]')) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      play(chartOnly ? content.querySelector('.chart svg') : content, 6, 0.8, 180);
    });
  });
  sync();
})();
