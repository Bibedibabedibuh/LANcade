import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {tower,safePath,stable,HZ,delta,ready,absent,horizontal,fly,bounce,jumper,ranked,available,courseCode,decodeCourse} from '../app/public/hoehenrausch/rules.js'
import {race,tick,land,result} from '../app/games/hoehenrausch/race.mjs'
import {createGame} from '../app/games/hoehenrausch/index.mjs'
import {PartySeries} from '../app/series.mjs'
const roster=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Test '+i,avatar:i}))
const finish=g=>{while(!g.done)tick(g);return g.players}
test('Startcode, erreichbare Schulter und alle 12 Startpositionen ohne Bonus',()=>{
  assert.deepEqual(tower(7),tower(7))
  assert.notDeepEqual(tower(7),tower(8))
  for(let i=0;i<10000;i++)assert.ok(safePath(tower(i).filter(stable)))
  assert.equal(safePath(tower(7).filter(a=>a.y!==3)),false)
  for(let seed=0;seed<48;seed++){
    const pads=tower(seed),route=pads.filter(stable)
    const p=jumper({id:'test'},seed%12)
    let target,prev=-1,n=1
    for(let t=1;t<=7200&&!p.finish;t++){
      if(prev!==p.jumps){
        prev=p.jumps
        const a=route[n]
        if(!a){p.dir=0;continue}
        target=a.x-(a.kind==='spring'?Math.sign(delta(a.x,p.x)||1)*1.17:0)
      }
      const dx=delta(target,p.x)-p.vx*Math.abs(p.vx)/88
      p.dir=Math.abs(dx)<.1?0:Math.sign(dx)
      const hit=fly(p,pads,t)
      if(hit){
        if(hit.a.kind==='spring')assert.ok(hit.gap>.84)
        if(hit.a===route[n])n++
        else assert.equal(hit.a.id,0)
        bounce(p,hit.a,t,hit.gap)
      }
    }
    assert.ok(p.finish<7200&&p.finish>0)
    assert.equal(p.falls,0)
  }
})
test('2–12 Plätze starten ohne Eingabe gleich hoch und ohne Gratisaufstieg',()=>{
  for(let n=2;n<=12;n++)for(const seed of [0,1,7,93,0xffffffff]){
    const g=race(roster(n),seed)
    while(g.tick<420)tick(g)
    for(const p of g.players){
      assert.equal(p.best,250)
      assert.equal(p.x,5)
      assert.equal(p.jumps,7)
      assert.equal(p.safe,0)
    }
  }
})
test('Eine Plattform unter der Sturzgrenze fängt nicht ab, die erste Zwischenzeit bleibt',()=>{
  const p=jumper({id:'s0'},0)
  const pads=[{x:5,y:55.99,w:3,kind:'step',id:0},{x:5,y:60,w:3,kind:'flag',id:1}]
  Object.assign(p,{y:59.96,vy:6})
  fly(p,pads,20)
  assert.deepEqual(p.splits,[20])
  Object.assign(p,{y:56.01,vy:-10,safeY:60,safe:1})
  assert.equal(fly(p,pads,80),undefined)
  assert.equal(p.reset,128)
  fly(p,pads,128)
  fly(p,pads,129)
  assert.equal(p.falls,1)
  assert.ok(p.y>60)
  assert.deepEqual(p.splits,[20])
})
test('Automatischer Flug, Wendung, Übergang und Kantenkontakt',()=>{
  const p=jumper({},0)
  p.x=9.98;p.dir=1
  for(let i=0;i<10;i++)horizontal(p)
  assert.ok(p.x<1&&p.vx===6.5)
  p.dir=-1
  for(let i=0;i<10;i++)horizontal(p)
  assert.ok(p.vx<0)
  const q=jumper({},0),pad={x:3.71,y:1.5,w:2,kind:'step',id:1}
  for(let i=1;i<49;i++)assert.equal(fly(q,[pad],i),undefined)
  assert.ok(fly(q,[pad],49))
  assert.equal(q.edges,1);assert.equal(q.best,250)
})
test('Goldene Mitte sofort 3,60 m, Rand 2,50 m, türkise Resonanz 4,90 m',()=>{
  const g=race(roster(4),1),[first,other,edge,late]=g.players
  const pad=g.pads.find(a=>a.kind==='spring')
  const approach=(p,dx)=>Object.assign(p,{x:pad.x+dx,y:pad.y+.01,vy:-3})
  g.tick=99
  approach(first,0);approach(other,.7);approach(edge,1.1)
  tick(g)
  assert.deepEqual([first.vy,other.vy,edge.vy],[12,12,10])
  assert.equal(first.springAt,100)
  assert.equal(edge.springAt,undefined)
  while(g.tick<109)tick(g)
  approach(late,0)
  tick(g)
  assert.equal(late.vy,14)
  assert.equal(late.boostAt,110)
  assert.deepEqual(g.players.map(p=>p.boosts),[0,0,0,1])
  while(g.tick<136)tick(g)
  assert.deepEqual([first,other,edge].map(p=>p.best-pad.y*100),[360,360,250])
  while(g.tick<152)tick(g)
  assert.equal(late.best-pad.y*100,490)
  // Respawning on a spring is not a landing.
  Object.assign(first,{reset:153,safe:pad.id})
  tick(g)
  assert.equal(first.vy,10)
})
test('Letzte gespannte Feder, zeitgleicher Doppelsieg, Rückkehr und Nachzügler',()=>{
  const g=race(roster(4),4),[a,b,c,d]=g.players
  const pad=g.pads.find(a=>a.y===177),next=g.pads.find(a=>a.y===178.5)
  Object.assign(pad,{charge:60,owners:[d.id]})
  g.tick=99
  for(const p of [a,b])Object.assign(p,{x:pad.x,y:177.04,vy:-5,best:17800})
  Object.assign(c,{safe:pad.id,safeY:177,y:173.01,vy:-6,best:17950,x:pad.x})
  const before=g.pads.find(a=>a.y===175.5)
  Object.assign(d,{safe:before.id,safeY:175.5,reset:161,best:17600})
  tick(g)
  assert.equal(a.vy,14);assert.equal(b.vy,14)
  assert.equal(c.reset,148);assert.equal(c.best,17950)
  assert.equal(ready(pad,g.tick),false)
  while(g.tick<118)tick(g)
  assert.equal(a.finish,116);assert.equal(b.finish,116)
  assert.equal(g.end,836)
  while(g.tick<210){
    const dx=delta(pad.x-Math.sign(delta(pad.x,before.x))*1.17,d.x)-d.vx*Math.abs(d.vx)/88
    d.dir=Math.abs(dx)<.1?0:Math.sign(dx)
    tick(g)
  }
  assert.equal(d.vy,10);assert.equal(d.last,pad.id)
  assert.equal(c.best,17950)
  while(!d.finish&&g.tick<300){
    const dx=delta(next.x,d.x)-d.vx*Math.abs(d.vx)/88
    d.dir=Math.abs(dx)<.1?0:Math.sign(dx);tick(g)
  }
  assert.ok(d.finish)
  assert.deepEqual(result(g.players).places[0],[a.id,b.id])
  assert.equal(ranked(g.players)[2].rank,3)
})
test('Ladung, eigene Feder, Außenrand, Bruch und Regeneration',()=>{
  const g=race(roster(3),4),[p,q,r]=g.players
  const a=g.pads.find(a=>a.kind==='spring')
  const hit=group=>land(g,new Map([[a,group]]))
  g.tick=250;hit([{p,gap:0}])
  assert.equal(ready(a,255),false);assert.equal(ready(a,256),true)
  assert.equal(ready(a,310),true);assert.equal(ready(a,315),true)
  assert.equal(ready(a,316),false)
  assert.equal(available(a,310,p.id),false)
  assert.equal(available(a,310,r.id),true)
  g.tick=310;hit([{p,gap:0},{p:q,gap:1.1},{p:r,gap:0}])
  assert.deepEqual([p.vy,q.vy,r.vy],[12,10,14])
  const glass={crack:10}
  assert.equal(absent(glass,36),false);assert.equal(absent(glass,37),true)
  assert.equal(absent(glass,276),true);assert.equal(absent(glass,277),false)
})
test('2–12 Plätze, reproduzierbare Mischrunden und Nachlaufzeit',()=>{
  for(let n=2;n<=12;n++){
    const people=roster(n).map((p,i)=>i?{...p,bot:i%3}:p)
    const g=race(people,n)
    const players=finish(g)
    assert.deepEqual(players,finish(race(people,n)))
    assert.equal(players.length,n)
    assert.ok(players.some(p=>p.finish>0))
    assert.ok(players.every(p=>Math.abs(p.vx)<=6.5&&p.best<=18000))
    assert.equal(g.tick,g.end)
    assert.deepEqual(result(players).participants,['s0'])
  }
  const timed=race(roster(2),99)
  finish(timed)
  assert.equal(timed.tick,HZ*120)
})
test('Alle drei KI-Stufen schaffen dieselben 20 Türme mit unterscheidbarem Tempo',()=>{
  const medians=[]
  for(const bot of [0,1,2]){
    const times=[]
    for(let i=1;i<=20;i++){
      const [,p]=finish(race([{id:'h'},{id:'b',bot}],i*432194))
      assert.ok(p.finish>0&&p.finish<=120*HZ)
      assert.equal(p.splits.length,3)
      assert.ok(p.splits[0]<p.splits[1]&&p.splits[1]<p.splits[2]&&p.splits[2]<p.finish)
      times.push(p.finish)
    }
    times.sort((a,b)=>a-b)
    medians.push((times[9]+times[10])/2)
  }
  assert.ok(medians[0]>medians[1]+5*HZ)
  assert.ok(medians[1]>medians[2]+5*HZ)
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
