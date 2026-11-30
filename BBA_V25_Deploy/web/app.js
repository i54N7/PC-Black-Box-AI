'use strict';
const text = {
 ar:{demo:'عرض تجريبي',home:'الرئيسية',logs:'السجل',assistant:'التشخيص',alerts:'التنبيهات',privacy:'الخصوصية',settings:'الإعدادات',intro:'خل مراقبة جهازك علينا، وتفرّغ للي يهمك.',system:'حالة النظام',simulated:'قراءات محاكاة، وليست من جهازك.',trend:'اتجاه الأداء',recorder:'مسجل الصندوق الأسود',nextSample:'قراءة تجريبية جديدة',limited:'نقرأ أداء المكونات فقط',limitedText:'نسخة العرض ما تقرأ ملفاتك الشخصية.',remote:'لا تحكم عن بعد',remoteText:'نسخة العرض ما تتحكم بجهازك أو تنفذ أوامر عليه.',local:'بياناتك تبقى عندك',localText:'نسخة العرض ما ترسل القراءات لأي خادم.',openPrivacy:'مركز الخصوصية',logNote:'سجل محاكاة مؤقت في ذاكرة الصفحة، يختفي عند إعادة التحميل.',time:'الوقت',emptyLogs:'لا توجد قراءات مسجلة.',clear:'مسح السجل التجريبي',rulesNote:'سمّ، وش تبي نساعدك فيه؟ اختر حالة تجريبية. التشخيص الحالي يعتمد على قواعد محلية، وليس نموذجًا لغويًا.',scenario:'اختر حالة للاختبار',normal:'أداء اعتيادي',cpuHigh:'ارتفاع استخدام المعالج',ramHigh:'ضغط على الذاكرة',unknown:'قراءات غير متاحة',analyze:'ابدأ التشخيص',alertNote:'تنبيهات ناتجة عن قراءات العرض فقط.',privacyIntro:'هذه النسخة لا تتصل بجهازك. هذه الحقول الستة هي عقد البيانات المعتمد في المختبر.',boundaries:'حدود النسخة الحالية',limits:'لا شبكة أو نموذج لغوي في العرض. عزل Windows والتشفير والمراجعة الأمنية ما زالت غير معتمدة.',start:'ابدأ التسجيل التجريبي',stop:'أوقف التسجيل التجريبي',on:'● محاكاة نشطة',off:'غير نشط',noFlags:'القراءات التجريبية ضمن الحدود المحددة، لكن هذا ما يعني أن الجهاز خالٍ من الأعطال.',cpuAdvice:'انتبه، استخدام المعالج مرتفع في الحالة التجريبية. راجع استهلاك البرامج من إدارة المهام.',ramAdvice:'الذاكرة عليها ضغط في الحالة التجريبية. احفظ شغلك قبل ما تقفل البرامج اللي ما تحتاجها.',missing:'القراءات غير متاحة حاليًا؛ ما نقدر نحدد حالة الجهاز.'},
 en:{demo:'DEMO',home:'Home',logs:'Logs',assistant:'Diagnostics',alerts:'Alerts',privacy:'Privacy',settings:'Settings',intro:'Your device status, all in one place.',system:'System status',simulated:'Simulated readings, not from your device.',trend:'Performance trend',recorder:'Black Box Recorder',nextSample:'New simulated reading',limited:'Limited telemetry',limitedText:'Component readings, not personal files.',remote:'No remote control',remoteText:'No command channel in this preview.',local:'Local first',localText:'No telemetry upload or cloud connection.',openPrivacy:'Explore Privacy Center',logNote:'Temporary simulated history in page memory; cleared on reload.',time:'Time',emptyLogs:'No recorded samples.',clear:'Clear demo log',rulesNote:'Deterministic demo rules only; no language model connected.',scenario:'Choose a test scenario',normal:'Typical load',cpuHigh:'High CPU utilization',ramHigh:'Memory pressure',unknown:'Unavailable readings',analyze:'Analyze scenario',alertNote:'Alerts from simulated readings only.',privacyIntro:'This preview does not connect to your device. These six fields define the lab telemetry contract.',boundaries:'Current boundaries',limits:'No network or language model in the preview. Windows isolation, encryption and independent security review remain unverified.',start:'Start demo recording',stop:'Stop demo recording',on:'● Demo recording',off:'Inactive',noFlags:'Simulated readings do not exceed the configured thresholds. This does not establish device health.',cpuAdvice:'High simulated CPU utilization. Review workloads in Task Manager yourself.',ramAdvice:'High simulated memory pressure. Review open applications and save work before closing unnecessary ones.',missing:'Readings unavailable; device health cannot be inferred.'}
};
Object.assign(text.ar,{skipStartup:'تخطي المقدمة',welcomeTitle:'أرحب، حيّاك الله.',welcomeLead:'خل مراقبة جهازك علينا، وتفرّغ للي يهمك.',welcomePrivacy:'خصوصيتك أولويتنا',welcomeSensors:'نراقب أداء المكونات فقط',welcomeControl:'جهازك تحت سيطرتك دائمًا',enter:'حيّاك، خلنا نبدأ',welcomeNote:'نسخة عرض تجريبية، لا تتصل بجهازك.',appLanguage:'لغة التطبيق',languageNote:'العربية هي اللغة الافتراضية.',welcomeSettings:'الواجهة الترحيبية',welcomeSettingsNote:'استعرض شاشة البداية مرة ثانية.',replay:'عرض الترحيب'});
Object.assign(text.en,{skipStartup:'Skip intro',welcomeTitle:'Welcome to BBA.',welcomeLead:'Leave device monitoring to us and focus on what matters.',welcomePrivacy:'Your privacy comes first',welcomeSensors:'Hardware telemetry only',welcomeControl:'Your device stays in your control',enter:'Get started',welcomeNote:'Demo preview; no connection to your device.',appLanguage:'App language',languageNote:'Arabic is the default language.',welcomeSettings:'Welcome screen',welcomeSettingsNote:'View the welcome screen again.',replay:'Show welcome screen'});
Object.assign(text.ar,{closeSettings:'إغلاق'});
Object.assign(text.en,{closeSettings:'Close'});

