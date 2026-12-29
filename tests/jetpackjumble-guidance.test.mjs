import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ranked,runner,hallTicks} from '../app/public/jetpackjumble/rules.js'
import {RaceGap,mainDuel,guidance,passSource,lessonText} from '../app/public/jetpackjumble/guidance.js'
import {signals} from '../app/public/jetpackjumble/audio.js'
import {race,tick,collect,collide} from '../app/games/jetpackjumble/race.mjs'
import {draft,milestones,projectile} from '../app/games/jetpackjumble/specials.mjs'

const field=()=>['Mia','Kai','Jo'].map((name,i)=>runner({name,id:name,online:true,avatar:i},i))

test('confirmed pass remains bound to its launch source after rank, trail and packet changes',()=>{
  const [a,b,p]=field(),all=[p,b,a]
  a.x=2;a.trail=[-2,0,1,0]
  for(let t=1;t<=18;t++)draft(all,p,t)
  b.x=1;b.trail=a.trail;a.trail=[]
  draft(all,p,19)
  assert.equal(p.passTarget,a.slot)
  p.x=1.5
  milestones(all,p,20)
  assert.equal(p.lastPass,undefined)
  p.x=3
  for(let t=21;t<65;t++)milestones(all,p,t)
  assert.equal(p.passes,1)
  assert.deepEqual(p.duels,{0:1})
  const snap=JSON.parse(JSON.stringify(ranked(all)))
  assert.equal(passSource(snap[0],snap,92).name,'Mia')
  assert.equal(passSource(p,all,93),undefined)
  assert.equal(passSource(p,all,20),undefined)
  assert.equal(mainDuel(a,all).lost,1)
  a.duels={[p.slot]:2}
  assert.deepEqual(mainDuel(p,all),{slot:0,name:'Mia',won:1,lost:2,total:3})
  a.dnf=true
  assert.equal(mainDuel(p,all),null)
  assert.equal(passSource(p,all,24),undefined)
  b.passTarget=0;b.wind=120;b.x=4
  milestones(all,b,25)
  assert.equal(b.passes,0)
})

test('personal gap uses nearest distinct active rank after hall one, preserves ties, solo and opt-out',()=>{
  const [a,b,p]=field(),gap=new RaceGap()
  const read=(who=p,t=hallTicks,near=true)=>gap.update(ranked([p,a,b]),who.id,t,near)
  a.x=100;b.x=82.014;p.x=81.93
  assert.equal(read(p,hallTicks-1),'−18,1 m')
  assert.equal(read(),'P2 · −8 cm')
  assert.equal(read(p,hallTicks,false),'−18,1 m')
  assert.equal(read(a),'P2 · +18,0 m')
  b.x=100.004
  assert.equal(read(),'P1 · −18,1 m')
  assert.equal(read(a),'GLEICHAUF')
  assert.equal(gap.update(ranked([p]),p.id,hallTicks),'SOLO')
  b.x=90;b.online=false
  assert.equal(read(),'P1 · −18,1 m')
  b.dnf=true
  assert.equal(read(),'P1 · −18,1 m')
  a.online=false
  assert.equal(read(p,hallTicks+1),'–')
  assert.equal(read(p,hallTicks+37),'–')
})

test('a change must persist for 36 ticks and resets when a pilot retakes the place',()=>{
  const [a,b]=field(),gap=new RaceGap()
  const read=t=>gap.update(ranked([a,b]),a.id,1800+t)
  b.x=2
  assert.equal(read(0),'P1 · −2,0 m')
  a.x=3
  assert.equal(read(1),'P1 · −2,0 m')
  assert.equal(read(36),'P1 · −2,0 m')
  a.x=1
  assert.equal(read(37),'P1 · −1,0 m')
  a.x=4
  read(38)
  assert.equal(read(73),'P1 · −1,0 m')
  assert.equal(read(74),'P2 · +2,0 m')
  a.x=5
  assert.equal(read(75),'P2 · +3,0 m')
})

test('target and lock are exclusive, suppress bonus sounds and defer only the current vehicle',()=>{
  const [p]=field(),was={...p}
  collect(p,{kind:'car',ride:2},10)
  assert.deepEqual(signals(was,{...p,chain:18,coins:1},10),['car'])
  assert.deepEqual(signals(was,{...was,chain:18,coins:1},10),['charge'])
  assert.deepEqual(signals(was,{...was,wind:70,coins:1},10),['draft'])
  p.shot={at:120,y:7};p.coins++;p.chain=18
  milestones([p],p,22)
  assert.deepEqual(guidance(p,57),{alarm:'target',banner:'ZIEL ERFASST'})
  assert.deepEqual(signals(was,p,22),['target'])
  assert.deepEqual(signals({...p,coins:0},p,50,45),[])
  assert.deepEqual(signals({...p,coins:0},p,58,57),['locked'])
  assert.deepEqual(signals(was,p,59,15),['locked'])
  assert.deepEqual(signals(p,p,59,58),[])
  assert.deepEqual(guidance(p,58),{alarm:'locked',banner:'HÖHE WECHSELN!'})
  p.shot=null
  assert.match(guidance(p,120).info,/Federbox/)
  assert.match(guidance(p,239).info,/Federbox/)
  assert.match(guidance(p,240).info,/Stufe 1/)
  p.ride=0
  assert.doesNotMatch(guidance(p,125).info,/Federbox/)
})

test('first missed opportunity is factual, retained once and cleared for rematch',()=>{
  const [a,p]=field()
  a.x=2;a.trail=[-1,0,1,0]
  for(let t=1;t<=12;t++)draft([a,p],p,t)
  p.y=10
  draft([a,p],p,13)
  assert.equal(p.lesson.kind,'wake')
  p.shot={at:75,y:10}
  projectile(p,75,collide)
  assert.match(lessonText(p.lesson),/Kurze Spur/)
  const g=race([{id:'a'}],123)
  const q=g.players[0]
  assert.equal(lessonText(q.lesson),'')
  q.combo=5
  g.tick=1;g.items=[1,2,3].map(x=>({kind:'coin',x,y:20}))
  while(g.tick<14)tick(g)
  assert.equal(q.lesson.kind,'combo')
  assert.equal(q.combo,0)
  a.shot={at:80,y:0}
  projectile(a,80,collide)
  assert.equal(a.lesson.kind,'rocket')
})
