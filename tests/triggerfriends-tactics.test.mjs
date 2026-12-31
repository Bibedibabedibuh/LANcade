import {cameraWheel,cameraStep,inFrame,wheelSlot} from '../app/public/triggerfriends/camera.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {PartySeries} from '../app/series.mjs'
import {tacticalMatch as match,tacticalTick as tick,tacticalView as view,tacticalInput as input} from '../app/games/triggerfriends/tactics.mjs'
import {navigation} from '../app/games/triggerfriends/bots.mjs'
import {createGame} from '../app/games/triggerfriends/index.mjs'
import {hudHistory} from '../app/public/triggerfriends/hud-events.js'
import {fits,trace,nearbySolids,solids} from '../app/public/triggerfriends/rules.js'
import {equipment,catalogue,available,cone,reach} from '../app/public/triggerfriends/operations.js'

const roster=n=>Array.from({length:n},(_,i)=>({id:'s'+i,team:i%2,name:'Unit'+i,avatar:i,online:true}))
const game=(mode=3,n=2,options={})=>match(roster(n),100,0,{mode,...options})
test('Tactical light rays match the full map with 12 players, zoom and destructible cover',()=>{
  const touching=[{x:14,y:0,radius:1},{l:-15,r:-13,t:0,b:1}]
  assert.deepEqual(nearbySolids(touching,0,0,13),touching)
  for(const mode of [3,4])for(let arena=0;arena<5;arena++){
    const s=match(roster(12),123,arena,{mode})
    for(const mask of [0,-1]){
      const all=solids(s.map,mask,mask)
      for(const {x,y,a} of s.players)for(const zoom of [false,true]){
        const range=reach({zoom}),near=nearbySolids(all,x,y,range)
        assert(near.length<all.length)
        for(let i=0;i<=300;i++){
          const angle=i/300*2*Math.PI,dx=Math.cos(a-cone+angle),dy=Math.sin(a-cone+angle)
          const d=angle<2*cone?range:2.2
          assert.equal(trace(near,x,y,dx,dy,d),trace(all,x,y,dx,dy,d))
        }
      }
    }
  }
})
function run(s,n){for(let i=0;i<n;i++)tick(s)}
function command(s,p,c){
  input(s,p,{seed:s.seed,tick:s.t,seq:p.seq+1,x:0,y:0,a:p.a,...c})
}
function use(s,p,n){
  for(let i=0;i<n;i++){
    if(i%8===0)command(s,p,{use:true})
    tick(s)
  }
}
function plant(s){
  run(s,s.buyTime*60)
  const p=s.players[1]
  Object.assign(p,s.targets[0])
  use(s,p,s.plantTime*60)
  assert.deepEqual(s.planted,s.targets[0])
  assert.equal(s.radio.text,'Bomb planted')
}