Object.assign(text.ar,{"homeExplain": "من هنا تشوف مؤشرات أداء المعالج والذاكرة وكرت الشاشة، وتتابع تغيّرها مع الوقت. فعّل التسجيل عشان تجرب كيف يحتفظ الصندوق الأسود بالقراءات.", "logExplain": "إذا لاحظت بطء أو تغيّر في الأداء، يمديك ترجع للقراءات السابقة وتقارن بينها. ابدأ التسجيل من الرئيسية، وبتظهر هنا القراءات بالوقت اللي تسجلت فيه.", "logRow1": "تتبّع الأداء", "logRow1Desc": "قارن نسب استخدام المكونات مع وقت تسجيلها.", "logRow2": "آخر القراءات", "logRow2Desc": "يحتفظ العرض بآخر 60 قراءة أثناء الجلسة.", "diagExplain": "سمّ، وش تبي تعرف عن أداء جهازك؟ هنا تقدر تجرب حالات مختلفة وتشوف تفسير المؤشرات والخطوة المقترحة للتعامل معها.", "diagRow1": "فهم المؤشرات", "diagRow1Desc": "جرّب ارتفاع استخدام المعالج أو ضغط الذاكرة أو غياب القراءات.", "diagRow2": "أنت صاحب القرار", "diagRow2Desc": "التشخيص يعطيك إرشادات فقط، ولا ينفذ أي إجراء على جهازك.", "alertExplain": "هنا تطلع لك التنبيهات اللي تساعدك تنتبه بدري قبل تكبر المشكلة. النسخة الحالية تعرض تنبيهات مبنية على القراءات التجريبية الظاهرة فقط، عشان تكون الصورة أوضح لك من أول نظرة.", "alertRow1": "ارتفاع استخدام المعالج", "alertRow1Desc": "يظهر التنبيه إذا وصل استخدام المعالج التجريبي إلى 95% أو أكثر.", "alertRow2": "ضغط الذاكرة", "alertRow2Desc": "يظهر التنبيه إذا وصل استخدام الذاكرة التجريبي إلى 90% أو أكثر.", "alertRow3": "قراءات غير متاحة", "alertRow3Desc": "إذا غابت القراءات، ما نقدر نحكم على حالة الجهاز. جرّب هالحالة في قسم التشخيص.", "currentAlerts": "حالة التنبيهات الآن", "privacyExplain": "خصوصيتك من أساس تصميم BBA. هنا تعرف وش البيانات اللي صُمم النظام يقرأها، ووش الأشياء اللي ما يحتاج يوصل لها. الهدف مراقبة أداء المكونات، مو مراقبة استخدامك الشخصي.", "privacyRow1": "ملفاتك الشخصية خارج النطاق", "privacyRow1Desc": "لا وصول للملفات أو الصور أو محتوى الشاشة في نسخة العرض.", "privacyRow2": "بدون تحكم عن بعد", "privacyRow2Desc": "لا توجد قناة لتنفيذ الأوامر أو تغيير إعدادات جهازك.", "allowedFields": "حقول القراءات المحددة", "alertNote": "تنبيهات محاكاة وليست تشخيصًا لجهازك الفعلي.", "rulesNote": "التشخيص التجريبي يعتمد على قواعد محلية، وليس نموذجًا لغويًا متصلًا.", "privacyIntro": "هذه النسخة لا تتصل بجهازك. الحقول الستة المقابلة تحدد نطاق القراءات في المختبر."});
Object.assign(text.en,{"homeExplain": "See CPU, memory and GPU performance at a glance, follow changes over time, and start recording to try the Black Box log.", "logExplain": "When performance changes, revisit earlier readings and compare them. Start recording from Home to see timestamped samples here.", "logRow1": "Track performance", "logRow1Desc": "Compare component utilization with its recorded time.", "logRow2": "Recent readings", "logRow2Desc": "The demo retains the last 60 readings during the session.", "diagExplain": "Explore different performance scenarios, understand the indicators and see suggested next steps.", "diagRow1": "Understand the indicators", "diagRow1Desc": "Try high CPU utilization, memory pressure or unavailable readings.", "diagRow2": "You stay in control", "diagRow2Desc": "Diagnostics provide guidance only and never take action on your device.", "alertExplain": "Alerts help you notice potential issues early. This preview generates alerts only from the simulated readings shown, so you can understand what each alert means.", "alertRow1": "High CPU utilization", "alertRow1Desc": "An alert appears when simulated CPU utilization reaches 95% or more.", "alertRow2": "Memory pressure", "alertRow2Desc": "An alert appears when simulated memory utilization reaches 90% or more.", "alertRow3": "Unavailable readings", "alertRow3Desc": "Missing readings cannot establish device health. Try this scenario in Diagnostics.", "currentAlerts": "Current alert status", "privacyExplain": "Privacy is central to BBA. See which data the system is designed to read and what it never needs to access. The goal is hardware monitoring, not monitoring your personal activity.", "privacyRow1": "Personal files are out of scope", "privacyRow1Desc": "The preview has no access to files, photos or screen contents.", "privacyRow2": "No remote control", "privacyRow2Desc": "There is no channel for executing commands or changing device settings.", "allowedFields": "Defined telemetry fields", "alertNote": "Simulated alerts, not a diagnosis of your actual device.", "rulesNote": "The demo uses local rules, not a connected language model.", "privacyIntro": "This preview does not connect to your device. The six fields shown define the lab telemetry scope."});
Object.assign(text.ar,{"toastExplain": "إذا ظهرت قراءة تستدعي الانتباه، يطلع لك إشعار من أعلى الشاشة بدون ما يقطع عليك التصفح. جرّب التنبيه من هنا.", "testAlert": "جرّب تنبيهًا", "resetAlert": "إعادة القراءات الاعتيادية", "toastDemo": "BBA · تنبيه تجريبي"});
Object.assign(text.en,{"toastExplain": "When a reading needs attention, an alert slides in from the top without interrupting browsing. Try an alert here.", "testAlert": "Try a demo alert", "resetAlert": "Reset to typical readings", "toastDemo": "BBA · Simulated alert"});
Object.assign(text.ar,{latestReadings:'آخر القراءات',simulatedShort:'محاكاة',homeExplain:'من هنا تشوف مؤشرات أداء المعالج والذاكرة وكرت الشاشة، وتتابع تغيّرها مع الوقت. يبدأ التسجيل التجريبي تلقائيًا عند الدخول، وتقدر توقفه متى ما بغيت.',logExplain:'إذا لاحظت بطء أو تغيّر في الأداء، يمديك ترجع للقراءات السابقة وتقارن بينها. يبدأ التسجيل التجريبي تلقائيًا عند الدخول، وتظهر هنا القراءات بالوقت اللي تسجلت فيه. تقدر توقفه أو تستأنفه من هنا.',recordLive:'التسجيل شغّال · كل ثانية',recordPaused:'التسجيل متوقف',sampleCount:'قراءة محفوظة من 60'});
Object.assign(text.en,{latestReadings:'Latest readings',simulatedShort:'Simulated',homeExplain:'See CPU, memory and GPU performance at a glance and follow changes over time. Demo recording starts automatically and can be paused whenever you like.',logExplain:'Compare earlier readings to understand performance changes. Demo recording starts automatically; timestamped samples appear here. Pause or resume directly from this section.',recordLive:'Recording · every second',recordPaused:'Recording paused',sampleCount:'readings retained / 60'});
Object.assign(text.ar,{"identityTitle": "من الشغف إلى الابتكار", "identity1": "الهوية هذي ما اخترتها بشكل عشوائي؛ استلهمتها من الطيران العسكري السعودي، لأنه يرمز للدقة والجاهزية والثبات وقت الضغط، وهي نفس المبادئ اللي بنيت عليها مشروع PC BLACK BOX AI.", "identity2": "وأول طائرة حربية شفتها على أرض الواقع كانت اليوروفايتر تايفون (Eurofighter Typhoon)، اللي بدأت تدخل أسطول القوات الجوية الملكية السعودية في يونيو 2009، بدفعتها الأولى من طراز Tranche 2 ضمن مشروع السلام.", "identity3": "ومن هنا ارتبطت الهوية بطموحي الشخصي في أن أصبح مهندس طائرات حربية، فصار المشروع يجمع بين شغفي بالتقنية والطيران، ويعبّر عني وعن طموحي المستقبلي.", "identityRole": "مؤسس ومطوّر المشروع", "identitySource": "مرجع تاريخ التايفون", "chatOpen": "اسأل الحُرّ", "chatTitle": "الحُرّ | SAKER AI", "chatQ1": "وش فكرة المشروع؟", "chatQ2": "حلّل القراءات", "chatQ3": "كيف تحمون خصوصيتي؟", "chatDisclosure": "لا تكتب بيانات شخصية. عند الاتصال بالنموذج تُرسل رسالتك وقراءات المحاكاة المحددة وسياق المحادثة الأخير إلى خادم المساعد ومزوّد النموذج Groq. لا وصول لجهازك.", "chatLabel": "اسأل الحُرّ عن جهازك أو المشروع", "chatSend": "إرسال", "scenarioLabel": "تجربة تشخيص بالقواعد — منفصلة عن المساعد الذكي", "localText": "التسجيل محلي في الصفحة؛ المساعد المتصل يرسل السؤال وقراءات محاكاة محددة عند الإرسال فقط.", "limits": "العرض لا يتصل بجهازك. المساعد المتصل يستقبل السؤال وقراءات محاكاة فقط دون أدوات تنفيذ. عزل Windows والتشفير والمراجعة الأمنية غير معتمدة بعد."});
Object.assign(text.en,{"identityTitle": "From passion to innovation", "identity1": "I drew my project’s visual identity from Saudi military aviation: precision, readiness and reliability under pressure are the values I built PC BLACK BOX AI around.", "identity2": "The first fighter I saw in real life was the Eurofighter Typhoon. Saudi deliveries began in June 2009 with the first Tranche 2 aircraft under Project Salam.", "identity3": "This identity connects my passion for technology with my ambition to become a military aircraft engineer.", "identityRole": "Founder and developer", "identitySource": "Typhoon history source", "chatOpen": "Ask SAKER", "chatTitle": "SAKER AI", "chatQ1": "What is BBA?", "chatQ2": "Analyze the readings", "chatQ3": "How is privacy protected?", "chatDisclosure": "Do not enter personal data. When connected, your question, selected simulated readings and recent chat context are sent to the assistant server and Groq. No device access.", "chatLabel": "What would you like to know?", "chatSend": "Send", "scenarioLabel": "Rule-based simulation — separate from the assistant", "localText": "Recording stays in the page; the connected assistant sends only your question and selected simulated readings on request.", "limits": "No device connection. The connected assistant receives questions and simulated readings only, with no execution tools. Windows isolation, encryption and independent review are not certified."});
text.ar.sakerTag="عينٍ تراقب، وعقلٍ يحلّل."; text.en.sakerTag="An eye that watches. A mind that analyzes.";
text.ar.sakerHeritage="اسم مستوحى من الصقر الحُرّ، رمز الأصالة والفطنة في موروث الصقارة السعودية."; text.en.sakerHeritage="Named after the saker falcon, a symbol of heritage and sharp awareness in Saudi falconry.";
const fields=[['cpu_usage_pct','استخدام المعالج','CPU usage'],['ram_usage_pct','استخدام الذاكرة','RAM usage'],['cpu_temperature_c','حرارة المعالج','CPU temperature'],['gpu_temperature_c','حرارة كرت الشاشة','GPU temperature'],['gpu_usage_pct','استخدام كرت الشاشة','GPU usage'],['gpu_power_w','طاقة كرت الشاشة','GPU power']];
const $=id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
let language='ar', recording=false, timer=null, scenario='normal', analyzed=false;
let values=[42,68,38], samples=[], history=Array.from({length:20},(_,i)=>[30+(i*13%24),60+(i*7%12)]);
const tr=key=>text[language][key];
function renderGreeting(){$('greeting').textContent=language==='ar'?'أرحب، حيّاك الله.':'Good to see you.';}
function renderLanguage(){document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';document.querySelectorAll('[data-key]').forEach(node=>{node.textContent=tr(node.dataset.key);});for(const id of ['language','welcome-language','settings-language'])$(id).textContent=language==='ar'?'English':'العربية';const container=$('fields');container.replaceChildren();for(const [key,ar,en] of fields){const row=document.createElement('div'), label=document.createElement('span'), code=document.createElement('code');label.textContent=language==='ar'?ar:en;code.textContent=key;row.append(label,code);container.append(row);}renderGreeting();renderRecord();renderLogs();renderAlerts();renderDiagnostic();}
const sections = [...document.querySelectorAll('main > section')];
function markActive(id) {
    document.querySelectorAll('nav button').forEach(button => {
        if (button.dataset.target === id) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    });
}
function showPage(id, instant = false) {
    const section = sections.find(item => item.id === id);
    if (!section) return;
    markActive(id);
    const heading = section.querySelector('h1');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    if (id === 'home') window.scrollTo({ top: 0, behavior: instant ? 'instant' : 'smooth' });
    else section.scrollIntoView({ block: 'start', behavior: instant ? 'instant' : 'smooth' });
}
let scrollQueued = false;
function syncNavigation() {
    scrollQueued = false;
    if ($('app-shell').hidden || entering) return;
    const threshold = document.querySelector('.topbar').getBoundingClientRect().bottom + window.innerHeight * .28;
    let active = sections[0];
    for (const section of sections) if (section.getBoundingClientRect().top <= threshold) active = section;
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3) active = sections.at(-1);
    markActive(active.id);
}
window.addEventListener('scroll', () => {
    if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(syncNavigation); }
}, { passive: true });
const settings = $('settings-dialog');
$('open-settings').addEventListener('click', () => settings.showModal());
$('close-settings').addEventListener('click', () => settings.close());
settings.addEventListener('click', event => { if (event.target === settings) settings.close(); });
function svgNode(tag,attrs){const node=document.createElementNS(svgNS,tag);for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val);return node;}
function dialPoint(r,a){const rad=a*Math.PI/180;return [90+r*Math.sin(rad),82-r*Math.cos(rad)];}
function makeGauge(name,container){
 const box=document.createElement('div');box.className='gauge';box.setAttribute('role','img');
 const svg=svgNode('svg',{viewBox:'0 0 180 164',class:'flight-dial','aria-hidden':'true'});
 svg.append(svgNode('circle',{cx:90,cy:82,r:77,class:'dial-rim'}),svgNode('circle',{cx:90,cy:82,r:70,class:'dial-inner'}));
 const [x1,y1]=dialPoint(65,-135),[x2,y2]=dialPoint(65,135),d=`M${x1} ${y1} A65 65 0 1 1 ${x2} ${y2}`;
 const arc=svgNode('path',{d,pathLength:100,class:'dial-fill','stroke-dasharray':'0 100'});
 svg.append(svgNode('path',{d,class:'dial-track'}),arc);
 for(let i=0;i<=20;i++){const a=-135+i*13.5,major=i%5===0,[x,y]=dialPoint(58,a),[u,v]=dialPoint(major?49:54,a);svg.append(svgNode('line',{x1:x,y1:y,x2:u,y2:v,class:major?'dial-tick major':'dial-tick'}));if(major){const [tx,ty]=dialPoint(40,a),n=svgNode('text',{x:tx,y:ty,class:'dial-scale'});n.textContent=i*5;svg.append(n);}}
 const needle=svgNode('path',{d:'M87 90 L88 34 L90 29 L92 34 L93 90 Z',class:'dial-needle',transform:'rotate(-135 90 82)'});
 svg.append(needle,svgNode('circle',{cx:90,cy:82,r:5,class:'dial-hub'}));
 const number=svgNode('text',{x:90,y:127,class:'dial-number'}),unit=svgNode('text',{x:90,y:143,class:'dial-unit'});unit.textContent='UTILIZATION';svg.append(number,unit);
 const label=document.createElement('small');label.textContent=name;box.append(svg,label);$(container).append(box);return {arc,number,needle,box,name};
}
const gauges=['gauges','log-gauges'].map(id=>['CPU','RAM','GPU'].map(name=>makeGauge(name,id)));
function renderTelemetry(){gauges.forEach(group=>group.forEach((g,i)=>{const v=values[i],display=v===null?'—':`${v}%`;g.arc.setAttribute('stroke-dasharray',`${v??0} 100`);g.needle.setAttribute('transform',`rotate(${(v??0)*2.7-135} 90 82)`);g.number.textContent=display;g.box.setAttribute('aria-label',`${g.name}: ${display}`);}));const points=index=>history.map((v,i)=>`${i*400/Math.max(1,history.length-1)},${110-(v[index]??0)*1.05}`).join(' ');const cpu=points(0);$('cpu-line').setAttribute('points',cpu);$('ram-line').setAttribute('points',points(1));$('area-path').setAttribute('d',`M0 110 L${cpu.replaceAll(' ',' L')} L400 110Z`);}
function nextSample(){values=values.map((v,i)=>Math.max(0,Math.min(100,(v??[42,68,38][i])+Math.floor(Math.random()*13)-6)));commitSample();}
function commitSample(){history.push(values.slice(0,2));history=history.slice(-20);if(recording){samples.push({time:new Date().toLocaleTimeString('en-GB',{hour12:false}),values:[...values]});samples=samples.slice(-60);}renderTelemetry();renderLogs();renderAlerts(true);}
function renderRecord(){for(const id of ['record','log-record']){$(id).textContent=tr(recording?'stop':'start');$(id).setAttribute('aria-pressed',String(recording));}for(const id of ['record-status','log-record-status']){$(id).textContent=tr(recording?'recordLive':'recordPaused');$(id).classList.toggle('is-recording',recording);}}
function setRecording(on){if(on===recording)return;recording=on;clearInterval(timer);timer=null;if(on){nextSample();timer=setInterval(nextSample,1000);}renderRecord();}
let autoStarted=false;
function renderLogs(){const body=$('log-body');body.replaceChildren();for(const sample of [...samples].reverse()){const row=document.createElement('tr');for(const value of [sample.time,...sample.values.map(v=>v===null?'—':`${v}%`)]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}body.append(row);}$('empty-logs').hidden=samples.length>0;$('log-count').textContent=`${samples.length} ${tr('sampleCount')}`;$('clear-logs').disabled=!samples.length;}
function flags(v){if(v.some(n=>n===null))return ['missing'];const result=[];if(v[0]>=95)result.push('cpuAdvice');if(v[1]>=90)result.push('ramAdvice');return result.length?result:['noFlags'];}
let previousAlerts = new Set(), toastKeys = [], toastTimer, toastExitTimer, toastVersion = 0;
function updateToastText(){
    const names={cpuAdvice:'alertRow1',ramAdvice:'alertRow2',missing:'alertRow3'};
    $('toast-title').textContent=toastKeys.map(key=>tr(names[key])).join(' · ');
    $('toast-body').textContent=toastKeys.map(tr).join(' ');
}
function closeToast(){
    const toast=$('alert-toast');
    clearTimeout(toastTimer);clearTimeout(toastExitTimer);
    const version=++toastVersion;
    toast.classList.remove('toast-visible');
    toastExitTimer=setTimeout(()=>{if(version===toastVersion){toast.hidden=true;toastKeys=[];}},260);
}
function showToast(keys){
    if($('app-shell').hidden || $('app-shell').inert || settings.open)return;
    const toast=$('alert-toast');
    clearTimeout(toastTimer);clearTimeout(toastExitTimer);++toastVersion;
    toastKeys=keys;updateToastText();toast.hidden=false;
    toast.classList.remove('toast-visible');
    void toast.offsetWidth;
    toast.classList.add('toast-visible');
    toastTimer=setTimeout(closeToast,6500);
}
function renderAlerts(notify=false){
    const current=flags(values);
    $('alert-list').textContent=current.map(tr).join(' ');
    const active=current.filter(key=>key!=='noFlags');
    if(notify){
        const fresh=active.filter(key=>!previousAlerts.has(key));
        if(fresh.length)showToast(fresh);
        else if(!active.length && !$('alert-toast').hidden)closeToast();
    }
    previousAlerts=new Set(active);
    if(toastKeys.length)updateToastText();
}
$('dismiss-toast').addEventListener('click',closeToast);
$('test-alert').addEventListener('click',()=>{
    values=values[0]>=95?[42,96,38]:[98,68,38];
    previousAlerts=new Set();commitSample();
});
$('reset-alert').addEventListener('click',()=>{values=[42,68,38];commitSample();});
function renderDiagnostic(){if(!analyzed)return;const cases={normal:[42,68,38],cpu:[98,68,38],ram:[42,95,38],unknown:[null,null,null]};$('diagnostic').textContent=flags(cases[scenario]).map(tr).join(' ');}
for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',()=>{language=language==='ar'?'en':'ar';renderLanguage();});document.querySelectorAll('[data-target]').forEach(button=>button.addEventListener('click',()=>showPage(button.dataset.target)));$('sample').addEventListener('click',nextSample);for(const id of ['record','log-record'])$(id).addEventListener('click',()=>setRecording(!recording));$('log-sample').addEventListener('click',nextSample);$('clear-logs').addEventListener('click',()=>{samples=[];renderLogs();});$('diagnose').addEventListener('click',()=>{scenario=$('scenario').value;analyzed=true;renderDiagnostic();});window.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;});window.addEventListener('pageshow',event=>{if(event.persisted&&recording&&timer===null)timer=setInterval(nextSample,1000);});renderLanguage();renderTelemetry();

