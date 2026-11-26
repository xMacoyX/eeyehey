import * as THREE from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

// Shared detail-geometry helpers for the machinery models (wind turbine, turbine-generator).
// Detail pieces are merged per material, so a housing with hundreds of bolts,
// fins and teeth still costs only a few draw calls.
export const TAU=Math.PI*2,deg=d=>d*Math.PI/180;
const HALF=Math.PI/2;
const wrap=a=>((a%TAU)+TAU)%TAU;
// True when angle a lies inside the removed sector [from,to].
export const inSector=(a,from,to)=>wrap(a-from)<=wrap(to-from);

// Tooth half-widths as fractions of the pitch angle. Slightly slimmer than a true
// involute so straight flanks keep running clearance through the whole mesh.
export const TOOTH={root:.30,tip:.10};
// One trapezoidal tooth per pitch; a tooth is centred on phase + i·pitch.
function toothPoints(i,teeth,pitchRadius,internal,phase){
 const m=2*pitchRadius/teeth,p=TAU/teeth,a=phase+i*p;
 const tip=internal?pitchRadius-m:pitchRadius+m,root=internal?pitchRadius+1.25*m:pitchRadius-1.25*m;
 return [[-TOOTH.root,root],[-TOOTH.tip,tip],[TOOTH.tip,tip],[TOOTH.root,root]].map(([f,r])=>new THREE.Vector2(r*Math.cos(a+f*p),r*Math.sin(a+f*p)));
}
function finishExtrude(shape,width,{helix=0,pitchRadius=1,curveSegments=20}={}){
 const geo=new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false,steps:helix?4:1,curveSegments});
 geo.translate(0,0,-width/2);
 if(helix){
  // Helical teeth: rotate each slice in proportion to its axial position.
  // Normals turn with their slice, which keeps each flank evenly shaded.
  const pos=geo.attributes.position,normal=geo.attributes.normal;
  for(let i=0;i<pos.count;i++){const t=helix*pos.getZ(i)/pitchRadius,c=Math.cos(t),s=Math.sin(t),x=pos.getX(i),y=pos.getY(i),nx=normal.getX(i),ny=normal.getY(i);pos.setXY(i,x*c-y*s,x*s+y*c);normal.setXY(i,nx*c-ny*s,nx*s+ny*c);}
 }
 return geo;
}
// External spur/helical gear lying in the XY plane, centred on its width.
export function gearGeometry(teeth,pitchRadius,width,{bore=0,phase=0,helix=0,holes=null}={}){
 const shape=new THREE.Shape();
 for(let i=0;i<teeth;i++)for(const [j,p] of toothPoints(i,teeth,pitchRadius,false,phase).entries())i===0&&j===0?shape.moveTo(p.x,p.y):shape.lineTo(p.x,p.y);
 shape.closePath();
 if(bore){const h=new THREE.Path();h.absarc(0,0,bore,0,TAU,true);shape.holes.push(h);}
 if(holes)for(let i=0;i<holes.n;i++){const a=i*TAU/holes.n,h=new THREE.Path();h.absarc(holes.R*Math.cos(a),holes.R*Math.sin(a),holes.r,0,TAU,true);shape.holes.push(h);}
 return finishExtrude(shape,width,{helix,pitchRadius,curveSegments:12});
}
// Internal ring gear; an optional removed sector leaves a sectional view.
export function ringGearGeometry(teeth,pitchRadius,outerRadius,width,{phase=0,cut=null}={}){
 const shape=new THREE.Shape();
 if(!cut){
  shape.absarc(0,0,outerRadius,0,TAU,false);
  const hole=new THREE.Path();
  for(let i=teeth-1;i>=0;i--)for(const [j,p] of toothPoints(i,teeth,pitchRadius,true,phase).reverse().entries())i===teeth-1&&j===0?hole.moveTo(p.x,p.y):hole.lineTo(p.x,p.y);
  hole.closePath();shape.holes.push(hole);
 }else{
  const [from,to]=cut,sweep=TAU-wrap(to-from);
  shape.absarc(0,0,outerRadius,to,to+sweep,false);
  const kept=[];
  for(let i=0;i<teeth;i++){const a=phase+i*TAU/teeth;if(!inSector(a,from,to))kept.push([wrap(a-to),i]);}
  kept.sort((a,b)=>b[0]-a[0]);
  for(const [,i] of kept)for(const p of toothPoints(i,teeth,pitchRadius,true,phase).reverse())shape.lineTo(p.x,p.y);
  shape.closePath();
 }
 return finishExtrude(shape,width,{curveSegments:36});
}
// Convex hull (monotone chain) of [x,y] points, counter-clockwise.
export function convexHull(points){
 const p=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lower=[],upper=[];
 for(const q of p){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),q)<=0)lower.pop();lower.push(q);}
 for(const q of p.reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),q)<=0)upper.pop();upper.push(q);}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
}
export const circlePoints=([cx,cy],r,n=40)=>Array.from({length:n},(_,i)=>[cx+r*Math.cos(i*TAU/n),cy+r*Math.sin(i*TAU/n)]);