for(const mode of [3,4])for(let a=0;a<5;a++)test('Tactical '+mode+' / '+a+' · routing, spawn clearance, complete bot matches',()=>{
  for(const n of [2,6,12]){
    const s=match(roster(n).map(p=>({...p,level:1})),87+a,a,{mode,winTarget:3,switchAt:2})
    const nav=navigation(s)
    assert.equal(s.targets.length,2)
    // Even the smallest plant marker fits fully inside walkable space.
    for(const q of s.targets)assert(fits(s.blocks,q.x,q.y,mode===3?1.5:.8),s.map.name+' target '+n)
    assert.equal(s.map.entries.length,mode===4?2:0)
    for(const q of [...s.players,...s.targets,...s.map.entries,s.map.exit]){
      assert(fits(s.blocks,q.x,q.y),s.map.name+' '+n)
      assert(nav.route(q)[nav.cell(s.map.exit)]<30000)
    }
    while(s.phase!=='finished'&&s.t<50000)tick(s)
    assert.equal(s.phase,'finished')
    assert.equal(Math.max(...s.score),3)
    assert.equal(s.places.flat().length,n)
    assert(s.players.every(p=>p.role!==p.team))
    assert.equal(s.places[0].length,n/2)
  }
})
test('3D · cover, glazed panels and all map scales fit the server collision model',()=>{
  for(const mode of [3,4])for(let i=0;i<5;i++)for(const n of [2,6,12]){
    const {map:m}=match(roster(n),87,i,{mode})
    assert(m.crates.length<=31,m.name)
    assert.equal(m.windows+m.doors.length,m.crates.length)
    for(const [j,[x,y]] of m.crates.entries()){
      const where=m.name+' '+n+' #'+j
      for(const [u,v,w,d] of m.beams){
        assert(Math.abs(x-u)>=w/2+.499||Math.abs(y-v)>=d/2+.499,where+' wall')
      }
      for(const [u,v] of m.crates.slice(0,j))assert(Math.abs(x-u)>=.999||Math.abs(y-v)>=.999,where+' cover')
      for(const [u,v,w] of m.doors)assert(Math.abs(x-u)>=w/2+.499||Math.abs(y-v)>=.609,where+' door')
    }
  }
})
test('3D · nearby clients see equipped gear, recoil, reload and throw only when visible',()=>{
  const s=game(3,12),[p,q]=s.players
  q.cash=3200
  command(s,q,{action:'buy14'});command(s,q,{action:'buy10'})
  run(s,600)
  const remote=()=>view(s,p).players[1]
  Object.assign(p,{x:2,y:14,a:0})
  Object.assign(q,{x:5,y:14,a:0})
  assert.equal(remote().weapon,14)
  command(s,q,{fire:true});tick(s)
  assert.equal(remote().fired,s.t)
  command(s,q,{action:'reload'});tick(s)
  assert(remote().reloading)
  command(s,q,{action:'slot2'});tick(s)
  assert.equal(remote().weapon,20)
  assert(!remote().reloading)
  run(s,15);command(s,q,{action:'throw'});tick(s)
  assert.equal(remote().thrown.k,10)
  q.x=20
  for(const key of ['weapon','fired','reloading','thrown','x','y'])assert(!(key in remote()),key)
  q.x=5;run(s,14)
  assert.equal(remote().thrown,undefined)
  command(s,q,{action:'slot0'});tick(s)
  assert.equal(remote().weapon,11)
})
test('DE · A und B auf jeder Karte in allen drei Größen platzieren und entschärfen',()=>{
  for(let arena=0;arena<5;arena++)for(const n of [2,6,12])for(const site of [0,1]){
    const s=match(roster(n),100,arena,{mode:3})
    run(s,s.buyTime*60)
    const t=s.players.find(p=>p.id===s.carrier),ct=s.players.find(p=>!p.role)
    assert(Math.hypot(s.targets[0].x-s.targets[1].x,s.targets[0].y-s.targets[1].y)>4)
    Object.assign(t,s.targets[site])
    use(s,t,s.plantTime*60)
    assert.deepEqual(s.planted,s.targets[site],s.map.name+' / '+n+' / '+site)
    Object.assign(ct,s.planted)
    use(s,ct,s.defuseTime*60)
    assert.equal(s.radio.text,'Bomb defused')
    assert.equal(s.score[0],1)
  }
})
test('DE · use interruptions, kit, post-plant elimination, defuse before detonation',()=>{
  for(const kit of [false,true]){
    const s=game(),[ct,t]=s.players
    if(kit)command(s,ct,{action:'buy7'})
    run(s,600)
    Object.assign(t,s.targets[0])
    use(s,t,179);assert.equal(s.planted,null)
    command(s,t,{x:1});tick(s);assert.equal(t.work,0)
    use(s,t,180);assert(s.planted)
    t.alive=false
    Object.assign(ct,s.planted)
    use(s,ct,kit?239:479);assert.equal(s.stage,'live')
    tick(s);assert.equal(s.stage,'result');assert.equal(s.score[0],1)
    assert.match(s.reason,/entschärft/)
    assert.equal(s.radio.text,'Bomb defused')
  }
})
test('DE · bomb timeout takes priority after last attacker dies',()=>{
  const s=game()
  plant(s);s.players[1].alive=false
  run(s,2099);assert.equal(s.stage,'live')
  tick(s);assert.match(s.reason,/explodiert/)
  assert(view(s,s.players[0]).cues.some(c=>c[2]==='explosion'))
  assert.equal(s.score[1],1)
})
test('DE · loose bomb passes to a surviving terrorist',()=>{
  const s=game(3,4)
  run(s,600)
  const [,t,,other]=s.players
  t.alive=false;tick(s);assert(s.loose)
  Object.assign(other,s.loose);tick(s)
  assert.equal(s.carrier,other.id);assert.equal(s.loose,null)
})
test('DE and CS · timeout and elimination, money, role switch, shared positions',()=>{
  for(const mode of [3,4]){
    const s=game(mode,4,{winTarget:2,switchAt:1,roundTime:45})
    run(s,600+2700)
    const winner=mode-3
    assert.equal(s.score[winner],1)
    assert.equal(s.players[winner].cash,4050)
    run(s,180)
    assert(s.players.every(p=>p.team!==p.role&&p.cash===800))
    run(s,600)
    for(const p of s.players)if(p.team!==winner)p.alive=false
    run(s,181)
    assert.equal(s.phase,'finished')
    assert.deepEqual(s.places,[['s'+winner,'s'+(winner+2)],[],['s'+(1-winner),'s'+(3-winner)],[]])
  }
})
test('CS · both hostages required, escort interrupted on death, teammate can take over',()=>{
  const s=game(4,4),[a,,b]=s.players
  run(s,600)
  assert.deepEqual(s.civilians.map(q=>q.model),[0,1])
  Object.assign(a,s.civilians[0])
  use(s,a,24);assert.equal(s.civilians[0].leader,a.id)
  a.alive=false;tick(s);assert.equal(s.civilians[0].leader,null)
  for(const q of [...s.civilians]){
    Object.assign(b,{x:q.x,y:q.y})
    use(s,b,24);assert.equal(q.leader,b.id)
    Object.assign(q,s.map.exit);Object.assign(b,s.map.exit);tick(s)
    assert.equal(s.stage,s.rescued===1?'live':'result')
  }
  assert.equal(s.rescued,2);assert.equal(s.score[0],1)
  assert.equal(s.radio.text,'Hostages rescued')
})
test('CS · objective-only bot escorts on every map',()=>{
  for(const n of [2,6,12])for(let a=0;a<5;a++){
    const s=match(roster(n).map(p=>p.team?p:{...p,level:1}),87+a,a,{mode:4,winTarget:1})
    // An isolated escort exercise with inert invisible defenders.
    for(const p of s.players)if(p.team)Object.assign(p,{x:-20,y:-20})
    while(s.stage!=='result')tick(s)
    assert.equal(s.rescued,2,s.map.name+' '+n)
  }
})
test('Shop · prevent invalid or late orders, preserve survivors, rebuy after death',()=>{
  const s=game(),[a,b]=s.players
  command(s,a,{action:'buy4'});assert.equal(a.cash,800)
  command(s,b,{action:'buy7'});assert.equal(b.kit,false)
  command(s,a,{action:'buy6'});command(s,a,{action:'buy6'})
  assert.equal(a.cash,200);assert.equal(a.armor,100)
  command(s,b,{action:'buy10'})
  run(s,600)
  command(s,a,{action:'buy10',tick:s.liveAt-1});assert.equal(a.cash,200)
  b.alive=false;run(s,181);assert.equal(b.guns[0].k,11);assert.equal(a.armor,100)
  command(s,b,{action:'rebuy'});assert.deepEqual(b.utility,[10])
  command(s,a,{action:'quick'});assert(a.guns[1]);assert(a.cash>=0)
  assert(!available(s,a,100))
})
test('Firearms and utility · all purchasable items, fire and reload, pickup and drop',()=>{
  for(const w of catalogue(3,0).map(k=>equipment[k])){
    const s=game(),[p]=s.players
    p.cash=16000;command(s,p,{action:'buy'+w.id})
    assert.equal(p.cash,16000-w.price)
    run(s,600)
    if(w.mag){
      command(s,p,{fire:true});tick(s)
      assert.equal(p.guns[w.slot].ammo,w.mag-1)
      command(s,p,{action:'reload'});run(s,1+w.reload)
      assert.equal(p.guns[w.slot].ammo,w.mag)
      if(w.slot){command(s,p,{action:'drop'});tick(s);assert.equal(p.guns[1],null);use(s,p,1);assert.equal(p.guns[1].k,w.id)}
    }else if(p.utility.length){
      command(s,p,{action:'throw'});tick(s);assert.equal(s.grenades.length,1)
      run(s,46);assert.equal(s.grenades.length,0);assert(s.events.some(e=>e.type==='burst'))
    }
  }
})
test('Visibility · no enemy coordinates behind walls, smoke, closed doors or flash',()=>{
  const s=game(),[p,q]=s.players
  const sees=()=>view(s,p).players[1].x!=null
  run(s,600)
  Object.assign(p,{x:2,y:14,a:0});Object.assign(q,{x:5,y:14})
  assert(sees());p.flash=s.t+1;assert(!sees());p.flash=0
  s.zones.push({x:3,y:14,radius:1.2,k:9});assert(!sees());s.zones=[]
  q.x=16;assert(!sees())
  const [[x,y]]=s.map.doors
  Object.assign(p,{x,y:y-1.6,a:Math.PI/2});Object.assign(q,{x,y:y+1.6});assert(!sees())
  p.y=y-.8;tick(s);assert(sees())
  q.y=y+20;tick(s);assert(!sees());assert(view(s,p).marks.length)
  run(s,100);assert.equal(view(s,p).marks.length,0)
})
class Socket extends EventEmitter{
  readyState=1
  send(s){this.state=JSON.parse(s).state}
  cmd(type,value){this.emit('message',JSON.stringify({type,value}))}
  close(){this.readyState=3}
}
test('CS · ein Ausstieg während der Siegansage verbessert den Platz der Gegenseite nicht',()=>{
  for(const [size,quit,loserPoints] of [[2,1,3],[4,1,1],[4,2,1],[6,3,0]]){
    const players=roster(size),host=players[0],a=new Socket(),left=new Set()
    const series=new PartySeries(['triggerfriends','galopp'],new Set(['triggerfriends','galopp']),host.id)
    for(const p of players)series.choose(p,1)
    series.start()
    let now=0
    const results=[],room=createGame({host,session:true,clock:()=>now,onResult:r=>results.push(r)})
    try{
      for(const p of players)room.connect(p===host?a:new Socket(),p)
      a.cmd('mode',4);a.cmd('winTarget',1);a.cmd('buyTime',5);a.cmd('roundTime',45);a.cmd('start')
      now=50500;a.cmd('input')
      for(const p of players.filter(p=>p.team===1).slice(0,quit)){
        left.add(p.id)
        room.leave(p)
      }
      assert.equal(a.state.stage,'result')
      assert.match(a.state.verdict,/Orange gewinnt/)
      assert.equal(results.length,0)
      now=54000;a.cmd('input');a.cmd('input')
      assert.equal(results.length,1)
      const [result]=results
      assert.deepEqual(result.dnfIds,[...left])
      assert(!result.places.flat().some(id=>left.has(id)))
      series.finish(result,players.map(p=>p.id),left)
      for(const p of players){
        const row=series.history[0].results.find(r=>r.id===p.id)
        assert.equal(row.status,left.has(p.id)?'quit':'finished')
        assert.equal(row.points,left.has(p.id)?0:p.team===1?5:loserPoints)
        if(p.team===0)assert.equal(row.place,1+size/2)
      }
    }finally{room.close()}
  }
})
test('DE · Vorzeitige Aufgabe, Bot und kurze Unterbrechung beim Sieg zählen unterschiedlich',()=>{
  const players=roster(8)
  players[2].level=1
  const s=match(players,100,0,{mode:3,winTarget:1,roundTime:45})
  const [leaver,bot,offline,late]=s.players.filter(p=>p.team===0)
  leaver.dnf=true;leaver.alive=false
  run(s,s.buyTime*60)
  s.t=s.until-1;tick(s)
  assert.equal(s.winner,0)
  offline.online=false;late.dnf=true
  run(s,180)
  assert.deepEqual(s.places,[[bot.id,offline.id],[],[],['s1','s3','s5','s7'],[],[],[]])
})
test('DE · gewinnt die Bombe nach dem Ausstieg des letzten Angreifers, bleibt Platz eins frei',()=>{
  const s=game(3,2,{winTarget:1})
  plant(s)
  s.players[1].alive=false;s.players[1].dnf=true
  run(s,2100+180)
  assert.equal(s.winner,1)
  assert.deepEqual(s.places,[[],['s0']])
})
test('Room · host-only settings, session result once after match, no practice points',()=>{
  for(const practice of [false,true]){
    let now=0
    const [host,guest]=roster(2),a=new Socket(),b=new Socket(),results=[]
    const room=createGame({host,session:!practice,onResult:r=>results.push(r),clock:()=>now})
    try{
      room.connect(a,host)
      if(practice)a.emit('message',JSON.stringify({type:'add',level:1}))
      else room.connect(b,guest)
      b.cmd('winTarget',3);a.cmd('winTarget',-1)
      assert.equal(a.state.winTarget,5)
      a.cmd('winTarget',1);a.cmd('roundTime',45);a.cmd('start')
      now=100000;a.cmd('input');a.cmd('input')
      assert.equal(room.status().phase,'finished')
      assert.equal(results.length,practice?0:1)
      if(!practice){assert.deepEqual(results[0].participants,['s0','s1']);assert.deepEqual(results[0].places,[['s0'],['s1']])}
    }finally{room.close()}
  }
})

