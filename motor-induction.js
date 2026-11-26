// Idealized two-pole teaching model. Time and slip are exaggerated for readability.
export const FIELD_SPEED=.65;
export function createInductionState(){return {step:0,playing:true,time:0,fieldAngle:0,rotorAngle:0,rotorSpeed:0};}
export function advanceInduction(state,dt){
 if(!state.playing)return state;
 dt=Math.max(0,Math.min(dt,.05));state.time+=dt;state.fieldAngle+=FIELD_SPEED*dt;
 const target=state.step===2?FIELD_SPEED*.82:0;
 state.rotorSpeed+=(target-state.rotorSpeed)*(1-Math.exp(-dt*1.5));
 if(state.step<2)state.rotorSpeed=0;
 state.rotorAngle+=state.rotorSpeed*dt;return state;
}
export function inductionSample(state){
 const phases=[0,2*Math.PI/3,4*Math.PI/3].map(axis=>Math.cos(state.fieldAngle-axis));
 return {phases,slip:Math.max(0,1-state.rotorSpeed/FIELD_SPEED),field:[Math.cos(state.fieldAngle),Math.sin(state.fieldAngle)]};
}
// Axial bar current in an ideal resistive cage; opposite bars carry opposite current.
export function barCurrent(angle,state){return inductionSample(state).slip*Math.cos(angle-state.fieldAngle);}
