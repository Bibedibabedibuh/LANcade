import test from 'node:test'
import assert from 'node:assert/strict'
import {act,match,tick} from '../app/games/kronenkrawall/engine.mjs'
import {SIZE,units,health,training,limits,buildSeconds} from '../app/public/kronenkrawall/rules.js'
import {profile} from '../app/public/kronenkrawall/champions.js'
import {at,width,center,distance,edgeDistance,footprint,planMove,vacant} from '../app/public/kronenkrawall/defense.js'
import {entry,scout} from '../app/public/kronenkrawall/routes.js'

const plot=(k,x,y)=>({k,x,y,l:1,hp:health(k,1),hit:999})
test('All building sizes agree with tile ownership, collision checks and the isometric centre',()=>{
 const sizes=[4,3,3,3,3,3,3,4,3,3,3,3,3,3,3,3,1,1,1,4,3,3,2,3]
 for(const [k,n] of sizes.entries()){
  const b=plot(k,10,10),cells=footprint(k,b.x,b.y)
  assert.equal(width(k),n)
  assert.equal(new Set(cells.map(v=>v.y*SIZE+v.x)).size,n*n)
  const mid=n%2?10:10.5
  assert.deepEqual(center(b),{x:mid,y:mid})
  for(const v of cells){
   assert.equal(at([b],v),b)
   assert.equal(vacant([b],[v]),false)
   assert.equal(edgeDistance(v,b),0)
  }
  const min=Math.floor((n-1)/2)
  assert.equal(vacant([],footprint(k,min,min)),true)
  assert.equal(vacant([],footprint(k,min-1,min)),false)
  const max=SIZE-n+min
  assert.equal(vacant([],footprint(k,max,max)),true)
  assert.equal(vacant([],footprint(k,max,max+1)),false)
  assert.equal(vacant([b],footprint(k,10+n,10)),true)
  assert.equal(vacant([b],footprint(k,9+n,10)),false)
 }
})

function scenario(){
 const g=match([{id:'defender'},{id:'attacker'}],{minutes:10,protect:0})
 const p=g.players[0]
 Object.assign(p,{progress:5,age:5,stage:11,gold:1000,wood:1000})
 const keep=p.base[0]
 keep.hit=999
 function add(k,x,y){
  const b=plot(k,x,y)
  p.base.push(b)
  return b
 }
 function group(k,n=5,props={}){
  const u={id:++g.uid,i:1,to:0,k,n,hp:n*units[k][5],...entry(0),edge:0,order:0,eta:0,hit:0,...props}
  g.groups.push(u)
  return u
 }
 function step(seconds){for(let i=0;i<seconds*4;i++)tick(g)}
 return {p,g,keep,add,group,step}
}

