import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {match,tick,input,result,act,resolve} from '../app/games/rohrkrepierer/engine.mjs'
import {build,foamTick,crater,settle} from '../app/games/rohrkrepierer/terrain.mjs'
import {createGame} from '../app/games/rohrkrepierer/index.mjs'
import {rotation,teamPlan} from '../app/games/rohrkrepierer/lineup.mjs'
import {camera} from '../app/public/rohrkrepierer/camera.js'
import {backdrop} from '../app/public/rohrkrepierer/paint.js'
import {W,H,bed,ranked,ground,surface,drops,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD,weapons,inventory} from '../app/public/rohrkrepierer/rules.js'
import {PartySeries} from '../app/series.mjs'
import {HZ,TELEPORT,tiers,rarity,pickDrop,remoteShot,lead,LIVES,TEAMS,ROULETTE,charge,chargePreview} from '../app/public/rohrkrepierer/rules.js'
import {honors} from '../app/presentation.mjs'
import {roundAwards} from '../app/games/rohrkrepierer/awards.mjs'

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
  assert.equal(g.end,10800)
  assert.ok(g.tick>=g.end&&g.tick<=g.end+18*HZ)
  assert.equal(g.shots.length,0)
  assert.deepEqual(result(g.players).participants,['person0'])
  assert.ok(g.rev>0)
  assert.ok(g.players.slice(1).every(p=>p.shots>0))
  for(const p of g.players){
    assert.ok(p.x>0&&p.x<W&&p.y<=H)
    assert.ok(!('energy' in p)&&!('regen' in p))
    assert.equal(p.score,p.kills*3+p.assists-p.self+p.bonus)
    assert.equal(p.bonus%2,0)
  }
  g.columns.forEach((a,i)=>{
    assert.ok(a.length%2&&a.at(-1)<=bed(i,g.map))
    assert.ok(a.every((v,k)=>k===0||v>a[k-1]))
  })
})
test('Vor dem Start bleibt der Zielwinkel erhalten, Bewegung und Schuss warten auf Tick 0',()=>{
  const g=match(seats(2)),p=g.players[0],{x,y}=p
  const m={tick:g.tick,seq:1,weapon:0,angle:137,dir:1,power:68,action:'down'}
  input(g,p,m)
  assert.equal(p.angle,137)
  assert.equal(p.since,null)
  while(g.tick< -1)tick(g)
  input(g,p,{...m,tick:-1,seq:2,angle:33,action:'up'})
  assert.deepEqual([p.x,p.y,p.angle,p.shots],[x,y,33,0])
  tick(g)
  assert.equal(p.angle,33)
  input(g,p,{...m,tick:0,seq:3})
  tick(g)
  assert.equal(p.angle,35.5)
  assert.equal(p.since,0)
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
  assert.equal(p.shots,2)
  assert.equal(g.shots.length,13)
  for(let i=0;i<32;i++)tick(g)
  assert.equal(p.dir,0)
})

