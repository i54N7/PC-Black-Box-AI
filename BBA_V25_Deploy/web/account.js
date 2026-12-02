/* BBA V22 account UI — no access/refresh token in JS storage. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const dialog=$('bba-account'), status=$('bba-account-status'), email=$('bba-account-email'), password=$('bba-account-password'), code=$('bba-account-code');
let user=null,busy=false,mode='login',recovery=false,cloud=null,detail=null;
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
function render(){
 for(const [id,v] of Object.entries(labels))$(id).textContent=t(...v);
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
 else if(e.code==='not_configured')message('خدمة الحسابات غير مهيأة.','Account service not configured.');
 else message('تعذر إكمال العملية. تحقق من البيانات أو حاول لاحقًا.','Unable to complete. Check your details or try later.');
 }finally{password.value='';busy=false;render();}}
function choose(next){if(busy)return;mode=next;password.value='';code.value='';status.textContent='';render();}
 $('bba-account-open').addEventListener('click',()=>{
 const settings=$('settings-dialog');if(settings.open)settings.close();dialog.showModal();render();
 if(!user)run(async()=>{try{const r=await api('me');user=r.user;mode='login';await loadCloud();}catch(e){if(e.code!=='sign_in'&&e.code!=='auth_failed')throw e;}});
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
 else if(mode==='password'){await api('password',{password:secret});mode='login';recovery=false;message('تم تحديث كلمة المرور.','Password updated.');await loadCloud();}
 }));
 $('bba-account-logout').addEventListener('click',()=>run(async()=>{await api('logout');user=null;clearCloud();recovery=false;mode='login';email.value='';code.value='';message('تم تسجيل الخروج.','Signed out.');}));

function cloudMessage(a,e){$('cloud-status').textContent=t(a,e);}
function clearCloud(){cloud=null;detail=null;for(const id of ['cloud-devices','cloud-incidents'])$(id).replaceChildren();for(const id of ['cloud-name','cloud-device-name'])$(id).value='';for(const id of ['cloud-sample','cloud-report','cloud-status'])$(id).textContent='';$('cloud-detail').hidden=true;}
async function memory(action,data={}){return (await api('memory',{action,data})).memory;}
function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
async function loadCloud(){
 const owner=user?.id;
 try{
  const next=await memory('list');if(user?.id!==owner)return;
  if(!next||!Array.isArray(next.devices)||!Array.isArray(next.incidents))throw Error('invalid response');
  cloud=next;detail=null;$('cloud-detail').hidden=true;
  $('cloud-name').value=cloud.profile?.display_name||'';$('cloud-lang').value=cloud.preferences?.language||document.documentElement.lang;$('cloud-alerts').checked=cloud.preferences?.alerts_enabled??true;
  const d=$('cloud-devices'),i=$('cloud-incidents');d.replaceChildren();i.replaceChildren();option(d,'',t('بدون جهاز','No device'));option(i,'',t('اختر حادثة','Select an incident'));
  for(const row of cloud.devices)option(d,row.id,row.device_name);
  for(const row of cloud.incidents)option(i,row.id,row.scenario+' · '+new Date(row.created_at).toLocaleString());
  cloudMessage('تم تحديث الذاكرة السحابية.','Cloud memory refreshed.');
 }catch(e){clearCloud();cloudMessage('تعذر تحميل الذاكرة السحابية. تحقق من إعداد قاعدة البيانات والجلسة.','Cloud memory unavailable. Check database setup and session.');}
}
function cloudRun(fn){return run(async()=>{if(!user||mode==='password')return;try{await fn();}catch(e){cloudMessage('لم تكتمل العملية. تحقق من الاتصال والصلاحيات وحدود التخزين.','Operation failed. Check connection, permissions and storage limits.');}});}
$('bba-account-back').addEventListener('click',()=>choose('login'));
$('bba-account-resend').addEventListener('click',()=>run(async()=>{await api('resend',{email:email.value.trim()});message('راجع البريد ومجلد Spam.','Check email and spam folder.');}));
$('cloud-refresh').addEventListener('click',()=>cloudRun(loadCloud));
$('cloud-settings-save').addEventListener('click',()=>cloudRun(async()=>{await memory('settings',{name:$('cloud-name').value.trim(),language:$('cloud-lang').value,alerts:$('cloud-alerts').checked});await loadCloud();}));
$('cloud-devices').addEventListener('change',()=>{const d=cloud?.devices.find(r=>r.id===$('cloud-devices').value);$('cloud-device-name').value=d?.device_name||'';$('cloud-device-type').value=d?.device_type||'desktop';});
$('cloud-device-add').addEventListener('click',()=>cloudRun(async()=>{await memory('device_add',{name:$('cloud-device-name').value.trim(),type:$('cloud-device-type').value});await loadCloud();}));
$('cloud-device-edit').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-devices').value;if(!id)return;await memory('device_update',{id,name:$('cloud-device-name').value.trim(),type:$('cloud-device-type').value});await loadCloud();}));
$('cloud-device-delete').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-devices').value;if(!id||!confirm(t('حذف الجهاز المحدد؟ لا يمكن حذف جهاز مرتبط بحادثة.','Delete selected device? Linked devices cannot be deleted.')))return;await memory('device_delete',{id});await loadCloud();}));
$('cloud-save').addEventListener('click',()=>cloudRun(async()=>{
 const x=typeof selectedIncident==='function'?selectedIncident():null;
 if(!x){cloudMessage('اختر حادثة من الصندوق الأسود أولاً.','Select a local Black Box incident first.');return;}
 if(!confirm(t('حفظ الحادثة المختارة وقراءات المحاكاة في حسابك السحابي؟','Save the selected incident and simulated readings to your cloud account?')))return;
 const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.id)?x.id:crypto.randomUUID();
 const samples=x.samples.map(s=>({recorded_at:new Date(s.ts).toISOString(),cpu:s.values[0],ram:s.values[1],gpu:s.values[2]}));
 await memory('save',{id,scenario:x.type==='missing'?'unknown':x.type,device_id:$('cloud-devices').value||null,language:document.documentElement.lang,samples});
 await loadCloud();cloudMessage('تم حفظ الحادثة والقراءات والتقرير.','Incident, samples and report saved.');
}));
function showSample(){const s=detail?.samples?.[Number($('cloud-slider').value)];$('cloud-sample').textContent=s?new Date(s.recorded_at).toLocaleString()+'\nCPU: '+(s.cpu??'—')+'%  RAM: '+(s.ram??'—')+'%  GPU: '+(s.gpu??'—')+'%':'';}
$('cloud-read').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-incidents').value;if(!id)return;detail=await memory('read',{id});$('cloud-detail').hidden=false;$('cloud-slider').max=String(Math.max(0,detail.samples.length-1));$('cloud-slider').value='0';$('cloud-report').textContent=detail.report?.content||'';showSample();}));
$('cloud-slider').addEventListener('input',showSample);
$('cloud-incidents').addEventListener('change',()=>{detail=null;$('cloud-detail').hidden=true;$('cloud-sample').textContent='';$('cloud-report').textContent='';});
$('cloud-delete').addEventListener('click',()=>cloudRun(async()=>{const id=$('cloud-incidents').value;if(!id||!confirm(t('حذف الحادثة وقراءاتها وتقريرها من السحابة؟','Delete this cloud incident, readings and report?')))return;await memory('delete',{id});await loadCloud();}));
$('cloud-download').addEventListener('click',()=>{if(!user||!detail?.report)return;const blob=new Blob(['\ufeff'+detail.report.content],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='BBA-cloud-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});

 for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',render);
 render();
})();
