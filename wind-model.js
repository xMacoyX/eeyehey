import * as THREE from 'three';
import {createKit} from './model-kit.js';
import {addWindConverter} from './wind-converter.js';
import {addNacelleShell,addUndersideHatch,nacelleSection} from './wind-nacelle.js';
import {addWindDrivetrain} from './wind-drivetrain.js';
import {addYawSystem,addHydraulicUnit,addPitchBearing,addPitchActuator} from './wind-auxiliaries.js';
export const WIND_SOURCE='https://cpb-us-w2.wpmucdn.com/sites.udel.edu/dist/5/8632/files/2019/01/2009-dic-G90-ingles-01-1nkai6l.pdf';
const def=(id,name,color,description,shell=false)=>({id,name,color,description,shell,material:shell?'Painted enclosure':'Mixed mechanical / electrical assembly'});
export const WIND_PARTS=[
 def('tower','Tower · three sections','#d4dfdf','Three tapered steel sections joined by bolted flanges.',true),
 def('platforms','Three service platforms','#8e9ba4','One grated service deck per level, with guardrails and a clear lift shaft.'),
 def('lift','Service lift & ladder','#d3ad56','A guided service cage travels between three landings. A parallel fixed ladder provides a separate access route.'),
 def('nacelle','Nacelle cover & bedplate','#e7e8df','A rounded, tapered composite shell with removable roof and side covers encloses the load-bearing bedplate.',true),
 def('blades','Three rotor blades','#f1eee2','Three tapered, twisted blades turn wind energy into shaft torque. The rotor spans 90 m.'),
 def('hub','Hub & blade bearings','#9da9b1','The hub transmits rotor loads to the main shaft. Three slewing pitch bearings, each with bolted inner and outer rings and a seal, let each blade turn about its own axis.'),
 def('pitch','Hydraulic pitch cylinders','#d7a54d','Three hydraulic cylinders act on crank plates at the blade roots. Each has a clevis mount, tie-rod barrel, rod eye, position sensor and an accumulator that can feather the blade if supply pressure is lost. Hydraulic pitch changes blade angle; full feathering provides aerodynamic braking.'),
 def('shaft','Main shaft & two bearings','#788d9d','A hollow forged shaft runs in two bearing housings that transfer rotor loads into the bedplate. The housings are cut away to show the double-row rollers. A shrink disc clamps the shaft into the gearbox, and a locking disc and pin hold the rotor for service.'),
 def('gearbox','Gearbox & high-speed shaft','#89968d','One planetary stage followed by two helical parallel stages steps the slow rotor up to generator speed. The casing is cut away to show the ring gear, three planets, sun pinion and both wheel-and-pinion pairs turning in mesh. Torque arms on rubber bushings hold the casing, a pump and filter circulate the oil, and a flexible coupling carries the high-speed shaft to the generator.'),
 def('brake','High-speed disc brake','#ae7559','A drilled disc on the high-speed shaft is gripped by two hydraulic calipers bracketed to the gearbox. Pistons press the friction pads onto both faces of the disc. This is distinct from the yaw brakes around the tower head.'),
 def('generator','Doubly-fed generator','#578d8b','A 2 MW, 690 V doubly-fed induction generator converts mechanical power to electricity. The frame is cut away to show the laminated stator core, copper windings, wound rotor and shaft fan. Brushes on three slip rings at the rear connect the rotor to the converter; the stator terminal box connects toward the transformer. A top-mounted air cooler carries the heat away.'),
 def('yaw','Yaw bearing ring','#8494a4','The bolted tower-head slewing ring supports yaw rotation. Inner brake pads bear against the inner track; external gear teeth engage the yaw drive pinions.'),
 def('yawBrakes','Inner yaw brake pads','#ab7d5d','Six hydraulic brake shoes sit inside the yaw ring. Curved friction pads face its inner track; backing plates and radial pistons support each shoe.'),
 def('yawMotors','Yaw motors & pinions','#6c9d98','Four yaw drives turn the nacelle into the wind. Each has an electric motor with a holding brake, two planetary reduction stages and a flange bolted through the bedplate. Their pinions roll around the toothed yaw ring.'),
 def('hydraulics','Hydraulic power unit','#a2a77b','A reservoir with level gauge, motor-driven pump, valve manifold, pressure gauge, return filter and two bladder accumulators supply the pitch and braking systems. Mounted on the left when looking from the rotor toward the rear of the nacelle.'),
 def('pitchValve','Pitch-control electrovalve','#517f9b','A solenoid-operated directional valve is mounted on the hydraulic manifold. Electrical coils shift the valve to direct oil toward the pitch circuit. Pressure, return and work-port hoses are shown.'),
 def('converter','Power converter cabinet','#709791','An enclosed cabinet runs parallel to the generator on the right. Removable side, roof and base panels surround the power electronics. Fixed roof glands carry the external power leads.',true),
 def('converterDoor','Converter cabinet doors','#c1ccc5','Two hinged service doors open into the aisle and remain clear of the generator. Handles, hinges, louvers and a small operator display are modeled.',true),
 def('converterIGBT','Converter IGBT stacks','#546b76','Two three-phase IGBT bridge stacks represent the rotor-side and grid-side converters. Each stack has three switching modules, gate-driver boards, mounting bolts and a finned heatsink.'),
 def('converterDCLink','DC-link capacitors & busbars','#b38758','Six capacitor cans share a laminated DC bus between the converter bridges. Copper bus plates and their phase taps use visible bolted terminal joints.'),
 def('converterControl','Converter control electronics','#42735c','A control board with processor modules and terminal blocks sits above the power stacks. It represents gate-command, measurement and supervisory electronics.'),
 def('converterProtection','Converter contactor & fuses','#9b9f96','Input contactor, fuse cartridges and internal power wiring occupy the lower cabinet. These are separate from the transformer fuse bank.'),
 def('transformerFuses','Transformer fuse bank','#d0b18a','Three ceramic fuse cartridges sit in insulated holders in the rear transformer bay, one per phase on the modeled MV connection. End caps, retaining clips and bolted terminals are visible.'),
 def('transformer','Nacelle transformer','#bb824c','A full-width three-phase transformer assembly occupies the rear bay and steps generator-side voltage up to the collection system.'),
 def('transformerDoor','Transformer enclosure & door','#b9c4be','The segregated transformer bay spans the full rear of the nacelle and follows its tapered shell. A left-side hinged service door opens clear of the generator and converter.',true),
 def('rmu','Base ring main unit','#789b94','A three-way RMU at the tower bottom: two ring cable ways and one transformer protection way, with switching handles, earthing indications and cable compartments.'),
 def('cables','Power cables & earthing','#a3794e','Generator and converter paths meet at the transformer LV terminals. Three MV cables descend to the base RMU.'),
 def('rearHatch','Rear roof hatch','#c3cac4','Rear roof access hatch. A raised frame, seal, hinges and latch surround a real roof opening.'),
 def('gearboxHatch','Gearbox roof hatch','#c3cac4','A second roof hatch above the gearbox, toward the rotor. The lid opens upward from its side hinge.'),
 def('floorHatch','Nacelle underside hatch','#c3cac4','Downward-opening access hatch in the nacelle floor, between the right-side converter and generator. A sealed coaming passes through the floor and belly. The outboard hinge opens the reinforced lid downward to 90 degrees, with two support stays, clear of the tower and yaw hardware.'),
 def('sensors','Wind sensors','#769bac','A nacelle-top anemometer and wind vane provide wind measurements.')
];
export function createWindTurbine(){
 const k=createKit(WIND_PARTS),{box,cyl,ring,beam,line,mesh}=k,base=new Map();
 const part=(id,delta,pos=[0,0,0])=>{const g=k.part(id,delta);base.set(g,new THREE.Vector3(...pos));return g;};
 const Y=19.2,axis=[Math.PI/2,0,0],towerSections=[[],[],[]],bladeArms=[];
 const annulus=(g,outer,inner,height,mat,pos)=>{const shape=new THREE.Shape();shape.absarc(0,0,outer,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,inner,0,Math.PI*2,true);shape.holes.push(hole);const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:48});return mesh(g,geo,mat,pos,[-Math.PI/2,0,0]);};
 function bolts(g,r,y,n=20){for(let i=0;i<n;i++){const a=i*2*Math.PI/n;cyl(g,.04,.055,'steel',[r*Math.cos(a),y,r*Math.sin(a)],[0,0,0],.04,6);}}
 // Horizontal plates with actual openings, rather than lids laid over solid panels.
 function plate(g,w,d,t,mat,[x,y,z],holes=[]){
  const rect=(path,cx,cz,rw,rd)=>{path.moveTo(cx-rw/2,-cz-rd/2);path.lineTo(cx+rw/2,-cz-rd/2);path.lineTo(cx+rw/2,-cz+rd/2);path.lineTo(cx-rw/2,-cz+rd/2);path.closePath();};
  const shape=new THREE.Shape();rect(shape,0,0,w,d);
  for(const h of holes){const hole=new THREE.Path();rect(hole,h.x-x,h.z-z,h.w,h.d);shape.holes.push(hole);}
  return mesh(g,new THREE.ExtrudeGeometry(shape,{depth:t,bevelEnabled:false}),mat,[x,y-t/2,z],[-Math.PI/2,0,0]);
 }
 const roofOpenings=[{id:'rearHatch',x:0,z:-2.5,w:1.9,d:1.2},{id:'gearboxHatch',x:0,z:.75,w:1.5,d:1.6}];
 const floorOpening={id:'floorHatch',x:1.52,z:-2.1,w:.72,d:1.0};
 const hatchPivots=[];
 function hatch(h,y,underside=false){
  const g=part(h.id,[h.x*.6,underside?-2.3:4.6,h.z*.18]);
  g.name=h.id;
  const face=underside?-1:1;
  plate(g,h.w+.18,h.d+.18,.10,'steel',[h.x,y,h.z],[h]);
  for(const dx of [-1,1])box(g,.025,.03,h.d,'rubber',[h.x+dx*h.w/2,y+face*.07,h.z]);
  for(const dz of [-1,1])box(g,h.w,.03,.025,'rubber',[h.x,y+face*.07,h.z+dz*h.d/2]);
  const pivot=new THREE.Group();pivot.userData.partId=h.id;pivot.position.set(h.x-h.w/2,y+face*.11,h.z);g.add(pivot);hatchPivots.push({pivot,face});
  box(pivot,h.w+.06,.07,h.d+.06,'white',[h.w/2,0,0]);
  for(const z of [-h.d*.32,h.d*.32]){cyl(g,.055,.2,'steel',[h.x-h.w/2,y+face*.11,h.z+z],axis);box(pivot,.16,.025,.14,'steel',[.055,face*.05,z]);}
  // Raised U-handle and quarter-turn latches on the opening edge.
  for(const z of [-.13,.13])beam(pivot,[h.w-.16,face*.04,z],[h.w-.16,face*.13,z],.035,'dark');
  beam(pivot,[h.w-.16,face*.13,-.13],[h.w-.16,face*.13,.13],.035,'dark');
  for(const z of [-h.d*.32,h.d*.32]){cyl(pivot,.04,.045,'steel',[h.w-.1,face*.055,z]);box(pivot,.13,.03,.04,'steel',[h.w-.1,face*.08,z]);}
 }
 // Split steel tower shells open sideways, preserving the hollow interior.
 for(let level=0;level<3;level++){
  const low=1.7-level*.19,high=low-.19,y=.4+level*6;
  for(const side of [-1,1]){const g=part('tower',[side*4,level*.65,0]);towerSections[level].push(g);mesh(g,new THREE.CylinderGeometry(high,low,5.92,48,1,true,side===1?0:Math.PI,Math.PI),'white',[0,y+2.96,0]);if(side===1){annulus(g,low,low-.09,.09,'steel',[0,y,0]);annulus(g,high,high-.09,.09,'steel',[0,y+5.88,0]);bolts(g,low-.045,y+.1);}}
 }
 const foundation=part('tower',[0,0,0]);cyl(foundation,2.25,.35,0xb9bdba,[0,.175,0]);bolts(foundation,1.9,.38,28);const towerHead=part('tower',[0,0,0]);towerSections[2].push(towerHead);annulus(towerHead,1.15,1.04,.35,'steel',[0,18.3,0]);const towerDoor=part('tower',[0,0,0]);towerSections[0].push(towerDoor);box(towerDoor,.85,1.55,.12,'steel',[0,1.25,1.69]);box(towerDoor,.12,.42,.06,'dark',[.26,1.18,1.78]);
 for(const y of [1,7,13]){
  const decks=part('platforms',[-3,1,0]);towerSections[(y-1)/6].push(decks);
  // Two strips and cross-bars leave an actual opening for the lift cage.
  const r=1.55-(y-1)/6*.19;
  for(let x=-r+.1;x<r;x+=.13){const z=Math.sqrt(Math.max(0,r*r-x*x));if(x>-.65&&x<.2){box(decks,.07,.07,Math.max(.12,z-.7),'steel',[x,y,-(z+.7)/2]);}else box(decks,.07,.07,z*2,'steel',[x,y,0]);}
  ring(decks,r,.055,'steel',[0,y,0]);
  for(let i=0;i<10;i++){const a=i*Math.PI*2/10;beam(decks,[r*Math.cos(a),y,r*Math.sin(a)],[r*Math.cos(a),y+.55,r*Math.sin(a)],.025,'steel');}
  ring(decks,r,.028,'steel',[0,y+.55,0]);
 }
 const lift=part('lift',[2.8,.5,1]),cage=new THREE.Group();cage.userData.partId='lift';lift.add(cage);
 towerSections[0].push(lift);
 for(let level=0;level<3;level++){const rails=part('lift',[2.8,.5,1]),lo=.6+level*5.8,hi=.6+(level+1)*5.8;towerSections[level].push(rails);for(const x of [-.63,.18])beam(rails,[x,lo,.45],[x,hi,.45],.05,'steel');for(const x of [.68,1.03])beam(rails,[x,lo,.25],[x,hi,.25],.045,'steel');for(let y=Math.max(.8,lo);y<hi;y+=.29)beam(rails,[.68,y,.25],[1.03,y,.25],.035,'steel');}
 box(cage,.72,.1,.65,'steel',[-.23,0,.44]);box(cage,.72,.08,.65,0xd4aa43,[-.23,1.45,.44]);for(const x of [-.58,.12])for(const z of [.14,.74])beam(cage,[x,0,z],[x,1.45,z],.04,0xd4aa43);
 for(let y=.2;y<1.4;y+=.15)beam(cage,[-.58,y,.14],[.12,y,.14],.015,'steel');box(cage,.16,.26,.06,'dark',[.1,.8,.77]);
 addNacelleShell({k,part,Y,plate,roofOpenings,floorOpening});
 for(const h of roofOpenings)hatch(h,Y+3.15);
 const undersideHatch=addUndersideHatch({k,part,Y,plate,h:floorOpening});
 // Rotor geometry uses a common pivot ahead of the nacelle.
 const rotorPivot=new THREE.Group();rotorPivot.position.set(0,Y+1.3,4.15);k.root.add(rotorPivot);
 function rotorPart(id,delta){const g=part(id,delta);rotorPivot.add(g);return g;}
 const hub=rotorPart('hub',[0,0,1.7]);cyl(hub,.7,.9,'steel',[0,0,0],axis);mesh(hub,new THREE.SphereGeometry(.77,24,16),'white',[0,0,.3]);
 const blades=rotorPart('blades',[0,0,3]),pitch=rotorPart('pitch',[0,0,4.7]);
 const bladePivots=[];
 function bladeGeo(){const vertices=[],indices=[],stations=[[0,.22,.16],[.5,.36,.13],[1.4,.72,.10],[3,.55,.07],[5.3,.3,.04],[7.8,.035,.008]];const n=16;
  stations.forEach(([y,chord,thick],i)=>{const twist=(1-i/(stations.length-1))*.4;for(let j=0;j<n;j++){const a=j/n*Math.PI*2,x=Math.cos(a)*chord,z=Math.sin(a)*thick;vertices.push(x*Math.cos(twist)-z*Math.sin(twist)+y*.025,y,x*Math.sin(twist)+z*Math.cos(twist));}});
  for(let i=0;i<stations.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;indices.push(a,b,c,b,d,c);}for(let j=1;j<n-1;j++){indices.push(0,j+1,j);const a=(stations.length-1)*n;indices.push(a,a+j,a+j+1);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;}
 for(let i=0;i<3;i++){
  const a=i*Math.PI*2/3;
  const arm=new THREE.Group();arm.userData.partId='blades';arm.rotation.z=a;blades.add(arm);bladeArms.push(arm);const blade=mesh(arm,bladeGeo(),'white',[0,.68,0]);bladePivots.push(blade);
  // Blade-axis frames: +Y runs out along the blade, so bearing and actuator detail is built once.
  const root=new THREE.Group();root.userData.partId='hub';root.rotation.z=a;hub.add(root);addPitchBearing({k,frame:root});
  const pa=new THREE.Group();pa.userData.partId='pitch';pa.rotation.z=a;pitch.add(pa);addPitchActuator({k,frame:pa});
 }
 // Main shaft, gearbox, brake and generator, with sectional housings and turning internals.
 const drivetrain=addWindDrivetrain({k,part,Y});
 const yawSystem=addYawSystem({k,part,Y});
 const yawBrakes=part('yawBrakes',[0,1.45,0]);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3+.15,shoe=new THREE.Group();shoe.userData.partId='yawBrakes';shoe.rotation.y=-a;yawBrakes.add(shoe);
  const shape=new THREE.Shape();shape.absarc(0,0,1.10,-.17,.17,false);shape.absarc(0,0,1.045,.17,-.17,true);shape.closePath();
  mesh(shoe,new THREE.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false,curveSegments:12}),'rubber',[0,18.89,0],[-Math.PI/2,0,0]).name='inner-yaw-friction-pad';
  box(shoe,.085,.15,.31,'steel',[1.012,18.955,0]);
  box(shoe,.16,.23,.35,0xaa7556,[.86,18.955,0]);cyl(shoe,.078,.20,'steel',[.95,18.955,0],[0,0,Math.PI/2]);
  for(const z of [-.12,.12])for(const y of [18.88,19.03])cyl(shoe,.025,.04,'steel',[.755,y,z],[0,0,Math.PI/2],.025,6);
  line(shoe,[[.79,19.06,0],[.72,19.15,.1],[.78,19.17,.25]],.016,'rubber');
 }
 addHydraulicUnit({k,part,Y});
 const valve=part('pitchValve',[-4.4,1.1,2]);
 box(valve,.42,.18,.44,'steel',[-1.15,Y+1.42,1.5]);
 for(const z of [1.16,1.84]){cyl(valve,.095,.22,0x486c8e,[-1.15,Y+1.43,z],axis);cyl(valve,.065,.035,'steel',[-1.15,Y+1.43,z+(z<1.5?-.13:.13)],axis);box(valve,.11,.13,.10,'dark',[-1.15,Y+1.56,z]);}
 for(const x of [-1.30,-1.0])for(const z of [1.36,1.64])k.bolt(valve,x,Y+1.54,z);
 for(const [z,endZ]of [[1.39,3.60],[1.61,3.72]]){cyl(valve,.04,.10,'brass',[-.90,Y+1.42,z],[0,0,Math.PI/2]);line(valve,[[-.85,Y+1.42,z],[-.74,Y+1.72,2.3],[-.66,Y+2.02,3.0],[-.52,Y+1.92,3.5],[-.35,Y+1.3,endZ]],.02,'rubber');}
 for(const z of [1.39,1.61])line(valve,[[-1.36,Y+1.42,z],[-1.52,Y+1.3,z],[-1.52,Y+.78,1.8]],.022,'rubber');
 box(valve,.18,.16,.12,'dark',[-1.43,Y+.88,2.21]);line(valve,[[-1.15,Y+1.6,1.16],[-1.5,Y+1.55,1.16],[-1.43,Y+.88,2.21]],.012,'dark');
 ring(valve,.32,.045,'steel',[0,Y+1.3,3.66],[0,0,0]);for(const z of [3.60,3.72])cyl(valve,.035,.09,'brass',[-.35,Y+1.3,z],[0,0,Math.PI/2]);
 const converterAssembly=addWindConverter({k,part,Y});
 // Rear transformer bay fills the available nacelle width rather than a small central cabinet.
 const transformer=part('transformer',[0,.9,-5]),phaseXs=[-1.22,.18,1.58];
 for(const x of phaseXs){
  box(transformer,.36,1.7,.56,'core',[x,Y+1.47,-4.1]);
  k.helix(transformer,{r:.43,height:1.4,turns:19,wire:.044,pos:[x,Y+1.48,-4.1]});
  k.terminal(transformer,[x,Y+2.52,-3.65],.075);k.terminal(transformer,[x,Y+2.52,-4.55],.075);
  beam(transformer,[x,Y+2.12,-3.72],[x,Y+2.52,-3.65],.065,'copper');
  beam(transformer,[x,Y+2.12,-4.48],[x,Y+2.52,-4.55],.065,'copper');
 }
 for(const y of [Y+.58,Y+2.35])box(transformer,4.36,.23,.6,'core',[.18,y,-4.1]);
 for(const z of [-3.85,-4.35]){box(transformer,4.55,.13,.15,'steel',[.18,Y+.36,z]);for(const x of [-1.85,2.21])k.bolt(transformer,x,Y+.46,z);}
 const fuses=part('transformerFuses',[-1.6,1.4,-3.7]);
 for(const x of phaseXs){
  box(fuses,.32,.91,.09,'paint',[x,Y+2.05,-3.52]);
  for(const y of [Y+1.68,Y+2.46]){cyl(fuses,.073,.12,'ceramic',[x,y,-3.46],axis);box(fuses,.21,.085,.12,'copper',[x,y,-3.37]);k.terminal(fuses,[x,y,-3.37],.035);}
  cyl(fuses,.098,.58,'ceramic',[x,Y+2.07,-3.37]).name='transformer-fuse-cartridge';
  for(const y of [Y+1.73,Y+2.41])cyl(fuses,.106,.105,'steel',[x,y,-3.37]);
  box(fuses,.08,.13,.014,0xac8e62,[x,Y+2.07,-3.266]);
 }
 const enclosure=part('transformerDoor',[0,2.3,-5.5]),bayFront=-3.12,bayRear=-5.23;
 const bayProfile=z=>{const s=nacelleSection(z,Y);return {left:s.c-s.w+.16,right:s.c+s.w-.16,bottom:Math.max(Y+.14,s.bottom+.14),top:Math.min(Y+2.76,s.top-.16)};};
 const rows=Array.from({length:25},(_,i)=>bayRear+(bayFront-bayRear)*i/24);
 for(const surface of ['left','right','top','bottom']){
  const vertices=[],indices=[];
  for(const z of rows){const s=bayProfile(z);if(surface==='left'||surface==='right')vertices.push(s[surface],s.bottom,z,s[surface],s.top,z);else vertices.push(s.left,s[surface],z,s.right,s[surface],z);}
  for(let i=0;i<rows.length-1;i++){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();mesh(enclosure,geo,'paint').name=`transformer-bay-${surface}`;
 }
 const back=bayProfile(bayRear),front=bayProfile(bayFront);
 box(enclosure,back.right-back.left,back.top-back.bottom,.08,'paint',[(back.left+back.right)/2,(back.top+back.bottom)/2,bayRear]);
 const doorWidth=1.13,doorBottom=Y+.22,doorHeight=2.46,hingeX=front.left+.07,doorEnd=hingeX+doorWidth;
 // Full-width bulkhead with a service door in the clear left-hand aisle.
 box(enclosure,front.right-doorEnd-.035,front.top-front.bottom,.08,'paint',[(front.right+doorEnd+.035)/2,(front.top+front.bottom)/2,bayFront]);
 for(const y of [Y+.18,Y+2.73])box(enclosure,front.right-front.left,.09,.12,'steel',[(front.left+front.right)/2,y,bayFront]);
 const doorPivot=new THREE.Group();doorPivot.userData.partId='transformerDoor';doorPivot.name='transformer-service-door';doorPivot.position.set(hingeX,doorBottom,bayFront+.025);enclosure.add(doorPivot);
 box(doorPivot,doorWidth,doorHeight,.065,'white',[doorWidth/2,doorHeight/2,0]);box(doorPivot,.055,.32,.07,'dark',[doorWidth-.14,doorHeight/2,.075]);
 for(const y of [.3,1.23,2.16]){cyl(enclosure,.035,.16,'steel',[hingeX,doorBottom+y,bayFront+.025]);box(doorPivot,.12,.10,.02,'steel',[.04,y,.055]);}
 for(const x of [.05,1.1,2.15])for(let i=0;i<6;i++)box(enclosure,.68,.027,.022,'dark',[x,Y+.43+i*.09,bayFront+.054]);
 for(let i=0;i<5;i++)box(doorPivot,.7,.024,.025,'dark',[doorWidth/2,.25+i*.08,.045]);
 const rmu=part('rmu',[3.6,0,1]);// A cable-base compartment and footplate seat the cabinet on the foundation.
 box(rmu,1.72,.05,.75,'steel',[0,.375,-.65]);box(rmu,1.62,.7,.65,'paint',[0,.725,-.65]);for(const x of [-.53,0,.53])box(rmu,.48,.47,.06,'dark',[x,.73,-.28]);
 box(rmu,1.62,1.35,.65,'paint',[0,1.75,-.65]);for(let i=0;i<3;i++){const x=-.53+i*.53;box(rmu,.48,.85,.06,'white',[x,1.86,-.28]);box(rmu,.4,.32,.07,'dark',[x,1.25,-.26]);cyl(rmu,.07,.05,'dark',[x,1.98,-.22],axis);beam(rmu,[x-.1,1.83,-.20],[x+.1,1.83,-.20],.04,'steel');box(rmu,.08,.07,.025,i===2?0xb5764e:0x648d76,[x,2.23,-.21]);for(let j=0;j<3;j++)k.terminal(rmu,[x-.12+j*.12,1.14,-.52],.033);}
 // Straight constrained descents avoid long Catmull splines bowing through
 // the tapered tower. All yaw interfaces terminate on the rotation axis.
 function cableRun(group,points,r,material,name){const curve=new THREE.CurvePath();for(let i=1;i<points.length;i++)curve.add(new THREE.LineCurve3(new THREE.Vector3(...points[i-1]),new THREE.Vector3(...points[i])));const wire=mesh(group,new THREE.TubeGeometry(curve,Math.max(48,points.length*12),r,8,false),material);wire.name=name;wire.userData.routePoints=points;return wire;}
 const towerCables=part('cables',[0,0,0]);towerCables.userData.fixedTower=true;
 const cables=part('cables',[0,0,0]);for(let i=0;i<3;i++){
  const x=phaseXs[i];
  line(cables,[[x,Y+2.52,-4.55],[x,Y+2.68,-4.55],[x,Y+2.68,-3.37],[x,Y+2.46,-3.37]],.03,'rubber');
  cableRun(cables,[[x,Y+1.68,-3.37],[x,Y+.4,-3.37],[0,Y+.05,0],[0,Y-.35-i*.1,0]],.035,'rubber','nacelle-mv-yaw-'+i);
  cableRun(towerCables,[[0,Y-.35-i*.1,0],[.7+i*.12,18.3,0],[.7+i*.12,2.7,0],[.53+(i-1)*.12,1.14,-.52]],.035,'rubber','tower-mv-descent-'+i);
  line(cables,[[x,Y+2.52,-3.65],[x,Y+2.94,-3.12],[drivetrain.statorTerminals[i][0],Y+2.72,-2.6],drivetrain.statorTerminals[i]],.027,0x9a6444);
 }
 for(let i=0;i<3;i++){
  const z=-1.65-i*.16,input=converterAssembly.rotorTerminals[i],output=converterAssembly.gridTerminals[i];
  const slip=drivetrain.rotorTerminals[i];
  line(cables,[slip,[slip[0],Y+2.45,-2.72],[.95,Y+2.84,z-.75],[2.10,Y+2.84,input[2]],input],.018,'rubber');
  line(cables,[output,[2.7,Y+2.88,-2.9],[phaseXs[i],Y+2.88,-3.2],[phaseXs[i],Y+2.52,-3.65]],.019,'rubber');
 }
 cableRun(towerCables,[[.86,.4,0],[.86,18,0],[0,Y-.7,0]],.02,0x9a803f,'tower-earth-descent');cableRun(cables,[[0,Y-.7,0],[0,Y+.05,0],[1.5,Y,-1]],.02,0x9a803f,'nacelle-earth-yaw');
 const sensors=part('sensors',[0,3.5,-2]);beam(sensors,[0,Y+3.15,-4],[0,Y+4,-4],.04,'steel');for(let i=0;i<3;i++){const a=i*Math.PI*2/3;beam(sensors,[0,Y+4,-4],[.28*Math.cos(a),Y+4,-4+.28*Math.sin(a)],.025,'steel');mesh(sensors,new THREE.SphereGeometry(.085,10,8),'dark',[.28*Math.cos(a),Y+4,-4+.28*Math.sin(a)]);}box(sensors,.04,.18,.5,'white',[.45,Y+3.85,-4]);
 const yawPivot=new THREE.Group();yawPivot.name='nacelle-yaw-pivot';
 const fixedIds=new Set(['tower','platforms','lift','rmu','yaw','yawBrakes']);
 for(const child of [...k.root.children])if(!fixedIds.has(child.userData.partId)&&!child.userData.fixedTower)yawPivot.add(child);
 k.root.add(yawPivot);
 const result=k.finish(),explode=result.setExplosion.bind(result);let explosion=0,liftLevel=0,liftY=1,door=false,converterDoor=false,hatches=false,hatchProgress=0,pitchDegrees=0,yawDegrees=0;
 result.setExplosion=value=>{explosion=THREE.MathUtils.clamp(value,0,1);explode(explosion);for(const[g,p]of base)g.position.add(p);k.root.updateMatrixWorld(true);};
 result.getAnchor=(id,out=new THREE.Vector3())=>{const b=new THREE.Box3();for(const g of result.parts.get(id).groups)b.expandByObject(g);return k.root.worldToLocal(b.getCenter(out));};
 result.setDoorOpen=value=>{door=!!value;doorPivot.rotation.y=door?-Math.PI*.62:0;k.root.updateMatrixWorld(true);};
 result.setConverterDoorOpen=value=>{converterDoor=!!value;converterAssembly.setDoorOpen(converterDoor);k.root.updateMatrixWorld(true);};
 result.setHatchProgress=value=>{hatchProgress=THREE.MathUtils.clamp(value,0,1);hatches=hatchProgress>0;for(const {pivot,face} of hatchPivots)pivot.rotation.z=hatchProgress*face*Math.PI*.55;undersideHatch.setProgress(hatchProgress);k.root.updateMatrixWorld(true);};
 result.setHatchesOpen=value=>result.setHatchProgress(value?1:0);
 result.setLiftLevel=value=>{liftLevel=THREE.MathUtils.clamp(Math.round(value),0,2);};
 result.update=(dt,{running=false,reduced=false,rotorRate=.25}={})=>{if(running&&explosion<.01){rotorPivot.rotation.z-=dt*rotorRate;drivetrain.setAngle(rotorPivot.rotation.z);}const target=1+liftLevel*6;liftY=reduced?target:THREE.MathUtils.lerp(liftY,target,1-Math.exp(-dt*1.1));cage.position.y=liftY;};
 result.setBladePitch=value=>{pitchDegrees=THREE.MathUtils.clamp(value,0,90);for(const blade of bladePivots)blade.rotation.y=THREE.MathUtils.degToRad(pitchDegrees);k.root.updateMatrixWorld(true);};
 result.setYawAngle=value=>{yawDegrees=value;yawPivot.rotation.y=THREE.MathUtils.degToRad(value);yawSystem.setYaw(yawPivot.rotation.y);k.root.updateMatrixWorld(true);};
 result.setRotorAngle=value=>{rotorPivot.rotation.z=value;drivetrain.setAngle(value);};
 result.getState=()=>({explosion,liftLevel,liftY,door,converterDoor,hatches,hatchProgress,pitchDegrees,yawDegrees,rotorAngle:rotorPivot.rotation.z});
 result.regions={whole:WIND_PARTS.map(p=>p.id),nacelle:['nacelle','shaft','gearbox','brake','generator','yaw','yawBrakes','yawMotors','hydraulics','pitchValve','converter','converterDoor','converterIGBT','converterDCLink','converterControl','converterProtection','transformerFuses','transformer','transformerDoor','rearHatch','gearboxHatch','floorHatch','sensors'],tower:['tower','platforms','lift','rmu','cables'],rotor:['blades','hub','pitch']};
 const excluded=new Set([towerCables,foundation,rmu,hub,pitch,blades,...towerSections.flat()]);
 result.constructionAuxiliaries=[towerCables];
 result.constructionAssemblies=[{id:'foundation',groups:[foundation]},{id:'rmu',groups:[rmu]},...towerSections.map((groups,i)=>({id:'tower-'+(i+1),groups})),{id:'nacelle',groups:[...result.parts.values()].flatMap(p=>p.groups).filter(g=>!excluded.has(g))},{id:'hub',groups:[hub,pitch]},...bladeArms.map((g,i)=>({id:'blade-'+(i+1),groups:[g]}))];
 result.setExplosion(0);result.update(0,{reduced:true});return result;
}
