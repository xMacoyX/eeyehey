import * as THREE from 'three';
import { createKit,geometry } from './model-kit.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { createTransformer } from './model.js';

// Original schematic geometry, informed by the JUPITER LV / transformer / RMU layout.
// Container proportions are simplified for inspection; electrical ratings are not a product specification.
const p=(id,name,color,material,description,shell=false,inspect=null)=>({id,name,color,material,description,shell,inspect});
export const MVPS_PARTS=[
 p('skid','Container frame & skid','#88999f','Structural steel','Corner castings, perimeter rails and the common floor support three separate equipment compartments.'),
 p('roof','Container roof','#c4cccb','Coated steel','The ribbed roof lifts clear of all three compartments.',true),
 p('walls','Side walls & partitions','#b4c0bf','Coated steel','Corrugated end walls, the rear wall and compartment barriers move away independently.',true),
 p('doors','LV & MV access doors','#d6dcd8','Coated steel','Separate weatherproof access doors expose the LV switchboard and the RMU compartment.',true),
 p('grilles','Transformer ventilation grilles','#9daeb0','Louvered steel','Front ventilation panels separate from the central transformer bay.',true),
 p('lv','LV switchboard frame','#8a9e9d','Steel · Insulating supports','Two LV collection sections receive the 800 V AC outputs from the string inverters.'),
 p('feeders','Inverter feeder breakers','#506775','Molded-case circuit breakers','One three-pole MCCB receives each string inverter’s AC output: 28 connected feeders in MVPS 01 and 27 in MVPS 02. The second station has one blank position.'),
 p('mains','LV main air circuit breakers','#708894','Air circuit breakers','Two main ACBs connect the LV collection sections to the transformer. Handles, trip units and three-pole terminals are shown; settings and ratings are not specified.'),
 p('lvbus','800 V collection busbars','#bc794b','Copper · Insulating supports','Three-phase copper bars collect the individual inverter feeders and connect them to the two main breakers.'),
 p('transformer','800 V / 13.8 kV transformer','#809896','Oil-filled transformer','The central bay contains the oil tank, radiators, bushings and side-mounted conservator. Open the assembly to explore its core and windings.',false,'mvtransformer'),
 p('rmu','RMU frame & common bus','#91a0a8','Steel · Copper','A three-way RMU contains two cable load-break switches and a vacuum circuit breaker for transformer protection. Open the assembly for a closer view.',false,'rmu'),
 p('rmupanels','RMU front panels','#c2cccd','Coated steel','Removable panels expose the switching devices and cable compartments.',true),
 p('rmuways','RMU cable load-break switches','#91a4a5','Three-pole switch assemblies','Two cable ways provide feeder or ring connections. These are load-break switches; the transformer protection way uses a circuit breaker.'),
 p('rmubreaker','RMU vacuum circuit breaker','#b19877','Vacuum interrupters · Spring mechanism','Three vacuum interrupters, insulated poles, a common operating shaft and spring mechanism form the transformer protection breaker.'),
 p('rmuearth','RMU earthing switches','#bd945e','Copper · Mechanical interlocks','Three-pole earthing blades and their common operating shafts provide a visible representation of the RMU earthing assemblies.'),
 p('protection','Protection relay & current sensors','#718c9b','Relay · Current transformers','A digital protection relay, current sensors and voltage-presence indicators represent the RMU protection and monitoring equipment.'),
 p('links','AC cables & MV terminations','#677d86','Insulated cable · Screened terminals','Inverter AC cables enter below the MCCBs. Internal links connect the main breakers, transformer and RMU; screened terminations lead to the collection feeder.'),
 p('aux','Auxiliary power & surge protection','#98a38f','Auxiliary transformer · UPS · Surge arresters','A small auxiliary transformer, control supply, UPS, LV surge modules and MV surge arresters represent station service accessories.'),
 p('earth','Earth bar & bonding','#b88a54','Copper','The station earth bar bonds the enclosure, transformer and switchgear.')
];
export const RMU_PARTS=[
 p('frame','Cabinet frame','#8f9fa6','Galvanized steel','A frame separates the two cable ways from the transformer protection way.'),
 p('shell','Side & rear covers','#aebdbc','Coated steel','Separate rear and side covers move outward to expose the switching assembly.',true),
 p('doors','Front panels','#c0cccd','Coated steel','Each way has its own front panel, mimic diagram and operating access.',true),
 p('bus','13.8 kV common bus','#b58258','Copper · Insulating supports','Three busbars connect all three functional ways. The switching chamber is shown as a cutaway for inspection.'),
 p('ways','Cable load-break switches','#87999f','Copper alloy · Insulators','Two sets of three-pole contacts form the cable load-break switches. They are distinct from the transformer circuit breaker.'),
 p('protection','Vacuum circuit breaker','#b7804e','Vacuum interrupters · Insulated poles','Three interrupters break the transformer branch current. The current sensors and relay provide the associated protection functions.'),
 p('mechanism','Breaker operating mechanism','#687f8a','Spring mechanism · Linkage','A stored-energy spring, trip actuator and common shaft drive the three breaker poles.'),
 p('earth','Earthing switches & earth bar','#bd945e','Copper · Steel linkage','Earthing blades, a common operating shaft and an earth bar are shown in each way. The model does not simulate switching operations or interlocks.'),
 p('relays','Protection relay & indicators','#718c9b','Digital relay · Voltage indicators','A protection relay and voltage-presence indicators sit above the operating mechanisms.'),
 p('ct','Current transformers','#ad956f','Magnetic cores · Insulation','Three ring-type current sensors surround the transformer-way phase conductors.'),
 p('cables','MV cable terminations','#566d7e','Screened cable · Insulation','Three screened terminations per way connect the cable compartments to the switching devices.'),
 p('arresters','Surge arresters & control supply','#a5957e','Surge protection · Auxiliary devices','Three MV arresters, a small auxiliary terminal rail and a compartment heater represent RMU accessories.')
];
function plate(k,g,text,w,h,pos){
 const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#e5ece9';ctx.fillRect(0,0,512,96);ctx.fillStyle='#314753';ctx.font='600 43px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,49,484);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 const m=k.mesh(g,geometry(`station-label:${w}:${h}`,()=>new THREE.PlaneGeometry(w,h)),'white',pos);
 m.material=new THREE.MeshStandardMaterial({map:tex,roughness:.7,side:THREE.DoubleSide});
 k.finish().parts.get(g.userData.partId).materials.set(`label:${text}:${pos}`,m.material);return m;
}
function warning(k,g,x,y,z){
 const {box,mesh}=k;const shape=new THREE.Shape();shape.moveTo(0,.16);shape.lineTo(-.16,-.12);shape.lineTo(.16,-.12);shape.closePath();mesh(g,new THREE.ShapeGeometry(shape),0xd8b855,[x,y,z]);
 box(g,.025,.14,.008,'dark',[x,y+.01,z+.008],0);box(g,.026,.026,.008,'dark',[x,y-.09,z+.008],0);
}
// Bake existing detailed geometry into a station component, retaining colors and textures.
function embed(k,g,sourceParts,position,scale,skipConnections=false){
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...position),new THREE.Quaternion(),new THREE.Vector3(...scale)),batches=new Map();
 for(const source of sourceParts)for(const m of source.meshes){if(!m.visible||(skipConnections&&m.userData.electricalConnection))continue;const mat=m.material,key=[mat.type,mat.color.getHexString(),mat.metalness,mat.roughness,mat.map?.uuid??'',mat.side,mat.opacity,mat.transparent,mat.depthWrite].join(':');if(!batches.has(key))batches.set(key,{mat,geos:[]});const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();for(const attr of Object.keys(geo.attributes))if(!['position','normal','uv'].includes(attr))geo.deleteAttribute(attr);batches.get(key).geos.push(geo.applyMatrix4(matrix.clone().multiply(m.matrixWorld)));}
 for(const {mat,geos}of batches.values()){const geo=mergeGeometries(geos);const m=k.mesh(g,geo,mat.color.getHex());m.material=mat.clone();k.finish().parts.get(g.userData.partId).materials.set(`embedded:${m.uuid}`,m.material);for(const temp of geos)temp.dispose();}
}
// Keep each moving assembly selectable while combining its static surfaces into a few draw calls.
function batchSurfaces(model,keepSeparate=new Set()){
 for(const component of model.parts.values()){
  for(const group of component.groups){
   const buckets=new Map();for(const mesh of [...group.children]){if(!mesh.isMesh||mesh.userData.electricalConnection||keepSeparate.has(mesh))continue;if(!buckets.has(mesh.material))buckets.set(mesh.material,[]);buckets.get(mesh.material).push(mesh);}
   for(const [material,meshes]of buckets){if(meshes.length<2)continue;const geos=meshes.map(mesh=>{mesh.updateMatrix();const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();return g.applyMatrix4(mesh.matrix);});const merged=new THREE.Mesh(mergeGeometries(geos),material);merged.castShadow=true;merged.receiveShadow=true;merged.userData.partId=component.id;group.add(merged);for(const mesh of meshes)group.remove(mesh);for(const geo of geos)geo.dispose();}
  }
  component.meshes=component.groups.flatMap(group=>group.children.filter(mesh=>mesh.isMesh));
 }
 model.selectable.splice(0,model.selectable.length,...[...model.parts.values()].flatMap(component=>component.meshes));
}
function breaker(k,g,x,y,z,w,h,main=false){
 const {box,cyl}=k;box(g,w,h,.29,'rubber',[x,y,z]);box(g,w*.83,h*.85,.07,'dark',[x,y,z+.18]);box(g,w*.35,h*.42,.035,0x849da4,[x-w*.2,y+.08,z+.23]);
 box(g,w*.19,h*.4,.1,'rubber',[x+w*.23,y,z+.26]);box(g,w*.15,.045,.02,'red',[x+w*.23,y-.03,z+.32]);
 for(const dx of [-w*.29,0,w*.29])for(const sign of [-1,1]){box(g,.06,.1,.075,'copper',[x+dx,y+sign*(h/2+.025),z]);cyl(g,.026,.014,'steel',[x+dx,y+sign*(h/2+.04),z+.048],[Math.PI/2,0,0],.026,6);}
 if(main){box(g,w*.58,.055,.08,'steel',[x,y-h*.32,z+.24]);for(const dx of [-.13,.13])cyl(g,.035,.025,dx<0?'red':0x739581,[x+dx,y-.06,z+.235],[Math.PI/2,0,0]);}
}
export function createRMU(){
 const k=createKit(RMU_PARTS),{part,box,cyl,ring,line,beam,helix}=k;
 const frame=part('frame',[0,0,0],[1.95,1,-.7]);box(frame,3.9,.16,1.9,'steel',[0,.15,0]);box(frame,3.9,.12,1.9,'steel',[0,3.85,0]);
 for(const x of [-1.92,-.64,.64,1.92]){box(frame,.07,3.6,.09,'steel',[x,2,-.88]);box(frame,.07,3.6,.09,'steel',[x,2,.88]);box(frame,.055,.1,1.85,'steel',[x,1.23,0]);}
 const back=part('shell',[0,.1,-2],[0,2,-.96]);box(back,3.9,3.56,.06,'white',[0,2,-.96]);
 for(const sign of [-1,1]){const side=part('shell',[sign*1.5,0,0]);box(side,.06,3.56,1.9,'white',[sign*1.96,2,0]);}
 const doors=part('doors',[0,-.1,2.7],[0,2,1.05]);
 for(const [i,x]of [-1.27,0,1.27].entries()){
  box(doors,1.17,3.54,.065,'white',[x,2,1]);plate(k,doors,['RING IN','RING OUT','TRANSFORMER'][i],1.02,.17,[x,3.58,1.045]);
  box(doors,.025,.57,.014,'dark',[x,2.87,1.045],0);box(doors,.4,.025,.014,'dark',[x,3.1,1.045],0);cyl(doors,.105,.05,'dark',[x,2.4,1.08],[Math.PI/2,0,0]);box(doors,.25,.035,.035,'red',[x,2.4,1.13]);
  box(doors,.07,.3,.05,'dark',[x+.44,1.55,1.07]);warning(k,doors,x,.75,1.045);
 }
 const bus=part('bus',[0,2.6,-.25],[0,3.34,0]);for(const z of [-.48,0,.48]){box(bus,3.58,.075,.095,'copper',[0,3.36,z]);for(const x of [-1.27,0,1.27]){cyl(bus,.1,.22,'ceramic',[x,3.2,z]);box(bus,.19,.04,.18,'steel',[x,3.08,z]);}}
 const ways=part('ways',[-1.6,.85,.3],[-.7,2.35,0]);for(const x of [-1.27,0])for(const z of [-.48,0,.48]){
  cyl(ways,.07,.38,'copper',[x,3.13,z]);cyl(ways,.12,.15,'ceramic',[x,2.88,z]);box(ways,.17,.1,.16,'brass',[x,2.74,z]);
  beam(ways,[x,2.67,z],[x-.2,2.09,z],.065,'copper');cyl(ways,.095,.15,'brass',[x-.2,2.04,z]);cyl(ways,.09,.55,'ceramic',[x-.2,1.73,z]);cyl(ways,.045,.85,'copper',[x-.2,1.57,z]);
 }for(const x of [-1.27,0])cyl(ways,.055,1.3,'steel',[x-.2,2.02,0],[Math.PI/2,0,0]);
 const cb=part('protection',[1.6,1.05,.4],[1.27,2.4,0]);for(const z of [-.48,0,.48]){
  cyl(cb,.05,1.95,'copper',[1.27,2.36,z]);cyl(cb,.16,.7,'ceramic',[1.27,2.52,z]);for(const y of [2.17,2.87])cyl(cb,.18,.06,'steel',[1.27,y,z]);for(let i=0;i<5;i++)cyl(cb,.185,.025,'white',[1.27,2.28+i*.11,z]);
 }box(cb,.48,.14,1.3,'dark',[1.27,1.56,0]);
 const mechanism=part('mechanism',[2,.2,1.35],[1.27,1.65,.65]);box(mechanism,.71,.58,.25,'dark',[1.27,1.69,.58]);cyl(mechanism,.055,1.25,'steel',[1.27,1.69,0],[Math.PI/2,0,0]);helix(mechanism,{r:.095,height:.34,turns:8,wire:.02,pos:[1.13,1.7,.77],mat:'steel'});box(mechanism,.13,.28,.1,'copper',[1.46,1.72,.77]);
 const earth=part('earth',[0,-.02,1.65],[0,.7,.55]);box(earth,3.66,.07,.09,'copper',[0,.32,.73]);for(const x of [-1.27,0,1.27]){cyl(earth,.045,1.35,'steel',[x-.32,.87,0],[Math.PI/2,0,0]);for(const z of [-.48,0,.48])beam(earth,[x-.32,.87,z],[x-.52,1.13,z],.055,'copper');line(earth,[[x-.32,.87,.63],[x-.32,.32,.73]],.025,'copper');}
 const relay=part('relays',[1.4,1.4,1.7],[1.27,3.15,.82]);box(relay,.68,.42,.18,'dark',[1.27,3.09,.7]);box(relay,.42,.22,.015,0x91b9b7,[1.22,3.13,.805]);for(const dx of [-.2,0,.2])box(relay,.06,.035,.02,'white',[1.27+dx,2.95,.806]);for(const x of [-1.27,0,1.27])for(const dx of [-.13,0,.13])cyl(relay,.03,.025,'brass',[x+dx,3.4,.85],[Math.PI/2,0,0]);
 const ct=part('ct',[2,.1,.5],[1.27,1.25,0]);for(const z of [-.48,0,.48]){ring(ct,.145,.065,'brass',[1.27,1.23,z]);box(ct,.14,.07,.09,'dark',[1.46,1.23,z]);}
 for(const x of [-1.27,0,1.27])for(const z of [-.48,0,.48]){const device=x===1.27?cb:ways,top=x===1.27?3.335:3.32;k.cable(bus,[[x,3.36,z],[x+.06,3.4,z],[x,top,z]],.04,'copper',bus,device);k.terminal(bus,[x,3.4,z],.04);k.terminal(device,[x,top,z],.035);}
 const cables=part('cables',[0,-.03,1.15],[-1,.6,.1]);for(const x of [-1.27,0,1.27])for(const z of [-.48,0,.48]){
  const dx=x===1.27?x:x-.2,device=x===1.27?cb:ways,y=x===1.27?1.43:1.2;box(frame,.23,.12,.23,'rubber',[dx,.25,z]);k.terminal(frame,[dx,.31,z],.04);k.cable(cables,[[dx,.31,z],[dx,.64,z],[dx,y,z]],.045,'rubber',frame,device);cyl(device,.11,.25,'rubber',[dx,y-.14,z]);box(device,.19,.15,.19,'dark',[dx,y,z]);k.terminal(device,[dx,y,z],.04);if(x===1.27){k.cable(relay,[[1.46,1.23,z],[1.7,1.5,z],[1.27+z*.3,2.88,.7]],.013,'rubber',ct,relay);k.terminal(ct,[1.46,1.23,z],.022);k.terminal(relay,[1.27+z*.3,2.88,.7],.022);}
 }
 const aux=part('arresters',[1.8,.3,-1.2],[1.65,.75,-.5]);for(const z of [-.48,0,.48]){cyl(aux,.085,.4,'ceramic',[1.68,.69,z]);for(let i=0;i<4;i++)cyl(aux,.115,.025,'white',[1.68,.54+i*.1,z]);k.cable(aux,[[1.68,.89,z],[1.53,1.16,z],[1.27,1.43,z]],.017,'copper',aux,cb);k.cable(aux,[[1.68,.49,z],[1.68,.32,.73]],.017,'copper',aux,earth);k.terminal(aux,[1.68,.89,z],.025);k.terminal(earth,[1.68,.355,.73],.032);}
 box(aux,.57,.16,.1,'steel',[-.1,.52,-.76]);for(let i=0;i<6;i++)box(aux,.058,.12,.05,i<2?'red':'white',[-.31+i*.085,.52,-.68]);box(aux,.43,.13,.2,'dark',[-1.22,.42,-.69]);k.cable(earth,[[0,.32,.73],[0,.26,.83],[0,.23,.88]],.025,'copper',earth,frame);k.terminal(earth,[0,.355,.73],.04);k.terminal(frame,[0,.23,.88],.04);
 const model=k.finish();batchSurfaces(model);model.setExplosion(0);return model;
}
export function createMVPS(){
 const k=createKit(MVPS_PARTS),{part,box,cyl,line}=k;
 const skid=part('skid',[0,0,0],[5.7,.3,2.4]);box(skid,12.35,.28,5.05,'dark',[0,.27,0]);box(skid,12.05,.07,4.72,'steel',[0,.45,0]);
 for(const x of [-6,6])for(const z of [-2.36,2.36]){box(skid,.2,5.18,.2,'white',[x,3.03,z]);for(const y of [.42,5.63]){box(skid,.32,.24,.32,'steel',[x,y,z]);box(skid,.12,.09,.02,'dark',[x,y,z+.17]);}}
 for(const z of [-2.37,2.37]){box(skid,12.1,.17,.16,'white',[0,5.59,z]);box(skid,12.1,.2,.16,'white',[0,.58,z]);}
 for(const x of [-2.65,2.45])box(skid,.11,4.9,.12,'steel',[x,3.05,2.36]);
 const roof=part('roof',[0,3.8,0],[0,5.75,0]);box(roof,12.42,.12,5.04,'white',[0,5.79,0]);for(let x=-5.8;x<6;x+=.29)box(roof,.055,.05,4.8,'steel',[x,5.87,0],.008);
 const back=part('walls',[0,.3,-2.4],[0,3,-2.4]);box(back,12,4.93,.1,'white',[0,3.1,-2.39]);for(let x=-5.85;x<6;x+=.27)box(back,.065,4.82,.075,'white',[x,3.1,-2.48]);
 for(const s of [-1,1]){const side=part('walls',[s*2.5,0,-.4]);box(side,.1,4.93,4.6,'white',[s*6,3.1,0]);for(let z=-2.2;z<2.3;z+=.28)box(side,.075,4.8,.07,'white',[s*6.09,3.1,z]);}
 for(const x of [-2.65,2.45]){const wall=part('walls',[x<0?-1.3:1.3,.4,-2.4]);box(wall,.07,4.92,4.62,'steel',[x,3.1,0]);}
 const doors=part('doors',[0,.15,.9],[-4.3,3,2.45]);for(const [x,w,name]of [[-5.13,1.52,'800 V AC'],[-3.52,1.53,'LV INPUTS'],[4.23,3.25,'13.8 kV RMU']]){
  box(doors,w,4.73,.1,'white',[x,3.04,2.4]);plate(k,doors,name,Math.min(w-.12,2.4),.24,[x,4.97,2.459]);warning(k,doors,x,3.43,2.46);
  box(doors,.07,.44,.055,'dark',[x+w*.33,2.75,2.49]);for(const y of [1.23,4.7])box(doors,.08,.2,.08,'steel',[x-w*.47,y,2.46]);
  for(let i=0;i<7;i++)box(doors,w*.74,.034,.03,'steel',[x,1.02+i*.09,2.47]);
 }
 const grilles=part('grilles',[0,.3,1.8],[0,3.4,2.42]);for(const x of [-1.36,1.16]){for(const dx of [-1.2,1.2])box(grilles,.07,4.74,.15,'steel',[x+dx,3.04,2.4]);for(const y of [.69,5.39])box(grilles,2.46,.07,.15,'steel',[x,y,2.4]);for(let y=.83;y<5.3;y+=.19){const fin=box(grilles,2.34,.055,.22,'steel',[x,y,2.4]);fin.rotation.x=-.38;}}
 plate(k,grilles,'TRANSFORMER',2.35,.27,[-.1,5.15,2.56]);
 const lv=part('lv',[-1.6,.3,0],[-4.28,2.85,0]);box(lv,2.9,.13,1.55,'steel',[-4.28,.66,0]);box(lv,2.9,.13,1.55,'steel',[-4.28,5.14,0]);box(lv,2.9,4.42,.08,'paint',[-4.28,2.91,-.73]);for(const x of [-5.69,-4.28,-2.87])box(lv,.06,4.43,1.55,'steel',[x,2.91,0]);
 const feeders=part('feeders',[-2.1,.3,1.65],[-4.3,2.7,.85]),mains=part('mains',[-2.1,1.4,1.65],[-4.3,4.5,.85]),lvbus=part('lvbus',[-1.6,1,-.9],[-4.3,3.5,-.2]);
 const links=part('links',[0,-.02,1.2],[1,1,1]),feederMeshes=[],blankMeshes=[],ports={};
 for(const x of [-5,-3.56]){breaker(k,mains,x,4.5,.5,1.05,.71,true);plate(k,mains,'MAIN ACB',.8,.11,[x,4.7,.732]);for(const [phase,z]of [-.31,-.11,.09].entries()){box(lvbus,.085,3.38,.07,'copper',[x,2.65,z]);k.cable(lvbus,[[x,4.15,z],[x+(phase-1)*.3045,4.05,z],[x+(phase-1)*.3045,4.12,.5]],.025,'copper',lvbus,mains);k.terminal(lvbus,[x,4.15,z],.032,[0,0,1]);k.terminal(mains,[x+(phase-1)*.3045,4.12,.55],.035,[0,0,1]);}}
 for(let i=0;i<28;i++){
  const bank=Math.floor(i/14),n=i%14,x=-5.33+bank*1.44+(n%2)*.65,y=1.29+Math.floor(n/2)*.385;
  const before=feeders.children.length,beforeCable=links.children.length,beforeBus=lvbus.children.length,beforeSkid=skid.children.length,entryZ=-.12+Math.floor(n/2)*.12;ports[`inverter-${i+1}`]=[x,.57,entryZ];
  breaker(k,feeders,x,y,.46,.45,.27);plate(k,feeders,String(i+1).padStart(2,'0'),.13,.07,[x-.1,y+.005,.684]);
  for(const [phase,z]of [-.31,-.11,.09].entries()){
   box(lvbus,Math.abs(x-(-5+bank*1.44))+.07,.04,.035,'copper',[(x-5+bank*1.44)/2,y+.19,z],0);k.cable(lvbus,[[x+(phase-1)*.1305,y+.16,.46],[x+(phase-1)*.1305,y+.19,z],[x,y+.19,z]],.014,'copper',feeders,lvbus);k.terminal(lvbus,[x,y+.19,z],.021,[0,0,1]);k.terminal(feeders,[x+(phase-1)*.1305,y+.16,.5],.021,[0,0,1]);
   const px=x+(phase-1)*.1305;box(skid,.085,.09,.085,'rubber',[px,.525,entryZ]);k.terminal(skid,[px,.57,entryZ],.024);k.cable(links,[[px,.57,entryZ],[px,y-.25,entryZ],[px,y-.16,.46]],.012,'rubber',skid,feeders);k.terminal(feeders,[px,y-.16,.5],.021,[0,0,1]);
  }
  feederMeshes.push([...feeders.children.slice(before),...links.children.slice(beforeCable),...lvbus.children.slice(beforeBus),...skid.children.slice(beforeSkid)]);
  if(i===27){const blank=box(feeders,.48,.3,.04,'steel',[x,y,.67]);blank.visible=false;blankMeshes.push(blank);}
 }
 const tx=part('transformer',[0,1.05,-.15],[0,2.7,.8]);const transformer=createTransformer();transformer.setExplosion(0);transformer.root.updateMatrixWorld(true);embed(k,tx,[...transformer.parts.values()],[-.1,.56,-.45],[.56,.56,.56]);
 const rmu=createRMU();rmu.root.updateMatrixWorld(true);
 const mapping=[['rmu',['frame','bus'],[1.55,.2,0],[4.2,2.9,0]],['rmupanels',['doors'],[2,-.1,2.7],[4.2,2.7,1]],['rmuways',['ways'],[1.85,1,1],[3.65,3,.3]],['rmubreaker',['protection','mechanism'],[3.5,1.6,1],[5.15,3,.3]],['rmuearth',['earth'],[2,.3,1.7],[4.2,1.1,.6]],['protection',['relays','ct'],[2.3,2.6,2],[5.1,3.9,.8]],['aux',['arresters'],[1.8,.2,-1.4],[5,1,-.5]]];
 const rmuGroups={};for(const [id,source,delta,anchor]of mapping){const group=part(id,delta,anchor);for(const sourceId of source)rmuGroups[sourceId]=group;embed(k,group,source.map(id=>rmu.parts.get(id)),[4.16,.57,-.12],[.76,1.15,1],true);}
 rmuGroups.cables=links;embed(k,links,[rmu.parts.get('cables')],[4.16,.57,-.12],[.76,1.15,1],true);
 for(const connection of rmu.connections){const owner=rmuGroups[connection.mesh.userData.partId],from=rmuGroups[connection.from.userData.partId],to=rmuGroups[connection.to.userData.partId];if(!owner||!from||!to)throw new Error('Unmapped RMU connection');k.cable(owner,connection.points.map(p=>[4.16+p.x*.76,.57+p.y*1.15,-.12+p.z]),connection.radius*.85,connection.mesh.material.color.getHex(),from,to);}
 // Two LV bus ducts and one three-phase MV cable route are schematic internal links.
 for(const phase of [-1,0,1])for(const x of [-5,-3.56]){k.cable(links,[[x+phase*.3045,4.88,.5],[x+phase*.3045,4.98,-1.35+phase*.16],[-2.5,4.98,-1.35+phase*.16],[phase*.868-.1,3.6064,.0428]],.028,'copper',mains,tx);k.terminal(mains,[x+phase*.3045,4.88,.55],.035,[0,0,1]);k.terminal(tx,[phase*.868-.1,3.6064,.0428],.035);}
 for(const phase of [-1,0,1]){k.cable(links,[[phase*.868-.1,3.9536,-.926],[2.05,4.45,-1.23+phase*.2],[2.85,.8,-1.23+phase*.2],[5.1252,.9265,phase*.48-.12]],.045,'rubber',tx,rmuGroups.frame);k.terminal(tx,[phase*.868-.1,3.9536,-.926],.035);box(skid,.22,.14,.22,'rubber',[3.0428,.53,phase*.48-.12]);k.terminal(skid,[3.0428,.6,phase*.48-.12],.04);k.cable(links,[[3.0428,.9265,phase*.48-.12],[3.0428,.6,phase*.48-.12]],.045,'rubber',rmuGroups.frame,skid);}ports.output=[3.0428,.6,-.12];ports.outputPhases=[-1,0,1].map(phase=>[3.0428,.6,phase*.48-.12]);
 const aux=k.finish().parts.get('aux').groups[0];box(aux,.8,.63,.65,'dark',[-4.8,.96,-1.45]);for(const x of [-5,-4.6]){cyl(aux,.14,.5,'copper',[x,.99,-1.45]);box(aux,.35,.07,.6,'steel',[x,1.29,-1.45]);}box(aux,.62,1.1,.5,'white',[-3.6,1.19,-1.49]);plate(k,aux,'UPS',.39,.14,[-3.6,1.47,-1.228]);box(aux,.54,.14,.08,'steel',[-4.15,2.1,-1.45]);for(let i=0;i<4;i++)box(aux,.095,.28,.17,i<3?'red':'white',[-4.32+i*.115,2.25,-1.44]);
 const earth=part('earth',[0,-.08,-.4],[0,.58,1.55]);box(earth,11.5,.045,.12,'copper',[0,.59,1.68]);for(const [x,destination,y,z]of [[-5.8,skid,.58,1.9],[-4.3,lv,.66,.25],[0,tx,.64,.25],[4.2,rmuGroups.frame,.8,.25],[5.8,skid,.58,1.9]]){k.cable(earth,[[x,.59,1.68],[x,y,z]],.02,'copper',earth,destination);k.terminal(earth,[x,.62,1.68],.034);k.terminal(destination,[x,y,z],.034);}box(lv,.2,.15,.16,'rubber',[-4.3,1.05,-.58]);k.terminal(lv,[-4.3,1.05,-.49],.025,[0,0,1]);k.terminal(aux,[-5,1.33,-1.45],.025);k.cable(aux,[[-4.3,1.05,-.49],[-4.65,1.5,-.9],[-5,1.33,-1.45]],.018,'rubber',lv,aux);k.terminal(aux,[-4.6,1.33,-1.45],.025);k.cable(aux,[[-4.6,1.33,-1.45],[-4.3,1.4,-1.25],[-3.6,1.15,-1.23]],.018,'rubber',aux,aux);k.terminal(aux,[-3.6,1.15,-1.23],.025,[0,0,1]);
 const model=k.finish(),translate=model.setExplosion;batchSurfaces(model,new Set([...feederMeshes[27],...blankMeshes]));model.getAnchor=(id,out)=>{const component=model.parts.get(id);return out.copy(component.anchor).applyMatrix4(component.anchorGroup.matrix);};model.setExplosion=value=>{translate(value);for(const [g,amount]of [[doors,1.22],[grilles,1.1]]){g.rotation.x=amount*value;const pivot=new THREE.Vector3(0,.68,2.4);g.position.add(pivot.clone().sub(pivot.applyEuler(g.rotation)));}model.root.updateMatrixWorld(true);};model.terminals=ports;model.setInstance=({station=1}={})=>{for(const m of feederMeshes[27])m.visible=station!==2;for(const m of blankMeshes)m.visible=station===2;model.feederCount=station===2?27:28;};model.setInstance();model.setExplosion(0);return model;
}
