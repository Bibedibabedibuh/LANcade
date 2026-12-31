import test from 'node:test'
import assert from 'node:assert/strict'
import {maintain} from '../app/games/kronenkrawall/champions.mjs'
import {match,tick,act} from '../app/games/kronenkrawall/engine.mjs'
import {invasion,objective,think,waves} from '../app/games/kronenkrawall/bots.mjs'
import {footprint,inside,approach,covers} from '../app/public/kronenkrawall/defense.js'
import {health,housing,units,buildings,limits,occupied} from '../app/public/kronenkrawall/rules.js'

const roster=n=>Array.from({length:n},(_,i)=>({id:String(i),bot:i%4}))
const plot=(k,x,y)=>({k,x,y,l:1,hp:health(k,1)})
function setup(mode='crown',options={}){
 const g=match(roster(4),{mode,minutes:10,protect:0,...options})
 const p=g.players[0]
 Object.assign(p,{bot:3,progress:5,age:4,stage:10,wood:800,gold:800,food:800,mana:100})
 Object.assign(p.base[0],{l:4,hp:health(0,4)})
 g.t=210
 return {g,p}
}
function group(i,to,k,n,eta=200,edge=0){
 return {i,to,k,n,eta,edge,x:4,y:6,hp:units[k][5]*n,start:190,order:0}
}

test('Bots build legal, varied bases with continuous transverse walls and overlapping fire',()=>{
 const g=match(roster(8),{minutes:10,mode:'hill'})
 const layouts=new Set()
 while(g.t<370)tick(g)
 for(const p of g.players){
  const cells=new Set()
  for(const b of p.base)for(const c of footprint(b.k,b.x,b.y)){
   assert.ok(inside(c)&&!cells.has(c.x+','+c.y))
   cells.add(c.x+','+c.y)
  }
  layouts.add(p.base.slice(1,5).map(b=>b.x+','+b.y).join('/'))
  const walls=p.base.filter(b=>b.k===16)
  assert.ok(walls.length>=10&&walls.length%5===0)
  for(const i of [0,1,2,3]){
   const lane=approach(p,i)
   if(walls.some(b=>b.x===lane.point(3).x&&b.y===lane.point(3).y)){
    for(let d=-2;d<=2;d++){
     const {x,y}=lane.point(3,d)
     assert.ok(walls.some(b=>b.x===x&&b.y===y))
    }
   }
   assert.ok(lane.guns.length>=2)
  }
  for(const k of buildings.keys())assert.ok(p.base.filter(b=>b.k===k).length<=buildings[k][5])
  assert.ok(p.food>=0&&p.gold>=0&&p.wood>=0)
  assert.ok(occupied(g,p)<=limits(p,g.speed).cap)
 }
 assert.ok(layouts.size>=4)
})

test('Mode priorities respect shield, team, defeated kingdoms and contested allied crowns',()=>{
 const {g,p}=setup('gold')
 p.reserve[0]=24
 const [,one,two,three]=g.players
 one.shield=500;two.dnf=true
 assert.deepEqual([objective(g,p).to,objective(g,p).order],[3,1])
 three.out=200
 assert.ok(objective(g,p).to>=4)
 g.r.mode='hill'
 assert.equal(objective(g,p).to,4)
 g.r.mode='team';two.dnf=false;two.team=p.team
 g.sites[0].owner=two.i
 g.groups.push(group(1,4,0,20))
 assert.equal(objective(g,p).to,4)
 g.groups=[]
 assert.ok(objective(g,p).to>4)
 for(const mode of ['horde','siege']){
  g.r.mode=mode
  assert.equal(objective(g,p),undefined)
 }
})

test('A lone besieger alternates tower and keep assaults, then focuses the keep in the finale',()=>{
 const g=match(roster(2),{mode:'siege',minutes:10,protect:0,magic:false,heroes:false})
 const p=g.players[1]
 Object.assign(p,{progress:5,age:2,stage:3})
 const orders=[]
 for(const t of [120,160,200,240,450,490]){
  g.t=t;p.reserve[0]=18
  think(g,p,(s,player,m)=>{
   if(m.cmd!=='march')return false
   assert.equal(m.to,0)
   assert.equal(m.delay,0)
   orders.push(m.order)
   return true
  })
 }
 assert.deepEqual(orders,[2,0,2,0,0,0])
})

