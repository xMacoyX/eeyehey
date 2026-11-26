import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { createKit,geometry,PALETTE } from './model-kit.js';
import { createTransformer,PARTS as TRANSFORMER_PARTS } from './model.js';
import { MVPS_PARTS,RMU_PARTS,createMVPS,createRMU } from './station-equipment.js';
Object.assign(PALETTE,{pv:0x173d65,board:0x326c60,glass:0x89b2cc,red:0x9b5144,concrete:0xadb6b7});
const p=(id,name,color,material,description,shell=false,inspect=null)=>({id,name,color,material,description,shell,inspect});
const SOLAR_PARTS=[
 p('rack','Mounting structure','#8799a0','Galvanized steel','Posts, inclined rafters and rails support the modules.'),
 p('frames','Module frames','#a0afb6','Aluminum alloy','The aluminum perimeter protects the laminate and provides mounting points.'),
 p('rear','Rear layer & encapsulant','#c4cfca','Glass/backsheet · Encapsulant','Rear protection and encapsulant support the cells and electrically insulate the module.'),
 p('cells','Silicon solar cells','#31567e','Crystalline silicon · Copper','Interconnected silicon cells convert sunlight to DC electricity.'),
 p('glass','Front glass','#8ba9b9','Tempered solar glass','The front layer protects the cells while admitting sunlight.',true),
 p('busbars','Cell busbars & ribbons','#bf9468','Tinned copper','Fine conductors collect current from the cells. Interconnect ribbons and transverse collection strips join cell groups.'),
 p('junction','Junction-box housings','#566572','Insulating polymer','A junction box houses terminal strips and three bypass diodes.'),
 p('diodes','Three bypass diodes','#b78a60','Semiconductor · Tinned copper','Three bypass diodes per module bridge three cell substrings, providing a current path around a shaded substring. Packages and terminals sit inside the compact rear junction box.'),
 p('lids','Junction-box covers','#566572','Insulating polymer','Removable covers seal the rear junction boxes.',true),
 p('connectors','PV locking connectors','#566572','Polymer housing · Metal contacts','Mated positive/negative PV cable connectors join neighboring modules in series.'),
 p('cables','Connected DC string wiring','#9b5144','Insulated copper','Series links join the modules into a string. Positive and negative output leads exit the table through locking PV connectors and carry DC toward the inverter.')
];
const INVERTER_PARTS=[
 p('chassis','Chassis & heat sink','#94a4ab','Aluminum alloy','The rear chassis supports the electronics and removes heat through cooling fins.'),
 p('cover','Front service cover','#d0d6d7','Coated aluminum','The front cover moves forward and tilts open to expose the electronics.',true),
 p('left','Left side panel','#b7c4ca','Coated aluminum','The left panel separates laterally from the chassis.',true),
 p('right','Right side panel','#b7c4ca','Coated aluminum','The right panel separates laterally so the internal boards remain visible.',true),
 p('top','Top panel','#d0d6d7','Coated aluminum','The top panel lifts away independently from the side walls and front cover.',true),
 p('bottom','Bottom gland plate','#aab9bf','Coated aluminum','The lower enclosure plate separates below the circuit boards and input connectors.',true),
 p('dc','DC string inputs','#ba744c','Copper · DC connectors','Positive and negative input pairs bring the string DC to a rear input and tracking board through insulated wiring in the lower cable channel.'),
 p('power','Power conversion stage','#bf8853','Power semiconductors · Capacitors','Input tracking stages feed a DC-link capacitor bank. Heat-sink-mounted power modules switch this DC into three-phase AC.'),
 p('filter','Output filters & busbars','#bc7a49','Copper · Magnetic cores','Three mounted magnetic-core reactors and filter capacitors smooth the switched waveform. Insulated phase leads pass through output relays to the AC output terminals in the lower gland plate.'),
 p('controls','Control board & sensing','#437364','Circuit board · Sensors','The controller supervises power conversion, input tracking, communication and protection.'),
 p('cooling','Cooling fans','#667986','Aluminum · Polymer','Forced-air cooling carries heat away from the heat sink.')
];
const SWITCHGEAR_PARTS=[
 p('room','Switchgear building foundation','#b3bdbc','Concrete · Floor finish','A compact single room houses the feeder cubicles and their common bus.'),
 p('walls','Exterior walls & entrance','#c2cdcb','Concrete · Coated steel','Exterior walls enclose the room and its double-door entrance.',true),
 p('roof','Room roof','#87999d','Insulated metal roof','The insulated roof covers the switchgear room.',true),
 p('sub1','Subfeeder 01 — MVPS 01','#839cb0','MV switchgear · Feeder cubicle','Connects MVPS 01 onto the common bus, so its output joins the combined export.'),
 p('sub2','Subfeeder 02 — MVPS 02','#91a3b3','MV switchgear · Feeder cubicle','Connects MVPS 02 onto the common bus, so its output joins the combined export.'),
 p('main','Main feeder — grid yard','#ad865d','MV switchgear · Feeder cubicle','The main feeder carries the combined collection output toward the existing grid substation.'),
 ...['sub1','sub2','main'].map((id,i)=>p(id+'-breaker',['Subfeeder 01','Subfeeder 02','Main feeder'][i]+' · three-pole circuit breaker','#ba8b59','Vacuum interrupters · Copper contacts · Spring mechanism','Three vacuum-interrupter poles connect the upper bus leads to the lower cable terminals. Cutaway bottles show closed fixed/moving contacts; insulated operating rods and a common spring mechanism operate the three poles together.')),
 p('bus','Three-phase common bus','#ba7c49','Copper · Epoxy supports','A common three-phase bus joins the subfeeders and the main feeder through their circuit-breaker poles.'),
 p('panels','Switchgear doors & relays','#8c9ea5','Coated steel · Digital relays','Doors carry protection relays and meters in front of the three-pole breakers.',true),
 p('cables','MV cable trench & earth bar','#687e87','Concrete · Insulated cable · Copper','Incoming cables rise beneath each cubicle to its lower terminals; an internal earth bar bonds the cubicles.')
];
export const SOLAR_EQUIPMENT=[
 {id:'solar',name:'PV panels',short:'PV panels',tag:'PV',subtype:'Fixed-tilt tables',color:'#244c70',count:'Generates DC · many arrays in a real plant',description:'Modules convert sunlight into DC and feed it into series strings. This is where the plant generates power.',parts:SOLAR_PARTS,create:createSolar},
 {id:'inverter',name:'String inverter',short:'String inverters',tag:'INV',subtype:'DC to AC conversion',color:'#97a8af',count:'DC → AC · many in a real plant',description:'Inverters convert the DC from the panel strings into three-phase AC and feed it to the medium voltage station.',parts:INVERTER_PARTS,create:createInverter},
 {id:'mvps',name:'Medium voltage station',short:'MV power station',tag:'MVPS',subtype:'Collection and step-up',color:'#8fa2a1',count:'Steps up to MV · several in a real plant',description:'Collects the inverter outputs through feeder breakers and main breakers, then steps the voltage up for the medium voltage feeder.',parts:MVPS_PARTS,create:createMVPS},
 {id:'mvtransformer',name:'MV station transformer',short:'MV transformer',tag:'MVT',subtype:'Oil-filled step-up transformer',color:'#829796',count:'Raises the voltage · one per station',description:'An oil-filled step-up transformer raises the inverter collection voltage to the medium voltage feeder level, so power travels onward with lower losses.',parts:TRANSFORMER_PARTS,create:createTransformer},
 {id:'rmu',name:'Ring main unit',short:'Ring main unit',tag:'RMU',subtype:'Three-way switching assembly',color:'#8296a8',count:'Switching point · one per station',description:'A compact RMU switches the station onto the feeder cables and protects the way into the transformer.',parts:RMU_PARTS,create:createRMU},
 {id:'switchgear',name:'Switchgear building',short:'Switchgear building',tag:'BLDG',subtype:'Feeder cubicles and common bus',color:'#a49c88',count:'Export to the grid · three feeders',description:'Gathers the station feeders onto a common bus and switches the combined output toward the grid. Each feeder has an inspectable three-pole vacuum circuit breaker.',parts:SWITCHGEAR_PARTS,create:createSwitchgear}
];

