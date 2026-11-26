// Vercel's plain-HTML integration. Local previews never load the collector.
(()=>{
 if(location.protocol!=='https:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname))return;
 const pages=new Set(['/','/index','/index.html','/account','/account.html','/about','/about.html','/explorer','/explorer.html','/wind','/wind.html','/motors','/motors.html','/turbine','/turbine.html']);
 window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};
 window.va('beforeSend',event=>{
  if(event.type!=='pageview')return null;
  try{
   const url=new URL(event.url),path=url.pathname.replace(/\/$/,'')||'/';
   if(url.origin!==location.origin||!pages.has(path))return null;
   const topic=url.searchParams.get('topic');
   url.search='';url.hash='';
   // These catalogue identifiers are public; all other parameters are discarded.
   if(['/explorer','/explorer.html'].includes(path)&&['substations','solar-power-plant','renewable-energy'].includes(topic))url.searchParams.set('topic',topic==='renewable-energy'?'solar-power-plant':topic);
   return {...event,url:url.href};
  }catch{return null;}
 });
 const script=document.createElement('script');
 script.src='/_vercel/insights/script.js';script.defer=true;script.referrerPolicy='no-referrer';
 document.head.appendChild(script);
})();
