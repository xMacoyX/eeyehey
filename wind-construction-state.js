// A local illustrative sequence, deliberately separate from turbine operation.
export const CONSTRUCTION_STEPS=[
 ['foundation','Prepare the foundation','Formwork, reinforcement and an anchor cage establish the base. Concrete curing is condensed for this illustration.'],
 ['rmu','Install the base RMU','Place the electrical cabinet before the tower encloses the base. Cable termination and testing are outside this demonstration.'],
 ['tower-1','Raise tower section 1','Lift the lower steel section onto the foundation anchor ring and secure the base flange.'],
 ['tower-2','Raise tower section 2','Align the middle section with the lower flange, then secure the joint before releasing the slings.'],
 ['tower-3','Raise tower section 3','Complete the tower with the upper section and its tower-head interface.'],
 ['nacelle','Install the nacelle','Lift the enclosed machinery assembly to the tower head and secure its yaw interface.'],
 ['hub','Install the rotor hub','Bring the hub and pitch hardware to the main shaft and secure the connection.'],
 ['blade-1','Install blade 1','Two cranes pick up the horizontal blade. The main crane carries the MBI to the horizontal socket; clear the tool before rotating the hub 120°.'],
 ['blade-2','Install blade 2','Lift horizontally with the MBI. Once the cranes withdraw, rotate the hub and installed blades 120° to present the next socket.'],
 ['blade-3','Install blade 3','Secure the final blade and release the rigging to complete the turbine.']
].map(([id,title,description])=>({id,title,description}));
export const LIFT_SECONDS=6;
export const FOUNDATION_PHASES=['Set formwork','Place rebar','Set anchor cage','Pour concrete','Finish foundation'];
export const LIFT_PHASES=['Attach rigging','Lift','Position','Secure','Release'];
export const BLADE_PHASES=['Attach MBI & support','Lift horizontally','Clear assist crane','Position horizontally','Secure blade','Withdraw MBI & cranes','Rotate hub 120°'];
export function liftPhase(progress,index=0){return index===0?[.18,.46,.62,.92].filter(t=>progress>=t).length:index>=7?[.12,.28,.36,.73,.80,.90].filter(t=>progress>=t).length:Math.min(4,[.14,.42,.75,.91].filter(t=>progress>=t).length);}
export function createConstructionState(){
 let index=0,progress=0,running=false,completed=0;
 const snapshot=()=>({index,progress,running,completed,done:completed===CONSTRUCTION_STEPS.length,phase:liftPhase(progress,index)});
 return {snapshot,start(){if(running||completed===CONSTRUCTION_STEPS.length)return false;running=true;progress=0;return true;},update(dt,{reduced=false}={}){if(!running)return snapshot();progress=reduced?1:Math.min(1,progress+Math.max(0,Math.min(dt,.1))/(index===0||index>=7?10:LIFT_SECONDS));if(progress>=1){running=false;completed=index+1;if(completed<CONSTRUCTION_STEPS.length){index=completed;progress=0;}}return snapshot();},replay(){if(running||completed===0)return false;index=completed-1;completed=index;progress=0;running=true;return true;},reset(){index=completed=progress=0;running=false;return snapshot();}};
}
