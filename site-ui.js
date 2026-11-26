import {TOPICS,topicIcon,topicHref,resolveTopic} from './topics.js';

// One catalogue powers the landing page and every lesson's topic switcher.
const current=resolveTopic(location.href),header=document.querySelector('.site-header');
const aside=document.querySelector('.lesson-page aside');
if(aside){
const dialog=document.createElement('dialog');
dialog.className='topic-library';dialog.setAttribute('aria-labelledby','library-title');
dialog.innerHTML=`<div class="library-heading"><div><h2 id="library-title">Change topic</h2></div><button class="library-close" aria-label="Close topic library">×</button></div><label class="library-search-label" for="library-search">Find a topic</label><input id="library-search" type="search" placeholder="Search topics, equipment or concepts" autocomplete="off"><p class="library-count visually-hidden" aria-live="polite"></p><div class="library-results"></div><p class="library-empty" hidden>No matching topics. Try another term.</p>`;
const developerLink=document.createElement('a');developerLink.href='./about.html';developerLink.className='developer-link';developerLink.textContent='About the developer ↗';dialog.append(developerLink);
document.body.append(dialog);
const search=dialog.querySelector('input'),results=dialog.querySelector('.library-results');
function renderLibrary(){
 const query=search.value.trim().toLowerCase();
 const matches=TOPICS.filter(t=>`${t.name} ${t.tag??''} ${t.description}`.toLowerCase().includes(query));
 results.replaceChildren();
 for(const available of [true,false]){
  const topics=matches.filter(t=>Boolean(t.available)===available);if(!topics.length)continue;
  const section=document.createElement('section'),label=document.createElement('h3');label.textContent=available?'Topics':'Coming next';section.append(label);
  for(const t of topics){
   const item=document.createElement(available?'a':'article');item.className='library-topic';
   if(available){item.href=topicHref(t);if(t.id===current?.id)item.setAttribute('aria-current','page');}
   const icon=document.createElement('span');icon.className='library-icon';icon.innerHTML=topicIcon(t.icon);
   const content=document.createElement('div'),name=document.createElement('strong'),description=document.createElement('p');name.textContent=t.name;description.textContent=t.available?`${t.access==='free'?'Free':'Premium'} · ${t.description}`:t.description;content.append(name,description);item.append(icon,content);
   if(available){const arrow=document.createElement('span');arrow.className='library-arrow';arrow.textContent='↗';item.append(arrow);}
   section.append(item);
  }results.append(section);
 }
 dialog.querySelector('.library-count').textContent=`${matches.length} ${matches.length===1?'topic':'topics'}`;
 dialog.querySelector('.library-empty').hidden=matches.length>0;
}
let opener=null;
function openLibrary(event){opener=event.currentTarget;search.value='';renderLibrary();dialog.showModal();search.focus();}
dialog.querySelector('.library-close').onclick=()=>dialog.close();
dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();dialog.close();}});
dialog.addEventListener('click',event=>{if(event.target===dialog){const b=dialog.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();}});
dialog.addEventListener('close',()=>opener?.focus());search.addEventListener('input',renderLibrary);
function switcher(){const button=document.createElement('button');button.className='topic-switcher';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-label',`Change topic: ${current?.name??'Topic library'}`);button.innerHTML=`${topicIcon(current?.icon??'circuit')}<span><strong></strong></span><span class="switcher-chevron" aria-hidden="true">⌄</span>`;button.querySelector('strong').textContent=current?.name??'Topic library';button.onclick=openLibrary;return button;}
const nav=header.querySelector('.site-nav');
if(aside){
 nav?.remove();
 const section=document.createElement('section');section.className='workspace-topics';section.setAttribute('aria-label','Current learning topic');section.append(switcher());aside.prepend(section);
 const mobile=document.createElement('div');mobile.className='mobile-topics';mobile.append(switcher());header.after(mobile);
 const crumb=document.createElement('div');crumb.className='workspace-breadcrumb';crumb.setAttribute('role','group');crumb.setAttribute('aria-label','Current workspace');
 const name=document.createElement('strong');crumb.append(name);header.append(crumb);
 const source=document.querySelector('#model-title')||aside.querySelector('h1');
 if(source){const sync=()=>name.textContent=source.textContent;sync();new MutationObserver(sync).observe(source,{subtree:true,childList:true,characterData:true});}
}
}

// Accounts remain a normal link, including when the backend is unavailable.
if(header&&!header.querySelector('[data-auth-nav]')){const account=document.createElement('a');account.href='./account.html';account.className='account-nav';account.textContent='Account';account.style.marginLeft='auto';header.append(account);}

// Premium offers appear only after a premium lesson is selected.
import './access-ui.js';
