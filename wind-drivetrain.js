import * as THREE from 'three';
import {createDetailer,ringGearGeometry,convexHull,circlePoints,inSector,TAU,deg} from './wind-detail.js';

// Nacelle drivetrain: main shaft and bearings, three-stage gearbox, high-speed
// coupling and brake, and the doubly-fed generator. Housings carry permanent
// sectional cut-outs toward the service aisle so the working parts stay visible.
//
// Tooth counts are illustrative and chosen so that every mesh lines up while
// turning. The resulting step-up is about 37:1, well below a real 2 MW gearbox
// (roughly 100:1), which keeps the high-speed shaft readable on screen.
export const WIND_GEAR_TEETH={ring:48,sun:12,planet:18,wheel1:36,pinion1:13,wheel2:32,pinion2:12};
const T=WIND_GEAR_TEETH;
export const WIND_GEAR_RATIO=(1+T.ring/T.sun)*(T.wheel1/T.pinion1)*(T.wheel2/T.pinion2);

export function addWindDrivetrain({k,part,Y}){
 const d=createDetailer(k),sy=Y+1.3,floor=Y+.11,gx=.3,gy=Y+1.5,HALF=Math.PI/2;
 const turning=[];
 const spin=(parent,x,y,ratio,offset=0)=>{const g=d.pivot(parent,x,y);turning.push({g,ratio,offset});return g;};
 // Mesh phase for an external pair: driver tooth at angle a, direction to the driven gear φ.
 const mate=(a,phi,driver,driven)=>({ratio:-driver/driven,offset:phi+Math.PI+Math.PI/driven-(a-phi)*driver/driven});

 // ── Main shaft, two spherical-roller bearing housings and rotor lock ──
 const shaft=part('shaft',[0,1.2,1]);
 {
  const b=d.batch(spin(shaft,0,sy,1));
  // Hollow forged shaft: stepped bearing seats, tapering toward the gearbox.
  b.lathe([[.10,1.22],[.21,1.22],[.21,1.70],[.26,1.76],[.26,2.24],[.245,2.32],[.29,2.94],[.31,2.98],[.31,3.42],[.29,3.46],[.29,3.80],[.10,3.80]],'steel',[0,0,0],{closed:true});
  // Shrink disc clamping the shaft into the gearbox carrier hub.
  for(const z of [1.50,1.60])b.arc(.37,.27,.07,'dark',[0,0,z]);
  b.arc(.33,.27,.03,'steel',[0,0,1.55]).bolts(14,.32,'steel',[0,0,1.645],{r:.024});
  // Rotor lock disc: a pin on the front bearing housing enters one of these holes for service.
  b.disc(.58,.29,.045,'steel',[0,0,3.52],{n:12,R:.50,r:.042});
  b.flush('main-shaft');
 }
 function pillowBlock(zb,rs,w,lockPin){
  const b=d.batch(shaft),ro=rs+.27,cut={start:deg(100),sweep:deg(270)},skip=[deg(10),deg(100)];
  b.arc(ro,rs+.14,w,'paint',[0,sy,zb],cut);
  b.arc(rs+.14,rs+.105,w*.72,'steel',[0,sy,zb],cut);
  b.arc(rs+.045,rs,w*.72,'steel',[0,sy,zb]);
  // Two rows of rollers and their cage, visible through the cut.
  for(const s of [-1,1])for(let i=0;i<20;i++){const a=i*TAU/20+(s>0?TAU/40:0),r=rs+.075;b.zcyl(.027,w*.27,'steel',[r*Math.cos(a),sy+r*Math.sin(a),zb+s*w*.17],{n:10});}
  b.arc(rs+.088,rs+.062,.022,'brass',[0,sy,zb]);
  for(const s of [-1,1]){b.arc(rs+.215,rs+.015,.035,'dark',[0,sy,zb+s*(w/2+.0175)],cut);b.bolts(12,rs+.175,'steel',[0,sy,zb+s*(w/2+.04)],{skip});}
  // Cast pedestal bolted to the bedplate.
  const top=sy-ro*.55;
  b.poly([[-.66,floor+.06],[.66,floor+.06],[.66,floor+.17],[.46,floor+.17],[ro*.82,top],[-ro*.82,top],[-.46,floor+.17],[-.66,floor+.17]],w*.86,'paint',[0,0,zb]);
  b.box(1.40,.06,w+.34,'steel',[0,floor+.03,zb]);
  for(const sx of [-1,1]){
   b.poly([[sx*.64,floor+.17],[sx*.50,floor+.17],[sx*ro*.74,top+.04]],.05,'paint',[0,0,zb+w*.43+.02]);
   b.poly([[sx*.64,floor+.17],[sx*.50,floor+.17],[sx*ro*.74,top+.04]],.05,'paint',[0,0,zb-w*.43-.02]);
   for(const sz of [-1,1])b.cyl(.045,.05,'steel',[sx*.57,floor+.195,zb+sz*w*.2],[0,0,0],{n:6});
  }
  // Temperature sensor and automatic greaser.
  b.cyl(.022,.10,'brass',[-ro*.707-.02,sy+ro*.707+.02,zb],[0,0,deg(45)]);
  b.cyl(.05,.15,'white',[-.56,floor+.42,zb]).cyl(.054,.035,'dark',[-.56,floor+.51,zb]).box(.05,.12,.07,'steel',[-.50,floor+.30,zb]);
  if(lockPin){const a=deg(150),x=.50*Math.cos(a),y=sy+.50*Math.sin(a),z=zb+w/2;b.zcyl(.07,.085,'dark',[x,y,z+.04]).zcyl(.034,.03,'steel',[x,y,z+.085]).box(.09,.07,.06,'dark',[x-.07,y+.07,z+.035]);}
  b.flush(lockPin?'main-bearing-front':'main-bearing-rear');
  k.line(shaft,[[-ro*.707-.06,sy+ro*.707+.06,zb],[-ro-.08,sy+.2,zb],[-.62,floor+.3,zb+.05]],.009,'rubber');
  k.line(shaft,[[-.56,floor+.53,zb],[-.5,sy-.1,zb+.02],[-ro*.92,sy+ro*.3,zb]],.008,'brass');
 }
 pillowBlock(2.0,.26,.38,false);pillowBlock(3.2,.31,.42,true);

 // ── Gearbox: one planetary stage and two helical parallel stages ──
 // The gear train is its own group so the exploded view lifts it clear of the housing.
 const gear=part('gearbox',[-3.8,1.3,0]),train=part('gearbox',[-3.8,3.1,0]);
 const planetCut=[deg(-20),deg(100)],planetKept={start:deg(100),sweep:deg(240)};
 const d1=.44+T.pinion1*(.44/T.wheel1),d2=.40+T.pinion2*(.40/T.wheel2);
 // Intermediate shaft sits where both centre distances are satisfied (upper solution).
 const D=Math.hypot(.3,.2),along=(d1*d1-d2*d2+D*D)/(2*D),off=Math.sqrt(d1*d1-along*along);
 const ix=along*.3/D-off*.2/D,iy=along*.2/D+off*.3/D,helix=.2;
 {
  const b=d.batch(gear);
  // Planetary casing with bolted ring-gear section and front seal boss.
  b.lathe([[.31,1.42],[.37,1.42],[.37,1.34],[.71,1.10],[.80,1.06],[.80,1.00],[.75,1.00],[.75,.64],[.82,.64],[.82,.55],[.70,.55],[.70,.98],[.66,1.04],[.34,1.27],[.31,1.30]],'paint',[0,sy,0],{...planetKept,closed:true,caps:true});
  b.bolts(28,.775,'steel',[0,sy,1.075],{skip:planetCut}).bolts(28,.785,'steel',[0,sy,.655],{skip:planetCut});
  b.add(ringGearGeometry(T.ring,.60,.70,.34,{phase:Math.PI/T.ring,cut:planetCut}),'steel',[0,sy,.82]);
  // Cast parallel-stage housing wrapped around the three shaft centres and an oil sump.
  const outline=grow=>convexHull([...circlePoints([0,0],.56+grow),...circlePoints([ix,iy],.52+grow),...circlePoints([gx,.2],.31+grow),[-.5-grow,-.62-grow],[.5+grow,-.62-grow]]);
  const centre=[.03,.22],cut=[deg(-42),deg(96)],angle=p=>Math.atan2(p[1]-centre[1],p[0]-centre[0]);
  const kept=points=>points.filter(p=>!inSector(angle(p),cut[0],cut[1])).sort((a,b)=>((angle(a)-cut[1])%TAU+TAU)%TAU-((angle(b)-cut[1])%TAU+TAU)%TAU);
  const outer=outline(0),wall=[...kept(outer),...kept(outline(-.05)).reverse()];
  b.poly(wall,.89,'paint',[0,sy,.105]);
  b.poly(outer,.05,'paint',[0,sy,-.315]);
  b.poly([...kept(outer),centre],.05,'paint',[0,sy,.525]);
  // Internal web carrying the high-speed shaft's front bearing.
  b.box(.30,.86,.04,'paint',[gx,sy-.19,.13]).arc(.14,.075,.07,'steel',[gx,gy,.13]);
  // Bearing covers and output seal on the rear wall, intermediate cover on the front wall.
  for(const [x,y] of [[0,0],[ix,iy]]){b.zcyl(.17,.05,'dark',[x,sy+y,-.365]);b.bolts(6,.135,'steel',[x,sy+y,-.395],{r:.018,h:.02});}
  b.arc(.15,.075,.06,'dark',[gx,gy,-.37]).bolts(6,.125,'steel',[gx,gy,-.405],{r:.016,h:.02});
  b.zcyl(.15,.05,'dark',[ix,sy+iy,.575]).bolts(6,.118,'steel',[ix,sy+iy,.605],{r:.016,h:.02});
  // Breather, lifting lugs, oil sight glass and drain.
  b.cyl(.028,.10,'steel',[ix-.22,sy+iy+.50,.1]).cyl(.05,.045,'dark',[ix-.22,sy+iy+.565,.1]);
  for(const z of [-.2,.4])b.box(.05,.13,.11,'steel',[ix-.34,sy+iy+.44,z],[0,0,deg(35)]);
  b.zcyl(.055,.02,'brass',[-.34,sy-.44,-.35]).zcyl(.04,.022,'white',[-.34,sy-.44,-.352]).zcyl(.03,.05,'brass',[.2,sy-.58,-.36],{n:6});
  // Torque arms on elastomer bushings react the drive torque into the bedplate.
  for(const sx of [-1,1]){
   b.poly([[sx*.62,sy+.20],[sx*1.08,sy+.14],[sx*1.08,sy-.14],[sx*.62,sy-.20]],.20,'paint',[0,0,.70]);
   b.arc(.17,.10,.26,'paint',[sx*1.08,sy,.70]).arc(.10,.05,.28,'rubber',[sx*1.08,sy,.70]).zcyl(.05,.48,'steel',[sx*1.08,sy,.70]);
   for(const sz of [-1,1])b.poly([[sx*.90,floor+.05],[sx*1.26,floor+.05],[sx*1.21,sy+.13],[sx*.95,sy+.13]],.045,'dark',[0,0,.70+sz*.19]);
   b.box(.46,.05,.40,'steel',[sx*1.08,floor+.025,.70]);
   for(const dx of [-.17,.17])for(const dz of [-.1,.1])b.cyl(.03,.035,'steel',[sx*1.08+dx,floor+.065,.70+dz],[0,0,0],{n:6});
  }
  // Lubrication skid: motor-driven pump and filter feeding the bearing/gear sprays.
  b.box(.34,.05,.86,'steel',[-1.32,floor+.025,-.06]);
  b.zcyl(.11,.30,'dark',[-1.32,floor+.19,.18]).zcyl(.118,.05,'steel',[-1.32,floor+.19,.355]);
  for(let i=0;i<12;i++){const a=i*TAU/12;b.box(.02,.012,.26,'dark',[-1.32+.118*Math.cos(a),floor+.19+.118*Math.sin(a),.17],[0,0,a]);}
  b.box(.07,.07,.10,'dark',[-1.32,floor+.33,.16]).box(.20,.20,.16,'steel',[-1.32,floor+.19,-.06]);
  b.cyl(.085,.34,'steel',[-1.32,floor+.24,-.33]).cyl(.095,.06,'dark',[-1.32,floor+.44,-.33]).cyl(.03,.03,'brass',[-1.32,floor+.485,-.33],[0,0,0],{n:6});
  b.box(.16,.06,.12,'steel',[ix-.30,sy+iy+.50,-.12]);
  b.flush('gearbox-housing');
  k.line(gear,[[-.42,sy-.62,.0],[-.85,floor+.35,-.03],[-1.20,floor+.19,-.06]],.03,'rubber');
  k.line(gear,[[-1.32,floor+.19,-.15],[-1.32,floor+.10,-.24],[-1.32,floor+.12,-.33]],.024,'rubber');
  k.line(gear,[[-1.32,floor+.47,-.33],[-1.12,sy+.25,-.40],[-.70,sy+iy+.25,-.30],[ix-.32,sy+iy+.53,-.12]],.02,'rubber');
  for(const [x,y,z] of [[ix,sy+iy+.50,-.25],[.1,sy+iy+.36,-.30]])k.line(gear,[[ix-.26,sy+iy+.52,-.12],[x-.06,y+.06,z+.06],[x,y,z]],.009,'brass');
 }
 // Planet carrier turns with the main shaft.
 const alpha0=[0,TAU/3,2*TAU/3],carrier=spin(train,0,sy,1);
 {
  const b=d.batch(carrier);
  b.arc(.47,.17,.035,'dark',[0,0,.625]).arc(.27,.215,.64,'dark',[0,0,1.32]).arc(.27,.10,.035,'dark',[0,0,1.02]);
  for(const a of alpha0){
   const x=.375*Math.cos(a),y=.375*Math.sin(a);
   b.box(.30,.15,.035,'dark',[x*.6,y*.6,1.02],[0,0,a]).zcyl(.10,.035,'dark',[x,y,1.02]).zcyl(.055,.44,'steel',[x,y,.82]);
  }
  b.flush('planet-carrier');
  for(const a of alpha0){
   const g=d.pivot(carrier,.375*Math.cos(a),.375*Math.sin(a));turning.push({g,ratio:-T.ring/T.planet,offset:a});
   d.batch(g).gear(T.planet,.225,.30,'steel',[0,0,.82],{bore:.055}).arc(.075,.055,.31,'brass',[0,0,.82]).flush('planet-gear');
  }
 }
 // Sun pinion and first parallel wheel share one hollow shaft.
 const sunPhase=Math.PI/T.sun,sunRatio=1+T.ring/T.sun;
 d.batch(spin(train,0,sy,sunRatio,sunPhase))
  .gear(T.sun,.15,.36,'steel',[0,0,.82]).zcyl(.085,1.28,'steel',[0,0,.34])
  .gear(T.wheel1,.44,.20,'steel',[0,0,.30],{bore:.085,helix,holes:{n:6,R:.27,r:.075}}).arc(.14,.085,.26,'steel',[0,0,.30])
  .flush('sun-shaft');
 // wheel1 → pinion1 on the intermediate shaft, wheel2 → pinion2 on the high-speed shaft.
 const phi1=Math.atan2(iy,ix),m1=mate(sunPhase,phi1,T.wheel1,T.pinion1);
 const inter={ratio:m1.ratio*sunRatio,offset:m1.offset};
 d.batch(spin(train,ix,sy+iy,inter.ratio,inter.offset))
  .zcyl(.075,.80,'steel',[0,0,.105]).gear(T.pinion1,T.pinion1*(.44/T.wheel1),.22,'steel',[0,0,.30],{helix:-helix})
  .gear(T.wheel2,.40,.20,'steel',[0,0,-.04],{bore:.075,helix,holes:{n:5,R:.24,r:.07}}).arc(.13,.075,.26,'steel',[0,0,-.04])
  .flush('intermediate-shaft');
 const phi2=Math.atan2(.2-iy,gx-ix),m2=mate(inter.offset,phi2,T.wheel2,T.pinion2);
 const fast={ratio:m2.ratio*inter.ratio,offset:m2.offset};
 // High-speed shaft, brake-disc hub seat and the flexible coupling to the generator.
 d.batch(spin(train,gx,gy,fast.ratio,fast.offset))
  .gear(T.pinion2,.15,.22,'steel',[0,0,-.04],{helix:-helix}).zcyl(.07,.80,'steel',[0,0,-.30])
  .zcyl(.16,.03,'steel',[0,0,-.715]).disc(.19,.07,.012,'brass',[0,0,-.74],{n:6,R:.145,r:.02}).bolts(6,.145,'steel',[0,0,-.755],{r:.02,h:.03})
  .arc(.115,.095,.32,'dark',[0,0,-.92])
  .disc(.19,.07,.012,'brass',[0,0,-1.10],{n:6,R:.145,r:.02}).bolts(6,.145,'steel',[0,0,-1.085],{r:.02,h:.03,phase:TAU/12}).zcyl(.16,.03,'steel',[0,0,-1.125]).zcyl(.11,.12,'steel',[0,0,-1.20])
  .flush('high-speed-shaft');

 // ── High-speed disc brake ──
 const brake=part('brake',[3.5,1.4,0]),pad=0xb46b41;
 d.batch(spin(brake,gx,gy,fast.ratio,fast.offset))
  .disc(.40,.075,.04,'steel',[0,0,-.58],{n:8,R:.27,r:.045}).zcyl(.13,.14,'dark',[0,0,-.54]).bolts(8,.10,'steel',[0,0,-.615],{r:.016,h:.02})
  .flush('brake-disc');
 {
  const b=d.batch(brake);
  for(const a of [deg(110),deg(215)]){
   const c=Math.cos(a),s=Math.sin(a),at=r=>[gx+r*c,gy+r*s],rot=[0,0,a];
   for(const side of [-1,1]){
    b.box(.20,.26,.09,pad,[...at(.33),-.58+side*.085],rot).box(.16,.22,.018,'rubber',[...at(.32),-.58+side*.031],rot);
    b.zcyl(.055,.05,'steel',[...at(.33),-.58+side*.15]);
   }
   b.box(.07,.26,.26,pad,[...at(.455),-.58],rot).box(.10,.20,.16,'steel',[...at(.46),-.42],rot);
   b.cyl(.016,.05,'brass',[...at(.50),-.665],[0,0,a-HALF]);
  }
  b.flush('brake-calipers');
  const [ax,ay]=[gx+.54*Math.cos(deg(110)),gy+.54*Math.sin(deg(110))],[bx,by]=[gx+.54*Math.cos(deg(215)),gy+.54*Math.sin(deg(215))];
  k.line(brake,[[ax,ay,-.665],[ax-.05,ay+.12,-.72],[-.35,sy+1.0,-.62]],.012,'rubber');
  k.line(brake,[[bx,by,-.665],[bx-.16,by+.1,-.74],[-.52,sy+.5,-.70],[-.35,sy+1.0,-.62]],.012,'rubber');
 }

 // ── Doubly-fed induction generator ──
 // The rotor withdraws along the shaft axis in the exploded view, as it would in a workshop.
 const generator=part('generator',[0,1.8,-3]),rotorGroup=part('generator',[0,1.8,-1.1]),frame=0x52847e,zc=-1.98,coreLen=.66;
 const frameKept={start:deg(50),sweep:deg(260)},coreKept={start:deg(32),sweep:deg(296)},coreCut=[deg(-32),deg(32)];
 {
  const b=d.batch(generator);
  // Frame barrel, end rings and cooling ribs (left clear under the cooler and at the feet).
  b.arc(.64,.60,1.12,frame,[gx,gy,-1.96],frameKept);
  for(const z of [-1.42,-2.50])b.arc(.67,.60,.04,frame,[gx,gy,z],frameKept);
  for(let i=0;i<=28;i++){const a=deg(52+i*256/28);if(inSector(a,deg(62),deg(118))||inSector(a,deg(226),deg(314)))continue;b.box(.045,.012,1.04,frame,[gx+.655*Math.cos(a),gy+.655*Math.sin(a),-1.96],[0,0,a]);}
  // End shields with bearing housings.
  b.lathe([[.09,-1.31],[.20,-1.31],[.20,-1.335],[.62,-1.345],[.66,-1.36],[.66,-1.40],[.09,-1.40]],frame,[gx,gy,0],{closed:true});
  b.lathe([[.09,-2.52],[.66,-2.52],[.66,-2.56],[.62,-2.575],[.30,-2.59],[.09,-2.59]],frame,[gx,gy,0],{closed:true});
  b.bolts(14,.60,'steel',[gx,gy,-1.335],{r:.02}).bolts(14,.60,'steel',[gx,gy,-2.585],{r:.02});
  b.arc(.17,.085,.035,'dark',[gx,gy,-1.295]).bolts(6,.14,'steel',[gx,gy,-1.27],{r:.014,h:.02});
  // Laminated stator core: thin stacked rings read as laminations on the cut faces.
  for(let i=0;i<13;i++)b.arc(.60,.43,coreLen/13-.006,'core',[gx,gy,zc-coreLen/2+(i+.5)*coreLen/13],coreKept);
  // Stator slot conductors along the bore.
  for(let i=0;i<36;i++){const a=i*TAU/36+TAU/72;if(inSector(a,coreCut[0],coreCut[1]))continue;b.box(.045,.036,coreLen+.02,'copper',[gx+.447*Math.cos(a),gy+.447*Math.sin(a),zc],[0,0,a]);}
  // End windings at both ends, laced and tied.
  for(const s of [-1,1]){
   const z0=zc+s*coreLen/2,z1=z0+s*.13;
   b.lathe([[.45,z0],[.57,z0],[.59,z0+s*.02],[.59,z1-s*.02],[.57,z1],[.45,z1],[.435,(z0+z1)/2]],'copper',[gx,gy,0],{...coreKept,closed:true,caps:true});
   for(let i=0;i<36;i++){const a=i*TAU/36;if(inSector(a,coreCut[0],coreCut[1]))continue;const bar=new THREE.BoxGeometry(.014,.022,.15);bar.rotateX(s*.6);b.add(bar,0xd38a52,[gx+.596*Math.cos(a),gy+.596*Math.sin(a),(z0+z1)/2],[0,0,a]);}
   b.arc(.602,.59,.018,'white',[gx,gy,(z0+z1)/2],coreKept);
  }
  // Feet, anti-vibration mounts and welded sub-frame.
  for(const sx of [-1,1]){
   const x=gx+sx*.47;
   b.box(.20,.05,1.0,frame,[x,gy-.625,-1.96]).box(.06,.22,1.0,frame,[x-sx*.04,gy-.51,-1.96]);
   for(const z of [-1.60,-2.32]){b.cyl(.075,.07,'rubber',[x,gy-.685,z]).cyl(.09,.014,'steel',[x,gy-.727,z]).cyl(.03,.04,'steel',[x,gy-.585,z],[0,0,0],{n:6});}
   b.box(.16,.14,1.30,'dark',[x,gy-.804,-1.96]);
   for(const z of [-1.42,-2.50])b.box(.12,Y+.626-floor,.12,'dark',[x,(Y+.626+floor)/2,z]).box(.24,.03,.24,'steel',[x,floor+.015,z]);
  }
  for(const z of [-1.42,-2.50])b.box(.94,.09,.09,'dark',[gx,gy-.82,z]);
  // Top-mounted air-to-air cooler: tube bundle left open toward the aisle, with its fan.
  const cy=gy+.85,cz=-1.77;
  b.box(.80,.025,.66,'polymer',[gx,cy-.18,cz]).box(.80,.025,.66,'polymer',[gx,cy+.18,cz]).box(.025,.36,.66,'polymer',[gx-.39,cy,cz]);
  for(const z of [cz-.32,cz+.32])b.box(.80,.385,.025,'polymer',[gx,cy,z]);
  for(const z of [cz-.32,cz+.32])b.box(.03,.36,.03,'polymer',[gx+.385,cy,z]);
  for(let i=0;i<6;i++)for(let j=0;j<3;j++)b.zcyl(.027,.70,'steel',[gx-.30+i*.12,cy-.105+j*.105,cz],{n:12});
  for(const z of [-1.52,-2.02])b.box(.50,.07,.14,frame,[gx,gy+.635,z]);
  b.arc(.17,.155,.12,'dark',[gx,cy,-1.375]).zcyl(.055,.09,'dark',[gx,cy,-1.37]);
  for(let i=0;i<5;i++){const a=i*TAU/5,blade=new THREE.BoxGeometry(.10,.045,.008);blade.rotateX(.5);b.add(blade,'white',[gx+.10*Math.cos(a),cy+.10*Math.sin(a),-1.37],[0,0,a]);}
  b.torus(.10,.006,'steel',[gx,cy,-1.31]).torus(.155,.006,'steel',[gx,cy,-1.31]).box(.32,.008,.008,'steel',[gx,cy,-1.31]).box(.008,.32,.008,'steel',[gx,cy,-1.31]);
  // Stator terminal box; its three bushings take the leads to the transformer.
  b.box(.56,.24,.32,'dark',[gx,gy+.76,-2.33]).box(.60,.02,.36,'steel',[gx,gy+.885,-2.33]);
  for(const sx of [-1,1])for(const sz of [-1,1])b.cyl(.014,.02,'steel',[gx+sx*.27,gy+.90,-2.33+sz*.15],[0,0,0],{n:6});
  b.xcyl(.035,.06,'brass',[gx-.31,gy+.74,-2.33],{n:6});
  // Slip-ring enclosure at the non-drive end, cut open toward the aisle.
  b.arc(.30,.28,.31,'polymer',[gx,gy,-2.745],{start:deg(60),sweep:deg(240)}).disc(.30,.075,.02,'polymer',[gx,gy,-2.91]).bolts(8,.26,'steel',[gx,gy,-2.925],{r:.014,h:.02});
  for(const z of [-2.67,-2.74,-2.81])for(const a of [deg(135),deg(225)]){
   const c=Math.cos(a),s=Math.sin(a);
   b.box(.07,.05,.045,'brass',[gx+.20*c,gy+.20*s,z],[0,0,a]).box(.05,.034,.032,'rubber',[gx+.155*c,gy+.155*s,z],[0,0,a]);
  }
  for(const a of [deg(135),deg(225)])b.zcyl(.012,.30,'steel',[gx+.245*Math.cos(a),gy+.245*Math.sin(a),-2.745]);
  b.box(.30,.12,.24,'dark',[gx,gy+.355,-2.745]);
  // Speed encoder, nameplate and lifting eyes.
  b.zcyl(.07,.06,'dark',[gx,gy,-2.95]).box(.012,.11,.18,'white',[gx-.648,gy,-1.75]);
  for(const z of [-1.52,-2.40])b.torus(.045,.014,'steel',[gx+.66*Math.cos(deg(128)),gy+.66*Math.sin(deg(128)),z],[HALF,0,0],{n:16});
  b.flush('generator-stator');
 }
 // Wound rotor, shaft-mounted fan and slip rings turn with the high-speed shaft.
 d.batch(spin(rotorGroup,gx,gy,fast.ratio,fast.offset))
  .lathe([[0,-1.22],[.075,-1.22],[.075,-1.46],[.10,-1.48],[.10,-2.52],[.06,-2.54],[.06,-2.92],[0,-2.92]],'steel')
  .zcyl(.398,coreLen,'core',[0,0,zc])
  .add(rotorBars(coreLen),'copper',[0,0,zc])
  .lathe([[.30,zc+coreLen/2],[.385,zc+coreLen/2],[.385,zc+coreLen/2+.12],[.30,zc+coreLen/2+.12]],'copper',[0,0,0],{closed:true})
  .lathe([[.30,zc-coreLen/2],[.385,zc-coreLen/2],[.385,zc-coreLen/2-.12],[.30,zc-coreLen/2-.12]],'copper',[0,0,0],{closed:true})
  .arc(.392,.385,.05,'steel',[0,0,zc+coreLen/2+.06]).arc(.392,.385,.05,'steel',[0,0,zc-coreLen/2-.06])
  .disc(.36,.10,.014,'steel',[0,0,-1.49]).add(fanBlades(),'white',[0,0,-1.455])
  .zcyl(.10,.24,'dark',[0,0,-2.74])
  .arc(.13,.10,.04,'brass',[0,0,-2.67]).arc(.13,.10,.04,'brass',[0,0,-2.74]).arc(.13,.10,.04,'brass',[0,0,-2.81])
  .arc(.15,.10,.012,'white',[0,0,-2.635]).arc(.15,.10,.012,'white',[0,0,-2.705]).arc(.15,.10,.012,'white',[0,0,-2.775]).arc(.15,.10,.012,'white',[0,0,-2.845])
  .flush('generator-rotor');
 function rotorBars(len){
  const parts=[];
  for(let i=0;i<30;i++){const a=i*TAU/30,g=new THREE.BoxGeometry(.02,.03,len+.01);g.rotateZ(a);g.translate(.392*Math.cos(a),.392*Math.sin(a),0);parts.push(g.toNonIndexed());}
  return mergeBoxes(parts);
 }
 function fanBlades(){
  const parts=[];
  for(let i=0;i<14;i++){const a=i*TAU/14,g=new THREE.BoxGeometry(.14,.012,.055);g.rotateZ(a+.35);g.translate(.28*Math.cos(a),.28*Math.sin(a),0);parts.push(g.toNonIndexed());}
  return mergeBoxes(parts);
 }
 function mergeBoxes(list){
  const count=list.reduce((n,g)=>n+g.attributes.position.count,0),geo=new THREE.BufferGeometry();
  for(const name of ['position','normal','uv']){const size=name==='uv'?2:3,array=new Float32Array(count*size);let o=0;for(const g of list){array.set(g.attributes[name].array,o);o+=g.attributes[name].array.length;}geo.setAttribute(name,new THREE.BufferAttribute(array,size));}
  return geo;
 }
 // Rotor leads leave the slip-ring enclosure; stator leads leave the main terminal box.
 const rotorTerminals=[],statorTerminals=[];
 for(let i=0;i<3;i++){
  const rotor=[gx-.09+i*.09,gy+.44,-2.745],stator=[gx-.2+i*.2,gy+.92,-2.33];
  k.terminal(generator,rotor,.03);k.terminal(generator,stator,.055);rotorTerminals.push(rotor);statorTerminals.push(stator);
 }
 const setAngle=angle=>{for(const {g,ratio,offset} of turning)g.rotation.z=offset+ratio*angle;};
 setAngle(0);
 return {setAngle,rotorTerminals,statorTerminals,turning};
}
