// Each rate sees the same complete set of slot pairs and courses.
import {duels} from './hoehenrausch-routes.mjs'
// In larger fields compare the two designated riders, not the overall winner.
import assert from 'node:assert/strict'
import {race,tick,result} from '../app/games/hoehenrausch/race.mjs'
import {HZ,score,compare,ranked,trialRates} from '../app/public/hoehenrausch/rules.js'

function run(count,seconds,timeRate,seed,riskSlot,safeSlot){
  const roster=Array.from({length:count},(_,i)=>({id:String(i),bot:2}))
  const g=race(roster,seed,{seconds,timeRate})
  if(riskSlot!=null){
    for(const i of [riskSlot,safeSlot])Object.defineProperty(g.brains[i],'risk',{get:()=>i===riskSlot,set:()=>{}})
  }
  while(!g.done)tick(g)
  const {places}=result(g.players)
  for(const p of ranked(g.players)){
    const time=p.finish==null?0:Math.round((seconds*HZ-p.finish)*timeRate/HZ)
    assert.equal(score(p),Math.round(p.best/10)+p.uranium*25+time)
    assert.ok(places[p.rank-1].includes(p.id))
  }
  if(riskSlot!=null)return compare(g.players[riskSlot],g.players[safeSlot])
}

for(let n=2;n<=12;n++){
  for(const seconds of [120,150,180])for(const rate of trialRates)run(n,seconds,rate,0x765400+n)
}
console.log('OK · 2–12 Spieler · 120/150/180 s · 0/100/125 Punkte pro Sekunde')
for(const n of [2,6,12])for(const rate of trialRates){
  let risk=0,safe=0,tie=0
  for(const {seed,risk:riskSlot,safe:safeSlot} of duels(n)){
    const diff=run(n,120,rate,seed,riskSlot,safeSlot)
    if(diff<0)risk++
    else if(diff>0)safe++
    else tie++
  }
  console.log(n,rate,{risk,safe,tie})
}
