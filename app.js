import {initFloatingControls} from './floating-controls.js';
import {initArcDemo} from './arc-demo.js';
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { EQUIPMENT,equipmentById } from './equipment.js';
import { createYard,bakeModel } from './yard.js';
// Solar overview is loaded only for an authorized solar lesson.

const params = new URLSearchParams(location.search);
const pageTopic = window.EXPLORER_TOPIC || params.get('topic') || 'substations';
const isSolar = ['solar-power-plant', 'renewable-energy'].includes(pageTopic);

const SOLAR_EQUIPMENT=isSolar?(await import('./solar-equipment.js')).SOLAR_EQUIPMENT:[];
const createPlant=isSolar?(await import('./plant.js')).createPlant:null;
const ALL_EQUIPMENT=[...EQUIPMENT,...SOLAR_EQUIPMENT];
// Every unit of these types is the same assembly, so the detail view keeps the generic type name and offers no unit picker.
const INTERCHANGEABLE_UNITS=new Set(['inverter','mvps']);
for(const e of SOLAR_EQUIPMENT)equipmentById.set(e.id,e);
const initialOverview=['solar-power-plant','renewable-energy'].includes(pageTopic)?'plant':'yard';
function solarRequest(route){const hash=route.hash.slice(1),unit=route.searchParams.get('unit');if(ALL_EQUIPMENT.some(e=>e.id===hash))return {type:hash,unit};const stage=route.searchParams.get('stage');if(route.searchParams.get('overview')==='yard'||stage==='grid')return {yard:true};if(route.searchParams.get('view')==='farm'||route.searchParams.get('overview')==='plant')return {farm:true};return {type:({pv:'solar',inverter:'inverter',mv:'mvps',switchgear:'switchgear'})[stage]??ALL_EQUIPMENT.find(e=>unit?.startsWith(e.id+'-'))?.id??'solar',unit};}
const initialRequest=isSolar?solarRequest(new URL(location.href)):null;
const initialEquipment=isSolar?initialRequest.type:location.hash.slice(1);
const initialUnit=isSolar?initialRequest.unit:new URLSearchParams(location.search).get('unit');
const initialYard=isSolar?initialRequest.yard:new URLSearchParams(location.search).get('overview')==='yard';
let navigationReady=false,restoringRoute=false,lastRenderedRoute='';

