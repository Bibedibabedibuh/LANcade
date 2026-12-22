// End-to-end simulation across all roads, biomes and fog settings.
// Run from the repository root with node tests/castle-maps.mjs.
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings,distance} from '../app/public/castle/rules.js'
const rounds=[]
for(const fog of [0,1]) for(const layout of settings.layout[1]) for(const land of settings.land[1].keys()){
 const seats=Array.from({length:5},(_,slot)=>({slot,id:'b'+slot,name:'KI '+slot,team:1,k:slot,bot:true,botLevel:1}))
 let seed=9844+layout*10+land
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
 const b=new Battle({...defaults,mode:0,layout,land,fog,waves:3},seats),t=b.teams[0]
 let contacts=0,hits=0,maxReach=0
 while(!b.winners&&b.tick<7500){
  b.step()
  for(const f of t.fx){
   if(f.type==='contact'){contacts++;maxReach=Math.max(maxReach,distance(f,f.to))}
   if(f.type==='impact')hits++
  }
  t.fx.length=0
 }
 const row={fog,layout,land,contacts,hits,maxReach,ticks:b.tick,finished:!!b.winners,health:t.hp}
 rounds.push(row)
 assert.ok(row.finished,JSON.stringify(row))
 assert.ok(row.maxReach<=53.01,JSON.stringify(row))
}
console.table([0,1].map(fog=>{
 const group=rounds.filter(r=>r.fog===fog)
 return {fog,matches:group.length,survived:group.filter(r=>r.health>0).length,
  contacts:group.reduce((n,r)=>n+r.contacts,0),hits:group.reduce((n,r)=>n+r.hits,0),
  reach:Math.max(...group.map(r=>r.maxReach))}
}))
