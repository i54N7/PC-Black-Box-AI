const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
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
    assert(!await page.locator('body').evaluate(node=>node.classList.contains('sr-motion')));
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
    const journey = (view) => page.locator(`#sidebar [data-view="${view}"]`);
    const mvp = button(page,'l03-mvp');
    await journey('Performance').click();
    await waitText(mvp,'حرارة المعالج · غير متاحة');
    assert(await button(page,'import').isDisabled());
    await journey('Incident replay').click();
    await waitText(mvp,'CPU 81%');
    await journey('SAKER AI').click();
    await waitText(mvp,'السبب غير محدد');
    assert(await mvp.locator('.br-evidence time').first().isVisible());
    assert(await mvp.locator('.br-evidence-context .sakeractions [data-action="explain"]').isVisible());
    assert(await journey('SAKER AI').evaluate((node)=>node===document.activeElement));
    await journey('Overview').click();
    await page.locator('[data-mode="enterprise"]').first().click();
    await waitText(button(page,'l03-workspace-access'),'بيانات اصطناعية');
    assert((await button(page,'content').textContent()).includes('FIN-04'));
    assert(await page.locator('.br-operations .br-inventory .rows').isVisible());
    assert(await page.locator('.br-operations-rail .br-operations-metrics').isVisible());
    await page.locator('[data-mode="personal"]').first().click();
    await button(page,'back').click();
    await button(page,'l03-windows-download').click();
    assert.equal(new URL(page.url()).pathname, '/landing-03/download/');
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    assert.equal(await page.locator('a[download],a[href$=".exe"],a[href$=".msi"]').count(),0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await button(page,'l03-download-lang').click();
    await page.waitForFunction(()=>document.documentElement.dir==='ltr');
    await waitText(page.locator('[data-download-lang="en"] p').first(),'Download is unavailable');
    await button(page,'l03-download-lang').click();
    await button(page,'l03-download-home').click();
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    await button(page,'lang').click();
    assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
    await button(page,'l03-sign-in').click();
    await button(page,'bba-account-submit').waitFor();
    await page.waitForFunction(() => !document.querySelector('#bba-account-submit').disabled);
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
    await page.locator('#sidebar [data-view="Settings"]').click();
    const accent = page.locator('[data-bba-accent-switch]');
    await accent.click();
    assert.equal(await page.locator('html').getAttribute('data-bba-accent'),'amethyst');
    assert.equal(await accent.getAttribute('aria-pressed'),'true');
    await button(page,'theme').click();
    assert(await page.locator('body').evaluate(node=>node.classList.contains('light')));
    await button(page,'theme').click();
    await accent.click();
    assert.equal(await page.locator('html').getAttribute('data-bba-accent'),null);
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
    await page.waitForFunction(()=>document.body.classList.contains('sr-motion'));
    assert(!await page.locator('#product').isVisible());
    const initial=await page.locator('#sr-progress').evaluate(node=>node.value);
    await page.mouse.wheel(0,185);
    await page.waitForFunction(before=>scrollY>0 && document.getElementById('sr-progress').value>Number(before),initial);
    await page.evaluate(()=>window.scrollTo(0,0));
    const sample = await page.evaluate(async () => {
      const start = scrollY;
      const marks = [];
      await new Promise((done) => {
        requestAnimationFrame(function tick(time) {
          marks.push(time);
          const elapsed = time - marks[0];
          window.scrollTo(0,start+elapsed/4);
          if (elapsed < 800) requestAnimationFrame(tick);
          else done();
        });
      });
      const intervals = marks.slice(1).map((time,i)=>time-marks[i]).sort((a,b)=>a-b);
      return {frames:intervals.length, fps:Number((1000*intervals.length/(marks.at(-1)-marks[0])).toFixed(1)),
        p95Ms:Number(intervals[Math.ceil(intervals.length*0.95)-1].toFixed(1))};
    });
    const originalProduct = await page.locator('#product').elementHandle();
    await page.evaluate(()=>document.getElementById('intelligence').scrollIntoView());
    await waitText(button(page,'sr-chapter-number'),'03');
    await page.evaluate(()=>window.scrollTo(0,0));
    await waitText(button(page,'sr-chapter-number'),'01');
    assert(!audit.requests.some(url=>/models\/|\/vendor\/|immersive-scene/.test(url)));
    await page.locator('#product-entry [data-cinema-entry]').click();
    assert(await originalProduct.evaluate(node=>node===document.getElementById('product')));
    await page.waitForFunction(()=>document.documentElement.dataset.flightTransition==='enter');
    if (await page.evaluate(()=>typeof document.startViewTransition === 'function')) {
      await page.waitForFunction(()=>document.getAnimations().some(animation=>animation.animationName==='ig-portal-wipe'));
    }
    await page.waitForFunction(()=>document.body.classList.contains('workspace-open')&&!document.documentElement.dataset.flightTransition);
    assert(!await page.locator('.sr-progress').isVisible());
    const performance = page.locator('#sidebar [data-view="Performance"]');
    await performance.click();
    await page.waitForFunction(()=>document.querySelector('.sr-indicator').getAnimations().length>0);
    assert.equal(await performance.getAttribute('aria-current'),'page');
    const reading = page.locator('#cinema-reading-index');
    const latest = await reading.getAttribute('aria-valuetext');
    await reading.press('Home');
    assert.notEqual(await reading.getAttribute('aria-valuetext'),latest);
    const retained=await reading.getAttribute('aria-valuetext');
    await page.locator('#sidebar [data-view="Overview"]').click();
    await performance.click();
    assert.equal(await reading.getAttribute('aria-valuetext'),retained);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.body.classList.contains('sr-motion'));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#sidebar [data-view="Benchmark"]').click();
    await page.waitForFunction(()=>!document.body.classList.contains('sr-motion'));
    await page.locator('#sidebar [data-view="Performance"]').click();
    const detailButton=page.locator('.dashheader [data-action="details"]');
    await detailButton.click();
    assert(await page.locator('#detail').isVisible());
    await page.keyboard.press('Escape');
    assert(await detailButton.evaluate(node=>node===document.activeElement));
    await page.waitForFunction(()=>document.body.classList.contains('sr-motion'));
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('bba:benchmark-state',{detail:true})));
    await page.waitForFunction(()=>!document.body.classList.contains('sr-motion'));
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS immersive ${label}: scroll progress, reverse chapter navigation, no 3D requests, shared layout, tabs, keyboard chart, reduced-motion, benchmark pause, CSP; rAF ${JSON.stringify(sample)}`);
  } finally { await context.close(); }
}

async function productRoundTrip(browser,backend,viewport,ar) {
  const context=await browser.newContext({viewport,reducedMotion:'no-preference'});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    await open(page);
    if(ar) await button(page,'lang').click();
    const origin=page.locator('.intro [data-cinema-entry]');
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
    const preview=page.locator('#ig-story-title');
    await preview.scrollIntoViewIfNeeded();
    const position=await page.evaluate(()=>scrollY);
    await button(page,'openApp').evaluate(node=>node.click());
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
    await context.addInitScript(()=>{
      Object.defineProperty(document,'startViewTransition',{value:undefined});
    });
    const audit=await attach(context,backend);
    const page=await context.newPage();
    await open(page);
    assert(audit.requests.includes('/landing-03/night-flight.jpg'));
    const shared=await page.locator('#product').elementHandle();
    await page.locator('.intro [data-cinema-entry]').click();
    await page.waitForFunction(()=>document.body.classList.contains('workspace-open')
      &&document.getElementById('product').getAnimations().some(motion=>motion.playState==='running'));
    await button(page,'back').evaluate(node=>node.click());
    await page.waitForFunction(()=>!document.body.classList.contains('workspace-open')&&!document.documentElement.dataset.flightTransition);
    assert(await shared.evaluate(node=>node===document.getElementById('product')));
    assert.deepEqual(audit.errors,[]);
    console.log('PASS Product fallback: approved original background, measured FLIP and mid-transition return');
  } finally {await context.close();}
}

async function assertGaugeValues(page, selector, readings) {
  const gauges=await page.locator(selector).evaluateAll(nodes=>nodes.map(node=>{
    const fill=node.querySelector('.bba-gauge-fill');
    const pointer=node.querySelector('.bba-gauge-pointer');
    const available=node.hasAttribute('data-has-reading');
    return {
      value:available ? parseFloat(fill.style.strokeDasharray) : null,
      angle:available ? parseFloat(pointer.style.transform.slice(7)) : null,
      visible:getComputedStyle(pointer).visibility==='visible',
      scale:fill.getAttribute('pathLength'),
    };
  }));
  assert.deepEqual(gauges,readings.map(value=>({
    value,angle:value===null ? null : value*3-150,visible:value!==null,scale:'100',
  })));
}

async function originalPublicCase(browser,backend) {
  const context=await browser.newContext({viewport:{width:1920,height:1080},reducedMotion:'reduce',acceptDownloads:true});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    page.on('dialog',modal=>modal.accept());
    await open(page);
    await button(page,'ai-launch').click();
    await waitText(button(page,'ai-messages'),'I’m SAKER');
    await button(page,'agent-toggle').click();
    assert.equal(await button(page,'agent-toggle').getAttribute('aria-pressed'),'true');
    await button(page,'agent-toggle').click();
    await page.locator('[data-ai-question="health"]').click();
    await page.waitForFunction(()=>!document.querySelector('#ai-send').disabled);
    assert.equal(await page.locator('#ai-messages .ai-message').count()>=2,true);
    await page.keyboard.press('Escape');
    await button(page,'ai-panel').waitFor({state:'hidden'});

    await page.locator('#logs').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('#log-record').getAttribute('aria-pressed')==='true');
    assert.equal(await page.locator('#log-gauges .gauge').count(),3);
    await button(page,'log-record').click();
    const count=await page.locator('#log-body tr').count();
    await button(page,'log-sample').click();
    assert.equal(await page.locator('#log-body tr').count(),count);
    await button(page,'log-record').click();
    assert(await page.locator('#log-body tr').count()>count);
    await button(page,'log-record').click();

    await button(page,'test-alert').click();
    await button(page,'alert-toast').waitFor();
    await button(page,'reset-alert').click();
    await assertGaugeValues(page,'#log-gauges .bba-gauge',[42,68,38]);
    await button(page,'scenario').selectOption('unknown');
    await button(page,'diagnose').click();
    assert((await button(page,'diagnostic').textContent()).length>30);

    await button(page,'replay-capture').click();
    await button(page,'replay-detail').waitFor();
    await button(page,'replay-run').click();
    const end=await button(page,'replay-time').textContent();
    await button(page,'replay-slider').press('Home');
    assert.notEqual(await button(page,'replay-time').textContent(),end);
    const readings=await page.locator('#replay-svg circle').evaluateAll(dots=>dots.map(dot=>118-Number(dot.getAttribute('cy'))));
    assert.equal(readings.length,3);
    await assertGaugeValues(page,'.replay-metrics > .bba-gauge',readings);
    const recordedIncident=await button(page,'replay-select').inputValue();
    await button(page,'replay-scenario').selectOption('missing');
    await button(page,'replay-run').click();
    await assertGaugeValues(page,'.replay-metrics > .bba-gauge',[null,null,null]);
    assert.deepEqual(await page.locator('.replay-metrics strong').allTextContents(),['—','—','—']);
    await button(page,'replay-select').selectOption(recordedIncident);
    const localExport=page.waitForEvent('download');
    await button(page,'replay-report').click();
    assert.match((await localExport).suggestedFilename(),/\.txt$/i);
    await button(page,'clear-logs').click();
    assert.equal(await page.locator('#log-body tr').count(),0);
    assert.equal(await page.locator('#fields code').count(),6);

    await login(page);
    await button(page,'back').click();
    assert(!await button(page,'logs').isVisible());
    await button(page,'ai-launch').click();
    assert(await button(page,'ai-panel').isVisible());
    const chatRequest=page.waitForRequest(request=>new URL(request.url()).pathname==='/api/chat');
    await button(page,'ai-input').fill('What is BBA?');
    await button(page,'ai-send').click();
    const chat=await chatRequest;
    assert(!('telemetry' in chat.postDataJSON()));
    assert(!(await chat.allHeaders()).cookie);
    assert(!chat.postData().includes('@bba.test'));
    await page.keyboard.press('Escape');
    await page.locator('.navright details.sr-menu summary').press('Enter');
    await button(page,'bba-top-devices').click();
    await dialog(page).waitFor();
    assert.equal(await button(page,'cloud-tab-devices').getAttribute('aria-selected'),'true');
    await button(page,'cloud-tab-archive').click();
    await button(page,'cloud-save').click();
    await waitText(button(page,'cloud-status'),'Incident, samples and report saved.');
    await button(page,'cloud-read').click();
    await page.waitForFunction(()=>/^[0-9a-f]{64}$/.test(document.querySelector('#smart-hash').textContent));
    assert.match(await button(page,'smart-meta').textContent(),/Samples/);
    await button(page,'intel-compare').selectOption({index:1});
    await button(page,'intel-compare-run').click();
    await button(page,'intel-delta').waitFor();
    assert.match(await button(page,'intel-delta').textContent(),/CPU/);
    const txt=page.waitForEvent('download');
    await button(page,'cloud-download').click();
    assert.match((await txt).suggestedFilename(),/\.txt$/i);
    const pdf=page.waitForEvent('download');
    await button(page,'smart-pdf').click();
    assert.match((await pdf).suggestedFilename(),/\.pdf$/i);
    await button(page,'bba-account-close').click();
    await page.locator('.navright details.sr-menu summary').press('Enter');
    await page.locator('.sr-menu-links [data-cinema-workspace="Settings"]').click();
    assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),'Settings');
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log('PASS original public controls: Log, Alerts, Diagnostic, Replay, SAKER, data fields, account handoff, archive, fingerprint and PDF/TXT');
  } finally { await context.close(); }
}

async function overviewsCase(browser, backend, viewport, label) {
  const context = await browser.newContext({viewport,reducedMotion:'reduce'});
  try {
    const audit = await attach(context,backend);
    const page = await context.newPage();
    await open(page);
    const edition = async name => {
      const menu=page.locator('.navright details.sr-menu');
      await menu.locator('summary').press('Enter');
      await menu.locator(`[data-l03-public-overview="${name}"]`).click();
    };
    await edition('personal');
    assert.equal(new URL(page.url()).pathname,'/landing-03/personal');
    assert.equal(await page.title(),'BBA Personal');
    const range=page.locator('#sr-range');
    await range.waitFor();
    assert(await page.locator('.sr-trace').isVisible());
    assert(!await page.locator('.sr-hosts').isVisible());
    assert(!await page.locator('#origin canvas').isVisible());
    assert(await range.isEnabled());
    const end=await range.getAttribute('aria-valuetext');
    await range.press('Home');
    assert.notEqual(await range.getAttribute('aria-valuetext'),end);
    let selectedTime = await page.locator('#sr-reading').textContent();
    await page.locator('#ig-tab-record').press('ArrowRight');
    assert.equal(await page.locator('#ig-tab-replay').getAttribute('aria-selected'),'true');
    assert.equal(await page.locator('#ig-replay-time').textContent(),selectedTime);
    await page.locator('#ig-replay-range').press('ArrowRight');
    selectedTime=await page.locator('#ig-replay-time').textContent();
    assert.equal(await page.locator('#sr-reading').textContent(),selectedTime);
    await page.locator('#ig-replay button[data-cinema-workspace]').click();
    await waitText(button(page,'l03-mvp'),'Fixed demo sample');
    assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),'Incident replay');
    assert.equal(await page.locator('.cinema-reading').textContent(), selectedTime);
    await button(page,'back').click();
    await button(page,'lang').click();
    await edition('enterprise');
    assert.equal(new URL(page.url()).pathname,'/landing-03/enterprise');
    await page.waitForFunction(()=>document.documentElement.dir==='rtl');
    assert.equal(await page.title(),'BBA Enterprise');
    const endpoint=page.locator('.sr-hosts button').nth(1);
    await endpoint.click();
    assert(!await page.locator('.sr-trace').isVisible());
    assert(!await page.locator('#origin canvas').isVisible());
    assert.equal(await endpoint.locator('[data-endpoint-status]').getAttribute('data-endpoint-status'),'Needs review');
    assert.equal(await endpoint.getAttribute('aria-pressed'),'true');
    assert((await page.locator('#sr-value').textContent()).includes('IT-SRV-01'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.locator('#ig-tab-record').press('ArrowLeft');
    assert.equal(await page.locator('#ig-tab-replay').getAttribute('aria-selected'),'true');
    assert.equal(await page.locator('#ig-replay-value').textContent(),'IT-SRV-01');
    await assertGaugeValues(page,'.ig-dial-face',[null]);
    await page.locator('#ig-replay button[data-cinema-workspace]').click();
    await waitText(button(page,'l03-workspace-access'),'بيانات اصطناعية');
    assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),'Devices');
    assert.equal(audit.requests.filter((request)=>request.startsWith(AUTH)).length,0);
    await button(page,'back').click();
    await button(page,'lang').click();
    await login(page);
    await waitText(button(page,'l03-workspace-access'),'does not grant organization access');
    assert(!(await button(page,'content').textContent()).includes('FIN-04'));
    await page.goto(BASE+'/landing-03/enterprise');
    await waitText(button(page,'l03-sign-in'),'My account');
    assert.equal(await page.locator('.sr-hosts button').count(),0);
    assert(await range.isDisabled());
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
    assert(await size('.intro > p:not(.eyebrow)')>=16);
    assert(await size('.navlinks a')>=15);
    await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
    await button(page,'openApp').click();
    assert(await size('#sidebar button[data-view]')>=15);
    const heading=await size('.dashheader h2');
    assert(heading>=28&&heading<=36,`Dashboard heading ${heading}px`);
    const metric=await size('.metric strong');
    assert(metric>=32&&metric<=48,`Metric ${metric}px`);
    assert(await size('.sr-timeline-source')>=14);
    await page.locator('.switch [data-mode="enterprise"]').click();
    assert(await size('.sr-health-legend')>=14);
    await page.locator('.switch [data-mode="personal"]').click();
    await page.locator('#sidebar [data-view="Performance"]').click();
    const chartLabels=(page)=>page.locator('#chart text').evaluateAll(labels=>labels.map(label=>{
      const transform=label.getScreenCTM();
      return parseFloat(getComputedStyle(label).fontSize)*Math.hypot(transform.a,transform.b);
    }));
    const labels=await chartLabels(page);
    assert(labels.length>0&&labels.every(pixels=>Math.round(pixels*100)/100>=14),JSON.stringify(labels));

    const ratings=(selectors=['.sr-header #back','.dashheader p','.metric strong','#sidebar button.selected',
      '.l03-mvp-source','#chart svg text','.cinema-range-label'])=>page.evaluate(selectors=>{
      const pixel=document.createElement('canvas');
      pixel.width=pixel.height=1;
      const sample=pixel.getContext('2d',{willReadFrequently:true});
      const rgb=value=>{
        sample.clearRect(0,0,1,1);
        sample.fillStyle=value;
        sample.fillRect(0,0,1,1);
        const [r,g,b,a]=sample.getImageData(0,0,1,1).data;
        return [r,g,b,a/255];
      };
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
    },selectors);
    const dark=await ratings();
    assert(dark.every(([,ratio])=>ratio>=4.5),JSON.stringify(dark));
    await button(page,'theme').click();
    const light=await ratings();
    assert(light.every(([,ratio])=>ratio>=4.5),JSON.stringify(light));
    await button(page,'theme').click();

    await page.locator('#sidebar [data-view="SAKER AI"]').click();
    const chatText=['#ai-title','#ai-mode','#ai-input','#ai-send','.br-saker-dock .ai-message'];
    const chatDark=await ratings(chatText);
    await button(page,'theme').click();
    const chatLight=await ratings(chatText);
    assert([...chatDark,...chatLight].every(([,ratio])=>ratio>=4.5),JSON.stringify({chatDark,chatLight}));
    await button(page,'theme').click();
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
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS 1920x1080 ${ar?'Arabic':'English'} at 100%: ${font}, sizes, minimum sampled contrast ${Math.min(...dark.concat(light).map(([,ratio])=>ratio))}:1; 200% reflow; linked Replay and evidence`);
  } finally {await context.close();}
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

