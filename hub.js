import {TOPIC_CONTENT} from './topic-content.js';
import {TOPICS,topicHref,topicIcon} from './topics.js';
const $=id=>document.getElementById(id),search=$('topic-search'),menu=$('header-topics');
const lock='<span class="directory-lock" aria-label="Premium topic"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2"/><path d="M5 7V5a3 3 0 016 0v2"/></svg></span>';
const available=TOPICS.filter(t=>t.available),upcoming=TOPICS.filter(t=>!t.available);
$('topic-directory-links').replaceChildren();
for(const t of available){
 const a=document.createElement('a');a.type='button';a.className='directory-topic';a.dataset.previewTopic=t.id;a.setAttribute('aria-pressed',String(t.access==='free'));a.setAttribute('aria-controls','substation-content');
 if(t.access==='free')a.setAttribute('aria-current','page');
 a.href=topicHref(t);a.removeAttribute('aria-disabled');a.innerHTML=`${topicIcon(t.icon)}<div><strong>${t.name}</strong><small>Free–Premium</small></div>`;
 $('topic-directory-links').append(a);
}
$('header-topic-menu').replaceChildren(...available.map(t=>{const a=document.createElement('button');a.type='button';a.dataset.previewTopic=t.id;a.innerHTML=`${t.name}<small>Free–Premium</small>`;return a;}));
for(const t of upcoming){const row=document.createElement('div');row.className='upcoming-topic';row.innerHTML=`<strong>${t.name}</strong>`;$('upcoming-list').append(row);}


const equipment=[...document.querySelectorAll('.equipment-lesson')].map(a=>({name:a.querySelector('h3').textContent,description:a.querySelector('p').textContent,href:a.getAttribute('href'),tag:a.querySelector('.equipment-tag').textContent}));
const freeContent={title:'Substations',description:$('topic-description').textContent,action:'Explore the substation',items:equipment};
let selectedTopic=available[0],disposePreview,previewGeneration=0;
const previewModule=import('./topic-previews.js');
function selectTopic(id,{scroll=false,focus=false}={}){
 const topic=available.find(t=>t.id===id);if(!topic)return;
 selectedTopic=topic;const content=topic.id==='substations'?freeContent:(TOPIC_CONTENT[id]??freeContent);
 search.value='';renderSearch();menu.open=false;
 $('substation-title').textContent=content.title;$('topic-description').textContent=content.description;

 const badge=document.querySelector('.free-badge');badge.classList.toggle('premium-badge',topic.access!=='free');badge.textContent=topic.access==='free'?'Free':'Premium';
 $('topic-open').href=topicHref(topic);$('topic-open').innerHTML=`${content.action} <span aria-hidden="true">→</span>`;

 $('equipment-library').replaceChildren();
 for(const item of content.items){const a=document.createElement('a');a.className='equipment-lesson';a.href=item.href??topicHref(topic)+(item.id?'#'+item.id:'');a.innerHTML=`<span class="equipment-tag">${item.tag}</span><div><h3>${item.name}</h3><p>${item.description}</p></div><span class="lesson-arrow" aria-hidden="true">↗</span>`;$('equipment-library').append(a);}
 for(const b of document.querySelectorAll('.directory-topic')){const active=b.dataset.previewTopic===id;b.setAttribute('aria-pressed',String(active));if(active)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');}
 const host=$('substation-preview');host.href=topicHref(topic)+(topic.access==='free'?'#transformer':'');host.setAttribute('aria-label',`Open ${topic.name} lesson`);host.classList.remove('preview-fallback');host.replaceChildren();
 const generation=++previewGeneration;disposePreview?.();disposePreview=null;host.setAttribute('aria-busy','true');
 previewModule.then(async({mountTopicPreview})=>{if(generation!==previewGeneration)return;try{const dispose=await mountTopicPreview(host,id,{interactive:false,fitNarrow:true});if(generation!==previewGeneration)dispose();else disposePreview=dispose;}catch{if(generation===previewGeneration)fallback();}finally{if(generation===previewGeneration)host.removeAttribute('aria-busy');}}).catch(()=>{if(generation===previewGeneration){fallback();host.removeAttribute('aria-busy');}});
 $('substations').classList.toggle('premium-preview',topic.access!=='free');
 const bounds=$('substations').getBoundingClientRect?.();
 if(scroll&&(!bounds||bounds.top<80||bounds.top>window.innerHeight*.65))$('substations').scrollIntoView?.({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
 if(focus)$('substation-title').focus({preventScroll:true});
}
function fallback(){const host=$('substation-preview');host.classList.add('preview-fallback');const p=document.createElement('span');p.textContent=`Open ${selectedTopic.name} to explore ↗`;host.prepend(p);}
// Topic navigation previews public outlines. Only lesson links invoke access checks.
document.addEventListener('click',event=>{const b=event.target.closest?.('[data-preview-topic]');if(!b)return;event.preventDefault();selectTopic(b.dataset.previewTopic,{scroll:true,focus:!!b.closest('#header-topic-menu,#search-list')||window.innerWidth<=850});});
function renderSearch(){
 const query=search.value.trim().toLowerCase();$('substation-content').hidden=!!query;$('search-results').hidden=!query;
 const list=$('search-list');list.replaceChildren();if(!query)return;
 const matches=[...TOPICS.map(t=>({...t,href:topicHref(t),previewId:t.available?t.id:null,kind:t.available?(t.access==='free'?'Free topic':'Premium topic'):'Under development'})),...equipment.map(e=>({...e,kind:'Free · Substations'}))].filter(t=>`${t.name} ${t.description} ${t.kind} ${t.tag??''}`.toLowerCase().includes(query));
 for(const t of matches){const a=document.createElement(t.previewId?'button':t.href?'a':'article');a.className='search-result';if(t.previewId){a.type='button';a.dataset.previewTopic=t.previewId;}else if(t.href)a.href=t.href;a.innerHTML=`${t.icon?topicIcon(t.icon):`<span class="equipment-tag">${t.tag}</span>`}<div><h3>${t.name}</h3><p>${t.description}</p><small>${t.kind}</small></div>${t.href?'<span class="lesson-arrow" aria-hidden="true">↗</span>':''}`;list.append(a);}
 $('search-count').textContent=`${matches.length} ${matches.length===1?'result':'results'}`;$('topics-empty').hidden=matches.length>0;
}
search.addEventListener('input',renderSearch);
$('clear-topic-search').onclick=()=>{search.value='';renderSearch();search.focus();};
document.querySelector('.free-nav').addEventListener('click',()=>selectTopic('substations'));
menu.addEventListener('click',e=>{if(e.target.closest('a,button'))menu.open=false;});
document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();search.focus();}});
selectTopic('substations');
window.addEventListener('pagehide',event=>{if(!event.persisted)disposePreview?.();});
// Account navigation reflects verified server state; API failure leaves normal links.
try{const response=await fetch('/api/session');if(response.ok){const {user}=await response.json();if(user){const nav=document.querySelector('[data-auth-nav]');nav.replaceChildren();const a=document.createElement('a');a.href='./account.html';a.className='join-link';a.textContent='My account';nav.append(a);if(user.premium){for(const badge of document.querySelectorAll('.directory-lock'))badge.remove();for(const a of document.querySelectorAll('.directory-topic:not([aria-current]) small'))a.textContent='Included';}}}}catch{}
