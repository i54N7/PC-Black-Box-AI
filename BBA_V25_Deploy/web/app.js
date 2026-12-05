'use strict';
const text = {
 ar:{demo:'عرض تجريبي',home:'الرئيسية',logs:'السجل',assistant:'التشخيص',alerts:'التنبيهات',privacy:'الخصوصية',settings:'الإعدادات',intro:'خل مراقبة جهازك علينا، وتفرّغ للي يهمك.',system:'حالة النظام',simulated:'قراءات محاكاة، وليست من جهازك.',trend:'اتجاه الأداء',recorder:'مسجل الصندوق الأسود',nextSample:'قراءة تجريبية جديدة',limited:'نقرأ أداء المكونات فقط',limitedText:'نسخة العرض ما تقرأ ملفاتك الشخصية.',remote:'لا تحكم عن بعد',remoteText:'نسخة العرض ما تتحكم بجهازك أو تنفذ أوامر عليه.',local:'بياناتك تبقى عندك',localText:'القراءات تبقى محلياً ما لم تحفظ حادثة سحابياً بموافقتك أو تستخدم المساعد.',openPrivacy:'مركز الخصوصية',logNote:'سجل محاكاة مؤقت في ذاكرة الصفحة، يختفي عند إعادة التحميل.',time:'الوقت',emptyLogs:'لا توجد قراءات مسجلة.',clear:'مسح السجل التجريبي',rulesNote:'سمّ، وش تبي نساعدك فيه؟ اختر حالة تجريبية. التشخيص الحالي يعتمد على قواعد محلية، وليس نموذجًا لغويًا.',scenario:'اختر حالة للاختبار',normal:'أداء اعتيادي',cpuHigh:'ارتفاع استخدام المعالج',ramHigh:'ضغط على الذاكرة',unknown:'قراءات غير متاحة',analyze:'ابدأ التشخيص',alertNote:'تنبيهات ناتجة عن قراءات العرض فقط.',privacyIntro:'هذه النسخة لا تتصل بجهازك. هذه الحقول الستة هي عقد البيانات المعتمد في المختبر.',boundaries:'حدود النسخة الحالية',limits:'لا شبكة أو نموذج لغوي في العرض. عزل Windows والتشفير والمراجعة الأمنية ما زالت غير معتمدة.',start:'ابدأ التسجيل التجريبي',stop:'أوقف التسجيل التجريبي',on:'● محاكاة نشطة',off:'غير نشط',noFlags:'القراءات التجريبية ضمن الحدود المحددة، لكن هذا ما يعني أن الجهاز خالٍ من الأعطال.',cpuAdvice:'انتبه، استخدام المعالج مرتفع في الحالة التجريبية. راجع استهلاك البرامج من إدارة المهام.',ramAdvice:'الذاكرة عليها ضغط في الحالة التجريبية. احفظ شغلك قبل ما تقفل البرامج اللي ما تحتاجها.',missing:'القراءات غير متاحة حاليًا؛ ما نقدر نحدد حالة الجهاز.'},
 en:{demo:'DEMO',home:'Home',logs:'Logs',assistant:'Diagnostics',alerts:'Alerts',privacy:'Privacy',settings:'Settings',intro:'Your device status, all in one place.',system:'System status',simulated:'Simulated readings, not from your device.',trend:'Performance trend',recorder:'Black Box Recorder',nextSample:'New simulated reading',limited:'Limited telemetry',limitedText:'Component readings, not personal files.',remote:'No remote control',remoteText:'No command channel in this preview.',local:'Local first',localText:'Readings stay local unless you explicitly save a cloud incident or use the assistant.',openPrivacy:'Explore Privacy Center',logNote:'Temporary simulated history in page memory; cleared on reload.',time:'Time',emptyLogs:'No recorded samples.',clear:'Clear demo log',rulesNote:'Deterministic demo rules only; no language model connected.',scenario:'Choose a test scenario',normal:'Typical load',cpuHigh:'High CPU utilization',ramHigh:'Memory pressure',unknown:'Unavailable readings',analyze:'Analyze scenario',alertNote:'Alerts from simulated readings only.',privacyIntro:'This preview does not connect to your device. These six fields define the lab telemetry contract.',boundaries:'Current boundaries',limits:'No network or language model in the preview. Windows isolation, encryption and independent security review remain unverified.',start:'Start demo recording',stop:'Stop demo recording',on:'● Demo recording',off:'Inactive',noFlags:'Simulated readings do not exceed the configured thresholds. This does not establish device health.',cpuAdvice:'High simulated CPU utilization. Review workloads in Task Manager yourself.',ramAdvice:'High simulated memory pressure. Review open applications and save work before closing unnecessary ones.',missing:'Readings unavailable; device health cannot be inferred.'}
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
Object.assign(text.ar,{"identityTitle": "من الشغف إلى الابتكار", "identity1": "الهوية هذي ما اخترناها بشكل عشوائي؛ استلهمناها من الطيران العسكري السعودي، لأنه يرمز للدقة والجاهزية والثبات وقت الضغط، وهي نفس المبادئ اللي قائم عليها مشروع PC BLACK BOX AI.", "identity2": "وأول طائرة حربية شفتها على أرض الواقع كانت اليوروفايتر تايفون (Eurofighter Typhoon)، اللي بدأت تدخل أسطول القوات الجوية الملكية السعودية في يونيو 2009، بدفعتها الأولى من طراز Tranche 2 ضمن مشروع السلام.", "identity3": "ومن هنا ارتبطت الهوية بطموحي الشخصي في أن أصبح مهندس طائرات حربية، فصار المشروع يجمع بين شغفي بالتقنية والطيران، ويعبّر عني وعن طموحي المستقبلي.", "identityRole": "مؤسس ومطوّر المشروع", "identitySource": "مرجع تاريخ التايفون", "chatOpen": "اسأل الحُرّ", "chatTitle": "الحُرّ | SAKER AI", "chatQ1": "وش فكرة المشروع؟", "chatQ2": "حلّل القراءات", "chatQ3": "كيف تحمون خصوصيتي؟", "chatDisclosure": "لا تكتب بيانات شخصية. عند الاتصال بالنموذج تُرسل رسالتك وقراءات المحاكاة المحددة وسياق المحادثة الأخير إلى خادم المساعد ومزوّد النموذج Groq. لا وصول لجهازك.", "chatLabel": "اسأل الحُرّ عن جهازك أو المشروع", "chatSend": "إرسال", "scenarioLabel": "تجربة تشخيص بالقواعد — منفصلة عن المساعد الذكي", "localText": "التسجيل محلي في الصفحة؛ المساعد المتصل يرسل السؤال وقراءات محاكاة محددة عند الإرسال فقط.", "limits": "العرض لا يتصل بجهازك. المساعد المتصل يستقبل السؤال وقراءات محاكاة فقط دون أدوات تنفيذ. عزل Windows والتشفير والمراجعة الأمنية غير معتمدة بعد."});
Object.assign(text.en,{"identityTitle": "From passion to innovation", "identity1": "Our identity draws on Saudi military aviation: precision, readiness and reliability under pressure are the values behind PC BLACK BOX AI.", "identity2": "The first fighter I saw in real life was the Eurofighter Typhoon. Saudi deliveries began in June 2009 with the first Tranche 2 aircraft under Project Salam.", "identity3": "This identity connects my passion for technology with my ambition to become a military aircraft engineer.", "identityRole": "Founder and developer", "identitySource": "Typhoon history source", "chatOpen": "Ask SAKER", "chatTitle": "SAKER AI", "chatQ1": "What is BBA?", "chatQ2": "Analyze the readings", "chatQ3": "How is privacy protected?", "chatDisclosure": "Do not enter personal data. When connected, your question, selected simulated readings and recent chat context are sent to the assistant server and Groq. No device access.", "chatLabel": "What would you like to know?", "chatSend": "Send", "scenarioLabel": "Rule-based simulation — separate from the assistant", "localText": "Recording is simulated and stored locally when available; the connected assistant sends only your question and selected simulated readings on request.", "limits": "No device connection. The connected assistant receives questions and simulated readings only, with no execution tools. Windows isolation, encryption and independent review are not certified."});
text.ar.sakerTag="عينٍ تراقب، وعقلٍ يحلّل."; text.en.sakerTag="An eye that watches. A mind that analyzes.";
text.ar.sakerHeritage="اسم مستوحى من الصقر الحُرّ، رمز الأصالة والفطنة في موروث الصقارة السعودية."; text.en.sakerHeritage="Named after the saker falcon, a symbol of heritage and sharp awareness in Saudi falconry.";
Object.assign(text.ar,{"logRow2Desc": "يحتفظ العرض بآخر 60 قراءة محاكاة في هذا المتصفح، بالإضافة إلى 10 حوادث محفوظة.", "logNote": "السجل محاكاة ويُحفظ محليًا إن أتاح المتصفح ذلك. لا توجد مراقبة فعلية للجهاز.", "localText": "السجلات التجريبية تحفظ في المتصفح. عند إرسال سؤال للحُرّ تُرسل رسالتك وقراءات محاكاة محددة وسياق المحادثة الأخير إلى الخادم ومزوّد النموذج Groq.", "limits": "التشخيص التجريبي بقواعد محلية، والحُرّ يتصل بالنموذج عند إرسال السؤال. لا اتصال بالجهاز أو صلاحيات تنفيذ. التشفير والمراجعة الأمنية المستقلة غير معتمدين بعد.", "replayTitle": "إعادة عرض الحوادث", "replayHint": "جرّب سيناريو محاكاة منفصلًا أو احفظ آخر قراءات التسجيل. لا يسبب أي عطل فعلي.", "replayScenario": "سيناريو المحاكاة", "replayRun": "إنشاء حادثة تجريبية", "replayCapture": "حفظ آخر القراءات", "replaySelect": "الحوادث المحفوظة", "replayNone": "لا توجد حوادث محفوظة.", "replayAt": "الثانية المختارة", "replayReport": "تحميل تقرير TXT", "replayDelete": "حذف الحادثة", "replayClear": "مسح الحوادث", "replayStorage": "الحفظ المحلي متاح", "replayVolatile": "الحفظ المحلي غير متاح؛ البيانات مؤقتة.", "replayCPU": "ضغط المعالج", "replayRAM": "ضغط الذاكرة", "replayMissing": "انقطاع القراءات", "replayNormal": "أداء اعتيادي", "replayRecorded": "لقطة من السجل", "replayEvidence": "تحليل محلي مبني على القراءات", "replayBefore": "قبل نهاية التسجيل", "replayMissingNote": "القراءات المفقودة لا تعني أن الجهاز توقف.", "replayNoCause": "المؤشرات وحدها لا تثبت سبب العطل. لا توجد قراءات حرارة أو أحداث نظام.", "replayConfirm": "تمسح البيانات المحددة؟", "replayUnit": "ثانية", "replayNoData": "لا توجد قراءة رقمية متاحة.", "replayPartial": "توجد قراءات مفقودة؛ راجع توفر البيانات.", "replayMax": "أعلى قراءة", "replayCount": "عدد القراءات", "replayDemo": "محاكاة فقط — ليس تشخيصًا لجهازك", "replayStored": "حُفظت الحادثة", "replayOffline": "تحليل الحُرّ المحلي", "replayEnd": "نهاية التسجيل", "replayReportTitle": "BBA — تقرير محاكاة", "replayTime": "وقت القراءة", "replayNoAlert": "لا توجد قراءات تتجاوز حدود التنبيه المحددة.", "replayCpuAlert": "رُصد استخدام CPU عند 95% أو أكثر. راجع الأحمال في إدارة المهام.", "replayRamAlert": "رُصد استخدام RAM عند 90% أو أكثر. راجع ضغط الذاكرة.", "replayManual": "قراءات مسجلة في المتصفح؛ قد توجد فواصل بسبب إيقاف التسجيل أو خمول الصفحة.", "replaySynthetic": "سيناريو مُنشأ للتوضيح؛ فاصل القراءات المفترض ثانية واحدة.", "replaySelected": "القراءة المحددة"});
Object.assign(text.en,{"logRow2Desc": "The demo retains the latest 60 simulated samples in this browser, plus up to 10 saved incidents.", "logNote": "Simulated logs are stored locally when browser storage is available. No actual device monitoring.", "localText": "Demo logs stay in the browser. Asking SAKER sends the question, selected simulated readings and recent chat context to the assistant server and Groq.", "limits": "Scenario diagnostics use local rules; SAKER connects to the model when asked. No device connection or execution privileges. Encryption and independent security review are not certified.", "replayTitle": "Incident replay", "replayHint": "Generate a separate simulated scenario or save the recorded readings. Neither causes an actual device fault.", "replayScenario": "Simulation scenario", "replayRun": "Generate demo incident", "replayCapture": "Save recorded readings", "replaySelect": "Saved incidents", "replayNone": "No saved incidents.", "replayAt": "Selected time", "replayReport": "Download TXT report", "replayDelete": "Delete incident", "replayClear": "Clear incidents", "replayStorage": "Local storage available", "replayVolatile": "Local storage unavailable; data is temporary.", "replayCPU": "CPU pressure", "replayRAM": "Memory pressure", "replayMissing": "Missing telemetry", "replayNormal": "Typical load", "replayRecorded": "Recorded snapshot", "replayEvidence": "Local evidence-based analysis", "replayBefore": "before recording end", "replayMissingNote": "Missing readings do not prove a device shutdown.", "replayNoCause": "These indicators alone cannot establish a root cause. Temperature and system events are unavailable.", "replayConfirm": "Delete the selected data?", "replayUnit": "seconds", "replayNoData": "No numeric readings available.", "replayPartial": "Some readings are missing; check telemetry availability.", "replayMax": "Peak", "replayCount": "Samples", "replayDemo": "SIMULATION ONLY — not a diagnosis of your device", "replayStored": "Incident saved", "replayOffline": "SAKER local analysis", "replayEnd": "Recording end", "replayReportTitle": "BBA — Simulation report", "replayTime": "Sample time", "replayNoAlert": "No readings exceed the configured alert thresholds.", "replayCpuAlert": "CPU reached at least 95%. Review workloads in Task Manager.", "replayRamAlert": "RAM reached at least 90%. Review memory pressure.", "replayManual": "Browser-recorded readings; pauses or inactive tabs may create gaps.", "replaySynthetic": "Generated demonstration scenario; assumed one-second sample interval.", "replaySelected": "Selected reading"});
const fields=[['cpu_usage_pct','استخدام المعالج','CPU usage'],['ram_usage_pct','استخدام الذاكرة','RAM usage'],['cpu_temperature_c','حرارة المعالج','CPU temperature'],['gpu_temperature_c','حرارة كرت الشاشة','GPU temperature'],['gpu_usage_pct','استخدام كرت الشاشة','GPU usage'],['gpu_power_w','طاقة كرت الشاشة','GPU power']];
const $=id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
let language='ar', recording=false, timer=null, scenario='normal', analyzed=false;
let values=[42,68,38], samples=[], history=Array.from({length:20},(_,i)=>[30+(i*13%24),60+(i*7%12)]);
const tr=key=>text[language][key];
// V21 local-only, bounded, validated simulated records. No device or command access.
const STORAGE_V21='bba.v21.simulated.v1';
let incidents=[],activeIncident=null,replayIndex=0,storageOK=true;
const scenarioTypes=['cpu','ram','missing','normal','recorded'];
const scenarioKey={cpu:'replayCPU',ram:'replayRAM',missing:'replayMissing',normal:'replayNormal',recorded:'replayRecorded'};
function validSample(x){return x&&Number.isSafeInteger(x.ts)&&x.ts>=0&&x.ts<=8640000000000000&&Array.isArray(x.values)&&x.values.length===3&&x.values.every(v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100));}
function cleanSamples(xs){return Array.isArray(xs)?xs.filter(validSample).slice(-60).map(x=>({ts:x.ts,values:[...x.values]})):[];}
function loadV21(){try{const raw=localStorage.getItem(STORAGE_V21);if(raw&&raw.length<200000){const d=JSON.parse(raw);if(d&&d.version===1){samples=cleanSamples(d.samples);incidents=(Array.isArray(d.incidents)?d.incidents:[]).filter(x=>x&&typeof x.id==='string'&&/^[a-z0-9-]{1,80}$/.test(x.id)&&scenarioTypes.includes(x.type)&&Number.isSafeInteger(x.created)&&x.created>=0&&x.created<=8640000000000000).slice(-10).map(x=>({id:x.id,type:x.type,created:x.created,samples:cleanSamples(x.samples)})).filter(x=>x.samples.length);incidents=incidents.filter((x,i)=>incidents.findIndex(y=>y.id===x.id)===i);}}persistV21();}catch{storageOK=false;}}
function persistV21(){try{localStorage.setItem(STORAGE_V21,JSON.stringify({version:1,samples,incidents}));storageOK=true;}catch{storageOK=false;}const status=$('replay-storage');if(status)status.textContent=tr(storageOK?'replayStorage':'replayVolatile');}
function makeScenario(type,now=Date.now()){
 if(!scenarioTypes.includes(type)||type==='recorded')throw Error('Invalid scenario');
 return Array.from({length:60},(_,i)=>{let cpu=35+(i*7%13),ram=48+(i*3%8),gpu=29+(i*5%12);if(type==='cpu')cpu=Math.min(99,35+Math.floor(i*1.2));if(type==='ram')ram=Math.min(97,48+Math.floor(i*.95));if(type==='missing'&&i>=49)cpu=ram=gpu=null;return {ts:now-(59-i)*1000,values:[cpu,ram,gpu]};});
}
function selectedIncident(){return incidents.find(x=>x.id===activeIncident)||null;}
function addIncident(type,rows){const safe=cleanSamples(rows);if(!safe.length||!scenarioTypes.includes(type))return;const id=typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);const x={id,type,created:Date.now(),samples:safe};incidents=[...incidents,x].slice(-10);activeIncident=id;replayIndex=safe.length-1;persistV21();renderReplay();$('replay-notice').textContent=tr('replayStored');}
function peak(rows,index){const a=rows.map(r=>r.values[index]).filter(x=>x!==null);return a.length?Math.max(...a):null;}
function incidentSummary(x){const p=[0,1,2].map(i=>peak(x.samples,i));const notes=[];if(p[0]!==null&&p[0]>=95)notes.push(tr('replayCpuAlert'));if(p[1]!==null&&p[1]>=90)notes.push(tr('replayRamAlert'));if(!notes.length)notes.push(p.every(v=>v===null)?tr('replayNoData'):tr('replayNoAlert'));if(x.samples.some(r=>r.values.some(v=>v===null)))notes.push(tr('replayPartial'),tr('replayMissingNote'));return `${tr('replayDemo')}\n${tr('replayCount')}: ${x.samples.length} · ${tr('replayMax')}: CPU ${pct(p[0])} / RAM ${pct(p[1])} / GPU ${pct(p[2])}\n${notes.join('\n')}\n${tr('replayNoCause')}`;}
const pct=v=>v===null?'—':`${v}%`;
function renderReplay(){const sel=$('replay-select');if(!sel)return;const x=selectedIncident();sel.replaceChildren();if(!incidents.length){const op=document.createElement('option');op.textContent=tr('replayNone');op.value='';sel.append(op);}else{for(const item of [...incidents].reverse()){const op=document.createElement('option');op.value=item.id;op.textContent=`${tr(scenarioKey[item.type])} · ${new Date(item.created).toLocaleString(language==='ar'?'ar-SA':'en-GB',{calendar:'gregory',hour12:false})}`;sel.append(op);}if(x)sel.value=x.id;}sel.disabled=!incidents.length;$('replay-clear').disabled=!incidents.length;$('replay-detail').hidden=!x;$('replay-storage').textContent=tr(storageOK?'replayStorage':'replayVolatile');if(!x)return;$('replay-source').textContent=tr(x.type==='recorded'?'replayManual':'replaySynthetic');$('replay-analysis').textContent=incidentSummary(x);const slider=$('replay-slider');slider.max=String(x.samples.length-1);replayIndex=Math.min(Math.max(0,replayIndex),x.samples.length-1);slider.value=String(replayIndex);slider.disabled=x.samples.length<2;drawReplay(x);}
function drawReplay(x){const rows=x.samples,idx=replayIndex,row=rows[idx];if(!row)return;['cpu','ram','gpu'].forEach((v,i)=>$('replay-'+v).textContent=pct(row.values[i]));const elapsed=Math.round((rows.at(-1).ts-row.ts)/1000);$('replay-time').textContent=new Date(row.ts).toLocaleString(language==='ar'?'ar-SA':'en-GB',{calendar:'gregory',hour12:false})+' · '+(elapsed>0?`${elapsed} ${tr('replayUnit')} ${tr('replayBefore')}`:tr('replayEnd'));$('replay-point-analysis').textContent=tr('replaySelected')+': '+flags(row.values).map(tr).join(' ');const svg=$('replay-svg');svg.replaceChildren();const px=i=>32+i*350/Math.max(1,rows.length-1),py=v=>118-v;for(const v of [0,25,50,75,100]){svg.append(svgNode('line',{x1:32,x2:382,y1:py(v),y2:py(v),stroke:'#315060','stroke-dasharray':'3 4'}));const label=svgNode('text',{x:27,y:py(v)+3,'text-anchor':'end',fill:'#9ab4c4','font-size':10});label.textContent=v;svg.append(label);}const colors=['#00c7ed','#f2bd67','#a9a2ff'];for(let k=0;k<3;k++){let d='',open=false;rows.forEach((r,i)=>{const v=r.values[k];if(v===null){open=false;return;}d+=(open?' L':' M')+px(i)+' '+py(v);open=true;});svg.append(svgNode('path',{d,fill:'none',stroke:colors[k],'stroke-width':2,'stroke-linejoin':'round'}));}svg.append(svgNode('line',{x1:px(idx),x2:px(idx),y1:14,y2:121,stroke:'#edf6fa','stroke-dasharray':'4 4'}));row.values.forEach((v,k)=>{if(v!==null)svg.append(svgNode('circle',{cx:px(idx),cy:py(v),r:4,fill:colors[k]}));});}
function exportIncident(){const x=selectedIncident();if(!x)return;const body=[tr('replayReportTitle'),x.id,new Date(x.created).toISOString(),tr(scenarioKey[x.type]),tr(x.type==='recorded'?'replayManual':'replaySynthetic'),incidentSummary(x),'', 'UTC | CPU % | RAM % | GPU %',...x.samples.map(r=>`${new Date(r.ts).toISOString()} | ${r.values.map(pct).join(' | ')}`)].join('\n');const url=URL.createObjectURL(new Blob(['\ufeff'+body],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`BBA-incident-${x.id}.txt`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function initV21(){loadV21();activeIncident=incidents.at(-1)?.id??null;replayIndex=selectedIncident()?.samples.length-1||0;$('replay-run').addEventListener('click',()=>{const type=$('replay-scenario').value;addIncident(type,makeScenario(type));});$('replay-capture').addEventListener('click',()=>addIncident('recorded',samples));$('replay-select').addEventListener('change',e=>{activeIncident=e.target.value;replayIndex=(selectedIncident()?.samples.length??1)-1;renderReplay();});$('replay-slider').addEventListener('input',e=>{const x=selectedIncident();if(!x)return;replayIndex=Number(e.target.value);drawReplay(x);});$('replay-report').addEventListener('click',exportIncident);$('replay-delete').addEventListener('click',()=>{if(!selectedIncident()||!confirm(tr('replayConfirm')))return;incidents=incidents.filter(x=>x.id!==activeIncident);activeIncident=incidents.at(-1)?.id??null;replayIndex=(selectedIncident()?.samples.length??1)-1;persistV21();renderReplay();});$('replay-clear').addEventListener('click',()=>{if(!confirm(tr('replayConfirm')))return;incidents=[];activeIncident=null;replayIndex=0;persistV21();renderReplay();});}

function renderGreeting(){$('greeting').textContent=language==='ar'?'أرحب، حيّاك الله.':'Good to see you.';}
function renderLanguage(){document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';document.querySelectorAll('[data-key]').forEach(node=>{node.textContent=tr(node.dataset.key);});for(const id of ['language','welcome-language','settings-language'])$(id).textContent=language==='ar'?'English':'العربية';const container=$('fields');container.replaceChildren();for(const [key,ar,en] of fields){const row=document.createElement('div'), label=document.createElement('span'), code=document.createElement('code');label.textContent=language==='ar'?ar:en;code.textContent=key;row.append(label,code);container.append(row);}renderGreeting();renderRecord();renderLogs();renderAlerts();renderDiagnostic();renderReplay();}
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
function commitSample(){history.push(values.slice(0,2));history=history.slice(-20);if(recording){samples.push({ts:Date.now(),values:[...values]});samples=samples.slice(-60);persistV21();}renderTelemetry();renderLogs();renderAlerts(true);}
function renderRecord(){for(const id of ['record','log-record']){$(id).textContent=tr(recording?'stop':'start');$(id).setAttribute('aria-pressed',String(recording));}for(const id of ['record-status','log-record-status']){$(id).textContent=tr(recording?'recordLive':'recordPaused');$(id).classList.toggle('is-recording',recording);}}
function setRecording(on){if(on===recording)return;recording=on;clearInterval(timer);timer=null;if(on){nextSample();timer=setInterval(nextSample,1000);}renderRecord();}
let autoStarted=false;
function renderLogs(){const body=$('log-body');body.replaceChildren();for(const sample of [...samples].reverse()){const row=document.createElement('tr');for(const value of [new Date(sample.ts).toLocaleString(language==='ar'?'ar-SA':'en-GB',{calendar:'gregory',hour12:false}),...sample.values.map(v=>v===null?'—':`${v}%`)]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}body.append(row);}$('empty-logs').hidden=samples.length>0;$('log-count').textContent=`${samples.length} ${tr('sampleCount')}`;$('clear-logs').disabled=!samples.length;$('replay-capture').disabled=!samples.length;}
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
const readoutAnimations=new WeakMap();
function updateReadout(node,message,animate=false){
    const hadText=node.textContent.length>0;
    if(!animate && node.textContent===message)return;
    const previous=readoutAnimations.get(node);
    const before=hadText?getComputedStyle(node):null;
    const initial=before?{height:before.height,paddingTop:before.paddingTop,paddingBottom:before.paddingBottom,marginTop:before.marginTop,borderTopWidth:before.borderTopWidth,borderBottomWidth:before.borderBottomWidth}: {height:'0px',paddingTop:'0px',paddingBottom:'0px',marginTop:'0px',borderTopWidth:'0px',borderBottomWidth:'0px'};
    if(previous){readoutAnimations.delete(node);previous.cancel();}
    node.classList.remove('readout-motion');
    if(node.textContent!==message)node.textContent=message;
    if(!animate||!message||typeof node.animate!=='function'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const end=getComputedStyle(node);
    const target={height:end.height,paddingTop:end.paddingTop,paddingBottom:end.paddingBottom,marginTop:end.marginTop,borderTopWidth:end.borderTopWidth,borderBottomWidth:end.borderBottomWidth,opacity:1,transform:'translateY(0px)'};
    if(node.getBoundingClientRect().height===0)return;
    node.classList.add('readout-motion');
    const motion=node.animate([{...initial,opacity:hadText?.38:0,transform:'translateY(6px)'},target],{duration:340,easing:'cubic-bezier(.2,.75,.25,1)'});
    readoutAnimations.set(node,motion);
    const finish=()=>{if(readoutAnimations.get(node)===motion){readoutAnimations.delete(node);node.classList.remove('readout-motion');}};
    motion.addEventListener('finish',finish,{once:true});motion.addEventListener('cancel',finish,{once:true});
}

function renderAlerts(notify=false){
    const current=flags(values);
    const readout=$('alert-list'), message=current.map(tr).join(' ');
    if(readout.textContent!==message)updateReadout(readout,message,notify && !!readout.textContent);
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
function renderDiagnostic(animate=false){if(!analyzed)return;const cases={normal:[42,68,38],cpu:[98,68,38],ram:[42,95,38],unknown:[null,null,null]};updateReadout($('diagnostic'),flags(cases[scenario]).map(tr).join(' '),animate);}

for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',()=>{language=language==='ar'?'en':'ar';renderLanguage();});document.querySelectorAll('[data-target]').forEach(button=>button.addEventListener('click',()=>showPage(button.dataset.target)));$('sample').addEventListener('click',nextSample);for(const id of ['record','log-record'])$(id).addEventListener('click',()=>setRecording(!recording));$('log-sample').addEventListener('click',nextSample);$('clear-logs').addEventListener('click',()=>{if(!confirm(tr('replayConfirm')))return;samples=[];persistV21();renderLogs();renderReplay();});$('diagnose').addEventListener('click',()=>{scenario=$('scenario').value;analyzed=true;renderDiagnostic(true);});window.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;});window.addEventListener('pageshow',event=>{if(event.persisted&&recording&&timer===null)timer=setInterval(nextSample,1000);});initV21();renderLanguage();renderTelemetry();

let launchTimer;
let entering = false;
async function enterApp() {
    if (entering) return;
    entering = true;
    const welcome=$('welcome'), app=$('app-shell'), button=$('enter-app');
    const scroll=window.scrollY;
    button.disabled=true;
    // Keep the welcome screen in front while the real dashboard lays out underneath.
    welcome.classList.add('welcome-exit');welcome.scrollTop=scroll;welcome.inert=true;
    app.classList.add('app-settled','app-preparing');app.hidden=false;app.inert=true;
    document.body.classList.add('deck-handoff');
    markActive('home');window.scrollTo(0,0);
    if(!autoStarted){autoStarted=true;setRecording(true);}
    renderLanguage();renderTelemetry();showAssistantLauncher();
    const image=new Image();image.src='/dashboard.jpg';if(image.decode)await Promise.race([image.decode().catch(()=>{}),new Promise(r=>setTimeout(r,500))]);
    // Two frames allow measurements and SVG values to settle before the reveal.
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    app.getBoundingClientRect();
    if(!aiReduce()&&welcome.animate){const motion=welcome.animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-in-out',fill:'both'});await Promise.race([motion.finished.catch(()=>{}),new Promise(r=>setTimeout(r,550))]);welcome.hidden=true;motion.cancel();}else welcome.hidden=true;
    welcome.classList.remove('welcome-exit');welcome.inert=false;button.disabled=false;
    app.classList.remove('app-preparing');app.inert=false;document.body.classList.remove('deck-handoff');entering=false;
    showPage('home',true);showAssistantLauncher();
}
function openWelcome(){hideAssistant();if(!$('alert-toast').hidden)closeToast();if(settings.open)settings.close();clearTimeout(launchTimer);$('startup').hidden=true;$('app-shell').hidden=true;$('app-shell').classList.remove('app-settled');$('welcome').hidden=false;window.scrollTo(0,0);$('enter-app').focus({preventScroll:true});}
function finishLaunch(){openWelcome();}
$('skip-startup').addEventListener('click',finishLaunch);
document.addEventListener('bba:enter-dashboard',enterApp);
$('replay-welcome').addEventListener('click',openWelcome);
document.addEventListener('bba:account-signed-out',()=>{hideAssistant();aiHistory=[];$('ai-messages').replaceChildren();$('ai-input').value='';if(recording)setRecording(false);autoStarted=false;openWelcome();});
launchTimer=setTimeout(finishLaunch,matchMedia('(prefers-reduced-motion: reduce)').matches?80:4800);

const AI_PREVIEW=false;
let agentMode=false;
let aiBusy=false, aiEpoch=0, aiController=null, aiHistory=[], aiOpened=false;
const arNow=()=>language==='ar';
const say=(ar,en)=>arNow()?ar:en;
const aiReduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let aiPanelMotion=null;
function aiUpdateConversation(change, initialGreeting=false){
  const messages=$('ai-messages');
  const scrollArea=messages.closest('.sr-ai-content')??messages;
  const distanceFromBottom=scrollArea.scrollHeight - scrollArea.scrollTop - scrollArea.clientHeight;
  const panel=$('ai-panel');
  const visible=panel.hasAttribute('data-saker-docked') ? !panel.hidden : $('ai-launch').getAttribute('aria-expanded')==='true';
  const follow=visible &&
    (initialGreeting || distanceFromBottom<=56);
  change();
  if(follow)scrollArea.scrollTop=scrollArea.scrollHeight;
}
function aiMotion(node,frames,duration=300){if(aiReduce()||!node.animate)return null;return node.animate(frames,{duration,easing:'cubic-bezier(.2,.75,.25,1)'});}
function aiMessage(role,content,initialGreeting=false){
  const node=document.createElement('p');
  node.className='ai-message '+role;
  node.dir='auto';
  node.textContent=content;
  const messages=$('ai-messages');
  aiUpdateConversation(()=>{
    messages.append(node);
    while(messages.children.length>24)messages.firstElementChild.remove();
  },initialGreeting);
  return node;
}
async function aiRevealAnswer(node,answer,epoch){
  if(epoch!==aiEpoch||!node.isConnected)return;
  aiUpdateConversation(()=>{
    node.textContent=answer;
    node.classList.remove('ai-pending');
  });
}
function aiCancelPanel(){if(aiPanelMotion){aiPanelMotion.cancel();aiPanelMotion=null;}}
function agentUI(){ $('agent-toggle').textContent=agentMode?say('مهام الحُرّ: مفعّلة','SAKER tasks: on'):say('مهام الحُرّ','SAKER tasks');$('agent-toggle').setAttribute('aria-pressed',String(agentMode));$('agent-hint').hidden=!agentMode;$('agent-examples').hidden=!agentMode;$('agent-hint').textContent=say('للحسابات المسجلة فقط. يُرسل طلبك إلى Groq لاختيار أداة قراءة؛ تبقى سجلات الحساب خارج النموذج. لا تكتب معلومات شخصية.','Signed-in accounts only. Your request goes to Groq for read-only tool selection; account records stay outside the model. Do not enter personal information.');$('agent-devices').textContent=say('اعرض أجهزتي','List my devices');$('agent-compare').textContent=say('قارن آخر حادثتين','Compare latest two incidents');$('agent-report').textContent=say('جهز تقرير آخر حادثة','Prepare latest report');}
function aiMode(){agentUI(); $('ai-mode').textContent=AI_PREVIEW?say('دليل محلي — النموذج غير متصل','Offline help — model disconnected'):say('اتصال النموذج يُختبر عند إرسال السؤال','Model connection checked on send'); $('ai-input').placeholder=tr('chatLabel'); }
function showAssistantLauncher(){ $('ai-launch').hidden=false; aiMode();aiOpened=true; }
function hideAssistant(){agentMode=false;agentUI();aiCancelPanel();aiEpoch++;if(aiController)aiController.abort();aiController=null;aiOpened=false;document.querySelectorAll('.ai-pending,.ai-revealing').forEach(n=>n.remove());aiBusy=false;$('ai-send').disabled=false;$('ai-panel').hidden=true;$('ai-launch').hidden=true;$('ai-launch').setAttribute('aria-expanded','false');}
function openAssistant(focus=true){
  const panel=$('ai-panel'),launch=$('ai-launch');
  const docked=panel.hasAttribute('data-saker-docked');
  const wasClosed=panel.hidden||(!docked&&launch.getAttribute('aria-expanded')!=='true');
  aiCancelPanel();
  panel.hidden=false;
  panel.inert=false;
  if(!docked)launch.setAttribute('aria-expanded','true');
  if(wasClosed&&!docked)aiPanelMotion=aiMotion(panel,[{opacity:0,transform:'translateY(12px) scale(.985)'},{opacity:1,transform:'translateY(0) scale(1)'}],320);
  if(!$('ai-messages').children.length){
    aiMessage('assistant',say('يا هلا والله، معك الحُرّ. سمّ، وش ودّك تعرف عن المشروع أو القراءات؟ أبشر بعزّك.',
      'Welcome! I’m SAKER, your BBA assistant. Ask me about the project or demo readings.'),true);
  }
  if(focus&&!matchMedia('(pointer: coarse)').matches)$('ai-input').focus({preventScroll:true});
}
function closeAssistant(){const panel=$('ai-panel'),launch=$('ai-launch');if(panel.hidden||panel.hasAttribute('data-saker-docked')||launch.getAttribute('aria-expanded')==='false')return;aiCancelPanel();launch.setAttribute('aria-expanded','false');if(panel.contains(document.activeElement))launch.focus({preventScroll:true});panel.inert=true;const motion=aiMotion(panel,[{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(10px) scale(.985)'}],210);aiPanelMotion=motion;if(!motion){panel.hidden=true;return;}motion.onfinish=()=>{if(aiPanelMotion===motion&&launch.getAttribute('aria-expanded')==='false'){panel.hidden=true;aiPanelMotion=null;}};}
function offlineAnswer(q){const s=q.toLowerCase();if(/حادث|replay|incident/.test(s)&&selectedIncident())return incidentSummary(selectedIncident());const v=values.map(x=>x===null?'—':x+'%');if(/خصوص|ملف|صلاح|تجسس|privacy|access|security/.test(s))return say('يا طويل العمر، العرض ما يدخل جهازك ولا ملفاتك. التسجيل محاكاة في المتصفح، والحفظ محلي إن أتاح المتصفح ذلك، أو سحابي بموافقتك الصريحة. عند الاتصال بالمساعد، تُرسل رسالتك وقراءات محاكاة محددة وسياق المحادثة الأخير إلى الخادم وGroq، وما ينفذ أوامر.','The demo has no device or file access. Recording stays in the page unless you explicitly save a cloud incident; a connected assistant sends your question, recent chat context and selected simulated readings to the backend and Groq.');if(/اسمك|من انت|من أنت|وش انت|وش أنت|الحُرّ|الصقر الحر|الصقر الحُرّ|اسم الحر|الصقارة|تراث|saker|falconry|heritage|your name|who are you/.test(s)&&!/مطور|مؤسس|developer|founder/.test(s))return say('أنا الحُرّ، مساعد BBA. اسمي مستوحى من الصقر الحُرّ، رمز الأصالة والفطنة في موروث الصقارة السعودية. وعيني على مؤشرات الأداء.','I am SAKER, the BBA assistant, named after the saker falcon, reflecting Saudi falconry heritage and sharp awareness.');if(/مطور|مؤسس|صمم|اسم|founder|developer|creator|who built/.test(s))return 'Moayad Ahmed Almihmadi — '+say('مؤسس ومطوّر PC BLACK BOX AI.','Founder and developer of PC BLACK BOX AI.');if(/تايفون|طيران|طائر|typhoon|aviation|identity|هوي/.test(s))return say('استوحينا الهوية من الطيران العسكري السعودي وطموح المطور في هندسة الطائرات الحربية. أول طائرة شافها على الواقع كانت Eurofighter Typhoon؛ بدأت تسليماتها للسعودية في يونيو 2009، من فئة Tranche 2.','Inspired by Saudi military aviation and the founder’s ambition in aircraft engineering. His first real-life fighter sighting was a Eurofighter Typhoon; Saudi Tranche 2 deliveries began in June 2009.');if(/قراء|حلل|حرار|معالج|رام|اداء|أداء|cpu|ram|gpu|readings|performance|analy/.test(s))return say(`القراءات المحاكية الحين: المعالج ${v[0]}، الذاكرة ${v[1]}، كرت الشاشة ${v[2]}. ${values[0]>=95?'المعالج فوق حد التنبيه. ':''}${values[1]>=90?'الذاكرة فوق حد التنبيه. ':''}هذي ما هي من جهازك، ولا تكفي للحكم على حرارته أو سلامته.`,`Simulated CPU ${v[0]}, RAM ${v[1]}, GPU ${v[2]}. These are not live device readings and cannot establish device health.`);if(/سجل|تسجيل|log|record/.test(s))return say(`السجل يحتفظ بآخر 60 قراءة محاكاة محليًا إذا أتاح المتصفح الحفظ. الحين فيه ${samples.length} قراءة، والتسجيل ${recording?'شغّال':'متوقف'}.`,`The browser retains up to 60 simulated readings when storage is available. Currently ${samples.length} samples; recording is ${recording?'on':'off'}.`);if(/فكر|مشروع|تطبيق|bba|project|what is/.test(s))return say('BBA صندوق أسود لمراقبة أداء الكمبيوتر وتسجيل القراءات وعرض التنبيهات والتشخيص. النسخة الحالية عرض محاكاة، والمشروع من تطوير Moayad Ahmed Almihmadi.','BBA is a PC performance black-box concept for readings, logs, alerts and diagnostics. This is a simulated demo by Moayad Ahmed Almihmadi.');return say('أبشر، سؤالك يحتاج النموذج المتصل، وهو مب متاح الحين. أقدر أوضح لك المعلومات الأساسية عن المشروع والسجل والقراءات والخصوصية من دليل العرض.','That question needs the connected model, which is unavailable. Offline help covers the project, logs, readings and privacy.');}
async function askAssistant(q){q=q.trim();if(!q||aiBusy)return;if(agentMode)return askAgent(q);aiBusy=true;const epoch=aiEpoch;const started=performance.now();$('ai-send').disabled=true;$('ai-input').value='';aiMessage('user',q);const pending=aiMessage('assistant',AI_PREVIEW?say('جاري تجهيز الرد المحلي','Preparing local response'):say('أبشر، لحظة أراجع سؤالك','Checking your question'));pending.classList.add('ai-pending');let answer,mode='offline',scopeDenied=false;try{if(AI_PREVIEW||!['http:','https:'].includes(location.protocol))throw Error('offline');aiController=new AbortController();const timeout=setTimeout(()=>aiController.abort(),28000);try{const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,language,history:aiHistory.slice(-6),telemetry:{current:[...values],samples:samples.slice(-12).map(x=>x.values),recording}}),signal:aiController.signal,credentials:'omit',cache:'no-store'});const data=await res.json();if(!res.ok){const e=Error('unavailable');e.code=data.error;throw e;}if(typeof data.answer!=='string'||!data.answer.trim())throw Error('empty');answer=data.answer;mode='model';scopeDenied=data.scope==='denied';}finally{clearTimeout(timeout);}}catch(e){if(epoch!==aiEpoch)return;answer=offlineAnswer(q);if(!AI_PREVIEW){const info={not_configured:say('المفتاح غير مضبوط في الخادم.','Server API key is not configured.'),auth:say('Groq رفض المفتاح (401).','Groq rejected the API key (401).'),forbidden:say('Groq رفض صلاحية الطلب (403).','Groq denied the request (403).'),sdk_missing:say('مكتبة Groq غير مثبتة في الخادم.','Groq SDK missing on server.'),quota:say('وصلت لحد استخدام Groq، جرّب بعد شوي.','Groq usage limit reached; try again shortly.'),'rate limit':say('كثرت الطلبات، جرّب بعد شوي.','Too many requests; try again shortly.'),busy:say('الحُرّ مشغول الحين، جرّب بعد شوي.','SAKER is busy, try again shortly.'),'scope unavailable':say('تعذر التحقق من نطاق السؤال، جرّب بعد شوي.','Question scope check unavailable; try again shortly.')};answer=(info[e.code]||say('تعذّر الاتصال بالنموذج الحين.','Model connection unavailable.'))+'\n\n'+answer;}}const remaining=Math.max(0,1350-(performance.now()-started));if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));if(epoch!==aiEpoch||!pending.isConnected)return;await aiRevealAnswer(pending,answer,epoch);if(epoch!==aiEpoch||!pending.isConnected)return; $('ai-mode').textContent=mode==='model'?say('نموذج ذكاء اصطناعي متصل','Connected AI model'):say('دليل محلي — النموذج غير متصل','Offline help — model disconnected');if(mode==='model'&&!scopeDenied){aiHistory.push({role:'user',content:q},{role:'assistant',content:answer});aiHistory=aiHistory.slice(-6);}aiBusy=false;aiController=null;$('ai-send').disabled=false;}

async function askAgent(q){
 if(aiBusy)return;
 if(!confirm(say('توافق على إرسال نص طلبك إلى Groq لاختيار مهمة قراءة، واسترجاع البيانات المطلوبة من حسابك؟','Allow your request text to be sent to Groq for read-only tool selection and retrieval of the requested account data?')))return;
 aiBusy=true;const epoch=aiEpoch;const panel=$('ai-messages');$('ai-send').disabled=true;$('ai-input').value='';aiMessage('user',q);
 const pending=aiMessage('assistant',say('جاري اختيار الأداة…','Selecting a tool…'));pending.classList.add('ai-pending');aiController=new AbortController();const timer=setTimeout(()=>aiController?.abort(),45000);
 try{
  const res=await fetch('/api/agent',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},signal:aiController.signal,body:JSON.stringify({question:q,language,consent:true,current:[...values]})});
  const data=await res.json();if(epoch!==aiEpoch)return;
  if(!res.ok){const e=Error('agent');e.code=data.error;throw e;}
  if(typeof data.answer!=='string')throw Error('empty');
  const names={get_devices:say('استعراض الأجهزة','List devices'),get_incidents:say('استرجاع الحوادث','List incidents'),analyze_incident:say('تحليل أحدث حادثة','Analyze latest'),compare_incidents:say('مقارنة حادثتين','Compare incidents'),generate_report:say('تجهيز التقرير','Prepare report'),get_performance:say('قراءات المحاكاة','Simulation readings'),none:say('لا توجد أداة مناسبة','No matching tool')};
  await aiRevealAnswer(pending,(names[data.tool]||'SAKER')+'\n\n'+data.answer,epoch);if(epoch!==aiEpoch)return;
  if(data.action?.type==='open_report'&&typeof data.action.incident_id==='string'){
   const b=document.createElement('button');b.type='button';b.className='agent-result-action';b.textContent=say('فتح التقرير والتصدير','Open report and export');
   b.addEventListener('click',()=>{if(epoch!==aiEpoch||aiBusy)return;closeAssistant();document.dispatchEvent(new CustomEvent('bba:agent-report',{detail:{id:data.action.incident_id,compare:data.action.compare_id||null}}));});aiUpdateConversation(()=>panel.append(b));
  }
  $('ai-mode').textContent=say('أداة قراءة محدودة — SAKER Agent','Read-only tool — SAKER Agent');
 }catch(e){if(epoch!==aiEpoch)return;await aiRevealAnswer(pending,e.code==='sign_in'?say('سجل دخولك أولاً عشان أقدر أسترجع بيانات حسابك.','Sign in first to retrieve account data.'):say('تعذر تنفيذ المهمة. ما تم تغيير أي بيانات. جرّب لاحقاً.','Task unavailable. No data was changed. Try again later.'),epoch);}
 finally{clearTimeout(timer);if(epoch===aiEpoch){aiBusy=false;aiController=null;$('ai-send').disabled=false;}}
}
document.addEventListener('bba:account-context-changed',()=>{aiEpoch++;if(aiController)aiController.abort();aiController=null;aiBusy=false;aiHistory=[];agentMode=false;$('ai-messages').replaceChildren();$('ai-input').value='';$('ai-send').disabled=false;aiMode();});
$('agent-toggle').addEventListener('click',()=>{if(aiBusy)return;agentMode=!agentMode;agentUI();});
for(const id of ['agent-devices','agent-compare','agent-report'])$(id).addEventListener('click',()=>{if(agentMode)askAssistant($(id).textContent);});

$('ai-launch').addEventListener('click',()=>{$('ai-launch').getAttribute('aria-expanded')!=='true'?openAssistant():closeAssistant();});$('ai-close').addEventListener('click',closeAssistant);$('ai-from-diagnostics').addEventListener('click',()=>openAssistant());$('ai-send').addEventListener('click',()=>askAssistant($('ai-input').value));$('ai-input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();askAssistant(e.currentTarget.value);}});document.querySelectorAll('[data-ai-question]').forEach(b=>b.addEventListener('click',()=>askAssistant(b.textContent)));for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',aiMode);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('ai-panel').hidden)closeAssistant();});