// Ordered by rules.js. Values are from the supplied combat and heroes tables,
// independent of the runtime's generated data.
const troopRates=[
 [2.2,.4,1,1],[1.5,1,2,1.5],[3,3.5,1,1],[3,.6,1,1],[4,.4,1,1],[3,.5,1,1],
 [1.5,1.5,1.3,.75],[.8,10.05,5.312,4.48],[2,3,1.5,1.5],[2,4.5,.7,.2],[4,2.25,1,1],[2,2.5,1.25,1.25]
]
const heroRates=[
 [3,5,.75,.75],[2,1,1.2,1.2],[2,7,1.8,.75],[3,3,1.2,.4],
 [2,1,1.2,1.2],[3,3,1.2,.4],[2,7,1.8,.75],[3,4.5,.85,.45]
]
function close(actual,expected,tolerance=.0001){
 assert.ok(Math.abs(actual-expected)<tolerance,actual+' vs '+expected)
}
for(const [kind,rates] of [['troop',troopRates],['hero',heroRates]])for(const [index,values] of rates.entries()){
 test(kind+' '+index+' walks, stops and strikes at the source rates',()=>{
  const [speed,range,period,first]=values
  const {g,p,keep,group,step}=scenario()
  g.r.heroes=false // Disable automatic defenders while measuring one attacker.
  keep.hp=1e6
  const stats=kind==='hero'?profile({...p,hero:index}):null
  const k=stats?.k??index
  const u=group(k,1,stats?{stats,hero:index,hp:stats.max}:{})
  const goal=k===9?group(0,100,{hp:10,x:11.5,y:13,ice:100}):keep
  step(1)
  close(distance(u,entry(0)),speed)
  step(14)
  close(k===9?distance(u,goal):edgeDistance(u,goal),range)
  if(k!==9){
   const end=scout(p.base,k,0,0,13,stats).points.at(-1)
   close(end.x,u.x);close(end.y,u.y)
  }
  const hits=g.fx.filter(f=>f[7]===u.id&&(k===5||f[5]!==4)).map(f=>f[12])
  close(hits[0],distance(u,entry(0))/speed+first,.051)
  if(k===5){assert.equal(hits.length,1);return}
  assert.ok(hits.length>=(k===7?6:3))
  for(let i=0;i<hits.length;i++){
   const offset=k===7?Math.floor(i/3)*period+i%3*.128:i*period
   close(hits[i]-hits[0],offset)
  }
 })
}
test('Flight stops at the actual corner of a building and an archer on an island uses the same range',()=>{
 const {p,keep,group,step,g}=scenario()
 const point=scout(p.base,11,0,0,0).points.at(-1)
 close(edgeDistance(point,keep),2.5)
 g.sites[0].hit=100
 const archer=group(2,1,{to:2,i:0,x:2,y:6})
 const rival=group(0,10,{to:2,i:1,x:11,y:6,ice:100})
 step(1);close(archer.x,5)
 step(2);close(distance(archer,rival),3.5)
 assert.ok(rival.hp<450)
})

