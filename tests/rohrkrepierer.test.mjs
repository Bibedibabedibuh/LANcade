import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {match,tick,input,result,act,resolve} from '../app/games/rohrkrepierer/engine.mjs'
import {build,foamTick,crater,settle} from '../app/games/rohrkrepierer/terrain.mjs'
import {createGame} from '../app/games/rohrkrepierer/index.mjs'
import {camera} from '../app/public/rohrkrepierer/camera.js'
import {backdrop} from '../app/public/rohrkrepierer/paint.js'
import {W,H,bed,ranked,ground,surface,drops,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD,weapons,inventory} from '../app/public/rohrkrepierer/rules.js'
import {PartySeries} from '../app/series.mjs'
import {honors} from '../app/presentation.mjs'

const seats=n=>Array.from({length:n},(_,i)=>({id:'person'+i,name:'Test '+i,online:true}))
const start=(n=3)=>{
  const g=match(seats(n))
  g.tick=1
  g.columns=g.columns.map(()=>[300])
  for(const p of g.players)p.y=300
  return g
}
for(let n=2;n<=12;n++)test(n+' Plätze · komplette Runde mit Bots',()=>{
  const roster=seats(n).map((u,i)=>i?{...u,bot:i%3}:u)
  const g=match(roster,{map:n%3,duration:180},n)
  while(!g.done)tick(g)
  assert.equal(g.tick,10800)
  assert.deepEqual(result(g.players).participants,['person0'])
  assert.ok(g.rev>0)
  assert.ok(g.players.slice(1).every(p=>p.shots>0))
  for(const p of g.players){
    assert.ok(p.x>0&&p.x<W&&p.y<=H&&p.energy>=0&&p.energy<=100)
    assert.equal(p.score,p.kills*3+p.assists-p.self)
  }
  g.columns.forEach((a,i)=>{
    assert.ok(a.length%2&&a.at(-1)<=bed(i,g.map))
    assert.ok(a.every((v,k)=>k===0||v>a[k-1]))
  })
})
test('Eingaben aller Menschen, Stale Messages und Tickgrenzen',()=>{
  const g=start(12)
  for(const p of g.players){
    const m={tick:1,seq:1,weapon:0,angle:52,dir:1,power:60,action:'down'}
    input(g,p,m);input(g,p,{...m,action:'up'})
    assert.equal(p.since,1)
    input(g,p,{...m,seq:2,action:'up',tick:-99})
    assert.equal(p.shots,0)
    input(g,p,{...m,seq:2,action:'up'})
    assert.equal(p.shots,1)
  }
  assert.equal(g.shots.length,12)
  const p=g.players[0]
  act(g,p,'down');act(g,p,'up')
  assert.equal(p.shots,1)
  for(let i=0;i<32;i++)tick(g)
  assert.equal(p.dir,0)
})
test('Zwei gleichzeitige Kontakte zerstören die Landefläche. Der Schuss im Fall bleibt aktiv.',()=>{
  function step(reverse){
    const g=start(4),[a,b,c,d]=g.players
    Object.assign(c,{x:480,y:298,vy:130,air:true})
    Object.assign(d,{x:670,y:208,vy:80,air:true})
    act(g,d,'down');act(g,d,'up')
    const shots=[a,b].map((p,i)=>({x:470+20*i,y:299,vx:0,vy:130,owner:p.slot,w:0,id:20+i,origin:p.x,born:1}))
    c.safe=5
    g.shots.push(...(reverse?shots.reverse():shots))
    tick(g)
    assert.equal(g.events.filter(e=>e.type==='impact').length,2)
    assert.ok(c.air&&surface(g,c.x)>303)
    assert.ok(g.shots.some(s=>s.owner===d.slot))
    return g.columns
  }
  assert.deepEqual(step(true),step(false))
})
test('Stollen, Einsturz, Verankerung, Aushärten, Verdämmen und Zerfall',()=>{
  const g=start()
  crater(g,{x:360,y:345,owner:0},20)
  assert.equal(ground(g.columns,[],360,345,1),false)
  assert.ok(ground(g.columns,[],360,301,1))
  for(g.tick=1;g.tick<40;g.tick++)settle(g)
  assert.equal(g.columns[180].length,1)
  build(g,{x:250,y:300,vx:20,owner:0})
  assert.equal(g.foam.length,1)
  assert.equal(ground(g.columns,g.foam,300,285,g.tick),false)
  g.tick+=12;foamTick(g)
  assert.ok(ground(g.columns,g.foam,300,285,g.tick))
  g.tick+=720;foamTick(g)
  assert.equal(g.foam.length,0)
  g.players[0].x=273
  build(g,{x:250,y:300,vx:20,owner:0})
  g.tick+=12;foamTick(g)
  assert.equal(g.foam.length,0)
})
test('Schild, Schaden nach Tod, Vorlage, Selbstunfall, Wiedereinstieg',()=>{
  const g=start(),[a,b,c]=g.players
  const hit=o=>resolve(g,[{x:c.x,y:c.y,owner:o.slot,target:c.slot,w:0,id:g.tick,origin:o.x}])
  act(g,c,'shield');hit(a)
  assert.equal(c.hp,100)
  hit(a);hit(b)
  assert.equal(c.hp,15)
  a.dead=90;hit(a)
  assert.equal(a.score,3);assert.equal(b.score,1)
  for(let i=0;i<120;i++)tick(g)
  assert.equal(c.hp,100);assert.ok(c.safe>g.tick)
  g.tick=c.safe; c.hp=10;hit(c)
  assert.equal(c.score,-1)
})
test('Geteilte Plätze, Bots, Lobby-IDs, DNF und Prio',()=>{
  const g=start(5),[a,b,c,d,e]=g.players
  a.score=b.score=6;c.score=3;d.score=8;d.bot=1;e.dnf=true
  assert.deepEqual(ranked(g.players).map(p=>p.rank),[1,2,2,4,null])
  const s=new PartySeries(['rohrkrepierer','galopp'],new Set(['rohrkrepierer','galopp']),a.id)
  for(const p of [a,b,c,e])s.choose(p,p===a?0:1)
  s.start(new Set(s.players.keys()))
  assert.ok(s.finish(result(g.players)))
  assert.deepEqual([...s.players.values()].map(p=>p.points),[6,3,0,0])
  assert.equal(s.finish(result(g.players)),false)
  assert.equal(honors([a,b],[['score','Test','Ziel']]).length,0)
})
class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
  issue(m){this.emit('message',JSON.stringify(m))}
  close(){this.readyState=3;this.emit('close')}
}
test('Raum mit zwölf Verbindungen, Zuschauer, Neuverbindung und nur ein Ergebnis',()=>{
  let now=0,count=0,view
  const users=seats(12),sockets=users.map(()=>new Peer())
  const room=createGame({host:users[0],clock:()=>now,onResult:()=>count++,broadcastView:data=>view=JSON.parse(data).state})
  try{
    users.forEach((u,i)=>room.connect(sockets[i],u))
    sockets[1].issue({type:'start',round:0})
    assert.equal(room.status().phase,'lobby')
    sockets[0].issue({type:'start',round:0})
    const viewer=new Peer()
    room.watch(viewer,{id:'spectator'})
    assert.equal(view.players.length,12)
    assert.equal(viewer.listenerCount('message'),0)
    const control={type:'input',round:1,tick:0,seq:1,angle:46,adjust:true,power:12,dir:0,weapon:0,action:'down'}
    now=3000
    sockets[0].issue(control)
    sockets[0].issue({...control,seq:2,action:'up'})
    sockets[1].close()
    now+=5200;sockets[0].issue({...control,tick:312,seq:3})
    const replacement=new Peer()
    room.connect(replacement,users[1])
    assert.equal(replacement.state.players[1].id,users[1].id)
    assert.equal(replacement.state.players[1].online,true)
    assert.deepEqual(replacement.state.columns,view.columns)
    assert.ok(replacement.state.rev>0)
    assert.deepEqual(replacement.state.packs,view.packs)
    assert.equal(room.status().count,12)
    now=185000;sockets[0].issue(control);sockets[0].issue(control)
    assert.equal(count,1)
    assert.equal(room.status().phase,'finished')
  }finally{room.close()}
})


