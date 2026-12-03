const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.argv[2] || 'playwright');
const output = process.argv[3] && path.resolve(process.argv[3]);
const origin = 'https://bba-visual.test';
const root = path.resolve(__dirname, '../..');
const prefix = '/docs/v24-directions/';
const publicFiles = {
  [prefix]: 'docs/v24-directions/index.html',
  [prefix + 'index.html']: 'docs/v24-directions/index.html',
  [prefix + 'visuals.css']: 'docs/v24-directions/visuals.css',
  [prefix + 'visuals.js']: 'docs/v24-directions/visuals.js',
  [prefix + 'motion.js']: 'docs/v24-directions/motion.js',
  [prefix + 'motion.css']: 'docs/v24-directions/motion.css',
  [prefix + 'f15sa-wide.webp']: 'docs/v24-directions/f15sa-wide.webp',
  [prefix + 'f15sa-compact.webp']: 'docs/v24-directions/f15sa-compact.webp',
  '/BBA_V25_Deploy/web/night-flight.jpg': 'BBA_V25_Deploy/web/night-flight.jpg',
  '/BBA_V25_Deploy/web/saker-official.jpg': 'BBA_V25_Deploy/web/saker-official.jpg',
};
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const views = [
  ['flight', /When it spikes/, /وقت الارتفاع/],
  ['story', /Every spike/, /كل ارتفاع/],
  ['console', /Recorder console/, /مركز تسجيل الحوادث/],
  ['notebook', /Incident notebook/, /دفتر الحوادث/],
  ['enterprise', /Endpoint posture/, /حالة الأجهزة المؤسسية/],
];

async function bindFixture(page, failures) {
  page.on('pageerror', error => failures.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const relative = publicFiles[url.pathname];
    if (url.origin !== origin || !relative) {
      failures.push('Unexpected request: ' + url.pathname);
      return route.abort();
    }
    return route.fulfill({ contentType: mime[path.extname(relative)], body: await fs.readFile(path.join(root, relative)) });
  });
}

async function verify(page, key, english, arabic, device, language) {
  const failures = [];
  await bindFixture(page, failures);
  const ar = language === 'ar';
  await page.goto(origin + prefix + '?view=' + key + '&lang=' + language, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('html').getAttribute('dir'), ar ? 'rtl' : 'ltr');
  assert.match(await page.locator('h1').innerText(), ar ? arabic : english);
  assert.equal(await page.locator('meta[http-equiv="Content-Security-Policy"]').count(), 1);
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  assert.equal(await page.locator('img').evaluateAll(items => items.filter(img => !img.complete || !img.naturalWidth).length), 0);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '#main');
  await page.evaluate(() => document.activeElement.blur());
  if (output) await page.screenshot({ path: path.join(output, key + '-' + device + '.png'), fullPage: true });
  const theme = page.locator('.theme-toggle');
  const initialTheme = await theme.getAttribute('aria-pressed');
  await theme.click();
  assert.notEqual(await theme.getAttribute('aria-pressed'), initialTheme);
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await theme.click();
  if (key === 'flight' || key === 'story') {
    const benchmark = page.locator('[data-assessment="5"]');
    await benchmark.click();
    assert.equal(await benchmark.getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('[data-assessment-note]').textContent(), ar ? /الذاكرة/ : /memory/);
    assert(await page.locator('.release button').isDisabled());
  }
  if (key === 'story') {
    assert.equal(await page.locator('.motion-hero').getAttribute('data-motion'), 'off');
    assert.equal(await page.locator('[data-chapter]').count(), 4);
    assert.equal(await page.locator('.airframe-image').evaluate(img => img.naturalWidth), device === 'desktop' ? 3840 : 1440);
  }
  if (key === 'enterprise') {
    await page.locator('#endpoint-filter').selectOption('offline');
    assert.equal(await page.locator('[data-endpoint]').count(), 1);
    assert.match(await page.locator('.endpoint-evidence').textContent(), /E-029/);
  }
  if (key === 'console' || key === 'notebook') {
    await page.locator('[data-phase="0"]').click();
    assert.equal(await page.locator('[data-event-cpu]').textContent(), '34%');
    await page.locator('[data-phase="2"]').click();
    assert.equal(await page.locator('[data-event-cpu]').textContent(), '43%');
    for (const state of ['loading', 'empty', 'error']) {
      await page.locator('#status').selectOption(state);
      assert(await page.locator('[data-state-display]').isVisible());
      assert(await page.locator('[data-workspace-loaded]').isHidden());
      if (output && device === 'desktop' && state === 'error') {
        await page.screenshot({ path: path.join(output, key + '-error.png'), fullPage: true });
      }
    }
    await page.locator('#status').selectOption('loaded');
    assert(await page.locator('[data-workspace-loaded]').isVisible());
  }
  await page.locator('.locale').click();
  assert.match(await page.locator('h1').innerText(), ar ? english : arabic);
  assert.equal(await page.locator('html').getAttribute('dir'), ar ? 'ltr' : 'rtl');
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  assert.deepEqual(failures, []);
  console.log('PASS', key, device, 'RTL/LTR, keyboard, size, offline fixture and interactions');
}

