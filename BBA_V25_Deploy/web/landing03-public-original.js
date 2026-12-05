/* Adapter for the original public controls, loaded with the original simulator and SAKER code. */
function mountOriginalGauges() {
  function connect(box, number, name) {
    const readout = document.createElement('span');
    readout.className = 'bba-gauge-readout';
    const label = document.createElement('small');
    label.textContent = name;
    readout.append(number, label);
    box.replaceChildren(readout);
    box.setAttribute('role', 'img');
    box.dataset.gaugeMetric = name.toLowerCase();
    const instrument = BbaPublicGauges.mount(box);
    return value => {
      instrument.set(value);
      number.textContent = pct(value);
      box.setAttribute('aria-label', `${name}: ${number.textContent}`);
    };
  }

  const logDials = [];
  const replayDials = [];
  for (const name of ['CPU', 'RAM', 'GPU']) {
    const box = document.createElement('div');
    box.className = 'gauge';
    $('log-gauges').append(box);
    logDials.push(connect(box, document.createElement('b'), name));
    const number = $('replay-' + name.toLowerCase());
    const replay = connect(number.parentElement, number, name);
    replay(null);
    replayDials.push(replay);
  }
  return {
    log: values => logDials.forEach((paint, index) => paint(values[index])),
    replay: values => replayDials.forEach((paint, index) => paint(values[index])),
  };
}

let originalSignedIn = false;
let demoStarted = false;
const demoSections = [...document.querySelectorAll('[data-original-demo]')];
const assistantPanel = $('ai-panel');
const conversation = assistantPanel.querySelector('.sr-ai-content');
const launcher = $('ai-launch');
const assistantHost = assistantPanel.parentElement;
const transcripts = new Map();
let assistantSurface = 'public';
let dockScroll = null;

conversation.addEventListener('scroll', () => {
  if (!assistantPanel.hasAttribute('data-saker-docked') || assistantPanel.hidden) return;
  const distance = conversation.scrollHeight - conversation.clientHeight - conversation.scrollTop;
  dockScroll = distance <= 56 ? null : conversation.scrollTop;
}, {passive:true});

function setAssistantSurface(surface) {
  if (assistantSurface === surface) return;
  // Close the original session's pending UI before swapping transcript and draft.
  // The request engine and read-only account checks belong to the existing assistant.
  if (!assistantPanel.isConnected) assistantHost.append(assistantPanel);
  hideAssistant();
  const messages = $('ai-messages');
  const input = $('ai-input');
  transcripts.set(assistantSurface, {messages:[...messages.childNodes], draft:input.value, history:aiHistory});
  const next = transcripts.get(surface);
  messages.replaceChildren(...(next?.messages ?? []));
  input.value = next?.draft ?? '';
  aiHistory = next?.history ?? [];
  assistantSurface = surface;
}

function syncAssistant(publicPage) {
  setAssistantSurface(publicPage ? 'public' : 'workspace');
  const dock = publicPage ? null : document.querySelector('#product .br-saker-dock');
  if (dock) {
    const remount = assistantPanel.parentElement !== dock;
    if (remount) dock.append(assistantPanel);
    assistantPanel.setAttribute('data-saker-docked', '');
    assistantPanel.setAttribute('role', 'region');
    localizeAssistantDisclosure();
    openAssistant(false);
    if (remount) conversation.scrollTop = dockScroll ?? conversation.scrollHeight;
    return;
  }

  if (assistantPanel.parentElement !== assistantHost) assistantHost.append(assistantPanel);
  assistantPanel.removeAttribute('data-saker-docked');
  assistantPanel.removeAttribute('role');
  localizeAssistantDisclosure();
  if (publicPage) {
    if (launcher.hidden) showAssistantLauncher();
  } else {
    assistantPanel.hidden = true;
    assistantPanel.inert = true;
  }
}

function layoutFloatingAssistant() {
  const heading = conversation.querySelector('.ai-head');
  const tasks = $('agent-toggle').parentElement;
  const notes = heading.querySelectorAll('.saker-tag,.saker-heritage');
  const taskDetails = document.createElement('div');
  taskDetails.className = 'agent-controls sr-ai-task-details';
  taskDetails.append($('agent-hint'), $('agent-examples'));
  conversation.prepend(...notes, taskDetails);
  assistantPanel.prepend(heading, tasks);
  $('ai-form').before(conversation.querySelector('.ai-suggestions'), conversation.querySelector('.ai-disclosure'));
  $('ai-input').dir = 'auto';
  conversation.tabIndex = 0;
  conversation.setAttribute('role', 'region');
  $('agent-toggle').addEventListener('click', () => {
    if (!agentMode || aiBusy) return;
    conversation.scrollTop += taskDetails.getBoundingClientRect().top - conversation.getBoundingClientRect().top;
  });
}

