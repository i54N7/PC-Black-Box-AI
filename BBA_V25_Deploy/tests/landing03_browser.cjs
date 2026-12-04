const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const readline = require('node:readline');
const { chromium } = require(process.argv[2] || 'playwright');

const BASE = 'https://bba-landing-review.test';
const ARCHIVE = process.argv[3];
const OUTPUT = path.resolve(process.argv[4] || 'landing03-evidence');
const AUTH = '/api/account/';
const SECRET_FIXTURE = 'Review-fixture-Only1';

function fixture() {
  const child = spawn(process.env.BBA_PYTHON || 'python', ['-B', path.join(__dirname, 'landing03_fixture.py'), ARCHIVE], { stdio: ['pipe', 'pipe', 'inherit'] });
  const pending = [];
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    const job = pending.shift();
    try { job.resolve(JSON.parse(line)); } catch (error) { job.reject(error); }
  });
  child.on('close', (code) => { for (const job of pending.splice(0)) job.reject(new Error(`Fixture exited: ${code}`)); });
  return { run: (request) => new Promise((resolve, reject) => {
    pending.push({ resolve, reject });
    child.stdin.write(JSON.stringify(request)+'\n');
  }), close: () => child.stdin.end() };
}

async function attach(context, backend) {
  const audit = { requests: [], accountResponses: [], unexpected: [], errors: [], failNextMe: false };
  await context.route('**/*', async (route) => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== BASE) { audit.unexpected.push(url.origin); await route.abort(); return; }
    const headers = await request.allHeaders();
    audit.requests.push(url.pathname);
    if (audit.failNextMe && url.pathname === AUTH+'me') {
      audit.failNextMe = false;
      await route.abort('failed');
      return;
    }
    const result = await backend.run({path:url.pathname, query:url.search.slice(1), method:request.method(), body:request.postData() || '', origin:headers.origin, cookie:headers.cookie});
    if (url.pathname.startsWith(AUTH)) audit.accountResponses.push([url.pathname, result.status, !!headers.cookie]);
    const responseHeaders = {};
    const cookies = [];
    for (const [key, value] of result.headers) {
      if (key.toLowerCase() !== 'set-cookie') { responseHeaders[key] = value; continue; }
      assert(/; Secure; HttpOnly; SameSite=Strict$/.test(value));
      cookies.push(value);
    }
    if (cookies.length) responseHeaders['set-cookie'] = cookies.join('\n');
    await route.fulfill({ status:result.status, headers:responseHeaders, body:Buffer.from(result.body,'base64') });
  });
  context.on('page', (page) => {
    page.on('pageerror', (error) => audit.errors.push(error.message));
    page.on('console', (message) => {
      if (message.type()==='error' && /Content Security Policy|Refused to apply|Refused to execute/.test(message.text())) audit.errors.push(message.text());
    });
  });
  return audit;
}

async function open(page) {
  const result = await page.goto(BASE+'/landing-03/');
  assert.equal(result.status(),200);
  assert.equal(result.headers()['cache-control'],'no-store');
  assert(!result.headers()['content-security-policy'].includes('unsafe-inline'));
  await page.waitForFunction(() => document.getElementById('sidebar').children.length>0);
}

async function waitText(locator, expected) {
  await locator.evaluate((element, text) => new Promise((resolve,reject) => {
    if (element.textContent.includes(text)) { resolve(); return; }
    const timer=setTimeout(()=>{observer.disconnect();reject(Error('Expected message: '+text));},4500);
    const observer=new MutationObserver(()=>{
      if (element.textContent.includes(text)) { clearTimeout(timer); observer.disconnect(); resolve(); }
    });
    observer.observe(element,{subtree:true,childList:true,characterData:true});
  }),expected);
}

const dialog = (page) => page.locator('#bba-account');
const button = (page, id) => page.locator('#'+id);

async function login(page, name='alice', alreadyOpen=false) {
  if (!alreadyOpen) {
    await button(page,'l03-sign-in').click();
    await dialog(page).waitFor();
  }
  await page.waitForFunction(() => !document.querySelector('#bba-account-submit').disabled);
  await button(page,'bba-account-email').fill(`${name}@bba.test`);
  await button(page,'bba-account-password').fill(SECRET_FIXTURE);
  await button(page,'bba-account-submit').click();
  await dialog(page).waitFor({state:'hidden'});
  await waitText(button(page,'l03-session-notice'),'No device is connected');
}

