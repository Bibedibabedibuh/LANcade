import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'
import {match,tick,input,standings,view} from '../app/games/toyboxtnt/game.mjs'
import {createGame} from '../app/games/toyboxtnt/index.mjs'
import {arena} from '../app/games/toyboxtnt/arena.mjs'
import {explode,rays} from '../app/games/toyboxtnt/blast.mjs'
import {forecast} from '../app/games/toyboxtnt/bots.mjs'
import {next,cell,closing,FUSE,walk,speed,finale,HALF,timeLabel,RATE,aim,FLIGHT,GHOST_COOLDOWN,gateExit,GATE_LOCK,ghostStatus,botsOnly} from '../app/public/toyboxtnt/rules.js'
import {items,vices,useMode} from '../app/public/toyboxtnt/items.js'
import {placement,localPickup,pickupLabel,availableBombs,inputDelay} from '../app/public/toyboxtnt/feedback.js'
import {take,drop} from '../app/games/toyboxtnt/items.mjs'
import {PartySeries} from '../app/series.mjs'
import {Dashboard} from '../app/dashboard.mjs'

const roster=n=>Array.from({length:n},(_,i)=>({id:'id'+i,name:'Test '+i,avatar:i}))
function setup(n=2,mode='classic'){
  const s=match(roster(n),282,true,mode)
  s.t=0;s.grid.fill('.');s.gates={}
  return s
}
const at=(s,x,y)=>y*s.w+x
const run=(s,n)=>{for(let i=0;i<n;i++)tick(s)}
function finish(n,seed){
  const s=match(roster(n).map((p,i)=>i?{...p,level:i%3}:p),seed)
  for(let i=0;i<420*RATE&&s.phase!=='finished';i++)tick(s)
  assert.equal(s.phase,'finished')
  assert.equal(s.round,3)
  assert.equal(new Set(s.places.flat()).size,n)
  assert(s.players.every(p=>p.rounds.length===3&&p.sum>0))
  assert(s.players.some(p=>p.level!=null&&p.laid))
  return s
}
for(let n=2;n<=12;n++){
  test(n+' seats: escape, first item, three rounds and repeatable outcome',()=>{
    const s=arena(n)
    assert.equal(s.starts.length,n)
    for(const k of s.starts){
      const first=new Set()
      let extras=0
      for(let d=0;d<4;d++){
        const a=next(s,k,d)
        if(a<0||s.grid[a]!=='.')continue
        if(s.grid[next(s,a,d)]==='E')extras++
        if([1,3].some(turn=>s.grid[next(s,a,(d+turn)%4)]==='.'))first.add(a)
      }
      assert(first.size>=2,'two independent escapes at '+k)
      assert.equal(extras,1,'first extra at range two')
    }
    const a=finish(n,1234),b=finish(n,1234)
    assert.deepEqual(view(a),view(b))
  })
}
test('twelve synchronous fuses, two gates and simultaneous last hits, independent of storage order',()=>{
  function cross(reverse){
    const s=setup(12),k=(x,y)=>at(s,x-1,y-1)
    s.gates[k(6,8)]={d:1,by:2};s.gates[k(18,8)]={d:3,by:3}
    // West-going arm turns south, east-going arm turns north.
    s.grid[k(12,8)]='+'
    const list=[[4,8,4],[20,8,4],[8,6,2],[16,10,2],[10,8,4],[12,10,4],
      [1,1,2],[5,1,2],[9,1,2],[13,1,2],[17,1,2],[21,1,2]]
    s.bombs=list.map(([x,y,range],owner)=>({k:k(x,y),range,owner,at:0}))
    if(reverse)s.bombs.reverse()
    for(const p of s.players.slice(2)){p.alive=false;p.place=3}
    Object.assign(s.players[0],{x:5,y:5})
    Object.assign(s.players[1],{x:17,y:9})
    tick(s)
    assert.equal(s.bombs.length,0)
    assert.equal(s.events.filter(e=>e.kind==='blast').length,12)
    assert.equal(s.events.filter(e=>e.kind==='crack').length,1)
    assert.equal(s.grid[k(12,8)],'.')
    assert(!s.fire.has(k(13,8))&&!s.fire.has(k(12,7)))
    assert.equal(s.fire.get(k(6,6)).sources.length,2)
    assert.equal(s.fire.get(k(18,10)).sources.length,2)
    assert.deepEqual(s.players.slice(0,2).map(p=>[p.alive,p.place,p.wins]),[[false,1,0],[false,1,0]])
    assert.deepEqual(s.players.slice(2,4).map(p=>p.redirect),[1,1])
    return view(s)
  }
  assert.deepEqual(cross(false),cross(true))
})
test('same tick chain, turn costs one tile and AI forecasts early second ignition',()=>{
  const s=setup(),k=(x,y)=>at(s,x,y)
  s.gates[k(4,4)]={d:1,until:25,by:0}
  s.bombs=[[2,4,4,1],[4,2,2,120],[6,2,2,142]].map(([x,y,range,at])=>({k:k(x,y),range,at,owner:0}))
  const cells=rays(s,s.bombs[0]).cells.map(c=>c.k)
  assert(cells.includes(k(4,2))&&!cells.includes(k(5,4)))
  assert.equal(forecast(s,2).get(k(7,2))[0][0],1)
  assert.equal(forecast(s,0).get(k(7,2))[0][0],142)
  s.t=1;explode(s)
  assert.equal(s.players[0].chain,3);assert.equal(s.bombs.length,0);assert(s.fire.has(k(7,2)))
})
test('walking into a bomb never pushes it without the Kick Boot, even with a Roller Skate',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:6,y:3,dir:1,action:true})
  Object.assign(s.players[1],{x:2,y:1})
  run(s,14);assert.equal(cell(s,p),at(s,7,3))
  p.dir=3;run(s,8)
  assert.equal(cell(s,p),at(s,7,3))
  const b=s.bombs[0]
  run(s,36);assert.equal(b.k,at(s,6,3))
  grant(s,p,'roll');run(s,32)
  assert.equal(b.k,at(s,6,3));assert(p.roll)
  assert(!s.events.some(e=>e.kind==='push'))
  grant(s,p,'kick');run(s,13)
  assert.equal(b.k,at(s,2,3));assert(!p.roll);assert(p.kick)
  assert.equal(b.at,FUSE+1)
})
test('only the player who collected the Kick Boot can kick, and only for this round',()=>{
  const s=setup(),[p,q]=s.players
  Object.assign(p,{x:2,y:3,dir:1})
  const b={k:at(s,3,3),owner:q.slot,at:400,range:1}
  s.bombs.push(b)
  grant(s,q,'kick');run(s,36)
  assert.equal(b.k,at(s,3,3))
  s.items[cell(s,p)]='kick';run(s,2)
  assert.equal(b.kicker,p.slot);assert.equal(b.k,at(s,4,3))
  s.phase='pause';s.end=s.t+1;tick(s)
  assert(!p.kick&&!q.kick)
})
test('all eight movement directions retain the last facing in idle multiplayer snapshots',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:4,y:3})
  for(const [dir,heading] of [0,1,2,3,1,1,3,3].entries()){
    p.dir=dir;tick(s)
    assert.equal(view(s).players[0].heading,heading)
    p.dir=-1;tick(s)
    assert.equal(view(s).players[0].heading,heading)
    assert.equal(view(s).players[0].facing,[0,2,4,6,1,3,5,7][dir])
  }
})
test('all four switch previews match ray turns and only accept the marked inlet',()=>{
  const s=setup(4),k=at(s,5,4)
  for(let d=0;d<4;d++){
    s.gates[k]={d,until:0}
    assert.equal(gateExit(d),[3,0,1,2][d])
    for(let incoming=0;incoming<4;incoming++){
      const start=next(s,k,(incoming+2)%4)
      const path=rays(s,{k:start,range:2}).paths.find(p=>p[1]===k)
      assert.deepEqual(path,[start,k,next(s,k,d===incoming?gateExit(d):incoming)])
    }
  }
})
test('corner buffering, timed gate lock, caps, final band and timeout tie',()=>{
  const s=setup(),p=s.players[0],q=s.players[1]
  Object.assign(p,{x:3.72,y:3,heading:1})
  for(let i=0;i<8;i++)walk(s,p,0)
  assert.equal(p.x,3.72);assert(p.y<3)
  p.x=4;p.y=3;const k=cell(s,p);s.gates[k]={d:1,until:0}
  tick(s);assert.equal(s.gates[k].d,2)
  assert.equal(s.gates[k].until-s.t,GATE_LOCK);assert.equal(GATE_LOCK,1.5*RATE)
  Object.assign(q,{x:4,y:3})
  tick(s);assert.equal(s.gates[k].d,2)
  q.dir=1;run(s,14);q.dir=-1;run(s,77);q.dir=3;run(s,14);q.dir=-1
  assert.equal(s.gates[k].d,3)
  for(const item of ['speed','power','bomb'])for(let i=0;i<5;i++){s.items[k]=item;tick(s)}
  assert.deepEqual([p.fast,p.range,p.cap],[2,4,3])
  assert.equal(s.grid.filter((v,k)=>!isFinite(closing(s,k))).length,9)
  run(s,finale(s)+600-s.t);assert.equal(p.place,1);assert.equal(q.place,1);assert.equal(p.wins,0)
})
test('long opening, minute rollover and ten-second finale for all board sizes',()=>{
  assert.deepEqual([60.1,60,59,0,-1].map(timeLabel),['01:01','01:00','00:59','00:00','00:00'])
  for(let n=2;n<=12;n++){
    const s=match(roster(n),303),opening=(n>=7?120:90)*RATE
    assert.equal(finale(s),opening)
    assert.equal(timeLabel((finale(s)+600)/RATE),n>=7?'02:10':'01:40')
    s.t=opening-2
    tick(s);assert(s.grid.includes('+'))
    tick(s);assert(s.grid.every(c=>c==='.'))
    run(s,89);assert.equal(s.grid[0],'.')
    tick(s);assert.equal(s.grid[0],'X')
  }
})
test('arbitrary stops, diagonal speed, wall sliding and buffered corner',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:2.08,y:2.14})
  const start={...p}
  walk(s,p,5)
  assert(Math.abs(Math.hypot(p.x-start.x,p.y-start.y)-speed(p))<1e-8)
  const x=p.x,y=p.y
  run(s,10);assert.equal(p.x,x);assert.equal(p.y,y)
  for(let i=0;i<s.h;i++)s.grid[at(s,3,i)]='#'
  for(let i=0;i<24;i++)walk(s,p,5)
  assert(Math.abs(p.x-(2.5-HALF))<1e-8);assert(p.y>3)
  s.grid[at(s,3,3)]='.'
  p.y=3.38
  for(let i=0;i<16;i++)walk(s,p,1)
  assert(p.x>3&&p.y>3&&p.y<=3.21)
})
test('dense layouts across seeds never seal first bends or the guaranteed upgrade',()=>{
  for(let n=2;n<=12;n++)for(let seed=1;seed<32;seed++){
    const s=arena(n,true,seed),count=s.grid.filter(c=>'+E'.includes(c)).length
    assert(count>=s.grid.filter(c=>c!=='#').length*.5,n+' seats, '+count+' crates')
    for(const k of s.starts){
      const open=[0,1,2,3].filter(d=>s.grid[next(s,k,d)]==='.')
      assert(open.filter(d=>[1,3].some(t=>s.grid[next(s,next(s,k,d),(d+t)%4)]==='.')).length>=2)
      assert(open.some(d=>s.grid[next(s,next(s,k,d),d)]==='E'))
    }
  }
})
function grant(s,p,item){
  const k=cell(s,p)
  s.items[k]=item;take(s,p,k)
  assert.equal(s.items[k],undefined)
}
test('all 26 extras can drop, vices leave the ranking alone and skull spreads then expires',()=>{
  const s=setup(),[p,q]=s.players,found=new Set()
  for(let i=0;i<30000;i++){const id=drop(s);if(id)found.add(id)}
  assert.equal(found.size,26);assert.deepEqual(found,new Set(Object.keys(items)))
  for(const item of vices){
    const before=p.vicePoints
    grant(s,p,item)
    assert.equal(p.vicePoints-before,parseInt(items[item][1],10))
  }
  assert.equal(p.vicePoints,2100);assert.equal(p.wins,0);assert.equal(p.sum,0)
  s.random=()=>0
  grant(s,p,'mystery');assert.equal(p.cap,2)
  grant(s,p,'skull');q.x=p.x+.33;q.y=p.y
  tick(s);assert.equal(q.curse,'slow');assert(speed(q)<.075)
  run(s,359);assert(!p.curse&&!q.curse)
})
test('bomb and crate passes never bypass a pillar or plant inside a box',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:2,y:3,dir:1})
  s.bombs=[{k:at(s,3,3),owner:1,at:400,range:1}]
  s.grid[at(s,4,3)]='+';s.grid[at(s,5,3)]='#'
  grant(s,p,'kick');grant(s,p,'bombPass');assert(!p.kick)
  run(s,22);assert(p.x>3&&p.x<=3.21)
  grant(s,p,'wallPass');run(s,14);p.action=true;tick(s)
  assert.equal(s.bombs.length,1);assert.equal(cell(s,p),at(s,4,3));assert(p.x<=4.21)
})
test('remote crosses two crates on command and stops at a pillar',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:2,y:3,action:true})
  for(const id of ['full','remote','pierce'])grant(s,p,id)
  s.grid[at(s,3,3)]='+';s.grid[at(s,4,3)]='+';s.grid[at(s,6,3)]='#'
  tick(s);p.x=1;p.y=1
  run(s,150);assert.equal(useMode(s,p),'remote')
  assert(input(s,p,{seed:s.seed,tick:s.t,seq:1,round:1,dir:-1,use:true}))
  tick(s);assert.equal(s.bombs.length,0);assert(s.fire.has(at(s,5,3)));assert(!s.fire.has(at(s,6,3)))
  assert.equal(s.grid[at(s,4,3)],'.')
})
test('kick, stop, punch across cover all preserve the fuse',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:1,y:3,dir:1})
  const b={k:at(s,2,3),owner:1,at:140,range:1}
  s.bombs.push(b);grant(s,p,'kick');run(s,5)
  assert.equal(useMode(s,p),'stop');p.use=true;p.dir=-1;run(s,10)
  assert.equal(b.k,at(s,3,3))
  p.x=2;s.grid[at(s,4,3)]='#';grant(s,p,'glove')
  assert.equal(useMode(s,p),'glove');p.use=true;tick(s)
  assert.equal(b.k,at(s,6,3));assert.equal(b.at,140)
})
test('protection, reserves, delayed bands and unavoidable closure',()=>{
  const s=setup(),p=s.players[0],k=cell(s,p)
  grant(s,p,'heart');grant(s,p,'suit');grant(s,p,'life');assert.equal(p.lives,1)
  grant(s,p,'refill');grant(s,p,'time');assert.equal(finale(s),95*RATE)
  s.fire.set(k,{until:300,sources:[]});tick(s)
  const impacts=()=>s.events.filter(e=>e.kind==='hit').map(e=>[e.slot,e.t])
  assert(p.heart);run(s,238);assert.deepEqual(impacts(),[])
  tick(s);assert(!p.heart);assert.equal(p.lives,2)
  assert.deepEqual(impacts(),[[p.slot,240]])
  run(s,45);assert.equal(p.lives,1);assert.notEqual(cell(s,p),k);assert(p.alive)
  assert.deepEqual(impacts(),[[p.slot,240],[p.slot,285]])
  p.x=0;p.y=0;s.t=finale(s)+88;grant(s,p,'suit')
  tick(s);assert(p.alive);assert.equal(s.grid[0],'.')
  tick(s);assert.equal(s.grid[0],'X');assert(!p.alive)
})
test('one impact per victim for a simultaneous blast, including the last hit',()=>{
  const s=setup(),[p,q]=s.players
  Object.assign(p,{x:2,y:2});Object.assign(q,{x:6,y:4})
  s.bombs=[at(s,1,2),at(s,2,1)].map(k=>({k,at:1,owner:q.slot,range:2}))
  tick(s)
  assert.equal(s.phase,'pause')
  assert.deepEqual(view(s).events.filter(e=>e.kind==='hit'),[{kind:'hit',slot:p.slot,t:1}])
})
test('ghost throws have a full warning, a fixed cooldown and just one comeback per round',()=>{
  const s=setup(4,'revenge'),[p,q,r]=s.players
  const shoot=()=>input(s,p,{seed:s.seed,round:1,tick:s.t,seq:(p.seq??0)+1,dir:-1,bomb:true})
  const kill=who=>{s.bombs.push({owner:who.slot,k:cell(s,who),at:s.t+1,range:1});tick(s)}
  grant(s,p,'full');grant(s,p,'magnet');kill(p)
  assert(!p.alive&&p.ghost);assert.equal(p.place,4)
  assert.equal(ghostStatus(s,p),'1 s')
  assert(shoot());tick(s);assert.equal(s.throws.length,0)
  run(s,RATE)
  Object.assign(p.ghost,{rail:5.5,depth:4})
  assert.equal(aim(s,p.ghost).k,at(s,5,3))
  assert.equal(ghostStatus(s,p),'Bereit')
  assert(shoot());tick(s)
  const thrown=s.throws[0]
  assert.equal(thrown.at,s.t+FLIGHT);assert.equal(thrown.range,1)
  assert.equal(p.ghost.ready,s.t+GHOST_COOLDOWN)
  assert.equal(ghostStatus(s,p),'8 s')
  Object.assign(q,{x:6,y:3})
  assert(shoot());run(s,FLIGHT-1)
  assert(q.alive&&!p.alive);assert.equal(s.throws.length,1)
  tick(s)
  assert(!q.alive&&q.ghost&&p.alive&&p.returned)
  assert.equal(p.place,null);assert.equal(q.place,4)
  assert(!p.magnet&&!p.ghost&&p.range===2&&p.shield>s.t&&!s.fire.has(cell(s,p)))
  run(s,91);kill(p);assert(p.ghost&&!p.alive)
  assert(view(s).players[p.slot].returned)
  const deadline=finale(s)
  run(s,RATE)
  Object.assign(r,{x:5,y:3});grant(s,r,'heart')
  Object.assign(p.ghost,{rail:5.5,depth:4});assert(shoot());run(s,FLIGHT+1)
  assert(!r.heart&&!p.alive&&p.ghost)
  run(s,deadline-s.t)
  assert(s.players.every(v=>!v.ghost));assert(!shoot())
})
test('Revenge shows only possible throws, including the last valid landing tick',()=>{
  for(const delta of [0,1]){
    const s=setup(4,'revenge'),p=s.players[0]
    p.alive=false
    const last=finale(s)-FLIGHT-1
    p.ghost={rail:3.5,depth:2,ready:last+1}
    assert.equal(ghostStatus(s,p),'Finale')
    p.ghost.ready=last
    s.t=last
    s.grid.fill('#');assert.equal(ghostStatus(s,p),'Kein Ziel')
    s.grid.fill('.');assert.equal(ghostStatus(s,p),'Bereit')
    s.t=last+delta-1;p.action=true;tick(s)
    assert.equal(s.throws.length,1-delta)
    assert.equal(ghostStatus(s,p),'Finale')
  }
})
test('returning with two older bombs never displays a negative stock or grants a free bomb',()=>{
  const s=setup(3,'revenge'),[p,q,r]=s.players
  Object.assign(p,{cap:3,x:1,y:1});Object.assign(q,{x:6,y:3,heart:true});Object.assign(r,{x:10,y:6})
  s.bombs=[{k:1+2*s.w,owner:1,range:1,at:1},{k:0,owner:0,range:1,at:143},{k:1,owner:0,range:1,at:144}]
  run(s,60);Object.assign(p.ghost,{rail:5.5,depth:4});p.action=true
  run(s,1+FLIGHT)
  assert(p.alive&&p.returned);assert.equal(p.cap,1);assert.equal(s.bombs.length,2)
  assert.equal(availableBombs(view(s),p),0)
  p.action=true;tick(s);assert.equal(p.laid,0)
  run(s,6);assert.equal(availableBombs(view(s),p),1)
})
test('a disguised card cannot preempt the remote or attract the glove before its warning',()=>{
  const s=setup(),[p]=s.players
  Object.assign(p,{x:4,y:3,heading:1,glove:true,remote:true})
  const decoy={k:at(s,5,3),disguise:'power',owner:1,range:1,at:44}
  s.bombs=[decoy,{owner:0,k:0,range:1,remote:true,at:500}]
  assert.equal(useMode(s,p),'remote')
  p.use=true;tick(s)
  assert.equal(s.bombs.length,1);assert.equal(decoy.k,at(s,5,3))
  assert.equal(useMode(s,p),undefined)
  tick(s);assert.equal(useMode(s,p),'glove')
  p.use=true;tick(s);assert.notEqual(decoy.k,at(s,5,3))
})
test('a ghost can return on a heart hit, but not during shield protection',()=>{
  for(const shield of [0,100]){
    const s=setup(4,'revenge'),[p,q]=s.players
    p.alive=false;p.ghost={rail:.5,depth:2,ready:480}
    grant(s,q,'heart');q.shield=shield
    s.throws.push({k:cell(s,q),owner:p.slot,range:1,ghost:true,at:1})
    tick(s)
    assert(q.alive);assert.equal(p.returned,!shield);assert.equal(q.heart,!!shield)
    if(!shield)assert.equal(p.shield,s.t+90)
  }
})
test('showdown after two simultaneous exits winds down early without reopening the rim',()=>{
  const s=setup(4),[a,b,p,q]=s.players
  Object.assign(p,{x:6,y:4});Object.assign(q,{x:7,y:4})
  s.bombs=[a,b].map(v=>({owner:v.slot,k:cell(s,v),range:1,at:1}))
  tick(s)
  assert(!a.ghost&&!b.ghost)
  assert.equal(finale(s),1+25*RATE)
  grant(s,p,'time');assert.equal(finale(s),1+25*RATE)
  run(s,8*RATE);assert.equal(s.grid[0],'X')
  run(s,9*RATE);assert.equal(s.grid[at(s,1,1)],'X')
  run(s,8*RATE);assert.equal(s.grid[0],'X')
  run(s,10*RATE);assert.equal(s.phase,'pause')
  assert.equal(s.grid.filter(c=>c!== 'X').length,9)
  run(s,180);assert(!s.showdown);assert.equal(finale(s),90*RATE)
})
test('Team TNT protects teammates, allows self hits and shares wins with eliminated allies',()=>{
  const s=setup(4,'team'),[p,q,r,v]=s.players
  s.bombs=[{k:cell(s,r),range:1,owner:p.slot,at:1}]
  tick(s);assert(r.alive)
  s.bombs=[{k:cell(s,p),range:1,owner:p.slot,at:2}]
  tick(s);assert(!p.alive)
  s.bombs=[q,v].map(o=>({k:cell(s,o),range:1,owner:r.slot,at:3}))
  tick(s);assert.equal(s.phase,'pause')
  assert.deepEqual(s.players.map(o=>[o.wins,o.place]),[[1,1],[0,2],[1,1],[0,2]])
  assert.deepEqual(standings(s)[0],[p.id,r.id])
})
test('Hot Potato transfers on touch, keeps the fuse, prevents bounce and eliminates only its holder',()=>{
  const s=setup(4,'hot'),p=s.players[s.hot.owner],q=s.players[(p.slot+1)%4]
  const deadline=s.hot.at
  assert.equal(speed(p),speed(q)*1.15)
  Object.assign(q,{x:p.x,y:p.y})
  input(s,p,{seed:s.seed,round:1,tick:0,seq:1,dir:-1,bomb:true})
  tick(s)
  assert.equal(s.hot.owner,q.slot);assert.equal(s.hot.at,deadline);assert(!s.bombs.length)
  run(s,RATE-1);assert(q.carrying&&!p.carrying)
  s.t=deadline-1;tick(s)
  assert(p.alive&&!q.alive);assert.equal(s.players.filter(v=>v.carrying).length,1)
    assert.equal(s.events.find(e=>e.kind==='blast').owner,q.slot)
  assert.equal(p.kills,1)
})
test('Hot Potato keeps every post until the last fuse for all lobby sizes',()=>{
  for(let n=2;n<=12;n++){
    const s=match(roster(n),282,true,'hot'),grid=s.grid.slice()
    assert.deepEqual(s.gates,{})
    assert.deepEqual(s.bands,{})
    for(let i=1;i<n;i++){
      assert.equal(s.hot.at,9*RATE*i)
      s.t=s.hot.at-1;tick(s)
      assert.equal(s.showdown,null);assert.deepEqual(s.grid,grid)
      assert.equal(s.players.filter(p=>p.alive).length,n-i)
    }
    assert.equal(s.phase,'pause')
  }
})
test('Hot Potato resolves expiry before contact and handles either duellist leaving',()=>{
  for(const delta of [-1,0,1]){
    const s=setup(2,'hot'),p=s.players[s.hot.owner],q=s.players[1-p.slot]
    if(delta===1){s.t=s.hot.at-1;tick(s)}
    else s.t=s.hot.at+delta-1
    Object.assign(q,{x:p.x,y:p.y})
    tick(s);tick(s)
    assert.equal(s.hot.victim,delta<0?q.slot:p.slot)
    assert.equal(s.hot.from,delta<0?p.slot:undefined)
    assert.equal(s.phase,'pause')
  }
  for(const slot of [0,1]){
    const s=setup(2,'hot')
    s.players[slot].dnf=true;s.t=s.hot.at-1;tick(s)
    assert.equal(s.phase,'pause');assert.equal(s.hot.victim,undefined)
    assert.equal(s.players[1-slot].wins,1)
  }
  const s=setup(4,'hot'),p=s.players[s.hot.owner]
  p.dnf=true;tick(s)
  assert(!p.carrying&&!p.alive);assert(s.players[s.hot.owner].alive)
  assert.equal(s.hot.at,s.t+9*RATE)
})
test('magnet respects walls, reach and curses, decoy spends one successful plant even with a remote',()=>{
  const s=setup(),p=s.players[0]
  Object.assign(p,{x:4,y:3})
  grant(s,p,'magnet')
  s.items[at(s,4,2)]='skull';s.items[at(s,6,3)]='remote';s.items[at(s,7,3)]='heart'
  s.grid[at(s,5,3)]='#';run(s,9);assert(!p.remote&&!p.curse)
  s.grid[at(s,5,3)]='.';run(s,9);assert(p.remote&&!p.heart)
  grant(s,p,'decoy');p.action=true;s.grid[cell(s,p)]='+';tick(s);assert(p.decoy)
  s.grid[cell(s,p)]='.';p.action=true;tick(s)
  const b=s.bombs[0]
  assert(items[b.disguise]&&!b.remote&&!p.decoy);assert.equal(b.at,s.t+FUSE)
  grant(s,p,'bomb');p.x=3;p.action=true;tick(s)
  assert(s.bombs[1].remote&&!s.bombs[1].disguise)
  grant(s,p,'full');grant(s,p,'power');assert(p.lastItem.capped)
})
for(const mode of ['classic','revenge','team','hot']){
  test(mode+' with twelve bots completes three rounds with valid placements',()=>{
    const s=match(roster(12).map((p,i)=>({...p,level:i%3})),317,true,mode)
    for(let i=0;i<420*RATE&&s.phase!=='finished';i++)tick(s)
    assert.equal(s.phase,'finished')
    assert(s.players.every(p=>p.rounds.length===3&&p.rounds.every(n=>n>=1&&n<=12)))
    assert.equal(new Set(s.places.flat()).size,12)
  })
}
test('eight simultaneous presses give seven placements and one private rejection on a shared cell',()=>{
  const s=setup(8),[first,second]=s.players,replies=[]
  Object.assign(second,{x:first.x,y:first.y})
  const press=(p,seq,bomb=true)=>input(s,p,{seed:s.seed,round:s.round,tick:s.t,seq,dir:-1,bomb})
  for(const p of s.players.slice().reverse())assert(press(p,1))
  assert(press(second,2));assert(press(second,3,false))
  assert(view(s).players.every(p=>!('plantSeq' in p)))
  const receive=(p,seq,result)=>replies.push([p.slot,seq,result])
  tick(s,receive);tick(s,receive)
  assert.equal(s.bombs.length,7)
  assert.equal(replies.length,8)
  assert.deepEqual(replies[1],[1,2,'occupied'])
  assert.equal(replies.filter(r=>r[2]==='placed').length,7)
  assert(s.bombs.every(b=>b.at===FUSE+1))
  assert(!view(s).events.some(e=>e.result))
})
test('placement distinguishes jams, walls, stock and concealed bombs without signalling automatic actions',()=>{
  const s=setup(),[p,q]=s.players,k=cell(s,p),answers=[]
  const receive=(_,seq,result)=>answers.push(result)
  const press=()=>{
    assert(input(s,p,{seed:s.seed,round:1,tick:s.t,dir:-1,seq:answers.length+1,bomb:true}))
    tick(s,receive)
  }
  p.curse='jam';p.until=99;press()
  p.curse=null;p.wallPass=true;s.grid[k]='+';press()
  s.grid[k]='.';s.bombs=[{k,at:150,owner:q.slot,disguise:'power'}];press()
  s.bombs=[];press()
  p.x=5;p.y=3;press()
  s.bombs=[];p.curse='auto';s.t=23;tick(s,receive)
  assert.equal(s.bombs.length,1)
  assert.deepEqual(answers,['jam','blocked','blocked','placed','empty'])
})
test('only outstanding local inputs warn after 180 ms, including when snapshots skip sequences',()=>{
  const monitor=inputDelay()
  assert(!monitor.waiting(1000))
  monitor.sent(7,1000);monitor.sent(8,1100)
  monitor.acknowledge(6)
  assert(!monitor.waiting(1179))
  assert(monitor.waiting(1180))
  monitor.acknowledge(7)
  assert(!monitor.waiting(1181))
  assert(monitor.waiting(1280))
  monitor.sent(9,1290)
  monitor.acknowledge(9)
  assert(!monitor.waiting(1600))
  for(let i=0;i<100;i++)monitor.sent(10+i,2000+i)
  assert(monitor.waiting(2180),'newer presses must not postpone the first warning')
  monitor.acknowledge(108)
  assert(!monitor.waiting(2181));assert(monitor.waiting(2279))
  monitor.clear();assert(!monitor.waiting(2280))
  monitor.sent(110,3000)
  assert(monitor.waiting(3200));assert(!monitor.waiting(5500))
})
test('only the current placement response is displayed once, including after a reconnect',()=>{
  const cue=placement(),s=setup(),p=s.players[0]
  const reply={seed:s.seed,round:1,slot:0,seq:8,result:'placed'}
  cue.begin(s,p,7);cue.begin(s,p,8)
  for(const other of [{slot:1},{round:2},{seed:11},{seq:7},{result:'unknown'}])assert(!cue.accept({...reply,...other}))
  assert(cue.accept(reply));assert(!cue.accept(reply))
  cue.begin(s,p,8);cue.clear();assert(!cue.accept(reply))
})
test('own pickup wins over seven other sounds, and simultaneous same-stat finds combine once',()=>{
  const s=setup(8),p=s.players[7],prev=view(s)
  s.t=1
  for(const other of s.players.slice(0,7))grant(s,other,'heart')
  grant(s,p,'power')
  const event=localPickup(view(s),prev,p)
  assert.equal(event.slot,7);assert.equal(pickupLabel(event),'Reichweite 2 → 3')
  assert.equal(pickupLabel(event,true),'Range 2 → 3')
  const k=cell(s,p)
  s.items[k]='power';take(s,p,k,k)
  assert.equal(pickupLabel(localPickup(view(s),prev,p)),'Reichweite 2 → 4')
  const before=view(s)
  assert(!localPickup(view(s),before,p));assert(!localPickup(view(s),null,p))
  s.t++;grant(s,p,'power')
  assert.equal(pickupLabel(localPickup(view(s),before,p)),'Maximum erreicht')
  s.t++;grant(s,p,'refill');p.lives--
  assert.equal(pickupLabel(s.events.at(-1)),'Leben 0 → 2')
  for(const item of Object.keys(items)){
    grant(s,p,item)
    assert.doesNotMatch(pickupLabel(s.events.at(-1)),/undefined|NaN/)
  }
})
test('duplicate, late and previous round inputs cannot plant bombs',()=>{
  const s=setup(),p=s.players[0],m={seed:s.seed,round:1,tick:0,seq:4,dir:2,bomb:true}
  assert(input(s,p,m));assert(!input(s,p,m))
  for(const change of [{seed:0},{round:0},{tick:-55},{tick:20},{dir:8}]){
    assert(!input(s,p,{...m,seq:5,...change}))
  }
})
test('ties retain skipped ranks, bot occupies second, human priority only',()=>{
  const s=setup(5)
  for(const [i,p] of s.players.entries())Object.assign(p,{wins:[1,1,0,0,0][i],sum:[4,6,8,8,11][i]})
  const places=standings(s)
  assert.deepEqual(places[2],['id2','id3']);assert.equal(places[3],undefined)
  const series=new PartySeries(['h','h'],new Set(['h']),'id0')
  const humans=s.players.filter((_,i)=>i!==1)
  humans.forEach(p=>series.choose(p,0));series.start(humans)
  const result={places,participants:humans.map(p=>p.id)}
  assert(series.finish(result));assert(!series.finish(result))
  assert.deepEqual([...series.players.values()].map(p=>p.points),[10,2,2,0])
})
test('LANDashboard schema includes Toybox TNT in both game modes',()=>{
  const schema=JSON.parse(readFileSync(new URL('../docs/landashboard/session-v1.schema.json',import.meta.url)))
  const party=schema.allOf.find(rule=>rule.if?.properties?.mode?.const==='single').else
  for(const entry of [schema.$defs.round,party.properties.rounds.items])
    assert(entry.properties.gameId.enum.includes('toyboxtnt'))
})
function teamRoom(t,n,options={}){
  const people=roster(12),room=createGame({host:people[0],...options})
  t.after(()=>room.close())
  function join(i){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
      send(raw){const {state}=JSON.parse(raw);if(state)this.state=state},
      close(){this.readyState=3;this.emit('close')},
      input(type,params={}){this.emit('message',JSON.stringify({type,revision:this.state.teamRevision,...params}))}})
    room.connect(ws,people[i])
    return ws
  }
  const peers=Array.from({length:n},(_,i)=>join(i)),host=peers[0]
  host.input('mode',{mode:'team'})
  return {host,peers,join,room}
}
test('bot fast-forward excludes active humans, reserved seats, ghosts and intermissions',()=>{
  assert(!botsOnly(null))
  for(const mode of ['classic','team','revenge','hot']){
    const s=setup(4,mode),[host,guest,a,b]=s.players
    a.level=0;b.level=2
    host.alive=false
    guest.online=false
    assert(!botsOnly(s))
    guest.alive=false
    assert(botsOnly(view(s)))
    guest.ghost={ready:100}
    assert(!botsOnly(s))
    guest.dnf=true
    assert(botsOnly(s))
    a.alive=false
    assert(!botsOnly(s))
    a.alive=true
    s.phase='pause'
    assert(!botsOnly(s))
  }
})
test('host can run the same bot finish at 8x, with a normal pause and fresh round',t=>{
  let now=0,watched
  const {host,peers,room}=teamRoom(t,2,{clock:()=>now,broadcastView:data=>watched=JSON.parse(data).state})
  const inspect=()=>{
    host.input('input')
    room.watch({send(){}},{id:'watch'})
    assert.deepEqual(host.state,peers[1].state)
    assert.deepEqual(host.state,watched)
    return watched
  }
  host.input('mode',{mode:'classic'})
  host.input('fill',{level:1})
  const seats=host.state.players
  host.input('start')
  const seed=host.state.seed,fast={seed,round:1,enabled:true}
  const reference=match(seats,seed,true,'classic')
  now=3000
  host.input('fast',fast)
  assert(!inspect().fast)
  run(reference,180)
  const press={seed,round:1,tick:0,seq:1,bomb:true,dir:-1}
  for(const [i,peer] of peers.entries()){
    peer.input('input',press)
    assert(input(reference,reference.players[i],press))
  }
  now=5500
  assert.equal(inspect().t,150)
  assert(botsOnly(watched))
  peers[1].input('fast',fast)
  host.input('fast',{...fast,seed:seed+1})
  host.input('fast',{...fast,round:2})
  host.input('fast',{...fast,enabled:8})
  assert(!inspect().fast)
  host.input('fast',fast)
  host.input('fast',fast)
  assert.equal(watched.fast,true)
  now+=100
  host.input('fast',{...fast,enabled:false})
  assert.equal(inspect().t,198)
  assert(!watched.fast)
  now+=100
  host.input('fast',fast)
  assert.equal(inspect().t,204)
  while(reference.phase==='play')tick(reference)
  // Cross the last accelerated tick and 1.2 real seconds in the same advance.
  now+=Math.ceil((reference.t-204)*1000/480)+1200
  assert.equal(inspect().phase,'pause')
  assert(!watched.fast)
  assert.equal(watched.t,reference.t+72)
  assert.deepEqual(watched.players.map(p=>[p.place,p.wins,p.kills,p.laid]),
    reference.players.map(p=>[p.place,p.wins,p.kills,p.laid]))
  now+=1850
  assert.equal(inspect().round,2)
  assert.equal(watched.t,3)
  assert(!watched.fast)
})
test('disconnect and socket replacement respect the last elapsed tick before clearing input',t=>{
  for(const replace of [false,true])for(const ms of [0,16,17,25,39]){
    let now=0
    const {host,peers,join}=teamRoom(t,2,{clock:()=>now})
    host.input('start')
    now=3000
    peers[1].input('input',{seq:1,tick:0,round:1,seed:host.state.seed,bomb:true,dir:1})
    now+=ms
    if(!replace)peers[1].close()
    const back=join(1)
    assert.equal(back.state.t,Math.floor(ms*RATE/1000))
    assert.equal(back.state.bombs.length,Number(ms>=17))
    assert.equal(back.state.players[1].dir,-1)
    now=3050
    host.input('input',{})
    join(1)
    assert.equal(host.state.players[1].laid,Number(ms>=17))
  }
})
test('a roller kick ignites on the first live cell, never behind the flame or the corner crate',()=>{
  for(const offset of [1,2,3,4,5]){
    const s=setup(3),[p,q,r]=s.players,k=at(s,4,4)
    Object.assign(p,{x:3.21,y:4,dir:1,kick:true,roll:true,push:10})
    Object.assign(q,{x:10,y:2});Object.assign(r,{x:10,y:6})
    s.bombs=[{k,range:2,at:80,owner:1}]
    s.grid[k+4]='E'
    s.fire.set(k+offset,{until:15,sources:[{owner:2,until:15}]})
    tick(s)
    if(offset<=3){
      assert.equal(s.events.find(e=>e.kind==='blast')?.k,k+offset)
      assert.equal(s.bombs.length,0)
    }else assert.equal(s.bombs[0].k,k+3)
  }
})
test('two directions on a crate corner resolve one kick, one chain and one self hit',()=>{
  for(const atTick of [1,2,3]){
    const s=setup(12),[p,q]=s.players,k=at(s,6,4)
    Object.assign(p,{x:4.21,y:4,dir:1,kick:true})
    Object.assign(q,{x:8.79,y:4,dir:3})
    s.grid[k+2]='+'
    s.grid[k-s.w]='E'
    s.bombs=[{k:k-1,owner:0,range:2,at:120},{k:k+2*s.w,owner:1,range:2,at:atTick},{k:k+1,owner:1,range:2,at:110}]
    run(s,atTick)
    assert.equal(s.events.filter(e=>e.kind==='push').length,1)
    assert.equal(s.events.filter(e=>e.kind==='blast'&&e.t===atTick).length,3)
    assert.equal(s.items[k-s.w],'bomb')
    assert.equal(s.grid[k+2],'.');assert(!s.fire.has(k+3))
    assert(!p.alive&&q.alive);assert.equal(p.self,1);assert.equal(q.chain,3)
  }
})
test('placement acknowledgments are private and a replacement socket cannot inherit a pending press',t=>{
  let now=0
  const views=[],results=[]
  const {host,peers,join}=teamRoom(t,2,{clock:()=>now,broadcastView:data=>views.push(JSON.parse(data))})
  const listen=ws=>{
    const send=ws.send.bind(ws)
    ws.send=raw=>{
      const m=JSON.parse(raw)
      if(m.type==='plantResult')results.push([ws===host?'host':'guest',m.slot,m.seq,m.result])
      send(raw)
    }
  }
  peers.forEach(listen)
  host.input('start')
  const press={seed:host.state.seed,round:1,tick:0,dir:-1,seq:1,bomb:true}
  now=3000
  host.input('input',press);peers[1].input('input',press)
  const back=join(1);listen(back)
  now+=20;back.input('input',{...press,tick:1})
  assert.deepEqual(results,[['host',0,1,'placed']])
  now+=20;host.input('input',{...press,tick:2,bomb:false,seq:2})
  assert.deepEqual(results,[['host',0,1,'placed'],['guest',1,1,'placed']])
  assert(views.every(v=>v.type==='state'&&v.state.players.every(p=>!('plantSeq' in p))))
})
test('Team TNT requires equal sides in sessions and starts exactly the previewed teams',t=>{
  for(let n=3;n<=12;n++){
    const {host,peers}=teamRoom(t,n,{session:true})
    if(n%2){
      peers[1].input('balance',{level:1})
      host.input('friendly',{enabled:true});host.input('start')
      assert.equal(host.state.phase,'lobby');assert.equal(host.state.players.length,n)
      host.input('balance',{level:n%3})
      assert.equal(host.state.players.at(-1).level,n%3)
      assert.equal(host.state.players.at(-1).team,1)
    }
    const sides=()=>peers[1].state.players.map(p=>[p.id,p.team])
    const before=sides()
    host.input('start')
    assert.equal(host.state.phase,'play');assert.deepEqual(sides(),before)
    assert.equal(before.filter(([,team])=>team===0).length,before.length/2)
  }
})
test('Team TNT revokes consent on player, connection or bot changes and rejects stale starts',t=>{
  let launch
  const {host,peers,join}=teamRoom(t,3,{beforeStart:(ws,start)=>launch=start})
  const confirm=()=>host.input('friendly',{enabled:true})
  peers[1].input('friendly',{enabled:true});host.input('start')
  assert.equal(host.state.phase,'lobby')
  confirm();assert(peers[1].state.friendly)
  const revision=host.state.teamRevision
  join(3);assert(!host.state.friendly)
  host.input('start',{revision});assert(!launch)
  host.input('start');assert(launch)
  peers[1].close();launch()
  assert.equal(host.state.phase,'lobby')
  assert.deepEqual(host.state.players.map(p=>p.team),[0,undefined,1,0])
  host.input('friendly',{enabled:true,revision});assert(!host.state.friendly)
  confirm();join(1);assert(!host.state.friendly)
  host.input('add',{level:0});confirm()
  const id=host.state.players.at(-1).id
  host.input('level',{id,level:2});assert(!host.state.friendly)
  confirm();host.input('remove',{id});assert(!host.state.friendly)
})
test('Team TNT friendly games use readiness without official starts, results or automatic rematches',t=>{
  let now=0,checks=0
  const {host,peers}=teamRoom(t,3,{clock:()=>now,beforePractice:(ws,start)=>{checks++;start()},
    beforeStart:()=>assert.fail('ranked gate'),onStart:()=>assert.fail('ranked start'),onResult:()=>assert.fail('ranked result')})
  host.input('friendly',{enabled:true});host.input('start')
  assert.equal(checks,1);assert(peers[2].state.friendly)
  now=500000;host.input('input')
  assert.equal(host.state.phase,'finished');assert(host.state.friendly)
  host.input('start',{seed:host.state.seed})
  assert.equal(host.state.phase,'lobby');assert(!host.state.friendly)
})
test('12 human sockets, read-only viewer, replacement, stale input, exactly one result',t=>{
  let now=0,viewer,results=[]
  const people=roster(12)
  const room=createGame({host:people[0],session:true,clock:()=>now,onResult:r=>results.push(r),broadcastView:v=>viewer=JSON.parse(v)})
  t.after(()=>room.close())
  function open(p){
    const ws=new EventEmitter()
    Object.assign(ws,{readyState:1,bufferedAmount:0,send:raw=>ws.value=JSON.parse(raw),close:()=>ws.emit('close')})
    room.connect(ws,p)
    ws.input=m=>ws.emit('message',JSON.stringify(m))
    return ws
  }
  const peers=people.map(open)
  room.watch({readyState:1,send(){}},{id:'watch'})
  assert.equal(viewer.state.mode,'classic')
  peers[2].input({type:'mode',mode:'hot'});assert.equal(viewer.state.mode,'classic')
  peers[0].input({type:'mode',mode:'team'});assert.equal(viewer.state.mode,'team')
  peers[0].input({type:'mode',mode:'classic'})
  peers[2].input({type:'start'});assert.equal(room.status().phase,'lobby')
  peers[0].input({type:'start'});assert.equal(viewer.state.players.length,12)
  peers[3].close();const back=open(people[3])
  assert.equal(back.value.state.players[3].online,true)
  room.updateUser({...people[3],name:'Mira vom Dashboard'})
  assert.equal(back.value.state.players[3].name,'Mira vom Dashboard')
  const msg={type:'input',seq:1,tick:0,round:1,seed:viewer.state.seed,dir:-1,bomb:true}
  now=3000
  peers[3].input(msg);peers[0].input(msg)
  room.watch({readyState:1,send(){}},{id:'watch'})
  assert.equal(viewer.state.players[3].action,undefined)
  now=420000;back.input(msg);back.input(msg)
  assert.equal(results.length,1);assert.equal(results[0].participants.length,12)
  assert.equal(viewer.state.players[3].laid,0)
  assert.equal(viewer.state.players[0].laid,1)
  assert.equal(room.status().phase,'finished')
})
for(const n of [1,2]){
  test('single match with '+n+' human(s): training isolation and local dashboard payload',t=>{
    const people=roster(n),reports=[],dashboard={event:{},active:new Set(),clock:()=>now,
      enqueue:body=>reports.push(structuredClone(body))}
    let report,now=0
    const room=createGame({host:people[0],clock:()=>now,onStart:(ids,delay)=>{
      report=Dashboard.prototype.begin.call(dashboard,['toyboxtnt'],people)
      report.start(0,delay,ids)
    },onResult:res=>report.finish(res)})
    t.after(()=>room.close())
    const clients=people.map(person=>{
      const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(raw){this.frame=JSON.parse(raw)}})
      room.connect(ws,person)
      return ws
    })
    const send=m=>clients[0].emit('message',JSON.stringify(m))
    for(let i=0;i<3;i++)send({type:'add',level:i})
    send({type:'switches',enabled:false})
    send({type:'start'})
    assert.deepEqual(clients[0].frame.state.gates,{})
    assert.equal(room.status().count,n+3)
    now=420000;send({type:'input'})
    assert.equal(room.status().phase,'finished')
    if(n===1){assert.equal(reports.length,0);return}
    const result=reports.at(-1),round=result.rounds[0]
    assert.equal(result.status,'completed')
    assert.equal(round.gameId,'toyboxtnt')
    assert.equal(result.rounds.length,1)
    assert.deepEqual(round.participantIds,people.map(p=>p.id))
    assert(round.awards.every(a=>round.participantIds.includes(a.playerId)))
  })
}

