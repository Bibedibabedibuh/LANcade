import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spectatorCamera,victoryCamera} from '../app/public/kart95/spectator-camera.js'
import {screenPoint} from '../app/public/kart95/scene3d.js'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {classicItems,allItems,course,tracks} from '../app/public/kart95/track.js'
import {collect} from '../app/games/kart95/items.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'

installPacks('app/kart95-packs',new Map())
test('TV camera cuts on the race clock, holds its trackside aim and resets with the next driver',()=>{
  const camera=spectatorCamera()
  const road={at:(s,side)=>({x:s,y:side,dir:0})}
  const p={id:'a',s:0,x:0,y:0,side:0,dir:0}
  const first=camera.sample(p,road,0,480)
  assert.equal(first.name,'front')
  assert.ok(first.x>p.x)
  assert.equal(camera.sample(p,road,174,480).name,'side')
  const fixed=camera.sample(p,road,330,480)
  assert.equal(fixed.name,'trackside')
  p.x=p.s=16
  assert.deepEqual(camera.sample(p,road,350,480),fixed)
  const orbit=camera.sample(p,road,450,480)
  assert.equal(orbit.name,'orbit')
  assert.equal(camera.sample(p,road,594,480).yaw,Math.PI)
  assert.equal(camera.sample(p,road,738,480).name,'rear')
  assert.equal(camera.sample({...p,id:'b'},road,739,480).name,'side')
  camera.reset()
  assert.equal(camera.sample(p,road,900,480).name,'front')
  assert.deepEqual(victoryCamera(p,0,true),victoryCamera(p,1,true))
})
test('TV keeps the followed kart framed across bends in Classic, Horizons and Mirror',()=>{
  for(const [index,track] of tracks.entries())if(!track.arena)for(const mirror of [false,true]){
    const road=course(index,mirror,'race'),camera=spectatorCamera()
    for(let tick=0;tick<1200;tick+=3){
      const s=tick*.82
      const p=Object.freeze({...road.at(s),side:0,s,id:'driver'})
      const cam=camera.sample(p,road,tick,320)
      const point=screenPoint({...cam,w:320},p.x,p.y)
      assert.ok(point&&point.u>40&&point.u<280&&point.v>90&&point.v<226,track.name+' '+cam.name)
    }
  }
})
test('Classic and custom LAN panels recharge after 240 ticks on both packs, independently of other panels',()=>{
  for(const track of [0,24])for(const mirror of [true,false])for(const enabled of [classicItems,allItems]){
    const r=makeRace([{id:'driver',driver:0,profile:0,online:true}],{preset:'custom',mode:'race',track,mirror,laps:3,cc:1,enabled})
    r.tick=0;r.panelPhase=0
    const box=r.pickups.find(o=>o.box),i=r.pickups.indexOf(box)
    const p=r.players[0]
    Object.assign(p,r.road.world((box.cell&127)+1,(box.cell>>7)+1.125))
    collect(r,p)
    assert.equal(box.wait,240)
    p.online=false
    const remote=course(track,mirror,'race')
    const point=r.road.world((box.cell&127)+1,(box.cell>>7)+1)
    function check(available,tile){
      const frame=raceFrame(r)
      assert.equal(frame.available[i],available)
      remote.syncPanels(frame.available,enabled)
      for(const road of [remote,r.road])assert.equal(road.surface(point.x,point.y),tile)
    }
    const inputs=new Map()
    for(let i=0;i<239;i++)step(r,inputs)
    check('0',64)
    step(r,inputs)
    check('1',20)
  }
})
