import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {tower,safePath,stable,HZ,delta,absent,fly,bounce,jumper,ranked,command,courseCode,decodeCourse,landing,defaults,charged,score,marks,goal,high,at,portalTarget,aim,updraft,names} from '../app/public/hoehenrausch/rules.js'
import {newPickups,hints} from '../app/public/hoehenrausch/pickups.js'
import {race,tick,land,result,contacts,updateAssists,trackPlaces,distinctions} from '../app/games/hoehenrausch/race.mjs'
import {FINAL,oreVisible,distance,altitude,W,travel,HATCH,DOCK} from '../app/public/hoehenrausch/rules.js'
import {createGame} from '../app/games/hoehenrausch/index.mjs'
import {PartySeries} from '../app/series.mjs'
const roster=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Test '+i,avatar:i}))
const finish=g=>{while(!g.done)tick(g);return g.players}
test('Alle Strecken haben einen durchgehenden, sicheren Weg und korrekte Zonen',()=>{
  for(const seconds of [60,90,120,150,180]){
    const s={...defaults,seconds}
    assert.deepEqual(tower(7,s),tower(7,s))
    assert.equal(distance(s),seconds*3)
    assert.equal(goal(s),seconds>=120?distance(s):Infinity)
    const points=marks(s)
    assert.equal(points.length,seconds>=120?3:seconds===90?2:1)
    points.forEach((y,i)=>assert.equal(altitude(y,s),45*(i+1)))
    if(seconds>=120)assert.equal(altitude(goal(s),s),180)
    for(let i=0;i<100;i++){
      const pads=tower(i,s)
      assert.ok(safePath(pads))
      for(const a of pads){
        if(a.kind==='log')assert.ok(pads[a.exit].y>a.y&&stable(pads[a.exit]))
        if(a.kind==='mushroom')assert.ok(a.y<marks(s)[0]*75/45)
        if(a.kind==='boost')assert.ok(a.y>=marks(s)[0]*75/45)
      }
    }
  }
  assert.ok(tower(2,{...defaults,powers:0,hazards:0}).every(a=>!a.item))
})
test('Fünf Prozent breiter, Plattformen und Beute bleiben auch in den Endlagen ganz sichtbar',()=>{
  assert.equal(W,14.7)
  for(const seconds of [60,90,120,150,180])for(let seed=0;seed<100;seed++){
    const pads=tower(seed,{...defaults,seconds,powers:2,hazards:2})
    for(const a of pads.slice(1)){
      const reach=Math.max(a.w/2+.05,a.item?.95:a.superOre?1.15:a.gems===3?1.09:0)
      const motion=a.kind==='rail'?travel(a):0
      assert.ok(Math.min(a.x,W-a.x)-reach-motion>=.25-1e-8)
    }
    if(seconds>=120)assert.equal(pads.at(-1).x,W/2)
  }
})
test('Ein Sprung neben das UFO zählt nicht. Nach dem Einstieg bleibt Zeit zum Einziehen',()=>{
  const g=race(roster(2),17,defaults),top=goal(g.settings)
  g.tick=500
  for(const [i,p] of g.players.entries()){
    Object.assign(p,{x:W/2+(i?HATCH+.2:0),y:top-.05,vy:9,safeY:top-1.5})
  }
  tick(g)
  const [a,b]=g.players
  assert.equal(a.finish,501)
  assert.equal(b.finish,null)
  assert.ok(b.vy<=0&&b.best<top*100)
  tick(g)
  assert.ok(b.y<top)
  Object.assign(b,{x:W/2+.2,y:top-.05,vy:9})
  tick(g)
  assert.equal(b.finish,503)
  finish(g)
  assert.equal(g.tick,b.finish+DOCK)
})
test('Zielhöhe zur Halbzeit gilt einmal für alle und lässt die gespielten Plattformen intakt',()=>{
  for(const seconds of [120,150,180]){
    const g=race(roster(4),71,{seconds}),s=g.settings,base=goal(s)
    const splits=marks(s),crack=g.pads.find(a=>a.kind==='crack')
    g.tick=g.end/2-1
    crack.crack=g.tick
    for(const p of g.players)p.best=base*66
    g.players[0].best=0
    g.players[0].dnf=true
    tick(g)
    const dock=goal(s)
    assert.ok(dock>base&&dock<=base*1.25)
    assert.deepEqual(marks(s),splits)
    assert.equal(altitude(splits[2],s),135)
    assert.equal(altitude(dock,s),180)
    assert.equal(g.pads[crack.id],crack)
    const expected=tower(g.seed,s)
    expected[crack.id].crack=crack.crack
    assert.deepEqual(g.pads,expected)
    assert.ok(safePath(g.pads))
    g.players[1].y=base-.01
    tick(g)
    assert.equal(g.players[1].finish,null)
    g.players[1].y=dock-.01
    tick(g)
    assert.equal(g.players[1].finish,g.tick)
    assert.equal(goal(s),dock)
    const mixed=race(roster(3),71,{seconds})
    mixed.players[0].best=base*65
    mixed.tick=mixed.end/2-1
    tick(mixed)
    assert.equal(mixed.settings.target,base)
  }
})
test('2–12 aktive Spieler erreichen bei jeder langen Spieldauer das Finale',()=>{
  for(const seconds of [120,150,180])for(let n=2;n<=12;n++){
    const g=race(roster(n).map((p,i)=>({...p,bot:[2,0,1][i%3]})),432194,{seconds})
    finish(g)
    assert.ok(g.tick>g.end-FINAL,n+' Spieler bei '+seconds+' s')
    assert.ok(g.players.some(p=>p.best>=goal(g.settings)*90))
    assert.ok(g.players.every(p=>p.finish==null||p.splits.length===3))
  }
})
const person=()=>jumper({id:'s0'},0)
test('Flow zählt Rekordlandungen, kürzt die Ladezeit und schützt einen verdienten Sprung',()=>{
  const p=person(),pads=tower(4),step=y=>({id:y,y,kind:'step'})
  for(let n=1;n<=10;n++)bounce(p,step(n),n,0)
  assert.equal(p.flow,10)
  p.ready=154
  for(let t=11;t<=130;t++){
    p.y=10;p.vy=1 // keep the same Flow tier throughout the charge
    fly(p,pads,t)
  }
  assert.equal(p.ready,130)
  bounce(p,step(10),131,0)
  assert.equal(p.flow,8)
  bounce(p,step(11),132) // portal
  assert.equal(p.flow,8)
  p.y=-5
  fly(p,pads,133)
  assert.equal(p.flow,4)
  const q=person()
  for(let n=1;n<20;n++)bounce(q,step(n),n,0)
  assert.ok(charged(q,150))
  bounce(q,{...step(20),kind:'mushroom'},151,0)
  assert.equal(q.flow,20)
  bounce(q,step(19),152,0)
  assert.equal(q.type,'flow')
  assert.ok(Math.abs(q.vy**2/40-7)<1e-8)
  assert.deepEqual([q.flow,q.peakFlow,q.flowJumps,charged(q,152)],[0,20,1,true])
  bounce(q,step(21),153,0)
  assert.equal(q.type,'hop')
  assert.equal(q.flow,1)
})
test('Gabelungen bieten eine breite Alternative und einmaliges Superuran für 150 Punkte pro Person',()=>{
  for(let seed=0;seed<12;seed++){
    const pads=tower(seed),risky=pads.filter(a=>a.risk)
    assert.deepEqual(risky.slice(0,3).map(a=>a.kind),['crack','rail','lift'])
    for(const a of risky){
      const wide=pads[a.id-1]
      assert.ok(wide.safeRoute&&stable(wide)&&wide.w>a.w)
      assert.ok(Math.abs(delta(wide.x,a.x))>6)
    }
    const rare=risky.filter(a=>a.superOre)
    assert.ok(Math.abs(rare.length-risky.length/9)<1)
    for(const p of [person(),person()]){
      const a=rare[0]
      Object.assign(p,{x:a.x,y:high(a,1),vy:0,best:18000})
      const initial=score(p)
      fly(p,pads,1);fly(p,pads,2)
      assert.deepEqual([p.superOre,p.uranium,score(p)-initial],[1,6,150])
    }
  }
})
test('Zusätzliches Uran wird erst ab der letzten Viertelminute sichtbar und erreichbar',()=>{
  assert.equal(FINAL,15*HZ)
  for(const seconds of [60,90,120,150,180]){
    const s={...defaults,seconds},pads=tower(2,s),p=person(),a=pads.find(a=>a.finale)
    const t=seconds*HZ-FINAL
    Object.assign(p,{x:a.x,y:a.y+.2,vy:0})
    assert.equal(oreVisible(a,s,t-1),false)
    fly(p,pads,t-1,s)
    assert.equal(p.uranium,0)
    assert.equal(oreVisible(a,s,t),true)
    fly(p,pads,t,s);fly(p,pads,t+1,s)
    assert.equal(p.uranium,3)
  }
})
test('Nur aktives Schubsen und abgefeuerte Kanonen zählen',()=>{
  const g=race(roster(2),4),[a,b]=g.players
  g.tick=3*HZ
  a.vx=4;b.x+=.45
  contacts(g)
  assert.deepEqual([a.shoves,b.shoves],[1,0])
  bounce(a,g.pads.find(p=>p.kind==='cannon'),181,0)
  assert.equal(a.shots,0)
  command(a,g.pads,200,defaults,'action')
  assert.equal(a.shots,1)
})
test('Sieben Ehrungen ohne Bonuspunkte, keine geteilten Rekorde oder Comebacks durch Aufgabe',()=>{
  const g=race(roster(7),8),p=g.players
  g.tick=3*HZ
  p[0].uranium=5;p[1].jumps=12;p[2].shoves=2;p[3].heads=2;p[4].falls=1;p[6].shots=3
  p.forEach((v,i)=>{if(i!==5)v.best=1000})
  trackPlaces(g)
  p[5].best=4000
  const before=result(p),{awards,comebacks}=distinctions(g)
  assert.deepEqual(awards.map(a=>a.name),['Atomaufsicht','Flummo','Platz da','Kopfjäger','Bruchpilot','Comeback King','Raketenwissenschaftler'])
  assert.ok(awards.every((a,i)=>a.honor&&a.points===0&&a.id===p[i].id))
  assert.equal(comebacks[5],6)
  assert.deepEqual(result(p),before)
  p[1].uranium=5
  assert.ok(!distinctions(g).awards.some(a=>a.name==='Atomaufsicht'))
  for(const v of p)if(v!==p[5])v.dnf=true
  assert.equal(distinctions(g).comebacks[5],0)
})
test('Doppelsprung wirkt sofort am Scheitel oder beim Fallen und lädt danach 2,4 Sekunden',()=>{
  const p=person(),pads=tower(4)
  Object.assign(p,{vy:0,y:2.5,vx:4})
  command(p,pads,143,defaults,'jump')
  assert.equal(p.vy,0)
  command(p,pads,144,defaults,'jump')
  assert.deepEqual([p.vy,p.vx,p.y,p.type,p.jumps],[10,4,2.5,'double',1])
  for(let t=145;t<=174;t++)fly(p,[pads[0]],t)
  assert.ok(Math.abs(p.y-5)<1e-8)
  bounce(p,pads[0],185,0)
  assert.equal(p.type,'hop')
  assert.ok(!charged(p,287)&&charged(p,288))
  p.vy=-12
  command(p,pads,288,defaults,'jump')
  assert.equal(p.vy,10)
  assert.equal(p.ready,432)
})
test('Dreifachfeder gibt drei Ladungen, pro Flug höchstens eine',()=>{
  const p=person(),pads=tower(4)
  p.triple=3
  for(let n=0;n<3;n++){
    const t=10+n*60
    p.vy=1
    command(p,pads,t,defaults,'jump')
    assert.equal(p.type,'double')
    p.vy=-1
    command(p,pads,t+30,defaults,'jump')
    assert.equal(p.vy,-1)
    assert.equal(p.triple,2-n)
    bounce(p,pads[0],t+50,0)
  }
  assert.equal(p.ready,274)
})
test('Keine Ladung geht bei Kanonenflug, Gummi, Rückkehr oder Tunnel verloren',()=>{
  for(const block of [{cannon:2},{vy:15,type:'shot'},{pipe:2},{reset:320},{bad:'rubber',until:400},{dnf:true},{finish:120}]){
    const p=Object.assign(person(),{vy:1},block)
    const before=structuredClone(p)
    command(p,[],200,defaults,'jump')
    assert.deepEqual(p,before)
  }
})
test('Kanone hält, rotiert und schießt nach Aktion zehn Meter hoch',()=>{
  const pads=tower(4),a=pads.find(a=>a.kind==='cannon'),p=person()
  bounce(p,a,200)
  fly(p,pads,201)
  assert.equal(p.cannon,a.id)
  assert.notEqual(aim(a,200),aim(a,210))
  p.stock='jet'
  command(p,pads,210,defaults,'action')
  assert.equal(p.stock,'jet')
  assert.equal(p.vx,20*Math.tan(aim(a,210)))
  for(let t=211;t<=270;t++)fly(p,pads,t)
  assert.ok(Math.abs(p.y-a.y-10)<1e-8)
})
test('Taschenportal nimmt den höchsten sichtbaren tragenden Tritt, Jetpack spart die letzten 5 m aus',()=>{
  const p=person(),pads=tower(4)
  p.stock='portal'
  const a=portalTarget(p,pads,60,defaults)
  assert.equal(a.y,10.5)
  command(p,pads,60,defaults,'action')
  assert.equal(p.y,10.5)
  assert.equal(p.stock,null)
  p.y=goal(defaults)-8;p.stock='jet'
  command(p,pads,70,defaults,'action')
  assert.equal(Math.round(p.vy**2/40),3)
})
test('Magnet für 600 Ticks, persönliche Kristalle, keine doppelte Beute, Vorschau ohne Nebenwirkungen',()=>{
  const pads=tower(4),a=pads[0],p=person(),q=person()
  a.item='magnet'
  fly(p,pads,20)
  assert.equal(p.magnet,620)
  const gem=pads[1]
  Object.assign(gem,{x:p.x+1.25,gems:3})
  p.y=q.y=1.5
  p.vy=q.vy=0
  const snapshot=structuredClone(p)
  landing(p,pads,590,defaults)
  assert.deepEqual(p,snapshot)
  for(const t of [600,601])fly(p,pads,t)
  assert.equal(p.uranium,3)
  q.magnet=620
  fly(q,pads,620)
  assert.equal(q.uranium,0)
  q.x=gem.x;fly(q,pads,621)
  assert.equal(q.uranium,3)
})
test('Impulsbrücke, Bruchkork, bewegte Tritte und gemeinsamer Tunnel',()=>{
  const g=race(roster(2),42),[p,q]=g.players
  g.tick=230
  const by=k=>g.pads.find(a=>a.kind===k)
  assert.notEqual(high(by('lift'),10),high(by('lift'),90))
  assert.notEqual(at(by('rail'),10),at(by('rail'),90))
  const phase=by('phase')
  assert.equal(Array.from({length:156},(_,t)=>absent(phase,t)).filter(Boolean).length,60)
  const crack=by('crack')
  land(g,new Map([[crack,[{p},{p:q}]]]))
  assert.ok(!absent(crack,256)&&absent(crack,257)&&absent(crack,496)&&!absent(crack,497))
  const pipe=by('log')
  land(g,new Map([[pipe,[{p,gap:0}]]]))
  bounce(q,pipe,277,1.1)
  assert.equal(q.pipe,pipe.exit)
  fly(p,g.pads,250)
  assert.equal(p.last,pipe.exit)
})
test('Drei Kontakte mit Startschutz und 48 Ticks Trefferpause',()=>{
  const g=race(roster(2),42),[p,q]=g.players
  p.x=q.x+.3;p.vx=-6
  g.tick=179;contacts(g);assert.equal(p.bump,undefined)
  g.tick++;contacts(g);assert.ok(p.push>0&&q.push<0)
  p.y=1;p.vy=-4
  g.tick=227;contacts(g);assert.equal(p.heads,0)
  g.tick++;contacts(g);assert.equal(p.heads,1)
  q.type='double';p.vy=1;q.vy=10
  g.tick+=48;contacts(g);assert.equal(p.push,.8)
})
test('Fangnetz verbraucht sich einmal, Absturz behält Uran und Besthöhe',()=>{
  const pads=tower(3),p=person()
  Object.assign(p,{safeY:9,safe:8,net:true,vy:-5,y:6.01,uranium:4,best:1100,x:0})
  fly(p,pads,100)
  assert.equal(p.type,'net');assert.equal(p.net,false)
  p.y=4.8;p.vy=-5;fly(p,pads,101)
  assert.equal(p.reset,149);assert.equal(score(p),210)
})
test('Wertung nach Höhe plus Uran, bei Gleichstand Höhe vor Zielzeit',()=>{
  const a={best:18000,finish:600},b={best:17750,uranium:1}
  assert.equal(ranked([b,a])[0].best,a.best)
  b.uranium++
  assert.equal(ranked([b,a])[0].best,b.best)
  assert.equal(ranked([a,{...a,finish:500}])[0].finish,500)
})
test('2–12 Spieler, drei KI-Stufen, Zeitlimit und längere Welten',()=>{
  for(let n=2;n<=12;n++){
    const people=roster(n).map((p,i)=>i?{...p,bot:i%3}:p)
    const seconds=[60,90,120,150,180][n%5],g=race(people,n,{seconds})
    const players=finish(g)
    assert.equal(g.tick,seconds*HZ)
    assert.equal(players.length,n)
    assert.ok(players.some(p=>p.best>8000))
    if(seconds<120)assert.ok(players.every(p=>p.finish==null))
    else assert.ok(players.some(p=>p.finish>0))
    assert.deepEqual(result(players).participants,['s0'])
  }
})
test('Nur der Host ändert gültige Einstellungen vor dem Start',t=>{
  const [host,user]=roster(2),h=new Socket(),u=new Socket(),room=createGame({host})
  t.after(()=>room.close());room.connect(h,host);room.connect(u,user)
  const m={type:'settings',round:0,key:'seconds',value:150}
  const assist={...m,key:'assist',value:2}
  u.msg(assist);h.msg({...assist,value:3})
  assert.equal(h.state.settings.assist,1)
  h.msg(assist)
  assert.equal(u.state.settings.assist,2)
  u.msg(m);h.msg({...m,value:10})
  assert.equal(h.state.settings.seconds,120)
  h.msg(m);assert.equal(u.state.settings.seconds,150)
  h.msg({type:'start',round:0})
  h.msg({...m,round:1,value:90})
  h.msg({...assist,round:1,value:0})
  assert.equal(h.state.settings.assist,2)
  assert.equal(h.state.end,150*HZ)
})
test('Geteilte Plätze, Bots und Prio laufen über PartySeries',()=>{
  const people=roster(4)
  const s=new PartySeries(['hoehenrausch','hoehenrausch'],new Map([['hoehenrausch',true]]),'s0')
  for(const p of people.slice(0,3))s.choose(p,0)
  s.start(new Set(people.map(p=>p.id)))
  const players=people.map((p,i)=>({...p,best:i===3?15000:i===2?12000:13000,bot:i===3?2:null,finish:null}))
  const data=result(players)
  assert.ok(s.finish(data))
  assert.deepEqual(s.history[0].awards.map(r=>[r.id,r.place,r.points]),[['s0',2,6],['s1',2,6]])
  assert.equal(s.finish(data),false)
})
class Socket extends EventEmitter{
  readyState=1;bufferedAmount=0
  send(raw){const m=JSON.parse(raw);if(m.state)this.state=m.state}
  close(){this.readyState=3;this.emit('close')}
  msg(m){this.emit('message',Buffer.from(JSON.stringify(m)))}
}
test('Gäste ersetzen KIs bis zum zwölften Platz, Aufgeben hebt die Belegung für die Revanche auf',async t=>{
  const users=roster(12),sockets=users.map(()=>new Socket()),h=sockets[0]
  let now=0
  const room=createGame({host:users[0],clock:()=>now})
  t.after(()=>room.close())
  room.connect(h,users[0])
  h.msg({type:'bot',action:'fill',level:0})
  for(let i=1;i<12;i++){
    room.connect(sockets[i],users[i])
    assert.equal(h.state.players.length,12)
    assert.equal(h.state.players.filter(p=>p.bot===0).length,11-i)
    assert.equal(room.status().replaceable,i<11)
  }
  h.msg({type:'start',round:0})
  room.leave(users[8])
  assert.ok(h.state.players[8].dnf)
  assert.equal(ranked(h.state.players).at(-1).rank,null)
  now=124000
  await wait(140)
  assert.equal(h.state.phase,'finished')
  h.msg({type:'start',round:1,same:true})
  assert.equal(h.state.players.length,11)
  assert.ok(h.state.players.every(p=>p.id!==users[8].id))
})
test('Nur der Host kann einen Turm vorgeben, Revanche übernimmt ihn auf Wunsch',async t=>{
  for(const seed of [0,1,42,0xffffffff])assert.equal(decodeCourse(courseCode(seed)),seed)
  for(const code of [null,1,'ABC','ZZZZZZZ','-123456','0012#45','00000000'])assert.equal(decodeCourse(code),null)
  const [host,user]=roster(2),h=new Socket(),u=new Socket()
  let now=0
  const room=createGame({host,clock:()=>now})
  t.after(()=>room.close())
  room.connect(h,host);room.connect(u,user)
  const course={type:'course',code:'00000az',round:0}
  u.msg(course)
  h.msg({...course,round:1})
  h.msg({...course,code:'ZZZZZZZ'})
  assert.equal(h.state.course,'')
  h.msg(course)
  assert.equal(u.state.course,'00000AZ')
  h.msg({type:'start',round:0})
  assert.equal(u.state.seed,395)
  now=124000
  await wait(140)
  assert.equal(h.state.phase,'finished')
  h.msg({type:'lobby',round:0})
  assert.equal(h.state.phase,'finished')
  h.msg({type:'start',round:1,same:true})
  assert.equal(u.state.seed,395)
  assert.equal(h.state.round,2)
  const session=createGame({host,session:true})
  t.after(()=>session.close())
  const s=new Socket()
  session.connect(s,host)
  s.msg(course)
  assert.equal(s.state.course,'')
})
test('Eingaben, verspätete Nachrichten, Wiederbeitritt, Ergebnis nur einmal',async t=>{
  const [host,user]=roster(2),h=new Socket(),u=new Socket(),again=new Socket()
  let now=0,results=[]
  const room=createGame({host,clock:()=>now,onResult:r=>results.push(r)})
  t.after(()=>room.close())
  room.connect(h,host);room.connect(u,user)
  u.msg({type:'bot',level:2,action:'fill'})
  assert.equal(room.status().count,2)
  h.msg({type:'start',round:0})
  now=4000
  await wait(100)
  const move={type:'move',dir:1,seq:4,round:1,tick:h.state.tick}
  u.msg(move);u.msg({...move,seq:3,dir:-1});u.msg({...move,seq:5,tick:1});u.msg({...move,round:0,seq:7})
  await wait(90)
  assert.equal(h.state.players[1].seq,4)
  u.close();assert.equal(h.state.players[1].dir,0)
  room.connect(again,user)
  assert.equal(again.state.players[1].id,user.id)
  assert.ok(again.state.players[1].online)
  now=124000
  await wait(130)
  assert.equal(results.length,1)
  assert.equal(again.state.phase,'finished')
  h.msg({type:'start',round:1})
  assert.equal(h.state.round,2)
  assert.equal(h.state.players[1].best,0)
})

