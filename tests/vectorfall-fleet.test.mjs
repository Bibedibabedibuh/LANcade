import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {racer,families} from '../app/public/vectorfall/fleet.js'
import {inventory} from '../app/public/vectorfall/inventory.js'
import {movingGate} from '../app/public/vectorfall/hazards.js'

test('Four distinct airframes stay inside their lane and LOD budgets',()=>{
  const noses=new Set()
  for(let f=0;f<4;f++){
    for(const [l,[min,max]] of [[100,200],[400,800],[1200,2500],[3000,5000]].entries()){
      const a=racer(f,l),tris=a.index.length/3
      assert.ok(tris>=min&&tris<=max)
      assert.ok(a.index.every(i=>i>=0&&i<a.pos.length/3))
      assert.ok(a.pos.every((x,i)=>Number.isFinite(x)&&(i%3||Math.abs(x)<2)))
      if(l===3)noses.add(Math.min(...a.pos.filter((_,i)=>i%3===2)))
    }
  }
  assert.equal(noses.size,4)
})
function bench(mobile){
  const scene=new T.Scene(),pool=inventory(scene,{mobile,parts:{skin:new T.MeshStandardMaterial()}})
  const g=scene.children[0].geometry
  const pose=new T.Object3D(),shift=new T.Matrix4(),skip=()=>{}
  const lights={spread:skip,deck:skip,beam:skip,sprite:skip}
  function put(z,x,y,w,h,d,c,t,roll=0,vertical,sweep=0,id){
    if(!id)return
    pose.position.set(x,y,-z);pose.scale.set(w,h,d)
    pose.rotation.set(0,sweep,roll);pose.updateMatrix()
    assert.equal(pool.place(id,pose.matrix,z),true)
  }
  return {pool,put,lights,g,shift}
}
test('Culling, handheld detail, sectors and reused buffers',()=>{
  const {pool,g,shift}=bench(false),m=new T.Matrix4()
  const draw=(z,sector,mobile=false,frustum)=>{
    pool.begin(false,mobile);pool.district(sector)
    assert.equal(pool.place(families[0],m,z),true)
    pool.finish(shift,frustum)
    return g.drawRange.count/3
  }
  const bytes=g.attributes.position.array
  assert.equal(draw(2,0),4096)
  const a=g.attributes.color.array.slice()
  assert.equal(draw(2,1,true),2136)
  assert.equal(draw(2,2),4096)
  assert.notDeepEqual(a,g.attributes.color.array)
  assert.ok(g.attributes.color.array.every(x=>Number.isFinite(x)&&x>=0))
  assert.equal(draw(200,2),140)
  m.makeTranslation(60,0,0)
  assert.equal(draw(2,0,false,new T.Frustum().setFromProjectionMatrix(shift)),0)
  assert.equal(g.attributes.position.array,bytes)
})
test('Paired fork with two convoys on each side and approaching traffic',()=>{
  for(const mobile of [false,true]){
    const {pool,put,lights,g,shift}=bench(mobile)
    for(let sector=0;sector<3;sector++)for(const distance of [4,27,42,76]){
      pool.begin(false,mobile);pool.district(sector)
      for(const mid of [-12,12])for(const hazard of ['convoy','traffic']){
        const g={hazard,k:hazard==='convoy'?1:0,n:5,closed:[-1,1],i:23,j:5,tick:60,d:distance+(hazard==='convoy'?0:62)}
        movingGate(g,mid,60,put,lights,()=>12,true,true,sector)
      }
      pool.finish(shift)
      assert.ok(g.drawRange.count>0)
      const length=g.attributes.position.updateRanges[0].count
      assert.ok(length<=g.attributes.position.array.length)
      assert.ok(g.index.array.subarray(0,g.drawRange.count).every(index=>3*index<length))
    }
  }
})