test('Letzte Goldkiste, Abwurfstopp, Auswertung nach dem letzten Treffer',()=>{
  const g=start(2),[p,q]=g.players
  g.wind=0;g.tick=g.end-30*HZ-1;g.dropAt=g.contestAt=Infinity
  tick(g)
  assert.equal(g.packs.length,1);assert.equal(rarity(g.packs[0].w),2)
  g.packs=[];g.tick=g.end-10*HZ-1;g.dropAt=0
  tick(g);assert.equal(g.packs.length,0)
  g.tick=g.end-1;q.hp=3
  g.shots.push({x:q.x,y:q.y-120,vx:0,vy:130,id:1,owner:0,w:0,born:g.tick,origin:p.x})
  tick(g)
  assert.ok(g.last&&!g.done)
  act(g,p,'down');act(g,p,'up');assert.equal(p.shots,0)
  advance(g,400)
  assert.ok(g.done);assert.equal(p.score,3);assert.equal(q.hp,0)
})
test('Nachspielzeit lässt die Atomwarnung auslaufen und begrenzt Bodentruppen',()=>{
  const g=impactScene(NUKE)
  g.end=g.tick+1;tick(g);assert.ok(g.last)
  advance(g,179);assert.ok(g.rev>0)
  const h=impactScene(SQUAD)
  h.players[1].safe=999;h.end=h.tick+1
  advance(h,241)
  assert.ok(h.done)
})
test('Sudden Death nur bei geteiltem ersten Platz, nur Standardkanonen und maximal 30 Sekunden',()=>{
  const g=start(),[a,b,c]=g.players
  a.score=b.score=6;g.tiebreak=1;g.end=2
  tick(g)
  assert.ok(g.sudden&&c.out&&c.dead)
  assert.equal(a.hp,40);assert.equal(b.hp,40);assert.deepEqual(inventory(a),[])
  act(g,a,'shield');assert.equal(a.shield,0)
  advance(g,65)
  input(g,a,{weapon:2,tick:g.tick,seq:1,dir:0,power:60,angle:50,action:'down'})
  assert.equal(a.since,null)
  resolve(g,[{id:++g.serial,owner:0,w:0,target:1,x:b.x,y:b.y}])
  tick(g)
  assert.ok(g.done);assert.deepEqual(result(g.players).places,[[a.id],[b.id],[c.id]])
  assert.equal(a.score,6)
  const h=start(2);h.tiebreak=1;h.end=2;tick(h)
  advance(h,30*HZ)
  assert.ok(h.done);assert.equal(h.tick,1802)
  assert.equal(result(h.players).places[0].length,2)
})
test('Drei Leben, dann Zuschauer und Vorrang für den letzten Panzer',()=>{
  const g=start(2),[a,b]=g.players
  g.mode=LIVES;a.lives=b.lives=3;b.score=15
  for(let i=2;i>=0;i--){
    b.hp=1;b.safe=0
    resolve(g,[{id:++g.serial,owner:0,w:0,target:1,x:b.x,y:b.y}])
    assert.equal(b.lives,i)
    advance(g,120)
  }
  assert.ok(b.out&&g.done);assert.equal(ranked(g.players)[0].id,a.id)
})
test('Team Tantrum schützt Verbündete und übergibt gemeinsame Platzierungen',()=>{
  for(const teams of [2,3,4]){
    const g=match(seats(8),{mode:TEAMS,teams}),[a,b]=g.players,c=g.players[teams]
    g.tick=1
    assert.equal(new Set(g.players.map(p=>p.team)).size,teams)
    assert.equal(a.color,c.color)
    resolve(g,[{id:1,owner:0,w:0,target:c.slot,x:c.x,y:c.y}])
    assert.equal(c.hp,100)
    a.score=3;c.score=3;b.score=5
    const rows=ranked(g.players),places=result(g.players).places
    assert.equal(rows[0].total,6)
    assert.ok(places[0].includes(a.id)&&places[0].includes(c.id)&&places[1].includes(b.id))
  }
})
test('Weapon Roulette gibt allen dieselbe Waffe, Pakete bestimmen die nächste Ziehung',()=>{
  const g=match(seats(4),{mode:ROULETTE}),p=g.players[0]
  g.tick=0;g.dropAt=Infinity
  assert.ok(g.players.every(q=>q.weapon===g.roulette))
  g.packs.push({id:1,x:p.x,y:p.y-10,air:false,end:1000,w:NUKE})
  tick(g)
  assert.equal(g.nextRoll,NUKE)
  advance(g,899)
  assert.ok(g.players.every(q=>q.weapon===NUKE))
  input(g,p,{weapon:1,tick:g.tick,seq:1,dir:0,power:60,angle:50,action:'down'})
  assert.equal(p.since,null)
  act(g,p,'down');act(g,p,'up')
  assert.equal(g.shots[0].w,NUKE)
  assert.deepEqual(inventory(p),[TELEPORT])
})
for(const mode of [LIVES,TEAMS,ROULETTE])test('Komplette Bot-Runde in Variante '+mode,()=>{
  const g=match(seats(8).map((u,i)=>({...u,bot:i%3})),{mode,teams:3,tiebreak:1,duration:120})
  while(!g.done&&g.tick<180*HZ)tick(g)
  assert.ok(g.done)
  assert.ok(g.players.every(p=>p.shots>0))
  assert.ok(ranked(g.players).some(p=>p.rank===1))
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

test('Zehn Ehrentitel, maximal fünf in der gemeinsamen Siegerehrung, verteilt ohne Punkte',()=>{
  const g=start(10),p=g.players
  assert.deepEqual(roundAwards(p),[])
  p[0].records.sheep=1;p[1].records.banana=86;p[2].records.close=99
  p[3].records.range=940;p[4].records.blocked=34;p[5].records.loot=2
  p[6].records.attackers.add(0);p[7].self=3;p[8].records.hits=8;p[9].earth=13000
  const first=roundAwards(p),second=roundAwards(p,5)
  assert.equal(first.length,5);assert.equal(second.length,5)
  assert.equal(first[2].result,'1')
  assert.deepEqual([...first,...second].map(a=>a.name),['Sheep Commander','Banana King','Lucky Bastard','Sniper Elite',
    'Iron Wall','Loot Goblin','Public Enemy','Own Worst Enemy','Bullet Magnet','Demolition Expert'])
  assert.ok([...first,...second].every(a=>a.honor&&a.points===0))
  assert.equal(new Set([...first,...second].map(a=>a.id)).size,10)
  p[9].records.sheep=1;p[1].dnf=true
  assert.ok(roundAwards(p).every(a=>!['Sheep Commander','Banana King'].includes(a.name)))
  assert.ok(p.every(u=>u.score===0))
})

test('Rekorde berücksichtigen Trefferquelle, Schild, Bananensalve und Wiedereinstieg',()=>{
  const g=start(3),[a,b,c]=g.players
  const hit=(owner,w,volley)=>resolve(g,[{id:++g.serial,owner:owner.slot,w,volley,x:c.x,y:c.y-10,origin:owner.x,target:c.slot}])
  act(g,c,'shield')
  hit(a,BANANA,50);hit(a,BANANA,50);hit(a,BANANA,50);hit(a,BANANA,60)
  assert.equal(a.records.banana,46)
  assert.equal(c.records.blocked,50)
  assert.equal(c.records.close,78)
  hit(b,SHEEP)
  assert.equal(c.records.hits,4);assert.equal(c.records.attackers.size,2)
  assert.equal(b.records.sheep,1)
  assert.equal(b.records.range,800)
  advance(g,120)
  assert.equal(c.hp,100);assert.equal(c.records.hits,4)
  g.packs.push({id:++g.serial,x:c.x,y:c.y-10,w:4,air:false,end:1000})
  tick(g)
  assert.equal(c.records.loot,1)
})
class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
  issue(m){this.emit('message',JSON.stringify(m))}
  close(){this.readyState=3;this.emit('close')}
}
test('Blitz · Zeitablauf, einmalige Wertung und Revanche mit denselben Regeln',()=>{
  const users=seats(2),host=new Peer(),guest=new Peer(),results=[]
  let now=0
  const room=createGame({host:users[0],clock:()=>now,onResult:r=>results.push(r)})
  try{
    room.connect(host,users[0]);room.connect(guest,users[1])
    const rules={type:'settings',combat:1,turnPreset:2,turnRounds:5}
    guest.issue(rules)
    assert.equal(host.state.settings.combat,0)
    host.issue(rules)
    host.issue({type:'start',round:0})
    now=200000
    for(const peer of [host,guest])peer.issue({type:'input',round:1})
    assert.equal(host.state.phase,'finished')
    assert.equal(room.debugState().turn.number,5)
    assert.equal(results.length,1)
    assert.deepEqual(results[0].places.flat().sort(),users.map(u=>u.id).sort())
    assert.ok(guest.state.report)
    host.issue({type:'start',round:1})
    assert.equal(host.state.round,2)
    assert.equal(host.state.turn.number,1)
    assert.equal(guest.state.settings.turnTime,10)
    assert.equal(results.length,1)
  }finally{room.close()}
})
test('Startplätze · alle Zyklen, neue Reihenfolge und unveränderte Identitäten',()=>{
  let seed=34983
  for(let n=2;n<=12;n++){
    const roster=seats(n),rotate=rotation(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32))
    const seen=new Map(roster.map(p=>[p.id,new Set()]))
    for(let i=0;i<n;i++){
      const positions=rotate(roster)
      const g=match(roster,{mode:i%2?LIVES:ROULETTE},42,positions)
      assert.equal(new Set(positions).size,n)
      g.players.forEach((p,j)=>{
        assert.equal(p.id,roster[j].id)
        assert.equal(p.slot,j)
        assert.equal(p.x,(positions[j]+.5)*W/n)
        seen.get(p.id).add(positions[j])
      })
      roster.reverse()
    }
    for(const set of seen.values())assert.equal(set.size,n)
    roster[0]={id:'replacement',name:roster[0].name}
    assert.equal(new Set(rotate(roster)).size,n)
  }
})
test('Teamvorschau entspricht den tatsächlichen Teams für 2–12 Spieler und alle Teamzahlen',()=>{
  for(let n=2;n<=12;n++)for(const teams of [2,3,4]){
    const roster=seats(n),plan=teamPlan(roster,teams),g=match(roster,{mode:TEAMS,teams})
    assert.deepEqual(g.players.map(({id,team})=>({id,team})),plan.members)
    assert.equal(plan.sizes.reduce((a,b)=>a+b),n)
    assert.equal((n+plan.missing)%Math.min(teams,n),0)
    assert.ok(n+plan.missing<=12)
  }
})
test('Ungleiche Teams · nur Host, keine veraltete Bestätigung oder Auffüllung vor und nach Bereitschaft',()=>{
  const users=seats(5),peers=users.map(()=>new Peer()),[host,guest]=peers
  let launch
  const room=createGame({host:users[0],beforeStart:(_,run)=>launch=run})
  try{
    users.forEach((u,i)=>room.connect(peers[i],u))
    host.issue({type:'settings',mode:TEAMS})
    const accept={type:'acceptTeams',revision:host.state.plan.revision}
    guest.issue(accept)
    host.issue({type:'start',round:0})
    assert.equal(launch,undefined)
    host.issue(accept);host.issue({type:'start',round:0})
    peers[3].close();launch()
    assert.equal(host.state.phase,'lobby')
    assert.deepEqual(host.state.plan.sizes,[2,2])
    room.connect(new Peer(),users[3])
    host.issue(accept)
    host.issue({type:'bot',action:'balance',level:2,revision:accept.revision})
    assert.equal(host.state.players.length,5)
    assert.ok(host.state.plan.blocked)
    host.issue({type:'bot',action:'balance',level:2,revision:host.state.plan.revision})
    assert.equal(host.state.players.at(-1).bot,2)
    assert.deepEqual(host.state.plan.sizes,[3,3])
    assert.equal(host.state.plan.blocked,false)
    host.issue({type:'start',round:0});launch()
    assert.equal(host.state.phase,'running')
  }finally{room.close()}
})
test('100 überlappende Drillinge · erst nach dem letzten Fragment und nur die neue Salve',()=>{
  for(let i=0;i<100;i++){
    const g=start(2),p=g.players[0]
    p.weapon=2
    const fire=()=>{
      act(g,p,'down');act(g,p,'up')
      const b=g.shots.at(-1)
      Object.assign(b,{x:900+i,y:100,vy:1})
      tick(g)
      return b.id
    }
    const old=fire()
    const id=fire()
    assert.equal(g.shots.length,6)
    for(const [k,b] of g.shots.entries())Object.assign(b,{x:1000+120*k,y:k===1||k===5?180:299,vx:0,vy:150})
    tick(g);assert.equal(p.comparison,null)
    const last=g.shots.find(b=>b.salvo===id)
    last.y=299;tick(g)
    assert.equal(p.comparison.id,id)
    assert.equal(p.comparison.kind,'middle')
    assert.ok(Math.abs(p.comparison.x-1480)<1)
    assert.ok(!p.comparison.moved)
    g.shots.find(b=>b.salvo===old).y=299
    p.x=p.comparison.origin+g.L/2+1;p.vx=0;tick(g)
    assert.ok(p.comparison.moved)
    assert.equal(p.comparison.id,id)
    g.tick=p.comparison.t+599;tick(g)
    assert.equal(p.comparison,null)
  }
})
test('KO · Schild, effektiver Rest, Eigenbeschuss, Vorlage und unveränderte zwei Sekunden',()=>{
  const g=start(),[a,b,c]=g.players
  c.absorb=15;c.shield=45;c.hp=70
  const hit=(p,w)=>({id:++g.serial,owner:p.slot,w,target:c.slot,x:c.x,y:c.y-10,origin:p.x})
  resolve(g,[hit(a,0),hit(c,SQUAD),hit(b,0)])
  assert.deepEqual(c.lastKO,{t:1,causes:[{by:2,w:SQUAD,n:5},{by:1,w:0,n:35}],rest:30,credit:1,assist:0})
  assert.equal(c.dead-g.tick,120)
  assert.equal(a.score,1);assert.equal(b.score,3)
  advance(g,120)
  assert.equal(c.dead,0);assert.equal(c.lastKO.t,1)
  c.safe=0;c.hp=1
  resolve(g,[hit(c,0)])
  assert.equal(c.lastKO.credit,c.slot)
  assert.equal(c.lastKO.causes[0].n,1)
  assert.equal(c.score,-1)
})
test('Verzögerter Napalmbrand beim letzten Leben bleibt in der Statistik',()=>{
  const g=start(),[a,b]=g.players
  g.mode=LIVES;g.tick=30;b.lives=1;b.hp=3
  g.zones=[{w:NAPALM,owner:a.slot,start:0,end:90,x:b.x,left:70,right:70}]
  resolve(g,[])
  assert.ok(b.out)
  assert.deepEqual(b.lastKO.causes,[{by:0,w:'fire',n:3}])
})
test('Duell · gleicher Start nach Reconnect, Revanche wechselt Seiten, private Anzeige nur beim Schützen',()=>{
  const [a,b]=seats(2),host=new Peer(),guest=new Peer(),again=new Peer()
  let now=0,view
  const room=createGame({host:a,clock:()=>now,broadcastView:data=>view=JSON.parse(data).state})
  try{
    room.connect(host,a);room.connect(guest,b)
    host.issue({type:'start',round:0})
    const [left,right]=host.state.players.map(p=>p.x)
    guest.close();room.connect(again,b)
    assert.equal(again.state.players[1].x,right)
    const m={type:'input',round:1,tick:0,angle:host.state.players[0].angle,dir:0,power:25,adjust:true,weapon:0}
    now=3000
    host.issue({...m,seq:1,action:'down'});host.issue({...m,seq:2,action:'up'})
    now=7200;host.issue(m)
    room.watch(new Peer(),{id:'viewer'})
    assert.equal(host.state.personal.comparison.power,25)
    for(const state of [view,again.state]){
      assert.equal(state.personal,undefined)
      for(const field of ['lastKO','loss','salvo','comparison'])assert.ok(!(field in state.players[0]))
    }
    now=185000;host.issue(m);host.issue({type:'start',round:1})
    assert.equal(host.state.round,2)
    assert.equal(host.state.personal,undefined)
    assert.deepEqual(host.state.players.map(p=>p.x),[right,left])
  }finally{room.close()}
})
test('Session · ungleiche Aufstellung nur anzeigen, kein automatisches Auffüllen',()=>{
  const users=seats(5),host=new Peer()
  const room=createGame({host:users[0],session:true})
  try{
    users.forEach((p,i)=>room.connect(i?new Peer():host,p))
    host.issue({type:'settings',mode:TEAMS})
    assert.equal(host.state.plan.blocked,false)
    host.issue({type:'bot',action:'balance',level:2,revision:host.state.plan.revision})
    host.issue({type:'start',round:0})
    assert.deepEqual(host.state.players.map(p=>p.team),[0,1,0,1,0])
  }finally{room.close()}
})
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
    assert.ok(view.report.awards.length<=5)
    assert.ok(view.report.awards.every(a=>a.points===0&&a.honor))
    assert.equal('records' in view.players[0],false)
  }finally{room.close()}
})

