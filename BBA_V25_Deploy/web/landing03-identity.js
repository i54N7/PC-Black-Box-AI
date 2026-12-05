/* Presentation adapters for the existing workspace DOM. Data and actions stay with their owners. */
const BbaIdentity = (() => {
  'use strict';
  const root = document.documentElement;
  const preferenceKey = 'bba-preview-accent';
  try {
    if (localStorage.getItem(preferenceKey)==='amethyst') root.dataset.bbaAccent='amethyst';
  } catch {
    // A blocked storage area still allows an appearance preference for this page.
  }

  function syncAccentControls() {
    const ar=root.lang==='ar', purple=root.dataset.bbaAccent==='amethyst';
    for(const button of document.querySelectorAll('[data-bba-accent-switch]')){
      button.setAttribute('aria-pressed',String(purple));
      button.textContent=ar?'المظهر البنفسجي':'Amethyst theme';
    }
  }
  function toggleAccent(){
    if(root.dataset.bbaAccent==='amethyst')delete root.dataset.bbaAccent;
    else root.dataset.bbaAccent='amethyst';
    try{localStorage.setItem(preferenceKey,root.dataset.bbaAccent??'default');}catch{}
    syncAccentControls();
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-bba-accent-switch]');
    if(button)toggleAccent();
  });
  window.addEventListener('storage',event=>{
    if(event.key!==preferenceKey)return;
    if(event.newValue==='amethyst')root.dataset.bbaAccent='amethyst';
    else delete root.dataset.bbaAccent;
    syncAccentControls();
  });
  new MutationObserver(syncAccentControls).observe(root,{attributes:true,attributeFilter:['lang','data-bba-accent']});
  document.addEventListener('DOMContentLoaded',syncAccentControls);
  syncAccentControls();

  function node(tag,className,text) {
    const element=document.createElement(tag);
    if (className) element.className=className;
    if (text) element.textContent=text;
    return element;
  }
  const locale = (lang,en,ar) => lang==='ar' ? ar : en;

  function organizeSidebar(sidebar,lang) {
    const section=sidebar.querySelector('.navgroup');
    if (section) section.textContent=locale(lang,'Workspace','مساحة العمل');
    const firstSystem=sidebar.querySelector('[data-view="Settings"]');
    if (firstSystem) firstSystem.before(node('div','br-side-divider'));
    const saker=sidebar.querySelector('[data-view="SAKER AI"]');
    if (saker) saker.classList.add('br-saker-entry');
    const selected=sidebar.querySelector('[aria-current="page"]');
    if (selected && sidebar.clientWidth && sidebar.scrollWidth>sidebar.clientWidth) {
      const bounds=sidebar.getBoundingClientRect();
      const control=selected.getBoundingClientRect();
      const shift=control.left<bounds.left ? control.left-bounds.left :
        Math.max(0,control.right-bounds.right);
      if (shift) sidebar.scrollBy({left:shift,behavior:'instant'});
    }
  }

  function personal(content) {
    const layout=content.querySelector('.personal-layout');
    const original=layout.firstElementChild;
    const metrics=original.querySelector('.metrics');
    const [chart,processes]=original.querySelector('.workgrid').children;
    const timeline=original.querySelector('.bottomgrid > .panel');
    const rail=node('aside','br-device-rail');
    const [saker,health]=layout.querySelector('.saker-rail').children;
    chart.classList.add('sr-personal-chart');
    rail.append(timeline,saker,health);
    layout.replaceChildren(metrics,chart,rail,processes);
    processes.classList.add('br-recent-processes');
    const source=content.querySelector('#l03-mvp');
    if (source) {
      layout.after(source);
      source.classList.add('br-overview-source');
    }
  }

  function enterprise(content,lang) {
    const board=content.querySelector('.workgrid');
    const metrics=content.querySelector('.metrics');
    const access=content.querySelector('#l03-workspace-access');
    const lower=content.querySelector('.bottomgrid');
    const [inventory,health]=board.children;
    const [events,analysis]=lower.children;
    const rail=node('aside','br-operations-rail');
    const title=node('h3','br-operations-heading',locale(lang,'Operational status','الحالة التشغيلية'));
    inventory.classList.add('br-inventory');
    events.classList.add('br-security-events');
    analysis.classList.add('br-enterprise-saker');
    metrics.classList.add('br-operations-metrics');
    rail.append(title,metrics,health);
    if (access) rail.append(access);
    board.classList.add('br-operations');
    board.append(rail,events,analysis);
    lower.remove();
  }

  function investigationLayout(analysis, lang) {
    const layout=node('div','br-investigation-layout');
    const chat=node('aside','l03-original br-saker-dock');
    chat.setAttribute('aria-label',locale(lang,'SAKER conversation','?????? ??????'));
    analysis.replaceWith(layout);
    layout.append(chat,analysis);
  }

  function investigation(content,lang) {
    const heading=content.querySelector('.dashheader');
    const panels=content.querySelector('.workgrid');
    const panel=content.querySelector('#l03-mvp');
    const mark=panel?.querySelector('.cinema-saker-mark') ?? panels.querySelector('.saker img');
    const method=panels.lastElementChild;
    const actions=panels.querySelector('.sakeractions');
    if (mark) heading.prepend(mark);
    heading.classList.add('br-investigation-header');
    const banner=node('img','saker-brand-header');
    banner.src='/landing-03/saker-brand-banner.png';
    banner.alt='';
    banner.draggable=false;
    banner.width=2172;banner.height=724;
    heading.prepend(banner);
    heading.querySelector('p').textContent=locale(lang,'Review recorded evidence and examine its context.',
      'راجع الأدلة المسجّلة وتتبّع سياقها.');
    if (!panel) {
      panels.classList.add('br-investigation-basic');
      investigationLayout(panels,lang);
      return;
    }
    const evidence=node('section','br-evidence');
    const rail=node('aside','br-evidence-context');
    const source=panel.querySelector('.l03-mvp-source');
    const next=panel.querySelector('.cinema-saker-next');
    for (const child of [...panel.children]) {
      if (child!==source && child!==next) evidence.append(child);
    }
    const contextTitle=node('h3','',locale(lang,'What does this recording show?','وش توضّح هالقراءات؟'));
    rail.append(contextTitle,source);
    if (next) rail.append(next);
    if (actions) rail.append(actions);
    if (!next) {
      method.classList.add('br-evidence-method');
      rail.append(method);
    }
    panel.replaceChildren(evidence,rail);
    panel.classList.add('br-investigation');
    panels.remove();
    investigationLayout(panel,lang);
  }

  function settings(content,lang) {
    const group=content.querySelector('.fullpanel .inline');
    const accent=node('button','outline',locale(lang,'Amethyst theme','المظهر البنفسجي'));
    accent.type='button';
    accent.dataset.bbaAccentSwitch='';
    const update = () => accent.setAttribute('aria-pressed',String(root.dataset.bbaAccent==='amethyst'));
    update();
    const appearance=node('section','br-settings-group');
    const session=node('section','br-settings-group');
    const appearanceActions=node('div','br-settings-actions');
    appearanceActions.append(group.querySelector('#inTheme'),accent);
    appearance.append(node('h4','',locale(lang,'Appearance','المظهر')),appearanceActions);
    const workspaceActions=node('div','br-settings-actions');
    workspaceActions.append(group.querySelector('#inLang'),group.querySelector('[data-action="clear"]'));
    session.append(node('h4','',locale(lang,'Workspace','مساحة العمل')),workspaceActions);
    group.classList.add('br-settings');
    group.append(appearance,session);
  }

  function compose(content,sidebar,detail) {
    const {lang,mode,view}=detail;
    organizeSidebar(sidebar,lang);
    if (view==='Overview' && mode==='personal') personal(content);
    if (view==='Overview' && mode==='enterprise') enterprise(content,lang);
    if (view==='SAKER AI') investigation(content,lang);
    if (view==='Settings') settings(content,lang);
    if (mode==='personal' && view==='Performance') {
      const info=content.querySelector('#l03-mvp');
      const chart=content.querySelector('.chart')?.closest('.panel');
      if (info && chart) chart.after(info);
    }
  }

  return {compose};
})();
