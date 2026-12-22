import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/jumpprix/index.mjs'
import {race,tick,rankings,result} from '../app/games/jumpprix/race.mjs'
import {courses,courseFor,PX,PY,TILE_H,move,blocks,controls,idle,LENGTH,active,surfaces,RUN,SPRINT,P_MAX,foeX,foeY,bonuses,solid,enemies,chips,packs,height} from '../app/public/jumpprix/course.js'
import {FLOWER,bodyHeight} from '../app/public/jumpprix/course.js'
import {shoot,fireballs} from '../app/games/jumpprix/fire.mjs'
import {useClassic,abilities,collectPower} from '../app/games/jumpprix/items.mjs'
import {advanceFoes,driftFeather} from '../app/games/jumpprix/foes.mjs'
import {enemiesAt,objects,item} from '../app/games/jumpprix/interactions.mjs'
import {followCamera} from '../app/public/jumpprix/camera.js'
import {landscape} from '../app/public/jumpprix/scenery.js'
import {PartySeries} from '../app/series.mjs'
import {characters,pose,advanceStride} from '../app/public/jumpprix/characters.js'

test('Alle zwölf Figuren teilen Größenwechsel, Blickrichtung und Aktionsposen',()=>{
  assert.equal(new Set(characters).size,12)
  for(const [skin] of characters.entries()){
    const p={skin,floor:0,v:0,vy:0}
    const at=(delta,fx)=>pose({...p,...delta},100,fx)
    assert.deepEqual(at({}),{id:skin,big:false,column:0,dir:1})
    assert.equal(at({v:8,step:1}).column,5)
    assert.equal(at({v:8,big:true,step:2}).column,6)
    assert.equal(at({floor:-1,vy:8}).column,11)
    assert.equal(at({floor:-1,wall:-1,wallUntil:105}).column,13)
    assert.equal(at({hit:95}).column,15)
    assert.equal(at({kick:95}).column,14)
    assert.equal(at({carry:'red',floor:-1}).column,9)
    assert.equal(at({v:-8}).dir,-1)
    assert.equal(at({v:-8,facing:1,lock:108}).dir,-1)
    assert.equal(at({big:true,grow:96}).big,false)
    assert.equal(at({big:true,grow:96},false).big,true)
    assert.equal(at({big:true,grow:84}).big,true)
    assert.equal(at({shrink:96}).big,true)
  }
})
test('Alle Reiter wechseln synchron mit Yoshis Zunge zwischen Sitzen, Ausholen und Ausstrecken',()=>{
  for(const [skin] of characters.entries())for(const big of [true,false])for(const facing of [-1,1]){
    const p={skin,big,facing,riding:true,tongue:100,floor:-1,v:7,vy:1}
    for(const [age,column] of [[-1,18],[0,19],[5,19],[6,20],[17,20],[18,18],[35,18]]){
      assert.deepEqual(pose(p,100+age),{id:skin,big,dir:facing,column})
    }
    assert.equal(pose({...p,riding:false},109).column,11)
  }
})
test('Schrittphase bleibt beim Beschleunigen erhalten und folgt dem Absprung',()=>{
  for(const big of [false,true]){
    const p={floor:0,input:idle(),v:2,big}
    advanceStride(p,0,12)
    assert.equal(p.stepAt,9)
    for(let t=1;t<9;t++)advanceStride(p,t,48)
    assert.equal(p.step,big?2:1)
    advanceStride(p,9,48)
    assert.equal(p.step,big?1:0)
    assert.equal(p.stepAt,11)
    Object.assign(p,{floor:-1,v:8,vy:5})
    assert.equal(pose(p,10).column,big?5:4)
    assert.equal(pose(p,25).column,11)
    p.floor=0;p.v=0
    advanceStride(p,26,0)
    assert.equal(p.step,0)
  }
})
test('25-Hz-Snapshots zeigen denselben Sprintzyklus wie 60-Hz-Eingaben',()=>{
  for(const big of [false,true]){
    const p={floor:0,v:8,input:idle(),big}
    let packet
    for(let t=0;t<60;t++){
      advanceStride(p,t,48)
      if(!packet||Math.floor(t*25/60)!==Math.floor((t-1)*25/60))packet={...p}
      assert.deepEqual(pose(packet,t),pose(p,t))
    }
  }
})
test('Alle Skins laufen und springen bei gleichen Eingaben bildgenau gleich',()=>{
  const s=race(characters.map((name,skin)=>({id:String(skin),skin,name})))
  s.t=0
  for(let t=1;t<=150;t++){
    for(const p of s.players){
      controls(p,{dir:t>115?-1:1,jump:t>=50&&t<68||t>=78&&t<=95},t)
      move({...s,t},p)
    }
    const sample=p=>[p.x,p.y,p.v,p.vy,p.floor,p.step,p.stepAt,pose(p,t).column]
    for(const p of s.players)assert.deepEqual(sample(p),sample(s.players[0]))
  }
})

test('Figurwahl bleibt eindeutig bei konkurrierenden Wünschen, KI und Rennstart',()=>{
  const [host,user]=roster(2),room=createGame({host,clock:()=>0})
  const peer=u=>{
    const ws=Object.assign(new EventEmitter(),{readyState:1,close(){},send(raw){
      const {state}=JSON.parse(raw)
      if(state)this.state=state
    }})
    room.connect(ws,u)
    return ws
  }
  try{
    const a=peer(host),b=peer(user)
    const send=(ws,m)=>ws.emit('message',Buffer.from(JSON.stringify(m)))
    send(b,{type:'track',track:'wharf'})
    send(a,{type:'track',track:'invalid'})
    assert.equal(a.state.track,'cloud')
    send(a,{type:'track',track:'grove'})
    assert.equal(b.state.track,'grove')
    send(a,{type:'bot',action:'fill',level:1})
    send(b,{type:'skin',skin:8})
    send(a,{type:'skin',skin:8})
    assert.equal(a.state.players[1].skin,8)
    assert.notEqual(a.state.players[0].skin,8)
    send(a,{type:'skin',skin:10})
    const cast=a.state.players.map(p=>p.skin)
    assert.equal(new Set(cast).size,12)
    send(a,{type:'start'})
    send(a,{type:'track',track:'forge'})
    assert.equal(b.state.track,'grove')
    assert.deepEqual(b.state.players.map(p=>p.skin),cast)
  }finally{room.close()}
})

