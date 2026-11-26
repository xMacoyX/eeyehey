import * as THREE from 'three';
import { createConnectionRegistry } from './connections.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

export const PARTS = [
 {id:'tank',name:'Main tank',color:'#829796',material:'Painted steel',description:'A sealed steel enclosure holds the active assembly and insulating oil. The tank is split here so you can see the components inside.'},
 {id:'core',name:'Magnetic core',color:'#596777',material:'Laminated electrical steel',description:'Three limbs and two yokes form the magnetic circuit. Thin insulated steel laminations reduce eddy-current losses.'},
 {id:'lv',name:'LV windings',color:'#db9f60',material:'Insulated copper',description:'The low-voltage windings sit closest to each core limb. Their thicker conductors carry higher current, with fewer turns than the high-voltage winding.'},
 {id:'hv',name:'HV windings',color:'#b66d3c',material:'Insulated copper',description:'The high-voltage windings surround the low-voltage windings. More turns support the higher voltage; insulating cylinders separate the two winding systems.'},
 {id:'cover',name:'Tank cover',color:'#738c8c',material:'Painted steel',description:'The bolted lid seals the main tank and supports the electrical bushings. Its gasket helps keep insulating oil in and moisture out.'},
 {id:'bushings',name:'Bushings',color:'#b5aea0',material:'Porcelain · Copper terminals',description:'Ribbed insulating bushings carry electrical conductors through the grounded tank cover. Taller bushings represent the high-voltage terminals.'},
 {id:'radiators',name:'Cooling radiators',color:'#8d9f9f',material:'Painted steel',description:'Oil circulates through the radiator banks and releases heat to the surrounding air. Their large surface area helps cool the windings and core.'},
 {id:'conservator',name:'Oil conservator',color:'#78918f',material:'Steel reservoir',description:'This reservoir provides space for insulating oil to expand and contract as its temperature changes. A connecting pipe links it to the main tank.'}
];

