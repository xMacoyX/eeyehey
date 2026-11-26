import * as THREE from 'three';
import { createTransformer, PARTS as TRANSFORMER_PARTS } from './model.js';
import { createKit,geometry,SUBSTATION_PEDESTAL_RISE } from './model-kit.js';
import {createDisconnect,SWITCH_PARTS} from './disconnect.js';
export {createDisconnect} from './disconnect.js';
import {createBreaker,BREAKER_PARTS} from './breaker.js';
export {createBreaker} from './breaker.js';

const p=(id,name,color,material,description,shell=false)=>({id,name,color,material,description,shell});
const CT_PARTS=[
 p('base','Base & terminal box','#7e9694','Steel · Terminal blocks','The grounded base carries the support insulator and the secondary terminals used by metering and protection circuits.'),
 p('terminalcover','Secondary terminal cover','#8c9d9f','Painted steel','A weather cover encloses the secondary terminals and cable entries at the grounded base.',true),
 p('insulator','Insulating column','#c2b69f','Porcelain','The column supports the live head and insulates it from the grounded base. Secondary leads descend through the column.',true),
 p('head','Head enclosure','#8c9d9f','Aluminum alloy','This top-core design places the sensing cores and primary conductor in an enclosure above the insulator.',true),
 p('primary','Primary conductor','#ba7441','Copper','The primary bar passes through the core windows and carries the phase current. The CT is connected in series with the circuit.'),
 p('cores','Sensing cores','#535f70','Laminated electrical steel','Toroidal cores surround the primary bar and guide the alternating magnetic flux. Separate cores can serve metering and protection.'),
 p('secondary','Secondary windings','#d39b5f','Insulated copper','Wound around the sensing cores, the secondary coils provide a scaled current to instruments and relays. Their leads run to the base terminals.')
];
const VT_PARTS=[
 p('base','Base & secondary box','#7d9794','Steel · Terminal blocks','The base supports the assembly and provides the low-voltage terminal connections for metering and protection.'),
 p('tank','Oil tank halves','#8b9d9c','Painted steel','The lower tank houses the core and coils in insulating oil. It is split here to expose the active assembly.',true),
 p('core','Magnetic core','#556274','Laminated electrical steel','The magnetic circuit couples the primary and secondary windings in this inductive voltage transformer.'),
 p('windings','Primary & secondary coils','#bd7540','Insulated copper','A many-turn primary and fewer-turn secondary reduce the system voltage to a proportional measuring signal.'),
 p('insulator','HV insulating column','#c2b69f','Porcelain','The tall bushing insulates the high-voltage lead from the grounded tank.',true),
 p('terminal','Primary terminal & lead','#91a1aa','Copper · Aluminum','The top terminal connects to a phase conductor. This single-phase VT measures phase-to-ground voltage, in parallel with the circuit.')
];
const ARRESTER_PARTS=[
 p('base','Base & earth connection','#81928e','Galvanized steel · Copper','The base anchors the arrester. Its earth terminal provides a path to the substation grounding system.'),
 p('housing','Polymer housing','#97a5a8','Silicone rubber','Weather sheds increase the surface leakage path and protect the internal metal-oxide stack.',true),
 p('blocks','Metal-oxide blocks','#786674','Zinc-oxide ceramic','Nonlinear metal-oxide varistor blocks conduct strongly during an overvoltage, limiting the voltage across protected equipment.'),
 p('cage','Support cage','#c3b38c','Glass-fiber rods','An insulating support cage holds the block stack mechanically together.'),
 p('spring','Compression spring','#acb6bc','Stainless steel','Spring pressure maintains electrical contact through the metal-oxide block stack.'),
 p('terminal','Line terminal & grading ring','#82949e','Aluminum alloy','The upper terminal connects to the phase conductor; a grading ring helps control the electric field around the top of the arrester.')
];
export const EQUIPMENT=[
 {id:'transformer',name:'Power transformer',short:'Transformer',tag:'TX',subtype:'Three-phase · Oil-filled',color:'#829796',count:'1 unit',description:'Transfers power between voltage levels through electromagnetic induction. Inspect the tank, magnetic circuit, windings and cooling system.',parts:TRANSFORMER_PARTS,create:createTransformer},
 {id:'breaker',name:'Power circuit breaker',short:'Circuit breaker',tag:'CB',subtype:'Three-phase · SF₆ live-tank breaker',color:'#91a4ac',count:'3 poles',description:'A spring-operated live-tank circuit breaker. Open or close its three poles from the control box; show the mechanism to follow the springs, shaft, insulating rods and contacts.',parts:BREAKER_PARTS,create:createBreaker},
 {id:'ct',name:'Current transformer',short:'Current transformer',tag:'CT',subtype:'Top-core · Instrument transformer',color:'#bd9b73',count:'3 units',description:'Measures phase current using a primary bar and toroidal sensing cores. Each phase has a separate unit.',parts:CT_PARTS,create:createCT},
 {id:'vt',name:'Voltage transformer',short:'Voltage transformer',tag:'VT',subtype:'Inductive · Phase-to-ground',color:'#a38a71',count:'3 units',description:'Supplies a reduced voltage to metering and protection circuits. These inductive units connect between each phase and ground.',parts:VT_PARTS,create:createVT},
 {id:'disconnect',name:'Disconnect switch',short:'Disconnect switch',tag:'DS',subtype:'Three-phase · Center-break',color:'#8397a2',count:'3 poles',description:'A motor-operated center-break disconnector. Use the control box to open or close all three poles, or inspect the enclosure and mechanism in exploded view.',parts:SWITCH_PARTS,create:createDisconnect},
 {id:'arrester',name:'Lightning arrester',short:'Lightning arrester',tag:'LA',subtype:'Gapless · Metal-oxide surge arrester',color:'#938894',count:'3 units',description:'Limits lightning and switching overvoltages by diverting surge current toward ground. One unit protects each phase near the transformer.',parts:ARRESTER_PARTS,create:createArrester}
];
export const equipmentById=new Map(EQUIPMENT.map(e=>[e.id,e]));

