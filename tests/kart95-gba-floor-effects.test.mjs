import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {tracks,course} from '../app/public/kart95/track.js'
import {circuitFloorEffects} from '../app/public/kart95/gba-floor-effects.js'

installPacks('app/kart95-packs',new Map())

function scene(id='gba-4'){
  const fx=circuitFloorEffects({},id)
  const p={n:1,dir:0,v:20,floorTile:64}
  const tick=(tick,extra=[],round=1)=>fx.update({tick,round,players:[p,...extra]},null,0)
  const frames=(time,u=200)=>{
    tick(time)
    const s=fx.karts.get(1),drawn=[]
    const c={globalAlpha:1,save(){},restore(){},drawImage(img,x,y,w,h,dx,dy){drawn.push([x/64+6*y/64,dx,dy])}}
    if(s.ripple)fx.draw(c,s,u,200,40,2,null,true)
    fx.draw(c,s,u,200,40,2)
    return drawn
  }
  return {fx,p,tick,frames,ids:t=>frames(t).map(f=>f[0])}
}

test('All 44 GBA courses and mirrored layouts load the shared atlas, Classic and Horizons keep their own effects',()=>{
  const url=tracks[48].floorArt
  assert.ok(url)
  for(const t of tracks.slice(0,48))assert.ok(!t.floorArt)
  for(let i=48;i<92;i++)for(const mirror of [false,true]){
    const road=course(i,mirror,tracks[i].arena?'arena':'race')
    assert.equal(road.art.floorArt,url)
    const fx=circuitFloorEffects({},road.art.id)
    const players=[{n:1,x:0,y:0,dir:0,v:18}]
    fx.update({tick:0,players},road,0)
    assert.equal(fx.karts.size,1)
  }
})

test('Surface selectors use the probe tile, alternate wheels and retain the original age thresholds',()=>{
  for(const tile of [64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94]){
    const {p,tick,ids,fx}=scene()
    Object.assign(p,{floorTile:tile,material:90})
    tick(1)
    assert.deepEqual(ids(3),tile===92?[12]:[])
    if(tile<=80){
      assert.deepEqual(ids(4),[])
      p.drift=1
      assert.deepEqual(ids(8),tile===80?[]:[0])
      continue
    }
    const base=tile===84?3:tile===90?6:tile===88||tile===92?9:0
    assert.deepEqual(ids(4),tile===92?[12,9]:[base])
    tick(8)
    const [a,b]=fx.karts.get(1).trails
    assert.ok(a.x<0&&b.x>0)
    p.air=1
    assert.equal(ids(9)[0],base+(base===9?1:0))
    assert.equal(ids(13)[0],base+1)
    assert.equal(ids(14)[0],base+(base===9?2:1))
    assert.equal(ids(22)[0],base+2)
    assert.equal(ids(31).length,2)
    assert.equal(ids(32).length,1)
    assert.deepEqual(ids(36),[])
  }
})

test('Independent bounded pools, duplicate renders, missed ticks, round changes and rewinds',()=>{
  const {p,fx,tick}=scene()
  const other=Object.freeze({...p,n:2,floorTile:84})
  p.floorTile=90
  for(const t of [0,4,4,9,23,27])tick(t,[other])
  for(const [n,base] of [[1,6],[2,3]]){
    const trails=fx.karts.get(n).trails
    assert.equal(trails.length,6)
    assert.ok(trails.every(a=>a.base===base))
    assert.equal(trails[0].age,26)
  }
  tick(0)
  assert.equal(fx.karts.get(1).trails.length,0)
  tick(18)
  tick(19,[],2)
  assert.equal(fx.karts.get(1).trails.length,0)
})

test('No airborne, stationary or disabled emissions, shallow contact can persist at rest',()=>{
  for(const fields of [{air:1},{rampZ:100},{hopZ:2},{skipV:0},{spin:1},{impact:3},{crush:{}},{rocket:1},{finish:0},{v:0}]){
    const {p,tick,ids}=scene()
    Object.assign(p,{floorTile:90,...fields})
    tick(1)
    assert.deepEqual(ids(20),[])
  }
  const {p,ids}=scene()
  p.floorTile=92;p.v=0
  assert.deepEqual(ids(1),[12])
  p.water=-1
  assert.deepEqual(ids(2),[])
})

test('Plunge stays at impact, pickup starts drips or thaw and lava emits smoke independently',()=>{
  for(const id of ['gba-5','gba-16','gba-44','gba-50']){
    const {p,frames,ids,fx}=scene(id)
    p.water=1
    const birth=frames(0)[0]
    assert.equal(birth[0],15)
    p.water=10
    assert.deepEqual(frames(9,300)[0],[16,...birth.slice(1)])
    assert.deepEqual(ids(18),[17])
    assert.deepEqual(ids(27),[])
    Object.assign(p,{water:0,fall:{water:true,duration:270,wait:100},rescue:199})
    assert.deepEqual(ids(145),[])
    p.rescue--
    assert.deepEqual(ids(146),id==='gba-5'?[21]:[])
    p.rescue=0;p.fall=null
    ids(526)
    assert.equal(fx.karts.get(1).frozen,id!=='gba-5')
    if(id!=='gba-5'){
      assert.deepEqual(ids(527),[18])
      assert.deepEqual(ids(532),[19])
      assert.deepEqual(ids(536),[20])
    }
    assert.deepEqual(ids(539),[])
  }
  const {p,ids}=scene('gba-7')
  Object.assign(p,{fall:{lava:true},rescue:270})
  assert.deepEqual(ids(0),[15,13])
  assert.ok(ids(7).includes(14))
  assert.ok(ids(35).every(f=>f===13||f===14))
  assert.deepEqual(ids(195),[])
})
