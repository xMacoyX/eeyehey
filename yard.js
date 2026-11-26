import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { createKit } from './model-kit.js';
import { EQUIPMENT } from './equipment.js';

// Static yard copies batch identical materials; detailed, movable parts stay in the inspector.
export function bakeModel(model){
 model.root.updateMatrixWorld(true);const buckets=new Map();
 model.root.traverse(obj=>{if(!obj.isMesh||!obj.visible)return;const m=obj.material,key=[m.color.getHexString(),m.metalness,m.roughness,m.map?.uuid??'',m.side].join(':');if(!buckets.has(key))buckets.set(key,{geometries:[],material:m});let g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();for(const attr of Object.keys(g.attributes))if(!['position','normal','uv'].includes(attr))g.deleteAttribute(attr);g.applyMatrix4(obj.matrixWorld);buckets.get(key).geometries.push(g);});
 const root=new THREE.Group();for(const {geometries,material}of buckets.values()){const geo=mergeGeometries(geometries);if(!geo)throw new Error('Unable to merge yard geometry');const m=new THREE.Mesh(geo,material.clone());m.castShadow=true;m.receiveShadow=true;root.add(m);geometries.forEach(g=>g.dispose());}return root;
}
export function createYard(models){
 const root=new THREE.Group(),equipmentRoot=new THREE.Group(),instances=new Map(),selectable=[];
 root.add(equipmentRoot);
 const placements=[{id:'transformer-1',type:'transformer',position:[0,.63,12.1],scale:1.15,label:'Power transformer',phase:null},{id:'breaker-1',type:'breaker',position:[0,.39,-2],scale:1,label:'Power circuit breaker',phase:null},{id:'disconnect-1',type:'disconnect',position:[0,.39,-8.1],scale:1,label:'Disconnect switch',phase:null}];
 for(const [i,x]of [-3,0,3].entries()){const phase=['A','B','C'][i];placements.push({id:`ct-${phase}`,type:'ct',position:[x,.39,3.5],scale:1,label:`Current transformer · ${phase}`,phase},{id:`vt-${phase}`,type:'vt',position:[x,.39,-15.2],scale:1,label:`Voltage transformer · ${phase}`,phase},{id:`arrester-${phase}`,type:'arrester',position:[x,.39,7.5],scale:1,label:`Lightning arrester · ${phase}`,phase});}
 const baked=new Map(EQUIPMENT.map(e=>[e.id,bakeModel(models.get(e.id))]));
 for(const data of placements){const object=baked.get(data.type).clone(true);object.position.set(...data.position);object.scale.setScalar(data.scale);object.userData.instanceId=data.id;object.userData.equipmentType=data.type;object.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.userData.instanceId=data.id;selectable.push(m);}});equipmentRoot.add(object);instances.set(data.id,{...data,object});}
 const k=createKit([{id:'yard',name:'Yard'}]),g=k.part('yard');const {box,cyl,beam,line,insulator}=k;
 // A raised gravel switchyard, concrete foundations and a service lane.
 box(g,26,.32,38,'steel',[0,-.16,0],.07);
 const gravelCanvas=document.createElement('canvas');gravelCanvas.width=256;gravelCanvas.height=256;const ctx=gravelCanvas.getContext('2d');ctx.fillStyle='#c7ccc9';ctx.fillRect(0,0,256,256);let seed=93;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};for(let i=0;i<9000;i++){const v=Math.floor(161+random()*67);ctx.fillStyle=`rgb(${v},${v+3},${v+2})`;ctx.fillRect(random()*256,random()*256,.6+random()*1.3,.6+random()*1.3);}const texture=new THREE.CanvasTexture(gravelCanvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(16,24);
 const gravel=new THREE.Mesh(new THREE.PlaneGeometry(25.7,37.7),new THREE.MeshStandardMaterial({map:texture,roughness:1}));gravel.rotation.x=-Math.PI/2;gravel.position.y=.011;gravel.receiveShadow=true;root.add(gravel);
 box(g,3.2,.035,34,'white',[9,.04,0],.01);
 for(const p of placements){const isBank=['breaker','disconnect'].includes(p.type),isTX=p.type==='transformer';box(g,isTX?10:isBank?8.2:1.7,isTX?.7:.45,isTX?6:isBank?(p.type==='disconnect'?4.2:2.3):1.8,'white',[p.position[0],isTX?.35:.225,p.position[2]],.045);}
 // Incoming line portal with braced steel columns and hanging insulator strings.
 for(const x of [-7,7]){box(g,1.5,.35,1.5,'white',[x,.12,-12.8]);for(const dx of [-.35,.35])for(const dz of [-.35,.35])box(g,.12,8.7,.12,'steel',[x+dx,4.5,-12.8+dz]);for(let y=.6;y<8;y+=1.3){for(const dz of [-.35,.35])beam(g,[x-.35,y,-12.8+dz],[x+.35,y+1.3,-12.8+dz],.07,'steel');for(const dx of [-.35,.35])beam(g,[x+dx,y,-13.15],[x+dx,y+1.3,-12.45],.07,'steel');}}
 for(const y of [8.5,9.1])for(const z of [-13.15,-12.45])box(g,14.7,.13,.13,'steel',[0,y,z]);for(let x=-7;x<7;x+=1.15){for(const z of [-13.15,-12.45])beam(g,[x,8.5,z],[x+1.15,9.1,z],.06,'steel');}
 const elevation=type=>{const instance=placements.find(p=>p.type===type);return instance.position[1]+models.get(type).root.position.y*instance.scale;};
 const cb=elevation('breaker'),ds=elevation('disconnect'),ct=elevation('ct'),vt=elevation('vt'),la=elevation('arrester'),tx=elevation('transformer');
 for(const x of [-3,0,3]){
  insulator(g,{x,z:-12.8,bottom:7.6,height:.86,radius:.21,sheds:7,mat:'polymer'});
  // One conductor per phase, with VT and arrester shunt connections.
  line(g,[[x,7.6,-18.4],[x,7.35,-16.4],[x,7.4,-15.2]],.052,'steel');line(g,[[x,7.4,-15.2],[x,7.6,-12.8],[x,ds+4.95,-11.1],[x,ds+4.28,-9.68]],.052,'steel');k.terminal(g,[x,7.6,-18.4],.085);k.terminal(g,[x,7.4,-15.2],.065);k.terminal(g,[x,7.6,-12.8],.065);
  line(g,[[x,7.4,-15.2],[x,vt+4.95,-15.2]],.037,'steel');
  line(g,[[x,ds+4.28,-6.52],[x,ds+4.5,-5.5],[x,cb+5.4,-3.7],[x,cb+5.88,-2]],.052,'steel');
  line(g,[[x,cb+4.27,-1.1],[x,ct+4.1,.25],[x,ct+4.77,2.4]],.052,'steel');
  const txX=x/3*1.55*1.15;line(g,[[x,ct+4.77,4.6],[x,ct+5,6.3],[x,la+5.27,7.5],[txX,tx+6.3,9.2],[txX,tx+6.06*1.15,11.1225]],.052,'steel');
  line(g,[[x,la+5.27,7.5],[x,la+4.54,7.5]],.04,'steel');
  line(g,[[x+.8,la+.17,7.7],[x+.85,.1,7.7],[x+.85,.1,16]],.022,'copper');k.terminal(g,[x+.85,.1,16],.04);
 }
 box(g,8.1,.06,.14,'copper',[0,.07,16]);for(const x of [-3,0,3]){k.terminal(g,[x,la+5.27,7.5],.055);}
 // Relay/control room at the edge of the service lane.
 box(g,3.1,2.7,4.3,'white',[9,1.48,9.5],.04);box(g,3.45,.17,4.65,'steel',[9,2.91,9.5]);box(g,1.05,2.1,.05,'paint',[8.63,1.16,11.68]);box(g,.65,.47,.055,'dark',[9.66,2,11.69]);box(g,.065,.15,.055,'steel',[8.99,1.24,11.72]);for(let i=0;i<6;i++)box(g,.92,.04,.04,'dark',[9,1.4+i*.11,7.32]);
 // Perimeter fence. Fine rails imply mesh without thousands of draw calls.
 for(const x of [-12.5,12.5]){for(let z=-18;z<=18;z+=3)box(g,.065,1.7,.065,'steel',[x,.9,z]);for(const y of [.35,.9,1.65])box(g,.035,.035,36,'steel',[x,y,0]);}
 for(const z of [-18,18]){for(let x=-12.5;x<=12.5;x+=2.5){if(z===18&&x>6&&x<11)continue;box(g,.065,1.7,.065,'steel',[x,.9,z]);}for(const y of [.35,.9,1.65]){box(g,z===18?18:25,.035,.035,'steel',[z===18?-3.5:0,y,z]);if(z===18)box(g,1.5,.035,.035,'steel',[11.75,y,z]);}}
 const structure=bakeModel(k.finish());root.add(structure);
 const anchors={transformer:new THREE.Vector3(-3.8,6.2,13.5),breaker:new THREE.Vector3(3,6.4,-2),ct:new THREE.Vector3(-3,5.55,3.5),vt:new THREE.Vector3(-3,5.5,-15.2),disconnect:new THREE.Vector3(-3,4.9,-8.1),arrester:new THREE.Vector3(3,5.1,7.5)};
 for(const [type,anchor]of Object.entries(anchors))anchor.y+=elevation(type)-.15;
 let highlighted=null;function highlight(id){if(highlighted===id)return;highlighted=id;for(const [key,instance]of instances)instance.object.traverse(m=>{if(m.isMesh){m.material.emissive.set(key===id?0xa15a24:0);m.material.emissiveIntensity=key===id?.32:0;}});}
 return {root,equipmentRoot,instances,selectable,anchors,highlight,getDefaultInstance(type){return [...instances.values()].find(i=>i.type===type);}};
}
