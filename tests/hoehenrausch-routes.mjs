import assert from 'node:assert/strict'
import {race,tick,result} from '../app/games/hoehenrausch/race.mjs'
import {compare,score,ranked} from '../app/public/hoehenrausch/rules.js'

// Finish each round-robin cycle. Both directions share a course and the
// slot-specific random streams. All other riders keep their normal behaviour.
export function* duels(count,minCourses=24){
  assert.ok(Number.isInteger(count)&&count>=2&&count<=12)
  let i=0
  while(i<minCourses){
    for(let a=0;a<count;a++)for(let b=a+1;b<count;b++){
      const seed=Math.imul(101+i++,2654435761)>>>0
      yield {seed,risk:a,safe:b}
      yield {seed,risk:b,safe:a}
    }
  }
}

export function sprintDuel(count,seconds,{seed,risk,safe},level=2,assist=1){
  const roster=Array.from({length:count},(_,i)=>({id:String(i),bot:level}))
  const g=race(roster,seed,{seconds,assist,powers:0})
  for(const slot of [risk,safe]){
    Object.defineProperty(g.brains[slot],'risk',{get:()=>slot===risk,set:()=>{}})
  }
  while(!g.done)tick(g)
  const {places}=result(g.players)
  for(const p of ranked(g.players)){
    assert.equal(p.finish,null)
    assert.equal(score(p),Math.round(p.best*(assist===2?35:40)/100)+p.uranium*25)
    assert.ok(places[p.rank-1].includes(p.id))
  }
  const a=g.players[risk],b=g.players[safe]
  return {seed,risk,safe,win:Math.sign(compare(a,b)),points:score(b)-score(a),
    height:(b.best-a.best)/100,ore:b.uranium-a.uranium}
}
