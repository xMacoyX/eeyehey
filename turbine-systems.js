import * as THREE from 'three';
import {createDetailer,TAU} from './detail-kit.js';

// Stable system selection IDs also serve as whole-unit labels.
export const TURBINE_SYSTEMS=[
 {id:'steam-admission',name:'Steam admission',anchor:[-7,8.6,2.5],description:'Two parallel trains admit geothermal steam from separator/scrubber stubs through a main stop valve and a main control valve to the steam chest at the inlet end of the turbine.'},
 {id:'turbine-train',name:'Turbine & shaft line',anchor:[-4,7.6,0],description:'The single-flow turbine expands steam through seven stages in one direction, from the inlet end to one exhaust hood, and directly drives the generator. Bearings, seals, coupling and turning gear support the shaft line.'},
 {id:'generator-system',name:'Generator & excitation',anchor:[3.5,8,0],description:'The two-pole synchronous generator converts shaft power to electricity. The brushless exciter supplies its rotating field and the top-mounted coolers reject heat.'},
 {id:'condenser-system',name:'Direct-contact condenser',anchor:[-4,3.65,1.5],description:'Cooling-water sprays mix with exhaust steam. The hotwell collects the resulting water mixture for pumping back toward the cooling tower.'},
 {id:'gas-extraction-system',name:'Non-condensable gas extraction',anchor:[3.7,3.9,1.65],description:'Two steam-jet ejector stages remove non-condensable gases from the condenser. An inter-condenser and an after-condenser condense motive steam between and after stages.'},
 {id:'control-oil-system',name:'Control oil · EHC',anchor:[3.8,3.5,6.8],description:'A separate high-pressure hydraulic power unit supplies the four valve actuators. The trip/solenoid block releases trip oil so the valves close.'},
 {id:'lube-oil-system',name:'Lube oil · in service',anchor:[-5,3.5,6.8],description:'The bearing-oil system has its own tank, AC pumps, DC emergency pump, coolers and filters. Lubrication remains in service during running and coast-down.'},
 {id:'support-structure',name:'Table-top deck & foundation',anchor:[8,4.8,-1],description:'A raised concrete deck carries the turbine-generator, leaving space for the exhaust and condenser below.'}
];