test('Kartenbreite, langsame Fahrt, Aufladung und Korrekturschuss',()=>{
  const g=start(12),p=g.players[0]
  assert.equal(g.players[2].x-p.x,200)
  const x=p.x
  act(g,p,'down')
  for(let i=0;i<48;i++){p.dir=1;p.last=g.tick;tick(g)}
  assert.ok(p.x-x>10&&p.x-x<g.L*.7)
  act(g,p,'up')
  assert.equal(p.power,50)
  assert.equal(p.cd[0]-g.tick,156)
  while(g.tick<p.cd[0])tick(g)
  act(g,p,'down');act(g,p,'up')
  assert.equal(g.shots.at(-1).power,50)
})
test('Überfahren sammelt auch bei belegtem Platz 5, Fahrt ist zehn Prozent langsamer',()=>{
  const g=start(2),p=g.players[0]
  g.dropAt=Infinity
  for(const [i,w] of [NAPALM,STRIKE,BOUNCE].entries()){
    g.packs.push({id:i,x:p.x+65+50*i,y:290,air:false,end:600,w})
  }
  for(let i=0;i<240;i++){p.dir=1;p.last=g.tick;tick(g)}
  assert.ok(Math.abs(p.vx-.78*.9*g.L)<1e-8)
  assert.equal(g.packs.length,0)
  assert.equal(p.special,NAPALM)
  assert.deepEqual(p.reserve,[STRIKE,BOUNCE])
  p.dir=0
  for(const w of [NAPALM,STRIKE,BOUNCE]){
    assert.equal(p.special,w)
    p.weapon=w
    act(g,p,'down');act(g,p,'up')
    assert.equal(g.shots.at(-1).w,w)
    for(let i=0;i<54;i++)tick(g)
  }
  assert.equal(p.special,null)
  assert.deepEqual(p.reserve,[])
})
test('Kamera behält den Zoom, fasst aktive Panzer ein und verschiebt den Himmel langsamer',()=>{
  const g=start(4),p=g.players[0]
  const c={clearRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},fillRect(){},strokeRect(){},arc(){},stroke(){}}
  const cam=camera({width:600,height:90,getContext:()=>c})
  const draw=()=>{cam.update(g,p,null,g.tick,1/60,false);return {...cam.view}}
  const initial=draw()
  cam.zoom(-120)
  const near=draw()
  assert.ok(near.w<initial.w)
  cam.tanks()
  const all=draw()
  for(const q of g.players)assert.ok(q.x>=all.x&&q.x<=all.x+all.w)
  g.players[1].dead=180
  g.players[2].dnf=true
  assert.ok(draw().w<all.w)
  g.players[3].x=p.x+50;g.players[3].y=630
  const high=draw()
  assert.ok(high.y<p.y-70&&high.y+high.h>630)
  cam.tanks()
  assert.equal(draw().w,near.w)
  cam.zoom(240)
  assert.ok(draw().w>initial.w)
  cam.home()
  assert.equal(draw().w,initial.w)
  cam.pan(0)
  const left=draw()
  cam.pan(W)
  const right=draw(),a=backdrop(left,false),b=backdrop(right,false)
  assert.ok(b.x<a.x&&a.x-b.x<(right.x-left.x)*W/left.w)
  assert.ok(a.x<=0&&b.x+b.w>=W-1e-6&&b.y<=0&&b.y+b.h>=H)
  assert.deepEqual(backdrop(left,true),backdrop(right,true))
})
test('Abwürfe, Landung, Platz 5, Verbrauch und gesperrte Waffenwahl',()=>{
  const g=start(2),p=g.players[0]
  while(g.tick<60)tick(g)
  assert.equal(g.packs.length,2)
  const pack=g.packs[0]
  assert.ok(pack.air&&drops.includes(pack.w))
  const command={tick:g.tick,seq:1,angle:52,dir:0,weapon:pack.w,power:60,action:'down'}
  input(g,p,command)
  assert.equal(p.weapon,0)
  while(g.tick<460)tick(g)
  assert.equal(pack.air,false)
  p.x=pack.x;tick(g)
  assert.equal(p.special,pack.w)
  assert.ok(!g.packs.includes(pack))
  input(g,p,{...command,tick:g.tick,seq:2})
  input(g,p,{...command,tick:g.tick,seq:3,action:'up'})
  assert.equal(g.shots[0].w,pack.w)
  assert.equal(p.special,null)
  assert.equal(p.weapon,0)
  input(g,p,{...command,tick:g.tick,seq:4})
  assert.equal(p.weapon,0)
})
test('Kistentreffer vor dem Einsammeln, Luft- und Bodenexplosion',()=>{
  for(const air of [true,false]){
    const g=start(2),[a,b]=g.players,y=air?120:290
    g.packs.push({x:b.x,y,w:7,end:600,air})
    g.shots.push({x:b.x,y,vx:0,vy:50,id:1,born:1,owner:a.slot,w:0})
    tick(g)
    assert.equal(g.events.filter(e=>e.type==='impact'&&e.w===8).length,1)
    assert.equal(g.packs.length,0)
    assert.equal(b.special,null)
    assert.equal(b.hp,air?100:38)
    assert.equal(g.rev>0,!air)
  }
})
test('Hangroller, Kaskade, Suchfunke und Kesselknall',()=>{
  for(const w of [4,5,6,7]){
    const g=start(2)
    g.shots.push({x:1700,y:w===6?250:299,vx:0,vy:120,id:1,born:1,owner:0,w})
    tick(g)
    if(w===4){
      assert.ok(g.shots[0].rolling)
      for(let j=0;j<105;j++)tick(g)
      assert.ok(g.events.some(e=>e.type==='impact'&&e.w===4))
    }
    if(w===5)assert.equal(g.shots.filter(b=>b.split).length,5)
    if(w===6)assert.ok(g.shots[0].vx>1)
    if(w===7)assert.ok(g.columns[850][0]>360)
  }
})

