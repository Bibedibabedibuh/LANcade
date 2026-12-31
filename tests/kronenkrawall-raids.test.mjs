import test from 'node:test'
import assert from 'node:assert/strict'
import {match,act,tick,raidSnapshots} from '../app/games/kronenkrawall/engine.mjs'
import {SIZE,C,units} from '../app/public/kronenkrawall/rules.js'
import {entry} from '../app/public/kronenkrawall/routes.js'
import {pin,perimeter,position,formation,preview,targets,nextTarget,milestones} from '../app/public/kronenkrawall/raids.js'

function game(){
 const g=match(Array.from({length:4},(_,i)=>({id:String(i)})),{minutes:10,protect:0})
 for(const p of g.players){
  p.progress=5;p.reserve[0]=10;p.reserve[2]=6;p.gold=900
 }
 return g
}
const squad=(n=3,m=2)=>units.map((_,k)=>k===0?n:k===2?m:0)
const march=(troops=squad())=>({cmd:'march',to:0,edge:1,order:4,troops})
const step=(g,seconds)=>{for(let j=0;j<4*seconds;j++)tick(g)}

test('All 112 rim points round-trip, with centre defaults for legacy marches',()=>{
 const distinct=new Set()
 for(let q=0;q<4*SIZE;q++){
  const {x,y}=position(q)
  assert.equal(perimeter(x,y),q)
  assert.ok(x===-1||x===SIZE||y===-1||y===SIZE)
  distinct.add([x,y].join())
 }
 assert.equal(distinct.size,4*SIZE)
 assert.equal(perimeter(C,C),undefined)
 assert.equal(perimeter(90,C),undefined)
 for(let edge=0;edge<4;edge++)assert.deepEqual(position(pin(edge)),entry(edge))
})
test('Scouting cycles only hostile, unshielded targets, also during global peace',()=>{
 const g=game(),[v,p,b,c]=g.players
 assert.equal(nextTarget(g,p,b.i),c)
 assert.equal(nextTarget(g,p,c.i),v)
 g.speed.peace=10
 assert.deepEqual(targets(g,p),[])
 g.t=11;c.team=p.team;b.shield=12
 assert.deepEqual(targets(g,p),[v])
 assert.equal(nextTarget(g,p,v.i),undefined)
 b.dnf=true;v.out=1;g.t=15
 assert.deepEqual(targets(g,p),[])
})
test('Invalid split orders, invalid beach placements and shields reject the entire march',()=>{
 const g=game(),[v,p]=g.players
 const before=p.reserve.slice(),good=squad().map(()=>pin(0))
 for(const drops of [null,{},[],[...good,1],...[-1,4*SIZE,1.3,'2',null].map(x=>[x,...good.slice(1)])]){
  assert.equal(act(g,p,{...march(),drops}),false)
 }
 assert.equal(act(g,p,{...march(),drops:good,to:4}),false)
 v.shield=1
 assert.equal(act(g,p,{...march(),drops:good}),false)
 assert.deepEqual(p.reserve,before)
 assert.equal(g.groups.length+p.attacks+g.raids.size,0)
})
test('Different troop classes use the exact previewed spawn and keep a shared delayed departure',()=>{
 const g=game(),[v,p]=g.players
 const troops=squad(),drops=formation(troops,pin(2,1),{2:pin(3,10)})
 v.base.push({k:8,x:11,y:1,hp:100,l:1,hit:999})
 v.base[0].hit=999
 assert.ok(act(g,p,{...march(troops),drops,delay:5}))
 for(const u of g.groups){
  const route=preview(v.base,troops,drops,4,u.k)
  assert.deepEqual([u.x,u.y],[route.points[0].x,route.points[0].y])
  assert.equal(u.start,5)
  assert.equal(u.eta,5+g.speed.travel)
  assert.equal(u.edge,u.k===0?2:3)
  if(!u.k)assert.equal(route.exposed.length,1)
 }
 step(g,5+g.speed.travel)
 for(const u of g.groups)assert.equal(u.target,preview(v.base,troops,drops,4,u.k).target)
})
test('Independent raid records count real loot and unique buildings across waves, excluding barriers and traps',()=>{
 const g=game(),[v,p,b]=g.players
 v.base[0].hit=999;v.base[0].hp=1
 v.base.push({k:1,x:0,y:6,l:1,hp:1},{k:16,x:10,y:2,l:1,hp:100},{k:18,x:11,y:2,l:1,hp:10})
 assert.ok(act(g,p,{...march(squad(5,0)),edge:0}))
 assert.ok(act(g,p,{...march(squad(1,0)),edge:0,delay:1}))
 assert.ok(act(g,b,{...march(squad(1,0)),delay:15}))
 step(g,11)
 let [own,other]=raidSnapshots(g)
 assert.deepEqual([own.sent,own.broken,own.total,own.gold],[6,1,2,80])
 assert.deepEqual(milestones(own),{percent:50,goals:[true,false,false]})
 assert.equal(other.gold+other.broken,0)
 assert.ok(!('standing' in own))
 step(g,9)
 ;[own,other]=raidSnapshots(g)
 assert.equal(own.keep,true)
 assert.equal(own.gold,p.loot)
 assert.deepEqual(milestones(own).goals,[true,true,true])
 assert.deepEqual(milestones(other).goals,[false,false,false])
 assert.ok(g.groups.every(u=>u.back))
})
test('Practice launch validates all waves atomically and recalls the entire formation',()=>{
 const g=game(),p=g.players[1]
 p.reserve[1]=3;p.reserve[5]=4
 const troops=squad(4,0)
 troops[1]=2;troops[5]=3
 const before=p.reserve.slice()
 const order={...march(troops),breach:true,delay:5}
 assert.equal(act(g,p,{...order,delay:10}),false)
 assert.equal(act(g,p,{...order,to:5}),false)
 assert.equal(act(g,p,{...order,troops:squad()}),false)
 assert.deepEqual(p.reserve,before)
 assert.equal(g.groups.length,0)
 assert.ok(act(g,p,order))
 assert.deepEqual(g.groups.map(u=>[u.k,u.n,u.start]),[[1,1,5],[5,2,5.5],[0,4,10.5],[1,1,10.5],[5,1,10.5]])
 assert.equal(raidSnapshots(g)[0].sent,9)
 assert.ok(act(g,p,{cmd:'return',to:0}))
 step(g,8)
 assert.deepEqual(p.reserve,before)
 assert.equal(raidSnapshots(g)[0].lost,0)
})
test('Defence casualties persist after a wipe, a new march starts a fresh record',()=>{
 const g=game(),[v,p]=g.players
 v.base.push({k:9,x:6,y:0,l:3,hp:500})
 assert.ok(act(g,p,march(squad(1,0))))
 step(g,9)
 assert.equal(raidSnapshots(g)[0].lost,1)
 assert.ok(act(g,p,march(squad(2,0))))
 const [record]=raidSnapshots(g)
 assert.deepEqual([record.sent,record.lost,record.gold],[2,0,0])
})