let launchTimer;
let entering = false;
function enterApp() {
    if (entering) return;
    entering = true;
    const welcome = $('welcome');
    const app = $('app-shell');
    const button = $('enter-app');
    const scroll = window.scrollY;
    const duration = 1100;
    button.disabled = true;
    welcome.classList.add('welcome-exit');
    welcome.scrollTop = scroll;
    welcome.inert = true;
    app.inert = true;
    document.body.classList.add('deck-handoff');
    app.classList.add('app-enter');
    app.hidden = false;
    showPage('home', true);
    window.scrollTo(0, 0);
    let finished = false;
    let fallback;
    let animations = [];
    const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(fallback);
        welcome.hidden = true;
        welcome.classList.remove('welcome-exit');
        welcome.inert = false;
        button.disabled = false;
        app.classList.add('app-settled');
        app.classList.remove('app-enter');
        app.inert = false;
        document.body.classList.remove('deck-handoff');
        animations.forEach(animation => animation.cancel());
        entering = false;
        if (!autoStarted) {autoStarted=true;setRecording(true);}
        showAssistantLauncher();
        $('home').querySelector('h1').focus({preventScroll:true});
    };
    if (typeof app.animate !== 'function') {
        finish();
        return;
    }
    const options = { duration, easing: 'cubic-bezier(.32,.03,.18,1)', fill: 'both' };
    animations = [
        welcome.animate([
            { transform: 'translateY(0)' },
            { transform: 'translateY(-32%)' }
        ], options),
        app.animate([
            { transform: 'translateY(100%) scale(.94)', borderRadius: '22px' },
            { transform: 'translateY(0) scale(1)', borderRadius: '0px' }
        ], options)
    ];
    Promise.all(animations.map(animation => animation.finished)).then(finish, finish);
    fallback = setTimeout(finish, duration + 250);
}
function openWelcome(){hideAssistant();if(!$('alert-toast').hidden)closeToast();if(settings.open)settings.close();clearTimeout(launchTimer);$('startup').hidden=true;$('app-shell').hidden=true;$('app-shell').classList.remove('app-settled');$('welcome').hidden=false;window.scrollTo(0,0);$('enter-app').focus({preventScroll:true});}
function finishLaunch(){openWelcome();}
$('skip-startup').addEventListener('click',finishLaunch);
$('enter-app').addEventListener('click',enterApp);
$('replay-welcome').addEventListener('click',openWelcome);
launchTimer=setTimeout(finishLaunch,matchMedia('(prefers-reduced-motion: reduce)').matches?80:3000);

