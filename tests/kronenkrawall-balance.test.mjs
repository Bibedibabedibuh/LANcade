import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,act,quit} from '../app/games/kronenkrawall/engine.mjs'
import {production,baseYield,buildSeconds,limits,health,training,cost,occupied,units,housing,choices,canAdvance,siegeArmor,siegeAttackers,siegeFinale,keepProtection,garrisonReadyAt,duelPauseLimit} from '../app/public/kronenkrawall/rules.js'
import {busySlots,vacant,footprint} from '../app/public/kronenkrawall/defense.js'

const game=(minutes=10,settings={})=>match([{id:'a'},{id:'b'}],{minutes,events:false,heroes:false,...settings})
const plot=(k,x=2,y=2,l=1)=>({k,x,y,l,hp:health(k,l)})
const until=(g,time)=>{while(!g.done&&g.t<time)tick(g)}

test('Duel protection fades without increasing weapon strength or changing earthquake damage',()=>{
 for(const minutes of [10,30,60]){
  const g=game(minutes,{mode:'siege'})
  assert.equal(siegeAttackers(g),1)
  assert.equal(keepProtection(g,0,0),1)
  assert.equal(siegeArmor(g,0),2*siegeArmor(g))
  assert.equal(siegeArmor(g,8),siegeArmor(g))
  const start=siegeArmor(g)
  g.t=g.speed.time/2
  const mid=siegeArmor(g)
  g.t=g.speed.time
  assert.ok(start>mid&&mid>siegeArmor(g)&&siegeArmor(g)>1)
 }
})

test('Duel protection reaches its cap at 35 minutes and never reads bot strength',()=>{
 const armor=(minutes,bot)=>{
  const g=match([{id:'d',bot},{id:'a',bot}],{mode:'siege',minutes})
  g.t=g.speed.time/2
  return siegeArmor(g,0)
 }
 assert.ok(armor(30)<armor(35))
 assert.equal(armor(35),armor(60))
 for(let minutes=10;minutes<=60;minutes++){
  if(minutes>10)assert.ok(armor(minutes)>=armor(minutes-1))
  for(const bot of [0,1,2])assert.equal(armor(minutes,bot),armor(minutes))
 }
})

test('Siege protection matches the client, the last quarter and the remaining attackers',()=>{
 const roster=Array.from({length:12},(_,i)=>({id:String(i)}))
 for(const minutes of [10,20,30,45,60]){
  const g=match(roster,{mode:'siege',minutes})
  const client={settings:g.r,players:g.players,speed:g.speed}
  const final=siegeFinale(g)
  assert.equal(final,minutes*45)
  const at=t=>{
   g.t=t;client.t=t
   assert.equal(siegeArmor(g),siegeArmor(client))
   assert.equal(siegeArmor(g,0),siegeArmor(client,0))
   assert.equal(keepProtection(g,0,0),keepProtection(client,0,0))
   return siegeArmor(g)
  }
  const start=at(0),before=at(final-1),entry=at(final),after=at(final+1)
  assert.ok(entry-after>before-entry&&before>entry&&entry>after)
  assert.ok(at(g.speed.time)<start/4)
  assert.equal(keepProtection(g,1,0),1)
  assert.equal(keepProtection(g,0,16),1)
  for(let i=11;i>1;i--){
   const previous=siegeArmor(g),keep=siegeArmor(g,0)
   g.players[i].online=false
   assert.equal(siegeArmor(g),previous)
   assert.equal(siegeArmor(g,0),keep)
   assert.equal(siegeAttackers(g),i)
   assert.equal(keepProtection(g,0,0),i+1)
   quit(g,g.players[i])
   assert.ok(siegeArmor(g)<previous)
   assert.ok(siegeArmor(g,0)<keep)
  }
  const duel=game(minutes,{mode:'siege'})
  duel.t=g.t
  assert.equal(siegeArmor(g,0),siegeArmor(duel,0))
  assert.equal(keepProtection(g,0,0),1)
  quit(g,g.players[1])
  assert.equal(siegeArmor(g,0),1)
 }
 for(const mode of ['crown','horde','team','last','hill','gold','wonder']){
  const g=match(roster,{mode})
  assert.equal(siegeArmor(g),1)
  assert.equal(keepProtection(g,0,0),1)
 }
})

