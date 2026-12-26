import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {randomUUID} from 'node:crypto'
import {match,step,shoot,place,standings,result,giveUp} from '../app/games/rtminigolf/match.mjs'
import {createGame} from '../app/games/rtminigolf/index.mjs'
import {remaining} from '../app/games/rtminigolf/routes.mjs'
import {courses,HZ,tours} from '../app/public/rtminigolf/courses.js'
import {cup,launch,fly,speed,blocked,preview} from '../app/public/rtminigolf/flight.js'
import {PartySeries} from '../app/series.mjs'
import {Dashboard} from '../app/dashboard.mjs'

const roster=n=>Array.from({length:n},(_,i)=>({id:'player-'+i,name:'Test '+i,avatar:i}))
const tick=(m,n)=>{for(let i=0;i<n;i++)step(m)}
const cmd=(m,p,angle=0,power=70)=>({round:m.round,hole:m.hole,version:p.version,angle,power})
function start(n=2){
  const m=match(roster(n),5)
  tick(m,360)
  return m
}
function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
for(let n=2;n<=12;n++)test(n+' humans start together, no random displacement, three holes, shared place',()=>{
  const m=start(n)
  for(const p of m.players)assert(shoot(m,p,cmd(m,p,27,90)))
  tick(m,540)
  assert.equal(m.phase,'break')
  assert(m.players.every(p=>p.holed&&p.banked===1&&p.shots===1))
  assert.equal(new Set(m.players.map(p=>p.elapsed)).size,1)
  for(let i=1;i<=2;i++){
    while(m.phase!=='playing')step(m)
    for(const p of m.players)assert(giveUp(m,p,cmd(m,p)))
    step(m)
  }
  assert.equal(m.phase,'finished')
  assert.equal(result(m.players).places[0].length,n)
})
test('input is versioned across contact, holes and rematch, power bounds and 10 stroke limit',()=>{
  const m=start(),p=m.players[0],old=cmd(m,p,0,3)
  for(const bad of [{power:101},{power:-1},{power:3.5},{angle:NaN},{angle:361},{round:4},{hole:1}])
    assert(!shoot(m,p,{...old,...bad}))
  assert(shoot(m,p,old))
  assert(!shoot(m,p,old))
  tick(m,60)
  assert(!shoot(m,p,old))
  for(let n=2;n<=10;n++){
    assert(shoot(m,p,cmd(m,p,0,3)))
    tick(m,60)
  }
  assert.equal(p.total,11)
  assert(!shoot(m,p,cmd(m,p)))
})
test('12 shots, simultaneous rim contact and interrupted aim on the final tick',()=>{
  const m=start(12)
  m.players.forEach(p=>assert(shoot(m,p,cmd(m,p))))
  tick(m,121)
  for(const p of m.players)Object.assign(p,{rolling:false,x:245+52*p.slot,y:650,vx:0,vy:0,shots:2})
  step(m) // separate all pairs before arranging the last contacts
  const [,a,,,b,,c,,d]=m.players
  m.tick=m.limit-1
  // A slow ball gets the final push while the shooter stays outside the cup.
  Object.assign(a,{shots:3,x:1369.5,y:401})
  Object.assign(b,{x:1341.3,y:401,rolling:true,vx:92})
  Object.assign(c,{x:900,y:580,rolling:true,vx:400})
  Object.assign(d,{x:929,y:580})
  const old=cmd(m,d)
  step(m)
  assert.equal(m.phase,'break')
  assert.equal(a.holed,true)
  assert.equal(a.total,3)
  assert.equal(a.ice,1)
  assert.equal(b.assists,1)
  assert(!b.holed)
  assert.equal(b.rest,Math.round(1390-b.x))
  assert(d.version>old.version)
  assert(!shoot(m,d,old))
  assert.equal(d.shots,2)
  assert.equal(d.x,929)
  const ranks=standings(m.players)
  assert.equal(ranks[0].id,a.id)
  assert.equal(ranks[1].id,b.id)
  assert.equal(ranks[2].id,d.id)
  assert.equal(ranks[3].id,c.id)
})
test('contact cooldown and protected aiming after two hits, rolling does not lock other players',()=>{
  const m=start(3),[a,b,c]=m.players
  Object.assign(a,{x:720,y:620})
  Object.assign(b,{x:828,y:620})
  tick(m,200)
  function bump(){
    Object.assign(a,{x:800,y:620,rolling:true,vx:100,launched:1,shots:1})
    Object.assign(b,{x:828,y:620,rolling:false,launched:1,shots:1})
    step(m)
  }
  const old=cmd(m,b)
  bump()
  assert(!shoot(m,b,old))
  assert(b.rolling&&b.ghost===m.tick+54)
  assert(shoot(m,c,cmd(m,c)))
  tick(m,100)
  assert(!b.rolling)
  bump()
  tick(m,100)
  assert(b.shield>m.tick)
  assert(shoot(m,b,cmd(m,b)))
  assert.equal(b.shield,0)
})
test('first crossing switches the gate for four seconds, no timer extension',()=>{
  const m=start(3)
  m.hole=1
  const [a,b]=m.players
  Object.assign(a,{x:1069,y:448,vx:350,rolling:true,shots:1})
  step(m)
  assert.equal(a.vy,0)
  assert.equal(m.gate,481)
  Object.assign(b,{x:1069,y:448,vx:350,rolling:true,shots:1})
  step(m)
  assert(b.vy< -180)
  assert.equal(m.gate,481)
  tick(m,480)
  assert(m.tick>m.gate)
})
test('water reset uses safe shore, keeps the shot, blocked routes cost distance',()=>{
  const m=start(),p=m.players[0]
  m.hole=1
  Object.assign(p,{x:300,y:448,safe:{x:300,y:448}})
  assert(shoot(m,p,cmd(m,p,4,80)))
  tick(m,80)
  assert(p.reset>m.tick)
  tick(m,144)
  assert.equal(p.shots,1)
  assert(!p.rolling&&!p.reset)
  assert(p.x<453)
  assert(remaining(1,{x:1250,y:481})>Math.hypot(140,149))
  for(const [i,c] of courses.entries())assert(Number.isFinite(remaining(i,{x:c.tee[0],y:c.tee[1]})))
})
test('slow cup, rim deflection, overshoot, slope and band damping',()=>{
  const p={x:1366,y:401,vx:260,vy:0}
  assert.equal(cup(p,0),'cup')
  assert.equal(cup({x:1370,y:412,vx:230,vy:0},0),'cup')
  const fast={x:1366,y:401,vx:390,vy:0}
  assert.equal(cup(fast,0),'rim')
  assert(fast.vx<0)
  assert.equal(cup({x:1378,y:421,vx:260,vy:0},0),'rim')
  assert.equal(cup({x:1379,y:401,vx:95,vy:0},0),'cup')
  assert.notEqual(cup({x:1379,y:401,vx:660,vy:0},0),'cup')
  Object.assign(p,{x:700,y:702})
  launch(p,90,90)
  assert.equal(fly(p,0,false),'bank')
  assert(p.vy<0&&speed(p)<700)
  Object.assign(p,{x:760,y:210})
  launch(p,0,50);fly(p,2,false)
  assert(p.vy<0&&p.vx>448)
})
test('reproducible mixed bots and 1 + 11, bounded score and valid rest distance',()=>{
  function play(seed){
    const people=roster(12)
    people.forEach((p,i)=>{if(i)p.level=i%3})
    const m=match(people,1,80,rng(seed))
    for(let i=0;i<300*HZ&&m.phase!=='finished';i++){
      const p=m.players[0]
      if(m.phase==='playing'&&!p.done)giveUp(m,p,cmd(m,p))
      step(m)
    }
    assert.equal(m.phase,'finished')
    assert(m.players.every(p=>p.cards.length===3&&p.total<=33&&Number.isFinite(p.rest)))
    assert(m.players.filter(p=>p.level===2).some(p=>p.holes===3))
    assert.deepEqual(result(m.players).participants,['player-0'])
    return m.players.map(p=>p.cards)
  }
  assert.deepEqual(play(111),play(111))
})
test('three distinct nine-hole tours, reachable greens, all three bot levels',()=>{
  assert.equal(new Set(tours.slice(1,4).flatMap(t=>t.holes)).size,27)
  assert.equal(new Set(tours.flatMap(t=>t.holes)).size,courses.length)
  for(let tour=1;tour<=3;tour++){
    const holes=tours[tour].holes
    assert.equal(holes.length,9)
    for(const id of holes){
      const {tee:[x,y],theme}=courses[id]
      assert.equal(theme??0,tour-1)
      assert(Number.isFinite(remaining(id,{x,y})))
    }
    const m=match(roster(3).map((p,level)=>({...p,level})),1,80,rng(388),{tour,contacts:false})
    const order=new Set()
    for(let i=0;i<9*90*HZ&&m.phase!=='finished';i++){
      order.add(m.hole)
      step(m)
    }
    assert.deepEqual([...order],holes)
    assert.equal(m.phase,'finished')
    for(const p of m.players){
      assert.equal(p.cards.length,9)
      assert(Number.isFinite(p.rest))
    }
    assert.equal(m.players[2].holes,9)
  }
})
test('harbor mat accepts free coordinates only before the first shot and only on this hole',()=>{
  const m=match(roster(2),7,60,rng(1),{tour:5}),[p,q]=m.players
  const move={...cmd(m,p,-90,70),tee:{x:1431,y:673}}
  assert(place(m,p,move))
  assert.equal(p.x,1431)
  assert.equal(p.y,673)
  assert.equal(p.shots,0)
  assert.equal(q.x,1340)
  assert(!shoot(m,p,move))
  tick(m,360)
  for(const tee of [null,{}, {x:1224,y:665},{x:1300,y:728},{x:NaN,y:680},{x:1350,y:'666'}]){
    assert(!place(m,p,{...move,tee}))
    assert(!shoot(m,p,{...move,tee}))
  }
  assert(!place(m,p,{...move,round:6}))
  assert(!place(m,p,{...move,hole:1}))
  assert(!place(m,p,{...move,version:0}))
  assert(shoot(m,p,{...move,power:4,tee:{x:1455,y:727}}))
  tick(m,HZ)
  assert(!p.rolling)
  assert.equal(p.x,1455)
  assert(!place(m,p,{...cmd(m,p),tee:move.tee}))
  assert(!shoot(m,p,{...cmd(m,p),tee:move.tee}))
  const other=start()
  assert(!shoot(other,other.players[0],{...cmd(other,other.players[0]),tee:move.tee}))
})
test('both channels carry six balls each under the harbor, even with contacts, with finite distances',()=>{
  for(const contacts of [true,false]){
    const m=match(roster(12),4,60,rng(12),{tour:5,contacts})
    tick(m,360)
    for(const p of m.players){
      const b=p.slot%2
      assert(shoot(m,p,{...cmd(m,p,-90,b?70:60),tee:{x:b?1440:1235,y:688}}))
    }
    const seen=new Set()
    for(let i=0;i<6*HZ;i++){
      step(m)
      for(const p of m.players)if(p.transit){
        seen.add(p.slot)
        assert(p.inside&&!p.contact)
        assert.equal(p.transit.index,p.slot%2)
        assert(Number.isFinite(remaining(m.hole,p)))
      }
    }
    assert.equal(seen.size,12)
    for(const p of m.players){
      assert(!p.rolling&&!p.inside&&p.x<590)
      assert.equal(p.holed,!!(p.slot%2))
      assert(remaining(m.hole,p)<500)
      if(!p.holed)assert(shoot(m,p,cmd(m,p,-89.25,37)))
    }
    tick(m,4*HZ)
    assert(m.players.every(p=>p.holed))
  }
})
test('harbor bots finish with bounded scores and a finite rest distance',()=>{
  for(const contacts of [false,true]){
    const m=match(roster(12).map((p,i)=>({...p,level:i%3})),1,60,rng(234),{tour:5,contacts})
    tick(m,64*HZ)
    assert.equal(m.phase,'finished')
    assert(m.players.every(p=>p.total<=11&&Number.isFinite(p.rest)))
    assert(m.players.filter(p=>p.level===2).every(p=>p.holed))
  }
})
test('obstacle sampler and theme courses share the same playable obstacles',()=>{
  assert.deepEqual(tours[4].holes,[3,11,22])
  for(const tour of tours.slice(1,4)){
    const list=tour.holes.map(h=>courses[h])
    for(const kind of ['mills','tunnel','ramp'])assert(list.some(c=>c[kind]))
  }
})
test('jump distance, water landing, dry reset and no mid-air collisions',()=>{
  for(const id of [5,14,22]){
    const c=courses[id]
    for(const power of [68,90]){
      const m=start(),[a,b]=m.players
      m.hole=id
      Object.assign(a,{x:c.tee[0],y:c.tee[1]})
      assert(shoot(m,a,cmd(m,a,c.angle,power)))
      for(let i=0;i<120&&!a.z;i++)step(m)
      assert(a.z>0)
      const shore={...a.safe}
      assert(shore.x<c.ramp.x)
      if(power===90){
        while(a.x<c.pool[2]-4&&a.z)step(m)
        assert(a.z>0)
        Object.assign(b,{x:c.pool[2]+18,y:a.y,shots:1,launched:0})
        step(m)
        assert.equal(b.rolling,false)
        assert.equal(a.contact,false)
      }
      for(let i=0;i<120&&a.z;i++)step(m)
      assert.equal(a.z,0)
      if(power===68){
        assert.equal(a.splashes,1)
        tick(m,144)
        assert.deepEqual([a.x,a.y],[shore.x,shore.y])
        assert.equal(a.shots,1)
      }else{
        assert.equal(a.splashes,0)
        assert(a.x>c.pool[2])
        assert(m.events.some(e=>e.type==='land'))
      }
    }
  }
})
test('guide tunnels accept slow shots in both directions and reject side entry',()=>{
  for(const id of [4,11,15,19]){
    const t=courses[id].tunnel
    for(const sign of [-1,1]){
      const x=sign>0?t.x:t.endX,y=sign>0?t.y:t.endY
      const p={x:x-sign*t.ux*6,y:y-sign*t.uy*6}
      launch(p,Math.atan2(sign*t.uy,sign*t.ux)*180/Math.PI,12)
      const events=[]
      for(let i=0;i<500&&p.rolling;i++){
        const event=fly(p,id,false,i)
        if(event)events.push(event)
        if(event==='exit')break
      }
      assert.deepEqual(events,['tunnel','exit'])
      assert(Math.hypot(p.x-x,p.y-y)>t.len)
      assert(!p.inside)
    }
    const r=t.width+33
    const p={x:(t.x+t.endX)/2-r*t.uy,y:(t.y+t.endY)/2+r*t.ux}
    launch(p,Math.atan2(-t.ux,t.uy)*180/Math.PI,40)
    assert.equal(fly(p,id,false),'bank')
    assert(!p.inside)
  }
})
test('sail phase is shared by preview, host and simultaneous players on both approaches',()=>{
  for(const id of [3,6,9,20])for(const windmill of courses[id].mills){
    for(const closed of [true,false]){
      let n=1
      while(n<400&&blocked(windmill,n)!==closed)n++
      assert(n<400)
      for(const sign of [-1,1]){
        const {x,y}=windmill,p={x:x-sign,y}
        const points=preview(p,id,sign===1?0:180,60,0,n-1)
        launch(p,sign===1?0:180,60)
        assert.equal(fly(p,id,false,n),closed?'blade':'pass')
        assert.deepEqual(points[0],[p.x,p.y])
        assert.equal(Math.sign(p.vx),closed?-sign:sign)
      }
    }
  }
  const m=match(roster(12),1,80,rng(11),{tour:4,contacts:false})
  tick(m,360)
  for(const p of m.players)assert(shoot(m,p,cmd(m,p,0,85)))
  tick(m,125)
  assert.equal(new Set(m.players.map(p=>p.x)).size,1)
  assert.equal(m.events.filter(e=>['blade','pass'].includes(e.type)).length,12)
})
test('ice, felt and sand change runout, open edges drop balls',()=>{
  function roll(hole,x,y){
    const p={x,y}
    launch(p,0,20)
    while(p.rolling)fly(p,hole,false)
    return p.x-x
  }
  assert(roll(11,470,490)>roll(9,220,490))
  assert(roll(19,470,490)<roll(9,220,490))
  for(const id of [5,8,16,22]){
    const [x,y,u,v]=courses[id].water[0]
    const p={x:(x+u)/2,y:(y+v)/2+1}
    launch(p,-90,45)
    assert.equal(fly(p,id,false),'water')
  }
})
test('no contacts means no displacement, interrupted aim, assist or shared gate change',()=>{
  const m=match(roster(2),1,80,rng(42),{contacts:false})
  tick(m,560)
  const [a,b]=m.players
  Object.assign(a,{x:800,y:620,rolling:true,vx:400,launched:1,shots:1})
  Object.assign(b,{x:828,y:620,launched:1,shots:1})
  const before=cmd(m,b)
  tick(m,24)
  assert(a.x>b.x)
  assert.equal(b.x,828)
  assert.equal(b.helper,null)
  assert(shoot(m,b,before))
  m.hole=1
  for(const p of [a,b]){
    Object.assign(p,{x:1069,y:448,vx:350,vy:0,rolling:true,shots:1})
    step(m)
    assert.equal(p.vy,0)
    assert.equal(p.gate,m.tick+480)
  }
  assert.equal(m.gate,0)
})
test('shared places skip next rank, bots occupy places but get no Prio points',()=>{
  const players=roster(5)
  players.forEach((p,i)=>Object.assign(p,{holes:3,total:[7,7,9,10,11][i],rest:0,elapsed:1000}))
  players[1].level=1
  players[4].dnf=true
  const outcome=result(players)
  assert.deepEqual(outcome.places,[['player-0','player-1'],[],['player-2'],['player-3']])
  const s=new PartySeries(['rtminigolf','rtminigolf'],new Set(['rtminigolf']),'player-0')
  for(const p of players)if(p.level==null)s.choose(p,0)
  s.start(s.players.keys())
  assert(s.finish(outcome))
  assert(!s.finish(outcome))
  assert.deepEqual(s.history[0].awards.map(a=>[a.id,a.points]),[['player-0',10],['player-2',2]])
})
class Peer extends EventEmitter{
  readyState=1
  bufferedAmount=0
  send(s){this.last=JSON.parse(s)}
  command(msg){this.emit('message',JSON.stringify(msg))}
  close(){this.readyState=3;this.emit('close')}
}
test('score modes, ties, bots, DNF and full penalties',()=>{
  const players=roster(5)
  for(const [i,p] of players.entries())Object.assign(p,{
    total:[6,8,8,7,1][i],elapsed:[5000,3500,3500,4550,55][i],holes:3,rest:0,done:true
  })
  players[2].level=1
  players[4].dnf=true
  const ids=players.map(p=>p.id)
  assert.deepEqual(result(players).places,[[ids[0]],[ids[3]],[ids[1],ids[2]]])
  const outcome=result(players,'time')
  assert.deepEqual(outcome.places,[[ids[1],ids[2]],[],[ids[3]],[ids[0]]])
  assert.deepEqual(outcome.dnfIds,[ids[4]])
  assert(!outcome.participants.includes(ids[2]))
  const m=match(roster(2),1,60,rng(1),{scoring:'time'})
  tick(m,3*HZ)
  const [a,b]=m.players
  assert(giveUp(m,a,cmd(m,a)))
  assert.equal(standings(m.players,'time',m.tick)[0].id,b.id)
  tick(m,m.limit)
  for(const p of m.players){
    assert.equal(p.elapsed,60*HZ)
    assert.equal(p.total,11)
    assert.equal(p.cards[0].ticks,60*HZ)
  }
  assert.deepEqual(standings(m.players,'time',m.tick).map(p=>p.rank),[1,1])
})
test('only the host may accelerate bots, simulation time resets to normal before breaks',()=>{
  let t=0
  const [h,g]=roster(2),a=new Peer(),b=new Peer()
  const room=createGame({host:h,clock:()=>t})
  try{
    room.connect(a,h);room.connect(b,g)
    a.command({type:'scoring',scoring:'time'})
    b.command({type:'scoring',scoring:'strokes'})
    a.command({type:'scoring',scoring:'invalid'})
    a.command({type:'bot',action:'add',level:2})
    a.command({type:'start',round:0})
    const faster={type:'speed',speed:8,hole:0,round:1}
    const stop={type:'giveup',round:1,hole:0,version:1,seq:1}
    t=3000
    a.command(stop)
    a.command(faster)
    assert.equal(b.last.state.canSpeed,false)
    assert.equal(b.last.state.speed,1)
    b.command(stop)
    assert.equal(b.last.state.canSpeed,true)
    b.command(faster)
    a.command({...faster,round:0})
    a.command({...faster,hole:2})
    a.command({...faster,speed:9})
    a.command({type:'scoring',scoring:'strokes'})
    t+=250
    a.command(faster)
    assert.equal(b.last.state.tick,HZ/4)
    assert.equal(b.last.state.scoring,'time')
    assert.equal(b.last.state.speed,8)
    t+=250
    a.command({...faster,speed:1})
    assert.equal(b.last.state.tick,2.25*HZ)
    assert.equal(b.last.state.speed,1)
    a.command(faster)
    for(let i=0;i<110;i++){
      t+=100
      a.command({type:'ping'})
      room.updateUser(h)
      if(b.last.state.phase==='break')break
    }
    const s=b.last.state
    assert.equal(s.phase,'break')
    assert.equal(s.speed,1)
    assert.equal(s.players[0].elapsed,80*HZ)
    assert.equal(s.players[2].elapsed,s.players[2].cards[0].ticks)
    t+=9000;a.command(faster);room.updateUser(h)
    assert.equal(b.last.state.speed,1)
    assert.equal(b.last.state.hole,1)
    assert(b.last.state.tick<15)
  }finally{room.close()}
})
test('fast two-shot finish beats a late ace only in time mode, including network results',()=>{
  for(const scoring of ['time','strokes']){
    let t=0,outcome
    const [h,g]=roster(2),a=new Peer(),b=new Peer()
    const room=createGame({host:h,clock:()=>t,onResult:value=>{outcome=value}})
    try{
      room.connect(a,h);room.connect(b,g)
      a.command({type:'scoring',scoring})
      a.command({type:'tour',tour:5})
      a.command({type:'start',round:0})
      const shot={type:'shot',seq:1,version:1,round:1,hole:27,tee:{x:1440,y:688},angle:-90,power:70}
      t=3000;b.command({...shot,power:4})
      t=4000;b.command({...shot,seq:2,version:2,tee:undefined})
      t=9000;a.command(shot)
      t=15000;a.command({type:'ping'})
      const final=b.last.state
      assert.equal(final.phase,'finished')
      assert.deepEqual(final.players.map(p=>p.total),[1,2])
      assert(final.players[1].elapsed<final.players[0].elapsed)
      const winner=scoring==='time'?g.id:h.id
      assert.equal(final.ranking[0].id,winner)
      assert.deepEqual(outcome.places[0],[winner])
    }finally{room.close()}
  }
})
test('solo harbor training stays local and preserves the mat selection on reconnect',()=>{
  let t=0
  const [h]=roster(1),a=new Peer(),b=new Peer()
  const unexpected=()=>assert.fail('practice cannot publish a result')
  const room=createGame({host:h,clock:()=>t,beforeStart:unexpected,onStart:unexpected,onResult:unexpected})
  try{
    room.connect(a,h)
    a.command({type:'tour',tour:5})
    a.command({type:'start',round:0})
    const cmd={round:1,hole:27,version:1}
    a.command({...cmd,type:'place',tee:{x:1440,y:688}})
    a.close();room.connect(b,h)
    assert.equal(b.last.state.players[0].x,1440)
    t=3100
    b.command({...cmd,type:'shot',seq:1,angle:-90,power:70})
    t=11000;b.command({type:'ping'})
    assert.equal(room.status().phase,'finished')
    assert.equal(b.last.state.players[0].holes,1)
  }finally{room.close()}
})
test('new themed tours and marathon keep both clients in sync through the final scorecard',()=>{
  for(const tour of [12,13,14,15]){
    let t=0,reports=0
    const [host,guest]=roster(2),a=new Peer(),b=new Peer()
    const room=createGame({host,clock:()=>t,onResult:()=>reports++})
    try{
      room.connect(a,host);room.connect(b,guest)
      a.command({type:'tour',tour})
      a.command({type:'scoring',scoring:tour===15?'time':'strokes'})
      a.command({type:'start',round:0})
      const {holes}=tours[tour]
      assert.equal(b.last.state.hole,holes[0])
      t=3001
      a.command({type:'shot',seq:1,round:1,hole:holes[0],version:1,angle:0,power:62})
      t=1000*89*(holes.length-1)+5000
      b.command({type:'ping'})
      room.updateUser(host)
      assert.equal(b.last.state.hole,holes.at(-1))
      assert.equal(reports,0)
      t+=90000;a.command({type:'ping'})
      assert.equal(reports,1)
      assert.equal(b.last.state.phase,'finished')
      assert.deepEqual(b.last.state.players.map(p=>p.cards.length),[holes.length,holes.length])
      assert(b.last.state.players.every(p=>Number.isFinite(p.rest)))
    }finally{room.close()}
  }
})
test('only host can configure a course before start, single result for nine holes',()=>{
  let t=0,reports=0
  const [h,g]=roster(2),a=new Peer(),b=new Peer()
  const room=createGame({host:h,clock:()=>t,onResult:()=>reports++})
  try{
    room.connect(a,h);room.connect(b,g)
    a.command({type:'tour',tour:3})
    a.command({type:'contacts',enabled:false})
    a.command({type:'contacts',enabled:'true'})
    a.command({type:'tour',tour:tours.length})
    b.command({type:'tour',tour:1})
    b.command({type:'contacts',enabled:true})
    a.command({type:'start',round:0})
    a.command({type:'tour',tour:2})
    a.command({type:'contacts',enabled:true})
    assert.equal(b.last.state.hole,18)
    t=300000;a.command({type:'ping'})
    assert.equal(reports,0)
    t=900000;a.command({type:'ping'})
    assert.equal(reports,1)
    assert.equal(b.last.state.contacts,false)
    assert.equal(b.last.state.hole,26)
    assert.equal(b.last.state.players[0].cards.length,9)
  }finally{room.close()}
})
test('real room clock, duplicate commands, watch, disconnect, resume, exactly one report',()=>{
  let t=0,starts=0,ends=0,final
  const [h,g]=roster(2),a=new Peer(),b=new Peer(),c=new Peer(),v=new Peer()
  const room=createGame({host:h,clock:()=>t,onStart:()=>starts++,onResult:r=>{final=r;ends++},broadcastView:s=>v.send(s)})
  try{
    room.connect(a,h);room.connect(b,g);room.watch(v,{id:'viewer'})
    b.command({type:'start',round:0})
    assert.equal(starts,0)
    a.command({type:'start',round:0})
    t=3001
    const shot={type:'shot',seq:1,round:1,hole:0,version:1,angle:27,power:90}
    b.command(shot);b.command(shot)
    b.close()
    room.connect(c,g)
    assert.equal(v.last.state.players[1].shots,1)
    c.command(shot)
    a.command(shot)
    assert.equal(v.last.state.players.length,2)
    assert.equal(starts,1)
    t=300000
    a.command(shot);a.command({type:'start',round:0})
    assert.equal(ends,1)
    assert.deepEqual(final.places,[[h.id,g.id]])
    assert.equal(room.status().phase,'finished')
    a.command({type:'start',round:1})
    assert.equal(starts,2)
  }finally{room.close()}
})
test('practice is local, event report uses stable human IDs and one three-hole round',()=>{
  let t=0,reported=false
  const humans=roster(2).map(p=>({...p,id:randomUUID(),device:p.name}))
  const room=createGame({host:humans[0],clock:()=>t,beforeStart:()=>assert.fail('practice grant'),onStart:()=>assert.fail('practice start'),onResult:()=>reported=true})
  const a=new Peer()
  try{
    room.connect(a,humans[0])
    a.command({type:'bot',action:'fill',level:1})
    a.command({type:'start',round:0})
    t=300000;a.command({type:'ping'})
    assert.equal(room.status().phase,'finished')
    assert(!reported)
  }finally{room.close()}
  const api=new Dashboard({store:{load:()=>null,save:()=>{}},users:()=>humans,clock:()=>t})
  clearTimeout(api.timer)
  api.schedule=()=>{}
  api.data.event={connectionId:'a'.repeat(32),eventId:1}
  const r=api.begin(['rtminigolf'],humans,null)
  r.start(0,3000)
  t+=40000
  r.finish({participants:humans.map(p=>p.id),places:[['bot'],[humans[1].id],[humans[0].id]]})
  assert.equal(r.body.rounds.length,1)
  assert.deepEqual(r.body.rounds[0].participantIds,humans.map(p=>p.id))
  assert.equal(r.body.rounds[0].awards.length,2)
})