test('Shop time and the maximum recruitment batch match the host budget and housing checks',()=>{
 const {p,g,add}=scenario()
 add(4,4,8)
 const cap=limits(p,g.speed).cap
 p.reserve[0]=cap-7;p.food=54
 const offer=training(p,g.speed,0,null,cap-7)
 assert.equal(offer.n,6)
 const order={cmd:'train',fill:true,k:0,n:offer.n}
 for(const n of [0,-1,1.5,7,8,Infinity])assert.ok(!act(g,p,{...order,n}))
 assert.ok(act(g,p,order))
 assert.equal(p.food,0)
 assert.equal(p.queue[0].end,offer.duration)
 assert.ok(act(g,p,{cmd:'cancelTraining',job:p.queue[0].job}))
 assert.equal(p.food,54)
 assert.ok(act(g,p,{cmd:'build',k:1,x:1,y:2}))
 assert.equal(p.base.at(-1).until,buildSeconds(g.speed,1))
})
test('Cancelling midway only advances jobs in the same facility and refunds exactly once',()=>{
 const {p,g,add,step}=scenario()
 p.food=500
 add(4,4,8);add(5,2,8)
 for(const k of [0,2,1,0])assert.ok(act(g,p,{cmd:'train',k,n:5}))
 const [first,parallel,next,last]=p.queue
 const other={...parallel},duration=next.end-next.start
 step(1)
 const {food,gold}=p,cancel=job=>act(g,p,{cmd:'cancelTraining',job})
 assert.ok(cancel(first.job))
 assert.ok(!cancel(first.job))
 assert.deepEqual([p.food,p.gold],[food+45,gold+10])
 assert.deepEqual(parallel,other)
 assert.equal(next.start,g.t)
 assert.equal(last.start,g.t+duration)
 step(duration)
 assert.ok(!cancel(next.job))
 assert.equal(p.reserve[1],5)
 assert.equal(p.reserve[0],0)
})
test('Aiming and impact events identify the same archer, target centre and release tick',()=>{
 const {g,group,add,step}=scenario()
 const camp=add(19,2,5)
 const archer=group(2,2,{x:0,y:6,order:4})
 step(.25)
 assert.deepEqual(archer.pose,[2.5,5.5,0,1])
 assert.equal(g.fx.length,0)
 step(.75)
 assert.equal(archer.winding,null)
 const [[to,x,y,a,b,kind,,id,source]]=g.fx
 assert.deepEqual([to,x,y,a,b,kind,id,source],[0,archer.x,archer.y,2.5,5.5,2,archer.id,2])
 assert.ok(camp.hp<health(19,1))
})
test('Whole plots collide on each tile and swaps require equal intact buildings and explicit intent',()=>{
 const {p,g,add,keep}=scenario()
 const camp=add(19,1,1),shop=add(7,6,1),mine=add(1,11,2)
 const build=(k,x,y)=>act(g,p,{cmd:'build',k,x,y})
 assert.equal(at(p.base,{x:15,y:12}),keep)
 assert.equal(at(p.base,{x:2,y:2}),camp)
 assert.ok(!build(19,26,1)&&!build(8,2,2)&&!build(7,4,4)&&!build(1,11,12))
 assert.deepEqual([p.gold,p.wood],[1000,1000])
 const action={cmd:'move',fromX:1,fromY:1,k:19,x:6,y:1,axis:0,fromAxis:0,count:1}
 assert.equal(planMove(p.base,action).swap,shop)
 assert.ok(!act(g,p,action))
 assert.ok(!act(g,p,{...action,x:11,swap:true}))
 shop.hp--
 assert.ok(!act(g,p,{...action,swap:true}))
 shop.hp++
 assert.ok(act(g,p,{...action,swap:true}))
 assert.deepEqual([camp.x,shop.x,mine.x],[6,1,11])
 assert.ok(act(g,p,{...action,fromX:6,x:2,swap:true}))
 assert.ok(vacant(p.base,footprint(19,camp.x,camp.y),[camp]))
 assert.ok(!act(g,p,{...action,fromX:2,x:3,swap:true}))
 assert.ok(!act(g,p,{...action,k:0,fromX:13,fromY:13,x:10}))
})
test('Half-tile paths skirt solid footprints and short walls, archers stop early and flyers go straight',()=>{
 const {p,add,keep}=scenario()
 const camp=add(19,2,13)
 for(let y=12;y<=14;y++)add(16,6,y)
 const melee=scout(p.base,0,0,0),air=scout(p.base,10,0,0),archer=scout(p.base,2,0,0)
 assert.equal(melee.target,keep)
 assert.equal(melee.wall,null)
 assert.ok(melee.points.every(n=>edgeDistance(n,camp)>0||n.y===11.5||n.y===15.5||n.x===.5||n.x===4.5))
 assert.ok(melee.points.some(n=>n.x===6&&Math.abs(n.y-13)>=1.5))
 assert.equal(air.points.length,2)
 assert.equal(Math.round(air.points[1].y),13)
 assert.ok(archer.points.at(-1).x<melee.points.at(-1).x)
})
test('Closed wall forces a breach, sappers ignore stray posts and followers immediately use the gap',()=>{
 const {g,p,keep,add,group,step}=scenario()
 g.r.heroes=false // Isolate wall routing from sentry attacks.
 const stray=add(16,0,3)
 const walls=Array.from({length:28},(_,y)=>add(16,7,y))
 assert.equal(scout(p.base,0,0,0).wall,walls[13])
 assert.equal(scout(p.base,5,0,0).target,walls[13])
 const foot=group(0),sapper=group(5,1)
 step(2)
 assert.ok(foot.x<7&&sapper.n===1)
 step(1.5)
 assert.equal(sapper.n,0)
 assert.equal(walls[13].hp,0)
 assert.equal(stray.hp,health(16,1))
 step(.5)
 assert.ok(foot.x>7)
 step(3)
 assert.ok(keep.hp<health(0,1))
})
test('Auto uses troop roles and edge distance, holds targets and reacquires after destruction',()=>{
 const {p,add,group,step}=scenario()
 const hut=add(22,1,6),mine=add(1,3,3),gun=add(9,8,3)
 for(const [k,target] of [[0,hut],[1,gun],[4,mine]])assert.equal(scout(p.base,k,0,4).target,target)
 const foot=group(0,2,{order:4})
 step(.25)
 const closer=add(3,0,6)
 step(.25)
 assert.equal(foot.target,hut)
 hut.hp=0
 step(.25)
 assert.equal(foot.target,closer)
})
test('Healing prioritizes wounded ground groups, never heals flyers or attacks buildings, and recalls alone',()=>{
 const {g,keep,group,step}=scenario()
 g.r.heroes=false // Measure healer output without sentry damage.
 const foot=group(0,5,{x:4,y:6,hp:180,ice:100})
 const air=group(11,2,{x:3,y:6,hp:280,ice:100})
 const healer=group(9,1)
 step(3)
 assert.ok(healer.x>0&&foot.hp>180&&foot.hp<=225)
 assert.equal(air.hp,280)
 assert.equal(keep.hp,health(0,1))
 foot.n=0;step(.25)
 assert.ok(healer.back)
})
test('Windup, cooldown, resource bonus and splash distinguish ranged groups and raiders',()=>{
 const {add,group,step}=scenario()
 const mine=add(1,6,13),farm=add(3,6,16)
 mine.l=2;mine.hp=health(1,2)
 const mage=group(8,1,{order:1})
 step(2.5)
 assert.equal(mine.hp,150)
 step(.25)
 assert.equal(mine.hp,75)
 assert.equal(farm.hp,75) // Outside the 0.3-tile impact radius.
 mage.n=0
 group(4,1,{x:4,y:13,order:4})
 step(1.25)
 assert.equal(mine.hp,53)
})
test('Island fighters must close the distance and complete a windup before scoring damage',()=>{
 const {g,group,step}=scenario()
 g.sites[1].hit=100 // Isolate unit hits from the island's own defensive volley.
 const a=group(0,5,{i:0,to:3,x:3,y:6}),b=group(0,5,{i:1,to:3,x:9,y:6})
 step(1)
 assert.ok(a.x>3&&b.x<9)
 assert.equal(a.hp+b.hp,450)
 step(2)
 assert.ok(a.hp+b.hp<450)
 assert.equal(g.sites[1].hp,g.sites[1].max)
})
test('Wall upgrades charge once, skip maxed segments and require an intact row',()=>{
 const {p,g,add}=scenario()
 const walls=[1,2,3].map(x=>add(16,x,1))
 walls[0].l=3;walls[0].hp=health(16,3)
 const cmd={cmd:'wallsUp',x:2,y:1,count:3,axis:0}
 p.wood=1
 assert.ok(!act(g,p,cmd))
 assert.equal(p.gold,1000)
 p.wood=1000;walls[1].hp--
 assert.ok(!act(g,p,cmd))
 walls[1].hp++
 assert.ok(act(g,p,cmd))
 assert.deepEqual(walls.map(b=>b.l),[3,2,2])
 assert.deepEqual([p.gold,p.wood],[986,950])
 assert.ok(act(g,p,cmd)&&!act(g,p,cmd))
})
test('Cancelling an upgrade matches the job, refunds half once and never cancels construction',()=>{
 const {p,g,add}=scenario()
 const b=add(1,2,2),start={cmd:'up',x:b.x,y:b.y}
 assert.ok(act(g,p,start))
 const stop={...start,cmd:'cancelUpgrade',job:b.job}
 assert.ok(!act(g,p,{...stop,job:b.job+1}))
 assert.ok(act(g,p,stop)&&!act(g,p,stop))
 assert.equal(b.l,1)
 assert.deepEqual([p.gold,p.wood],[971,953])
 assert.ok(act(g,p,start)&&!act(g,p,stop))
 assert.ok(act(g,p,{cmd:'build',k:1,x:6,y:1}))
 assert.ok(!act(g,p,{cmd:'cancelUpgrade',x:6,y:1}))
})
