// Published limits: Gamesa G90-2.0 MW, December 2009 brochure.
// Curve, pitch law and dynamics below are explicitly illustrative.
export const WIND_LIMITS={cutIn:3,cutOut:25,ratedMW:2,modelRatedSpeed:12};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wrapAngle=degrees=>((degrees+180)%360+360)%360-180;
export function stepYaw(current,target,dt,rate=12){const error=wrapAngle(target-current);return wrapAngle(current+clamp(error,-rate*dt,rate*dt));}
export function referencePower(speed){
 const {cutIn,cutOut,ratedMW,modelRatedSpeed}=WIND_LIMITS;
 if(speed<cutIn||speed>=cutOut)return 0;
 return ratedMW*clamp((speed**3-cutIn**3)/(modelRatedSpeed**3-cutIn**3),0,1);
}
export function turbineOperation({speed=8,direction=0,yaw=0,manualPitch=false,pitch=0}={}){
 const {cutIn,cutOut,ratedMW,modelRatedSpeed}=WIND_LIMITS;
 speed=clamp(Number(speed)||0,0,30);
 const error=wrapAngle(direction-yaw),alignment=Math.max(0,Math.cos(error*Math.PI/180))**3;
 const available= ratedMW*Math.max(0,(speed**3-cutIn**3)/(modelRatedSpeed**3-cutIn**3))*alignment;
 const stopped=speed<cutIn||speed>=cutOut;
 const autoPitch=available>ratedMW?Math.acos(Math.cbrt(ratedMW/available))*180/Math.PI:0;
 const angle=stopped?90:manualPitch?clamp(Number(pitch)||0,0,90):autoPitch;
 const capture=Math.max(0,Math.cos(angle*Math.PI/180))**3;
 const power=stopped?0:clamp(available*capture,0,ratedMW);
 const rpm=stopped||angle>=89.9||alignment<.001?0:9+10*clamp((speed-cutIn)/(modelRatedSpeed-cutIn),0,1);
 let phase,explanation;
 if(speed<cutIn){phase='Below cut-in';explanation='There is too little wind to generate. The demo parks the rotor with its blades feathered.';}
 else if(speed>=cutOut){phase='High-wind shutdown';explanation='At 25 m/s the demo stops generation and feathers the blades to reduce aerodynamic loading.';}
 else if(angle>=89.9){phase='Blades feathered';explanation='The blades turn edge-on to the incoming wind, reducing captured energy and stopping the demo rotor.';}
 else if(alignment<.001){phase='Not facing the wind';explanation='The rotor is side-on to, or facing away from, the wind. Yaw alignment restores capture in this simplified model.';}
 else if(power>=ratedMW-.005){phase='Rated power';explanation=manualPitch?'Output is capped at 2 MW in this teaching model. Real controls coordinate pitch and generator torque.':'Pitch turns the blades progressively toward feather to regulate output at 2 MW as wind increases.';}
 else {phase='Generating below rated';explanation=Math.abs(error)>5?'Yaw misalignment reduces wind capture. Enable auto yaw and run the demo to watch the nacelle align.':manualPitch&&angle>1?'Increasing pitch toward feather reduces energy capture. Return to automatic pitch to compare.':'The blades capture wind energy. The shaft and gearbox drive the generator; the converter regulates electrical output.';}
 return {speed,power,rpm,pitch:angle,autoPitch,error,yaw:wrapAngle(yaw),phase,explanation,reference:referencePower(speed)};
}
