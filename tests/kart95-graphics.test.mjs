import {test} from 'node:test'
import assert from 'node:assert/strict'
import {raceEffects,protectionAlpha,suspension,pointLights} from '../app/public/kart95/race-effects.js'
import {surfacePixel,terrainMask} from '../app/public/kart95/scene3d.js'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {course,tracks,classicItems} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
test('Terrain effects follow all packs, including mirrored water and lava',()=>{
  let water=0,lava=0
  for(const [index,art] of tracks.entries()){
    if(art.arena)continue
    const a=terrainMask(course(index,false)),b=terrainMask(course(index,true))
    const width=128*art.resolution
    assert.equal(a.length,width**2)
    for(let i=0;i<a.length;i++){
      assert.equal(a[i],b[i^((width-1)*width)])
      if(a[i]===1)water++
      if(a[i]===2)lava++
    }
  }
  assert.ok(water&&lava)
  const cam={mask:new Uint8Array(16384).fill(4),glows:[0,0,8,1],clock:0}
  const grey=0xff606060|0
  assert.notEqual(surfacePixel(grey,1024,1024,cam),grey)
  assert.equal(surfacePixel(grey,1100,1100,cam),grey)
})
test('Serial shell trails burst once and visual histories reset across heats',()=>{
  const fx=raceEffects(),p={x:1,y:0,n:1,dir:0,turbo:24,v:18,star:120}
  const road={surface:()=>64},state={objects:[{kind:12,serial:8,x:0,y:0,life:80}],players:[p],round:1}
  const cam={tick:0,x:0,y:0,deluxe:true}
  function sample(t){
    state.tick=cam.tick=t
    fx.update(state,p,road,cam)
    const result=[]
    fx.particles((o,k)=>result.push(k),cam)
    return result
  }
  assert.deepEqual(sample(0),['blueTrail'])
  assert.deepEqual(sample(0),['blueTrail'])
  assert.equal(pointLights(state,p,cam).length,8)
  state.objects=[]
  p.x++
  assert.deepEqual(sample(2),['shards'])
  assert.equal(fx.karts.get(1).images.length,1)
  state.round++
  assert.deepEqual(sample(3),[])
  assert.equal(fx.karts.get(1).images.length,0)
})
test('Recovery accelerates blinking, and suspension settles after landing',()=>{
  const changes=left=>Array.from({length:12},(_,t)=>protectionAlpha({itemGuard:left},t,false))
    .filter((a,i,r)=>i&&a!==r[i-1]).length
  assert.ok(changes(7)>changes(32))
  assert.equal(protectionAlpha({shield:0},2,false),1)
  const p={x:0,y:0,v:24}
  assert.ok(suspension(p,{spring:0},2,64)>0)
  assert.equal(suspension(p,{spring:0},24,64),0)
})
test('The race reports the actual coin delta and the ready tick of both slots',()=>{
  const r=makeRace([0,1].map(id=>({id,driver:id,profile:0,online:true})),
    {mode:'race',track:0,cc:1,laps:3,preset:'custom',enabled:classicItems,doubleItems:true})
  const p=r.players[0]
  Object.assign(p,{coins:2,shellLoss:true,pending:1,roll:1,reserve:2,reserveRoll:1})
  r.tick=0
  step(r,new Map())
  assert.deepEqual([p.coinDelta,p.coinChanged,p.itemReady,p.reserveReady],[-2,1,1,1])
  step(r,new Map())
  assert.deepEqual([p.itemReady,p.reserveReady],[1,1])
})