async function evidence(browser, device, width, height, language) {
  const recording = device === 'desktop' && process.env.BBA_RECORD_MOTION !== '0'
    ? { dir: path.join(output, 'recordings'), size: { width, height } }
    : undefined;
  const context = await browser.newContext({
    viewport: { width, height }, reducedMotion: 'no-preference', recordVideo: recording,
  });
  const page = await context.newPage();
  const faults = [];
  await bindFixture(page, faults);
  const href = key => origin + prefix + '?view=' + key + '&lang=' + language;
  await page.goto(href('story'), { waitUntil: 'networkidle' });
  await page.locator('.airframe-image').evaluate(img => img.decode());
  await page.waitForFunction(() => document.querySelector('.motion-hero').dataset.motion === 'on');
  if (recording) await page.waitForTimeout(550);
  const sample = await page.evaluate(async () => {
    const elapsed = [], scene = document.querySelector('.motion-sequence');
    const end = scene.offsetHeight - innerHeight;
    const first = performance.now();
    let last = first; let current = first;
    while (current - first < 6500) {
      current = await new Promise(requestAnimationFrame);
      elapsed.push(current - last);
      last = current;
      scrollTo(0, end * Math.min((current - first) / 6000, 1));
    }
    elapsed.shift();
    return { elapsed, scene: document.querySelector('.motion-hero').dataset.scene };
  });
  assert.equal(sample.scene, '3');
  const intervals = sample.elapsed.sort((a,b) => a-b);
  console.log(JSON.stringify({
    device, width, height, language, frames: intervals.length,
    medianMs: intervals[Math.floor(intervals.length * .5)],
    p95Ms: intervals[Math.floor(intervals.length * .95)],
    over25Ms: intervals.filter(n => n > 25).length,
  }));
  await page.evaluate(() => scrollTo(0, 0));
  const toggle = page.locator('.motion-toggle');
  await toggle.click();
  assert.equal(await page.locator('.motion-hero').getAttribute('data-motion'), 'off');
  await toggle.click();
  await page.waitForFunction(() => document.querySelector('.motion-hero').dataset.motion === 'on');
  await page.screenshot({ path: path.join(output, 'story-' + device + '-' + language + '.png'), fullPage: true });
  await page.goto(href('enterprise'), { waitUntil: 'networkidle' });
  await page.locator('#endpoint-filter').selectOption('offline');
  await page.screenshot({ path: path.join(output, 'enterprise-' + device + '-' + language + '.png'), fullPage: true });
  assert.deepEqual(faults, []);
  const video = page.video();
  await context.close();
  if (video) await video.saveAs(path.join(output, 'motion-' + language + '.webm'));
}

async function airframeStills(browser) {
  assert(output);
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const faults = [];
  await bindFixture(page, faults);
  await page.goto(origin + prefix + '?view=story&lang=ar', { waitUntil: 'networkidle' });
  await page.locator('.airframe-image').evaluate(img => img.decode());
  await page.waitForFunction(() => document.querySelector('.motion-hero').dataset.motion === 'on');
  assert.equal(await page.locator('.airframe-image').evaluate(img => img.naturalWidth), 3840);
  for (const [name, point] of [['Hero',0],['Mid-Scroll',.40],['Close-Framing',.70]]) {
    await page.evaluate(p => window.scrollTo(0, (document.querySelector('.motion-sequence').offsetHeight - innerHeight) * p), point);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    if (point > 0) await page.waitForFunction(() => Number(document.querySelector('.motion-hero').dataset.scene) >= 1);
    assert(await page.locator('.airframe-image').isVisible());
    await page.screenshot({ path: path.join(output, 'F-15SA-' + name + '.png'), animations: 'disabled' });
  }
  assert.deepEqual(faults, []);
  console.log('PASS 3 DPR 2 stills with native 3840px source');
  await context.close();
}

(async () => {
  if (output) await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    if (process.env.BBA_F15_STILLS === '1') { await airframeStills(browser); return; }
    if (process.env.BBA_MOTION_EVIDENCE === '1') {
      assert(output);
      const languages = process.env.BBA_MOTION_LANGUAGE === 'ar' ? ['ar'] : ['en', 'ar'];
      for (const lang of languages) {
        await evidence(browser, 'desktop', 1440, 960, lang);
        await evidence(browser, 'mobile', 390, 844, lang);
      }
      return;
    }
    for (const [key, english, arabic] of views) {
      for (const [device, width, height, lang] of [['desktop', 1440, 1000, 'en'], ['mobile', 390, 844, 'ar']]) {
        const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
        await verify(page, key, english, arabic, device, lang);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
