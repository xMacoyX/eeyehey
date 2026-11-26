import * as THREE from 'three';
import { bakeModel } from './yard.js';

// One unit per stage is shown so the power flow reads end to end. A real plant
// repeats every stage many times; quantities are deliberately not modelled here.
export function createPlant(models){
 const root=new THREE.Group(),instances=new Map(),selectable=[],anchors={},routes=[],trenchCovers=[];
 const pickMaterial=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false});
 const concrete=new THREE.MeshStandardMaterial({color:0xc2c9c8,roughness:.93});
 const gravel=new THREE.MeshStandardMaterial({color:0xb9bcb4,roughness:1});
 function box(w,h,d,mat,pos){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(...pos);m.receiveShadow=true;root.add(m);return m;}
 box(34,.65,86,new THREE.MeshStandardMaterial({color:0xd3dad5,roughness:1}),[0,-.5,7]);
 // Collection conductors leave each terminal vertically, then run below the soil
 // beneath segmented trench covers. Above-ground equipment wiring is unchanged.
 function route(points,color=0xb97648,radius=.22){
  const depth=-.65,start=points[0],end=points.at(-1),buried=points.map(p=>[p[0],depth,p[2]]),path=[start,...buried,end],meshes=[],id=routes.length;
  const material=new THREE.MeshStandardMaterial({color,roughness:.65});
  for(let i=1;i<path.length;i++){
   const a=new THREE.Vector3(...path[i-1]),b=new THREE.Vector3(...path[i]),delta=b.clone().sub(a);if(delta.length()<.00001)continue;
   const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),8),material);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());mesh.visible=false;mesh.userData.externalCollection=true;mesh.userData.collectionRoute=id;mesh.userData.buried=i>1&&i<path.length-1;root.add(mesh);meshes.push(mesh);
   if(!mesh.userData.buried)continue;
   const length=delta.length(),count=Math.ceil(length/2.5),unit=length/count;
   for(let j=0;j<count;j++){const center=a.clone().addScaledVector(delta,(j+.5)/count);center.y=-.09;trenchCovers.push({position:center,size:new THREE.Vector3(.6+radius*2,.13,Math.max(.02,unit-.045)),yaw:Math.atan2(delta.x,delta.z),routeId:id});}
  }
  routes.push({id,points:path.map(p=>new THREE.Vector3(...p)),radius,meshes});
 }
 function addInstance(data,object){object.userData.instanceId=data.id;object.traverse(m=>{if(m.isMesh)m.userData.instanceId=data.id;});root.add(object);instances.set(data.id,{...data,object});return object;}
 function pickBounds(object,id){object.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(object).expandByScalar(.6),size=bounds.getSize(new THREE.Vector3());const proxy=new THREE.Mesh(new THREE.BoxGeometry(size.x,size.y,size.z),pickMaterial);proxy.position.copy(bounds.getCenter(new THREE.Vector3()));proxy.userData.instanceId=id;root.add(proxy);selectable.push(proxy);}
 const place=(point,origin,scale)=>point.map((v,i)=>origin[i]+v*scale);
 // Each stage sits further along +z, so the overview reads as one line of power flow.
 const ARRAY_Z=-26,INVERTER_Z=-11,STATION_Z=4,ROOM_Z=22,YARD_Z=40;

 // Stage 1 - one PV array.
 const panelField=new THREE.Group();root.add(panelField);
 instances.set('solar-field',{id:'solar-field',type:'solar',label:'PV array',phase:null,object:panelField,description:'Modules convert sunlight into DC and feed it into series strings. One array is shown; a real plant has many arrays feeding many inverters.'});
 const panelPrototype=bakeModel(models.get('solar')),inverterPrototype=bakeModel(models.get('inverter'));
 for(const offset of [-4.5,4.5]){
  const table=panelPrototype.clone(true);table.position.set(offset,.15,ARRAY_Z);table.scale.setScalar(1.35);panelField.add(table);pickBounds(table,'solar-field');
  for(const polarity of [-1,1]){
   const port=offset<0?0:1;
   const start=place(models.get('solar').terminals[polarity===1?'positive':'negative'],[offset,.15,ARRAY_Z],1.35);
   const end=place(models.get('inverter').terminals.dc[port][polarity===1?0:1],[0,.2,INVERTER_Z],3.2);
   route([start,[offset+polarity*.35,.4,ARRAY_Z+6],[end[0]+polarity*.35,.4,INVERTER_Z-6],end],polarity===1?0x9b5144:0x344957,.0054);
  }
 }

 // Stage 2 - one string inverter.
 const inverter=inverterPrototype.clone(true);inverter.scale.setScalar(3.2);inverter.position.set(0,.2,INVERTER_Z);
 addInstance({id:'inverter-1',type:'inverter',label:'String inverter',phase:null,station:1,description:'Converts the DC from the panel strings into three-phase AC and feeds it to the medium voltage station. One inverter is shown; a real plant has many working in parallel.'},inverter);
 pickBounds(inverter,'inverter-1');

 // Stage 3 - one medium voltage power station, holding its RMU and step-up transformer.
 const stationModel=models.get('mvps');stationModel.setInstance({station:1});
 const station=bakeModel(stationModel);station.position.set(0,.12,STATION_Z);station.scale.setScalar(1.5);
 box(21,.25,9,concrete,[0,.1,STATION_Z]);
 addInstance({id:'mvps-1',type:'mvps',label:'MV power station',phase:null,station:1,description:'Collects the inverter feeders through their breakers, steps the voltage up through the station transformer, and switches onto the feeder cables through the RMU. One station is shown; a real plant has several. Expand to reveal its compartments.'},station);
 station.traverse(m=>{if(m.isMesh)selectable.push(m);});
 for(const type of ['rmu','mvtransformer'])instances.set(`${type}-1`,{
  id:`${type}-1`,type,label:type==='rmu'?'Ring main unit':'Step-up transformer',phase:null,station:1,object:station,
  description:type==='rmu'
   ?'The RMU switches the station onto the feeder cable running to the switchgear building.'
   :'The step-up transformer raises the collected inverter output to the medium voltage feeder level, so power travels onward with lower losses.'
 });
 for(const phase of [-1,0,1]){
  const start=place([phase*.72,.07,.43],[0,.2,INVERTER_Z],3.2);
  const port=stationModel.terminals['inverter-1'];
  const end=place([port[0]+phase*.1305,port[1],port[2]],[0,.12,STATION_Z],1.5);
  route([start,[start[0],.35,INVERTER_Z+6+phase*.22],[end[0],.35,STATION_Z-6+phase*.22],end],0x668f9c,.03);
 }

 // Stage 4 - the switchgear building. Its three feeder cubicles are kept.
 const room=bakeModel(models.get('switchgear'));room.position.set(0,.12,ROOM_Z);room.scale.setScalar(1.45);
 addInstance({id:'switchgear-1',type:'switchgear',label:'Switchgear building',phase:null,description:'The station feeders arrive here and join a common bus. The main feeder then carries the combined output to the grid substation. Three feeder cubicles are shown, each switched and protected by an inspectable three-pole circuit breaker.'},room);
 room.traverse(m=>{if(m.isMesh)selectable.push(m);});
 for(const phase of [-1,0,1]){
  const start=place(stationModel.terminals.outputPhases[phase+1],[0,.12,STATION_Z],1.5);
  const port=models.get('switchgear').terminals.sub1;
  const end=place([port[0]+phase*.41,port[1],port[2]],[0,.12,ROOM_Z],1.45);
  route([start,[start[0],.35,STATION_Z+7+phase*.22],[end[0],.35,ROOM_Z-7+phase*.22],end],0xb97648,.06);
 }

 // Stage 5 - the grid substation the main feeder exports into. Selecting it opens the substation overview.
 // Substation equipment is only loaded with the full catalogue, so this stage is optional.
 const gridModel=models.get('transformer');
 if(gridModel){
  const gridYard=new THREE.Group();
  box(26,.3,17,gravel,[0,.08,YARD_Z]);
  const gridTransformer=bakeModel(gridModel);gridTransformer.scale.setScalar(1.15);gridTransformer.position.set(0,.3,YARD_Z);gridYard.add(gridTransformer);
  addInstance({id:'grid-yard',type:'yard',label:'Grid substation',phase:null,description:'The main feeder ends at the grid substation, where the plant output is transformed and metered for export.'},gridYard);
  pickBounds(gridYard,'grid-yard');
  for(const phase of [-1,0,1]){
   const port=models.get('switchgear').terminals.main;
   const start=place([port[0]+phase*.41,port[1],port[2]],[0,.12,ROOM_Z],1.45);
   route([start,[start[0],.35,ROOM_Z+8+phase*.22],[phase*.9,.35,YARD_Z-8+phase*.22],[phase*.9,.5,YARD_Z-5]],0xb97648,.06);
  }
 }

 // Shared cover instances keep the overview draw-call cost bounded.
 const trenchCoverMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x8e9995,roughness:.95}),trenchCovers.length);trenchCoverMesh.name='collection-trench-covers';
 trenchCovers.forEach((cover,i)=>trenchCoverMesh.setMatrixAt(i,new THREE.Matrix4().compose(cover.position,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),cover.yaw),cover.size)));root.add(trenchCoverMesh);
 const highlightBox=new THREE.Box3Helper(new THREE.Box3(),0xc17442);highlightBox.visible=false;highlightBox.material.depthTest=false;highlightBox.renderOrder=20;root.add(highlightBox);
 Object.assign(anchors,{solar:new THREE.Vector3(0,5,ARRAY_Z-3),inverter:new THREE.Vector3(0,8,INVERTER_Z),mvps:new THREE.Vector3(0,9,STATION_Z),switchgear:new THREE.Vector3(0,8,ROOM_Z),yard:new THREE.Vector3(0,7,YARD_Z)});
 const labels=[
  {id:'solar',name:'PV panels',short:'Generates DC',tag:'PV',color:'#315578'},
  {id:'inverter',name:'String inverter',short:'DC → AC',tag:'INV',color:'#8b9fa7'},
  {id:'mvps',name:'Medium voltage station',short:'Steps up to MV',tag:'MVPS',color:'#8ba09c',instanceId:'mvps-1'},
  {id:'switchgear',name:'Switchgear building',short:'Three feeders',tag:'BLDG',color:'#aa906f'}
 ];
 if(instances.has('grid-yard'))labels.push({id:'yard',name:'Grid substation',short:'Export to grid ↗',tag:'SUB',color:'#9a8f7a',instanceId:'grid-yard'});
 return {root,instances,selectable,anchors,labels,routes,trenchCovers,trenchCoverMesh,highlight(id){const instance=instances.get(id);highlightBox.visible=!!instance;if(instance){highlightBox.box.setFromObject(instance.object);highlightBox.updateMatrixWorld(true);}},getDefaultInstance(type){return [...instances.values()].find(i=>i.type===type);}};
}