async function logout(page) {
  if (!await dialog(page).isVisible()) await button(page,'bba-account-open').click();
  await button(page,'bba-account-logout').click();
  await dialog(page).waitFor({state:'hidden'});
  await waitText(button(page,'l03-session-notice'),'guest mode');
}

async function browserCase(browser, backend, viewport, name) {
  const context = await browser.newContext({viewport,reducedMotion:'reduce'});
  try {
    const audit = await attach(context,backend);
    const page = await context.newPage();
    await open(page);
    assert(!await page.locator('body').evaluate(node=>node.classList.contains('cinema-motion-enabled')));
    await page.screenshot({path:path.join(OUTPUT,`after-${name}.png`)});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await button(page,'lang').click();
    assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
    await button(page,'openApp').click();
    await waitText(button(page,'l03-session-notice'),'أنت الآن في وضع الزائر');
    assert.equal(audit.requests.filter((request)=>request.startsWith(AUTH)).length,0);
    assert(await button(page,'import').isDisabled());
    assert(await page.locator('#content .chart').count()>0);
    await page.locator('#content [data-period]').first().click();
    await page.locator('#content [data-point]').first().click();
    await button(page,'theme').evaluate((node)=>node.click());
    assert(await page.locator('body').evaluate((el)=>el.classList.contains('light')));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await button(page,'theme').evaluate((node)=>node.click());
    await page.screenshot({path:path.join(OUTPUT,`guest-${name}-ar.png`)});
    const journey = (view) => page.locator(`[data-journey="${view}"]`);
    const mvp = button(page,'l03-mvp');
    await journey('Performance').click();
    await waitText(mvp,'حرارة المعالج · غير متاحة');
    assert(await button(page,'import').isDisabled());
    await journey('Incident replay').click();
    await waitText(mvp,'CPU 81%');
    await page.screenshot({path:path.join(OUTPUT,`mvp-incidents-${name}-ar.png`)});
    await journey('SAKER AI').click();
    await waitText(mvp,'السبب غير محدد');
    assert(await journey('SAKER AI').evaluate((node)=>node===document.activeElement));
    await page.screenshot({path:path.join(OUTPUT,`mvp-saker-${name}-ar.png`)});
    await journey('Overview').click();
    await page.locator('[data-mode="enterprise"]').first().click();
    await waitText(button(page,'l03-workspace-access'),'بيانات اصطناعية');
    assert((await button(page,'content').textContent()).includes('FIN-04'));
    await page.screenshot({path:path.join(OUTPUT,`enterprise-${name}-ar.png`)});
    await page.locator('[data-mode="personal"]').first().click();
    await button(page,'back').click();
    await button(page,'l03-windows-download').click();
    assert.equal(new URL(page.url()).pathname, '/landing-03/download/');
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    assert.equal(await page.locator('a[download],a[href$=".exe"],a[href$=".msi"]').count(),0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.screenshot({path:path.join(OUTPUT,`download-${name}-ar.png`)});
    await button(page,'l03-download-lang').click();
    await page.waitForFunction(()=>document.documentElement.dir==='ltr');
    await waitText(page.locator('[data-download-lang="en"] .notice'),'Download is unavailable');
    await button(page,'l03-download-lang').click();
    await button(page,'l03-download-home').click();
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    await button(page,'lang').click();
    assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
    await button(page,'l03-sign-in').click();
    await button(page,'bba-account-submit').waitFor();
    await page.waitForFunction(() => !document.querySelector('#bba-account-submit').disabled);
    await page.screenshot({path:path.join(OUTPUT,`sign-in-${name}-en.png`)});
    await login(page,'alice',true);
    const cookies = (await context.cookies()).filter((cookie)=>cookie.name.startsWith('__Host-bba-'));
    assert.equal(cookies.length,2);
    assert(cookies.every((cookie)=>cookie.secure&&cookie.httpOnly&&cookie.sameSite==='Strict'&&cookie.path==='/'));
    assert(!await page.evaluate(()=>document.cookie.includes('__Host-bba-')));
    await page.reload();
    await waitText(button(page,'l03-sign-in'),'My account');
    await button(page,'openApp').click();
    try { await waitText(button(page,'l03-session-notice'),'No device is connected'); }
    catch (error) {
      const state = await page.evaluate(()=>({lang:document.documentElement.lang,
        workspace:document.body.classList.contains('workspace-open'),open:document.getElementById('bba-account').open,
        notice:document.getElementById('l03-session-notice').textContent}));
      throw new Error(`Session restore failed: ${JSON.stringify({responses:audit.accountResponses.slice(-5),state,errors:audit.errors})}`,{cause:error});
    }
    assert(await button(page,'import').isEnabled());
    await page.screenshot({path:path.join(OUTPUT,`account-${name}-en.png`)});
    await page.locator('[data-mode="enterprise"]').first().click();
    await waitText(button(page,'l03-workspace-access'),'does not grant organization access');
    assert(!(await button(page,'content').textContent()).includes('FIN-04'));
    assert(await button(page,'import').isDisabled());
    await page.locator('[data-mode="personal"]').first().click();
    await page.locator('#sidebar [data-view="Devices"]').click();
    await page.getByRole('button',{name:'My account devices'}).click();
    const deviceTab = button(page,'cloud-tab-devices');
    await deviceTab.waitFor();
    assert.equal(await deviceTab.getAttribute('aria-selected'),'true');
    await button(page,'bba-account-close').click();
    await page.locator('#sidebar [data-view="Overview"]').click();
    await journey('Incident replay').click();
    assert(!(await mvp.textContent()).includes('81%'));
    await button(page,'import').click();
    const readings = [{timestamp:'2026-01-01T00:00:00.000Z',cpu:58,cpuTempC:74},
      {timestamp:'2026-01-01T00:01:00.000Z',cpu:82,cpuTempC:91},
      {timestamp:'2026-01-01T00:02:00.000Z',cpu:83,cpuTempC:92}];
    await button(page,'logfile').setInputFiles({name:'offline-fixture.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({readings}))});
    await waitText(button(page,'state'),'Imported file');
    await waitText(mvp,'CPU 82%');
    assert.equal(await mvp.locator('li').count(), 2);
    await journey('Performance').click();
    await waitText(mvp,'92 °C');
    const exportReady = page.waitForEvent('download');
    await button(page,'l03-save-readings').click();
    const download = await exportReady;
    const exportedFile = await download.path();
    assert.deepEqual(JSON.parse(await fs.readFile(exportedFile,'utf8')),{readings});
    await button(page,'import').click();
    await button(page,'logfile').setInputFiles(exportedFile);
    await waitText(mvp,'92 °C');
    await download.delete();
    await logout(page);
    assert.equal((await context.cookies()).filter((c)=>c.name.startsWith('__Host-bba-')).length,0);
    await waitText(button(page,'state'),'Design sample');
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    assert(!(await mvp.textContent()).includes('92 °C'));
    console.log(`PASS ${name}: Arabic/English, guest and account isolation, chart, incidents, SAKER, JSON, Personal devices, Enterprise access states, Windows download, logout`);
  } finally { await context.close(); }
}

async function browserAccountCases(browser, backend) {
  const context = await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce'});
  try {
    const audit = await attach(context,backend), page = await context.newPage();
    await open(page);
    await button(page,'l03-sign-in').click();
    await button(page,'bba-account-signup').click();
    await button(page,'bba-account-email').fill('alice@bba.test');
    await button(page,'bba-account-password').fill(SECRET_FIXTURE);
    await button(page,'bba-account-submit').click();
    await button(page,'bba-account-code').fill('123456');
    await button(page,'bba-account-submit').click();
    await dialog(page).waitFor({state:'hidden'});
    await logout(page);
    await button(page,'bba-account-open').click();
    await button(page,'bba-account-recover').click();
    await button(page,'bba-account-email').fill('alice@bba.test');
    await button(page,'bba-account-submit').click();
    await button(page,'bba-account-code').fill('123456');
    await button(page,'bba-account-submit').click();
    await button(page,'bba-account-password').fill('Review-fixture-New1');
    await button(page,'bba-account-submit').click();
    await waitText(button(page,'bba-account-status'),'Password updated.');
    await button(page,'bba-google').click();
    await waitText(button(page,'bba-account-status'),'Google sign-in is not enabled');
    assert(page.url().startsWith(BASE+'/landing-03/'));
    await button(page,'bba-account-close').click();
    audit.failNextMe = true;
    await button(page,'bba-account-open').click();
    await waitText(button(page,'bba-account-status'),'Unable to complete.');
    await button(page,'bba-account-close').click();
    await button(page,'back').click();
    await login(page);
    const refreshed = page.waitForResponse((response) => response.url() === BASE+AUTH+'memory' && response.status() === 200);
    await button(page,'bba-account-open').click();
    await refreshed;
    await waitText(button(page,'cloud-status'),'Cloud memory refreshed.');
    await page.waitForFunction(() => !document.querySelector('#cloud-refresh').disabled);
    await context.clearCookies();
    await button(page,'cloud-refresh').click();
    await waitText(button(page,'bba-account-status'),'Session expired');
    await button(page,'bba-account-close').click();
    await waitText(button(page,'l03-session-notice'),'guest mode');
    assert(await button(page,'import').isDisabled());
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log('PASS account flows: signup, verification, recovery, unavailable Google, network failure, expired session');
  } finally { await context.close(); }
}

async function motionCase(browser, backend, viewport, label) {
  const context = await browser.newContext({viewport,reducedMotion:'no-preference'});
  try {
    const audit = await attach(context,backend);
    const page = await context.newPage();
    await open(page);
    await page.waitForFunction(()=>document.body.classList.contains('cinema-motion-enabled'));
    const transforms = () => ['.cinema-plate','.intro','#product'].map(selector=>getComputedStyle(document.querySelector(selector)).transform);
    const initial = await page.evaluate(transforms);
    await page.screenshot({path:path.join(OUTPUT,`cinema-hero-${label}.png`)});
    await page.mouse.wheel(0,225);
    await page.waitForFunction((before)=>window.scrollY>0 && ['.cinema-plate','.intro','#product']
      .every((selector,i)=>getComputedStyle(document.querySelector(selector)).transform!==before[i]),initial,{timeout:5000});
    const sample = await page.evaluate(async () => {
      const marks = [];
      await new Promise((done) => {
        requestAnimationFrame(function tick(time) {
          marks.push(time);
          const elapsed = time - marks[0];
          window.scrollTo(0,Math.min(130, elapsed / 6));
          if (elapsed < 800) requestAnimationFrame(tick);
          else done();
        });
      });
      const intervals = marks.slice(1).map((time,i)=>time-marks[i]).sort((a,b)=>a-b);
      return {frames:intervals.length, fps:Number((1000*intervals.length/(marks.at(-1)-marks[0])).toFixed(1)),
        p95Ms:Number(intervals[Math.ceil(intervals.length*0.95)-1].toFixed(1))};
    });
    const originalProduct = await page.locator('#product').elementHandle();
    await page.evaluate(()=>window.scrollTo(0,document.querySelector('.cinema-sequence').offsetHeight-innerHeight));
    await page.waitForFunction(()=>document.querySelector('.cinema-stage').classList.contains('cinema-revealed'));
    await page.screenshot({path:path.join(OUTPUT,`cinema-reveal-${label}.png`)});
    await page.locator('.cinema-enter').click();
    assert(await originalProduct.evaluate(node=>node===document.getElementById('product')));
    await page.waitForFunction(()=>document.documentElement.dataset.flightTransition==='enter');
    await page.waitForFunction(()=>document.body.classList.contains('workspace-open')&&!document.documentElement.dataset.flightTransition);
    const performance = page.locator('#sidebar [data-view="Performance"]');
    await performance.click();
    await page.waitForFunction(()=>document.querySelector('.cinema-indicator').getAnimations().length>0);
    assert.equal(await performance.getAttribute('aria-current'),'page');
    const reading = page.locator('#cinema-reading-index');
    const latest = await reading.getAttribute('aria-valuetext');
    await reading.press('Home');
    assert.notEqual(await reading.getAttribute('aria-valuetext'),latest);
    const retained=await reading.getAttribute('aria-valuetext');
    await page.locator('#sidebar [data-view="Overview"]').click();
    await performance.click();
    assert.equal(await reading.getAttribute('aria-valuetext'),retained);
    await page.screenshot({path:path.join(OUTPUT,`cinema-workspace-${label}.png`)});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.body.classList.contains('cinema-motion-enabled'));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#sidebar [data-view="Benchmark"]').click();
    await page.waitForFunction(()=>!document.body.classList.contains('cinema-motion-enabled'));
    await page.locator('#sidebar [data-view="Performance"]').click();
    const detailButton=page.locator('.dashheader [data-action="details"]');
    await detailButton.click();
    assert(await page.locator('#detail').isVisible());
    await page.keyboard.press('Escape');
    assert(await detailButton.evaluate(node=>node===document.activeElement));
    await page.waitForFunction(()=>document.body.classList.contains('cinema-motion-enabled'));
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('bba:benchmark-state',{detail:true})));
    await page.waitForFunction(()=>!document.body.classList.contains('cinema-motion-enabled'));
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS cinematic ${label}: coordinated scroll, shared layout, tabs, keyboard chart, reduced-motion, benchmark pause, CSP; rAF ${JSON.stringify(sample)}`);
  } finally { await context.close(); }
}

async function productRoundTrip(browser,backend,viewport,ar) {
  const context=await browser.newContext({viewport,reducedMotion:'no-preference'});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    await open(page);
    if(ar) await button(page,'lang').click();
    const origin=page.locator(ar?'.intro [data-cinema-entry]':'.navlinks [data-cinema-entry]');
    const settle=(open)=>page.waitForFunction(expected=>document.body.classList.contains('workspace-open')===expected
        &&!document.documentElement.dataset.flightTransition,open);
    const product=await page.locator('#product').elementHandle();
    await origin.press('Enter');
    await settle(true);
    const view=page.locator('#sidebar [data-view="Performance"]');
    await view.click();
    const reading=page.locator('#cinema-reading-index');
    await reading.press('Home');
    const before=await reading.getAttribute('aria-valuetext');
    await button(page,'back').click();
    await settle(false);
    assert(await origin.evaluate(node=>node===document.activeElement));
    assert(await product.evaluate(node=>node===document.getElementById('product')));
    await page.evaluate(()=>window.scrollTo(0, Math.round((document.querySelector('.cinema-sequence').offsetHeight-innerHeight)*.82)));
    await page.waitForFunction(()=>document.querySelector('.cinema-stage').classList.contains('cinema-revealed'));
    const position=await page.evaluate(()=>scrollY);
    await page.locator('.cinema-enter').click();
    await settle(true);
    assert.equal(await reading.getAttribute('aria-valuetext'),before);
    await button(page,'back').click();
    await settle(false);
    assert(Math.abs((await page.evaluate(()=>scrollY))-position)<3);

    await button(page,'openApp').evaluate(node=>{node.click();node.click();});
    await page.waitForFunction(()=>document.body.classList.contains('workspace-open'));
    await button(page,'back').evaluate(node=>node.click());
    await page.setViewportSize({width:viewport.width-20,height:viewport.height});
    await settle(false);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS Product ${ar?'RTL mobile':'LTR desktop'}: keyboard, preserved sample and scroll, repeat requests, reversal and resize`);
  } finally {await context.close();}
}

