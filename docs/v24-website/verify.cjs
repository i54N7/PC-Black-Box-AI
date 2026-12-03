const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const playwright = require(process.argv[2] || 'playwright');

const output = path.resolve(process.argv[3] || 'review');
const repo = path.resolve(__dirname, '../..');
const origin = 'https://bba-website.test';
const base = '/docs/v24-website/';
const files = new Map([ ...['index.html', 'enterprise.html', 'site.css', 'site.js', 'aircraft-scene.js'].map((file) => [base + file, base.slice(1) + file]),
  ...['night-flight.jpg', 'saker-official.jpg'].map((file) => [`/BBA_V25_Deploy/web/${file}`, `BBA_V25_Deploy/web/${file}`]),
]);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const sizes = { desktop: { width: 1440, height: 980 }, mobile: { width: 390, height: 844 }, narrow: { width: 320, height: 720 } };
const devices = { desktop: {}, mobile: { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, narrow: { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } };

async function attachFixture(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const entry = files.get(url.pathname);
    if (url.origin !== origin || !entry) {
      errors.push(`Unexpected network request to ${url.origin}${url.pathname}`);
      await route.abort();
      return;
    }
    await route.fulfill({ contentType: mime[path.extname(entry)], body: await fs.readFile(path.join(repo, entry)) });
  });
  return errors;
}

async function openPage(page, view, locale) {
  await page.goto(`${origin}${base}${view === 'enterprise' ? 'enterprise.html' : 'index.html'}?lang=${locale}`, { waitUntil: 'load' });
  await page.waitForFunction((lang) => document.documentElement.lang === lang, locale);
  await page.evaluate(() => document.fonts.ready);
}

async function assertLayout(page, locale) {
  const state = await page.evaluate(() => ({ dir: document.documentElement.dir, fits: document.documentElement.scrollWidth === innerWidth }));
  assert.equal(state.dir, locale === 'ar' ? 'rtl' : 'ltr');
  assert(state.fits, 'horizontal overflow');
}

async function captureAndCheck(browser, view, size, locale) {
  const context = await browser.newContext({ viewport: sizes[size], ...devices[size] });
  try {
    const page = await context.newPage();
    const errors = await attachFixture(page);
    await openPage(page, view, locale);
    await assertLayout(page, locale);
    await page.keyboard.press('Tab');
    assert(await page.locator('.skip').evaluate((item) => item === document.activeElement));
    await page.locator('h1').click();
    await page.evaluate(() => new Promise((done) => { scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(done)); }));
    if (size !== 'narrow') await page.screenshot({ path: path.join(output, `${view}-${size}-${locale}.png`), fullPage: true, scale: 'css' });
    if (view === 'landing') {
      assert.equal(await page.locator('[data-aircraft-scene]').getAttribute('data-scene'), 'fallback');
      assert((await page.locator('.scene-fallback').evaluate((node) => getComputedStyle(node).backgroundImage)).includes('night-flight.jpg'));
      assert.equal(await page.locator('[data-chart="hero"]').evaluate((node) => node.getContext('2d').getImageData(0, 0, node.width, node.height).data.some(Boolean)), true);
      await page.locator('[data-phase="0"]').click();
      assert.equal(await page.locator('[data-replay-value]').textContent(), '34%');
      await page.locator('[data-phase="2"]').click();
      assert.equal(await page.locator('[data-replay-value]').textContent(), '39%');
      await page.locator('[data-motion-toggle]').click();
      assert.equal(await page.locator('html').getAttribute('data-motion'), 'paused');
      await page.locator('[data-motion-toggle]').click();
      await page.locator('[data-benchmark-toggle]').click();
      assert.equal(await page.locator('html').getAttribute('data-motion'), 'paused');
      assert(await page.locator('[data-benchmark-status]').isVisible());
      await page.locator('[data-benchmark-toggle]').click();
      assert.equal(await page.locator('html').getAttribute('data-motion'), 'active');
      await page.evaluate(() => scrollTo(0, 260));
      await page.waitForFunction(() => parseFloat(document.querySelector('.hero').style.getPropertyValue('--product-y')) > 0);
      await page.evaluate(() => scrollTo(0, document.querySelector('.hero').offsetHeight + 200));
      await page.waitForFunction(() => parseFloat(document.querySelector('.aircraft-scene').style.getPropertyValue('--scene-y')) === 0);
    } else {
      await page.locator('[data-endpoint-filter]').selectOption('offline');
      assert.equal(await page.locator('[data-endpoint-state]:visible').count(), 1);
      assert.equal(await page.locator('[data-endpoint-id]').textContent(), 'LAB-WS-03');
      await page.locator('[data-endpoint-filter]').selectOption('all');
      await page.locator('[data-endpoint="lab-ws-02"]').click();
      assert.equal(await page.locator('[data-endpoint-id]').textContent(), 'LAB-WS-02');
    }
    await page.locator('[data-theme-toggle]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.locator('[data-language-toggle]').click();
    const changed = locale === 'en' ? 'ar' : 'en';
    await assertLayout(page, changed);
    const cross = page.locator(view === 'landing' ? '.site-header a[href*="enterprise.html"]' : '.site-header nav a[href*="index.html"]');
    await cross.click();
    await page.waitForFunction((lang) => document.documentElement.lang === lang && document.documentElement.dataset.theme === 'light', changed);
    await assertLayout(page, changed);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    assert.deepEqual(errors, []);
    console.log(`PASS ${view} ${size} ${locale}: layout, Tab skip, features, bilingual light navigation, local assets only`);
  } finally { await context.close(); }
}