// Polyline with each interior corner replaced by a smooth bend of the given radius.
export function elbowPath(points,bend){
 const v=points.map(p=>new THREE.Vector3(...p)),path=new THREE.CurvePath();let from=v[0];
 for(let i=1;i<v.length-1;i++){
  const a=v[i].clone().sub(v[i-1]),b=v[i+1].clone().sub(v[i]),r=Math.min(bend,a.length()*.45,b.length()*.45);
  const enter=v[i].clone().addScaledVector(a.normalize(),-r),leave=v[i].clone().addScaledVector(b.normalize(),r);
  if(enter.distanceTo(from)>1e-6)path.add(new THREE.LineCurve3(from,enter));
  path.add(new THREE.QuadraticBezierCurve3(enter,v[i],leave));from=leave;
 }
 path.add(new THREE.LineCurve3(from,v.at(-1)));return path;
}
// Ring of cambered blades about the Z axis: root/tip radii, axial chord, blade count.
// camber sets how far (and which way) the profile bows; twist and taper act from root to tip.
export function bladeRowGeometry({count,root,tip,chord,camber=.3,thickness=.2,stagger=0,twist=0,taper=0,z=0,phase=0}){
 const shape=new THREE.Shape(),n=7,upper=[],lower=[];
 for(let i=0;i<=n;i++){const t=i/n,v=(t-.5)*chord,mid=camber*chord*4*t*(1-t),half=thickness*chord*Math.pow(Math.sin(Math.PI*t),.75)/2;upper.push([mid+half,v]);lower.push([mid-half,v]);}
 [...upper,...lower.reverse().slice(1,-1)].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
 const height=tip-root,blade=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:twist||taper?3:1});blade.rotateX(-HALF);
 const pos=blade.attributes.position;
 for(let i=0;i<pos.count;i++){const t=pos.getY(i)/height,s=1-taper*t,a=stagger+twist*t,c=Math.cos(a),sn=Math.sin(a),x=pos.getX(i)*s,zz=pos.getZ(i)*s;pos.setXYZ(i,x*c+zz*sn,pos.getY(i)+root,-x*sn+zz*c+z);}
 blade.computeVertexNormals();
 const per=pos.count,out=new THREE.BufferGeometry(),P=new Float32Array(per*count*3),N=new Float32Array(per*count*3),U=new Float32Array(per*count*2),nor=blade.attributes.normal,uv=blade.attributes.uv;
 for(let b=0;b<count;b++){
  const a=phase+b*TAU/count-HALF,c=Math.cos(a),s=Math.sin(a);
  for(let i=0;i<per;i++){const o=(b*per+i)*3,x=pos.getX(i),y=pos.getY(i),nx=nor.getX(i),ny=nor.getY(i);P[o]=x*c-y*s;P[o+1]=x*s+y*c;P[o+2]=pos.getZ(i);N[o]=nx*c-ny*s;N[o+1]=nx*s+ny*c;N[o+2]=nor.getZ(i);U[(b*per+i)*2]=uv.getX(i);U[(b*per+i)*2+1]=uv.getY(i);}
 }
 out.setAttribute('position',new THREE.BufferAttribute(P,3));out.setAttribute('normal',new THREE.BufferAttribute(N,3));out.setAttribute('uv',new THREE.BufferAttribute(U,2));return out;
}