const roster=n=>Array.from({length:n},(_,i)=>({id:'h'+i,name:'Gast '+i,avatar:i}))
const fast=n=>Object.assign(race(roster(n)),{t:360})
const run=(s,n)=>{for(let i=0;i<n;i++)tick(s)}
function place(p,x,y=0){
  const b=blocks[Math.floor(x/30)]
  Object.assign(p,{x,y,v:SPRINT,meter:P_MAX,vy:0,input:{...idle(),dir:1},floor:b.parts.find(a=>a.a<=x&&a.z>=x&&a.y===y)?.id??-1})
}
test('Startschranke, kurzer und langer Sprung, Luftsteuerung und Puffer',()=>{
  const s=race(roster(2)),[p,q]=s.players
  controls(p,{...idle(),dir:1},s.t);run(s,179);assert.equal(p.x,0)
  run(s,24);assert.equal(p.v,RUN)
  for(const a of [p,q]){place(a,3);a.edge=s.t+6;controls(a,{jump:true,dir:1},s.t)}
  controls(q,{jump:false,dir:1},s.t)
  run(s,32)
  assert.ok(p.y>2.6&&q.y<.1)
  controls(p,{jump:false,dir:-1},s.t)
  run(s,6);assert.ok(p.v<8&&p.v>0)
  controls(p,{jump:true,dir:1},s.t);run(s,8)
  assert.ok(p.vy>0)
})
test('Anlauf füllt sich am Boden, bleibt beim Sprintabsprung voll und geht beim Sturz verloren',()=>{
  const s=fast(1),p=s.players[0]
  controls(p,{...idle(),dir:1},s.t)
  run(s,24)
  assert.equal(p.v,RUN);assert.equal(p.meter,0)
  run(s,55)
  assert.equal(p.v,RUN);assert.equal(p.meter,P_MAX-2)
  run(s,8)
  assert.equal(p.v,SPRINT);assert.equal(p.meter,P_MAX)
  controls(p,{...idle(),dir:1,jump:true},s.t)
  run(s,12)
  assert.ok(p.y>1&&p.meter===P_MAX)
  place(p,162,-3.3);tick(s)
  assert.equal(p.meter,0)
})
test('Ausrollen, Gegenlenken und freier Flug haben unterschiedliche Verzögerungen',()=>{
  const s=fast(3),[coast,brake,air]=s.players
  for(const a of s.players){place(a,3);a.input=idle()}
  brake.input.dir=-1
  air.floor=-1;air.y=3
  run(s,6)
  assert.ok(Math.abs(coast.v-7)<1e-8)
  assert.ok(Math.abs(brake.v-3)<1e-8)
  assert.equal(brake.skid,s.t)
  assert.equal(air.v,SPRINT)
  assert.equal(air.meter,P_MAX-6)
  controls(air,{...idle(),dir:-1},s.t)
  run(s,11)
  assert.ok(air.v<0&&brake.v<0&&coast.v>0)
})
test('Geschwindigkeitsstufen für normale Sprünge und Drehsprünge gelten in beiden Richtungen',()=>{
  for(const dir of [-1,1])for(const [v,normal,spin] of [[0,80,74],[RUN,90,82],[SPRINT,95,85],[10.4,97,90]]){
    const s=fast(1),p=s.players[0]
    place(p,4);p.v=v*dir;p.edge=s.t+6
    controls(p,{...idle(),jump:true,dir},s.t);tick(s)
    assert.ok(Math.abs(p.vy*9-(normal-3))<1e-8)
    controls(p,idle(),s.t);controls(p,{...idle(),jump:true,dir},s.t);tick(s)
    assert.ok(p.spin&&!p.air)
    assert.ok(Math.abs(p.vy*9-(spin-3))<1e-8)
  }
})
test('Loslassen beschleunigt auch den Fall nach dem Scheitelpunkt',()=>{
  const s=fast(2),[p,q]=s.players
  for(const a of s.players){place(a,4,5);a.vy=-1;a.v=0;a.input=idle()}
  p.input.jump=true
  run(s,6)
  assert.ok(Math.abs(p.vy+3)<1e-8&&Math.abs(q.vy+5)<1e-8)
  assert.ok(p.y>q.y)
})
test('Kante erlaubt sechs Ticks, ein Sprung verbraucht die Toleranz',()=>{
  const s=fast(2),[p,q]=s.players
  for(const a of [p,q]){place(a,160.8);a.edge=s.t+6}
  run(s,6)
  controls(p,{jump:true,dir:1},s.t);tick(s)
  assert.ok(p.vy>0)
  controls(q,{jump:true,dir:1},s.t);tick(s)
  assert.ok(q.vy<0)
  controls(p,idle(),s.t);controls(p,{jump:true,dir:1},s.t);tick(s)
  assert.ok(p.vy<12)
})
test('Doppelsprung verlangt eine zweite Eingabe, erreicht das Band und lädt erst am Boden nach',()=>{
  const s=fast(2),[p,q]=s.players
  for(const a of [p,q]){
    place(a,33);a.edge=s.t+6
    controls(a,{jump:true,dir:1},s.t)
  }
  run(s,22)
  assert.ok(p.air&&p.y>2.2)
  const repeat=()=>{controls(p,idle(),s.t);controls(p,{jump:true,dir:1},s.t);tick(s)}
  repeat()
  const at=s.t
  assert.equal(p.doubleAt,at);assert.equal(p.air,false)
  run(s,17);repeat()
  assert.equal(p.doubleAt,at);assert.ok(p.vy<4)
  run(s,15)
  assert.equal(surfaces[q.floor].kind,'roof')
  run(s,17)
  assert.equal(surfaces[p.floor].kind,'express')
  assert.equal(q.doubleAt,undefined)
  repeat();run(s,14);repeat()
  assert.equal(p.doubleAt,s.t)
})
test('Früher Absprung im Finale lässt sich über der letzten Lücke retten',()=>{
  const s=fast(2),[p,q]=s.players
  for(const a of [p,q]){
    place(a,766);a.edge=s.t+6;controls(a,{jump:true,dir:1},s.t)
  }
  run(s,35);controls(p,idle(),s.t);controls(p,{jump:true,dir:1},s.t)
  run(s,7);controls(p,{...idle(),dir:1},s.t);run(s,57)
  assert.ok(p.x>775.25&&p.floor>=0&&!p.falls)
  assert.equal(q.falls,1)
})
test('Zwei Wandkontakte öffnen das Trainingsband, unten stoppt eine Kiste den Lauf',()=>{
    const x=120
    const s=fast(2),[p,q]=s.players
    place(p,x+4.4);place(q,x+4.4)
    p.edge=s.t+6;controls(p,{jump:true,dir:1},s.t)
    for(const dir of [1,-1]){
      run(s,16);controls(p,{jump:false,dir:1},s.t)
      for(let i=0;i<18&&!p.wall;i++)tick(s)
      assert.equal(p.wall,dir)
      run(s,4);controls(p,{jump:true,dir:1},s.t);tick(s)
      assert.equal(p.wallAt,s.t);assert.equal(Math.sign(p.v),-dir)
      assert.ok(p.air&&p.vy>11)
    }
    for(let i=0;i<80&&p.floor<0;i++)tick(s)
    assert.equal(surfaces[p.floor].kind,'express')
    run(s,36);assert.ok(p.x>q.x&&q.blocked&&q.v===0)
    controls(q,{dir:1,jump:true},s.t);run(s,60);assert.ok(q.x>x+15)
    assert.ok(!p.falls&&!q.falls&&p.shortcuts===1)
})
test('Bei aktivem P-Schalter bleibt der Wandsprung aufs Expressband auch mit Schub frei',()=>{
  for(const start of [4,4.2,4.4,4.65,4.9])for(const boosted of [false,true]){
    const s=fast(1),[p]=s.players
    s.pStart=s.t;s.pUntil=s.t+480
    place(p,120+start);p.edge=s.t+6
    if(boosted){p.boost=s.t+240;p.v=10.4}
    let hold=s.t+25
    const kicks=[]
    for(let i=0;i<135&&surfaces[p.floor]?.kind!=='express';i++){
      if(p.wall&&s.t===p.grip-10){
        kicks.push(p.wall)
        controls(p,{...idle(),dir:1},s.t)
        hold=s.t+8
      }
      controls(p,{...idle(),dir:1,jump:s.t<hold},s.t)
      tick(s)
    }
    assert.deepEqual(kicks,[1,-1])
    assert.equal(surfaces[p.floor]?.kind,'express')
  }
})
function traverse(b,order,delay=4,boost=false,runUp=true){
  const s=fast(1),[p]=s.players
  place(p,b.x)
  if(!runUp){p.meter=0;p.v=RUN}
  let hold=0,started=false
  if(boost)p.boost=s.t+180
  while(p.x<b.x+30&&s.t<800){
    if(order&&!started&&p.x>=b.x+b.secret.launch){
      started=true;hold=s.t+(runUp?16:25)
    }
    if(p.wall&&s.t===p.grip-14+delay&&order.includes('R'))hold=s.t+10
    if(p.air&&!p.input.jump&&order[p.chain?.length||0]==='D'&&
       (order==='RDL'?s.t-p.wallAt>=16:p.vy<=1.5))hold=s.t+(order==='RDL'?8:runUp?16:25)
    if(p.floor>=0&&b.parts.some(a=>a.kind==='crate'&&a.y>p.y&&a.a>p.x&&a.a-p.x<2.1))hold=s.t+23
    controls(p,{dir:1,jump:s.t<hold,use:false},s.t)
    tick(s)
  }
  assert.ok(p.x>=b.x+30&&!p.falls)
  return {p,t:s.t-360}
}
for(const [i,order] of [[8,'DRL'],[14,'RLD'],[22,'RDL']]){
  const b=blocks[i]
  test(b.secret.name+' verlangt die passende Sprungfolge und spart Zeit',()=>{
    const low=traverse(b,'')
    assert.equal(low.p.secrets,0)
    for(const wrong of ['D','RL','DRL','RLD','RDL'].filter(code=>code!==order)){
      assert.equal(traverse(b,wrong).p.secrets,0,wrong)
    }
    for(const [delay,boost] of [[4,false],[10,false],[4,true]]){
      const {p,t}=traverse(b,order,delay,boost)
      assert.equal(p.secrets,1);assert.equal(p.shortcuts,1)
      assert.equal(p.secretName,b.secret.name)
      assert.ok(t<low.t)
    }
    const normal=traverse(b,order,4,false,false)
    assert.equal(normal.p.secrets,1)
    assert.ok(normal.t<traverse(b,'',4,false,false).t)
  })
}
test('Geheimweg ist pro Läufer, Boden und Sturz verwerfen unvollständige Folgen',()=>{
  const s=fast(3),[p,q,r]=s.players
  for(const a of [p,q]){place(a,253,7.86);a.vy=-6;a.chain='DR'}
  p.openPath=8
  place(r,241,-3.3);r.chain='D';r.openPath=8
  run(s,5)
  assert.equal(p.secrets,1);assert.equal(q.secrets,0);assert.ok(q.y<p.y)
  assert.equal(r.chain,'');assert.equal(r.openPath,null)
  run(s,66);assert.equal(q.chain,'');assert.equal(q.secrets,0)
})
test('Die beiden Notenblöcke führen ohne Luftsprung zur obersten Plattform',()=>{
  const s=fast(1),[p]=s.players
  place(p,330)
  let count=0
  for(let n=0;n<150;n++){
    const jump=surfaces[p.floor]?.kind==='spring'
    if(jump)count++
    controls(p,{dir:1,jump,use:false},s.t);tick(s)
  }
  assert.equal(count,2);assert.equal(p.doubleAt,undefined)
  assert.equal(p.y,6.35)
})

