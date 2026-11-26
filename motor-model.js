import * as THREE from 'three';
import {createKit} from './model-kit.js';
export const MOTOR_PARTS=[
 {id:'housing',name:'Frame & cooling fins',color:'#728e92',shell:true,description:'The rigid frame supports the motor and protects its internal parts. Fins increase the surface area available to release heat to the surrounding air.'},
 {id:'stator',name:'Stator laminations',color:'#566370',description:'The stator stays still. Thin insulated sheets of electrical steel guide the magnetic field while reducing circulating currents that would waste energy as heat.'},
 {id:'windings',name:'Three-phase stator windings',color:'#c47c43',description:'Three sets of insulated copper coils carry alternating current. Together they create a rotating magnetic field around the bore of the stator.'},
 {id:'rotor',name:'Rotor laminations',color:'#677581',description:'The rotor turns inside the stator, separated by a small air gap. Its steel laminations guide magnetic flux. The rotor normally turns slightly slower than the rotating field; this difference is called slip.'},
 {id:'cage',name:'Squirrel-cage bars & end rings',color:'#bac4cb',description:'Conductive bars are joined by rings at both ends. The rotating stator field induces current in this closed cage. The interaction produces torque that turns the rotor.'},
 {id:'shaft',name:'Shaft & key',color:'#9eafb8',description:'The shaft carries the rotor and delivers mechanical power to a load, such as a pump or fan. A key helps lock the driven coupling to the shaft.'},
 {id:'bearings',name:'Rolling-element bearings',color:'#c4ced3',description:'Bearings support the shaft and allow it to rotate with low friction. Each bearing sits in an end shield, keeping the rotor centered inside the stator.'},
 {id:'front',name:'Drive-end shield',color:'#809b9e',shell:true,description:'The drive-end shield closes the front of the motor and supports the front bearing. The output shaft passes through its center.'},
 {id:'rear',name:'Non-drive-end shield',color:'#809b9e',shell:true,description:'The rear end shield supports the second bearing. The shaft continues through it to drive the external cooling fan.'},
 {id:'fan',name:'Shaft-mounted cooling fan',color:'#596a73',description:'This fan rotates with the shaft and moves air over the outside of the finned housing. It does not blow through the motor interior in this enclosed design.'},
 {id:'fanCover',name:'Ventilated fan guard',color:'#7d959a',shell:true,description:'The guard keeps objects away from the rotating fan while letting cooling air enter through its openings.'},
 {id:'terminal',name:'Terminal box & connections',color:'#c59d61',description:'The terminal box holds the winding connections and protective-earth connection. Six winding terminals allow connections for the rated supply.'},
 {id:'lid',name:'Terminal-box lid',color:'#829c9d',shell:true,description:'The removable lid covers the motor terminals. In a real motor this enclosure must be isolated from its electrical supply before opening.'}
];
export function createMotor(){
 const k=createKit(MOTOR_PARTS),rotating=[];
 const axial=[Math.PI/2,0,0];
 function sleeve(g,outer,inner,length,z,mat){
  const shape=new THREE.Shape();shape.absarc(0,0,outer,0,Math.PI*2,false);
  const hole=new THREE.Path();hole.absarc(0,0,inner,0,Math.PI*2,true);shape.holes.push(hole);
  return k.mesh(g,new THREE.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,curveSegments:48}),mat,[0,0,z-length/2]);
 }
 const shell=k.part('housing',[0,2.7,0],[1.35,.3,0]);sleeve(shell,1.47,1.33,2.9,0,0x68888c);
 for(let i=0;i<28;i++){const a=i/28*Math.PI*2;if(Math.sin(a)<-.7)continue;const fin=k.box(shell,.045,.24,2.72,0x728f92,[1.55*Math.cos(a),1.55*Math.sin(a),0],.008);fin.rotation.z=a-Math.PI/2;}
 for(const x of [-1.06,1.06])for(const z of [-.98,.98]){k.box(shell,.4,.55,.48,0x607d82,[x,-1.4,z]);k.box(shell,.68,.15,.64,0x728f92,[x,-1.72,z]);for(const dx of [-.21,.21])k.cyl(shell,.055,.035,'dark',[x+dx,-1.63,z]);}
 const core=k.part('stator',[-2.4,0,0],[-1.2,.6,0]);sleeve(core,1.31,.97,2.42,0,'core');
 for(let i=0;i<34;i++)sleeve(core,1.316,1.29,.018,-1.18+i*.071,'steel');
 const winding=k.part('windings',[-2.4,0,0],[0,1.08,1.25]);
 for(let i=0;i<18;i++){
  const a=i/18*Math.PI*2,b=a+.23,point=(angle,r,z)=>[r*Math.cos(angle),r*Math.sin(angle),z];
  for(let layer=0;layer<3;layer++){
   const r=1.015+layer*.063;
   k.line(winding,[point(a,r,-1.18),point(a,r,1.18),point((a+b)/2,r+.075,1.4),point(b,r,1.18),point(b,r,-1.18),point((a+b)/2,r+.075,-1.4),point(a,r,-1.18)],.024,layer===1?0xd39152:'copper');
  }
 }
 const rotor=k.part('rotor',[0,0,3.1],[.65,.3,.15]);k.cyl(rotor,.865,2.22,'core',[0,0,0],axial);rotating.push(rotor);
 for(let i=0;i<24;i++)sleeve(rotor,.87,.83,.016,-1.06+i*.092,'steel');
 const cage=k.part('cage',[0,0,3.1],[.76,.36,1.14]);rotating.push(cage);
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2;k.line(cage,[[.855*Math.cos(a),.855*Math.sin(a),-1.12],[.855*Math.cos(a+.055),.855*Math.sin(a+.055),0],[.855*Math.cos(a+.11),.855*Math.sin(a+.11),1.12]],.036,0xb5c2c9);}
 for(const z of [-1.14,1.14])sleeve(cage,.9,.69,.13,z,0xb5c2c9);
 const shaft=k.part('shaft',[0,0,3.1],[0,0,2.6]);rotating.push(shaft);k.cyl(shaft,.245,5.7,'steel',[0,0,.22],axial);k.box(shaft,.105,.065,.72,'steel',[0,.252,2.52],.005);
 const bearings=k.part('bearings',[0,0,4.85],[.43,.16,1.57]);
 for(const side of [-1,1]){
  const g=side===1?bearings:k.part('bearings',[0,0,-1.9],[.4,0,-1.56]);if(side===1)g.position.z=0;
  const z=side*1.57;sleeve(g,.49,.385,.24,z,'steel');sleeve(g,.3,.245,.24,z,'steel');
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;k.mesh(g,new THREE.SphereGeometry(.068,12,8),0xcbd3d7,[.34*Math.cos(a),.34*Math.sin(a),z]);}
 }
 const front=k.part('front',[0,0,4.85],[.8,.4,1.52]),rear=k.part('rear',[0,0,-1.9],[1,.2,-1.52]);
 for(const [g,z]of [[front,1.5],[rear,-1.5]]){
  sleeve(g,1.46,.5,.2,z,0x7c979a);sleeve(g,.57,.49,.32,z,'paint');
  for(let i=0;i<6;i++){const a=i*Math.PI/3;k.cyl(g,.065,.07,'steel',[1.31*Math.cos(a),1.31*Math.sin(a),z+Math.sign(z)*.14],axial,.065,6);}
 }
 const fan=k.part('fan',[0,0,-3.25],[.9,0,-2.04]);rotating.push(fan);sleeve(fan,.42,.246,.25,-2.04,'polymer');
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2;const blade=k.box(fan,.14,.79,.18,'polymer',[.77*Math.cos(a),.77*Math.sin(a),-2.04],.012);blade.rotation.z=a-Math.PI/2;blade.rotation.y=.28;}
 const guard=k.part('fanCover',[0,0,-4.6],[1,.4,-2.48]);sleeve(guard,1.49,1.43,.96,-2.06,0x789296);
 for(const r of [.3,.53,.76,.99,1.22,1.43])k.ring(guard,r,.026,0x789296,[0,0,-2.56],[0,0,0]);
 for(let i=0;i<12;i++){const a=i*Math.PI/6;k.beam(guard,[.23*Math.cos(a),.23*Math.sin(a),-2.56],[1.44*Math.cos(a),1.44*Math.sin(a),-2.56],.034,0x789296);}
 const terminal=k.part('terminal',[0,2.7,0],[0,1.96,0]);
 k.box(terminal,1.12,.14,.94,'paint',[0,1.58,0]);for(const x of [-.56,.56])k.box(terminal,.08,.46,1.02,'paint',[x,1.84,0]);for(const z of [-.47,.47])k.box(terminal,1.1,.46,.08,'paint',[0,1.84,z]);
 k.box(terminal,.9,.07,.71,'ceramic',[0,1.72,0]);
 for(const x of [-.28,0,.28])for(const z of [-.21,.21])k.terminal(terminal,[x,1.82,z],.035);
 for(const x of [-.28,0,.28])k.box(terminal,.08,.018,.42,'brass',[x,1.845,0],.004);
 k.terminal(terminal,[.43,1.8,.31],.026);k.cyl(terminal,.12,.24,'rubber',[.66,1.78,0],[0,0,Math.PI/2]);
 for(let i=0;i<3;i++)for(const sign of [-1,1]){const a=(4+i)*Math.PI/9,start=[1.078*Math.cos(a),1.078*Math.sin(a),sign*1.18],end=[(i-1)*.28,1.82,sign*.21];k.cable(winding,[start,[start[0],1.22,sign*.72],[end[0],1.55,sign*.21],end],.026,'rubber',winding,terminal);}
 const lid=k.part('lid',[0,3.75,0],[0,2.12,0]);k.box(lid,1.22,.1,1.12,'paint',[0,2.12,0]);for(const x of [-.48,.48])for(const z of [-.42,.42])k.bolt(lid,x,2.19,z);
 const model=k.finish();model.setRotorAngle=angle=>{for(const group of rotating)group.rotation.z=angle;};return model;
}