const $=id=>document.getElementById(id),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const state={mode:'yard',overview:initialOverview,equipment:null,instanceId:null,phase:null,explosion:0,targetExplosion:0,selected:null,labels:true,seeInside:false};
const models=new Map(),remembered=new Map(),partButtons=new Map(),labelElements=new Map(),labelLeaders=new Map();
let renderer,scene,camera,controls,yard,plant,substation,keyLight,activeModel,animation,fitAnimation=null,viewportWidth=1,viewportHeight=1;
const overviewCameras=new Map(),allInstances=new Map();
const floatingPanel=initFloatingControls();
initArcDemo($('arc-demo-open'));
const operatorDoors={disconnect:false,breaker:false};
let operatorFocus=false,operatorUISignature='';
function operable(){return ['disconnect','breaker'].includes(state.equipment);}
function operatorModel(){return operable()?models.get(state.equipment):null;}
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),world=new THREE.Vector3();
function currentEquipment(){return equipmentById.get(state.equipment);}
function currentInstance(){return allInstances.get(state.instanceId);}
function overviewCatalog(){return state.overview==='plant'?SOLAR_EQUIPMENT:EQUIPMENT;}
function overviewLabels(){return yard.labels??EQUIPMENT;}
function remember(){if(state.instanceId)remembered.set(state.instanceId,{explosion:state.targetExplosion,seeInside:state.seeInside});}
function rememberCamera(){if(state.mode==='yard')overviewCameras.set(state.overview,{position:camera.position.clone(),target:controls.target.clone()});}
function defaultInstance(type){return plant.getDefaultInstance?.(type)??substation.getDefaultInstance(type);}
function setHover(id){yard?.highlight(id);const type=yard?.instances.get(id)?.type;for(const [key,b]of partButtons)b.classList.toggle('is-hovered',state.mode==='yard'&&key===type);if(renderer)renderer.domElement.style.cursor=id?'pointer':'grab';}
function updateLighting(){const farm=state.mode==='yard'&&state.overview==='plant';keyLight.position.set(...(farm?[-50,110,70]:[-14,28,12]));const extent=farm?95:30;Object.assign(keyLight.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:farm?350:95});keyLight.shadow.camera.updateProjectionMatrix();}
function buildIndex(){
 $('parts-list').replaceChildren();partButtons.clear();
 const inYard=state.mode==='yard',farm=state.overview==='plant',equipment=currentEquipment(),catalog=overviewCatalog();
 $('model-title').textContent=inYard?(farm?'Solar farm':'Substation'):equipment.name;

 $('model-subtitle').textContent=inYard?(farm?'One unit per stage · a real plant repeats each stage':'Air-insulated · Three-phase'):equipment.subtype;
 $('list-title').textContent=inYard?'Equipment':'Components';
 $('sidebar-back').hidden=inYard;$('back-to-yard').hidden=false;$('shell-toggle').hidden=inYard;
 $('sidebar-back').textContent=farm?'← Solar farm overview':'← Substation overview';$('back-to-yard').textContent=inYard?'← Topic library':farm?'← Back to solar farm':'← Back to substation';
 $('lesson-context').textContent=isSolar?'Solar Power Plant':'Substations';$('lesson-name').textContent=isSolar?'Solar-farm explorer':'Substation explorer';document.title=`${isSolar?'Solar Power Plant':'Substation'} — assembl-EE`;
 const route=new URL(location.href);route.searchParams.set('topic',isSolar?'solar-power-plant':'substations');route.hash=inYard?'':state.equipment;
 if(isSolar&&!farm)route.searchParams.set('overview','yard');else route.searchParams.delete('overview');
 if(!inYard&&state.instanceId)route.searchParams.set('unit',state.instanceId);else route.searchParams.delete('unit');
 if(isSolar){for(const key of ['stage','view','phase'])route.searchParams.delete(key);if(inYard&&farm)route.searchParams.set('view','farm');}
 if(route.href!==location.href)history[navigationReady&&!restoringRoute?'pushState':'replaceState'](null,'',route);
 lastRenderedRoute=route.href;
 $('phase-selector').hidden=inYard||!state.phase;
 for(const b of $('phase-selector').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.phase===state.phase));
 const units=INTERCHANGEABLE_UNITS.has(state.equipment)?[]:[...allInstances.values()].filter(i=>i.type===state.equipment&&!i.phase);
 // The parent-station button shares the unit bar, so the bar stays when only that button is shown.
 const showPicker=!inYard&&units.length>1,showParent=!inYard&&['rmu','mvtransformer'].includes(state.equipment);
 $('unit-selector').hidden=!showPicker&&!showParent;$('unit-selector').querySelector('label').hidden=!showPicker;$('instance-picker').hidden=!showPicker;$('instance-picker').replaceChildren();
 for(const unit of showPicker?units:[]){const option=document.createElement('option');option.value=unit.id;option.textContent=unit.label;$('instance-picker').append(option);}$('instance-picker').value=state.instanceId??'';
 $('parent-station').hidden=!showParent;
 $('equipment-picker').replaceChildren(...[{id:state.overview,name:farm?'Solar farm overview':'Substation overview'},...catalog].map(item=>{const option=document.createElement('option');option.value=item.id;option.textContent=item.name;return option;}));
 $('equipment-picker').value=inYard?state.overview:state.equipment;$('picker-label').textContent=inYard?'Explore equipment':state.phase?`Phase ${state.phase}`:'Equipment';

 for(const id of ['explosion','assemble','explode','assembly-toggle'])$(id).disabled=false;
 $('explosion-controls').hidden=inYard;document.body.dataset.mode=state.mode;document.body.dataset.equipment=state.equipment??'';
 document.body.dataset.operable=String(operable());$('disconnect-panel').hidden=inYard||!operable();$('disconnect-focus').hidden=inYard||!operable();$('breaker-mechanism').hidden=state.equipment!=='breaker';$('breaker-mechanism-note').hidden=state.equipment!=='breaker';$('arc-demo-open').hidden=inYard||state.equipment!=='breaker';syncOperatorControls();
 for(const [i,p]of (inYard?catalog:equipment.parts).entries()){
  const b=document.createElement('button');b.dataset.partId=p.id;b.className='part-button'+(inYard?' equipment-button':'');
  if(inYard){b.innerHTML=`<span class="equipment-code">${p.tag}</span><span class="equipment-text"><span class="equipment-name">${p.name}</span><span class="equipment-count">${p.count}</span></span><span class="equipment-arrow" aria-hidden="true">↗</span>`;b.setAttribute('aria-label',`Inspect ${p.name}`);b.onclick=()=>openEquipment(p.id);b.onpointerenter=()=>setHover(yard.getDefaultInstance(p.id)?.id);b.onpointerleave=()=>setHover(null);}
  else{b.style.setProperty('--part-color',p.color);b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="part-swatch"></span><span>${p.name}</span>`;b.onclick=()=>selectPart(state.selected===p.id?null:p.id);}
  $('parts-list').append(b);partButtons.set(p.id,b);
 }
 selectPart(null);buildLabels();
}
function buildLabels(){
 $('labels').replaceChildren();labelElements.clear();labelLeaders.clear();
 const leaderSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');leaderSvg.classList.add('label-leaders');leaderSvg.setAttribute('aria-hidden','true');$('labels').append(leaderSvg);
 for(const p of (state.mode==='yard'?overviewLabels():currentEquipment().parts)){
  const b=document.createElement('button');b.className='model-label'+(state.mode==='yard'?' yard-label':'');b.style.setProperty('--part-color',p.color);b.setAttribute('aria-label',`Inspect ${p.name}`);
  if(state.mode==='yard'){const type=p.type??p.id;b.innerHTML=`<span class="label-code">${p.tag}</span><span>${p.short}</span><span class="label-arrow" aria-hidden="true">↗</span>`;b.onclick=()=>openEquipment(type,p.instanceId);b.onpointerenter=()=>setHover(p.instanceId??yard.getDefaultInstance(type)?.id);b.onpointerleave=()=>setHover(null);}
  else{b.textContent=p.name;b.onclick=()=>selectPart(state.selected===p.id?null:p.id);}
  const leader=document.createElementNS('http://www.w3.org/2000/svg','line');leaderSvg.append(leader);labelLeaders.set(p.id,leader);$('labels').append(b);labelElements.set(p.id,b);
 }
}
function selectPart(id){
 if(id)floatingPanel.reveal();
 if(state.mode==='yard')id=null;
 state.selected=id;const p=currentEquipment()?.parts.find(p=>p.id===id);
 for(const [key,b]of partButtons)if(state.mode!=='yard')b.setAttribute('aria-pressed',String(key===id));
 for(const [key,b]of labelElements)b.classList.toggle('active',key===id);

 $('detail-title').textContent=p?p.name:state.mode==='yard'?'Follow the power':currentEquipment().name;
 $('detail-description').textContent=p?p.description:state.mode==='yard'?(state.overview==='plant'?'PV → inverter → MV station → switchgear → grid substation. One unit per stage is shown; a real plant has many arrays, many inverters and several MV stations feeding the same switchgear.':'Transformers change voltage; switching and protection control power flow.'):(currentInstance()?.description??currentEquipment().description);
 $('detail-material').textContent=p?.material??'';$('material-row').hidden=!p;$('clear-selection').hidden=!p;$('inspect-subassembly').hidden=!p?.inspect;
 if(p?.inspect)$('inspect-subassembly').onclick=()=>openEquipment(p.inspect,`${p.inspect}-${currentInstance().station}`);
 if(state.mode==='detail')applyEquipmentAppearance();

}
function openEquipment(type,instanceId){
 floatingPanel.reveal();
 if(['plant','yard'].includes(type)){showOverview(type);return;}
 if(!equipmentById.has(type))throw new Error('Unknown equipment.');
 const instance=instanceId?allInstances.get(instanceId):defaultInstance(type);
 if(!instance||instance.type!==type)throw new Error('Unknown equipment instance.');
 rememberCamera();remember();setHover(null);plant.root.visible=false;substation.root.visible=false;for(const m of models.values())m.root.visible=false;
 // The return destination follows the equipment family, including dropdown shortcuts.
 state.overview=SOLAR_EQUIPMENT.some(e=>e.id===type)?'plant':'yard';yard=state.overview==='plant'?plant:substation;
 state.mode='detail';state.equipment=type;state.instanceId=instance.id;state.phase=instance.phase;state.selected=null;
 const saved=remembered.get(instance.id);state.seeInside=saved?.seeInside??false;state.explosion=0;state.targetExplosion=saved?.explosion??((SOLAR_EQUIPMENT.some(e=>e.id===type)||['disconnect','breaker'].includes(type))?0:.55);operatorFocus=false;
 activeModel=models.get(type);activeModel.setInstance?.(instance);activeModel.root.visible=true;activeModel.setExplosion(0);activeModel.setAppearance(null,state.seeInside);
 controls.minDistance=2.5;controls.maxDistance=100;$('shell-toggle').setAttribute('aria-pressed',String(state.seeInside));
 buildIndex();syncExplosion();updateLighting();fitView(true);updateCanvasLabel();
}
function showOverview(id){
 if(id==='plant'&&!isSolar)throw new Error('Open the Solar lesson to explore the plant.');
 if(!plant)return;
 rememberCamera();remember();setHover(null);for(const m of models.values())m.root.visible=false;plant.root.visible=id==='plant';substation.root.visible=id==='yard';activeModel=null;yard=id==='plant'?plant:substation;
 Object.assign(state,{mode:'yard',overview:id,equipment:null,instanceId:null,phase:null,explosion:0,targetExplosion:0,selected:null,seeInside:false});
 controls.minDistance=id==='plant'?35:12;controls.maxDistance=id==='plant'?2500:180;buildIndex();updateLighting();updateCanvasLabel();
 const saved=overviewCameras.get(id);if(saved)fitAnimation={position:saved.position.clone(),target:saved.target.clone()};else fitView(true);

}
function showYard(){showOverview(state.overview);}
function updateCanvasLabel(){renderer.domElement.setAttribute('aria-label',`${state.mode==='yard'?`${state.overview==='plant'?'Solar power plant':'Electrical substation'}. Click equipment to inspect it.`:`${currentEquipment().name} assembly. Click a part to inspect it.`} Drag to orbit, pinch or scroll to zoom. Arrow keys orbit, plus and minus zoom, R resets, Escape goes back.`);}
function syncExplosion(){
 const n=Math.round(state.targetExplosion*100);$('explosion').value=String(n);$('explosion').style.background=`linear-gradient(to right,#bd5b2a ${n}%,#e4e9ec ${n}%)`;$('explosion').setAttribute('aria-valuetext',`${n} percent exploded`);$('explosion-value').innerHTML=`${n}<span>%</span>`;

 $('assembly-toggle').querySelector('span').textContent=n>=99?'Assemble':'Expand';$('assembly-toggle').setAttribute('aria-label',n>=99?'Assemble equipment':'Fully explode equipment');
}
function roomInside(){return state.equipment==='switchgear'&&state.mode==='detail'&&state.seeInside&&state.targetExplosion<.001;}
function applyEquipmentAppearance(){if(!activeModel)return;const room=state.equipment==='switchgear';activeModel.setAppearance(state.selected,room?false:state.seeInside);if(room&&state.seeInside)for(const id of ['walls','roof'])for(const material of activeModel.parts.get(id).materials.values()){material.opacity=Math.min(material.opacity,.08);material.transparent=true;material.depthWrite=false;}}
function setExplosion(percent){if(operable()&&activeModel.operation.state.moving)return;if(typeof percent!=='number'||!Number.isFinite(percent)||percent<0||percent>100)throw new Error('Explosion must be a number between 0 and 100.');if(state.mode!=='detail')throw new Error('Select equipment before exploding it.');const wasInside=roomInside();state.targetExplosion=percent/100;operatorFocus=false;syncExplosion();syncOperatorControls();fitView(wasInside!==roomInside());}
function controlsSpace(){
 const panel=$('floating-controls');if(innerWidth<=1000||$('controls-body').hidden)return {left:0,right:0};
 const width=Math.min(panel.offsetWidth+28,viewportWidth*.46),onRight=panel.offsetLeft+panel.offsetWidth/2>viewportWidth/2;
 return {left:onRight?0:width,right:onRight?width:0};
}
function fitView(reset=false,instant=false){
 if(!camera||!yard)return;
 const inYard=state.mode==='yard',inside=roomInside();camera.fov=inside?(viewportWidth<700?65:44):36;camera.clearViewOffset();camera.updateProjectionMatrix();
 if(!inYard)activeModel.setExplosion(state.targetExplosion);
 const bounds=new THREE.Box3().setFromObject(inYard?yard.root:activeModel.root);if(inside){bounds.makeEmpty();for(const id of ['sub1','sub2','main','sub1-breaker','sub2-breaker','main-breaker','bus','cables'])for(const group of activeModel.parts.get(id).groups)bounds.union(new THREE.Box3().setFromObject(group));}if(state.equipment==='disconnect'){bounds.expandByPoint(new THREE.Vector3(-4.6,0,-1.9));bounds.expandByPoint(new THREE.Vector3(3.7,4.5,2.7));}const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 if(!inYard)activeModel.setExplosion(state.explosion);
 const direction=inside?new THREE.Vector3(.025,.025,1).normalize():reset?new THREE.Vector3(...(inYard?(state.overview==='plant'?(viewportWidth<700?[1.4,1.5,.15]:[.12,1.35,1.35]):[.9,1.16,1.3]):state.equipment==='solar'?[1.12,1.45,1.4]:state.equipment==='mvps'?[.65,.85,1.7]:operable()?[.45,.62,1.8]:[1.12,.62,1.4])).normalize():(fitAnimation?fitAnimation.position.clone().sub(fitAnimation.target):camera.position.clone().sub(controls.target)).normalize();
 const view=new THREE.Matrix4().lookAt(direction,new THREE.Vector3(),new THREE.Vector3(0,1,0));const right=new THREE.Vector3().setFromMatrixColumn(view,0),up=new THREE.Vector3().setFromMatrixColumn(view,1);
 let w=0,h=0,d=0;for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const v=new THREE.Vector3(x*size.x/2,y*size.y/2,z*size.z/2);w=Math.max(w,Math.abs(v.dot(right)));h=Math.max(h,Math.abs(v.dot(up)));d=Math.max(d,Math.abs(v.dot(direction)));}
 const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
 const safeTop=inYard?68:(state.phase||!$('unit-selector').hidden)?108:73,safeBottom=innerWidth<=1000&&!$('controls-body').hidden?Math.min($('floating-controls').offsetHeight+45,viewportHeight*.49):54;
 const usableHeight=Math.max(viewportHeight-safeTop-safeBottom,viewportHeight*.4);
 const space=controlsSpace(),usableWidth=viewportWidth-space.left-space.right;
 const distance=Math.max(h/(tan*usableHeight/viewportHeight),w/(tan*camera.aspect*usableWidth/viewportWidth*.9))*1.04+d*.72;
 const target=inside?center.clone():center.clone().addScaledVector(up,-distance*tan*(safeBottom-safeTop)/viewportHeight).addScaledVector(right,distance*tan*camera.aspect*(space.right-space.left)/viewportWidth);if(inside)camera.setViewOffset(viewportWidth,viewportHeight,(space.right-space.left)/2,(safeBottom-safeTop)/2,viewportWidth,viewportHeight);fitAnimation={position:target.clone().addScaledVector(direction,distance),target};
 if(instant||reducedMotion){camera.position.copy(fitAnimation.position);controls.target.copy(target);fitAnimation=null;controls.update();}
}
function zoom(factor){if(!controls)return;fitAnimation=null;const offset=camera.position.clone().sub(controls.target);offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);controls.update();}
function syncOperatorOverviews(type){
 const model=models.get(type),savedExplosion=model.operation.state.explosion,savedMechanism=model.mechanismVisible;
 model.setMechanismVisible?.(false);
 model.setExplosion(0);model.setDoorOpen(false);model.setAppearance(null,false);const snapshot=bakeModel(model);
 model.setExplosion(savedExplosion);model.setDoorOpen(operatorDoors[type]);model.setMechanismVisible?.(savedMechanism);model.setAppearance(state.equipment===type?state.selected:null,state.equipment===type&&state.seeInside);
 for(const overview of [substation,plant]){
  const targets=[];overview.root.traverse(node=>{if(node.userData.equipmentType===type)targets.push(node);});
  for(const target of targets){
   const previousMeshes=new Set();target.traverse(node=>{if(node.isMesh)previousMeshes.add(node);});target.clear();
   const next=snapshot.clone(true),instanceId=overview===plant?'grid-yard':`${type}-1`;next.traverse(node=>{if(node.isMesh)node.userData.instanceId=instanceId;});target.add(next);
   const selectable=overview.selectable.filter(mesh=>!previousMeshes.has(mesh));next.traverse(node=>{if(node.isMesh)selectable.push(node);});overview.selectable.splice(0,overview.selectable.length,...selectable);
   // The previous overview meshes own their baked geometry and materials.
   for(const mesh of previousMeshes){mesh.geometry.dispose();if(Array.isArray(mesh.material))mesh.material.forEach(m=>m.dispose());else mesh.material.dispose();}
  }
 }
}
function syncOperatorControls(){
 const model=operatorModel();if(!model)return;const op=model.operation,s=op.state,expanded=state.targetExplosion>.001||state.explosion>.001;
 const signature=[state.equipment,op.status,s.mode,expanded,s.moving,operatorDoors[state.equipment],operatorFocus,model.mechanismVisible,op.mechanismStatus].join(':');if(signature===operatorUISignature)return;operatorUISignature=signature;
 const noun=state.equipment==='breaker'?'circuit breaker':'disconnect switch';$('disconnect-panel').setAttribute('aria-label',`${state.equipment==='breaker'?'Circuit breaker':'Disconnect'} control box`);$('disconnect-open').setAttribute('aria-label',`Open ${noun}`);$('disconnect-close').setAttribute('aria-label',`Close ${noun}`);
 $('breaker-mechanism').textContent=model.mechanismVisible?'Close control panel':'Open control panel';$('breaker-mechanism').setAttribute('aria-pressed',String(!!model.mechanismVisible));$('disconnect-door').disabled=!!model.mechanismVisible;
 $('disconnect-status').textContent=op.status;$('disconnect-status').dataset.state=op.status.toLowerCase();
 $('disconnect-lamp-open').classList.toggle('lit',op.status==='Open');$('disconnect-lamp-closed').classList.toggle('lit',op.status==='Closed');
 $('disconnect-local').checked=s.mode==='local';$('disconnect-remote').checked=s.mode==='remote';$('disconnect-local').disabled=s.moving;$('disconnect-remote').disabled=s.moving;
 $('disconnect-open').disabled=expanded||s.moving||s.mode!=='local'||s.position===1;$('disconnect-close').disabled=expanded||s.moving||s.mode!=='local'||s.position===0||(s.charge!==undefined&&s.charge<.999);
 $('disconnect-remote-open').disabled=expanded||s.moving||s.mode!=='remote'||s.position===1;$('disconnect-remote-close').disabled=expanded||s.moving||s.mode!=='remote'||s.position===0||(s.charge!==undefined&&s.charge<.999);
 if(state.equipment==='breaker')$('breaker-mechanism-note').textContent=op.mechanismStatus;
 $('disconnect-message').textContent=expanded?`Assemble the ${noun} to operate it.`:s.moving?`${op.status} all three poles…`:s.mode==='remote'?'Remote selected · local pushbuttons disabled.':'Local control ready.';
 const doorShown=operatorDoors[state.equipment]||!!model.mechanismVisible;$('disconnect-door').textContent=doorShown?'Close enclosure door':'Open enclosure door';$('disconnect-door').setAttribute('aria-pressed',String(doorShown));$('disconnect-assemble').hidden=!expanded;
 $('disconnect-focus').textContent=operatorFocus?`← View whole ${state.equipment==='breaker'?'breaker':'switch'}`:model.mechanismVisible?'View mechanism ↗':'View control box ↗';
 if(operable())for(const id of ['explosion','assemble','explode','assembly-toggle'])$(id).disabled=s.moving;
}
function commandOperator(action,source='local'){
 if(!operable())return;
 const model=operatorModel();if(state.targetExplosion>.001||state.explosion>.001){$('disconnect-message').textContent='Assemble the equipment to operate it.';return;}
 const result=model.operation.command(action,source);if(!result.ok){$('disconnect-message').textContent=result.reason;return;}
 // Operating equipment preserves the current camera, focus and inspected component.
 syncOperatorControls();
}
function setOperatorMode(mode){operatorModel().setControlMode(mode);syncOperatorControls();}
function toggleOperatorDoor(){if(operatorModel().mechanismVisible)return;operatorDoors[state.equipment]=!operatorDoors[state.equipment];operatorModel().setDoorOpen(operatorDoors[state.equipment]);if(operatorFocus)frameOperatorControls();syncOperatorControls();}
function frameOperatorControls(){
 const bounds=activeModel.mechanismVisible&&activeModel.getMechanismBounds?activeModel.getMechanismBounds():activeModel.getControlBounds(),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
 const direction=new THREE.Vector3(.16,.08,1).normalize(),up=new THREE.Vector3(0,1,0),tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
 const safeTop=108,safeBottom=54,usableHeight=Math.max(viewportHeight-safeTop-safeBottom,viewportHeight*.25);
 const space=controlsSpace(),usableWidth=viewportWidth-space.left-space.right;
 const distance=Math.max(size.y/(2*tan*usableHeight/viewportHeight),size.x/(2*tan*camera.aspect*.82*usableWidth/viewportWidth))*1.16+size.z*.5;
 const right=new THREE.Vector3().crossVectors(up,direction).normalize();
 const target=center.addScaledVector(up,-distance*tan*(safeBottom-safeTop)/viewportHeight).addScaledVector(right,distance*tan*camera.aspect*(space.right-space.left)/viewportWidth);fitAnimation={target,position:target.clone().addScaledVector(direction,distance)};
}
function focusOperator(){
 operatorFocus=!operatorFocus;selectPart(null);if(operatorFocus)frameOperatorControls();else fitView(true);syncOperatorControls();
}
$('disconnect-open').onclick=()=>commandOperator('open');$('disconnect-close').onclick=()=>commandOperator('close');
$('disconnect-remote-open').onclick=()=>commandOperator('open','remote');$('disconnect-remote-close').onclick=()=>commandOperator('close','remote');
$('disconnect-local').onchange=()=>setOperatorMode('local');$('disconnect-remote').onchange=()=>setOperatorMode('remote');
$('breaker-mechanism').onclick=()=>{if(state.equipment!=='breaker')return;activeModel.setMechanismVisible(!activeModel.mechanismVisible);syncOperatorControls();};
$('disconnect-door').onclick=toggleOperatorDoor;$('disconnect-focus').onclick=focusOperator;$('disconnect-assemble').onclick=()=>setExplosion(0);
function hitAt(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(state.mode==='yard'?yard.selectable:activeModel.selectable,false);return hits.find(h=>{if(!h.object.visible)return false;if(h.object.userData.controlAction||state.mode==='yard')return true;const id=h.object.userData.partId;if(activeModel.mechanismVisible&&['enclosure','support','housing'].includes(id))return false;if(!state.seeInside)return true;return !(currentEquipment().parts.find(p=>p.id===id)?.shell||(['transformer','mvtransformer'].includes(state.equipment)&&['tank','cover'].includes(id)));});}
$('equipment-picker').onchange=e=>openEquipment(e.target.value);