async function motionFallbackCase(browser,backend) {
  const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
  try {
    await context.addInitScript(()=>{Object.defineProperty(document,'startViewTransition',{value:undefined});});
    const audit=await attach(context,backend);
    const page=await context.newPage();
    await open(page);
    const shared=await page.locator('#product').elementHandle();
    await page.locator('.navlinks [data-cinema-entry]').click();
    await page.waitForFunction(()=>document.body.classList.contains('workspace-open')
      &&document.getElementById('product').getAnimations().some(motion=>motion.playState==='running'));
    await button(page,'back').evaluate(node=>node.click());
    await page.waitForFunction(()=>!document.body.classList.contains('workspace-open')&&!document.documentElement.dataset.flightTransition);
    assert(await shared.evaluate(node=>node===document.getElementById('product')));
    assert.deepEqual(audit.errors,[]);
    console.log('PASS Product fallback: measured FLIP and mid-transition return');
  } finally {await context.close();}
}

async function overviewsCase(browser, backend, viewport, label) {
  const context = await browser.newContext({viewport,reducedMotion:'reduce'});
  try {
    const audit = await attach(context,backend);
    const page = await context.newPage();
    await open(page);
    await page.locator('.l03-overview-links [data-l03-public-overview="personal"]').click();
    assert.equal(new URL(page.url()).pathname,'/landing-03/personal');
    assert.equal(await page.title(),'BBA Personal');
    await page.locator('#l03-overview-details').waitFor({state:'attached'});
    await page.locator('#l03-overview-details').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(OUTPUT,`story-personal-${label}.png`)});
    const story=page.locator('#l03-overview-details');
    const first=story.getByRole('tab').first();
    await first.press('ArrowDown');
    assert.equal(await story.getByRole('tab').nth(1).getAttribute('aria-selected'),'true');
    const sample=story.locator('.flight-readout');
    const end=await sample.textContent();
    await story.getByRole('slider').press('Home');
    assert.notEqual(await sample.textContent(),end);
    await story.getByRole('tab').nth(1).press('Home');
    await page.screenshot({path:path.join(OUTPUT,`overview-personal-${label}-en.png`)});
    await page.locator('#l03-overview-details [data-cinema-workspace="Performance"]').click();
    await waitText(button(page,'l03-mvp'),'Fixed demo sample');
    assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),'Performance');
    await button(page,'back').click();
    await button(page,'lang').click();
    await page.locator('.l03-overview-links [data-l03-public-overview="enterprise"]').click();
    assert.equal(new URL(page.url()).pathname,'/landing-03/enterprise');
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    assert.equal(await page.title(),'BBA Enterprise');
    await page.locator('#l03-overview-details').waitFor({state:'attached'});
    const endpoint=page.locator('.flight-endpoint');
    await endpoint.nth(1).click();
    await page.screenshot({path:path.join(OUTPUT,`story-enterprise-${label}.png`)});
    assert.equal(await endpoint.nth(1).getAttribute('aria-pressed'),'true');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.screenshot({path:path.join(OUTPUT,`overview-enterprise-${label}-ar.png`)});
    await button(page,'openApp').click();
    await waitText(button(page,'l03-workspace-access'),'بيانات اصطناعية');
    assert.notEqual(await page.locator('#shell').evaluate(node=>getComputedStyle(node).getPropertyValue('--accent').trim()),'#75deec');
    assert.equal(audit.requests.filter((request)=>request.startsWith(AUTH)).length,0);
    await button(page,'back').click();
    await button(page,'lang').click();
    await login(page);
    await waitText(button(page,'l03-workspace-access'),'does not grant organization access');
    assert(!(await button(page,'content').textContent()).includes('FIN-04'));
    await page.goto(BASE+'/landing-03/enterprise');
    await waitText(button(page,'l03-sign-in'),'My account');
    await button(page,'openApp').click();
    await waitText(button(page,'l03-workspace-access'),'does not grant organization access');
    assert(!(await button(page,'content').textContent()).includes('FIN-04'));
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS product overviews ${label}: independent routes, bilingual navigation, guest previews, active session retained, no Enterprise privilege`);
  } finally { await context.close(); }
}

async function readabilityCase(browser, backend, ar) {
  const context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:'reduce'});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    await open(page);
    if (ar) await button(page,'lang').click();
    await page.evaluate(()=>document.fonts.ready);
    const size=(selector)=>page.locator(selector).first().evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
    const font=ar?'IBM Plex Sans Arabic':'Inter';
    assert(await page.evaluate(family=>[...document.fonts].some(face=>face.family.replaceAll('"','')===family&&face.status==='loaded'),font));
    assert(await page.evaluate(()=>devicePixelRatio===1&&visualViewport.scale===1));
    const headline=await size('.intro h1');
    assert(headline>=64 && headline<=96,`Headline ${headline}px`);
    assert(await size('.intro p')>=16);
    assert(await size('.navlinks a')>=15);
    await page.screenshot({path:path.join(OUTPUT,`readability-hero-${ar?'ar':'en'}.png`)});
    await button(page,'openApp').click();
    assert(await size('#sidebar button[data-view]')>=15);
    const heading=await size('.dashheader h2');
    assert(heading>=28&&heading<=36,`Dashboard heading ${heading}px`);
    const metric=await size('.metric strong');
    assert(metric>=32&&metric<=48,`Metric ${metric}px`);
    await page.locator('#sidebar [data-view="Performance"]').click();
    const chartLabels=(page)=>page.locator('#chart text').evaluateAll(labels=>labels.map(label=>{
      const transform=label.getScreenCTM();
      return parseFloat(getComputedStyle(label).fontSize)*Math.hypot(transform.a,transform.b);
    }));
    const labels=await chartLabels(page);
    assert(labels.length>0&&labels.every(pixels=>Math.round(pixels*100)/100>=14),JSON.stringify(labels));

    const ratings=()=>page.evaluate(()=>{
      const selectors=['.dashheader p','.metric strong','#sidebar button.selected','.l03-mvp-source','#chart svg text','.cinema-range-label'];
      const rgb=(value)=>value.match(/[\d.]+/g)?.map(Number);
      const luminance=(color)=>color.slice(0,3).reduce((sum,channel,i)=>{
        const unit=channel/255;
        return sum+[.2126,.7152,.0722][i]*(unit<=.04045?unit/12.92:((unit+.055)/1.055)**2.4);
      },0);
      const blend=(front,back)=>back.map((channel,i)=>front[i]*(front[3]??1)+channel*(1-(front[3]??1)));
      return selectors.map(selector=>{
        const node=document.querySelector(selector);
        const layers=[];
        for(let element=node;element;element=element.parentElement){
          const color=rgb(getComputedStyle(element).backgroundColor);
          if(color) layers.push(color);
          if(color&&(color[3]??1)===1) break;
        }
        const background=layers.reverse().reduce((back,front)=>blend(front,back),[255,255,255]);
        const style=getComputedStyle(node);
        const foreground=blend(rgb(node instanceof SVGElement?style.fill:style.color),background);
        const values=[luminance(foreground),luminance(background)].sort((one,two)=>one-two);
        return [selector,Number(((values[1]+.05)/(values[0]+.05)).toFixed(2))];
      });
    });
    const dark=await ratings();
    assert(dark.every(([,ratio])=>ratio>=4.5),JSON.stringify(dark));
    await button(page,'theme').click();
    const light=await ratings();
    assert(light.every(([,ratio])=>ratio>=4.5),JSON.stringify(light));
    await button(page,'theme').click();
    await page.screenshot({path:path.join(OUTPUT,`readability-console-${ar?'ar':'en'}.png`)});

    await page.locator('#sidebar [data-view="SAKER AI"]').click();
    const sample=page.locator('button[data-evidence-time]').first();
    const timestamp=await sample.getAttribute('data-evidence-time');
    await sample.click();
    assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),'Incident replay');
    const shown=page.locator('.cinema-reading');
    assert.equal(await shown.textContent(),timestamp.slice(11,16)+' UTC');
    assert((await page.locator('.eventline').textContent()).includes(timestamp.slice(11,16)));
    await page.locator('.cinema-replay-controls [data-step="1"]').click();
    assert.notEqual(await shown.textContent(),timestamp.slice(11,16)+' UTC');
    assert((await page.locator('.eventline').textContent()).includes(await shown.textContent()));
    await page.locator('#sidebar [data-view="Performance"]').click();
    await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
    assert(await size('#sidebar button[data-view]')>=30);
    assert(await size('.dashheader p')>=32);
    await page.waitForFunction(()=>document.querySelector('#chart text')?.getBoundingClientRect().height>26);
    const larger=await chartLabels(page);
    assert(larger.length>0&&larger.every(pixels=>Math.round(pixels*100)/100>=28),JSON.stringify(larger));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.screenshot({path:path.join(OUTPUT,`readability-200-${ar?'ar':'en'}.png`)});
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS 1920x1080 ${ar?'Arabic':'English'} at 100%: ${font}, sizes, minimum sampled contrast ${Math.min(...dark.concat(light).map(([,ratio])=>ratio))}:1; 200% reflow; linked Replay and evidence`);
  } finally {await context.close();}
}

