import * as THREE from 'three';
import {createDetailer,gearGeometry,TAU,deg} from './wind-detail.js';

// Yaw system, hydraulic power unit, pitch bearings and pitch actuators.
const HALF=Math.PI/2;
export const YAW_TEETH={ring:96,pinion:10};

// Toothed slewing ring on the tower head and four geared yaw drives in the nacelle.
export function addYawSystem({k,part,Y}){
 const d=createDetailer(k),ringPitch=1.5,pinionPitch=ringPitch*YAW_TEETH.pinion/YAW_TEETH.ring,centre=ringPitch+pinionPitch,pinions=[];
 const flat=(geo,y)=>{geo.rotateX(-HALF);geo.translate(0,y,0);return geo;};
 const yaw=part('yaw',[0,.7,0]);
 d.batch(yaw)
  .add(flat(gearGeometry(YAW_TEETH.ring,ringPitch,.22,{bore:1.10}),18.76),'steel')
  .arc(1.40,1.10,.18,'steel',[0,18.96,0],{rot:[-HALF,0,0]})
  .torus(1.40,.014,'rubber',[0,18.872,0],[HALF,0,0],{n:64})
  .bolts(48,1.25,'steel',[0,19.065,0],{axis:'y',r:.028,h:.035})
  .flush('yaw-ring');
 const motors=part('yawMotors',[3.7,.8,-1]),body=0x638c87;
 for(let i=0;i<4;i++){
  // Drives sit at 45° between the bedplate rails; ψ is measured in the ring's own plane.
  const psi=deg(45)+i*HALF,x=centre*Math.cos(psi),z=-centre*Math.sin(psi);
  const unit=new THREE.Group();unit.userData.partId='yawMotors';unit.position.set(x,0,z);unit.rotation.y=Math.atan2(z,-x);motors.add(unit);
  const b=d.batch(unit);
  // Output bearing housing through the bedplate and bolted mounting flange.
  b.cyl(.07,.12,'steel',[0,18.88,0]).cyl(.15,.36,'steel',[0,19.08,0]).cyl(.27,.07,'steel',[0,Y+.095,0]).bolts(8,.225,'steel',[0,Y+.14,0],{axis:'y'});
  // Two planetary reduction stages, holding brake, motor, fan cowl and terminal box.
  b.cyl(.22,.22,body,[0,Y+.24,0]).cyl(.235,.03,'steel',[0,Y+.36,0]).bolts(12,.212,'steel',[0,Y+.385,0],{axis:'y',r:.014,h:.02});
  b.cyl(.19,.16,body,[0,Y+.455,0]).cyl(.21,.035,'steel',[0,Y+.5475,0]).cyl(.165,.10,'dark',[0,Y+.615,0]);
  b.cyl(.15,.28,body,[0,Y+.805,0]);
  for(let j=0;j<16;j++){const a=j*TAU/16;b.box(.03,.26,.012,body,[.16*Math.cos(a),Y+.805,.16*Math.sin(a)],[0,-a,0]);}
  b.cyl(.168,.09,'dark',[0,Y+.99,0]).cyl(.12,.012,'steel',[0,Y+1.038,0]);
  b.box(.12,.13,.17,'dark',[.20,Y+.80,0]).xcyl(.028,.05,'brass',[.20,Y+.70,0],{n:6}).cyl(.02,.03,'brass',[.225,Y+.22,0],[0,0,-HALF],{n:6});
  b.flush('yaw-drive');
  // Pinion meshes with the ring: a gap faces the ring centre where a ring tooth sits.
  const pinion=new THREE.Group();pinion.userData.partId='yawMotors';pinion.position.set(x,0,z);motors.add(pinion);
  d.batch(pinion).add(flat(gearGeometry(YAW_TEETH.pinion,pinionPitch,.20,{phase:psi+Math.PI-Math.PI/YAW_TEETH.pinion}),18.76),'steel').flush('yaw-pinion');
  pinions.push(pinion);
 }
 // Each pinion rolls around the fixed ring as the nacelle turns.
 const setYaw=radians=>{for(const p of pinions)p.rotation.y=radians*YAW_TEETH.ring/YAW_TEETH.pinion;};
 return {setYaw};
}