test('Störungen bleiben getrennt, Polwechsel warnt und endet spätestens nach zwei Landungen',()=>{
  const pads=tower(4),p=person(),a=pads[0]
  a.item='swap'
  fly(p,pads,20)
  p.dir=1
  fly(p,pads,21)
  assert.ok(p.vx>0)
  p.vx=0
  fly(p,pads,44)
  assert.ok(p.vx<0)
  bounce(p,a,56);assert.equal(p.until,164)
  bounce(p,a,70);assert.equal(p.until,70)
  const q=person()
  a.item='frost'
  fly(q,pads,30)
  assert.equal(q.until,180)
  q.dir=1
  fly(q,pads,31)
  assert.ok(Math.abs(q.vx-.4)<.001)
  assert.ok(!tower(7).some(a=>a.item==='swap'))
  assert.ok(tower(7,{...defaults,hazards:2}).some(a=>a.item==='swap'))
})
test('Fester Boost, Wippenpilz und 20 Prozent kürzere Turbo-Flugzeit',()=>{
  const g=race(roster(2),41),[p,q]=g.players
  const mushroom=g.pads.find(a=>a.kind==='mushroom')
  p.x=mushroom.x-.7;q.x=mushroom.x+.7;g.tick=150
  land(g,new Map([[mushroom,[{p}]]]))
  assert.ok(Math.abs(p.vy**2/40-5)<1e-8)
  bounce(q,mushroom,180)
  assert.ok(Math.abs(q.vy**2/40-6)<1e-8)
  bounce(q,g.pads.find(a=>a.kind==='boost'),300)
  assert.ok(Math.abs(q.vy**2/40-5)<1e-8)
  const turbo=person()
  turbo.turbo=360
  const ground=[g.pads[0]]
  for(let t=1;t<48;t++)assert.equal(fly(turbo,ground,t),undefined)
  assert.equal(fly(turbo,ground,48).a.id,0)
  assert.equal(turbo.best,250)
})
test('Nach dem Andocken bleibt der erste Punktestand fest und die anderen spielen bis zum Abpfiff',()=>{
  const g=race(roster(2),23),[p,q]=g.players
  p.y=goal(g.settings)-.01;p.uranium=10;g.tick=4000
  tick(g)
  assert.equal(p.finish,4001)
  assert.equal(g.end,7200)
  assert.equal(g.done,false)
  const before=structuredClone(p)
  command(p,g.pads,g.tick,g.settings,'jump')
  finish(g)
  assert.deepEqual(p,before)
  assert.equal(q.finish,null)
  assert.equal(g.tick,7200)
})