test('12 am Kontrollpunkt, 1 Paket, 3 Stürze, Zielfoto mit Zehntelmillisekunden',()=>{
  const s=fast(12),[p,q,...rest]=s.players
  for(const a of s.players)place(a,149.95)
  tick(s);assert.ok(s.players.every(a=>a.split.length===1))
  place(p,151.4);place(q,151.4)
  for(const a of rest.slice(0,3))place(a,162,-3.3)
  for(const [i,a] of rest.slice(3,5).entries()){
    place(a,LENGTH-.05-i*.004);a.split=[10,20,30,40]
  }
  tick(s)
  assert.equal(s.players.filter(a=>a.item).length,1)
  assert.equal(s.players.filter(a=>a.falls).length,3)
  assert.equal(rest[3].rank,1);assert.equal(rest[4].rank,1)
  assert.ok(Math.abs(rest[4].finish-rest[3].finish-4/(47/6))<.00001)
  assert.ok(Math.abs(rest[4].photoX-779.996)<1e-6)
  assert.equal(s.players.filter(a=>a.rank===2).length,0)
  run(s,39)
  for(const a of rest.slice(0,3))assert.ok(a.guard>s.t&&a.y===0&&a.falls===1)
  run(s,1201)
  assert.equal(s.phase,'finished')
  assert.deepEqual(result(s).places.slice(0,2),[[rest[3].id,rest[4].id],[]])
  assert.equal(result(s).dnfIds.length,10)
})
test('Kippschiene, Unterführung, Abklingzeit und P-Schalter',()=>{
  const s=fast(2),[p,q]=s.players,b=blocks[3]
  place(p,95.3,1.63);p.vy=-4;tick(s)
  assert.ok(active(s,b));const end=s.switches[b.i].end
  place(q,102,.01);q.vy=-4;tick(s)
  assert.equal(q.y,0);assert.ok(q.floor>=0)
  p.item=4;p.use=true;tick(s)
  assert.equal(s.switches[b.i].end,end)
  assert.equal(p.item,4)
  run(s,225);assert.equal(active(s,b),false)
  place(p,91);p.use=true;tick(s);assert.equal(p.item,0);assert.ok(!active(s,b))
  run(s,36);assert.ok(active(s,b))
})
test('Schild und gemeinsamer Schutz verhindern Kettentreffer, Turbo stapelt nicht',()=>{
  const s=fast(2),[p,q]=s.players
  place(p,10);place(q,7.5);p.item=3;p.use=true;q.item=2;q.use=true
  tick(s);assert.equal(s.rolls.length,1);assert.equal(p.shield,s.t+72)
  const r={owner:q.id,x:p.x,y:0,v:0,at:s.t,end:s.t+50}
  s.rolls=[r,{...r}];tick(s)
  assert.equal(p.defends,1);assert.equal(p.slow,0);assert.equal(p.shield,0)
  p.item=1;p.use=true;tick(s);const end=p.boost
  p.item=1;p.use=true;tick(s);assert.equal(p.boost,end);assert.equal(p.item,1)
})
test('Kontakte, Rang bei Rückweg und ungültiger Zieleinlauf',()=>{
  const s=fast(3),[p,q,r]=s.players
  place(p,101,TILE_H+.04);p.vy=-4;p.jumpAt=352
  place(q,101);place(r,102);tick(s)
  assert.ok(p.vy>0&&q.guard>s.t)
  assert.equal(r.rank,1)
  place(r,779.98);tick(s);assert.equal(r.finish,undefined)
  r.x=82;rankings(s);assert.equal(r.rank,3)
})
test('Alle Besetzungen 2–12 mit gemischter KI, identische Eingaben reproduzierbar',()=>{
  function play(n){
    const s=race(roster(n).map((u,i)=>i?{...u,level:i%3}:u),n)
    run(s,9300)
    assert.equal(s.phase,'finished')
    assert.ok(s.players.some(p=>p.finish>80000&&p.finish<150000))
    assert.ok(s.players.every(p=>p.dnf||p.split.length===4))
    assert.deepEqual(result(s).participants,['h0'])
    return s.players.map(p=>[p.rank,p.finish,p.falls])
  }
  for(let n=2;n<=12;n++)play(n)
  assert.deepEqual(play(4),play(4))
})
test('KI belegt Platz, DNF bleibt ohne Punkte, Prio und einmaliger Abschluss',()=>{
  const people=roster(3),s=fast(4)
  const [a,b,c,d]=s.players
  a.finish=1000;b.finish=2000;c.dnf=true;d.finish=1500;d.level=2
  rankings(s)
  const series=new PartySeries(['jumpprix','jumpprix'],new Map([['jumpprix',1]]),a.id)
  for(const p of people)series.choose(p,0)
  series.phase='playing';series.round=0
  assert.ok(series.finish(result(s)))
  assert.equal(series.finish(result(s)),false)
  assert.deepEqual(series.history[0].results.map(p=>[p.place,p.points]),[[1,10],[3,2],[undefined,0]])
})
test('Wiederbeitritt, verspätete Nachrichten, Runden-ID und Hostrechte',()=>{
  class Peer extends EventEmitter{
    readyState=1
    send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
    msg(m){this.emit('message',Buffer.from(JSON.stringify(m)))}
    close(){this.readyState=3;this.emit('close')}
  }
  let now=0,reports=0
  const [host,user]=roster(2),h=new Peer(),g=new Peer(),back=new Peer()
  const room=createGame({host,clock:()=>now,onResult:()=>reports++})
  try{
    room.connect(h,host);room.connect(g,user);g.msg({type:'start'})
    assert.equal(room.status().phase,'lobby')
    h.msg({type:'start'});now=3200
    const input={type:'input',round:1,seq:7,dir:1}
    g.msg(input);g.msg({...input,seq:6,dir:-1});g.msg({...input,round:0,seq:8,dir:-1})
    room.updateUser(user);assert.equal(h.state.players[1].input.dir,1)
    g.close();room.connect(back,user)
    assert.equal(back.state.players[1].ack,7);assert.equal(back.state.players[1].input.dir,0)
    now=155000;back.msg({...input,seq:9});back.msg(input)
    assert.equal(reports,1);assert.equal(room.status().phase,'finished')
    h.msg({type:'start'});back.msg({...input,seq:10});room.updateUser(user)
    assert.equal(h.state.players[1].ack,0)
  }finally{room.close()}
})

test('Anlauf, Sprungkurven und Falllimit',()=>{
  const s=fast(2),[p,q]=s.players
  for(const a of s.players){place(a,2);a.edge=s.t+6}
  p.v=0
  controls(p,{...idle(),jump:true},s.t)
  controls(q,{...idle(),jump:true,dir:1},s.t)
  const peak=[0,0]
  for(let i=0;i<50;i++){
    tick(s)
    for(const a of s.players)peak[a.slot]=Math.max(peak[a.slot],a.y)
  }
  assert.ok(Math.abs(peak[0]-1.902)<.01&&Math.abs(peak[1]-2.698)<.01)
  place(p,5,20);p.vy=-16.95;tick(s);assert.ok(Math.abs(p.vy+70/9)<1e-8)
})
test('Normale Landungen stoppen auch rote Panzer, nur Stachis verletzen von oben',()=>{
  assert.equal(new Set(enemies.map(e=>e.kind)).size,6)
  for(const e of enemies){
    const s=fast(2),p=s.players[0]
    stomp(s,p,e)
    tick(s)
    if(e.kind==='spiny'){
      assert.equal(p.hit,s.t)
      assert.equal(s.dead[e.id],undefined)
    }else{
      assert.equal(s.dead[e.id],s.t)
      assert.equal(p.bounce,s.t)
    }
  }
})
test('Gleichzeitige Gumba-Landung federt beide Spieler nach ihrer Eingabe ab',()=>{
  for(const reverse of [false,true]){
    const s=fast(2),[p,q]=s.players
    const e=blocks[14].foes[0]
    for(const a of s.players){
      place(a,foeX(e,s.t+1)-.13,TILE_H+.02);a.vy=-5;a.air=true
      a.input.jump=a===p
    }
    if(reverse){p.input.jump=false;q.input.jump=true}
    tick(s)
    assert.equal(s.dead[e.id],s.t)
    assert.ok(Math.abs(p.vy-(reverse?48:88)/9)<1e-8);assert.ok(Math.abs(q.vy-(reverse?88:48)/9)<1e-8)
    assert.ok(p.air&&q.air)
  }
})
test('Relaisbrücke öffnet für alle, trägt beim Schließen nur vorhandene Läufer',()=>{
  const s=fast(3),[p,q,r]=s.players
  place(p,433.5,1.64);p.vy=-4
  tick(s)
  assert.equal(s.switches[14].end,s.t+132)
  place(q,439,.03);q.vy=-4;tick(s)
  assert.equal(surfaces[q.floor].kind,'bridge')
  s.t=s.switches[14].end-1
  place(r,439,.03);r.vy=-4
  tick(s)
  assert.equal(surfaces[q.floor].kind,'bridge')
  assert.equal(r.floor,-1)
})
test('Panzer prallt am markierten Pfosten ab und wird durch Aufspringen gestoppt',()=>{
  const s=fast(2),[p,q]=s.players
  s.rolls=[{owner:p.id,x:295.95,y:0,v:10,at:s.t,end:s.t+180}]
  tick(s);assert.ok(s.rolls[0].reflected&&s.rolls[0].v<0)
  place(q,295.6,TILE_H+.02);q.vy=-4;tick(s)
  assert.ok(!s.rolls.length&&q.vy>0&&!q.slow)
})
test('Die Rampe trägt beim Laufen und gibt Schwung für den Absprung',()=>{
  const s=fast(1),[p]=s.players
  place(p,151.8);run(s,32)
  assert.ok(p.y>.7&&p.v<8)
  run(s,26)
  assert.ok(p.v>8&&p.y>0)
})
test('Relaisbrücke erlaubt den Konter aus zwei Zehnteln Rückstand',()=>{
  const raceToGate=tipped=>{
    const s=fast(2),[leader,chaser]=s.players
    // The pair is through the Goomba encounter. Both keep running right.
    s.dead[blocks[14].foes[0].id]=1
    place(leader,433.5,tipped?1.64:0)
    if(tipped)leader.vy=-4
    place(chaser,431.9)
    for(const p of s.players)p.split=[1,2]
    run(s,170)
    return chaser.split[2]-leader.split[2]
  }
  assert.ok(Math.abs(raceToGate(false)-200)<1)
  assert.ok(raceToGate(true)<0)
})

