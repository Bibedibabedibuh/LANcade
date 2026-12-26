import {test} from 'node:test'
import assert from 'node:assert/strict'
import {course,runner,shape,ranked,END,finale,activeEvent,available,powerFor,radius} from '../app/public/jetpackjumble/rules.js'
import {race,tick,collide,collect,result} from '../app/games/jetpackjumble/race.mjs'
import {special,prepare,projectile,launch,closeCall,awardsFor,milestones,draft} from '../app/games/jetpackjumble/specials.mjs'

const seats=n=>Array.from({length:n},(_,i)=>({id:String(i),name:'Pilot '+i,avatar:i}))
const advance=(g,n)=>{for(let i=0;i<n;i++)tick(g)}
function field(n=1,mode='party'){
  const g=race(seats(n),7,mode)
  g.items=[];g.hazards=[];g.tick=0
  return g
}
test('same seed and base layout, classic excludes all party mechanics',()=>{
  const a=course(432),b=course(432,'classic')
  assert.equal(a.mode,'party')
  assert.deepEqual(a.hazards,b.hazards)
  assert.deepEqual(a.items.filter(x=>x.kind!=='power'&&!x.recovery),b.items)
  assert.deepEqual(b.events,[])
  const g=field(2,'classic')
  g.players[0].x=110
  advance(g,1000)
  assert.equal(g.players[1].catchup,0)
  assert.equal(available(g.players[1],{kind:'sprint'},finale),false)
  assert.equal(available(g.players[1],{kind:'sprint'},finale+300),true)
})
test('solo in both modes finishes normally without phantom wind or opponents',()=>{
  for(const mode of ['classic','party']){
    const g=race(seats(1),375,mode)
    advance(g,END+180)
    assert.equal(g.done,true)
    assert.deepEqual(result(g.players).places,[['0']])
    assert.equal(g.players[0].drafts,0)
    assert.equal(g.players[0].catchup,0)
  }
})
test('combo pauses between formations, resets on three missed positions and pays each tier once',()=>{
  const g=field(),p=g.players[0]
  for(let i=1;i<=20;i++)collect(p,{kind:'coin'},i)
  assert.ok(p.magnet>0)
  g.tick=20
  advance(g,300)
  assert.equal(p.combo,20)
  closeCall(p,{kind:'bar'},321)
  assert.equal(p.energy,30)
  for(let i=21;i<=50;i++)collect(p,{kind:'coin'},i+301)
  assert.equal(p.energy,55)
  assert.equal(p.maxCombo,50)
  assert.equal(p.coins,55)
  assert.ok(p.route>350)
  g.items=[1,2,3].map(x=>({kind:'coin',x:p.x+x,y:22}))
  advance(g,15)
  assert.equal(p.combo,0)
})
test('near passes fill adrenaline, third grants bonus, protected contact has no penalty',()=>{
  const p=runner({},0)
  for(const kind of ['bar','rocket','gate'])closeCall(p,{kind},21)
  assert.equal(p.energy,90)
  closeCall(p,{kind:'bar'},22)
  assert.equal(p.energy,5)
  assert.ok(p.adrenaline>22)
  collide(p,30)
  assert.equal(p.hits,0)
})
test('wind charge tiers release when leaving or reaching maximum, with real overtakes',()=>{
  for(const [ticks,tier] of [[17,0],[18,1],[42,2],[72,3]]){
    const [a,p]=seats(2).map(runner)
    a.x=2;a.trail=[-2,0,1,0]
    for(let i=1;i<=ticks;i++)draft([a,p],p,i)
    if(ticks<72)p.y=9
    draft([a,p],p,ticks+1)
    assert.equal(p.windLevel,tier)
    if(tier){
      p.x=3
      milestones([a,p],p,ticks+2)
      milestones([a,p],p,ticks+3)
      assert.equal(p.passes,1)
      assert.equal(p.source,-1)
    }
  }
})
test('homing locks height, can be dodged, protects against repeated targeting and works alone',()=>{
  const [a,p]=seats(2).map(runner)
  a.x=7
  launch([a,p],p,10)
  a.y=13
  projectile(a,40,collide)
  assert.equal(a.shot.y,13)
  a.y=0
  projectile(a,55,collide)
  assert.equal(a.shot.y,13)
  projectile(a,108,collide)
  assert.equal(a.escapes,1)
  launch([a,p],p,110)
  assert.ok(p.deflect)
  assert.equal(a.shot,null)
  collide(p,111)
  assert.equal(p.hits,0)
  launch([a,p],p,700)
  projectile(a,798,collide)
  assert.equal(a.hits,1)
  launch([p],p,850)
  assert.ok(p.deflect)
})
test('all party pickups execute on the host and the ghost survives a vehicle swap',()=>{
  for(const power of ['drive','super','portal','ghost','homing']){
    const g=field(),p=g.players[0]
    g.items=[{kind:'power',power,y:0,x:.2}]
    tick(g)
    assert.equal(p.used,1)
    if(power==='homing')assert.ok(p.deflect)
    if(power==='super')assert.equal(radius(p,2),12)
    if(power==='drive')assert.ok(p.guard>90&&p.drive>90)
    if(power==='portal')assert.ok(p.x>9)
    if(power==='ghost'){
      collect(p,{kind:'car',ride:1},2)
      collide(p,170)
      assert.equal(p.ride,1)
      collide(p,242)
      assert.equal(p.ride,0)
    }
  }
})
test('four events, advance notice, turbo for all and no extra single-player power in classic',()=>{
  for(const e of course(991).events){
    const g=field(2)
    g.events=[e];g.tick=e.start-1
    assert.equal(activeEvent(g,g.tick),null)
    assert.equal(activeEvent(g,e.start),e.kind)
    assert.equal(activeEvent(g,e.end),null)
    g.items=[{x:.1,y:0,kind:'coin'}]
    tick(g)
    for(const p of g.players){
      assert.equal(p.coins,e.kind==='rush'?2:1)
      assert.equal(!!p.shot,e.kind==='storm')
      assert.equal(p.turbo>g.tick,e.kind==='turbo')
    }
  }
})
test('catchup tiers offer optional assistance without changing the leader',()=>{
  const g=field(5)
  g.players.forEach((p,i)=>p.x=100-[0,10,25,50,80][i])
  prepare(g,g.players,1,null)
  assert.deepEqual(g.players.map(p=>p.catchup),[0,1,2,3,4])
  assert.equal(radius(g.players[0],1),2)
  assert.ok(radius(g.players[1],1)>2)
  assert.equal(powerFor(g.players[2],{power:'portal',roll:.1}),'drive')
  for(const p of g.players)special(p,{kind:'sprint'},50)
  assert.deepEqual(g.players.map(p=>p.route>50),[false,false,false,true,true])
  assert.ok(g.players[4].route>g.players[3].route)
})
test('switch laser telegraphs both lanes, risk gate is live on both sides and clear at centre',()=>{
  const a={kind:'switch',x:10,phase:0}
  assert.deepEqual([0,65,120,185].map(n=>shape(a,n).live),[false,true,false,true])
  assert.notEqual(shape(a,65).y1,shape(a,185).y1)
  for(const y of [5,11.5,17]){
    const g=field(),p=g.players[0]
    p.y=y
    g.hazards=[{kind:'gate',phase:0,x:.2,y:11.5}]
    g.items=[{kind:'ring',gate:.2,x:.4,y:11.5}]
    advance(g,2)
    assert.equal(p.hits,y===11.5?0:1)
    assert.equal(p.route>0,y===11.5)
  }
})
test('transport, belt and warp all affect flight, skipped pickups cannot be farmed',()=>{
  for(const kind of ['tube','belt','warp']){
    const g=field(),p=g.players[0]
    g.items=[{kind,x:.1,y:0},{kind:'coin',x:2,y:0}]
    advance(g,12)
    assert.ok(p.x>3.7)
    if(kind==='tube')assert.ok(p.y>0)
    if(kind==='warp')assert.equal(p.coins,0)
  }
})
test('achievement ceremony includes ties, excludes DNF and leaves all standings unchanged',()=>{
  const list=seats(3).map(runner)
  Object.assign(list[0],{coins:150,near:5,passes:3,best:600,airHalls:1,maxCombo:50})
  list[1].coins=110
  list[2].dnf=true
  const before=ranked(list)
  const awards=awardsFor(list)
  assert.equal(awards.length,7)
  assert.ok(awards.every(a=>a.honor&&a.points===0&&!a.recipient.includes('Pilot 2')))
  assert.ok(awards[0].recipient.includes('Pilot 1'))
  assert.deepEqual(ranked(list),before)
})
