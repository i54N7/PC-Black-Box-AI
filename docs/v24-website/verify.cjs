const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const playwright = require(process.argv[2] || 'playwright');

const output = path.resolve(process.argv[3] || 'review');
const repo = path.resolve(__dirname, '../..');
const origin = 'https://bba-website.test';
const base = '/docs/v24-website/';
const files = new Map([ ...['index.html', 'enterprise.html', 'workspace.html', 'workspace.css', 'workspace.js', 'site.css', 'site.js', 'aircraft-scene.js'].map((file) => [base + file, base.slice(1) + file]),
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
  const highResolution = process.env.BBA_PRODUCT === '1';
  const context = await browser.newContext({ viewport: sizes[size], ...devices[size], ...(highResolution ? { deviceScaleFactor: 2 } : {}) });
  try {
    const page = await context.newPage();
    const errors = await attachFixture(page);
    await openPage(page, view, locale);
    await assertLayout(page, locale);
    await page.keyboard.press('Tab');
    assert(await page.locator('.skip').evaluate((item) => item === document.activeElement));
    await page.locator('h1').click();
    await page.evaluate(() => new Promise((done) => { scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(done)); }));
    if (size !== 'narrow') await page.screenshot({ path: path.join(output, `${view}-${size}-${locale}.png`), fullPage: true, scale: highResolution ? 'device' : 'css' });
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
      assert(await page.locator('[data-plot="fleet"]').isVisible());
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

async function openProduct(page, view, locale) {
  await page.goto(`${origin}${base}workspace.html?view=${view}&lang=${locale}`, { waitUntil: 'load' });
  await page.locator(`[data-workspace-view="${view}"] h1`).waitFor();
  await page.waitForFunction((lang) => document.documentElement.lang === lang, locale);
}

async function captureProduct(browser, view, size, locale) {
  const context = await browser.newContext({ viewport: sizes[size], ...devices[size], deviceScaleFactor: 2 });
  try {
    const page = await context.newPage();
    const errors = await attachFixture(page);
    const active = page.locator(`[data-workspace-view="${view}"]`);
    await openProduct(page, view, locale);
    await assertLayout(page, locale);
    assert.equal(await page.locator(`[data-workspace-link="${view}"]`).getAttribute('aria-current'), 'page');
    await page.keyboard.press('Tab');
    assert(await page.locator('.skip').evaluate((item) => item === document.activeElement));
    await active.locator('h1').click();
    if (size !== 'narrow') await page.screenshot({path: path.join(output,`${view}-${size}-${locale}.png`),fullPage:true});
    assert(await active.locator('[data-plot]:visible').first().evaluate((node) => node.getContext('2d').getImageData(0,0,node.width,node.height).data.some(Boolean)));
    if (view === 'dashboard') {
      await active.locator('[data-fixture]').selectOption('export');
      assert.equal(await active.locator('.product-metrics [data-metric="ram"]').textContent(), '17.2 GB');
      for (const state of ['loading', 'empty', 'error']) {
        await active.locator('[data-state]').selectOption(state);
        assert(await active.locator('[data-state-panel]').isVisible());
        assert(await active.locator('[data-data-region]').isHidden());
      }
      await active.locator('[data-state-panel] button').click();
      assert(await active.locator('[data-data-region]').isVisible());
    } else if (view === 'performance') {
      await active.locator('[data-fixture]').selectOption('export');
      assert.equal(await active.locator('[data-metric="p95"]').textContent(), '36 ms');
      const tabs = active.getByRole('tab');
      await tabs.first().focus();
      await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
      assert.equal(await active.locator('[data-analysis="benchmark"]').getAttribute('aria-selected'), 'true');
      assert(await active.locator('[data-analysis-panel="benchmark"]').isVisible());
      await active.locator('[data-analysis="compare"]').click();
      assert(await active.locator('[data-plot="compare"]').isVisible());
      await page.keyboard.press('End');
      assert(await active.locator('[data-analysis-panel="sensors"]').isVisible());
      assert.equal(await active.locator('[data-metric="gpu"]').textContent(), '71%');
    } else {
      await active.locator('[data-native="export"]').click();
      assert.equal(await active.locator('[data-native="export"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await active.locator('[data-native-title]').textContent(), locale === 'ar' ? 'ارتفاع حمل الرسوم' : 'GPU load increase');
    }
    await page.locator('[data-theme-toggle]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.locator('[data-language-toggle]').click();
    await assertLayout(page, locale === 'ar' ? 'en' : 'ar');
    assert.deepEqual(errors, []);
    console.log(`PASS product ${view} ${size} ${locale}: chart, sample controls, layout, keyboard and themes`);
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
    await page.locator('.site-header a[href*="workspace.html"]').click();
    await page.locator('[aria-current="page"][data-workspace-link="dashboard"]').waitFor();
    assert(await page.locator('[data-plot="load"]').isVisible());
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

async function recordProduct(browser) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 950 }, recordVideo: { dir: output, size: { width: 1400, height: 950 } } });
  const page = await context.newPage();
  try {
    const errors = await attachFixture(page);
    await openProduct(page, 'dashboard', 'ar');
    await page.waitForTimeout(1100);
    await page.locator('[data-workspace-view="dashboard"] [data-fixture]').selectOption('export');
    await page.waitForTimeout(1000);
    await page.locator('[data-workspace-link="performance"]').click();
    await page.locator('[data-plot="frame"]').waitFor();
    await page.waitForTimeout(1000);
    await page.locator('[data-analysis="compare"]').click();
    await page.waitForTimeout(1000);
    await page.locator('[data-analysis="sensors"]').click();
    await page.waitForTimeout(760);
    await page.locator('[data-workspace-link="windows"]').click();
    await page.locator('[data-native="export"]').click();
    await page.waitForTimeout(1100);
    await page.locator('.product-side a[href*="enterprise.html"]').click();
    await page.locator('[data-endpoint-filter]').selectOption('review');
    await page.waitForTimeout(1200);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  await page.video().saveAs(path.join(output, 'product-ui-ar.webm'));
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
    if (process.env.BBA_PRODUCT === '1') {
      for (const view of ['dashboard', 'performance', 'windows']) {
        for (const size of ['desktop', 'mobile']) {
          for (const locale of ['en', 'ar']) await captureProduct(browser, view, size, locale);
        }
        await captureProduct(browser, view, 'narrow', 'ar');
      }
    }
    const bytes = await Promise.all([...files.values()].map((entry) => fs.stat(path.join(repo, entry)).then((stat) => stat.size)));
    const metrics = { chromium: browser.version(), playwright: require(path.join(path.dirname(require.resolve(process.argv[2] || 'playwright')), 'package.json')).version, node: process.versions.node, host: `${process.platform} ${require('node:os').release()} ${process.arch}`, metrics: [await measure(browser, 'desktop'), await measure(browser, 'mobile')], localFilesBytes: bytes.reduce((a,b) => a+b) };
    await fs.writeFile(path.join(output, 'metrics.json'), JSON.stringify(metrics, null, 2));
    console.log(JSON.stringify(metrics));
    if (process.env.BBA_RECORD === '1') await record(browser);
    if (process.env.BBA_RECORD_PRODUCT === '1') await recordProduct(browser);
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