export function createTransformer() {
 const root=new THREE.Group();
 const parts=new Map(PARTS.map(p=>[p.id,{...p,groups:[],meshes:[],anchor:new THREE.Vector3()}]));
 const moving=[]; const selectable=[];const wiring=createConnectionRegistry(),windingLeads=[];
 const mats={
  paint:new THREE.MeshStandardMaterial({color:0x809997,metalness:.48,roughness:.34}),
  paintDark:new THREE.MeshStandardMaterial({color:0x586f71,metalness:.55,roughness:.35}),
  edge:new THREE.MeshStandardMaterial({color:0xb8c7c5,metalness:.68,roughness:.3}),
  steel:new THREE.MeshStandardMaterial({color:0x687685,metalness:.83,roughness:.32}),
  core:new THREE.MeshStandardMaterial({color:0x424e5b,metalness:.8,roughness:.37}),
  copper:new THREE.MeshStandardMaterial({color:0xb76831,metalness:.75,roughness:.27}),
  brightCopper:new THREE.MeshStandardMaterial({color:0xd6944c,metalness:.67,roughness:.3}),
  paper:new THREE.MeshStandardMaterial({color:0xbca17a,metalness:.04,roughness:.78}),
  ceramic:new THREE.MeshStandardMaterial({color:0xd2cec0,metalness:.12,roughness:.24}),
  rubber:new THREE.MeshStandardMaterial({color:0x263039,roughness:.83}),
  bolt:new THREE.MeshStandardMaterial({color:0xd1d6d8,metalness:.86,roughness:.26}),
  black:new THREE.MeshStandardMaterial({color:0x202c35,metalness:.22,roughness:.5})
 };
 const geoCache=new Map();
 function geo(key,make){if(!geoCache.has(key))geoCache.set(key,make());return geoCache.get(key);}
 function part(id,offset=[0,0,0]){const g=new THREE.Group();g.userData.partId=id;root.add(g);moving.push({g,delta:new THREE.Vector3(...offset)});parts.get(id).groups.push(g);return g;}
 function mesh(g,geometry,material,pos=[0,0,0],rot=[0,0,0]){
  const m=new THREE.Mesh(geometry,material.clone());m.position.set(...pos);m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;m.userData.partId=g.userData.partId;m.userData.baseColor=m.material.color.clone();m.userData.baseOpacity=m.material.opacity;g.add(m);selectable.push(m);parts.get(g.userData.partId).meshes.push(m);return m;
 }
 function box(g,w,h,d,mat,p,bevel=.03){return mesh(g,geo(`b${w},${h},${d},${bevel}`,()=>bevel?new RoundedBoxGeometry(w,h,d,2,bevel):new THREE.BoxGeometry(w,h,d)),mat,p);}
 function cyl(g,rt,rb,h,mat,p,rot=[0,0,0],segments=32){return mesh(g,geo(`c${rt},${rb},${h},${segments}`,()=>new THREE.CylinderGeometry(rt,rb,h,segments)),mat,p,rot);}
 function pipe(g,points,r,mat){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));return mesh(g,new THREE.TubeGeometry(curve,Math.max(12,points.length*8),r,8,false),mat);}
 function bolt(g,x,y,z){cyl(g,.052,.052,.055,mats.bolt,[x,y,z],[0,0,0],6);cyl(g,.073,.073,.018,mats.steel,[x,y-.025,z]);}
 function ring(g,r,t,mat,p,rot=[Math.PI/2,0,0]){return mesh(g,geo(`t${r},${t}`,()=>new THREE.TorusGeometry(r,t,6,48)),mat,p,rot);}
 function plateTexture(lines,bg='#e5e8df',fg='#33424a'){
  const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,256);ctx.strokeStyle=fg;ctx.lineWidth=5;ctx.strokeRect(12,12,488,232);ctx.fillStyle=fg;ctx.textAlign='center';lines.forEach((line,i)=>{ctx.font=i===0?'600 31px sans-serif':'23px monospace';ctx.fillText(line,256,57+i*48);});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
 }
 // Fixed undercarriage and tank floor.
 const base=part('tank',[0,-.25,0]);
 for(const x of [-1.8,1.8]){box(base,.32,.22,3.6,mats.paintDark,[x,.19,0]);for(const z of [-1.35,1.35])bolt(base,x,.32,z);}
 box(base,5.4,.2,3.08,mats.paintDark,[0,.47,0]);box(base,5.24,.12,2.92,mats.paint,[0,.62,0]);
 // Two intentionally split shells expose the internals in exploded view.
 for(const sign of [-1,1]){
  const g=part('tank',[-sign*2.3,0,sign*3.1]);
  box(g,5.18,3.38,.105,mats.paint,[0,2.37,sign*1.45]);
  for(const x of [-2.54,2.54])box(g,.115,3.38,1.45,mats.paint,[x,2.37,sign*.725]);
  box(g,5.42,.12,.23,mats.edge,[0,4.09,sign*1.48]);
  for(const x of [-2.62,2.62])box(g,.18,.12,1.48,mats.edge,[x,4.09,sign*.74]);
  for(const x of [-2.35,-1.2,0,1.2,2.35]){bolt(g,x,4.18,sign*1.49);box(g,.07,2.92,.08,mats.paintDark,[x,2.35,sign*1.53]);}
  if(sign===1){const plate=box(g,1.06,.55,.025,mats.bolt,[-1.28,2.63,1.524],.015);plate.material=new THREE.MeshStandardMaterial({map:plateTexture(['POWER TRANSFORMER','3-PHASE / OIL-FILLED']),metalness:.2,roughness:.5});plate.userData.baseColor=plate.material.color.clone();
   cyl(g,.1,.1,.21,mats.bolt,[1.84,.98,1.61],[Math.PI/2,0,0]);pipe(g,[[1.84,.98,1.7],[1.84,.98,1.9],[1.84,.78,1.96]],.06,mats.paintDark);box(g,.31,.04,.065,mats.copper,[1.84,1.14,1.72]);
  }
 }
 // Three-limb magnetic circuit: 25 visibly separated steel sheets.
 const core=part('core',[0,0,0]); const yoke=part('core',[0,1.95,0]);
 for(let i=0;i<25;i++){const z=(i-12)*.028;
  box(core,4.05,.47,.024,mats.core,[0,.98,z],0);
  box(yoke,4.05,.47,.024,mats.core,[0,3.84,z],0);
  for(const x of [-1.55,0,1.55])box(core,.72,2.42,.024,i%4===0?mats.steel:mats.core,[x,2.41,z],0);
 }
 for(const g of [core,yoke]){const y=g===core?1:3.85;for(const z of [-.43,.43]){box(g,4.26,.28,.13,mats.steel,[0,y,z]);for(const x of [-1.7,-.55,.55,1.7]){cyl(g,.07,.07,.08,mats.bolt,[x,y,z+(z>0?.09:-.09)],[Math.PI/2,0,0],6);}}}
 // Concentric LV and HV windings. Spirals retain a visible helical rise.
 const lv=part('lv',[0,.7,-1.45]); const hv=part('hv',[0,1.65,1.42]);
 class Helix extends THREE.Curve{constructor(r,h,turns){super();this.r=r;this.h=h;this.turns=turns;}getPoint(t,target=new THREE.Vector3()){const a=t*Math.PI*2*this.turns;return target.set(this.r*Math.cos(a),(t-.5)*this.h,this.r*Math.sin(a));}}
 for(const x of [-1.55,0,1.55]){
  for(const [g,r,turns,thickness,mat] of [[lv,.485,22,.035,mats.brightCopper],[hv,.638,38,.022,mats.copper]]){
   const coil=mesh(g,geo(`coil${r}`,()=>new THREE.TubeGeometry(new Helix(r,1.92,turns),turns*32,thickness,6,false)),mat,[x,2.43,0]);
   // Thin hollow pressboard sleeve, with open center so the core remains visible.
   const shape=new THREE.Shape();shape.absarc(0,0,r-.024,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,r-.06,0,Math.PI*2,true);shape.holes.push(hole);
   mesh(g,new THREE.ExtrudeGeometry(shape,{depth:2.04,bevelEnabled:false,curveSegments:40}),mats.paper,[x,1.41,0],[-Math.PI/2,0,0]);
   for(const y of [1.43,3.43])ring(g,r,.039,mat,[x,y,0]);
   // Axial spacers and pressure blocks.
   for(let a=0;a<4;a++){const angle=a*Math.PI/2;box(g,.075,2.01,.065,mats.paper,[x+(r+.032)*Math.cos(angle),2.43,(r+.032)*Math.sin(angle)],.012);}
   for(const y of [1.34,3.53]){box(g,r*1.6,.09,.17,mats.paper,[x,y,.24]);box(g,r*1.6,.09,.17,mats.paper,[x,y,-.24]);}
   const sign=g===hv?-1:1;
   const lead=pipe(g,[[x+r,3.39,0],[x+r+.08,3.62,0],[x,4.1,sign*.4],[x,4.46,g===hv?-.85:.88]],.035,mat);windingLeads.push({lead,g});
  }
 }
 // Bolted cover with gasket, inspection port and lifting lugs.
 const cover=part('cover',[0,3.55,0]);
 box(cover,5.39,.07,3.15,mats.rubber,[0,4.19,0]);box(cover,5.53,.16,3.27,mats.paint,[0,4.3,0],.055);
 for(const z of [-1.5,1.5])for(const x of [-2.45,-1.25,0,1.25,2.45])bolt(cover,x,4.415,z);
 for(const x of [-2.55,2.55])for(const z of [-.7,.7])bolt(cover,x,4.415,z);
 cyl(cover,.4,.4,.07,mats.paintDark,[0,4.405,.1]);for(let i=0;i<8;i++){const a=i*Math.PI/4;bolt(cover,.31*Math.cos(a),4.46,.1+.31*Math.sin(a));}
 for(const x of [-2.32,2.32])for(const z of [-1.08,1.08]){ring(cover,.13,.035,mats.paintDark,[x,4.5,z],[0,0,0]);box(cover,.3,.07,.15,mats.paintDark,[x,4.4,z]);}
 // Porcelain sheds on six terminal bushings, taller on HV side.
 const bushings=part('bushings',[0,5.1,0]);
 for(const x of [-1.55,0,1.55])for(const isHV of [false,true]){
  const z=isHV?-.85:.88;const h=isHV?1.33:.71;const sheds=isHV?9:5;
  cyl(bushings,.26,.29,.13,mats.steel,[x,4.46,z]);cyl(bushings,.16,.17,h,mats.ceramic,[x,4.56+h/2,z]);
  for(let i=0;i<sheds;i++){const y=4.62+i*(h-.13)/sheds;const r=(isHV?.29:.245)*(1-i*.018);cyl(bushings,r*.67,r,.067,mats.ceramic,[x,y,z]);ring(bushings,r-.016,.016,mats.ceramic,[x,y-.031,z]);}
  cyl(bushings,.1,.11,.19,mats.copper,[x,4.65+h,z]);box(bushings,.24,.07,.14,mats.bolt,[x,4.73+h,z]);
  for(let a=0;a<4;a++){const angle=a*Math.PI/2;bolt(bushings,x+.225*Math.cos(angle),4.54,z+.225*Math.sin(angle));}
 }
 for(const {lead,g}of windingLeads)wiring.bind(lead,g,bushings);
 for(const x of [-1.55,0,1.55])for(const [z,h]of [[-.85,1.33],[.88,.71]]){bolt(bushings,x,4.79+h,z);cyl(bushings,.062,.062,.035,mats.copper,[x,4.76+h,z]);}
 // Two full radiator banks with oil header pipes and 13 individual fins.
 for(const sign of [-1,1]){
  const bank=part('radiators',[sign*2.5,0,0]);
  for(let i=0;i<13;i++){const z=(i-6)*.185;box(bank,1.02,2.61,.075,mats.paint,[sign*3.37,2.4,z],.035);for(const x of [sign*3.03,sign*3.38,sign*3.71])box(bank,.04,2.29,.012,mats.edge,[x,2.4,z+.042],.006);}
  for(const y of [1.02,3.76]){cyl(bank,.135,.135,2.55,mats.paintDark,[sign*3.34,y,0],[Math.PI/2,0,0]);for(const z of [-.82,.82]){pipe(bank,[[sign*2.57,y,z],[sign*2.88,y,z],[sign*3.34,y,z]],.11,mats.paint);cyl(bank,.2,.2,.065,mats.steel,[sign*2.75,y,z],[0,0,Math.PI/2]);}}
  for(const y of [1.38,3.4])box(bank,.065,.06,2.53,mats.paintDark,[sign*3.88,y,0]);
 }
 // Side-mounted reservoir runs front-to-back above the right radiator bank,
 // outside the bushing row and the incoming conductors' approach to the tank.
 const conservator=part('conservator',[2.2,3.65,0]);
 const reservoirX=3.18,reservoirY=5.22,reservoirR=.4;
 cyl(conservator,reservoirR,reservoirR,2.25,mats.paint,[reservoirX,reservoirY,0],[Math.PI/2,0,0],48);
 for(const z of [-1.14,1.14]){const cap=mesh(conservator,geo('cap',()=>new THREE.SphereGeometry(reservoirR,24,16)),mats.paint,[reservoirX,reservoirY,z]);cap.scale.set(1,1,.22);ring(conservator,reservoirR-.001,.022,mats.edge,[reservoirX,reservoirY,z],[0,0,0]);}
 for(const z of [-.72,.72]){
  box(conservator,.13,.42,.13,mats.paintDark,[reservoirX,4.62,z]);
  box(conservator,.35,.07,.44,mats.paintDark,[2.5,4.4,z]);
  box(conservator,.8,.12,.13,mats.paintDark,[2.84,4.44,z]);
  ring(conservator,reservoirR+.007,.026,mats.steel,[reservoirX,reservoirY,z],[0,0,0]);
 }
 cyl(conservator,.1,.1,.14,mats.paintDark,[reservoirX,5.69,0]);cyl(conservator,.15,.15,.05,mats.bolt,[reservoirX,5.78,0]);
 pipe(conservator,[[reservoirX,4.82,.35],[reservoirX,4.6,.35],[2.5,4.6,.35],[2.45,4.38,.35]],.065,mats.paintDark);
 cyl(conservator,.175,.175,.08,mats.bolt,[reservoirX,reservoirY,1.24],[Math.PI/2,0,0]);
 cyl(conservator,.133,.133,.084,mats.black,[reservoirX,reservoirY,1.29],[Math.PI/2,0,0]);
 pipe(conservator,[[reservoirX,reservoirY,1.339],[reservoirX+.06,reservoirY+.07,1.339]],.011,mats.ceramic);
 const anchors={tank:[-2.6,2.8,1.5],core:[-1.9,3.85,0],lv:[-1.9,2.6,0],hv:[1.95,2.7,0],cover:[2.5,4.34,.9],bushings:[-1.55,5.6,-.85],radiators:[3.88,2.5,.9],conservator:[reservoirX,5.65,0]};
 for(const [id,p] of Object.entries(anchors))parts.get(id).anchor.set(...p);
 const anchorGroups={tank:parts.get('tank').groups[2],core:yoke,lv,hv,cover,bushings,radiators:parts.get('radiators').groups[1],conservator};
 function setExplosion(value){for(const {g,delta} of moving)g.position.copy(delta).multiplyScalar(value);root.updateMatrixWorld(true);}
 function setAppearance(selected,transparent){for(const [id,p] of parts)for(const m of p.meshes){const mat=m.material;const selectedPart=id===selected;const dim=selected&&!selectedPart;const ghostShell=transparent&&(id==='tank'||id==='cover');mat.opacity=dim?.2:ghostShell?.2:1;mat.transparent=mat.opacity<1;mat.depthWrite=!mat.transparent;mat.emissive.set(selectedPart?0x3d1908:0x000000);mat.emissiveIntensity=selectedPart?.3:0;mat.needsUpdate=true;}}
 return wiring.attach({root,parts,selectable,setExplosion,setAppearance,getAnchor(id,out){return out.copy(parts.get(id).anchor).add(anchorGroups[id].position);}});
}
