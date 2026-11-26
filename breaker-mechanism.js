import * as THREE from 'three';

// Original schematic inspired by the user's spring/motor reference.
export function createBreakerMechanism(k,by,bz,label){
 const {part,box,cyl,ring,helix,beam}=k,z=bz+.19,springs=[];
 const closing=part('closingSpring',[-.65,1.1,.7],[-.57,by+.55,z]);
 const opening=part('openingSpring',[-.65,-.1,.9],[-.57,by-.65,z]);
 function spring(g,x,bottom,height,r,wire,color,name){
  const mesh=helix(g,{r,height,turns:name==='closing'?7:6,wire,pos:[x,bottom+height/2,z],mat:color});
  cyl(g,r+.05,.045,'steel',[x,bottom-.025,z]);const cap=cyl(g,r+.05,.045,'steel',[x,bottom+height+.025,z]);
  for(const dx of [-r-.09,r+.09]){cyl(g,.022,height+.13,'steel',[x+dx,bottom+height/2,z]);for(const y of [bottom-.045,bottom+height+.07])cyl(g,.043,.035,'dark',[x+dx,y,z],[0,0,0],.043,6);}
  box(g,r*2+.24,.065,.23,'dark',[x,bottom+height+.08,z-.035]);
  const follower=box(g,.1,.15,.12,'steel',[x,bottom+height+.10,z]);
  const item={mesh,cap,follower,baseY:bottom,height,name};springs.push(item);return item;
 }
 spring(closing,-.57,by+.17,.61,.155,.022,0xb93e32,'closing');
 spring(opening,-.57,by-.87,.46,.14,.020,0x356db0,'opening');
 label(closing,'CLOSING SPRING',.65,.07,[-.57,by+.96,z+.03]);label(opening,'OPENING SPRING',.65,.07,[-.57,by-.99,z+.03]);
 const motor=part('chargingMotor',[.9,.6,1.1],[.26,by+.6,z]);
 cyl(motor,.145,.40,'steel',[.27,by+.57,bz-.01],[0,0,Math.PI/2]);for(const x of [.06,.48])cyl(motor,.158,.04,'dark',[x,by+.57,bz-.01],[0,0,Math.PI/2]);
 for(let i=0;i<10;i++){const a=i*Math.PI/5;const fin=box(motor,.30,.015,.035,'steel',[.28,by+.57+.15*Math.cos(a),bz-.01+.15*Math.sin(a)]);fin.rotation.x=a;}
 box(motor,.27,.12,.24,'dark',[.28,by+.35,bz-.01]);box(motor,.16,.105,.14,'dark',[.3,by+.77,bz-.01]);box(motor,.16,.28,.28,'paint',[-.035,by+.57,bz-.01]);
 function gear(x,y,r,teeth){const hub=new THREE.Group();hub.userData.partId='chargingMotor';motor.add(hub);hub.position.set(x,y,z);const disk=cyl(motor,r,.055,'steel',[x,y,z],[Math.PI/2,0,0]);hub.attach(disk);for(let i=0;i<teeth;i++){const a=i*Math.PI*2/teeth;const tooth=box(motor,r*.20,.04,.06,'steel',[x+r*Math.cos(a),y+r*Math.sin(a),z],.006);tooth.rotation.z=a;hub.attach(tooth);}const spoke=box(motor,r*1.4,.025,.065,'brass',[x,y,z+.005]);hub.attach(spoke);cyl(motor,.04,.09,'dark',[x,y,z]);return hub;}
 const pinion=gear(.18,by+.52,.075,12),wheel=gear(-.095,by+.52,.19,22);
 label(motor,'CHARGING MOTOR',.69,.07,[.22,by+.94,z+.03]);
 const camGroup=part('drive',[0,.25,1.05],[-.57,by-.07,z]);
 box(camGroup,1.43,1.95,.035,'steel',[-.32,by,bz-.34]);
 for(const x of [-1.04,.48])box(camGroup,.055,1.86,.085,'dark',[x,by,bz-.24]);
 const cam=cyl(camGroup,.14,.075,'brass',[-.57,by-.08,z],[Math.PI/2,0,0]);const arm=beam(camGroup,[-.57,by-.08,z+.065],[-1.015,by-.20,z+.065],.06,'steel');
 // Each solenoid pushes a bell crank. A pinned tie rod turns a separate
 // spring-loaded sear; the sear restrains a roller, rather than carrying coil force.
 const coils=[];for(const [id,y,color,name,catchY,noseX]of [
  ['closeCoil',by-.15,0x356db0,'CLOSE COIL',by+.555,-.385],
  ['tripCoil',by-.62,0xb93e32,'TRIP COIL',by-.08,-.43]]){
  const g=part(id,[1.1,id==='closeCoil'?.1:-.45,1.1],[.18,y,z]);box(g,.28,.3,.035,'dark',[.18,y,z-.12]);cyl(g,.071,.20,'dark',[.18,y,z]);
  const winding=helix(g,{r:.08,height:.18,turns:16,wire:.008,pos:[.18,y,z],mat:color});for(const dy of [-.115,.115])cyl(g,.105,.035,'steel',[.18,y+dy,z]);
  const plunger=cyl(g,.036,.13,'steel',[.18,y+.16,z]);
  const pivotX=-.04,pivotY=y+.225,front=z+.16;
  const pivot=(x,yy)=>{box(g,.11,.12,.09,'dark',[x,yy,z-.015]);cyl(g,.045,.26,'steel',[x,yy,z+.075],[Math.PI/2,0,0]);cyl(g,.057,.025,'brass',[x,yy,front+.035],[Math.PI/2,0,0]);};
  pivot(pivotX,pivotY);pivot(pivotX,catchY);
  const input=beam(g,[pivotX,pivotY,front],[.18,pivotY,front],.045,'steel');
  const crank=beam(g,[pivotX,pivotY,front],[-.18,pivotY,front],.045,'steel');
  const sear=beam(g,[pivotX,catchY,front],[noseX,catchY,front],.055,'steel');
  const tie=beam(g,[-.18,pivotY,front],[-.18,catchY,front],.025,'brass');
  const shoe=box(g,.09,.04,.23,'steel',[.18,pivotY, z+.07]);
  const joints=[0,1].map(()=>cyl(g,.037,.08,'brass',[-.18,pivotY,front],[Math.PI/2,0,0]));
  const hook=box(g,.055,.035,.07,'dark',[noseX,catchY,front]);
  // Visible torsion return spring around the fixed sear pivot.
  const returnSpring=helix(g,{r:.065,height:.06,turns:4,wire:.009,pos:[pivotX,catchY,front],mat:'brass'});returnSpring.rotation.x=Math.PI/2;
  beam(g,[pivotX+.065,catchY,front],[pivotX+.065,catchY-.10,front],.014,'brass');
  label(g,id==='closeCoil'?'CLOSE LATCH':'TRIP LATCH',.43,.06,[-.20,catchY+.10,front+.04]);
  for(const x of [.11,.25]){box(g,.055,.05,.07,'dark',[x,y-.14,z+.03]);k.terminal(g,[x,y-.15,z+.07],.011,[0,0,1]);}
  label(g,name,.40,.065,[.22,y-.235,z+.02]);
  coils.push({id,group:g,plunger,baseY:y+.16,winding,pivotX,pivotY,catchY,noseX,front,input,crank,sear,tie,shoe,joints,hook});
 }
 // Rollers on the stored-energy follower and on the operating cam are caught
 // by the separate close/trip sears. These belong to their driven assemblies.
 const closeRoller=cyl(closing,.037,.23,'brass',[-.385,by+.555,z+.08],[Math.PI/2,0,0]);
 const closeBracket=beam(closing,[-.57,by+.555,z+.08],[-.385,by+.555,z+.08],.04,'steel');
 const tripRoller=cyl(camGroup,.037,.23,'brass',[-.43,by-.08,z+.08],[Math.PI/2,0,0]);
 const rodGroup=part('operatingRod',[-1.1,.25,1.05],[-1.015,by+.1,z]);const rod=cyl(rodGroup,.054,1.80,'steel',[-1.015,by+.14,z+.065]);
 for(const y of [by-.55,by+.70]){const bracket=part('drive',[0,.25,1.05]);box(bracket,.22,.09,.18,'dark',[-1.015,y,z+.045]);ring(bracket,.074,.021,'steel',[-1.015,y,z+.065]);}
 label(rodGroup,'OPERATING ROD',.63,.065,[-.99,by+.87,z+.08]);
 const rodPin=cyl(rodGroup,.075,.12,'brass',[-1.015,by-.20,z+.065],[Math.PI/2,0,0]);
 const springLink=beam(camGroup,[-.57,by-.35,z],[-.57,by-.22,z],.055,'steel');
 const follower=beam(camGroup,[-.57,by+.74,z],[-.15,by+.52,z],.045,'steel');
 const camPin=cyl(camGroup,.035,.10,'steel',[-.57,by-.08,z+.07],[Math.PI/2,0,0]);
 const up=new THREE.Vector3(0,1,0);function link(mesh,a,b){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b);mesh.position.copy(p).add(q).multiplyScalar(.5);mesh.scale.y=p.distanceTo(q)/mesh.geometry.parameters.height;mesh.quaternion.setFromUnitVectors(up,q.sub(p).normalize());}
 function camAngleAt(position){
  const dx=-.445,dy=-.12-.28*position,d=Math.hypot(dx,dy);
  const a=(.14*.14-.50*.50+d*d)/(2*d),h=Math.sqrt(Math.max(0,.14*.14-a*a));
  return Math.atan2(a*dy/d+h*dx/d,a*dx/d-h*dy/d);
 }
 const closedCamAngle=camAngleAt(0);
 function pose(s){
  for(const item of springs){const compression=item.name==='closing'?.25*s.charge:.19*(1-s.position),height=item.height-compression;item.mesh.scale.y=height/item.height;item.mesh.position.y=item.baseY+height/2;item.cap.position.y=item.baseY+height+.025;item.follower.position.y=item.baseY+height+.1;}
  pinion.rotation.z=s.motorAngle;wheel.rotation.z=-s.motorAngle*12/22;
  const rodY=by-.20-.28*s.position;rod.position.y=by+.14-.28*s.position;rodPin.position.y=rodY;
  // Circle intersection: a fixed-radius cam pin and a rigid 0.50 connecting arm.
  const cx=-.57,cy=by-.08,dx=-1.015-cx,dy=rodY-cy,d=Math.hypot(dx,dy),r=.14,length=.50;
  const a=(r*r-length*length+d*d)/(2*d),h=Math.sqrt(Math.max(0,r*r-a*a));
  const px=cx+a*dx/d-h*dy/d,py=cy+a*dy/d+h*dx/d;
  cam.rotation.y=Math.atan2(py-cy,px-cx);camPin.position.set(px,py,z+.07);
  link(arm,[px,py,z+.065],[-1.015,rodY,z+.065]);
  link(springLink,[-.57,springs[1].cap.position.y,z],[-.57,by-.22,z]);link(follower,[-.57,springs[0].cap.position.y,z],[-.15,by+.52,z]);
  closeRoller.position.y=springs[0].cap.position.y;closeBracket.position.y=springs[0].cap.position.y;
  const tripAngle=camAngleAt(s.position)-closedCamAngle;tripRoller.position.set(-.57+.14*Math.cos(tripAngle),by-.08+.14*Math.sin(tripAngle),z+.08);
  for(const c of coils){
   const isClose=c.id==='closeCoil',on=s.coil===(isClose?'close':'trip');
   // The passing roller holds the released sear clear until it has escaped.
   const escaping=s.moving&&(isClose?s.target===0&&s.charge>.8:s.target===1&&s.position<.9);
   const angle=on||escaping?.28:0;
   const point=(x,y)=>[c.pivotX+x*Math.cos(angle),y+x*Math.sin(angle),c.front];
   const inputEnd=point(.22,c.pivotY),lower=point(-.14,c.pivotY),upper=point(-.14,c.catchY),nose=point(c.noseX-c.pivotX,c.catchY);
   link(c.input,[c.pivotX,c.pivotY,c.front],inputEnd);link(c.crank,[c.pivotX,c.pivotY,c.front],lower);
   link(c.sear,[c.pivotX,c.catchY,c.front],nose);link(c.tie,lower,upper);
   c.joints[0].position.set(...lower);c.joints[1].position.set(...upper);c.hook.position.set(...nose);c.hook.rotation.z=angle;
   c.shoe.position.set(inputEnd[0],inputEnd[1],z+.07);c.shoe.rotation.z=angle;
   c.plunger.position.y=c.baseY+.22*Math.sin(angle);
   c.winding.material.emissive.set(on?0x684623:0);c.winding.material.emissiveIntensity=on?.65:0;
  }
 }
 return {pose,springs,coils,arm,motor:pinion,rod,rodPin,rodGroup,camGroup,focusGroups:[closing,opening,motor,...coils.map(c=>c.group),rodGroup]};
}
