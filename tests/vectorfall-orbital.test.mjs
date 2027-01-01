import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {orbitalHull,vessels} from '../app/public/vectorfall/orbital.js'
import {flybys} from '../app/public/vectorfall/activity.js'
import {sandWeight} from '../app/public/vectorfall/horizon.js'

test('Solar haze follows the two sector ramps without spilling into other skies',()=>{
  for(let i=0;i<8;i++){
    if(i===5)continue
    for(let k=0;k<=20;k++){
      const t=k/20
      assert.equal(sandWeight(i,5,t),t)
      assert.equal(sandWeight(5,i,t),1-t)
      assert.equal(sandWeight(i,i,t,{kind:'dust',power:1}),0)
      assert.equal(sandWeight(5,5,t),1)
    }
  }
  assert.equal(sandWeight(5,5,1,{kind:'dust',power:1}),1.23)
})

test('All orbital hulls retain their silhouette, normals and running lights across three detail levels',()=>{
  const geometry=new Set()
  for(const name of vessels){
    let last=0,bounds
    for(let l=0;l<=2;l++){
      const mesh=orbitalHull(name,l).finish(new T.Group(),name,null)
      const g=mesh.geometry
      g.computeBoundingBox()
      const a=g.attributes,n=a.position.count
      assert.ok(n>last&&n<[512,2500,3000][l],name+' level '+l+' vertices '+n)
      assert.ok(g.index.array.every(i=>i<n))
      assert.ok(a.uv1.array.some(v=>v===2))
      for(const field of Object.values(a)){
        assert.equal(field.count,n)
        assert.ok(field.array.every(Number.isFinite))
      }
      const size=g.boundingBox.getSize(new T.Vector3())
      assert.ok(size.x>7&&size.z>9&&size.y>2)
      if(bounds)assert.ok(size.distanceTo(bounds)<1.3)
      bounds=size;last=n
      if(l===2)geometry.add(size.toArray().join(','))
      g.dispose()
    }
  }
  assert.equal(geometry.size,3)
})

test('The handheld rotates the two shuttle designs while keeping one active at a time',()=>{
  const seen=new Set(),path={band:()=>({sector:6,fork:false}),width:()=>8}
  for(let t=0;t<1200;t+=3){
    let active=0
    flybys((...row)=>{
      if(!vessels.includes(row[11]))return
      active++;seen.add(row[11])
    },{spread(){}},path,t*.87,t,true,()=>true)
    assert.ok(active<=1)
  }
  assert.deepEqual(seen,new Set(vessels.slice(0,2)))
})
