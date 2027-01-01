import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {createRound,advance,input,rank,step} from '../app/games/cableclash/simulation.mjs'
import {createGame} from '../app/games/cableclash/index.mjs'
import {enqueue,move,modes,respawns} from '../app/games/cableclash/board.mjs'
import {forecast} from '../app/games/cableclash/bots.mjs'
import {Motion,cablePose} from '../app/public/cableclash/renderer.js'
import {TurnFeedback,speedFeedback} from '../app/public/cableclash/feedback.js'
import {gates} from '../app/public/cableclash/arena.js'
import {PartySeries} from '../app/series.mjs'
import {Dashboard} from '../app/dashboard.mjs'

const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const humans=Array.from({length:12},(_,i)=>({id:'person-'+i,name:'Test '+i,avatar:i}))
test('Kurven bleiben bis zur Ausführung sichtbar, Ablehnungen verdrängen keine gültige Kurve',()=>{
  const turns=new TurnFeedback(),p={body:[5],dir:0,steps:0}
  turns.sync(p)
  turns.predict(1,1)
  turns.predict(2,2)
  turns.predict(3,3)
  assert.deepEqual(turns.preview(),[{dir:1,confirmed:false},{dir:2,confirmed:false}])
  turns.acknowledge({seq:1,steps:0,queue:[1],accepted:true},2)
  assert.deepEqual(turns.preview(),[{dir:1,confirmed:true},{dir:2,confirmed:false}])
  turns.acknowledge({seq:2,steps:0,queue:[1,2],accepted:true},3)
  turns.acknowledge({seq:3,steps:0,queue:[1,2],accepted:false},4)
  assert.deepEqual(turns.rejected,{dir:3,until:164})
  turns.sync({...p,steps:1,dir:1})
  assert.deepEqual(turns.preview(),[{dir:2,confirmed:true}])
  turns.predict(4,3)
  assert.equal(turns.rejected,null)
  turns.sync({...p,steps:2,dir:2})
  assert.deepEqual(turns.preview(),[{dir:3,confirmed:false}])
  turns.acknowledge({seq:4,steps:2,queue:[3],accepted:true},5)
  turns.sync({...p,body:[],steps:3})
  assert.deepEqual(turns.preview(),[])
})
test('Veraltete, doppelte und gleichgerichtete Befehle ändern keine neuere Bestätigung',()=>{
  const turns=new TurnFeedback(),p={body:[5],dir:0,steps:3}
  turns.sync(p)
  turns.predict(1,0)
  turns.acknowledge({seq:1,steps:3,queue:[],accepted:false},0)
  assert.equal(turns.rejected,null)
  turns.predict(2,2)
  turns.acknowledge({seq:2,steps:3,queue:[],accepted:false},1)
  assert.equal(turns.rejected.dir,2)
  turns.predict(3,1)
  turns.predict(4,3)
  const stale={seq:2,requestSeq:3,steps:3,queue:[],accepted:false}
  turns.acknowledge(stale,2)
  assert.deepEqual(turns.preview(),[{dir:3,confirmed:false}])
  turns.acknowledge({seq:4,steps:3,queue:[3],accepted:true},3)
  assert.equal(turns.acknowledge(stale,4),false)
  assert.deepEqual(turns.preview(),[{dir:3,confirmed:true}])
  turns.sync(p,true)
  assert.deepEqual(turns.preview(),[])
})
test('Tempoeffekte unterscheiden Auslöser, Betroffene und gleichzeitige Funde',()=>{
  const clock={slot:0,power:'clock'},lag={slot:1,power:'lag'}
  for(const n of [2,8]){
    const hints=Array.from({length:n},(_,i)=>speedFeedback([clock],i))
    assert.deepEqual(hints[0],['Andere +25 %'])
    assert.equal(hints.filter(h=>h[0]==='Du +25 %').length,n-1)
  }
  assert.deepEqual(speedFeedback([lag],0),[])
  assert.deepEqual(speedFeedback([clock,clock,lag],1),['Du +25 %','Du −30 %'])
  assert.deepEqual(speedFeedback([clock,{...clock,slot:1}],0),['Andere +25 %','Du +25 %'])
})
test('Firewall leert die bisherige Warteschlange, aber eine spätere Bestätigung bleibt gültig',()=>{
  const turns=new TurnFeedback()
  turns.sync({body:[5],dir:0,steps:0})
  turns.predict(1,1)
  turns.predict(2,2)
  turns.acknowledge({seq:2,steps:0,accepted:true,queue:[1,2]},0)
  turns.predict(3,3)
  turns.sync({body:[5],dir:2,steps:1},true)
  assert.deepEqual(turns.preview(),[{dir:3,confirmed:false}])
  turns.acknowledge({seq:3,steps:1,accepted:true,queue:[3]},1)
  assert.deepEqual(turns.preview(),[{dir:3,confirmed:true}])
})
test('Kopf, Kabelmuster und Ende bewegen sich über das gesamte Schrittintervall',()=>{
  const prev={id:1,body:[24,23,22,21],dir:0}
  const p={id:1,body:[25,24,23,22],dir:0}
  for(const interval of [121,200,278]){
    const motion=new Motion()
    motion.set({round:1,tick:0,interval},0)
    motion.set({round:1,tick:1,interval},interval)
    for(let i=0;i<=20;i++){
      const {t}=motion.sample(interval+interval*i/20)
      const pose=cablePose(p,prev,20,t)
      const x=4.5*44+44*i/20
      assert.ok(Math.abs(pose.points[0][0]-x)<1e-6)
      assert.ok(Math.abs(pose.marks[0].point[0]-(x-44))<1e-6)
      assert.ok(Math.abs(pose.points.at(-1)[0]-(x-132))<1e-6)
    }
  }
})
test('Frühe Pakete, Wertungsupdates, Tempowechsel und Neuanfang',()=>{
  const m=new Motion()
  const frame=(tick,interval=200,round=1)=>({tick,interval,round})
  m.set(frame(0),0)
  m.set(frame(1),200)
  m.set(frame(1),310)
  assert.equal(m.sample(350).t,.75)
  m.set(frame(2,150),390)
  assert.equal(m.sample(396).state.tick,1)
  assert.equal(m.sample(396).t,.98)
  assert.equal(m.sample(400).t,0)
  assert.ok(Math.abs(m.sample(475).t-.5)<.02)
  m.set(frame(3,150),560)
  assert.ok(m.sample(560).t>0)
  assert.equal(m.sample(900).t,1)
  m.set(frame(6),1000)
  assert.equal(m.sample(1000).old,null)
  m.set(frame(7,200,2),1200)
  assert.equal(m.sample(1200).old,null)
})
test('Kurven folgen der Spur, Wachstum hält das Ende',()=>{
  const prev={id:1,body:[26,25,24,23,22,21,20],dir:0}
  const p={id:1,body:[46,26,25,24,23,22,21],dir:1}
  const pose=cablePose(p,prev,20,.25)
  assert.deepEqual(pose.points[0],[6.5*44,1.75*44])
  assert.equal(pose.headAngle,Math.PI/4)
  const next=cablePose({...p,body:[66,46,26,25,24,23,22]},p,20,.5)
  assert.deepEqual(next.marks[0].point,[6.5*44,2*44])
  const growth=cablePose({...p,body:[...p.body,20]},prev,20,.75)
  assert.deepEqual(growth.points.at(-1),[22,66])
  assert.equal(growth.released,undefined)
  const spawn=cablePose(p,{...prev,body:[]},20,.1)
  assert.deepEqual(spawn.points[0],[6.5*44,2.5*44])
})
function board(lines){
  const n=lines.length
  const s=createRound(humans.slice(0,n),{},random(17))
  s.w=20 // Fixed stride for the hand-authored collision fixtures.
  s.gates=gates(s)
  s.food.clear()
  s.quota=0
  for(const [i,[dir,...body]] of lines.entries())Object.assign(s.players[i],{dir,body})
  return s
}
test('Offene Ränder verbinden alle vier Seiten und prüfen Zusammenstöße am Ziel',()=>{
  const s=board([[0,79,78,77,76],[0,85,84,83,82]])
  for(const [a,d,b] of [[79,0,60],[60,2,79],[6,3,206],[206,1,6]]){
    s.options.wrap=false
    assert.equal(move(s,a,d),-1)
    s.options.wrap=true
    assert.equal(move(s,a,d),b)
  }
  step(s)
  assert.deepEqual(s.players[0].body,[60,79,78,77])
  const hit=board([[0,79,78,77,76],[2,61,62,63,64]])
  hit.options.wrap=true
  step(hit)
  assert.ok(hit.players.every(p=>p.crashes===1))
  const opposing=board([[0,79,78,77,76],[2,60,61,62,63]])
  opposing.options.wrap=true
  step(opposing)
  assert.ok(opposing.players.every(p=>p.crashes===1))
  assert.ok(opposing.players.every(p=>p.lastCrash.reason==='headOn'))
  const wall=board([[0,59,58,57,56],[0,85,84,83,82]])
  wall.options.wrap=true
  step(wall)
  assert.equal(wall.players[0].crashes,1)
})
test('Tunnel verbinden beide Richtungen, Gegenverkehr und besetzte Öffnungen kollidieren',()=>{
  const s=board([[0,43,42,41,40],[0,85,84,83,82]])
  s.portals=[44,155]
  assert.equal(move(s,156,2),44)
  step(s)
  assert.deepEqual(s.players[0].body,[155,43,42,41])
  step(s)
  assert.equal(s.players[0].body[0],156)
  const opposing=board([[0,43,42,41,40],[2,156,157,158,159]])
  opposing.portals=[44,155]
  step(opposing)
  assert.ok(opposing.players.every(p=>p.crashes===1))
  for(const c of [44,155]){
    const blocked=board([[0,43,42,41,40],[1,c,c-20,c-40,c-39]])
    blocked.portals=[44,155]
    assert.ok(forecast(blocked).opens[155]>1)
    step(blocked)
    assert.equal(blocked.players[0].crashes,1)
    assert.equal(blocked.players[0].lastCrash.reason,'cable')
  }
})
test('Tunnel nutzen den ganzen Bewegungsschritt bis zum Eingang in allen vier Richtungen',()=>{
  const w=20,entry=110,exit=265,portals=[entry,exit]
  const center=c=>[(c%w+.5)*44,(Math.floor(c/w)+.5)*44]
  for(const [dir,delta] of [1,w,-1,-w].entries()){
    const prev={id:1,dir,body:[1,2,3,4].map(n=>entry-n*delta)}
    const next={...prev,body:[exit,...prev.body.slice(0,-1)]}
    const start=center(prev.body[0]),end=center(entry)
    for(let i=0;i<16;i++){
      const t=i/16,pose=cablePose(next,prev,w,t,portals)
      assert.deepEqual(pose.points[0],start.map((n,k)=>n+(end[k]-n)*t))
    }
    assert.deepEqual(cablePose(next,prev,w,1,portals).points[0],center(exit))
  }
})
test('Kabel bleiben an Rändern und Tunnelöffnungen in getrennten Abschnitten',()=>{
  for(const [body,portals] of [[[20,39,38,37],[]],[[155,43,42,41],[44,155]]]){
    let p={id:1,body,dir:0}
    for(let i=0;i<4;i++){
      const prev={id:1,dir:0,body:[...p.body.slice(1),body[1]-3+i]}
      for(const t of [0,.25,.5,.75,1]){
        const pose=cablePose(p,prev,20,t,portals)
        assert.ok(Number.isFinite(pose.headAngle)&&Number.isFinite(pose.tailAngle))
        for(const run of pose.runs)for(let k=1;k<run.length;k++){
          assert.ok(Math.hypot(run[k][0]-run[k-1][0],run[k][1]-run[k-1][1])<=44)
        }
      }
      p={...p,body:[p.body[0]+1,...p.body.slice(0,3)]}
    }
  }
})
test('Hindernisse sperren die Fahrt und die Suche der Bots',()=>{
  const s=board([[0,43,42,41,40],[0,85,84,83,82]])
  s.blocks=[44,86]
  s.players[1].botLevel=2
  step(s)
  assert.equal(s.players[0].crashes,1)
  assert.ok([65,105].includes(s.players[1].body[0]))
})
test('Acht Spielfeldvarianten halten Startbahnen, Fundstücke und Wiedereinstiege frei',()=>{
  for(let n=2;n<=12;n++)for(let flags=0;flags<8;flags++){
    const options={powers:false,wrap:!!(flags&1),tunnels:!!(flags&2),obstacles:!!(flags&4),duration:60}
    const roster=humans.slice(0,n).map((p,i)=>({...p,botLevel:i%3}))
    const s=createRound(roster,options,random(100*n+flags))
    assert.equal(s.portals.length,options.tunnels?6:0)
    assert.equal(s.blocks.length>0,options.obstacles)
    const reserved=[...s.portals,...s.blocks]
    assert.equal(new Set(reserved).size,reserved.length)
    for(const p of s.players){
      assert.ok(p.body.every(c=>!reserved.includes(c)))
      for(let j=1;j<=5;j++)assert.ok(!reserved.includes(p.body[0]+(p.dir===0?j:-j)))
    }
    while(!s.finished){
      advance(s,Math.min(s.nextMove,s.end))
      assert.ok(reserved.every(c=>!s.food.has(c)))
      const cells=s.players.flatMap(p=>p.body)
      assert.ok(s.blocks.every(c=>!cells.includes(c)))
      for(const p of s.players)assert.equal(p.body.length,new Set(p.body).size)
      const unprotected=s.players.filter(p=>!p.crashes).flatMap(p=>p.body)
      assert.equal(new Set(unprotected).size,unprotected.length)
      for(const p of s.players)if(p.spawn)assert.ok(p.spawn.area.every(c=>!reserved.includes(c)))
    }
  }
})
test('Zwei Köpfe am Chip, dritter folgt wachsendem Schwanz, beide Reihenfolgen',()=>{
  for(const growth of [true,false])for(const reverse of [true,false]){
    const s=board([[0,23,22,21,20],[2,25,26,27,28],[3,84,104,103,102],[0,67,66,65,64]])
    const [a,b,c,d]=s.players
    s.food.set(24,{value:1,until:12000})
    if(growth)s.food.set(68,{value:1,until:12000})
    if(reverse)s.players.reverse()
    for(const p of s.players)input(s,p,{type:'turn',dir:p.dir,tick:0,seq:1})
    step(s)
    assert.equal(a.crashes+b.crashes,2)
    assert.equal(c.crashes,+growth)
    assert.equal(d.body.length,4+Number(growth))
    assert.equal(s.food.has(24),true)
    assert.equal(d.body.includes(64),growth)
    if(!growth){assert.equal(c.body[0],64);assert.equal(c.gaps,1)}
  }
})
test('Platztausch, Selbstkollision, eigene Schwanzlücke, Wand und Schnitt',()=>{
  const swap=board([[0,24,23,22,21],[2,25,26,27,28]])
  step(swap)
  assert.ok(swap.players.every(p=>p.crashes===1&&p.points===0))
  assert.ok(swap.players.every(p=>p.lastCrash.reason==='headOn'))
  const s=board([[2,24,44,43,23,22],[2,70,90,89,69]])
  step(s)
  assert.equal(s.players[0].crashes,1)
  assert.equal(s.players[0].lastCrash.reason,'self')
  assert.equal(s.players[1].gaps,1)
  assert.equal(s.players[1].lastCrash,undefined)
  const hit=board([[0,24,23,22,21],[3,44,64,84,104],[2,40,41,42,43]])
  step(hit)
  assert.equal(hit.players[0].points,4)
  assert.equal(hit.players[1].crashes,1)
  assert.equal(hit.players[2].crashes,1)
  assert.equal(hit.players[1].lastCrash.reason,'cable')
  assert.equal(hit.players[2].lastCrash.reason,'edge')
})
test('Hindernis, unmarkierter Rand und mehrdeutige Kollisionen haben eigene Hinweise',()=>{
  const s=board([[0,24,23,22,21],[2,40,41,42,43]])
  s.options.wrap=true
  s.blocks.push(25)
  step(s)
  assert.equal(s.players[0].lastCrash.reason,'obstacle')
  assert.equal(s.players[1].lastCrash.reason,'edge')
  const pile=board([[0,24,23,22,21],[2,26,27,28,29],[3,45,65,85,105]])
  step(pile)
  assert.ok(pile.players.every(p=>p.lastCrash.reason==='collision'))
  const cross=board([[0,24,23,22,21],[0,26,25,45,65],[1,45,25,5,4]])
  step(cross,[cross.players[0]])
  assert.equal(cross.players[0].lastCrash.reason,'collision')
})
test('Zwei geplante Kurven, Eingabereihenfolge, verspätete Nachrichten',()=>{
  const s=board([[0,84,83,82,81],[0,164,163,162,161]]),p=s.players[0]
  assert.equal(enqueue(p,2),false)
  assert.equal(input(s,p,{seq:1,tick:0,dir:3}),true)
  assert.equal(input(s,p,{seq:1,tick:0,dir:0}),false)
  assert.equal(input(s,p,{seq:2,tick:0,dir:2}),true)
  assert.equal(enqueue(p,1),false)
  step(s);assert.equal(p.body[0],64)
  step(s);assert.equal(p.body[0],63)
  step(s);assert.equal(input(s,p,{seq:3,tick:0,dir:3}),false)
  assert.equal(input(s,p,{seq:4,tick:9,dir:3}),false)
})
const timedModes=modes.filter(mode=>mode!=='lms')
test('Wertung der drei Zeitmodi, auch bei gleicher Summe',()=>{
  const s=board([[0,25,24,23,22,21],[0,65,64,63,62],[0,84,83,82,81]])
  const [a,b,c]=s.players
  a.collected=5
  b.collected=8
  c.collected=4
  b.crashes=2
  c.dnf=true
  assert.deepEqual(modes,['length','collected','combined','lms'])
  assert.deepEqual(rank(s.players,'length'),[[a.id],[b.id]])
  assert.deepEqual(rank(s.players,'collected'),[[b.id],[a.id]])
  assert.deepEqual(rank(s.players,'combined'),[[a.id,b.id]])
  assert.equal(c.rank,null)
  assert.equal(a.points,20)
  assert.throws(()=>createRound(humans,{mode:'other'}),RangeError)
  assert.equal(input(s,a,{type:'drop',seq:1,tick:0}),false)
})
test('Alle drei Fundstücke zählen sofort, auch direkt vor Rundenende',()=>{
  for(const mode of timedModes)for(const value of [1,2,3]){
    const s=board([[0,44,43,42,41],[2,96,97,98,99]])
    const p=s.players[0]
    s.options.mode=mode
    s.food.set(45,{value,until:12000})
    s.end=s.nextMove
    advance(s,s.end)
    assert.equal(p.collected,value)
    assert.equal(p.length,4+value)
    assert.equal(p.points,({length:4+value,collected:value,combined:12+4*value})[mode])
    assert.equal(s.events[0].amount,value)
    assert.equal(s.finished,true)
  }
})
test('Mehrere Fundstücke verlängern das Kabel ohne Lücke und ohne doppelte Gutschrift',()=>{
  const s=board([[0,44,43,42,41],[2,96,97,98,99]])
  const p=s.players[0]
  s.food.set(45,{value:3,until:12000})
  s.food.set(46,{value:2,until:12000})
  for(let i=1;i<=5;i++){
    step(s)
    assert.equal(p.body.length,4+i)
    assert.equal(p.body.at(-1),41)
    assert.equal(p.collected,i===1?3:5)
    assert.equal(p.length,4+p.collected)
  }
  step(s)
  assert.equal(p.body.at(-1),42)
  assert.equal(p.length,9)
})
test('Crash löscht nur die aktive Länge, Wiedereinstieg gibt keine Sammelglieder',()=>{
  for(const mode of timedModes){
    const s=board([[0,38,37,36,35],[0,144,143,142,141]])
    const p=s.players[0]
    s.options.mode=mode
    s.food.set(39,{value:3,until:12000})
    step(s)
    step(s)
    assert.equal(p.length,0)
    assert.equal(p.collected,3)
    assert.equal(p.points,mode==='length'?0:3)
    s.time=p.back
    step(s)
    s.time=p.back
    step(s)
    assert.equal(p.length,4)
    assert.equal(p.collected,3)
    assert.equal(p.points,({length:4,collected:3,combined:15})[mode])
  }
})
test('Wachstum über 24 Glieder hält das Schwanzfeld auch für die KI besetzt',()=>{
  const s=board([[0,38,...Array.from({length:18},(_,i)=>37-i),0,1,2,3,4],[0,144,143,142,141]])
  s.food.set(39,{value:1,until:12000})
  assert.equal(forecast(s).opens[4],2)
  step(s)
  assert.equal(s.players[0].body.length,25)
  assert.ok(s.players[0].body.includes(4))
})
test('Überfälliger Wiedereinstieg nutzt bei Platzmangel eine Bahn mit einem freien Seitenausgang',()=>{
  const s=board([[0],[2,199,198,197,196]])
  const p=s.players[0],free=new Set([41,42,43,44,45,46,47,64])
  for(let i=0;i<s.w*s.h;i++)if(!free.has(i))s.food.set(i,{value:1,until:12000})
  p.back=2000
  s.time=p.back
  respawns(s)
  assert.equal(p.spawn,null)
  s.time+=800
  respawns(s)
  assert.ok(p.spawn.compact)
  const preview=p.spawn.body
  assert.equal(preview[0],44)
  assert.deepEqual(new Set(p.spawn.area),free)
  s.time=p.back
  respawns(s)
  assert.deepEqual(p.body,preview)
})
test('Ein entgegenkommender Kopf vor der Einflugbahn erzwingt eine neue Platzsuche',()=>{
  const s=board([[0],[2,56,57,58,59]])
  const p=s.players[0]
  p.spawn={body:[50,49,48,47],dir:0}
  respawns(s)
  assert.equal(p.body.length,0)
  assert.ok(p.spawn&&p.back>=400)
})
test('Wiedereinstieg prüft auch den Abstand zum Kabelende unmittelbar vor der Rückkehr',()=>{
  const s=board([[0],[0,45,44,43,42]])
  const p=s.players[0]
  p.spawn={body:[50,49,48,47],dir:0}
  s.tick=20
  respawns(s)
  assert.equal(p.body.length,0)
  assert.ok(p.spawn&&p.back>=400)
  s.time=p.back
  s.tick+=2
  respawns(s)
  assert.equal(p.body.length,4)
  assert.equal(p.bornTick,s.tick)
})
test('Kein Zeitbonus bei einer der vier Rundendauern',()=>{
  for(const duration of [60,90,120,180]){
    const s=createRound(humans.slice(0,2),{duration,mode:'collected'},random(42))
    s.nextMove=s.end+1
    advance(s,s.end-1)
    assert.equal(s.finished,false)
    advance(s,s.end)
    assert.ok(s.finished&&s.players.every(p=>p.points===0))
  }
})
test('2–12 Plätze, Startkorridore, reproduzierbare vollständige Runden und keine Überlappungen',()=>{
  for(const mode of timedModes)for(let n=2;n<=12;n++){
    const roster=humans.slice(0,n).map((p,i)=>({...p,botLevel:i%3}))
    const a=createRound(roster,{mode},random(n)),b=createRound(roster,{mode},random(n))
    const blocked=new Set(a.players.flatMap(p=>p.body))
    for(const p of a.players){
      let c=p.body[0]
      for(let j=0;j<4;j++){
        c=move(a,c,p.dir)
        assert.ok(c>=0&&!blocked.has(c))
      }
    }
    for(let time=100;time<=120000;time+=100){
      advance(a,time)
      const cells=a.players.flatMap(p=>p.body)
      for(const p of a.players)assert.equal(p.body.length,new Set(p.body).size)
      assert.ok(cells.every(c=>c>=0&&c<a.w*a.h&&!a.food.has(c)))
      assert.ok(a.players.every(p=>p.length===p.body.length+p.pending&&p.queue.length<=2))
    }
    advance(b,120000)
    assert.deepEqual(a.players,b.players)
    assert.ok(a.finished&&a.players.every(p=>p.rank>0))
    for(const p of a.players){
      assert.equal(p.points,({length:p.length,collected:p.collected,combined:p.collected+3*p.length})[mode])
      assert.equal(p.rank,1+a.players.filter(q=>q.points>p.points).length)
    }
  }
})
test('LMS · Startschutz und Firewall kosten kein Leben, Wiedereinstieg bis zum letzten Leben',()=>{
  for(const lives of [1,3,5]){
    const s=createRound(humans.slice(0,3),{mode:'lms',lives,events:false},random(1))
    const p=s.players[0]
    const crash=()=>{
      Object.assign(p,{body:[0,1,2,3],dir:2})
      step(s,[p])
    }
    assert.equal(s.end,null)
    p.safe=1500
    p.firewall=true
    crash()
    assert.equal(p.firewall,true)
    s.time=180000
    crash()
    assert.equal(p.firewall,false)
    assert.equal(p.lives,lives)
    for(let i=lives-1;i>=0;i--){
      crash()
      assert.equal(p.lives,i)
      assert.equal(p.points,i)
      s.time+=2000
      respawns(s)
      s.time+=200
      respawns(s)
      assert.equal(!!p.body.length,i>0)
      s.time+=1600
    }
    assert.equal(p.spawn,null)
    assert.equal(input(s,p,{seq:1,tick:s.tick,dir:1}),false)
    assert.equal(p.dnf,false)
    assert.equal(s.finished,false)
  }
  for(const lives of [0,2,4,6,'3',null])assert.throws(()=>createRound(humans,{mode:'lms',lives}),RangeError)
})
test('LMS · spätere Crashes vor früheren, gemeinsamer Sieg bei gleichzeitigem Aus',()=>{
  const s=createRound(humans.slice(0,3),{mode:'lms',lives:1},random(9))
  const [a,b,c]=s.players
  Object.assign(c,{body:[0,1],dir:2,collected:100})
  step(s,[c])
  Object.assign(a,{body:[20,19],dir:0})
  Object.assign(b,{body:[22,23],dir:2})
  advance(s,100000)
  assert.ok(s.finished&&s.time<1000)
  assert.deepEqual(s.places,[[a.id,b.id],,[c.id]])
  assert.equal(c.rank,3)
})
test('LMS · aktive Wiedereinstiege zählen mit und 2–12 Bots beenden die Runde',()=>{
  const s=createRound(humans.slice(0,2),{mode:'lms',lives:3},random(9))
  const [a,b]=s.players
  Object.assign(a,{body:[0],dir:2})
  Object.assign(b,{body:[s.w-1],dir:0,lives:1})
  advance(s,3000)
  assert.equal(a.lives,2)
  assert.equal(a.body.length,0)
  assert.equal(s.finished,true)
  assert.deepEqual(s.places,[[a.id],[b.id]])
  for(let n=2;n<=12;n++){
    const roster=humans.slice(0,n).map((p,i)=>({...p,botLevel:i%3}))
    const lives=[1,3,5][n%3]
    const game=createRound(roster,{mode:'lms',lives},random(n))
    advance(game,600000)
    assert.ok(game.finished)
    assert.ok(game.players.filter(p=>p.lives).length<=1)
    for(const p of game.players){
      assert.equal(p.lives+p.crashes,lives)
      assert.ok(game.places[p.rank-1].includes(p.id))
    }
  }
})
class Wire extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(data){const m=JSON.parse(data);this[m.type]=m.state??m}
  command(type,params={}){this.emit('message',JSON.stringify({type,...params}))}
  close(){this.readyState=3;this.emit('close')}
}
test('LMS · Host wählt Leben, Reconnect und Revanche, reguläres Ergebnis und Aufgabe',()=>{
  let time=0
  const [a,b]=humans,host=new Wire(),guest=new Wire(),results=[]
  const room=createGame({host:a,clock:()=>time,onResult:r=>results.push(r)})
  try{
    room.connect(host,a);room.connect(guest,b)
    guest.command('config',{mode:'lms',lives:5})
    assert.equal(host.state.options.mode,'length')
    host.command('config',{mode:'lms',lives:2})
    assert.equal(guest.state.options.lives,3)
    host.command('config',{lives:1})
    host.command('start',{serial:0})
    guest.close()
    const back=new Wire()
    room.connect(back,b)
    assert.equal(back.state.players[1].lives,1)
    time=6000
    host.command('turn',{seq:1,round:1,tick:0,dir:1})
    assert.equal(back.state.phase,'finished')
    assert.deepEqual(results,[{places:[[a.id,b.id]],participants:[a.id,b.id],dnfIds:[]}])
    host.command('start',{serial:1})
    assert.ok(back.state.players.every(p=>p.lives===1))
    room.leave(b)
    assert.equal(host.state.phase,'finished')
    assert.deepEqual(results[1],{places:[[a.id]],participants:[a.id,b.id],dnfIds:[b.id]})
  }finally{room.close()}
})
test('Crash-Hinweis gehört nur dem eigenen Client, übersteht Reconnect und endet mit der Runde',()=>{
  let t=0
  const host=new Wire(),guest=new Wire(),back=new Wire(),viewer=new Wire()
  const room=createGame({host:humans[0],clock:()=>t,broadcastView:data=>viewer.send(data)})
  try{
    room.connect(host,humans[0])
    room.connect(guest,humans[1])
    host.command('config',{duration:60,mode:'collected'})
    host.command('start',{serial:0})
    // Both initial lanes reach the wall after 13 steps. A stale input
    // advances the room clock without changing either route.
    const advanceTo=time=>{
      t=time
      host.command('turn',{seq:t,dir:1,steps:0,round:1})
    }
    advanceTo(5601)
    const p=guest.state.players[1]
    assert.equal(p.length,0)
    assert.equal(p.points,p.collected)
    assert.ok(p.collected>0)
    assert.deepEqual(guest.state.lastCrash,{reason:'edge',before:6+p.collected,carry:p.carry})
    assert.equal(viewer.state.lastCrash,undefined)
    assert.ok(host.state.players.every(q=>!('lastCrash' in q)))
    guest.close()
    room.connect(back,humans[1])
    assert.deepEqual(back.state.lastCrash,guest.state.lastCrash)
    advanceTo(7601)
    assert.equal(back.state.lastCrash,undefined)
    advanceTo(63001)
    assert.equal(back.state.phase,'finished')
    assert.ok(back.state.lastCrash)
    assert.equal(viewer.state.lastCrash,undefined)
    host.command('start',{serial:1})
    assert.equal(back.state.round,2)
    assert.equal(back.state.lastCrash,undefined)
  }finally{room.close()}
})
test('Nur eigene Designs werden geteilt und bleiben nach Wiederverbindung und Start erhalten',()=>{
  const host=new Wire(),guest=new Wire(),viewer=new Wire(),back=new Wire()
  const room=createGame({host:humans[0],clock:()=>0,broadcastView:data=>viewer.send(data)})
  const style={cableStyle:'neon',plugStyle:'fiber'}
  const local={highlight:'pulse',nameTags:'all',gridStyle:'contrast'}
  try{
    room.connect(host,humans[0])
    room.connect(guest,humans[1])
    room.watch(viewer,humans[2])
    const options=host.state.options,original=host.state.players[0]
    guest.command('design',{id:humans[0].id,...style,...local})
    assert.deepEqual(host.state.players[0],original)
    for(const bad of [{cableStyle:'__proto__'},{plugStyle:['usb']},{plugStyle:'unknown'}]){
      guest.command('design',{...style,...bad})
    }
    const check=wire=>{
      const p=wire.state.players.find(p=>p.id===humans[1].id)
      assert.equal(p.cableStyle,style.cableStyle)
      assert.equal(p.plugStyle,style.plugStyle)
      for(const key of Object.keys(local))assert.ok(!(key in p))
      assert.deepEqual(wire.state.options,options)
    }
    check(host)
    check(viewer)
    guest.close()
    room.connect(back,humans[1])
    check(back)
    host.command('start',{serial:0})
    assert.equal(host.state.phase,'running')
    back.command('design',{cableStyle:'pixel',plugStyle:'usb'})
    room.updateUser(humans[1])
    check(host)
    check(viewer)
  }finally{room.close()}
})
test('12 Menschen, Wiederverbindung, keine fremden Starts, Ergebnis genau einmal',()=>{
  let t=0
  const results=[],wires=humans.map(()=>new Wire())
  const room=createGame({host:humans[0],session:true,clock:()=>t,onResult:r=>results.push(r)})
  try{
    wires.forEach((w,i)=>room.connect(w,humans[i]))
    const [h,g]=wires
    g.command('start',{serial:0})
    assert.equal(room.status().phase,'lobby')
    g.command('config',{mode:'combined',wrap:true})
    assert.equal(g.state.options.mode,'length')
    assert.equal(g.state.options.wrap,false)
    h.command('config',{arena:'wormhole'})
    assert.equal(g.state.options.arena,'classic')
    assert.equal(g.state.options.tunnels,true)
    h.command('config',{arena:'crossconnect',obstacles:false})
    assert.equal(g.state.options.arena,'serverroom')
    assert.equal(g.state.options.obstacles,false)
    h.command('config',{arena:'classic'})
    h.command('config',{duration:60,speed:2,mode:'collected',wrap:true,tunnels:true,obstacles:true})
    h.command('config',{mode:'other',wrap:'false',tunnels:0})
    assert.equal(g.state.options.mode,'collected')
    h.command('start',{serial:0})
    h.command('config',{mode:'combined',wrap:false,tunnels:false,obstacles:false})
    assert.equal(h.state.end,60000)
    assert.equal(h.state.options.mode,'collected')
    assert.ok(h.state.players.every(p=>p.rank===1))
    const replacement=new Wire()
    g.close()
    room.connect(replacement,humans[1])
    assert.ok(replacement.state.options.wrap&&replacement.state.portals.length===6&&replacement.state.blocks.length)
    assert.deepEqual(replacement.state.portals,h.state.portals)
    assert.deepEqual(replacement.state.blocks,h.state.blocks)
    replacement.command('turn',{seq:1,dir:1,tick:0,round:0})
    assert.equal(replacement.ack,undefined)
    replacement.command('turn',{seq:1,dir:1,tick:0,round:1})
    assert.equal(replacement.ack.accepted,true)
    room.leave(humans[2])
    assert.equal(h.state.players.find(p=>p.id===humans[2].id).rank,null)
    t=63001
    h.command('turn',{seq:1,dir:1,tick:0,round:1})
    h.command('turn',{seq:2,dir:1,tick:0,round:1})
    assert.equal(results.length,1)
    assert.deepEqual(results[0].participants,humans.map(p=>p.id))
    assert.deepEqual(results[0].dnfIds,[humans[2].id])
    assert.equal(h.state.phase,'finished')
  }finally{room.close()}
})
test('Bot blockiert Platz, Prio und Folgerunde mit stabilen Lobby-IDs',()=>{
  const s=new PartySeries(['cableclash','cableclash'],new Set(['cableclash']),humans[0].id)
  for(const p of humans.slice(0,2))s.choose(p,0)
  const ids=humans.slice(0,2).map(p=>p.id)
  s.start(ids)
  s.finish({participants:ids,places:[[ids[0]],['cableclash-Ping'],[ids[1]]]})
  assert.deepEqual(s.history[0].awards.map(a=>a.points),[10,2])
  s.settle()
  s.start(ids)
  assert.equal(s.round,1)
})
test('LANDashboard akzeptiert die neue Kennung im Einzelspiel und im Party-Plan',async()=>{
  const schema=JSON.parse(readFileSync(new URL('../docs/landashboard/session-v1.schema.json',import.meta.url)))
  const party=schema.allOf.find(rule=>rule.if?.properties?.mode?.const==='single').else
  for(const entry of [schema.$defs.round,party.properties.rounds.items])
    assert.ok(entry.properties.gameId.enum.includes('cableclash'))
  const sent=[]
  const api=new Dashboard({store:{load:()=>null,save:()=>{}},request:async body=>{
    sent.push(body)
    return {result:'accepted',sessionId:body.sessionId,storedRevision:body.revision}
  }})
  clearTimeout(api.timer)
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const people=humans.slice(0,2).map((p,priority)=>({...p,id:randomUUID(),priority}))
  const participants=people.map(p=>p.id)
  for(const list of [['cableclash'],['kickring','cableclash']]){
    const report=api.begin(list,people,null,list.length>1?randomUUID():undefined)
    if(list.length>1)report.skip(0)
    report.start(list.length-1,0,participants)
    report.finish({participants,places:participants.map(id=>[id])})
    await api.flush()
    assert.deepEqual(sent.at(-1).rounds.map(r=>r.gameId),list)
    assert.equal(sent.at(-1).status,'completed')
    assert.deepEqual(api.data.outbox,{})
  }
  assert.deepEqual(sent.map(s=>s.mode),['single','party'])
})
test('LANDashboard erhält nur die beiden Menschen, keine Trainingspartie',()=>{
  const people=humans.slice(0,2)
  let time=0,report,calls=0
  const api=new Dashboard({clock:()=>time,store:{load:()=>null,save:()=>{}},
    request:async()=>assert.fail('kein externer Aufruf')})
  clearTimeout(api.timer)
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const h=new Wire(),g=new Wire()
  const room=createGame({host:people[0],clock:()=>time,
    onStart:(ids,delay)=>{
      report=api.begin(['cableclash'],people,null)
      report.start(0,delay,ids)
    },
    onResult:result=>{calls++;report.finish(result)}
  })
  try{
    room.connect(h,people[0])
    h.command('fill',{level:1})
    room.connect(g,people[1])
    assert.equal(room.status().count,12)
    h.command('start',{serial:0})
    time=123000
    h.command('turn',{seq:1,tick:0,round:1,dir:1})
    assert.equal(calls,1)
    const r=report.body.rounds[0]
    assert.equal(r.gameId,'cableclash')
    assert.equal(r.durationSeconds,120)
    assert.deepEqual(r.participantIds,people.map(p=>p.id))
    assert.ok(r.awards.every(a=>r.participantIds.includes(a.playerId)))
    assert.equal(report.body.status,'completed')
    room.leave(people[1])
    h.command('start',{serial:1})
    assert.equal(h.state.training,true)
    time+=123000
    h.command('turn',{seq:2,tick:0,round:2,dir:1})
    assert.equal(h.state.phase,'finished')
    assert.equal(calls,1)
  }finally{room.close()}
})
test('Abpfiff vor Austritt am selben Zeitpunkt, Ergebnis genau einmal',()=>{
  for(const delta of [-1,0,1]){
    let t=0
    const results=[],h=new Wire(),g=new Wire()
    const room=createGame({host:humans[0],clock:()=>t,onResult:r=>results.push(r)})
    try{
      room.connect(h,humans[0])
      room.connect(g,humans[1])
      h.command('config',{duration:60})
      h.command('start')
      t=63000+delta
      room.leave(humans[1])
      t=63010
      h.command('turn',{seq:1,steps:0,round:1,dir:1})
      assert.equal(results.length,1)
      assert.deepEqual(results[0].dnfIds,delta<0?[humans[1].id]:[])
    }finally{room.close()}
  }
})
test('Raumleitung prüft den Abpfiff vor dem DNF-Eintrag, Zuschauer bekommen den Endstand',()=>{
  let t=0
  const h=new Wire(),g=new Wire(),final=[],results=[]
  const room=createGame({host:humans[0],clock:()=>t,onResult:r=>results.push(r),
    broadcastView:(raw,force)=>{if(force)final.push(JSON.parse(raw).state)}})
  try{
    room.connect(h,humans[0])
    room.connect(g,humans[1])
    h.command('config',{duration:60})
    h.command('start')
    t=62999
    room.beforeLeave?.()
    assert.equal(room.status().phase,'running')
    t=63000
    room.beforeLeave?.()
    assert.equal(room.status().phase,'finished')
    room.leave(humans[1])
    assert.equal(results.length,1)
    assert.deepEqual(results[0].dnfIds,[])
    assert.equal(final[0].phase,'finished')
    assert.equal(final[0].ownQueue,undefined)
    assert.equal(final[0].report.elapsed,-2200)
    const round=h.state.report.round
    h.command('skipReport',{round})
    t+=1200
    room.connect(new Wire(),humans[0])
    assert.equal(final.at(-1).report.elapsed,-1000)
  }finally{room.close()}
})
test('Wiederkehr stellt nur die eigene offene Doppelkurve wieder her',()=>{
  const h=new Wire(),g=new Wire(),back=new Wire(),view=new Wire()
  const room=createGame({host:humans[0],clock:()=>0,broadcastView:data=>view.send(data)})
  try{
    room.connect(h,humans[0])
    room.connect(g,humans[1])
    h.command('start')
    for(const [i,dir] of [1,0].entries())g.command('turn',{seq:i+1,steps:0,round:1,dir})
    g.close()
    room.connect(back,humans[1])
    assert.deepEqual(back.state.ownQueue,[1,0])
    assert.equal(h.state.ownQueue,undefined)
    assert.equal(view.state.ownQueue,undefined)
    assert.ok(view.state.players.every(p=>!('queue' in p)))
  }finally{room.close()}
})
test('Doppelkurve markiert den gemeinsamen Goldstecker und lässt ihn liegen',()=>{
  const s=board([[0,87,86,85,84],[2,131,132,133,134]])
  s.food.set(109,{value:3,until:5000})
  s.players[0].queue=[1,0]
  s.players[1].queue=[3,2]
  advance(s,600)
  assert.ok(s.players.every(p=>p.lastCrash.reason==='headOn'&&!p.length&&!p.collected))
  assert.equal(s.food.get(109).value,3)
  assert.deepEqual(s.players.map(p=>p.crashCell),[109,109])
})
test('Gemeinsame direkte Funde im Ghost Mode wechseln die Priorität wie Magneten',()=>{
  for(const value of [1,2,3,10]){
    const scores=[0,0]
    for(const tick of [0,1]){
      const s=board([[0,23,22,21,20],[2,25,26,27,28]])
      s.tick=tick
      for(const p of s.players)p.ghost=5000
      s.food.set(24,{value,until:5000})
      step(s)
      assert.equal(s.events.filter(e=>e.kind==='eat').length,1)
      for(const p of s.players)scores[p.slot]+=p.collected
    }
    assert.deepEqual(scores,[value,value])
  }
})
test('Wiedereinstieg beginnt auch bei einem fremden Zwischenschritt mit einem vollen Intervall',()=>{
  const s=board([[0,87,86,85,84],[2,131,132,133,134]])
  s.players[0].queue=[1,0]
  s.players[1].queue=[3,2]
  advance(s,2000)
  const [a,b]=s.players
  b.due=s.nextMove=2199
  advance(s,2199)
  assert.equal(a.life,s.time)
  assert.equal(a.due-s.time,a.interval)
  const start=a.body[0]
  assert.ok(input(s,a,{seq:1,steps:a.steps,dir:(a.dir+1)%4}))
  advance(s,2199+a.interval-1)
  assert.equal(a.body[0],start)
  advance(s,2199+a.interval)
  assert.notEqual(a.body[0],start)
})

