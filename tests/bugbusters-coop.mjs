// Paired, offline comparisons. No live seats or LANdash writes.
import assert from 'node:assert/strict'
import {Match} from '../app/games/bugbusters/match.mjs'
import {defaults} from '../app/public/bugbusters/rules.js'

const median=values=>{
 const sorted=values.toSorted((a,b)=>a-b),mid=sorted.length>>1
 return (sorted[mid]+sorted[mid-1])/2
}
function run(mode,n,seed,flip,seconds){
 const seats=Array.from({length:n},(_,i)=>({id:i+1,name:'P'+i,level:(i+flip)%2}))
 const m=new Match(seats,{...defaults,mode,seconds,bugs:9},1,seed)
 const idle=seats.map(()=>0),busy=seats.map(()=>0)
 let prefix
 while(m.phase==='running'){
  if(m.time===59990){
   prefix=m.view().players.map(p=>[p.field,p.grid,p.active,p.pair,p.next,p.kills,p.used])
  }
  if(m.time>=0)for(const [i,p] of m.players.entries()){
   if(p.finished)idle[i]+=10
   if(m.arena?.owner&&p.board!==m.arena.owner&&p.board.active)busy[i]+=10
  }
  m.step()
  assert.ok(m.time<seconds*1000+30000)
 }
 return {prefix,won:m.won,time:m.time,left:m.view().progress.left,idle,busy}
}
for(const mode of ['shared','swap'])for(const n of [8,12,2]){
 const pairs=[]
 for(const seed of [17,143,509,33701,73177,777491])for(const flip of [0,1]){
  const a=run(mode,n,seed,flip,60),b=run(mode,n,seed,flip,120)
  assert.deepEqual(a.prefix,b.prefix)
  delete a.prefix;delete b.prefix
  pairs.push({seed,flip,a,b})
 }
 const wins=k=>pairs.filter(r=>r[k].won).length
 const difference=k=>median(pairs.flatMap(({a,b})=>a[k].map((x,i)=>b[k][i]-x)))
 const idleDelta=difference('idle')
 console.log(JSON.stringify({mode,n,minute:wins('a'),twoMinutes:wins('b'),idleDelta,busyDelta:difference('busy'),
  recommend:wins('b')>wins('a')&&idleDelta<=15000,pairs}))
}