test('Siege readiness uses the three lobby levels and accepts an exact full wave threshold',()=>{
 for(const [bot,threshold] of [33,36,39].entries()){
  const g=match(roster(2),{mode:'siege',minutes:10,protect:0,magic:false,heroes:false})
  const p=g.players[1]
  Object.assign(p,{bot,progress:5,age:4,stage:10})
  p.base.push(...Array.from({length:4},()=>plot(19,1,1)))
  assert.equal(limits(p,g.speed).cap,60)
  const sent=[]
  for(const n of [threshold-1,threshold]){
   g.t+=100
   p.reserve[0]=n
   think(g,p,(_g,_p,m)=>{
    if(m.cmd!=='march')return false
    sent.push(m.troops[0])
    return true
   })
  }
  assert.deepEqual(sent,[threshold])
 }
})

test('A second anti-garrison squad needs a supporting army and respects permanent departures',()=>{
 for(const [seats,left,expected] of [[5,0,[4]],[9,0,[4]],[10,0,[4,8]],[10,2,[5]],[12,0,[4,8]]]){
  const g=match(roster(seats),{mode:'siege',minutes:25,protect:0,magic:false,heroes:false})
  g.t=480
  if(left)g.players[left].dnf=true
  const raids=[]
  for(const p of g.players.slice(1)){
   if(p.dnf)continue
   Object.assign(p,{bot:1,progress:5,age:2,stage:3})
   p.reserve[0]=18
   let order
   think(g,p,(_g,_p,m)=>{
    if(m.cmd!=='march')return false
    order=m.order
    return true
   })
   assert.notEqual(order,undefined)
   if(order===3)raids.push(p.i)
  }
  assert.deepEqual(raids,expected)
 }
})

test('A solo bot with a large camp masses troops but releases a last wave before timeout',()=>{
 const g=match(roster(2),{mode:'siege',minutes:60,protect:0,magic:false,heroes:false})
 const p=g.players[1]
 Object.assign(p,{progress:5,age:5,stage:11})
 p.base.push(...Array.from({length:4},()=>({...plot(19,1,1),l:2})))
 assert.equal(limits(p,g.speed).cap,200)
 const sent=[]
 for(const [t,n] of [[2550,130],[2600,160],[3560,130]]){
  g.t=t;p.reserve[0]=n
  think(g,p,(s,player,m)=>{
   if(m.cmd!=='march')return false
   sent.push(m.troops[0])
   return true
  })
 }
 assert.deepEqual(sent,[160,130])
})

test('Scouts prefer an uncovered flank, ignore hidden traps and distinguish anti-air',()=>{
 const {p}=setup()
 p.base.push(plot(9,3,13),plot(9,13,3),plot(9,24,13),plot(21,13,24))
 const edge=()=>invasion(p,p.reserve,0,3).edge
 p.reserve[0]=20
 assert.equal(edge(),3)
 p.base.push(plot(18,13,21))
 assert.equal(edge(),3)
 p.reserve[0]=0;p.reserve[11]=3
 assert.notEqual(edge(),3)
})
test('Guard screen leads a delayed breach, retaining a garrison and paying normal march costs',()=>{
 const {g,p}=setup('gold')
 p.reserve[0]=6;p.reserve[1]=3;p.reserve[5]=2;p.reserve[4]=5
 const orders=waves(p,g.players[1],{wall:true,order:1,to:1,edge:2},4)
 assert.equal(orders.length,2)
 const [front,rear]=orders
 assert.equal(front.troops[1],3);assert.equal(front.order,2)
 assert.equal(rear.troops[5],2);assert.equal(rear.order,1)
 assert.ok(rear.delay>front.delay)
 const used=occupied(g,p)
 for(const m of orders)assert.ok(act(g,p,m))
 assert.equal(occupied(g,p),used)
 assert.equal(housing(p.reserve),4)
 assert.ok(g.groups.every(u=>u.edge===2&&u.to===1))
 p.reserve.fill(0);p.reserve[9]=5
 assert.deepEqual(waves(p,null,{to:5},0),[])
})

