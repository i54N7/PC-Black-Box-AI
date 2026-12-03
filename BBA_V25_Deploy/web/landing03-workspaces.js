/* Workspace access states for Personal and the design-only Enterprise sample. */
const BbaLandingWorkspaces = (() => {
  'use strict';

  function render({ lang, mode, view, workspace, demo, signedIn }) {
    if (!workspace || mode === 'windows') return;
    const t = (ar, en) => lang === 'ar' ? ar : en;
    const content = document.getElementById('content');
    const panel = document.createElement('section');
    panel.id = 'l03-workspace-access';
    panel.className = 'panel l03-mvp-panel';
    const heading = document.createElement('h3');
    heading.id = 'l03-workspace-title';
    panel.setAttribute('aria-labelledby', heading.id);
    const message = document.createElement('p');

    if (mode === 'enterprise') {
      heading.textContent = demo ? t('معاينة Enterprise · بيانات اصطناعية', 'Enterprise preview · synthetic data')
        : t('مساحة المؤسسة غير متاحة', 'Organization workspace unavailable');
      message.textContent = demo
        ? t('استعرض مثال الأجهزة وحالاتها. ما فيه اتصال بمؤسسة أو وصول لسجل تدقيق فعلي.',
          'Explore the endpoint sample. There is no organization connection or live audit log.')
        : t('الدخول بحساب شخصي ما يعطي صلاحية مؤسسة. بيانات الأجهزة والأحداث والتدقيق تحتاج عضوية وصلاحية مثبتة في مساحة معتمدة.',
          'A personal account does not grant organization access. Endpoints, incidents and audit data require verified membership and permissions.');
    } else if (view === 'Devices') {
      heading.textContent = t('أجهزة Personal', 'Personal devices');
      message.textContent = signedIn
        ? t('تقدر تدير أسماء الأجهزة المحفوظة في حسابك. الجهاز يحتاج ربط مصرح به قبل توفر قراءات مباشرة.',
          'Manage device labels saved in your account. Live readings require an authorized device connection.')
        : t('سجّل دخولك لإدارة أجهزة حسابك. المعاينة التجريبية ما فيها معلومات جهازك.',
          'Sign in to manage your devices. The demo contains no information from your device.');
      const open = document.createElement('button');
      open.className = 'outline';
      open.type = 'button';
      open.textContent = signedIn ? t('أجهزة حسابي', 'My account devices') : t('سجّل دخولك', 'Sign in');
      open.addEventListener('click', () => document.getElementById(signedIn ? 'bba-top-devices' : 'enter-app').click());
      panel.append(open);
    } else {
      return;
    }

    panel.prepend(heading, message);
    content.firstElementChild.after(panel);
  }

  return { render };
})();
