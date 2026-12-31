import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {breakaway} from '../app/public/vectorfall/impact.js'
import {match,tick} from '../app/games/vectorfall/engine.mjs'
import {course,flight,travel,fallProgress,indicatedSpeed,fall,lateral,PAD,FALL_TICKS} from '../app/public/vectorfall/rules.js'

const rules={tempo:100,sector:0,mode:'solo',protect:0,events:true}
function start(r=rules){
  const g=match([{id:'pilot'}],r,21),p=g.players[0],h=g.track(0).gates[0]
  g.t=h.tick-1
  p.x=p.to=h.closed[0]
  return {g,p,h}
}

test('Solid hits slow the course continuously, recover and leave the next gate active',()=>{
  for(const protect of [0,15]){
    const {g,p,h}=start({...rules,protect})
    tick(g)
    assert.equal(p.exit,null)
    assert.equal(p.brokenGate,h.tick)
    assert.equal(p.shield,protect?1:0)
    assert.equal(Math.abs(p.crash.side),1)
    let f=flight(p,g.t,g.r)
    assert.equal(f.d,travel(h.tick,g.r).d)
    assert.equal(f.v,h.v/2)
    for(let i=1;i<=PAD;i++){
      tick(g)
      const next=flight(p,g.t,g.r)
      assert.ok(next.d>f.d&&next.v>f.v)
      f=next
    }
    assert.equal(f.v,h.v)
    assert.equal(f.time,g.t-7)
    if(!protect){
      const second=g.track(0).gates[1]
      while(!g.done&&g.t<second.tick+7)tick(g)
      assert.equal(p.brokenGate,second.tick)
      assert.equal(p.cause,second.k)
      assert.equal(p.flash-20,second.tick+7)
    }
  }
})

test('Reused hull restores all panel vertices, normals and indices after a crash or a camera cut',()=>{
  const geometry=new T.BoxGeometry(),body=new T.Mesh(geometry),visor=new T.Mesh()
  new T.Group().add(body,visor)
  const orig=geometry.clone(),damage=breakaway(body,[
    {side:-1,first:0,end:12,start:0,count:6},
    {side:1,first:24,end:36,start:12,count:6}
  ])
  const p={crash:{at:1,side:-1},brokenGate:1}
  for(const motion of [true,false]){
    damage.update(p,10,motion)
    if(motion)assert.notDeepEqual(geometry.attributes.position.array,orig.attributes.position.array)
    damage.update(p,40,motion)
    assert.notDeepEqual(geometry.index.array,orig.index.array)
    damage.update({...p,exit:61,cause:0},68,motion)
    assert.equal(visor.visible,false)
    damage.update({},0,motion)
    assert.equal(visor.visible,true)
    assert.deepEqual(geometry.index.array,orig.index.array)
    for(const key of ['position','normal'])assert.deepEqual(geometry.attributes[key].array,orig.attributes[key].array)
  }
})

test('Gap failure freezes real metres before the dive, without a solid impact',()=>{
  const {p,g}=start()
  const gap=Array.from({length:28},(_,i)=>g.track(i)).flatMap(b=>b.gates).find(h=>fall(h.k))
  g.t=gap.tick
  while(travel(g.t,g.r).d>=gap.start)g.t--
  tick(g)
  assert.equal(p.exit,g.t)
  assert.equal(p.pitEnd,gap.end)
  assert.equal(p.crash,undefined)
  assert.equal(p.brokenGate,undefined)
  assert.equal(p.metres,travel(g.t,g.r).d)
  assert.equal(fallProgress(p,g.t),0)
  assert.equal(indicatedSpeed(p,g.t+FALL_TICKS/2,360),180)
  assert.equal(indicatedSpeed(p,g.t+FALL_TICKS,360),0)
})

test('Ground and upper cells are exclusive. Only a clear jump earns the upper reward',()=>{
  for(const [air,low,n] of [[0,false,2],[4,false,0],[18,true,0],[18,false,10]]){
    const {p,g,h}=start()
    Object.assign(h,{upperCell:10,cell:2})
    p.x=p.to=h.pick;p.air=air;p.low=low
    tick(g)
    assert.equal(p.near,1)
    assert.equal(p.total,n+2*p.near)
    assert.equal(p.energy,p.total)
    assert.equal(p.pad||0,air?0:1)
  }
})

test('Occasional double pickups always use the same free line and tier on both roads',()=>{
  let count=0,single=0
  for(let seed=0;seed<12;seed++){
    const a=course(seed,rules),b=course(seed,rules)
    for(let i=0;i<34;i++)for(const g of a(i).gates){
      assert.equal(g.upperCell,b(i).gates[g.j].upperCell)
      if(!g.upperCell){single++;continue}
      count++
      assert.ok(lateral(g.k)&&!g.hazard&&g.cell<g.upperCell)
      assert.ok(!g.closed.includes(g.pick))
      if(g.right){
        assert.equal(g.upperCell,g.right.upperCell)
        assert.ok(!g.right.closed.includes(g.right.pick))
      }
    }
  }
  assert.ok(count>0&&count<single)
})
