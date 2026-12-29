const {test}=require('node:test')
const assert=require('node:assert/strict')
const {Match,at,empty}=require('../app/public/kickring/game.js')
const duel=(balls=1)=>new Match([{id:0},{id:1}],60,1,0,balls)
const tick=(m,controls)=>m.update(1/60,controls)

for(const balls of [2,3])for(const loss of ['save','goal']){
 test(balls+' balls: no charge transfer after '+loss,()=>{
  const m=duel(balls),input=[{...empty(),shoot:true},empty()]
  m.delay=0
  const goal=m.ar.goals[1],spot=loss==='save'?at(goal,0,46):at(goal,49,13)
  Object.assign(m.p[0],spot,{dx:1,dy:0})
  Object.assign(m.b,{last:0,owner:0})
  Object.assign(m.balls[1],spot)
  m.teams[0].charge=.60
  tick(m,input)
  assert.equal(m.b.owner,-1)
  assert.equal(m.balls[1].owner,0)
  assert.equal(m.teams[0].charge,0,'charge stays with the original ball')
  // Turn away so dribbling ball two across the line is not a second legal goal.
  input[0].shoot=false;input[0].x=-1
  tick(m,input)
  assert(!m.ev.some(e=>e[1]==='kick'))
  assert.equal(m.teams[0].goals,loss==='goal'?1:0)
 })
}
test('a released button during the initial countdown does not fire at kickoff',()=>{
 const m=duel(),input=[{...empty(),tackle:true,x:1},{...empty(),shotTap:true}]
 while(m.delay>0)tick(m,input)
 tick(m,input)
 assert.equal(m.p[0].dash,0)
 assert.equal(m.teams[1].request,null)
 assert(m.p[0].vx>0)
 input[0].tackle=true
 tick(m,input)
 assert(m.p[0].dash>0)
})
test('intentional release and power threshold',()=>{
 for(const charge of [.539,.54,.541]){
  const m=duel()
  m.delay=0;m.b.owner=0;m.teams[0].charge=charge
  tick(m,[empty(),empty()])
  assert.equal(m.b.pow,Number(charge>=.54))
  assert.equal(m.ev.filter(e=>e[1]==='kick').length,1)
 }
})
test('two goals, separate respawn and one point per ball',()=>{
 for(const gap of [0,1,2]){
  const m=duel(3),input=[empty(),empty()]
  m.delay=0
  const restarts=[]
  for(let i=0;i<78;i++){
   for(const [j,when] of [0,gap].entries()){
    if(i===when)Object.assign(m.balls[j],at(m.ar.goals[1],j?52:-52,-1),{last:0})
   }
   const waiting=m.balls.map(b=>b.wait>0)
   tick(m,input)
   for(const [j,b] of m.balls.entries())if(waiting[j]&&!b.wait)restarts.push([j,i])
   assert(m.delay<=0)
  }
  assert.equal(restarts.length,2)
  assert.equal(restarts[1][1]-restarts[0][1],gap)
  assert.deepEqual(m.teams.map(t=>t.pts),[2,-2])
 }
})
test('earlier tackle wins independently of seat',()=>{
 for(const first of [1,0]){
  const m=duel(),input=[{...empty(),x:1},{...empty(),x:-1}]
  m.delay=0;m.b.y=180;m.p[0].x=-42;m.p[2].x=42
  input[first].tackle=true
  tick(m,input)
  input[1-first].tackle=true
  for(let i=0;i<8;i++)tick(m,input)
  assert.equal(m.teams[first].hits,1)
 }
})
test('exact ties alternate per pair for the match and never bypass immunity',()=>{
 const m=duel()
 for(let round=0;round<4;round++){
  m.reset();m.delay=0;m.b.y=180;m.p[0].x=-22;m.p[2].x=22
  tick(m,[{...empty(),x:1,tackle:true},{...empty(),x:-1,tackle:true}])
  if(round%2)assert.equal(m.teams[0].hits,m.teams[1].hits)
 }
 assert.equal(m.teams[0].hits,2)
 m.reset();m.delay=0;m.b.y=180;m.p[0].x=-22;m.p[2].x=22;m.p[2].immune=.5
 tick(m,[{...empty(),x:1,tackle:true},{...empty(),x:-1,tackle:true}])
 assert.equal(m.teams[1].hits,3)
})