function impactScene(w,x=1200){
  const g=start(2)
  g.dropAt=Infinity
  g.wind=0
  g.shots.push({x,y:299,vx:0,vy:130,id:++g.serial,born:1,owner:0,w,angle:50,power:60,origin:g.players[0].x})
  tick(g)
  return g
}
function advance(g,n){for(let i=0;i<n;i++)tick(g)}

test('Alle elf Paketinhalte können genau einmal benutzt werden',()=>{
  assert.deepEqual([...new Set(drops)],[4,5,6,7,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD])
  assert.equal(drops.filter(w=>w===NUKE).length,1)
  for(const w of new Set(drops)){
    const g=start(2),p=g.players[0]
    g.packs.push({x:p.x,y:290,w,end:600,air:false})
    tick(g)
    const cmd={weapon:w,angle:55,dir:0,tick:g.tick,power:60}
    input(g,p,{...cmd,seq:1,action:'down'})
    input(g,p,{...cmd,seq:2,action:'up'})
    assert.equal(p.special,null)
    assert.equal(p.weapon,0)
    assert.equal(g.shots[0].w,w)
    assert.ok(Number.isFinite(g.shots[0].vx)&&Number.isFinite(p.cd[w]))
    advance(g,60)
    input(g,p,{...cmd,tick:g.tick,seq:3,action:'down'})
    assert.equal(p.since,null)
  }
})

