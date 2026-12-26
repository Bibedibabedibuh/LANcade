import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {arena,formation,checkSetup,distance,lands} from '../app/public/thronewars/kingdoms.js'

const game=(slots,seconds=360)=>new War(11231,slots,{duration:seconds,grouped:true})
const run=(w,ticks,bots=[])=>{for(let i=0;i<ticks;i++)w.step(bots)}
test('Eine Karte für jede Aufteilung mit 2 bis 12 Plätzen',()=>{
  assert.equal(lands.length,6)
  for(let size=2;size<=12;size++)for(let teams=2;teams<=size;teams++)for(const shared of [false,true]){
    const slots=formation(size,teams,shared)
    const map=arena(19782,slots,true)
    assert.deepEqual(map,arena(19782,slots,true))
    assert.equal(map.castles.length,shared?teams:size)
    assert.equal(map.castles.reduce((n,f)=>n+f.max,0),1500*size)
    const ring=[...map.castles].sort((a,b)=>Math.atan2(a.y-map.H/2,a.x-map.W/2)-Math.atan2(b.y-map.H/2,b.x-map.W/2))
    assert.equal(ring.filter((a,i)=>a.team!==ring[(i+1)%ring.length].team).length,teams)
    for(const a of ring)for(const b of ring)if(a!==b){
      const path=map.paths[a.id][b.id]
      assert.deepEqual(path,[...map.paths[b.id][a.id]].reverse())
      assert.ok(distance(a,b)>540)
    }
  }
  const slots=formation(12,3,false)
  assert.notDeepEqual(arena(8972,slots,false).castles,arena(8972,slots,true).castles)
})
test('Freie Burgnummern, gemischte Völker und unzulässige Zuordnungen',()=>{
  const slots=formation(6,3,true)
  slots[3].race=1
  slots[2].castle=11
  const w=game(slots)
  assert.equal(w.byId.get(0).max,3000)
  assert.equal(w.byId.get(11).owners[0],2)
  slots[2].castle=1
  assert.match(checkSetup(slots),/zwei Teams/)
  assert.throws(()=>game(formation(2,1,false)))
})
test('Individuelle Ökonomie, Produktion nach Bau und keine Umleitung marschierender Truppen',()=>{
  const w=game(formation(6,3,true))
  assert.ok(w.command(-1,{type:'build',kind:0,plot:0}))
  for(const plot of [-1,4,0.2,'0'])assert.ok(w.command(0,{type:'build',kind:1,plot}))
  assert.equal(w.command(0,{type:'target',to:1}),undefined)
  assert.equal(w.command(0,{type:'build',kind:0,plot:0}),undefined)
  assert.ok(w.command(0,{type:'build',kind:1,plot:0}))
  assert.equal(w.players[0].gold,50)
  assert.equal(w.players[3].gold,150)
  run(w,149)
  assert.equal(w.units.length,0)
  w.step()
  assert.equal(w.players[0].gold,75)
  assert.equal(w.units.length,0)
  run(w,50)
  const first=w.units[0]
  assert.equal(first.to,1)
  assert.ok(w.command(0,{type:'target',to:9}))
  w.command(0,{type:'target',to:2})
  run(w,150)
  assert.equal(first.to,1)
  assert.equal(w.units.at(-1).to,2)
  assert.equal(w.players[0].gold,100)
})
test('Verteidigung blockiert keinen Wechsel zur Unterstützung. Keine vierte Einheit am selben Platz.',()=>{
  const w=game(formation(4,2,false))
  w.command(0,{type:'build',kind:1,plot:0})
  w.command(0,{type:'target',to:0})
  run(w,500)
  assert.equal(w.units.length,3)
  w.command(0,{type:'target',to:2})
  run(w,100)
  assert.equal(w.units.length,3)
  assert.equal(w.units.at(-1).to,2)
  run(w,480)
  assert.ok(w.units.every(u=>u.to===2))
  assert.equal(w.byId.get(2).hp,1500)
})
test('Automatischer Burgenfall und Ranggleichheit innerhalb eines Teams',()=>{
  const w=game(formation(4,2,true))
  run(w,3600,[true,false,true,false])
  assert.equal(w.byId.get(1).hp,0)
  assert.deepEqual(w.places,[1,1,3,3])
  assert.deepEqual(w.order.slice(0,2),[0,2])
})
test('Zeitablauf vergleicht prozentuale LP unabhängig von der Anzahl der Burgen',()=>{
  const slots=formation(5,2,false)
  slots[2].castle=0
  const w=game(slots,1)
  w.byId.get(0).hp=2100
  w.byId.get(1).hp=1100
  run(w,10)
  assert.deepEqual(w.order.slice(0,2),[1,3])
  assert.deepEqual(w.places,[1,1,3,3,3])
})
test('Zwölf Bots kämpfen auf einer gemeinsamen Karte bis zur Entscheidung',()=>{
  const w=game(formation(12,3,false))
  run(w,3600,Array(12).fill(true))
  assert.equal(w.order.length,12)
  assert.ok(w.players.some(p=>p.kills))
  assert.ok(w.players.some(p=>p.damage))
  assert.ok(w.units.length<=144)
})
