import * as THREE from 'three';

// Two bridge stacks share a DC link inside a narrow, longitudinal service cabinet.
export function addWindConverter({k,part,Y}){
 const {box,cyl,beam,line}=k;
 const cabinet=part('converter',[4,.4,-1]),xFront=2.065,xBack=2.88,zFront=-1.18,zRear=-2.90,bottom=Y+.29,top=Y+2.66;
 cabinet.name='converter-cabinet';
 box(cabinet,xBack-xFront,.12,zFront-zRear,'dark',[(xFront+xBack)/2,bottom+.06,(zFront+zRear)/2]);
 box(cabinet,.06,top-bottom,zFront-zRear,'paint',[xBack,(bottom+top)/2,(zFront+zRear)/2]);
 for(const z of [zRear,zFront])box(cabinet,xBack-xFront,top-bottom,.055,'paint',[(xFront+xBack)/2,(bottom+top)/2,z]);
 box(cabinet,xBack-xFront,.065,zFront-zRear,'paint',[(xFront+xBack)/2,top,(zFront+zRear)/2]);
 for(const z of [zRear+.035,zFront-.035])box(cabinet,.055,top-bottom,.065,'steel',[xFront,(bottom+top)/2,z]);
 box(cabinet,.055,.10,zFront-zRear,'steel',[xFront,bottom+.14,(zFront+zRear)/2]);
 // Fixed top and bottom gland plates keep external cables off the moving doors.
 const rotorTerminals=[],gridTerminals=[];
 for(let i=0;i<3;i++){
  const input=[2.42,top+.052,-1.42-i*.18],output=[2.69,top+.052,-2.25-i*.18];
  for(const p of [input,output]){cyl(cabinet,.045,.105,'rubber',p);k.terminal(cabinet,p,.03);}
  rotorTerminals.push(input);gridTerminals.push(output);
 }
 const doors=part('converterDoor',[-2.4,.5,-.7]),doorPivots=[];
 const doorHeight=top-bottom-.16,leafWidth=(zFront-zRear)/2-.025;
 for(const side of [-1,1]){
  const pivot=new THREE.Group();pivot.userData.partId='converterDoor';pivot.name=`converter-door-${side}`;
  pivot.position.set(xFront-.04,bottom+.15,side===1?zFront-.02:zRear+.02);doors.add(pivot);doorPivots.push({pivot,side});
  const z=-side*leafWidth/2;
  box(pivot,.045,doorHeight,leafWidth,'white',[0,doorHeight/2,z]);
  box(pivot,.035,.27,.045,'dark',[-.044,1.04,-side*(leafWidth-.10)]);
  for(const y of [.28,doorHeight-.28])cyl(pivot,.03,.15,'steel',[0,y,0]);
  for(let j=0;j<6;j++)box(pivot,.014,.02,leafWidth*.64,'dark',[-.026,.25+j*.058,z]);
  if(side===1){box(pivot,.025,.18,.24,'dark',[-.032,1.72,z]);box(pivot,.012,.09,.16,0x536e73,[-.052,1.74,z]);}
 }
 const igbt=part('converterIGBT',[-3.5,1.0,-.5]);
 for(const [bank,z]of [['rotor',-1.62],['grid',-2.42]]){
  box(igbt,.13,1.16,.56,'steel',[2.73,Y+1.52,z]).name=`${bank}-heatsink`;
  for(let j=0;j<9;j++)box(igbt,.18,1.14,.022,'steel',[2.72,Y+1.52,z-.24+j*.06]);
  for(let phase=0;phase<3;phase++){
   const y=Y+1.15+phase*.35;
   box(igbt,.16,.25,.46,'dark',[2.54,y,z]).name=`${bank}-igbt-${phase}`;
   box(igbt,.016,.15,.26,'white',[2.451,y,z]);
   for(const dz of [-.18,.18]){cyl(igbt,.025,.035,'steel',[2.435,y,z+dz],[0,0,Math.PI/2],.025,6);k.terminal(igbt,[2.43,y+.07,z+dz],.022,[-1,0,0]);}
   box(igbt,.025,.085,.15,0x3d775b,[2.438,y-.08,z]);k.terminal(igbt,[2.43,y-.04,z+.25],.022,[-1,0,0]);
  }
 }
 const dc=part('converterDCLink',[-3.2,.3,-1.8]);
 for(let i=0;i<6;i++){
  const z=-2.68+i*.255;cyl(dc,.088,.29,0x465772,[2.49,Y+.77,z]);
  for(const dx of [-.035,.035])k.terminal(dc,[2.49+dx,Y+.923,z],.016);
 }
 // Laminated DC bus plates and phase taps with visible bolted joints.
 for(const [x,color]of [[2.27,0xb87e4b],[2.32,0xb78c68]]){
  box(dc,.027,.075,1.48,color,[x,Y+2.03,-2.03]);
  for(const z of [-2.42,-1.62])for(const y of [Y+1.15,Y+1.5,Y+1.85]){
   beam(dc,[x,Y+2.03,z],[x,y+.07,z],.026,color);beam(dc,[x,y+.07,z],[2.43,y+.07,z+(x<2.3?-.18:.18)],.024,color);
   k.terminal(dc,[2.43,y+.07,z+(x<2.3?-.18:.18)],.018,[-1,0,0]);
  }
  beam(dc,[x,Y+2.03,-2.74],[x,Y+.97,-2.74],.024,color);
  beam(dc,[x,Y+.97,-2.74],[2.49+(x<2.3?-.035:.035),Y+.97,-2.74],.024,color);
  for(let i=0;i<6;i++)line(dc,[[2.49+(x<2.3?-.035:.035),Y+.97,-2.74],[2.49+(x<2.3?-.035:.035),Y+.97,-2.68+i*.255],[2.49+(x<2.3?-.035:.035),Y+.923,-2.68+i*.255]],.01,'copper');
 }
 const control=part('converterControl',[-3.3,1.8,.5]);
 box(control,.026,.36,1.27,0x3b755a,[2.71,Y+2.29,-2.02]);
 for(let i=0;i<5;i++){const z=-2.48+i*.22;box(control,.04,.09,.14,'dark',[2.675,Y+2.31,z]);box(control,.045,.06,.13,0x6f8f6c,[2.672,Y+2.17,z]);}
 for(const z of [-2.55,-1.49])cyl(control,.022,.055,'steel',[2.67,Y+2.43,z],[0,0,Math.PI/2],.022,6);
 const protection=part('converterProtection',[-3,.2,1.3]);
 box(protection,.31,.23,.50,'dark',[2.50,Y+.515,-1.60]).name='converter-input-contactor';
 box(protection,.07,.12,.20,'paint',[2.305,Y+.515,-1.60]);
 for(let i=0;i<3;i++){
  const z=-2.64+i*.17;cyl(protection,.035,.18,'white',[2.43,Y+.51,z]);
  for(const y of [Y+.415,Y+.605])cyl(protection,.04,.035,'copper',[2.43,y,z]);
  k.terminal(protection,[2.32,Y+.58,-1.78+i*.18],.025,[-1,0,0]);
  const phaseY=Y+1.15+i*.35;
  line(protection,[[2.32,Y+.58,-1.78+i*.18],[2.15,Y+.66,-1.30],[2.15,phaseY,-1.30],[2.43,phaseY-.04,-1.37]],.012,'rubber');
  line(protection,[[2.43,Y+.415,-2.64+i*.17],[2.15,Y+.42,-2.10],[2.15,phaseY,-2.10],[2.43,phaseY-.04,-2.17]],.012,'rubber');
  line(protection,[[2.42,top+.052,-1.42-i*.18],[2.83,Y+2.48,-1.42-i*.18],[2.83,Y+.58,-1.42-i*.18],[2.32,Y+.58,-1.78+i*.18]],.013,'rubber');
  line(protection,[[2.69,top+.052,-2.25-i*.18],[2.81,Y+2.48,-2.25-i*.18],[2.81,Y+.605,-2.64+i*.17],[2.43,Y+.605,-2.64+i*.17]],.013,'rubber');
 }
 const setDoorOpen=value=>{for(const {pivot,side}of doorPivots)pivot.rotation.y=(value?1:0)*side*Math.PI/2;};
 return {setDoorOpen,rotorTerminals,gridTerminals};
}