function still(p,x,y=0){
  place(p,x,y)
  p.input=idle();p.v=0
}
function stomp(s,p,e){
  const x=foeX(e,s.t+1,s)
  still(p,x,foeY(e,x)+(e.kind==='koopa'?27:16)/PY+.02)
  p.vy=-5
}
test('Zwei Landungen auf einem Koopa erzeugen genau einen tragbaren Panzer',()=>{
  const s=fast(2),[p,q]=s.players,e=enemies.find(e=>e.kind==='koopa')
  for(const a of s.players)stomp(s,a,e)
  tick(s)
  assert.ok(p.vy>0&&q.vy>0)
  assert.deepEqual(s.loose.map(r=>r.kind),['green'])
  run(s,11)
  const {x,y}=s.loose[0]
  still(p,x,y);still(q,x+.1,y)
  q.item=1;controls(q,{...idle(),use:true},s.t)
  tick(s)
  assert.equal(q.carry,'green');assert.equal(q.item,1)
  assert.equal(s.loose.length+s.rolls.length,0)
  still(p,1)
  controls(q,{...idle(),dir:-1},s.t)
  tick(s)
  assert.equal(q.carry,null);assert.ok(s.rolls[0].v<0&&s.rolls[0].vy>0)
  assert.equal(q.hit,undefined)
})
test('Galoomba und Käfer wachen nach der Betäubung an derselben Stelle auf',()=>{
  for(const kind of ['galoomba','buzzy']){
    const s=fast(1),[p]=s.players,e=enemies.find(e=>e.kind===kind)
    stomp(s,p,e);tick(s)
    const x=s.loose[0].x
    still(p,0);run(s,254)
    assert.equal(s.loose.length,1)
    tick(s)
    assert.equal(s.loose.length,0)
    assert.equal(s.dead[e.id],undefined)
    assert.equal(foeX(e,s.t,s),x)
    assert.notEqual(foeX(e,s.t+1,s),x)
  }
})
test('Der Doppelsprung erlaubt einen sicheren Drehkontakt mit Stachis und zerlegt Koopapanzer',()=>{
  for(const kind of ['spiny','koopa']){
    const s=fast(1),[p]=s.players,e=enemies.find(e=>e.kind===kind)
    still(p,4,1);p.air=true
    controls(p,{...idle(),jump:true},s.t)
    tick(s);assert.ok(p.spin)
    stomp(s,p,e);tick(s)
    assert.ok(p.vy>0&&!p.hit)
    assert.equal(!!s.dead[e.id],kind==='koopa')
    assert.equal(s.loose.length,0)
  }
})
test('Superstern räumt Stachis ab, der Münzschub bietet keinen Schutz',()=>{
  for(const star of [false,true]){
    const s=fast(1),[p]=s.players,e=enemies.find(e=>e.kind==='spiny')
    still(p,foeX(e,s.t+1))
    if(star)p.item=1
    else p.coins=5
    p.use=true;tick(s)
    assert.ok(p.boost>s.t)
    assert.equal(!!p.hit,!star)
    assert.equal(!!s.dead[e.id],star)
    if(star){
      assert.equal(p.starChain,1)
      s.t=p.star-1
      const next=enemies.find(a=>a.kind==='koopa')
      still(p,foeX(next,s.t+1));tick(s)
      assert.equal(p.hit,s.t)
    }
  }
})
test('Erst nach der Warnzeit werden Münzen zu Plattformen und braune Blöcke zu Münzen',()=>{
  const s=fast(2),[p,q]=s.players
  p.item=4;p.use=true;tick(s)
  const ledge=surfaces.find(a=>a.kind==='coin'),crate=surfaces.find(a=>a.kind==='crate')
  assert.ok(!solid(s,ledge,p)&&solid(s,crate,p))
  q.seen.add(ledge.coin)
  s.t=s.pStart-1
  still(p,(ledge.a+ledge.z)/2,ledge.y+.03);p.vy=-5
  still(q,crate.a+.2)
  tick(s)
  assert.equal(p.floor,ledge.id)
  assert.ok(!solid(s,ledge,q)&&!solid(s,crate,p))
  assert.ok(q.seen.has(crate.coins[0]))
  s.t=s.pUntil-1;tick(s)
  assert.ok(!solid(s,ledge,p)&&solid(s,crate,p))
  assert.equal(p.floor,-1)
})
test('Ein Block gibt auch bei zwei Kopfstößen nur einen Pilz frei, der einen Treffer abfängt',()=>{
  const s=fast(2),[p,q]=s.players,a=bonuses.find(a=>a.item===5)
  for(const runner of s.players){
    still(runner,a.x);runner.edge=s.t+6
    controls(runner,{...idle(),jump:true},s.t)
  }
  run(s,12)
  assert.ok(p.bonk&&p.bonk===q.bonk&&p.bonk===s.opened[a.id])
  assert.equal(s.drops.length,1)
  still(q,0)
  run(s,32)
  const r=s.drops[0]
  assert.ok(r.x>a.x&&r.y<a.y)
  still(p,r.x,r.y);tick(s)
  assert.ok(p.big&&p.grow===s.t)
  const e=enemies.find(e=>e.kind==='goomba')
  still(p,foeX(e,s.t+1));tick(s)
  assert.ok(!p.big&&!p.hit&&p.defends===1)
  assert.equal(p.shrink,s.t)
})
test('Der Stern springt nach dem Herauskommen und wirkt sofort bei Kontakt',()=>{
  const s=fast(1),p=s.players[0],a=bonuses.find(a=>a.item===1)
  still(p,a.x);p.edge=s.t+6
  controls(p,{...idle(),jump:true},s.t)
  run(s,12);still(p,0)
  run(s,14)
  const r=s.drops[0]
  assert.ok(r.vy>0&&r.y>a.y)
  still(p,r.x,r.y);tick(s)
  assert.equal(p.star,s.t+300)
  assert.equal(s.drops.length,0)
})
test('Ein getretener Panzer trifft Gegner, kehrt am Block um und fällt in Lücken',()=>{
  const s=fast(1),e=enemies.find(e=>e.kind==='goomba')
  const shell=(x,y=0)=>({kind:'green',x,y,v:12,at:s.t,end:s.t+420,chain:0})
  const x=foeX(e,s.t+1)
  s.rolls=[shell(x-.2,foeY(e,x-.2)),shell(blocks[0].parts.find(a=>a.kind==='crate').a-.1)]
  tick(s)
  assert.equal(s.dead[e.id],s.t)
  assert.equal(s.rolls[0].chain,1)
  assert.ok(s.rolls[1].v<0)
  const gap=blocks.flatMap(b=>b.gaps).find(g=>g.z-g.a>2)
  s.rolls=[{...shell(gap.a+.2),v:1}]
  run(s,40);assert.equal(s.rolls.length,0)
})
test('Ein getragener Panzer schützt vorne und lässt den Rücken frei',()=>{
  for(const facing of [-1,1]){
    const s=fast(1),[p]=s.players,e=enemies.find(e=>e.kind==='spiny')
    still(p,foeX(e,s.t+1)-.35)
    p.input.use=true;p.facing=facing;p.carry='red'
    tick(s)
    assert.equal(!!p.hit,facing<0)
    assert.equal(!!s.dead[e.id],facing>0)
    assert.equal(!!p.carry,facing<0)
  }
})
test('Seitlicher Panzertreffer öffnet den Block genau einmal und kehrt die Flugrichtung um',()=>{
  const s=fast(1),a=bonuses[0]
  for(let i=0;i<2;i++){
    s.rolls=[{x:a.x-.5,y:a.y-.7,v:12,owner:s.players[0].id,at:s.t,end:s.t+50}]
    tick(s)
    assert.ok(s.rolls[0].v<0)
    assert.equal(s.drops.length,1)
  }
})

test('Alle fünf Drachenmünzen sind mit normalem Anlauf und im Sprint erreichbar',()=>{
  assert.equal(chips.filter(c=>c.dragon).length,5)
  // Local launch marks for the ground jumps, then delay until the air jump.
  const routes=[
    [1,[3,0,0],[3,0,0]],
    [6,[2.1,7,12],[1.2,8.8,26]],
    [11,[4.2,9.5,0],[4.2,9.5,0]],
    [17,[6.1,8.8,10],[.2,8.8,20]],
    [24,[5.2,11.5,30],[5.2,11.8,35]]
  ]
  for(const [i,normal,fastest] of routes)for(const sprint of [false,true]){
    const [first,second,delay]=sprint?fastest:normal
    const s=fast(1),p=s.players[0],b=blocks[i]
    place(p,b.x)
    if(!sprint){p.v=RUN;p.meter=0}
    let press=0,hold=0
    while(!p.falls&&!p.dragons&&p.x<b.x+27&&s.t<800){
      const x=p.x-b.x
      const ready=press===0?x>=first:press===1?
        (i===1?p.air&&p.vy<=2:x>=second&&p.floor>=0):
        press===2&&delay&&(i===6&&!sprint?p.floor>=0&&x>delay:p.air&&s.t-p.jumpAt>=delay)
      if(ready){controls(p,idle(),s.t);hold=s.t+27;press++}
      controls(p,{...idle(),dir:1,jump:s.t<hold},s.t)
      tick(s)
    }
    assert.equal(p.dragons,1,b.kind+' · '+(sprint?'Sprint':'Lauf'))
    assert.equal(p.coins,5)
    assert.equal(p.falls,0)
    assert.ok(p.y>=3.5)
  }
})
test('Drachenmünzen bleiben bei aktivem P-Schalter für jeden einmal verfügbar',()=>{
  const s=fast(2),[p,q]=s.players,a=chips.find(c=>c.dragon)
  s.pStart=s.t;s.pUntil=s.t+200
  still(p,a.x,a.y-.8);tick(s)
  assert.equal(p.dragons,1);assert.equal(q.dragons,0)
  p.coins=0;still(q,a.x,a.y-.8);tick(s)
  assert.equal(p.coins,0);assert.equal(q.coins,5)
  assert.equal(q.dragons,1)
})
test('Drehblock wird für beide Läufer durchlässig und trägt nach drei Sekunden wieder',()=>{
  const s=fast(2),[p,q]=s.players,a=surfaces.find(v=>v.kind==='turn')
  const x=(a.a+a.z)/2
  still(p,x);p.edge=s.t+6
  controls(p,{...idle(),jump:true},s.t)
  run(s,13)
  assert.equal(p.turnId,a.id);assert.ok(!solid(s,a,q))
  assert.equal(s.drops.length,0)
  still(q,x,a.y+.07);q.vy=-6;tick(s)
  assert.equal(q.floor,-1)
  s.t=p.turnAt+179
  still(q,x,a.y+.07);q.vy=-6;tick(s)
  assert.equal(q.floor,a.id)
})
test('Statische Landeflächen lassen Münzen und Itemblöcke frei',()=>{
  const s=fast(1)
  for(const {chips,bonuses,packs,blockAt} of courses)for(const a of [...chips,...bonuses,...packs]){
    if(a.brown)continue
    const b=blockAt(a.x)
    for(const ledge of b.parts){
      if(['coin','turn','bonus','lift','swing','piston','ghost','secret'].includes(ledge.kind))continue
      if(a.x<ledge.a-.15||a.x>ledge.z+.15)continue
      assert.ok(Math.abs(a.y-height(s,ledge,a.x))>=(a.dragon?16:10)/PY,a.x+' m · '+ledge.kind)
    }
  }
})

