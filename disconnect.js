import * as THREE from 'three';
import {createKit,SUBSTATION_PEDESTAL_RISE} from './model-kit.js';
import {createDisconnectOperation} from './disconnect-operation.js';

const p=(id,name,color,material,description,shell=false)=>({id,name,color,material,description,shell});
export const SWITCH_PARTS=[
 p('frame','Mounting frame','#83959f','Galvanized steel','A common frame supports the three phase switches and the motor-operator enclosure.'),
 p('drive','Motor & mechanical linkage','#75918e','Steel · Geared motor','The geared motor drives a vertical operating shaft, crank arms and gang rods. All three phases open and close together.'),
 p('posts','Rotating insulators','#c0b39e','Porcelain','Two insulating posts per phase rotate with the blades to create the center-break opening.',true),
 p('blades','Switch blades','#9cabb2','Aluminum alloy','Paired arms turn 90 degrees in opposite directions. This demonstrates off-load isolation; it does not interrupt load or fault current.'),
 p('contacts','Contact jaws & terminals','#bb8554','Copper alloy · Silver contacts','The center tongue enters spring-loaded contact fingers when closed. Stationary outer terminals feed each rotating blade through a short connection.'),
 p('enclosure','Outdoor control enclosure','#b7c1c6','Powder-coated steel','NEMA Type 4-style welded enclosure with a drip hood, mounting feet, door seal and bottom cable glands.',true),
 p('door','Hinged door & operators','#b7c1c6','Steel · Gasket · 22 mm-style operators','Quarter-turn latches secure the gasketed door. Open/Close pushbuttons, position lamps and a maintained Local/Remote selector operate the demonstration.',true),
 p('controls','Control panel & terminals','#6d8290','DIN rail · Contactors · Copper','A mounting plate carries motor protection, reversing contactors, auxiliary relays, terminal blocks, slotted wiring duct and an anti-condensation heater.')
];

