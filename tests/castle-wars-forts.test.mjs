import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,fortBuildTicks,fortStages,productionTicks} from '../app/public/thronewars/kingdoms.js'
import {champions} from '../app/public/thronewars/champions.js'
import {meleeFrames} from '../app/public/castle/melee.js'

const game=()=>new War(825,formation(4,2,true),{duration:720,grouped:true})
const step=(w,n)=>{for(let i=0;i<n;i++)w.step()}
const upgrade=level=>({type:'fortify',level})

test('Gemeinsamer Vorposten bis Zitadelle · Kosten, Bauzeit und Schaden während des Baus',()=>{
  const w=game(),f=w.byId.get(0),p=w.players[0]
  assert.deepEqual(fortStages.map(s=>s.name),['Vorposten','Burg','Festung','Zitadelle'])
  assert.deepEqual([f.level,f.max,f.hp],[1,3000,3000])
  assert.ok(w.command(0,upgrade(3)))
  for(const [level,cost] of [[2,75],[3,100],[4,125]]){
    p.gold=cost-1
    assert.ok(w.command(0,upgrade(level)))
    p.gold++
    assert.equal(w.command(0,upgrade(level)),undefined)
    assert.equal(p.gold,0)
    assert.equal(f.expansion.ready,w.tick+fortBuildTicks)
    step(w,fortBuildTicks-1)
    assert.equal(f.level,level-1)
    if(level===2)w.hit(f,1500,1)
    w.step()
    assert.equal(f.level,level)
    assert.equal(f.max,3000+(level-1)*300)
    assert.equal(f.hp,f.max/2)
    assert.equal(f.expansion,null)
    assert.equal(w.byId.get(1).level,1)
  }
  p.gold=1000
  assert.ok(w.command(0,upgrade(5)))
  assert.equal(p.gold,1000)
})

test('Nur ein Ausbau pro Burg · anderer Baumeister und laufende Produktion bleiben frei',()=>{
  const w=game(),p=w.players[0],partner=w.players[2]
  p.gold=400
  p.plots[0]={kind:0,level:1,ready:1-productionTicks}
  assert.equal(w.command(0,upgrade(2)),undefined)
  assert.ok(w.command(2,upgrade(2)))
  assert.equal(partner.gold,150)
  assert.ok(w.command(0,{type:'shop'}))
  assert.ok(w.command(0,{type:'build',kind:1,plot:1}))
  assert.equal(w.command(2,{type:'shop'}),undefined)
  w.step()
  assert.equal(w.units[0].owner,0)
  assert.equal(w.byId.get(0).level,1)
  assert.equal(w.byId.get(0).expansion.builder,0)
  step(w,fortBuildTicks)
  assert.ok(w.command(2,upgrade(2)))
  assert.equal(partner.gold,100)
})

test('Eine zerstörte Burg beendet den Ausbau endgültig',()=>{
  const w=game(),f=w.byId.get(0)
  assert.equal(w.command(0,upgrade(2)),undefined)
  w.hit(f,f.max,1)
  assert.equal(f.expansion,null)
  assert.ok(w.command(2,upgrade(2)))
  step(w,fortBuildTicks)
  assert.equal(f.level,1)
  assert.equal(f.hp,0)
  assert.equal(w.snapshot().forts[0].fallen,0)
})

test('Severin trennt Angriff und Eiszauber von der Todesanimation',()=>{
  const mage=champions[1],frame=pose=>mage.poses[pose]
  assert.deepEqual(meleeFrames(mage.row).map(frame),[5,6,6,7])
  assert.deepEqual(mage.cast.map(frame),[5,5,6,6,6,6,7,7])
  assert.deepEqual([9,10,11].map(frame),[8,9,10])
})
