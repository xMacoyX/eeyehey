// The motor operator is a local demonstration. It never controls plant equipment.
export function createSwitchOperation({travelSeconds=2.4,noun='switch'}={}){
 const state={position:0,target:0,mode:'local',moving:false,explosion:0};
 return {
  state,
  setMode(mode){if(!['local','remote'].includes(mode))throw new Error('Unknown control mode');if(state.moving)return false;state.mode=mode;return true;},
  setExplosion(value){state.explosion=value;},
  command(action,source='local'){
   if(!['open','close'].includes(action))return {ok:false,reason:'Unknown command.'};
   if(state.explosion>.001)return {ok:false,reason:`Assemble the ${noun} to operate it.`};
   if(state.moving)return {ok:false,reason:'The mechanism is moving. Wait for travel to finish.'};
   if(source!==state.mode)return {ok:false,reason:state.mode==='remote'?'Remote selected. Local pushbuttons are disabled.':'Select Remote to test a remote command.'};
   const target=action==='open'?1:0;if(state.position===target)return {ok:false,reason:`The ${noun} is already ${action==='open'?'open':'closed'}.`};
   state.target=target;state.moving=true;return {ok:true};
  },
  update(dt,instant=false){
   if(!state.moving)return false;
   const step=instant?1:Math.max(0,dt)/travelSeconds;
   state.position+=Math.sign(state.target-state.position)*Math.min(step,Math.abs(state.target-state.position));
   if(Math.abs(state.position-state.target)<1e-8){state.position=state.target;state.moving=false;}return true;
  },
  get status(){return state.moving?(state.target?'Opening':'Closing'):state.position===1?'Open':'Closed';}
 };
}
