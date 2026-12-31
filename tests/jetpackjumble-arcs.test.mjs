import test from 'node:test'
import assert from 'node:assert/strict'
import {race,tick,collect} from '../app/games/jetpackjumble/race.mjs'
import {arcLength,arcEnergy,course,END,TOP,runner} from '../app/public/jetpackjumble/rules.js'
import {signals} from '../app/public/jetpackjumble/audio.js'

const players=[0,1].map(avatar=>({avatar,id:'pilot'+avatar,online:true}))

test('gold arcs are continuous, in bounds, and identical for both modes',()=>{
  for(let seed=0;seed<100;seed++){
    const arcs=mode=>course(seed,mode).items.filter(a=>a.arc)
    const items=arcs('classic')
    assert.deepEqual(items,arcs('party'))
    assert.ok(items.length>=arcLength&&items.length%arcLength===0)
    for(const [i,item] of items.entries()){
      assert.equal(item.arc,1+i%arcLength)
      assert.ok(item.y>=0&&item.y<=TOP)
      if(item.arc>1)assert.equal(item.x-items[i-1].x,3)
    }
  }
})

for(const mode of ['classic','party'])test(mode+' first arc: two pilots, 13 pickups by thrust only',()=>{
  const g=race(players,35,mode)
  const [pilot,other]=g.players
  g.tick=0
  // Skip the introductory trail so the 20-coin automatic magnet never activates.
  const edges=new Set([0,80,136,168,184,192,208,216,256,264])
  while(pilot.x<89){
    if(edges.has(g.tick))pilot.down=!pilot.down
    tick(g)
  }
  assert.equal(pilot.arcs,1)
  assert.equal(pilot.coins,arcLength)
  assert.equal(pilot.energy,arcEnergy)
  assert.equal(pilot.hits+pilot.rides+pilot.magnet,0)
  assert.equal(other.arcs,0)
  assert.equal(race(players,35,mode).players[0].arcs,0)
})

test('missed and skipped coins invalidate this arc only, with or without a magnet',()=>{
  for(const skip of [false,true]){
    const g=race(players.slice(0,1),88),[p]=g.players
    Object.assign(g,{tick:0,hazards:[],items:[]})
    for(let i=0;i<arcLength*2;i++)g.items.push({kind:'coin',arc:1+i%arcLength,x:1+i,y:i===6&&!skip?TOP:0})
    p.magnet=500
    while(p.next<arcLength){
      if(skip&&p.next===6)p.x+=2
      tick(g)
    }
    assert.equal(p.arcs,0)
    assert.equal(p.arc,0)
    while(p.next<g.items.length)tick(g)
    assert.equal(p.arcs,1)
  }
})

test('rush counts physical coins, not their value. An arc can trigger adrenaline just once',()=>{
  const g=race(players.slice(0,1),11),[p]=g.players
  g.tick=0;g.hazards=[];g.events=[{kind:'rush',start:0,end:500}]
  g.items=Array.from({length:arcLength},(_,i)=>({x:i+1,y:0,kind:'coin',arc:i+1}))
  p.energy=95
  while(p.next<arcLength-1)tick(g)
  assert.equal(p.coins,24)
  assert.equal(p.arc,12)
  assert.equal(p.arcs,0)
  while(p.next<arcLength)tick(g)
  assert.equal(p.coins,26)
  assert.equal(p.arcs,1)
  assert.equal(p.energy,5)
  assert.equal(p.adrenaline,p.arcAt+100)
  tick(g)
  assert.equal(p.energy,5)
})

test('arc sound is confirmed once, never masking impact, boost start or rocket lock',()=>{
  const a=runner(players[0],0),b={...a,coins:13,arcs:1,arcAt:97}
  assert.deepEqual(signals(a,b,100),['arc'])
  assert.deepEqual(signals(b,b,101),[])
  assert.deepEqual(signals(a,{...b,shot:{at:146}},100),['locked'])
  assert.deepEqual(signals(a,{...b,boost:221,boosts:1},100),['boost'])
  assert.ok(!signals(a,{...b,hit:99},100).includes('arc'))
})

test('round records keep separate rides, exclude portal jumps and include the impact tick',()=>{
  const g=race(players,12,'classic'),[p,other]=g.players
  g.tick=END-10
  g.items=[{kind:'warp',x:.1,y:0},{kind:'car',ride:1,x:8,y:0},{kind:'car',ride:2,x:9,y:0}]
  g.hazards=[]
  collect(p,{kind:'car',ride:1},g.tick)
  other.y=TOP
  while(g.tick<END-1)tick(g)
  assert.equal(p.rideBest,undefined)
  p.guard=0
  g.hazards=[{kind:'bar',x:p.x+.4,y:0,phase:0,slope:0}]
  tick(g)
  assert.equal(p.broken,1)
  // At just under 24 m/s, x=9 is crossed on tick 6, leaving four ticks.
  assert.deepEqual(p.rideBest,[120,160,0,0,0,0,0])
  assert.equal(other.rideBest,undefined)
  assert.equal(race(players,12).players[0].rideBest,undefined)
})
