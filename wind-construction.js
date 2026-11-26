import * as THREE from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {createConstructionState,CONSTRUCTION_STEPS} from './wind-construction-state.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),smooth=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};

// Keep the inclined boom above the expanded load footprint before it enters it.
// This is schematic clearance, not a crane-capacity or lifting-plan calculation.
export function constructionBoomTip(loadBox,hook,base=V(14,1.8,13),margin=.8,minHeadroom=3,obstacles=[loadBox]){
 const tip=hook.clone();tip.y=hook.y+minHeadroom;
 for(const box of obstacles){const bound=box.clone().expandByScalar(margin);let enter=0,leave=1;
  for(const axis of ['x','z']){const d=tip[axis]-base[axis];if(Math.abs(d)<1e-8){if(base[axis]<bound.min[axis]||base[axis]>bound.max[axis]){leave=-1;break;}}else{const p=(bound.min[axis]-base[axis])/d,q=(bound.max[axis]-base[axis])/d;enter=Math.max(enter,Math.min(p,q));leave=Math.min(leave,Math.max(p,q));}}
  if(enter<=leave&&leave>=0&&enter<=1)tip.y=Math.max(tip.y,base.y+(bound.max.y-base.y)/Math.max(.03,enter)+1);
 }return tip;
}
const ROTOR_CENTER=V(0,20.5,4.15),ROTOR_STEP=Math.PI*2/3;
function rotorAngle(s){const blade=Math.max(0,Math.min(2,s.index-7)),index=s.running&&s.index>=7&&s.index<9?smooth((s.progress-.90)/.10):0;return -Math.PI/2-(blade+index)*ROTOR_STEP;}
function targetCenter(a,index,angle){return index>=6?a.center.clone().sub(ROTOR_CENTER).applyAxisAngle(V(0,0,1),angle).add(ROTOR_CENTER):a.center.clone();}
function assemblyPose(a,index,progress,moving,installed,angle){
 const target=targetCenter(a,index,angle);let position=installed?target:a.stage.clone(),rotation=index>=6?new THREE.Quaternion().setFromAxisAngle(V(0,0,1),index===6?angle:-Math.PI/2-(index-7)*ROTOR_STEP):new THREE.Quaternion();
 if(moving){if(index===0){position=a.center.clone();position.y-=.3*(1-smooth(progress/.75));}
  else if(index===6){const high=target.y+5,front=target.clone().setZ(target.z+3);position=a.stage.clone();position.y=THREE.MathUtils.lerp(a.stage.y,high,smooth((progress-.14)/.28));position.lerp(front.clone().setY(high),smooth((progress-.42)/.16));position.y=THREE.MathUtils.lerp(position.y,target.y,smooth((progress-.58)/.10));position.lerp(target,smooth((progress-.68)/.07));}
  else if(index>=7){position=a.stage.clone();position.y=THREE.MathUtils.lerp(a.stage.y,4.5,smooth((progress-.12)/.16));position.y=THREE.MathUtils.lerp(position.y,26,smooth((progress-.36)/.12));position.lerp(target.clone().setY(26),smooth((progress-.48)/.14));position.y=THREE.MathUtils.lerp(position.y,target.y,smooth((progress-.62)/.11));}
  else {const lift=smooth((progress-.14)/.28),travel=smooth((progress-.42)/.33),height=Math.max(a.center.y+3,a.stage.y+5);position=a.stage.clone();position.y=THREE.MathUtils.lerp(a.stage.y,height,lift);position.lerp(target.clone().setY(height),travel);position.y=THREE.MathUtils.lerp(position.y,target.y,smooth((progress-.62)/.13));}}
 return {position,rotation};
}
function assemblyTransform(a,position,rotation){return new THREE.Matrix4().makeTranslation(...position.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(rotation)).multiply(new THREE.Matrix4().makeTranslation(...a.center.clone().negate().toArray()));}

