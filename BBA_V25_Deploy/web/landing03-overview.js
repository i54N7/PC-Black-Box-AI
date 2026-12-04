/* Public product overviews share Landing 03 assets and its working preview. */
(() => {
  'use strict';
  const mode = document.body.dataset.overview;
  const root = document.documentElement;
  const links = document.querySelectorAll('[data-l03-public-overview]');
  const below = document.querySelector('.below');
  const copy = {
    personal: {
      hero: [['افهم أداء جهازك', 'Understand your device'], ['لحظة بلحظة.', 'one reading at a time.']],
      intro: ['استعرض قياسات الجهاز وسجل الأعطال والأدلة في مساحة Personal. القراءات الحية تحتاج ربط معتمد.',
        'Review recorded readings, incidents and evidence in Personal. Live monitoring requires an authorized device connection.'],
    },
    enterprise: {
      hero: [['تابع أجهزة المؤسسة', 'See your endpoints'], ['من مساحة واحدة.', 'in one workspace.']],
      intro: ['استعرض نموذج إدارة الأجهزة والأحداث لفرق IT. بيانات المؤسسة الفعلية تحتاج عضوية موثقة وتكامل معتمد.',
        'Explore endpoint and incident workflows for IT teams. Live organization data requires verified membership and an approved integration.'],
    },
  };

  function applyLanguage() {
    const ar = root.lang === 'ar';
    below.querySelector('.l03-overview-links').setAttribute('aria-label', ar ? 'نسخ منتج BBA' : 'BBA product editions');
    links.forEach((link) => {
      link.href = `/landing-03/${link.dataset.l03PublicOverview}${ar ? '?lang=ar' : ''}`;
      if (link.dataset.l03PublicOverview === mode) link.setAttribute('aria-current', 'page');
    });
    if (!copy[mode]) return;

    const item = copy[mode];
    const local = (pair) => pair[ar ? 0 : 1];
    document.title = mode === 'personal' ? 'BBA Personal' : 'BBA Enterprise';
    const hero = document.querySelector('.intro');
    hero.querySelector('.eyebrow').textContent = document.title;
    hero.querySelectorAll('h1 span').forEach((part,i) => { part.textContent = local(item.hero[i]); });
    hero.querySelector('p').textContent = local(item.intro);
    const details = hero.querySelector('a:is([href="#intelligence"], [href="#l03-overview-details"])');
    details.href = '#l03-overview-details';
    details.textContent = ar ? 'تفاصيل النسخة' : 'Edition details';
  }

  new MutationObserver(applyLanguage).observe(root,{attributes:true,attributeFilter:['lang']});
  applyLanguage();
})();
