import {destinationTopic,lessonDestination,signupLessonDestination} from './payment-flow.js';
import {rememberLesson,recalledLesson,forgetLesson} from './access-ui.js';
import {premiumTopics} from './topics.js';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
let signup=params.get('signup')==='1',user=null,product=null,pollTimer=null,returnTimer=null,confirmationPending=false,reviewedCheckout=null;
const verification={token_hash:params.get('token_hash'),type:params.get('type')};
if(verification.token_hash){params.delete('token_hash');params.delete('type');history.replaceState(null,'',`${location.pathname}${params.size?'?'+params:''}`);}
const paymentState=params.get('payment'),paymentOrder=params.get('order');
let paymentConfirmed=false;
function accessDescription(member){if(member.role==='admin')return 'Administrator access is active';if(member.access_type==='annual'&&member.access_active===false)return 'Premium access has been revoked. Contact support for help.';if(member.access_type==='annual')return `${member.premium?'Access active until':'Access expired on'} ${new Date(member.expires_at).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})} (Asia/Manila)`;return member.premium?'Lifetime access is active':'Your account is ready';}
const requestedLesson=lessonDestination(params.get('next'),location.origin);
let next=lessonDestination((paymentState?recalledLesson():null)||requestedLesson||(verification.type==='signup'?recalledLesson({shared:true}):null),location.origin)||'/#topics';
let topic=destinationTopic(next,location.origin),upgradeIntent=topic?.access==='premium';
if(upgradeIntent)rememberLesson(next);
function status(message='',error=false){$('status').textContent=message;$('status').dataset.error=String(error);}
async function api(path,body){
 let response;try{response=await fetch(`/api/${path}`,{credentials:'same-origin',...(body!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});}catch{throw Error('Could not connect. Check your connection and try again.');}
 const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed. Try again.');return data;
}
async function action(button,fn){button.disabled=true;try{await fn();}catch(e){status(e.message,true);}finally{button.disabled=false;}}
function checkoutNote(text=''){$('checkout-note').textContent=text;$('checkout-note').hidden=!text;}
function money(amount){return new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0}).format(amount/100);}
function authMode(){
 $('auth-title').textContent=signup?'Create your account':'Sign in';$('auth-submit').textContent=signup?(upgradeIntent?'Create account to continue':'Create account'):'Sign in';

 $('toggle-auth').textContent=signup?'Sign in':'Create an account';$('password').autocomplete=signup?'new-password':'current-password';
}
function context(){
 const generalOffer=(!user||!user.premium)&&verification.type!=='recovery';
 $('offer-summary').hidden=(!upgradeIntent&&!generalOffer)||paymentState==='processing'||verification.type==='recovery';
 $('offer-includes').replaceChildren(...premiumTopics().map(t=>{const li=document.createElement('li');li.textContent=t.name;return li;}));
 if(upgradeIntent){$('context-title').textContent='Get access to all topics';$('context-description').textContent='All premium lessons, one purchase.';document.title='Get access to all topics — assembl-EE';}
 else {$('context-title').textContent='Your account';$('context-description').textContent=generalOffer?'Explore Substations for free, or choose 365-day access to every premium lesson.':'';}
 if(paymentState==='processing'){$('context-title').textContent='Your account';$('context-description').textContent='';}
}
function restoreSignupLesson(value){
 if(requestedLesson||paymentState||(verification.type!=='signup'&&!confirmationPending))return;
 const destination=signupLessonDestination(value,location.origin);if(!destination)return;
 next=destination;topic=destinationTopic(next,location.origin);upgradeIntent=true;rememberLesson(next);context();
}
async function load(){
 const session=await api('session');if(user?.id!==session.user?.id)reviewedCheckout=null;user=session.user;
 context();
 const processing=paymentState==='processing'&&verification.type!=='recovery';
 $('verify-panel').hidden=true;$('auth-panel').hidden=!!user;$('member-panel').hidden=!user||processing;$('payment-panel').hidden=!user||!processing;$('admin-panel').hidden=!user||processing||user.role!=='admin';
 if(!user){authMode();status(confirmationPending?'Confirm your email, then sign in.':processing?'Sign in to check your payment and open your lesson.':'');return;}
 $('user-email').textContent=user.email;$('access-state').textContent=accessDescription(user);
 $('continue-link').href=user.premium&&upgradeIntent?next:'./#topics';$('continue-link').textContent=user.premium&&upgradeIntent?`Open ${topic.name} ↗`:'Browse the topic library ↗';
 $('continue-link').hidden=upgradeIntent&&!user.premium;

 $('upgrade-panel').hidden=user.role==='admin'||(user.premium&&user.access_type!=='annual')||verification.type==='recovery';$('checkout-button').disabled=!product?.configured;
 if(user.access_type==='annual'){$('upgrade-title').textContent=user.premium?'Renew for another 365 days':'Renew your access';$('upgrade-description').textContent='Add 365 days to your remaining access. Manual renewal; no automatic charges.';}else if(upgradeIntent)$('upgrade-title').textContent='Unlock all topics';
 if(product?.payment_mode==='test')checkoutNote('Test checkout · No real payment will be collected.');
 if(processing){
  paymentConfirmed=false;
  if(paymentOrder){try{const result=await api(`orders?id=${encodeURIComponent(paymentOrder)}`);paymentConfirmed=user.premium&&result.orders.some(order=>order.id===paymentOrder&&order.status==='paid');}catch{}}
  else paymentConfirmed=user.premium&&user.access_type!=='annual'; // Legacy lifetime return URLs predate order IDs.
  status();$('payment-title').textContent=paymentConfirmed?'Payment confirmed':'Confirming your payment';
  $('payment-description').textContent=paymentConfirmed?(topic?`${topic.name} is ready. Opening your lesson…`:'Access confirmed. Opening the library…'):'Waiting for PayMongo’s confirmation. Check again or return to your account later.';
  $('payment-continue').hidden=!paymentConfirmed;$('payment-continue').href=next;$('payment-refresh').hidden=paymentConfirmed;
  if(paymentConfirmed&&!returnTimer){forgetLesson();clearTimeout(pollTimer);returnTimer=setTimeout(()=>location.replace(next),1600);}
 }else if(paymentState==='cancelled')status(user.premium?`Payment was cancelled. ${accessDescription(user)}.`:'Payment wasn’t completed. Resume checkout below.');
 else status();
 if(upgradeIntent&&!user.premium&&!product?.configured)status('Checkout is temporarily unavailable. Try again later.');
 if(processing?paymentConfirmed:user.premium)clearTimeout(pollTimer);
 if(!processing)await loadOrders();
}
async function loadOrders(){
 try{
 const {orders}=await api('orders');$('orders').replaceChildren();
 for(const o of orders){const li=document.createElement('li');li.textContent=`${money(o.amount)} · ${o.status==='paid'?'Paid':o.status==='pending'||o.status==='creating'?'Awaiting confirmation':o.status} · ${new Date(o.created_at).toLocaleDateString()} · ${o.product_type==='annual'?'365 days':'Lifetime'}`;$('orders').append(li);}
 if(!orders.length){const li=document.createElement('li');li.textContent='No payments yet.';$('orders').append(li);}

 }catch{$('orders').replaceChildren();const li=document.createElement('li');li.textContent='Payment history is temporarily unavailable.';$('orders').append(li);}
}
function poll(){
 clearTimeout(pollTimer);let attempts=0;
 const tick=async()=>{if(paymentConfirmed||attempts++>=12)return;try{await load();}catch(e){status(e.message,true);}if(!paymentConfirmed)pollTimer=setTimeout(tick,5000);};
 if(paymentState==='processing')pollTimer=setTimeout(tick,5000);
}
$('auth-form').onsubmit=e=>{e.preventDefault();action($('auth-submit'),async()=>{
 const destination=signup?signupLessonDestination(next,location.origin):null;
 const data=await api(signup?'auth/signup':'auth/login',{email:$('email').value,password:$('password').value,...(destination?{next:destination}:{})});$('password').value='';
 if(data.confirmation_required){confirmationPending=true;signup=false;authMode();status('Confirm your email, then sign in.');}
 else{restoreSignupLesson(data.lesson_next);confirmationPending=false;await load();if(user?.premium&&upgradeIntent&&paymentState!=='processing')location.replace(next);else poll();}
});};
$('toggle-auth').onclick=()=>{signup=!signup;authMode();status();};
$('recover-button').onclick=()=>action($('recover-button'),async()=>{if(!$('email').reportValidity())return;await api('auth/recover',{email:$('email').value});status('If an account exists for this email, you’ll receive a password reset link.');});
$('logout-button').onclick=()=>action($('logout-button'),async()=>{await api('auth/logout',{});reviewedCheckout=null;forgetLesson();clearTimeout(pollTimer);await load();});
$('checkout-button').onclick=()=>action($('checkout-button'),async()=>{if(reviewedCheckout){location.assign(reviewedCheckout);return;}rememberLesson(next);status('Opening checkout…');const result=await api('checkout',{next});if(result.premium){location.replace(next);return;}
 // A reused pending checkout keeps the term and amount it was created with; disclose any difference before continuing.
 const lifetime=result.product_type==='lifetime',earlierPrice=Number.isSafeInteger(result.amount)&&result.amount!==product?.amount;
 if(lifetime||earlierPrice){reviewedCheckout=result.checkout_url;$('checkout-button').textContent=`Continue ${money(result.amount)} ${lifetime?'lifetime':'365-day'} checkout`;status(lifetime?'Your existing pending checkout retains lifetime access at its original price. Continue when ready.':`Your existing pending checkout keeps its original price of ${money(result.amount)} for 365 days. Continue when ready.`);return;}
 location.assign(result.checkout_url);});
