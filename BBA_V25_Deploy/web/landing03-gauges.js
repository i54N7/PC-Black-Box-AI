/* Shared instrument geometry for percentage readings on the public site. */
const BbaPublicGauges = (() => {
  'use strict';
  const center = 120;
  const start = -150;
  const sweep = 300;
  const angleAt = value => start + sweep * value / 100;
  const point = (radius, angle) => {
    const radians = angle * Math.PI / 180;
    return [center + radius * Math.sin(radians), center - radius * Math.cos(radians)]
      .map(coordinate => coordinate.toFixed(3)).join(' ');
  };
  const bezelRadius = 108;
  const arc = `M${point(bezelRadius, start)} A${bezelRadius} ${bezelRadius} 0 1 1 ${point(bezelRadius, angleAt(100))}`;
  const ticks = {minor:[], major:[], rest:[]};
  // Each six-degree interval inside the sweep equals two percentage points.
  for (let i = 0; i < 60; i++) {
    const angle = start + i * 6;
    const kind = i > 50 ? 'rest' : i % 5 === 0 ? 'major' : 'minor';
    ticks[kind].push(`M${point(kind === 'major' ? 89 : 94, angle)} L${point(101, angle)}`);
  }
  const view = document.createElement('template');
  view.innerHTML = `
    <svg class="bba-gauge-dial" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <circle class="bba-gauge-bezel" cx="120" cy="120" r="115"/>
      <path class="bba-gauge-track" d="${arc}"/>
      <path class="bba-gauge-ticks bba-gauge-ticks-rest" d="${ticks.rest.join(' ')}"/>
      <path class="bba-gauge-ticks" d="${ticks.minor.join(' ')}"/>
      <path class="bba-gauge-ticks bba-gauge-ticks-major" d="${ticks.major.join(' ')}"/>
      <path class="bba-gauge-fill" d="${arc}" pathLength="100"/>
      <rect class="bba-gauge-pointer" x="116.5" y="7" width="7" height="10" rx="3.5"/>
    </svg>`;

  function mount(face) {
    const dial = view.content.firstElementChild.cloneNode(true);
    const fill = dial.querySelector('.bba-gauge-fill');
    const pointer = dial.querySelector('.bba-gauge-pointer');
    face.classList.add('bba-gauge');
    face.prepend(dial);

    return {
      dial,
      set(value) {
        const available = Number.isFinite(value) && value >= 0 && value <= 100;
        face.toggleAttribute('data-has-reading', available);
        if (!available) return;
        fill.style.strokeDasharray = `${value} 100`;
        pointer.style.transform = `rotate(${angleAt(value)}deg)`;
      },
    };
  }

  return Object.freeze({mount});
})();
