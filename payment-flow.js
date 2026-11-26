import {resolveTopic} from './topics.js';

// Navigation is context only. Payment and access always come from the backend.
export function lessonDestination(value,origin){
 if(typeof value!=='string'||!value||value.length>1000)return null;
 try{
  const url=new URL(value,origin);
  if(url.origin!==new URL(origin).origin||!['/explorer.html','/wind.html','/motors.html','/turbine.html'].includes(url.pathname)||url.searchParams.getAll('topic').length>1)return null;
  const topic=resolveTopic(url.href);
  if(!topic?.available)return null;
  const canonical=new URL(topic.href,origin);
  canonical.hash=url.hash;
  return canonical.pathname+canonical.search+canonical.hash;
 }catch{return null;}
}
export function destinationTopic(value,origin){const next=lessonDestination(value,origin);return next?resolveTopic(new URL(next,origin).href):null;}
// Portable signup context is navigation only, never an access decision.
export function signupLessonDestination(value,origin){
 const next=lessonDestination(value,origin);if(!next||destinationTopic(next,origin)?.access!=='premium')return null;
 const input=new URL(value,origin);if(input.username||input.password)return null;
 const url=new URL(next,origin);
 // Keep equipment anchors, discarding arbitrary fragments such as auth tokens.
 if(url.hash&&!/^#[a-z][a-z0-9-]{0,63}$/.test(url.hash))url.hash='';
 return url.pathname+url.search+url.hash;
}
export function checkoutReturnUrl(origin,next,state,orderId){
 const url=new URL('/account.html',origin);url.searchParams.set('payment',state);if(orderId)url.searchParams.set('order',orderId);
 const destination=lessonDestination(next,origin);if(destination)url.searchParams.set('next',destination);
 return url.href;
}
