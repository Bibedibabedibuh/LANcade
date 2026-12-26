import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,waveTicks,buildTicks,productionTicks} from '../app/public/thronewars/kingdoms.js'
import {productionTimers} from '../app/public/thronewars/production.js'

const game=(slots=formation(2,2,true),seed=102)=>new War(seed,slots,{duration:720,grouped:true,land:0})
const build=(w,kind=0)=>w.command(0,{type:'build',kind,plot:0})

test('Auch unmittelbar vor, bei und nach der Goldzahlung beginnt die Ausbildung erst nach dem Bau',()=>{
  for(const delta of [-1,0,1]){
    const w=game()
    w.tick=waveTicks-buildTicks+delta
    assert.equal(build(w),undefined)
    const b=w.players[0].plots[0]
    const {build:bar,unit}=productionTimers(b,w.tick,false,w.end)
    assert.equal(bar.progress,0)
    assert.equal(bar.seconds,5)
    assert.equal(unit,null)
    while(w.tick<b.ready){
      assert.equal(productionTimers(b,w.tick,false,w.end).unit,null)
      w.step()
    }
    const finished=productionTimers(b,w.tick,false,w.end)
    assert.equal(finished.build,null)
    assert.equal(finished.unit.seconds,15)
    assert.equal(finished.unit.progress,0)
    for(let i=0;i<productionTicks;i++){
      assert.equal(w.units.length,0)
      assert.equal(productionTimers(b,w.tick,false,w.end).unit.progress,i/productionTicks)
      w.step()
    }
    assert.equal(w.units.length,1)
    assert.equal(productionTimers(b,w.tick,false,w.end).unit.progress,0)
  }
})
test('Zwei zeitversetzt gebaute Gebäude bilden unabhängig voneinander aus',()=>{
  const w=game()
  w.players[0].gold=200
  build(w)
  while(w.tick<70)w.step()
  assert.equal(w.command(0,{type:'build',kind:1,plot:1}),undefined)
  const times=[]
  while(w.tick<420){
    const before=w.uid
    w.step()
    if(w.uid!==before)times.push([w.tick,w.units.at(-1).plot])
  }
  assert.deepEqual(times,[[200,0],[270,1],[350,0],[420,1]])
})
test('Beim Ausbau ruht die Produktion. Stufe II startet danach mit voller Ausbildungszeit',()=>{
  const w=game()
  build(w)
  w.tick=130
  w.players[0].gold=100
  assert.equal(w.command(0,{type:'upgrade',plot:0}),undefined)
  const b=w.players[0].plots[0]
  const timers=productionTimers(b,140,false,w.end)
  assert.equal(timers.build.label,'Ausbau')
  assert.equal(timers.build.progress,.2)
  assert.equal(timers.unit,null)
  while(w.tick<180)w.step()
  assert.equal(w.units.length,0)
  assert.equal(productionTimers(b,180,false,w.end).build,null)
  assert.equal(productionTimers(b,180,false,w.end).unit.seconds,15)
  while(w.tick<329)w.step()
  assert.equal(w.units.length,0)
  w.step()
  assert.equal(w.units[0].level,2)
  assert.equal(productionTimers(b,330,false,479).unit.status,'Rundenende')
})
test('Drei Wachen rücken sofort mit der Flagge aus und belegen weiter ihre Plätze',()=>{
  const w=game()
  w.players[0].target=0
  build(w)
  while(w.tick<500)w.step()
  const p=w.snapshot().players[0]
  assert.deepEqual(p.full,[true,false,false,false])
  assert.equal(productionTimers(p.plots[0],w.tick,p.full[0],w.end).unit.status,'Limit 3/3')
  const ids=w.units.map(u=>u.id)
  w.command(0,{type:'target',to:1})
  assert.equal(w.players[0].dispatched,3)
  assert.equal(w.players[0].cooldowns.courier,0)
  assert.equal(w.snapshot().players[0].full[0],true)
  assert.ok(w.units.every(u=>!u.guarding&&u.to===1))
  while(w.tick<600)w.step()
  assert.deepEqual(w.units.map(u=>u.id),ids)
  assert.ok(w.units.every(u=>u.walk>0))
})
test('Nur freie eigene Wachen folgen der Flagge. Weder Mitspieler noch Kämpfende oder Marschierende werden umgelenkt.',()=>{
  const w=game(formation(6,3,true))
  for(const id of [0,3]){
    w.command(id,{type:'target',to:0})
    w.command(id,{type:'build',kind:0,plot:0})
  }
  while(w.tick<350)w.step()
  const [free,busy]=w.units.filter(u=>u.owner===0)
  busy.engagedUntil=w.tick+2
  const {x,y,hp}=free
  w.command(0,{type:'target',to:1})
  assert.equal(free.to,1)
  assert.deepEqual([free.x,free.y,free.hp],[x,y,hp])
  assert.equal(busy.to,0)
  assert.ok(w.units.filter(u=>u.owner===3).every(u=>u.to===0))
  w.command(0,{type:'target',to:2})
  assert.equal(free.to,1)
  assert.equal(w.players[0].dispatched,0)
})
test('Drei Bot-Stufen nutzen dieselben Ressourcen, mit unterschiedlichen Reaktionszeiten',()=>{
  const slots=formation(4,2,true)
  for(const [i,p] of slots.entries())p.difficulty=[0,1,2,0][i]
  const w=game(slots)
  w.plans.fill(w.plans[0])
  const step=()=>w.step([true,true,true,true],[true,true,true,false])
  assert.ok(w.players.every(p=>p.gold===150))
  step()
  assert.deepEqual(w.players.map(p=>p.gold),[150,50,50,50])
  while(w.tick<151)step()
  assert.equal(w.players[0].gold,75)
  assert.equal(w.players[0].plots[0].ready,201)
  assert.equal(w.players[3].plots[0].ready,51)
})
test('Schwer wählt den letzten Bauplatz nach den gegnerischen Truppen',()=>{
  for(const range of [44,178]){
    const w=game(),p=w.players[0]
    p.plots=[{kind:0},{kind:1},{kind:1},null]
    w.units.push({hp:50,team:1,x:0,y:0,range})
    w.bot(p,2)
    assert.equal(p.plots[3].kind,range===44?3:2)
    assert.equal(p.gold,0)
  }
})
test('In allen Teamgrößen wechseln die ersten Bot-Helden mit der Karte',()=>{
  for(let n=1;n<=6;n++)for(const seed of [102,103,104]){
    const w=game(formation(n*2,2,true),seed)
    for(const p of w.players)p.heroUnlocked=true
    w.step(Array(2*n).fill(true))
    for(const p of w.players)assert.equal(p.hero.kind,p.race*3+(seed+Math.floor(p.id/2))%3)
  }
})
test('Auf beiden Flanken stehen Front und Belagerung bereit, die Mitte hat Unterstützung',()=>{
  for(const n of [4,5,6])for(const seed of [102,132]){
    const w=game(formation(n*2,2,true),seed)
    for(const p of w.players){
      const path=w.map.flanks[p.id],plan=w.plans[p.id]
      assert.deepEqual(plan,w.plans[p.id^1])
      assert.ok(plan.includes(4))
      if(path[1]!==w.map.paths[p.castle][p.target][1])assert.ok(plan.includes(2))
      if(p.id<2)assert.ok(plan.includes(3))
    }
  }
})
