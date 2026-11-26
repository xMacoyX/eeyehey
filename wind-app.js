import {bindControlPanel} from './control-panel.js';
import * as THREE from 'three';
import {createWindConstruction} from './wind-construction.js';
import {CONSTRUCTION_STEPS,LIFT_PHASES,BLADE_PHASES,FOUNDATION_PHASES} from './wind-construction-state.js';
import {attachOperationPanel} from './wind-operation-panel.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {createWindTurbine,WIND_PARTS} from './wind-model.js';
const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)');


const state={selected:null,inside:false,labels:true,view:'whole',explosion:0,target:0,running:false,door:false,converterDoor:false,hatches:false};
let frame,renderer,model,scene,camera,controls,operationPanel,construction,constructionSaved,constructionSavedCamera,lastConstructionText,constructionCameraFree=false,workspaceFeedbackUntil=0,workspaceFocusReturn=false,fit=null,width=1,height=1;
const buttons=new Map(),labels=new Map(),v=new THREE.Vector3(),ray=new THREE.Raycaster();
function appearance(){
 model.setAppearance(state.selected,state.inside);
 // Selecting the cabinet keeps its contents readable as a complete assembly.
 if(state.selected==='converter')for(const [id,p]of model.parts)for(const mat of p.materials.values()){
  mat.opacity=id.startsWith('converter')?(state.inside&&p.shell?.15:1):.045;mat.transparent=mat.opacity<1;mat.depthWrite=!mat.transparent;
 }
}
function inspectionIds(){return state.selected==='converter'?WIND_PARTS.filter(p=>p.id.startsWith('converter')).map(p=>p.id):state.selected?[state.selected]:model.regions[state.view];}
function select(id){if(construction?.active)return;if(id){operationPanel?.showInspection();panelController.reveal();}state.selected=id;const p=WIND_PARTS.find(p=>p.id===id);$('detail-title').textContent=p?.name??'From wind to electricity';$('detail-description').textContent=p?.description??'Select a component to inspect it. Use Inspect to explore inside, or change the wind in Simulate wind.';for(const[key,b]of buttons)b.setAttribute('aria-pressed',String(key===id));appearance();if(id)frameParts(inspectionIds());}
function bounds(ids){const b=new THREE.Box3();model.root.updateMatrixWorld(true);for(const id of ids)for(const g of model.parts.get(id).groups)b.expandByObject(g);return b;}
function frameParts(ids,instant=false){
 frameBounds(bounds(ids),instant,ids);
}
function frameBounds(b,instant=false,ids=[],shotDirection=null){
 const center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());
 const converterView=ids.length>0&&ids.every(id=>id.startsWith('converter')),yawView=ids.length===1&&ids[0]==='yawBrakes';
 const constructing=construction?.active,foundation=constructing&&construction.state.index===0;const direction=shotDirection?.clone()??new THREE.Vector3(foundation?-.7:constructing?.18:converterView?-1:.85,foundation?1.1:constructing?.25:yawView?1.5:.32,converterView?.18:1).normalize();
 const basis=new THREE.Matrix4().lookAt(direction,new THREE.Vector3(),new THREE.Vector3(0,1,0));
 const right=new THREE.Vector3().setFromMatrixColumn(basis,0),up=new THREE.Vector3().setFromMatrixColumn(basis,1);
 let halfWidth=0,halfHeight=0,depth=0;
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
  const corner=new THREE.Vector3(x*size.x/2,y*size.y/2,z*size.z/2);
  halfWidth=Math.max(halfWidth,Math.abs(corner.dot(right)));halfHeight=Math.max(halfHeight,Math.abs(corner.dot(up)));depth=Math.max(depth,Math.abs(corner.dot(direction)));
 }
 const mobile=innerWidth<=1000,expanded=!$('control-body').hidden;
 const reserve=expanded&&!mobile?Math.min(panel.offsetWidth+32,width*.48):0;
 const top=constructing?(mobile&&expanded?26:60):90,bottom=mobile&&expanded?(constructing?height-(panel.getBoundingClientRect().top-$('viewer').getBoundingClientRect().top)+14:Math.min(panel.offsetHeight+45,height*.49)):44;
 const usableWidth=Math.max(width-reserve-48,width*.4),usableHeight=Math.max(height-top-bottom,height*(constructing?.2:.35));
 const tan=Math.tan(camera.fov*Math.PI/360);
 const distance=Math.max(halfHeight/(tan*usableHeight/height),halfWidth/(tan*camera.aspect*usableWidth/width))*(constructing&&mobile&&expanded?1.04:1.1)+depth;
 // Offset the target instead of changing perspective so the selected part fits beside the inspector.
 const target=center.clone().addScaledVector(right,distance*tan*camera.aspect*reserve/width).addScaledVector(up,-distance*tan*(bottom-top)/height);
 fit={target,position:target.clone().addScaledVector(direction,Math.max(3,distance))};
 if(instant||reduced.matches){camera.position.copy(fit.position);controls.target.copy(fit.target);fit=null;controls.update();}
}
function frameConstruction(instant=false){const shot=construction.getCameraShot(innerWidth<=1000&&!$('control-body').hidden);if(!shot)return;frameBounds(shot.bounds,instant,[],shot.direction);document.body.dataset.constructionShot=shot.name;}
function setView(view){state.view=view;state.selected=null;state.inside=view!=='whole';$('inside').setAttribute('aria-pressed',String(state.inside));select(null);for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));frameParts(model.regions[view]);}
function explode(value){state.target=value/100;$('explosion').value=value;$('explosion-value').textContent=`${value}%`;if(value>0){state.running=false;$('rotor-run').setAttribute('aria-pressed','false');$('rotor-run').textContent='Spin rotor';}$('rotor-run').disabled=value>0;$('operation-note').textContent=value>0?'Assemble to spin the rotor.':'';$('operation-note').hidden=value<=0;}
for(const p of WIND_PARTS){const b=document.createElement('button');b.textContent=p.name;b.style.setProperty('--color',p.color);b.setAttribute('aria-pressed','false');b.onclick=()=>select(state.selected===p.id?null:p.id);$('parts-list').append(b);buttons.set(p.id,b);const label=document.createElement('button');label.className='wind-label';label.textContent=p.name;label.onclick=()=>select(p.id);$('labels').append(label);labels.set(p.id,label);}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view);
$('inside').onclick=()=>{state.inside=!state.inside;$('inside').setAttribute('aria-pressed',String(state.inside));appearance();};
$('labels-toggle').onclick=()=>{state.labels=!state.labels;$('labels-toggle').setAttribute('aria-pressed',String(state.labels));$('labels').hidden=!state.labels;};
$('explosion').oninput=e=>explode(Number(e.target.value));$('assemble').onclick=()=>explode(0);$('expand').onclick=()=>{explode(100);model.setExplosion(1);frameParts(inspectionIds());model.setExplosion(state.explosion);};
$('door').onclick=()=>{state.door=!state.door;model.setDoorOpen(state.door);$('door').textContent=state.door?'Close transformer door':'Open transformer door';$('door').setAttribute('aria-pressed',String(state.door));};
$('converter-door').onclick=()=>{state.converterDoor=!state.converterDoor;model.setConverterDoorOpen(state.converterDoor);$('converter-door').textContent=state.converterDoor?'Close converter cabinet':'Open converter cabinet';$('converter-door').setAttribute('aria-pressed',String(state.converterDoor));};
$('hatches').onclick=()=>{state.hatches=!state.hatches;model.setHatchesOpen(state.hatches);$('hatches').textContent=state.hatches?'Close nacelle hatches':'Open nacelle hatches';$('hatches').setAttribute('aria-pressed',String(state.hatches));};
$('lift-level').onchange=e=>model.setLiftLevel(Number(e.target.value));
function toggleRun(){if(state.target>0||state.explosion>.01)return;state.running=!state.running;$('rotor-run').textContent=state.running?'Pause rotor':'Spin rotor';$('rotor-run').setAttribute('aria-pressed',String(state.running));}
$('rotor-run').onclick=toggleRun;
$('clear').onclick=()=>{select(null);frameParts(model.regions[state.view]);};
// Bounded, keyboard-accessible movable controls, separate from the component index.
const panel=$('wind-controls');$('control-body').prepend($('part-detail'));
const panelController=bindControlPanel({panel,body:$('control-body'),handle:$('drag-controls'),collapse:$('collapse-controls'),home:$('controls-home'),viewer:$('viewer')});
const clampPanel=panelController.clamp;
function zoom(factor){if(!controls)return;constructionCameraFree=true;fit=null;const offset=camera.position.clone().sub(controls.target);offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);controls.update();}
$('zoom-in').onclick=()=>zoom(.85);$('zoom-out').onclick=()=>zoom(1.18);