async function record(browser, backend) {
  const context = await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'no-preference',
    recordVideo:{dir:OUTPUT,size:{width:1366,height:900}}});
  const page = await context.newPage();
  try {
    if (process.env.BBA_LANDING03_BASELINE_HTML) {
      await page.goto(pathToFileURL(path.resolve(process.env.BBA_LANDING03_BASELINE_HTML)).href);
      await page.waitForFunction(()=>document.querySelector('#sidebar').children.length>0);
      await page.waitForTimeout(900);
    }
    await attach(context,backend);
    await open(page);
    await page.waitForTimeout(900);
    await page.mouse.wheel(0,200);
    await page.waitForTimeout(850);
    await button(page,'openApp').click();
    await page.locator('[data-journey="Performance"]').click();
    await page.waitForTimeout(1100);
    await page.locator('[data-journey="Incident replay"]').click();
    await page.locator('#content [data-point]').last().click();
    await page.waitForTimeout(1100);
    await page.locator('[data-journey="SAKER AI"]').click();
    await page.waitForTimeout(1100);
    await page.locator('[data-mode="enterprise"]').first().click();
    await page.waitForTimeout(1000);
    await button(page,'back').click();
    await page.locator('.l03-overview-links [data-l03-public-overview="enterprise"]').click();
    await page.waitForTimeout(1300);
    await button(page,'l03-windows-download').click();
    await page.waitForTimeout(1000);
    await button(page,'l03-download-home').click();
    await button(page,'l03-sign-in').click();
    await page.waitForTimeout(1100);
  } finally { await context.close(); }
  await page.video().saveAs(path.join(OUTPUT,'landing03-account-review.webm'));
  await page.video().delete();
}

