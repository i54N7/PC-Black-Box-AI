const current = new URL(location.href);
const translations = new Map(
  Array.from(document.querySelectorAll('[data-ar]'), node => [node, node.textContent]),
);
const labels = new Map(
  Array.from(document.querySelectorAll('[data-ar-label]'), node => [node, node.getAttribute('aria-label')]),
);
const canvas = document.querySelector('canvas');

function setLanguage(language) {
  const arabic = language === 'ar';
  document.documentElement.lang = language;
  document.documentElement.dir = arabic ? 'rtl' : 'ltr';
  document.querySelector('.locale').textContent = arabic ? 'English' : 'العربية';
  document.querySelector('.locale').lang = arabic ? 'en' : 'ar';
  for (const [node, original] of translations) {
    node.textContent = arabic ? node.dataset.ar : original;
  }
  for (const [node, original] of labels) {
    node.setAttribute('aria-label', arabic ? node.dataset.arLabel : original);
  }
  for (const link of document.querySelectorAll('.view')) {
    const target = new URL(link.href);
    target.searchParams.set('lang', language);
    link.href = target.href;
  }
}

function drawSimulation() {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.strokeStyle = '#283849';
  ctx.lineWidth = 1;
  for (let line = 0; line < 5; line++) {
    const y = Math.max(1, Math.min(height - 1, height * line / 4));
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  const series = [
    ['#6ce6e4', [38, 42, 34, 49, 46, 67, 97, 85, 62, 69, 53, 58, 60, 62]],
    ['#f4b86d', [48, 53, 51, 58, 56, 63, 69, 78, 65, 61, 59, 56, 55, 54]],
    ['#bdb5ff', [28, 32, 29, 31, 34, 40, 42, 38, 35, 36, 32, 34, 28, 29]],
  ];
  for (const [color, values] of series) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    values.forEach((value, index) => {
      const x = width * index / (values.length - 1);
      const y = height * (1 - value / 100);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

document.querySelector('.locale').addEventListener('click', () => {
  setLanguage(document.documentElement.lang === 'ar' ? 'en' : 'ar');
});
setLanguage(current.searchParams.get('lang') === 'ar' ? 'ar' : 'en');
if (canvas) new ResizeObserver(drawSimulation).observe(canvas);
