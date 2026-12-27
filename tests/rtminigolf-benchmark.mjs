// node tests/rtminigolf-benchmark.mjs [rounds] [firstSeed] [contacts|mixed] [comma-separated plan IDs]
import * as game from '../app/games/rtminigolf/match.mjs'
import {courses,HZ} from '../app/public/rtminigolf/courses.js'
const [runs='5',first='1',mode='mixed',ids]=process.argv.slice(2)
const trials=[]
for(let n=0;n<Number(runs);n++){
  const seed=Number(first)+n
  const contacts=mode==='contacts'||mode==='mixed'&&seed%2===0
  for(const [hole,c] of courses.entries()){
    if(ids&&!ids.split(',').includes(String(c.plan)))continue
    let s=(Math.imul(seed,2654435761)+c.plan*137)>>>0
    const random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
    const m=game.match([0,1,2].map(level=>({id:'b'+level,level})),1,60,random,{tour:3,contacts})
    if(hole){
      m.index=hole-1
      m.phase='break'
      game.nextHole(m)
    }
    const shots=[[],[],[]]
    for(let i=0;i<64*HZ&&['playing','countdown'].includes(m.phase);i++){
      game.step(m)
      for(const p of m.players)if(p.shots>shots[p.slot].length)
        shots[p.slot].push([m.tick,Math.round(p.x),Math.round(p.y),Math.round(Math.atan2(p.vy,p.vx)*1800/Math.PI)/10,Math.round(Math.hypot(p.vx,p.vy)/9)])
    }
    if(m.hole!==hole||m.players.some(p=>p.cards.length!==1||!Number.isFinite(p.rest)))throw Error(c.name)
    for(const p of m.players)trials.push({seed,contacts,hole,plan:c.plan,name:c.name,par:c.par,level:p.level,water:p.splashes,...p.cards[0],...p.holed?{}:{path:shots[p.slot]}})
  }
}
console.log(JSON.stringify(trials))