test('Erzfeind ab zwei, Dominanz ab drei, Revanche mit Kopfgeld und Konter',()=>{
  const g=start(3),[a,b,c]=g.players
  const kill=(actor,target)=>{
    g.tick+=180;g.events=[];target.hp=1;target.dead=0;target.damage.clear()
    resolve(g,[{id:++g.serial,x:target.x,y:target.y,owner:actor.slot,target:target.slot,w:0}])
    return g.events.filter(e=>e.type==='rival').map(e=>[e.i,e.kind])
  }
  assert.deepEqual(kill(a,b),[])
  assert.deepEqual(kill(a,b),[[1,'nemesis']])
  assert.equal(lead(g.players,g.bounty).wanted,0)
  assert.deepEqual(kill(a,b),[[0,'domination']])
  b.dead=0;b.hp=100
  b.damage.set(a.slot,{t:g.tick+180,n:1,lastHit:g.tick+180})
  assert.deepEqual(kill(b,a),[[1,'revenge'],[1,'bounty'],[0,'denied']])
  assert.equal(a.streak[1],0)
  assert.equal(b.bonus,2);assert.equal(b.score,5)
  assert.equal(lead(g.players,g.bounty).wanted,undefined)
  assert.deepEqual(kill(c,a),[[2,'king']])
  assert.equal(c.score,3)
})