test('Landmarks block movement and shots in every scale without occupying an objective',()=>{
  for(const mode of [3,4])for(let arena=0;arena<5;arena++)for(const n of [2,6,12]){
    const {map:m,blocks}=match(roster(n),87,arena,{mode})
    assert.equal(m.features.length,3)
    const start=m.beams.length-m.features.length
    for(const [j,[x,y,w,d]] of m.beams.slice(start).entries()){
      const where=m.name+' '+n+' '+m.features[j]
      assert(!fits(blocks,x,y),where)
      for(const [u,v,width,depth] of m.beams.slice(0,start+j))
        assert(Math.abs(x-u)>=(w+width)/2-1e-6||Math.abs(y-v)>=(d+depth)/2-1e-6,where)
      const block=blocks[4+start+j]
      assert(Math.abs(trace([block],x-w/2-1,y,1,0,w+2)-1)<1e-5,where)
      for(const p of [...m.targets,m.exit])assert(fits([block],p.x,p.y,.49),where)
    }
  }
})

test('HUD transitions belong only to the same watched player and round',()=>{
  const snap=(hp,slot,watching='alpha',round=1)=>({watching,seed:1,round,stage:'live',t:52,
    players:['alpha','beta'].map(id=>({id,alive:true,hp,armor:60,slot,weapon:slot?4:0,utility:[]}))})
  const first=snap(100,0),second=snap(65,1)
  const memory=hudHistory(first,second,{})
  assert.equal(memory.hp,100)
  assert.equal(memory.damage,52)
  assert.equal(memory.swap,52)
  assert.deepEqual(hudHistory(second,snap(65,1,'beta'),memory),{})
  assert.deepEqual(hudHistory(second,snap(65,1,'alpha',2),memory),{})
})

