// Normalized educational timeline, deliberately independent of switching times.
export function interruptionState(progress,medium='sf6'){
 const t=Math.max(0,Math.min(1,progress));
 const gap=Math.max(0,Math.min(1,(t-.15)/.65));
 const stage=t<.15?'closed':t<.35?'separation':t<.65?'arc':t<.80?'zero':'isolated';
 return {t,gap,stage,arc:gap>0&&t<.65,flow:medium==='sf6'&&t>=.20&&t<.85,vapour:medium==='vacuum'&&t>.15&&t<.80};
}