test('Kopfgeld wählbar, kein Bonus bei Gleichstand, Selbstunfall oder doppeltem Einschlag',()=>{
  for(const mode of [0,1,2]){
    const g=start(2),[a,b]=g.players
    g.bounty=mode
    a.score=6
    assert.equal(lead(g.players,mode).wanted,mode===1?0:undefined)
    const hit={id:1,x:a.x,y:a.y,target:0,owner:1,w:7}
    resolve(g,[hit,{...hit,id:2}])
    assert.equal(b.score,mode===1?5:3)
    assert.equal(b.bonus,mode===1?2:0)
  }
  const h=start(),[p,q]=h.players
  p.score=q.score=9
  assert.deepEqual(lead(h.players,1),{})
  q.score=3;p.hp=5
  resolve(h,[{id:1,x:p.x,y:p.y,target:0,owner:0,w:0}])
  assert.equal(p.score,8);assert.equal(p.bonus,0)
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
  assert.deepEqual(inventory(p),[TELEPORT,NAPALM,STRIKE,BOUNCE])
  p.dir=0
  for(const w of [NAPALM,STRIKE,BOUNCE]){
    assert.equal(p.reserve[0],w)
    p.weapon=w
    act(g,p,'down');act(g,p,'up')
    assert.equal(g.shots.at(-1).w,w)
  }
  assert.equal(p.special,TELEPORT)
  assert.deepEqual(p.reserve,[])
})
test('Kamera behält den Zoom, fasst aktive Panzer ein und verschiebt den Himmel langsamer',()=>{
  const g=start(4),p=g.players[0]
  const c={clearRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},fillRect(){},strokeRect(){},arc(){},stroke(){}}
  const cam=camera({width:600,height:90,getContext:()=>c})
  const draw=()=>{cam.update(g,p,null,g.tick,1/60,false);return {...cam.view}}
  const initial=draw()
  cam.fit();assert.equal(draw().w,W)
  cam.fit();const framed=draw()
  assert.ok(framed.w<W&&framed.w>initial.w)
  for(const q of g.players)assert.ok(q.x>=framed.x&&q.x<=framed.x+framed.w)
  cam.fit();assert.deepEqual(draw(),initial)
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
  g.wind=0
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
  assert.deepEqual(inventory(p),[TELEPORT,pack.w])
  assert.ok(!g.packs.includes(pack))
  input(g,p,{...command,tick:g.tick,seq:2})
  input(g,p,{...command,tick:g.tick,seq:3,action:'up'})
  assert.equal(g.shots[0].w,pack.w)
  assert.deepEqual(inventory(p),[TELEPORT])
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
    assert.deepEqual(inventory(b),[TELEPORT])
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
    if(w===6){
      assert.ok(Math.abs(g.shots[0].vx)<1)
      g.shots[0].trigger=true;tick(g)
      assert.ok(g.shots[0].vx>1)
    }
    if(w===7)assert.ok(g.columns[850][0]>360)
  }
})

