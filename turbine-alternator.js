import * as THREE from 'three';
import {createDetailer,bladeRowGeometry,TAU,deg} from './detail-kit.js';
import {journalBearing} from './turbine-train.js';

// Two-pole synchronous generator, its coolers, main leads and brushless exciter.
// Shaft axis is X; the frame spans x = 1.55 … 5.45. Dimensions are illustrative.
const HALF=Math.PI/2,swap=profile=>profile.map(([x,r])=>[r,x]);
export const GENERATOR_LAYOUT={slots:36,coreInner:1.02,rotorRadius:.74,fieldSlots:32};

export function buildGenerator({k,part,rotor}){
 const d=createDetailer(k),axial=g=>d.batch(g,{axis:'x'}),cx=3.5;

 // ── Fabricated stator frame with end shields, feet and trunnions ──
 const frame=part('stator-frame',[0,3.5,0],[cx,1.5,0]);
 {
  const a=axial(frame),b=d.batch(frame);
  a.arc(1.47,1.40,3.9,'paint',[0,0,cx]);
  for(let i=0;i<6;i++)a.arc(1.54,1.47,.06,'paint',[0,0,1.85+i*.66]);
  for(const [x,s] of [[1.55,-1],[5.45,1]]){
   a.disc(1.52,.50,.10,'paint',[0,0,x]).bolts(28,1.44,'steel',[0,0,x+s*.06],{r:.03,h:.04});
   a.arc(.56,.30,.12,'dark',[0,0,x+s*.10]).bolts(8,.48,'steel',[0,0,x+s*.17],{r:.02,h:.025});
   for(let i=0;i<8;i++){const t=i*TAU/8+TAU/16;a.box(.05,.80,.05,'paint',[1.0*Math.cos(t),1.0*Math.sin(t),x+s*.07],[0,0,t-HALF]);}
  }
  a.flush('stator-frame-shell');
  for(const side of [-1,1]){
   b.box(3.8,.12,.56,'steel',[cx,-1.80,side*1.16]).box(3.7,.80,.06,'paint',[cx,-1.38,side*1.38]);
   for(let i=0;i<6;i++){b.box(.06,.86,.52,'paint',[1.85+i*.66,-1.34,side*1.14]);b.cyl(.04,.05,'steel',[2.0+i*.6,-1.715,side*1.33],[0,0,0],{n:6});}
   for(const x of [2.3,4.7])b.cyl(.13,.22,'steel',[x,.42,side*1.5],[HALF,0,0]).cyl(.17,.03,'steel',[x,.42,side*1.62],[HALF,0,0]);
  }
  // Inspection covers and nameplate on the aisle side.
  for(const x of [2.5,4.5]){b.box(.72,.5,.04,'steel',[x,-.35,1.47],[-.24,0,0]);for(const sx of [-1,1])for(const sy of [-1,1])b.cyl(.022,.03,'steel',[x+sx*.31,-.35+sy*.2,1.49-sy*.05],[HALF-.24,0,0],{n:6});}
  b.box(.34,.2,.012,'white',[cx,.35,1.445],[.24,0,0]);
  b.flush('stator-frame-fittings');
 }

 // ── Laminated core in packets separated by radial vent ducts ──
 const core=part('stator-core',[0,1.7,2.7],[cx,1.2,0]);
 {
  const a=axial(core),packets=21,span=3.2,pitch=span/packets;
  for(let i=0;i<packets;i++)a.arc(1.30,GENERATOR_LAYOUT.coreInner,pitch-.025,'core',[0,0,cx-span/2+(i+.5)*pitch]);
  for(let i=0;i<18;i++){const t=i*TAU/18;a.box(.05,.045,span+.1,'steel',[1.322*Math.cos(t),1.322*Math.sin(t),cx],[0,0,t]);}
  for(const s of [-1,1]){a.arc(1.34,1.07,.06,'steel',[0,0,cx+s*(span/2+.035)]);a.bolts(18,1.322,'steel',[0,0,cx+s*(span/2+.085)],{r:.035,h:.04});}
  a.flush('stator-core-packets');
 }

 // ── Stator winding: slot bars, laced end baskets and phase rings ──
 const windings=part('stator-windings',[0,1.7,2.7],[cx,.8,1]),slots=GENERATOR_LAYOUT.slots;
 {
  const a=axial(windings),p=(r,t,x)=>new THREE.Vector3(r*Math.cos(t),r*Math.sin(t),x);
  for(let i=0;i<slots;i++){const t=i*TAU/slots;a.box(.05,.034,3.3,'copper',[1.033*Math.cos(t),1.033*Math.sin(t),cx],[0,0,t]);}
  for(const s of [-1,1]){
   const x0=cx+s*1.64;
   for(let i=0;i<slots;i++){
    const t=i*TAU/slots,span=deg(70);
    a.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p(1.04,t,x0),p(1.09,t+span*.12,x0+s*.14),p(1.20,t+span*.5,x0+s*.25),p(1.13,t+span*.88,x0+s*.14),p(1.08,t+span,x0)]),12,.024,5,false),'copper');
   }
   a.torus(1.16,.028,'white',[0,0,x0+s*.14],[0,0,0],{n:64,m:6}).torus(1.235,.022,'white',[0,0,x0+s*.25],[0,0,0],{n:64,m:6});
  }
  // Three phase rings at the exciter end collect the coil groups for the main leads.
  for(let i=0;i<3;i++)a.torus(1.31,.026,'copper',[0,0,cx+1.70+i*.065],[0,0,0],{n:64,m:6});
  a.flush('stator-winding');
 }

 // ── Two-pole cylindrical rotor ──
 const gr=rotor(part('generator-rotor',[1,0,-2.6],[cx,.9,0])),R=GENERATOR_LAYOUT.rotorRadius;
 {
  const a=axial(gr);
  a.lathe(swap([[.8,0],[.8,.23],[1.50,.23],[1.56,.30],[1.74,.30],[1.80,.60],[2.0,.60],[2.0,R],[5.0,R],[5.0,.60],[5.20,.60],[5.26,.30],[5.44,.30],[5.50,.23],[6.2,.23],[6.2,0]]),'steel');
  // Field-winding slot wedges either side of the two solid pole faces (poles on ±Y).
  for(const pole of [HALF,-HALF])for(const side of [-1,1])for(let i=0;i<GENERATOR_LAYOUT.fieldSlots/4;i++){const t=pole+side*deg(27+i*6);a.box(.014,.05,2.9,'brass',[(R+.002)*Math.cos(t),(R+.002)*Math.sin(t),cx],[0,0,t]);}
  // Retaining rings hold the field end windings against centrifugal force.
  for(const x of [1.96,5.04]){a.arc(.82,.60,.36,0xb4bec4,[0,0,x]).arc(.84,.80,.03,'dark',[0,0,x+(x<cx?.165:-.165)]);}
  // Shaft-mounted axial fans and the field leads running to the exciter.
  for(const [x,s] of [[1.65,1],[5.35,-1]]){a.arc(.38,.30,.12,'steel',[0,0,x]).add(bladeRowGeometry({count:18,root:.37,tip:.70,chord:.12,camber:s*.28,stagger:s*.6,z:x}),'white');}
  for(const s of [-1,1])a.box(.03,.05,1.1,'copper',[0,s*.243,5.85]);
  a.flush('generator-rotor-body');
 }

 const gb=part('generator-bearings',[0,.8,1.8],[5.9,.6,0]);for(const x of [1.1,5.9,7.7])journalBearing(d,gb,x,x===7.7?.2:.225);

 // ── Top-mounted air-to-water coolers ──
 const coolers=part('air-coolers',[0,4.4,0],[cx,2.2,0]);
 {
  const b=d.batch(coolers);
  b.box(3.5,.06,1.8,'steel',[cx,1.475,0]).box(3.5,.05,1.8,'steel',[cx,2.10,0]);
  for(const sx of [-1,1])for(const sz of [-1,1])b.box(.07,.6,.07,'steel',[cx+sx*1.71,1.79,sz*.86]);
  for(const x of [2.62,4.38]){
   // Finned tube bank, water boxes and flanged cooling-water nozzles.
   for(let i=0;i<24;i++)b.box(.012,.48,1.36,'white',[x-.63+i*.055,1.79,0]);
   for(let i=0;i<4;i++)for(let j=0;j<3;j++)b.cyl(.026,1.5,'copper',[x-.45+i*.3,1.63+j*.16,0],[HALF,0,0],{n:10});
   for(const sz of [-1,1])b.box(1.42,.54,.10,'paint',[x,1.79,sz*.78]);
   for(const [dx,y] of [[-.35,1.66],[.35,1.92]])b.cyl(.075,.2,'steel',[x+dx,y,.93],[HALF,0,0]).cyl(.125,.03,'steel',[x+dx,y,1.03],[HALF,0,0]);
   b.pipe([[x-.35,1.66,1.04],[x-.35,1.66,1.62],[x-.35,-1.6,1.62]],.07,0x518eaa).pipe([[x+.35,1.92,1.04],[x+.35,1.92,1.78],[x+.35,-1.6,1.78]],.07,0x518eaa);
   for(const sx of [-1,1])b.torus(.05,.014,'steel',[x+sx*.5,2.16,0],[0,HALF,0],{n:16});
  }
  b.flush('air-cooler');
 }

 // ── Main leads, terminal box, bushings and isolated-phase bus ──
 const terminal=part('terminal-box',[1,0,2.8],[cx,-.5,2]);
 {
  const b=d.batch(terminal);
  b.box(2.1,.76,.56,'paint',[cx,-.5,1.66]).box(2.2,.05,.62,'steel',[cx,-.105,1.66]);
  for(let i=0;i<3;i++){
   const x=2.85+i*.65;
   b.tube([[5.15-i*.12,-.62,.86],[4.6-i*.2,-.85,1.12],[x+.3,-.78,1.30],[x,-.5,1.42]],.05,'copper');
   b.cyl(.05,1.25,'copper',[x,-.5,2.0],[HALF,0,0]);
   // Bushing with sheds through the box wall, then the phase's own bus enclosure.
   b.cyl(.15,.04,'steel',[x,-.5,1.96],[HALF,0,0]);
   for(let j=0;j<5;j++)b.cyl(.085,.05,'ceramic',[x,-.5,2.0+j*.07],[HALF,0,0],{rb:.14,n:20});
   b.cyl(.22,.9,'white',[x,-.5,2.82],[HALF,0,0],{open:true}).cyl(.26,.04,'steel',[x,-.5,2.38],[HALF,0,0]).cyl(.26,.04,'steel',[x,-.5,3.26],[HALF,0,0]).cyl(.235,.10,'rubber',[x,-.5,2.52],[HALF,0,0],{open:true});
   b.box(.08,1.3,.08,'steel',[x,-1.2,2.9]).box(.3,.06,.3,'steel',[x,-1.85,2.9]);
  }
  // Neutral end: the three windings are joined and earthed through a grounding cubicle.
  b.box(.5,.7,.5,'dark',[2.05,-.52,1.66]).box(.3,.08,.012,'white',[2.05,-.3,1.915]).tube([[2.3,-.5,1.5],[2.7,-.62,1.36],[3.4,-.7,1.2],[4.3,-.72,1.05]],.035,'copper');
  b.flush('main-leads');
 }

 // ── Brushless exciter: stationary field, rotating armature and rectifier wheel ──
 const ex=part('brushless-exciter',[2,0,0],[7,.9,0]);
 {
  const a=axial(ex);
  a.arc(.82,.72,.60,'dark',[0,0,7.0]);
  for(let i=0;i<8;i++){const t=i*TAU/8+TAU/16;a.box(.17,.18,.46,'core',[.635*Math.cos(t),.635*Math.sin(t),7.0],[0,0,t]).box(.11,.27,.56,'copper',[.635*Math.cos(t),.635*Math.sin(t),7.0],[0,0,t]);}
  a.flush('exciter-field');
  d.batch(ex).box(.7,.96,1.2,'paint',[7.0,-1.3,0]).box(.9,.08,1.5,'steel',[7.0,-1.83,0]).box(.2,.16,.2,'dark',[7.0,.86,0]).flush('exciter-base');
 }
 const exr=rotor(part('brushless-exciter',[2,0,-2.6],[7,.3,0]));
 {
  const a=axial(exr);
  a.lathe(swap([[6.1,0],[6.1,.21],[7.9,.21],[7.95,.15],[7.95,0]]),'steel');
  for(let i=0;i<9;i++)a.arc(.52,.21,.045,'core',[0,0,6.78+i*.055]);
  for(let i=0;i<24;i++){const t=i*TAU/24;a.box(.03,.04,.54,'copper',[.515*Math.cos(t),.515*Math.sin(t),7.0],[0,0,t]);}
  for(const s of [-1,1])a.arc(.50,.36,.07,'copper',[0,0,7.0+s*.29]);
  // Rotating rectifier: six diodes on a wheel convert the armature AC to field DC.
  a.disc(.46,.21,.05,'steel',[0,0,7.46]);
  for(let i=0;i<6;i++){const t=i*TAU/6;a.cyl(.05,.09,'dark',[.34*Math.cos(t),.34*Math.sin(t),7.41],[HALF,0,0],{n:6}).box(.10,.06,.05,'white',[.34*Math.cos(t+.42),.34*Math.sin(t+.42),7.41],[0,0,t+.42]).cyl(.022,.14,'ceramic',[.27*Math.cos(t+.2),.27*Math.sin(t+.2),7.52],[HALF,0,0],{n:10});}
  for(const s of [-1,1])a.box(.03,.045,.9,'copper',[0,s*.222,6.75]);
  a.flush('exciter-armature');
 }
}