test('US-Pixelraster für Sprint, Gehen und die Sprunghöhe mit Anlauf',()=>{
  const s=fast(1),[p]=s.players
  place(p,0)
  const speed=[]
  for(let n=0;n<5;n++){
    const x=p.x
    move(s,p);s.t++
    speed.push(Math.round((p.x-x)*PX*16))
  }
  assert.deepEqual(speed,[47,48,47,49,48])
  p.edge=s.t+6
  controls(p,{...idle(),dir:1,jump:true},s.t)
  for(let n=0;n<31;n++){move(s,p);s.t++}
  assert.ok(Math.abs(p.y*PY-1457/16)<1e-6)
  const slow=fast(1),w=slow.players[0]
  controls(w,{dir:1,walk:true},slow.t)
  run(slow,100)
  assert.ok(w.v*6>=19&&w.v*6<=21)
  assert.equal(w.meter,0)
})
test('GFX32 wechselt von Aufstieg zu Fall und dreht in vier Einzelbildern',()=>{
  const p={floor:-1,v:6,vy:1}
  assert.equal(pose(p,30,true).column,11)
  p.vy=-1
  assert.equal(pose(p,30,true).column,12)
  p.spin=true;p.doubleAt=30
  assert.deepEqual([30,32,34,36].map(t=>pose(p,t,true).column),[0,16,0,17])
})
test('Die Strecken sind unabhängig und ihre Geheimwege erreichbar',()=>{
  assert.equal(new Set(courses.map(c=>c.plan.join())).size,6)
  for(const c of courses){
    assert.equal(courseFor({track:c.id}),c)
    if(c.classic!=null)continue
    assert.equal(c.blocks.length*30,LENGTH)
    assert.equal(c.chips.filter(a=>a.dragon).length,5)
    assert.equal(c.blocks.filter(b=>b.secret).length,3)
    for(const b of c.blocks.filter(b=>b.secret)){
      const s=race(roster(1),1,c.id),p=s.players[0]
      s.t=360
      Object.assign(p,{x:b.x,floor:b.parts[0].id,v:SPRINT,meter:P_MAX,edge:s.t+6})
      let hold=0,started=false
      const order=b.secret.order
      while(p.x<b.x+30&&s.t<800){
        if(!started&&p.x>=b.x+b.secret.launch){started=true;hold=s.t+16}
        if(p.wall&&s.t===p.grip-10)hold=s.t+10
        if(p.air&&!p.input.jump&&order[p.chain?.length||0]==='D'&&
           (order==='RDL'?s.t-p.wallAt>=16:p.vy<=1.5))hold=s.t+(order==='RDL'?8:16)
        controls(p,{dir:1,jump:s.t<hold,use:false},s.t)
        tick(s)
      }
      assert.equal(p.secretName,b.secret.name,c.name+' · '+b.kind)
      assert.ok(p.x>=b.x+30&&!p.falls)
    }
  }
})
test('In allen sechs Welten erreicht eine KI das Ziel durch alle Zeitmarken',()=>{
  const races=courses.map(c=>race(roster(3).map((u,level)=>({...u,level})),1,c.id))
  for(let t=-180;t<=9000;t++)for(const s of races)if(s.phase==='race')tick(s)
  for(const s of races){
    assert.equal(s.phase,'finished')
    assert.ok(s.players.some(p=>p.finish>0&&p.finish<=150000&&p.split.length===4),s.track)
    assert.ok(s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>courseFor(s).length-100),s.track)
  }
})

test('Alle 15 Drachenmünzen der neuen Welten sind mit normalen Eingaben erreichbar',()=>{
  // Start of section at sprint pace, delay until the double jump, next takeoff.
  const routes={
    grove:[[2,16,11],[2,16,11],[3,16,11],[2,16,13],[3,16,13]],
    wharf:[[3,30,0],[2,24,11],[2,16,13],[2,16,11],[3,24,11]],
    forge:[[6,24,11],[3,24,11],[2,0,11],[2,16,11],[2,24,13]]
  }
  for(const c of courses.slice(1).filter(c=>c.classic==null))for(const [i,chip] of c.chips.filter(a=>a.dragon).entries()){
    const b=c.blockAt(chip.x),[first,delay,next]=routes[c.id][i]
    const s=race(roster(1),1,c.id),p=s.players[0]
    s.t=360
    Object.assign(p,{x:b.x,floor:b.parts[0].id,v:SPRINT,meter:P_MAX,edge:s.t+6})
    let step=0,hold=0
    while(p.x<chip.x+.6&&!p.dragons&&!p.falls&&s.t<670){
      const x=p.x-b.x
      const jump=step===0?x>=first:step===1&&delay?p.air&&s.t-p.jumpAt>=delay:
        step===(delay?2:1)&&next>0&&x>=next&&p.floor>=0
      if(jump){controls(p,idle(),s.t);hold=s.t+27;step++}
      controls(p,{dir:1,jump:s.t<hold,use:false},s.t)
      tick(s)
    }
    assert.ok(p.seen.has(chip.id)&&!p.falls,c.name+' · '+b.kind)
  }
})

test('Kamera lässt 24 Pixel beim Umkehren stehen und schwenkt nur über die Kante',()=>{
  const c={},p={id:'a',floor:0,x:0,y:0,facing:1}
  function step(t,x){p.x=x/PX;return followCamera(c,{t},p,400,224).scroll}
  assert.equal(step(0,0),-100)
  assert.equal(step(1,120),-100)
  for(let t=2;t<=40;t++)step(t,120+3*t)
  assert.equal(c.trigger,96)
  const scroll=c.scroll
  assert.equal(240-scroll,188)
  p.facing=-1
  assert.equal(step(41,216),scroll)
  assert.equal(step(42,215),scroll-2)
  assert.equal(step(42,215),scroll-2)
  for(let t=43;t<=80;t++)step(t,215-(t-42)*2)
  assert.equal(c.trigger,144)
})

test('Kamera bleibt beim Laufsprung ruhig, folgt Landung, Abstieg und Wandkicks in 60-Hz-Schritten',()=>{
  const c={},p={id:'a',x:10,y:0,floor:0}
  function step(t,y,floor=-1){Object.assign(p,{y:y/PY,floor});return followCamera(c,{t},p,400,224).rise}
  assert.equal(step(0,0,0),0)
  for(let t=1;t<=30;t++)assert.equal(step(t,t*3),0)
  assert.equal(step(31,80,2),3)
  assert.equal(step(33,80,2),9)
  assert.equal(step(34,0),4)
  assert.equal(step(35,0),0)
  assert.equal(step(36,-10),0)
  p.lastWall=1
  assert.equal(step(37,60),6)
  assert.equal(step(39,70),18)
  p.id='b';p.x=130;p.lastWall=0
  assert.equal(step(40,200,7),200)
  assert.equal(Math.round(p.x*PX)-c.scroll,188)
  p.falls=1;p.x=5
  assert.equal(step(41,0,0),0)
  assert.equal(c.baseline,156)
})

test('Layer 2 folgt ausschließlich dem Scrollversatz mit den US-Teilern',()=>{
  for(const [panel,dy] of [[0,16],[1,32],[3,1]]){
    const sample=(scroll,rise)=>{
      const calls=[]
      landscape({drawImage:(...a)=>calls.push(a)},400,218,scroll,0,true,{naturalWidth:1024},0,rise,{views:[[0,panel,120]]})
      return calls[0]
    }
    const a=sample(0,0),b=sample(32,32)
    assert.equal(a[2]-b[2],dy)
    assert.equal(a[5]-b[5],16)
  }
})

test('Beide Hauptwege laufen ohne Raumwechsel vom ersten Bildschirm bis zum Originalziel',()=>{
  for(const c of courses.filter(c=>c.classic!=null)){
    assert.equal(c.blocks.length,20)
    assert.equal(Math.round(c.length*PX),4800)
    assert.equal(c.chips.filter(a=>a.dragon).length,5)
    assert.equal(c.surfaces.filter(a=>a.kind==='pipe').length,c.id==='island2'?6:7)
    const s=race(roster(6).map((u,i)=>({...u,level:i%3})),1,c.id)
    const cam={}
    while(s.phase==='race'&&s.t<6000){
      tick(s)
      const p=s.players[0]
      followCamera(cam,s,p,400,224)
      assert.ok(cam.scroll>=-32&&cam.scroll<=4512)
      assert.ok(cam.baseline-Math.round(p.y*PY)>=60)
      assert.equal(s.track,c.id)
    }
    assert.ok(s.players.every(p=>p.finish>0&&p.x===c.length&&p.split.length===4),c.name)
    assert.equal(cam.scroll,4512)
  }
})

test('Notenblock und zweiter Sprung erreichen die Wolken auf beiden Hauptwegen',()=>{
  for(const [track,target,lead,delay] of [['island2',201,6,20],['donut1',77,6.5,28],
    ['donut1',113,11,20],['donut1',220,8,20]]){
    const s=race(roster(1),1,track),c=courseFor(s),p=s.players[0]
    const x=(target-2-lead)*16/PX
    const pad=c.surfaces.find(a=>a.kind==='spring'&&a.a<=x&&a.z>=x)
    const cloud=c.surfaces.find(a=>a.speed&&Math.round(a.a*PX)===(target-2)*16)
    s.t=180
    Object.assign(p,{x,y:pad.y,floor:pad.id,v:SPRINT,meter:P_MAX,edge:s.t+6})
    for(let i=0;i<140&&p.floor!==cloud.id;i++){
      controls(p,{...idle(),dir:1,jump:i!==delay-1},s.t)
      tick(s)
    }
    assert.equal(p.floor,cloud.id,track+' · '+target)
    assert.ok(p.doubleAt>180)
  }
})

test('Donut Plains 1 bietet am Dreieck eine obere Bahn und einen durchgehenden unteren Weg',()=>{
  for(const big of [false,true])for(const jump of [false,true]){
    const s=race(roster(1),1,'donut1'),c=courseFor(s),p=s.players[0]
    const x=c.triangle-.5
    const floor=c.surfaces.find(a=>a.kind==='floor'&&a.a<=x&&x<a.z)
    s.t=180
    Object.assign(p,{x,big,floor:floor.id,v:SPRINT,meter:P_MAX,edge:s.t+6})
    let upper=false
    for(let i=0;i<260&&p.finish==null;i++){
      const before=p.x
      controls(p,{...idle(),dir:1,jump:jump&&i<14},s.t)
      move(s,p);s.t++
      assert.ok(p.x>=before&&p.x-before<.25)
      if(c.surfaces[p.floor]?.speed>0)upper=true
      if(p.x>=c.length)break
    }
    assert.equal(upper,!jump)
    assert.ok(p.x>=c.length)
  }
})

// Isolate a ROM placement from its neighbours while retaining its real
// collision geometry, timer, and the multiplayer contact path.
function encounter(track,u,count=1){
  const s=race(roster(count),1,track),c=courseFor(s)
  const e=c.enemies.find(a=>a.u===u),a=s.actors[e.id]
  for(const other of s.actors)if(other!==a)s.dead[other.id]=0
  for(const p of s.players)Object.assign(p,{x:e.x-80/PX,y:e.y,floor:-1})
  s.t=0
  function step(n=1){while(n--){s.t++;advanceFoes(s)}}
  function stomp(h=16,spin=false){
    for(const p of s.players)Object.assign(p,{x:a.x,y:a.y+(h-1)/PY,vy:-2,spin})
    enemiesAt(s,s.players.map(p=>({x:p.x,y:p.y+2/PY})))
  }
  return {s,a,e,step,stomp,p:s.players[0]}
}

