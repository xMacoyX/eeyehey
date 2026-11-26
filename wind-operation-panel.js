import * as THREE from 'three';
import {turbineOperation,referencePower,stepYaw} from './wind-operation.js';

// Wind is the only input. Pitch, yaw and generation respond automatically.
export function attachOperationPanel({model,scene,onMode}){
 const $=id=>document.getElementById(id),inputs={speed:8,direction:0,yaw:0};
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let visible=false,lastPitch=null,lastYaw=null,lastText='',displayTime=0;
 const arrows=Array.from({length:3},()=>{const a=new THREE.ArrowHelper(new THREE.Vector3(0,0,-1),new THREE.Vector3(),2.8,0x5e8c9e,.45,.22);for(const m of [a.line.material,a.cone.material]){m.transparent=true;m.opacity=.72;}scene.add(a);a.visible=false;return a;});
 const path=[];for(let v=0;v<25;v+=.2)path.push(`${path.length?'L':'M'}${30+v/30*250},${120-referencePower(v)*50}`);
 path.push('L238.333,20 L238.333,120 L280,120');$('reference-curve').setAttribute('d',path.join(' '));
 function setMode(mode){visible=mode==='operation';$('inspection-controls').hidden=mode!=='inspect';$('operation-controls').hidden=!visible;$('construction-controls').hidden=mode!=='construction';for(const id of ['inspect','operation','construction']){const tab=$(id+'-tab'),selected=id===mode;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}onMode(mode);$('control-body').scrollTop=0;update(0,true);}
 for(const id of ['inspect','operation','construction']){
  $(id+'-tab').onclick=()=>setMode(id);
  $(id+'-tab').onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const modes=['inspect','operation','construction'],mode=e.key==='Home'?'inspect':e.key==='End'?'construction':modes[(modes.indexOf(id)+(e.key==='ArrowRight'?1:2))%3];setMode(mode);$(mode+'-tab').focus();};
 }
 $('wind-speed').oninput=e=>{inputs.speed=Number(e.target.value);update(0,true);};
 $('wind-direction').oninput=e=>{inputs.direction=Number(e.target.value);update(0,true);};
 function update(dt,force=false){
  if(visible){inputs.yaw=reducedMotion.matches?inputs.direction:stepYaw(inputs.yaw,inputs.direction,dt);}
  const operation=turbineOperation(inputs);
  if(visible){
   const previousPitch=lastPitch;
   if(lastPitch===null||reducedMotion.matches)lastPitch=operation.pitch;else lastPitch+=(operation.pitch-lastPitch)*(1-Math.exp(-dt*6));
   if(Math.abs(lastPitch-operation.pitch)<.05)lastPitch=operation.pitch;
   if(previousPitch!==lastPitch)model.setBladePitch(lastPitch);
   if(lastYaw!==inputs.yaw){model.setYawAngle(inputs.yaw);lastYaw=inputs.yaw;}
  }
  const angle=inputs.direction*Math.PI/180,from=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)),across=new THREE.Vector3(from.z,0,-from.x);
  arrows.forEach((a,i)=>{a.visible=visible&&inputs.speed>0;a.position.copy(from).multiplyScalar(7).addScaledVector(across,(i-1)*1.4);a.position.y=22.8;a.setDirection(from.clone().negate());});
  displayTime+=dt;
  if(force||displayTime>=.1){displayTime=0;
   let phase='Making electricity',explanation='The rotor drives the generator. Output rises with wind speed.';
   if(inputs.speed<3){phase='Waiting for wind';explanation='Generation starts at 3 m/s.';}
   else if(inputs.speed>=25){phase='Stopped for strong wind';explanation='Generation stops at 25 m/s; blades feather to reduce load. Lower wind speed to restart.';}
   else if(Math.abs(operation.error)>5){phase='Turning toward the wind';explanation='Yaw turns the nacelle into the wind; output recovers as it aligns.';}
   else if(operation.power>=1.995){phase='At full power';explanation='Blade pitch limits output to 2 MW.';}
   $('power-output').textContent=`${operation.power.toFixed(2)} MW`;
   const text=phase+'|'+explanation;if(text!==lastText){$('operating-phase').textContent=phase;$('operation-explanation').textContent=explanation;lastText=text;}
   $('wind-speed-value').textContent=`${inputs.speed.toFixed(1)} m/s`;$('wind-direction-value').textContent=`${inputs.direction.toFixed(0)}°`;
   const x=30+inputs.speed/30*250,y=120-operation.power*50;$('curve-point').setAttribute('cx',x);$('curve-point').setAttribute('cy',y);$('curve-speed-line').setAttribute('d',`M${x},20V120`);
   $('curve-description').textContent=`Cut-in 3 m/s, cut-out 25 m/s. Current wind ${inputs.speed.toFixed(1)} metres per second; output ${operation.power.toFixed(2)} megawatts. ${phase}.`;
  }
  return {rotorRate:reducedMotion.matches&&visible?0:operation.rpm*Math.PI*2/60*.2,operation};
 }
 update(0,true);
 return {update,showSimulation:()=>setMode('operation'),showInspection:()=>setMode('inspect'),showConstruction:()=>setMode('construction')};
}
