import * as THREE from 'three';
import {createKit,SUBSTATION_PEDESTAL_RISE} from './model-kit.js';
import {createBreakerOperation} from './breaker-operation.js';
import {createBreakerMechanism} from './breaker-mechanism.js';

const p=(id,name,color,material,description,shell=false)=>({id,name,color,material,description,shell});
export const BREAKER_PARTS=[
 p('frame','Support frame','#899ba7','Galvanized steel','Braced pedestals support the three poles and common operating shaft.'),
 p('enclosure','Control & mechanism cabinet','#aebbc1','Painted steel','A weatherproof-style cabinet encloses the spring drive and control equipment, with a drip hood, seals and bottom cable entries.',true),
 p('door','Hinged door & controls','#b9c5ca','Steel · Pushbuttons','Open/Close pushbuttons, position lamps and a Local/Remote selector operate the demonstration. Open the door to inspect the mechanism.',true),
 p('controls','Auxiliary controls & terminals','#738d9a','Coils · Relays · Terminals','Trip and close solenoids release the spring mechanism. Auxiliary relays, motor protection, terminal blocks and a heater sit on the mounting panel.'),
 p('drive','Cam, linkage & operating shaft','#b99a62','Spring steel · Geared motor','Stored spring energy turns a cam and a common shaft. Cranks and links translate that rotation into movement of all three insulating rods. The closing spring recharges after closing.'),
 p('closingSpring','Closing spring','#b93e32','Spring steel','The red spring stores energy from the charging motor. The close coil releases its latch, allowing the spring to expand and drive the rod upward.'),
 p('chargingMotor','Spring-charging motor','#899ba7','Motor · Reduction gears','The finned motor drives the visible reduction gears to compress the closing spring after a closing operation. Charging stops automatically when the spring is ready.'),
 p('openingSpring','Opening spring','#356db0','Spring steel','The blue opening spring compresses as the breaker closes. Releasing the trip latch lets it expand and return the operating rod toward the open position.'),
 p('closeCoil','Close coil','#356db0','Solenoid · Plunger','The blue plunger pushes a bell crank. A pinned tie rod turns the close sear away from the closing-spring follower roller; the released spring supplies the operating energy.'),
 p('tripCoil','Trip coil','#b93e32','Solenoid · Plunger','The red plunger pushes a bell crank and pinned tie rod, withdrawing the trip sear from the operating-cam roller. The opening spring drives the cam and rod to separate the contacts.'),
 p('operatingRod','Operating rod','#9c673e','Steel · Insulating rods','The guided steel rod and common shaft transmit spring motion to the insulating rods and moving contacts in all three poles.'),
 p('support','Support insulators','#c2b69f','Porcelain','Hollow support columns isolate the live chambers from the grounded frame. Operating rods move inside them.',true),
 p('housing','Interrupter housings','#afc0be','Composite insulation','Sealed chambers enclose the contacts and interrupting medium.',true),
 p('contacts','Fixed / moving contacts & nozzle','#bf7845','Copper alloy · Insulating nozzle','The moving contact withdraws from the fixed contact fingers when the breaker opens. Closing restores contact engagement. The surrounding nozzle directs the interrupting gas.'),
 p('terminals','Line terminals','#7e919c','Aluminum · Copper','Stationary line pads remain connected to the yard conductors while internal contacts move.')
];

