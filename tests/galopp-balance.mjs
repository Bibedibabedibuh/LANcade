// node tests/galopp-balance.mjs [rounds per course and field] [seed]
import assert from 'node:assert/strict'
import {makeRace} from '../app/games/galopp/race.mjs'
import {raceClock} from '../app/games/galopp/bots.mjs'
import {courses} from '../app/public/galopp/courses.js'
import {personas} from '../app/public/galopp/personas.js'

const rounds=Number(process.argv[2]??32), seed=Number(process.argv[3]??143)
assert.ok(Number.isInteger(rounds)&&rounds>0)
const styles=personas.slice(1).map(([id])=>id)
const levels=[0,1,2]
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
const percent=n=>Math.round(n*1000)/10
const summary=[], sameLevel=[]
for(const course of courses){
  for(const field of [...levels,'mixed']){
    const riders=[], gaps=[], widths=[], winners=[0,0,0]
    for(let i=0;i<rounds;i++){
      // Exactly one of each style in homogeneous races. In mixed races
      // rotate the four representatives of each level through all styles.
      let state=(seed*1000003+courses.indexOf(course)*10007+i*37+levels.indexOf(field))>>>0
      const random=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296
      const roster=Array.from({length:field==='mixed'?12:8},(_,id)=>({
        id,botLevel:field==='mixed'?id%3:field,
        persona:styles[field==='mixed'?(Math.floor(id/3)+i+2*(id%3))%8:id]
      }))
      for(let j=roster.length-1;j>0;j--){
        const k=Math.floor(random()*(j+1))
        ;[roster[k],roster[j]]=[roster[j],roster[k]]
      }
      const race=makeRace(roster,0,true,course.id)
      raceClock(race,random)(race.endAt)
      assert.equal(race.phase,'finished')
      assert.ok(race.players.every(p=>!p.dnf&&p.finishAt!=null),course.id+' DNF in race '+i)
      const sorted=race.players.slice().sort((a,b)=>a.finishAt-b.finishAt)
      const time=p=>(p.finishAt-race.startAt)/1000
      gaps.push(time(sorted[1])-time(sorted[0]))
      widths.push(time(sorted.at(-1))-time(sorted[0]))
      for(const p of sorted)if(p.place===1)winners[p.botLevel]++
      const avg=mean(sorted.map(time))
      for(const p of sorted){
        const {persona,lane,received,place,botLevel,hitCount,cleared}=p
        const row={persona,lane,received,place,botLevel,hitCount,cleared,beats:p.beats.length,sec:time(p),delta:time(p)-avg}
        riders.push(row)
        if(field!=='mixed')sameLevel.push(row)
      }
    }
    const times=(field==='mixed'?levels:[field]).map(l=>mean(riders.filter(p=>p.botLevel===l).map(p=>p.sec)))
    if(field==='mixed'&&rounds>=32){
      assert.ok(times[0]>times[1]&&times[1]>times[2],course.id+' reversed skill order: '+times)
      assert.ok(times[0]/times[2]<1.2,course.id+' excessive skill gap: '+times)
    }
    summary.push({course:course.id,field,seconds:times.map(t=>t.toFixed(2)).join('/'),
      gap:+mean(gaps).toFixed(2),photo:percent(gaps.filter(t=>t<.5).length/rounds),
      spread:+mean(widths).toFixed(2),
      hits:percent(mean(riders.map(p=>p.hitCount/p.beats))),
      clear:percent(mean(riders.map(p=>p.cleared/course.hurdles.length))),
      wins:winners.join('/')})
  }
}
console.table(summary)
function stats(rows){
  return {win:percent(mean(rows.map(p=>Number(p.place===1)))),delta:+mean(rows.map(p=>p.delta)).toFixed(3),
    attacked:+mean(rows.map(p=>p.received)).toFixed(2)}
}
const roles=styles.map(persona=>({persona,...stats(sameLevel.filter(p=>p.persona===persona)),
  byLevel:levels.map(l=>stats(sameLevel.filter(p=>p.persona===persona&&p.botLevel===l)).delta).join('/')}))
const lanes=styles.map((_,lane)=>({lane,...stats(sameLevel.filter(p=>p.lane===lane))}))
console.table(roles)
console.table(lanes)
if(rounds>=32){
  for(const row of [...roles,...lanes]){
    assert.ok(row.win>6&&row.win<20&&Math.abs(row.delta)<.5,JSON.stringify(row))
  }
}
