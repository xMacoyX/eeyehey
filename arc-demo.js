import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {interruptionState} from './arc-demo-state.js';

export function initArcDemo(button){
 const dialog=document.createElement('dialog');dialog.className='arc-dialog';dialog.setAttribute('aria-labelledby','arc-title');
 dialog.innerHTML=`<header class="arc-header"><div><h2 id="arc-title">Inside the interrupter</h2><p>AC pole cutaway</p></div><button class="arc-dismiss" aria-label="Close arc demonstration">×</button></header>
 <div class="arc-medium"><label for="arc-medium">Interrupting medium</label><select id="arc-medium"><option value="sf6">SF₆ — this breaker</option><option value="vacuum">Vacuum — comparison</option></select></div>
 <div class="arc-canvas" role="img" aria-label="3D cutaway showing fixed and moving contacts, the opening gap, and arc extinction"><div class="arc-key"><span>Upper: fixed contact</span><span>Lower: moving contact ↓</span><span>Violet strand: conducting arc</span></div><span class="arc-medium-label"></span></div>
 <div class="arc-explanation" aria-live="polite"><h3></h3><p></p></div>
 <div class="arc-playback"><button class="arc-replay">Replay opening</button><button class="arc-pause">Pause</button><label class="arc-scrub-label" for="arc-scrub">Sequence</label><input id="arc-scrub" type="range" min="0" max="100" step="1" value="0" aria-label="Interruption sequence"></div>

 <details class="arc-learn"><summary>Why does the arc go out?</summary><p>An arc is a conducting plasma, not a flame that needs oxygen. In vacuum it is sustained by contact-metal vapour. Near AC current zero, the vapour condenses and dielectric strength recovers. SF₆ flow removes heat; cooling and electron attachment help restore insulation. Successful interruption requires that the recovering gap withstand the returning voltage.</p><p><a href="https://library.e.abb.com/public/737de0b7f522f9b2c125728b00474780/75-78%201M720_ENG72dpi.pdf" target="_blank" rel="noreferrer">Technical reading: vacuum and SF₆ interruption</a></p></details>`;
 document.body.append(dialog);
 const el=s=>dialog.querySelector(s),host=el('.arc-canvas'),select=el('select'),scrub=el('input');
 let resizeObserver,failed=false,renderer,scene,camera,controls,moving,arc,gas,vapour,nozzle,chamber,playing=false,progress=0,previous=0,raf=0,lastStage='',medium='sf6';
 const stages={
  closed:['Contacts touching','Current flows through the closed metal contacts. There is no contact gap and no arc.'],
  separation:['Contacts separate · current continues','The contacts part under load. Current continues across the gap through a hot plasma arc.'],
  arc:['Arc persists before current zero',''],
  zero:['AC current zero · arc extinguishes',''],
  isolated:['Open gap · insulation recovered','The arc is gone. The insulating gap withstands the returning voltage in this successful interruption example.']
 };
 function build(){
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0xeaf0f3);host.prepend(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();showError();});
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(35,1,.1,100);camera.position.set(3,1.4,6);controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,-.15,0);controls.enablePan=false;controls.minDistance=3;controls.maxDistance=11;
  scene.add(new THREE.HemisphereLight(0xffffff,0x637789,2.5));const light=new THREE.DirectionalLight(0xffe4cc,3);light.position.set(3,4,5);scene.add(light);
  const copper=new THREE.MeshStandardMaterial({color:0xb87845,metalness:.65,roughness:.28}),steel=new THREE.MeshStandardMaterial({color:0x9eafbc,metalness:.6,roughness:.35});
  function cylinder(parent,r,h,y,material){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,48),material);m.position.y=y;parent.add(m);return m;}
  cylinder(scene,.34,1,.65,copper);cylinder(scene,.14,.6,1.45,steel);
  moving=new THREE.Group();scene.add(moving);cylinder(moving,.34,1,-.35,copper);cylinder(moving,.14,.65,-1.175,steel);
  chamber=new THREE.Mesh(new THREE.CylinderGeometry(.79,.79,3.6,48,1,true,Math.PI/2,Math.PI),new THREE.MeshStandardMaterial({color:0xbed3df,side:THREE.DoubleSide,transparent:true,opacity:.32,depthWrite:false}));chamber.position.y=-.25;scene.add(chamber);
  for(const y of [-2.05,1.55]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.79,.045,12,64),steel);ring.rotation.x=Math.PI/2;ring.position.y=y;scene.add(ring);}
  nozzle=new THREE.Mesh(new THREE.LatheGeometry([[.57,-.5],[.47,-.15],[.39,.05],[.41,.25]].map(([x,y])=>new THREE.Vector2(x,y)),48,Math.PI/2,Math.PI),new THREE.MeshStandardMaterial({color:0xfaf5e9,side:THREE.DoubleSide,roughness:.7}));scene.add(nozzle);
  arc=new THREE.Group();scene.add(arc);const glow=new THREE.MeshBasicMaterial({color:0xffb448,transparent:true,opacity:.35,depthWrite:false}),core=new THREE.MeshBasicMaterial({color:0x9732c9});
  for(let i=0;i<12;i++){const segment=new THREE.Group();for(const [radius,mat]of [[.064,glow],[.029,core]])segment.add(new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,1,10),mat));arc.add(segment);}
  gas=new THREE.Group();scene.add(gas);const gasMat=new THREE.MeshBasicMaterial({color:0x1885a5,transparent:true,opacity:.75});for(let i=0;i<18;i++)gas.add(new THREE.Mesh(new THREE.ConeGeometry(.035,.12,8),gasMat));
  vapour=new THREE.Group();scene.add(vapour);const vapourMat=new THREE.MeshBasicMaterial({color:0x9a6fbc,transparent:true,opacity:.7});for(let i=0;i<32;i++)vapour.add(new THREE.Mesh(new THREE.SphereGeometry(.017,6,6),vapourMat));
  resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);controls.addEventListener('change',()=>{if(!playing)render();});resize();
 }
 function resize(){if(!renderer||failed)return;const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);}
 function render(){if(!renderer||failed)return;const s=interruptionState(progress,medium),gap=.95*s.gap;moving.position.y=-gap;arc.visible=s.arc;gas.visible=s.flow;vapour.visible=s.vapour;nozzle.visible=medium==='sf6';
  const up=new THREE.Vector3(0,1,0);function arcPoint(f){return new THREE.Vector3(Math.sin(f*Math.PI)*Math.sin(f*22+progress*15)*.035,.15-gap+gap*f,Math.sin(f*Math.PI)*Math.cos(f*17)*.025);}
  for(let i=0;i<12;i++){const a=arcPoint(i/12),b=arcPoint((i+1)/12),m=arc.children[i];m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());m.scale.y=Math.max(.0001,a.distanceTo(b));}
  gas.children.forEach((m,i)=>{const f=(progress*3+i/18)%1,a=i*2.4,r=.20+.32*Math.abs(f-.5)*2;m.position.set(Math.cos(a)*r,.65-f*1.7,Math.sin(a)*r);m.rotation.z=Math.PI;});
  vapour.children.forEach((m,i)=>{const a=i*2.4,f=(i+.5)/32,settle=s.stage==='zero'?Math.min(1,(progress-.65)/.15):0;m.position.set(Math.cos(a)*(.12+f*.2),THREE.MathUtils.lerp(.15-gap+gap*f,f>.5?.15:.15-gap,settle),Math.sin(a)*(.12+f*.2));});
  const stageKey=medium+s.stage;if(stageKey!==lastStage){lastStage=stageKey;let [title,copy]=stages[s.stage];if(s.stage==='arc')copy=medium==='sf6'?'SF₆ flows through the nozzle, cooling the conducting arc.':'The vacuum contains no gas blast. Vapour from the hot contact metal sustains the arc; purple dots represent that vapour.';if(s.stage==='zero')copy=medium==='sf6'?'At AC current zero, the cooled arc extinguishes. SF₆ helps the gap recover dielectric strength and resist re-ignition.':'At AC current zero, the metal-vapour arc extinguishes. Vapour condenses on surrounding surfaces and the vacuum gap rapidly recovers dielectric strength.';el('.arc-explanation h3').textContent=title;el('.arc-explanation p').textContent=copy;}
  el('.arc-medium-label').textContent=medium==='sf6'?'SF₆ gas · blue arrows = flow':'Vacuum · purple dots = metal vapour';scrub.value=Math.round(progress*100);scrub.setAttribute('aria-valuetext',`${Math.round(progress*100)} percent — ${stages[s.stage][0]}`);renderer.render(scene,camera);
 }
 function tick(now){raf=0;if(!dialog.open||!playing)return;const dt=Math.min((now-previous)/1000,.1);previous=now;progress=Math.min(1,progress+dt/10);render();if(progress===1){playing=false;el('.arc-pause').textContent='Play';}else raf=requestAnimationFrame(tick);}
 function play(){if(failed||!renderer)return;if(progress===1)progress=0;playing=true;previous=performance.now();el('.arc-pause').textContent='Pause';cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);}
 function pause(){playing=false;cancelAnimationFrame(raf);el('.arc-pause').textContent='Play';}
 function release(){
  pause();resizeObserver?.disconnect();controls?.dispose();
  const geometries=new Set(),materials=new Set();scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of [o.material].flat())if(m)materials.add(m);});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer?.dispose();renderer?.domElement.remove();renderer=null;scene=null;
 }
 function showError(){
  failed=true;release();host.querySelector('.arc-viewer-error')?.remove();
  const message=document.createElement('div');message.className='arc-viewer-error';message.setAttribute('role','alert');
  message.innerHTML='<p>The arc viewer couldn’t start. Try again, or enable WebGL in your browser.</p><button type="button">Retry arc viewer</button>';
  message.querySelector('button').onclick=start;host.prepend(message);
 }
 function start(){
  if(!dialog.open)dialog.showModal();failed=false;host.querySelector('.arc-viewer-error')?.remove();lastStage='';
  try{if(!renderer)build();resize();render();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play();else pause();}catch{showError();}
 }
 button.onclick=start;
 window.addEventListener('pagehide',event=>{if(!event.persisted)release();});
 el('.arc-dismiss').onclick=()=>dialog.close();dialog.addEventListener('close',pause);
 select.onchange=()=>{medium=select.value;progress=0;render();if(playing)play();};scrub.oninput=()=>{pause();progress=Number(scrub.value)/100;render();};
 el('.arc-pause').onclick=()=>playing?pause():play();el('.arc-replay').onclick=()=>{progress=0;play();};
}
