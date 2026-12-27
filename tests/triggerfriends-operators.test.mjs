import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from '../app/public/triggerfriends/three.module.min.js'
import {company,casualties,motion,footfall,weaponAction} from '../app/public/triggerfriends/operators.js'
import {weaponScale,muzzle,models} from '../app/public/triggerfriends/armament.js'
import {equipment} from '../app/public/triggerfriends/operations.js'

test('3D · long-gun size and muzzle stay aligned, sidearms and utility stay compact',()=>{
  for(const [key,[tip]] of Object.entries(models)){
    const k=Number(key),expected=[0,1,11].includes(k)?1:1.22
    assert.equal(weaponScale(k),expected)
    assert(Math.abs(muzzle(k)-tip*expected/100)<1e-8)
  }
  for(const k of [8,9,10,20,21,26])assert.equal(weaponScale(k),1)
})

test('3D · a death uses one reproducible pose across snapshots and resets on round change',()=>{
  const results=new Set()
  for(const id of [10,11,12]){
    const deaths=casualties()
    const p={id:'a',x:3,y:7,avatar:2,alive:true,deaths:0}
    const s={seed:14,t:700,round:2,players:[p],events:[]}
    const update={...s,t:701,players:[{...p,alive:false,deaths:1,outAt:701}],events:[{id,t:701,type:'out',x:3,y:7}]}
    deaths.accept(s,update)
    deaths.accept(update,{...update,t:702})
    assert.equal(deaths.list.length,1)
    results.add(deaths.list[0].fallStyle)
    deaths.accept(update,{...s,round:3})
    assert.equal(deaths.list.length,0)
  }
  assert.deepEqual(results,new Set([0,1,2]))
})

test('3D · all loadouts share bounded instance batches with finite transforms at twelve players',()=>{
  const scene=new Scene(),rig=company(scene)
  const frame={x:0,y:0,w:32,h:16}
  const batchCount=scene.children.length
  const players=Array.from({length:12},(_,i)=>({id:i,avatar:i,model:i%4,role:+(i>=6),
    x:4+i%4*5,y:4+Math.floor(i/4)*4,a:i*Math.PI/6,stride:i*.17,moving:true}))
  try{
    for(const item of equipment.filter(v=>v.mag||[8,9,10,21].includes(v.id))){
      for(const tick of [0,2,18,42,71,107,125]){
        const poses=players.map((p,i)=>({...p,x:p.x+tick*.014,weapon:item.id,
          loading:i%2?item.reload:0,fired:0,deadAt:i>=9?0:undefined,fallStyle:i%3}))
        rig.update(frame,poses,tick)
        assert.equal(scene.children.length,batchCount)
        for(const mesh of scene.children){
          assert(mesh.count<=mesh.instanceMatrix.count)
          if(!mesh.visible)continue
          const data=mesh.instanceMatrix.array.subarray(0,mesh.count*16)
          assert(data.every(Number.isFinite),item.name+' frame '+tick)
        }
      }
    }
    rig.update(frame,[],130)
    assert(scene.children.every(mesh=>!mesh.visible))
  }finally{rig.dispose()}
  assert.equal(scene.children.length,0)
})

test('3D · nur sichtbare, lebende Infizierte erhalten das dezente Leuchten',()=>{
  const scene=new Scene(),rig=company(scene),frame={x:0,y:0,w:32,h:16}
  const zombie={id:'z',avatar:2,infected:true,x:5,y:5,a:0}
  try{
    rig.update(frame,[zombie,{...zombie,id:'dead',deadAt:5},{...zombie,id:'away',x:42},
      {...zombie,id:'human',infected:false,weapon:4}],10)
    const glow=scene.children.find(m=>m.material.name==='Infected glow')
    assert.equal(glow.count,1)
    assert.equal(glow.material.uniforms.tint.value.getHex(),0x6E7B66)
    assert.equal(glow.material.depthTest,true)
    assert.equal(glow.material.depthWrite,false)
    rig.update(frame,[{...zombie,infected:false,weapon:4}],11)
    assert.equal(glow.visible,false)
  }finally{rig.dispose()}
})

test('3D · pose transitions remember shots only for the current weapon and continuous visibility',()=>{
  const actor={x:0,y:0,a:0,weapon:17}
  const a=motion(null,{...actor,fired:100},100)
  const b=motion(a,{...actor,crouch:true,zoom:true},102)
  assert(b.duck>0&&b.duck<1&&b.zoom>0&&b.zoom<1)
  assert.equal(b.fired,100)
  const c=motion(b,{...actor,weapon:1,fired:100},103)
  assert.equal(c.drawAt,103)
  assert.equal(c.fired,-Infinity)
  assert.equal(motion(b,actor,125).fired,-Infinity)
  assert.equal(motion(b,{...actor,x:5},103).duck,0)
})

test('3D · pump, bolt and foot plants match their motion windows',()=>{
  assert(weaponAction(3,15).pull>.95)
  for(const k of [5,17])assert(weaponAction(k,25).lock>.95)
  for(const k of [3,5,17])for(const t of [0,41,Infinity])assert.deepEqual(weaponAction(k,t),{pull:0,lock:0})
  assert.equal(weaponAction(14,15).pull,0)
  for(const duck of [0,1]){
    const a=footfall(0,1,duck),b=footfall(Math.PI/2,1,duck)
    assert.equal(b.lift,0)
    assert(Math.abs(a.forward-b.forward-Math.PI/2/(3.92+1.53*duck))<1e-8)
    assert(footfall(Math.PI/2,-1,duck).lift>.1)
  }
})
