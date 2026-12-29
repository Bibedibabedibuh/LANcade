import assert from 'node:assert/strict'
export const lanes=[[2,4,6],[6,4],[3,5,7],[7,5,3]]
// Independent of the kart registers used by truncate(). An interrupted
// job still finishes. The following $0E8C check ends this lane's scan.
export function interruptedJobs(row,players,old){
  const [tick,address,x,,,display,step]=row
  const pc=address&65535,phase=display&3
  const lane=lanes[phase]
  if(!(pc>=0xa304&&pc<=0xa354||pc>=0xad5e&&pc<0xad76||
       pc>=0xa55a&&pc<=0xa7fe||pc>=0xb015&&pc<=0xb0ed))return
  // PHX at $AD6F saves the kart address. TAX then loads a dispatch
  // index into X, so the interrupted JMP needs the saved stack word.
  const kart=address===0x80ad73?row[10]:x
  if(address===0x80ad73)assert.ok(kart>=0x1100&&kart<=0x1700&&!(kart&255),'recapture IRQ with saved X')
  let count=lane.indexOf((kart-4096)/256)+1
  // X already points at the next rival on the branches into the
  // flag test. An IRQ after LDA ($A32A/$A33F) cannot change its flags.
  if([0xa313,0xa318,0xa322,0xa327,0xa33a,0xa33c,0xa34f].includes(pc))count--
  if(pc>=0xa304&&pc<=0xa310||pc===0xa315||pc===0xa31a||pc===0xa31d||pc===0xa31f||pc===0xa324)count=0
  if(pc===0xa354)return
  if(pc===0xa351)count=lane.length
  if(count<0||!count&&pc>=0xa355)return
  const skipped=[]
  for(const id of lane.slice(count)){
    const p=players[id]
    p.force=old[id][1]
    p.cpuTarget=old[id][2]
    skipped.push([id,'motion'])
  }
  const style=step&7
  if(style){
    players[style].cpuStyle=old[style][0]
    skipped.push([style,'style'])
  }
  if(skipped.length)return {tick,phase,address:address.toString(16),skipped}
}

