import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick} from '../app/games/vectorfall/engine.mjs'
import {BLOCK,action,course,courseTime,hit,lanes,lateral,move,sideGate,travel} from '../app/public/vectorfall/rules.js'
import {route} from '../app/public/vectorfall/route.js'
import {condition,weatherNames} from '../app/public/vectorfall/conditions.js'

const settings={mode:'standard',sector:0,tempo:100,protect:15,events:true}
test('stage thresholds, deterministic hazards, both routes and all sector states',()=>{
  const first=new Map(),conditions=new Set()
  for(let sector=0;sector<3;sector++){
    const r={...settings,sector},a=course(4321,r),b=course(4321,r)
    for(let i=0;i<38;i++){
      const block=a(i)
      assert.deepEqual(block,b(i))
      const c=condition(block,block.base+240,true)
      assert.equal(condition(block,block.base+240,false),undefined)
      if(i<5)assert.equal(c,undefined)
      else{
        conditions.add(c.kind)
        assert.equal(c.disaster,i>=20)
        assert.equal(c.critical,i>=30)
      }
      for(const g of block.gates){
        if(g.hazard&&!first.has(g.hazard))first.set(g.hazard,g.tick/60)
        if(block.fork){
          assert.equal(g.right.tick,g.tick)
          assert.ok(g.right.cell>g.cell)
          assert.equal(g.right.hazard,g.hazard)
          if(lateral(g.k))assert.notEqual(g.right.target,g.target)
        }
        for(const h of [g,sideGate(g,1)]){
          if(!lateral(h.k))continue
          assert.ok(lanes(h.n).some(x=>!hit(h,x,0,false)))
          for(const x of h.closed)assert.ok(hit(h,x,0,false))
          assert.ok(!hit(h,h.target,0,false))
        }
      }
    }
  }
  assert.deepEqual(conditions,new Set(Object.keys(weatherNames)))
  for(const [name,from,to] of [['traffic',30,60],['convoy',60,120],['drone',60,120],
    ['rotor',120,180],['collapse',120,180],['cargo',120,180],['wave',180,240],['girder',240,420]])
    assert.ok(first.get(name)>=from&&first.get(name)<to,name)
})

test('both fork choices survive seven minutes without a shield at all tempos',()=>{
  for(const tempo of [85,100,115]){
    const r={...settings,mode:'hard',tempo,protect:0}
    const g=match([{id:'A'},{id:'B'}],r,8765)
    let forks=0
    for(let t=-179;t<=25200;t++){
      if(g.t>=0)for(const p of g.players){
        const time=courseTime(p,g.t),b=g.track(Math.floor(time/BLOCK)),local=time-b.base
        const h=sideGate(b.gates.find(gate=>gate.tick>time),p.branch)
        if(p.low)move(p,'up',b.n,g.t)
        if(!h)continue
        const dt=h.tick-g.t-(p.shift||0)
        if(b.fork&&local>=40&&local<106&&p.x===p.to)move(p,p.slot?'right':'left',b.n,g.t)
        if(b.fork&&local===108){assert.equal(p.branch,p.slot?1:-1);forks++}
        if(dt<=48&&p.x===p.to&&p.x!==h.target)move(p,h.target>p.x?'right':'left',b.n,g.t)
        if(dt===18&&action(h.k)==='J')move(p,'jump',b.n,g.t)
        if(dt<14&&action(h.k)==='C')move(p,'down',b.n,g.t)
      }
      tick(g)
      assert.ok(!g.done,'tempo '+tempo+' tick '+g.t)
    }
    assert.ok(forks>=10)
    for(const p of g.players)assert.equal(p.hits,0)
  }
})

test('lane tapers are continuous across rebuilt route windows and end before the next gate',()=>{
  for(const tempo of [85,115]){
    const r={...settings,tempo},track=course(57,r)
    for(let i=1;i<=38;i++){
      const b=track(i),a=route(track,r,i-1),c=route(track,r,i)
      let last
      for(let t=b.base-65;t<=b.base+108;t++){
        const z=travel(t,r).d,w=c.width(z)
        assert.equal(w,a.width(z))
        if(last!=null)assert.ok(Math.abs(last-w)<.32)
        last=w
      }
      assert.equal(last,b.n*2)
      for(const h of b.gates)assert.equal(c.width(h.d),b.n*2)
    }
  }
})
