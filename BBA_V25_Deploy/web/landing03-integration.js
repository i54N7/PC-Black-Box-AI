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

  function updateEntry() {
    const ar = root.lang === 'ar';
    const inside = document.body.classList.contains('workspace-open');
    signIn.textContent = signedIn ? (ar ? 'حسابي' : 'My account') : (ar ? 'سجّل دخولك' : 'Sign in');
    download.textContent = ar ? 'تحميل Windows' : 'Windows download';
    download.href = 'download/' + (ar ? '?lang=ar' : '');
    importButton.disabled = !signedIn || byId('shell').dataset.mode === 'enterprise';
    importButton.title = signedIn ? '' : (ar ? 'سجّل دخولك لاستيراد ملف محلي' : 'Sign in to import a local file');
    notice.hidden = !inside;
    notice.textContent = byId('l03-root').hasAttribute('data-account-pending') && !signedIn
      ? (ar ? 'بانتظار التحقق من جلسة الحساب. افتح الحساب لإعادة المحاولة إذا انقطع الاتصال.'
        : 'Waiting to verify the account session. Open your account to retry if the connection is interrupted.')
      : signedIn ? (ar
      ? 'ما فيه جهاز متصل. تقدر تدير تعريفات الأجهزة والسجلات من حسابك أو تستورد قراءاتك من ملف محلي.'
      : 'No device is connected. Open your account to manage device labels and archives, or import your readings from a local file.') : (ar
      ? 'أنت الآن في وضع الزائر. القراءات المعروضة توضيحية وليست من جهازك. سجّل دخولك واربط جهازك لعرض قراءاته الفعلية.'
      : 'You are in guest mode. The readings shown are illustrative and do not come from your device. Sign in and connect your device to see actual readings.');
  }

  signIn.addEventListener('click', () => byId(signedIn ? 'bba-account-open' : 'enter-app').click());
  if (new URLSearchParams(location.search).get('lang') === 'ar' && root.lang !== 'ar') byId('lang').click();
  previousLanguage = root.lang;
  byId('settings-language').addEventListener('click', () => byId('lang').click());
  document.addEventListener('bba:enter-dashboard', () => { if (!document.body.classList.contains('workspace-open')) byId('openApp').click(); });
  document.addEventListener('bba:landing-session', (event) => {
    signedIn = event.detail === true;
    if (byId('l03-root').hasAttribute('data-account-pending')) {
      document.dispatchEvent(new Event('bba:landing-session-ready'));
    }
    updateEntry();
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
