import * as THREE from 'three';
import {createDetailer,bladeRowGeometry,gearGeometry,TAU,deg} from './detail-kit.js';
import {VALVE_LAYOUT} from './turbine-systems.js';

// Steam admission and the turbine shaft line. The turbine is a single-flow machine:
// steam enters at the front (thrust-bearing) end, expands through seven stages in one
// direction and leaves through one exhaust hood at the generator end.
// Dimensions, blade counts and blade heights are illustrative.
const TIPS=[.66,.69,.74,.81,.91,1.05,1.24],COUNTS=[60,60,56,52,46,40,34],CHORDS=[.10,.10,.10,.11,.12,.13,.15];
export const TURBINE_STAGES=TIPS.map((tip,i)=>({stage:i+1,nozzleX:-5.5+i*.4,bladeX:-5.31+i*.4,root:.5,tip,blades:COUNTS[i],chord:CHORDS[i]}));
export const TURBINE_FLOW={inletX:-5.79,exhaustX:-2.21,direction:1};
// Casing bore and outer wall, as [x, radius]: a steam belt at the inlet, then a cone that follows the blade tips.
const BORE=[[-6.02,.92],[-5.58,.92],[-5.52,.74],[-5.31,.73],[-4.91,.76],[-4.51,.81],[-4.11,.88],[-3.71,.98],[-3.31,1.12],[-2.91,1.31],[-2.80,1.36]];
const WALL=[[-6.02,1.08],[-5.56,1.08],[-5.46,.90],[-5.31,.89],[-4.91,.91],[-4.51,.95],[-4.11,1.01],[-3.71,1.10],[-3.31,1.24],[-2.91,1.43],[-2.80,1.48]];
const HALF=Math.PI/2;
const at=(table,x)=>{for(let i=1;i<table.length;i++)if(x<=table[i][0]){const [x0,r0]=table[i-1],[x1,r1]=table[i];return r0+(r1-r0)*(x-x0)/(x1-x0);}return table.at(-1)[1];};
const swap=profile=>profile.map(([x,r])=>[r,x]);

