// Offline deterministic sprint benchmark. No sockets, profiles or LANdash messages.
import assert from 'node:assert/strict'
import {Match} from '../app/games/bugbusters/match.mjs'
import {defaults} from '../app/public/bugbusters/rules.js'

const count=Number(process.argv[2]??500)
if(!Number.isInteger(count)||count<3)throw Error('Use at least three games per level')
for(const level of [0,1,2]){
 const results=new Map([9,15,24].map(n=>[n,[]]))
 for(let i=0;i<count;i++){
  const bugs=[9,15,24][i%3]
  const match=new Match([{id:'cpu',name:'Test',level}],{...defaults,bugs},1,Math.imul(i+1,0x9e3779b1)>>>0)
  while(match.time<125000&&match.phase==='running')match.step()
  assert.equal(match.phase,'finished')
  const b=match.players[0].board
  assert.equal(b.grid.filter(v=>v&4).length,b.left)
  results.get(bugs).push({time:b.finish,left:b.left,faults:b.faults})
 }
 for(const [bugs,rows] of results){
  const times=rows.map(r=>r.time).filter(Number.isFinite).sort((a,b)=>a-b)
  const mean=key=>Number((rows.reduce((s,r)=>s+r[key],0)/rows.length).toFixed(2))
  console.log(JSON.stringify({level,bugs,games:rows.length,finished:times.length,
   medianFinishSeconds:times.length?times[Math.floor(times.length/2)]/1000:null,
   averageBugsLeft:mean('left'),averageOverloads:mean('faults')}))
 }
}
