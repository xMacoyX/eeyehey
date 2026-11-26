import {createOperation,setInputs,stepOperation,readings,canSynchronize,closeBreaker,trip} from './turbine-operation.js';

export function attachTurbineOperation({model,onMode}){
 const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)'),state=createOperation();
 let active=false,angle=0,elapsed=0,lastStatus='';
 function render(){
  const r=readings(state),ready=canSynchronize(state);
  for(const [id,value]of Object.entries({'speed-output':`${r.rpm.toFixed(0)} rpm`,'frequency-output':`${r.frequency.toFixed(2)} Hz`,'voltage-output':`${r.voltage.toFixed(2)} kV`,'power-output':`${r.mw.toFixed(2)} MW`,'reactive-output':`${r.mvar.toFixed(2)} MVAr`,'breaker-output':r.breaker?'Closed':'Open','slip-output':`${r.slip.toFixed(3)} Hz`,'phase-output':`${r.phase.toFixed(1)}°`,'voltage-error':`${r.voltageError.toFixed(1)} %`}))$(id).textContent=value;
  $('reference-value').textContent=`${state.reference.toFixed(2)} %`;$('reference-rpm').textContent=`${r.referenceRpm.toFixed(1)} rpm`;$('valve-output').textContent=`${r.valveOpening.toFixed(2)} %`;$('excitation-value').textContent=`${state.excitation.toFixed(2)} relative`;
  $('close-breaker').disabled=!ready;
  $('sync-needle').setAttribute('transform',`rotate(${r.phase} 60 60)`);
  $('sync-description').textContent=`Phase ${r.phase.toFixed(1)} degrees; slip ${r.slip.toFixed(3)} hertz. ${ready?'Within closing limits.':'Outside closing limits or breaker already closed.'}`;
  const status=state.tripped?'Tripped. Steam isolated; breaker open. Increase governor reference to restart.':r.breaker?'On grid. Raise governor reference toward 105% to load. Excitation controls reactive power.':ready?'Ready to synchronize. Close the breaker, then raise governor reference to load.':'Off grid. Set speed near 100% and match voltage. Nudge speed to bring phase to 0° before closing.';
  if(status!==lastStatus){$('operation-status').textContent=status;lastStatus=status;}
  // Trip indication precedes valve closure; no delay is added to the safe operation state.
  model.setTripState(state.tripped);
  model.setValvePosition(r.valveOpening/100,!state.tripped);
  const oilStatus=state.tripped?'Control oil: tripped · both MSVs and both MCVs closed. Lube oil: in service.':'Control oil: reset · both MSVs open; MCVs follow demand. Lube oil: in service.';
  if($('oil-system-status').textContent!==oilStatus)$('oil-system-status').textContent=oilStatus;
 }
 function update(dt){if(!active)return;stepOperation(state,dt,{immediate:reduced.matches});if(!reduced.matches){angle=(angle+dt*state.rpm/3600*1.2)%(Math.PI*2);model.setRotorAngle(angle);}elapsed+=dt;if(elapsed>=.05){elapsed=0;render();}}
 function input(){setInputs(state,{reference:Number($('governor-reference').value),excitation:Number($('excitation').value)});stepOperation(state,0,{immediate:reduced.matches});render();}
 $('governor-reference').oninput=input;$('excitation').oninput=input;
 $('close-breaker').onclick=()=>{closeBreaker(state);render();};
 $('trip').onclick=()=>{trip(state);$('governor-reference').value=0;$('excitation').value=0;stepOperation(state,0,{immediate:reduced.matches});render();};
 function mode(name){active=name==='operation';for(const id of ['inspect','operation']){const selected=id===name;$(id+'-tab').setAttribute('aria-selected',String(selected));$(id+'-tab').tabIndex=selected?0:-1;}$('inspection-controls').hidden=active;$('operation-controls').hidden=!active;onMode(name);$('control-body').scrollTop=0;render();}
 for(const id of ['inspect','operation']){$(id+'-tab').onclick=()=>mode(id);$(id+'-tab').onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'inspect':e.key==='End'?'operation':id==='inspect'?'operation':'inspect';mode(next);$(next+'-tab').focus();};}
 render();return {update,showInspection:()=>mode('inspect')};
}
