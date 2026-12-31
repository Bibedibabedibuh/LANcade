import test from 'node:test'
import assert from 'node:assert/strict'
import {createRound,advance,interval,step,input} from '../app/games/cableclash/simulation.mjs'
import {refill,respawns,direct} from '../app/games/cableclash/board.mjs'
import {forecast,plan} from '../app/games/cableclash/bots.mjs'
import {drawGates,magnetPose} from '../app/public/cableclash/renderer.js'
import {attract,take,titles,updateEvent} from '../app/games/cableclash/events.mjs'
import {arenas,happenings,mate,move} from '../app/public/cableclash/arena.js'

function game(options={},n=2){
  let seed=5
  return createRound(Array.from({length:n},(_,id)=>({id})),options,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
}
test('Alle Arenen für 2–12 Spieler mit sicheren Startbahnen und paarweisen Tunneln',()=>{
  assert.deepEqual(Object.keys(arenas),['classic','infinity','serverroom','maze'])
  for(const arena of Object.keys(arenas))for(let n=2;n<=12;n++)for(const tunnels of [false,true]){
    const s=game({arena,tunnels},n)
    assert.equal(s.portals.length,tunnels?6:0)
    assert.equal(s.options.wrap,arena==='infinity')
    assert.equal(!!s.blocks.length,['serverroom','maze'].includes(arena))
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
  assert.equal(game({arena:'wormhole'}).portals.length,6)
  assert.equal(game({arena:'wormholes'}).options.arena,'classic')
  assert.equal(game({arena:'crossconnect'}).options.arena,'serverroom')
  assert.equal(game({arena:'crossconnect',obstacles:false}).blocks.length,0)
})
test('Nur markierte Kacheln führen genau gegenüber hinaus, in beiden Richtungen',()=>{
  for(const arena of Object.keys(arenas))for(let n=2;n<=12;n++){
    const s=game({arena,wrap:true,tunnels:true},n)
    const marks=[]
    const ctx=new Proxy({translate:(x,y)=>marks.push([x/44,y/44])},{get:(obj,key)=>obj[key]??(()=>{})})
    drawGates(ctx,s)
    const {w,h}=s
    for(const vertical of [false,true]){
      const length=vertical?w:h,d=vertical?3:2
      let previous=false,count=0
      for(let i=0;i<length;i++){
        const a=vertical?i:i*w,b=a+(vertical?w*(h-1):w-1)
        const marked=marks.some(([x,y])=>vertical?x===i+.5&&y===0:y===i+.5&&x===0)
        assert.equal(marks.some(([x,y])=>vertical?x===i+.5&&y===h:y===i+.5&&x===w),marked)
        assert.equal(move(s,a,d),marked?b:-1)
        assert.equal(move(s,b,d^2),marked?a:-1)
        assert.equal(direct(s,a,b)===1,marked)
        if(marked){
          assert.ok(!previous&&i>0&&i<length-1)
          assert.ok(move(s,b,d)>=0&&move(s,a,d^2)>=0)
          count++
        }
        previous=marked
      }
      assert.ok(arena==='infinity'?count>=4:count===2)
    }
  }
})
test('The Maze hat durchgehend zwei freie Spuren, auch an Ecken, Abzweigen und Außenwänden',()=>{
  for(let n=2;n<=12;n++)for(const tunnels of [false,true])for(const wrap of [false,true]){
    const s=game({arena:'maze',wrap,tunnels},n)
    const {w,h}=s,walls=new Set(s.blocks)
    // Measure every clear span, counting the boundary as a wall.
    for(const vertical of [false,true]){
      const length=vertical?h:w
      for(let line=0;line<(vertical?w:h);line++){
        let free=0
        for(let i=0;i<=length;i++){
          if(i<length&&!walls.has(vertical?i*w+line:line*w+i)){free++;continue}
          assert.notEqual(free,1,`Single lane on ${vertical?'column':'row'} ${line} at ${i-1}, ${n} players`)
          free=0
        }
      }
    }
    // A 2x2 square must reach every free tile without using a portal or
    // crossing a boundary. This also catches diagonal bottlenecks.
    const seen=new Set([0]),covered=new Set()
    let ends=0,branches=0
    for(const c of seen){
      for(const i of [c,c+1,c+w,c+w+1])covered.add(i)
      let exits=0
      for(const next of [c-1,c+1,c-w,c+w]){
        if(next<0||next%w===w-1||next>=w*(h-1))continue
        if([next,next+1,next+w,next+w+1].some(i=>walls.has(i)))continue
        seen.add(next)
        exits++
      }
      if(exits===1){ends++;assert.ok(s.deadEnds.has(c))}
      if(exits>=3&&Math.abs(c%w-w/2)<7)branches++
    }
    assert.equal(covered.size,w*h-walls.size)
    assert.ok(ends>=4&&branches>=2)
  }
})
test('The Maze bleibt verbunden und Bots vermeiden Sackgassen und nutzen Randtore',()=>{
  for(let n=2;n<=12;n++)for(const tunnels of [false,true])for(const wrap of [false,true]){
    const s=game({arena:'maze',wrap,tunnels},n)
    const seen=new Set([0])
    for(const c of seen){
      for(let d=0;d<4;d++){
        const next=move(s,c,d)
        if(next>=0)seen.add(next)
      }
    }
    assert.equal(seen.size,s.w*s.h-s.blocks.length)
    for(const c of s.food.keys())assert.ok(!s.deadEnds.has(c))
    for(const p of s.players)assert.ok(p.body.every(c=>seen.has(c)&&!s.deadEnds.has(c)))
  }
  for(const botLevel of [0,1,2]){
    const s=game({arena:'infinity'}),[p]=s.players
    const c=s.gates.rows[0]*s.w
    Object.assign(p,{botLevel,body:[c,c+1,c+2,c+3],dir:2})
    s.food.clear()
    s.food.set(c+s.w-1,{value:3})
    plan(s,p,forecast(s))
    assert.equal(p.queue[0]??p.dir,2)
    const m=game({arena:'maze'}),[q]=m.players
    const junction=[...m.deadEnds].flatMap(b=>[0,1,2,3].map(d=>({b,d,c:move(m,b,d)})))
      .find(({c,d})=>c>=0&&!m.deadEnds.has(c)&&move(m,c,d)>=0)
    const {b,d,c:head}=junction
    Object.assign(q,{botLevel,body:[head,move(m,head,d)],dir:d^2})
    m.food.clear()
    m.food.set(b,{value:10})
    plan(m,q,forecast(m))
    assert.ok(!m.deadEnds.has(move(m,head,q.queue[0]??q.dir)))
  }
})
test('Lag betrifft nur den Sammler, Overclock alle anderen für genau fünf Sekunden',()=>{
  const s=game({wrap:true,events:false},4),[a,...others]=s.players
  for(const [i,p] of s.players.entries()){
    const head=s.gates.rows[i%2]*s.w+5+Math.floor(i/2)*12
    p.body=[head,head-1,head-2,head-3]
    p.dir=0
  }
  s.food.clear()
  s.quota=0
  s.food.set(move(s,a.body[0],a.dir),{power:'clock',value:0})
  advance(s,200)
  assert.equal(a.clock,0)
  assert.equal(a.boostOthersUntil,5200)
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
  assert.deepEqual(s.events.filter(e=>e.kind==='eat'),[
    {kind:'eat',slot:a.slot,cell:51,amount:1,attractedTo:50},
    {kind:'eat',slot:a.slot,cell:52,amount:2,attractedTo:50}
  ])
  s.time=5000
  s.food.set(51,{value:3})
  attract(s)
  assert.equal(a.collected,3)
  assert.equal(s.food.size,4)
})
test('Magnet meldet nur das gewinnende Kabel und trennt direkte Treffer',()=>{
  const s=game(),[a,b]=s.players
  a.body=[50,49,48,47]
  b.body=[52,53,54,55]
  a.magnet=b.magnet=5000
  s.food=new Map([[51,{value:3}],[50,{value:1}]])
  take(s,a,50)
  attract(s)
  assert.equal(s.events[0].attractedTo,undefined)
  assert.equal(s.events.length,2)
  const e=s.events[1]
  assert.equal(e.attractedTo,s.players[e.slot].body[0])
  assert.equal(a.collected+b.collected,4)
})
test('Magnet folgt dem Stecker, nimmt den kurzen Randweg und überspringt keine Tunnelstrecke',()=>{
  const s=game({arena:'infinity'})
  const from=[22,110],target=[18*44-22,110]
  const half=magnetPose(s,from,target,target,.5)
  assert.equal(half.x,11)
  assert.ok(Math.abs(half.y-110)<5)
  const end=magnetPose(s,from,target,[target[0]-20,110],1)
  assert.equal(end.x,-42)
  assert.ok(end.scale<half.scale)
  const jump=magnetPose(s,[110,110],[154,110],[440,330],1)
  assert.equal(jump.x,154)
  assert.equal(jump.y,110)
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
  assert.equal(s.events.at(-1).protection,'firewall')
  assert.equal(a.lastCrash,undefined)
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
test('Startschutz schont die Firewall und überschreibt keinen Crash',()=>{
  const s=game(),[p]=s.players
  Object.assign(p,{body:[17,16,15,14],dir:0,safe:1500,firewall:true})
  step(s,[p])
  assert.equal(s.events.at(-1).protection,'spawn')
  assert.equal(p.firewall,true)
  assert.equal(p.crashes,0)
  assert.equal(p.lastCrash,undefined)
})
test('32 Glieder werden zu acht oder vier, dazu 1,5 s Schutz und ein erreichbares Fundstück',()=>{
  for(const retain of [false,true]){
    const s=game({retain}),[p]=s.players
    p.body=[17,16,15,14];p.pending=28;p.dir=0
    step(s,[p])
    assert.equal(p.crashCell,17)
    assert.deepEqual(p.lastCrash,{reason:'edge',before:32,carry:retain?8:4})
    assert.equal(p.back,1500)
    s.time=1000
    respawns(s)
    s.time=1500
    respawns(s)
    assert.equal(p.safe,3000)
    assert.equal(p.body.length+p.pending,retain?8:4)
    assert.equal(p.lastCrash.carry,p.body.length+p.pending)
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