test('Napalm folgt dem Boden, respektiert Schild und Bodenabstand und erlischt',()=>{
  const g=impactScene(NAPALM),p=g.players[1]
  p.x=1250
  const rev=g.rev
  advance(g,30)
  assert.equal(p.hp,92)
  Object.assign(p,{air:true,y:250})
  advance(g,30)
  assert.equal(p.hp,92)
  act(g,p,'shield')
  advance(g,60)
  assert.ok(p.absorb<50&&p.hp===92)
  advance(g,120)
  assert.equal(g.zones.length,0)
  assert.equal(g.rev,rev)
  const hp=p.hp
  advance(g,60)
  assert.equal(p.hp,hp)
})

test('Kein Panzersprung, freie Waffenwahl mit Duplikaten und gesperrtem Fremdbestand',()=>{
  const g=start(2),p=g.players[0]
  p.special=SHEEP;p.reserve=[STRIKE,BANANA,STRIKE]
  let seq=0
  const send=(weapon,action)=>input(g,p,{seq:++seq,tick:g.tick,weapon,angle:52,dir:0,power:60,action})
  send(0,'jump');tick(g)
  assert.ok(!p.air&&p.energy===100&&p.y===300)
  send(NUKE,'down')
  assert.equal(p.since,null)
  send(SHEEP);send(BANANA);send(STRIKE,'down');send(STRIKE,'up')
  assert.equal(g.shots[0].w,STRIKE)
  assert.equal(p.weapon,STRIKE)
  assert.deepEqual(inventory(p),[SHEEP,BANANA,STRIKE])
  send(BANANA,'down');send(BANANA,'up')
  assert.deepEqual(inventory(p),[SHEEP,BANANA,STRIKE])
  advance(g,54)
  send(BANANA,'down');send(BANANA,'up')
  assert.deepEqual(inventory(p),[SHEEP,STRIKE])
  send(BANANA,'down')
  assert.equal(p.since,null)
})

