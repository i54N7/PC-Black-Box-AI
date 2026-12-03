const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.argv[2] || 'playwright');
const fixture = 'https://bba-fixture.test';
const htmlRoot = path.resolve(__dirname, '../../../BBA_V25_Deploy/web');
const store = 'bba.v21.simulated.v1';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('dialog', dialog => dialog.accept());
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== fixture) {
        errors.push('Unexpected network request to ' + url.origin);
        return route.abort();
      }
      if (url.pathname === '/api/account/me') {
        return route.fulfill({ status: 401, json: { error: 'sign_in' } });
      }
      const name = url.pathname === '/' ? 'index.html' : path.posix.basename(url.pathname);
      if (!(path.extname(name) in types)) return route.abort();
      return route.fulfill({ contentType: types[path.extname(name)], body: await fs.readFile(path.join(htmlRoot, name)) });
    });
    const openGuest = async () => {
      await page.locator('#enter-app').click();
      await page.locator('#bba-entry-guest').click();
      await page.locator('#app-shell').waitFor({ state: 'visible' });
      await page.locator('#app-shell').evaluate(el => new Promise(resolve => {
        if (!el.inert) resolve();
        else {
          const observer = new MutationObserver(() => {
            if (!el.inert) { observer.disconnect(); resolve(); }
          });
          observer.observe(el, { attributes: true, attributeFilter: ['inert'] });
        }
      }));
    };
    const records = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), store);
    await page.goto(fixture);
    await openGuest();
    await page.locator('.topbar [data-target=logs]').click();
    await page.locator('#replay-run').click();
    const storedId = (await records()).incidents.at(-1).id;
    assert.match(await page.locator('[data-key=logNote]').textContent(), /بعد إعادة التحميل/);
    await page.reload();
    await openGuest();
    assert.equal(await page.locator('#replay-select').inputValue(), storedId);
    assert.equal(await page.locator('html').getAttribute('lang'), 'ar');
    await page.locator('.topbar [data-target=logs]').click();
    await page.locator('#log-record').click();
    await page.locator('#clear-logs').click();
    assert.deepEqual((await records()).samples, []);
    assert.equal((await records()).incidents.at(-1).id, storedId);
    await page.locator('#log-record').click();
    await page.locator('#log-record').click();
    const newSamples = (await records()).samples;
    assert(newSamples.length > 0);
    await page.locator('#replay-clear').click();
    assert.deepEqual((await records()).incidents, []);
    assert.deepEqual((await records()).samples, newSamples);
    await page.locator('#language').click();
    assert.match(await page.locator('[data-key=logNote]').textContent(), /survive reload and sign-out/);
    assert.match(await page.locator('[data-key=limits]').textContent(), /local rules/);
    assert.match(await page.locator('[data-key=limits]').textContent(), /model provider/);
    assert.match(await page.locator('[data-key=displayPrefs]').textContent(), /applies to this page/);
    assert.deepEqual(errors, []);
    console.log('PASS guest replay survives reload; each clear action preserves the other records; AR/EN disclosures match');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