test('Originalbelegung trennt Infoboxen, lose Panzer und die acht roten Koopas',()=>{
  const s=race(roster(1),1,'island2')
  assert.deepEqual(s.loose.map(r=>r.kind),['red','red','green'])
  assert.equal(s.actors.filter(a=>a.red&&a.kind==='koopa').length,8)
  for(const id of ['island2','donut1']){
    const enemies=courseFor({track:id}).enemies
    assert.ok(!enemies.some(a=>[0xb9,0xc7].includes(a.type)||['buzzy','spiny','goomba'].includes(a.kind)))
    assert.equal(enemies.filter(a=>a.type===0x4f).length,1)
  }
  const {step,a,e,stomp,s:room}=encounter('island2',27,2)
  step(8)
  assert.ok(Math.abs((e.x-a.x)*PX-4)<.001)
  assert.equal(a.pose,1)
  stomp(27)
  assert.equal(a.kind,'beach')
  assert.equal(room.loose.length,4)
  assert.ok(room.players.every(p=>p.stomp===room.t))
})

test('Parakoopa verliert zuerst die Flügel, dann den Panzer',()=>{
  const {s,a,step,stomp}=encounter('donut1',103)
  step()
  assert.equal(a.vy,48)
  step(6)
  assert.ok(a.y>0)
  stomp(27)
  assert.equal(a.kind,'koopa')
  assert.equal(s.loose.length,0)
  step(10);stomp(27)
  assert.equal(a.kind,'beach')
  assert.equal(s.loose[0].kind,'green')
})

test('Monty wartet auf Annäherung, kündigt sich an und springt aus der Erde',()=>{
  const {a,p,e,step}=encounter('island2',235)
  p.x=e.x-100/PX;step(128)
  assert.ok(a.hidden&&a.wait==null)
  p.x=e.x-90/PX;step(103)
  assert.ok(a.hidden&&!a.emerged)
  step()
  assert.ok(!a.hidden&&a.vy>0&&a.y>e.y)
  step(80)
  assert.ok(a.landed)
})

test('Piranha wartet auf eine freie Röhre, springt heraus und zieht sich zurück',()=>{
  const {a,p,e,s,step,stomp}=encounter('island2',273)
  p.x=a.x;step(50)
  assert.ok(a.hidden)
  p.x-=30/PX;step(28)
  assert.ok(a.y>e.y+2*TILE_H)
  stomp(16,true)
  assert.ok(p.spin&&p.vy>0&&s.dead[a.id]==null)
  p.x-=30/PX
  for(let n=0;n<400&&!a.hidden;n++)step()
  assert.equal(a.rest,s.t+64)
  step(63);assert.ok(a.hidden)
  step();assert.ok(!a.hidden)
})

test('Super-Koopas starten nach 48 Frames und nur das blinkende Cape gibt eine Feder',()=>{
  for(const u of [28,35]){
    const {s,a,step,stomp}=encounter('donut1',u)
    step(47);assert.equal(a.vy,0)
    step();assert.equal(a.vy,48)
    step(34);assert.equal(a.vy,-20)
    step(20);assert.equal(a.vy,0)
    stomp()
    if(u===35){assert.equal(s.drops.length,0);continue}
    assert.equal(a.kind,'beach')
    assert.ok(a.blue)
    const r=s.drops[0],x=r.x,y=r.y
    assert.equal(r.item,7)
    for(let i=0;i<48;i++){driftFeather(s,r);s.t++}
    assert.equal(r.x,x);assert.ok(r.y>y)
    for(let i=0;i<20;i++){driftFeather(s,r);s.t++}
    assert.ok(r.x>x&&r.left)
  }
})

test('Chuck bindet sein Ziel beim Anlauf und zählt pro Kontaktwelle genau einen Treffer',()=>{
  const {s,a,p,step,stomp}=encounter('island2',141,2)
  s.players[1].x=a.x+90/PX
  step(16)
  assert.equal(a.target,p.slot)
  s.players[1].x=a.x+18/PX
  step(26)
  assert.equal(a.vx,-24)
  for(let i=1;i<=3;i++){
    stomp(26)
    assert.equal(a.hits,i)
    assert.ok(s.players.every(p=>p.stomp===s.t))
    if(i<3){assert.equal(s.dead[a.id],undefined);step(84)}
  }
  assert.equal(s.dead[a.id],s.t)
})

test('Pitchin’ Chuck wirft Baseballs und die Lotusblume feuert vier verschiedene Flugbahnen',()=>{
  const pitch=encounter('donut1',60)
  pitch.step(40)
  assert.equal(pitch.s.shots.length,1)
  const ball=pitch.s.shots[0]
  assert.ok(ball.ball&&ball.vx===-24)
  const {s,step}=encounter('donut1',89,2)
  step(72);assert.equal(s.shots.length,0)
  step()
  assert.deepEqual(s.shots.map(r=>[r.vx,r.vy]),[[16,20],[-16,20],[6,24],[-6,24]])
  step(6)
  assert.equal(new Set(s.shots.map(r=>r.x)).size,4)
  for(const p of s.players)Object.assign(p,{x:s.shots[0].x,y:s.shots[0].y-.2})
  s.players[1].shield=200
  enemiesAt(s,s.players.map(p=>({...p})))
  assert.equal(s.players[0].hit,s.t)
  assert.equal(s.players[1].saved,s.t)
  step(210)
  assert.equal(s.shots.length,0)
})

test('Ein getretener Panzer trifft einen bewegten Gegner auch jenseits seines Startabschnitts',()=>{
  const {s,a,p,step}=encounter('donut1',51)
  step(60)
  assert.notEqual(courseFor(s).blockAt(a.x),courseFor(s).blockAt(courseFor(s).enemies[a.id].x))
  s.rolls.push({x:a.x-.2,y:a.y,v:12,vy:0,owner:p.id,kind:'green',at:s.t,end:s.t+100})
  objects(s,[{x:p.x,y:p.y}])
  assert.equal(s.dead[a.id],s.t)
})

function classicRace(track='island2',n=1){
  const s=race(roster(n),1,track),[p,q]=s.players,c=courseFor(s)
  s.t=100
  function step(count=1){
    for(let i=0;i<count;i++){
      const prev=s.players.map(r=>({x:r.x,y:r.y}))
      objects(s,prev);s.t++
    }
  }
  return {s,p,q,c,step}
}

test('Beide Sprints verwenden die Blockinhalte und Fundstellen der US-Haupträume',()=>{
  for(const [id,normal,eggs,coins,props] of [
    ['island2',28,2,5,['switch']],['donut1',101,1,2,['hidden','hidden','key','hole']]]){
    const {s,c}=classicRace(id)
    assert.equal(c.packs.length,0)
    assert.equal(c.chips.filter(r=>!r.dragon).length,normal)
    assert.equal(c.bonuses.filter(a=>a.item==='egg').length,eggs)
    assert.equal(c.bonuses.filter(a=>a.item==='coin').length,coins)
    assert.equal(c.bonuses.filter(a=>a.item==='vine').length,1)
    assert.deepEqual(s.props.map(r=>r.kind),props)
  }
})

test('Münzblock belohnt nur einmal, Münze steigt mit $D0 auf und fällt nach 16 Bildern',()=>{
  const {s,p,q,c,step}=classicRace('island2',2)
  const a=c.bonuses.find(a=>a.item==='coin')
  for(const r of [p,q]){r.bonk=s.t;r.box=a.id}
  step()
  assert.equal(p.total,1);assert.equal(q.total,undefined)
  assert.equal(s.drops.length,1)
  assert.equal(s.drops[0].y,a.y+3/PY)
  step(15);assert.equal(s.drops[0].vy,0)
  step(11);assert.equal(s.drops.length,0)
})

test('Yoshi-Block gibt pro Teilnehmer ein Ei frei, reifen Yoshi kann ein anderer Fahrer reiten',()=>{
  const {s,p,q,c,step}=classicRace('island2',2)
  const a=c.bonuses.find(a=>a.item==='egg')
  p.box=q.box=a.id;p.bonk=q.bonk=s.t
  step(12)
  assert.equal(s.mounts.length,1);assert.equal(s.opened[a.id],undefined)
  p.bonk=s.t;step()
  assert.equal(s.mounts.length,2);assert.equal(s.opened[a.id],s.t-1)
  step(135);assert.equal(s.mounts[0].at,undefined)
  assert.equal(s.mounts[0].y,a.y)
  q.x=a.x;q.y=a.y+14/PY;q.vy=-3
  step()
  assert.ok(q.riding);assert.equal(s.mounts.length,1)
  q.x=c.fruit[0].x-11/PX;q.y=0;step(2)
  assert.equal(q.redFruit,1);assert.equal(q.total,1)
  controls(q,{...idle(),walk:true,use:true},s.t);tick(s)
  assert.equal(q.riding,false);assert.ok(q.vy>0)
})

test('Belegter Yoshi-Platz ergibt einen grünen Pilz und verkürzt genau einen Neustart',()=>{
  const {s,p,c,step}=classicRace()
  p.riding=true;p.bonk=s.t;p.box=c.bonuses.find(a=>a.item==='egg').id
  step(61)
  const r=s.drops.find(r=>r.item===8)
  assert.ok(r)
  p.x=r.x;p.y=r.y;step()
  assert.equal(p.extra,1)
  for(const delay of [6,39]){
    p.y=-4;p.floor=-1;p.reset=0;tick(s)
    assert.equal(p.reset-s.t,delay)
  }
})

test('Unsichtbarer Pilz aus $03:C30F springt bei Berührung hoch und wird erst nach 32 Frames greifbar',()=>{
  const {s,p,c,step}=classicRace('donut1')
  const a=c.pickups[0]
  p.x=a.x;p.y=a.y
  step()
  const r=s.drops[0]
  assert.equal(r.item,6);assert.equal(r.ready,s.t+31)
  assert.ok(Math.abs((r.y-a.y)*PY-19)<1e-6)
  assert.ok(Math.abs((r.x-a.x)*PX-1)<1e-6)
  for(let i=0;i<32;i++){
    p.x=r.x;p.y=r.y;assert.ok(!p.big);step()
  }
  assert.equal(p.big,true);assert.equal(s.drops.length,0)
})