test('Mausrad wechselt belegte Slots, Strg zoomt, Umschalt neigt auch bei horizontalen Radereignissen',()=>{
  const v={scale:1,targetPitch:23.55,pitch:23.55,last:0}
  cameraWheel(v,{deltaY:-120},800)
  assert.equal(v.scale,1)
  assert.equal(wheelSlot({guns:[{},null,{}],slot:0},120),'slot2')
  assert.equal(wheelSlot({guns:[{},{},{}],slot:0},-120),'slot2')
  assert.equal(wheelSlot({bag:[[],[],[]],index:2},120),'slot0')
  assert.equal(wheelSlot({bag:[[]],index:0},120),'')
  cameraWheel(v,{deltaY:-120,ctrlKey:true},800)
  assert.equal(Math.round(v.scale*100),114)
  cameraWheel(v,{deltaX:120,deltaY:0,shiftKey:true},800)
  assert.equal(v.targetPitch,20.55)
  cameraStep(v,16,false)
  assert(v.pitch>20.55&&v.pitch<23.55)
  for(let i=0;i<8;i++)cameraWheel(v,{shiftKey:true,deltaY:250},800)
  cameraStep(v,32,true)
  assert.equal(v.pitch,0)
  cameraWheel(v,{deltaY:-2000,ctrlKey:true},800)
  assert.equal(v.scale,1.98)
  assert(!inFrame({x:0,y:0,cameraScale:v.scale},{x:0,y:4},24))
  cameraWheel(v,{deltaY:2000,ctrlKey:true},800)
  assert.equal(v.scale,1)
  assert(inFrame({x:0,y:0,cameraScale:v.scale},{x:0,y:4},24))
})