export const AUXILIARY_PARTS=[
 ['foundation','Table-top deck & foundation','The raised deck transfers shaft-line loads to columns and footings, with open exhaust penetrations above the condenser.','support-structure'],
 ['exhaust-ducts','Exhaust connection','One downward duct with an expansion joint joins the exhaust hood to the direct-contact condenser.','condenser-system'],
 ['condenser-shell','Direct-contact condenser vessel','Exhaust steam enters this vessel and mixes directly with cooling-water sprays.','condenser-system',true],
 ['condenser-sprays','Cooling-water inlet & spray headers','Cooling water enters a common header and sprays downward through branch nozzles to condense exhaust steam.','condenser-system'],
 ['hotwell','Condenser hotwell','The hotwell collects the mixture of cooling water and condensed geothermal steam.','condenser-system',true],
 ['hotwell-pump','Hotwell pump & outlet','The pump withdraws mixed water from the hotwell and returns it to the cooling-water circuit.','condenser-system'],
 ['first-stage-ejectors','First-stage steam jet ejectors','Two parallel first-stage ejectors use motive steam to entrain non-condensable gas from the main condenser.','gas-extraction-system'],
 ['inter-condenser','Inter-condenser','This intermediate cooler condenses much of the first-stage motive steam, reducing the volume handled by the second stage. The gas path continues from its upper outlet.','gas-extraction-system',true],
 ['second-stage-ejectors','Second-stage steam jet ejectors','The second steam-jet stage raises the remaining gas toward discharge pressure.','gas-extraction-system'],
 ['after-condenser','After-condenser','The final cooler condenses second-stage motive steam before the remaining gas leaves the package.','gas-extraction-system',true],
 ['ncg-piping','NCG suction, transfer & vent','The ochre gas route connects condenser suction, both ejector stages and both coolers in series. Its terminal stub represents discharge toward a cooling tower or site gas-handling/vent system.','gas-extraction-system'],
 ['motive-steam-piping','Motive steam & gas-system cooling','Silver motive-steam branches feed both ejector stages from a separate steam stub. Blue cooling branches and downward condensate drains serve the inter- and after-condensers.','gas-extraction-system'],
 ['control-oil-reservoir','Control-oil reservoir','This separate reservoir stores the hydraulic fluid used by the electro-hydraulic control system. It does not share oil with the bearing-lubrication tank.','control-oil-system'],
 ['control-oil-pumps','Two control-oil pumps','Duty and standby motor-driven pumps supply pressurized control oil.','control-oil-system'],
 ['control-oil-accumulators','Control-oil accumulators','Two gas-charged accumulators store hydraulic energy and smooth short-term oil demand at the valve actuators.','control-oil-system'],
 ['control-oil-filters','Duplex control-oil filters','Two filter housings with a changeover manifold clean the control oil. The duplex arrangement illustrates maintaining filtration during service.','control-oil-system'],
 ['trip-block','Trip / solenoid block','Solenoids release the trip-oil circuit on Trip, allowing all four steam valves to close. The block turns red while the unit is tripped.','control-oil-system'],
 ['control-oil-lines','Actuator HP supply & drain','Violet pressure lines run from the EHC unit to all four valve actuators; gray drain lines return to its reservoir.','control-oil-system'],
 ['lube-oil-tank','Main lube-oil tank','The main tank stores bearing oil and receives return flow from the shaft line. It is physically separate from the high-pressure control-oil reservoir.','lube-oil-system'],
 ['ac-lube-pumps','Two AC lube-oil pumps','Two AC motor-driven pumps provide normal bearing lubrication, represented as duty and standby. Oil supply remains in service.','lube-oil-system'],
 ['dc-emergency-pump','DC emergency lube pump','A DC pump provides backup lubrication when normal AC supply is lost.','lube-oil-system'],
 ['lube-oil-coolers','Two lube-oil coolers','Two horizontal oil coolers transfer bearing heat to cooling water.','lube-oil-system'],
 ['lube-oil-filters','Duplex lube-oil filters','A paired filter assembly removes particles before oil reaches the bearings.','lube-oil-system'],
 ['oil-vapour-extractor','Oil vapour extractor','A small extractor draws vapour from the tank headspace through a demister. Its vent is separate from the condenser gas-extraction system.','lube-oil-system'],
 ['lube-oil-headers','Bearing supply & drain headers','Gold supply and dark return branches serve both turbine journals, the thrust bearing, both generator journals and the exciter support. Returns drain to the main lube tank.','lube-oil-system']
].map(([id,name,description,system,shell=false])=>({id,name,description,system,shell,color:system==='control-oil-system'?'#8c78aa':system==='lube-oil-system'?'#b5914f':system==='condenser-system'?'#649ba5':'#8e9ba4'}));

export const SHAFT_HEIGHT=6.8;
// Each steam train runs stub → stop valve → control valve → steam chest at the turbine's inlet end.
export const VALVE_LAYOUT=[{id:'msv-a',type:'stop',x:-8.2,z:2.45},{id:'mcv-a',type:'control',x:-6.7,z:2.45},{id:'msv-b',type:'stop',x:-8.2,z:-2.45},{id:'mcv-b',type:'control',x:-6.7,z:-2.45}];

