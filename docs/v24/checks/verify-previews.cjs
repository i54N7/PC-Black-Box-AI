const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.argv[2] || 'playwright');
const previewRoot = path.resolve(__dirname, '../previews');
const screenshots = process.argv[3] ? path.resolve(process.argv[3]) : null;

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    if (screenshots) await fs.mkdir(screenshots, { recursive: true });
    for (const [view, english, arabic] of [
      ['landing', 'Understand your PC’s performance.', 'افهم أداء جهازك.'],
      ['personal', 'Performance overview', 'لوحة الأداء'],
    ]) {
      for (const [size, width, height, language] of [
        ['desktop', 1440, 960, 'en'],
        ['tablet', 834, 1112, 'ar'],
        ['mobile', 390, 844, 'ar'],
      ]) {
        const page = await browser.newPage({
          viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: 1,
        });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', req => errors.push(req.url()));
        page.on('request', req => {
          if (!req.url().startsWith('file:')) errors.push('Unexpected external request');
        });
        await page.goto(pathToFileURL(path.join(previewRoot, view + '.html')).href + '?lang=' + language);
        await page.waitForLoadState('networkidle');
        assert.equal(await page.locator('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
        assert.equal(await page.locator('h1').innerText(), language === 'ar' ? arabic : english);
        assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '#main');
        await page.evaluate(() => document.activeElement.blur());
        if (view === 'personal') {
          assert(await page.locator('canvas').evaluate(node => node.width > 0 && node.height > 0));
          assert(await page.locator('.evidence img').evaluate(node => node.complete && node.naturalWidth > 0));
        }
        if (screenshots && size !== 'tablet') {
          await page.screenshot({ path: path.join(screenshots, 'bba-' + view + '-' + size + '.png'), fullPage: true });
        }
        await page.locator('.locale').click();
        assert.equal(await page.locator('h1').innerText(), language === 'ar' ? english : arabic);
        assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
        assert.deepEqual(errors, []);
        console.log('PASS', view, size, 'language switch, keyboard focus, layout, no external requests');
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
