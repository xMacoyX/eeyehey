import * as THREE from 'three';
import { createConnectionRegistry } from './connections.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

export const PALETTE={steel:0x8e9ba4,dark:0x455866,paint:0x7e9694,ceramic:0xd0c7b5,copper:0xbc703c,brass:0xcfa870,polymer:0x8b999e,core:0x485462,rubber:0x2d3942,white:0xe7e8df,mov:0x655764};
const geometryCache=new Map();
export function geometry(key,create){if(!geometryCache.has(key))geometryCache.set(key,create());return geometryCache.get(key);}
export const SUBSTATION_PEDESTAL_RISE=1.45;
export function createKit(definitions,{pedestalRise=0}={}){
 const root=new THREE.Group(),moving=[],selectable=[],parts=new Map(definitions.map(p=>[p.id,{...p,groups:[],meshes:[],materials:new Map()}]));
 root.position.y=pedestalRise;
 const wiring=createConnectionRegistry();
 const part=(id,delta=[0,0,0],anchor=[0,0,0])=>{const g=new THREE.Group();g.userData.partId=id;root.add(g);moving.push({g,delta:new THREE.Vector3(...delta)});const p=parts.get(id);p.groups.push(g);if(!p.anchor){p.anchor=new THREE.Vector3(...anchor);p.anchorGroup=g;}return g;};
 const material=(g,key)=>{const p=parts.get(g.userData.partId);if(!p.materials.has(key)){p.materials.set(key,new THREE.MeshStandardMaterial({color:PALETTE[key]??key,metalness:['ceramic','rubber','polymer','white','mov'].includes(key)?.08:.65,roughness:key==='ceramic'?.28:.38,side:THREE.DoubleSide}));}return p.materials.get(key);};
 function mesh(g,geo,mat,pos=[0,0,0],rot=[0,0,0]){const m=new THREE.Mesh(geo,material(g,mat));m.position.set(...pos);m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;m.userData.partId=g.userData.partId;g.add(m);selectable.push(m);parts.get(g.userData.partId).meshes.push(m);return m;}
 const box=(g,w,h,d,mat,pos,bevel=.025)=>mesh(g,geometry(`box:${w},${h},${d},${bevel}`,()=>bevel?new RoundedBoxGeometry(w,h,d,2,Math.min(bevel,w/4,h/4,d/4)):new THREE.BoxGeometry(w,h,d)),mat,pos);
 const cyl=(g,r,h,mat,pos,rot=[0,0,0],rb=r,n=32)=>mesh(g,geometry(`cyl:${r},${rb},${h},${n}`,()=>new THREE.CylinderGeometry(r,rb,h,n)),mat,pos,rot);
 const ring=(g,r,t,mat,pos,rot=[Math.PI/2,0,0])=>mesh(g,geometry(`ring:${r},${t}`,()=>new THREE.TorusGeometry(r,t,8,48)),mat,pos,rot);
 function line(g,points,r,mat){return mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(16,points.length*8),r,8,false),mat);}
 const cable=(g,points,r,mat,from=g,to=g)=>wiring.bind(mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(16,Math.min(24,points.length*4)),r,8,false),mat),from,to);
 function terminal(g,point,size=.055,axis=[0,1,0]){const direction=new THREE.Vector3(...axis).normalize(),origin=new THREE.Vector3(...point),items=[];for(const [offset,radius,height,mat,sides]of [[0,size*1.75,size*.5,'copper',16],[size*.38,size*1.45,size*.18,'steel',20],[size*.72,size,size*.5,'steel',6],[-size*.48,size,size*.5,'steel',6]]){const m=cyl(g,radius,height,mat,origin.clone().addScaledVector(direction,offset).toArray(),[0,0,0],radius,sides);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);m.userData.boltedTerminal=true;items.push(m);}return items;}
 function beam(g,a,b,w,mat){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);const m=box(g,w,start.distanceTo(end),w,mat,start.clone().add(end).multiplyScalar(.5).toArray(),.009);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());return m;}
 function bolt(g,x,y,z){cyl(g,.053,.06,'steel',[x,y,z],[0,0,0],.053,6);}
 function flange(g,r,y,x=0,z=0){cyl(g,r,.11,'steel',[x,y,z]);for(let a=0;a<6;a++){const t=a*Math.PI/3;bolt(g,x+r*.78*Math.cos(t),y+.078,z+r*.78*Math.sin(t));}}
 function insulator(g,{x=0,z=0,bottom,height,radius=.27,sheds=13,mat='ceramic'}){
  const geo=geometry(`ins:${height},${radius},${sheds}`,()=>{const p=[];const stem=radius*.59;p.push(new THREE.Vector2(stem,0));for(let i=0;i<sheds;i++){const y=(i+.25)*height/sheds;p.push(new THREE.Vector2(stem,y),new THREE.Vector2(radius*.96,y+.012),new THREE.Vector2(radius,y+.038),new THREE.Vector2(stem,y+height/sheds*.6));}p.push(new THREE.Vector2(stem,height),new THREE.Vector2(stem*.77,height),new THREE.Vector2(stem*.77,0),new THREE.Vector2(stem,0));return new THREE.LatheGeometry(p,32);});
  mesh(g,geo,mat,[x,bottom,z]);flange(g,radius*.83,bottom,x,z);flange(g,radius*.83,bottom+height,x,z);
 }
 function helix(g,{r,height,turns=25,wire=.022,pos=[0,0,0],mat='copper'}){class Coil extends THREE.Curve{getPoint(t,out=new THREE.Vector3()){return out.set(r*Math.cos(t*Math.PI*2*turns),(t-.5)*height,r*Math.sin(t*Math.PI*2*turns));}}return mesh(g,geometry(`coil:${r},${height},${turns},${wire}`,()=>new THREE.TubeGeometry(new Coil(),turns*24,wire,6,false)),mat,pos);}
 function casing(g,r,h,mat,pos,side=1){return mesh(g,new THREE.CylinderGeometry(r,r,h,40,1,true,side===1?0:Math.PI,Math.PI),mat,pos);}
 // Raise the equipment while keeping the feet on the same ground plane.
 function stand(g,x=0,z=0,h=1){box(g,1.24,.14,1.1,'steel',[x,.13-pedestalRise,z]);for(const dx of [-.45,.45])for(const dz of [-.36,.36]){bolt(g,x+dx,.24-pedestalRise,z+dz);box(g,.1,h+pedestalRise,.1,'steel',[x+dx,(h-pedestalRise)/2+.2,z+dz]);}box(g,1.2,.16,1.04,'dark',[x,h+.2,z]);beam(g,[x-.44,.25-pedestalRise,z-.36],[x+.44,h+.15,z-.36],.065,'steel');beam(g,[x+.44,.25-pedestalRise,z+.36],[x-.44,h+.15,z+.36],.065,'steel');}
 function finish(){return wiring.attach({root,parts,selectable,setExplosion(value){for(const {g,delta}of moving)g.position.copy(delta).multiplyScalar(value);root.updateMatrixWorld(true);},setAppearance(selected,transparent){for(const [id,p]of parts)for(const mat of p.materials.values()){const faded=selected&&id!==selected;mat.opacity=faded?.17:transparent&&p.shell?.15:1;mat.transparent=mat.opacity<1;mat.depthWrite=!mat.transparent;mat.emissive.set(id===selected?0x3b1b09:0);mat.emissiveIntensity=.4;}},getAnchor(id,out){const p=parts.get(id);return out.copy(p.anchor).applyMatrix4(p.anchorGroup.matrix);}});}
 return {root,part,mesh,box,cyl,ring,line,cable,terminal,beam,bolt,flange,insulator,helix,casing,stand,finish};
}
