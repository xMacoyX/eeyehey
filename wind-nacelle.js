import * as THREE from 'three';

// A lofted composite shell: broad rounded shoulders and a narrower nose/tail.
// Teaching geometry, with the service aisle enlarged for clear inspection.
const NACELLE_STATIONS=[
  [-5.35,1.42,2.65,.08],[-5.05,1.85,2.91,-.16],[-4.5,2.55,3.10,-.25],
  [-3.1,2.87,3.10,-.25],[-1,2.87,3.10,-.25],[1.3,2.62,3.10,-.25],
  [2.5,2.16,2.96,-.19],[3.25,1.45,2.58,.13],[3.75,.63,1.99,.61]
 ];
 // Interpolate by longitudinal position, with smoothstep easing at the shoulders.
export function nacelleSection(z,Y){
  let i=0;while(i<NACELLE_STATIONS.length-2&&z>NACELLE_STATIONS[i+1][0])i++;
  const a=NACELLE_STATIONS[i],b=NACELLE_STATIONS[i+1],t=THREE.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1),q=t*t*(3-2*t);
  return {c:.18,w:THREE.MathUtils.lerp(a[1],b[1],q),top:Y+THREE.MathUtils.lerp(a[2],b[2],q),bottom:Y+THREE.MathUtils.lerp(a[3],b[3],q),r:.42};
 }

export function addNacelleShell({k,part,Y,roofOpenings,floorOpening}){
 const {box,mesh}=k;
 const stations=NACELLE_STATIONS,section=z=>nacelleSection(z,Y);
 const zRows=[...new Set([...Array.from({length:101},(_,i)=>-5.35+i*9.1/100),...stations.map(a=>a[0]),...roofOpenings.flatMap(h=>[h.z-h.d/2,h.z+h.d/2]),floorOpening.z-floorOpening.d/2,floorOpening.z+floorOpening.d/2])].sort((a,b)=>a-b);
 const xRows=[...new Set([...Array.from({length:81},(_,i)=>-3.2+i*.08),...roofOpenings.flatMap(h=>[h.x-h.w/2,h.x+h.w/2]),floorOpening.x-floorOpening.w/2,floorOpening.x+floorOpening.w/2])].sort((a,b)=>a-b);
 const inside=(x,z,h)=>x>h.x-h.w/2+1e-7&&x<h.x+h.w/2-1e-7&&z>h.z-h.d/2+1e-7&&z<h.z+h.d/2-1e-7;
 const surface=(g,top,holes,name)=>{
  const vertices=[],indices=[];
  for(const z of zRows){const s=section(z);for(const rawX of xRows){const x=THREE.MathUtils.clamp(rawX,s.c-s.w,s.c+s.w),edge=Math.max(0,Math.abs(x-s.c)-(s.w-s.r)),round=s.r-Math.sqrt(Math.max(0,s.r*s.r-edge*edge));vertices.push(x,top?s.top-round:s.bottom+round,z);}}
  const n=xRows.length;
  for(let j=0;j<zRows.length-1;j++)for(let i=0;i<n-1;i++){
   const x=(xRows[i]+xRows[i+1])/2,z=(zRows[j]+zRows[j+1])/2;
   if(holes.some(h=>inside(x,z,h))||(!top&&x*x+z*z<1.58*1.58))continue;
   const a=j*n+i,b=a+1,c=a+n,d=c+1;indices.push(a,c,b,b,c,d);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();const m=mesh(g,geo,'white');m.name=name;return m;
 };
 const bed=part('nacelle',[0,0,0]);
 const outline=new THREE.Shape();
 for(const [i,z] of zRows.entries()){const s=section(z);if(i===0)outline.moveTo(s.c-s.w+.16,-z);else outline.lineTo(s.c-s.w+.16,-z);}
 for(const z of [...zRows].reverse()){const s=section(z);outline.lineTo(s.c+s.w-.16,-z);}outline.closePath();
 const hole=new THREE.Path(),h=floorOpening;hole.moveTo(h.x-h.w/2,-h.z-h.d/2);hole.lineTo(h.x+h.w/2,-h.z-h.d/2);hole.lineTo(h.x+h.w/2,-h.z+h.d/2);hole.lineTo(h.x-h.w/2,-h.z+h.d/2);hole.closePath();outline.holes.push(hole);
 const floorGeo=new THREE.ExtrudeGeometry(outline,{depth:.22,bevelEnabled:false});floorGeo.rotateX(-Math.PI/2);
 const pos=floorGeo.attributes.position;for(let i=0;i<pos.count;i++){const z=pos.getZ(i);pos.setY(i,pos.getY(i)+Y-.11+Math.max(0,section(z).bottom-Y+.25));}floorGeo.computeVertexNormals();
 const floor=mesh(bed,floorGeo,'dark');floor.name='nacelle-service-floor';
 box(bed,.16,.23,7.2,'steel',[-1.4,Y+.18,-.8]);box(bed,.16,.23,4.9,'steel',[2.55,Y+.18,-1.65]);
 // Cross-members terminate at the hatch coaming, keeping its aperture clear.
 for(const z of [floorOpening.z-floorOpening.d/2-.14,floorOpening.z+floorOpening.d/2+.14])box(bed,1.68,.15,.09,'steel',[1.78,Y+.04,z]);
 const roof=part('nacelle',[0,4,0]);surface(roof,true,roofOpenings,'nacelle-roof');
 for(const side of [-1,1]){
  const wall=part('nacelle',[side*5,1,0]),vertices=[],indices=[];
  for(const z of zRows){const s=section(z);vertices.push(s.c+side*s.w,s.bottom+s.r,z,s.c+side*s.w,s.top-s.r,z);}
  for(let i=0;i<zRows.length-1;i++){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();mesh(wall,geo,'white').name=`nacelle-side-${side}`;

 }
 const belly=part('nacelle',[0,-1.9,0]);surface(belly,false,[floorOpening],'nacelle-belly');
 for(const [z,delta,nose]of [[-5.35,[0,1,-4],false],[3.75,[0,1,2],true]]){
  const s=section(z),cap=part('nacelle',delta),shape=new THREE.Shape(),left=s.c-s.w,right=s.c+s.w,lo=s.bottom,hi=s.top,r=s.r;
  shape.moveTo(left+r,lo);shape.lineTo(right-r,lo);shape.quadraticCurveTo(right,lo,right,lo+r);shape.lineTo(right,hi-r);shape.quadraticCurveTo(right,hi,right-r,hi);shape.lineTo(left+r,hi);shape.quadraticCurveTo(left,hi,left,hi-r);shape.lineTo(left,lo+r);shape.quadraticCurveTo(left,lo,left+r,lo);
  if(nose){const hole=new THREE.Path();hole.absarc(0,Y+1.3,.33,0,Math.PI*2,true);shape.holes.push(hole);}
  mesh(cap,new THREE.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:false,curveSegments:16}),'white',[0,0,z]).name=nose?'nacelle-nose':'nacelle-tail';
 }
}