test('Gebäude · Fassaden bleiben auch bei offenen Türen und zerstörter Deckung gesperrt',async()=>{
  const {solids}=await import('../app/public/triggerfriends/rules.js')
  for(const mode of [3,4])for(let i=0;i<5;i++)for(const n of [2,6,12]){
    const {map}=match(roster(n),17,i,{mode})
    const blocks=solids(map,-1,-1)
    for(const [x,y,w,d] of map.beams.slice(0,map.wallCount)){
      assert(!fits(blocks,x,y))
      for(const sign of [-1,1]){
        assert(!fits(blocks,x+sign*(w/2+.42),y))
        assert(!fits(blocks,x,y+sign*(d/2+.42)))
      }
    }
  }
})

for(const mode of [3,4])test('Bots · kein Schuss außerhalb von Kamera, Sichtkegel oder Waffenzoom '+mode,()=>{
  const seats=roster(2)
  seats[1].level=2
  const s=match(seats,41,0,{mode}),[human,bot]=s.players
  s.stage='live';s.until=5000;s.liveAt=0
  s.blocks=[];s.map.doors=[];s.map.wallCount=0
  Object.assign(human,{x:10,y:10,a:Math.PI/2})
  Object.assign(bot,{x:10,y:18,a:-Math.PI/2,utility:[]})
  const wait=(n,y,params={})=>{
    for(let i=0;i<n;i++){
      bot.x=10;bot.y=y
      command(s,human,{a:Math.PI/2,cameraScale:1,...params})
      tick(s)
      assert.equal(bot.fired,-100,'Tick '+s.t)
    }
  }
  wait(26,18)
  wait(24,15,{cameraScale:1.75})
  wait(20,15,{zoom:true})
  wait(20,15,{a:-Math.PI/2})
  wait(8,15)
  for(let j=0;j<20&&bot.fired<0;j++)tick(s)
  assert(bot.fired>=0)
  const fired=bot.fired
  for(let j=0;j<24;j++){
    bot.y=18
    command(s,human,{cameraScale:1.9})
    tick(s)
  }
  assert.equal(bot.fired,fired)
})

