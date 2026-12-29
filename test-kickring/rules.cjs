const assert=require('node:assert/strict')
const {names, Match, mult, empty, at}=require('../app/public/kickring/game.js')
const make=(n=4)=>new Match(names.slice(0,n).map((name,k)=>({id:k,name})),60)
for(const stunMs of [820,1300,1900]){
 const game=new Match([{id:0},{id:1}],60,1,0,1,stunMs)
 const input={0:empty(),1:empty()}
 const target=game.p[2],status=()=>game.frame().teams[1]
 assert.equal(status().block,'wait')
 game.delay=0;game.b.owner=2
 assert.equal(status().block,'ball')
 Object.assign(input[1],{press:1,tackle:true})
 game.update(1/60,input)
 assert.deepEqual(status().ack,[1,0])
 game.hit(game.p[0],target)
 assert.equal(status().block,'stun')
 game.b.x=0;game.b.y=150;game.b.vx=game.b.vy=0
 Object.assign(input[1],{press:2,tackle:true})
 while(target.stun>0){
  assert.equal(status().block,'stun')
  game.update(1/60,input)
 }
 assert.deepEqual(status().ack,[2,0])
 assert.equal(status().block,'')
 assert.equal(target.dash,0,'no queued tackle after stun')
 Object.assign(input[1],{press:3,tackle:true})
 game.update(1/60,input)
 assert.equal(status().block,'cooldown')
 assert.deepEqual(status().ack,[3,game.ev.find(e=>e[1]==='dash')[0]])
 game.teams[1].cd=.001
 assert.equal(status().cd,0)
 assert.equal(status().block,'cooldown','rounded zero is not a release')
}
for(const separation of [82,44]){
 const game=make(8),inputs=[]
 // Fix the opening toss for the ordered event-ID fixture.
 for(let k=0;k<8;k+=2)game.clashPriority.set(k+':'+(k+1),true)
 game.delay=0;game.b.y=155
 for(let k=0;k<8;k++){
  const dir=k%2?-1:1
  Object.assign(game.p[2*k],{x:(k%4<2?-66:66)-dir*separation/2,y:k>=4?40:-40})
  inputs.push({...empty(),x:dir,tackle:true,press:k+1})
 }
 for(let i=1;i<=4;i++){
  game.update(1/60,inputs)
  assert.equal(game.teams.reduce((total,t)=>total+t.hits,0),i<(separation===82?3:1)?0:4)
 }
 const state=game.frame()
 assert.deepEqual(state.ev.map(e=>e[0]),Array.from({length:12},(_,i)=>i+1))
 assert.deepEqual(state.teams.map(t=>t.ack),inputs.map((_,k)=>[k+1,k+1]))
 assert.deepEqual(state.ev.filter(e=>e[1]==='hit').map(e=>[e[4],e[6]]),[[0,1],[2,3],[4,5],[6,7]])
}
console.log('PASS tackle availability, no buffered attempt, eight confirmations and four timed hits')
let m=make(),p=m.p[0],q=m.p[2];m.teams[1].c=4
m.hit(p,q);assert.equal(m.teams[1].c,0);assert.equal(m.teams[0].c,1);assert.equal(q.stun,.82);assert.equal(q.immune,1.45)
m.hit(p,m.p[4]);assert.equal(mult(m.teams[0]),2)
m.hit(p,m.p[6]);m.hit(p,q);assert.equal(mult(m.teams[0]),3)
m.b.last=0;m.score(m.ar.goals[1]);assert.equal(m.teams[0].pts,3);assert.equal(m.teams[1].pts,-1);assert.equal(m.teams[0].c,0)
m=make();m.b.last=2;m.save(m.p[3]);m.touch(0);m.teams[0].c=0;m.score(m.ar.goals[1]);assert.equal(m.teams[0].pts,2);assert(m.goal.reb)
m=make();m.b.last=2;m.touch(1);m.score(m.ar.goals[1]);assert.equal(m.teams[2].pts,1);assert.equal(m.teams[1].pts,-1)
m=make();m.delay=0;Object.assign(m.b,{last:0,shot:1,x:-230,y:30,vx:-500});Object.assign(m.p[4],{x:-240,y:30})
m.update(1/60,{0:empty(),1:empty(),2:empty(),3:empty()});assert.equal(m.teams[2].c,2);assert.equal(m.teams[2].saves,1)
m=make();m.delay=0;m.b.owner=0;m.b.last=0
let inputs={0:{...empty(),a:true},1:empty(),2:empty(),3:empty()}
for(let i=0;i<38;i++)m.update(1/60,inputs)
inputs[0].a=false;m.update(1/60,inputs);assert.equal(m.b.pow,1)
console.log('PASS tackle, combo break, blocked shot, x2, x3, own goal, rebound, power shot')
for(let c=0;c<=4;c++){
 const match=make()
 match.delay=0;match.teams[2].c=c
 Object.assign(match.b,{last:0,shot:1,x:-230,y:30,vx:-500})
 Object.assign(match.p[4],{x:-240,y:30})
 match.update(1/60,{0:empty(),1:empty(),2:empty(),3:empty()})
 assert.equal(match.ev.find(e=>e[1]==='save')[6],Math.min(2,4-c))
 assert.equal(match.teams[2].pts,0)
 assert.equal(match.teams[2].c,Math.min(4,c+2))
 match.score(match.ar.goals[1])
 const team=match.frame().teams[2]
 assert.equal(team.pts,c>=2?3:2)
 assert.equal(team.goals,1)
 assert.equal(team.c,0)
 assert.equal(match.frame().teams[1].conceded,1)
}
{
 const match=make()
 match.b.last=1
 match.score(match.ar.goals[1])
 assert.equal(match.teams[1].conceded,1,'unassisted own goal is still conceded')
 assert.equal(match.teams[1].pts,-1)
 assert.equal(match.teams.reduce((total,t)=>total+t.goals,0),0)
}
function tenGoals(goalMs){
 const match=new Match([{id:0},{id:1}],60,1,0,1,820,goalMs)
 let ticks=0
 for(let i=0;i<10;i++){
  match.b.last=i%2
  match.score(match.ar.goals[1-i%2])
  const duration=i&&goalMs===1050?1.05:2.05
  assert.equal(match.delay,duration)
  assert.equal(match.frame().goal.duration,duration)
  while(match.goal){match.update(1/60,{});ticks++}
  assert.equal(match.delay,.72)
  while(match.delay>0){match.update(1/60,{});ticks++}
  assert.equal(match.time,60)
 }
 return {ticks,teams:match.frame().teams}
}
const classic=tenGoals(),quick=tenGoals(1050)
assert.deepEqual(quick.teams,classic.teams)
assert.deepEqual(tenGoals(12),classic)
assert((classic.ticks-quick.ticks)/60>=8)
for(const goalMs of [2050,1050]){
 const match=new Match([{id:0},{id:1}],60,1,0,1,820,goalMs)
 for(let i=0;i<2;i++){
  match.b.last=0;match.score(match.ar.goals[1])
  const input={...empty(),x:1,shotTap:true,tap:true,tackle:true,a:true}
  while(match.delay>0)match.update(1/60,{0:input})
  match.update(1/60,{0:input})
  assert.equal(match.teams[0].request,null)
  assert.equal(match.teams[0].charge,0)
  assert.equal(match.teams[0].cd,0)
  assert(match.p[0].vx>0)
  input.a=false;input.tackle=true
  match.update(1/60,{0:input})
  assert(match.teams[0].cd>0,'fresh tackle immediately after restart')
 }
}
for(const count of [2,3]){
 const match=new Match([{id:0},{id:1}],60,1,0,count,820,1050)
 match.delay=0
 for(const b of match.balls){
  b.last=0;match.score(match.ar.goals[1],b)
  assert.equal(b.wait,1.15)
  assert.equal(match.delay,0)
 }
 assert.equal(match.teams[1].conceded,count)
 assert.equal(match.teams[0].pts,count)
}
console.log('PASS streak gains, score balance, goal timing and multiball. Saved seconds:',(classic.ticks-quick.ticks)/60)
for(const setting of [820,1300,1900,0,1000,2000,'1300']){
 const stunMs=[820,1300,1900].includes(setting)?setting:820
 const game=new Match([{id:0},{id:1}],60,1,0,1,setting)
 const victim=game.p[2]
 game.hit(game.p[0],victim)
 assert.equal(victim.stun,stunMs/1000)
 assert.equal(victim.immune,Math.max(1.45,(stunMs+630)/1000))
 // Count active game time only, excluding the brief shared hit freeze.
 game.delay=game.freeze=0
 const controls={0:empty(),1:empty()}
 const activeTicks=Math.ceil(stunMs*60/1000)
 for(let i=1;i<activeTicks;i++)game.update(1/60,controls)
 assert(victim.stun>0)
 for(let i=0;i<2;i++)game.update(1/60,controls)
 assert.equal(victim.stun,0)
 assert(victim.immune>0)
 game.reset()
 const target=game.p[2]
 Object.assign(game.b,{x:target.x,y:target.y,pow:1,last:0,vx:650})
 game.advanceBall(game.b,1/60)
 assert.equal(target.stun,.49)
 assert.equal(target.immune,1)
}
console.log('PASS adjustable tackle stun, recovery, repeat-hit protection and independent power-shot stun')
for(let n=2;n<=12;n++){
 m=make(n)
 for(let s of m.ar.goals){
  let a=make(n);Object.assign(a.b,at(s,0,-1),{last:(s.t+1)%n});a.wall(a.b,7,true);assert.equal(a.goal.against,s.t)
 }
 assert.equal(m.ar.goals.length,n);assert.equal(m.p.length,n*2)
 for(let i=0;i<12500&&!m.ended;i++){
  m.update(1/60,{})
  if(i%30==0){
   for(let p of m.p)assert(Number.isFinite(p.x)&&Number.isFinite(p.y))
   assert(Number.isFinite(m.b.x)&&Number.isFinite(m.b.y))
   for(let t of m.teams)assert(t.c>=0&&t.c<=4)
  }
 }
 assert(m.ended)
 console.log(n,'teams, 1 minute completed,',m.teams.reduce((s,t)=>s+t.goals,0),'goals')
}


