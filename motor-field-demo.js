import * as THREE from 'three';
import {createInductionState,advanceInduction,inductionSample,barCurrent} from './motor-induction.js';
const BLUE=0x2674b4,ORANGE=0xc5631d,GREEN=0x368275;
export function createMotorFieldDemo(model){
 const root=new THREE.Group(),field=new THREE.Group(),currents=new THREE.Group(),torque=new THREE.Group();root.add(field,currents,torque);root.visible=false;
 const state=createInductionState(),bars=[],rings=[],particles=[],phaseMaterials=[],currentSymbols=[];
 const lineMat=new THREE.LineBasicMaterial({color:BLUE,transparent:true,opacity:.86,depthTest:false});
 function line(points,parent,material=lineMat){const object=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),material);object.renderOrder=8;parent.add(object);return object;}
 function arrow(parent,origin,direction,length,color,head=.1){const a=new THREE.ArrowHelper(direction.clone().normalize(),origin,length,color,head,head*.55);for(const item of [a.line,a.cone]){item.material.depthTest=false;item.material.transparent=true;item.renderOrder=10;}parent.add(a);return a;}
 function textSprite(text,color){const canvas=document.createElement('canvas');canvas.width=128;canvas.height=80;const ctx=canvas.getContext('2d');ctx.fillStyle='rgba(255,255,255,.94)';ctx.fillRect(0,0,128,80);ctx.fillStyle=color;ctx.font='600 52px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,64,43);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const material=new THREE.SpriteMaterial({map:texture,depthTest:false});const sprite=new THREE.Sprite(material);sprite.scale.set(.36,.225,1);sprite.renderOrder=15;return sprite;}
 // Each line crosses the rotor and returns through the stator: flux paths are closed.
 for(const y of [-.46,0,.46]){
  const side=y<0?-1:1;
  const points=[[-1.24,y],[0,y],[1.24,y],[1.38,side*.78],[.78,side*1.28],[0,side*1.34],[-.78,side*1.28],[-1.38,side*.78],[-1.24,y]].map(([x,y])=>new THREE.Vector3(x,y,1.44));
  const curve=new THREE.CatmullRomCurve3(points);line(curve.getPoints(100),field);
  arrow(field,new THREE.Vector3(-.38,y,1.46),new THREE.Vector3(1,0,0),.64,BLUE,.12);
  arrow(field,new THREE.Vector3(.24,side*1.33,1.46),new THREE.Vector3(-1,0,0),.4,BLUE,.09);
 }
 const north=textSprite('N','#2674b4'),south=textSprite('S','#2674b4');north.position.set(-1.45,0,1.47);south.position.set(1.45,0,1.47);field.add(north,south);
 const arc=Array.from({length:51},(_,i)=>{const a=.15+i/50*1.6;return new THREE.Vector3(1.74*Math.cos(a),1.74*Math.sin(a),1.38);});line(arc,field);arrow(field,arc.at(-1),new THREE.Vector3(-Math.sin(1.75),Math.cos(1.75),0),.19,BLUE,.12);
 // Three phase markers sit on fixed stator axes; their brightness follows the supply.
 for(let phase=0;phase<3;phase++){
  const a=phase*2*Math.PI/3,mat=new THREE.MeshBasicMaterial({color:[0xae6540,0x665986,0x34766b][phase],transparent:true,depthTest:false});phaseMaterials.push(mat);
  for(const side of [-1,1]){const marker=new THREE.Mesh(new THREE.TorusGeometry(1.15,.045,8,20,.31),mat);marker.rotation.z=a+(side<0?Math.PI:0)-.155;marker.position.z=1.52;marker.renderOrder=9;root.add(marker);}
 }
 const positiveSymbol=textSprite('•','#b85818'),negativeSymbol=textSprite('×','#b85818');
 const ballGeometry=new THREE.SphereGeometry(.035,10,8),ballMaterial=new THREE.MeshBasicMaterial({color:ORANGE,depthTest:false});
 for(let i=0;i<12;i++){
  const localAngle=i*Math.PI/6;
  const symbol=new THREE.Sprite(positiveSymbol.material);symbol.scale.set(.17,.13,1);symbol.renderOrder=14;currents.add(symbol);currentSymbols.push({symbol,localAngle});
  const a=arrow(currents,new THREE.Vector3(),new THREE.Vector3(0,0,1),.6,ORANGE,.11);bars.push({a,localAngle});
  const ball=new THREE.Mesh(ballGeometry,ballMaterial);ball.renderOrder=11;currents.add(ball);particles.push({ball,localAngle,offset:i/12});
 }
 for(const z of [-1.24,1.24])for(let i=0;i<8;i++){const a=i*Math.PI/4;rings.push({a:arrow(currents,new THREE.Vector3(),new THREE.Vector3(1,0,0),.2,ORANGE,.075),localAngle:a,z});}
 const torqueMat=new THREE.LineBasicMaterial({color:GREEN,depthTest:false});
 line(Array.from({length:51},(_,i)=>{const a=-.7+i/50*1.8;return new THREE.Vector3(.57*Math.cos(a),.57*Math.sin(a),1.65);}),torque,torqueMat);
 arrow(torque,new THREE.Vector3(.57*Math.cos(1.1),.57*Math.sin(1.1),1.65),new THREE.Vector3(-Math.sin(1.1),Math.cos(1.1),0),.16,GREEN,.11);
 const forceArrows=[0,Math.PI].map(angle=>({angle,a:arrow(torque,new THREE.Vector3(),new THREE.Vector3(0,1,0),.25,GREEN,.09)}));
 function render(){
  const sample=inductionSample(state);field.rotation.z=state.fieldAngle;model.setRotorAngle(state.rotorAngle);
  currents.visible=state.step>=1;torque.visible=state.step===2;
  phaseMaterials.forEach((mat,i)=>mat.opacity=.22+.78*Math.abs(sample.phases[i]));
  for(const {a,localAngle}of bars){const theta=localAngle+state.rotorAngle+.055,value=barCurrent(theta,state),sign=value>=0?1:-1;a.position.set(.92*Math.cos(theta),.92*Math.sin(theta),-.36*sign);a.setDirection(new THREE.Vector3(0,0,sign));a.setLength(.72,.13,.07);a.visible=Math.abs(value)>.045;a.line.material.opacity=a.cone.material.opacity=.3+.7*Math.abs(value);}
  for(const {ball,localAngle,offset}of particles){const theta=localAngle+state.rotorAngle+.055,value=barCurrent(theta,state),travel=(state.time*.65+offset)%1;ball.position.set(.92*Math.cos(theta),.92*Math.sin(theta),(travel*2-1)*1.1*Math.sign(value));ball.visible=Math.abs(value)>.045;}
  for(const {symbol,localAngle}of currentSymbols){const theta=localAngle+state.rotorAngle+.11,value=barCurrent(theta,state);symbol.position.set(.89*Math.cos(theta),.89*Math.sin(theta),1.31);symbol.material=value>=0?positiveSymbol.material:negativeSymbol.material;symbol.visible=Math.abs(value)>.045;}
  for(const {a,localAngle,z}of rings){const theta=localAngle+state.rotorAngle,value=Math.sin(theta-state.fieldAngle)*Math.sign(z),sign=Math.sign(value);a.position.set(.86*Math.cos(theta),.86*Math.sin(theta),z);a.setDirection(new THREE.Vector3(-Math.sin(theta)*sign,Math.cos(theta)*sign,0));a.visible=Math.abs(value)>.2;}
  // Tangential force at opposite sides of the rotor adds to the same turning direction.
  for(const {a,angle}of forceArrows){const theta=state.fieldAngle+angle,sign=angle===0?1:-1;a.position.set(.83*Math.cos(theta),.83*Math.sin(theta),1.56);a.setDirection(new THREE.Vector3(-sample.field[1]*sign,sample.field[0]*sign,0));}
  torque.rotation.z=0;
  return sample;
 }
 function reset(){Object.assign(state,createInductionState());return render();}
 root.traverse(object=>{if(object.material)object.material.toneMapped=false;});positiveSymbol.material.toneMapped=false;negativeSymbol.material.toneMapped=false;
 render();
 return {root,state,reset,render,update(dt){advanceInduction(state,dt);return render();},dispose(){const geometries=new Set(),materials=new Set([positiveSymbol.material,negativeSymbol.material]);root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});for(const geometry of geometries)geometry.dispose();for(const material of materials){material.map?.dispose();material.dispose();}}};
}