test('Aufholhilfe braucht beide Rückstände zum selben Gegner, wahrt Besthöhe und schaltet mit Abstand ab',()=>{
  const g=race(roster(3),34),[p,a,b]=g.players
  g.tick=5*HZ
  const check=level=>{updateAssists(g);assert.equal(p.assist,level)}
  p.best=1000;p.uranium=5;p.y=-3
  a.best=2000;b.best=1200;b.uranium=12
  check(0)
  a.uranium=5
  g.tick--;check(0);g.tick++;check(1)
  assert.equal(a.assist,0)
  p.best=1400;check(1)
  p.best=1410;check(0)
  g.settings.assist=2;check(0)
  a.best=2010;check(2)
  p.uranium=10;check(0)
  g.settings.assist=0;a.best=9000;check(0)
})
test('Kein Gummiband durch Ausfälle, vor dem Ziel, in den letzten fünf Sekunden oder nach dem Ziel',()=>{
  const g=race(roster(2),22),[p,a]=g.players
  g.tick=600;a.best=goal(g.settings)*100
  const check=level=>{updateAssists(g);assert.equal(p.assist,level)}
  a.dnf=true;check(0)
  a.dnf=false;a.online=false;check(0)
  a.finish=590;check(1)
  p.best=a.best-1000;check(0)
  p.best=1000;g.tick=g.end-5*HZ;check(0)
  const short=race(roster(2),22,{seconds:60})
  short.tick=800
  short.players[0].best=18000;short.players[1].best=20000
  updateAssists(short)
  assert.equal(short.players[0].assist,1)
})
test('Aufwind belohnt eine neue präzise Landung, ohne Zusatzpunkte oder Stapeln',()=>{
  const p=person(),a={id:6,x:p.x,y:6,kind:'step'}
  p.assist=1
  assert.ok(updraft(p,a))
  bounce(p,a,400,.59)
  assert.equal(p.type,'draft')
  assert.equal(p.drafts,1)
  assert.equal(score(p),0)
  assert.ok(Math.abs(p.vy**2/40-3.4)<1e-8)
  bounce(p,a,410,0)
  assert.equal(p.type,'hop')
  bounce(p,{...a,y:12},430,.61)
  assert.equal(p.type,'hop')
  p.assist=2
  bounce(p,{...a,y:13.5},450,.75)
  assert.ok(Math.abs(p.vy**2/40-3.8)<1e-8)
  bounce(p,{...a,y:18},480,0)
  assert.equal(p.type,'draft')
  p.bad='rubber';p.until=620
  bounce(p,{...a,y:22.5},500,0)
  assert.equal(p.type,'draft')
  bounce(p,{...a,y:27},510)
  assert.equal(p.type,'hop')
  assert.equal(p.drafts,4)
})
test('Nur aktive Ticks beschleunigen das Nachladen, das Fangnetz hat Vorrang vor der verkürzten Rückkehr',()=>{
  const ground=tower(4).slice(0,1)
  for(const [assist,ready,delay] of [[0,144,48],[1,108,30],[2,90,18]]){
    const p=person()
    p.assist=assist
    for(let t=1;t<=ready;t++){
      const hit=fly(p,ground,t)
      if(hit)bounce(p,hit.a,t,hit.gap)
      assert.equal(charged(p,t),t===ready)
    }
    p.net=true;p.y=-3.1;p.vy=-4
    fly(p,ground,150)
    assert.equal(p.type,'net')
    p.y=-4.1;p.vy=-4
    fly(p,ground,200)
    assert.equal(p.reset,200+delay)
  }
  const p=person()
  p.assist=2
  for(let t=1;t<=20;t++)fly(p,ground,t)
  p.assist=0
  fly(p,ground,21)
  assert.equal(p.ready,132)
})

test('Aufnahmefeedback berücksichtigt gleichzeitig eingesammelte Items und das Vorzeichenbit',()=>{
  const pads=tower(4)
  const before=[1],after=[(1<<31)|1,5]
  assert.deepEqual(newPickups(before,after,pads),[pads[31],pads[32],pads[34]])
  assert.deepEqual(newPickups(after,after,pads),[])
  assert.deepEqual(newPickups([],JSON.parse(JSON.stringify([,,2])),pads),[pads[65]])
  assert.deepEqual(Object.keys(hints).sort(),Object.keys(names).sort())
})
test('Blockierte Items und vorhergesagte Landungen erzeugen kein Aufnahmefeedback',()=>{
  const pads=tower(3),p=person(),a=pads[0]
  a.item='jet';p.stock='portal'
  fly(p,pads,20)
  assert.deepEqual(newPickups([],p.taken,pads),[])
  p.stock=null;p.vy=-1
  landing(p,pads,21,defaults)
  assert.deepEqual(newPickups([],p.taken,pads),[])
  fly(p,pads,22)
  assert.deepEqual(newPickups([],p.taken,pads),[a])
})
