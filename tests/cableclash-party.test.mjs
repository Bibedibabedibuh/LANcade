import test from 'node:test'
import assert from 'node:assert/strict'
import {createRound,advance,interval,step,input} from '../app/games/cableclash/simulation.mjs'
import {refill,respawns} from '../app/games/cableclash/board.mjs'
import {attract,take,titles,updateEvent} from '../app/games/cableclash/events.mjs'
import {arenas,happenings,mate,move} from '../app/public/cableclash/arena.js'

function game(options={},n=2){
  let seed=5
  return createRound(Array.from({length:n},(_,id)=>({id})),options,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
}
test('Alle Arenen für 2–12 Spieler mit sicheren Startbahnen und paarweisen Tunneln',()=>{
  for(const arena of Object.keys(arenas))for(let n=2;n<=12;n++){
    const s=game({arena},n)
    assert.equal(s.portals.length,arena==='wormhole'?6:0)
    assert.equal(s.options.wrap,arena==='infinity')
    assert.equal(!!s.blocks.length,['serverroom','crossconnect','maze'].includes(arena))
    for(const c of s.portals)assert.equal(mate(s.portals,mate(s.portals,c)),c)
    for(const p of s.players){
      let head=p.body[0]
      for(let i=0;i<5;i++){
        head=move(s,head,p.dir)
        assert.ok(head>=0&&!s.portals.includes(head))
      }
    }
  }
  assert.equal(game({arena:'maze',obstacles:false}).blocks.length,0)
  assert.equal(game({arena:'wormhole',tunnels:false}).portals.length,0)
})
test('Lag betrifft nur den Sammler, Overclock alle anderen für genau fünf Sekunden',()=>{
  const s=game({wrap:true,events:false},4),[a,...others]=s.players
  s.food.clear()
  s.quota=0
  s.food.set(move(s,a.body[0],a.dir),{power:'clock',value:0})
  advance(s,200)
  assert.equal(a.clock,0)
  for(const b of others){
    assert.equal(b.clock,5200)
    assert.equal(b.interval,160)
  }
  s.food.set(move(s,a.body[0],a.dir),{power:'lag',value:0})
  advance(s,400)
  assert.equal(a.lag,5400)
  assert.ok(others.every(p=>!p.lag))
  assert.equal(a.interval,286)
  advance(s,5199)
  assert.ok(others.every(b=>b.steps>a.steps))
  assert.ok(input(s,a,{seq:1,dir:1,steps:a.steps}))
  advance(s,5200)
  assert.ok(others.every(b=>b.interval===200))
  advance(s,5400)
  assert.equal(a.interval,200)
})
test('Magnet sammelt nur Glieder im Radius ein, einmalig und ohne Jackpot',()=>{
  const s=game(),[a]=s.players
  s.food.clear()
  a.body=[50,49,48,47]
  s.food.set(50,{power:'magnet'})
  take(s,a,50)
  for(const [cell,value] of [[51,1],[52,2],[53,3],[32,10]])s.food.set(cell,{value})
  s.food.set(68,{power:'lag'})
  attract(s);attract(s)
  assert.equal(a.pending,3)
  assert.equal(a.collected,3)
  s.time=5000
  s.food.set(51,{value:3})
  attract(s)
  assert.equal(a.collected,3)
  assert.equal(s.food.size,4)
})
test('Firewall rettet einmal, Ghost Mode erlaubt nur fremde Kabel',()=>{
  const s=game(),[a,b]=s.players
  s.food.clear()
  s.quota=0
  s.food.set(1,{power:'firewall'})
  take(s,a,1)
  a.body=[17,16,15,14];a.dir=0
  step(s,[a])
  assert.equal(a.firewall,false)
  assert.equal(a.body[0],17)
  a.dir=0
  step(s,[a])
  assert.equal(a.crashes,1)
  b.body=[80,81,82,83]
  a.body=[79,78,77,76];a.dir=0
  s.food.set(1,{power:'ghost'})
  take(s,a,1)
  assert.equal(a.ghost,4000)
  step(s,[a])
  assert.equal(a.body[0],80)
  a.body=[80,79,61,62,63];a.dir=3
  step(s,[a])
  assert.equal(a.selfHits,1)
  assert.equal(a.ghost,0)
  a.body=[79,78,77,76];a.dir=0;a.ghost=4000
  s.time=4000
  step(s,[a])
  assert.equal(b.kills,1)
})
test('32 Glieder werden zu acht oder vier, dazu 1,5 s Schutz und ein erreichbares Fundstück',()=>{
  for(const retain of [false,true]){
    const s=game({retain}),[p]=s.players
    p.body=[17,16,15,14];p.pending=28;p.dir=0
    step(s,[p])
    assert.equal(p.crashCell,17)
    assert.equal(p.back,1500)
    s.time=1000
    respawns(s)
    s.time=1500
    respawns(s)
    assert.equal(p.safe,3000)
    assert.equal(p.body.length+p.pending,retain?8:4)
    assert.equal(p.collected,0)
    assert.ok(s.food.has(p.body[0]+[1,s.w,-1,-s.w][p.dir]*3))
  }
})
test('Ankündigung, Ereignisende, Gold Rush, Data Storm, Overdrive, Jackpot und Finale',()=>{
  assert.equal(game({events:false}).schedule.length,0)
  for(const duration of [60,90,120,180]){
    const s=game({duration})
    assert.equal(s.schedule.length,duration===60?2:3)
    assert.equal(s.schedule.at(-1).start,s.end-15000)
    assert.equal(new Set(s.schedule.map(e=>e.kind)).size,s.schedule.length)
  }
  for(const [kind,[,,ms]] of Object.entries(happenings)){
    const s=game({powers:false})
    s.schedule=[{kind,start:5000,until:5000+ms}]
    s.time=2000
    updateEvent(s)
    assert.equal(s.upcoming.kind,kind)
    s.time=5000
    s.food.clear()
    updateEvent(s)
    refill(s)
    assert.equal(s.active.kind,kind)
    const values=[...s.food.values()].map(item=>item.value)
    if(kind==='gold')assert.ok(values.every(v=>v===3))
    if(kind==='overload')assert.ok(values.every(v=>v>=2))
    if(kind==='storm')assert.equal(values.length,s.quota*2)
    if(kind==='drive')assert.equal(interval(s),167)
    if(kind==='jackpot')assert.equal(s.food.get(Math.floor(s.h/2)*s.w+s.w/2).value,10)
    s.time+=ms
    updateEvent(s)
    assert.equal(s.active,null)
  }
})
test('Ehrentitel ändern keine Punkte und verteilen sich auf bis zu vier Personen',()=>{
  const s=game({},6)
  s.players.forEach((p,i)=>{p.rank=i+1;p.points=100-i;p.crashes=i;p.gaps=i===3?1:0;p.kills=i===2?3:0;p.record=i===4?30:6})
  const awards=titles(s.players,s.rng)
  assert.equal(awards.length,4)
  assert.equal(new Set(awards.map(a=>a.id)).size,4)
  assert.ok(awards.every(a=>a.honor&&a.points===0))
})
