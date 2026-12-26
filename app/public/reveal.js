// Shared by the Windows host, party rounds and every game client.
// Each entry appears once, including pilots who share a rank.
const introMs=750,revealMs=950
export function showDuration(count){
  return introMs+count*revealMs
}
export function showStep(count,awards,elapsed,step=0,duration=showDuration(count)){
  if(elapsed<duration){
    const from=elapsed<introMs?count:Math.max(0,count-1-Math.floor((elapsed-introMs)/revealMs))
    return {from,paid:0,done:false}
  }
  return {from:0,paid:Math.min(step,awards),done:!awards||step>awards}
}
