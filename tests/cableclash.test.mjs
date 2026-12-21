import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {createRound,advance,input,rank,step} from '../app/games/cableclash/simulation.mjs'
import {createGame} from '../app/games/cableclash/index.mjs'
import {enqueue,move,canDrop,respawns} from '../app/games/cableclash/board.mjs'
import {forecast} from '../app/games/cableclash/bots.mjs'
import {Motion,cablePose} from '../app/public/cableclash/renderer.js'
import {PartySeries} from '../app/series.mjs'
import {Dashboard} from '../app/dashboard.mjs'

const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const humans=Array.from({length:12},(_,i)=>({id:'person-'+i,name:'Test '+i,avatar:i}))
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
test('Kurven folgen der Spur, Wachstum hält das Ende und der Abwurf trennt genau drei Glieder',()=>{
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
  const drop=cablePose({...p,body:p.body.slice(0,4)},{...prev,warn:true},20,.5)
  assert.equal(drop.released,23)
  assert.deepEqual(drop.points.at(-1),[4*44,66])
  const spawn=cablePose(p,{...prev,body:[]},20,.1)
  assert.deepEqual(spawn.points[0],[6.5*44,2.5*44])
})
function board(lines){
  const n=lines.length
  const s=createRound(humans.slice(0,n),{},random(17))
  s.w=20 // Fixed stride for the hand-authored collision fixtures.
  s.food.clear()
  s.quota=0
  for(const [i,[dir,...body]] of lines.entries())Object.assign(s.players[i],{dir,body})
  return s
}
test('Zwei Köpfe am Chip, dritter folgt wachsendem Schwanz, beide Reihenfolgen',()=>{
  for(const growth of [true,false])for(const reverse of [true,false]){
    const s=board([[0,23,22,21,20],[2,25,26,27,28],[3,84,104,103,102],[0,67,66,65,64]])
    const [a,b,c,d]=s.players
    s.food.set(24,12000)
    if(growth)s.food.set(68,12000)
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
  const s=board([[2,24,44,43,23,22],[2,70,90,89,69]])
  step(s)
  assert.equal(s.players[0].crashes,1)
  assert.equal(s.players[1].gaps,1)
  const hit=board([[0,24,23,22,21],[3,44,64,84,104],[2,40,41,42,43]])
  step(hit)
  assert.equal(hit.players[0].points,3)
  assert.equal(hit.players[1].crashes,1)
  assert.equal(hit.players[2].crashes,1)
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
test('Abwurf nach einem Warnschritt, Gegner wächst, Sperre und Mindestlänge',()=>{
  const s=board([[0,49,48,47,46,45,44,43],[3,85,105,125,145]])
  const [a,b]=s.players
  assert.ok(input(s,a,{type:'drop',seq:1,tick:0}))
  assert.equal(canDrop(s,b),false)
  step(s)
  assert.equal(a.warn,true)
  assert.equal(s.scraps.size,0)
  step(s)
  assert.equal(a.body.length,4)
  assert.equal(b.body.length,5)
  assert.equal(s.scraps.size,2)
  assert.equal(b.fed,false)
  assert.equal(a.cool,10000)
  a.body.push(47,46,45)
  assert.equal(canDrop(s,a),false)
  s.time=10000
  assert.equal(canDrop(s,a),true)
  s.options.drop=false
  assert.equal(canDrop(s,a),false)
})
test('Nur die letzten drei gefahrenen Felder geben Schnittpunkte, keine frisch platzierten Glieder',()=>{
  for(const [age,index,points] of [[4,2,3],[4,3,0],[0,2,0],[0,0,3]]){
    const s=board([[0,25,24,23,22,21],[3,45-index,65-index,85-index,105-index]])
    s.tick=10
    s.players[0].bornTick=s.tick-age
    step(s)
    assert.equal(s.players[1].crashes,1)
    assert.equal(s.players[0].points,points)
  }
})
test('Alle Zeitvorgaben werten gleich lange Abschnitte bis zur letzten Millisekunde',()=>{
  for(const [duration,windows] of [[60,3],[90,5],[120,6],[180,9]]){
    const s=createRound(humans.slice(0,2),{duration},random(42))
    s.nextMove=s.end+1
    for(let i=1;i<=windows;i++){
      const t=i*s.end/windows
      advance(s,t-1)
      assert.equal(s.players[0].points,i-1)
      s.players[0].fed=true
      advance(s,t)
      assert.equal(s.players[0].points,i)
      assert.equal(s.finished,i===windows)
    }
  }
})
test('Bot plant den Warnschritt vor der Sackgasse und nutzt das geöffnete Feld',()=>{
  for(const drop of [true,false]){
    const s=board([[2,1,2,22,42,41,21,20,40,60,80],[0,144,143,142,141]])
    const p=s.players[0]
    s.options.drop=drop
    p.botLevel=1
    step(s)
    assert.equal(p.body[0],0)
    assert.equal(p.warn,drop)
    assert.equal(forecast(s).opens[20],drop?0:3)
    step(s)
    assert.equal(p.drops,Number(drop))
    if(drop)assert.equal(p.body[0],20)
    else assert.equal(p.crashes,1)
  }
})
test('Bei Maximallänge blockiert ein erreichbarer Chip das Schwanzfeld nicht mehr',()=>{
  const s=board([[0,38,...Array.from({length:18},(_,i)=>37-i),0,1,2,3,4],[0,144,143,142,141]])
  s.food.set(39,12000)
  assert.equal(forecast(s).opens[4],1)
  step(s)
  assert.equal(s.players[0].body.length,24)
  assert.ok(!s.players[0].body.includes(4))
})
test('Bot wirft bei bereits versperrtem ersten Schritt kein Kabel ab',()=>{
  const s=board([[2,0,1,2,22,21,20,40,60,80],[0,144,143,142,141]])
  const p=s.players[0]
  p.botLevel=2
  assert.ok(canDrop(s,p))
  step(s)
  assert.equal(p.crashes,1)
  assert.equal(p.drops,0)
  assert.equal(p.warn,false)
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
test('Aktiver Chip nur einmal, Gleichstände und DNF',()=>{
  const s=board([[0,44,43,42,41],[2,96,97,98,99]])
  s.players[0].fed=true
  s.nextMove=130000
  advance(s,120000)
  assert.equal(s.players[0].points,1)
  assert.equal(s.players[1].points,0)
  const rows=humans.slice(0,5).map((p,i)=>({...p,points:9,crashes:i===3?1:0,record:i===2?5:6,dnf:i===4}))
  const places=rank(rows)
  assert.deepEqual(places[0],['person-0','person-1'])
  assert.equal(places[1],undefined)
  assert.deepEqual(places[2],['person-2'])
  assert.equal(rows[3].rank,4)
  assert.equal(rows[4].rank,null)
})
test('2–12 Plätze, Startkorridore, reproduzierbare vollständige Runden und keine Überlappungen',()=>{
  for(let n=2;n<=12;n++){
    const roster=humans.slice(0,n).map((p,i)=>({...p,botLevel:i%3}))
    const a=createRound(roster,{},random(n)),b=createRound(roster,{},random(n))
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
      assert.equal(cells.length,new Set(cells).size)
      assert.ok(cells.every(c=>c>=0&&c<a.w*a.h&&!a.food.has(c)))
      assert.ok(a.players.every(p=>p.body.length<=24&&p.queue.length<=2))
    }
    advance(b,120000)
    assert.deepEqual(a.players,b.players)
    assert.ok(a.finished&&a.players.every(p=>p.rank>0))
    assert.equal(a.nextScore,140000)
  }
})
class Wire extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(data){const m=JSON.parse(data);this[m.type]=m.state??m}
  command(type,params={}){this.emit('message',JSON.stringify({type,...params}))}
  close(){this.readyState=3;this.emit('close')}
}
test('12 Menschen, Wiederverbindung, keine fremden Starts, Ergebnis genau einmal',()=>{
  let t=0
  const results=[],wires=humans.map(()=>new Wire())
  const room=createGame({host:humans[0],session:true,clock:()=>t,onResult:r=>results.push(r)})
  try{
    wires.forEach((w,i)=>room.connect(w,humans[i]))
    const [h,g]=wires
    g.command('start',{serial:0})
    assert.equal(room.status().phase,'lobby')
    h.command('config',{duration:90})
    assert.equal(g.state.scorePeriod,18000)
    h.command('config',{duration:60,speed:2,drop:false})
    assert.equal(g.state.scorePeriod,20000)
    h.command('start',{serial:0})
    assert.equal(h.state.end,60000)
    assert.equal(h.state.options.drop,false)
    assert.ok(h.state.players.every(p=>p.rank===1))
    const replacement=new Wire()
    g.close()
    room.connect(replacement,humans[1])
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