export function createDisconnect(){
 const k=createKit(SWITCH_PARTS,{pedestalRise:SUBSTATION_PEDESTAL_RISE}),{part,box,cyl,ring,line,beam,insulator,stand}=k;
 const operation=createDisconnectOperation(),rotating=[],cranks=[],rods=[],actions=[];
 const frame=part('frame',[0,0,0],[3,1.4,1]);
 for(const x of [-3,0,3]){stand(frame,x,0,1.1);box(frame,.45,.22,3.7,'dark',[x,1.45,0]);}
 box(frame,7.3,.18,.3,'steel',[0,1.31,0]);
 const drive=part('drive',[0,0,1.25],[0,1.66,1.4]);
 // Cranks on both rotating-post banks drive two full-width gang rods.
 for(const sign of [-1,1]){
  const rod=beam(drive,[-3+.24,1.66,sign*1.4],[3+.24,1.66,sign*1.4],.055,'steel');rods.push({mesh:rod,origin:rod.position.clone(),sign});
  for(const x of [-3,0,3]){const crank=box(drive,.34,.065,.11,'steel',[x+.12,1.65,sign*1.4]);cranks.push({mesh:crank,pivot:new THREE.Vector3(x,1.65,sign*1.4),sign});cyl(drive,.1,.15,'steel',[x,1.66,sign*1.4]);}
 }
 line(drive,[[0,1.6,-1.4],[.35,1.6,0],[0,1.6,1.4]],.035,'steel');
 for(const x of [-3,0,3])for(const sign of [-1,1]){
  const pivot=new THREE.Vector3(x,0,sign*1.4);
  const post=part('posts',[sign*.25,1.15,sign*.85],[x,2.9,sign*1.4]);insulator(post,{x,z:sign*1.4,bottom:1.7,height:2.44,radius:.35,sheds:16});rotating.push({group:post,pivot,sign});
  const blade=part('blades',[0,2.5,sign*.55],[x,4.31,sign*.6]);box(blade,.15,.13,1.38,'steel',[x,4.3,sign*.73]);cyl(blade,.21,.14,'steel',[x,4.25,sign*1.4]);rotating.push({group:blade,pivot,sign});
  const outer=part('contacts',[sign*.55,3.8,sign*.65],[x,4.32,sign*1.58]);box(outer,.33,.1,.37,'steel',[x,4.28,sign*1.58]);k.terminal(outer,[x,4.335,sign*1.58],.05);k.terminal(blade,[x,4.365,sign*1.4],.05);
  k.cable(outer,[[x,4.365,sign*1.4],[x+.18,4.4,sign*1.5],[x,4.335,sign*1.58]],.028,'copper',blade,outer);
  const jaw=part('contacts',[0,2.5,sign*.55]);rotating.push({group:jaw,pivot,sign});
  if(sign===1){for(const dx of [-.1,.1]){box(jaw,.05,.17,.32,'brass',[x+dx,4.31,.015]);box(jaw,.025,.13,.2,'steel',[x+dx,4.31,-.025]);}box(jaw,.25,.06,.11,'copper',[x,4.31,.15]);}
  else box(jaw,.17,.085,.3,'copper',[x,4.31,-.06]);
  k.terminal(jaw,[x,4.38,sign*.15],.024);
 }
 // Approx. 600 x 400 x 250 mm proportions, enlarged with the schematic equipment.
 const bx=1.5,by=1.32-SUBSTATION_PEDESTAL_RISE,bz=2.18,w=1.02,h=1.52,d=.62,front=bz+d/2+.025;
 const enclosure=part('enclosure',[1.5,0,.8],[bx,by,bz]);
 for(const dx of [-.38,.38]){box(frame,.11,.8,.12,'steel',[bx+dx,.52-SUBSTATION_PEDESTAL_RISE,bz-.24]);box(enclosure,.15,.19,.055,'steel',[bx+dx,by-h/2-.045,bz-d/2]);box(enclosure,.15,.19,.055,'steel',[bx+dx,by+h/2+.045,bz-d/2]);}
 box(enclosure,w,h,.035,0xb5bfc3,[bx,by,bz-d/2]);
 for(const dx of [-w/2,w/2])box(enclosure,.035,h,d,0xb5bfc3,[bx+dx,by,bz]);
 for(const dy of [-h/2,h/2])box(enclosure,w,.035,d,0xb5bfc3,[bx,by+dy,bz]);
 box(enclosure,w+.14,.045,d+.15,'steel',[bx,by+h/2+.055,bz+.015]);box(enclosure,w+.14,.09,.03,'steel',[bx,by+h/2+.014,front+.055]);
 for(const dx of [-w/2+.04,w/2-.04])box(enclosure,.034,h-.07,.025,'rubber',[bx+dx,by,front-.017]);
 for(const dy of [-h/2+.04,h/2-.04])box(enclosure,w-.08,.034,.025,'rubber',[bx,by+dy,front-.017]);
 for(const dx of [-.31,0,.31]){box(frame,.14,.18,.14,'steel',[bx+dx,.09-SUBSTATION_PEDESTAL_RISE,bz-.3]);cyl(enclosure,.06,.1,'steel',[bx+dx,by-h/2-.05,bz]);cyl(enclosure,.043,.085,'rubber',[bx+dx,by-h/2-.13,bz]);line(enclosure,[[bx+dx,by-h/2-.16,bz],[bx+dx,.22-SUBSTATION_PEDESTAL_RISE,bz],[bx+dx,.18-SUBSTATION_PEDESTAL_RISE,bz-.3]],.02,'steel');}
 const door=part('door',[1.5,0,.8],[bx,by,front]),doorPivot=new THREE.Vector3(bx-w/2-.025,by,front);
 box(door,w+.015,h+.015,.045,0xc3cbcd,[bx,by,front]);
 for(let j=0;j<13;j++)cyl(door,.033,.094,'steel',[doorPivot.x,by-h/2+.09+j*.112,front]);
 for(const y of [by-.53,by+.53]){const latch=cyl(door,.052,.025,'steel',[bx+.4,y,front+.035],[Math.PI/2,0,0]);box(door,.052,.01,.012,'dark',[bx+.4,y,front+.052]);latch.userData.controlAction='door';actions.push(latch);}
 function label(g,text,width,height,position,bg='#d4dbdb',fg='#263b45'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.fillStyle=fg;ctx.font='600 48px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,66,494);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mesh=k.mesh(g,new THREE.PlaneGeometry(width,height),'white',position);mesh.material=new THREE.MeshStandardMaterial({map:texture,roughness:.8});k.finish().parts.get(g.userData.partId).materials.set(`legend:${text}`,mesh.material);return mesh;
 }
 label(door,'DS-01 · MOTOR OPERATOR',.79,.1,[bx,by+.6,front+.026]);
 const lamps={};for(const [key,dx,color]of [['open',-.23,0x489e6c],['closed',.23,0xc44739]]){
  cyl(door,.073,.037,'dark',[bx+dx,by+.32,front+.046],[Math.PI/2,0,0]);const lens=cyl(door,.055,.043,color,[bx+dx,by+.32,front+.067],[Math.PI/2,0,0]);lens.material=lens.material.clone();k.finish().parts.get('door').materials.set(`lamp:${key}`,lens.material);lamps[key]=lens;label(door,key.toUpperCase(),.32,.065,[bx+dx,by+.435,front+.027]);
 }
 function pushbutton(action,dx,color){cyl(door,.081,.045,'steel',[bx+dx,by+.005,front+.05],[Math.PI/2,0,0]);const button=cyl(door,.059,.053,color,[bx+dx,by+.005,front+.086],[Math.PI/2,0,0]);button.userData.controlAction=action;actions.push(button);label(door,action.toUpperCase(),.33,.065,[bx+dx,by+.13,front+.028]);}
 pushbutton('open',-.23,0x3b8b5b);pushbutton('close',.23,0xb84d40);
 label(door,'LOCAL    /    REMOTE',.72,.065,[bx,by-.19,front+.028]);
 cyl(door,.099,.04,'steel',[bx,by-.33,front+.048],[Math.PI/2,0,0]);const selector=box(door,.043,.148,.065,'rubber',[bx,by-.33,front+.089],.009);selector.userData.controlAction='mode';actions.push(selector);selector.rotation.z=-.65;
 label(door,'DISCONNECT · OFF-LOAD',.73,.07,[bx,by-.6,front+.028]);
 // Removable internal plate, DIN rails, fuses, contactors and a thermostatic heater.
 const controls=part('controls',[1.5,.12,1.8],[bx,by,bz]);box(controls,.87,1.34,.025,'steel',[bx,by,bz-.21]);
 for(const dy of [-.31,.13,.48])box(controls,.71,.055,.038,'white',[bx,by+dy,bz-.17]);
 for(const dx of [-.37,.37]){box(controls,.08,1.2,.09,'dark',[bx+dx,by,bz-.12]);for(let i=0;i<18;i++)box(controls,.085,.012,.013,'steel',[bx+dx,by-.55+i*.065,bz-.068],0);}
 for(const dx of [-.17,.15]){box(controls,.23,.27,.17,'dark',[bx+dx,by+.13,bz-.075]);box(controls,.16,.1,.02,'white',[bx+dx,by+.15,bz+.02]);label(controls,dx<0?'K1 OPEN':'K2 CLOSE',.21,.045,[bx+dx,by+.24,bz+.013]);}
 for(const dx of [-.23,-.07,.13]){box(controls,.11,.17,.12,'white',[bx+dx,by+.48,bz-.095]);box(controls,.06,.055,.045,'dark',[bx+dx,by+.48,bz-.015]);}
 for(let i=0;i<10;i++){const x=bx-.28+i*.062;box(controls,.052,.13,.095,i===9?0x699063:'polymer',[x,by-.31,bz-.105]);k.terminal(controls,[x,by-.275,bz-.046],.012,[0,0,1]);}
 box(controls,.27,.19,.12,'dark',[bx+.14,by-.53,bz-.09]);for(let i=0;i<6;i++)box(controls,.024,.17,.04,'steel',[bx+.035+i*.041,by-.53,bz-.015]);
 for(const dx of [-.17,.15])for(const shift of [-.045,.045])k.cable(controls,[[bx+dx+shift,by-.005,bz-.005],[bx+dx+shift,by-.17,bz-.035],[bx+dx+shift,by-.265,bz-.06]],.008,'rubber',controls,controls);
 cyl(enclosure,.06,.1,'steel',[bx-.23,by+h/2+.055,bz+.16]);cyl(drive,.095,.25,'dark',[bx-.23,by-.55,bz+.15]);box(drive,.22,.16,.19,'steel',[bx-.23,by-.33,bz+.16]);// A vertical shaft rises between phases, then turns below the porcelain into the gang drive.
 const shaftPoints=[[bx-.23,by-.25,bz+.16],[bx-.23,1.46,bz+.16],[bx-.23,1.56,bz+.16],[bx-.33,1.56,bz+.16],[.1,1.56,bz+.16],[0,1.56,bz+.16],[0,1.56,bz+.06],[0,1.56,1.5],[0,1.56,1.4],[0,1.66,1.4]];
 const shaft=line(drive,shaftPoints,.035,'steel');shaft.userData.operatingShaft=true;
 k.terminal(enclosure,[bx-.39,by-.59,bz+.05],.025,[0,0,1]);k.terminal(door,[bx-.37,by-.59,front-.031],.025,[0,0,1]);k.cable(door,[[bx-.37,by-.59,front-.031],[bx-.46,by-.6,bz+.12],[bx-.39,by-.59,bz+.05]],.01,0x76934b,door,enclosure);
 const model=k.finish(),explode=model.setExplosion,appearance=model.setAppearance;
 let expansion=0,doorAmount=0;
 function around(group,pivot,angle){group.rotation.y=angle;group.position.add(pivot).sub(pivot.clone().applyAxisAngle(new THREE.Vector3(0,1,0),angle));}
 function indicators(){selector.rotation.z=operation.state.mode==='local'?-.65:.65;for(const key of ['open','closed']){const on=!operation.state.moving&&(key==='open'?operation.state.position===1:operation.state.position===0);lamps[key].material.color.set(on?(key==='open'?0x489e6c:0xc44739):(key==='open'?0x163b28:0x49231e));lamps[key].material.emissive.set(on?(key==='open'?0x247442:0x9b2018):0);lamps[key].material.emissiveIntensity=on?.85:0;}}
 function pose(){
  explode(expansion);const angle=operation.state.position*Math.PI/2;
  for(const {group,pivot,sign}of rotating)around(group,pivot,sign*angle);
  for(const {mesh,pivot,sign}of cranks){mesh.rotation.y=sign*angle;mesh.position.copy(pivot).add(new THREE.Vector3(.12,0,0).applyAxisAngle(new THREE.Vector3(0,1,0),sign*angle));}
  for(const {mesh,origin,sign}of rods)mesh.position.copy(origin).add(new THREE.Vector3(.24*Math.cos(angle)-.24,0,-sign*.24*Math.sin(angle)));
  around(door,doorPivot,-(doorAmount*1.82+expansion*.3));model.root.updateMatrixWorld(true);indicators();
 }
 model.operation=operation;model.actions=actions;model.rotating=rotating;model.setExplosion=value=>{expansion=value;operation.setExplosion(value);pose();};model.updateOperation=(dt,instant)=>{const changed=operation.update(dt,instant);if(changed)pose();return changed;};
 model.setDoorOpen=open=>{doorAmount=open?1:0;pose();};model.setControlMode=mode=>{const changed=operation.setMode(mode);indicators();return changed;};
 model.setAppearance=(selected,transparent)=>{appearance(selected,transparent);indicators();};model.getControlBounds=()=>{model.root.updateMatrixWorld(true);const bounds=new THREE.Box3();for(const id of ['enclosure','door','controls'])for(const group of model.parts.get(id).groups)bounds.union(new THREE.Box3().setFromObject(group));return bounds;};model.setExplosion(0);return model;
}