test('Sprengschaf hüpft, trifft einen Panzer oder endet mit dem Zeitzünder',()=>{
  const g=impactScene(SHEEP)
  assert.equal(g.shots[0].fuse,g.tick+300)
  advance(g,35)
  assert.ok(g.shots[0].y<270&&g.shots[0].x>1250)
  advance(g,264)
  assert.equal(g.shots.length,1)
  tick(g)
  assert.equal(g.shots.length,0)
  assert.ok(g.events.some(e=>e.type==='impact'&&e.w===SHEEP))
  const contact=impactScene(SHEEP,1800)
  assert.equal(contact.players[1].hp,28)
})

test('Bananenbombe springt und zerlegt sich einmal in fünf Mini-Bananen',()=>{
  const g=impactScene(BANANA)
  assert.equal(g.shots[0].bounces,1)
  advance(g,42)
  assert.equal(g.shots.length,5)
  assert.ok(g.shots.every(b=>b.split&&b.owner===0))
  const impacts=new Set()
  for(let i=0;i<270;i++){
    tick(g)
    for(const e of g.events)if(e.type==='impact'&&e.w===BANANA)impacts.add(e.id)
  }
  assert.equal(impacts.size,6)
  assert.equal(g.shots.length,0)
})

test('Fünfertrupp läuft geschlossen zum nächsten Gegner und nutzt reguläre Schilde',()=>{
  for(const shield of [true,false]){
    const g=impactScene(SQUAD,850),[a,p]=g.players
    const s=g.squads[0]
    assert.equal(s.units.length,5)
    advance(g,40)
    assert.ok(s.units.every(u=>u.x>880))
    assert.equal(s.target,1)
    assert.equal(p.hp,100)
    if(shield){p.x=1010;act(g,p,'shield')}
    advance(g,720)
    assert.equal(g.squads.length,0)
    assert.equal(a.hp,100)
    assert.equal(p.hp,shield?75:25)
  }
})

test('Bodentruppen wechseln nach dem Abschuss das Ziel und verschwinden ohne Gegner',()=>{
  const g=impactScene(SQUAD,1150),[a,b]=g.players
  const c={...b,slot:2,id:'troopTarget',x:1200,hp:5,damage:new Map()}
  g.players.push(c)
  advance(g,40)
  assert.equal(a.score,3)
  assert.equal(g.squads[0].target,1)
  c.dnf=b.dnf=true
  advance(g,1080)
  assert.equal(g.squads.length,0)
})

test('Atomwarnung bleibt bis zur Detonation, Schild und Urheber zählen',()=>{
  for(const shield of [true,false]){
    const g=impactScene(NUKE),[a,p]=g.players
    p.x=1200
    advance(g,107)
    assert.equal(g.rev,0)
    assert.equal(p.hp,100)
    if(shield)act(g,p,'shield')
    a.dead=g.tick+30
    tick(g)
    assert.equal(g.zones.length,0)
    assert.ok(g.rev>0)
    // Blast centre is at ground level, just below the hull's full-damage radius.
    assert.equal(p.hp,shield?41:0)
    assert.equal(a.score,shield?0:3)
  }
})

test('Zwei Sprünge bis zum dritten Bodenkontakt, Direkttreffer sofort',()=>{
  const g=impactScene(BOUNCE)
  assert.equal(g.shots[0].bounces,1)
  advance(g,42)
  assert.equal(g.shots[0].bounces,2)
  assert.equal(g.rev,0)
  advance(g,42)
  assert.equal(g.shots.length,0)
  assert.ok(g.rev>0)
  const hit=impactScene(BOUNCE,1800)
  assert.equal(hit.shots.length,0)
  assert.equal(hit.players[1].hp,100-weapons[BOUNCE].damage)
})

test('Luftangriff markiert einmal und wirft exakt fünf Bomben ab',()=>{
  const g=impactScene(STRIKE)
  advance(g,59)
  assert.equal(g.rev,0)
  assert.equal(g.shots.length,0)
  advance(g,49)
  assert.equal(g.zones.length,0)
  assert.equal(g.shots.length,5)
  assert.ok(g.shots.every(b=>b.bomb&&b.owner===0))
  assert.deepEqual(g.shots.toSorted((a,b)=>a.born-b.born).map(b=>b.x),[1112,1156,1200,1244,1288])
  advance(g,160)
  assert.equal(g.shots.length,0)
  assert.equal(g.zones.length,0)
  assert.ok(g.rev>0)
})