const sequenceList=document.createElement('ol');sequenceList.id='construction-sequence';sequenceList.hidden=true;sequenceList.setAttribute('aria-label','Turbine construction sequence');
for(const step of CONSTRUCTION_STEPS){const li=document.createElement('li');li.textContent=step.title;sequenceList.append(li);}$('parts-list').after(sequenceList);
function constructionUI(){
 const s=construction.state,step=CONSTRUCTION_STEPS[s.index],key=[s.index,s.running,s.completed,s.phase].join(':');
 $('construction-progress').value=s.progress;
 if(key===lastConstructionText)return;lastConstructionText=key;
 document.body.dataset.constructionStep=String(s.index);document.body.dataset.constructionCompleted=String(s.completed);document.body.dataset.constructionRunning=String(s.running);
 $('construction-count').textContent=s.done?'Build complete':`Step ${s.index+1} of ${CONSTRUCTION_STEPS.length}`;
 $('construction-installed').textContent=`${s.completed} installed`;
 $('construction-title').textContent=s.done?'Your turbine is assembled':step.title;
 $('construction-description').textContent=s.done?'All ten assemblies are installed. Switch to Simulate wind to see the finished turbine respond.':step.description;
 $('construction-install').hidden=s.running||s.done;$('construction-install').disabled=s.running;
 $('construction-install').textContent=s.index===0?'Prepare foundation':'Lift and install';
 $('construction-phase').textContent=s.done?'Rigging released · ready to simulate':s.running?(s.index===0?FOUNDATION_PHASES[s.phase]:s.index>=7?(s.index===9&&s.phase===6?'Rigging clear':BLADE_PHASES[s.phase]):LIFT_PHASES[s.phase]):'Ready for the next installation';
 $('construction-replay').disabled=s.running||s.completed===0;$('construction-restart').disabled=false;$('construction-simulate').hidden=!s.done;
 [...sequenceList.children].forEach((li,i)=>{li.dataset.installed=String(i<s.completed);if(i===s.index&&!s.done)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');});
}
$('construction-install').onclick=()=>requestConstructionStart(construction.state.index,'panel');
$('construction-replay').onclick=()=>{if(construction.replay()){clearConstructionPointer();workspaceFeedbackUntil=0;workspaceFocusReturn=false;construction.setHovered(-1);constructionCameraFree=false;constructionUI();frameConstruction();}};
$('construction-restart').onclick=()=>{clearConstructionPointer();construction.restart();workspaceFeedbackUntil=0;workspaceFocusReturn=false;construction.setHovered(-1);constructionCameraFree=false;constructionUI();frameConstruction();};
$('construction-simulate').onclick=()=>operationPanel.showSimulation();

const workspaceButton=$('construction-workspace-action'),workspaceRay=new THREE.Raycaster();
const pointerPhase=document.createElement('span');pointerPhase.id='construction-pointer-phase';pointerPhase.hidden=true;pointerPhase.setAttribute('aria-hidden','true');$('viewer').append(pointerPhase);let constructionPointer=null;
function clearConstructionPointer(){constructionPointer=null;pointerPhase.hidden=true;}
function updateConstructionPointer(){
 pointerPhase.hidden=!construction?.active||!construction.state.running||!constructionPointer;if(pointerPhase.hidden)return;
 const phase=$('construction-phase').textContent,short={'Attach rigging':'Attach rig','Attach MBI & support':'Attach MBI','Lift horizontally':'Lift blade','Position horizontally':'Position blade','Withdraw MBI & cranes':'Clear rigging'};
 const text=short[phase]??phase;if(pointerPhase.textContent!==text)pointerPhase.textContent=text;
 const rect=$('viewer').getBoundingClientRect(),w=pointerPhase.offsetWidth,h=pointerPhase.offsetHeight,px=constructionPointer.x-rect.left,py=constructionPointer.y-rect.top;
 const x=px+14+w>rect.width-8?px-w-14:px+14,y=py+16+h>rect.height-8?py-h-12:py+16;
 pointerPhase.style.left=`${THREE.MathUtils.clamp(x,8,Math.max(8,rect.width-w-8))}px`;pointerPhase.style.top=`${THREE.MathUtils.clamp(y,8,Math.max(8,rect.height-h-8))}px`;
}

const workspaceLabels=['Prepare foundation','Place RMU','Raise tower section 1','Raise tower section 2','Raise tower section 3','Install nacelle','Install rotor hub','Install blade 1','Install blade 2','Install blade 3'];
function workspaceFeedback(message){$('construction-workspace-feedback').textContent=message;$('construction-workspace-feedback').hidden=false;workspaceFeedbackUntil=performance.now()+2800;}
function requestConstructionStart(index,source='workspace'){
 if(!construction?.active)return false;const s=construction.state;
 if(s.running){workspaceFeedback('Installation underway. Wait for this step to finish.');return false;}
 if(s.done){workspaceFeedback('The turbine is complete. You can simulate wind.');return false;}
 if(index!==s.index){workspaceFeedback(`${index<s.completed?'Already installed. ':''}Next: ${workspaceLabels[s.index]}.`);return false;}
 if(!construction.start(index))return false;workspaceFocusReturn=source==='workspace'&&document.activeElement===workspaceButton;workspaceFeedbackUntil=0;$('construction-workspace-feedback').hidden=true;constructionCameraFree=false;constructionUI();frameConstruction();return true;
}
workspaceButton.onclick=()=>requestConstructionStart(construction.state.index,'workspace');
function updateConstructionWorkspace(){
 const layer=$('construction-workspace');layer.hidden=!construction?.active;if(layer.hidden)return;
 const s=construction.state;if(performance.now()>workspaceFeedbackUntil)$('construction-workspace-feedback').hidden=true;
 workspaceButton.hidden=s.running||s.done;if(s.done){$('construction-action-leader').style.display='none';return;}
 const target=construction.getInteractionTargets()[s.index];if(!target)return;
 workspaceButton.disabled=s.running;workspaceButton.dataset.step=String(s.index);workspaceButton.dataset.component=target.id;
 workspaceButton.textContent=workspaceLabels[s.index];workspaceButton.setAttribute('aria-label',`${workspaceLabels[s.index]}, step ${s.index+1} of 10`);
 const ndc=target.anchor.clone().project(camera),point={x:(ndc.x*.5+.5)*width,y:(-.5*ndc.y+.5)*height};workspaceRay.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),camera);
 const hit=construction.pick(workspaceRay),visible=ndc.z>=-1&&ndc.z<=1&&point.x>=0&&point.x<=width&&point.y>=0&&point.y<=height&&hit?.index===s.index;
 const vr=$('viewer').getBoundingClientRect(),pr=panel.getBoundingClientRect(),bw=workspaceButton.offsetWidth||170,bh=workspaceButton.offsetHeight||44,base={l:12,t:$('construction-workspace-feedback').hidden?66:110,r:width-12,b:height-20},block={l:pr.left-vr.left-8,t:pr.top-vr.top-8,r:pr.right-vr.left+8,b:pr.bottom-vr.top+8};
 const candidates=[{...base,r:Math.min(base.r,block.l)},{...base,l:Math.max(base.l,block.r)},{...base,b:Math.min(base.b,block.t)},{...base,t:Math.max(base.t,block.b)}].filter(r=>r.r-r.l>=bw&&r.b-r.t>=bh);
 candidates.sort((a,b)=>{const contains=r=>visible&&point.x>=r.l&&point.x<=r.r&&point.y>=r.t&&point.y<=r.b;return Number(contains(b))-Number(contains(a))||(b.r-b.l)*(b.b-b.t)-(a.r-a.l)*(a.b-a.t);});const safe=candidates[0]||base;
 const x=THREE.MathUtils.clamp(visible?point.x-bw/2:safe.l,safe.l,Math.max(safe.l,safe.r-bw)),y=THREE.MathUtils.clamp(visible?point.y-bh-18:safe.t,safe.t,Math.max(safe.t,safe.b-bh));
 workspaceButton.style.left=`${x}px`;workspaceButton.style.top=`${y}px`;workspaceButton.dataset.docked=String(!visible);
 const leader=$('construction-action-leader');leader.style.display=visible&&!s.running?'block':'none';if(visible){leader.querySelector('circle').setAttribute('cx',point.x);leader.querySelector('circle').setAttribute('cy',point.y);leader.querySelector('path').setAttribute('d',`M${point.x},${point.y} L${x+bw/2},${y+bh}`);}
 if(!s.running&&workspaceFocusReturn&&(document.activeElement===document.body||document.activeElement===workspaceButton)){workspaceButton.focus({preventScroll:true});workspaceFocusReturn=false;}
}
function constructionPickAt(x,y){const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1),camera);return construction.pick(ray);}