async function strictCorrections(browser,backend,mobile) {
  const viewport=mobile?{width:390,height:844}:{width:1920,height:1080};
  const context=await browser.newContext({viewport,reducedMotion:'no-preference'});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    await open(page);
    if (mobile) await button(page,'lang').click();
    await page.evaluate(()=>document.fonts.ready);
    const label=mobile?'RTL mobile':'LTR desktop';
    const sections=['origin','story','intelligence','product-entry'];
    const names=mobile?['البداية','البيانات','التحليل','المنتج']:['The Origin','The Data','The Intelligence','The Product'];
    const rail=page.locator('.sr-progress');
    const progress=button(page,'sr-progress');
    const current=button(page,'sr-chapter-number');
    const value=()=>progress.evaluate(node=>node.value);
    const scroll=async (id, fraction=.35) => page.evaluate(async ([id,fraction])=>{
      const rect=document.getElementById(id).getBoundingClientRect();
      window.scrollTo({top:scrollY+rect.top+rect.height*fraction,behavior:'instant'});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    },[id,fraction]);

    assert.equal(await rail.count(),1);
    assert.equal(await rail.locator('details,.dual-route').count(),0);
    const track=await progress.boundingBox();
    const progressStyle=await progress.evaluate(node=>getComputedStyle(node).writingMode);
    assert.equal(progressStyle,'vertical-lr');
    assert(track.height>track.width*20 && viewport.width-track.x<24);
    assert.equal(await value(),0);
    const startY=(await rail.locator('.sr-progress-label').boundingBox()).y;
    let former=0;
    for (const [i,id] of sections.entries()) {
      await scroll(id,i===0?.09:.37);
      assert.equal(await current.textContent(),`0${i+1}`);
      assert.equal(await button(page,'sr-chapter-title').textContent(),names[i]);
      await page.waitForFunction(()=>{
        const node=document.getElementById('sr-progress');
        return Math.abs(node.value - scrollY/(document.documentElement.scrollHeight-innerHeight)*node.max)<1;
      });
      const next=await value();
      assert(next>=former);
      former=next;
    }
    await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await page.waitForFunction(()=>document.getElementById('sr-progress').value===1000);
    assert((await rail.locator('.sr-progress-label').boundingBox()).y>startY+track.height*.8);
    await scroll('story');
    assert.equal(await current.textContent(),'02');
    assert(await value()<former);
    await page.setViewportSize({width:viewport.width,height:viewport.height-24});
    await page.waitForFunction(()=>Math.abs(document.getElementById('sr-progress').value - scrollY/(document.documentElement.scrollHeight-innerHeight)*1000)<1);
    await rail.locator('a[href="#intelligence"]').press('Enter');
    await waitText(current,'03');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'intelligence');
    await page.setViewportSize(viewport);
    console.log(`PASS A ${label}: fixed vertical right rail, four localized labels, native progress in both directions, resize and keyboard anchors`);

    await page.evaluate(()=>document.activeElement.blur());
    const boundaries=[['origin','story'],['story','intelligence'],['intelligence','product-entry']];
    for (const [from,to] of boundaries) {
      const result=await page.evaluate(async ([from,to])=>{
        const section=document.getElementById(to);
        const previous=document.getElementById(from);
        const frame=section.querySelector(':scope > .sr-frame');
        const tail=document.querySelector('[data-sr-tail="'+from+'"]');
        const retiring=tail&&!tail.hidden?tail.lastElementChild:previous.querySelector(':scope > .sr-frame');
        const intro=frame.querySelector('.dual-overline');
        const content=retiring.querySelectorAll('.story-intro,.story-content,.intro');
        const field=document.querySelector('main .sr-environment');
        const surface=()=>getComputedStyle(field);
        const offset=element=>parseFloat(getComputedStyle(element).translate.split(' ').at(-1));
        const chapterY=scrollY+section.getBoundingClientRect().top;
        const next=to==='product-entry'?null:document.getElementById(to==='story'?'intelligence':'product-entry');
        const upper=chapterY-(scrollY+previous.getBoundingClientRect().top);
        const lower=next?scrollY+next.getBoundingClientRect().top-chapterY:Infinity;
        const half=Math.min(innerHeight*.4,upper*.47,lower*.47);
        const center=innerHeight*.59;
        const start=from==='origin'?Math.min(center+half,chapterY-8):center+half;
        const maxScroll=document.documentElement.scrollHeight-innerHeight;
        const end=next?center-half:Math.max(center-half,chapterY-maxScroll+24);
        const positions=[.21,.5,.76].map(fraction=>Math.round(chapterY-start+(start-end)*fraction));
        const snap=()=>{
          const rail=document.getElementById('sr-progress');
          const lead=frame.getBoundingClientRect();
          const trail=retiring.getBoundingClientRect();
          const lastContent=content.length?Math.max(...Array.from(content,el=>el.getBoundingClientRect().bottom)):trail.bottom;
          return {scrollY, sectionY:section.getBoundingClientRect().top, leadY:lead.top, trailY:trail.top,
            front:offset(frame),back:offset(retiring),scale:getComputedStyle(retiring).scale,
            textGap:intro.getBoundingClientRect().top-lastContent,
            enters:section.classList.contains('sr-scene-enter'),exits:previous.classList.contains('sr-scene-exit'),
            underlying:surface().backgroundImage,ownFill:getComputedStyle(section).backgroundColor,pointer:surface().pointerEvents,
            localLayer:getComputedStyle(section,'::before').content,
            light:getComputedStyle(field,'::after').transform,
            clipping:getComputedStyle(section).overflow,
            pageWidth:document.documentElement.scrollWidth,
            rail:rail.value,expectedRail:scrollY/(document.documentElement.scrollHeight-innerHeight)*rail.max};
        };
        const go=async top=>{
          scrollTo({top,behavior:'instant'});
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          return snap();
        };
        await go(Math.round(chapterY-innerHeight));
        const expectedSurface=surface().backgroundImage;
        const early=await go(positions[0]);
        const middle=await go(positions[1]);
        await new Promise(resolve=>setTimeout(resolve,170));
        const paused=snap();
        const late=await go(positions[2]);
        const reversed=await go(positions[1]);
        const cleared=await go(Math.round(chapterY-innerHeight*.18));
        return {early,middle,paused,late,reversed,cleared,expectedSurface};
      },[from,to]);
      const {early,middle,paused,late,reversed,cleared,expectedSurface}=result;
      assert(middle.enters&&middle.exits&&early.front>0&&middle.front<0&&middle.textGap>=12,JSON.stringify(result));
      assert.equal(middle.underlying,expectedSurface);
      assert.equal(middle.pointer,'none');
      assert.equal(middle.clipping,'visible');
      assert.equal(middle.ownFill,'rgba(0, 0, 0, 0)');
      assert.equal(middle.localLayer,'none');
      assert.notEqual(early.light,middle.light);
      assert(early.leadY>middle.leadY&&middle.leadY>late.leadY);
      assert(early.front>middle.front && early.leadY-middle.leadY>early.sectionY-middle.sectionY);
      if (from!=='origin') assert(early.back>0&&middle.back<0&&parseFloat(middle.scale)<1);
      for (const {rail,expectedRail,pageWidth} of [early,middle,late,reversed]) {
        assert(Math.abs(rail-expectedRail)<1);
        assert.equal(pageWidth,viewport.width);
      }
      assert.deepEqual(paused,middle);
      assert.deepEqual(reversed,middle);
      assert(!cleared.enters);
      console.log(`PASS B ${label} ${from} ? ${to}: live scene compositions above a continuous shared field, pause and reverse`);
    }
    const replayClearance=await page.evaluate(async ()=>{
      const heading=document.querySelector('#incident-replay h2');
      const summary=document.querySelector('#incident-replay .sub');
      const top=scrollY+document.querySelector('#incident-replay').getBoundingClientRect().top;
      const gaps=[];
      for (const fraction of [.93,.84,.75,.6]){
        scrollTo({top:top-innerHeight*fraction,behavior:'instant'});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        gaps.push(summary.getBoundingClientRect().top-heading.getBoundingClientRect().bottom);
      }
      return gaps;
    });
    assert(replayClearance.every(gap=>gap>=0),JSON.stringify(replayClearance));
    const focusTracks=['origin','data','trace','record','replay-tab','investigate','logs','readings','log-table',
      'alerts','alert-status','intelligence','incident','replay-record','report','report-tools','diagnostics','diagnostic-reading',
      'privacy','fields','field-readings','boundaries','product','footer'];
    for (const name of focusTracks) assert.equal(await page.locator('[data-sr-focus-track="'+name+'"]').count(),1,name);
    assert.equal(await page.locator('#logs .table-wrap').getAttribute('tabindex'),'0');
    assert.equal(await page.locator('#logs .table-wrap').evaluate(node=>getComputedStyle(node).overscrollBehaviorY),'auto');

    const report=await page.evaluate(async ()=>{
      const log=document.querySelector('[data-sr-focus-track="logs"]');
      const top=scrollY+log.getBoundingClientRect().top;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const phases=node=>['heading','copy','visual','values','focus','departure']
        .map(name=>Number(node.style.getPropertyValue('--sr-'+name)));
      const capture=async fraction=>{
        scrollTo({top:Math.round(top-innerHeight*fraction),behavior:'instant'});
        await frame();
        return phases(log);
      };
      const first=await capture(.87);
      const middle=await capture(.72);
      const last=await capture(.38);
      const reverse=await capture(.72);
      const settledStyle=getComputedStyle(log.querySelector('h3')).opacity;
      const trace=document.querySelector('.sr-trace-wrap');
      const masks=async fraction=>{
        const anchor=scrollY+trace.getBoundingClientRect().top;
        scrollTo({top:Math.round(anchor-innerHeight*fraction),behavior:'instant'});
        await frame();
        return [...trace.querySelectorAll('[data-trace]')].map(path=>getComputedStyle(path).maskPosition);
      };
      const chartFirst=await masks(.88);
      const chartLast=await masks(.32);
      return {first,middle,last,reverse,settledStyle,chartFirst,chartLast};
    });
    assert(report.first[0]>report.first[1]&&report.first[2]===0,JSON.stringify(report));
    assert(report.middle[0]>report.middle[1]&&report.middle[1]>report.middle[2],JSON.stringify(report));
    assert.deepEqual(report.last.slice(0,4),[1,1,1,1]);
    assert.deepEqual(report.middle,report.reverse);
    assert.equal(report.settledStyle,'1');
    assert.notDeepEqual(report.chartFirst,report.chartLast);
    console.log(`PASS section focus ${label}: phased heading, description and readings, stable completion and reverse order`);

    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.body.classList.contains('sr-motion'));
    assert.equal(await page.locator('main[data-sr-focus-live]').count(),0);
    assert.equal(await page.locator('#log-gauges .gauge svg').first().evaluate(node=>getComputedStyle(node).scale),'none');
    await page.evaluate(async ()=>{
      const target=document.getElementById('story');
      scrollTo({top:scrollY+target.getBoundingClientRect().top-innerHeight*.59,behavior:'instant'});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    assert.equal(await page.locator('.sr-scene-enter,.sr-scene-exit,.sr-scene-trailing').count(),0);
    assert.equal(await page.locator('#ig-story-title').evaluate(node=>getComputedStyle(node).translate),'none');
    assert(await button(page,'log-record').isEnabled());
    console.log(`PASS B ${label}: reversible scene layers, phased content motion and readable reduced-motion controls`);

    await button(page,'ig-tab-replay').click();
    const replay=button(page,'ig-replay');
    const dial=await replay.evaluate(node=>{
      const frame=node.querySelector('.ig-dial-face').getBoundingClientRect();
      const orbit=node.querySelector('.ig-dial-orbit').getBoundingClientRect();
      const value=node.querySelector('#ig-replay-value').getBoundingClientRect();
      const time=node.querySelector('#ig-replay-time').getBoundingClientRect();
      const slider=node.querySelector('#ig-replay-range').getBoundingClientRect();
      return {frame:[frame.top,frame.bottom,frame.width,frame.height],orbit:[orbit.top,orbit.bottom],
        values:[value.top,value.bottom,time.top,time.bottom],slider:[slider.top,slider.bottom]};
    });
    assert(Math.abs(dial.frame[2]-dial.frame[3])<=1,JSON.stringify(dial));
    assert(dial.orbit[0]>=dial.frame[0]-1&&dial.orbit[1]<=dial.frame[1]+1
      &&dial.values[0]>=dial.frame[0]&&dial.values[3]<=dial.frame[1]&&dial.slider[0]>dial.frame[1],JSON.stringify(dial));

    const styles=await replay.evaluate(node=>{const css=getComputedStyle(node);return [css.borderTopWidth,css.paddingLeft,css.backgroundImage,css.backgroundColor];});
    assert.deepEqual(styles,['0px','0px','none','rgba(0, 0, 0, 0)']);
    const replayPadding=await replay.evaluate(node=>parseFloat(getComputedStyle(node).paddingBlockStart));
    const incidentPadding=await button(page,'incident-replay').evaluate(node=>parseFloat(getComputedStyle(node).paddingBlockStart));
    assert(replayPadding<=14 && incidentPadding<=27);
    await button(page,'ig-replay-range').press('Home');
    const firstValue=Number((await button(page,'sr-value').textContent()).split('%')[0]);
    await assertGaugeValues(page,'.ig-dial-face',[firstValue]);
    await button(page,'ig-replay-range').press('End');
    const lastValue=Number((await button(page,'sr-value').textContent()).split('%')[0]);
    assert.notEqual(firstValue,lastValue);
    await assertGaugeValues(page,'.ig-dial-face',[lastValue]);
    await button(page,'ig-replay-range').press('Home');
    await assertGaugeValues(page,'.ig-dial-face',[firstValue]);
    const reading=await button(page,'ig-replay-time').textContent();
    await button(page,'ig-tab-record').press('Enter');
    await button(page,'ig-tab-replay').click();
    assert.equal(await button(page,'ig-replay-time').textContent(),reading);
    assert.equal(await button(page,'sr-reading').textContent(),reading);
    await replay.locator('[data-cinema-workspace]').click();
    assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),'Incident replay');
    await button(page,'back').click();
    assert.equal(await button(page,'ig-replay-time').textContent(),reading);
    console.log(`PASS C ${label}: open Replay layout, native scrubber, preserved reading across tab and workspace changes`);

    const background=await page.locator('#origin .ig-hero-light').evaluate(node=>getComputedStyle(node).backgroundImage);
    assert(background.includes('/landing-03/night-flight.jpg'));
    const asset=await backend.run({path:'/landing-03/night-flight.jpg'});
    assert.equal(require('node:crypto').createHash('sha256').update(Buffer.from(asset.body,'base64')).digest('hex'),
      '8e551b204db92c49a2d2d3d1f4a3421ce29ca62b42abf78e6885c00207c94cb4');
    if (!mobile) await button(page,'lang').click();
    const hero=await page.locator('#origin .intro h1').boundingBox();
    const chapterLabel=await rail.locator('.sr-progress-label').boundingBox();
    assert(hero.x>=0 && hero.x+hero.width<(mobile?chapterLabel.x:viewport.width*.52));
    assert(await page.locator('.sr-brand img[src="/favicon.svg"]').isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    if (!mobile) await button(page,'lang').click();
    console.log(`PASS D ${label}: approved backdrop bytes, original logo and RTL text separated from aircraft and rail`);

    await button(page,'openApp').click();
    assert.equal(await page.locator('.l03-mvp-nav,[data-journey]').count(),0);
    for (const view of ['Overview','Performance','Incident replay','SAKER AI','Settings']) {
      await page.locator(`#sidebar [data-view="${view}"]`).press('Enter');
      assert.equal(await page.locator('#sidebar [aria-current="page"]').getAttribute('data-view'),view);
    }
    for (const mode of ['enterprise','windows','personal']) {
      await page.locator(`.switch [data-mode="${mode}"]`).click();
      assert.equal(await button(page,'shell').getAttribute('data-mode'),mode);
    }
    await button(page,'back').click();
    assert(await button(page,'l03-windows-download').isVisible());
    await page.locator('.navright details.sr-menu summary').press('Enter');
    for (const name of ['personal','enterprise']) {
      assert.match(await page.locator(`[data-l03-public-overview="${name}"]`).getAttribute('href'),new RegExp(`/landing-03/${name}`));
    }
    await page.keyboard.press('Escape');
    console.log(`PASS E ${label}: sidebar destinations, edition modes, contextual tabs and website/download routes`);

    for (const id of sections) {
      await scroll(id,.05);
      const launcher=button(page,'ai-launch');
      assert(await launcher.isVisible());
      assert(await launcher.locator('img[src="/saker-official.jpg"]').isVisible());
      await launcher.press('Enter');
      assert(await button(page,'ai-panel').isVisible());
      await waitText(button(page,'ai-messages'),mobile?'يا هلا والله':'I’m SAKER');
      assert.equal(await page.locator('.ai-suggestions button').count(),3);
      assert((await page.locator('.ai-disclosure').textContent()).length>40);
      await button(page,'agent-toggle').click();
      assert(await button(page,'agent-examples').isVisible());
      await button(page,'agent-toggle').click();
      await page.keyboard.press('Escape');
      assert(!await button(page,'ai-panel').isVisible());
    }
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS F ${label}: original floating SAKER in all four chapters with greeting, tasks, quick questions and privacy`);
  } finally { await context.close(); }
}

async function workspaceRefinement(browser,backend,mobile) {
  const viewport=mobile?{width:390,height:844}:{width:1920,height:1080};
  const context=await browser.newContext({viewport,reducedMotion:'no-preference',hasTouch:mobile,isMobile:mobile});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    const requests=[];
    const publicQuestion=mobile?'???? ?????? ????????':'Public test question';
    const workspaceQuestion=mobile?'???? ??????? ????????':'Workspace test question';
    const response=mobile?'??? ?? ???? ???? ??????? ?????? ???? ???????? ???? ????????. ':'A local test response for wrapping and scrolling in the conversation. ';
    await page.route(BASE+'/api/chat',async route=>{
      const payload=route.request().postDataJSON();
      requests.push(payload);
      await route.fulfill({json:{answer:payload.question===workspaceQuestion?response.repeat(32):response}});
    });
    await open(page);
    if (mobile) await button(page,'lang').click();
    await page.evaluate(()=>document.fonts.ready);
    const view=name=>page.locator('#sidebar [data-view="'+name+'"]');
    const panel=button(page,'ai-panel');
    const transcript=panel.locator('.sr-ai-content');
    const message=button(page,'ai-messages');
    const say=async question=>{
      await button(page,'ai-input').fill(question);
      await button(page,'ai-input').press('Enter');
      await page.waitForFunction(()=>!document.querySelector('#ai-send').disabled);
      await waitText(message,response.trim());
    };
    const settle=()=>page.waitForFunction(()=>!document.documentElement.dataset.flightTransition);
    const scrollY=()=>page.evaluate(()=>window.scrollY);
    const touch=mobile?await context.newCDPSession(page):null;
    const nativeScroll=async (delta,x=viewport.width*.7,y=viewport.height*.64)=>{
      if (!touch) {
        await page.mouse.move(x,y);
        await page.mouse.wheel(0,delta);
        return;
      }
      x=Math.floor(x);
      y=Math.floor(y);
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for(let i=1;i<=8;i++) {
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y-delta*i/8)}]});
      }
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    const to=async top=>{
      await page.evaluate(top=>scrollTo({top,behavior:'instant'}),top);
      await page.waitForFunction(top=>Math.abs(scrollY-Math.min(top,document.documentElement.scrollHeight-innerHeight))<=2,top);
    };

    await button(page,'ai-launch').click();
    await say(publicQuestion);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    assert(requests[0].telemetry);
    const dataOffset=await button(page,'story').evaluate(node=>scrollY+node.getBoundingClientRect().top);
    await to(Math.round(dataOffset+28));
    const insideData=await scrollY();
    await nativeScroll(120);
    await page.waitForFunction(y=>scrollY>y+50,insideData);
    assert.equal(await button(page,'sr-chapter-number').textContent(),'02');
    const dataAfter=await scrollY();
    await nativeScroll(-92);
    await page.waitForFunction(y=>scrollY<y-28,dataAfter);
    await button(page,'openApp').evaluate(node=>node.click());
    await settle();

    await view('SAKER AI').click();
    const dock=page.locator('#product .br-saker-dock');
    assert(await dock.locator('#ai-panel').isVisible());
    assert(await page.locator('#content .br-evidence').isVisible());
    assert(!await button(page,'ai-launch').isVisible());
    assert(!(await message.textContent()).includes(publicQuestion));
    assert.equal(await page.locator('#ai-panel').count(),1);
    await say(workspaceQuestion);
    assert.equal(requests[1].telemetry,undefined);
    assert.deepEqual(requests[1].history,[]);
    assert(await panel.locator('.ai-disclosure').textContent().then(text=>mobile?text.includes('?? ?????'):text.includes('not attached')));
    assert(await transcript.evaluate(node=>node.scrollHeight>node.clientHeight && node.scrollWidth<=node.clientWidth));
    await page.keyboard.press('Escape');
    assert(await dock.locator('#ai-panel').isVisible());
    assert.equal(await transcript.evaluate(node=>getComputedStyle(node).overscrollBehaviorY),'auto');
    if (mobile) {
      await transcript.scrollIntoViewIfNeeded();
      await page.evaluate(()=>{document.querySelector('.br-saker-dock .sr-ai-content').scrollTop=1e6;});
      const chat=await transcript.boundingBox(), above=await scrollY();
      await nativeScroll(85,chat.x+chat.width*.6,Math.max(90,chat.y+chat.height*.65));
      await page.waitForFunction(above=>scrollY>above+18,above);
    }
    await button(page,'ai-input').fill('Draft');
    await view('Performance').click();
    await to(165);
    const review=await scrollY();
    const getPanel=selector=>page.locator(selector).evaluate(node=>{
      const css=getComputedStyle(node);
      return {radius:parseFloat(css.borderRadius),border:parseFloat(css.borderTopWidth),fill:css.backgroundColor,light:css.backgroundImage,depth:css.boxShadow};
    });
    for(const selector of ['#content .metrics','#content .panel:has(.chart)','#l03-mvp']){
      const style=await getPanel(selector);
      assert(style.radius>=18&&style.radius<=22&&style.border===1&&/\/ 0\.[5-7]/.test(style.fill)
        &&style.light.includes('radial-gradient')&&style.light.includes('linear-gradient')&&style.depth.includes('inset'),selector+' '+JSON.stringify(style));
    }
    await nativeScroll(120);
    await page.waitForFunction(y=>scrollY>y+52,review);
    const further=await scrollY();
    await nativeScroll(-92);
    await page.waitForFunction(y=>scrollY<y-28,further);
    await to(180);
    await view('SAKER AI').evaluate(node=>node.click());
    assert.equal(await button(page,'ai-input').inputValue(),'Draft');
    assert((await message.textContent()).includes(workspaceQuestion));
    assert(!(await message.textContent()).includes(publicQuestion));
    await view('Performance').evaluate(node=>node.click());
    assert(Math.abs(await scrollY()-180)<=2);
    await button(page,'back').evaluate(node=>node.click());
    await settle();
    await button(page,'ai-launch').click();
    assert((await message.textContent()).includes(publicQuestion));
    assert(!(await message.textContent()).includes(workspaceQuestion));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);

    if (!mobile) {
      await page.keyboard.press('Escape');
      await login(page);
      await button(page,'openApp').evaluate(node=>node.click());
      await settle();
      await view('SAKER AI').click();
      assert(!(await message.textContent()).includes(workspaceQuestion));
      assert.equal(await button(page,'ai-input').inputValue(),'');
    }
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS workspace refinement ${mobile?'RTL touch mobile':'LTR desktop'}: integrated SAKER and isolated transcripts, glass panels, native scrolling and restored view position`);
  } finally {await context.close();}
}