test('The first upgrade cannot silence the garrison for the entire opening raid in a long duel',()=>{
 const g=match([{id:'d',bot:1},{id:'a',bot:1}],{mode:'siege',minutes:60},4950)
 const keep=g.players[0].base[0]
 const duration=buildSeconds(g.speed,0,1)
 assert.equal(garrisonReadyAt(g,{...keep,job:1,up:true,until:300+duration}),360)
 until(g,900)
 assert.ok(g.players[1].attacks>0)
 assert.equal(g.t,900)
 assert.ok(keep.hp>0&&keep.l>=2)
})

test('Only late duel upgrades get the extra wave window around 25 and 35 minutes',()=>{
 const limitsByMinute=new Map([[23,115],[24,140],[25,165],[26,140],[27,115],
  [33,115],[34,140],[35,165],[36,140],[37,115]])
 for(let minutes=10;minutes<=60;minutes++){
  for(const speed of [.75,1,1.5]){
   const g=game(minutes,{mode:'siege',speed})
   const client={settings:g.r,players:g.players,speed:g.speed}
   for(const l of [1,2,3,4]){
    const limit=l===1?60:l===2?90:limitsByMinute.get(minutes)??90
    const duration=buildSeconds(g.speed,0,l)
    const b={...plot(0),l,job:1,up:true,until:500+duration}
    const ready=500+Math.min(limit,duration)
    assert.equal(duelPauseLimit(g.speed,l),limit)
    assert.equal(garrisonReadyAt(g,b),ready)
    assert.equal(garrisonReadyAt(client,b),ready)
    assert.equal(garrisonReadyAt(g,{...b,repair:true}),b.until)
    assert.equal(garrisonReadyAt({...g,players:[...g.players,{i:2}]},b),b.until)
   }
  }
 }
})

test('A defending garrison resumes on the old level after the extra duel window',()=>{
 for(const minutes of [25,35]){
  const g=game(minutes,{mode:'siege'})
  const p=g.players[0],keep=p.base[0]
  const end=buildSeconds(g.speed,0,4)
  Object.assign(keep,{l:4,hp:health(0,4),job:1,up:true,until:end})
  p.reserve[0]=1
  const unit={id:++g.uid,i:1,to:0,k:0,n:1,hp:45,x:keep.x+3,y:keep.y,ice:190,eta:0}
  g.groups.push(unit)
  g.t=164
  tick(g)
  assert.equal(unit.hp,45)
  until(g,166)
  assert.ok(unit.hp<45)
  assert.equal(keep.l,4)
  assert.equal(keep.until,end)
 }
})

test('Only an occupied duel keep resumes fire after 90 seconds of a long upgrade',()=>{
 for(const condition of ['ready','empty','ice','repair','group','crown']){
  const roster=Array.from({length:condition==='group'?3:2},(_,i)=>({id:String(i)}))
  const g=match(roster,{minutes:60,mode:condition==='crown'?'crown':'siege',heroes:false,events:false})
  const p=g.players[0],keep=p.base[0]
  const end=buildSeconds(g.speed,0,3)
  Object.assign(keep,{l:3,hp:health(0,3),job:1,up:true,until:end,repair:condition==='repair'})
  if(condition==='ice')keep.ice=95
  if(condition!=='empty')p.reserve[0]=1
  const unit={id:++g.uid,i:1,to:0,k:0,n:1,hp:45,x:keep.x+3,y:keep.y,ice:120,eta:0}
  g.groups.push(unit)
  g.t=89.5
  tick(g)
  assert.equal(unit.hp,45)
  assert.equal(garrisonReadyAt(g,keep),['group','crown','repair'].includes(condition)?end:90)
  until(g,91)
  assert.equal(unit.hp<45,condition==='ready',condition)
  assert.equal(keep.l,3)
  assert.equal(keep.until,end)
 }
})