test('Feder wartet 48 Frames, verleiht Cape, legt Pilz zurück und lässt ihn bei Schaden fallen',()=>{
  const {s,p,q,step}=classicRace('donut1',2)
  const r={item:7,x:5,y:1,at:s.t,v:0,vy:48,end:s.t+540}
  s.drops.push(r)
  p.big=true
  for(let i=0;i<48;i++){p.x=r.x;p.y=r.y;step();assert.ok(!p.cape)}
  q.x=r.x+.35;q.y=p.y;step()
  assert.equal(p.cape,true);assert.equal(p.reserve,6);assert.ok(!q.cape)
  assert.equal(p.boost,0)
  s.shots.push({x:p.x,y:p.y+.1})
  enemiesAt(s,[{y:p.y},{y:q.y}])
  assert.equal(p.cape,false);assert.equal(p.reserve,0)
  assert.ok(s.drops[0].reserve)
  const y=s.drops[0].y;step()
  assert.equal(s.drops[0].y,y-1/PY)
})

test('Mit Cape hebt ein Sprint ab, gehaltene Sprungtaste begrenzt den Fall, Luftsprung bleibt möglich',()=>{
  const {s,p}=classicRace('donut1')
  p.cape=p.big=true;p.v=SPRINT;p.meter=P_MAX;p.edge=s.t
  controls(p,{...idle(),dir:1,jump:true},s.t)
  for(let i=0;i<80;i++){move(s,p);s.t++}
  assert.ok(p.y*PY>=280)
  controls(p,{...idle()},s.t);move(s,p);s.t++
  controls(p,{...idle(),jump:true},s.t);move(s,p)
  assert.equal(p.doubleAt,s.t)
  p.vy=-8;s.t++;move(s,p)
  assert.equal(p.vy,-16/9)
})

test('Beide Ranken wachsen aus dem Drehblock und lassen sich mit der Itemtaste besteigen',()=>{
  for(const id of ['island2','donut1']){
    const {s,p,c,step}=classicRace(id)
    const a=c.bonuses.find(a=>a.item==='vine')
    p.box=a.id;p.bonk=s.t;step(60)
    p.x=a.x;p.y=a.y;p.input.use=true
    move(s,p);assert.equal(p.climbing,true);assert.ok(p.y>a.y)
    controls(p,{...idle(),jump:true},++s.t);move(s,p)
    assert.equal(p.climbing,false);assert.ok(p.vy>0)
  }
})

test('P-Schalter wirkt gemeinsam, Schlüssel und Schloss lassen das Rennen im Hauptraum',()=>{
  const {s,p,c,step}=classicRace()
  const r=s.props[0]
  p.x=r.x;p.y=r.y+14/PY;p.vy=-1
  step()
  assert.equal(s.pUntil-s.pStart,704)
  assert.ok(solid(s,c.surfaces.find(a=>a.kind==='coin'),p))
  const room=classicRace('donut1'),key=room.s.props.find(a=>a.kind==='key'),hole=room.s.props.find(a=>a.kind==='hole')
  Object.assign(room.p,{x:key.x,y:key.y,facing:1});room.p.input.use=true
  room.step();assert.equal(room.p.carry,'key')
  room.p.x=hole.x-14/PX;room.step()
  assert.equal(room.p.carry,null);assert.equal(room.p.coins,5)
  assert.equal(room.s.phase,'race');assert.equal(room.s.track,'donut1')
})

test('Das Zwischenband macht kleine Fahrer unabhängig voneinander groß, vier Kontrollpunkte geben ein 1-Up',()=>{
  const {s,p,q,c,step}=classicRace('donut1',2)
  p.x=c.midway.x;step();assert.ok(p.big);assert.ok(!q.big)
  p.big=false;q.x=p.x;step();assert.ok(q.big);assert.ok(!p.big)
  for(const a of c.checks){p.x=a.x;p.y=a.y;step(2)}
  assert.equal(p.extra,1);assert.equal(p.check,4)
})

test('Vom Start unter dem Block bis zum Aufsteigen reichen normale Lauf- und Sprungeingaben',()=>{
  const {s,p,c}=classicRace()
  const a=c.bonuses.find(a=>a.item==='egg')
  p.x=a.x;s.t=0
  for(let i=0;i<185;i++){
    const dir=i>=127&&i<141?1:i>=144&&i<158?-1:0
    controls(p,{dir,jump:i<10||i>=141&&i<=175,use:false},s.t)
    tick(s)
    if(s.mounts[0]?.hatch!=null)assert.equal(s.mounts[0].y,a.y)
  }
  assert.ok(p.riding)
  assert.equal(s.mounts.length,0)
})

test('Fragezeichenblöcke stoppen beide Seiten und fangen Kopf und Füße auch am Rand ab',()=>{
  for(const big of [false,true])for(const riding of [false,true])for(const dir of [-1,1]){
    const {s,p,c}=classicRace()
    const a=c.surfaces.find(a=>a.kind==='bonus'&&a.bonus===1)
    const side=dir>0?a.a:a.z,edge=side-dir*6/PX
    Object.assign(p,{big,riding,floor:-1,x:edge-dir/PX,y:a.y-10/PY,v:dir*SPRINT})
    controls(p,{...idle(),dir},s.t)
    for(let i=0;i<3;i++){move(s,p);s.t++}
    assert.equal(p.x,edge);assert.equal(p.v,0)
    controls(p,idle(),s.t)
    p.x=edge+dir*2/PX;p.y=a.y-TILE_H-bodyHeight(p)-1/PY;p.vy=8
    move(s,p);s.t++
    assert.equal(p.box,a.bonus);assert.equal(p.vy,0)
    assert.ok(Math.abs(p.y+bodyHeight(p)-a.y+TILE_H)<1e-8)
    s.opened[a.bonus]=s.t
    p.y=a.y+1/PY;p.vy=-6
    move(s,p)
    assert.equal(p.floor,a.id);assert.equal(p.y,a.y)
  }
})

test('Cape taucht in sechs Phasen ab, zieht hoch und trifft bei harter Landung nur Bodengegner',()=>{
  const {s,p}=classicRace()
  Object.assign(p,{x:1,y:14,big:true,cape:true,flight:3,flightDir:1,pump:0,target:0,lift:0,v:8,vy:0,floor:-1,air:true})
  const fly=(dir,n)=>{
    controls(p,{...idle(),dir},s.t)
    for(let i=0;i<n;i++){move(s,p);s.t++}
  }
  fly(1,28)
  assert.equal(p.flight,6);assert.ok(p.vy< -7)
  fly(-1,15)
  assert.equal(p.flight,1);assert.equal(p.facing,1);assert.ok(p.vy>5)
  assert.ok(p.flap);assert.ok(p.v>0)
  p.flight=6;p.y=1/PY;p.vy=-7
  s.actors=[true,false].map((ground,id)=>({id,ground,x:p.x+2,y:0,age:10}))
  fly(1,1);s.t--;abilities(s)
  assert.equal(p.pound,s.t);assert.equal(p.flight,0)
  assert.equal(s.dead[0],s.t);assert.equal(s.dead[1],undefined)
})

test('Yoshi holt genau einen Panzer, hält ihn beim Absteigen und spuckt ihn wieder aus',()=>{
  const {s,p,step}=classicRace()
  p.riding=true;p.facing=1
  s.loose=['green','red'].map(kind=>({kind,x:35/PX,y:0,ready:0,v:0,vy:0}))
  useClassic(s,p)
  for(let i=0;i<8;i++){abilities(s);s.t++}
  assert.equal(p.mouth,undefined)
  for(let i=0;i<27;i++){abilities(s);s.t++}
  assert.equal(p.mouth,'green');assert.equal(s.loose.length,1)
  p.floor=-1;p.v=5;p.vy=1;p.input.walk=true
  useClassic(s,p)
  assert.equal(p.vy,96/9);assert.equal(p.v,5);assert.equal(p.riding,false)
  const mount=s.mounts[0]
  assert.equal(mount.mouth,'green');assert.equal(mount.v,30)
  mount.free=s.t;mount.v=mount.vy=0
  p.y=12/PY;p.vy=-2;step()
  assert.equal(p.mouth,'green');assert.ok(p.riding)
  p.input.walk=false;useClassic(s,p)
  assert.equal(p.mouth,null);assert.equal(s.rolls.length,1);assert.equal(s.rolls[0].v,8)
})

test('Roter Koopa gibt drei Feuerbälle, nach Ablauf der Haltezeit schluckt Yoshi stattdessen',()=>{
  for(const spit of [true,false]){
    const {s,p}=classicRace()
    p.riding=true;p.facing=1
    s.loose=[];s.actors=[{age:10,id:0,kind:'koopa',red:true,x:31/PX,y:0}]
    useClassic(s,p);s.t+=13;abilities(s)
    assert.equal(p.mouth,'red');assert.equal(s.dead[0],s.t)
    if(spit){
      useClassic(s,p);assert.equal(s.fire.length,0)
      s.t+=22;useClassic(s,p);assert.equal(p.mouth,null)
      assert.deepEqual(s.fire.map(r=>[r.v,r.vy]),[[40,0],[36,8],[36,-8]])
      s.actors.push({age:1,id:1,x:30/PX,y:0})
      s.t+=1;abilities(s);assert.equal(s.dead[1],s.t)
    }else{
      s.t=p.swallow;abilities(s);s.t++;abilities(s)
      assert.equal(p.mouth,null);assert.equal(p.coins,1);assert.equal(s.fire.length,0)
    }
  }
})

test('Bei einem Treffer läuft Yoshi weg, im Flug schützt das Cape vor dem ersten Schaden',()=>{
  for(const riding of [true,false]){
    const {s,p}=classicRace()
    Object.assign(p,{riding,facing:1,x:3,y:0,cape:true,big:true,flight:riding?0:4})
    s.actors=[{age:5,id:0,kind:'koopa',x:p.x,y:0}]
    enemiesAt(s,[{x:p.x,y:0}])
    assert.equal(p.cape,true);assert.equal(p.guard,s.t+48)
    if(riding){
      assert.equal(p.riding,false);assert.equal(p.lost,s.t)
      assert.equal(s.mounts[0].v,24);assert.equal(p.vy,64/9)
    }else{
      assert.equal(p.flight,0);assert.equal(p.flyhit,s.t)
    }
  }
})

