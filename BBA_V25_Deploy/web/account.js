/* BBA V22 account UI — no access/refresh token in JS storage. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const dialog=$('bba-account'), status=$('bba-account-status'), email=$('bba-account-email'), password=$('bba-account-password'), code=$('bba-account-code');
let user=null,busy=false,mode='login',recovery=false,cloud=null,detail=null,tab='profile',entry=false,requestedTab='profile';
const ar=()=>document.documentElement.lang==='ar';
const t=(a,e)=>ar()?a:e;
const labels={
 'bba-account-open':['الحساب','Account'],'bba-account-close':['إغلاق','Close'],
 'bba-account-title':['ذاكرة BBA','BBA System Memory'],'bba-account-email-label':['البريد الإلكتروني','Email'],
 'bba-account-password-label':['كلمة المرور (12 حرف على الأقل)','Password (at least 12 characters)'],
 'bba-account-code-label':['رمز التحقق من البريد','Email verification code'],
 'bba-account-login':['تسجيل الدخول','Sign in'],'bba-account-signup':['إنشاء حساب','Create account'],
 'bba-account-recover':['نسيت كلمة المرور','Forgot password'],'bba-account-logout':['تسجيل الخروج','Sign out'],
 'bba-account-back':['رجوع','Back'],'bba-account-resend':['إعادة إرسال الرمز','Resend code'],
 'cloud-title':['الذاكرة السحابية','Cloud memory'],'cloud-note':['البيانات محاكاة. لا يتم رفع السجلات المحلية تلقائياً. احفظ الحادثة المختارة بموافقتك فقط.','Simulated data. Local records are never uploaded automatically. Save a selected incident explicitly.'],
 'cloud-refresh':['تحديث البيانات','Refresh data'],'cloud-name-label':['اسم العرض','Display name'],'cloud-lang-label':['لغة الحساب','Account language'],'cloud-alerts-label':['تفضيل التنبيهات','Alert preference'],'cloud-settings-save':['حفظ إعدادات الحساب','Save account settings'],'cloud-devices-title':['الأجهزة المسجلة (تعريف فقط)','Registered devices (labels only)'],'cloud-device-add':['إضافة جهاز','Add device'],'cloud-device-edit':['تعديل الجهاز المحدد','Edit selected device'],'cloud-device-delete':['حذف الجهاز المحدد','Delete selected device'],'cloud-archive-title':['أرشيف الصندوق الأسود','Black Box archive'],'cloud-save':['حفظ الحادثة المحلية المختارة سحابياً','Save selected local incident to cloud'],'cloud-read':['عرض الحادثة السحابية','Open cloud incident'],'cloud-delete':['حذف الحادثة السحابية','Delete cloud incident'],'cloud-download':['تنزيل التقرير','Download report'],
 'bba-account-note':['تجربة BBA بدون حساب متاحة. لا ترسل بيانات حسابك للحُرّ.','Guest demo stays available. Never send account details to SAKER.']
};
Object.assign(labels,{
 'cloud-tab-profile':['حسابي','My account'],'cloud-tab-devices':['أجهزتي','My devices'],'cloud-tab-archive':['الصندوق الأسود','Black Box'],'cloud-profile-title':['إعدادات حسابك','Your account settings'],
 'cloud-count-device-label':['الأجهزة','Devices'],'cloud-count-incident-label':['الحوادث','Incidents'],'cloud-source-label':['المصدر','Source'],'cloud-source-value':['محاكاة','Simulation'],
 'cloud-pref-note':['اللغة تُطبق بعد الحفظ. تفضيل التنبيهات محفوظ للحساب فقط في هذه النسخة.','Language applies after saving. Alert preference is stored only in this version.'],
 'cloud-device-select-label':['الجهاز المحدد','Selected device'],'cloud-device-name-label':['اسم الجهاز','Device name'],'cloud-device-type-label':['نوع الجهاز','Device type'],
 'cloud-local-note':['اختر حادثة من الصندوق الأسود في اللوحة الرئيسية أولاً.','Select an incident in the main dashboard first.'],'cloud-save-device-label':['ربط الحادثة بجهاز (اختياري)','Link incident to a device (optional)'],'cloud-incidents-label':['الحوادث المحفوظة','Saved incidents'],'cloud-slider-label':['استعرض القراءات','Explore samples']
});
Object.assign(labels,{
 'smart-title':['تقرير الحادثة الذكي','Smart incident report'],
 'smart-note':['بيانات محاكاة فقط، لا تثبت سبب عطل حقيقي. لا يتضمن التقرير البريد الإلكتروني أو اسم الحساب.','Simulated readings only; not proof of real hardware failure. Account name and email omitted.'],
 'smart-hash-label':['بصمة القراءات SHA-256 (ليست توقيعاً رقمياً)','SHA-256 sample fingerprint (not a digital signature)'],
 'smart-pdf':['حفظ PDF','Save PDF'],'smart-open':['فتح PDF','Open PDF'],'smart-share':['مشاركة الملف','Share file'],'cloud-download':['تنزيل TXT','Download TXT'],
 'smart-mobile':['اقرأ التقرير هنا أو افتح PDF واحفظه من المتصفح. المشاركة المباشرة حسب دعم جهازك.','Read here or open PDF and save from your browser. Native sharing depends on device support.'],
 'smart-restart':['العودة للبداية','Restart replay']
});
Object.assign(labels,{
 'bba-top-profile-label':['حسابي','My account'],'bba-top-devices-label':['أجهزتي','My devices'],
 'bba-entry-note':['سجّل دخولك للوصول إلى أجهزتك وحوادثك المحفوظة، أو جرّب BBA كزائر بدون تخزين سحابي.','Sign in for your devices and saved incidents, or explore BBA as a guest without cloud storage.'],
 'bba-entry-guest':['المتابعة كزائر','Continue as guest']
});
Object.assign(labels,{
 'intel-title':['تحليل الحادثة مع الحُرّ','SAKER incident intelligence'],'intel-local-note':['إحصائيات محلية محسوبة من القراءات، دون إرسالها لأي نموذج.','Local statistics calculated from samples without sending them to a model.'],
 'intel-compare-label':['قارن بحادثة محفوظة أخرى','Compare with another saved incident'],'intel-compare-run':['قارن الحادثتين محلياً','Compare locally'],
 'intel-consent':['التحليل المتصل اختياري: يُرسل نوع الحالة واللغة وقراءات CPU/RAM/GPU فقط إلى خادم BBA وGroq. لا يُرسل البريد أو الاسم أو معرّف الحادثة أو التواريخ.','Optional connected analysis sends scenario, language and CPU/RAM/GPU samples only to BBA and Groq. No email, name, incident ID or timestamps.'],
 'intel-run':['حلّل الحادثة مع الحُرّ','Analyze with SAKER'],'intel-export-label':['إضافة التحليل المحلي والمقارنة ورد الحُرّ المتاح إلى التقرير','Include local analysis, comparison and available SAKER response in report']
});
Object.assign(labels,{'bba-google-label':['تسجيل الدخول باستخدام Google','Sign in with Google'],'bba-google-or':['أو','or']});
const tabs=['profile','devices','archive'];
function setTab(next,focus=false){if(next!==tab){stopReplay();$('cloud-status').textContent='';}tab=next;for(const v of tabs){const b=$('cloud-tab-'+v);b.setAttribute('aria-selected',String(v===tab));b.tabIndex=v===tab?0:-1;$('cloud-panel-'+v).hidden=v!==tab;}if(focus)$('cloud-tab-'+tab).focus();}
for(const v of tabs){const b=$('cloud-tab-'+v);b.addEventListener('click',()=>setTab(v));b.addEventListener('keydown',e=>{let i=tabs.indexOf(tab),n=e.key==='Home'?0:e.key==='End'?2:e.key==='ArrowRight'?(i+(ar()?2:1))%3:e.key==='ArrowLeft'?(i+(ar()?1:2))%3:-1;if(n>=0){e.preventDefault();setTab(tabs[n],true);}});}
const scenarioName=v=>({normal:t('أداء اعتيادي','Typical load'),cpu:t('ارتفاع استخدام المعالج','High CPU usage'),ram:t('ضغط على الذاكرة','Memory pressure'),unknown:t('قراءات غير متاحة','Unavailable readings'),recorded:t('تسجيل يدوي','Manual recording')})[v]||v;
const deviceName=v=>({desktop:t('مكتبي','Desktop'),laptop:t('محمول','Laptop'),other:t('أخرى','Other')})[v]||v;
const dateLabel=v=>new Date(v).toLocaleString(ar()?'ar-SA':'en-GB',{calendar:'gregory',hour12:false});
function renderLists(){
 if(!cloud)return;
 const d=$('cloud-devices'),i=$('cloud-incidents'),s=$('cloud-save-device'),oldD=d.value,oldI=i.value,oldS=s.value;
 for(const el of [d,i,s])el.replaceChildren();
 option(d,'',t('بدون جهاز','No device'));option(s,'',t('بدون جهاز','No device'));option(i,'',t('اختر حادثة','Select an incident'));
 const cards=$('cloud-device-cards');cards.replaceChildren();
 for(const row of cloud.devices){option(d,row.id,row.device_name);option(s,row.id,row.device_name);const b=document.createElement('button'),name=document.createElement('strong'),kind=document.createElement('span');b.type='button';b.className='cloud-device-card';name.textContent=row.device_name;kind.textContent=deviceName(row.device_type);b.append(name,kind);b.addEventListener('click',()=>{if(busy)return;d.value=row.id;d.dispatchEvent(new Event('change'));});cards.append(b);}
 if(!cloud.devices.length){const p=document.createElement('p');p.className='sub';p.textContent=t('ما عندك أجهزة مسجلة حتى الآن.','No registered devices yet.');cards.append(p);}
 for(const row of cloud.incidents)option(i,row.id,scenarioName(row.scenario)+' · '+dateLabel(row.created_at));
 if([...d.options].some(o=>o.value===oldD))d.value=oldD;if([...s.options].some(o=>o.value===oldS))s.value=oldS;if([...i.options].some(o=>o.value===oldI))i.value=oldI;
 $('cloud-count-devices').textContent=cloud.devices.length+' / 20';$('cloud-count-incidents').textContent=cloud.incidents.length+' / 10';
}
function render(){
 for(const [id,v] of Object.entries(labels))$(id).textContent=t(...v);
 for(const o of $('cloud-device-type').options)o.textContent=deviceName(o.value);
 $('cloud-graph').setAttribute('aria-label',t('رسم قراءات المحاكاة','Simulated telemetry chart'));
 if(detail)renderDetail();
 $('smart-replay').textContent=replayTimer?t('إيقاف مؤقت','Pause'):t('تشغيل الإعادة','Play replay');
 $('bba-account-title').textContent=entry?t('حيّاك في BBA','Welcome to BBA'):t('ذاكرة BBA','BBA System Memory');
 $('bba-account-close').textContent=entry?t('رجوع','Back'):t('إغلاق','Close');
 $('bba-account-close').disabled=busy;
 $('bba-entry-intro').hidden=!entry;
 $('bba-entry-guest').hidden=!entry||!!user||mode!=='login';
 $('bba-entry-guest').disabled=busy;
 $('bba-account-note').hidden=entry;
 $('bba-account-email-row').hidden=!!user;
 $('bba-account-password-row').hidden=!(mode==='login'||mode==='signup'||mode==='password')||(!!user&&mode!=='password');
 $('bba-account-code-row').hidden=!(mode==='verify'||mode==='recovery-code');
 $('bba-account-actions').hidden=!!user||mode==='verify'||mode==='recovery-code';
 $('bba-account-submit').hidden=!!user&&mode!=='password';
 $('bba-google-group').hidden=!!user||!['login','signup'].includes(mode);
 $('bba-google').disabled=busy;
 $('bba-account-logout').hidden=!user;
 $('bba-account-identity').textContent=user?user.email:'';
 $('bba-account-submit').textContent=mode==='verify'||mode==='recovery-code'?t('تحقق','Verify'):mode==='recover'?t('أرسل الرمز','Send code'):mode==='password'?t('حفظ كلمة المرور','Save password'):mode==='signup'?t('إنشاء حساب','Create account'):t('دخول','Sign in');
 $('bba-account-submit').disabled=busy;
 $('bba-account-logout').disabled=busy;
 $('bba-account-back').hidden=!!user||!['verify','recovery-code','recover','signup'].includes(mode);
 $('bba-account-resend').hidden=!!user||mode!=='verify';
 $('bba-cloud').hidden=entry||!user||mode==='password';
 $('bba-top-profile').setAttribute('title',user?t('إدارة حسابك','Manage your account'):t('تسجيل الدخول إلى حسابك','Sign in to your account'));
 document.querySelectorAll('#bba-cloud button,#bba-account-actions button,#bba-account-back,#bba-account-resend').forEach(el=>el.disabled=busy);
 password.autocomplete=mode==='signup'||mode==='password'?'new-password':'current-password';
}
function message(a,e){status.textContent=t(a,e);}
async function api(action,body={}){
 const response=await fetch('/api/account/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok){const error=new Error('account');error.code=result.error;throw error;}
 return result;
}
async function run(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){
 if(e.code==='rate_limit')message('طلبات كثيرة، جرّب لاحقًا.','Too many requests. Try later.');
 else if(e.code==='sign_in'||(e.code==='auth_failed'&&user)){setAccountUser(null);mode='login';clearCloud();message('انتهت الجلسة. سجل دخولك من جديد.','Session expired. Sign in again.');}
 else if(e.code==='google_unavailable')message('تسجيل Google غير مفعّل حالياً. استخدم البريد أو الدخول كزائر.','Google sign-in is not enabled yet. Use email or guest access.');
 else if(e.code==='not_configured')message('خدمة الحسابات غير مهيأة.','Account service not configured.');
 else message('تعذر إكمال العملية. تحقق من البيانات أو حاول لاحقًا.','Unable to complete. Check your details or try later.');
 }finally{password.value='';busy=false;render();}}
function choose(next){if(busy)return;mode=next;password.value='';code.value='';status.textContent='';render();}
function enterDashboard(){
 if(!entry)return;
 entry=false;requestedTab='profile';dialog.close();
 document.dispatchEvent(new Event('bba:enter-dashboard'));
}
function setAccountUser(next){if(user?.id!==next?.id)document.dispatchEvent(new Event('bba:account-context-changed'));user=next;}
async function completeSignIn(){
 if(entry){
  try{if(await loadCloud()){const saved=cloud.preferences?.language;if(saved&&saved!==document.documentElement.lang)$('settings-language').click();}}catch(e){if(e.code==='sign_in'||e.code==='auth_failed')throw e;}
  enterDashboard();
 }else{setTab(requestedTab);await loadCloud();}
}
function openAccount(next='profile',initial=false,reportRequest=null){
 if(busy||dialog.open)return;
 entry=initial;requestedTab=next;setTab(next);status.textContent='';
 const settings=$('settings-dialog');if(settings.open)settings.close();
 dialog.showModal();dialog.scrollTop=0;render();
 if(mode!=='password')run(async()=>{
  try{
   const r=await api('me');
   if(user?.id!==r.user?.id)clearCloud();
   setAccountUser(r.user);mode='login';setTab(requestedTab);
   await completeSignIn();
   if(reportRequest&&user&&cloud&&cloud.incidents.some(r=>r.id===reportRequest.id)){
    const own=user.id;const selected=await memory('read',{id:reportRequest.id});if(user?.id!==own)return;stopReplay();clearSmart();detail=selected;$('cloud-incidents').value=reportRequest.id;$('cloud-detail').hidden=false;$('cloud-slider').max=String(Math.max(0,detail.samples.length-1));$('cloud-slider').value='0';renderDetail();
    if(reportRequest.compare&&cloud.incidents.some(r=>r.id===reportRequest.compare)&&reportRequest.compare!==reportRequest.id){const other=await memory('read',{id:reportRequest.compare});if(user?.id!==own)return;comparison=other;$('intel-compare').value=reportRequest.compare;$('intel-export').checked=true;renderIntel();}
    $('cloud-detail').scrollIntoView({block:'start'});
   }
  }catch(e){
   if(e.code==='sign_in'||e.code==='auth_failed'){setAccountUser(null);clearCloud();mode='login';if(googleResult==='failed'||googleResult==='success')message('ما قدرنا نستعيد جلسة Google. تقدر تعيد المحاولة أو تستخدم البريد.','Google session could not be restored. Retry or use email.');}else throw e;
  }
 });
}
$('bba-google').addEventListener('click',()=>run(async()=>{
 const result=await api('google/start');
 const target=new URL(result.url);
 if(target.origin!=='https://zccjruguycabrwrxiqhr.supabase.co'||target.pathname!=='/auth/v1/authorize'||target.searchParams.get('provider')!=='google')throw Error('redirect');
 location.assign(target.href);
}));
const googleResult=new URLSearchParams(window.location.search).get('google');
if(googleResult==='success'||googleResult==='failed'){
 const clean=new URL(window.location.href);clean.searchParams.delete('google');clean.hash='';
 try{window.history.replaceState(null,'',clean.pathname+clean.search);}catch(e){/* URL cleanup must never block authentication. */}
}
$('enter-app').addEventListener('click',()=>openAccount('profile',true));
$('bba-account-open').addEventListener('click',()=>openAccount('profile'));
$('bba-top-profile').addEventListener('click',()=>openAccount('profile'));
$('bba-top-devices').addEventListener('click',()=>openAccount('devices'));
document.addEventListener('bba:agent-report',e=>{const req=e.detail;if(req&&typeof req.id==='string')openAccount('archive',false,req);});
$('bba-entry-guest').addEventListener('click',()=>{if(busy||user||!entry)return;clearCloud();mode='login';enterDashboard();});
$('bba-account-close').addEventListener('click',()=>{if(!busy)dialog.close();});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
dialog.addEventListener('close',()=>{stopReplay();password.value='';code.value='';if(!dialog.open){entry=false;if(!user)mode='login';}});
for(const field of [email,password,code])field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!busy){e.preventDefault();$('bba-account-submit').click();}});
 $('bba-account-login').addEventListener('click',()=>choose('login'));
 $('bba-account-signup').addEventListener('click',()=>choose('signup'));
 $('bba-account-recover').addEventListener('click',()=>choose('recover'));
 $('bba-account-submit').addEventListener('click',()=>run(async()=>{
 const address=email.value.trim(),secret=password.value,otp=code.value.trim();
 if(mode==='login'){setAccountUser((await api('login',{email:address,password:secret})).user);message('تم تسجيل الدخول.','Signed in.');await completeSignIn();}
 else if(mode==='signup'){await api('signup',{email:address,password:secret});mode='verify';message('إذا كان التسجيل متاحًا، تحقق من رمز البريد ومجلد Spam.','If signup is available, check your email and spam folder for a code.');}
 else if(mode==='recover'){await api('recover',{email:address});mode='recovery-code';message('تحقق من بريدك لاستعادة الحساب.','Check your email for recovery.');}
 else if(mode==='verify'||mode==='recovery-code'){recovery=mode==='recovery-code';setAccountUser((await api('verify',{email:address,token:otp,type:recovery?'recovery':'email'})).user);mode=recovery?'password':'login';code.value='';message(recovery?'اختر كلمة مرور جديدة.':'تم تأكيد الحساب.',recovery?'Choose a new password.':'Account verified.');if(!recovery)await completeSignIn();}
 else if(mode==='password'){await api('password',{password:secret});await api('logout');setAccountUser(null);clearCloud();mode='login';recovery=false;message('تم تحديث كلمة المرور. سجل دخولك من جديد.','Password updated. Sign in again.');}
 }));
 $('bba-account-logout').addEventListener('click',()=>run(async()=>{await api('logout');setAccountUser(null);clearCloud();recovery=false;mode='login';email.value='';code.value='';message('تم تسجيل الخروج.','Signed out.');if(!entry){dialog.close();document.dispatchEvent(new Event('bba:account-signed-out'));}}));

