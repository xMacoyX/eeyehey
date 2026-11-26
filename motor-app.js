import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {bindControlPanel} from './control-panel.js';
import {createMotorFieldDemo} from './motor-field-demo.js';
import {FIELD_SPEED} from './motor-induction.js';
import {createMotor,MOTOR_PARTS} from './motor-model.js';
const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const state={selected:null,inside:false,labels:true,explosion:0,target:0,running:false,angle:0};
const panel=$('motor-controls'),viewer=$('viewer'),buttons=new Map(),labels=new Map();
const panelController=bindControlPanel({panel,body:$('control-body'),handle:$('drag-controls'),collapse:$('collapse-controls'),home:$('controls-home'),viewer});
let model,scene,camera,renderer,controls,fit,frame,width=1,height=1,fieldDemo,demoActive=false,savedInspection;
const initialTitle=$('detail-title').textContent,initialDescription=$('detail-description').textContent;

function select(id){
 if(demoActive)setDemo(false);
 state.selected=id;const part=MOTOR_PARTS.find(p=>p.id===id);
 $('detail-title').textContent=part?.name??initialTitle;$('detail-description').textContent=part?.description??initialDescription;
 $('clear-selection').hidden=!id;
 for(const[key,button]of buttons)button.setAttribute('aria-pressed',String(key===id));
 model?.setAppearance(id,state.inside);if(id)panelController.reveal();
}
function fitView(instant=false){
 if(!model||!camera)return;
 model.setExplosion(state.target);const box=demoActive?new THREE.Box3(new THREE.Vector3(-1.85,-1.85,-1.35),new THREE.Vector3(1.85,1.85,1.75)):new THREE.Box3().setFromObject(model.root),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());model.setExplosion(state.explosion);
 const direction=(demoActive?new THREE.Vector3(.45,.2,1.55):new THREE.Vector3(1.1,.65,1.55)).normalize(),basis=new THREE.Matrix4().lookAt(direction,new THREE.Vector3(),new THREE.Vector3(0,1,0)),right=new THREE.Vector3().setFromMatrixColumn(basis,0),up=new THREE.Vector3().setFromMatrixColumn(basis,1);
 let w=0,h=0,d=0;
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const v=new THREE.Vector3(x*size.x/2,y*size.y/2,z*size.z/2);w=Math.max(w,Math.abs(v.dot(right)));h=Math.max(h,Math.abs(v.dot(up)));d=Math.max(d,Math.abs(v.dot(direction)));}
 const expanded=!$('control-body').hidden,mobile=innerWidth<=1000,reserve=expanded&&!mobile?Math.min(panel.offsetWidth+32,width*.48):0;
 const top=85,bottom=mobile&&expanded?Math.min(panel.offsetHeight+45,height*.49):44,tan=Math.tan(camera.fov*Math.PI/360);
 const distance=Math.max(h/(tan*Math.max(height-top-bottom,height*.35)/height),w/(tan*camera.aspect*Math.max(width-reserve-48,width*.4)/width))*1.08+d;
 const target=center.clone().addScaledVector(right,distance*tan*camera.aspect*reserve/width).addScaledVector(up,-distance*tan*(bottom-top)/height);
 fit={target,position:target.clone().addScaledVector(direction,distance)};
 if(instant||reduced.matches){camera.position.copy(fit.position);controls.target.copy(target);fit=null;controls.update();}
}
function setRunning(value){state.running=value;$('rotor-run').textContent=value?'Pause rotor':'Spin rotor';$('rotor-run').setAttribute('aria-pressed',String(value));}
function explode(value){state.target=value/100;$('explosion').value=value;$('explosion-value').textContent=`${value}%`;if(value>0)setRunning(false);$('rotor-run').disabled=value>0;$('motion-note').textContent=value>0?'Assemble to spin the rotor.':'';$('motion-note').hidden=value<=0;fitView();}
for(const p of MOTOR_PARTS){
 const button=document.createElement('button');button.textContent=p.name;button.style.setProperty('--color',p.color);button.setAttribute('aria-pressed','false');button.onclick=()=>select(state.selected===p.id?null:p.id);$('parts-list').append(button);buttons.set(p.id,button);
 const label=document.createElement('button');label.className='wind-label';label.textContent=p.name;label.onclick=()=>select(p.id);$('labels').append(label);labels.set(p.id,label);
}
$('labels-toggle').onclick=()=>{state.labels=!state.labels;$('labels-toggle').setAttribute('aria-pressed',String(state.labels));$('labels').hidden=!state.labels;};
$('inside').onclick=()=>{state.inside=!state.inside;$('inside').setAttribute('aria-pressed',String(state.inside));model.setAppearance(state.selected,state.inside);};
$('explosion').oninput=e=>explode(Number(e.target.value));$('assemble').onclick=()=>explode(0);$('expand').onclick=()=>explode(100);
$('rotor-run').onclick=()=>{if(state.explosion>.01||state.target>0)return;setRunning(!state.running);};
$('clear-selection').onclick=()=>select(null);$('clear').onclick=()=>{if(!demoActive)select(null);fitView();};
function zoom(factor){if(!camera)return;fit=null;const offset=camera.position.clone().sub(controls.target);offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);controls.update();}
$('zoom-in').onclick=()=>zoom(.85);$('zoom-out').onclick=()=>zoom(1.18);
const demoSteps=[
 ['The stator creates a rotating field','Three alternating currents rise and fall at different times. Together they create the rotating blue magnetic field. The copper coils stay still; the field moves. Rotor effects are hidden for this first step.'],
 ['The field induces rotor current','The moving field induces voltage in the closed rotor cage. Orange arrows show current along the bars and through the end rings, with opposite flow on opposite sides. The rotor is held still in this step so you can follow the current.'],
 ['Current and field produce torque','Rotor current interacts with the magnetic field, producing the green turning forces. The rotor follows the field but stays slower. This difference, called slip, keeps induction going. At the same speed as the field, induced current and motor torque would disappear in this ideal model.']
];
function syncDemo(){
 const step=fieldDemo.state.step;
 $('demo-step-count').textContent=`Step ${step+1} of 3`;$('demo-title').textContent=demoSteps[step][0];$('demo-description').textContent=demoSteps[step][1];
 for(const button of document.querySelectorAll('[data-demo-step]')){if(Number(button.dataset.demoStep)===step)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');}
 $('phase-readings').hidden=step!==0;$('current-legend').hidden=step===0;$('force-legend').hidden=step!==2;$('demo-speeds').hidden=step!==2;
 $('demo-next').textContent=step===0?'Next: induced current →':step===1?'Next: rotor motion →':'Back to inspection';
 $('demo-pause').textContent=fieldDemo.state.playing?'Pause demo':'Play demo';$('demo-pause').setAttribute('aria-pressed',String(fieldDemo.state.playing));
}
function setDemo(value){
 if(value===demoActive||!fieldDemo)return;
 if(value){
  savedInspection={...state,position:camera.position.clone(),targetPoint:controls.target.clone(),visibility:new Map([...model.parts].map(([id,p])=>[id,p.groups.map(g=>g.visible)]))};
  select(null);setRunning(false);state.explosion=state.target=0;model.setExplosion(0);
  demoActive=true;fieldDemo.reset();fieldDemo.state.playing=!reduced.matches;fieldDemo.root.visible=true;
  for(const[id,part]of model.parts){for(const group of part.groups)group.visible=['stator','windings','rotor','cage'].includes(id);for(const material of part.materials.values()){material.opacity={stator:.08,windings:.3,rotor:.12,cage:.88}[id]??1;material.transparent=material.opacity<1;material.depthWrite=!material.transparent;material.emissive.set(0);}}
  for(const part of model.parts.values())for(const mesh of part.meshes)if(mesh.userData.electricalConnection)mesh.visible=false;
  $('labels').hidden=true;
 }else{
  demoActive=false;fieldDemo.root.visible=false;
  for(const part of model.parts.values())for(const mesh of part.meshes)if(mesh.userData.electricalConnection)mesh.visible=true;
  for(const[id,part]of model.parts)part.groups.forEach((group,i)=>group.visible=savedInspection.visibility.get(id)[i]);
  const {position,targetPoint,visibility,...previous}=savedInspection;Object.assign(state,previous);
  model.setExplosion(state.explosion);model.setRotorAngle(state.angle);select(state.selected);setRunning(state.running);
  $('inside').setAttribute('aria-pressed',String(state.inside));$('labels-toggle').setAttribute('aria-pressed',String(state.labels));$('labels').hidden=!state.labels;
  $('explosion').value=state.target*100;$('explosion-value').textContent=`${Math.round(state.target*100)}%`;
  $('rotor-run').disabled=state.target>0;$('motion-note').textContent=state.target>0?'Assemble to spin the rotor.':'';$('motion-note').hidden=state.target<=0;
  fit=null;camera.position.copy(position);controls.target.copy(targetPoint);controls.update();
 }
 renderer.domElement.setAttribute('aria-label',value?'Induction motor working principle. Blue shows the rotating magnetic field, orange shows induced current, green shows turning forces. Drag to orbit, pinch or scroll to zoom. Arrow keys orbit; plus and minus zoom.':'Three-phase induction motor. Drag to orbit, pinch or scroll to zoom. Select a component to inspect. Arrow keys orbit; plus and minus zoom.');
 $('motor-inspection').hidden=value;$('motor-principle').hidden=!value;
 syncModeTabs();
 if(value)syncDemo();panelController.reveal();if(value)fitView();
}
const modes=['motor-inspect-tab','motor-demo-tab'];
function syncModeTabs(){
 const current=demoActive?1:0;
 modes.forEach((id,i)=>{$(id).setAttribute('aria-selected',String(i===current));$(id).tabIndex=i===current?0:-1;});
 $('motor-inspection').hidden=current!==0;$('motor-principle').hidden=current!==1;
}
function chooseMode(index){setDemo(index===1);}
modes.forEach((id,index)=>{
 $(id).onclick=()=>chooseMode(index);
 $(id).onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?modes.length-1:(index+(e.key==='ArrowRight'?1:modes.length-1))%modes.length;chooseMode(next);$(modes[next]).focus();};
});
for(const button of document.querySelectorAll('[data-demo-step]'))button.onclick=()=>{fieldDemo.state.step=Number(button.dataset.demoStep);if(fieldDemo.state.step<2)fieldDemo.state.rotorSpeed=0;syncDemo();};
$('demo-next').onclick=()=>{if(fieldDemo.state.step===2){setDemo(false);$('motor-inspect-tab').focus();}else{fieldDemo.state.step++;syncDemo();}};
$('demo-pause').onclick=()=>{fieldDemo.state.playing=!fieldDemo.state.playing;syncDemo();};
$('demo-restart').onclick=()=>{const playing=fieldDemo.state.playing;fieldDemo.reset();fieldDemo.state.playing=playing;syncDemo();};
try{
 model=createMotor();scene=new THREE.Scene();scene.background=new THREE.Color(0xedf1f4);scene.add(model.root,new THREE.HemisphereLight(0xffffff,0x728696,2.8));fieldDemo=createMotorFieldDemo(model);scene.add(fieldDemo.root);
 const key=new THREE.DirectionalLight(0xffebd5,3);key.position.set(5,9,8);scene.add(key);const fill=new THREE.DirectionalLight(0xc8e2ef,1.4);fill.position.set(-5,3,-7);scene.add(fill);
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;viewer.querySelector('#canvas-container').append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);$('loading').hidden=true;$('viewer-error').hidden=false;});renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Three-phase induction motor. Drag to orbit, pinch or scroll to zoom. Select a component to inspect. Arrow keys orbit; plus and minus zoom.');
 camera=new THREE.PerspectiveCamera(38,1,.1,200);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=2;controls.maxDistance=80;controls.addEventListener('start',()=>fit=null);
 const resize=new ResizeObserver(()=>{width=viewer.clientWidth;height=viewer.clientHeight;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();panelController.clamp();fitView(true);});resize.observe(viewer);
 const ray=new THREE.Raycaster(),anchor=new THREE.Vector3();let start=null,multi=false;const pointers=new Set();
 renderer.domElement.addEventListener('pointerdown',e=>{pointers.add(e.pointerId);if(pointers.size>1)multi=true;start={x:e.clientX,y:e.clientY};});
 renderer.domElement.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);const click=start&&!multi&&e.button===0&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6;if(!pointers.size)multi=false;start=null;if(!click||demoActive)return;const rect=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const hit=ray.intersectObjects(model.selectable,false).find(h=>!state.inside||!model.parts.get(h.object.userData.partId).shell);if(hit)select(hit.object.userData.partId);});
 renderer.domElement.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);start=null;if(!pointers.size)multi=false;});
 renderer.domElement.addEventListener('keydown',e=>{if(e.key==='Escape'){if(demoActive)setDemo(false);else select(null);return;}if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?1.18:.85);return;}const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));if(e.key==='ArrowLeft')s.theta-=.12;else if(e.key==='ArrowRight')s.theta+=.12;else if(e.key==='ArrowUp')s.phi-=.1;else if(e.key==='ArrowDown')s.phi+=.1;else return;e.preventDefault();fit=null;s.phi=THREE.MathUtils.clamp(s.phi,.05,Math.PI-.05);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));controls.update();});
 let last=performance.now(),lastReadout=0;
 function tick(now){frame=requestAnimationFrame(tick);if(document.hidden){last=now;return;}const dt=Math.min((now-last)/1000,.05);last=now;const ease=reduced.matches?1:1-Math.exp(-8*dt);state.explosion=THREE.MathUtils.lerp(state.explosion,state.target,ease);model.setExplosion(state.explosion);if(demoActive){const sample=fieldDemo.update(dt);if(now-lastReadout>120){lastReadout=now;for(const [i,phase]of ['a','b','c'].entries()){const value=sample.phases[i],text=(Math.abs(value)<.05?0:value).toFixed(1),output=$('phase-'+phase+'-value');if(output.textContent!==text){$('phase-'+phase).value=value;output.textContent=text;}}const speed=Number((fieldDemo.state.rotorSpeed/FIELD_SPEED).toFixed(2));if($('rotor-speed-meter').value!==speed)$('rotor-speed-meter').value=speed;}}else if(state.running){state.angle+=dt*.9;model.setRotorAngle(state.angle);}if(fit){camera.position.lerp(fit.position,ease);controls.target.lerp(fit.target,ease);if(camera.position.distanceTo(fit.position)<.01)fit=null;}controls.update();renderer.render(scene,camera);
  if(state.labels&&!demoActive){const shown=state.selected?[state.selected]:state.target>0?['housing','stator','windings','rotor','front','fanCover']:state.inside?['windings','rotor','shaft','terminal']:['housing','shaft','terminal','fanCover'];const occupied=[];for(const[id,label]of labels){label.hidden=true;if(!shown.includes(id))continue;model.getAnchor(id,anchor);model.root.localToWorld(anchor);anchor.project(camera);const x=(anchor.x*.5+.5)*width,y=(-anchor.y*.5+.5)*height;if(anchor.z< -1||anchor.z>1||x<60||x>width-60||y<95||y>height-40||occupied.some(p=>Math.abs(x-p.x)<150&&Math.abs(y-p.y)<38))continue;label.hidden=false;label.style.left=`${x}px`;label.style.top=`${y}px`;occupied.push({x,y});}}
 }
 fitView(true);frame=requestAnimationFrame(tick);$('loading').hidden=true;
 window.addEventListener('pagehide',e=>{if(e.persisted)return;cancelAnimationFrame(frame);resize.disconnect();controls.dispose();fieldDemo.dispose();renderer.dispose();},{once:true});
}catch(error){console.error(error);$('loading').hidden=true;$('viewer-error').hidden=false;}