test('Vom vollen Anlauf über den Scheitelpunkt in den Sturzflug und wieder hinauf',()=>{
  const {s,p}=classicRace('donut1')
  Object.assign(p,{big:true,cape:true,v:SPRINT,meter:P_MAX,edge:s.t})
  const phases=new Set()
  for(let i=0;i<165;i++,s.t++){
    controls(p,{...idle(),dir:i>=142?-1:1,jump:true},s.t)
    move(s,p)
    if(i===80){assert.ok(p.vy>0);assert.equal(p.flight,0)}
    if(p.flight)phases.add(p.flight)
  }
  assert.equal(phases.size,6)
  assert.ok(p.flap&&p.vy>0&&p.v>0)
})

test('An der Naht zweier Blöcke löst der Kopf genau einen Inhalt aus',()=>{
  const {s,p,c,step}=classicRace()
  const a=c.surfaces.find(a=>a.kind==='bonus'&&a.bonus===4)
  Object.assign(p,{x:a.a+1/PX,y:a.y-TILE_H-bodyHeight(p)-1/PY,vy:7,floor:-1})
  move(s,p);step()
  assert.equal(p.box,4)
  assert.deepEqual(Object.keys(s.hits),['4'])
  assert.equal(s.mounts.length,1)
})

test('Yoshi trägt den Schlüssel bis zum Schlüsselloch, auch über die Haltezeit eines Panzers hinaus',()=>{
  const {s,p,step}=classicRace('donut1')
  const key=s.props.find(r=>r.kind==='key'),hole=s.props.find(r=>r.kind==='hole')
  Object.assign(p,{riding:true,facing:1,x:key.x-33/PX,y:key.y})
  useClassic(s,p);s.t+=13;abilities(s)
  assert.equal(p.mouth,'key');assert.ok(!s.props.includes(key))
  s.t+=1100;abilities(s);assert.equal(p.mouth,'key')
  p.x=hole.x-14/PX;p.y=hole.y;step()
  assert.equal(p.mouth,null);assert.equal(p.coins,5)
  assert.ok(!s.props.includes(hole))
})

test('Auf allen sechs Strecken kommt eine stationäre Feuerblume aus einem echten Block',()=>{
  for(const c of courses){
    const s=race(roster(2),1,c.id),[p,q]=s.players
    const a=c.bonuses.find(b=>b.item===FLOWER)
    assert.ok(a,c.id)
    s.t=120
    p.bonk=q.bonk=s.t;p.box=q.box=a.id
    const step=()=>{objects(s,s.players.map(r=>({x:r.x,y:r.y})));s.t++}
    step()
    assert.equal(s.drops.length,1)
    const r=s.drops[0]
    assert.equal(r.item,FLOWER);assert.equal(r.ready-r.at,44)
    for(let i=1;i<62;i++)step()
    assert.equal(r.y,a.y)
    for(let i=0;i<30;i++)step()
    assert.equal(r.x,a.x);assert.equal(r.y,a.y)
    p.x=q.x=a.x;p.y=q.y=a.y
    step()
    assert.ok(p.big&&p.flower);assert.ok(!q.flower)
    assert.equal(s.drops.length,0)
  }
})

test('Blumentausch mit Cape und Pilz speichert die richtige Reserve, Schaden lässt sie fallen',()=>{
  const {s,p,step}=classicRace()
  collectPower(s,p,7);assert.equal(p.cape,true)
  collectPower(s,p,FLOWER)
  assert.ok(p.flower&&!p.cape);assert.equal(p.reserve,7)
  collectPower(s,p,6)
  assert.ok(p.flower);assert.equal(p.reserve,6)
  collectPower(s,p,FLOWER)
  assert.equal(p.reserve,FLOWER)
  collectPower(s,p,7)
  assert.ok(p.cape&&!p.flower);assert.equal(p.reserve,FLOWER)
  s.actors=[{age:1,id:0,kind:'koopa',x:p.x,y:p.y}]
  enemiesAt(s,[{x:p.x,y:p.y}])
  assert.ok(!p.cape&&!p.big&&!p.flower)
  assert.equal(s.drops[0].item,FLOWER);assert.ok(s.drops[0].reserve)
  step(90)
  assert.ok(p.flower&&p.big)
  enemiesAt(s,[{x:p.x,y:p.y}])
  assert.ok(!p.big&&!p.flower)
})

test('Alle zwölf Figuren verfügen gleichzeitig über zwei eigene Feuerbälle und eigene Wurfposen',()=>{
  const {s}=classicRace('donut1',12)
  for(const [skin,p] of s.players.entries()){
    p.skin=skin;p.x=5;p.facing=skin%2?-1:1
    collectPower(s,p,FLOWER)
  }
  for(let n=0;n<3;n++){
    for(const p of s.players){
      p.use=true;item(s,p)
      assert.equal(pose(p,s.t).column,21)
      assert.equal(pose({...p,floor:-1},s.t).column,22)
      assert.equal(pose(p,s.t).dir,p.facing)
    }
    fireballs(s);s.t++
  }
  assert.equal(s.fireballs.length,24)
  assert.equal(new Set(s.fireballs.map(r=>r.id)).size,24)
  for(const p of s.players){
    const shots=s.fireballs.filter(r=>r.owner===p.slot)
    assert.deepEqual(shots.map(r=>r.slot),[9,8])
    assert.equal(shots[0].dir,p.facing)
    assert.equal(pose(p,p.shot+10).column,0)
    assert.ok(p.flower)
  }
})

test('Schuss startet abwärts, prallt am Boden ab und erlischt an der Röhrenwand',()=>{
  const {s,p,c}=classicRace('donut1')
  s.actors=[];p.x=2;collectPower(s,p,FLOWER)
  shoot(s,p)
  const r=s.fireballs[0]
  assert.equal(r.vy,-48);assert.equal(r.y*PY,16)
  const start=r.x
  for(let i=0;i<6;i++){fireballs(s);s.t++}
  assert.ok(Math.abs((r.x-start)*PX-18)<1e-8)
  fireballs(s);s.t++
  assert.equal(r.vy,48);assert.ok(r.y>0)
  fireballs(s);s.t++
  assert.equal(r.vy,44)
  const pipe=c.surfaces.find(a=>a.kind==='pipe'&&a.y>1&&a.bottom<=0)
  assert.ok(pipe)
  p.x=pipe.a-1;r.x=pipe.a+1/PX;r.y=3/PY;r.vy=-4
  fireballs(s);s.t++;fireballs(s)
  assert.equal(r.burst,s.t)
  shoot(s,p)
  assert.equal(s.fireballs.at(-1).slot,9)
})

test('Ein Drehsprung schießt nach vier und zwanzig Ticks in entgegengesetzte Richtungen',()=>{
  for(const dir of [-1,1]){
    const {s,p}=classicRace()
    p.x=5;p.facing=dir;p.spin=true;p.doubleAt=s.t
    collectPower(s,p,FLOWER)
    for(let i=0;i<20;i++){fireballs(s);s.t++}
    assert.deepEqual(s.fireballs.map(r=>[r.at-p.doubleAt,r.dir]),[[3,dir],[19,-dir]])
    s.fireballs=[]
    p.riding=true
    for(let i=0;i<20;i++){fireballs(s);s.t++}
    p.use=true;item(s,p)
    assert.equal(s.fireballs.length,0);assert.equal(p.tongue,s.t)
  }
})

test('Feuer erzeugt Münzen, verschont Käfer und Vulkanlotus und benötigt fünf Treffer für Chucks',()=>{
  for(const kind of ['koopa','buzzy','lotus','pitcher','chuck']){
    const {s,p,q,step}=classicRace('island2',2)
    collectPower(s,p,FLOWER);p.x=3;q.x=3
    const a={id:0,kind,age:1,x:3+4/PX,y:0}
    s.actors=[a]
    const chuck=['chuck','pitcher'].includes(kind)
    for(let i=1;i<=(chuck?5:1);i++){
      s.t=101+i*4
      shoot(s,p);fireballs(s)
      assert.equal(s.fireballs.at(-1).burst,s.t)
      if(chuck&&i<5)assert.equal(s.dead[0],undefined)
    }
    if(kind==='buzzy'||kind==='lotus')assert.equal(s.dead[0],undefined)
    else assert.equal(s.dead[0],s.t)
    if(kind==='koopa'){
      assert.equal(s.drops[0].item,'fireCoin')
      p.x=1;step()
      assert.equal(q.coins,1);assert.equal(p.coins,0)
    }else assert.equal(s.drops.length,0)
    assert.ok(!q.hit)
  }
})

test('Zwei gleichzeitige Treffer verwandeln einen ruhenden oder rollenden Panzer nur einmal in eine Münze',()=>{
  for(const key of ['loose','rolls']){
    const {s}=classicRace('island2',2)
    s.t=101;s.actors=[];s.loose=[]
    s[key]=[{x:3,y:0,kind:'green',at:s.t}]
    for(const p of s.players){
      p.x=3;collectPower(s,p,FLOWER);shoot(s,p,1)
    }
    fireballs(s)
    assert.equal(s[key].length,0)
    assert.deepEqual(s.drops.map(r=>r.item),['fireCoin'])
    assert.equal(s.fireballs.filter(r=>r.burst!=null).length,1)
  }
})

test('Kurzer Druck schießt, Halten löst die Reserve aus, Gehen plus Item den geladenen Schub',()=>{
  const {s,p}=classicRace()
  p.x=3;collectPower(s,p,6);collectPower(s,p,FLOWER)
  controls(p,{...idle(),use:true},s.t)
  run(s,18)
  assert.equal(s.fireballs.length,1);assert.equal(p.reserve,6)
  tick(s)
  assert.equal(p.reserve,0);assert.equal(s.drops[0].item,6)
  controls(p,idle(),s.t);tick(s)
  p.coins=5
  controls(p,{...idle(),walk:true,use:true},s.t);tick(s)
  assert.equal(p.coins,0);assert.ok(p.boost>s.t)
  assert.equal(s.fireballs.length,1)
})
