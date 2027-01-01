import test from 'node:test'
import assert from 'node:assert/strict'
import {sectors,course,flight,step,move,pilot} from '../app/public/vectorfall/rules.js'
import {descent,crashHold} from '../app/public/vectorfall/descent.js'
import {wreckEffects} from '../app/public/vectorfall/wreck.js'
import {synthesize,detonations} from '../app/public/vectorfall/sfx.js'

function incident(sector,change={}){
  const r={tempo:100,sector:(sector+sectors.length-5)%sectors.length,mode:'standard',protect:15,events:false}
  const b=course(31415,r)(22),g=b.gates[0]
  const p=pilot({id:'one',ship:3},6,r)
  for(let i=0;i<=32;i++){
    const t=g.tick+i-41
    if(sector===1&&i===24)move(p,'down',b.n,t)
    if(sector===2&&i===29)move(p,'right',b.n,t)
    step(p,t,b.n,g.v,b)
  }
  Object.assign(p,{exit:g.tick-9,cause:g.k,pitEnd:g.end,reason:p.low?'release':'height',hits:sector===2?2:1},change)
  const run=flight(p,p.exit,r)
  return [Object.freeze(p),Object.freeze(b),Object.freeze(run)]
}

test('Contact follows actual shaft walls, melt, reactor and sideways glance',()=>{
  for(let sector=0;sector<3;sector++){
    const [p,b,run]=incident(sector),drop=descent()
    const f=drop(p,p.exit,b,run)
    assert.equal(f.sector,sector)
    assert.equal(f.view,['chase','edge','impact'][sector])
    assert.equal(f.surface,['wall','melt','reactor'][sector])
    assert.ok(f.contact>10&&f.contact<=30)
    assert.equal(f.travel,0)
    assert.ok(f.speed>550)
    if(sector===2)assert.ok(f.graze>0)
    const at=drop(p,p.exit+f.contact,b,run)
    assert.ok(at.y<0&&at.travel>20&&at.travel+run.d<p.pitEnd)
    assert.equal(at.age,0)
    assert.equal(at.speed,0)
    assert.ok(crashHold(p)+8<=78)
  }
})
test('Drop is time based, handles seeks, late observers, rematch and a different victim',()=>{
  const [p,b,run]=incident(0),drop=descent()
  for(const age of [2,8,7.3,25,32,55,78,95]){
    const f=drop(p,p.exit+age,b,run)
    assert.deepEqual(f,descent()(p,p.exit+age,b,run))
    assert.ok(Object.values(f).filter(n=>typeof n==='number').every(Number.isFinite))
  }
  for(const repl of [{exit:null},{cause:4}])assert.equal(drop({...p,...repl},p.exit,b,run),null)
  assert.equal(drop({...p,id:'two',reason:'early'},p.exit,b,run).view,'impact')
  assert.equal(drop(p,p.exit,b,run).view,'chase')
})
test('Time, offset, speed and lane stay bounded with early and forced landings',()=>{
  for(const sector of [0,1,2])for(const v of [180,360,560,720])for(const remaining of [.2,3,7,13,28,47]){
    const [p,b]=incident(sector,{reason:'early'}),run={v,d:p.pitEnd-remaining},drop=descent()
    let last=0
    for(let i=0;i<=78;i++){
      const f=drop(p,p.exit+i,b,run)
      assert.ok(f.travel>=last-.001&&f.travel<=remaining+.001&&f.speed>=0)
      assert.ok(Math.abs(p.x*4+f.x)<=6)
      assert.ok(f.surface)
      last=f.travel
    }
  }
})
test('No flash before impact. One lamp, bounded particle count, reduced-motion fallback',()=>{
  for(let sector=0;sector<3;sector++){
    const [p,b,run]=incident(sector),drop=descent()
    for(let i=0;i<78;i++){
      const f=drop(p,p.exit+i,b,run)
      for(const lite of [true,false])for(const motion of [true,false]){
        let lamps=0,count=0
        function emit(...a){count++;assert.ok(a.every(Number.isFinite))}
        const lights={spark:emit,mist:emit,sprite:emit,beam:emit,spread:emit,flash(){lamps++}}
        wreckEffects(f,run.d+f.travel,f.x,f.y,lights,lite,motion)
        assert.ok(lamps<=1)
        if(f.age<0)assert.equal(lamps,0)
        assert.ok(count<(motion?lite?85:165:4))
      }
    }
  }
})
test('Sector crashes and failures use distinct finite stereo samples',()=>{
  const sums=new Set()
  for(const kind of [...detonations,'freefall','scrape']){
    const [l,r]=synthesize(kind)
    assert.ok(l.every(x=>Math.abs(x)<=1)&&r.every(x=>Math.abs(x)<=1))
    assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.02))
    assert.ok(Math.abs(l.at(-1))<.001)
    sums.add(l.reduce((sum,n)=>sum+n*n,0).toFixed(2))
  }
  assert.equal(sums.size,5)
})