test('Protection scales continuously through the finale for every roster and match duration',()=>{
 for(let minutes=10;minutes<=60;minutes++){
  const g=game(minutes,{mode:'siege'})
  for(const progress of [0,.15,.45,.5,.75,.9,1]){
   g.t=g.speed.time*progress
   let last=1,lastKeep=1
   for(let seats=2;seats<=12;seats++){
    g.players=Array.from({length:seats},(_,i)=>({i}))
    const armor=siegeArmor(g)
    assert.ok(armor>last)
    const keep=siegeArmor(g,0)
    assert.ok(keep>lastKeep)
    assert.equal(siegeArmor(g,8),armor)
    assert.equal(keepProtection(g,0,0),seats===2?1:seats)
    if(seats<=5||minutes===10)assert.equal(keep,armor*seats)
    else assert.ok(keep>armor*seats&&keep<=armor*seats*1.7)
    lastKeep=keep
    if(seats>=7){
     const cap=Math.min(1,(g.speed.cap-60)/56)**2.5
     const original=1+((seats-1)**(1-.5*progress)-1)*(12.5+34.5*cap)*
      (1-(.6-.3*cap)*Math.max(0,4*progress-3))
     assert.ok(Math.abs(armor-original)<1e-8)
    }
    last=armor
   }
  }
 }
})

test('Extra protection is limited to the keep and follows active armies, not difficulty',()=>{
 for(const [minutes,weight] of [[10,0],[15,.5],[20,1],[25,1],[30,.25],[35,.75],[45,.75],[60,.25]]){
  const g=game(minutes,{mode:'siege'})
  g.t=g.speed.time*.8
  for(const [seats,bonus] of [[5,0],[6,.4],[7,.5],[8,.6],[9,.7],[12,.7]]){
   g.players=Array.from({length:seats},(_,i)=>({i}))
   const base=siegeArmor(g)
   const keep=base*seats*(1+bonus*weight)
   for(const bot of [undefined,0,1,2]){
    for(const p of g.players)p.bot=bot
    assert.equal(siegeArmor(g,0),keep)
    for(const k of [1,8,16,21])assert.equal(siegeArmor(g,k),base)
    assert.equal(keepProtection(g,0,0),seats)
   }
  }
 }
})

test('Small sieges allow a defence and a breakthrough without ending in the first wave',()=>{
 for(let seats=2;seats<=6;seats++){
  const winners=new Set()
  for(const bot of [0,1,2])for(const seed of [7351,8031,912,224]){
   const roster=Array.from({length:seats},(_,i)=>({id:String(i),bot,hero:i}))
   const g=match(roster,{mode:'siege',minutes:10},seed)
   while(!g.done){tick(g);g.fx.length=0}
   const fell=g.players[0].base[0].hp===0
   assert.equal(g.players[1].score,Number(fell))
   assert.equal(g.players[0].score,Number(!fell))
   assert.ok(g.t>g.speed.time*.25)
   winners.add(fell)
   if(winners.size===2)break
  }
  assert.equal(winners.size,2,seats+' players')
 }
})

test('Both sides can win a twelve-seat siege before or at the time limit',()=>{
 const roster=Array.from({length:12},(_,i)=>({id:String(i),bot:i%3,hero:i%8}))
 const winners=new Set()
 for(const seed of [7351,912,8031,224]){
  const g=match(roster,{mode:'siege',minutes:10},seed)
  while(!g.done){tick(g);g.fx.length=0}
  const fallen=g.players[0].base[0].hp===0
  assert.ok(g.t>g.speed.time/2,'opening wave decided the siege')
  assert.equal(!!g.players[0].out,fallen)
  assert.ok(g.players.every(p=>p.score===Number(fallen===!!p.team)))
  if(!fallen)assert.equal(g.t,g.speed.time)
  winners.add(fallen)
 }
 assert.equal(winners.size,2)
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
