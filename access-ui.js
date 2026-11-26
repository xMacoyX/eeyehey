import {destinationTopic,lessonDestination} from './payment-flow.js';
import {premiumTopics} from './topics.js';
const storageKey='ee-selected-lesson';
export function rememberLesson(next){
 const destination=lessonDestination(next,location.origin);if(!destination)return;
 const value=JSON.stringify({next:destination,expires:Date.now()+86400000});
 // Per-tab storage keeps concurrent checkout journeys independent. Shared storage
 // restores context when an email confirmation opens a new tab.
 try{sessionStorage.setItem(storageKey,value);}catch{}
 try{localStorage.setItem(storageKey,value);}catch{}
}
export function recalledLesson({shared=false}={}){
 try{const stored=JSON.parse((shared?localStorage:sessionStorage).getItem(storageKey));return stored?.expires>Date.now()?lessonDestination(stored.next,location.origin):null;}catch{return null;}
}
export function forgetLesson(){try{sessionStorage.removeItem(storageKey);localStorage.removeItem(storageKey);}catch{}}
let dialog,opener,selected,busy=false;
const peso=amount=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0}).format(amount/100);
function ensureDialog(){
 if(dialog)return;
 dialog=document.createElement('dialog');dialog.className='access-dialog';dialog.setAttribute('aria-labelledby','access-title');
 dialog.innerHTML=`<div class="access-dialog-heading"><button class="access-close" aria-label="Close premium access offer">×</button></div><h2 id="access-title"></h2><p class="access-price"><strong>₱199</strong><span>365 days</span></p><ul class="access-includes"></ul><p class="access-status" role="status" aria-live="polite"></p><a class="access-primary" href="./account.html">Create account & unlock</a><p class="access-signin" hidden><a href="./account.html">Sign in</a></p><a class="access-free" href="./explorer.html?topic=substations">Explore Substations — free ↗</a><p class="access-note">Manual renewal. No automatic charges.</p>`;
 dialog.querySelector('.access-includes').replaceChildren(...premiumTopics().map(t=>{const li=document.createElement('li');li.textContent=t.name;return li;}));
 document.body.append(dialog);
 dialog.querySelector('.access-close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>opener?.focus());
}
async function showOffer(link,next){
 if(busy)return;busy=true;link.setAttribute('aria-busy','true');
 let session,offered=null;
 // Check access before showing a paywall to an existing premium member.
 try{const r=await fetch('/api/session',{signal:AbortSignal.timeout(8000)});if(r.ok)session=await r.json();}catch{}
 link.removeAttribute('aria-busy');
 if(session?.user?.premium){busy=false;location.assign(next);return;}
 ensureDialog();selected=next;opener=link.getClientRects().length?link:(link.closest('details')?.querySelector('summary')??document.activeElement);rememberLesson(next);
 dialog.querySelector('h2').textContent=session?.user?'Get access to all topics':'Join to get access to all topics';
 const message=dialog.querySelector('.access-status'),primary=dialog.querySelector('.access-primary'),signin=dialog.querySelector('.access-signin');
 message.textContent='Loading checkout details…';dialog.querySelector('.access-price strong').textContent='…';if(session?.user)primary.setAttribute('aria-disabled','true');else primary.removeAttribute('aria-disabled');primary.textContent=session?.user?'Continue to payment':'Join assembl-EE';
 const account=new URL('/account.html',location.origin);account.searchParams.set('next',next);account.searchParams.set('upgrade','1');
 primary.href=account.pathname+account.search+(session?.user?'':'&signup=1');
 signin.hidden=!!session?.user;signin.querySelector('a').href=account.pathname+account.search;
 primary.onclick=session?.user?async e=>{
  e.preventDefault();if(primary.getAttribute('aria-disabled')==='true')return;
  primary.setAttribute('aria-disabled','true');primary.textContent='Opening checkout…';message.textContent='';
  try{
   rememberLesson(selected);
   const r=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({next:selected})});const data=await r.json();
   if(!r.ok)throw Error(data.error||'Could not open checkout. Please try again.');
   // A reused pending checkout keeps the term and amount it was created with; disclose any difference before continuing.
   const lifetime=data.product_type==='lifetime',earlierPrice=!data.premium&&Number.isSafeInteger(data.amount)&&data.amount!==offered;
   if(lifetime||earlierPrice){message.textContent=lifetime?`Your existing pending checkout retains lifetime access at ${new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(data.amount/100)}.`:`Your existing pending checkout keeps its original price of ${peso(data.amount)} for 365 days.`;primary.textContent=lifetime?'Continue existing lifetime checkout':`Continue existing ${peso(data.amount)} checkout`;primary.removeAttribute('aria-disabled');primary.onclick=event=>{event.preventDefault();location.assign(data.checkout_url);};return;}location.assign(data.premium?selected:data.checkout_url);
  }catch(error){message.textContent=error.message;primary.removeAttribute('aria-disabled');primary.textContent='Try checkout again';}
 }:null;
 dialog.showModal();busy=false;
 try{
  const r=await fetch('/api/product');if(!r.ok)throw Error('Could not load checkout details.');const product=await r.json();offered=product.amount;
  dialog.querySelector('.access-price strong').textContent=peso(product.amount);
  if(!product.configured)message.textContent='Checkout is temporarily unavailable. You can still explore Substations.';
  else {primary.removeAttribute('aria-disabled');message.textContent=product.payment_mode==='test'?'Test checkout · No real payment will be collected.':'';}
 }catch{message.textContent='Could not load checkout details. Close this offer and try again.';}
}
// Preserve native routes for opening new tabs, JavaScript failure, and direct links.
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[href]');if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target==='_blank')return;
 const next=lessonDestination(link.href,location.origin),topic=destinationTopic(next,location.origin);
 if(topic?.access!=='premium')return;
 event.preventDefault();
 const library=link.closest('dialog');if(library?.open)library.close();
 showOffer(link,next);
});
