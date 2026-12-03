const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.argv[2] || 'playwright');
const output = process.argv[3] ? path.resolve(process.argv[3]) : null;

const concepts = [
  ['landing', /Your PC,/, /أداء جهازك/],
  ['personal', /Performance overview/, /لوحة الأداء/],
  ['benchmark', /Configure a benchmark/, /جهّز اختبار الأداء/],
  ['process', /What changed during the spike/, /وش تزامن مع الارتفاع/],
  ['enterprise', /Fleet posture/, /حالة الأجهزة المؤسسية/],
];

function conceptUrl(view, lang) {
  const file = view === 'enterprise' ? 'enterprise.html' : 'index.html';
  return pathToFileURL(path.join(__dirname, file)).href + '?lang=' + lang + '&view=' + view;
}

async function checkInteraction(page, view, ar) {
  if (view === 'personal') {
    await page.locator('[data-event=end]').click();
    assert.match(await page.locator('.event-detail').textContent(), /62/);
    assert.equal(await page.locator('[data-event=end]').getAttribute('aria-pressed'), 'true');
  }
  if (view === 'benchmark') {
    await page.locator('[data-workload=gpu]').click();
    assert.equal(await page.locator('[data-method-title]').textContent(), 'GPU');
    assert(await page.locator('.runbar button').first().isDisabled());
    assert.equal(await page.locator('progress').getAttribute('value'), '0');
  }
  if (view === 'process') {
    assert.match(await page.locator('.status-band').textContent(), ar ? /ما فيه جمع/ : /No collection/);
  }
  if (view === 'enterprise') {
    assert.match(await page.locator('.status-band').textContent(), ar ? /ما فيه Endpoint/ : /No endpoints connected/);
    await page.locator('nav a[href="#audit"]').click();
    assert.equal(new URL(page.url()).hash, '#audit');
  }
}

(async () => {
  if (output) await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [view, english, arabic] of concepts) {
      for (const [device, width, height, lang] of [['desktop', 1440, 1000, 'en'], ['mobile', 390, 844, 'ar']]) {
        const ar = lang === 'ar';
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
        const faults = [];
        page.on('pageerror', error => faults.push(error.message));
        page.on('requestfailed', request => faults.push(request.url()));
        page.on('request', request => {
          if (!request.url().startsWith('file:')) faults.push('Unexpected external request');
        });
        await page.goto(conceptUrl(view, lang), { waitUntil: 'networkidle' });
        assert.match(await page.locator('h1').innerText(), ar ? arabic : english);
        assert.equal(await page.locator('html').getAttribute('dir'), ar ? 'rtl' : 'ltr');
        assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '#main');
        await page.evaluate(() => document.activeElement.blur());
        if (output) {
          await page.screenshot({ path: path.join(output, view + '-' + device + '.png'), fullPage: true });
        }
        await checkInteraction(page, view, ar);
        await page.locator('.locale').click();
        assert.match(await page.locator('h1').innerText(), ar ? english : arabic);
        assert.equal(await page.locator('html').getAttribute('dir'), ar ? 'ltr' : 'rtl');
        assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
        assert.deepEqual(faults, []);
        console.log('PASS', view, device, 'direction, keyboard, fixture state and layout');
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
