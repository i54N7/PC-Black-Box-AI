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
    await page.waitForFunction(()=>document.getElementById('product').getAnimations().some(animation=>animation.playState==='running'));
    const performance = page.locator('#sidebar [data-view="Performance"]');
    await performance.click();
    await page.waitForFunction(()=>document.querySelector('.cinema-indicator').getAnimations().length>0);
    assert.equal(await performance.getAttribute('aria-current'),'page');
    const reading = page.locator('#cinema-reading-index');
    const latest = await reading.getAttribute('aria-valuetext');
    await reading.press('Home');
    assert.notEqual(await reading.getAttribute('aria-valuetext'),latest);
    await page.screenshot({path:path.join(OUTPUT,`cinema-workspace-${label}.png`)});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.body.classList.contains('cinema-motion-enabled'));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#sidebar [data-view="Benchmark"]').click();
    await page.waitForFunction(()=>!document.body.classList.contains('cinema-motion-enabled'));
    await page.locator('#sidebar [data-view="Performance"]').click();
    await page.waitForFunction(()=>document.body.classList.contains('cinema-motion-enabled'));
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('bba:benchmark-state',{detail:true})));
    await page.waitForFunction(()=>!document.body.classList.contains('cinema-motion-enabled'));
    assert.deepEqual(audit.errors,[]);
    assert.deepEqual(audit.unexpected,[]);
    console.log(`PASS cinematic ${label}: coordinated scroll, shared layout, tabs, keyboard chart, reduced-motion, benchmark pause, CSP; rAF ${JSON.stringify(sample)}`);
  } finally { await context.close(); }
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
    await motionCase(browser,backend,{width:1440,height:960},'desktop');
    await motionCase(browser,backend,{width:390,height:844},'mobile viewport');
    if (process.env.BBA_RECORD_L03 === '1') await record(browser,backend);
    console.log(`PASS integration verification, Chromium ${browser.version()}`);
  } finally { await browser.close(); backend.close(); }
})().catch((error)=>{console.error(error);process.exitCode=1;});