export function createDetailer(k){
 const matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),euler=new THREE.Euler(),unit=new THREE.Vector3(1,1,1),vec=new THREE.Vector3();
 // A batch belongs to one group (and therefore one selectable part).
 // With {axis:'x'} everything in the batch is described about a local Z axis and then
 // turned so that Z becomes the model's X (shaft) axis: local (x,y,z) → model (z,y,-x).
 // Angles are then measured from the model's -Z side up over the top (+Y at 90°).
 function batch(group,{axis='z'}={}){
  const bins=new Map(),turn=axis==='x'?new THREE.Matrix4().makeRotationY(HALF):null;
  const api={
   group,
   add(geometry,mat,pos=[0,0,0],rot=[0,0,0]){
    const geo=geometry.index?geometry.toNonIndexed():geometry;
    geo.applyMatrix4(matrix.compose(vec.set(...pos),quat.setFromEuler(euler.set(...rot)),unit));
    for(const name of Object.keys(geo.attributes))if(name!=='position'&&name!=='normal'&&name!=='uv')geo.deleteAttribute(name);
    if(!bins.has(mat))bins.set(mat,[]);bins.get(mat).push(geo);return api;
   },
   box:(w,h,dep,mat,pos,rot)=>api.add(new THREE.BoxGeometry(w,h,dep),mat,pos,rot),
   // Cylinder along Y by default; r is the +axis end radius.
   cyl:(r,h,mat,pos,rot,{rb=r,n=24,open=false}={})=>api.add(new THREE.CylinderGeometry(r,rb,h,n,1,open),mat,pos,rot),
   zcyl:(r,len,mat,pos,opts)=>api.cyl(r,len,mat,pos,[HALF,0,0],opts),
   xcyl:(r,len,mat,pos,opts)=>api.cyl(r,len,mat,pos,[0,0,-HALF],opts),
   sphere:(r,mat,pos,scale=[1,1,1])=>{const g=new THREE.SphereGeometry(r,18,12);g.scale(...scale);return api.add(g,mat,pos);},
   torus:(R,t,mat,pos,rot,{n=40,m=8}={})=>api.add(new THREE.TorusGeometry(R,t,m,n),mat,pos,rot),
   // Annular sector extruded along Z and centred on pos; sweep < 2π leaves flat cut faces.
   arc(ro,ri,len,mat,pos,{start=0,sweep=TAU,rot}={}){
    const shape=new THREE.Shape();
    if(sweep>=TAU-1e-6){shape.absarc(0,0,ro,0,TAU,false);if(ri>0){const h=new THREE.Path();h.absarc(0,0,ri,0,TAU,true);shape.holes.push(h);}}
    else{shape.absarc(0,0,ro,start,start+sweep,false);if(ri>0)shape.absarc(0,0,ri,start+sweep,start,true);else shape.lineTo(0,0);shape.closePath();}
    return api.add(finishExtrude(shape,len,{curveSegments:28}),mat,pos,rot);
   },
   // Polygon in XY ([x,y] pairs) extruded along Z and centred on pos.z.
   poly(points,depth,mat,pos,rot,holes=[]){
    const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(...p)));
    for(const [x,y,r] of holes){const h=new THREE.Path();h.absarc(x,y,r,0,TAU,true);shape.holes.push(h);}
    return api.add(finishExtrude(shape,depth),mat,pos,rot);
   },
   // Disc with a bore and a circle of through-holes.
   disc(ro,ri,t,mat,pos,{n=0,R=0,r=0,rot}={}){
    const shape=new THREE.Shape();shape.absarc(0,0,ro,0,TAU,false);
    if(ri>0){const h=new THREE.Path();h.absarc(0,0,ri,0,TAU,true);shape.holes.push(h);}
    for(let i=0;i<n;i++){const a=i*TAU/n,h=new THREE.Path();h.absarc(R*Math.cos(a),R*Math.sin(a),r,0,TAU,true);shape.holes.push(h);}
    return api.add(finishExtrude(shape,t,{curveSegments:24}),mat,pos,rot);
   },
   // Profile of [radius,z] pairs revolved about the Z axis through pos.
   lathe(profile,mat,pos=[0,0,0],{start=0,sweep=TAU,seg=48,closed=false,caps=false}={}){
    const pts=profile.map(([r,z])=>new THREE.Vector2(r,z));if(closed)pts.push(pts[0].clone());
    const geo=new THREE.LatheGeometry(pts,seg,start+HALF,sweep);geo.rotateX(HALF);api.add(geo,mat,pos);
    if(caps&&sweep<TAU-1e-6)for(const a of [start,start+sweep]){
     const cap=new THREE.ShapeGeometry(new THREE.Shape(profile.map(([r,z])=>new THREE.Vector2(r,z))));
     cap.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.cos(a),Math.sin(a),0),new THREE.Vector3(0,0,1),new THREE.Vector3(Math.sin(a),-Math.cos(a),0)));
     api.add(cap,mat,pos);
    }
    return api;
   },
   gear:(teeth,r,width,mat,pos,opts)=>api.add(gearGeometry(teeth,r,width,opts),mat,pos),
   // Hexagon bolt heads on a circle. axis 'z' → circle in XY, 'y' → circle in XZ, 'x' → circle in YZ.
   bolts(n,R,mat,pos,{r=.022,h=.03,axis='z',phase=0,skip=null}={}){
    for(let i=0;i<n;i++){
     const a=phase+i*TAU/n;if(skip&&inSector(a,skip[0],skip[1]))continue;
     if(axis==='z')api.cyl(r,h,mat,[pos[0]+R*Math.cos(a),pos[1]+R*Math.sin(a),pos[2]],[HALF,0,0],{n:6});
     else if(axis==='x')api.cyl(r,h,mat,[pos[0],pos[1]+R*Math.cos(a),pos[2]+R*Math.sin(a)],[0,0,-HALF],{n:6});
     else api.cyl(r,h,mat,[pos[0]+R*Math.cos(a),pos[1],pos[2]+R*Math.sin(a)],[0,0,0],{n:6});
    }
    return api;
   },
   tube(points,r,mat,{seg=0}={}){
    return api.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),seg||Math.max(12,points.length*8),r,8,false),mat);
   },
   // Straight pipe runs joined by swept elbows; optional flanges at both ends.
   pipe(points,r,mat,{bend=r*2.2,flanges=false,flangeMat='steel'}={}){
    api.add(new THREE.TubeGeometry(elbowPath(points,bend),Math.max(10,points.length*12),r,10,false),mat);
    if(flanges)for(const [end,next] of [[points[0],points[1]],[points.at(-1),points.at(-2)]]){
     const g=new THREE.CylinderGeometry(r*1.65,r*1.65,r*.5,16);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...next).sub(new THREE.Vector3(...end)).normalize()));
     api.add(g,flangeMat,end);
    }
    return api;
   },
   flush(name){
    const out=[];
    for(const [mat,list] of bins){const geo=mergeGeometries(list,false);if(turn)geo.applyMatrix4(turn);const m=k.mesh(group,geo,mat);if(name)m.name=name;out.push(m);}
    bins.clear();return out;
   }
  };
  return api;
 }
 // Child group that turns about Z inside a selectable part.
 function pivot(parent,x,y,z=0){const g=new THREE.Group();g.userData.partId=parent.userData.partId;g.position.set(x,y,z);parent.add(g);return g;}
 return {batch,pivot};
}