async function backendCases(backend) {
  const request=(action,body={},options={})=>backend.run({path:AUTH+action,method:'POST',body:JSON.stringify(body),...options});
  assert.equal((await request('me',{}, {origin:'https://separate-origin.test'})).status,403);
  assert.equal((await request('memory',{action:'list',data:{}})).status,401);
  const signed=await request('login',{email:'alice@bba.test',password:SECRET_FIXTURE});
  assert.equal(signed.status,200);
  const cookies=signed.headers.filter(([name])=>name==='Set-Cookie').map(([,value])=>{
    assert(/; Secure; HttpOnly; SameSite=Strict$/.test(value));return value.split(';')[0];
  }).join('; ');
  assert.equal((await request('memory',{action:'read',data:{id:'fixture-report-alice'}},{cookie:cookies})).status,200);
  assert.equal((await request('memory',{action:'read',data:{id:'fixture-report-bob'}},{cookie:cookies})).status,403);
  const asset=await backend.run({path:'/landing-03/',cookie:cookies});
  assert(asset.headers.some(([key,value])=>key==='Cache-Control'&&value==='no-store'));
  assert(!Buffer.from(asset.body,'base64').toString().includes('alice@bba.test'));
  const download=await backend.run({path:'/landing-03/download/'});
  assert.equal(download.status,200);
  assert(download.headers.some(([key,value])=>key==='Content-Type'&&value==='text/html; charset=utf-8'));
  const redirect=await backend.run({path:'/landing-03/download',query:'lang=ar&next=https://other.test'});
  assert.equal(redirect.status,308);
  assert(redirect.headers.some(([key,value])=>key==='Location'&&value==='/landing-03/download/?lang=ar'));
  console.log('PASS WSGI fixture: exact origin, guest denied, owner access, other owner denied, cookies, no account data in HTML');
}

