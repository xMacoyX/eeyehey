import {createSwitchOperation} from './switch-operation.js';

// Slow educational sequence: release latch, move contacts, recharge closing spring.
export function createBreakerOperation(){
 const base=createSwitchOperation({travelSeconds:1.4,noun:'breaker'}),s=base.state;
 Object.assign(s,{charge:1,charging:false,coil:null,coilTime:0,motorAngle:0});
 return {...base,
  command(action,source='local'){
   if(action==='close'&&s.charge<.999)return {ok:false,reason:'Wait for the closing spring to charge.'};
   const result=base.command(action,source);if(result.ok){s.coil=action==='close'?'close':'trip';s.coilTime=.3;}return result;
  },
  update(dt,instant=false){
   let changed=false,remaining=Math.max(0,dt);
   if(s.coilTime>0){const consumed=instant?s.coilTime:Math.min(remaining,s.coilTime);s.coilTime=Math.max(0,s.coilTime-consumed);remaining=Math.max(0,remaining-consumed);changed=true;if(s.coilTime===0)s.coil=null;}
   if(s.coilTime===0&&s.moving){const closing=s.target===0;changed=base.update(remaining,instant)||changed;if(closing)s.charge=s.position;if(closing&&!s.moving){s.charge=0;s.charging=true;remaining=0;}}
   if(s.charging){const amount=instant?1:remaining/3;s.charge=Math.min(1,s.charge+amount);s.motorAngle=instant?0:(s.motorAngle+remaining*8)%(Math.PI*2);changed=true;if(s.charge>=1){s.charge=1;s.charging=false;s.motorAngle=0;}}
   return changed;
  },
  get status(){return base.status;},
  get mechanismStatus(){return s.coil?`${s.coil==='close'?'Close':'Trip'} coil releasing latch`:s.moving?s.target?'Opening spring releasing · rod moving down':'Closing spring releasing · rod moving up':s.charging?`Motor charging closing spring · ${Math.round(s.charge*100)}%`:'Closing spring charged · ready';}
 };
}
