import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {tracks,course} from '../app/public/kart95/track.js'
import {scale} from '../app/public/kart95/physics.js'
import {snesFloorEffects} from '../app/public/kart95/snes-floor-effects.js'

installPacks('app/kart95-packs',new Map())
function scene(tile,extra={}){
  const fx=snesFloorEffects({})
  const p={n:1,x:0,y:0,dir:0,v:600*scale,...extra}
  const tick=(tick,fields={},round=1)=>{
    Object.assign(p,fields)
    fx.update({tick,players:[p],round},{surface:()=>tile},0)
    return fx.karts.get(1)?.cell
  }
  return {fx,tick,p}
}

test('Classic and Horizons use their own palettes at every original and mirrored material probe',()=>{
  const all=new Set()
  for(let i=0;i<48;i++){
    const t=tracks[i]
    assert.ok(t.snesFloorArt&&!t.floorArt,t.name)
    const normal=course(i,false,t.arena?'arena':'race'),mirror=course(i,true,t.arena?'arena':'race')
    const seen=new Set()
    for(let j=0;j<16384;j++){
      const {x,y}=normal.world(j%128+.5,(j>>7)+.5)
      const tile=normal.surface(x,y)
      if(seen.has(tile)||tile<64||tile>=96)continue
      seen.add(tile);all.add(tile)
      const expected=({84:48,86:48,88:48,90:144,92:96,94:96})[tile]
      for(const road of [normal,mirror]){
        const fx=snesFloorEffects(road.art.snesFloorArt)
        const p=Object.freeze({n:1,x,y:road.mirror?-y:y,v:18,dir:0})
        fx.update({players:[p],tick:4},road,0)
        assert.equal(fx.karts.get(1)?.cell,expected,t.name+' '+tile)
      }
    }
    assert.ok(seen.size>0)
  }
  assert.deepEqual([...all].sort(),[64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94])
  assert.notEqual(tracks[10].snesFloorArt,tracks[35].snesFloorArt)
  assert.ok(tracks.slice(48,92).every(t=>t.floorArt&&!t.snesFloorArt))
})

test('Car.asm thresholds, stopped grass, moving and stationary water, mud and dust',()=>{
  for(const tile of [84,86,88]){
    const {tick}=scene(tile)
    assert.equal(tick(0,{v:127*scale}),undefined)
    assert.equal(tick(1,{v:128*scale}),48)
    assert.equal(tick(2,{v:0,drift:true}),49)
    assert.equal(tick(3,{air:2}),undefined)
  }
  for(const tile of [92,94]){
    const {tick}=scene(tile)
    assert.equal(tick(0,{v:31*scale}),199)
    assert.equal(tick(15),199)
    assert.equal(tick(16),200)
    assert.equal(tick(32),199)
    assert.equal(tick(33,{v:32*scale}),96)
    assert.equal(tick(34),97)
    assert.equal(tick(35,{v:0,spin:1}),98)
    assert.equal(tick(36,{spin:0,mini:1}),201)
  }
  const {tick}=scene(90)
  assert.equal(tick(0,{v:15*scale}),192)
  assert.equal(tick(1,{v:16*scale}),144)
  assert.deepEqual([3,4,7,8,11,15].map(t=>tick(t)),[144,149,149,146,147,144])
})

test('Ordinary road slip, two spin bursts, direction and miniature slots',()=>{
  const {tick,fx}=scene(64)
  assert.equal(tick(0,{skid:1,lean:0x17ff}),undefined)
  assert.equal(tick(1,{lean:-0x1800}),0)
  assert.equal(tick(4,{dir:-Math.PI/2}),12)
  assert.equal(fx.karts.get(1).flip,true)
  assert.equal(tick(5,{mini:1}),227)
  assert.equal(tick(6,{spin:1}),-1)
  assert.deepEqual([8,10,27,34,59,60].map(t=>tick(t)),[203,205,210,203,210,-1])
  assert.equal(tick(61,{spin:0,rescue:40}),undefined)
  assert.equal(tick(62,{rescue:0,hopZ:2}),undefined)
  assert.equal(tick(63,{hopZ:0,finish:0}),undefined)
})

test('Deep water skips, splash sequence, submerged loop and retrieval do not leak into lava or airborne karts',()=>{
  const {tick}=scene(34,{water:-1,waterV:80,waterZ:1})
  assert.equal(tick(0),195)
  assert.equal(tick(3,{waterV:2}),194)
  assert.equal(tick(4,{waterZ:512}),-1)
  assert.equal(tick(7,{waterV:-102,waterZ:120}),-1)
  assert.equal(tick(8,{waterV:100,waterZ:0}),195)
  assert.deepEqual([1,4,5,11,15,18,23,40].map(water=>tick(10+water,{water})),[193,194,195,196,197,198,194,198])
  assert.equal(tick(270,{water:0,rescue:200,fall:{duration:199,wait:61,water:true}}),198)
  assert.equal(tick(305,{rescue:165}),undefined)
  assert.equal(tick(306,{rescue:199,fall:{duration:199,lava:true}}),undefined)
})

test('Independent kart clocks tolerate repeated renders, a new heat and rewinds',()=>{
  const fx=snesFloorEffects({})
  const players=[{n:1,x:0,y:0,dir:0,v:20},{n:2,x:1,y:0,dir:0,v:0}]
  const road={surface:x=>x?90:84}
  const draw=(tick,round=1)=>{
    fx.update({tick,round,players},road,0)
    return players.map(p=>fx.karts.get(p.n).cell)
  }
  assert.deepEqual(draw(0),[48,192])
  players[1].v=20
  assert.deepEqual(draw(3),[51,144])
  assert.deepEqual(draw(3),[51,144])
  assert.deepEqual(draw(7),[51,149])
  assert.deepEqual(draw(2),[48,144])
  assert.deepEqual(draw(19,2),[48,144])
})