export function createCT(){
 const k=createKit(CT_PARTS,{pedestalRise:SUBSTATION_PEDESTAL_RISE}),{part,mesh,box,cyl,ring,line,insulator,stand}=k;
 const base=part('base',[0,0,0],[.35,1,0]);stand(base,0,0,.6);box(base,.9,.48,.9,'paint',[0,1.05,0]);box(base,.68,.35,.2,'dark',[0,1.04,.51]);for(const x of [-.27,-.09,.09,.27])cyl(base,.042,.12,'brass',[x,1.05,.62],[Math.PI/2,0,0]);
 const cover=part('terminalcover',[0,.15,1.3],[0,1.05,.79]);box(cover,.8,.46,.035,'paint',[0,1.05,.79]);for(const x of [-.4,.4])box(cover,.035,.46,.36,'paint',[x,1.05,.61]);for(const y of [.82,1.28])box(cover,.8,.035,.36,'paint',[0,y,.61]);for(const x of [-.33,.33])for(const y of [.88,1.22])cyl(cover,.027,.035,'steel',[x,y,.815],[Math.PI/2,0,0],.027,6);
 const ins=part('insulator',[-1.4,.6,0],[-.3,2.6,0]);insulator(ins,{bottom:1.34,height:2.77,radius:.44,sheds:18});
 for(const sign of [-1,1]){const head=part('head',[sign*1.65,1.6,0],[sign*.63,4.77,0]);const m=mesh(head,new THREE.CylinderGeometry(.72,.72,1.32,40,1,true,sign===1?0:Math.PI,Math.PI),'steel',[0,4.77,0],[Math.PI/2,0,0]);for(const z of [-.67,.67]){const cap=mesh(head,new THREE.CircleGeometry(.72,40,sign===1?0:Math.PI,Math.PI),'steel',[0,4.77,z],[0,0,-Math.PI/2]);}}
 const feedthroughs=part('head',[0,1.6,-1.5]);for(const z of [-.84,.84]){cyl(feedthroughs,.205,.38,'polymer',[0,4.77,z],[Math.PI/2,0,0]);ring(feedthroughs,.21,.035,'polymer',[0,4.77,z],[0,0,0]);}
 const primary=part('primary',[0,2.7,.8],[0,4.77,.88]);cyl(primary,.115,2.2,'copper',[0,4.77,0],[Math.PI/2,0,0]);for(const z of [-1.1,1.1]){box(primary,.45,.11,.36,'steel',[0,4.77,z]);k.terminal(primary,[0,4.83,z],.06);}
 const cores=part('cores',[0,1.15,-1.5],[.47,4.77,0]);const sec=part('secondary',[1.35,1.2,.15],[.55,4.8,0]);
 for(const z of [-.3,.3]){ring(cores,.4,.13,'core',[0,4.77,z],[0,0,0]);class ToroidCoil extends THREE.Curve{getPoint(t,out=new THREE.Vector3()){const a=t*Math.PI*2,turn=a*42;return out.set((.4+.148*Math.cos(turn))*Math.cos(a),(.4+.148*Math.cos(turn))*Math.sin(a),.148*Math.sin(turn));}}mesh(sec,geometry('ct-coil',()=>new THREE.TubeGeometry(new ToroidCoil(),42*24,.017,6,false)),'copper',[0,4.77,z]);}
 for(let i=0;i<4;i++){const z=i<2?-.3:.3,a=i%2?.04:0,t=a*42,x=(.4+.148*Math.cos(t))*Math.cos(a),y=4.77+(.4+.148*Math.cos(t))*Math.sin(a),cz=z+.148*Math.sin(t),tx=-.27+i*.18;k.cable(sec,[[x,y,cz],[.3,4.52,cz],[.045,4.3,.035],[tx*.18,4.08,.035],[tx*.18,3.85,.035],[tx*.18,1.56,.035],[tx*.18,1.3,.035],[tx,1.12,.4],[tx,1.05,.68]],.017,'brass',sec,base);k.terminal(base,[tx,1.05,.68],.028,[0,0,1]);}
 return k.finish();
}
export function createVT(){
 const k=createKit(VT_PARTS,{pedestalRise:SUBSTATION_PEDESTAL_RISE}),{part,box,cyl,ring,line,insulator,helix,casing,stand,flange}=k;
 const base=part('base',[0,0,0],[.4,.65,.5]);stand(base,0,0,.28);box(base,.72,.39,.35,'paint',[0,.62,.74]);for(const x of [-.23,0,.23])box(base,.09,.1,.06,'brass',[x,.65,.94]);
 for(const sign of [-1,1]){const tank=part('tank',[sign*1.6,0,0],[sign*.65,1.31,.4]);casing(tank,.78,1.34,'paint',[0,1.23,0],sign);}
 const shell=part('tank',[0,1.4,-.65],[0,1.95,0]);cyl(shell,.81,.1,'steel',[0,1.95,0]);
 const core=part('core',[0,.28,-.45],[-.4,1.14,0]);for(let i=0;i<15;i++){const z=(i-7)*.024;for(const y of [.73,1.69])box(core,1.1,.17,.018,'core',[0,y,z],0);for(const x of [-.46,0,.46])box(core,.17,.96,.018,'core',[x,1.2,z],0);}
 const winding=part('windings',[.8,.65,.9],[.38,1.22,0]);for(const [r,turns,mat]of [[.215,16,'brass'],[.34,31,'copper']]){helix(winding,{r,height:.78,turns,wire:.014,pos:[0,1.21,0],mat});ring(winding,r,.025,mat,[0,.79,0]);ring(winding,r,.025,mat,[0,1.62,0]);}
 const ins=part('insulator',[-.75,2.4,0],[0,3.3,0]);insulator(ins,{bottom:2.05,height:2.5,radius:.4,sheds:17});
 const terminal=part('terminal',[.45,3.5,0],[0,4.85,0]);k.cable(terminal,[[.34,1.62,0],[.25,2,0],[0,4.79,0]],.036,'copper',winding,terminal);flange(terminal,.31,4.62);cyl(terminal,.11,.22,'copper',[0,4.79,0]);box(terminal,.36,.1,.36,'steel',[0,4.95,0]);k.terminal(terminal,[0,5,0],.06);for(const sign of [-1,1]){k.cable(winding,[[sign*.215,.79,0],[sign*.4,.76,.4],[sign*.23,.65,.97]],.018,'brass',winding,base);k.terminal(base,[sign*.23,.65,.97],.03,[0,0,1]);}
 return k.finish();
}
export function createArrester(){
 const k=createKit(ARRESTER_PARTS,{pedestalRise:SUBSTATION_PEDESTAL_RISE}),{part,box,cyl,ring,line,insulator,helix,stand,flange}=k;
 const base=part('base',[0,0,0],[.32,.63,.2]);stand(base,0,0,.44);cyl(base,.34,.17,'steel',[0,.81,0]);line(base,[[.23,.82,0],[.47,.77,0],[.47,.17,0],[.8,.17,.2]],.035,'copper');k.terminal(base,[.23,.82,0],.055);k.terminal(base,[.8,.17,.2],.055);
 const housing=part('housing',[-1.4,.8,0],[-.25,2.8,0]);insulator(housing,{bottom:.94,height:3.17,radius:.38,sheds:23,mat:'polymer'});
 const blocks=part('blocks',[0,.9,.9],[.2,2.6,0]);for(let i=0;i<22;i++){cyl(blocks,.183,.118,'mov',[0,1.02+i*.129,0]);cyl(blocks,.185,.012,'steel',[0,1.079+i*.129,0]);}
 const cage=part('cage',[1.22,.6,0],[.27,2.5,0]);for(let a=0;a<4;a++){const t=a*Math.PI/2;line(cage,[[.237*Math.cos(t),1,.237*Math.sin(t)],[.237*Math.cos(t),3.93,.237*Math.sin(t)]],.027,'brass');}for(const y of [1,3.9])ring(cage,.24,.031,'white',[0,y,0]);
 const spring=part('spring',[0,2.05,0],[0,4.11,0]);helix(spring,{r:.15,height:.25,turns:5,wire:.02,pos:[0,4,0],mat:'steel'});cyl(spring,.23,.06,'steel',[0,4.17,0]);
 const terminal=part('terminal',[0,3.1,0],[.5,4.43,0]);flange(terminal,.3,4.25);cyl(terminal,.1,.2,'copper',[0,4.4,0]);box(terminal,.39,.09,.32,'steel',[0,4.54,0]);k.terminal(terminal,[0,4.59,0],.055);k.cable(base,[[0,.81,0],[.13,.88,0],[0,.961,0]],.03,'copper',base,blocks);k.cable(spring,[[0,3.788,0],[.12,3.82,0],[.15,3.875,0]],.025,'copper',blocks,spring);k.cable(terminal,[[0,4.2,0],[.12,4.23,0],[0,4.25,0]],.03,'copper',spring,terminal);ring(terminal,.59,.048,'steel',[0,4.26,0]);for(const x of [-.43,.43])line(terminal,[[0,4.24,0],[x,4.16,0],[x*1.25,4.26,0]],.024,'steel');
 return k.finish();
}