test('bomb and blast styles belong to the sending seat and the selected animal',t=>{
  let viewer
  const {host,peers,join,room}=teamRoom(t,2,{broadcastView:data=>viewer=JSON.parse(data).state})
  const guest=peers[1]
  host.input('mode',{mode:'classic'})
  host.input('add',{level:1})
  const choice={avatar:1,bomb:2,blast:1}
  const looks=()=>host.state.players.map(p=>[p.bombStyle??0,p.blastStyle??0])
  guest.input('look',{...choice,id:'id0'})
  host.input('look',{avatar:0,bomb:1,blast:2})
  for(const value of [-1,3,1.2,'1',null]){
    guest.input('look',{...choice,bomb:value})
    host.input('look',{avatar:0,bomb:0,blast:value})
  }
  guest.input('look',{avatar:0,bomb:0,blast:0})
  assert.deepEqual(looks(),[[1,2],[2,1],[0,0]])
  guest.input('figure',{avatar:2})
  guest.input('look',{...choice,blast:0})
  assert.deepEqual(looks(),[[1,2],[0,0],[0,0]])
  guest.input('figure',{avatar:1})
  const back=join(1)
  host.input('start')
  back.input('look',{...choice,bomb:0})
  room.watch({send(){}},{id:'watch'})
  assert.deepEqual(looks(),[[1,2],[2,1],[0,0]])
  assert.deepEqual(back.state.players,viewer.players)
  assert.deepEqual(host.state.players,viewer.players)
})
test('every blast in a mixed chain and each revenge throw retain their own source',()=>{
  const s=setup(4,'revenge')
  s.bombs=[{k:40,owner:0,range:2,at:1},{k:42,owner:1,range:2,at:120}]
  s.throws=[{k:80,owner:2,range:1,at:1,ghost:true}]
  s.t=1
  explode(s)
  assert.deepEqual(view(s).events.filter(e=>e.kind==='blast').map(e=>[e.k,e.owner]),[[40,0],[80,2],[42,1]])
})
test('personal animal choices are exclusive, survive profile updates and replace bot picks',t=>{
  const [host,guest]=roster(2)
  const room=createGame({host})
  t.after(()=>room.close())
  function join(user){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){this.emit('close')},
      send(raw){this.state=JSON.parse(raw).state},input(m){this.emit('message',JSON.stringify(m))}})
    room.connect(ws,user)
    return ws
  }
  const h=join(host),g=join(guest)
  h.input({type:'fill',level:1})
  g.input({type:'figure',id:host.id,avatar:9})
  h.input({type:'figure',avatar:9})
  for(const avatar of [-1,12,1.3,'4',null])g.input({type:'figure',avatar})
  room.updateUser({...guest,name:'Ada',avatar:3})
  const back=join(guest)
  h.input({type:'figure',avatar:6})
  assert.deepEqual(back.state.players.slice(0,2).map(p=>p.avatar),[6,9])
  assert.equal(new Set(h.state.players.map(p=>p.avatar)).size,12)
  h.input({type:'start'})
  back.input({type:'figure',avatar:1})
  assert.equal(h.state.phase,'play')
  assert.deepEqual(h.state.players.slice(0,2).map(p=>p.avatar),[6,9])
})
