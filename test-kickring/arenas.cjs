const assert=require('node:assert/strict')
const {names, colors, Match, depth, lineup, dist}=require('../app/public/kickring/game.js')
assert.equal(new Set(names).size,12)
assert.equal(new Set(colors).size,12)
let variants=0
for(let n=2;n<=12;n++){
 for(let size=0;size<=2;size++){
  for(let mode=0;mode<=2;mode++){
   let roster=names.slice(0,n).map((name,k)=>({id:k,name}))
   let m=new Match(roster,9,size,mode)
   let a=m.ar
   assert.equal(a.goals.length,n)
   assert(a.goals.every(s=>s.w>a.g+7))
   assert.equal(a.posts.length,mode?Math.max(n,3)+(n==2?1:0):0)
   for(let o of a.posts){
    for(let s of a.sides){
     assert(depth(s,o)>o.r+24)
     if(s.t<0)continue
     assert(dist(o,lineup(s))>o.r+12)
    }
    for(let isBall of [true,false]){
     let r=isBall?7:12
     let t={x:o.x+o.r+r-1,y:o.y,vx:-400,vy:0,owner:-1,dash:0}
     m.wall(t,r,isBall)
     assert(dist(t,o)>=o.r+r)
     if(mode==2)assert(t.vx>=400)
     else if(isBall)assert(t.vx>0&&t.vx<400)
     else assert.equal(t.vx,0)
    }
   }
   // Goal celebrations and hit freezes stop the game clock. Check every
   // pause for stalls and count actual playing time independently.
   let liveTicks=0,stalled=0
   while(!m.ended){
    const time=m.time
    m.update(1/60,{})
    if(m.time===time){
     assert(++stalled<=180,'game clock stopped for over 3 seconds')
    }else{
     assert(m.time<time)
     stalled=0
     assert(++liveTicks<=541,'nine seconds of game time exceeded')
    }
    for(let p of m.p){
     assert(Number.isFinite(p.x)&&Number.isFinite(p.y))
     for(let o of a.posts)assert(dist(p,o)>=o.r+11.999)
    }
    for(let o of a.posts)assert(dist(m.b,o)>=o.r+6.999)
   }
   assert.equal(m.time,0)
   assert(liveTicks>=540)
   variants++
  }
 }
}
console.log('PASS',variants,'arena combinations: spawn clearances, players, shots, obstacle collisions, match completion')


