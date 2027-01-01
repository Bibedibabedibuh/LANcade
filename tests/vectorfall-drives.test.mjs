import test from 'node:test'
import assert from 'node:assert/strict'
import {match,input,tick} from '../app/games/vectorfall/engine.mjs'
import {courseTime,flight,untilGate,driving,travel,cellHeight,height,HOVER,JUMP,GLIDE,OVERDRIVE,WARP,BLOCK,fall} from '../app/public/vectorfall/rules.js'
import {planAbility} from '../app/public/vectorfall/abilities.js'
import {synthesize} from '../app/public/vectorfall/sfx.js'

function setup(mode='solo',tempo=100){
  const g=match(mode==='solo'?[{id:1}]:[{id:1},{id:2}],{mode,tempo,events:true,sector:-1,protect:0},7)
  const p=g.players[0]
  g.t=0;p.energy=100
  const send=(cmd='use')=>input(g,p,{seq:p.seq+1,cmd,tick:g.t})
  return {g,p,send}
}
test('Both drives are selectable in solo and multiplayer, never in Pure Skill, Hardcore or Sudden Death',()=>{
  for(const mode of ['solo','standard']){
    const {g,p,send}=setup(mode)
    send('cycle');send('cycle')
    assert.equal(p.ability,OVERDRIVE)
    send('cycle')
    assert.equal(p.ability,WARP)
    g.sudden=true;send()
    assert.equal(p.energy,100)
  }
  for(const mode of ['pure','hard']){
    const {p,send}=setup(mode)
    for(const a of [WARP,OVERDRIVE]){p.ability=a;send();assert.equal(p.energy,100)}
  }
})
test('Overdrive earns exactly 60 course ticks in four seconds, including successive activations',()=>{
  const {p,g,send}=setup()
  p.ability=OVERDRIVE
  for(const at of [0,240]){
    g.t=at
    const before=courseTime(p,g.t)
    send();send()
    assert.equal(p.energy,at?20:60)
    assert.equal(courseTime(p,at),before)
    assert.equal(flight(p,at,g.r).v,225)
    assert.equal(untilGate(p,at,before+200),160)
    assert.equal(untilGate(p,at,before+420),360)
    assert.ok(driving(p,at+239))
    assert.ok(!driving(p,at+240))
    assert.equal(courseTime(p,at+240),before+300)
    assert.equal(flight(p,at+240,g.r).v,180)
  }
})
test('Overdrive resolves every fractional gate crossing once, including a lethal collision and pad recovery',()=>{
  for(let offset=0;offset<5;offset++)for(const action of ['hit','pad','fatal']){
    const {g,p,send}=setup()
    g.t=offset
    const h=g.track(0).gates[0]
    p.x=p.to=action==='pad'?h.target:h.closed[0]
    if(action==='fatal')p.shield=0
    p.ability=OVERDRIVE;send()
    while(g.t<180&&!g.done)tick(g)
    assert.equal(p.hits,action==='pad'?0:1)
    assert.equal(p.exit!=null,action==='fatal')
    if(action==='pad')assert.equal(p.pad,1)
    if(action!=='fatal')assert.equal(courseTime(p,g.t),180+(180-offset)/4+(action==='pad'?6:-7))
  }
})
test('Warp landing checks every tempo and sector, including chasms, forks and rapid late-game gates',()=>{
  let warps=0,gaps=0
  for(const tempo of [85,100,115]){
    const {g,p}=setup('solo',tempo)
    p.ability=WARP
    for(let i=0;i<34;i++){
      const b=g.track(i)
      for(let t=b.base;t<b.base+BLOCK;t+=3){
        g.t=t;p.x=p.to=(b.n-1)/2
        const plan=planAbility(g,p)
        if(plan.reason!=='ready')continue
        warps++
        assert.ok(!b.fork)
        const dest=t+plan.shift,d=travel(dest,g.r).d
        assert.ok(dest<b.base+680&&plan.distance>=23.99999&&plan.distance<=60.00001)
        const next=b.gates.find(h=>h.tick>dest)
        if(next){
          assert.ok(!next.closed.includes(plan.lane))
          assert.ok(next.tick-dest>=(fall(next.k)?38:32))
        }
        for(const h of b.gates){
          if(t<h.tick&&h.tick<=dest){
            assert.ok(d>=(h.end??h.d)+12)
            if(fall(h.k))gaps++
          }
        }
      }
    }
  }
  assert.ok(warps>10000&&gaps>0)
})
test('Warp spends 60 only on success, bypassed gates award no energy or perfect sector',()=>{
  const {g,p,send}=setup()
  p.ability=WARP
  g.t=145
  p.low=true;send();assert.equal(p.energy,100)
  p.low=false;p.air=14;send();assert.equal(p.energy,100)
  p.air=0;send()
  assert.equal(p.energy,40)
  assert.equal(p.warp.distance,60)
  assert.equal(courseTime(p,g.t),217)
  tick(g)
  assert.equal(p.clean,0)
  assert.equal(p.total,0)
  g.t=607;tick(g)
  assert.equal(p.perfect,0)
})
test('All elevated energy cells are centred on the physical apex of both jumps',()=>{
  for(const jumpTicks of [JUMP,GLIDE]){
    const apex=height({air:jumpTicks/2,jumpTicks})+HOVER
    for(const g of [{k:0,highCell:true},{k:6},{k:7},{k:16}])assert.equal(cellHeight(g),apex)
  }
})
test('New drive cues are finite stereo samples with headroom',()=>{
  for(const id of ['warp','overdrive'])for(const channel of synthesize(id)){
    assert.ok(channel.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
    assert.ok(channel.some(v=>Math.abs(v)>.2))
  }
})
