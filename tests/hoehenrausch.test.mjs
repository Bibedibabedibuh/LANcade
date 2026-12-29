import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {tower,safePath,stable,HZ,delta,absent,fly,bounce,jumper,ranked,command,courseCode,decodeCourse,landing,defaults,charged,score,marks,goal,high,at,portalTarget,aim,updraft,activeAid,names} from '../app/public/hoehenrausch/rules.js'
import {newPickups,hints} from '../app/public/hoehenrausch/pickups.js'
import {springFeedback,recentContact} from '../app/public/hoehenrausch/feedback.js'
import {race,tick,land,result,contacts,updateAssists,trackPlaces,distinctions} from '../app/games/hoehenrausch/race.mjs'
import {FINAL,oreVisible,distance,altitude,W,travel,HATCH,DOCK} from '../app/public/hoehenrausch/rules.js'
import {createGame} from '../app/games/hoehenrausch/index.mjs'
import {duels} from './hoehenrausch-routes.mjs'
import {PartySeries} from '../app/series.mjs'
const roster=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Test '+i,avatar:i}))
const finish=g=>{while(!g.done)tick(g);return g.players}
test('Jedes Startplatzpaar spielt denselben Turm mit vertauschten Routen',()=>{
  for(let n=2;n<=12;n++){
    const schedule=[...duels(n)]
    const counts=Array.from({length:n},()=>Array(n).fill(0))
    assert.ok(schedule.length>=48)
    for(let i=0;i<schedule.length;i+=2){
      const {seed,risk,safe}=schedule[i]
      assert.notEqual(risk,safe)
      assert.deepEqual(schedule[i+1],{seed,risk:safe,safe:risk})
      counts[risk][safe]++
      counts[safe][risk]++
    }
    assert.ok(counts[0][1]>0)
    counts.forEach((row,i)=>row.forEach((count,j)=>assert.equal(count,i===j?0:counts[0][1])))
  }
})
test('40 Punkte je Meter nur im Sprint ohne Power-ups bei Aus und Normal',()=>{
  for(const seconds of [60,90,120,150,180])for(const assist of [0,1,2])for(const powers of [0,1,2]){
    const g=race(roster(2),43,{seconds,assist,powers}),[a,b]=g.players
    const boosted=seconds<120&&powers===0&&assist!==2
    const rate=seconds>=120?10:boosted?40:35
    Object.assign(a,{best:10002,uranium:4})
    Object.assign(b,{best:9936,uranium:5})
    const snapshot=JSON.parse(JSON.stringify(g.players))
    const height=rate===40?4001:rate===35?3501:1000
    assert.deepEqual(breakdown(snapshot[0]),{height,cargo:100,time:0,total:height+100})
    const winner=boosted?a.id:b.id
    assert.equal(ranked(snapshot)[0].id,winner)
    assert.deepEqual(result(g.players).places[0],[winner])
  }
})
test('Sprint und UFO-Rennen werten Besthöhe in Server, Snapshot und Platzierung gleich',()=>{
  for(const seconds of [60,90,120,150,180]){
    const g=race(roster(2),43,{seconds}),[a,b]=g.players
    Object.assign(a,{best:10002,uranium:4})
    Object.assign(b,{best:9902,uranium:5})
    const height=seconds<120?3501:1000
    const snapshot=JSON.parse(JSON.stringify(g.players))
    assert.deepEqual(breakdown(snapshot[0]),{height,cargo:100,time:0,total:height+100})
    const first=seconds<120?a.id:b.id
    assert.equal(ranked(snapshot)[0].id,first)
    assert.deepEqual(result(g.players).places[0],[first])
  }
})
test('Ohne Power-ups bleiben Zonen, Turm und Halbzeitreserve synchron',()=>{
  for(const seconds of [60,90,120,150,180]){
    const g=race(roster(3),358,{seconds,powers:0}),s=g.settings
    if(seconds<120){
      assert.equal(goal(s),Infinity)
      assert.deepEqual(marks(s),marks({seconds}))
      continue
    }
    const base=goal(s)
    assert.equal(base,({120:312,150:390,180:468})[seconds])
    const splits=marks(s)
    assert.deepEqual(splits,[base/4,base/2,base*.75])
    splits.forEach((y,i)=>assert.equal(altitude(y,s),45*(i+1)))
    g.tick=g.end/2-1
    for(const p of g.players)p.best=(base/2+24)*100
    tick(g)
    assert.equal(goal(s),base+48-18)
    assert.equal(altitude(goal(s),s),180)
    assert.deepEqual(marks(s),splits)
    assert.deepEqual(g.pads,tower(g.seed,s))
    assert.ok(safePath(g.pads))
    assert.ok(g.pads.every(a=>a.side||!a.item))
    assert.equal(g.pads.at(-1).x,W/2)
  }
})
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
    for(let i=0;i<rare.length;i++){
      const wide=pads[rare[i].id-1]
      if(i>0)assert.ok(wide.kind!=='step'||pads[rare[i-1].id-1].kind!=='step')
      if(wide.kind==='step')continue
      assert.equal(wide.kind,altitude(wide.y,defaults)<75?'mushroom':'boost')
      const rider=person()
      bounce(rider,wide,42,0)
      assert.equal(rider.type,wide.kind)
      assert.ok(Math.abs(rider.vy**2/40-5)<1e-8)
    }
    for(const p of [person(),person()]){
      const a=rare[0]
      Object.assign(p,{x:a.x,y:high(a,1),vy:0,best:18000})
      const initial=score(p)
      fly(p,pads,1);fly(p,pads,2)
      assert.deepEqual([p.superOre,p.uranium,score(p)-initial],[1,6,150])
    }
  }
})
test('Nur freie mittlere Tritte vollständiger Gabelungen ohne Stern erhalten ein zusätzliches Uran',()=>{
  for(const seconds of [60,90,120,150,180])for(let seed=0;seed<6;seed++){
    const s={...defaults,seconds,powers:0}
    const party=tower(seed,{...s,assist:2}),pads=tower(seed,s)
    assert.deepEqual(tower(seed,{...s,assist:0}),pads)
    assert.ok(safePath(pads))
    const expected=structuredClone(party)
    let extra
    for(const a of expected){
      if(!a.safeRoute||expected[a.id+1].kind!=='rail')continue
      // The centre row never has ordinary ore in Party. Keep finale drops.
      assert.equal(a.gems,a.finale?3:undefined)
      const last=expected[a.id+3]
      if(!last?.risk||last.kind!=='lift'||last.superOre||a.gems)continue
      a.gems=1
      extra??=pads[a.id]
    }
    assert.deepEqual(pads,expected)
    assert.ok(extra&&oreVisible(extra,s,1))
    for(const p of [person(),person()]){
      Object.assign(p,{x:extra.x,y:extra.y+.15,vy:0,best:Math.ceil(extra.y+1)*100})
      const before=score(p)
      fly(p,pads,1,s);fly(p,pads,2,s)
      assert.equal(score(p)-before,25)
      assert.equal(p.uranium,1)
      assert.equal(p.detourUntil,undefined)
    }
    for(const powers of [1,2]){
      const normal=tower(seed,{...s,powers})
      assert.deepEqual(normal,tower(seed,{...s,powers,assist:2}))
      for(const a of normal)if(a.safeRoute&&normal[a.id+1].kind==='rail')assert.notEqual(a.gems,1)
    }
  }
})
test('Finale Dreiergruppen werden erst in der letzten Viertelminute sichtbar und erreichbar',()=>{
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
  command(p,pads,60+3*HZ-1,defaults,'action')
  assert.equal(p.stock,'jet')
  command(p,pads,60+3*HZ,defaults,'action')
  assert.equal(p.stock,null)
  assert.equal(Math.round(p.vy**2/40),3)
})
test('Jetpack und Portal teilen sich genau drei Sekunden Sperrzeit pro Spieler, Aufnehmen bleibt möglich',()=>{
  const pads=tower(4),p=person(),q=person()
  p.stock=q.stock='jet'
  command(p,pads,60,defaults,'action')
  assert.equal(p.powerReady,240)
  assert.equal(p.usedPower,'jet')
  assert.equal(p.stock,null)
  pads[0].item='portal'
  fly(p,pads,61,defaults)
  assert.equal(p.stock,'portal')
  command(q,pads,61,defaults,'action')
  assert.equal(q.powerReady,241)
  for(let t=61;t<240;t++)command(p,pads,t,defaults,'action')
  assert.equal(p.stock,'portal')
  assert.equal(p.powerReady,240)
  command(p,pads,240,defaults,'action')
  assert.equal(p.warp,240)
  assert.equal(p.usedPower,'portal')
  assert.equal(p.stock,null)
  assert.equal(p.powerReady,420)
})
test('Fehlversuche lösen keine Sperre aus, Kanone und Doppelsprung sind unabhängig',()=>{
  const pads=tower(4),p=person()
  p.stock='portal'
  command(p,[],150,defaults,'action')
  assert.equal(p.stock,'portal')
  assert.equal(p.powerReady,undefined)
  p.stock='jet';p.y=goal(defaults)-5
  command(p,pads,151,defaults,'action')
  assert.equal(p.stock,'jet')
  assert.equal(p.powerReady,undefined)
  p.y=0
  command(p,pads,152,defaults,'action')
  p.vy=1
  assert.equal(command(p,pads,200,defaults,'jump'),'double')
  p.stock='portal'
  bounce(p,pads.find(a=>a.kind==='cannon'),210)
  command(p,pads,220,defaults,'action')
  assert.equal(p.type,'shot')
  assert.equal(p.powerReady,332)
  assert.equal(p.stock,'portal')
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
test('Seitlicher Stoß, Kopfsprung und Stoß von unten markieren beide Rollen auch am Rand',()=>{
  for(const sign of [-1,1])for(const seam of [true,false]){
    const g=race(roster(2),17),[high,low]=g.players
    low.x=seam?(sign===1?W-.1:.1):W/2
    high.x=seam?(sign===1?.1:W-.1):low.x+.2*sign
    Object.assign(low,{vx:5*sign,y:1})
    high.y=1.1
    g.tick=180;contacts(g)
    assert.deepEqual(high.impact,{kind:'side',dir:sign,hit:true})
    assert.deepEqual(low.impact,{kind:'side',dir:-sign,hit:false})
    assert.equal(Math.sign(high.push),sign)
    assert.ok(recentContact(high,188))
    assert.ok(!recentContact(high,189))
    assert.ok(!recentContact({...high,reset:210},180))
    high.y=2;high.vy=-2
    g.tick+=48;contacts(g)
    assert.deepEqual(high.impact,{kind:'head',hit:false})
    assert.deepEqual(low.impact,{kind:'head',hit:true})
    low.vy=9;low.type='double';high.vy=0
    g.tick+=48;contacts(g)
    assert.deepEqual(high.impact,{kind:'lift',dir:sign,hit:true})
    assert.deepEqual(low.impact,{kind:'lift',dir:sign,hit:false})
    assert.equal(high.push,.8*sign)
  }
})
test('Sprungzeichen trennen Tastendruck, Sperrgrund und erfolgreiche Bestätigung',()=>{
  const feedback=springFeedback(),p=Object.assign(person(),{ready:602,vy:-2})
  for(const [status,changes] of [['charge',{}],['land',{doubled:true}],['wait',{ready:1,vy:11}],['blocked',{bad:'rubber',until:800}]]){
    const q={...p,...changes}
    feedback.press(1,0)
    assert.equal(feedback.sample(15,q,600).mark,'press')
    assert.equal(command(q,[],600,defaults,'jump'),status)
    feedback.answer({seq:1,status},25)
    assert.equal(feedback.sample(30,q,600).mark,status)
    assert.equal(feedback.sample(175,q,600).mark,undefined)
    assert.equal(q.jumps,0)
  }
  feedback.press(2,200)
  feedback.answer({seq:1,status:'charge'},210)
  assert.equal(feedback.sample(211,p,602).hold,true)
  assert.equal(feedback.sample(300,p,602).hold,false)
  feedback.press(3,400)
  feedback.answer({seq:3,status:'double'},407)
  assert.ok(feedback.sample(410,p,602).hold)
  assert.equal(command(p,[],602,defaults,'jump'),'double')
  const preview=feedback.sample(420,p,605)
  p.seq=3;p.launch=605
  const confirmed=feedback.sample(450,p,606)
  assert.ok(!confirmed.hold&&confirmed.ringAge>preview.ringAge)
  assert.ok(feedback.sample(670,p,608).ringAge>=14)
  feedback.press(4,700);feedback.reset()
  assert.equal(feedback.sample(710,p,610).mark,undefined)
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
test('Austritt vor dem letzten Tick ist eine Aufgabe, ab dem Abpfiff bleibt der Platz erhalten',()=>{
  for(const ms of [-1,0,1,16]){
    let now=0
    const [host,user]=roster(2),h=new Socket(),u=new Socket(),results=[]
    const room=createGame({host,clock:()=>now,onResult:r=>results.push(r)})
    try{
      room.connect(h,host);room.connect(u,user)
      h.msg({type:'settings',round:0,key:'seconds',value:60})
      h.msg({type:'start',round:0})
      // The timer has not run since the penultimate snapshot.
      now=62980
      h.msg({type:'move',dir:0,round:1,tick:h.state.tick,seq:1})
      now=63000+ms
      room.leave(user)
      assert.equal(h.state.tick,ms<0?3599:3600)
      assert.equal(!!h.state.players[1].dnf,ms<0)
      now=63050
      h.msg({type:'move',dir:1,round:1,tick:h.state.tick,seq:2})
      assert.deepEqual(results.map(r=>r.dnfIds),[ms<0?[user.id]:[]])
    }finally{room.close()}
  }
})
test('Vor dem Party-Austritt steht der Endstand auch bei voller Zuschauer-Warteschlange fest',()=>{
  const [host,user]=roster(2),h=new Socket(),u=new Socket(),results=[],frames=[]
  let now=0
  const room=createGame({host,session:true,clock:()=>now,onResult:r=>results.push(r),
    broadcastView:(data,final)=>{if(final)frames.push(JSON.parse(data).state)}})
  try{
    room.connect(h,host);room.connect(u,user)
    h.msg({type:'start',round:0})
    now=123000
    room.beforeLeave?.()
    assert.equal(room.status().phase,'finished')
    assert.equal(frames[0]?.tick,7200)
    room.leave(user)
    assert.deepEqual(results.map(r=>r.dnfIds),[[]])
  }finally{room.close()}
})
test('100 Party-Abgänge je Seite des Abpfiffs mit Leitungswechsel und blockierter Sendeschlange',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  for(const ms of [-1,1])for(let i=0;i<100;i++){
    const [old,next,guest]=roster(3),host={...old}
    const series=new PartySeries(['hoehenrausch','hoehenrausch'],new Map([['hoehenrausch',true]]),old.id)
    for(const p of [old,next,guest])series.choose(p,0)
    const started=new Set([old.id,next.id,guest.id])
    series.start(started)
    const sockets=[new Socket(),new Socket(),new Socket()]
    let now=0,count=0
    const left=new Set()
    const room=createGame({host,session:true,clock:()=>now,onResult:r=>{
      count++
      assert.equal(series.finish(r,started,left),true)
      assert.deepEqual(r.dnfIds,ms<0?[guest.id]:[])
    }})
    try{
      for(const [k,p] of [old,next,guest].entries())room.connect(sockets[k],p)
      const [h,a,b]=sockets
      h.msg({type:'settings',round:0,key:'seconds',value:60})
      h.msg({type:'start',round:0})
      now=4000
      h.close()
      Object.assign(host,next)
      room.leaderChanged()
      assert.equal(a.state.hostId,next.id)
      const back=new Socket()
      room.connect(back,old)
      assert.ok(back.state.players[0].online)
      back.bufferedAmount=65536+i
      now=62980
      t.mock.timers.tick(50)
      assert.equal(a.state.tick,3598)
      assert.ok(back.state.tick<3598)
      now=63000+ms*(1+i%16)
      // Same order as server.leave, including the independent series exit list.
      room.beforeLeave()
      if(room.status().phase==='running')left.add(guest.id)
      room.leave(guest)
      now=63100
      t.mock.timers.tick(100)
      assert.equal(count,1)
      assert.equal(back.state.phase,'finished')
      assert.equal(back.state.tick,3600)
      assert.deepEqual(back.state.players,a.state.players)
      assert.equal(series.history.length,1)
      assert.equal(series.history[0].awards.some(row=>row.id===guest.id),ms>0)
      assert.equal(b.readyState,3)
    }finally{room.close()}
  }
})
test('Die Rückkehrfrist des alten Hosts läuft ab Verbindungsabbruch und wird bei Rückkehr aufgehoben',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  for(const reconnect of [false,true]){
    const [old,next]=roster(2),host={...old},h=new Socket(),a=new Socket()
    let now=0
    const room=createGame({host,clock:()=>now})
    try{
      room.connect(h,old);room.connect(a,next)
      h.msg({type:'start',round:0})
      now=4000
      h.close()
      now+=5000;t.mock.timers.tick(5000)
      Object.assign(host,next)
      room.leaderChanged()
      assert.equal(a.state.hostId,next.id)
      now+=9999;t.mock.timers.tick(9999)
      assert.ok(!a.state.players[0].dnf)
      const back=new Socket()
      if(reconnect)room.connect(back,old)
      now++;t.mock.timers.tick(1)
      assert.equal(!!a.state.players[0].dnf,!reconnect)
      assert.equal(a.state.players[0].online,reconnect)
      now=123000;t.mock.timers.tick(50)
      if(reconnect){
        back.msg({type:'start',round:1})
        assert.equal(a.state.round,1)
      }
      a.msg({type:'start',round:1,same:true})
      assert.equal(a.state.round,reconnect?2:1)
    }finally{room.close()}
  }
})
test('Zwei Landungen mit Stoß auf derselben Eiskante behalten ihre eigenen Treffer',()=>{
  const g=race(roster(2),decodeCourse('0012345'))
  const a=g.pads.find(a=>a.y===90)
  g.tick=1800
  for(const [i,p] of g.players.entries())Object.assign(p,{
    x:a.x+(i?.5:-.5),y:a.y+(i?.16:.02),vy:-3,vx:i?-2:2,dir:i?-1:1,base:91.5,safe:a.id,safeY:90
  })
  while(g.tick<1803)tick(g)
  assert.equal(a.hit,1803)
  assert.deepEqual(g.players.map(p=>p.bump),[1803,1803])
  assert.deepEqual(g.players.map(p=>p.foot?.tick),[1801,1803])
  assert.ok(g.players.every(p=>p.foot.id===a.id))
  assert.ok(g.players[0].foot.x<0&&g.players[1].foot.x>0)
  while(g.tick<1819)tick(g)
  assert.ok(!g.players[0].foot&&g.players[1].foot)
})
test('Extra und Sturz zählen bis einschließlich Tick 3600, danach ist die Wertung eingefroren',()=>{
  for(const offset of [-1,0,1]){
    const g=race(roster(2),decodeCourse('0012345'),{seconds:60})
    const a=g.pads.find(a=>stable(a)&&a.gems===1),[p,q]=g.players
    g.tick=g.end-2
    Object.assign(p,{x:a.x,y:a.y+.8+(2+offset)/10,vy:-6})
    Object.assign(q,{x:1,y:-4+(2+offset)/10,vy:-6})
    tick(g);tick(g)
    const final=structuredClone(g.players)
    tick(g)
    assert.deepEqual(g.players,final)
    assert.equal(p.gemAt,offset<=0?3600+offset:undefined)
    assert.equal(q.falls,offset<=0?1:0)
    assert.equal(p.uranium,q.falls)
  }
})
test('Jeder gültige Sprungversuch erhält genau eine private Antwort, auch im selben Tick',async t=>{
  const [host,user]=roster(2),h=new Socket(),u=new Socket()
  let now=0
  const room=createGame({host,clock:()=>now})
  t.after(()=>room.close())
  for(const socket of [h,u]){
    socket.replies=[]
    socket.send=raw=>{
      const m=JSON.parse(raw)
      if(m.state)socket.state=m.state
      if(m.type==='jumpResult')socket.replies.push(m)
    }
  }
  room.connect(h,host);room.connect(u,user)
  h.msg({type:'start',round:0})
  const jump=seq=>h.msg({type:'move',dir:0,round:1,tick:h.state.tick,key:'jump',seq})
  now=5300
  await wait(100)
  jump(1)
  now=5420
  jump(2);jump(2);jump(3)
  assert.deepEqual(h.replies.map(m=>[m.round,m.seq,m.tick,m.status]),
    [[1,1,138,'charge'],[1,2,145,'double'],[1,3,145,'land']])
  assert.deepEqual(u.replies,[])
})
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
test('Normale Hilfe unterscheidet Uranlandung, Magnetfund und wiederholte Landung',()=>{
  const g=race(roster(2),21),[p,leader]=g.players
  const a=g.pads.find(a=>a.risk)
  g.tick=600
  leader.best=8000
  updateAssists(g)
  const landOn=(q,t)=>{
    Object.assign(q,{x:a.x,y:a.y+.02,vy:-5})
    const hit=fly(q,g.pads,t,g.settings)
    assert.equal(hit.a,a)
    bounce(q,a,t,hit.gap)
  }
  Object.assign(p,{magnet:900,x:a.x+1.3,y:a.y+.2,vy:1})
  fly(p,g.pads,g.tick,g.settings)
  assert.equal(p.uranium,3)
  assert.equal(p.detourUntil,undefined)
  landOn(p,601)
  assert.equal(p.detourUntil,601+3*HZ)
  assert.equal(activeAid(p,602).rate,1.2)
  assert.equal(updraft(p,{kind:'step',y:24},602),undefined)
  const snapshot=JSON.parse(JSON.stringify(p))
  snapshot.ready=800
  fly(snapshot,[],602,g.settings)
  assert.equal(snapshot.ready,799.8)
  landOn(p,690)
  assert.equal(p.detourUntil,601+3*HZ)
  assert.equal(activeAid(p,p.detourUntil).rate,4/3)
  assert.ok(updraft(p,{kind:'step',y:24},p.detourUntil))
  const miss=person()
  Object.assign(miss,{x:a.x+.9,y:a.y+.02,vy:-5})
  assert.equal(fly(miss,g.pads,601,g.settings).a,a)
  assert.equal(miss.detourUntil,undefined)
})
test('Ohne Power-ups halbiert sich die Felddichte. Nach einem Sturz gilt wieder volle Hilfe',()=>{
  const g=race(roster(2),21,{powers:0}),[p,leader]=g.players
  const a=g.pads.find(a=>a.risk),step=y=>({kind:'step',y})
  g.tick=600;leader.best=8000;updateAssists(g)
  assert.equal(updraft(p,step(6),600),undefined)
  assert.equal(updraft(p,step(12),600).rise,3.4)
  Object.assign(p,{x:a.x,y:a.y+.02,vy:-5})
  const hit=fly(p,g.pads,600,g.settings)
  bounce(p,a,600,hit.gap)
  assert.equal(p.detourUntil,600+6*HZ)
  assert.equal(updraft(p,step(24),601),undefined)
  p.y=-4.1;p.vy=-4
  fly(p,g.pads,700,g.settings)
  assert.equal(p.reset,730)
  assert.equal(p.recoverUntil,730+4*HZ)
  assert.equal(activeAid(p,p.reset).rate,4/3)
  assert.ok(updraft(p,step(30),p.recoverUntil-1))
  assert.equal(updraft(p,step(30),p.recoverUntil),undefined)
  g.tick=g.end-5*HZ;p.recoverUntil=g.end
  updateAssists(g)
  assert.equal(activeAid(p,g.tick).rate,1)
  assert.equal(updraft(p,step(36),g.tick),undefined)
})
test('Nur der getroffene Spieler bekommt Schutz, ein Treffer allein aktiviert keine Hilfe',()=>{
  for(const kind of ['side','head','lift']){
    const g=race(roster(2),92,{powers:0}),[attacker,victim]=g.players
    g.tick=600
    attacker.detourUntil=victim.detourUntil=800
    if(kind==='side'){attacker.vx=4;victim.x+=.45}
    if(kind==='head'){attacker.y=1;attacker.vy=-5}
    if(kind==='lift'){victim.y=1;victim.vy=0;attacker.vy=6;attacker.type='double'}
    contacts(g)
    assert.equal(victim.impact.kind,kind)
    assert.equal(victim.recoverUntil,600+4*HZ)
    assert.equal(attacker.recoverUntil,undefined)
    updateAssists(g)
    assert.equal(activeAid(victim,601).rate,1)
    attacker.best=3000
    updateAssists(g)
    assert.equal(activeAid(victim,601).rate,4/3)
    assert.equal(updraft(victim,{kind:'step',y:6},601).rise,3.4)
  }
})
test('Party und Aus ignorieren die Anpassungen mit und ohne Power-ups',()=>{
  for(const assist of [0,2])for(const powers of [0,1,2]){
    const g=race(roster(2),42,{assist,powers}),[p,leader]=g.players
    g.tick=600;leader.best=8000;updateAssists(g)
    assert.equal(p.sparseWind,undefined)
    const a=g.pads.find(a=>a.risk)
    Object.assign(p,{x:a.x,y:a.y+.02,vy:-5})
    const hit=fly(p,g.pads,600,g.settings)
    bounce(p,a,600,hit.gap)
    assert.equal(p.detourUntil,undefined)
    assert.equal(activeAid(p,601).rate,assist?1.6:1)
    assert.equal(updraft(p,{kind:'step',y:27},601)?.rise,assist?3.8:undefined)
    p.y=-4.1;p.vy=-4
    fly(p,g.pads,630,g.settings)
    assert.equal(p.recoverUntil,undefined)
    assert.equal(p.reset,630+(assist?18:48))
  }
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

import {timePoints,breakdown,placement,crownGap} from '../app/public/hoehenrausch/rules.js'

test('Standardrennen vergeben 125 Punkte pro Restsekunde nur beim Andocken, mit 2–12 Plätzen',()=>{
  for(let n=2;n<=12;n++)for(const seconds of [60,90,120,150,180]){
    const g=race(roster(n),22,{seconds})
    assert.equal(timePoints(g.settings,g.end-60),seconds>=120?125:0)
    if(seconds<120)continue
    g.tick=g.end-242
    const a=g.players[0],b=g.players[1]
    Object.assign(a,{x:W/2,y:goal(g.settings)-.05,vy:9,uranium:4})
    Object.assign(b,{x:W/2+HATCH+.01,y:a.y,vy:9})
    tick(g)
    assert.equal(a.timeBonus,502)
    assert.equal(score(a),seconds*30+100+502)
    assert.equal(b.finish,null)
    assert.equal(b.timeBonus,undefined)
    finish(g)
    assert.equal(a.timeBonus,502)
    assert.equal(timePoints(g.settings,g.end),0)
    assert.equal(timePoints(g.settings,g.end-1),2)
    assert.deepEqual(result(g.players).places[0],[a.id])
  }
})
test('Die kleine Krone zeigt nur den Punkterückstand außerhalb der Kamera',()=>{
  const [me,lead]=roster(2).map(jumper)
  Object.assign(me,{cam:80,y:84,best:9000,uranium:4})
  Object.assign(lead,{y:94,best:10000,uranium:2})
  const gap=()=>crownGap(me,lead,defaults)
  assert.equal(gap(),50)
  for(const y of [93,84,78]){lead.y=y;assert.equal(gap(),0)}
  lead.y=77.9
  assert.equal(gap(),50)
  lead.uranium=0
  assert.equal(gap(),0)
  Object.assign(lead,{y:90,finish:6960,timeBonus:500})
  assert.equal(gap(),500)
  assert.equal(crownGap(me,me,defaults),0)
  assert.equal(crownGap(me,undefined,defaults),0)
  lead.dnf=true
  assert.equal(gap(),0)
  lead.dnf=false
  me.finish=7000
  assert.equal(gap(),0)
})

test('Zeit im Tank zählt nur den bestätigten Einstieg bis zum geplanten Ende',()=>{
  for(const seconds of [120,150,180])for(const timeRate of [0,100,125]){
    const g=race(roster(2),22,{seconds,timeRate}),[a,b]=g.players
    g.tick=g.end-242
    for(const p of [a,b])Object.assign(p,{y:goal(g.settings)-.05,x:W/2,vy:9,uranium:4})
    tick(g)
    const bonus=Math.round(241*timeRate/HZ)
    assert.equal(a.finish,g.end-241)
    assert.equal(a.timeBonus,bonus)
    finish(g)
    assert.equal(g.tick,a.finish+DOCK)
    const height=seconds*30
    assert.deepEqual(breakdown(a),{height,cargo:100,time:bonus,total:height+100+bonus})
    assert.equal(ranked([a,b])[1].rank,1)
  }
  for(const settings of [{seconds:120,timeRate:0},{seconds:90,timeRate:125},{seconds:120,timeRate:1}]){
    assert.equal(timePoints(settings,1),0)
  }
  const g=race(roster(2),22,{seconds:120,timeRate:125})
  g.tick=g.end-100
  assert.ok(finish(g).every(p=>p.finish==null&&breakdown(p).time===0))
  assert.equal(timePoints(g.settings,g.end+1),0)
  assert.equal(timePoints(g.settings,null),0)
})
test('Zeitpunkte beeinflussen Rang, Aufholprüfung und Ergebnis gemeinsam',()=>{
  const g=race(roster(2),11,{seconds:120,timeRate:125}),[a,b]=g.players
  g.tick=g.end-601
  Object.assign(a,{y:goal(g.settings)-.05,x:W/2,vy:9})
  Object.assign(b,{best:goal(g.settings)*100-1500,uranium:20})
  tick(g)
  tick(g)
  assert.equal(b.assist,1)
  assert.equal(score(a)-score(b),900)
  assert.equal(ranked(g.players)[0].id,a.id)
  assert.deepEqual(result(g.players).places,[[a.id],[b.id]])
  finish(g)
  assert.equal(a.timeBonus,1250)
  assert.equal(b.finish,null)
  assert.equal(b.timeBonus,undefined)
})
test('Wertung erklärt den unmittelbar besseren Rang, Gleichstand und Rückzug',()=>{
  const [a,b,c,d,e]=roster(5).map(p=>({...p,best:20000,uranium:20}))
  b.best=19500;b.uranium=23
  e.dnf=true;e.best=30000
  const compare=(id,list=[a,b,c,d,e])=>placement(ranked(list),id)
  assert.equal(compare(b.id).diff,25)
  assert.equal(compare(a.id).diff,-25)
  assert.equal(compare(c.id).shared,true)
  assert.equal(compare(d.id).rival.id,b.id)
  assert.equal(compare(e.id).reason,'dnf')
  assert.equal(compare('spectator'),null)
  assert.equal(compare(a.id,[a,e]).reason,'solo')
  assert.equal(compare(a.id,[a,c,d]).reason,'tie')
  b.best=a.best-1;b.uranium=20
  assert.equal(compare(b.id).me.rank,4)
  assert.equal(compare(b.id).reason,'height')
  b.best=a.best;b.finish=1000
  assert.equal(compare(a.id).reason,'finish')
  a.finish=1001
  assert.equal(compare(a.id).reason,'finish')
  assert.equal(compare(c.id).rival.id,a.id)
  a.finish=b.finish
  assert.equal(compare(a.id).shared,true)
})
test('Nur ein lokaler Teststart darf die feste Rate ändern und unterdrückt den Ergebnisexport',async t=>{
  const [host,user]=roster(2)
  const setting=(value,key='timeRate')=>({type:'settings',round:0,key,value})
  let now=0
  const results=[]
  function open(flags,session=false){
    const args=process.argv
    try{
      process.argv=[...args.slice(0,2),...flags]
      const room=createGame({host,session,clock:()=>now,onResult:r=>results.push(r)})
      t.after(()=>room.close())
      const h=new Socket(),u=new Socket()
      room.connect(h,host);room.connect(u,user)
      return [h,u]
    }finally{process.argv=args}
  }
  const flags=['--test','--pogo-time-trial']
  for(const [h] of [open([]),open(flags.slice(1)),open(['--test']),open(flags,true),open([...flags,'--handheld'])]){
    h.msg(setting(0))
    assert.ok(!Object.hasOwn(h.state.settings,'timeRate'))
    assert.equal(timePoints(h.state.settings,7140),125)
  }
  const [h,u]=open(flags)
  u.msg(setting(100))
  h.msg(setting(999))
  assert.equal(h.state.settings.timeRate,0)
  h.msg(setting(125))
  assert.equal(u.state.settings.timeRate,125)
  h.msg(setting(90,'seconds'))
  h.msg(setting(100))
  assert.equal(h.state.settings.timeRate,0)
  h.msg(setting(120,'seconds'))
  h.msg(setting(100))
  h.msg({type:'start',round:0})
  h.msg({...setting(125),round:1})
  now=124000
  await wait(180)
  assert.equal(h.state.phase,'finished')
  assert.equal(u.state.settings.timeRate,100)
  assert.deepEqual(results,[])
})