test('DE und CS · Reaktionszeit und Feuerpausen gegen Menschen nach Bot-Stärke',()=>{
  for(const mode of [3,4])for(const [level,delay,burst,pause] of [[0,48,2,34],[1,33,3,28],[2,21,5,15]]){
    const seats=roster(2)
    seats[1].level=level
    const s=match(seats,41,0,{mode}),[human,bot]=s.players
    Object.assign(s,{stage:'live',until:5000,liveAt:0,blocks:[]})
    s.map.doors=[]
    Object.assign(human,{x:10,y:10,a:0,hp:1000})
    Object.assign(bot,{x:15,y:10,a:Math.PI,utility:[],slot:1})
    bot.guns[1]={k:4,ammo:30,stock:90}
    const shots=[]
    for(let i=0;i<120;i++){
      tick(s)
      if(bot.fired===s.t)shots.push(s.t)
    }
    assert.equal(shots[0],delay+1)
    assert.equal(shots[burst]-shots[burst-1],pause)
  }
})

test('Mercato · ein Spieler und elf Bots, Sicht nach dem letzten Schritt des Ticks',()=>{
  const players=roster(12).map((p,i)=>({...p,level:i?i%3:undefined}))
  const s=match(players,740,2,{mode:4,buyTime:5,roundTime:45,winTarget:2,switchAt:1})
  const human=s.players[0]
  // Start one bot in the open approach so this test always exercises a duel.
  Object.assign(human,{x:12,y:23,a:0})
  Object.assign(s.players[1],{x:16,y:23,a:Math.PI})
  let shots=0
  while(s.phase!=='finished'&&s.t<22000){
    if(human.alive&&s.stage==='live'&&s.t%6===0){
      const toward=human.x<s.map.W/2?0:Math.PI
      command(s,human,{x:Math.cos(toward),y:.58*Math.sin(s.t/68),a:toward+.78*Math.sin(s.t/95),
        cameraScale:s.t%520<100?1.55:1,zoom:s.t%310<70,pitch:24})
    }
    tick(s)
    for(const bot of s.players)if(bot.target===human.id&&bot.fired===s.t&&human.alive){
      shots++
      assert(view(s,human).players.find(q=>q.id===bot.id).x!=null,'Hidden bot at '+s.t)
      assert(inFrame(human,bot,32*(human.zoom?.71:1)))
    }
  }
  assert(shots>0)
  assert.equal(s.phase,'finished')
})

