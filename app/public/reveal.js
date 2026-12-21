// Shared by the Windows host, party rounds and every game client.
// Each entry appears once, including pilots who share a rank.
const introMs=750,revealMs=950
export function showDuration(count){
  return introMs+count*revealMs
}
export function showStep(count,awards,elapsed,step=0){
  if(elapsed<introMs)return {from:count,paid:0,done:false}
  if(elapsed<showDuration(count))return {from:count-1-Math.floor((elapsed-introMs)/revealMs),paid:0,done:false}
  return {from:0,paid:Math.min(step,awards),done:!awards||step>awards}
}