try{
 model=createWindTurbine();scene=new THREE.Scene();scene.background=new THREE.Color(0xedf1f4);scene.add(model.root);scene.add(new THREE.HemisphereLight(0xffffff,0x748895,2.5));const key=new THREE.DirectionalLight(0xffead6,3.1);key.position.set(12,38,22);scene.add(key);const fill=new THREE.DirectionalLight(0xc5dcee,1.4);fill.position.set(-15,24,-14);scene.add(fill);
 const ground=new THREE.Mesh(new THREE.CircleGeometry(8,64),new THREE.MeshStandardMaterial({color:0xdce4e7,roughness:.9}));ground.rotation.x=-Math.PI/2;ground.position.y=-.015;scene.add(ground);
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;$('canvas-container').append(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);clearConstructionPointer();$('construction-workspace').hidden=true;$('loading').hidden=true;$('viewer-error').hidden=false;});renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Wind turbine. Drag to orbit, pinch or scroll to zoom. Click components to inspect. Arrow keys orbit; plus and minus zoom.');
 camera=new THREE.PerspectiveCamera(38,1,.1,600);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=1.3;controls.maxDistance=120;controls.maxPolarAngle=Math.PI*.92;controls.addEventListener('start',()=>{fit=null;constructionCameraFree=true;});
 const resize=new ResizeObserver(()=>{width=$('viewer').clientWidth;height=$('viewer').clientHeight;renderer.setSize(width,height);camera.aspect=width/height;camera.clearViewOffset();camera.updateProjectionMatrix();clampPanel();if(construction?.active){if(!constructionCameraFree)frameConstruction(true);}else frameParts(inspectionIds(),true);});resize.observe($('viewer'));
 let down=null,pointers=new Set(),multi=false,dragged=false;
 renderer.domElement.onpointerdown=e=>{if(e.pointerType==='touch')clearConstructionPointer();else constructionPointer={x:e.clientX,y:e.clientY};pointers.add(e.pointerId);if(pointers.size>1)multi=true;down={x:e.clientX,y:e.clientY};dragged=false;};renderer.domElement.onpointerup=e=>{pointers.delete(e.pointerId);const valid=down&&!dragged&&!multi&&e.button===0&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6;if(!pointers.size)multi=false;if(!valid){down=null;return;}if(construction?.active){const hit=constructionPickAt(e.clientX,e.clientY);if(hit)requestConstructionStart(hit.index,'mesh');down=null;return;}const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hit=ray.intersectObjects(model.selectable,false).find(h=>!state.inside||!model.parts.get(h.object.userData.partId)?.shell);if(hit)select(hit.object.userData.partId);down=null;};renderer.domElement.onpointermove=e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)dragged=true;if(e.pointerType==='touch')clearConstructionPointer();else if(construction?.active)constructionPointer={x:e.clientX,y:e.clientY};updateConstructionPointer();if(!construction?.active||pointers.size)return;const hit=constructionPickAt(e.clientX,e.clientY);construction.setHovered(hit?.index??-1);renderer.domElement.title=hit?workspaceLabels[hit.index]:'';renderer.domElement.style.cursor=construction.state.running?'grab':hit?'pointer':'grab';};renderer.domElement.onpointerleave=()=>{clearConstructionPointer();construction?.setHovered(-1);if(renderer)renderer.domElement.style.cursor='';};renderer.domElement.onpointercancel=e=>{clearConstructionPointer();pointers.delete(e.pointerId);down=null;if(!pointers.size)multi=false;};
 renderer.domElement.onkeydown=e=>{if(e.key==='Escape'){if(construction?.active){constructionCameraFree=false;frameConstruction();}else{select(null);frameParts(model.regions[state.view]);}return;}const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));if(e.key==='+'||e.key==='=')s.radius*=.85;else if(e.key==='-')s.radius*=1.15;else if(e.key==='ArrowLeft')s.theta-=.12;else if(e.key==='ArrowRight')s.theta+=.12;else if(e.key==='ArrowUp')s.phi-=.1;else if(e.key==='ArrowDown')s.phi+=.1;else return;e.preventDefault();constructionCameraFree=true;fit=null;s.phi=THREE.MathUtils.clamp(s.phi,.05,Math.PI*.92);s.radius=THREE.MathUtils.clamp(s.radius,controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));controls.update();};
 construction=createWindConstruction({model,scene});
 let operationOpened=false;operationPanel=attachOperationPanel({model,scene,onMode:mode=>{
 const wasConstructing=construction.active;
 if(mode==='construction'&&!wasConstructing){constructionSaved={...state};constructionSavedCamera={position:camera.position.clone(),target:controls.target.clone(),exposure:renderer.toneMappingExposure};renderer.toneMappingExposure=1.04;state.running=false;state.target=state.explosion=0;state.selected=null;state.inside=false;constructionCameraFree=false;construction.enter();constructionUI();}
 else if(mode!=='construction'&&wasConstructing){construction.exit();Object.assign(state,constructionSaved);appearance();}
 ground.visible=mode!=='construction';controls.maxDistance=mode==='construction'?280:120;document.body.classList.toggle('constructing',mode==='construction');panel.classList.toggle('construction-mode',mode==='construction');panel.classList.toggle('operation-mode',mode==='operation');
 $('construction-workspace').hidden=mode!=='construction';if(mode!=='construction'){clearConstructionPointer();workspaceFocusReturn=false;workspaceFeedbackUntil=0;renderer.domElement.style.cursor='';renderer.domElement.title='';}sequenceList.hidden=mode!=='construction';$('parts-list').hidden=mode==='construction';document.querySelector('.list-heading').textContent=mode==='construction'?'Construction sequence':'Components';$('labels').hidden=mode==='construction'||!state.labels;
 state.running=mode==='operation';
 if(mode==='operation'){explode(0);if(!operationOpened||wasConstructing){operationOpened=true;setView('whole');}}
 $('rotor-run').textContent=state.running?'Pause rotor':'Spin rotor';$('rotor-run').setAttribute('aria-pressed',String(state.running));clampPanel();
 if(mode==='construction'){panelController.reveal();frameConstruction();}else if(wasConstructing){fit=null;camera.position.copy(constructionSavedCamera.position);controls.target.copy(constructionSavedCamera.target);renderer.toneMappingExposure=constructionSavedCamera.exposure;controls.update();}
 }});
 let last=performance.now();function tick(now){frame=requestAnimationFrame(tick);if(document.hidden){last=now;return;}const dt=Math.min((now-last)/1000,.05);last=now;const a=reduced.matches?1:1-Math.exp(-7*dt);state.explosion=THREE.MathUtils.lerp(state.explosion,state.target,a);if(construction.active){construction.update(dt,{reduced:reduced.matches});constructionUI();if(!constructionCameraFree)frameConstruction();}else{model.setExplosion(state.explosion);const operating=operationPanel.update(dt);model.update(dt,{running:state.running,reduced:reduced.matches,rotorRate:operating.rotorRate});}if(fit){const cameraEase=construction.active&&!reduced.matches?1-Math.exp(-4.2*dt):a;camera.position.lerp(fit.position,cameraEase);controls.target.lerp(fit.target,cameraEase);if(camera.position.distanceTo(fit.position)<.01)fit=null;}controls.update();updateConstructionWorkspace();updateConstructionPointer();renderer.render(scene,camera);
  if(state.labels&&!construction.active){const ids=state.selected?[state.selected]:{whole:['blades','nacelle','tower','rmu'],nacelle:['shaft','gearbox','generator','transformer','yaw'],tower:['platforms','lift','rmu'],rotor:['hub','pitch','blades']}[state.view],occupied=[];for(const[id,el]of labels){el.hidden=true;if(!ids.includes(id))continue;model.getAnchor(id,v);model.root.localToWorld(v);v.project(camera);const x=(v.x*.5+.5)*width,y=(-v.y*.5+.5)*height;if(v.z< -1||v.z>1||x<50||x>width-50||y<90||y>height-45||occupied.some(p=>Math.abs(x-p.x)<160&&Math.abs(y-p.y)<35))continue;el.style.left=`${x}px`;el.style.top=`${y}px`;el.hidden=false;occupied.push({x,y});}}
 }
 setView('whole');operationPanel.showSimulation();appearance();frame=requestAnimationFrame(tick);$('loading').hidden=true;
 window.addEventListener('pagehide',e=>{if(e.persisted)return;cancelAnimationFrame(frame);clearConstructionPointer();resize.disconnect();construction?.dispose();controls.dispose();renderer.dispose();},{once:true});
}catch(error){console.error(error);$('loading').hidden=true;$('viewer-error').hidden=false;}
