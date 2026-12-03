/* BBA V22 account UI — no access/refresh token in JS storage. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const dialog=$('bba-account'), status=$('bba-account-status'), email=$('bba-account-email'), password=$('bba-account-password'), code=$('bba-account-code');
let user=null,busy=false,mode='login',recovery=false,cloud=null,detail=null,tab='profile';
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
const tabs=['profile','devices','archive'];
function setTab(next,focus=false){tab=next;for(const v of tabs){const b=$('cloud-tab-'+v);b.setAttribute('aria-selected',String(v===tab));b.tabIndex=v===tab?0:-1;$('cloud-panel-'+v).hidden=v!==tab;}if(focus)$('cloud-tab-'+tab).focus();}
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
 $('bba-account-email-row').hidden=!!user;
 $('bba-account-password-row').hidden=!(mode==='login'||mode==='signup'||mode==='password')||(!!user&&mode!=='password');
 $('bba-account-code-row').hidden=!(mode==='verify'||mode==='recovery-code');
 $('bba-account-actions').hidden=!!user||mode==='verify'||mode==='recovery-code';
 $('bba-account-submit').hidden=!!user&&mode!=='password';
 $('bba-account-logout').hidden=!user;
 $('bba-account-identity').textContent=user?user.email:'';
 $('bba-account-submit').textContent=mode==='verify'||mode==='recovery-code'?t('تحقق','Verify'):mode==='recover'?t('أرسل الرمز','Send code'):mode==='password'?t('حفظ كلمة المرور','Save password'):mode==='signup'?t('إنشاء حساب','Create account'):t('دخول','Sign in');
 $('bba-account-submit').disabled=busy;
 $('bba-account-logout').disabled=busy;
 $('bba-account-back').hidden=!!user||!['verify','recovery-code','recover','signup'].includes(mode);
 $('bba-account-resend').hidden=!!user||mode!=='verify';
 $('bba-cloud').hidden=!user||mode==='password';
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
 else if(e.code==='sign_in'){user=null;mode='login';clearCloud();message('انتهت الجلسة. سجل دخولك من جديد.','Session expired. Sign in again.');}
 else if(e.code==='not_configured')message('خدمة الحسابات غير مهيأة.','Account service not configured.');
 else message('تعذر إكمال العملية. تحقق من البيانات أو حاول لاحقًا.','Unable to complete. Check your details or try later.');
 }finally{password.value='';busy=false;render();}}
function choose(next){if(busy)return;mode=next;password.value='';code.value='';status.textContent='';render();}
 $('bba-account-open').addEventListener('click',()=>{
 const settings=$('settings-dialog');if(settings.open)settings.close();dialog.showModal();render();
 if(mode!=='password')run(async()=>{try{const r=await api('me');if(user?.id!==r.user?.id){clearCloud();setTab('profile');}user=r.user;mode='login';await loadCloud();}catch(e){if(e.code==='sign_in'||e.code==='auth_failed'){user=null;clearCloud();mode='login';}else throw e;}});
 });
 $('bba-account-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{password.value='';code.value='';});
 $('bba-account-login').addEventListener('click',()=>choose('login'));
 $('bba-account-signup').addEventListener('click',()=>choose('signup'));
 $('bba-account-recover').addEventListener('click',()=>choose('recover'));
 $('bba-account-submit').addEventListener('click',()=>run(async()=>{
 const address=email.value.trim(),secret=password.value,otp=code.value.trim();
 if(mode==='login'){user=(await api('login',{email:address,password:secret})).user;message('تم تسجيل الدخول.','Signed in.');await loadCloud();}
 else if(mode==='signup'){await api('signup',{email:address,password:secret});mode='verify';message('إذا كان التسجيل متاحًا، تحقق من رمز البريد ومجلد Spam.','If signup is available, check your email and spam folder for a code.');}
 else if(mode==='recover'){await api('recover',{email:address});mode='recovery-code';message('تحقق من بريدك لاستعادة الحساب.','Check your email for recovery.');}
 else if(mode==='verify'||mode==='recovery-code'){recovery=mode==='recovery-code';user=(await api('verify',{email:address,token:otp,type:recovery?'recovery':'email'})).user;mode=recovery?'password':'login';code.value='';message(recovery?'اختر كلمة مرور جديدة.':'تم تأكيد الحساب.',recovery?'Choose a new password.':'Account verified.');if(!recovery)await loadCloud();}
 else if(mode==='password'){await api('password',{password:secret});await api('logout');user=null;clearCloud();mode='login';recovery=false;message('تم تحديث كلمة المرور. سجل دخولك من جديد.','Password updated. Sign in again.');}
 }));
 $('bba-account-logout').addEventListener('click',()=>run(async()=>{await api('logout');user=null;clearCloud();recovery=false;mode='login';email.value='';code.value='';message('تم تسجيل الخروج.','Signed out.');}));

function cloudMessage(a,e){$('cloud-status').textContent=t(a,e);}
function clearCloud(){cloud=null;detail=null;for(const id of ['cloud-devices','cloud-incidents','cloud-save-device','cloud-device-cards','cloud-graph','cloud-peaks'])$(id).replaceChildren();$('cloud-count-devices').textContent='—';$('cloud-count-incidents').textContent='—';for(const id of ['cloud-name','cloud-device-name'])$(id).value='';for(const id of ['cloud-sample','cloud-report','cloud-status'])$(id).textContent='';$('cloud-detail').hidden=true;}
async function memory(action,data={}){return (await api('memory',{action,data})).memory;}
function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
async function loadCloud(){
 const owner=user?.id;
 try{
  const next=await memory('list');if(user?.id!==owner)return;
  if(!next||!Array.isArray(next.devices)||!Array.isArray(next.incidents))throw Error('invalid response');
  cloud=next;detail=null;$('cloud-detail').hidden=true;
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
function renderDetail(){const p=$('cloud-peaks');p.replaceChildren();peaks().forEach((v,i)=>{const box=document.createElement('div'),label=document.createElement('span'),value=document.createElement('strong');label.textContent=metrics[i].toUpperCase();value.textContent=v===null?'—':v+'%';box.append(label,value);p.append(box);});$('cloud-report').textContent=reportText();showSample();}
$('cloud-read').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-incidents').value;if(!id)return;detail=await memory('read',{id});$('cloud-detail').hidden=false;$('cloud-slider').max=String(Math.max(0,detail.samples.length-1));$('cloud-slider').value='0';renderDetail();}));
$('cloud-slider').addEventListener('input',showSample);
$('cloud-incidents').addEventListener('change',()=>{detail=null;$('cloud-detail').hidden=true;$('cloud-sample').textContent='';$('cloud-report').textContent='';});
$('cloud-delete').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-incidents').value;if(!id||!confirm(t('حذف الحادثة وقراءاتها وتقريرها من السحابة؟','Delete this cloud incident, readings and report?')))return;const r=await memory('delete',{id});if(!r.ok)throw Error('missing incident');if(await loadCloud())cloudMessage('تم حذف الحادثة.','Incident deleted.');}));
$('cloud-download').addEventListener('click',()=>{if(!user||!detail?.report)return;const blob=new Blob(['\ufeff'+reportText()],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='BBA-cloud-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});

 for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',()=>{render();renderLists();});
 render();
})();
