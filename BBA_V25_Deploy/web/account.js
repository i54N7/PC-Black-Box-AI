/* BBA V22 account UI — no access/refresh token in JS storage. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const dialog=$('bba-account'), status=$('bba-account-status'), email=$('bba-account-email'), password=$('bba-account-password'), code=$('bba-account-code');
let user=null,busy=false,mode='login',recovery=false;
const ar=()=>document.documentElement.lang==='ar';
const t=(a,e)=>ar()?a:e;
const labels={
 'bba-account-open':['الحساب','Account'],'bba-account-close':['إغلاق','Close'],
 'bba-account-title':['ذاكرة BBA','BBA System Memory'],'bba-account-email-label':['البريد الإلكتروني','Email'],
 'bba-account-password-label':['كلمة المرور (12 حرف على الأقل)','Password (at least 12 characters)'],
 'bba-account-code-label':['رمز التحقق من البريد','Email verification code'],
 'bba-account-login':['تسجيل الدخول','Sign in'],'bba-account-signup':['إنشاء حساب','Create account'],
 'bba-account-recover':['نسيت كلمة المرور','Forgot password'],'bba-account-logout':['تسجيل الخروج','Sign out'],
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
 if(!user)run(async()=>{try{const r=await api('me');user=r.user;mode='login';}catch(e){if(e.code!=='sign_in'&&e.code!=='auth_failed')throw e;}});
 });
 $('bba-account-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{password.value='';code.value='';});
 $('bba-account-login').addEventListener('click',()=>choose('login'));
 $('bba-account-signup').addEventListener('click',()=>choose('signup'));
 $('bba-account-recover').addEventListener('click',()=>choose('recover'));
 $('bba-account-submit').addEventListener('click',()=>run(async()=>{
 const address=email.value.trim(),secret=password.value,otp=code.value.trim();
 if(mode==='login'){user=(await api('login',{email:address,password:secret})).user;message('تم تسجيل الدخول.','Signed in.');}
 else if(mode==='signup'){await api('signup',{email:address,password:secret});mode='verify';message('إذا كان التسجيل متاحًا، تحقق من رمز البريد.','If signup is available, check your email for a code.');}
 else if(mode==='recover'){await api('recover',{email:address});mode='recovery-code';message('تحقق من بريدك لاستعادة الحساب.','Check your email for recovery.');}
 else if(mode==='verify'||mode==='recovery-code'){recovery=mode==='recovery-code';user=(await api('verify',{email:address,token:otp,type:recovery?'recovery':'email'})).user;mode=recovery?'password':'login';code.value='';message(recovery?'اختر كلمة مرور جديدة.':'تم تأكيد الحساب.',recovery?'Choose a new password.':'Account verified.');}
 else if(mode==='password'){await api('password',{password:secret});mode='login';recovery=false;message('تم تحديث كلمة المرور.','Password updated.');}
 }));
 $('bba-account-logout').addEventListener('click',()=>run(async()=>{await api('logout');user=null;recovery=false;mode='login';email.value='';code.value='';message('تم تسجيل الخروج.','Signed out.');}));
 for(const id of ['language','welcome-language','settings-language'])$(id).addEventListener('click',render);
 render();
})();