async function floatingSakerStability(browser,backend,{viewport,ar,light,amethyst}) {
  const context=await browser.newContext({viewport,reducedMotion:ar?'reduce':'no-preference'});
  try {
    const audit=await attach(context,backend);
    const page=await context.newPage();
    let response;
    await page.route(BASE+'/api/chat',async route=>{
      const {ready,answer}=response;
      await ready;
      await route.fulfill({json:{answer}});
    });
    await open(page);
    if (ar) await button(page,'lang').click();
    if (light || amethyst) {
      await button(page,'openApp').click();
      if (amethyst) {
        await page.locator('#sidebar [data-view="Settings"]').click();
        await page.locator('[data-bba-accent-switch]').click();
      }
      if (light) await button(page,'theme').click();
      await button(page,'back').click();
      await page.waitForFunction(()=>!document.documentElement.dataset.flightTransition);
    }
    assert.equal(await page.locator('body').evaluate(node=>node.classList.contains('light')),light);
    assert.equal(await page.locator('html').getAttribute('data-bba-accent'),amethyst?'amethyst':null);
    await button(page,'ai-launch').click();
    const panel=button(page,'ai-panel');
    const conversation=panel.locator('.sr-ai-content');
    await page.waitForFunction(()=>!document.getElementById('ai-panel').getAnimations().length);
    await page.evaluate(()=>document.fonts.ready);
    const fixed=['#ai-panel','.ai-head','.ai-mode','#agent-toggle','.ai-suggestions','.ai-disclosure','#ai-form','#ai-input','#ai-send'];
    const initial=await page.evaluate(selectors=>{
      const measure=()=>selectors.map(selector=>{
        const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
        return [x,y,width,height].map(value=>Math.round(value*100)/100);
      });
      const fixedRects=measure();
      const [x,y,w,h]=fixedRects[0];
      if (fixedRects.slice(1).some(([left,top,width,height])=>left<x||top<y||left+width>x+w+.1||top+height>y+h+.1)) {
        throw Error('A floating SAKER control is clipped by the panel: '+JSON.stringify(fixedRects));
      }
      const state={before:fixedRects,moved:null,frames:0};
      const monitor=()=>{
        state.frames++;
        if (!state.moved) {
          const rects=measure();
          const index=rects.findIndex((rect,i)=>rect.some((number,axis)=>number!==state.before[i][axis]));
          if(index!==-1)state.moved={selector:selectors[index],before:state.before[index],after:rects[index]};
        }
        state.raf=requestAnimationFrame(monitor);
      };
      monitor();
      window.reviewSakerLayout=state;
      return fixedRects;
    },fixed);
    assert(initial[0][3]>0);
    const scroller=await conversation.evaluate(node=>({room:node.clientHeight,scrollable:getComputedStyle(node).overflowY}));
    assert(scroller.room>=44,`Only ${scroller.room}px left for the conversation`);
    assert.equal(scroller.scrollable,'auto');
    assert.equal(await button(page,'ai-messages').evaluate(node=>getComputedStyle(node).overflowY),'visible');

    async function ask(question,answer,readEarlier) {
      let release;
      response={answer,ready:new Promise(resolve=>{release=resolve;})};
      const input=button(page,'ai-input');
      await input.fill(question);
      await input.press('Enter');
      const pending=panel.locator('.ai-message.ai-pending');
      await pending.waitFor();
      const sameBubble=await pending.elementHandle();
      assert(await button(page,'ai-send').isDisabled());
      await sameBubble.evaluate(node=>{
        node.reviewChanges=[];
        new MutationObserver(entries=>node.reviewChanges.push(...entries.map(()=>node.textContent)))
          .observe(node,{childList:true,characterData:true,subtree:true});
      });
      await conversation.evaluate((node,earlier)=>{
        node.scrollTop=earlier?0:Math.max(0,node.scrollHeight-node.clientHeight-20);
      },readEarlier);
      release();
      await page.waitForFunction(()=>!document.getElementById('ai-send').disabled);
      assert.equal(await sameBubble.evaluate(node=>node.textContent),answer);
      assert(await sameBubble.evaluate(node=>node===document.getElementById('ai-messages').lastElementChild));
      assert.deepEqual(await sameBubble.evaluate(node=>node.reviewChanges),[answer]);
      const relative=await conversation.evaluate(node=>({top:node.scrollTop,bottom:node.scrollHeight-node.clientHeight-node.scrollTop}));
      if(readEarlier){assert.equal(relative.top,0);assert(relative.bottom>56);}
      else assert(relative.bottom<2);
    }

    const line=ar?'هذا رد للاختبار مع فقرة عربية ومصطلح SAKER وأرقام 123.':'This is a test reply with a new line and a mixed العربية example 123.';
    await ask(ar?'اعرض رد طويل':'Show a long reply',`${Array(18).fill(line).join('\n')}\n${'UnbrokenReading'.repeat(22)}`,false);
    await ask(ar?'اعرض رد قصير':'Show a short reply',ar?'تم، خلني أوضح لك.':'Done. Here is the short reply.',true);
    const metrics=await panel.evaluate(node=>{
      const chat=node.querySelector('.sr-ai-content');
      const layout=window.reviewSakerLayout;
      cancelAnimationFrame(layout.raf);
      return {moved:layout.moved,frames:layout.frames,outerOverflow:node.scrollHeight-node.clientHeight,
        horizontal:Math.max(node.scrollWidth-node.clientWidth,chat.scrollWidth-chat.clientWidth),
        wideBubble:[...node.querySelectorAll('.ai-message')].some(bubble=>bubble.scrollWidth-bubble.clientWidth>1)};
    });
    assert.equal(metrics.moved,null,`A control moved in ${JSON.stringify({viewport,ar,light,amethyst,shift:metrics.moved})}`);
    assert(metrics.frames>12);
    assert(metrics.outerOverflow<=1 && metrics.horizontal<=1 && !metrics.wideBubble,JSON.stringify(metrics));
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS floating SAKER ${ar?'Arabic':'English'} ${light?'light':'dark'}${amethyst?'+amethyst':''} ${viewport.width}x${viewport.height}: stable chrome, one scroll region, same bubble and opt-in scroll anchoring`);
  } finally {await context.close();}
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
    await originalPublicCase(browser,backend);
    await strictCorrections(browser,backend,false);
    await strictCorrections(browser,backend,true);
    await workspaceRefinement(browser,backend,false);
    await workspaceRefinement(browser,backend,true);
    for (const [i,[light,amethyst]] of [[false,false],[true,false],[false,true],[true,true]].entries()) {
      await floatingSakerStability(browser,backend,{viewport:i%2?{width:320,height:568}:{width:1920,height:1080},ar:false,light,amethyst});
      await floatingSakerStability(browser,backend,{viewport:i%2?{width:390,height:844}:{width:320,height:568},ar:true,light,amethyst});
    }
    await floatingSakerStability(browser,backend,{viewport:{width:844,height:390},ar:true,light:true,amethyst:false});
    console.log(`PASS integration verification, Chromium ${browser.version()}`);
  } finally { await browser.close(); backend.close(); }
})().catch((error)=>{console.error(error);process.exitCode=1;});
