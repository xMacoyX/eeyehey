// Shared movable controls: same pointer, keyboard, collapse and reset behavior in every lesson.
export function bindControlPanel({panel,body,handle,collapse,home,viewer}){
 panel.classList.add('ee-panel');body.classList.add('ee-panel-body');handle.parentElement.classList.add('ee-panel-header');
 let x=0,y=0,placed=false,drag=null;
 function clamp(){
  const w=viewer.clientWidth,h=viewer.clientHeight;
  if(!placed){x=w-panel.offsetWidth-16;y=innerWidth<=1000?h-panel.offsetHeight-32:76;}
  x=Math.max(12,Math.min(x,w-panel.offsetWidth-12));y=Math.max(12,Math.min(y,h-panel.offsetHeight-32));
  panel.style.right='auto';panel.style.bottom='auto';panel.style.left=`${x}px`;panel.style.top=`${y}px`;
 }
 function setCollapsed(value){body.hidden=value;panel.classList.toggle('is-collapsed',value);collapse.textContent=value?'+':'−';collapse.setAttribute('aria-expanded',String(!value));collapse.setAttribute('aria-label',value?'Expand controls':'Collapse controls');clamp();}
 collapse.onclick=()=>setCollapsed(!body.hidden);home.onclick=()=>{placed=false;clamp();};
 handle.onpointerdown=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:x,top:y};handle.setPointerCapture(e.pointerId);handle.classList.add('dragging');e.preventDefault();};
 handle.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;x=drag.left+e.clientX-drag.x;y=drag.top+e.clientY-drag.y;placed=true;clamp();};
 const end=()=>{drag=null;handle.classList.remove('dragging');};handle.onpointerup=end;handle.onpointercancel=end;handle.onlostpointercapture=end;
 handle.onkeydown=e=>{const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];if(delta){e.preventDefault();x+=delta[0];y+=delta[1];placed=true;clamp();}};
 for(const name of ['pointerdown','pointermove','pointerup','wheel','keydown'])panel.addEventListener(name,e=>e.stopPropagation());
 const observer=new ResizeObserver(clamp);observer.observe(viewer);observer.observe(panel);
 window.addEventListener('pagehide',e=>{if(!e.persisted)observer.disconnect();});
 setCollapsed(false);
 return {clamp,setCollapsed,reveal(){setCollapsed(false);body.scrollTop=0;}};
}
