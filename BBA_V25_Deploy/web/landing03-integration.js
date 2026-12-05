/* Entry controls for the approved design. Account state comes from the previous UI. */
(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const root = document.documentElement;
  const notice = byId('l03-session-notice');
  const signIn = byId('l03-sign-in');
  const download = byId('l03-windows-download');
  const importButton = byId('import');
  let signedIn = false;
  let previousLanguage = root.lang;
  let introEntry = false;
  let introTimer;
  const intro = byId('l03-intro');
  const welcome = byId('l03-welcome');
  const welcomeLang = byId('l03-welcome-lang');
  function finishWelcome() {
    if (!welcome.open) return;
    welcome.close();
    if (!signedIn) {introEntry = true;byId('enter-app').click();}
  }
  byId('l03-welcome-enter').addEventListener('click', finishWelcome);
  welcome.addEventListener('cancel', event => {event.preventDefault();finishWelcome();});
  welcomeLang.addEventListener('click', () => byId('lang').click());
  const googleReturn = ['success','failed'].includes(new URLSearchParams(location.search).get('google'));
  let introSeen = false;
  try { introSeen = sessionStorage.getItem('bba-l03-welcome-v2') === '1'; } catch (_) {}
  function finishIntro() {
    if (!intro.open) return;
    clearTimeout(introTimer);
    intro.close();
    if (!signedIn) welcome.showModal();
  }
  const brandContainers=[...document.querySelectorAll('.l03-intro-brand,.l03-intro-emblem,.l03-welcome-brand')];
  function syncBrandReadiness(){
    const theme=root.dataset.bbaAccent==='amethyst'?'amethyst':'ocean';
    for(const container of brandContainers){
      const img=container.querySelector('.bba-logo-'+theme);
      container.toggleAttribute('data-brand-ready',!!(img?.complete&&img.naturalWidth));
    }
  }
  for(const container of brandContainers)for(const img of container.querySelectorAll('img')){
    img.addEventListener('load',syncBrandReadiness);
    img.addEventListener('error',syncBrandReadiness);
  }
  new MutationObserver(syncBrandReadiness).observe(root,{attributes:true,attributeFilter:['data-bba-accent']});
  syncBrandReadiness();
  async function startIntro() {
    if (introSeen || googleReturn || signedIn || document.body.dataset.overview || document.body.hasAttribute('data-account-pending') || byId('bba-account').open) return;
    introSeen = true;
    try { sessionStorage.setItem('bba-l03-welcome-v2', '1'); } catch (_) {}
    // A bounded image decode wait avoids playing a completely blank logo.
    const theme=root.dataset.bbaAccent==='amethyst'?'amethyst':'ocean';
    const img=intro.querySelector('.l03-intro-brand .bba-logo-'+theme);
    if(img&&!(img.complete&&img.naturalWidth)&&typeof img.decode==='function'){
      await Promise.race([img.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1800))]);
    }
    syncBrandReadiness();
    if(signedIn||byId('bba-account').open)return;
    intro.showModal();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finishIntro();
    else introTimer = setTimeout(finishIntro, 4600);
  }
  byId('l03-intro-skip').addEventListener('click', finishIntro);
  intro.addEventListener('cancel', event => {event.preventDefault();finishIntro();});
  byId('bba-account').addEventListener('close', () => {introEntry = false;});
  document.addEventListener('DOMContentLoaded', async () => {
    try { await startIntro(); } finally { byId('l03-boot-cover')?.remove(); }
  }, {once:true});

  function updateEntry() {
    const ar = root.lang === 'ar';
    welcomeLang.textContent = ar ? 'English' : 'العربية';
    const inside = document.body.classList.contains('workspace-open');
    signIn.textContent = signedIn ? (ar ? 'حسابي' : 'My account') : (ar ? 'سجّل دخولك' : 'Sign in');
    download.textContent = ar ? 'تحميل Windows' : 'Windows download';
    download.href = (inside || document.body.hasAttribute('data-overview')) ? 'download/' + (ar ? '?lang=ar' : '') : '#download-entry';
    const finalDownload = byId('fd-download-link');
    if (finalDownload) finalDownload.href = 'download/' + (ar ? '?lang=ar' : '');
    importButton.disabled = !signedIn || byId('shell').dataset.mode === 'enterprise';
    importButton.title = signedIn ? '' : (ar ? 'سجّل دخولك لاستيراد ملف محلي' : 'Sign in to import a local file');
    notice.hidden = !inside;
    notice.textContent = byId('l03-root').hasAttribute('data-account-pending') && !signedIn
      ? (ar ? 'بانتظار التحقق من جلسة الحساب. افتح الحساب لإعادة المحاولة إذا انقطع الاتصال.'
        : 'Waiting to verify the account session. Open your account to retry if the connection is interrupted.')
      : signedIn ? (ar
      ? 'ما فيه جهاز متصل. تقدر تدير أجهزتك وسجلاتك من الحساب أو تستورد ملف قراءات محلي.'
      : 'No device is connected. Manage devices and archives in your account, or import a local file.') : (ar
      ? 'أنت الآن في وضع الزائر. القراءات المعروضة عيّنة توضيحية.'
      : 'You are in guest mode. The readings shown are illustrative.');
  }

  signIn.addEventListener('click', () => byId(signedIn ? 'bba-account-open' : 'enter-app').click());
  if (new URLSearchParams(location.search).get('lang') === 'ar' && root.lang !== 'ar') byId('lang').click();
  previousLanguage = root.lang;
  byId('settings-language').addEventListener('click', () => byId('lang').click());
  document.addEventListener('bba:enter-dashboard', () => { if (introEntry) {introEntry=false;return;} if (!document.body.classList.contains('workspace-open')) byId('openApp').click(); });
  document.addEventListener('bba:landing-session', (event) => {
    signedIn = event.detail === true;
    if (byId('l03-root').hasAttribute('data-account-pending')) {
      document.dispatchEvent(new Event('bba:landing-session-ready'));
    }
    updateEntry();
    if (!signedIn && document.readyState !== 'loading') startIntro();
  });

  const observe = new MutationObserver(() => {
    if (root.lang !== previousLanguage) {
      previousLanguage = root.lang;
      const current = new URL(location.href);
      if (root.lang === 'ar') current.searchParams.set('lang','ar');
      else current.searchParams.delete('lang');
      history.replaceState(history.state, '', current);
      byId('language').click();
    }
    updateEntry();
  });
  observe.observe(root, { attributes: true, attributeFilter: ['lang'] });
  observe.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  updateEntry();
})();