export function panelTexture(){
 const c=document.createElement('canvas');c.width=264;c.height=484;const ctx=c.getContext('2d');ctx.fillStyle='#122c48';ctx.fillRect(0,0,264,484);
 for(let r=0;r<22;r++)for(let col=0;col<6;col++){const x=3+col*43,y=3+r*21.65;ctx.fillStyle=(r+col)%3?'#193f67':'#204970';ctx.fillRect(x,y,41,20);ctx.strokeStyle='#476684';ctx.lineWidth=.45;for(let line=0;line<5;line++){ctx.beginPath();ctx.moveTo(x+5+line*7,y);ctx.lineTo(x+5+line*7,y+20);ctx.stroke();}}
 ctx.fillStyle='#aeb9c0';ctx.fillRect(0,0,2,484);ctx.fillRect(262,0,2,484);ctx.fillRect(0,0,264,2);ctx.fillRect(0,482,264,2);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function createSolar(){
 const k=createKit(SOLAR_PARTS),{part,box,line,beam}=k;const tilt=-Math.PI/10,rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,0,0));
 const point=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(rotation).add(new THREE.Vector3(0,1.7,0)).toArray();
 const rack=part('rack',[0,0,0],[2,.65,1.5]);
 for(const x of [-2.35,0,2.35])for(const z of [-1.55,1.55]){const top=point(x,-.1,z);box(rack,.4,.16,.4,'concrete',[top[0],.08,top[2]]);beam(rack,[top[0],.16,top[2]],top,.075,'steel');}
 for(const z of [-1.55,1.55])beam(rack,point(-2.75,-.06,z),point(2.75,-.06,z),.075,'steel');
 for(const x of [-2.35,0,2.35])beam(rack,point(x,-.11,-2.4),point(x,-.11,2.4),.07,'steel');
 const frames=part('frames',[-.6,.4,0],[0,1.7,1]),rear=part('rear',[0,1,0],[0,1.7,.8]),cells=part('cells',[0,1.85,0],[0,1.7,0]),glass=part('glass',[0,3.35,0],[0,1.7,-.8]);
 const busbars=part('busbars',[0,2.6,0],[.3,1.7,.3]),junction=part('junction',[0,0,2.8],[-2.05,1.2,1.21]),diodes=part('diodes',[0,.45,2.8],[-.68,1.4,1.21]),lids=part('lids',[0,1,2.8],[.68,1.6,1.21]),cables=part('cables',[0,0,2.8],[-2.3,1,2.6]),connectors=part('connectors',[0,0,2.8],[.22,2.15,2.94]);
 function tiltedBox(g,w,h,d,mat,pos){const m=box(g,w,h,d,mat,point(...pos),.008);m.quaternion.copy(rotation);return m;}
 function solarLine(g,points,r,mat){return line(g,points.map(v=>point(...v)),r,mat);}
 // Batched cell and ribbon geometry keeps the richer module inexpensive to draw.
 function mergedBoxes(items){const pieces=items.map(([w,h,d,x,y,z])=>new THREE.BoxGeometry(w,h,d).translate(x,y,z));const result=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());return result;}
 const cellGeo=geometry('pv-discrete-cells',()=>mergedBoxes(Array.from({length:132},(_,i)=>[.198,.012,.098,(i%6-2.5)*.212,.012,(Math.floor(i/6)-10.5)*.106])));
 const ribbonGeo=geometry('pv-cell-ribbons',()=>{const pieces=[];for(let c=0;c<6;c++)for(const offset of [-.058,0,.058])pieces.push([.006,.005,2.32,(c-2.5)*.212+offset,.023,0]);for(const z of [-1.16,0,1.16])pieces.push([1.26,.008,.017,0,.028,z]);return mergedBoxes(pieces);});
 const centers=[];
 for(let row=0;row<2;row++)for(let col=0;col<4;col++){
  const x=(col-1.5)*1.365,z=(row-.5)*2.424;centers.push([x,z]);
  for(const dx of [-.66,.66])tiltedBox(frames,.035,.065,2.414,'steel',[x+dx,0,z]);for(const dz of [-1.19,1.19])tiltedBox(frames,1.333,.065,.035,'steel',[x,0,z+dz]);
  tiltedBox(rear,1.29,.025,2.37,'white',[x,-.015,z]);
  for(const [g,geo,mat]of [[cells,cellGeo,'pv'],[busbars,ribbonGeo,'steel']]){const m=k.mesh(g,geo,mat,point(x,0,z));m.quaternion.copy(rotation);}
  const cover=tiltedBox(glass,1.29,.022,2.37,'glass',[x,.055,z]);cover.material.transparent=true;cover.material.opacity=.3;cover.material.depthWrite=false;
  // Compact 180 × 110 mm housing; cable OD 8 mm and connector OD ~20 mm.
  tiltedBox(junction,.18,.004,.11,'rubber',[x,-.032,z]);
  for(const dx of [-.088,.088])tiltedBox(junction,.004,.024,.11,'rubber',[x+dx,-.046,z]);
  for(const dz of [-.053,.053])tiltedBox(junction,.172,.024,.004,'rubber',[x,-.046,z+dz]);
  tiltedBox(lids,.184,.004,.114,'dark',[x,-.06,z]);
  for(let terminal=0;terminal<4;terminal++){const tx=x-.063+terminal*.042;tiltedBox(diodes,.009,.003,.065,'brass',[tx,-.041,z]);k.cable(junction,[point(tx,.028,z),point(tx,-.027,z-.03),point(tx,-.041,z-.03)],.0015,'brass',busbars,diodes);}
  for(let d=0;d<3;d++){const dx=x-.042+d*.042;tiltedBox(diodes,.026,.009,.017,'rubber',[dx,-.047,z]);tiltedBox(diodes,.003,.01,.018,'steel',[dx+.008,-.047,z]);solarLine(diodes,[[dx-.021,-.041,z],[dx-.014,-.046,z],[dx+.014,-.046,z],[dx+.021,-.041,z]],.0016,'steel');}
  for(const dx of [-.075,.075])for(const dz of [-.04,.04])tiltedBox(lids,.005,.002,.005,'steel',[x+dx,-.063,z+dz]);
  for(const sign of [-1,1]){tiltedBox(junction,.018,.013,.016,'rubber',[x+sign*.096,-.046,z]);k.cable(junction,[point(x+sign*.063,-.041,z),point(x+sign*.084,-.045,z),point(x+sign*.105,-.046,z)],.002,'brass',diodes,junction);}
 }
 function connector(center,direction){
  const axis=new THREE.Vector3(...direction).normalize().applyQuaternion(rotation),origin=new THREE.Vector3(...point(...center));
  for(const [offset,radius,length,mat]of [[-.021,.008,.04,'rubber'],[.021,.01,.04,'dark'],[-.043,.011,.015,'rubber'],[.043,.011,.015,'rubber']]){const m=k.cyl(connectors,radius,length,mat,origin.clone().addScaledVector(axis,offset).toArray(),[0,0,0],radius,12);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);}
 }
 // Separate cable segments meet the connector ends, with a straight tangent at each joint.
 function joinedCable(before,center,direction,after,mat='rubber',endGroup=junction){
  const axis=new THREE.Vector3(...direction).normalize(),mid=new THREE.Vector3(...center),end=distance=>mid.clone().addScaledVector(axis,distance).toArray();
  k.cable(cables,[...before,end(-.08),end(-.05)].map(v=>point(...v)),.004,mat,junction,connectors);k.cable(cables,[end(.05),end(.08),...after].map(v=>point(...v)),.004,mat,connectors,endGroup);connector(center,direction);
 }
 const snake=[0,1,2,3,7,6,5,4];
 for(let i=0;i<snake.length-1;i++){
  const [x,z]=centers[snake[i]],[nx,nz]=centers[snake[i+1]],direction=[Math.sign(nx-x)||0,0,Math.sign(nz-z)||0];
  const start=[x+.105,-.046,z],finish=[nx-.105,-.046,nz];
  const mid=[(x+nx)/2,-.14,(z+nz)/2+.22];
  joinedCable([start,[x+.24,-.12,z+.16]],mid,direction,[[nx-.24,-.12,nz+.16],finish]);
 }
 // Route the two string-end leads along the back rail to the table outlet.
 for(const [index,sign]of [[0,-1],[4,1]]){const [x,z]=centers[index],end=[sign*.22,-.5,3];
  joinedCable([[x+sign*.105,-.046,z],[x+sign*.24,-.12,z+.12],[-2.76+sign*.015,-.14,z+.3],[-2.76+sign*.015,-.14,2.58],[sign*.22,-.4,2.75]],[end[0],end[1],2.94],[0,0,1],[end],sign===1?'red':'rubber',connectors);k.cyl(connectors,.007,.02,'rubber',point(...end),[Math.PI/2+tilt,0,0],.007,12);
 }



 const model=k.finish();model.terminals={negative:point(-.22,-.5,3),positive:point(.22,-.5,3)};const appearance=model.setAppearance;model.setAppearance=(selected,transparent)=>{appearance(selected,transparent);for(const m of model.parts.get('glass').meshes){m.material.opacity=selected&&selected!=='glass'?.1:.3;m.material.transparent=true;m.material.depthWrite=false;}};return model;
}
export function createInverter(){
 const k=createKit(INVERTER_PARTS),{part,box,cyl,ring,helix,line}=k;
 const chassis=part('chassis',[0,0,-.35],[1,.8,-.5]);box(chassis,2.8,1.75,.12,'steel',[0,1.3,-.72]);for(let i=0;i<28;i++)box(chassis,.035,1.58,.36,'steel',[-1.32+i*.098,1.3,-.96]);for(const x of [-1.04,1.04])box(chassis,.16,2.25,.12,'dark',[x,1.3,-1.2]);
 const cover=part('cover',[-.45,-.65,2.65],[0,1.3,.65]);box(cover,2.96,1.92,.14,'white',[0,1.3,.65]);
 const left=part('left',[-1.65,0,-.5],[-1.44,1.3,-.04]),right=part('right',[1.65,0,-.5],[1.44,1.3,-.04]);
 box(left,.08,1.92,1.44,'white',[-1.44,1.3,-.04]);box(right,.08,1.92,1.44,'white',[1.44,1.3,-.04]);
 const top=part('top',[0,1.9,-.8],[0,2.22,-.04]),bottom=part('bottom',[0,-1.05,0],[0,.38,-.04]);
 box(top,2.88,.08,1.44,'white',[0,2.22,-.04]);box(bottom,2.88,.08,1.44,'steel',[0,.38,-.04]);
 box(cover,2.8,.025,.035,'dark',[0,2.13,.73]);box(cover,.35,.065,.02,'dark',[0,1.85,.731]);for(const x of [-1.25,1.25])for(const y of [.55,2.05])cyl(cover,.035,.025,'steel',[x,y,.736],[Math.PI/2,0,0],.035,6);
 // Functional zones: rear DC/MPPT bank, upper DC link and power stage, front AC reactors.
 // Original educational arrangement; not a manufacturer's service layout.
 const dc=part('dc',[-1.1,-.2,.7],[-.9,.75,-.48]);
 box(dc,2.7,.10,.43,'dark',[0,.32,.09]);
 box(dc,2.58,.67,.045,'board',[0,.96,-.545]);
 box(dc,2.65,.025,.73,'polymer',[0,.455,-.16]);
 for(let i=0;i<18;i++){
  const x=-1.19+i*.14;
  for(const [pole,mat]of ['red','rubber'].entries()){
   const z=pole*.18,terminalY=.68+pole*.10,rearZ=-.48+pole*.045,troughY=.35+pole*.045;
   cyl(dc,.04,.17,mat,[x,.18,z]);
   box(dc,.055,.065,.055,'copper',[x,terminalY,rearZ]);
   // Inputs bend below the reactor shelf, then rise behind the cable partition.
   k.cable(dc,[[x,.265,z],[x,troughY-.03,z],[x,troughY,z-.08],[x,troughY,rearZ+.08],[x,troughY+.06,rearZ],[x,terminalY,rearZ]],.009,mat,dc,dc).name='inverter-dc-input';
  }
 }
 for(let i=0;i<6;i++){
  const x=-1.05+i*.42;
  box(dc,.24,.20,.12,'dark',[x,1.0,-.445]);
  box(dc,.17,.12,.015,'copper',[x,1.0,-.377]);
  box(dc,.22,.065,.07,'ceramic',[x,1.20,-.475]);
 }
 box(dc,2.65,.71,.025,'polymer',[0,.94,-.30]).name='inverter-dc-partition';
 const power=part('power',[0,.65,.25],[.1,1.68,-.2]);
 box(power,2.35,.055,.87,'board',[0,1.47,-.12]);
 for(const x of [-.84,-.42,0,.42,.84]){
  cyl(power,.11,.35,'dark',[x,1.69,-.31]);
  cyl(power,.11,.018,'steel',[x,1.874,-.31]);
  box(power,.10,.008,.012,'dark',[x,1.887,-.31]);
 }
 for(const x of [-.72,0,.72]){
  box(power,.43,.28,.045,'copper',[x,1.65,-.642]);
  box(power,.38,.23,.10,'rubber',[x,1.65,-.57]);
  for(const dx of [-.12,0,.12])box(power,.04,.035,.20,'copper',[x+dx,1.53,-.43]);
 }
 for(const [z,mat]of [[-.05,'red'],[.035,'rubber']])box(power,2.12,.045,.06,mat,[0,1.535,z]);
 for(const [x,mat]of [[-1.09,'red'],[1.09,'rubber']]){
  box(dc,.09,.09,.06,'copper',[x,1.24,-.46]);
  box(power,.09,.045,.09,'copper',[x,1.50,-.27]);
  k.cable(dc,[[x,1.24,-.46],[x,1.35,-.46],[x,1.50,-.27]],.022,mat,dc,power).name='inverter-dc-link';
 }
 const filter=part('filter',[.7,.05,.65],[.72,.88,.22]);
 box(filter,2.48,.055,.68,'steel',[0,.575,.19]).name='inverter-reactor-shelf';
 for(const x of [-.72,0,.72]){
  // Closed magnetic circuit, insulating bobbin, and spaced enamelled winding.
  for(const y of [.665,1.095])box(filter,.55,.085,.42,'core',[x,y,.22]).name='inverter-reactor-yoke';
  for(const dx of [-.235,.235])box(filter,.08,.35,.42,'core',[x+dx,.88,.22]);
  box(filter,.17,.35,.17,'core',[x,.88,.22]);
  cyl(filter,.135,.32,'ceramic',[x,.88,.22]);
  for(const y of [.712,1.048])cyl(filter,.195,.025,'ceramic',[x,y,.22]);
  const winding=helix(filter,{r:.166,height:.272,turns:8,wire:.012,pos:[x,.88,.22]});winding.name='inverter-filter-winding';winding.rotation.y=-Math.PI/2;
  for(const dx of [-.22,.22]){
   box(filter,.11,.045,.48,'steel',[x+dx,.615,.22]);
   for(const z of [-.005,.445])cyl(filter,.025,.025,'steel',[x+dx,.642,z],[0,0,0],.025,6);
  }
  // Helix terminals are its actual endpoints; leads leave through the front clearance lane.
  const upper=[x,1.016,.386],lower=[x,.744,.386];
  box(power,.10,.055,.10,'copper',[x,1.49,.20]);
  for(const dx of [-.13,.13])box(filter,.13,.17,.16,'ceramic',[x+dx,1.27,.20]);
  k.cable(filter,[[x,1.49,.20],[x+.32,1.40,.50],[x+.34,1.20,.54],[x+.32,1.016,.54],[x,1.016,.54],upper],.019,'rubber',power,filter).name='inverter-ac-reactor-input';
  box(filter,.32,.12,.19,'dark',[x,.50,.43]);
  box(filter,.09,.025,.10,'copper',[x,.568,.43]);
  k.cable(filter,[lower,[x,.744,.54],[x+.34,.744,.54],[x+.34,.60,.54],[x,.568,.43]],.019,'rubber',filter,filter).name='inverter-ac-reactor-output';
  box(bottom,.28,.18,.27,'rubber',[x,.16,.43]);
  box(bottom,.18,.045,.18,'copper',[x,.255,.43]);k.terminal(bottom,[x,.28,.43],.04);
  k.cable(filter,[[x,.44,.43],[x,.37,.43],[x,.28,.43]],.026,'rubber',filter,bottom).name='inverter-ac-output';
 }
 const control=part('controls',[-.5,1.25,0],[-.8,2.0,.05]);
 box(control,1.5,.04,.46,'board',[0,2.025,-.02]);
 for(let i=0;i<7;i++)box(control,.1,.025,.1,'rubber',[-.59+i*.2,2.06,0]);
 const cooling=part('cooling',[0,1.2,-1.1],[0,1.3,-.8]);for(const x of [-.85,0,.85]){box(cooling,.67,.65,.11,'dark',[x,1.3,-1.25]);ring(cooling,.26,.025,'steel',[x,1.3,-1.33],[0,0,0]);cyl(cooling,.065,.06,'steel',[x,1.3,-1.37],[Math.PI/2,0,0]);for(let a=0;a<5;a++){const t=a*Math.PI*2/5;const blade=box(cooling,.09,.25,.035,'rubber',[x+Math.sin(t)*.12,1.3+Math.cos(t)*.12,-1.365]);blade.rotation.z=-t;}}
 for(const x of [-.65,.65]){
  box(control,.10,.05,.10,'dark',[x,2.05,.14]);box(power,.10,.05,.10,'dark',[x,1.50,.14]);
  k.cable(control,[[x,2.05,.14],[x,1.96,.28],[x,1.65,.28],[x,1.50,.14]],.011,'rubber',control,power);
 }
 for(const x of [-.85,0,.85]){
  box(cooling,.08,.08,.05,'rubber',[x+.28,1.48,-1.25]);box(control,.08,.05,.08,'dark',[x*.6,2.05,-.15]);
  k.cable(cooling,[[x+.28,1.48,-1.25],[x+.32,2.08,-.91],[x*.6,2.10,-.52],[x*.6,2.05,-.15]],.012,'rubber',cooling,control);
 }
 const model=k.finish();model.terminals={ac:[0,.07,.43],dc:Array.from({length:18},(_,i)=>[[-1.19+i*.14,.095,0],[-1.19+i*.14,.095,.18]])};const explode=model.setExplosion,center=new THREE.Vector3(0,1.3,.65);
 model.setExplosion=value=>{explode(value);cover.rotation.x=-Math.PI*.36*value;cover.position.add(center).sub(center.clone().applyEuler(cover.rotation));model.root.updateMatrixWorld(true);};
 const anchor=model.getAnchor;model.getAnchor=(id,out)=>id==='cover'?cover.localToWorld(out.set(0,1.3,.65)):anchor(id,out);
 return model;
}
export function createSwitchgear(){
 const k=createKit(SWITCHGEAR_PARTS),{part,box,cyl}=k;
 const signMaterials=[];
 const floor=part('room',[0,0,0],[-4,.1,2.5]);box(floor,7.5,.3,7.6,'concrete',[-3.4,.08,0]);
 box(floor,7.15,.025,6.85,'steel',[-3.4,.245,0],0);
 // One compact switchgear room; the shell separates outward for inspection.
 const back=part('walls',[0,.2,-2.1],[0,2,-3.5]),left=part('walls',[-2.2,0,0],[-7,2,0]),right=part('walls',[2.2,0,0],[.3,2,0]),front=part('walls',[0,0,3.7],[0,2,3.5]);
 box(back,7.3,3.85,.18,'white',[-3.35,2.17,-3.5]);box(left,.18,3.85,7,'white',[-7,2.17,0]);box(right,.18,3.85,7,'white',[.3,2.17,0]);
 // Front wall segments leave one double-door entrance.
 for(const [cx,width]of [[-5.8,2.4],[-1,2.4]])box(front,width,3.85,.18,'white',[cx,2.17,3.5]);
 for(const [x,w]of [[-3.4,2.4]]){
  box(front,w,1.25,.18,'white',[x,3.47,3.5]);box(front,w-.07,2.53,.08,'paint',[x,1.545,3.55]);
  for(const dx of [-w/2,w/2])box(front,.07,2.65,.24,'steel',[x+dx,1.58,3.54]);box(front,w+.1,.07,.24,'steel',[x,2.88,3.54]);
  box(front,.04,.3,.04,'dark',[x+w*.28,1.58,3.61]);
 }
 box(front,.025,2.5,.025,'dark',[-3.4,1.55,3.605]);box(front,.04,.3,.04,'dark',[-3.54,1.58,3.61]);
 // The entrance sign stays with its wall in the exploded view.
 function sign(group,label,w,pos){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#354c58';ctx.fillRect(0,0,512,128);ctx.fillStyle='#f5f7f6';ctx.textAlign='center';ctx.font='600 48px sans-serif';ctx.fillText(label,256,82);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const plaque=box(group,w,.37,.03,'dark',pos,.01);plaque.material=new THREE.MeshStandardMaterial({map:texture,roughness:.8});signMaterials.push(plaque.material);return plaque;}
 sign(front,'SWITCHGEAR',2.55,[-3.4,3.29,3.61]);
 const roof=part('roof',[0,4.4,0],[-3.4,4.22,0]);box(roof,7.6,.22,7.85,'steel',[-3.4,4.2,0]);
 for(const z of [-3.85,3.85])box(roof,7.5,.22,.08,'dark',[-3.4,4.09,z]);for(let x=-6.8;x<.2;x+=.65)box(roof,.055,.045,7.5,'steel',[x,4.335,0]);
 const gearX=[-5.25,-3.4,-1.55],breakerGroups=[];
 for(const [i,id]of ['sub1','sub2','main'].entries()){
  const x=gearX[i],g=part(id,[(i-1)*.65,.45,0],[x,1.9,.4]);box(g,1.65,.14,1.78,'dark',[x,.33,0]);box(g,1.65,.1,1.78,'steel',[x,3.08,0]);for(const dx of [-.81,.81])box(g,.05,2.7,1.78,'steel',[x+dx,1.7,0]);box(g,1.63,2.7,.04,'steel',[x,1.7,-.87]);const breaker=part(id+'-breaker',[(i-1)*1.3,.75,1.7],[x,1.95,.2]);breakerGroups.push(breaker);
  box(breaker,1.3,.28,.75,'dark',[x,1.1,.15]).name='breaker-spring-mechanism';cyl(breaker,.12,.68,'steel',[x,1.1,.15],[0,0,Math.PI/2]);
  for(const [phase,dx]of [-.41,0,.41].entries()){
   const bottle=k.mesh(breaker,new THREE.CylinderGeometry(.13,.13,.6,24,1,true,Math.PI*.45,Math.PI*1.5),'ceramic',[x+dx,2,.2]);bottle.name='vacuum-interrupter';bottle.userData.feederId=id;bottle.userData.phase=phase;
   for(const y of [1.7,2.3])cyl(breaker,.15,.055,'steel',[x+dx,y,.2]);
   const fixed=cyl(breaker,.047,.52,'copper',[x+dx,2.31,.2]);fixed.name='breaker-fixed-contact';
   const moving=cyl(breaker,.047,.69,'copper',[x+dx,1.705,.2]);moving.name='breaker-moving-contact';
   for(const y of [1.96,2.04])cyl(breaker,.085,.08,'copper',[x+dx,y,.2]);
   cyl(breaker,.065,.38,'polymer',[x+dx,1.49,.43]);box(breaker,.09,.09,.3,'steel',[x+dx,1.72,.33]);
   k.terminal(breaker,[x+dx,2.57,.2],.045);k.terminal(breaker,[x+dx,1.37,.2],.045);
  }
  box(breaker,1.15,.065,.065,'steel',[x,1.28,.43]);
 }
 const bus=part('bus',[0,2,-.5],[-3.4,2.94,-.2]);for(const z of [-.55,-.15,.25]){box(bus,5.38,.08,.13,'copper',[-3.4,2.85,z]);for(const [i,x]of gearX.entries()){cyl(bus,.09,.27,'white',[x,2.65,z]);const phase=[-.55,-.15,.25].indexOf(z),dx=(phase-1)*.41;k.cable(bus,[[x,2.85,z],[x+dx,2.79,z],[x+dx,2.57,.2]],.033,'copper',bus,breakerGroups[i]);k.terminal(bus,[x,2.895,z],.048);k.terminal(breakerGroups[i],[x+dx,2.57,.2],.045);}for(const x of [-6.04,-.76])k.terminal(bus,[x,2.895,z],.045);}
 const panels=part('panels',[0,.4,2.2],[-3.4,2,1]);for(const x of gearX){box(panels,1.62,2.65,.07,'paint',[x,1.72,.96]);box(panels,.57,.4,.045,'dark',[x,2.54,1.02]);box(panels,.41,.23,.023,'board',[x,2.55,1.052]);for(const dx of [-.2,.2])cyl(panels,.045,.035,dx<0?'red':'dark',[x+dx,2.1,1.02],[Math.PI/2,0,0]);box(panels,.06,.23,.035,'dark',[x+.55,1.54,1.03]);}
 const cables=part('cables',[0,0,1.05],[-3.4,.2,.2]);box(cables,6,.16,.65,'dark',[-3.4,-.12,.2]);for(const [i,x]of gearX.entries())for(const dx of [-.41,0,.41]){box(floor,.21,.16,.21,'rubber',[x+dx,.32,.2]);k.terminal(floor,[x+dx,.4,.2],.04);k.cable(cables,[[x+dx,.4,.2],[x+dx,.56,.2],[x+dx,1.37,.2]],.044,'rubber',floor,breakerGroups[i]);k.terminal(breakerGroups[i],[x+dx,1.37,.2],.045);}box(cables,6,.07,.1,'copper',[-3.4,.39,-.65]);for(const [i,x]of gearX.entries()){k.cable(cables,[[x,.39,-.65],[x,.43,-.55]],.02,'copper',cables,breakerGroups[i]);k.terminal(cables,[x,.43,-.65],.03);k.terminal(breakerGroups[i],[x,.43,-.55],.03);}
 const model=k.finish();model.terminals={sub1:[-5.25,.4,.2],sub2:[-3.4,.4,.2],main:[-1.55,.4,.2]};signMaterials.forEach((material,index)=>model.parts.get('walls').materials.set(`sign-${index}`,material));model.parts.get('walls').anchorGroup=front;model.parts.get('walls').anchor.set(-3.4,2.8,3.5);return model;
}