(async()=>{
  const backend=fixture();
  const browser=await chromium.launch({headless:true,executablePath:process.env.BBA_CHROMIUM});
  try {
    await fs.mkdir(OUTPUT,{recursive:true});
    await backendCases(backend);
    await browserCase(browser,backend,{width:1440,height:960},'desktop');
    await browserCase(browser,backend,{width:390,height:844},'mobile');
    await browserAccountCases(browser,backend);
    await overviewsCase(browser,backend,{width:1440,height:960},'desktop');
    await overviewsCase(browser,backend,{width:390,height:844},'mobile');
    await readabilityCase(browser,backend,false);
    await readabilityCase(browser,backend,true);
    await motionCase(browser,backend,{width:1920,height:1080},'desktop');
    await motionCase(browser,backend,{width:390,height:844},'mobile viewport');
    await productRoundTrip(browser,backend,{width:1920,height:1080},false);
    await productRoundTrip(browser,backend,{width:390,height:844},true);
    await motionFallbackCase(browser,backend);
    if (process.env.BBA_RECORD_L03 === '1') await record(browser,backend);
    console.log(`PASS integration verification, Chromium ${browser.version()}`);
  } finally { await browser.close(); backend.close(); }
})().catch((error)=>{console.error(error);process.exitCode=1;});
