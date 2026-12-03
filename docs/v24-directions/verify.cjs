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
  '/BBA_V25_Deploy/web/night-flight.jpg': 'BBA_V25_Deploy/web/night-flight.jpg',
  '/BBA_V25_Deploy/web/saker-official.jpg': 'BBA_V25_Deploy/web/saker-official.jpg',
};
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const views = [
  ['flight', /When it spikes/, /وقت الارتفاع/],
  ['story', /Every spike/, /كل ارتفاع/],
  ['console', /Recorder console/, /مركز تسجيل الحوادث/],
  ['notebook', /Incident notebook/, /دفتر الحوادث/],
  ['enterprise', /Endpoint posture/, /حالة الأجهزة المؤسسية/],
];

async function verify(page, key, english, arabic, device, language) {
  const failures = [];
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

(async () => {
  if (output) await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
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