function impactScene(w,x=1200){
  const g=start(2)
  g.dropAt=Infinity
  g.wind=0
  g.shots.push({x,y:299,vx:0,vy:130,id:++g.serial,born:1,owner:0,w,angle:50,power:60,origin:g.players[0].x,life:0,fuse:w===BOUNCE?181:undefined})
  tick(g)
  return g
}
function advance(g,n){for(let i=0;i<n;i++)tick(g)}

test('Wind bleibt die ganze Runde konstant, Schild behält seine eigene Wartezeit',()=>{
  for(const wind of [0,2,5,8]){
    const g=match(seats(2),{wind},wind+42),[p]=g.players,v=g.wind
    assert.ok(wind?Math.abs(v)>0&&Math.abs(v)<=wind:v===0)
    g.tick=1
    act(g,p,'shield')
    assert.equal(p.absorb,50)
    advance(g,569);act(g,p,'shield');assert.ok(p.shield<g.tick)
    tick(g);act(g,p,'shield');assert.equal(p.shield,g.tick+90)
    while(!g.done){tick(g);assert.equal(g.wind,v)}
  }
})

test('Ladevorschau · 100–200 ms, alle 50 Paketphasen und vier Verzögerungen',()=>{
  const press={since:62,seq:4,power:68}
  assert.deepEqual(chargePreview(press,69,4,115,false),{since:null,hint:'↻'})
  assert.equal(chargePreview(press,71,4,160,false).since,62)
  assert.equal(chargePreview(press,71,5,160,false).hint,'…')
  assert.equal(chargePreview(press,71,4,160,true).hint,'…')
  for(const delay of [0,10,25,40])for(let phase=0;phase<50;phase++)for(let hold=100;hold<=200;hold++){
    const down=Math.floor((phase+delay)*HZ/1000),up=Math.floor((phase+hold+delay)*HZ/1000)
    const packet=3*Math.floor((phase+hold-delay)/50)
    const p={since:down,power:68,seq:1}
    const preview=chargePreview(p,packet,1,hold,false)
    // A repeat hint refers to the stored value. Only a confirmed charge
    // may replace the trajectory and the muzzle percentage together.
    if(preview.since!=null)assert.ok(up-down>=9)
    else assert.equal(charge({...p,...preview},packet+4),68)
    assert.equal(charge(p,up),up-down<9?68:Math.max(10,Math.round((up-down)*100/96)))
  }
})

