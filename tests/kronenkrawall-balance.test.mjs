import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,act} from '../app/games/kronenkrawall/engine.mjs'
import {production,baseYield,buildSeconds,limits,health,training,cost,occupied,units,housing,choices,canAdvance,siegeArmor} from '../app/public/kronenkrawall/rules.js'
import {busySlots,vacant,footprint} from '../app/public/kronenkrawall/defense.js'

const game=(minutes=10,settings={})=>match([{id:'a'},{id:'b'}],{minutes,events:false,heroes:false,...settings})
const plot=(k,x=2,y=2,l=1)=>({k,x,y,l,hp:health(k,l)})
const until=(g,time)=>{while(!g.done&&g.t<time)tick(g)}

test('Siege resistance scales with attackers, fades across the round and leaves duels unchanged',()=>{
 for(const minutes of [10,30,60]){
  assert.equal(siegeArmor(game(minutes,{mode:'siege'})),1)
  const g=match(Array.from({length:12},(_,i)=>({id:String(i)})),{mode:'siege',minutes})
  const start=siegeArmor(g)
  g.t=g.speed.time/2
  const mid=siegeArmor(g)
  g.t=g.speed.time
  assert.ok(start>mid&&mid>siegeArmor(g)&&siegeArmor(g)>1)
 }
})

test('Camp and warehouse upgrades keep existing space until the next level is ready',()=>{
 const g=game(),p=g.players[0]
 Object.assign(p,{progress:5,age:2,stage:4,gold:800,wood:800})
 p.base.push(plot(19),plot(20,5,2))
 const before=limits(p,g.speed)
 for(const x of [2,5])assert.ok(act(g,p,{cmd:'up',x,y:2}))
 assert.deepEqual(limits(p,g.speed),before)
 until(g,Math.max(...p.base.slice(1).map(b=>b.until)))
 const after=limits(p,g.speed)
 assert.equal(after.store,before.store+450)
 assert.ok(after.cap>before.cap)
})

test('Production follows the archived tiers and active sources, with a bounded recovery income',()=>{
 for(const minutes of [10,30,60]){
  const g=game(minutes),p=g.players[0]
  assert.equal(production(g,p,1),0)
  p.progress=5
  const first=plot(1)
  p.base.push(first)
  const rate=production(g,p,1)
  assert.equal(rate*minutes*60,3600)
  assert.equal(baseYield(g.speed,1,2),rate*2)
  assert.equal(baseYield(g.speed,1,3),rate*4)
  first.until=12
  assert.ok(production(g,p,1)>0&&production(g,p,1)<rate)
  p.base.push(plot(1,4,4,2))
  assert.equal(production(g,p,1),2*rate)
  g.sites[1].owner=0;g.event=0
  assert.equal(production(g,p,1),(2*rate+.8*rate)*2)
  p.gold=limits(p,g.speed).store-1
  until(g,1)
  assert.equal(p.gold,limits(p,g.speed).store)
 }
})
test('Camp space stays occupied through training, dispatch, recall and return',()=>{
 const g=game(),p=g.players[0]
 Object.assign(p,{progress:5,age:5,stage:11,gold:900,food:900})
 p.base.push(plot(10))
 const cap=limits(p,g.speed).cap
 const slots=units[11][9]
 assert.equal(slots,8)
 p.reserve[0]=cap-slots*2-1
 assert.equal(training(p,g.speed,11,null,occupied(g,p)).n,2)
 assert.ok(!act(g,p,{cmd:'train',fill:true,k:11,n:3}))
 assert.ok(act(g,p,{cmd:'train',fill:true,k:11,n:2}))
 assert.equal(occupied(g,p),cap-1)
 until(g,p.queue[0].end)
 assert.equal(housing(p.reserve),cap-1)
 assert.ok(act(g,p,{cmd:'march',troops:p.reserve.map((n,k)=>k===11?n:0),edge:0,order:4,to:3}))
 assert.equal(occupied(g,p),cap-1)
 assert.ok(act(g,p,{cmd:'return',to:3}))
 assert.equal(occupied(g,p),cap-1)
 until(g,g.t+g.speed.travel)
 assert.equal(housing(p.reserve),cap-1)
 assert.equal(occupied(g,p),cap-1)
})
test('Unit profiles separate HP, actual strike damage, attack period and housing',()=>{
 assert.deepEqual(units[0].slice(5,7),[45,9])
 assert.deepEqual(units[2].slice(5,7),[22,8])
 assert.equal(units[4][11],2)
 assert.equal(units[5][11],40)
 const g=game(30),p=g.players[0]
 Object.assign(p,{progress:5,age:5,stage:11,gold:1000,food:1000})
 const barracks=plot(4)
 p.base.push(barracks)
 const quote=k=>training(p,g.speed,k,5,0)
 const heavy=quote(1).duration
 assert.ok(heavy>quote(0).duration)
 barracks.l=3
 assert.ok(quote(1).duration<heavy)
 assert.equal(quote(1).n,5)
})
test('A destroyed keep under upgrade resumes after repair and advances exactly once',()=>{
 const g=game(30),p=g.players[0]
 Object.assign(p,{progress:5,stage:2,gold:600,wood:600})
 const b=p.base[0]
 assert.ok(act(g,p,{cmd:'up',x:13,y:13}))
 const finish=b.until
 b.hp=1
 g.groups.push({i:1,id:++g.uid,to:0,k:0,n:1,hp:45,x:11,y:13,hit:0,order:0,eta:0})
 until(g,1)
 assert.ok(b.repair)
 assert.equal(busySlots(p),1)
 assert.ok(!act(g,p,{cmd:'cancelUpgrade',x:13,y:13,job:b.job}))
 until(g,12)
 assert.equal(p.age,1)
 assert.equal(b.until,finish)
 until(g,finish+2)
 assert.deepEqual([p.age,p.stage,b.l,busySlots(p)],[2,3,2,0])
})
test('All ages and the wonder can be funded through normal production, even with scarce starts',()=>{
 for(const minutes of [10,30,60]){
  const g=game(minutes,{wealth:.7,speed:.75,mode:'wonder'}),p=g.players[0]
  const build=k=>{
   for(let i=0;i<28*28;i++){
    const x=i%28,y=Math.floor(i/28)
    if(vacant(p.base,footprint(k,x,y)))return {cmd:'build',k,x,y}
   }
   assert.fail('No free plot')
  }
  const plan=[2,1,3,4,'train',1,2,8,19,'up',6,9,'up',7,10,'up',21,'up',13]
  for(const item of plan){
   const action=item==='train'?{cmd:'train',k:0,n:5}:item==='up'?{cmd:'up',x:13,y:13}:build(item)
   if(item==='up'){
    assert.ok(canAdvance(p))
    assert.ok(cost(0,p.age).every(v=>v<=limits(p,g.speed).store))
   }else if(![1,2,3,4,13,'train'].includes(item))assert.ok(choices(p).includes(item))
   while(!g.done&&!act(g,p,action))until(g,g.t+1)
   assert.ok(!g.done,'Failed to pay for '+item+' in '+minutes+' minutes')
   until(g,p.queue[0]?.end??p.base.find(b=>b.until).until)
  }
  assert.equal(p.age,5)
  assert.ok(g.t<.95*g.speed.time)
  for(const l of [2,3,4]){
   assert.ok(cost(0,l)[0]>cost(0,l-1)[0])
   assert.ok(buildSeconds(g.speed,0,l)>buildSeconds(g.speed,0,l-1))
  }
 }
})
