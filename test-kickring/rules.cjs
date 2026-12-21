const assert=require('node:assert/strict')
const {names, Match, mult, empty, at}=require('../app/public/kickring/game.js')
const make=(n=4)=>new Match(names.slice(0,n).map((name,k)=>({id:k,name})),60)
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