$('instance-picker').onchange=e=>openEquipment(state.equipment,e.target.value);$('parent-station').onclick=()=>openEquipment('mvps',`mvps-${currentInstance().station}`);
$('sidebar-back').onclick=showYard;$('back-to-yard').onclick=()=>state.mode==='yard'?location.assign('./#topics'):showYard();$('clear-selection').onclick=()=>selectPart(null);
for(const b of $('phase-selector').querySelectorAll('button'))b.onclick=()=>openEquipment(state.equipment,`${state.equipment}-${b.dataset.phase}`);
$('explosion').oninput=e=>setExplosion(Number(e.target.value));$('assemble').onclick=()=>setExplosion(0);$('explode').onclick=()=>setExplosion(100);$('assembly-toggle').onclick=()=>setExplosion(state.targetExplosion>=.99?0:100);
$('labels-toggle').onclick=()=>{state.labels=!state.labels;$('labels-toggle').setAttribute('aria-pressed',String(state.labels));$('labels').hidden=!state.labels;};
$('shell-toggle').onclick=()=>{state.seeInside=!state.seeInside;$('shell-toggle').setAttribute('aria-pressed',String(state.seeInside));applyEquipmentAppearance();if(state.equipment==='switchgear')fitView(true);};
$('reset-view').onclick=()=>{operatorFocus=false;syncOperatorControls();selectPart(null);fitView(true);};$('zoom-in').onclick=()=>zoom(.8);$('zoom-out').onclick=()=>zoom(1.25);
function fail(error){console.error(error);$('loading').hidden=true;$('viewer-error').hidden=false;$('viewer').dataset.failed='true';cancelAnimationFrame(animation);}
try{
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;$('canvas-container').append(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.style.cursor='grab';
 scene=new THREE.Scene();scene.background=new THREE.Color(0xedf1f4);camera=new THREE.PerspectiveCamera(36,1,.1,3500);camera.position.set(100,750,800);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=12;controls.maxDistance=2500;controls.maxPolarAngle=Math.PI*.87;controls.minPolarAngle=.1;controls.panSpeed=.75;controls.rotateSpeed=.7;controls.zoomSpeed=.85;controls.touches.ONE=THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;controls.addEventListener('start',()=>{fitAnimation=null;});
 const pmrem=new THREE.PMREMGenerator(renderer),environment=new RoomEnvironment(),environmentTarget=pmrem.fromScene(environment,.025);scene.environment=environmentTarget.texture;scene.environmentIntensity=.6;environment.dispose();pmrem.dispose();scene.add(new THREE.HemisphereLight(0xffffff,0x81929a,1.65));
 const key=keyLight=new THREE.DirectionalLight(0xfff0df,2.65);key.position.set(-14,28,12);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:95});key.shadow.normalBias=.035;key.shadow.bias=-.0002;scene.add(key);const fill=new THREE.DirectionalLight(0xc4dcf3,1.5);fill.position.set(12,10,-15);scene.add(fill);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.ShadowMaterial({opacity:.12}));ground.rotation.x=-Math.PI/2;ground.position.y=-.34;ground.receiveShadow=true;scene.add(ground);
 for(const e of ALL_EQUIPMENT){const m=e.create();m.setExplosion(0);models.set(e.id,m);}
 substation=createYard(models);plant=createPlant?createPlant(models):{root:new THREE.Group(),instances:new Map()};yard=initialOverview==='plant'?plant:substation;plant.root.visible=initialOverview==='plant';substation.root.visible=initialOverview==='yard';scene.add(plant.root,substation.root);for(const [id,instance]of [...plant.instances,...substation.instances])allInstances.set(id,instance);updateLighting();for(const m of models.values()){m.root.visible=false;scene.add(m.root);}
 let down=null,multiTouch=false,lastHover=0;const activePointers=new Set();
 renderer.domElement.addEventListener('pointerdown',e=>{activePointers.add(e.pointerId);if(activePointers.size>1)multiTouch=true;down={x:e.clientX,y:e.clientY,time:performance.now()};renderer.domElement.style.cursor='grabbing';});
 renderer.domElement.addEventListener('pointerup',e=>{activePointers.delete(e.pointerId);renderer.domElement.style.cursor='grab';if(!down||multiTouch||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6||performance.now()-down.time>650||e.button!==0){if(!activePointers.size)multiTouch=false;down=null;return;}const hit=hitAt(e);if(state.mode==='yard'){if(hit){const instance=yard.instances.get(hit.object.userData.instanceId);openEquipment(instance.type,instance.id);}}else if(operable()&&hit?.object.userData.controlAction){const action=hit.object.userData.controlAction;if(action==='mode')setOperatorMode(activeModel.operation.state.mode==='local'?'remote':'local');else if(action==='door')toggleOperatorDoor();else commandOperator(action);}else selectPart(hit?hit.object.userData.partId:null);down=null;});
 renderer.domElement.addEventListener('pointercancel',e=>{activePointers.delete(e.pointerId);down=null;if(!activePointers.size)multiTouch=false;});
 renderer.domElement.addEventListener('pointermove',e=>{if(activePointers.size||performance.now()-lastHover<80)return;lastHover=performance.now();if(state.mode!=='yard'){const hit=hitAt(e);renderer.domElement.style.cursor=hit?.object.userData.controlAction?'pointer':'grab';return;}const hit=hitAt(e);setHover(hit?.object.userData.instanceId??null);});
 renderer.domElement.addEventListener('pointerleave',()=>setHover(null));
 renderer.domElement.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.85);}else if(e.key==='-'){e.preventDefault();zoom(1.18);}else if(e.key.toLowerCase()==='r'){fitView(true);}else if(e.key==='Escape'){state.selected?selectPart(null):showYard();}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();fitAnimation=null;const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));s.theta+=e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0;s.phi+=e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0;s.phi=THREE.MathUtils.clamp(s.phi,.1,Math.PI*.87);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));controls.update();}});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(new Error('WebGL context was lost.'));});
 function resizeView(){const rect=$('canvas-container').getBoundingClientRect();viewportWidth=rect.width;viewportHeight=rect.height;camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();renderer.setSize(rect.width,rect.height);fitView(true,true);overviewCameras.clear();}
 const resize=new ResizeObserver(resizeView);resize.observe($('canvas-container'));buildIndex();updateCanvasLabel();resizeView();fitView(true,true);
 let previous=performance.now();function tick(now){animation=requestAnimationFrame(tick);if(document.hidden)return;const dt=Math.min((now-previous)/1000,.06);previous=now;const a=reducedMotion?1:1-Math.exp(-9*dt);
  for(const type of ['disconnect','breaker']){const model=models.get(type),wasMoving=model.operation.state.moving,wasCharging=model.operation.state.charging;if(model.updateOperation(dt,reducedMotion)&&((wasMoving&&!model.operation.state.moving)||(wasCharging&&!model.operation.state.charging)))syncOperatorOverviews(type);}syncOperatorControls();
  if(activeModel){state.explosion=THREE.MathUtils.lerp(state.explosion,state.targetExplosion,a);if(Math.abs(state.explosion-state.targetExplosion)<.0001)state.explosion=state.targetExplosion;activeModel.setExplosion(state.explosion);}
  if(fitAnimation){camera.position.lerp(fitAnimation.position,a);controls.target.lerp(fitAnimation.target,a);if(camera.position.distanceTo(fitAnimation.position)<.005){camera.position.copy(fitAnimation.position);controls.target.copy(fitAnimation.target);fitAnimation=null;}}
  controls.update();renderer.render(scene,camera);
  if(state.labels){const occupied=[],inYard=state.mode==='yard';const priority={transformer:['core','hv','radiators'],breaker:['housing','contacts','frame'],ct:['insulator','cores','primary'],vt:['insulator','core','windings'],disconnect:['posts','blades','enclosure'],arrester:['housing','blocks','terminal'],solar:['cells','frames','rack'],inverter:['dc','power','chassis'],mvps:['feeders','transformer','rmubreaker'],mvtransformer:['core','hv','radiators'],rmu:['bus','ways','protection'],switchgear:['sub1','sub2','main']};
   const ids=operatorFocus&&operable()?[]:state.selected?[state.selected]:!inYard&&viewportWidth<700?priority[state.equipment]:[...labelElements.keys()];
   for(const [id,el]of labelElements){el.hidden=!ids.includes(id);labelLeaders.get(id).style.display='none';}
   for(const id of ids){const el=labelElements.get(id);if(inYard)world.copy(yard.anchors[id]);else activeModel.root.localToWorld(activeModel.getAnchor(id,world));world.project(camera);const labelWidth=Math.min(el.offsetWidth||150,210);const half=labelWidth/2+6;let x=(world.x*.5+.5)*viewportWidth,y=(-world.y*.5+.5)*viewportHeight;const visible=world.z<1&&world.z>-1&&x>-30&&x<viewportWidth+30&&y>((state.phase||!$('unit-selector').hidden)?110:68)&&y<viewportHeight-(inYard?70:171);
    const anchorX=x,anchorY=y;const index=[...labelElements.keys()].indexOf(id);
    if(inYard)x+=index%2===0?-55:55;else x=viewportWidth*(index%2===0?.24:.76);
    x=THREE.MathUtils.clamp(x,half,viewportWidth-half);let collision=occupied.some(r=>Math.abs(x-r.x)<(r.w+labelWidth)/2+9&&Math.abs(y-r.y)<34);
    if(inYard&&visible&&collision){const originY=y;for(const shift of [-35,35,-70,70,-105,105]){const candidate=originY+shift;if(candidate<80||candidate>viewportHeight-90)continue;if(!occupied.some(r=>Math.abs(x-r.x)<(r.w+labelWidth)/2+9&&Math.abs(candidate-r.y)<34)){y=candidate;collision=false;break;}}}
    el.hidden=!visible||collision;
    if(!el.hidden){occupied.push({x,y,w:labelWidth});el.style.left=`${x}px`;el.style.top=`${y}px`;const leader=labelLeaders.get(id);leader.style.display='';leader.setAttribute('x1',String(anchorX));leader.setAttribute('y1',String(anchorY));leader.setAttribute('x2',String(x));leader.setAttribute('y2',String(y));}
   }
  }
 }
 animation=requestAnimationFrame(tick);$('loading').hidden=true;
 if(ALL_EQUIPMENT.some(e=>e.id===initialEquipment))openEquipment(initialEquipment,allInstances.get(initialUnit)?.type===initialEquipment?initialUnit:undefined);
 else if(isSolar&&initialYard)showOverview('yard');
 navigationReady=true;
 function restoreRoute(){
  if(location.href===lastRenderedRoute)return;
  const route=new URL(location.href),request=isSolar?solarRequest(route):null,type=isSolar?request.type:route.hash.slice(1),unit=isSolar?request.unit:route.searchParams.get('unit');restoringRoute=true;
  try{if(ALL_EQUIPMENT.some(e=>e.id===type))openEquipment(type,allInstances.get(unit)?.type===type?unit:undefined);else showOverview(isSolar&&!request.yard?'plant':'yard');}
  finally{restoringRoute=false;}
 }
 window.addEventListener('popstate',restoreRoute);window.addEventListener('hashchange',restoreRoute);
 window.addEventListener('pagehide',e=>{if(e.persisted)return;cancelAnimationFrame(animation);resize.disconnect();controls.dispose();renderer.dispose();environmentTarget.dispose();},{once:true});
 // Agent controls invoke the same visible navigation and assembly actions.
 const context=document.modelContext;if(context?.registerTool){const lifecycle=new AbortController();window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});Promise.resolve(context.registerTool({name:'configure_solar_plant_view',description:'Explore the solar farm or grid substation, select a specific equipment unit, and inspect its exploded components.',inputSchema:{type:'object',properties:{equipment:{type:'string',enum:['plant','yard',...ALL_EQUIPMENT.map(e=>e.id)]},instance:{type:'string',description:'Optional unit ID: solar-field, inverter-1, mvps-1, rmu-1, mvtransformer-1, switchgear-1, grid-yard, or a grid equipment ID. One unit per stage is modelled.'},phase:{type:'string',enum:['A','B','C']},explosion:{type:'number',minimum:0,maximum:100},component:{type:['string','null']}},required:['equipment'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},async execute(input){
  if(!input||!['plant','yard',...ALL_EQUIPMENT.map(e=>e.id)].includes(input.equipment))throw new Error('Unknown equipment.');
  if(input.explosion!==undefined&&(typeof input.explosion!=='number'||!Number.isFinite(input.explosion)||input.explosion<0||input.explosion>100))throw new Error('Explosion must be a number between 0 and 100.');
  if(input.phase!==undefined&&(!['A','B','C'].includes(input.phase)||!['ct','vt','arrester'].includes(input.equipment)))throw new Error('Phases are available for CTs, VTs and arresters only.');
  if(input.instance!==undefined&&allInstances.get(input.instance)?.type!==input.equipment)throw new Error('Unknown instance for this equipment.');
  if(input.instance&&input.phase&&allInstances.get(input.instance).phase!==input.phase)throw new Error('Instance and phase do not match.');
  if(['plant','yard'].includes(input.equipment)&&(input.explosion!==undefined||input.component||input.instance))throw new Error('Select equipment before inspecting its components.');
  if(input.component&&!equipmentById.get(input.equipment)?.parts.some(p=>p.id===input.component))throw new Error('Unknown component for this equipment.');
  if(['plant','yard'].includes(input.equipment))showOverview(input.equipment);else{openEquipment(input.equipment,input.instance??(input.phase?`${input.equipment}-${input.phase}`:undefined));if(input.explosion!==undefined)setExplosion(input.explosion);if(input.component!==undefined)selectPart(input.component);}
  await new Promise(resolve=>{const done=()=>Math.abs(state.explosion-state.targetExplosion)<.001?resolve():requestAnimationFrame(done);done();});return {mode:state.mode,overview:state.overview,equipment:state.equipment,instance:state.instanceId,phase:state.phase,explosion:Math.round(state.targetExplosion*100),component:state.selected};
 }},{signal:lifecycle.signal})).catch(()=>{});}

}catch(error){fail(error);}