test('Incoming air raid redirects construction and recalls an exposed island force',()=>{
 const {g,p}=setup()
 g.groups.push(group(1,0,11,3,g.t+14,2),group(0,5,0,12))
 g.sites[1].owner=0
 think(g,p,act)
 const flak=p.base.find(b=>b.k===21)
 assert.ok(flak&&flak.until<=g.t+14&&covers(flak,approach(p,2).point(3),true))
 assert.ok(g.groups[1].back)
 assert.equal(p.mana,100)
 assert.equal(p.attacks,0)
})
test('Medium defenders use Ice Block only against three simultaneous armies in a large siege',()=>{
 for(const scenario of ['overlap','same army','late','return','frozen','small','quit','easy','disabled','locked']){
  const g=match(roster(scenario==='small'?5:6),{mode:'siege',minutes:35,protect:0,magic:scenario!=='disabled',heroes:false})
  const p=g.players[0]
  Object.assign(p,{bot:scenario==='easy'?0:1,progress:5,age:5,stage:scenario==='locked'?3:12,mana:100})
  if(scenario==='quit')g.players[5].dnf=true
  g.t=210
  const lead=group(1,0,0,15)
  const flank=group(scenario==='same army'?1:2,0,0,5,scenario==='late'?211:200)
  if(scenario==='return')flank.back=true
  if(scenario==='frozen')lead.ice=g.t+3
  g.groups.push(lead,flank,group(3,0,0,5))
  think(g,p,act)
  const noCast=['easy','disabled','locked'].includes(scenario)
  assert.deepEqual(g.fields.map(f=>f.k),noCast?[]:[scenario==='overlap'?5:0],scenario)
  assert.equal(p.mana,noCast?100:65,scenario)
 }
})

test('In a duel only hard siege defenders use Ice Block against a single army',()=>{
 for(const bot of [0,1,2])for(const attacking of [false,true]){
  const g=match(roster(2),{mode:'siege',minutes:10,protect:0,heroes:false})
  const p=g.players[Number(attacking)]
  Object.assign(p,{bot,progress:5,age:5,stage:12,mana:100})
  g.t=210
  g.groups.push(group(1,0,0,15))
  const casts=[]
  think(g,p,(_g,_p,m)=>{
   if(m.cmd!=='spell')return false
   casts.push(m.k)
   return true
  })
  assert.deepEqual(casts,bot===0?[]:[attacking?3:bot===2?5:0])
 }
})

test('Bots time defensive magic at contact, respecting disabled magic and skill level',()=>{
 for(const magic of [true,false])for(const bot of [0,3]){
  const {p,g}=setup('crown',{magic})
  p.bot=bot
  maintain(g,p)
  const {x,y}=g.champions[0]
  g.groups.push({...group(1,0,0,15),x,y})
  think(g,p,act)
  assert.equal(p.mana,magic&&bot===3?65:100)
  assert.equal(g.fields.some(f=>f.k===5&&f.x===x&&f.y===y),magic&&bot===3)
  assert.ok(p.boost>g.t)
  g.t++
  think(g,p,act)
  assert.equal(p.mana,magic&&bot===3?65:100)
 }
})
test('Seeded decisions and mixed forces replay identically without exposing private bot plans',()=>{
 function run(){
  const g=match(roster(4),{minutes:10,mode:'gold'},912)
  const kinds=new Set()
  let waves=0
  while(!g.done){
   tick(g)
   for(const u of g.groups){
    kinds.add(u.k)
    if(u.start>g.t&&u.order===1)waves++
   }
  }
  assert.ok(waves>0&&kinds.size>=6&&kinds.has(4))
  assert.ok(g.players.some(p=>p.loot>0))
  assert.ok(!JSON.stringify(g.players).includes('"plan":'))
  return g.history
 }
 assert.deepEqual(run(),run())
})