test('Schild · Vollblock und Teilblock, mehrere Angreifer und nur ein Signal je Tick',()=>{
  for(const absorb of [50,5]){
    const g=start(),[a,b,c]=g.players
    act(g,c,'shield');c.absorb=absorb
    const hit=p=>({id:++g.serial,owner:p.slot,w:0,x:c.x,y:c.y-10,origin:p.x,target:c.slot})
    resolve(g,[hit(a)])
    assert.equal(c.hp,absorb===50?100:60)
    assert.equal(c.block.n,Math.min(absorb,45))
    assert.equal(c.records.blocked,c.block.n)
    assert.equal(g.events.some(e=>e.type==='feat'&&e.tags.includes('direct')),absorb===5)
    assert.equal(g.events.find(e=>e.type==='hit')?.n??0,absorb===5?40:0)
    if(absorb===50)resolve(g,[hit(b)])
    const events=g.events.filter(e=>e.type==='block')
    assert.equal(events.length,1)
    assert.deepEqual(events[0].shooters,absorb===50?[0,1]:[0])
    assert.equal(events[0].n,undefined)
    assert.equal(c.hp,60);assert.equal(c.block.n,absorb)
  }
})

test('Raum · abgefangener Schaden bleibt privat und verschwindet nach 650 ms',()=>{
  const [a,b]=seats(2),host=new Peer(),guest=new Peer()
  let now=0,view
  const room=createGame({host:a,clock:()=>now,broadcastView:data=>view=JSON.parse(data).state})
  try{
    room.connect(host,a);room.connect(guest,b)
    host.issue({type:'settings',wind:0})
    host.issue({type:'start',round:0})
    const send=(seq,tick,action)=>host.issue({type:'input',round:1,seq,tick,action,angle:90,dir:0,weapon:0,power:10,adjust:true})
    send(1,-180)
    now=3000;send(2,0,'shield');send(3,0,'down');send(4,0,'up')
    now=4200;send(5,72)
    room.watch(new Peer(),{id:'viewer'})
    assert.equal(host.state.personal.block.n,45)
    for(const state of [view,guest.state]){
      assert.equal(state.personal,undefined)
      assert.equal(state.players[0].absorb,undefined)
      assert.equal(state.players[0].block,undefined)
      assert.equal(state.events.filter(e=>e.type==='block').length,1)
    }
    const expired=host.state.personal.block.t+39
    now=3000+Math.ceil(expired*1000/HZ);send(6,expired)
    room.watch(new Peer(),{id:'viewer'})
    assert.equal(host.state.personal?.block,undefined)
  }finally{room.close()}
})

test('Jede Waffe erlaubt im selben Tick den Folgeschuss und erneutes Aufladen',()=>{
  for(const w of [0,1,2,3,TELEPORT,...drops]){
    const g=start(2),p=g.players[0]
    p.weapon=w
    if(w>=4)p.special=w
    if(w===TELEPORT)act(g,p,'teleport',1200)
    else{act(g,p,'down');act(g,p,'up')}
    assert.equal(p.shots,1)
    const send=action=>input(g,p,{seq:p.seq+1,tick:g.tick,weapon:1,angle:73,dir:1,power:68,action})
    send('down');send('up')
    assert.equal(p.shots,2)
    assert.equal(g.shots.at(-1).power,68)
    send('up')
    assert.equal(p.shots,2)
    send('down')
    assert.equal(p.since,g.tick)
    g.tick+=48
    send('up')
    assert.equal(p.shots,3)
    assert.equal(g.shots.at(-1).power,50)
  }
})

test('Alle acht Auszeichnungen ohne Bonuspunkte und nur bei tatsächlichem Schaden',()=>{
  const g=start(),[a,b,c]=g.players
  const hit=(p,w=0)=>({id:++g.serial,owner:a.slot,w,x:p.x,y:p.y-12,origin:a.x,target:p.slot})
  const tags=()=>g.events.filter(e=>e.type==='feat'&&e.i===0).flatMap(e=>e.tags)
  act(g,b,'shield');resolve(g,[hit(b)])
  assert.deepEqual(tags(),[])
  a.hp=1;b.hp=c.hp=32;b.dir=1;b.vx=20
  resolve(g,[{...hit(b,BOUNCE),rebounded:true},hit(c)])
  assert.equal(a.score,6)
  assert.deepEqual(new Set(tags()),new Set(['direct','long','moving','bank','double','last']))
  assert.equal(g.events.find(e=>e.type==='hit'&&e.i===1).n,32)
  resolve(g,[hit(a)])
  assert.ok(tags().includes('self'));assert.equal(a.score,5)
  const slide=start(2),victim=slide.players[1]
  victim.hp=6
  act(slide,victim,'shield')
  resolve(slide,[{id:1,owner:0,w:NUKE,x:victim.x,y:victim.y+104}])
  advance(slide,110)
  assert.equal(slide.players[0].score,3)
  assert.equal(victim.lastKO.credit,0)
  assert.deepEqual(victim.lastKO.causes,[{by:undefined,w:'fall',n:6}])
  assert.ok(slide.events.some(e=>e.type==='feat'&&e.tags.includes('slide')))
})