// Hydraulic power unit for blade pitch and the brakes, on the left of the nacelle.
export function addHydraulicUnit({k,part,Y}){
 const d=createDetailer(k),g=part('hydraulics',[-4.3,.5,2]),b=d.batch(g),red=0xa24f44,x0=-1.2;
 // Reservoir on feet with a bolted lid, level gauge and drain.
 b.box(.75,.56,.84,'paint',[x0,Y+.47,1.88]).box(.80,.03,.89,'steel',[x0,Y+.765,1.88]);
 for(const sx of [-1,1])for(const sz of [-1,1])b.box(.09,.08,.09,'steel',[x0+sx*.31,Y+.15,1.88+sz*.35]);
 for(let i=0;i<5;i++)for(const sx of [-1,1])b.cyl(.016,.018,'steel',[x0+sx*.37,Y+.79,1.52+i*.18],[0,0,0],{n:6});
 b.box(.02,.30,.07,'dark',[x0+.385,Y+.50,2.08]).box(.024,.24,.035,'white',[x0+.39,Y+.50,2.08]).xcyl(.025,.04,'brass',[x0+.39,Y+.24,1.70],{n:6});
 // Vertical motor-pump group on the lid.
 b.cyl(.125,.13,'steel',[-1.05,Y+.845,2.06]).cyl(.14,.38,'dark',[-1.05,Y+1.10,2.06]).cyl(.148,.08,'steel',[-1.05,Y+1.33,2.06]);
 for(let i=0;i<14;i++){const a=i*TAU/14;b.box(.03,.34,.012,'dark',[-1.05+.148*Math.cos(a),Y+1.10,2.06+.148*Math.sin(a)],[0,-a,0]);}
 b.box(.10,.12,.14,'steel',[-.90,Y+1.10,2.06]);
 // Valve manifold carrying the pitch electrovalve, with cartridge valves and a gauge.
 b.box(.46,.24,.50,'steel',[-1.15,Y+1.21,1.50]);
 for(const z of [1.60,1.70])b.box(.08,.31,.06,'steel',[-1.15,Y+.935,z]);
 for(const z of [1.36,1.50,1.64])b.xcyl(.035,.07,'brass',[-.89,Y+1.16,z],{n:6});
 b.xcyl(.022,.10,'steel',[-.87,Y+1.26,1.30]).xcyl(.075,.035,'dark',[-.80,Y+1.26,1.30]).xcyl(.064,.006,'white',[-.781,Y+1.26,1.30]).box(.006,.05,.008,'dark',[-.777,Y+1.275,1.30],[.6,0,0]);
 // Two bladder accumulators clamped to the reservoir.
 for(const z of [1.66,2.12]){
  b.cyl(.12,.44,red,[-1.72,Y+.74,z]).sphere(.12,red,[-1.72,Y+.96,z],[1,.8,1]).sphere(.12,red,[-1.72,Y+.52,z],[1,.8,1]);
  b.cyl(.03,.06,'steel',[-1.72,Y+1.08,z]).cyl(.035,.07,'steel',[-1.72,Y+.40,z]);
  for(const y of [Y+.60,Y+.88])b.torus(.124,.012,'steel',[-1.72,y,z],[HALF,0,0],{n:24}).box(.10,.04,.06,'steel',[-1.625,y,z]);
 }
 // Return filter and filler/breather on the lid.
 b.cyl(.06,.17,'steel',[-1.42,Y+.865,1.66]).cyl(.068,.04,'dark',[-1.42,Y+.965,1.66]).cyl(.045,.09,'dark',[-.95,Y+.825,1.66]).cyl(.055,.02,'brass',[-.95,Y+.88,1.66]);
 b.flush('hydraulic-power-unit');
 k.line(g,[[-1.05,Y+.86,1.94],[-1.07,Y+.98,1.84],[-1.12,Y+1.10,1.76]],.02,'steel');
 k.line(g,[[-1.72,Y+.37,2.12],[-1.72,Y+.33,1.90],[-1.72,Y+.37,1.66]],.018,'steel');
 k.line(g,[[-1.72,Y+1.10,1.66],[-1.70,Y+1.22,1.60],[-1.55,Y+1.24,1.52],[-1.38,Y+1.22,1.50]],.018,'steel');
 return g;
}

