import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BACK} from '../app/public/kart95/track-core.js'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {equip,fire} from '../app/games/kart95/items.mjs'
import {scale} from '../app/public/kart95/physics.js'
import {GAS,FIRE,allItems} from '../app/public/kart95/track.js'
installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
function make(gap=10,swap=false,mirror=false,side=0,track=0,speed=20,frontSpeed=20){
 const r=makeRace([0,1,2].map(id=>({id,online:true,driver:id,profile:0})),{...roomRules(false).settings,cc:1,track,mirror,laps:1,coinLine:false,enabled:allItems})
 r.tick=2300
 const [p,q,t]=swap?[r.players[1],r.players[0],r.players[2]]:r.players
 const s=r.road.length-48
 const a=r.road.at(s)
 for(const [k,d,b,v] of [[p,gap,0,speed],[q,0,side*(mirror?-1:1),frontSpeed],[t,60,0,20]]){
  Object.assign(k,{x:a.x-d*Math.cos(a.dir)-b*Math.sin(a.dir),y:a.y-d*Math.sin(a.dir)+b*Math.cos(a.dir),s:s-d,side:b,v,heading:a.dir,dir:a.dir,dx:Math.round(Math.cos(a.dir)*v/scale),dy:Math.round(Math.sin(a.dir)*v/scale),gate:4,linePass:0,coins:8})
 }
 equip(p,15)
 const tick=(one,two)=>step(r,new Map([[p.id,{keys:one}],[q.id,{keys:two}],[t.id,{keys:GAS}]]))
 return {r,p,q,t,tick}
}

for(const mirror of [false,true])for(const swap of [false,true]){
 const label=' mirror='+mirror+' swap='+swap
 test('Horn samples all karts before movement'+label,()=>{
  for(const track of [0,24,48,92])for(const [gap,side,hit] of [[10.5,0,true],[11.3,0,false],[9,7,false],[9,5,true]]){
   const {p,q,tick}=make(gap,swap,mirror,side,track)
   tick(GAS|FIRE,GAS)
   assert.equal(q.itemHit===2301,hit,[track,gap,side].join('/'))
   assert.equal(p.hornShot,2301)
   assert.equal(q.coins,hit?4:8)
  }
 })
 test('Simultaneous horn, star and feather resolve before impact'+label,()=>{
  for(const weapon of [15,18,19]){
   const {p,q,tick}=make(8,swap,mirror)
   equip(q,weapon)
   tick(GAS|BACK,GAS|FIRE)
   assert.equal(p.item,0)
   assert.equal(q.item,0)
   assert.equal(q.itemHit===2301,weapon===15)
   assert.equal(p.itemHit===2301,weapon===15)
  }
 })
 test('Tap can activate the reserve horn and cannot repeat'+label,()=>{
  const {p,q,t,r}=make(10.5,swap,mirror)
  equip(p,0)
  p.reserve=15
  const inputs=new Map([[p.id,{keys:GAS,tap:FIRE}],[q.id,{keys:GAS}],[t.id,{keys:GAS}]])
  step(r,inputs)
  assert.equal(q.itemHit,2301)
  equip(p,15)
  step(r,inputs)
  assert.equal(p.item,15)
  assert.equal(p.hornShot,2301)
 })
}

test('Kart reach excludes 11, defensive reach includes 12, ground horn remains immediate',()=>{
 const {p,q,r}=make(11)
 q.x=p.x+11;q.y=p.y
 r.objects=[12,12.01].map(x=>({kind:17,x:p.x+x,y:p.y,owner:q.n,target:p.n}))
 equip(p,1)
 fire(r,p,false,15)
 assert.equal(p.parryTick,r.tick)
 assert.equal(p.item,1)
 assert.equal(r.objects.length,1)
 assert.equal(r.objects[0].x,p.x+12.01)
 assert.ok(!q.itemHit)
})

test('Only glancing horn hits on the final approach soften, in either direction and seat order',()=>{
 for(const mirror of [false,true])for(const swap of [false,true]){
  for(const [gap,spin,retained] of [[6,38,.34],[8.5,23,.62],[10.5,9,.88432]]){
   const {r,p,q}=make(gap,swap,mirror)
   fire(r,p,false)
   assert.equal(q.spin,spin)
   assert.ok(Math.abs(q.v-20*retained)<1e-6)
   assert.equal(q.coins,4)
  }
 }
 for(const phase of ['early','cut','otherLap','last','transition']){
  const {r,p,q}=make(8.5)
  r.settings.laps=3
  if(phase==='cut')r.cutAt=2600
  p.lap=phase==='early'?0:2
  q.lap=phase==='otherLap'?1:p.lap
  p.s+=p.lap*r.road.length
  q.s+=q.lap*r.road.length
  if(phase==='transition'){p.s=2.75*r.road.length+30;q.s=p.s+8.5}
  fire(r,p,false)
  assert.equal(q.spin,phase==='last'?23:phase==='transition'?30:38,phase)
 }
})

test('AI takes a passing opportunity but keeps its horn without a vulnerable opponent',()=>{
 for(const bot of [0,1,2])for(const [gap,flags,expected] of [
  [10.5,{},FIRE],[11.3,{},0],[7,{shield:120},0],[7,{itemGuard:4},0],[7,{air:5},0],
  [7,{team:1},0],[7,{star:30},0],[7,{finish:300},0],[7,{online:false},0]
 ]){
  const {r,p,q}=make(gap)
  Object.assign(p,{bot,rank:2,team:1,itemAge:gap>11?300:36})
  Object.assign(q,{rank:1,...flags})
  assert.equal(botKeys(p,r)&FIRE,expected,JSON.stringify({bot,gap,flags}))
 }
})