// Outboard hinge keeps the entire leaf sweep away from the tower and yaw ring.
export function addUndersideHatch({k,part,Y,plate,h}){
 const {box,cyl,beam,mesh}=k,g=part(h.id,[1.1,-2.3,-.4]);g.name=h.id;
 const frame=plate(g,h.w+.18,h.d+.18,.20,'steel',[h.x,Y-.20,h.z],[h]);frame.name='underside-hatch-coaming';
 const hingeX=h.x+h.w/2+.045,hingeY=Y-.365;
 for(const dx of [-1,1])box(g,.026,.024,h.d,'rubber',[h.x+dx*h.w/2,Y-.312,h.z]);
 for(const dz of [-1,1])box(g,h.w,.024,.026,'rubber',[h.x,Y-.312,h.z+dz*h.d/2]);
 const leaf=new THREE.Group();leaf.userData.partId=h.id;leaf.name='underside-hatch-leaf';leaf.position.set(hingeX,hingeY,h.z);g.add(leaf);
 box(leaf,h.w+.07,.065,h.d+.055,'white',[-h.w/2-.02,0,0]);
 // Reinforcing channels on the inside face, compression latches and a recessed grip.
 for(const z of [-h.d*.28,h.d*.28])box(leaf,h.w*.8,.024,.035,'steel',[-h.w/2-.02,.042,z]);
 box(leaf,.17,.018,.26,'dark',[-h.w+.09,-.038,0]);beam(leaf,[-h.w+.09,-.07,-.095],[-h.w+.09,-.07,.095],.028,'steel');
 for(const z of [-h.d*.33,h.d*.33]){
  cyl(g,.042,.18,'steel',[hingeX,hingeY,h.z+z],[Math.PI/2,0,0]);box(g,.10,.035,.14,'steel',[hingeX+.045,hingeY+.045,h.z+z]);box(leaf,.14,.028,.14,'steel',[-.05,.036,z]);
  cyl(leaf,.045,.045,'steel',[-h.w+.08,.048,z]);box(leaf,.14,.025,.045,'steel',[-h.w+.08,.075,z]);
 }
 const stays=[];
 for(const side of [-1,1]){
  const z=side*(h.d/2+.065),fixed=new THREE.Vector3(hingeX+.04,hingeY+.035,h.z+z),local=new THREE.Vector3(-h.w*.74,-.045,z);
  const barrel=cyl(g,.024,1,'dark',[0,0,0]),rod=cyl(g,.011,1,'steel',[0,0,0]);barrel.name=rod.name='hatch-gas-stay';
  const eye=mesh(g,new THREE.SphereGeometry(.035,10,8),'steel');stays.push({fixed,local,barrel,rod,eye});
 }
 function segment(m,a,b){const direction=b.clone().sub(a);m.position.copy(a).add(b).multiplyScalar(.5);m.scale.y=direction.length();m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());}
 const setProgress=value=>{
  leaf.rotation.z=value*Math.PI/2;leaf.updateMatrix();
  for(const s of stays){const end=s.local.clone().applyMatrix4(leaf.matrix),mid=s.fixed.clone().lerp(end,.58);segment(s.barrel,s.fixed,mid);segment(s.rod,mid,end);s.eye.position.copy(end);}
 };
 setProgress(0);return {setProgress,leaf};
}