// Slewing pitch bearing at one blade root, built in a frame whose +Y is the blade axis.
export function addPitchBearing({k,frame}){
 createDetailer(k).batch(frame)
  .cyl(.33,.20,'steel',[0,.68,0],[0,0,0],{n:40}).cyl(.27,.13,'dark',[0,.835,0],[0,0,0],{n:40})
  .torus(.272,.012,'rubber',[0,.78,0],[HALF,0,0],{n:40})
  .bolts(24,.30,'steel',[0,.79,0],{axis:'y',r:.018,h:.022}).bolts(18,.235,'steel',[0,.905,0],{axis:'y',r:.016,h:.02})
  .flush('pitch-bearing');
}

// One hydraulic pitch actuator, in the same blade-axis frame.
export function addPitchActuator({k,frame}){
 const b=createDetailer(k).batch(frame),gold=0xd0a24a,x=.2,z=.30;
 // Rear clevis, barrel with tie rods, gland, rod and rod-end eye.
 b.box(.18,.04,.18,'steel',[x,.07,z]);
 for(const s of [-1,1])b.box(.02,.10,.10,'steel',[x+s*.06,.13,z]);
 b.xcyl(.022,.17,'steel',[x,.14,z]);
 b.cyl(.10,.045,'steel',[x,.185,z],[0,0,0],{n:6}).cyl(.085,.36,gold,[x,.385,z]).cyl(.10,.05,'steel',[x,.585,z],[0,0,0],{n:6});
 for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])b.cyl(.011,.42,'steel',[x+dx*.07,.385,z+dz*.07],[0,0,0],{n:8});
 b.cyl(.04,.27,'steel',[x,.74,z]).xcyl(.055,.07,'steel',[x,.88,z]).xcyl(.02,.13,'steel',[x,.88,z]);
 // Crank plate bolted to the blade-bearing ring.
 b.cyl(.11,.04,'steel',[0,.845,0]).bolts(6,.075,'steel',[0,.875,0],{axis:'y',r:.014,h:.02});
 k.beam(frame,[x,.845,z],[0,.845,0],.075,'steel');
 // Position sensor, hose ports and a piston accumulator for emergency feathering.
 b.cyl(.014,.38,'dark',[x+.11,.385,z]).box(.04,.05,.04,'dark',[x+.11,.60,z]);
 for(const y of [.24,.53])b.xcyl(.02,.05,'brass',[x-.105,y,z],{n:6});
 b.cyl(.065,.26,0xa24f44,[-.2,.40,.28]).sphere(.065,0xa24f44,[-.2,.53,.28],[1,.7,1]).sphere(.065,0xa24f44,[-.2,.27,.28],[1,.7,1]).cyl(.02,.05,'steel',[-.2,.60,.28]);
 for(const y of [.33,.47])b.torus(.068,.01,'steel',[-.2,y,.28],[HALF,0,0],{n:20});
 b.flush('pitch-actuator');
 k.line(frame,[[x-.13,.24,z],[x-.24,.16,z-.02],[-.2,.2,.28]],.014,'rubber');
 k.line(frame,[[x-.13,.53,z],[x-.3,.50,z-.12],[-.05,.12,.12]],.014,'rubber');
}