test('Letztes Leben ersetzt nur einen verbrauchten Teleport beim Wiedereinstieg',()=>{
  const g=match(seats(3),{mode:LIVES,wind:0},4141),[p,q]=g.players
  g.tick=1;g.dropAt=Infinity
  const lose=()=>{
    p.hp=1;p.safe=0
    resolve(g,[{id:++g.serial,owner:1,w:0,target:0,x:p.x,y:p.y}])
  }
  p.weapon=TELEPORT
  act(g,p,'down');act(g,p,'up')
  Object.assign(g.shots[0],{x:q.x,y:q.y,vx:0,vy:130})
  tick(g)
  assert.ok(g.events.some(e=>e.type==='warp'))
  assert.deepEqual(inventory(p),[])
  lose()
  advance(g,120)
  assert.equal(p.lives,2)
  assert.deepEqual(inventory(p),[])
  p.special=SHEEP;p.reserve=[BANANA,BANANA]
  const weapon=p.weapon
  lose()
  advance(g,119)
  assert.deepEqual(inventory(p),[SHEEP,BANANA,BANANA])
  tick(g)
  assert.equal(p.lives,1)
  assert.equal(p.weapon,weapon)
  assert.equal(p.score,0)
  assert.deepEqual(inventory(p),[SHEEP,BANANA,BANANA,TELEPORT])
  assert.equal(g.events.filter(e=>e.type==='spawn'&&e.teleportRestored&&e.i===p.slot).length,1)
  p.weapon=TELEPORT
  act(g,p,'down');act(g,p,'up')
  assert.equal(g.shots.at(-1).w,TELEPORT)
  assert.deepEqual(inventory(p),[SHEEP,BANANA,BANANA])
  lose()
  advance(g,121)
  assert.ok(p.out)
  assert.deepEqual(inventory(p),[SHEEP,BANANA,BANANA])
})

test('Keine Teleportstapel, keine Auffüllung in anderen Modi oder bei Last Shot',()=>{
  for(const [mode,stock] of [[LIVES,[TELEPORT]],[LIVES,[BANANA,TELEPORT]],[0,[]],[TEAMS,[]],[ROULETTE,[]]]){
    const g=match(seats(4),{mode},4141),p=g.players[0]
    g.tick=1
    Object.assign(p,{dead:2,special:stock[0]??null,reserve:stock.slice(1)})
    if(mode===LIVES)p.lives=1
    tick(g)
    assert.equal(p.dead,0)
    assert.deepEqual(inventory(p),stock)
    assert.ok(!g.events.some(e=>e.teleportRestored))
  }
  const g=match(seats(3),{mode:LIVES},4141)
  g.tick=g.end-1
  Object.assign(g.players[0],{lives:1,special:null,dead:g.end})
  tick(g)
  assert.ok(g.last)
  assert.deepEqual(inventory(g.players[0]),[])
})

test('Fadenkreuz · Server prüft Landeplatz, Inventar und beide Zeitstempel vor dem Verbrauch',()=>{
  const g=start(2),[p,q]=g.players
  const confirm=(targetX,tick=g.tick,weapon=TELEPORT)=>input(g,p,{seq:p.seq+1,dir:0,angle:52,power:68,tick,weapon,action:'teleport',targetX,targetY:0})
  g.tick=-1;confirm(1200)
  g.tick=1;confirm(1200,-1)
  for(const x of [undefined,null,'1200',NaN,Infinity,-20,0,W,p.x,q.x])confirm(x)
  confirm(1200,1,0)
  for(let i=600;i<700;i++)g.columns[i]=[600]
  confirm(1200)
  p.lock=3;confirm(1450,3)
  g.tick=3;confirm(1450,2)
  assert.equal(p.x,600);assert.equal(p.shots,0);assert.equal(p.special,TELEPORT)
  assert.equal(g.events.length,0)
  confirm(1450)
  assert.deepEqual([p.x,p.y,p.shots,p.lock,p.special,p.weapon,p.since],[1450,300,1,3,null,0,null])
  assert.equal(g.events.at(-1).type,'warp')
  assert.equal(g.shots.length,0)
  confirm(1700)
  assert.equal(p.x,1450)
  const seq=q.seq+1
  input(g,q,{seq,dir:0,angle:128,power:68,tick:g.tick,weapon:TELEPORT,action:'teleport',targetX:1450})
  assert.equal(q.special,TELEPORT)
  assert.equal(q.lock,0)
})
test('Fadenkreuz · Teleport aus der Reserve lässt die übrige Bewaffnung intakt',()=>{
  for(const mode of [LIVES,TEAMS,ROULETTE]){
    const g=match(seats(2),{mode}),p=g.players[0]
    g.tick=6;g.columns=g.columns.map(()=>[300])
    Object.assign(p,{special:NUKE,reserve:[SHEEP,TELEPORT],weapon:TELEPORT,vx:50,vy:40})
    act(g,p,'teleport',1300)
    assert.deepEqual([p.x,p.y,p.vx,p.vy,p.weapon,p.special,p.reserve],[1300,300,0,0,g.roulette??0,NUKE,[SHEEP]])
  }
})
test('Classic · Teleport einmal pro Runde, kein Krater, blockierte Landung und Fehlschuss',()=>{
  const g=start(2),[p,q]=g.players
  assert.deepEqual(inventory(p),[TELEPORT])
  p.weapon=TELEPORT
  act(g,p,'down');act(g,p,'up')
  Object.assign(g.shots[0],{x:q.x,y:299,vx:0,vy:130})
  tick(g)
  assert.ok(Math.abs(p.x-q.x)>=g.L&&Math.abs(p.x-q.x)<g.L*2)
  assert.deepEqual(inventory(p),[])
  assert.equal(g.rev,0);assert.equal(q.hp,100)
  p.hp=1
  resolve(g,[{id:10,owner:1,w:0,target:0,x:p.x,y:p.y}])
  advance(g,120)
  assert.deepEqual(inventory(p),[])
  const h=start(2),r=h.players[0]
  r.weapon=TELEPORT
  act(h,r,'down');act(h,r,'up')
  h.shots[0].x=W+1;tick(h)
  assert.deepEqual(inventory(r),[TELEPORT])
})