const AI_PREVIEW=false;
let aiBusy=false, aiEpoch=0, aiController=null, aiHistory=[], aiOpened=false;
const arNow=()=>language==='ar';
const say=(ar,en)=>arNow()?ar:en;
function aiMessage(role,content){const n=document.createElement('p');n.className='ai-message '+role;n.textContent=content;$('ai-messages').append(n);while($('ai-messages').children.length>24)$('ai-messages').firstElementChild.remove();$('ai-messages').scrollTop=$('ai-messages').scrollHeight;return n;}
function aiMode(){ $('ai-mode').textContent=AI_PREVIEW?say('دليل محلي — النموذج غير متصل','Offline help — model disconnected'):say('اتصال النموذج يُختبر عند إرسال السؤال','Model connection checked on send'); $('ai-input').placeholder=tr('chatLabel'); }
function showAssistantLauncher(){ $('ai-launch').hidden=false; aiMode();if(!aiOpened){aiOpened=true;openAssistant(false);} }
function hideAssistant(){aiEpoch++;if(aiController)aiController.abort();aiController=null;aiOpened=false;document.querySelectorAll('.ai-pending').forEach(n=>n.remove());aiBusy=false;$('ai-send').disabled=false;$('ai-panel').hidden=true;$('ai-launch').hidden=true;$('ai-launch').setAttribute('aria-expanded','false');}
function openAssistant(focus=true){ $('ai-panel').hidden=false;$('ai-launch').setAttribute('aria-expanded','true');if(!$('ai-messages').children.length)aiMessage('assistant',say('يا هلا والله، معك الحُرّ. سمّ، وش ودّك تعرف عن المشروع أو القراءات؟ أبشر بعزّك.','Welcome! I’m SAKER, your BBA assistant. Ask me about the project or demo readings.'));if(focus)$('ai-input').focus({preventScroll:true});}
function closeAssistant(){ $('ai-panel').hidden=true;$('ai-launch').setAttribute('aria-expanded','false'); }
function offlineAnswer(q){const s=q.toLowerCase();const known=new Set(['وش فكرة المشروع؟','حلّل القراءات','كيف تحمون خصوصيتي؟','what is bba?','analyze the readings','how is privacy protected?']);if(!known.has(s))return say('يا طويل العمر، النموذج مب متصل الحين. اختصاصي مشروع BBA وقراءات الأداء فيه؛ تقدر تختار سؤال من دليل العرض أو تجرب بعد شوي.','The model is offline. I focus on BBA and PC performance; choose a demo FAQ or try again later.');const v=values.map(x=>x===null?'—':x+'%');if(/خصوص|ملف|صلاح|تجسس|privacy|access|security/.test(s))return say('يا طويل العمر، العرض ما يدخل جهازك ولا ملفاتك. التسجيل محاكاة داخل الصفحة. عند ربط المساعد بالخادم، يرسل سؤالك وقراءات محاكاة محددة بس، وما ينفذ أوامر.','The demo has no device or file access. Recording stays in the page; a connected assistant sends only your question and selected simulated readings.');if(/اسمك|من انت|من أنت|وش انت|وش أنت|الحُرّ|الصقر الحر|الصقر الحُرّ|اسم الحر|الصقارة|تراث|saker|falconry|heritage|your name|who are you/.test(s)&&!/مطور|مؤسس|developer|founder/.test(s))return say('أنا الحُرّ، مساعد BBA. اسمي مستوحى من الصقر الحُرّ، رمز الأصالة والفطنة في موروث الصقارة السعودية. وعيني على مؤشرات الأداء.','I am SAKER, the BBA assistant, named after the saker falcon, reflecting Saudi falconry heritage and sharp awareness.');if(/مطور|مؤسس|صمم|اسم|founder|developer|creator|who built/.test(s))return say('مؤيد احمد المحمادي','Moayad Ahmed Almihmadi')+' — '+say('مؤسس ومطوّر PC BLACK BOX AI.','Founder and developer of PC BLACK BOX AI.');if(/تايفون|طيران|طائر|typhoon|aviation|identity|هوي/.test(s))return say('استوحى مؤسس المشروع هويته من الطيران العسكري السعودي وطموحه في هندسة الطائرات الحربية. أول طائرة شافها على الواقع كانت Eurofighter Typhoon؛ بدأت تسليماتها للسعودية في يونيو 2009، من فئة Tranche 2.','Inspired by Saudi military aviation and the founder’s ambition in aircraft engineering. His first real-life fighter sighting was a Eurofighter Typhoon; Saudi Tranche 2 deliveries began in June 2009.');if(/قراء|حلل|حرار|معالج|رام|اداء|أداء|معلومات الجهاز|حالة الجهاز|مواصفات الجهاز|cpu|ram|gpu|readings|performance|analy/.test(s))return say(`القراءات المحاكية الحين: المعالج ${v[0]}، الذاكرة ${v[1]}، كرت الشاشة ${v[2]}. ${values[0]>=95?'المعالج فوق حد التنبيه. ':''}${values[1]>=90?'الذاكرة فوق حد التنبيه. ':''}هذي ما هي من جهازك، ولا تكفي للحكم على حرارته أو سلامته.`,`Simulated CPU ${v[0]}, RAM ${v[1]}, GPU ${v[2]}. These are not live device readings and cannot establish device health.`);if(/سجل|تسجيل|log|record/.test(s))return say(`السجل يحتفظ بآخر 60 قراءة محاكاة خلال الجلسة. الحين فيه ${samples.length} قراءة، والتسجيل ${recording?'شغّال':'متوقف'}.`,`The session keeps 60 simulated readings. Currently ${samples.length} samples; recording is ${recording?'on':'off'}.`);if(/فكر|مشروع|تطبيق|bba|project|what is/.test(s))return say('BBA صندوق أسود لمراقبة أداء الكمبيوتر وتسجيل القراءات وعرض التنبيهات والتشخيص. النسخة الحالية عرض محاكاة، والمشروع من تطوير مؤيد احمد المحمادي.','BBA is a PC performance black-box concept for readings, logs, alerts and diagnostics. This is a simulated demo by Moayad Ahmed Almihmadi.');return say('أبشر، سؤالك يحتاج النموذج المتصل، وهو مب متاح الحين. أقدر أوضح لك المعلومات الأساسية عن المشروع والسجل والقراءات والخصوصية من دليل العرض.','That question needs the connected model, which is unavailable. Offline help covers the project, logs, readings and privacy.');}
async function askAssistant(q){q=q.trim();if(!q||aiBusy)return;aiBusy=true;const epoch=aiEpoch;$('ai-send').disabled=true;$('ai-input').value='';aiMessage('user',q);const pending=aiMessage('assistant',say('أبشر، لحظة أراجع سؤالك…','Checking your question…'));pending.classList.add('ai-pending');let answer,mode='offline',scopeDenied=false;try{if(AI_PREVIEW||!['http:','https:'].includes(location.protocol))throw Error('offline');aiController=new AbortController();const timeout=setTimeout(()=>aiController.abort(),28000);try{const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,language,history:aiHistory.slice(-6),telemetry:{current:[...values],samples:samples.slice(-12).map(x=>x.values),recording}}),signal:aiController.signal,credentials:'omit',cache:'no-store'});const data=await res.json();if(!res.ok){const e=Error('unavailable');e.code=data.error;throw e;}if(typeof data.answer!=='string'||!data.answer.trim())throw Error('empty');answer=data.answer;mode='model';scopeDenied=data.scope==='denied';}finally{clearTimeout(timeout);}}catch(e){answer=offlineAnswer(q);if(!AI_PREVIEW){const info={not_configured:say('المفتاح غير مضبوط في الخادم.','Server API key is not configured.'),auth:say('Groq رفض المفتاح (401).','Groq rejected the API key (401).'),forbidden:say('Groq رفض صلاحية الطلب (403).','Groq denied the request (403).'),sdk_missing:say('مكتبة Groq غير مثبتة في الخادم.','Groq SDK missing on server.'),quota:say('وصلت لحد استخدام Groq، جرّب بعد شوي.','Groq usage limit reached; try again shortly.'),'rate limit':say('كثرت الطلبات، جرّب بعد شوي.','Too many requests; try again shortly.'),busy:say('الحُرّ مشغول الحين، جرّب بعد شوي.','SAKER is busy, try again shortly.'),'scope unavailable':say('تعذر التحقق من نطاق السؤال، جرّب بعد شوي.','Question scope check unavailable; try again shortly.')};answer=(info[e.code]||say('تعذّر الاتصال بالنموذج الحين.','Model connection unavailable.'))+'\n\n'+answer;}}if(epoch!==aiEpoch)return;pending.classList.remove('ai-pending');pending.textContent=answer; $('ai-mode').textContent=mode==='model'?say('نموذج ذكاء اصطناعي متصل','Connected AI model'):say('دليل محلي — النموذج غير متصل','Offline help — model disconnected');if(mode==='model'&&!scopeDenied){aiHistory.push({role:'user',content:q},{role:'assistant',content:answer});aiHistory=aiHistory.slice(-6);}aiBusy=false;aiController=null;$('ai-send').disabled=false;$('ai-messages').scrollTop=$('ai-messages').scrollHeight;}
$('ai-launch').addEventListener('click',()=>{$('ai-panel').hidden?openAssistant():closeAssistant();});$('ai-close').addEventListener('click',closeAssistant);$('ai-from-diagnostics').addEventListener('click',()=>openAssistant());$('ai-send').addEventListener('click',()=>askAssistant($('ai-input').value));$('ai-input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();askAssistant(e.currentTarget.value);}});document.querySelectorAll('[data-ai-question]').forEach(b=>b.addEventListener('click',()=>askAssistant(b.textContent)));for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',aiMode);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('ai-panel').hidden)closeAssistant();});
