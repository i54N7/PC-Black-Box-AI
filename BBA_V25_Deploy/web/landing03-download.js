(() => {
  'use strict';
  const language = document.getElementById('l03-download-lang');
  const home = document.getElementById('l03-download-home');
  const panels = document.querySelectorAll('[data-download-lang]');
  let ar = new URLSearchParams(location.search).get('lang') === 'ar';

  function render() {
    document.documentElement.lang = ar ? 'ar' : 'en';
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
    document.title = ar ? 'تطبيق BBA لنظام Windows' : 'BBA for Windows';
    home.href = ar ? '../?lang=ar' : '../';
    language.textContent = ar ? 'English' : 'العربية';
    language.lang = ar ? 'en' : 'ar';
    for (const panel of panels) panel.hidden = panel.dataset.downloadLang !== document.documentElement.lang;
  }

  language.addEventListener('click', () => { ar = !ar; render(); });
  render();
})();
