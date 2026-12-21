// Reproduce the comparison in docs/Castle-Carnage-Enfos.md with a fixed series of talent draws.
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,mapFor,distance,settings} from '../app/public/castle/rules.js'
import {standings} from '../app/public/castle/results.js'

function play(layout,botLevel,seed,duel=false){
 const seats=Array.from({length:duel?10:5},(_,slot)=>({slot,id:'b'+slot,name:'KI '+slot,team:1+Math.floor(slot/5),k:slot%5,bot:true,botLevel}))
 const battle=new Battle({...defaults,layout,mode:duel?2:0,gate:process.argv.includes('--breach')?1:0},seats),t=battle.teams[0]
 const random=Math.random
 let peak=0
 try{
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  while(!battle.winners&&battle.tick<36000){
   battle.step()
   peak=Math.max(peak,t.mobs.length)
   for(const team of battle.teams)team.fx.length=0
  }
 }finally{Math.random=random}
 if(!battle.winners)throw Error('Kein Ergebnis nach einer Stunde')
 if(duel){
  const [a,b]=standings(battle.report,0),[first,second]=standings(battle.report)
  return {survived:b.alive,hpGap:a.hp-b.hp,equalBonus:first.bonus===second.bonus,tied:a.rank===b.rank,turned:b.rank===2&&battle.winners.length===1&&battle.winners[0]===b.team,
   curses:battle.report.players.reduce((n,p)=>n+p.curses,0),seconds:battle.tick/10,unit:battle.report.unit}
 }
 return {seconds:battle.tick/10,wave:battle.wave,hp:t.hp,kills:t.kills,peak,
  towers:t.heroes.reduce((n,h)=>n+h.record.towerKills,0),deaths:t.heroes.reduce((n,h)=>n+h.deaths,0)}
}
for(const layout of process.argv.includes('--duels-only')?[]:settings.layout[1].keys()){
 const paths=mapFor(layout).paths.map(line=>Math.round(line.slice(1).reduce((n,p,i)=>n+distance(line[i],p),0)))
 console.log(settings.layout[1][layout],paths)
 for(const botLevel of process.argv.includes('--medium')?[1]:[0,1,2]){
  const runs=Array.from({length:10},(_,i)=>play(layout,botLevel,i+1))
  const mean=key=>runs.reduce((n,r)=>n+r[key],0)/runs.length
  console.log({botLevel,wins:runs.filter(r=>r.hp).length,
   ...Object.fromEntries(Object.keys(runs[0]).map(k=>[k,+mean(k).toFixed(1)])),
   towerPercent:Math.round(100*mean('towers')/mean('kills'))})
 }
}
const duels=Array.from({length:10},(_,i)=>play(2,1,i+1,true))
console.table(duels)