test('Paketverteilung und zentraler goldener Abwurf mit Landeton',()=>{
  const counts=[0,0,0],rolls=Array.from({length:100},(_,i)=>i/100)
  for(const roll of rolls)counts[rarity(pickDrop(()=>roll))]++
  assert.deepEqual(counts,[55,35,10])
  assert.equal(rolls.filter(r=>pickDrop(()=>r,true)===NUKE).length,20)
  assert.equal(tiers.length,3)
  const g=start(2)
  g.dropAt=Infinity;g.wind=8
  advance(g,45*HZ)
  const a=g.packs[0]
  assert.ok(a.contested&&a.air&&rarity(a.w)===2)
  const x=a.x
  assert.ok(x>1000&&x<1400)
  advance(g,400)
  assert.equal(a.x,x);assert.equal(a.air,false)
  assert.equal(g.events.filter(e=>e.type==='land').length,1)
  g.shots.push({x,y:a.y,vx:0,vy:0,owner:0,w:0,id:++g.serial,born:g.tick})
  tick(g);assert.equal(g.packs.length,0)
})

test('Nur der Schütze kann Schaf, Banane oder Suchfunke einmal im Flug auslösen',()=>{
  for(const w of [SHEEP,BANANA,6]){
    const g=start(2),[p,q]=g.players
    p.weapon=p.special=w;act(g,p,'down');act(g,p,'up')
    const b=remoteShot(g,p)
    Object.assign(b,{x:1200,y:190})
    const command={action:'trigger',shot:b.id,dir:0,angle:40,power:60,seq:1,tick:g.tick,weapon:0}
    input(g,q,command);assert.ok(!b.trigger)
    input(g,p,command);assert.ok(b.trigger)
    tick(g)
    assert.ok(!remoteShot(g,p))
    if(w===6)assert.ok(g.shots[0].guided)
    if(w===BANANA)assert.equal(g.shots.filter(v=>v.split).length,5)
    if(w===SHEEP)assert.ok(g.events.some(e=>e.type==='impact'&&e.w===w))
  }
})

test('Richtungswahl und vier Zünderstufen werden beim Abschuss übernommen',()=>{
  const g=start(2),p=g.players[0]
  p.weapon=p.special=BOUNCE
  for(const expected of [4,5,2,3,4]){act(g,p,'mode');assert.equal(p.timer,expected)}
  act(g,p,'down');act(g,p,'up')
  assert.equal(g.shots[0].fuse,g.tick+240)
  const h=start(2),q=h.players[0]
  h.wind=0;q.special=q.weapon=STRIKE
  act(h,q,'mode');act(h,q,'down');act(h,q,'up')
  Object.assign(h.shots[0],{x:1200,y:299,vx:0,vy:130})
  advance(h,109)
  assert.deepEqual(h.shots.toSorted((a,b)=>a.born-b.born).map(b=>b.x),[1288,1244,1200,1156,1112])
})

test('Explosionen treffen Soldaten, Feuer folgt Hang und Wind',()=>{
  const g=impactScene(SQUAD)
  resolve(g,[{id:10,owner:1,w:0,x:1166,y:293}])
  assert.ok(g.squads[0].units.length<5)
  tick(g)
  resolve(g,[{id:12,owner:1,w:7,x:1200,y:293}])
  assert.equal(g.squads.length,0)
  for(const wind of [0,-5,5]){
    const h=impactScene(NAPALM)
    h.wind=wind
    if(!wind)h.columns=h.columns.map((_,i)=>[300+(i-600)*.5])
    advance(h,60)
    const z=h.zones[0]
    assert.ok(wind<0?z.left>z.right:z.right>z.left)
  }
})

test('Alle elf Paketinhalte können genau einmal benutzt werden',()=>{
  assert.deepEqual([...new Set(drops)].sort((a,b)=>a-b),[4,5,6,7,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD])
  assert.equal(drops.filter(w=>w===NUKE).length,1)
  for(const w of new Set(drops)){
    const g=start(2),p=g.players[0]
    g.packs.push({x:p.x,y:290,w,end:600,air:false})
    tick(g)
    const cmd={weapon:w,angle:55,dir:0,tick:g.tick,power:60}
    input(g,p,{...cmd,seq:1,action:'down'})
    input(g,p,{...cmd,seq:2,action:'up'})
    assert.deepEqual(inventory(p),[TELEPORT])
    assert.equal(p.weapon,0)
    assert.equal(g.shots[0].w,w)
    assert.ok(Number.isFinite(g.shots[0].vx)&&p.lock<=g.tick)
    advance(g,60)
    input(g,p,{...cmd,tick:g.tick,seq:3,action:'down'})
    assert.equal(p.since,null)
  }
})

test('Napalm folgt dem Boden, respektiert Schild und Bodenabstand und erlischt',()=>{
  const g=impactScene(NAPALM),p=g.players[1]
  p.x=1240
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
  assert.ok(!p.air&&p.y===300)
  send(NUKE,'down')
  assert.equal(p.since,null)
  send(SHEEP);send(BANANA);send(STRIKE,'down');send(STRIKE,'up')
  assert.equal(g.shots[0].w,STRIKE)
  assert.equal(p.weapon,STRIKE)
  assert.deepEqual(inventory(p),[SHEEP,BANANA,STRIKE])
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
    advance(g,179)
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

test('Hüpfgranate springt bis zum Ablauf des Zünders, Direkttreffer sofort',()=>{
  const g=impactScene(BOUNCE)
  assert.equal(g.shots[0].bounces,1)
  advance(g,42)
  assert.equal(g.shots[0].bounces,2)
  assert.equal(g.rev,0)
  advance(g,136)
  assert.equal(g.shots.length,1)
  tick(g)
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
