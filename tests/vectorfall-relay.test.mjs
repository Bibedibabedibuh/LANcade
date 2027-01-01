import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {installations,relayModel} from '../app/public/vectorfall/relay.js'
import {flybys,districtMotion} from '../app/public/vectorfall/activity.js'

test('Relay assemblies have three bounded, deterministic levels with emissive details',()=>{
  for(const id of installations){
    let last=0
    for(let l=0;l<3;l++){
      const a=relayModel(id,l)
      assert.deepEqual(a.pos,relayModel(id,l).pos)
      const g=a.finish(new T.Group(),id,null).geometry
      const {position,uv1}=g.attributes,n=position.count
      assert.ok(n>last&&n<[512,1400,2800][l],id+' LOD '+l)
      last=n
      assert.ok(g.index.array.every(i=>i<n))
      assert.ok(uv1.array.some(v=>v===2))
      for(const field of Object.values(g.attributes)){
        assert.equal(field.count,n)
        assert.ok(field.array.every(Number.isFinite))
      }
      if(id==='RelayGate')for(let i=0;i<n;i++){
        assert.ok(Math.hypot(position.getX(i),position.getY(i))>13)
      }
      g.dispose()
    }
  }
})

test('Each satellite is one rigid assembly, with both orbits available on handhelds',()=>{
  const path={band:()=>({sector:6}),width:()=>8}
  for(const mobile of [false,true]){
    const seen=new Set()
    for(let t=0;t<1200;t+=3){
      const ids=[]
      flybys((...row)=>ids.push(row[11]),{spread(){}},path,t*.87,t,mobile,n=>n===1)
      const active=ids.filter(id=>installations.includes(id))
      assert.ok(active.length<=1)
      if(active.length)seen.add(active[0])
    }
    assert.deepEqual(seen,new Set(['RelayScope','RelayDish']))
  }
})

function district({fork=false,mobile=false,allowed=true,d=0,t=0}={}){
  const parts=[],path={band:()=>({sector:6,fork}),width:()=>8,gap:()=>fork?11.4:0}
  const move=districtMotion((...row)=>parts.push(row),{spread(){}},{begin(){},finish(){},room:()=>allowed})
  move(path,d,t,false,mobile,null)
  return parts.filter(p=>installations.includes(p[11]))
}
test('Stations clear both fork branches and yield to gameplay on both rendering paths',()=>{
  for(const mobile of [false,true]){
    const at=(rows,id)=>rows.find(p=>p[11]===id)
    const fork=district({fork:true,mobile})
    assert.equal(at(fork,'RelayGate'),undefined)
    assert.ok(at(fork,'RelayPower')[1]-13.5>19.4)
    assert.ok(at(fork,'RelayDock')[1]+1.5<-19.4)
    assert.ok(at(fork,'RelayControl')[1]+3.6<-19.4)
    const normal=district({mobile}),later=district({mobile,t:50})
    for(const [id,index] of [['RelayGate',8],['RelayRotor',10]]){
      assert.notEqual(at(normal,id)[index],at(later,id)[index])
    }
    assert.deepEqual(district({mobile,allowed:false}),[])
    // Station at z=188 is in the chunk beginning at 128 metres.
    const count=d=>district({d,mobile,fork:true}).filter(p=>p[0]===188).length
    assert.equal(count(36.99),0)
    assert.equal(count(37),2)
  }
})