$('refresh-button').onclick=()=>action($('refresh-button'),load);
$('payment-refresh').onclick=()=>action($('payment-refresh'),async()=>{await load();poll();});
$('password-form').onsubmit=e=>{e.preventDefault();action(e.submitter,async()=>{await api('auth/password',{password:$('new-password').value});$('new-password').value='';status('Your password has been updated.');});};
$('verify-button').onclick=()=>action($('verify-button'),async()=>{
 let result;try{result=await api('auth/verify',verification);}catch(error){
  if(verification.type!=='signup')throw error;
  $('verify-panel').hidden=true;$('auth-panel').hidden=false;signup=false;authMode();
  status('This confirmation link could not be used. Sign in if you already confirmed your email, or open your latest confirmation email.',true);$('email').focus();return;
 }
 restoreSignupLesson(result.lesson_next);await load();
 if(verification.type==='recovery'){$('password-form').closest('details').open=true;$('new-password').focus();status('Set a new password below.');}else if(user?.premium&&upgradeIntent)location.replace(next);
});
$('admin-load').onclick=()=>action($('admin-load'),async()=>{const [users,payments]=await Promise.all([api('admin/users'),api('admin/orders')]);$('admin-results').replaceChildren();for(const [label,rows]of [['Users',users.users],['Recent payments',payments.orders]]){const heading=document.createElement('h3');heading.textContent=label;$('admin-results').append(heading);for(const row of rows){const p=document.createElement('p');p.textContent=label==='Users'?`${row.email} · ${row.id} · ${row.role} · ${(()=>{const e=Array.isArray(row.entitlements)?row.entitlements[0]:row.entitlements;return e?.active&&(e.product_type!=='annual'||Date.parse(e.expires_at)>Date.now())?'Premium':'Free';})()}`:`${row.id} · ${money(row.amount)} · ${row.status}`;$('admin-results').append(p);}}});
$('access-form').onsubmit=e=>{e.preventDefault();action(e.submitter,async()=>{await api('admin/access',{user_id:$('access-user').value.trim(),active:$('access-active').value==='true',reason:$('access-reason').value});status('Access updated and recorded in the audit log.');});};
context();authMode();$('offer-price').textContent='…';
const productTask=(async()=>{
 try{product=await api('product');$('offer-price').textContent=money(product.amount);$('checkout-button').textContent=`${user?.access_type==='annual'?'Renew':'Pay'} ${money(product.amount)} for 365 days`;$('checkout-button').disabled=!product.configured;if(product.payment_mode==='test')checkoutNote('Test checkout · No real payment will be collected.');}
 catch{$('offer-price').textContent='Unavailable';$('checkout-button').disabled=true;checkoutNote('Checkout details are temporarily unavailable. Please try again later.');}
})();
try{
 if(verification.token_hash){$('verify-panel').hidden=false;$('verify-description').textContent=verification.type==='recovery'?'Confirm this password reset request to choose a new password.':'Confirm your email to continue to your account.';$('verify-button').textContent=verification.type==='recovery'?'Continue password reset':'Confirm email';status();}
 else{await load();poll();}
}catch(e){$('auth-panel').hidden=false;status(e.message,true);}
await productTask;
