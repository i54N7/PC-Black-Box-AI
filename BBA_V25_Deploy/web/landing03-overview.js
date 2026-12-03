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
      sections: [
        ['المراقبة والقياسات', 'Monitoring and readings', 'استورد قياساتك محليًا، وراجع الاستخدام وحرارة المعالج إذا سجلها الملف. الربط المباشر والحساسات الحية ضمن التطوير.', 'Open a local log to review usage and CPU temperature when recorded. Live sensor integration is in development.'],
        ['Incident Replay وتحليل SAKER', 'Incident Replay and SAKER', 'راجع وقت تجاوز القيم والقراءات المحيطة. ملخص الأدلة المحلي متاح، والتحليل المرتبط بمزود SAKER ينتظر تحقق بيئة الاختبار.', 'Review threshold crossings and nearby readings. Local evidence is available. Connected SAKER awaits test-environment verification.'],
        ['Performance Lab', 'Performance Lab', 'اختبارات الأداء وتقييم قدرات الجهاز ضمن التطوير. عرض الأرقام يعتمد على نتيجة قياس قابلة للتحقق.', 'Benchmarks and device capability assessment are in development. Results require a measured, verifiable workload.'],
        ['مناسبة لأجهزتك الشخصية', 'For your personal devices', 'ابدأ بعينة الزائر. للدخول، استخدم حسابك لإدارة تعريفات أجهزتك، أو افتح قراءات مسجلة. غيّر الثيم من داخل مساحة العمل.', 'Start with the guest sample. Sign in to manage device labels or open a recorded log. Change the theme in the workspace.'],
      ],
    },
    enterprise: {
      hero: [['تابع أجهزة المؤسسة', 'See your endpoints'], ['من مساحة واحدة.', 'in one workspace.']],
      intro: ['استعرض نموذج إدارة الأجهزة والأحداث لفرق IT. بيانات المؤسسة الفعلية تحتاج عضوية موثقة وتكامل معتمد.',
        'Explore endpoint and incident workflows for IT teams. Live organization data requires verified membership and an approved integration.'],
      sections: [
        ['الأجهزة والأقسام', 'Endpoints and departments', 'المعاينة تعرض عينة اصطناعية. عند اعتماد الربط، التنظيم بالأقسام والفروع والحالة يعتمد على آخر اتصال فعلي وقياسات مصرح بها.', 'The preview uses synthetic endpoints. After integration approval, departments, branches and status will reflect real heartbeats and approved readings.'],
        ['Add Device وJoin Organization', 'Add Device and Join Organization', 'مرحلة الربط المقترحة فيها رمز مؤقت أحادي الاستخدام واعتماد جهاز قابل للإلغاء. الفريق يطوّر تدفق التسجيل في تطبيق Windows.', 'The proposed enrollment uses a short-lived, single-use code and revocable device credentials. The desktop team owns the enrollment flow.'],
        ['الأحداث والأدلة والصلاحيات', 'Incidents, evidence and access', 'التدقيق والتحليل الفعلي وعزل بيانات المؤسسات تتطلب التحقق من الصلاحيات على الخادم قبل توفرها.', 'Live audit, analysis and organization data isolation require verified server-side authorization before release.'],
        ['لفرق IT المخوّلة', 'For authorized IT teams', 'جرّب العينة كزائر. الوصول الفعلي مستقبلاً يتطلب دعوة أو اعتماد من مسؤول مؤسستك. حساب Personal يحتفظ بسجلاته في مساحته.', 'Explore the guest sample. Future live access requires an invitation or approval from your organization administrator. Personal records stay in the Personal workspace.'],
      ],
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
    const nav = below.querySelector('.l03-overview-links');
    if (!below.querySelector('.l03-edition-section')) {
      const views = mode === 'personal' ? ['Performance','SAKER AI','Benchmark','Devices'] : ['Devices','Devices','Security events','Audit history'];
      const sections = item.sections.map((_,index) => {
        const section = document.createElement('section');
        section.className = 'section feature l03-edition-section';
        const narrative = document.createElement('div');
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'outline cinema-edition-open';
        open.dataset.cinemaWorkspace = views[index];
        narrative.append(document.createElement('p'),open);
        section.append(document.createElement('h2'),narrative);
        return section;
      });
      sections[0].id = 'l03-overview-details';
      nav.after(...sections);
    }
    below.querySelectorAll('.l03-edition-section').forEach((section,i) => {
      const [titleAr,titleEn,descAr,descEn] = item.sections[i];
      section.firstElementChild.textContent = local([titleAr,titleEn]);
      section.querySelector('p').textContent = local([descAr,descEn]);
      section.querySelector('button').textContent = ar ? 'جرّب في مساحة العمل ↗' : 'Try in workspace ↗';
    });
  }

  new MutationObserver(applyLanguage).observe(root,{attributes:true,attributeFilter:['lang']});
  applyLanguage();
})();
