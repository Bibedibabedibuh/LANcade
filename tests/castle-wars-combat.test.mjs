import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,distance,productionTicks} from '../app/public/thronewars/kingdoms.js'
import {strike,impact} from '../app/games/thronewars/abilities.mjs'

const game=()=>new War(432,formation(4,2,true),{duration:720,grouped:true,land:0})
function spawn(w,id,kind,offset){
  const p=w.players[id]
  p.plots[0]={kind,level:1,ready:-productionTicks}
  w.produce(p)
  p.plots[0]=null
  return Object.assign(w.units.at(-1),{x:w.map.end.x+offset,y:w.map.end.y})
}
test('Zwei Marschkolonnen fächern im Nahkampf auf beiden Seiten auf',()=>{
  const w=game()
  for(let team=0;team<2;team++)for(let i=0;i<6;i++)spawn(w,team+2*(i%2),0,(team?1:-1)*(51+30*i))
  for(let i=0;i<32;i++)w.step()
  for(const team of [0,1]){
    const side=w.units.filter(u=>u.team===team)
    assert.ok(side.some(u=>u.y<w.map.end.y-25))
    assert.ok(side.some(u=>u.y>w.map.end.y+25))
    assert.ok(side.filter(u=>u.reload||u.attack).length>=3)
  }
})
test('Nahkämpfer antworten auf einen Fernangriff jenseits der Sichtweite und setzen ihren Marsch fort',()=>{
  const w=game(),a=spawn(w,0,0,-94),b=spawn(w,1,1,76)
  a.guarding=true
  strike(w,b,a);impact(w,w.shots.shift())
  assert.equal(a.attacker,b.id)
  const destination=a.to
  for(let i=0;i<45&&b.hp===b.max;i++){w.tick++;w.advance(a)}
  assert.ok(b.hp<b.max)
  assert.equal(a.to,destination)
  b.hp=0
  const old=a.walk
  for(let i=0;i<4;i++){w.tick++;w.advance(a)}
  assert.ok(a.walk>old)
})
test('Ein eigener Fernkämpfer wehrt sich aus dem Stand, ohne das Ziel der Flagge zu ändern',()=>{
  const w=game(),a=spawn(w,0,1,-80),b=spawn(w,1,1,80)
  strike(w,b,a);impact(w,w.shots.shift())
  w.advance(a)
  assert.equal(a.victim,b)
  assert.equal(a.walk,0)
})
test('Ein unbeschäftigter Held verfolgt den Schützen, ein Bewegungsbefehl unterbricht die Verfolgung',()=>{
  const w=game(),p=w.players[0]
  p.heroUnlocked=true
  w.command(0,{type:'hero',action:'recruit',kind:0})
  const h=Object.assign(w.units[0],w.map.end),b=spawn(w,1,1,163)
  strike(w,b,h);impact(w,w.shots.shift())
  w.advance(h)
  assert.equal(h.counter,b.id)
  assert.equal(w.command(0,{type:'hero',action:'move',x:h.x-150,y:h.y}),undefined)
  const before=distance(h,b)
  strike(w,b,h);impact(w,w.shots.shift())
  for(let i=0;i<8;i++){w.tick++;w.advance(h)}
  assert.ok(distance(h,b)>before)
  assert.equal(h.counter,null)
})