export function createBreaker(){
 const k=createKit(BREAKER_PARTS,{pedestalRise:SUBSTATION_PEDESTAL_RISE}),{part,box,cyl,ring,line,beam,flange,insulator,helix,stand}=k;
 const operation=createBreakerOperation(),actions=[],moving=[],cranks=[],links=[],lamps={};
 const frame=part('frame',[0,0,0],[3,1.25,0]);for(const x of [-3,0,3])stand(frame,x,0,1.1);box(frame,7.4,.22,.76,'dark',[0,1.42,0]);
 const by=1.31-SUBSTATION_PEDESTAL_RISE,bz=1.42,w=2.8,h=2.2,d=1.15,front=bz+d/2+.025;
 const enclosure=part('enclosure',[-1.8,0,.7],[-.95,by,bz]);
 box(enclosure,w,h,.045,'paint',[0,by,bz-d/2]);for(const x of [-w/2,w/2])box(enclosure,.045,h,d,'paint',[x,by,bz]);for(const y of [by-h/2,by+h/2])box(enclosure,w,.045,d,'paint',[0,y,bz]);box(enclosure,w+.14,.055,d+.12,'steel',[0,by+h/2+.06,bz]);
 for(const x of [-.87,.87]){box(frame,.14,.14,.14,'steel',[x,.15-SUBSTATION_PEDESTAL_RISE,bz]);box(enclosure,.18,.2,.05,'steel',[x,by+h/2-.12,bz-d/2-.025]);}
 for(const x of [-.85,-.58,.6,.85]){cyl(enclosure,.06,.13,'steel',[x,by-h/2-.065,bz]);line(enclosure,[[x,by-h/2-.13,bz],[x,.06-SUBSTATION_PEDESTAL_RISE,bz],[x,.06-SUBSTATION_PEDESTAL_RISE,bz-.3]],.022,'rubber');}
 for(const x of [-w/2+.04,w/2-.04])box(enclosure,.035,h-.07,.025,'rubber',[x,by,front-.025]);for(const y of [by-h/2+.04,by+h/2-.04])box(enclosure,w-.08,.035,.025,'rubber',[0,y,front-.025]);
 const door=part('door',[0,0,2.3],[0,by,front]),hinge=new THREE.Vector3(-w/2-.02,by,front);
 box(door,w+.02,h+.02,.045,'steel',[0,by,front]);for(let j=0;j<17;j++)cyl(door,.035,.10,'steel',[hinge.x,by-h/2+.09+j*.12,front]);
 function label(g,text,width,height,position){const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#dce2e3';ctx.fillRect(0,0,768,128);ctx.fillStyle='#253943';ctx.font='600 48px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,64,742);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const m=k.mesh(g,new THREE.PlaneGeometry(width,height),'white',position);m.material=new THREE.MeshStandardMaterial({map:texture,roughness:.8});k.finish().parts.get(g.userData.partId).materials.set(`label:${text}`,m.material);return m;}
 label(door,'CB-01 · CIRCUIT BREAKER',1.65,.15,[0,by+.82,front+.025]);
 for(const [key,x,color]of [['open',-.46,0x489e6c],['closed',.46,0xc44739]]){cyl(door,.092,.04,'dark',[x,by+.49,front+.05],[Math.PI/2,0,0]);const lens=cyl(door,.071,.045,color,[x,by+.49,front+.072],[Math.PI/2,0,0]);lens.material=lens.material.clone();k.finish().parts.get('door').materials.set(`lamp:${key}`,lens.material);lamps[key]=lens;label(door,key.toUpperCase(),.52,.085,[x,by+.64,front+.027]);}
 for(const [action,x,color]of [['open',-.46,0x3b8b5b],['close',.46,0xb84d40]]){cyl(door,.105,.06,'steel',[x,by+.12,front+.06],[Math.PI/2,0,0]);const button=cyl(door,.078,.064,color,[x,by+.12,front+.102],[Math.PI/2,0,0]);button.userData.controlAction=action;actions.push(button);label(door,action==='open'?'OPEN / TRIP':'CLOSE',.65,.085,[x,by+.28,front+.028]);}
 label(door,'LOCAL   /   REMOTE',1.05,.095,[0,by-.17,front+.028]);cyl(door,.11,.045,'steel',[0,by-.37,front+.06],[Math.PI/2,0,0]);const selector=box(door,.045,.17,.075,'rubber',[0,by-.37,front+.1]);selector.userData.controlAction='mode';actions.push(selector);
 label(door,'SPRING OPERATING MECHANISM',1.7,.1,[0,by-.8,front+.027]);
 for(const y of [by-.68,by+.68]){const latch=cyl(door,.058,.033,'dark',[w/2-.16,y,front+.055],[Math.PI/2,0,0],.058,6);latch.userData.controlAction='door';actions.push(latch);}
 const controls=part('controls',[1.8,0,.6],[.63,by,bz]);box(controls,.77,1.82,.04,'steel',[.61,by,bz-.35]);for(const y of [by+.58,by+.13,by-.54])box(controls,.66,.055,.04,'white',[.61,y,bz-.3]);
 for(const x of [.39,.69]){box(controls,.22,.26,.18,'dark',[x,by+.13,bz-.19]);box(controls,.14,.07,.035,'white',[x,by+.14,bz-.075]);}for(const x of [.4,.61,.82]){box(controls,.15,.23,.17,'white',[x,by+.58,bz-.19]);box(controls,.075,.07,.03,'dark',[x,by+.58,bz-.09]);}
 for(let i=0;i<8;i++){const x=.34+i*.078;box(controls,.06,.18,.12,'polymer',[x,by-.54,bz-.22]);k.terminal(controls,[x,by-.5,bz-.15],.013,[0,0,1]);}
 box(controls,.49,.18,.17,'dark',[.62,by-.84,bz-.19]);for(let i=0;i<8;i++)box(controls,.028,.15,.04,'steel',[.4+i*.061,by-.84,bz-.085]);
 for(const x of [.39,.69])k.cable(controls,[[x,by,bz-.1],[x,by-.27,bz-.12],[x+.028,by-.49,bz-.15]],.012,'rubber',controls,controls);
 const mechanismParts=createBreakerMechanism(k,by,bz,label),drive=mechanismParts.camGroup;
 const flag=box(frame,.3,.13,.04,'dark',[.67,1.12,.42]);label(frame,'O / I',.34,.08,[.67,1.31,.45]);
 const shaft=cyl(drive,.06,6.5,'steel',[0,1.12,0],[0,0,Math.PI/2]);
 for(const x of [-3,0,3]){cyl(frame,.12,.19,'steel',[x,1.12,0],[0,0,Math.PI/2]);const arm=beam(drive,[x,1.12,0],[x,1.40,0],.08,'brass');cranks.push({mesh:arm,x});const link=beam(drive,[x,1.40,0],[x,1.84,0],.065,'steel');links.push({mesh:link,x});}
 beam(drive,[-1.015,by+.7,bz+.255],[0,1.12,0],.075,'steel');
 for(const x of [-3,0,3]){
  const support=part('support',[0,1.1,-1.8],[x,2.8,0]);insulator(support,{x,bottom:1.58,height:2.25,radius:.36,sheds:15});
  const rod=part('operatingRod',[-1.1,.25,1.05]);line(rod,[[x,1.84,0],[x,4.26,0]],.066,0x9c673e);moving.push({group:rod,kind:'rod',x});
  const housing=part('housing',[0,3.5,-.9],[x,4.65,0]);insulator(housing,{x,bottom:3.96,height:1.56,radius:.53,sheds:10,mat:'polymer'});flange(housing,.43,3.88,x);flange(housing,.43,5.59,x);
  const contacts=part('contacts',[0,1.6,1.05],[x,4.8,0]);cyl(contacts,.20,.34,'copper',[x,4.15,0]);cyl(contacts,.19,.30,'copper',[x,5.24,0]);for(let i=0;i<8;i++){const a=i*Math.PI/4;box(contacts,.065,.28,.065,'brass',[x+.136*Math.cos(a),5.07,.136*Math.sin(a)]);}
  const nozzle=k.mesh(contacts,new THREE.LatheGeometry([[.26,0],[.26,.10],[.2,.30],[.14,.30],[.17,.1],[.17,0]].map(v=>new THREE.Vector2(...v)),32),'white',[x,4.65,0]);nozzle.material=nozzle.material.clone();k.finish().parts.get('contacts').materials.set(`nozzle:${x}`,nozzle.material);nozzle.userData.nozzle=true;
  const slider=part('contacts',[0,1.6,1.05]);cyl(slider,.105,.88,'copper',[x,4.66,0]);ring(slider,.17,.035,'steel',[x,4.30,0]);moving.push({group:slider,kind:'contact',x});ring(contacts,.28,.04,'steel',[x,4.03,0]);
  const terminal=part('terminals',[0,4.3,.4],[x,5.87,0]);cyl(terminal,.14,.2,'steel',[x,5.74,0]);box(terminal,.47,.1,.42,'steel',[x,5.88,0]);box(terminal,.47,.1,.42,'steel',[x,4.27,.9]);k.cable(terminal,[[x,3.98,0],[x,3.9,.72],[x,4.27,.9]],.065,'copper',contacts,terminal);k.cable(terminal,[[x,5.39,0],[x+.12,5.5,0],[x,5.74,0]],.065,'copper',contacts,terminal);for(const [y,z]of [[5.93,0],[4.32,.9]])k.terminal(terminal,[x,y,z],.055);
 }
 const model=k.finish(),explode=model.setExplosion,appearance=model.setAppearance;let expansion=0,doorOpen=false,mechanism=false,selection=null,transparent=false;
 function indicators(){selector.rotation.z=operation.state.mode==='local'?-.65:.65;for(const key of ['open','closed']){const on=!operation.state.moving&&(key==='open'?operation.state.position===1:operation.state.position===0);lamps[key].material.color.set(on?(key==='open'?0x489e6c:0xc44739):(key==='open'?0x163b28:0x49231e));lamps[key].material.emissive.set(on?(key==='open'?0x247442:0x9b2018):0);lamps[key].material.emissiveIntensity=on?.85:0;}}
 function style(){appearance(selection,transparent);if(mechanism){for(const id of ['enclosure','support','housing'])for(const m of model.parts.get(id).materials.values()){m.opacity=.09;m.transparent=true;m.depthWrite=false;}for(const m of model.parts.get('contacts').meshes.filter(m=>m.userData.nozzle)){m.material.opacity=.18;m.material.transparent=true;m.material.depthWrite=false;}}indicators();}
 const up=new THREE.Vector3(0,1,0);function updateLink(mesh,a,b){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.scale.y=start.distanceTo(end)/mesh.geometry.parameters.height;mesh.quaternion.setFromUnitVectors(up,end.sub(start).normalize());}
 function pose(){explode(expansion);const v=operation.state.position,angle=v*Math.PI,rodY=1.12+.28*Math.cos(angle)+Math.sqrt(.44**2-(.28*Math.sin(angle))**2),travel=1.84-rodY;
  for(const {group}of moving)group.position.y-=travel;
  for(const {mesh,x}of cranks){const end=[x,1.12+.28*Math.cos(angle),.28*Math.sin(angle)];updateLink(mesh,[x,1.12,0],end);updateLink(links.find(l=>l.x===x).mesh,end,[x,rodY,0]);}
  flag.rotation.z=-angle*.5;shaft.quaternion.setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2).multiply(new THREE.Quaternion().setFromAxisAngle(up,angle));
  controls.position.x+=.35;mechanismParts.pose(operation.state);
  door.rotation.y=-(doorOpen||mechanism?1.95:0)-expansion*.2;door.position.add(hinge).sub(hinge.clone().applyAxisAngle(up,door.rotation.y));indicators();model.root.updateMatrixWorld(true);
 }
 model.operation=operation;model.actions=actions;model.moving=moving;model.linkage={cranks,links,springs:mechanismParts.springs};model.mechanismParts=mechanismParts;model.setExplosion=value=>{expansion=value;operation.setExplosion(value);pose();};model.updateOperation=(dt,instant)=>{const changed=operation.update(dt,instant);if(changed)pose();return changed;};model.setDoorOpen=value=>{doorOpen=value;pose();};model.setControlMode=value=>{const changed=operation.setMode(value);indicators();model.root.updateMatrixWorld(true);return changed;};model.setAppearance=(selected,seeInside)=>{selection=selected;transparent=seeInside;style();};model.setMechanismVisible=value=>{mechanism=value;style();pose();};Object.defineProperty(model,'mechanismVisible',{get:()=>mechanism});model.getMechanismBounds=()=>{model.root.updateMatrixWorld(true);const bounds=new THREE.Box3();for(const g of mechanismParts.focusGroups)bounds.union(new THREE.Box3().setFromObject(g));return bounds;};model.getControlBounds=()=>{model.root.updateMatrixWorld(true);const bounds=new THREE.Box3();for(const id of ['enclosure','door','controls'])for(const group of model.parts.get(id).groups)bounds.union(new THREE.Box3().setFromObject(group));return bounds;};model.setExplosion(0);return model;
}