export function buildAuxiliaries(k){
 const steel='steel',water=0x518eaa,gas=0xb18b54,hp=0x8874a8,oil=0xbe9a55,drain=0x687780,HALF=Math.PI/2;
 const d=createDetailer(k),part=(id,delta,anchor)=>k.part(id,delta,anchor);
 // Pipe runs with swept elbows; larger bores get end flanges. The returned mesh is the pipe wall.
 function pipe(g,points,r,mat){const meshes=d.batch(g).pipe(points,r,mat,{flanges:r>=.09}).flush('pipe'),m=meshes[0];m.userData.pipeEndpoints=[points[0],points.at(-1)];return m;}
 // Vertical pressure vessel on legs with dished heads, nozzles, manway and nameplate.
 function vessel(g,x,y,z,r,h,mat,{legs=true,manway=r>=.5}={}){
  const b=d.batch(g);
  b.cyl(r,h,mat,[x,y,z]).sphere(r,mat,[x,y+h/2,z],[1,.55,1]).sphere(r,mat,[x,y-h/2,z],[1,.55,1]);
  for(const s of [-1,1])b.torus(r+.004,.012,steel,[x,y+s*h/2,z],[HALF,0,0],{n:32,m:6});
  b.cyl(r*.22,.14,steel,[x,y+h/2+r*.55,z]).cyl(r*.34,.03,steel,[x,y+h/2+r*.55+.08,z]);
  if(legs)for(let i=0;i<3;i++){const a=i*TAU/3+.5,lx=x+r*.86*Math.cos(a),lz=z+r*.86*Math.sin(a),top=y-h/2+.1,len=Math.max(.2,top-.06);b.box(.09,len,.09,steel,[lx,top-len/2,lz]).box(.2,.03,.2,steel,[lx,.05,lz]);}
  if(manway){b.cyl(r*.42,.1,steel,[x,y+.1,z+r],[HALF,0,0]).cyl(r*.5,.04,steel,[x,y+.1,z+r+.06],[HALF,0,0]).bolts(10,r*.43,steel,[x,y+.1,z+r+.085],{r:.02,h:.02});}
  b.box(r*.5,.12,.012,'white',[x+r*.7,y+h*.2,z+r*.72],[0,.78,0]);
  b.flush('vessel');
 }
 // Vertical motor-driven pump: base, casing with nozzles, lantern, finned motor and fan cowl.
 function pump(g,x,y,z,mat,tag){
  const b=d.batch(g);
  b.box(.8,.1,.85,steel,[x,y-.43,z]).cyl(.27,.2,mat,[x,y-.28,z]).cyl(.3,.03,steel,[x,y-.17,z]).cyl(.16,.14,steel,[x,y-.09,z]);
  b.cyl(.11,.3,mat,[x,y-.29,z+.3],[HALF,0,0]).cyl(.17,.03,steel,[x,y-.29,z+.45],[HALF,0,0]);
  b.cyl(.23,.52,mat,[x,y+.24,z]).cyl(.26,.03,steel,[x,y-.01,z]).cyl(.245,.1,'dark',[x,y+.55,z]).cyl(.18,.012,steel,[x,y+.606,z]);
  for(let i=0;i<14;i++){const a=i*TAU/14;b.box(.03,.46,.014,'dark',[x+.24*Math.cos(a),y+.24,z+.24*Math.sin(a)],[0,-a,0]);}
  b.box(.14,.14,.12,'dark',[x-.27,y+.3,z]).cyl(.025,.05,'brass',[x-.27,y+.2,z],[0,0,0],{n:6});
  for(const sx of [-1,1])for(const sz of [-1,1])b.cyl(.03,.03,steel,[x+sx*.33,y-.365,z+sz*.35],[0,0,0],{n:6});
  b.flush('pump');
  const label=k.box(g,.25,.15,.025,mat,[x,y+.24,z+.25]);label.userData.equipmentTag=tag;
 }
 // Duplex filter: two housings with swing-bolted lids, changeover valve and differential gauge.
 function filters(g,x,y,z,mat){
  const b=d.batch(g);
  for(const dx of [-.28,.28]){
   b.cyl(.2,.56,mat,[x+dx,y,z]).sphere(.2,mat,[x+dx,y-.28,z],[1,.5,1]).cyl(.24,.05,steel,[x+dx,y+.3,z]).sphere(.2,steel,[x+dx,y+.32,z],[1,.4,1]).cyl(.03,.06,'brass',[x+dx,y+.43,z],[0,0,0],{n:6});
   b.bolts(6,.225,steel,[x+dx,y+.34,z],{axis:'y',r:.022,h:.05});
  }
  b.pipe([[x-.28,y-.36,z],[x-.28,y-.46,z],[x+.28,y-.46,z],[x+.28,y-.36,z]],.055,steel);
  b.box(.2,.16,.16,'brass',[x,y+.02,z+.24]).box(.04,.04,.3,'dark',[x,y+.12,z+.36],[0,.7,0]).sphere(.03,'dark',[x+.1,y+.12,z+.47]);
  b.cyl(.07,.03,'dark',[x,y+.3,z+.2],[HALF,0,0]).cyl(.06,.012,'white',[x,y+.3,z+.218],[HALF,0,0]);
  b.flush('duplex-filter');
 }
 // Fabricated skid: perimeter channels, cross members, drip pan and lifting lugs.
 function skid(g,x,z,w,dep){
  const b=d.batch(g);
  b.box(w,.04,dep,'dark',[x,.12,z]);
  for(const s of [-1,1]){b.box(w,.2,.12,steel,[x,.2,z+s*(dep/2-.06)]).box(.12,.2,dep,steel,[x+s*(w/2-.06),.2,z]);}
  for(let i=1;i<4;i++)b.box(.1,.16,dep-.24,steel,[x-w/2+i*w/4,.18,z]);
  for(const sx of [-1,1])for(const sz of [-1,1]){b.box(.05,.16,.16,steel,[x+sx*(w/2+.02),.3,z+sz*(dep/2-.25)]).cyl(.035,.04,steel,[x+sx*(w/2-.2),.32,z+sz*(dep/2-.06)],[0,0,0],{n:6});}
  b.flush('skid');
 }
 // Rectangular oil tank with bolted lid, manway, level gauge, breather, drain and gauge panel.
 function tank(g,x,y,z,w,h,dep,mat){
  const b=d.batch(g),top=y+h/2,front=z+dep/2;
  b.box(w,h,dep,mat,[x,y,z]).box(w+.15,.08,dep+.15,steel,[x,top+.04,z]);
  for(let i=0;i<=8;i++)for(const s of [-1,1])b.cyl(.02,.03,steel,[x-w/2+i*w/8,top+.09,z+s*(dep/2+.03)],[0,0,0],{n:6});
  for(let i=1;i<4;i++)b.box(.05,h*.86,.04,mat,[x-w/2+i*w/4,y,front+.02]);
  b.box(.06,h*.62,.03,'dark',[x+w*.42,y,front+.03]).box(.03,h*.52,.02,'white',[x+w*.42,y,front+.045]);
  b.cyl(.2,.05,steel,[x+w*.32,top+.105,z-dep*.2]).bolts(8,.16,steel,[x+w*.32,top+.14,z-dep*.2],{axis:'y',r:.016,h:.02});
  b.cyl(.06,.16,'dark',[x-w*.42,top+.16,z-dep*.25]).cyl(.09,.05,steel,[x-w*.42,top+.26,z-dep*.25]);
  b.cyl(.04,.1,'brass',[x-w*.4,y-h*.38,front+.05],[HALF,0,0],{n:6}).box(.03,.03,.14,'dark',[x-w*.4,y-h*.38+.06,front+.1]);
  b.box(.5,.26,.03,steel,[x-w*.18,y+h*.12,front+.04]);
  for(const dx of [-.14,0,.14])b.cyl(.055,.02,'dark',[x-w*.18+dx,y+h*.12,front+.06],[HALF,0,0]).cyl(.045,.006,'white',[x-w*.18+dx,y+h*.12,front+.072],[HALF,0,0]);
  b.flush('tank');
 }

 // ── Table-top deck: solid except for the single exhaust opening under the hood ──
 const deck=part('foundation',[0,-.4,0],[7,4.7,1]),concrete=0xaeb7b4;
 {
  const b=d.batch(deck);
  b.box(19,.22,13.4,0xb5bcb9,[0,-.15,2.6]);
  for(const z of [-2.85,2.85])b.box(18,.35,1,concrete,[0,4.65,z]);
  for(const [x,w] of [[-6.275,5.45],[-.7,1],[3.8,6.5],[7.7,.9]])b.box(w,.35,4.8,concrete,[x,4.65,0]);
  for(const x of [-8,-.4,8])for(const z of [-2.75,2.75]){b.box(.48,4.2,.48,0x9ca9a7,[x,2.2,z]).box(.8,.18,.8,0x9ca9a7,[x,4.39,z]).box(.95,.3,.95,steel,[x,.15,z]);}
  // Handrails on the long edges and the generator end; the steam end stays open for the inlet pipes.
  const rail=(a,c)=>{for(const y of [5.35,5.85])b.box(Math.abs(c[0]-a[0])+.05,.05,Math.abs(c[1]-a[1])+.05,0xd0b060,[(a[0]+c[0])/2,y,(a[1]+c[1])/2]);const n=Math.max(1,Math.round(Math.hypot(c[0]-a[0],c[1]-a[1])/1.5));for(let i=0;i<=n;i++)b.box(.05,1.05,.05,0xd0b060,[a[0]+(c[0]-a[0])*i/n,5.35,a[1]+(c[1]-a[1])*i/n]);};
  rail([-9,-3.3],[9,-3.3]);rail([-9,3.3],[9,3.3]);rail([9,-3.3],[9,3.3]);
  b.flush('deck');
  for(const x of [-8,8]){k.beam(deck,[x,.4,-2.75],[x,4.2,2.75],.15,steel);k.beam(deck,[x,.4,2.75],[x,4.2,-2.75],.15,steel);}
 }

 // ── One exhaust duct with a fabric expansion joint ──
 const ducts=part('exhaust-ducts',[0,0,-1.5],[-2.2,4.2,0]),ex=-2.21;
 {
  const b=d.batch(ducts);
  for(const s of [-1,1]){b.box(1.3,1.3,.08,'paint',[ex,4.08,s*1.31]).box(.08,1.3,2.7,'paint',[ex+s*.62,4.08,0]);}
  for(const y of [3.46,4.70]){for(const s of [-1,1]){b.box(1.52,.1,.16,steel,[ex,y,s*1.4]).box(.16,.1,2.96,steel,[ex+s*.71,y,0]);}}
  for(const y of [3.98,4.08,4.18])for(const s of [-1,1]){b.box(1.44,.07,.07,'rubber',[ex,y,s*1.37]).box(.07,.07,2.8,'rubber',[ex+s*.68,y,0]);}
  for(let i=0;i<7;i++)for(const s of [-1,1])b.cyl(.03,.04,steel,[ex-.6+i*.2,4.77,s*1.4],[0,0,0],{n:6});
  b.flush('exhaust-duct');
 }

 // ── Direct-contact condenser: stiffened shell, roof with the steam inlet, sprays and hotwell ──
 const condenser=part('condenser-shell',[-1,0,-2],[-4,2.6,1.3]),shell=0x6c969d;
 {
  const b=d.batch(condenser);
  for(const z of [-1.35,1.35])b.box(5.6,2.25,.12,shell,[-4,2.3,z]);
  for(const x of [-6.8,-1.2])b.box(.12,2.25,2.7,shell,[x,2.3,0]);
  b.box(3.96,.1,2.82,shell,[-4.88,3.44,0]).box(.32,.1,2.82,shell,[-1.3,3.44,0]);
  for(const z of [-1.44,1.44]){for(let i=0;i<8;i++)b.box(.08,2.2,.1,steel,[-6.6+i*.74,2.3,z]);b.box(5.7,.1,.12,steel,[-4,2.3,z]);}
  for(const x of [-6.89,-1.11])for(const z of [-.7,.7])b.box(.1,2.2,.08,steel,[x,2.3,z]);
  for(const y of [1.18,3.42])for(const z of [-1.4,1.4])b.box(5.8,.12,.15,steel,[-4,y,z]);
  // Manways on the aisle side and the gas-cooling outlet nozzle at the far end from the steam inlet.
  for(const x of [-5.6,-3.3]){b.cyl(.36,.1,steel,[x,2.2,1.44],[HALF,0,0]).cyl(.42,.04,steel,[x,2.2,1.5],[HALF,0,0]).bolts(12,.37,steel,[x,2.2,1.525],{r:.022,h:.02}).box(.3,.04,.03,steel,[x,2.2,1.54]);}
  b.cyl(.16,.2,steel,[-6.9,3,-.6],[0,0,HALF]).cyl(.22,.04,steel,[-7.0,3,-.6],[0,0,HALF]);
  b.flush('condenser-shell');
 }
 const sprays=part('condenser-sprays',[0,1.2,1.5],[-4,3,0]);pipe(sprays,[[-8.6,2.9,-1.85],[-4,2.9,-1.85],[-4,2.9,-1]],.16,water);
 {
  const b=d.batch(sprays);
  for(const x of [-6,-5,-4,-3]){b.pipe([[x,2.9,-1.85],[x,2.9,1.05]],.085,water);for(const z of [-.9,-.3,.3,.9])b.cyl(.06,.1,'brass',[x,2.79,z],[0,0,0],{n:8}).cyl(.03,.16,water,[x,2.66,z],[0,0,0],{rb:.17,n:12,open:true});}
  b.cyl(.2,.16,'dark',[-7.6,2.9,-1.85],[0,0,HALF]).box(.05,.4,.05,steel,[-7.6,3.15,-1.85]).cyl(.2,.03,steel,[-7.6,3.36,-1.85]);
  b.flush('spray-header');
 }
 const well=part('hotwell',[0,-.4,1.7],[-4,.8,1.5]),wellTone=0x62858d;
 {
  const b=d.batch(well);
  b.box(5.8,.18,2.9,wellTone,[-4,.25,0]);for(const z of [-1.4,1.4])b.box(5.8,.9,.12,wellTone,[-4,.72,z]);for(const x of [-6.85,-1.15])b.box(.12,.9,2.8,wellTone,[x,.72,0]);
  for(let i=0;i<5;i++)for(const z of [-1.3,1.3])b.box(.3,.16,.3,steel,[-6.4+i*1.2,.08,z]);
  b.box(.06,.6,.03,'dark',[-6.2,.72,1.48]).box(.03,.5,.02,'white',[-6.2,.72,1.5]).cyl(.05,.12,'brass',[-5.6,.4,1.5],[HALF,0,0],{n:6});
  b.flush('hotwell');
 }
 k.box(part('condenser-sprays',[0,-.4,1.7],[-4,.64,0]),5.55,.03,2.6,water,[-4,.64,0]);
 const hw=part('hotwell-pump',[-1,0,2],[-1.4,.9,2.2]);pump(hw,-1.4,.85,2.1,water,'hotwell-pump');pipe(hw,[[-2,.6,1.4],[-1.4,.6,1.4],[-1.4,.6,2.1]],.15,water);pipe(hw,[[-1.4,.56,2.56],[-1.4,.56,3.25],[.2,.56,3.25]],.15,water);

 // ── Two-stage steam-jet gas extraction ──
 // Ejector along X: motive nozzle, suction chamber with top branch, mixing throat and diffuser.
 function ejector(g,x,y,z){
  d.batch(g,{axis:'x'})
   .lathe([[0,x-.6],[.06,x-.6],[.06,x-.3],[.14,x-.3],[.14,x+.05],[.07,x+.38],[.07,x+.58],[.15,x+1.2],[0,x+1.2]],steel,[-z,y,0])
   .arc(.13,.06,.035,steel,[-z,y,x-.6]).arc(.25,.13,.04,'dark',[-z,y,x+1.2]).arc(.2,.14,.03,steel,[-z,y,x-.3]).arc(.045,0,.2,'brass',[-z,y,x-.2])
   .flush('ejector');
  d.batch(g).cyl(.1,.1,steel,[x-.15,y+.12,z]).cyl(.15,.03,steel,[x-.15,y+.165,z]).box(.14,y-.42,.14,steel,[x+.5,(y-.3)/2,z]).box(.22,.06,.3,steel,[x+.5,y-.1,z]).box(.5,.08,.45,steel,[x+.5,.04,z]).flush('ejector-support');
 }
 const first=part('first-stage-ejectors',[0,1,1],[.3,2.8,1.7]);for(const z of [1.15,2.15])ejector(first,.1,2.65,z);
 const inter=part('inter-condenser',[0,0,1.3],[2.15,1.8,1.6]);vessel(inter,2.15,1.6,1.65,.6,1.5,0x789ca3);
 const second=part('second-stage-ejectors',[0,1.1,1],[4.05,2.5,1.7]);for(const z of [1.15,2.15])ejector(second,4,2.65,z);
 const after=part('after-condenser',[1.4,0,0],[6.15,1.8,1.6]);vessel(after,6.15,1.6,1.65,.6,1.5,0x789ca3);
 const gasLines=part('ncg-piping',[0,.5,1],[-.7,2.8,1]);
 // Gas is drawn from the cool end of the condenser, away from the exhaust inlet.
 pipe(gasLines,[[-7.02,3,-.6],[-7.3,3,-.6],[-7.3,3.28,-1.72],[-.85,3.28,-1.72],[-.85,3,1.65],[-.05,3,1.65]],.11,gas);
 for(const z of [1.15,2.15]){pipe(gasLines,[[-.05,3,1.65],[-.05,3,z],[-.05,2.83,z]],.09,gas);pipe(gasLines,[[1.32,2.65,z],[1.65,2.65,z],[1.65,2.1,1.65]],.13,gas);pipe(gasLines,[[2.15,2.95,1.65],[3.85,2.95,1.65],[3.85,2.95,z],[3.85,2.83,z]],.09,gas);pipe(gasLines,[[5.22,2.65,z],[5.65,2.65,z],[5.65,2.1,1.65]],.12,gas);}
 pipe(gasLines,[[6.15,2.95,1.65],[7.25,2.95,1.65],[7.25,3.6,1.65],[8.6,3.6,1.65]],.12,gas);
 const motive=part('motive-steam-piping',[0,1,-1],[3.5,3.6,-.1]);pipe(motive,[[-.6,3.6,-1.4],[4,3.6,-1.4]],.1,steel);
 for(const x of [.1,4])for(const z of [1.15,2.15])pipe(motive,[[x,3.6,-1.4],[x-.85,3.6,-1.4],[x-.85,3.6,z],[x-.85,2.65,z],[x-.6,2.65,z]],.055,steel);
 for(const x of [2.15,6.15]){pipe(motive,[[x,.8,-.2],[x,.8,1.1]],.07,water);pipe(motive,[[x,2.1,1.1],[x,2.1,.2],[x,.8,.2]],.07,water);pipe(motive,[[x,.25,1.65],[x,.1,1.65],[x,.1,3.3]],.06,drain);}

 // ── EHC skid, in violet, right of the separate gold bearing-oil skid ──
 const reservoir=part('control-oil-reservoir',[1,0,1],[4.1,1,6.4]);skid(reservoir,4,6,5,2.5);tank(reservoir,4,1,6,3.8,1.05,1.8,0x7c7b90);
 const cp=part('control-oil-pumps',[1,1,1],[3.1,2,5.6]);for(const x of [2.8,3.8])pump(cp,x,2.05,5.8,hp,'ehc-ac');
 const acc=part('control-oil-accumulators',[1,.4,1.8],[5.3,2.1,6.6]);
 for(const x of [5,5.7]){vessel(acc,x,2.15,6.25,.22,1.0,0x8874a8,{legs:false});d.batch(acc).box(.6,.05,.6,steel,[x,1.6,6.25]).cyl(.06,.1,steel,[x,1.5,6.25]).torus(.225,.014,steel,[x,2.3,6.25],[HALF,0,0],{n:24,m:6}).box(.08,.04,.12,steel,[x,2.3,6.03]).flush('accumulator-mount');}
 const cf=part('control-oil-filters',[1,.7,1],[4.5,1.9,5.1]);filters(cf,4.6,2.1,5.1,hp);
 const block=part('trip-block',[1,.5,1],[3,1.9,6.8]);
 {
  const b=d.batch(block);
  b.box(1.25,.35,.5,steel,[3,1.9,6.8]).box(1.35,.05,.6,steel,[3,1.7,6.8]);
  // Three trip solenoids in a voting arrangement, with test valves and pressure switches.
  for(const x of [2.65,3,3.35]){b.cyl(.1,.3,'dark',[x,2.22,6.8]).cyl(.11,.03,steel,[x,2.08,6.8]).box(.16,.13,.16,hp,[x,2.43,6.8]).cyl(.025,.06,'brass',[x+.11,2.43,6.8],[0,0,HALF],{n:6}).cyl(.04,.1,'brass',[x,1.9,7.08],[HALF,0,0],{n:6}).box(.03,.03,.12,'dark',[x,1.96,7.14]);}
  for(const x of [2.5,2.82])b.cyl(.05,.14,'dark',[x,1.9,6.5],[HALF,0,0]).cyl(.02,.05,'brass',[x,1.9,6.4],[HALF,0,0],{n:6});
  b.flush('trip-manifold');
 }
 const tripLamp=k.mesh(block,new THREE.SphereGeometry(.085,12,8),0x60a887,[3.5,1.95,7.08]);tripLamp.userData.tripIndicator=true;
 const ehcLines=part('control-oil-lines',[1,0,.8],[4.5,4.2,3.8]);
 // Supply: reservoir -> pumps -> filters -> accumulators/trip manifold -> actuators; drains return separately.
 for(const x of [2.8,3.8]){pipe(ehcLines,[[x,1.53,5.8],[x,1.64,5.8]],.045,hp);pipe(ehcLines,[[x,1.76,6.25],[x,1.76,5.1],[4.6,1.76,5.1]],.045,hp);}
 pipe(ehcLines,[[4.6,1.64,5.1],[4.6,1.8,6.8],[3,1.8,6.8]],.055,hp);for(const x of [5,5.7])pipe(ehcLines,[[4.6,1.8,6.8],[x,1.8,6.8],[x,1.45,6.25]],.045,hp);
 for(const {id,x,z}of VALVE_LAYOUT){const side=Math.sign(z),offset=z+side*.6;const supply=pipe(ehcLines,[[3,1.8,6.8],[1,1.8,6.8],[1,4.15,offset],[x,4.15,offset],[x,8.65,offset],[x,8.65,z+side*.28]],.035,hp);supply.userData.actuatorSupply=id;const ret=pipe(ehcLines,[[x+.28,8.65,z],[x+.55,8.65,z],[x+.55,4,z],[1.3,4,z],[1.3,.7,6.5],[4,.7,6.5]],.045,drain);ret.userData.actuatorDrain=id;}

 // ── Bearing lubrication skid. Cooler shells lie beside, not inside, the main tank ──
 const lubeTank=part('lube-oil-tank',[-1,0,1],[-5,1.1,6]);skid(lubeTank,-5,6.65,5.4,4.1);tank(lubeTank,-5,1,6.55,3.8,1.2,1.6,0x8c987e);
 const ap=part('ac-lube-pumps',[-1,.7,1],[-6,2.1,6.5]);for(const x of [-6.3,-5.25])pump(ap,x,2.17,6.55,0x8c987e,'lube-ac');
 const dc=part('dc-emergency-pump',[-1,.7,1],[-4.1,2.1,6.55]);pump(dc,-4.15,2.17,6.55,0xb38a53,'lube-dc');
 const lc=part('lube-oil-coolers',[-1,0,1.5],[-5.6,.9,7.75]);
 for(const z of [7.45,8.1]){
  // Shell-and-tube cooler: shell, tube sheets, channel heads, saddles and nozzles.
  const b=d.batch(lc);
  b.cyl(.25,2.0,steel,[-5.6,.83,z],[0,0,HALF]);
  for(const s of [-1,1]){const x=-5.6+s*1.0;b.cyl(.31,.06,oil,[x,.83,z],[0,0,HALF]).bolts(12,.275,steel,[x+s*.04,.83,z],{axis:'x',r:.018,h:.03}).cyl(.25,.14,steel,[x+s*.1,.83,z],[0,0,HALF]).sphere(.25,steel,[x+s*.17,.83,z],[.45,1,1]);}
  for(const x of [-6.2,-5.0]){b.box(.12,.36,.46,'dark',[x,.47,z]).box(.3,.04,.52,steel,[x,.3,z]);b.cyl(.07,.14,steel,[x,1.13,z]).cyl(.11,.025,steel,[x,1.2,z]);}
  b.flush('lube-cooler');
  pipe(lc,[[-6.72,.83,z],[-6.72,.4,z-.2]],.055,water);
 }
 const lf=part('lube-oil-filters',[-1,.6,1.2],[-3.3,1.4,7.7]);filters(lf,-3.25,1.35,7.7,oil);
 const extractor=part('oil-vapour-extractor',[-1,1,1],[-3.6,2.4,7]);vessel(extractor,-3.5,2.25,7.05,.22,.7,'steel',{legs:false});
 d.batch(extractor).cyl(.16,.3,'dark',[-3.5,2.95,7.05]).cyl(.2,.1,steel,[-3.5,2.75,7.05]).box(.1,.1,.1,'dark',[-3.34,2.95,7.05]).box(.08,.5,.08,steel,[-3.5,1.72,7.25]).flush('extractor-fan');
 pipe(extractor,[[-3.5,1.6,6.55],[-3.5,1.6,7.05],[-3.5,1.9,7.05]],.07,steel);pipe(extractor,[[-3.5,2.65,7.05],[-3.05,2.65,7.05],[-3.05,3.25,7.05]],.065,steel);
 const lh=part('lube-oil-headers',[-.5,0,.5],[-5,4,3.3]);for(const x of [-6.3,-5.25,-4.15]){pipe(lh,[[x,1.6,6.55],[x,1.72,6.55]],.05,oil);pipe(lh,[[x,1.88,7.0],[x,.83,7.1],[-6.75,.83,7.1],[-6.75,.83,7.45]],.05,oil);}
 for(const z of [7.45,8.1])pipe(lh,[[-4.42,.83,z],[-3.25,.83,z],[-3.25,.9,7.7]],.06,oil);
 pipe(lh,[[-3.25,1.1,7.7],[-2.65,1.1,7.7],[-2.65,5.6,3.5],[7.7,5.6,3.5]],.055,oil);pipe(lh,[[-2.65,5.6,3.5],[-7.65,5.6,3.5]],.055,oil);
 pipe(lh,[[-7.65,5.2,3.7],[7.7,5.2,3.7]],.09,drain);pipe(lh,[[-5,5.2,3.7],[-5,.8,3.7],[-5,.8,6.55]],.09,drain);
 for(const [x,id]of [[-7.2,'journal-left'],[-.7,'journal-right'],[-7.65,'thrust'],[1.1,'generator-drive'],[5.9,'generator-non-drive'],[7.7,'exciter']]){const p=pipe(lh,[[x,5.6,3.5],[x,5.6,.65],[x,SHAFT_HEIGHT,.4]],.04,oil);p.userData.bearingSupply=id;const r=pipe(lh,[[x,SHAFT_HEIGHT-.4,0],[x,5.2,0],[x,5.2,3.7]],.06,drain);r.userData.bearingDrain=id;}
 return {tripLamp};
}
