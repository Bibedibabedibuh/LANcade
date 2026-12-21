import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/jumpprix/index.mjs'
import {race,tick,rankings,result} from '../app/games/jumpprix/race.mjs'
import {blocks,controls,idle,LENGTH,active,surfaces} from '../app/public/jumpprix/course.js'
import {PartySeries} from '../app/series.mjs'

const roster=n=>Array.from({length:n},(_,i)=>({id:'h'+i,name:'Gast '+i,avatar:i}))
const fast=n=>Object.assign(race(roster(n)),{t:360})
const run=(s,n)=>{for(let i=0;i<n;i++)tick(s)}
function place(p,x,y=0){
  const b=blocks[Math.floor(x/30)]
  Object.assign(p,{x,y,v:8,vy:0,input:{...idle(),dir:1},floor:b.parts.find(a=>a.a<=x&&a.z>=x&&a.y===y)?.id??-1})
}
test('Startschranke, kurzer und langer Sprung, Luftsteuerung und Puffer',()=>{
  const s=race(roster(2)),[p,q]=s.players
  controls(p,{...idle(),dir:1},s.t);run(s,179);assert.equal(p.x,0)
  run(s,22);assert.equal(p.v,8)
  for(const a of [p,q]){place(a,3);a.edge=s.t+6;controls(a,{jump:true,dir:1},s.t)}
  controls(q,{jump:false,dir:1},s.t)
  run(s,22)
  assert.ok(p.y>2.2&&q.y<.1)
  controls(p,{jump:false,dir:-1},s.t)
  run(s,18);assert.ok(p.v<8&&p.v>0)
  controls(p,{jump:true,dir:1},s.t);run(s,8)
  assert.ok(p.vy>0)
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
  assert.equal(p.doubleAt,at);assert.ok(p.vy<3)
  run(s,18)
  assert.equal(surfaces[p.floor].kind,'express')
  assert.equal(surfaces[q.floor].kind,'roof')
  assert.equal(q.doubleAt,undefined)
  repeat();run(s,14);repeat()
  assert.equal(p.doubleAt,s.t)
})
test('Früher Absprung im Finale lässt sich über der letzten Lücke retten',()=>{
  const s=fast(2),[p,q]=s.players
  for(const a of [p,q]){
    place(a,768);a.edge=s.t+6;controls(a,{jump:true,dir:1},s.t)
  }
  run(s,35);controls(p,idle(),s.t);controls(p,{jump:true,dir:1},s.t)
  run(s,52)
  assert.ok(p.x>775.25&&p.floor>=0&&!p.falls)
  assert.equal(q.falls,1)
})
test('Zwei Wandkontakte öffnen das Trainingsband, unten bleibt der Durchgang frei',()=>{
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
      assert.ok(p.air&&p.vy>12)
    }
    run(s,57);assert.equal(surfaces[p.floor].kind,'express')
    run(s,36);assert.ok(p.x>q.x&&q.x>x+15)
    assert.ok(!p.falls&&!q.falls&&p.shortcuts===1)
})
function traverse(b,order,delay=4,boost=false){
  const s=fast(1),[p]=s.players
  place(p,b.x)
  let hold=0,started=false
  if(boost)p.boost=s.t+180
  while(p.x<b.x+30&&s.t<800){
    if(order&&!started&&p.x>=b.x+b.secret.launch){
      started=true;hold=s.t+16
    }
    if(p.wall&&s.t===p.grip-14+delay&&order.includes('R'))hold=s.t+10
    if(p.air&&!p.input.jump&&order[p.chain?.length||0]==='D'&&
       (order==='RDL'?s.t-p.wallAt>=16:p.vy<=1.5))hold=s.t+(order==='RDL'?8:16)
    if(!order&&p.floor>=0&&b.parts.some(a=>a.kind==='crate'&&a.a>p.x&&a.a-p.x<2.1))hold=s.t+23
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
test('Die beiden Enter-Tasten führen ohne Luftsprung zur obersten Plattform',()=>{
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
  assert.ok(Math.abs(rest[4].finish-rest[3].finish-.5)<.00001)
  assert.ok(Math.abs(rest[4].photoX-779.996)<1e-6)
  assert.equal(s.players.filter(a=>a.rank===2).length,0)
  run(s,39)
  for(const a of rest.slice(0,3))assert.ok(a.guard>s.t&&a.y===0&&a.falls===1)
  run(s,1201)
  assert.equal(s.phase,'finished')
  assert.deepEqual(result(s).places.slice(0,2),[[rest[3].id,rest[4].id],[]])
  assert.equal(result(s).dnfIds.length,10)
})
test('Kippschiene, Unterführung, Abklingzeit und Weichensteller',()=>{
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
  place(p,101,1.42);p.vy=-4;p.jumpAt=352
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
