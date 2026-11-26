// Illustrative teaching response only. No plant controls, thermodynamic model or OEM curves.
export const RATING=Object.freeze({rpm:3600,hz:60,kv:13.8,mw:20,poles:2});
export const GOVERNOR=Object.freeze({maxReference:105,droop:5,noLoadOpening:8});
export const SYNC_LIMITS=Object.freeze({hz:.2,voltagePercent:5,phaseDegrees:10});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:min));
export const wrapPhase=angle=>((angle+180)%360+360)%360-180;
export function createOperation(){return {reference:0,excitation:1,rpm:0,phase:90,breaker:false,tripped:false};}
export function readings(s){
 const frequency=s.rpm/60,voltage=s.breaker?RATING.kv:RATING.kv*s.excitation*frequency/60;
 const reference=clamp(s.reference,0,GOVERNOR.maxReference),load=clamp((reference-100)/GOVERNOR.droop,0,1);
 const valveOpening=s.tripped?0:s.breaker?GOVERNOR.noLoadOpening+(100-GOVERNOR.noLoadOpening)*load:GOVERNOR.noLoadOpening*Math.min(reference/100,1);
 return {rpm:s.rpm,frequency,voltage,referenceRpm:RATING.rpm*reference/100,valveOpening,mw:s.breaker&&!s.tripped?RATING.mw*load:0,mvar:s.breaker&&!s.tripped?20*(clamp(s.excitation,0,1.5)-1):0,slip:frequency-60,voltageError:(voltage/RATING.kv-1)*100,phase:wrapPhase(s.phase),breaker:s.breaker,stopOpen:!s.tripped&&(s.breaker||reference>0)};
}
export function canSynchronize(s){
 const r=readings(s);
 return !s.breaker&&!s.tripped&&s.reference>0&&[r.slip,r.voltageError,r.phase].every(Number.isFinite)&&Math.abs(r.slip)<=SYNC_LIMITS.hz+1e-10&&Math.abs(r.voltageError)<=SYNC_LIMITS.voltagePercent+1e-10&&Math.abs(r.phase)<=SYNC_LIMITS.phaseDegrees+1e-10;
}
export function closeBreaker(s){if(!canSynchronize(s))return false;s.breaker=true;s.rpm=RATING.rpm;s.phase=0;return true;}
export function setInputs(s,{reference=s.reference,excitation=s.excitation}={}){
 // A fresh governor reference deliberately restarts the teaching model after a trip.
 s.reference=clamp(reference,0,GOVERNOR.maxReference);s.excitation=clamp(excitation,0,1.5);if(s.reference>0)s.tripped=false;
}
export function trip(s){s.tripped=true;s.breaker=false;s.reference=0;s.excitation=0;}
export function stepOperation(s,seconds,{immediate=false}={}){
 const dt=clamp(seconds,0,60),before=s.rpm;
 // Speed demand off grid; 5% speed droop sets load against the fixed grid speed.
 const target=s.tripped?0:s.breaker?RATING.rpm:RATING.rpm*clamp(s.reference,0,GOVERNOR.maxReference)/100,tau=s.tripped?6:3;
 if(s.breaker){s.rpm=RATING.rpm;s.phase=0;}
 else{
  s.rpm=immediate?target:target+(before-target)*Math.exp(-dt/tau);
  if(s.rpm<.01&&target===0)s.rpm=0;
  // Integrate slip analytically so the synchroscope is independent of frame rate.
  const rpmSeconds=immediate?target*dt:target*dt+(before-target)*tau*(1-Math.exp(-dt/tau));
  s.phase=wrapPhase(s.phase+360*(rpmSeconds/60-60*dt));
 }
 return readings(s);
}
