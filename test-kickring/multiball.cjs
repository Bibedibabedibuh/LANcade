const assert=require('node:assert/strict')
const {names, Match, empty, at, dist}=require('../app/public/kickring/game.js')
const make=(n,bc,size=1,posts=0,stale)=>new Match(names.slice(0,n).map((name,k)=>({id:k,name,f:k%3})),8,size,posts,bc,stale)
let m=make(3,3)
m.delay=0
m.teams[0].c=4
for(let [i,b] of m.balls.entries())Object.assign(b,at(m.ar.goals[(i+1)%3],0,-1),{last:i})
m.update(1/60,{})
assert.deepEqual(m.teams.map(t=>t.pts),[2,0,0]);assert.equal(m.teams.reduce((s,t)=>s+t.goals,0),3)
assert(m.balls.every(b=>b.wait>0));assert(!m.delay)
for(let i=0;i<75;i++)m.update(1/60,{})
assert(m.balls.every(b=>!b.wait&&!b.goal&&b.age<.2))
m=make(3,3);m.delay=0
m.balls[0].owner=0;m.balls[1].owner=2
m.update(1/60,{0:empty(),1:empty()})
m.kick(m.p[2],empty(),.7)
assert.equal(m.balls[0].owner,0);assert.equal(m.balls[1].owner,-1);assert.equal(m.balls[1].pow,1)
m.hit(m.p[4],m.p[0]);assert.equal(m.balls[0].owner,-1)
// Stale arguments and packets must never introduce a second fielder or release the ball.
for(let stale of [2,3]){
 let game=make(2,1,1,0,stale);game.delay=0;game.b.owner=0
 game.update(1/60,{0:{...empty(),swap:true,pass:true,e:true,q:true},1:empty()})
 assert.equal(game.b.owner,0);assert.equal(game.p.length,4)
 assert.equal(game.frame().teams[0].a,0)
}
m=make(2,3);m.delay=0
let s=m.ar.goals[1]
Object.assign(m.balls[0],at(s,0,-1),{last:0})
Object.assign(m.balls[1],{x:0,y:0,vx:100})
m.update(1/60,{0:empty(),1:empty()});assert(m.balls[0].wait>0&&m.balls[1].x>0)
// A stationary dribbler facing the keeper used to trigger 30 saves per second.
for(let bc=1;bc<=3;bc++){
 const game=make(2,bc),players={0:empty(),1:empty()}
 game.delay=0;game.b.owner=0;game.b.last=0
 Object.assign(game.p[0],at(game.ar.goals[1],0,46),{dx:1,dy:0})
 game.update(1/60,players)
 assert.equal(game.b.owner,-1)
 if(bc>1)Object.assign(game.balls[1],at(game.ar.goals[1],0,46))
 game.update(1/60,players)
 if(bc>1)assert.equal(game.balls[1].owner,0)
 for(let i=0;i<13;i++)game.update(1/60,players)
 assert.equal(game.b.owner,-1)
 assert(dist(game.b,game.p[0])>30)
 assert.equal(game.serial,bc===1?1:2)
}
console.log('PASS concurrent scoring, respawn, uninterrupted play, legacy commands, power shots, tackle, keeper clearance')
let total=0
for(let n=2;n<=12;n++)for(let bc=1;bc<=3;bc++){
 for(let size=0;size<=2;size++)for(let mode=0;mode<=2;mode++){
  let m=make(n,bc,size,mode)
  assert.equal(m.p.length,n*2);assert.equal(m.p.filter(p=>p.keeper).length,n)
  assert.equal(m.balls.length,bc)
  for(let p of m.p)for(let o of m.ar.posts)assert(dist(p,o)>o.r+12)
  m.delay=0
  for(let i=0;i<120;i++){
   let input={0:{...empty(),x:1,a:i%23<4}}
   m.update(1/60,input)
   if(i%5==0){
    let ids=m.balls.map(b=>b.owner).filter(x=>x>=0)
    assert.equal(new Set(ids).size,ids.length)
    for(let b of m.balls)assert(Number.isFinite(b.x)&&Number.isFinite(b.y))
    for(let id of ids)assert.equal(m.p[id].keeper,false)
    for(let p of m.p)assert(Number.isFinite(p.x)&&Number.isFinite(p.y))
   }
  }
  total++
 }
}
console.log('PASS',total,'settings combinations')


