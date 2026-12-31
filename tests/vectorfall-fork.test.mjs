import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,input} from '../app/games/vectorfall/engine.mjs'
import {BLOCK,FORK_LOCK,FORK_MERGE,course,courseTime,flight,lateral,lanes,padAt,travel} from '../app/public/vectorfall/rules.js'
import {route} from '../app/public/vectorfall/route.js'

const settings={mode:'solo',sector:0,tempo:100,protect:15,events:true}
function approach(x=0,shift=0){
  const g=match([{id:'test'}],settings,31415),p=g.players[0],b=g.track(3)
  assert.ok(b.fork)
  Object.assign(p,{x,to:x,shift,n:5,queue:9999,dir:1})
  g.t=b.base-1-shift
  tick(g)
  const press=(cmd,extra)=>input(g,p,{seq:p.seq+1,cmd,tick:g.t,...extra})
  const advance=local=>{while(!g.done&&courseTime(p,g.t)<b.base+local)tick(g)}
  return {g,p,b,press,advance}
}

test('Fork selection accepts a single tap from every lane, including correction on the final tick',()=>{
  for(const x of lanes(5))for(const shift of [-13,0,12])for(const side of [-1,1]){
    const {p,press,advance}=approach(x,shift)
    assert.equal(p.choice,x>0?1:-1)
    press(side<0?'right':'left',{fork:3})
    assert.equal(p.choice,-side)
    advance(FORK_LOCK-1)
    assert.equal(p.x,0)
    press(side<0?'left':'right',{fork:3})
    assert.equal(p.choice,side)
    advance(FORK_LOCK)
    assert.equal(p.branch,side)
    assert.equal(p.choice,0)
    press(side<0?'right':'left',{fork:3})
    assert.equal(p.to,0,'late correction must not move one lane')
    press('left')
    assert.equal(p.to,-1)
    advance(FORK_LOCK+16)
    assert.equal(p.x,-1)
    assert.equal(p.branch,side)
  }
})

test('Unattended fork follows the indicated side. Automatic entry and release do not alter distance',()=>{
  for(const x of [-1,0,1]){
    const {g,p,b,advance}=approach(x)
    const shown=p.choice
    advance(FORK_LOCK)
    assert.equal(p.branch,shown)
    assert.equal(flight(p,g.t,settings).d,travel(g.t,settings).d)
    g.t=b.base+FORK_MERGE-1
    tick(g)
    assert.equal(p.branch,0)
    assert.equal(p.choice,0)
  }
})

test('Split risk and rewards are deterministic on fully separated decks at every tempo',()=>{
  for(const tempo of [85,100,115])for(const mode of ['standard','hard']){
    const r={...settings,tempo,mode},track=course(31415,r)
    for(let i=3;i<40;i+=4){
      const b=track(i)
      if(!b.fork)continue
      const path=route(track,r,i)
      let bonuses=0
      assert.equal(path.gap(travel(b.base+FORK_LOCK,r).d),0)
      assert.equal(path.gap(travel(b.base+FORK_MERGE,r).d),0)
      for(const h of b.gates){
        const alt=h.right
        assert.equal(path.width(h.d,-1),7.25)
        assert.equal(path.width(h.d,1),6)
        assert.ok(path.gap(h.d)>=9)
        assert.equal(h.tick,alt.tick)
        assert.ok(alt.cell>h.cell)
        if(lateral(h.k)){
          assert.equal(h.closed.length,1)
          assert.equal(alt.closed.length,2)
          assert.ok(!alt.closed.includes(alt.pick)&&!h.closed.includes(h.pick))
          if(!padAt(h,h.pick)&&padAt(alt,alt.pick)===1)bonuses++
        }
      }
      assert.equal(bonuses,2)
    }
  }
})

test('Server awards route-specific energy and the bonus pad only on the correct road',()=>{
  for(const side of [-1,1]){
    const {g,p,b,press,advance}=approach()
    press(side<0?'left':'right',{fork:b.i})
    advance(FORK_LOCK)
    const h=side<0?b.gates[0]:b.gates[0].right
    p.x=p.to=h.pick
    advance(h.tick-b.base)
    assert.equal(p.hits,0)
    assert.equal(p.total-2*p.near,h.cell)
    assert.equal(p.shift,side>0?6:0)
    assert.equal(g.t,b.base+204)
  }
})

test('Merge compares live positions on a single tick, independent of seat order and shared ranks',()=>{
  for(const reverse of [false,true]){
    const g=match([{id:'A'},{id:'B'},{id:'C'}],{...settings,mode:'standard'},31415)
    const b=g.track(3),[a,h,c]=g.players
    if(reverse)g.players.reverse()
    g.t=b.base-1
    h.shift=6
    tick(g)
    assert.equal(a.forkStart,2)
    assert.equal(c.forkStart,2)
    h.shift=-6
    g.t=b.base+FORK_MERGE-1
    tick(g)
    for(const pilot of [a,c]){
      assert.deepEqual(pilot.forkResult,{at:g.t,change:1,place:1})
      assert.equal(pilot.forkStart,0)
      assert.equal(pilot.rank,0)
    }
    assert.equal(h.forkResult,undefined)
    assert.ok(h.branch!==0)
  }
})

test('All six route variants fit in the shared slabs and retain their silhouettes on handheld',async()=>{
  const {compileLayer,trackPath}=await import('../app/public/vectorfall/route.js')
  const seen=new Set()
  for(let sector=0;sector<3;sector++){
    const r={...settings,sector},track=course(31415,r)
    const road=route(track,r,3),copy=trackPath(structuredClone(road.sections))
    const b=road.sections.find(s=>s.i===3)
    assert.equal(b.announce,travel(b.base+FORK_LOCK-180,r).d)
    for(let start=Math.floor(b.announce/64)*64;start<=b.merge;start+=64){
      const desktop=compileLayer(start,road,null,false)
      const mobile=compileLayer(start,copy,null,true)
      assert.deepEqual(desktop.vertices,mobile.vertices)
      for(const sample of [desktop,mobile]){
        assert.ok(sample.cells[24]<=1080)
        assert.ok(sample.cells[25]<=670)
        assert.ok(sample.vertices[0].every(Number.isFinite))
      }
      if(start>b.split+b.entry&&start+64<b.merge-b.exit)seen.add(sector+'-'+desktop.cells[24])
    }
  }
  assert.ok(seen.size>=3)
})
