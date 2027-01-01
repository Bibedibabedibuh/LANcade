import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {cx,cy,yaw,pitch,bank,inside,section,boxMaterial,route} from '../app/public/vectorfall/route.js'
import {trackFrustum} from '../app/public/vectorfall/visibility.js'
import {trim,trimUV} from '../app/public/vectorfall/trim.js'
import {bridgeAt} from '../app/public/vectorfall/scenery.js'
import {BLOCK,travel,course,sectors,sectorKit} from '../app/public/vectorfall/rules.js'

test('visual centreline, tangent and banking agree throughout a long run',()=>{
  const delta=.01
  for(let z=0;z<150000;z+=13){
    for(const [curve,angle,sign] of [[cx,yaw,-1],[cy,pitch,1]]){
      const slope=(curve(z+delta)-curve(z-delta))/(2*delta)
      assert.ok(Math.abs(Math.atan(slope)-sign*angle(z))<1e-7)
    }
    assert.ok(Math.abs(bank(z))<.13)
    assert.ok(Math.abs(pitch(z))<.15)
    assert.ok(!(inside(z)&&bridgeAt(Math.floor(z/8))))
  }
})

test('Eight synchronized worlds rotate every four blocks without changing the course clock',async()=>{
  const {condition,weatherNames}=await import('../app/public/vectorfall/conditions.js')
  const {palettes}=await import('../app/public/vectorfall/route.js')
  assert.equal(new Set(sectors).size,8)
  const random=new Set()
  for(let seed=0;seed<128;seed++)random.add(course(seed,{mode:'standard',sector:-1,tempo:100})(0).sector)
  assert.equal(random.size,8)
  for(const sector of sectors.keys()){
    const settings={mode:'standard',sector,tempo:100,events:true,protect:0}
    const a=course(31415,settings),b=course(31415,settings)
    for(let i=0;i<=36;i++){
      const block=a(i),id=block.sector
      assert.equal(id,(sector+Math.floor(i/4))%sectors.length)
      assert.ok([0,1,2].includes(sectorKit(id)))
      assert.equal(palettes[id].length,6)
      assert.deepEqual(block,b(i))
      const c=condition(block,block.base+250,true)
      if(c)assert.equal(weatherNames[c.kind].split('|').length,2)
    }
  }
})

test('districts stay within reusable panel and instance buffers on wide split tracks',()=>{
  const stage=new T.Group(),panels=new T.MeshBasicMaterial(),boxes=boxMaterial(null)
  const pool=section(stage,panels,boxes,{place(){}})
  const [instances,quads]=stage.children
  const mesh=quads.geometry,counts=new Set()
  function verify(z,path,detail){
    pool.build(z,path,detail)
    const n=mesh.drawRange.count/6
    assert.ok(n>0&&n<=mesh.index.count/6)
    assert.ok(instances.count>0&&instances.count<=instances.instanceMatrix.count)
    assert.ok(mesh.attributes.position.array.subarray(0,n*12).every(Number.isFinite))
    assert.ok(instances.instanceMatrix.array.subarray(0,instances.count*16).every(Number.isFinite))
    return n
  }
  for(const sector of sectors.keys()){
    for(const fork of [false,true]){
      const path={gates:[],band:()=>({sector,fork,n:5}),gap:()=>fork?13.4:0,
        roads:()=>fork?[-13.4,13.4]:[0]}
      for(let j=0;j<380;j+=4){
        const z=8*j,n=verify(z,path,1)
        if(fork&&sector<3)assert.equal(verify(z,path,0),n)
        else verify(z,path,0)
        const distant=verify(z,path,-1)
        if(fork&&sector<3)assert.equal(distant,n)
        const uv=mesh.attributes.uv.array.subarray(0,distant*8)
        assert.ok(uv.every(v=>v>=0&&v<=1))
        counts.add(n)
      }
    }
  }
  assert.ok(counts.size>20)
  // Revisit a section after unrelated tunnel, bridge, fork and LOD builds.
  const r={tempo:100,sector:0,mode:'standard',protect:0,events:true},track=course(31415,r)
  const snapshot=()=>{
    verify(64,route(track,r,0),1)
    return [mesh.attributes.position,mesh.attributes.color,mesh.attributes.vfCast,mesh.attributes.vfFloor]
      .map(a=>a.array.slice(0,mesh.drawRange.count/6*4*a.itemSize))
  }
  const first=snapshot()
  for(let i=0;i<60;i++){
    const path=route(track,r,i)
    for(const t of [0,109,312,688]){
      const z=64*Math.floor(travel(i*BLOCK+t,r).d/64)
      verify(z,path,i%2)
    }
  }
  assert.deepEqual(snapshot(),first)
  instances.dispose();instances.geometry.dispose();mesh.dispose();panels.dispose();boxes.dispose()
})

test('camera cuts, rolled views and rebasing retain the original instance and panel streams',()=>{
  const stage=new T.Group(),cam=new T.PerspectiveCamera(57,1.7,.1,420)
  const view=trackFrustum(),pool=section(stage,new T.MeshBasicMaterial(),boxMaterial(null),{place(){}})
  const [inst,panels]=stage.children,geo=panels.geometry
  const path={gates:[],band:()=>({sector:2,n:3}),gap:()=>0,roads:()=>[0]}
  pool.build(64,path,1)
  const snapshot=()=>[inst.instanceMatrix,inst.instanceColor,inst.geometry.attributes.cell]
    .map(a=>a.array.slice(0,inst.count*a.itemSize))
  const whole=snapshot(),range={...geo.drawRange},count=inst.count
  stage.position.set(-cx(77),-cy(77),77)
  cam.position.set(0,3,0)
  cam.lookAt(0,2,-50);cam.rotateZ(.18)
  pool.show(true,view(cam,stage))
  assert.ok(inst.count>0&&inst.count<count)
  assert.ok(panels.visible)
  stage.position.z+=500
  pool.show(true,view(cam,stage))
  assert.ok(!panels.visible&&!inst.visible)
  pool.show(true,null)
  assert.deepEqual(snapshot(),whole)
  assert.deepEqual(geo.drawRange,range)
  for(const detail of [-1,1]){
    pool.build(64,path,detail)
    const floor=geo.attributes.vfFloor
    let cards=0
    for(let i=0;i<geo.drawRange.count/6*4;i+=4)if(floor.getW(i)<0){
      assert.ok(floor.getX(i)<floor.getX(i+1)&&floor.getX(i+3)<floor.getX(i+2))
      cards++
    }
    assert.equal(cards>0,detail===-1)
  }
  inst.dispose();inst.geometry.dispose();inst.material.dispose();geo.dispose();panels.material.dispose()
})

test('trim profiles stay inside the reserved atlas gutters and run along the deck',()=>{
  for(let id=trim.rail;id<=trim.drain;id++){
    const [u,v,a,b,r,t,x,y]=trimUV(id)
    assert.deepEqual([u,v,r,t],[a,y,x,b])
    const [left,top,right,bottom]=id<trim.cap?[0,384,384,512]:[768,640,1024,768]
    assert.ok((r-u)>5*(t-v)&&t>v)
    assert.ok(1024*u>left+4&&1024*r<right-4)
    assert.ok(1024*(1-t)>top+4&&1024*(1-v)<bottom-4)
  }
})