export function buildTurbineTrain({k,part,rotor,stems}){
 const d=createDetailer(k),axial=g=>d.batch(g,{axis:'x'});

 // ── Horizontally split casing ──
 const upper=part('upper-casing',[0,3.4,0],[-4.4,1.3,0]),lower=part('lower-casing',[0,-.8,1.5],[-4.4,-.8,1.2]);
 for(const [g,top] of [[upper,true],[lower,false]]){
  const s=top?1:-1,a=axial(g),b=d.batch(g);
  a.lathe(swap([...WALL,[-2.80,1.62],[-2.72,1.62],[-2.72,1.37],...[...BORE].reverse().slice(1),[-6.02,.44],[-6.12,.44],[-6.12,1.08]]),'paint',[0,0,0],{start:top?0:Math.PI,sweep:Math.PI,closed:true,caps:true});
  // Horizontal joint flange and studs follow the cone on both sides.
  for(let i=1;i<WALL.length;i++){
   const [x0,r0]=WALL[i-1],[x1,r1]=WALL[i],len=Math.hypot(x1-x0,r1-r0),slope=Math.atan2(r1-r0,x1-x0);
   for(const side of [-1,1]){
    b.box(len+.02,.11,.24,'steel',[(x0+x1)/2,s*.055,side*((r0+r1)/2+.06)],[0,-side*slope,0]);
    for(let n=0;n<Math.max(1,Math.round(len/.2));n++){const t=(n+.5)/Math.max(1,Math.round(len/.2));b.cyl(.045,.07,'steel',[x0+(x1-x0)*t,s*.145,side*(r0+(r1-r0)*t+.10)],[0,0,0],{n:6});}
   }
  }
  a.bolts(22,1.55,'steel',[0,0,-2.76],{skip:top?[Math.PI,TAU]:[0,Math.PI],r:.04,h:.06});
  if(top){
   // Lifting lugs, thermowells and a pressure tapping on the upper half.
   for(const x of [-5.2,-3.5]){const r=at(WALL,x);b.box(.06,.2,.22,'steel',[x,r+.07,.3]).box(.06,.2,.22,'steel',[x,r+.07,-.3]);}
   for(const x of [-4.7,-3.9,-3.2]){const r=at(WALL,x),c=Math.cos(deg(40)),sn=Math.sin(deg(40));b.cyl(.025,.16,'brass',[x,(r+.06)*c,(r+.06)*sn],[deg(50),0,0],{n:8});}
  }else{
   // Casing paws on sliding supports at the inlet end, and drains to a common header.
   for(const side of [-1,1]){b.box(.5,.16,.42,'paint',[-5.79,-.2,side*1.22]).box(.42,.05,.36,'brass',[-5.79,-.305,side*1.22]).box(.34,1.42,.30,'steel',[-5.79,-1.04,side*1.22]).box(.6,.08,.56,'steel',[-5.79,-1.79,side*1.22]);}
   for(const x of [-5.79,-4.7,-3.6])b.pipe([[x,-at(WALL,x)+.02,0],[x,-1.52,0],[x,-1.52,.9]],.035,'steel');
   b.pipe([[-5.95,-1.52,.9],[-3.3,-1.52,.9]],.05,'steel',{flanges:true});
  }
  a.flush(top?'upper-casing-shell':'lower-casing-shell');b.flush();
 }

 // ── Diaphragms: stationary nozzle rows ──
 const nozzles=part('diaphragms',[0,2.1,-2.5],[-4.4,1.1,0]);
 for(const {stage,nozzleX:x,root,tip,blades,chord} of TURBINE_STAGES){
  axial(nozzles)
   .arc(at(BORE,x)-.006,tip+.015,.09,'dark',[0,0,x]).arc(root,.30,.09,'dark',[0,0,x])
   .arc(.30,.272,.016,'brass',[0,0,x-.03]).arc(.30,.272,.016,'brass',[0,0,x]).arc(.30,.272,.016,'brass',[0,0,x+.03])
   .add(bladeRowGeometry({count:Math.round(blades*.72),root:root-.005,tip:tip+.02,chord:chord*.78,camber:.34,stagger:.5,z:x}),'brass')
   .flush(`nozzle-row-${stage}`);
 }

 // ── Rotor: integral shaft, seven bladed discs, thrust collar and speed wheel ──
 const tr=rotor(part('turbine-rotor',[-1,0,-2.6],[-4.3,.5,0]));
 axial(tr)
  .lathe(swap([[-7.95,0],[-7.95,.15],[-7.74,.15],[-7.74,.20],[-7.69,.20],[-7.69,.40],[-7.61,.40],[-7.61,.20],[-7.50,.20],[-7.48,.22],[-6.92,.22],[-6.88,.26],[-6.00,.26],[-5.90,.30],[-2.70,.30],[-2.60,.26],[-1.55,.26],[-1.05,.22],[-.45,.22],[-.40,.25],[-.25,.25],[-.25,0]]),'steel')
  .gear(60,.185,.06,'steel',[0,0,-7.87],{bore:.14})
  .flush('turbine-shaft');
 for(const {stage,bladeX:x,root,tip,blades,chord} of TURBINE_STAGES){
  const long=stage>=6,b=axial(tr);
  b.disc(root,.29,.14,'steel',[0,0,x],{n:6,R:.395,r:.034}).arc(root+.012,root-.03,chord+.05,'steel',[0,0,x]);
  b.add(bladeRowGeometry({count:blades,root:root+.008,tip,chord,camber:-.42,thickness:.24,stagger:long?-.25:-.1,twist:long?-.75:0,taper:long?.35:0,z:x}),'steel');
  // Short stages carry a shroud band; the two long stages are tied by a lacing wire instead.
  if(long)b.torus(root+(tip-root)*.62,.012,'steel',[0,0,x],[0,0,0],{n:72,m:6});else b.arc(tip+.014,tip-.012,chord+.02,'steel',[0,0,x]);
  b.flush(`turbine-stage-${stage}`);
 }

 // ── Labyrinth gland seals at both shaft exits, with seal-steam and leak-off pipes ──
 const glands=part('gland-seals',[-.8,1.3,1.6],[-6.3,.5,0]);
 for(const [x0,sign] of [[-6.13,-1],[-1.62,1]]){
  const a=axial(glands);
  a.arc(.44,.36,.30,'steel',[0,0,x0+sign*.15]);
  for(let i=0;i<7;i++)a.arc(.37,.268,.014,'brass',[0,0,x0+sign*(.03+i*.04)]);
  a.arc(.50,.30,.03,'steel',[0,0,x0+sign*.315]).bolts(10,.46,'steel',[0,0,x0+sign*.335],{r:.02,h:.025});
  a.flush('gland-seal');
  const x=x0+sign*.15,b=d.batch(glands);
  b.pipe([[x-.06,.42,0],[x-.06,.75,0],[x-.06,.75,1.1],[x-.06,-1.3,1.1]],.03,'steel').pipe([[x+.06,-.42,0],[x+.06,-1.3,0]],.03,'brass');
  b.flush();
 }

 // ── Single exhaust hood at the generator end ──
 const hood=part('exhaust-hood',[0,-1,2],[-2.2,1.2,1.2]),hx=TURBINE_FLOW.exhaustX,hl=1.18;
 {
  const arcPts=(r,from,to,n=18)=>Array.from({length:n+1},(_,i)=>{const t=from+(to-from)*i/n;return [r*Math.cos(t),r*Math.sin(t)];});
  const outer=[[1.47,-2.02],...arcPts(1.85,0,Math.PI),[-1.47,-2.02]],inner=[[-1.37,-2.02],...arcPts(1.75,Math.PI,0),[1.37,-2.02]];
  const a=axial(hood),b=d.batch(hood);
  a.poly([...outer,...inner],hl,'paint',[0,0,hx]);
  a.poly(outer,.06,'paint',[0,0,hx-hl/2],undefined,[[0,0,1.48]]).poly(outer,.06,'paint',[0,0,hx+hl/2],undefined,[[0,0,.47]]);
  a.arc(1.62,1.48,.08,'steel',[0,0,hx-hl/2-.04]);
  // Steam guide behind the last stage and the cone that shields the rear bearing.
  a.lathe(swap([[-2.80,1.36],[-2.80,1.40],[-2.50,1.68],[-2.48,1.64]]),'paint',[0,0,0],{closed:true});
  a.lathe(swap([[-2.72,.50],[-2.72,.56],[-1.65,.98],[-1.65,.92]]),'paint',[0,0,0],{closed:true});
  for(let i=0;i<8;i++){const t=i*TAU/8+TAU/16;a.box(.05,.62,.05,'paint',[1.28*Math.cos(t),1.28*Math.sin(t),hx+hl/2+.045],[0,0,t-HALF]);}
  a.flush('exhaust-hood-shell');
  // Joint flanges, condenser flange, atmospheric relief diaphragm and manhole.
  for(const side of [-1,1]){b.box(hl,.12,.2,'steel',[hx,0,side*1.93]);for(let i=0;i<6;i++)b.cyl(.045,.08,'steel',[hx-hl/2+.1+i*.196,.09,side*1.94],[0,0,0],{n:6});}
  for(const side of [-1,1]){b.box(hl+.3,.1,.16,'steel',[hx,-2.03,side*1.5]);b.box(.16,.1,3.1,'steel',[hx+side*(hl/2+.07),-2.03,0]);}
  b.cyl(.36,.10,'steel',[hx,1.87,0]).cyl(.27,.05,'white',[hx,1.94,0]).bolts(12,.31,'steel',[hx,1.935,0],{axis:'y',r:.025});
  b.xcyl(.30,.05,'steel',[hx+hl/2+.05,1.0,.95]).bolts(10,.25,'steel',[hx+hl/2+.085,1.0,.95],{axis:'x',r:.02,h:.02}).box(.03,.05,.2,'steel',[hx+hl/2+.09,1.0,.95]);
  b.flush('exhaust-hood-fittings');
 }

 // ── Steam chest across the inlet belt ──
 const chest=part('steam-chest',[0,2,0],[TURBINE_FLOW.inletX,1.9,0]),cx=TURBINE_FLOW.inletX;
 d.batch(chest)
  .cyl(.30,2.1,'paint',[cx,1.46,0],[HALF,0,0]).cyl(.36,.36,'paint',[cx,1.18,0])
  .cyl(.40,.08,'steel',[cx,1.46,1.09],[HALF,0,0]).cyl(.40,.08,'steel',[cx,1.46,-1.09],[HALF,0,0])
  .bolts(12,.34,'steel',[cx,1.46,1.14],{r:.028}).bolts(12,.34,'steel',[cx,1.46,-1.14],{r:.028})
  .cyl(.03,.14,'brass',[cx,1.82,.35],[0,0,0],{n:8}).cyl(.03,.14,'brass',[cx,1.82,-.35],[0,0,0],{n:8}).cyl(.05,.05,'steel',[cx,1.775,0],[0,0,0],{n:6})
  .box(.05,.16,.2,'steel',[cx+.2,1.78,0]).box(.05,.16,.2,'steel',[cx-.2,1.78,0])
  .flush('steam-chest-body');

 // ── Two steam trains: stub → main stop valve → main control valve → chest ──
 for(const {id,type,x,z} of VALVE_LAYOUT){
  const stop=type==='stop',valve=part(id,[0,1,Math.sign(z)*1.6],[x,2.0,z]),b=d.batch(valve),tone=stop?0x657e85:0x849896;
  // Cast body with flanged ends, bolted bonnet and packing gland.
  b.sphere(.40,'paint',[x,.25,z],[1,.95,1]).xcyl(.27,.96,'paint',[x,.25,z]);
  for(const s of [-1,1])b.xcyl(.34,.09,'steel',[x+s*.505,.25,z]).bolts(8,.27,'steel',[x+s*.44,.25,z],{axis:'x',r:.035,h:.05});
  b.cyl(.27,.32,'paint',[x,.72,z]).cyl(.36,.07,'steel',[x,.66,z]).bolts(8,.30,'steel',[x,.715,z],{axis:'y',r:.03})
   .cyl(.15,.16,'paint',[x,.95,z],[0,0,0],{rb:.22}).cyl(.085,.08,'brass',[x,1.05,z],[0,0,0],{n:6});
  // Yoke with travel scale, hydraulic cylinder, spring housing and the oil manifold block.
  for(const s of [-1,1])b.box(.06,.78,.12,'steel',[x+s*.25,1.33,z]);
  b.cyl(.30,.05,'steel',[x,.955,z]).box(.012,.44,.07,'white',[x+.218,1.38,z]);
  b.box(.56,.20,.56,'steel',[x,1.85,z]).cyl(.21,.28,tone,[x,2.09,z]).cyl(.30,.40,tone,[x,2.43,z]).cyl(.32,.05,'steel',[x,2.255,z]).cyl(.32,.05,'steel',[x,2.655,z]);
  for(let i=0;i<6;i++){const a=i*TAU/6;b.cyl(.016,.44,'steel',[x+.275*Math.cos(a),2.455,z+.275*Math.sin(a)],[0,0,0],{n:8});}
  if(stop){for(const y of [1.18,1.56])b.box(.09,.07,.10,'dark',[x-.25,y,z+.1]);b.cyl(.06,.16,'dark',[x-.2,2.03,z+.31],[HALF,0,0]);}
  else{b.box(.16,.14,.18,'dark',[x+.2,2.02,z+.3]).cyl(.03,.05,'brass',[x+.2,2.115,z+.3],[0,0,0],{n:6}).cyl(.018,.7,'dark',[x-.25,1.42,z+.11],[0,0,0],{n:8});}
  // Support stand down to the deck beam.
  b.box(.6,1.62,.14,'steel',[x,-.985,z]).box(.14,1.62,.5,'steel',[x,-.985,z]).box(.9,.1,.75,'steel',[x,-1.84,z]).box(.5,.1,.5,'steel',[x,-.13,z]);
  for(const sx of [-1,1])for(const sz of [-1,1])b.cyl(.035,.04,'steel',[x+sx*.36,-1.775,z+sz*.28],[0,0,0],{n:6});
  b.flush(stop?'stop-valve':'control-valve');
  // The stem and its travel collar are one mesh so the whole indicator moves with the valve.
  const rod=new THREE.CylinderGeometry(.05,.05,1.0,16).toNonIndexed(),collar=new THREE.CylinderGeometry(.13,.13,.035,20).toNonIndexed();collar.translate(0,.08,0);
  const stemGeometry=new THREE.BufferGeometry();
  for(const name of ['position','normal','uv']){const size=name==='uv'?2:3,array=new Float32Array((rod.attributes.position.count+collar.attributes.position.count)*size);array.set(rod.attributes[name].array);array.set(collar.attributes[name].array,rod.attributes[name].array.length);stemGeometry.setAttribute(name,new THREE.BufferAttribute(array,size));}
  const stem=k.mesh(valve,stemGeometry,'brass',[x,1.25,z]);stem.userData.valveStem=id;stems.push({mesh:stem,y:1.25,type});
 }
 const inlet=part('inlet-piping',[0,1,0],[-7.5,.6,2.45]),[msv,mcv]=[VALVE_LAYOUT.find(v=>v.type==='stop').x,VALVE_LAYOUT.find(v=>v.type==='control').x];
 for(const z of [-2.45,2.45]){
  const b=d.batch(inlet),s=Math.sign(z);
  b.pipe([[msv-1.3,.25,z],[msv-.55,.25,z]],.19,'steel',{flanges:true}).pipe([[msv+.55,.25,z],[mcv-.55,.25,z]],.19,'steel',{flanges:true});
  b.pipe([[mcv+.55,.25,z],[cx,.25,z],[cx,1.46,z],[cx,1.46,s*1.13]],.19,'steel',{bend:.42,flanges:true});
  // Spring support under the riser and a drain pocket on the stub.
  b.box(.12,1.9,.12,'steel',[cx,-.88,z]).box(.4,.08,.4,'steel',[cx,-1.86,z]).cyl(.11,.22,'dark',[cx,.02,z]);
  b.cyl(.07,.22,'steel',[msv-.95,-.02,z]).cyl(.03,.05,'brass',[msv-.95,-.15,z],[0,0,0],{n:6});
  b.flush('steam-inlet-pipe');
 }

 // ── Bearings and their pedestals ──
 const journal=(g,x)=>journalBearing(d,g,x);
 const journals=part('journal-bearings',[-.4,.8,1.8],[-7.2,.6,0]);for(const x of [-7.2,-.7])journal(journals,x);
 const thrust=part('thrust-bearing',[-1.3,.6,0],[-7.65,.6,0]);
 {
  const a=axial(thrust);
  for(const s of [-1,1]){
   for(let i=0;i<8;i++)a.arc(.40,.235,.045,'brass',[0,0,-7.65+s*.065],{start:i*TAU/8+deg(4),sweep:deg(37)});
   a.arc(.46,.225,.04,'steel',[0,0,-7.65+s*.11]);
  }
  a.arc(.50,.46,.30,'steel',[0,0,-7.65],{start:Math.PI,sweep:Math.PI}).arc(.50,.46,.04,'steel',[0,0,-7.78]).arc(.50,.46,.04,'steel',[0,0,-7.52]);
  a.flush('thrust-bearing-pads');
  d.batch(thrust).xcyl(.025,.14,'brass',[-8.03,0,0],{n:8}).xcyl(.022,.12,'brass',[-7.87,.27,0],{n:8}).box(.05,.3,.05,'steel',[-8.07,-.15,0]).flush();
 }
 const pedestals=part('bearing-pedestals',[0,-.5,1],[-.7,-.9,0]);
 for(const [x,len] of [[-7.42,1.06],[-.7,.62],[1.1,.46],[5.9,.46],[7.7,.46]]){
  const b=d.batch(pedestals);
  axial(pedestals).arc(.60,.505,len,'paint',[0,0,x],{start:Math.PI,sweep:Math.PI}).flush('bearing-pedestal');
  b.box(len,1.24,.92,'paint',[x,-1.16,0]).box(len+.34,.1,1.5,'steel',[x,-1.83,0]);
  for(const side of [-1,1]){
   b.box(len*.7,.08,.16,'paint',[x,-.05,side*.66]).box(len*.9,.5,.06,'paint',[x,-1.5,side*.6],[side*.5,0,0]);
   for(const sx of [-1,1]){b.cyl(.025,.12,'steel',[x+sx*len*.25,.03,side*.67],[0,0,0],{n:8}).cyl(.04,.035,'steel',[x+sx*len*.25,.005,side*.67],[0,0,0],{n:6}).cyl(.04,.05,'steel',[x+sx*(len/2+.08),-1.76,side*.6],[0,0,0],{n:6});}
  }
  b.flush('bearing-pedestal');
 }

 // ── Rigid flanged coupling and the turning gear that barring-rotates the hot rotor ──
 const coupling=rotor(part('coupling',[0,0,-2.6],[.2,.7,0]));
 axial(coupling)
  .lathe(swap([[-.55,0],[-.55,.25],[-.10,.25],[.02,.36],[.055,.36],[.055,.52],[.195,.52],[.195,.30],[.205,.30],[.205,.52],[.345,.52],[.345,.36],[.38,.36],[.50,.25],[.95,.25],[.95,0]]),'steel')
  .bolts(12,.44,'dark',[0,0,.035],{r:.04,h:.05}).bolts(12,.44,'dark',[0,0,.365],{r:.04,h:.05})
  .flush('coupling-flanges');
 const gear=part('turning-gear',[0,.8,2],[.5,.9,.9]);
 {
  const wheel=new THREE.Group();wheel.userData.partId='turning-gear';gear.add(wheel);rotor(wheel);
  axial(wheel).gear(60,.66,.09,'steel',[0,0,.2],{bore:.52}).flush('turning-gear-wheel');
  // Pinion swung just clear of the wheel, as it is while the unit runs.
  const py=.26,pz=.80,b=d.batch(gear);
  axial(gear).add(gearGeometry(12,.132,.11).translate(-pz,py,.2),'steel').flush('turning-gear-pinion');
  b.xcyl(.045,.34,'steel',[.40,py,pz]).box(.46,.50,.46,'paint',[.70,py,pz+.02]).box(.5,.04,.5,'steel',[.70,py+.27,pz+.02])
   .cyl(.19,.44,'dark',[.70,py+.53,pz+.02]).cyl(.2,.08,'steel',[.70,py+.79,pz+.02]).box(.12,.13,.16,'dark',[.70,py+.5,pz+.26]);
  for(let i=0;i<12;i++){const a=i*TAU/12;b.box(.03,.38,.012,'dark',[.70+.2*Math.cos(a),py+.53,pz+.02+.2*Math.sin(a)],[0,-a,0]);}
  b.box(.42,1.84,.36,'paint',[.70,-.91,pz+.02]).box(.6,.08,.56,'steel',[.70,-1.83,pz+.02]).box(.04,.3,.04,'steel',[.52,py+.38,pz-.2],[0,0,.4]).sphere(.035,'dark',[.46,py+.52,pz-.2]);
  b.flush('turning-gear-drive');
 }
}

// Tilting-pad journal bearing about the shaft at x. The upper shell is left as two
// retaining straps so the five pads stay visible.
export function journalBearing(d,g,x,journalRadius=.225){
 const a=d.batch(g,{axis:'x'});
 a.arc(.50,.40,.44,'steel',[0,0,x],{start:Math.PI,sweep:Math.PI});
 for(const s of [-1,1])a.arc(.50,.40,.06,'steel',[0,0,x+s*.19]).arc(.40,journalRadius+.065,.03,'dark',[0,0,x+s*.205]);
 for(let i=0;i<5;i++)a.arc(.395,journalRadius,.30,'brass',[0,0,x],{start:deg(54+i*72-30),sweep:deg(60)});
 a.cyl(.02,.12,'brass',[.37,.37,x],[0,0,-deg(45)],{n:8}).cyl(.02,.12,'brass',[-.37,.37,x],[0,0,deg(45)],{n:8});
 a.flush('journal-bearing');
}