async function checkReducedMotion(browser) {
  const context = await browser.newContext({ viewport: sizes.desktop, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const errors = await attachFixture(page);
    await openPage(page, 'landing', 'ar');
    assert.equal(await page.locator('html').getAttribute('data-motion'), 'paused');
    assert(await page.locator('[data-motion-toggle]').isDisabled());
    await page.evaluate(() => scrollTo(0, 180));
    const transforms = await page.locator('.hero-product').evaluate((item) => getComputedStyle(item).transform);
    assert.equal(transforms, 'matrix(1, 0, 0, 1, 0, 0)');
    assert.deepEqual(errors, []);
    console.log('PASS system reduced motion');
  } finally { await context.close(); }
}

async function checkFilePreview(browser) {
  const page = await browser.newPage({ viewport: sizes.desktop });
  try {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const url = pathToFileURL(path.join(__dirname, 'index.html'));
    url.searchParams.set('lang', 'ar');
    await page.goto(url.href);
    await page.waitForFunction(() => document.documentElement.lang === 'ar');
    await assertLayout(page, 'ar');
    await page.locator('[data-phase="0"]').click();
    assert.equal(await page.locator('[data-replay-value]').textContent(), '34%');
    await page.locator('.site-header a[href*="enterprise.html"]').click();
    await page.waitForFunction(() => document.documentElement.dir === 'rtl');
    assert(await page.locator('[data-endpoint-filter]').isVisible());
    assert.deepEqual(errors, []);
    console.log('PASS offline file preview and local navigation');
  } finally { await page.close(); }
}

async function measure(browser, size) {
  const context = await browser.newContext({ viewport: sizes[size], ...devices[size] });
  try {
    const page = await context.newPage();
    const errors = await attachFixture(page);
    await openPage(page, 'landing', 'ar');
    const intervals = await page.evaluate(async () => {
      const step = (callback) => requestAnimationFrame(callback);
      const frames = [];
      await new Promise((done) => {
        let start, last;
        function drive(now) {
          start ??= now;
          if (last !== undefined) frames.push(now - last);
          last = now;
          const progress = Math.min((now - start) / 1800, 1);
          scrollTo(0, progress * 1100);
          if (progress === 1) done(); else step(drive);
        }
        step(drive);
      });
      return frames;
    });
    assert(intervals.length >= 12);
    assert.deepEqual(errors, []);
    const sorted = intervals.slice().sort((a, b) => a - b);
    const n = (v) => Number(v.toFixed(2));
    return { size, viewport: sizes[size], frames: intervals.length, medianMs: n(sorted[Math.floor(sorted.length / 2)]), p95Ms: n(sorted[Math.ceil(sorted.length * .95) - 1]), averageFps: n(1000 * intervals.length / intervals.reduce((a, b) => a + b)), over33ms: intervals.filter((v) => v > 33).length };
  } finally { await context.close(); }
}

async function record(browser) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 860 }, recordVideo: { dir: output, size: { width: 1366, height: 860 } } });
  const page = await context.newPage();
  const errors = await attachFixture(page);
  await openPage(page, 'landing', 'ar');
  await page.waitForTimeout(900);
  await page.evaluate(async () => {
    const end = document.getElementById('story').offsetTop + 60;
    await new Promise((done) => {
      let start;
      function move(time) {
        start ??= time;
        const p = Math.min((time - start) / 2800, 1);
        scrollTo(0, end * (p*p*(3 - 2*p)));
        if (p < 1) requestAnimationFrame(move); else done();
      }
      requestAnimationFrame(move);
    });
  });
  await page.locator('[data-phase="0"]').click();
  await page.waitForTimeout(650);
  await page.locator('[data-phase="1"]').click();
  await page.waitForTimeout(550);
  await page.locator('[data-phase="2"]').click();
  await page.waitForTimeout(650);
  await page.goto(`${origin}${base}enterprise.html?lang=ar`);
  await page.locator('[data-endpoint-filter]').selectOption('offline');
  await page.waitForTimeout(1000);
  assert.deepEqual(errors, []);
  await context.close();
  await page.video().saveAs(path.join(output, 'website-motion-ar.webm'));
  await page.video().delete();
}

async function main() {
  await fs.mkdir(output, { recursive: true });
  const browser = await playwright.chromium.launch({ headless: true, executablePath: process.env.BBA_CHROMIUM || undefined });
  try {
    for (const size of ['desktop', 'mobile']) {
      for (const locale of ['en', 'ar']) {
        await captureAndCheck(browser, 'landing', size, locale);
        await captureAndCheck(browser, 'enterprise', size, locale);
      }
    }
    await captureAndCheck(browser, 'landing', 'narrow', 'ar');
    await captureAndCheck(browser, 'enterprise', 'narrow', 'en');
    await checkReducedMotion(browser);
    await checkFilePreview(browser);
    const bytes = await Promise.all([...files.values()].map((entry) => fs.stat(path.join(repo, entry)).then((stat) => stat.size)));
    const metrics = { chromium: browser.version(), playwright: require(path.join(path.dirname(require.resolve(process.argv[2] || 'playwright')), 'package.json')).version, node: process.versions.node, host: `${process.platform} ${require('node:os').release()} ${process.arch}`, metrics: [await measure(browser, 'desktop'), await measure(browser, 'mobile')], localFilesBytes: bytes.reduce((a,b) => a+b) };
    await fs.writeFile(path.join(output, 'metrics.json'), JSON.stringify(metrics, null, 2));
    console.log(JSON.stringify(metrics));
    if (process.env.BBA_RECORD === '1') await record(browser);
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