// Transform the real inspection assemblies; construction never clones turbine geometry.
export function createWindConstruction({model,scene}){
 const sequence=createConstructionState(),site=new THREE.Group();site.name='construction-site';scene.add(site);site.visible=false;
 const materials={steel:new THREE.MeshStandardMaterial({color:0x465b68,roughness:.62,metalness:.45}),copper:new THREE.MeshStandardMaterial({color:0xa6663e,roughness:.6}),dark:new THREE.MeshStandardMaterial({color:0x2d3942}),ground:new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,vertexColors:true}),gravel:new THREE.MeshStandardMaterial({color:0x62665d,roughness:1,metalness:0}),track:new THREE.MeshStandardMaterial({color:0x827058,roughness:1,metalness:0}),perimeter:new THREE.MeshStandardMaterial({color:0x6c7051,roughness:1,metalness:0}),concrete:new THREE.MeshStandardMaterial({color:0xa8b4b5,roughness:1}),ochre:new THREE.MeshStandardMaterial({color:0xc39a3a,roughness:.62,metalness:.2}),glass:new THREE.MeshStandardMaterial({color:0x1c2a33,roughness:.25,metalness:.35}),white:new THREE.MeshStandardMaterial({color:0xe4e7e2,roughness:.85}),hiVis:new THREE.MeshStandardMaterial({color:0xd3dc45,roughness:.9}),signal:new THREE.MeshStandardMaterial({color:0xd8672b,roughness:.85}),skin:new THREE.MeshStandardMaterial({color:0xb48767,roughness:1})};
 const owned=[],textures=[];let hovered=-1;
 function mesh(geometry,mat,parent=site){owned.push(geometry);const m=new THREE.Mesh(geometry,materials[mat]);parent.add(m);return m;}
 function box(w,h,d,mat,pos,parent=site){const m=mesh(new THREE.BoxGeometry(w,h,d),mat,parent);m.position.copy(pos);return m;}
 function rod(a,b,r,mat,parent=site){const m=mesh(new THREE.CylinderGeometry(r,r,1,8),mat,parent);between(m,a,b);return m;}
 function between(m,a,b){m.position.copy(a).add(b).multiplyScalar(.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());}
 // Outdoor context is visual only and deliberately excluded from getBounds().
 const terrainGeometry=new THREE.PlaneGeometry(400,400,32,32),positions=terrainGeometry.attributes.position,colors=[];
 const sage=new THREE.Color(0x637653),dryEarth=new THREE.Color(0x8a7c5d);
 for(let i=0;i<positions.count;i++){const x=positions.getX(i),z=-positions.getY(i),variation=(Math.sin(x*.12)+Math.cos(z*.16)+Math.sin((x+z)*.07))/6+.5,c=sage.clone().lerp(dryEarth,variation*.7);colors.push(c.r,c.g,c.b);if(Math.hypot(x,z)>45)positions.setZ(i,.28*Math.sin(x*.04)*Math.cos(z*.055));}
 terrainGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrainGeometry.computeVertexNormals();const terrain=mesh(terrainGeometry,'ground');terrain.name='construction-terrain';terrain.rotation.x=-Math.PI/2;terrain.position.y=-.085;
 let seed=9031;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const grain=new Uint8Array(64*64*4);for(let i=0;i<grain.length;i+=4){const value=170+Math.floor(random()*80);grain[i]=grain[i+1]=grain[i+2]=value;grain[i+3]=255;}
 const gravelTexture=new THREE.DataTexture(grain,64,64);gravelTexture.colorSpace=THREE.SRGBColorSpace;gravelTexture.wrapS=gravelTexture.wrapT=THREE.RepeatWrapping;gravelTexture.repeat.set(18,18);gravelTexture.generateMipmaps=true;gravelTexture.minFilter=THREE.LinearMipmapLinearFilter;gravelTexture.needsUpdate=true;textures.push(gravelTexture);materials.gravel.map=gravelTexture;
 function patch(points,material,y,name){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const g=new THREE.ShapeGeometry(shape);const m=mesh(g,material);m.name=name;m.rotation.x=-Math.PI/2;m.position.y=y;return m;}
 patch([[-18,-25],[16,-25],[23,-19],[23,26],[12,29],[-17,24],[-21,7]],'gravel',-.045,'gravel-hardstand');
 patch([[16,24],[21,36],[29,52],[45,77],[51,75],[35,49],[27,34],[22,24]],'track',-.065,'site-access-track');
 // Sparse surface mottling reads as compacted gravel, without extra shadow passes.
 const stoneGeometry=new THREE.DodecahedronGeometry(.08,0),stoneMaterial=new THREE.MeshStandardMaterial({color:0x929487,roughness:1,metalness:0});owned.push(stoneGeometry);materials.stones=stoneMaterial;const stones=new THREE.InstancedMesh(stoneGeometry,stoneMaterial,650),matrix=new THREE.Matrix4();stones.name='hardstand-gravel-grain';site.add(stones);for(let i=0;i<650;i++){const x=-16+random()*36,z=-23+random()*47,scale=.4+random()*1.1;matrix.compose(V(x,-.026,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),random()*Math.PI),V(scale,.2,scale));stones.setMatrixAt(i,matrix);}stones.instanceMatrix.needsUpdate=true;
 const alpha=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,r=Math.hypot((x-15.5)/15.5,(y-15.5)/15.5);alpha[i]=alpha[i+1]=alpha[i+2]=255;alpha[i+3]=Math.round(Math.max(0,1-r)**2*100);}
 const contactTexture=new THREE.DataTexture(alpha,32,32);contactTexture.needsUpdate=true;textures.push(contactTexture);materials.contact=new THREE.MeshBasicMaterial({color:0x18251a,map:contactTexture,transparent:true,depthWrite:false});
 for(const [x,z,w,d]of [[0,0,6,6],[14,13,10,8],[14,22,10,7.5],[19.3,-17.1,4.2,7.6],[20.6,-4,3.8,17.6],[-10,-8,4,4],[-10,0,4,4],[-10,8,4,4],[-10,-18,8,10],[-5,-6,3,2],[-6,12,11,2],[-6,15,11,2],[-6,18,11,2]]){const shadow=mesh(new THREE.PlaneGeometry(w,d),'contact');shadow.rotation.x=-Math.PI/2;shadow.position.set(x,-.016,z);}
 // Low perimeter posts define the work area without blocking equipment or lifts.
 for(const x of [-19,21])for(const z of [-24,-12,0,12,25]){box(.12,.55,.12,'perimeter',V(x,.22,z));box(.18,.10,.18,'concrete',V(x,.46,z));}
 const prep=new THREE.Group();prep.name='foundation-preparation';site.add(prep);
 materials.soil=new THREE.MeshStandardMaterial({color:0x625441,roughness:1,metalness:0});materials.rebar=new THREE.MeshStandardMaterial({color:0x354e5c,roughness:.65,metalness:.55});materials.formwork=new THREE.MeshStandardMaterial({color:0x936843,roughness:1,metalness:0});materials.freshConcrete=new THREE.MeshStandardMaterial({color:0xa8afaa,roughness:.95,metalness:0});
 const excavation=mesh(new THREE.CircleGeometry(2.65,64),'soil',prep);excavation.name='foundation-excavation';excavation.rotation.x=-Math.PI/2;excavation.position.y=.002;const nextBox=new THREE.Box3Helper(new THREE.Box3(),0xb76b42);nextBox.name='construction-next-highlight';nextBox.material.transparent=true;nextBox.material.opacity=.9;site.add(nextBox);owned.push(nextBox.geometry);materials.nextHighlight=nextBox.material;
 const formwork=new THREE.Group();formwork.name='foundation-formwork';prep.add(formwork);const formPanels=[];
 for(let i=0;i<16;i++){const angle=i*Math.PI/8,panel=box(.94,.46,.09,'formwork',V(2.34*Math.cos(angle),.23,2.34*Math.sin(angle)),formwork);panel.rotation.y=Math.PI/2-angle;panel.userData.restPosition=panel.position.clone();formPanels.push(panel);}
 const rebar=new THREE.Group();rebar.name='foundation-rebar';prep.add(rebar);const bars=[];
 for(const y of [.08,.22])for(let i=-4;i<=4;i++){const offset=i*.45,length=Math.sqrt(2.08**2-offset**2);bars.push(rod(V(offset,y,-length),V(offset,y,length),.028,'rebar',rebar));bars.push(rod(V(-length,y,offset),V(length,y,offset),.028,'rebar',rebar));}
 for(const bar of bars)bar.userData.restPosition=bar.position.clone();
 const anchorCage=new THREE.Group();anchorCage.name='foundation-anchor-cage';prep.add(anchorCage);
 for(let i=0;i<28;i++){const a=i*Math.PI*2/28;rod(V(1.9*Math.cos(a),.035,1.9*Math.sin(a)),V(1.9*Math.cos(a),.4,1.9*Math.sin(a)),.025,'steel',anchorCage);}
 for(const y of [.07,.30]){const ring=mesh(new THREE.TorusGeometry(1.9,.023,8,64),'rebar',anchorCage);ring.rotation.x=Math.PI/2;ring.position.y=y;}
 const concreteFill=mesh(new THREE.CylinderGeometry(2.25,2.25,1,64),'freshConcrete',prep);concreteFill.name='foundation-concrete-fill';
 function foundationPreparation(s){
  const p=s.index===0&&s.running?s.progress:0;prep.visible=s.completed===0;
  for(const [i,panel]of formPanels.entries()){const amount=smooth((p/.18*16-i)*1.5);panel.visible=amount>0;panel.position.copy(panel.userData.restPosition);panel.position.y+=(1-amount)*.55;}
  for(const [i,bar]of bars.entries()){const amount=smooth(((p-.18)/.28*bars.length-i)*1.5);bar.visible=amount>0;bar.position.copy(bar.userData.restPosition);bar.position.y+=(1-amount)*.65;}
  anchorCage.visible=p>.46;anchorCage.position.y=(1-smooth((p-.46)/.16))*.8;
  const height=.35*smooth((p-.62)/.30);concreteFill.visible=height>0;concreteFill.scale.y=Math.max(.0001,height);concreteFill.position.y=height/2;
 }
 // Rigid crane and site pieces merge into one mesh per material. Every named part
 // keeps its own local box, so clearance checks still see each track, cab,
 // counterweight, outrigger and site object rather than one loose envelope.
 const M=(x=0,y=0,z=0,ry=0,rx=0,rz=0)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(1,1,1));
 function kit(name,parent=site){
  const group=new THREE.Group(),bins=new Map(),parts=[];group.name=name;parent.add(group);let part=null,origin=null;
  const k={group,parts,
   part(id){part={id,box:new THREE.Box3()};parts.push(part);return k;},
   at(matrix=null){origin=matrix;return k;},
   add(geometry,mat,matrix){if(matrix)geometry.applyMatrix4(matrix);if(origin)geometry.applyMatrix4(origin);geometry.computeBoundingBox();part.box.union(geometry.boundingBox);if(!bins.has(mat))bins.set(mat,[]);bins.get(mat).push(geometry);return k;},
   box(w,h,d,mat,x,y,z,ry=0,rx=0){return k.add(new THREE.BoxGeometry(w,h,d),mat,M(x,y,z,ry,rx));},
   tube(a,b,r,mat,sides=6,open=false,r2=r){return k.add(new THREE.CylinderGeometry(r2,r,a.distanceTo(b),sides,1,open),mat,new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()),V(1,1,1)));},
   build(){for(const [mat,list]of bins){mesh(mergeGeometries(list,false),mat,group).name=name+'-'+mat;list.forEach(g=>g.dispose());}bins.clear();return k;}};
  return k;
 }
 // Two original, unbranded machines parked in front of the turbine: a crawler crane
 // with a fixed-length luffing lattice boom, and a smaller wheeled telescopic crane
 // standing on outriggers. Proportions are illustrative, not a rated machine.
 const hardware=[],GROUND=.145,MAIN_PARK=V(22,8,13),ASSIST_PARK=V(8.6,4.2,22);
 function hoist(c,scale){
  const k=kit(c.name+'-hook').part('block');
  k.box(.6,.95,.34,'copper',0,.72,0).tube(V(0,.72,-.2),V(0,.72,.2),.36,'steel',12).tube(V(0,-.12,0),V(0,.26,0),.09,'steel').add(new THREE.TorusGeometry(.2,.065,6,12,Math.PI*1.6),'dark',M(0,-.3,0,0,0,Math.PI*.6)).build();
  k.group.scale.setScalar(scale);c.hook=k.group;c.cable=rod(V(0,10,0),V(0,8,0),.035,'dark');c.cable.name=c.name+'-hoist-cable';c.slings=[rod(V(),V(0,1,0),.025,'copper'),rod(V(),V(0,1,0),.025,'copper')];
  hardware.push({kind:'cable',object:c.cable,name:c.name,rod:true,radius:.04},{kind:'hook',object:k.group,name:c.name,parts:k.parts},...c.slings.map(object=>({kind:'sling',object,name:c.name,rod:true,radius:.04})));
  return c;
 }
 function crawlerCrane(name,center,length){
  const root=new THREE.Group(),turret=new THREE.Group(),luff=new THREE.Group();root.name=name+'-body';root.position.copy(center);site.add(root);
  const lower=kit(name+'-crawler',root);lower.group.rotation.y=Math.PI/2;lower.group.position.y=GROUND;
  for(const side of [-1,1]){
   const x=side*2.25,face=x+side*.525;lower.part(side<0?'track-left':'track-right').box(1.05,1.14,5.95,'dark',x,.625,0);
   for(const end of [-1,1]){
    lower.tube(V(x-.525,.625,end*2.975),V(x+.525,.625,end*2.975),.57,'dark',14).tube(V(face,.625,end*2.975),V(face+side*.09,.625,end*2.975),.44,'steel',10);
    for(let i=1;i<6;i++){const a=i*Math.PI/6;lower.box(1.12,.07,.17,'steel',x,.625-.59*Math.cos(a),end*(2.975+.59*Math.sin(a)),0,-end*a);}
   }
   for(let i=0;i<18;i++)for(const y of [.035,1.215])lower.box(1.12,.07,.17,'steel',x,y,-2.89+i*.34);
   lower.box(.08,.36,5.5,'copper',face+side*.04,.62,0);
   for(let i=0;i<7;i++)lower.tube(V(face,.27,-2.1+i*.7),V(face+side*.09,.27,-2.1+i*.7),.19,'steel',8);
   for(const z of [-1.4,0,1.4])lower.tube(V(face,.98,z),V(face+side*.09,.98,z),.12,'steel',8);
  }
  lower.part('carbody').box(3.5,.7,3,'dark',0,.9,0).tube(V(0,1.25,0),V(0,1.5,0),1.3,'steel',20).build();
  turret.position.y=GROUND+1.5;root.add(turret);const upper=kit(name+'-upper',turret);
  upper.part('deck').box(3.2,.4,6.3,'dark',0,.2,-.75).tube(V(-.7,.78,.85),V(.7,.78,.85),.36,'steel',12);
  upper.part('house').box(2.5,1.6,3.5,'copper',.15,1.2,-1.55).box(2.56,.12,3.56,'dark',.15,2.06,-1.55).tube(V(1,2,-2.6),V(1,2.75,-2.6),.09,'dark');
  for(let i=0;i<4;i++)upper.box(.05,.95,.42,'dark',1.41,1.25,-2.75+i*.62);
  upper.part('cab').box(1.25,1.9,1.9,'copper',-1.95,1.15,1.25).box(1.29,.78,1.94,'glass',-1.95,1.45,1.25).box(1.35,.08,2,'dark',-1.95,2.14,1.25);
  upper.part('counterweight');for(let i=0;i<5;i++)upper.box(3.7,.38,1.25,'steel',0,.24+i*.44,-4.45);
  upper.part('boom-foot');for(const x of [-.8,.8])upper.box(.14,.8,.9,'dark',x,.75,1.6);
  upper.part('mast');const mastTop=V(0,9.6,-3.4);
  for(const x of [-1,1]){upper.tube(V(x*.8,.4,.7),V(x*.3,9.6,-3.4),.11,'copper',6);upper.tube(V(x*.3,9.6,-3.4),V(x*1.2,2.3,-4.7),.045,'dark',5);}
  for(const t of [.2,.4,.6,.8]){const a=V(-.8,.4,.7).lerp(V(-.3,9.6,-3.4),t),b=a.clone().setX(-a.x);upper.tube(a,b,.05,'copper',5);}
  upper.tube(V(-.4,9.6,-3.4),V(.4,9.6,-3.4),.28,'steel',10).build();
  // Four chords with zigzag lacing; the butt narrows to its foot pins and the
  // last bays taper to the head sheave. Its clearance proxy is one swept reach.
  luff.position.set(0,.95,1.6);turret.add(luff);const boom=kit(name+'-boom',luff).part('lattice'),bays=Math.round((length-10)/1.7),stations=[0,2,4];
  for(let i=1;i<=bays;i++)stations.push(4+i*(length-10)/bays);stations.push(length-4,length-2,length);
  const corners=y=>{const x=y>length-6?.3+.35*(length-y)/6:.65,z=y<4?.16+.49*y/4:x;return [V(-x,y,-z),V(x,y,-z),V(x,y,z),V(-x,y,z)];};
  for(const [n,y]of stations.entries()){const here=corners(y),next=stations[n+1]===undefined?null:corners(stations[n+1]);
   for(let i=0;i<4;i++){const j=(i+1)%4;boom.tube(here[i],here[j],.035,'copper',4,true);if(next){boom.tube(here[i],next[i],.075,'copper',5,true);if(n%2)boom.tube(here[j],next[i],.035,'copper',4,true);else boom.tube(here[i],next[j],.035,'copper',4,true);}}}
  boom.tube(V(-.32,length,0),V(.32,length,0),.42,'steel',12).tube(V(-.72,0,0),V(.72,0,0),.12,'steel',8);for(const x of [-.36,.36])boom.box(.08,1.1,.9,'dark',x,length-.2,0);boom.build();
  const pendants=[0,1].map(()=>rod(V(),V(0,1,0),.04,'dark',turret));
  hardware.push({kind:'body',object:lower.group,name,parts:lower.parts},{kind:'body',object:upper.group,name,parts:upper.parts},{kind:'boom',object:boom.group,name,reach:{a:V(),b:V(0,length,0),radius:1}},...pendants.map(object=>({kind:'pendant',object,name,rod:true,radius:.05})));
  return hoist({name,center,length,body:root,turret,luff,boom:boom.group,pendants,mastTop},1);
 }
 function telescopicCrane(name,center){
  const root=new THREE.Group(),turret=new THREE.Group(),luff=new THREE.Group(),section=6.5;root.name=name+'-body';root.position.copy(center);site.add(root);
  const carrier=kit(name+'-carrier',root);carrier.group.rotation.y=-Math.PI/2;
  carrier.part('chassis').box(1.9,.55,8.1,'ochre',0,1.02,.65).box(1.96,.16,8.16,'dark',0,.78,.65);
  carrier.part('driver-cab').box(1.9,1.05,1.3,'ochre',0,1.5,4.05).box(1.94,.5,1.34,'glass',0,1.66,4.07);
  for(const [n,z]of [2.5,1.3,-1.2,-2.4].entries()){carrier.part('axle-'+(n+1));for(const x of [-1,1])carrier.tube(V(x*.62,.55,z),V(x*1.07,.55,z),.55,'dark',14).tube(V(x*1.07,.55,z),V(x*1.1,.55,z),.24,'steel',8);}
  for(const [n,z]of [3.3,-3.25].entries()){carrier.part(n?'outrigger-rear':'outrigger-front').box(5.5,.28,.3,'steel',0,.96,z);for(const x of [-2.65,2.65])carrier.tube(V(x,.2,z),V(x,1.02,z),.11,'dark',8).tube(V(x,GROUND-.02,z),V(x,.24,z),.42,'steel',10);}
  carrier.build();turret.position.y=1.3;root.add(turret);const upper=kit(name+'-upper',turret);
  upper.part('deck').tube(V(0,0,0),V(0,.2,0),.85,'steel',16).box(1.7,.45,3.9,'ochre',0,.42,-.65);
  upper.part('cab').box(.8,1.3,1.5,'ochre',-.82,1.2,.95).box(.84,.6,1.54,'glass',-.82,1.4,.97);
  upper.part('counterweight').box(2.1,1,.8,'steel',0,.7,-2.2).tube(V(-.5,.95,-1.3),V(.5,.95,-1.3),.3,'dark',10);
  upper.part('boom-foot');for(const x of [-.42,.42])upper.box(.1,.7,.7,'dark',x,.85,0);upper.build();
  luff.position.y=1;luff.name=name+'-boom';turret.add(luff);
  const sections=[.62,.52,.43,.35].map(w=>box(w,section,w*1.15,'ochre',V(0,section/2,0),luff)),head=mesh(new THREE.CylinderGeometry(.22,.22,.42,10),'steel',sections[3]);head.rotation.z=Math.PI/2;head.position.y=section/2;
  for(const [i,m]of sections.entries())if(i<3)box(m.geometry.parameters.width+.05,.16,m.geometry.parameters.depth+.05,'dark',V(0,section/2-.08,0),m);
  const ram=rod(V(),V(0,1,0),.1,'steel',turret),reach={a:V(),b:V(0,section,0),radius:.55};
  hardware.push({kind:'body',object:carrier.group,name,parts:carrier.parts},{kind:'body',object:upper.group,name,parts:upper.parts},{kind:'boom',object:luff,name,reach},{kind:'ram',object:ram,name,rod:true,radius:.11});
  return hoist({name,center,body:root,turret,luff,boom:luff,sections,section,ram,reach,base:V(center.x,turret.position.y+luff.position.y,center.z)},.6);
 }
 const main=crawlerCrane('main-crane',V(14,0,13),54),assist=telescopicCrane('assist-crane',V(14,0,22));
 // Static site dressing: visual context only. It is excluded from framing bounds and
 // picking, and every part is checked against all cranes, loads and lift poses.
 const dressing=kit('construction-site-dressing');
 for(const z of [-2.25,2.25])dressing.part('crane-mat-'+(z<0?'north':'south')).box(8.4,.185,1.9,'formwork',14,.0475,13+z);
 for(const x of [10.7,17.25])for(const z of [19.35,24.65])dressing.part(`outrigger-mat-${x}-${z}`).box(1.4,.155,1.4,'formwork',x,.0325,z);
 dressing.part('site-cabin').box(2.6,2.5,5.8,'white',19.3,1.5,-17.1).box(2.7,.1,5.9,'steel',19.3,2.8,-17.1).box(.05,.8,1.3,'glass',17.98,1.75,-18.4).box(.05,.8,1.3,'glass',17.98,1.75,-15.2).box(.05,1.9,.85,'steel',17.98,1.2,-16.8).box(.7,.2,1.1,'formwork',17.6,.1,-16.8);
 for(const x of [18.2,20.4])for(const z of [-19.7,-14.5])dressing.box(.3,.3,.3,'concrete',x,.105,z);
 for(let i=0;i<4;i++)dressing.part('barrier-'+(i+1)).box(.42,.245,1.25,i%2?'white':'signal',16.2,.0775,-19.5+i*1.4).box(.2,.65,1.25,i%2?'white':'signal',16.2,.52,-19.5+i*1.4);
 for(const [n,[x,z]]of [[7.4,13],[8,10.2],[8,15.8],[9.33,8.33],[9.33,17.67],[7.6,20.6],[7.6,23.4]].entries())dressing.part('cone-'+(n+1)).box(.42,.095,.42,'dark',x,.0025,z).tube(V(x,.05,z),V(x,.7,z),.16,'signal',8,false,.035).tube(V(x,.3,z),V(x,.44,z),.117,'white',8,true,.088);
 // An empty extendable blade trailer waits beside the hardstand edge.
 dressing.at(M(20.6,-.045,-4)).part('blade-trailer').box(2.2,.25,10.6,'steel',0,.83,-3.2).box(2,.3,2.9,'steel',0,1.4,3.2).box(.6,.3,10.6,'dark',0,.56,-3.2).box(2.3,.5,.12,'signal',0,.75,-8.56);
 for(const z of [-5.6,-6.7,-7.8])for(const x of [-1,1])dressing.tube(V(x*.62,.48,z),V(x*1.1,.48,z),.48,'dark',12);
 for(const z of [1,-7.4]){for(const x of [-.85,.85])dressing.box(.14,1.3,.14,'copper',x,1.6,z);dressing.box(1.84,.14,.14,'copper',0,1.1,z).box(1.84,.14,.14,'copper',0,2.2,z);}
 dressing.part('trailer-tractor').box(2,.4,4.6,'dark',0,.85,4.6).box(2.2,2,1.7,'white',0,2.05,6.15).box(2.24,.7,1.2,'glass',0,2.45,6.42).box(2.1,.5,.2,'dark',0,.8,7);
 for(const z of [6.2,4,3])for(const x of [-1,1])dressing.tube(V(x*.62,.5,z),V(x*1.1,.5,z),.5,'dark',12);
 // Rigging laydown: a spreader beam on dunnage, coiled slings and a tool chest.
 dressing.at(M(17.2,0,6.9)).part('rigging-laydown');for(const x of [-1.3,1.3])dressing.box(.2,.2,1.5,'formwork',x,.055,0);
 dressing.box(3.8,.26,.2,'copper',0,.285,-.3).box(.1,.3,.24,'steel',-1.5,.5,-.3).box(.1,.3,.24,'steel',1.5,.5,-.3).box(.9,.5,.5,'steel',.9,.205,.9);
 for(const x of [-1,-.2])dressing.add(new THREE.TorusGeometry(.3,.07,6,14),'dark',M(x,.03,.7,0,Math.PI/2));
 // Scale figures in hi-vis and hard hats, standing outside the lift paths.
 for(const [n,[x,z,turn,vest]]of [[7,9,2.4,'hiVis'],[4,23,-1.2,'signal'],[17.2,-15.6,.5,'hiVis'],[17,-16.9,2.2,'hiVis'],[15.9,7.6,1.2,'signal']].entries()){
  dressing.at(M(x,-.045,z,turn)).part('figure-'+(n+1));for(const side of [-1,1])dressing.box(.16,.86,.2,'dark',side*.11,.43,0).box(.12,.6,.14,vest,side*.3,1.16,0);
  dressing.box(.46,.62,.26,vest,0,1.17,0).add(new THREE.SphereGeometry(.13,8,6),'skin',M(0,1.61,0)).add(new THREE.SphereGeometry(.16,8,4,0,Math.PI*2,0,Math.PI/2),'white',M(0,1.64,0)).box(.2,.03,.14,'white',0,1.655,.17);
 }
 dressing.at().build();
 const mbi=new THREE.Group();mbi.name='multi-blade-installer';site.add(mbi);hardware.push({kind:'mbi',object:mbi,name:'MBI'});
 // A visible spine and two open C-clamp frames, with opposing padded jaws.
 box(4.9,.18,.22,'copper',V(0,1.5,0),mbi);
 for(const x of [-1.7,1.7]){box(.18,1.8,.18,'steel',V(x,.15,.65),mbi);for(const y of [-.72,.95]){box(.18,.15,1.1,'steel',V(x,y,.18),mbi);box(.36,.12,.42,'dark',V(x,y+(y<0?.13:-.13),-.05),mbi);}rod(V(x,1.1,.6),V(x,1.5,0),.07,'copper',mbi);}
 // Laydown beds are fitted from the actual oriented mesh bounds on entry.
 const laydown=new THREE.Group();laydown.name='construction-laydown-supports';site.add(laydown);const supports=[];
 let active=false,saved=null,savedEnvironment=null,assemblies=[],pickObjects=[],assemblyIndex=new WeakMap(),lastSnapshot=sequence.snapshot();
 function enter(){
  if(active)return;active=true;site.visible=true;savedEnvironment={background:scene.background,fog:scene.fog,lights:scene.children.filter(o=>o.isLight).map(light=>({light,color:light.color.clone(),groundColor:light.groundColor?.clone(),intensity:light.intensity,position:light.position.clone()}))};scene.background=new THREE.Color(0xa7becd);scene.fog=new THREE.Fog(0xa7becd,240,450);
  let directional=0;for(const {light}of savedEnvironment.lights){if(light.isHemisphereLight){light.color.setHex(0xc6dceb);light.groundColor.setHex(0x606047);light.intensity=1.35;}else if(light.isDirectionalLight){const key=directional++===0;light.color.setHex(key?0xffdfb3:0x94bdda);light.intensity=key?3.25:.85;light.position.set(...(key?[-26,35,18]:[18,22,-24]));}}saved=model.getState();model.setExplosion(0);model.setYawAngle(0);model.setRotorAngle(0);model.setBladePitch(0);model.setDoorOpen(false);model.setConverterDoorOpen(false);model.setHatchesOpen(false);model.setLiftLevel(0);model.update(0,{reduced:true});model.setAppearance(null,false);model.root.updateMatrixWorld(true);
  assemblies=model.constructionAssemblies.map((entry,i)=>{
   const bounds=new THREE.Box3();entry.groups.forEach(g=>bounds.expandByObject(g));const center=bounds.getCenter(V());
   const stage=i===0?center.clone():i===1?V(-5,0,-6):i<5?V(-10,0,(i-2)*8-8):i===5?V(-10,0,-18):i===6?V(-4,0,-10):V(-6,0,12+(i-7)*3);
   const rotation=i>=6?new THREE.Quaternion().setFromAxisAngle(V(0,0,1),-Math.PI/2-Math.max(0,i-7)*ROTOR_STEP):new THREE.Quaternion();
   const a={...entry,center,stage,rotation,bounds:bounds.clone(),records:entry.groups.map(g=>({g,matrix:g.matrix.clone(),world:g.matrixWorld.clone(),visible:g.visible}))};
   const stagedBounds=new THREE.Box3(),vertices=[],transform=assemblyTransform(a,stage,rotation);
   for(const g of entry.groups)g.traverse(m=>{if(!m.isMesh)return;m.geometry.computeBoundingBox();const matrix=transform.clone().multiply(m.matrixWorld);stagedBounds.union(m.geometry.boundingBox.clone().applyMatrix4(matrix));if(i>=7){const attr=m.geometry.attributes.position;for(let n=0;n<attr.count;n++)vertices.push(V().fromBufferAttribute(attr,n).applyMatrix4(matrix));}});
   if(i>0){const rise=.24-stagedBounds.min.y;stage.y+=rise;stagedBounds.translate(V(0,rise,0));vertices.forEach(v=>v.y+=rise);}
   a.stageBounds=stagedBounds;
   if(i>0&&!supports[i]){const support=new THREE.Group();support.name='support-'+entry.id;laydown.add(support);supports[i]=support;const size=stagedBounds.getSize(V()),c=stagedBounds.getCenter(V());
    if(i>=7){for(const station of [1.4,5.3]){const x=stagedBounds.min.x+station,band=vertices.filter(v=>Math.abs(v.x-x)<.06),top=Math.min(...band.map(v=>v.y));if(!Number.isFinite(top))throw Error('No blade cradle contact');box(.18,top+.045,.75,'formwork',V(x,(top-.045)/2,c.z),support);}}
    else {box(size.x+.18,.12,size.z+.18,'formwork',V(c.x,.18,c.z),support);for(const z of [-1,1])box(size.x+.18,.165,.28,'formwork',V(c.x,.0375,c.z+z*size.z*.32),support);}
   }
   return a;
  });assemblyIndex=new WeakMap();for(const [index,a]of assemblies.entries())for(const g of a.groups)g.traverse(m=>{if(m.isMesh)assemblyIndex.set(m,index);});assemblyIndex.set(excavation,0);pickObjects=[...model.selectable,excavation];for(const h of hardware)h.object.traverse(m=>{if(m.isMesh&&!pickObjects.includes(m))pickObjects.push(m);});hovered=-1;sequence.reset();render();assemblies.forEach((a,i)=>{if(i>0)fitRigAnchors(a,i);});render();
 }
 function fitRigAnchors(a,index){
  const meshes=[];for(const g of a.groups)g.traverse(m=>{if(m.isMesh&&(index===5?m.userData.partId==='nacelle':index===6?m.userData.partId==='hub':index>=2&&index<5?m.userData.partId==='tower':true))meshes.push(m);});
  const b=new THREE.Box3();a.groups.forEach(g=>b.expandByObject(g));const center=b.getCenter(V()),size=b.getSize(V()),ray=new THREE.Raycaster();
  if(index>=7){const inverse=assemblyTransform(a,a.stage,a.rotation).invert();a.assistAnchors=[-.12,.12].map(dx=>{ray.set(V(center.x+2.7+dx,b.max.y+1,center.z),V(0,-1,0));const hit=ray.intersectObjects(meshes,false)[0];if(!hit)throw Error('Missing blade support contact');return hit.point.clone().applyMatrix4(inverse);});return;}
  const anchors=[-1,1].map(sign=>{let best=null;for(const f of index>=2&&index<5?[-.48,-.42,-.36,-.30,-.24,-.18,-.12,-.06,0,.06,.12,.18,.24,.30,.36,.42,.48]:index===6?[0,.2,.35]:[-.2,0,.2]){ray.set(V(center.x+sign*size.x*.28,b.max.y+1,center.z+size.z*f),V(0,-1,0));const hit=ray.intersectObjects(meshes,false)[0];if(hit&&(!best||hit.point.y>best.y))best=hit.point.clone();}if(!best)throw Error('Missing real rigging contact for '+a.id);return best;});
  const inverse=assemblyTransform(a,a.stage,a.rotation).invert();a.rigAnchors=anchors.map(p=>p.applyMatrix4(inverse));
 }
 function pose(assembly,position,rotation){
  const transform=assemblyTransform(assembly,position,rotation);
  for(const {g,world}of assembly.records){g.parent.updateWorldMatrix(true,false);const local=new THREE.Matrix4().copy(g.parent.matrixWorld).invert().multiply(transform).multiply(world);local.decompose(g.position,g.quaternion,g.scale);g.updateMatrix();}
 }
 function render(){
  if(!active)return;const s=sequence.snapshot();lastSnapshot=s;const angle=rotorAngle(s);model.setRotorAngle(angle);let load=null;
  assemblies.forEach((a,i)=>{
   const installed=i<s.completed;const moving=i===s.index&&s.running;const foundation=i===0;
   a.groups.forEach(g=>g.visible=foundation?installed:true);
   const {position,rotation}=assemblyPose(a,i,s.progress,moving,installed,angle);
   if((i===6&&installed)||(i>=7&&(installed||(moving&&s.progress>=.73)))){for(const r of a.records)r.matrix.decompose(r.g.position,r.g.quaternion,r.g.scale);}else pose(a,position,rotation);if(i===s.index)load={assembly:a,position,rotation};
  });
  for(const g of model.constructionAuxiliaries)g.visible=s.completed>=6;
  foundationPreparation(s);model.root.updateMatrixWorld(true);nextBox.visible=!s.running&&!s.done;const selectedBox=new THREE.Box3();if(s.index===0)selectedBox.setFromObject(excavation).expandByScalar(.08);else assemblies[s.index].groups.forEach(g=>selectedBox.expandByObject(g));nextBox.box.copy(selectedBox).expandByScalar(.06);nextBox.material.color.setHex(hovered===s.index?0xe5a16c:0xb76b42);
  const obstacles=[...assemblies.flatMap(a=>a.groups.map(g=>new THREE.Box3().setFromObject(g))),...supports.flatMap(g=>g.children.map(m=>new THREE.Box3().setFromObject(m)))];
  // The crawler boom has one length: it slews and luffs until its head is above the
  // hook. The telescopic boom keeps the solved clearance tip and extends to reach it.
  function rig(c,hookPos,loadBox,contact=false){
   const dx=hookPos.x-c.center.x,dz=hookPos.z-c.center.z;c.turret.rotation.y=Math.atan2(dx,dz);let tip;
   if(c.pendants){const elevation=Math.acos(Math.min(1,(Math.hypot(dx,dz)-c.luff.position.z)/c.length)),head=V(0,c.luff.position.y+c.length*Math.sin(elevation),c.luff.position.z+c.length*Math.cos(elevation));c.luff.rotation.x=Math.PI/2-elevation;tip=V(hookPos.x,c.turret.position.y+head.y,hookPos.z);c.pendants.forEach((m,i)=>between(m,c.mastTop.clone().setX(i?.3:-.3),head.clone().setX(i?.3:-.3)));}
   else {tip=constructionBoomTip(loadBox,hookPos,c.base,.9,3,obstacles);const length=tip.distanceTo(c.base),angle=Math.acos((tip.y-c.base.y)/length),extend=Math.max(0,(length-c.section)/3),sin=Math.sin(angle),cos=Math.cos(angle);c.luff.rotation.x=angle;c.sections.forEach((m,i)=>m.position.y=i*extend+c.section/2);c.reach.b.y=Math.max(length,c.section);between(c.ram,V(0,.5,1.2),V(0,c.luff.position.y+3.3*cos-.4*sin,3.3*sin+.4*cos));}
   c.hook.position.copy(hookPos);between(c.cable,tip,hookPos);c.slings.forEach(m=>m.visible=contact);
  }
  if(load){const extents=new THREE.Box3();load.assembly.groups.forEach(g=>extents.expandByObject(g));const center=extents.getCenter(V()),blade=s.index>=7,p=s.progress;
   const attached=s.index>0&&s.running&&(blade?p<.80:p<.91),withdraw=blade?smooth((p-.80)/.09):smooth((p-.91)/.09);
   const toolCenter=blade&&p>=.8?targetCenter(load.assembly,s.index,-Math.PI/2-(s.index-7)*ROTOR_STEP):center;const toolPoint=V(toolCenter.x,toolCenter.y,toolCenter.z);if(blade&&p>.80)toolPoint.y+=3*smooth((p-.80)/.025);if(blade&&p>.825)toolPoint.z=THREE.MathUtils.lerp(toolCenter.z,13,smooth((p-.825)/.065));
   if(s.done)toolPoint.copy(MAIN_PARK);
   mbi.visible=blade;mbi.position.copy(toolPoint);
   const mainHook=blade?toolPoint.clone().add(V(0,3.4,0)):V(center.x,extents.max.y+2+withdraw*4,center.z);
   if(!blade&&withdraw>0)mainHook.z=THREE.MathUtils.lerp(center.z,13,withdraw);
   if(s.index===0)mainHook.copy(MAIN_PARK);rig(main,mainHook,extents,attached);
   const anchorTransform=assemblyTransform(load.assembly,load.position,load.rotation);main.slings.forEach((m,i)=>between(m,mainHook.clone().add(V(0,-.4,0)),blade?toolPoint.clone().add(V(i?1.7:-1.7,1.5,0)):load.assembly.rigAnchors?.[i].clone().applyMatrix4(anchorTransform)??V(center.x+(i?.7:-.7),extents.max.y-.03,center.z)));
   const support=blade&&s.running&&p<.36,clear=smooth((p-.28)/.08),assistHook=V(center.x+2.7,extents.max.y+1.3,center.z);if(!support)assistHook.copy(ASSIST_PARK);else{assistHook.y+=clear*3;assistHook.z=THREE.MathUtils.lerp(center.z,22,clear);}rig(assist,assistHook,extents,support&&p<.29);
   assist.slings.forEach((m,i)=>between(m,assistHook.clone().add(V(0,-.2,0)),load.assembly.assistAnchors?.[i].clone().applyMatrix4(anchorTransform)??V(center.x+2.7,extents.max.y,center.z+(i?.1:-.1))));
  }
  model.root.updateMatrixWorld(true);site.updateMatrixWorld(true);
 }

 function exit(){if(!active)return;for(const a of assemblies)for(const r of a.records){r.matrix.decompose(r.g.position,r.g.quaternion,r.g.scale);r.g.visible=r.visible;}for(const g of model.constructionAuxiliaries)g.visible=true;active=false;site.visible=false;scene.background=savedEnvironment.background;scene.fog=savedEnvironment.fog;for(const {light,color,groundColor,intensity,position}of savedEnvironment.lights){light.color.copy(color);if(groundColor)light.groundColor.copy(groundColor);light.intensity=intensity;light.position.copy(position);}model.setExplosion(saved.explosion);model.setYawAngle(saved.yawDegrees);model.setRotorAngle(saved.rotorAngle);model.setBladePitch(saved.pitchDegrees);model.setDoorOpen(saved.door);model.setConverterDoorOpen(saved.converterDoor);model.setHatchProgress(saved.hatchProgress);model.setLiftLevel(saved.liftLevel);model.update(0,{reduced:true});}
 // Read-only shot descriptions follow the real assemblies, never their lift transforms.
 // Compact shots serve the short phone viewport above the Inspector: they hold the
 // active component and its rigging rather than the wider site around it.
 function getCameraShot(compact=false){
  if(!active)return null;const s=sequence.snapshot(),i=s.index,p=s.running?s.progress:0;
  const assemblyBox=index=>{const b=new THREE.Box3();assemblies[index].groups.forEach(g=>b.expandByObject(g));return b;};
  let bounds,direction,name;
  if(i===0){bounds=new THREE.Box3(V(-3,-.4,-3),V(3,1.4,3));direction=V(-.74+.12*smooth(p),1.12,1);name='foundation';}
  else if(s.done){bounds=new THREE.Box3();assemblies.forEach((_,index)=>bounds.union(assemblyBox(index)));direction=V(-.3,.24,1);name='complete';}
  else if(!s.running){
   bounds=assemblyBox(i);if(!compact){bounds.expandByPoint(assemblies[i].center);bounds.expandByPoint(V(0,.15,0));if(i===1)bounds.union(assemblyBox(2));}
   direction=i>=7?V(.14,.28,1):V(-.48,.32,1);bounds.expandByScalar(compact?1.1:.65);name='ready';
  }else if(i>=7&&p>=.90){
   bounds=assemblyBox(6);for(let b=7;b<=i;b++)bounds.union(assemblyBox(b));bounds.expandByScalar(1.2);direction=V(.15,.24,1);name='rotor';
  }else{
   bounds=assemblyBox(i);bounds.expandByPoint(main.hook.position);bounds.expandByScalar(i>=7?1.15:.85);
   const approach=smooth((p-(i>=7?.40:.38))/(i>=7?.33:.37));
   if(i>=7){if(p<.36&&compact)bounds.expandByPoint(assist.hook.position);else if(p<.36){bounds.expandByPoint(main.body.position);bounds.expandByPoint(assist.body.position);bounds.expandByPoint(assist.hook.position);}direction=V(THREE.MathUtils.lerp(-.18,-.34,approach),THREE.MathUtils.lerp(.32,.20,approach),1);name=approach>.92?'blade-mate':'blade-pickup';}
   else if(i===1){bounds.expandByPoint(V(0,.2,0));direction=V(THREE.MathUtils.lerp(-.65,-.38,approach),.31,1);name='rmu';}
   else if(i<5){direction=V(THREE.MathUtils.lerp(-.60,-.30,approach),.26,1);name='tower';}
   else {bounds.expandByPoint(V(0,18.4, i===6?3.2:0));direction=i===5?V(THREE.MathUtils.lerp(-.55,-.28,approach),.30,1):V(THREE.MathUtils.lerp(-.34,.18,approach),.22,1);name=i===5?'nacelle':'hub';}
  }
  return {bounds,direction:direction.normalize(),name};
 }
 function visible(object){for(let p=object;p;p=p.parent)if(!p.visible)return false;return true;}
 function pick(raycaster){if(!active)return null;const hit=raycaster.intersectObjects(pickObjects.filter(visible),false)[0];if(!hit)return null;const index=assemblyIndex.get(hit.object);return Number.isInteger(index)?{index,id:assemblies[index].id,point:hit.point.clone()}:null;}
 return {enter,exit,get active(){return active;},get state(){return lastSnapshot;},start(index=sequence.snapshot().index){if(index!==sequence.snapshot().index)return false;const ok=sequence.start();render();return ok;},replay(){const ok=sequence.replay();render();return ok;},restart(){sequence.reset();render();},update(dt,options){if(active&&sequence.snapshot().running){sequence.update(dt,options);render();}return lastSnapshot;},pick,setHovered(index){if(hovered===index)return;hovered=index;nextBox.material.color.setHex(hovered===sequence.snapshot().index?0xe5a16c:0xb76b42);},getInteractionTargets(){if(!active)return [];model.root.updateMatrixWorld(true);return assemblies.map((a,index)=>{const box=new THREE.Box3();if(index===0&&sequence.snapshot().completed===0)box.setFromObject(excavation);else a.groups.forEach(g=>box.expandByObject(g));const anchor=box.getCenter(V());if(index===0&&sequence.snapshot().completed===0)anchor.add(V(.17,0,.11));return {index,id:a.id,bounds:box,anchor};});},getCameraShot,getStaging(){return assemblies.map((a,index)=>({index,id:a.id,bounds:a.stageBounds.clone(),support:index?new THREE.Box3().setFromObject(supports[index]):null,contacts:index?supports[index].children.map(m=>new THREE.Box3().setFromObject(m)):[]}));},getSafety(){site.updateMatrixWorld(true);model.root.updateMatrixWorld(true);return {state:sequence.snapshot(),rotorAngle:model.getState().rotorAngle,obstacles:[...assemblies.flatMap((a,index)=>a.groups.map(g=>({index,id:a.id,box:new THREE.Box3().setFromObject(g)}))),...supports.flatMap((g,index)=>g.children.map(m=>({index:-1,id:'support-'+assemblies[index].id,box:new THREE.Box3().setFromObject(m)})))],hardware:hardware.filter(h=>h.object.visible).flatMap(h=>{const world=h.object.matrixWorld;if(h.rod)return [{...h,a:V(0,-.5,0).applyMatrix4(world),b:V(0,.5,0).applyMatrix4(world)}];const out=[];if(h.reach)out.push({...h,a:h.reach.a.clone().applyMatrix4(world),b:h.reach.b.clone().applyMatrix4(world),radius:h.reach.radius});if(h.parts)for(const part of h.parts)out.push({...h,part:part.id,box:part.box.clone().applyMatrix4(world)});else if(!h.reach)h.object.traverse(o=>{if(o.isMesh)out.push({...h,box:new THREE.Box3().setFromObject(o)});});return out;})};},getDressing(){site.updateMatrixWorld(true);return dressing.parts.map(part=>({id:part.id,box:part.box.clone().applyMatrix4(dressing.group.matrixWorld)}));},getBounds(future=true){if(sequence.snapshot().index===0)return new THREE.Box3(V(-3,-.1,-3),V(3,1.4,3));const b=new THREE.Box3();for(const c of [main,assist]){b.expandByObject(c.body);b.expandByObject(c.boom);b.expandByObject(c.hook);}assemblies.forEach(a=>a.groups.forEach(g=>b.expandByObject(g)));if(future)b.max.y=Math.max(b.max.y,main.turret.position.y+main.luff.position.y+main.length+1);return b;},dispose(){exit();scene.remove(site);owned.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());Object.values(materials).forEach(m=>m.dispose());},steps:CONSTRUCTION_STEPS};
}