let workspaceDemoTelemetry = null;
function chatTelemetry() {
  if (publicDemo()) return {current:[...values],samples:samples.slice(-12).map(x=>x.values),recording};
  return workspaceDemoTelemetry ?? {current:[null,null,null],samples:[],recording:false};
}
function publicDemo() {
  const body = document.body;
  return !originalSignedIn && !body.hasAttribute('data-account-pending') && !body.classList.contains('workspace-open');
}

function syncOriginal() {
  const publicPage = !document.body.classList.contains('workspace-open');
  const showDemo = publicDemo();
  for (const section of demoSections) section.hidden = !showDemo;
  if (!showDemo && recording) setRecording(false);

  syncAssistant(publicPage);
}

function localizeAssistantDisclosure() {
  const disclosure = assistantPanel.querySelector('.ai-disclosure');
  disclosure.textContent = assistantPanel.hasAttribute('data-saker-docked')
    ? say('لا ترسل بيانات شخصية. عند الاتصال، يرسل سؤالك وسياق المحادثة الأخير إلى الخادم وGroq. قد تُرفق عينة المحاكاة المعلّمة فقط، ولا تُرسل القراءات المستوردة.',
      'Do not enter personal data. When connected, your question and recent chat context go to the assistant server and Groq. Only labeled demo samples may accompany chat; imported readings are never attached.')
    : tr('chatDisclosure');
}

function localizeOriginal() {
  renderLanguage();
  aiMode();
  localizeAssistantDisclosure();
  conversation.setAttribute('aria-label', say('المحادثة', 'Conversation'));
  const note = document.querySelector('#logs [data-key="logNote"]');
  note.textContent = say('قراءات المحاكاة وحوادثها تُحفظ في هذا المتصفح. الحفظ السحابي إجراء مستقل من ذاكرة BBA.',
    'Simulated readings and incidents stay in this browser. Cloud saving is a separate action in BBA System Memory.');
  document.querySelector('#privacy [data-key="limits"]').textContent = say(
    'القراءات هنا محاكاة. تسأل الحُرّ باختيارك، وقد يراجع السؤال وسياق القراءات التجريبية إذا كانت الخدمة متاحة. التحكم بالجهاز خارج نطاق BBA.',
    'These readings are simulated. If you ask SAKER, the connected service may review your question and its demo context. Device control is outside BBA’s scope.');
}

document.addEventListener('bba:account-context-changed', () => {
  workspaceDemoTelemetry = null;
  transcripts.clear();
  dockScroll = null;
  if (assistantPanel.hasAttribute('data-saker-docked')) openAssistant(false);
});
document.addEventListener('bba:landing-session', ({detail}) => {
  originalSignedIn = detail === true;
  syncOriginal();
});
document.addEventListener('bba:landing-session-ready', syncOriginal);
document.addEventListener('bba:cockpit-render', ({detail}) => {
  workspaceDemoTelemetry = null;
  if (detail.workspace && detail.demo && detail.mode === 'personal' && detail.rows.length) {
    const triplet = row => ['cpu','ram','gpu'].map(key => Number.isFinite(row[key]) && row[key]>=0 && row[key]<=100 ? row[key] : null);
    const samples = detail.rows.slice(-12).map(triplet);
    workspaceDemoTelemetry = {current:samples[samples.length-1],samples,recording:false};
  }
  syncOriginal();
});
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

layoutFloatingAssistant();
/* Keep chat controls inside the phone's visual viewport, including keyboard. */
const phoneChat=matchMedia('(max-width:700px)');
const chatSuggestions=assistantPanel.querySelector('.ai-suggestions');
const chatDisclosure=assistantPanel.querySelector('.ai-disclosure');
function sizePhoneChat(){
  if(phoneChat.matches&&!assistantPanel.hasAttribute('data-saker-docked')){
    if(chatDisclosure.parentElement!==conversation)conversation.append(chatSuggestions,chatDisclosure);
    const vv=window.visualViewport;
    assistantPanel.style.setProperty('--bba-vv-top',Math.round(vv?.offsetTop||0)+'px');
    assistantPanel.style.setProperty('--bba-vv-height',Math.round(vv?.height||innerHeight)+'px');
  }else{
    if(chatDisclosure.parentElement===conversation)$('ai-form').before(chatSuggestions,chatDisclosure);
    assistantPanel.style.removeProperty('--bba-vv-top');
    assistantPanel.style.removeProperty('--bba-vv-height');
  }
}
phoneChat.addEventListener('change',sizePhoneChat);
window.visualViewport?.addEventListener('resize',sizePhoneChat,{passive:true});
window.visualViewport?.addEventListener('scroll',sizePhoneChat,{passive:true});
window.addEventListener('resize',sizePhoneChat,{passive:true});
new MutationObserver(sizePhoneChat).observe(assistantPanel,{attributes:true,attributeFilter:['data-saker-docked','hidden']});
sizePhoneChat();

localizeOriginal();
syncOriginal();
window.BbaPublicOriginal = Object.freeze({selectedIncident});