function cloudMessage(a,e){$('cloud-status').textContent=t(a,e);}
function clearCloud(){stopReplay();clearSmart();cloud=null;detail=null;for(const id of ['cloud-devices','cloud-incidents','cloud-save-device','cloud-device-cards','cloud-graph','cloud-peaks'])$(id).replaceChildren();$('cloud-count-devices').textContent='—';$('cloud-count-incidents').textContent='—';for(const id of ['cloud-name','cloud-device-name'])$(id).value='';$('cloud-alerts').checked=true;$('cloud-lang').value=document.documentElement.lang;$('cloud-device-type').value='desktop';for(const id of ['cloud-sample','cloud-report','cloud-status'])$(id).textContent='';$('cloud-detail').hidden=true;}
async function memory(action,data={}){return (await api('memory',{action,data})).memory;}
function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
async function loadCloud(){
 const owner=user?.id;
 try{
  const next=await memory('list');if(user?.id!==owner)return;
  if(!next||!Array.isArray(next.devices)||!Array.isArray(next.incidents))throw Error('invalid response');
  cloud=next;stopReplay();clearSmart();detail=null;$('cloud-detail').hidden=true;
  $('cloud-name').value=cloud.profile?.display_name||'';$('cloud-lang').value=cloud.preferences?.language||document.documentElement.lang;$('cloud-alerts').checked=cloud.preferences?.alerts_enabled??true;
  renderLists();
  cloudMessage('تم تحديث الذاكرة السحابية.','Cloud memory refreshed.');return true;
 }catch(e){clearCloud();if(e.code==='sign_in'||e.code==='auth_failed')throw e;cloudMessage('تعذر تحميل الذاكرة السحابية. تحقق من إعداد قاعدة البيانات والجلسة.','Cloud memory unavailable. Check database setup and session.');return false;}
}
function cloudRun(fn){return run(async()=>{if(!user||mode==='password')return;try{await fn();}catch(e){if(e.code==='sign_in'||e.code==='auth_failed')throw e;cloudMessage('لم تكتمل العملية. تحقق من الاتصال والصلاحيات وحدود التخزين.','Operation failed. Check connection, permissions and storage limits.');}});}
$('bba-account-back').addEventListener('click',()=>choose('login'));
$('bba-account-resend').addEventListener('click',()=>run(async()=>{await api('resend',{email:email.value.trim()});message('راجع البريد ومجلد Spam.','Check email and spam folder.');}));
$('cloud-refresh').addEventListener('click',()=>cloudRun(loadCloud));
$('cloud-settings-save').addEventListener('click',()=>cloudRun(async()=>{const lang=$('cloud-lang').value;await memory('settings',{name:$('cloud-name').value.trim(),language:lang,alerts:$('cloud-alerts').checked});if(document.documentElement.lang!==lang)$('settings-language').click();if(await loadCloud())cloudMessage('تم حفظ إعدادات الحساب.','Account settings saved.');}));
$('cloud-devices').addEventListener('change',()=>{const d=cloud?.devices.find(r=>r.id===$('cloud-devices').value);$('cloud-device-name').value=d?.device_name||'';$('cloud-device-type').value=d?.device_type||'desktop';});
$('cloud-device-add').addEventListener('click',()=>cloudRun(async()=>{const name=$('cloud-device-name').value.trim();if(!name){cloudMessage('اكتب اسم الجهاز.','Enter a device name.');return;}const r=await memory('device_add',{name,type:$('cloud-device-type').value});if(await loadCloud()){$('cloud-devices').value=r.id;$('cloud-devices').dispatchEvent(new Event('change'));cloudMessage('تمت إضافة الجهاز.','Device added.');}}));
$('cloud-device-edit').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-devices').value;if(!id)return;const r=await memory('device_update',{id,name:$('cloud-device-name').value.trim(),type:$('cloud-device-type').value});if(!r.ok)throw Error('missing device');if(await loadCloud())cloudMessage('تم تعديل الجهاز.','Device updated.');}));
$('cloud-device-delete').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-devices').value;if(!id||!confirm(t('حذف الجهاز المحدد؟ لا يمكن حذف جهاز مرتبط بحادثة.','Delete selected device? Linked devices cannot be deleted.')))return;const r=await memory('device_delete',{id});if(!r.ok)throw Error('missing device');if(await loadCloud()){$('cloud-devices').dispatchEvent(new Event('change'));cloudMessage('تم حذف الجهاز.','Device deleted.');}}));
$('cloud-save').addEventListener('click',()=>cloudRun(async()=>{
 const x=typeof selectedIncident==='function'?selectedIncident():null;
 if(!x){cloudMessage('اختر حادثة من الصندوق الأسود أولاً.','Select a local Black Box incident first.');return;}
 if(!confirm(t('حفظ الحادثة المختارة وقراءات المحاكاة في حسابك السحابي؟','Save the selected incident and simulated readings to your cloud account?')))return;
 if(!cloud&&!(await loadCloud()))return;
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('BBA-cloud-v22:'+user.id+':'+x.id)));hash[6]=(hash[6]&15)|128;hash[8]=(hash[8]&63)|128;const hex=Array.from(hash.slice(0,16),v=>v.toString(16).padStart(2,'0')).join('');const scoped=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);const id=cloud.incidents.some(r=>r.id===x.id)?x.id:scoped;
 const samples=x.samples.map(s=>({recorded_at:new Date(s.ts).toISOString(),cpu:s.values[0],ram:s.values[1],gpu:s.values[2]}));
 const result=await memory('save',{id,scenario:x.type==='missing'?'unknown':x.type,device_id:$('cloud-save-device').value||null,language:document.documentElement.lang,samples});
 if(await loadCloud()){$('cloud-incidents').value=result.id;cloudMessage(result.already_saved?'الحادثة محفوظة مسبقاً.':'تم حفظ الحادثة والقراءات والتقرير.',result.already_saved?'Incident already saved.':'Incident, samples and report saved.');}else cloudMessage('تم الحفظ، لكن تعذر تحديث القائمة.','Saved, but the list could not be refreshed.');
}));
const metrics=['cpu','ram','gpu'], colors=['#00c7ed','#f2bd67','#a9a2ff'];
function peaks(){return metrics.map(k=>{const v=(detail?.samples||[]).map(r=>r[k]).filter(v=>typeof v==='number'&&Number.isFinite(v));return v.length?Math.max(...v):null;});}
function reportText(){if(!detail?.report)return '';const p=peaks().map(v=>v??'—');return [t('تقرير الصندوق الأسود — محاكاة','Black Box Report — Simulation'),t('قراءات محاكاة فقط، لا تثبت سبب العطل.','Simulated readings only; not proof of a root cause.'),t('نوع الحادثة: ','Scenario: ')+scenarioName(detail.incident.scenario),t('عدد القراءات: ','Samples: ')+detail.samples.length,t('أعلى استهلاك (%)','Peak utilization (%)'),...metrics.map((k,i)=>k.toUpperCase()+': '+p[i])].join('\n');}
function node(tag,attrs){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
function showSample(){const rows=detail?.samples||[],idx=Number($('cloud-slider').value),s=rows[idx];$('cloud-sample').textContent=s?dateLabel(s.recorded_at)+'\nCPU: '+(s.cpu??'—')+'%  RAM: '+(s.ram??'—')+'%  GPU: '+(s.gpu??'—')+'%':'';const svg=$('cloud-graph');svg.replaceChildren();if(!rows.length)return;const px=i=>rows.length===1?208:34+i*350/(rows.length-1),py=v=>123-v;for(const v of [0,25,50,75,100]){svg.append(node('line',{x1:34,x2:384,y1:py(v),y2:py(v),stroke:'#315060','stroke-dasharray':'3 4'}));const l=node('text',{x:28,y:py(v)+3,'text-anchor':'end',fill:'#9ab4c4','font-size':10});l.textContent=v;svg.append(l);}svg.append(node('line',{x1:px(idx),x2:px(idx),y1:23,y2:123,stroke:'#9ab4c4','stroke-dasharray':'3 3'}));for(const [k,i] of metrics.map((k,i)=>[k,i])){let d='',open=false;rows.forEach((r,j)=>{const v=r[k];if(typeof v!=='number'||!Number.isFinite(v)){open=false;return;}d+=(open?'L':'M')+px(j)+' '+py(v)+' ';open=true;});svg.append(node('path',{d,fill:'none',stroke:colors[i],'stroke-width':2}));if(typeof s?.[k]==='number')svg.append(node('circle',{cx:px(idx),cy:py(s[k]),r:4,fill:colors[i]}));}}
function renderDetail(){const p=$('cloud-peaks');p.replaceChildren();peaks().forEach((v,i)=>{const box=document.createElement('div'),label=document.createElement('span'),value=document.createElement('strong');label.textContent=metrics[i].toUpperCase();value.textContent=v===null?'—':v+'%';box.append(label,value);p.append(box);});$('cloud-report').textContent=reportText();showSample();renderSmart();}
$('cloud-read').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-incidents').value;if(!id)return;stopReplay();clearSmart();detail=await memory('read',{id});$('cloud-detail').hidden=false;$('cloud-slider').max=String(Math.max(0,detail.samples.length-1));$('cloud-slider').value='0';renderDetail();}));
$('cloud-slider').addEventListener('input',()=>{stopReplay();showSample();});
$('cloud-incidents').addEventListener('change',()=>{stopReplay();clearSmart();detail=null;$('cloud-detail').hidden=true;$('cloud-sample').textContent='';$('cloud-report').textContent='';});
$('cloud-delete').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-incidents').value;if(!id||!confirm(t('حذف الحادثة وقراءاتها وتقريرها من السحابة؟','Delete this cloud incident, readings and report?')))return;const r=await memory('delete',{id});if(!r.ok)throw Error('missing incident');if(await loadCloud())cloudMessage('تم حذف الحادثة.','Incident deleted.');}));
$('cloud-download').addEventListener('click',()=>{if(!user||!detail?.report)return;const blob=new Blob(['\ufeff'+reportText()+exportIntelText()],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='BBA-cloud-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});

let replayTimer=null,hash='',hashFor=null,pdfUrl=null,urlTimer=null;
const reportLogo=new Image();reportLogo.src='/saker-official.jpg';
function stopReplay(){if(replayTimer!==null)clearInterval(replayTimer);replayTimer=null;$('smart-replay').textContent=t('تشغيل الإعادة','Play replay');}
function releasePDF(){if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=null;if(urlTimer!==null)clearTimeout(urlTimer);urlTimer=null;}
function clearSmart(){clearIntel();releasePDF();hash='';hashFor=null;for(const id of ['smart-meta','smart-averages','smart-hash','smart-status'])$(id).replaceChildren();}
function averages(){return metrics.map(k=>{const v=(detail?.samples||[]).map(r=>r[k]).filter(v=>typeof v==='number'&&Number.isFinite(v));return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null;});}
function span(){const r=detail?.samples||[];return r.length?Math.max(0,Math.round((Date.parse(r.at(-1).recorded_at)-Date.parse(r[0].recorded_at))/1000)):0;}
function renderSmart(){
 if(!detail)return;renderIntel();const meta=$('smart-meta'),avg=$('smart-averages');meta.replaceChildren();avg.replaceChildren();
 for(const [k,v] of [[t('الحالة','Scenario'),scenarioName(detail.incident.scenario)],[t('تاريخ الحفظ','Archived'),dateLabel(detail.incident.created_at)],[t('القراءات','Samples'),detail.samples.length],[t('المدة بين أول وآخر قراءة','Sample span'),span()+' '+t('ثانية','s')]]){const r=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;r.append(a,b);meta.append(r);}
 averages().forEach((v,i)=>{const r=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');a.textContent=t('متوسط ','Avg ')+metrics[i].toUpperCase();b.textContent=v===null?'—':v+'%';r.append(a,b);avg.append(r);});
 if(hashFor!==detail){const snap=detail;hashFor=snap;hash='';$('smart-hash').textContent='…';const data=JSON.stringify({v:1,id:snap.incident.id,scenario:snap.incident.scenario,samples:snap.samples.map(s=>[s.sample_index,s.recorded_at,s.cpu,s.ram,s.gpu])});if(!crypto.subtle){$('smart-hash').textContent=t('غير متاحة','Unavailable');return;}crypto.subtle.digest('SHA-256',new TextEncoder().encode(data)).then(buf=>{if(detail!==snap||hashFor!==snap)return;hash=Array.from(new Uint8Array(buf),v=>v.toString(16).padStart(2,'0')).join('');$('smart-hash').textContent=hash;}).catch(()=>{if(detail===snap)$('smart-hash').textContent=t('غير متاحة','Unavailable');});}
}
$('smart-replay').addEventListener('click',()=>{if(!detail?.samples.length)return;if(replayTimer!==null){stopReplay();return;}const s=$('cloud-slider');if(Number(s.value)>=Number(s.max))s.value='0';showSample();$('smart-replay').textContent=t('إيقاف مؤقت','Pause');replayTimer=setInterval(()=>{if(!detail||Number(s.value)>=Number(s.max)){stopReplay();return;}s.value=String(Number(s.value)+1);showSample();if(Number(s.value)>=Number(s.max))stopReplay();},450);});
$('smart-restart').addEventListener('click',()=>{stopReplay();$('cloud-slider').value='0';showSample();});

let comparison=null,modelResult=null;
function clearIntel(){comparison=null;modelResult=null;$('intel-export').checked=false;for(const id of ['intel-stats','intel-advice','intel-delta','intel-status','intel-answer','intel-compare'])$(id).replaceChildren();$('intel-delta').hidden=true;$('intel-answer').hidden=true;}
function summarize(rows){return metrics.map((k,i)=>{const pairs=rows.map((r,n)=>[n+1,r[k]]).filter(x=>typeof x[1]==='number'&&Number.isFinite(x[1]));const vals=pairs.map(x=>x[1]);const peak=vals.length?Math.max(...vals):null;return {metric:k,available:vals.length,missing:rows.length-vals.length,avg:vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*10)/10:null,peak,min:vals.length?Math.min(...vals):null,index:peak===null?null:pairs.find(x=>x[1]===peak)[0],above:i<2?vals.filter(v=>v>=(i===0?95:90)).length:null};});}
function fmtIntel(v){return v===null?'—':v+'%';}
function localAdvice(stats){const messages=[];if(stats.some(s=>s.missing))messages.push(t('بعض القراءات مفقودة؛ لا تعتبرها صفراً ولا تستنتج منها سلامة الجهاز.','Some values are missing; do not treat them as zero or infer device health.'));if(stats[0].above||stats[1].above)messages.push(t('وصل المعالج أو الذاكرة إلى حد التنبيه التجريبي. لو كانت قراءات حقيقية، راجع الحمل في إدارة المهام.','CPU or RAM reached a demo alert threshold. For real readings, review workload in Task Manager.'));else if(stats[0].available&&stats[1].available)messages.push(t('لم تصل القراءات المتاحة للمعالج والذاكرة إلى حدود التنبيه التجريبي.','Available CPU and RAM values did not reach demo alert thresholds.'));messages.push(t('لا يوجد حد تنبيه GPU معتمد هنا. هذه محاكاة وليست تشخيصاً.','No GPU alert threshold is defined here. Simulation, not diagnosis.'));return messages.join(' ');}
function compareLines(){if(!comparison||!detail)return [];const current=summarize(detail.samples),base=summarize(comparison.samples);return current.map((s,i)=>{const delta=s.avg===null||base[i].avg===null?null:Math.round((s.avg-base[i].avg)*10)/10;return s.metric.toUpperCase()+': '+fmtIntel(base[i].avg)+' → '+fmtIntel(s.avg)+' | '+t('الفرق ','Δ ')+(delta===null?'—':(delta>0?'+':'')+delta+' '+t('نقطة مئوية','pp'));});}
function localLines(){if(!detail)return [];const s=summarize(detail.samples);return [...s.map(v=>v.metric.toUpperCase()+': '+t('متوسط ','avg ')+fmtIntel(v.avg)+' | '+t('ذروة ','peak ')+fmtIntel(v.peak)+' | '+t('قراءات مفقودة ','missing ')+v.missing+'/'+detail.samples.length+(v.index===null?'':' | '+t('أول ذروة عند القراءة ','first peak at sample ')+v.index)),localAdvice(s)];}
function renderIntel(){if(!detail)return;const stats=summarize(detail.samples),container=$('intel-stats');container.replaceChildren();for(const s of stats){const box=document.createElement('div'),title=document.createElement('strong'),line=document.createElement('p'),peakBtn=document.createElement('button');title.textContent=s.metric.toUpperCase();line.textContent=t('الأدنى: ','Min: ')+fmtIntel(s.min)+' · '+t('المفقود: ','Missing: ')+s.missing+'/'+detail.samples.length+' ('+(detail.samples.length?Math.round(s.missing/detail.samples.length*1000)/10:0)+'%)'+(s.above===null?'':' · '+t('بلغ حد التنبيه: ','Threshold samples: ')+s.above);box.append(title,line);if(s.index!==null){peakBtn.type='button';peakBtn.textContent=t('انتقل للذروة','Jump to peak')+' '+fmtIntel(s.peak);peakBtn.addEventListener('click',()=>{stopReplay();$('cloud-slider').value=String(s.index-1);showSample();$('cloud-slider').scrollIntoView({block:'center'});});box.append(peakBtn);}container.append(box);}$('intel-advice').textContent=localAdvice(stats);const sel=$('intel-compare'),old=sel.value;sel.replaceChildren();option(sel,'',t('اختر حادثة للمقارنة','Select comparison incident'));for(const r of cloud?.incidents||[])if(r.id!==detail.incident.id)option(sel,r.id,scenarioName(r.scenario)+' · '+dateLabel(r.created_at));if([...sel.options].some(o=>o.value===old))sel.value=old;$('intel-delta').textContent=compareLines().join('\n');$('intel-delta').hidden=!comparison;$('intel-answer').textContent=modelResult?.text||'';$('intel-answer').hidden=!modelResult;}
$('intel-compare').addEventListener('change',()=>{comparison=null;$('intel-delta').hidden=true;$('intel-delta').textContent='';});
$('intel-compare-run').addEventListener('click',()=>cloudRun(async()=>{const id=$('intel-compare').value,snap=detail;if(!id||!snap)return;const other=await memory('read',{id});if(detail!==snap||$('intel-compare').value!==id)return;comparison=other;renderIntel();}));
$('intel-run').addEventListener('click',()=>run(async()=>{if(!user||!detail||!detail.samples.length)return;if(!confirm(t('هل توافق على إرسال نوع الحالة واللغة والقراءات الرقمية المحاكاة إلى BBA وGroq للتحليل؟','Allow BBA and Groq to process the scenario, language and simulated numerical readings?')))return;const snap=detail,lang=document.documentElement.lang;modelResult=null;$('intel-answer').hidden=true;$('intel-answer').textContent='';$('intel-status').textContent=t('الحُرّ يحلل القراءات…','SAKER is analyzing…');try{const res=await fetch('/api/incident-analysis',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true,language:lang,scenario:snap.incident.scenario,samples:snap.samples.map(s=>metrics.map(k=>s[k]??null))})});const result=await res.json();if(detail!==snap)return;if(!res.ok||typeof result.answer!=='string')throw Error('unavailable');modelResult={text:result.answer,lang};$('intel-status').textContent=(result.mode==='verified_fallback'?t('تعذر ترتيب الأدلة بالنموذج؛ عُرضت الحسابات الموثقة.','Model prioritization unavailable; verified calculations shown.'):t('الحُرّ يرتب الأدلة، والأرقام والتوصيات من قواعد BBA.','SAKER prioritizes evidence; figures and guidance are generated by BBA rules.'));renderIntel();}catch(e){$('intel-status').textContent=t('التحليل المتصل غير متاح. التحليل المحلي والمقارنة ما زالا يعملان.','Connected analysis unavailable. Local analysis and comparison still work.');}}));
function exportIntelText(){if(!$('intel-export').checked||!detail)return '';return '\n\nSAKER / INCIDENT INTELLIGENCE\n'+localLines().join('\n')+(comparison?'\n\n'+t('مقارنة المتوسطات (السابقة ← الحالية)','Average comparison (baseline → current)')+'\n'+compareLines().join('\n'):'')+(modelResult?'\n\n'+t('تحليل الحُرّ المقيد بالأدلة','SAKER evidence-constrained analysis')+'\n'+modelResult.text:'');}

function pdfFromJpeg(bytes,w,h,extra=null){
 const enc=new TextEncoder(),chunks=[],offset=[0];let pos=0;
 const add=x=>{const b=typeof x==='string'?enc.encode(x):x;chunks.push(b);pos+=b.length;};
 const obj=(n,body)=>{offset[n]=pos;add(n+' 0 obj\n'+body+'\nendobj\n');};
 add('%PDF-1.4\n%');add(new Uint8Array([226,227,207,211]));add('\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R'+(extra?' 6 0 R':'')+'] /Count '+(extra?2:1)+' >>');
 function page(n,pic){obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>');offset[n+1]=pos;add((n+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+pic.length+' >>\nstream\n');add(pic);add('\nendstream\nendobj\n');const content='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(n+2,'<< /Length '+enc.encode(content).length+' >>\nstream\n'+content+'endstream');}
 page(3,bytes);if(extra)page(6,extra);const xref=pos,count=extra?9:6;add('xref\n0 '+count+'\n0000000000 65535 f \n');for(let n=1;n<count;n++)add(String(offset[n]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});
}
function intelPage(){if(!$('intel-export').checked||!detail)return null;const cv=document.createElement('canvas');cv.width=1240;cv.height=1754;const ctx=cv.getContext('2d',{alpha:false});if(!ctx)throw Error('canvas');const rtl=ar(),edge=rtl?1170:70;ctx.fillStyle='#f2f7f9';ctx.fillRect(0,0,1240,1754);ctx.fillStyle='#0b2333';ctx.fillRect(0,0,1240,200);ctx.fillStyle='#56d6ef';ctx.font='700 32px Arial';ctx.direction='ltr';ctx.textAlign='left';ctx.fillText('SAKER / INCIDENT INTELLIGENCE',70,65);ctx.fillStyle='#fff';ctx.font='700 42px Arial';ctx.direction=rtl?'rtl':'ltr';ctx.textAlign=rtl?'right':'left';ctx.fillText(t('تحليل الحادثة — محاكاة','Incident analysis — simulation'),edge,140);ctx.fillStyle='#153346';ctx.font='27px Arial';let y=260;function line(text){for(const para of text.split('\n')){let row='';for(const word of para.split(/\s+/)){const trial=row?row+' '+word:word;if(ctx.measureText(trial).width>1090&&row){if(y>1570)return false;ctx.fillText(row,edge,y);y+=38;row=word;}else row=trial;}if(y>1570)return false;ctx.fillText(row,edge,y);y+=38;}return true;}const text=exportIntelText().trim().replace(/^SAKER \/ INCIDENT INTELLIGENCE\n/,'');if(!line(text)){ctx.fillStyle='#536b78';ctx.fillText(t('بقية التحليل متاحة في تقرير TXT والعرض المباشر.','Remaining analysis available in TXT and online.'),edge,1600);}ctx.fillStyle='#0b2333';ctx.fillRect(0,1640,1240,114);ctx.fillStyle='#d2e6ef';ctx.font='24px Arial';ctx.textAlign='left';ctx.direction='ltr';ctx.fillText('BBA • SYSTEM MEMORY  |  SIMULATION',70,1708);ctx.textAlign='right';ctx.fillText('02 / 02',1170,1708);return Uint8Array.from(atob(cv.toDataURL('image/jpeg',.94).split(',')[1]),c=>c.charCodeAt(0));}
function buildPDF(){
 if(!user||!detail?.report||!detail.samples.length)throw Error('no report');
 const cv=document.createElement('canvas');cv.width=1240;cv.height=1754;const ctx=cv.getContext('2d',{alpha:false});if(!ctx)throw Error('canvas');
 const W=cv.width,rtl=ar(),rows=detail.samples,p=peaks(),avg=averages(),ink='#153346',muted='#4e6877';
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
 function txt(v,x,y,size=26,color=ink,weight=400,align=rtl?'right':'left',dir=rtl?'rtl':'ltr'){ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.direction=dir;ctx.textBaseline='alphabetic';ctx.fillText(String(v),x,y);}
 rect(0,0,W,1754,'#f2f7f9');rect(0,0,W,265,'#0b2333');rect(0,265,W,9,'#12a9c7');
 if(reportLogo.complete&&reportLogo.naturalWidth){const r=Math.min(160/reportLogo.naturalWidth,150/reportLogo.naturalHeight);ctx.drawImage(reportLogo,64,46,reportLogo.naturalWidth*r,reportLogo.naturalHeight*r);}
 txt('BBA / SAKER AI',1176,75,32,'#56d6ef',700,'right','ltr');txt(t('تقرير الحادثة الذكي','SMART INCIDENT REPORT'),1176,145,48,'#fff',700,'right');txt(t('بيانات محاكاة • للاستخدام التجريبي','SIMULATED DATA • DEMONSTRATION ONLY'),1176,205,24,'#b5d6e3',400,'right');
 const edge=rtl?1176:64;txt(t('ملخص الحادثة','Incident overview'),edge,330,32,ink,700);txt(t('الحالة: ','Scenario: ')+scenarioName(detail.incident.scenario),edge,385,27);txt(t('وقت الحفظ: ','Archived: ')+dateLabel(detail.incident.created_at),edge,430,25);txt(t('القراءات: ','Samples: ')+rows.length+'  |  '+t('المدة: ','Span: ')+span()+' '+t('ثانية','s'),edge,475,25);
 const series=['#078ba5','#bd8117','#7067b5'];
 for(let i=0;i<3;i++){const x=64+i*376;rect(x,520,360,178,'#fff');rect(x,520,360,7,series[i]);txt(metrics[i].toUpperCase(),x+22,562,23,muted,700,'left','ltr');txt(p[i]===null?'—':p[i]+'%',x+22,620,44,ink,700,'left','ltr');txt(t('المتوسط: ','Average: ')+(avg[i]===null?'—':avg[i]+'%'),rtl?x+338:x+22,670,23,muted);}
 txt(t('اتجاه القراءات المسجلة','Recorded telemetry trend'),edge,760,32,ink,700);rect(64,795,1112,405,'#fff');const left=132,right=1130,bottom=1138,px=i=>rows.length===1?(left+right)/2:left+i*(right-left)/(rows.length-1),yy=v=>bottom-v*3;
 ctx.lineWidth=1.5;for(const v of [0,25,50,75,100]){ctx.strokeStyle='#cbdbe2';ctx.beginPath();ctx.moveTo(left,yy(v));ctx.lineTo(right,yy(v));ctx.stroke();txt(v+'%',left-12,yy(v)+8,19,muted,400,'right','ltr');}
 metrics.forEach((k,i)=>{ctx.strokeStyle=series[i];ctx.fillStyle=series[i];ctx.lineWidth=5;ctx.beginPath();let open=false;rows.forEach((r,j)=>{const v=r[k];if(typeof v!=='number'||!Number.isFinite(v)){open=false;return;}if(open)ctx.lineTo(px(j),yy(v));else ctx.moveTo(px(j),yy(v));open=true;});ctx.stroke();rows.forEach((r,j)=>{const v=r[k];if(typeof v==='number'&&Number.isFinite(v)){ctx.beginPath();ctx.arc(px(j),yy(v),rows.length>20?2.5:4.5,0,Math.PI*2);ctx.fill();}});txt(metrics[i].toUpperCase(),350+i*260,1182,22,series[i],700,'center','ltr');});
 txt(t('أول قراءة','First sample'),64,1250,23,muted,400,'left');txt(dateLabel(rows[0].recorded_at),64,1285,24,ink,400,'left');txt(t('آخر قراءة','Last sample'),1176,1250,23,muted,400,'right');txt(dateLabel(rows.at(-1).recorded_at),1176,1285,24,ink,400,'right');
 rect(64,1323,1112,138,'#e0eef3');txt(t('تنبيه: القراءات محاكاة ولا تثبت سبب عطل حقيقي.','Notice: simulated readings do not establish a real root cause.'),rtl?1150:90,1374,25,ink,700);txt(t('لا يتضمن التقرير هوية الحساب أو بريده الإلكتروني.','Account identity and email are not included.'),rtl?1150:90,1423,23,muted);
 txt(t('بصمة القراءات (ليست توقيعاً رقمياً)','Sample fingerprint (not a digital signature)'),edge,1520,23,muted);txt(hash||'N/A',64,1562,23,ink,400,'left','ltr');rect(0,1630,W,124,'#0b2333');txt('BBA • SYSTEM MEMORY',64,1680,26,'#56d6ef',700,'left','ltr');txt('Security First. Privacy Always.',64,1720,22,'#d2e6ef',400,'left','ltr');txt($('intel-export').checked?'01 / 02':'01 / 01',1176,1720,22,'#d2e6ef',400,'right','ltr');
 const base=cv.toDataURL('image/jpeg',.94).split(',')[1];if(!base)throw Error('PDF');const bytes=Uint8Array.from(atob(base),c=>c.charCodeAt(0));return pdfFromJpeg(bytes,cv.width,cv.height,intelPage());
}
function pdfName(){return 'BBA-Report-'+detail.incident.id.slice(0,8)+'.pdf';}
function smartStatus(a,e){$('smart-status').textContent=t(a,e);}
function exportPDF(open=false){try{const blob=buildPDF();releasePDF();pdfUrl=URL.createObjectURL(blob);const a=document.createElement('a');a.href=pdfUrl;if(open){a.target='_blank';a.rel='noopener noreferrer';}else a.download=pdfName();document.body.append(a);a.click();a.remove();urlTimer=setTimeout(releasePDF,120000);smartStatus(open?'تم طلب فتح الملف. إذا لم يفتح استخدم حفظ PDF.':'تم طلب حفظ الملف من المتصفح.',open?'PDF opening requested. If unavailable, use Save PDF.':'PDF save requested.');}catch(e){smartStatus('تعذر إنشاء PDF. يمكنك قراءة التقرير هنا أو تنزيل TXT.','PDF unavailable. Read here or download TXT.');}}
$('smart-pdf').addEventListener('click',()=>exportPDF(false));$('smart-open').addEventListener('click',()=>exportPDF(true));
$('smart-share').addEventListener('click',async()=>{try{const f=new File([buildPDF()],pdfName(),{type:'application/pdf'});if(!navigator.share||!navigator.canShare?.({files:[f]})){smartStatus('جهازك لا يدعم مشاركة PDF مباشرة. احفظه ثم شاركه من الملفات.','Native PDF sharing unavailable. Save PDF, then share from Files.');return;}await navigator.share({files:[f],title:'BBA Smart Incident Report'});smartStatus('تم إنهاء قائمة المشاركة.','Share dialog completed.');}catch(e){if(e.name!=='AbortError')smartStatus('تعذرت المشاركة المباشرة. استخدم حفظ PDF.','Sharing unavailable. Use Save PDF.');}});

 for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',()=>{render();renderLists();});
 render();
 // The callback has already exchanged the code on the server. Verify the cookie before entering.
 if(googleResult==='success'||googleResult==='failed'){
  $('skip-startup').click();
  openAccount('profile',true);
 }
})();
