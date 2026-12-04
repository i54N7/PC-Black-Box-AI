/* Adapter for the original public controls, loaded with the original simulator and SAKER code. */
let originalSignedIn = false;
let demoStarted = false;
const demoSections = [...document.querySelectorAll('[data-original-demo]')];

function publicDemo() {
  const body = document.body;
  return !originalSignedIn && !body.hasAttribute('data-account-pending') && !body.classList.contains('workspace-open');
}

function syncOriginal() {
  const publicPage = !document.body.classList.contains('workspace-open');
  const showDemo = publicDemo();
  for (const section of demoSections) section.hidden = !showDemo;
  if (!showDemo && recording) setRecording(false);

  if (publicPage && $('ai-launch').hidden) showAssistantLauncher();
  else if (!publicPage && !$('ai-launch').hidden) hideAssistant();
}

function localizeOriginal() {
  renderLanguage();
  aiMode();
  const note = document.querySelector('#logs [data-key="logNote"]');
  note.textContent = say('قراءات المحاكاة وحوادثها تُحفظ في هذا المتصفح. الحفظ السحابي إجراء مستقل من ذاكرة BBA.',
    'Simulated readings and incidents stay in this browser. Cloud saving is a separate action in BBA System Memory.');
  document.querySelector('#privacy [data-key="limits"]').textContent = say(
    'القراءات هنا محاكاة. تسأل الحُرّ باختيارك، وقد يراجع السؤال وسياق القراءات التجريبية إذا كانت الخدمة متاحة. التحكم بالجهاز خارج نطاق BBA.',
    'These readings are simulated. If you ask SAKER, the connected service may review your question and its demo context. Device control is outside BBA’s scope.');
}

document.addEventListener('bba:landing-session', ({detail}) => {
  originalSignedIn = detail === true;
  syncOriginal();
});
document.addEventListener('bba:landing-session-ready', syncOriginal);
document.addEventListener('bba:cockpit-render', syncOriginal);
new MutationObserver(localizeOriginal).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});

const demoVisibility = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting || demoStarted || !publicDemo()) return;
  demoStarted = true;
  demoVisibility.disconnect();
  setRecording(true);
}, {threshold:.12});
demoVisibility.observe($('logs'));
$('log-record').addEventListener('click', () => {
  demoStarted = true;
  demoVisibility.disconnect();
});

localizeOriginal();
syncOriginal();
window.BbaPublicOriginal = Object.freeze({selectedIncident});