for(const mode of [3,4])test('Friendly Fire · Durchschuss, Teamabschuss ohne Prämie und Granaten in '+mode,()=>{
  for(const friendlyFire of [0,1]){
    const s=game(mode,4,{friendlyFire}),[a,b,c]=s.players
    s.stage='live';s.until=9999;s.liveAt=0
    Object.assign(a,{x:2,y:14,a:0})
    Object.assign(c,{x:3,y:14,hp:1})
    Object.assign(b,{x:5,y:14})
    const cash=a.cash
    command(s,a,{fire:true});tick(s)
    assert.equal(view(s,a).friendlyFire,friendlyFire)
    assert.equal(c.alive,!friendlyFire)
    assert.equal(b.hp<100,!friendlyFire)
    assert.equal(a.cash,cash)
    assert.equal(a.kills,0)
    if(friendlyFire)assert.equal(a.damage,0)
    c.alive=true;c.hp=100
    s.grenades.push({owner:a,x:c.x,y:c.y,k:8,until:s.t})
    command(s,a,{fire:false});tick(s)
    assert.equal(c.hp,friendlyFire?28:100)
  }
})
test('Schrot · acht getrennte Flugbahnen mit nur einem Schussgeräusch',()=>{
  const s=game(),[a,b]=s.players
  s.stage='live';s.until=9999;s.liveAt=0
  Object.assign(a,{x:2,y:14,a:0})
  Object.assign(b,{x:30,y:31})
  a.guns[1]={k:3,ammo:8,stock:20};a.slot=1
  command(s,a,{fire:true});tick(s)
  const data=view(s,a),shots=data.events.filter(e=>e.type==='shot')
  assert.equal(shots.length,1)
  assert.equal(shots[0].pellets.length,7)
  assert.equal(data.cues.filter(e=>e[2]==='shot').length,1)
  assert(!view(s,b).events.some(e=>e.type==='shot'))
})

test('CS · separate approaches, direct support and role swap for all five maps',()=>{
  for(let arena=0;arena<5;arena++)for(const n of [2,6,12]){
    const s=match(roster(n).map(p=>({...p,level:1})),87+arena,arena,{mode:4,switchAt:1,winTarget:3})
    for(let round=1;round<=2;round++){
      assert.equal(s.round,round)
      const ct=s.players.filter(p=>!p.role),defenders=s.players.filter(p=>p.role)
      const [north,south]=s.map.entries
      assert(north.y<s.map.H/2&&south.y>s.map.H/2)
      const count=n===2?0:n===6?1:2
      for(const entry of [north,south])assert.equal(ct.filter(p=>p.entry===entry).length,count)
      assert(ct.some(p=>!p.entry))
      assert(defenders.every(p=>!p.entry))
      assert(view(s,ct[0]).players.every(p=>!('entry' in p)))
      s.t=s.until-1;tick(s)
      // No new route after contact with an objective or expiry of the opening.
      if(n>2){
        const [p,q]=ct
        Object.assign(p,s.targets[0],{next:0})
        tick(s)
        assert(!p.entry)
        s.t=s.liveAt+12*60;q.next=0
        tick(s)
        assert(!q.entry)
      }
      s.t=s.until-1;tick(s)
      s.t=s.until-1;tick(s)
    }
  }
})

test('12 bots · both warehouse doors and all three market bridges get used',()=>{
  for(const arena of [0,2])for(const level of [0,1,2]){
    const s=match(roster(12).map(p=>({...p,level})),444,arena,{mode:4})
    const crossing=new Map()
    s.t=s.until-1
    for(let i=0;i<1200&&crossing.size<6;i++){
      tick(s)
      for(const p of s.players)if(!p.role&&p.alive&&!crossing.has(p.id)&&p.x*56/s.map.W>(arena?27:23)){
        crossing.set(p.id,p.y*28/s.map.H)
      }
    }
    const doors=arena?[[4,7.4],[13,16.4],[22,25.4]]:[[9,12],[16,19]]
    assert.equal(crossing.size,6)
    for(const [a,b] of doors){
      assert([...crossing.values()].filter(y=>y>a&&y<b).length>=2,s.map.name+' level '+level+' entry '+a)
    }
  }
})
