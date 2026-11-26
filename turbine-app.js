import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {bindControlPanel} from './control-panel.js';
import {createTurbineGenerator,TURBINE_PARTS,TURBINE_SYSTEMS} from './turbine-model.js';
import {attachTurbineOperation} from './turbine-operation-panel.js';

const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)'),viewer=$('viewer');
const state={selected:null,equipment:null,inside:false,labels:true,explosion:0,target:0,operate:false,view:'whole'};
const panel=bindControlPanel({panel:$('wind-controls'),body:$('control-body'),handle:$('drag-controls'),collapse:$('collapse-controls'),home:$('controls-home'),viewer});
const buttons=new Map(),labels=new Map(),initialTitle=$('detail-title').textContent,initialDescription=$('detail-description').textContent;
let model,camera,controls,renderer,operation,frame,width=1,height=1,fit;
function navigate(equipment=null,part=null,{historyMode='push'}={}){
 const group=TURBINE_SYSTEMS.find(s=>s.id===equipment),component=TURBINE_PARTS.find(p=>p.id===part&&p.system===group?.id),changed=state.equipment!==(group?.id??null);
 if(state.operate)operation?.showInspection();
 state.equipment=group?.id??null;state.selected=component?.id??null;state.view='whole';
 if(changed){state.inside=false;state.target=state.explosion=0;$('inside').setAttribute('aria-pressed','false');$('explosion').value=0;$('explosion-value').textContent='0%';model?.setExplosion(0);}
 model?.setEquipment(state.equipment);model?.setAppearance(state.selected,state.inside);
 const url=new URL(location.href);url.searchParams.delete('equipment');url.searchParams.delete('part');
 if(group)url.searchParams.set('equipment',group.id);if(component)url.searchParams.set('part',component.id);
 if(historyMode!=='none'&&url.href!==location.href)history[historyMode==='replace'?'replaceState':'pushState']({},'',url);
 renderNavigation();fitView();
}
function select(id){const p=TURBINE_PARTS.find(p=>p.id===id);navigate(p?.system??id,p?.id??null);}
function readLocation(){const url=new URL(location.href);navigate(url.searchParams.get('equipment'),url.searchParams.get('part'),{historyMode:'replace'});}
window.addEventListener('popstate',readLocation);
function labelFor(p){const label=document.createElement('button');label.className='wind-label';label.textContent=p.name;label.dataset.selectionId=p.id;label.onclick=()=>select(p.id);$('labels').append(label);labels.set(p.id,label);}
for(const p of [...TURBINE_SYSTEMS,...TURBINE_PARTS])labelFor(p);
function renderNavigation(){
 const group=TURBINE_SYSTEMS.find(s=>s.id===state.equipment),part=TURBINE_PARTS.find(p=>p.id===state.selected),items=group?TURBINE_PARTS.filter(p=>p.system===group.id):TURBINE_SYSTEMS;
 const focused=document.activeElement?.dataset.partId??document.activeElement?.dataset.systemId;
 $('parts-list').replaceChildren();buttons.clear();
 for(const item of items){const b=document.createElement('button');b.dataset[group?'partId':'systemId']=item.id;b.textContent=item.name;b.style.setProperty('--color',item.color??'#8e9ba4');b.setAttribute('aria-pressed',String(item.id===state.selected));b.onclick=()=>group?navigate(group.id,state.selected===item.id?null:item.id):navigate(item.id);$('parts-list').append(b);buttons.set(item.id,b);}
 $('list-title').textContent=group?group.name+' · parts':'Equipment';
 const viewerBack=document.querySelector('.viewer-back'),overviewURL=new URL(location.href);overviewURL.searchParams.delete('equipment');overviewURL.searchParams.delete('part');viewerBack.textContent=group?'← All equipment':'← Topic library';viewerBack.href=group?overviewURL.href:'./#topics';
 $('equipment-back').hidden=!group;
 $('detail-title').textContent=part?.name??group?.name??initialTitle;$('detail-description').textContent=part?.description??group?.description??initialDescription;
 $('clear-selection').hidden=!part;$('equipment-presets').hidden=Boolean(group);
 for(const b of document.querySelectorAll('[data-turbine-view]'))b.setAttribute('aria-pressed',String(b.dataset.turbineView==='whole'));
 if(focused){const target=buttons.get(focused)??(group?$('equipment-back'):buttons.values().next().value);target?.focus({preventScroll:true});}
 if(group)panel.reveal();
}
document.querySelector('.viewer-back').onclick=e=>{if(!state.equipment||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate();e.currentTarget.focus({preventScroll:true});};
$('equipment-back').onclick=()=>{const previous=state.equipment;navigate();buttons.get(previous)?.focus({preventScroll:true});};
renderNavigation();
function fitView(instant=false){
 if(!model||!camera)return;model.setExplosion(state.target);
 const presets={systems:[[-8.9,0,-2],[8.9,4.1,8.8]],'condenser-gas':[[-7.2,0,-1.6],[8.7,4.1,3.4]],'oil-skids':[[-8,0,4.4],[6.8,3.4,8.8]]};
 const bounds=presets[state.view],box=state.equipment?model.getBounds([state.equipment]):bounds&&state.target===0?new THREE.Box3(new THREE.Vector3(...bounds[0]),new THREE.Vector3(...bounds[1])):new THREE.Box3().setFromObject(model.root);model.setExplosion(state.explosion);
 const directions={whole:[.85,.52,1.8],systems:[.25,.35,2],'condenser-gas':[-.1,.2,-2],'oil-skids':[.15,1.25,2]};
 const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),direction=new THREE.Vector3(...directions[state.view]).normalize();
 const basis=new THREE.Matrix4().lookAt(direction,new THREE.Vector3(),new THREE.Vector3(0,1,0)),right=new THREE.Vector3().setFromMatrixColumn(basis,0),up=new THREE.Vector3().setFromMatrixColumn(basis,1);
 let w=0,h=0,d=0;for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const v=new THREE.Vector3(x*size.x/2,y*size.y/2,z*size.z/2);w=Math.max(w,Math.abs(v.dot(right)));h=Math.max(h,Math.abs(v.dot(up)));d=Math.max(d,Math.abs(v.dot(direction)));}
 const mobile=innerWidth<=1100,expanded=!$('control-body').hidden,reserve=expanded&&!mobile?Math.min($('wind-controls').offsetWidth+30,width*.48):0,top=85,bottom=mobile&&expanded?Math.min($('wind-controls').offsetHeight+45,height*.49):45,tan=Math.tan(camera.fov*Math.PI/360);
 const distance=Math.max(h/(tan*Math.max(height-top-bottom,height*.35)/height),w/(tan*camera.aspect*Math.max(width-reserve-48,width*.4)/width))*1.08+d;
 const target=center.clone().addScaledVector(right,distance*tan*camera.aspect*reserve/width).addScaledVector(up,-distance*tan*(bottom-top)/height);fit={target,position:target.clone().addScaledVector(direction,distance)};
 if(instant||reduced.matches){camera.position.copy(fit.position);controls.target.copy(fit.target);controls.update();fit=null;}
}
function explode(value){state.target=value/100;$('explosion').value=value;$('explosion-value').textContent=`${value}%`;if(reduced.matches){state.explosion=state.target;model?.setExplosion(state.target);}fitView();}
$('explosion').oninput=e=>explode(Number(e.target.value));$('assemble').onclick=()=>explode(0);$('expand').onclick=()=>explode(100);
$('inside').onclick=()=>{state.inside=!state.inside;$('inside').setAttribute('aria-pressed',String(state.inside));model?.setAppearance(state.selected,state.inside);};
$('labels-toggle').onclick=()=>{state.labels=!state.labels;$('labels-toggle').setAttribute('aria-pressed',String(state.labels));$('labels').hidden=!state.labels;};
$('clear-selection').onclick=()=>navigate(state.equipment);$('clear').onclick=()=>{if(!state.operate)navigate(state.equipment);fitView();};
for(const button of document.querySelectorAll('[data-turbine-view]'))button.onclick=()=>{state.view=button.dataset.turbineView;for(const b of document.querySelectorAll('[data-turbine-view]'))b.setAttribute('aria-pressed',String(b===button));fitView();};
function zoom(factor){if(!camera)return;fit=null;const v=camera.position.clone().sub(controls.target);v.setLength(THREE.MathUtils.clamp(v.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(v);controls.update();}
$('zoom-in').onclick=()=>zoom(.85);$('zoom-out').onclick=()=>zoom(1.18);
try{
 model=createTurbineGenerator();const scene=new THREE.Scene();scene.background=new THREE.Color(0xedf1f4);scene.add(model.root,new THREE.HemisphereLight(0xffffff,0x657784,3));const light=new THREE.DirectionalLight(0xffead7,3.2);light.position.set(4,10,8);scene.add(light);
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;$('canvas-container').append(renderer.domElement);
 renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Geothermal steam turbine-generator. Drag to orbit, scroll or pinch to zoom. Arrow keys orbit; plus and minus zoom; R resets; Escape returns to equipment or the whole unit.');
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);$('loading').hidden=true;$('viewer-error').hidden=false;});
 camera=new THREE.PerspectiveCamera(38,1,.1,300);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=!reduced.matches;controls.minDistance=3;controls.maxDistance=150;controls.addEventListener('start',()=>fit=null);
 operation=attachTurbineOperation({model,onMode(mode){state.operate=mode==='operation';$('wind-controls').classList.toggle('operation-mode',state.operate);fit=null;if(state.operate){state.equipment=state.selected=null;state.inside=false;model.setEquipment(null);model.setAppearance(null,false);$('inside').setAttribute('aria-pressed','false');const url=new URL(location.href);url.searchParams.delete('equipment');url.searchParams.delete('part');if(url.href!==location.href)history.pushState({},'',url);renderNavigation();state.target=state.explosion=0;model.setExplosion(0);$('explosion').value=0;$('explosion-value').textContent='0%';fitView();}panel.reveal();}});
 const resize=new ResizeObserver(()=>{width=viewer.clientWidth;height=viewer.clientHeight;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();panel.clamp();fitView(true);});resize.observe(viewer);
 const ray=new THREE.Raycaster(),anchor=new THREE.Vector3(),pointers=new Set();let start=null,multi=false;
 renderer.domElement.addEventListener('pointerdown',e=>{pointers.add(e.pointerId);if(pointers.size>1)multi=true;start={x:e.clientX,y:e.clientY};});
 renderer.domElement.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);const click=start&&!multi&&e.button===0&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6;if(!pointers.size)multi=false;start=null;if(!click)return;const rect=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const hit=ray.intersectObjects(model.selectable,false).find(h=>h.object.visible&&(!state.inside||!model.parts.get(h.object.userData.partId).shell));if(hit){const id=hit.object.userData.partId;select(state.equipment?id:model.parts.get(id).system);}});
 renderer.domElement.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);start=null;if(!pointers.size)multi=false;});
 renderer.domElement.addEventListener('keydown',e=>{if(e.key==='Escape'){navigate(state.selected?state.equipment:null);return;}if(e.key.toLowerCase()==='r'){fitView();return;}if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?1.18:.85);return;}const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));if(e.key==='ArrowLeft')s.theta-=.12;else if(e.key==='ArrowRight')s.theta+=.12;else if(e.key==='ArrowUp')s.phi-=.1;else if(e.key==='ArrowDown')s.phi+=.1;else return;e.preventDefault();fit=null;s.phi=THREE.MathUtils.clamp(s.phi,.05,Math.PI-.05);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));controls.update();});
 let last=performance.now();function tick(now){frame=requestAnimationFrame(tick);if(document.hidden){last=now;return;}const dt=Math.min((now-last)/1000,.1);last=now;const ease=reduced.matches?1:1-Math.exp(-8*dt);state.explosion=THREE.MathUtils.lerp(state.explosion,state.target,ease);if(Math.abs(state.explosion-state.target)<.0001)state.explosion=state.target;model.setExplosion(state.explosion);operation.update(dt);if(fit){camera.position.lerp(fit.position,ease);controls.target.lerp(fit.target,ease);if(camera.position.distanceTo(fit.position)<.01)fit=null;}controls.enableDamping=!reduced.matches;controls.update();renderer.render(scene,camera);
  const shown=state.equipment?(state.selected?[state.selected]:TURBINE_PARTS.filter(p=>p.system===state.equipment).map(p=>p.id)):TURBINE_SYSTEMS.map(s=>s.id);const occupied=[];
  for(const [id,label]of labels){label.hidden=true;if(!state.labels||!shown.includes(id))continue;model.getAnchor(id,anchor);model.root.localToWorld(anchor);anchor.project(camera);const x=(anchor.x*.5+.5)*width,y=(-anchor.y*.5+.5)*height;if(anchor.z< -1||anchor.z>1||x<70||x>width-70||y<95||y>height-40||occupied.some(p=>Math.abs(x-p.x)<150&&Math.abs(y-p.y)<38))continue;label.hidden=false;label.style.left=`${x}px`;label.style.top=`${y}px`;occupied.push({x,y});}
 }
 readLocation();fitView(true);frame=requestAnimationFrame(tick);$('loading').hidden=true;
 window.addEventListener('pagehide',e=>{if(e.persisted)return;cancelAnimationFrame(frame);resize.disconnect();controls.dispose();const geometry=new Set(),materials=new Set();model.root.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);materials.add(o.material);}});geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();},{once:true});
}catch(error){console.error(error);$('loading').hidden=true;$('viewer-error').hidden=false;}
