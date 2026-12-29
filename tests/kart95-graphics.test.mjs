import {test} from 'node:test'
import assert from 'node:assert/strict'
import {raceEffects,protectionAlpha,suspension,pointLights} from '../app/public/kart95/race-effects.js'
import {matchLiquidEdge,surfacePixel,terrainMask,nightPixel,markPanel,headlightAt} from '../app/public/kart95/scene3d.js'
import {ambientLight} from '../app/public/kart95/weather.js'
import {layeredSky} from '../app/public/kart95/scenery.js'
import {panorama} from '../app/public/kart95/race-art.js'
import {boostAnimation,boostColor,boostLight,paintBoost} from '../app/public/kart95/boost-effects.js'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {course,tracks,classicItems} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
test('All Super Circuit backdrops rotate as intact panoramas in both directions',()=>{
  const strip={}
  for(let i=48;i<92;i++)for(const mirror of [false,true]){
    const sky=layeredSky(strip,course(i,mirror))
    for(const [x,y,tick,yaw] of [[0,0,0,0],[20,262,0,0],[114,510,960,2.1],[-100,36,3200,-1.7]])
      assert.equal(sky({x,y,tick},yaw),strip,tracks[i].name)
  }
})
test('GBA camera pans across the strip seam and returns after a full turn',()=>{
  const sky={},cam={w:720,f:546,fx:464}
  function columns(angle){
    const result=[]
    panorama({drawImage(src,x){assert.equal(src,sky);result.push(x%512)}},sky,cam,angle,108,true)
    return result
  }
  const start=columns(0)
  assert.equal(start.length,720)
  for(let i=1;i<start.length;i++)assert.equal(start[i],(start[i-1]+1)%512)
  assert.notDeepEqual(columns(Math.PI),start)
  for(const dir of [-1,1])assert.deepEqual(columns(dir*2*Math.PI),start)
})
test('Alpine Pass does not move snow caps with the cloud layer',()=>{
  const strip={}
  for(const i of [24,31,37])for(const mirror of [false,true]){
    const sky=layeredSky(strip,course(i,mirror))
    assert.equal(sky({tick:900,x:30,y:100},0),strip)
  }
})
test('Ghost panoramas keep faces and shadows together across camera angles',()=>{
  const strip={}
  for(const i of [2,6,17,53,65,70,74,85,94])for(const mirror of [false,true]){
    const sky=layeredSky(strip,course(i,mirror))
    for(const angle of [0,1.3,-2.7])assert.equal(sky({tick:715,x:84,y:-166},angle),strip)
  }
})
test('Liquid continuation replaces only the dark outer frame, including mirrored borders',()=>{
  for(const kind of [1,2])for(const y of [0,14]){
    const mask=new Uint8Array(64).fill(kind),pixels=new Uint32Array(256)
    mask[3]=5
    for(let j=2;j<14;j++)pixels.fill(0xff2288ff,j*16+2,j*16+14)
    pixels[9]=42
    assert.ok(matchLiquidEdge(pixels,mask,0,y,16))
    assert.equal(pixels[y*16],0xff2288ff)
    assert.equal(pixels[6],0)
    assert.equal(pixels[8],0)
    assert.equal(pixels[9],42)
    assert.equal(matchLiquidEdge(pixels,mask,0,y,16),false)
  }
})
test('Beams and active panels preserve native colour during rain and at night',()=>{
  for(const span of [16,32])for(const night of [0,1]){
    const mask=new Uint8Array((4096/span)**2)
    const ambient=ambientLight({kind:'rain',night,intensity:1,dusk:0},120)
    const cam={mask,night,ambient,lamps:[0,0,1,0],exhaust:[]},rgb=0xff13acfa|0
    assert.equal(headlightAt(cam,4,0),1)
    assert.equal(nightPixel(rgb,4,0,cam),rgb)
    assert.notEqual(nightPixel(rgb,-4,0,cam),rgb)
    markPanel(mask,1024-span,1024,span,true)
    assert.equal(nightPixel(rgb,-4,0,cam),rgb)
    markPanel(mask,1024-span,1024,span,false)
    assert.notEqual(nightPixel(rgb,-4,0,cam),rgb)
  }
})
test('Night exhaust follows the flame palette and fades with dusk and height',()=>{
  const cam={lamps:[0,0,1,0],night:1,exhaust:new Float32Array(48)}
  function contribution(color,night=1,p={}){
    cam.night=night
    cam.exhaust.fill(0)
    const pixel=()=>nightPixel(0xff505050,-2.25,0,cam)
    const dark=pixel()
    boostLight(cam.exhaust,0,p,{color,age:10,power:1})
    const lit=pixel()
    return [0,8,16].map(i=>((lit>>i)&255)-((dark>>i)&255))
  }
  const [blue,orange,pink,gold]=[1,2,3,4].map(c=>contribution(c))
  assert.ok(blue[2]>blue[1]&&blue[1]>blue[0])
  assert.ok(orange[0]>orange[1]&&orange[1]>orange[2])
  assert.ok(pink[0]>pink[2]&&pink[2]>pink[1])
  assert.ok(gold[0]>gold[1]&&gold[1]>orange[1])
  assert.deepEqual(contribution(4,0),[0,0,0])
  assert.ok(Math.abs(contribution(4,.5)[0]*2-gold[0])<=2)
  assert.ok(contribution(4,1,{rampZ:1024})[0]<gold[0]/2)
})
test('Even the twelfth kart casts light only behind it on actual ground',()=>{
  const lamps=Array(11).fill([100,100,1,0]).flat().concat([0,0,0,-1])
  const cam={lamps,night:1,exhaust:new Float32Array(48)}
  const pixel=(x,y,floor)=>nightPixel(0xff505050,x,y,cam,floor)
  const front=pixel(0,-2),dark=pixel(0,2)
  boostLight(cam.exhaust,44,{bot:2},{color:3,age:10,power:1})
  assert.notEqual(pixel(0,2),dark)
  assert.equal(pixel(0,-2),front)
  assert.equal(pixel(0,5),dark)
  assert.equal(pixel(3,2),dark)
  assert.equal(pixel(0,2,false),dark)
  for(const tile of [32,40,128]){
    cam.mask=terrainMask({art:{},surface:()=>tile})
    assert.equal(pixel(0,2),dark)
  }
})
test('Boost flames follow the released stage or active mushroom, not charge or speed',()=>{
  const p={id:1,v:40,item:1,drift:true,spark:3}
  assert.equal(boostColor(p),0)
  const colors=['','#19beff','#ff8a15','#ff4dc2','#ffcd08']
  for(const [color,boost] of [[1,{turbo:15,turboLevel:1}],[2,{turbo:80,turboLevel:2}],
    [3,{turbo:130,turboLevel:3}],[4,{boost:32,turbo:10,turboLevel:2}],[1,{snesBoost:10}]]){
    const sample=boostAnimation(),drawn=new Set()
    const state={settings:{speedFx:true},graphics:'deluxe',tick:80}
    sample(state,{...p,...boost})
    const fx=sample({...state,tick:90},{...p,...boost})
    assert.equal(fx.color,color)
    paintBoost({save(){},restore(){},translate(){},scale(){},globalAlpha:1,fillRect(){drawn.add(this.fillStyle)}},fx,0,0,80,false)
    assert.ok(drawn.has(colors[color]))
  }
})
test('Near and distant tyre sparks use the active flame palette',()=>{
  for(const [color,body,trail] of [[1,'#54eaff','#19beff'],[2,'#ff8a15','#ff5200'],
    [3,'#ff98e9','#ff4dc2'],[4,'#ffcd08','#ffae00']]){
    for(const size of [80,16]){
      const sparks=new Set()
      const ctx={save(){},restore(){},translate(){},scale(){},globalAlpha:1,
        fillRect(x,y,w,h){if(w===5||w===3&&h===2)sparks.add(this.fillStyle)}}
      paintBoost(ctx,{color,age:6,sparks:6,power:1},0,0,size,true)
      assert.deepEqual(sparks,new Set(size<24?[body]:[trail,body]))
    }
  }
})
test('Boost spark burst, pad refresh, overlapping timers, fade and cancellation',()=>{
  const sample=boostAnimation(),state={settings:{speedFx:true},graphics:'deluxe'}
  const draw=(tick,boost,extra={})=>sample({...state,tick},{id:1,boost,...extra})
  const start=draw(10,31)
  assert.equal(start.sparks,0)
  assert.ok(start.power>0&&start.power<1)
  assert.equal(draw(16,31).power,1)
  assert.equal(draw(21,31).sparks,11)
  assert.equal(draw(31,21).sparks,21)
  assert.equal(draw(34,32).sparks,0)
  assert.equal(draw(42,1,{turbo:22,turboLevel:3}).power,1)
  assert.equal(draw(43,0,{turbo:21,turboLevel:3}).color,3)
  assert.ok(draw(48,1).power<.1)
  assert.equal(draw(49,0),null)
  for(const stop of [{spin:1},{rescue:1},{finish:0},{water:1},{rocket:1},{crush:1},{eliminated:true}]){
    assert.equal(draw(50,24,stop),null)
  }
  for(const mode of [{tick:-1},{reduced:true},{graphics:'classic'},{settings:{speedFx:false}}]){
    assert.equal(sample({...state,tick:50,...mode},{boost:12}),null)
  }
})
test('LAN drivers and AI keep separate boost clocks across packets and camera cuts',()=>{
  const sample=boostAnimation()
  const draw=(tick,p,extra={})=>sample({settings:{speedFx:true},graphics:'deluxe',round:1,tick,...extra},{...p})
  const guest={id:'guest',boost:32},bot={id:'ai',bot:0,turbo:90,turboLevel:2}
  assert.equal(draw(20,guest).sparks,0)
  assert.equal(draw(20,{id:'host'}),null)
  assert.equal(draw(23,bot).sparks,0)
  assert.equal(draw(23,guest).sparks,3)
  assert.equal(draw(29,guest,{shot:{name:'side'}}).color,4)
  assert.equal(draw(29,bot).color,2)
  assert.equal(draw(29,bot).sparks,6)
  assert.equal(draw(30,{...guest,boost:0}),null)
  assert.equal(draw(31,bot).sparks,8)
  assert.equal(draw(32,guest).age,0)
  assert.equal(draw(33,bot,{round:2}).age,0)
})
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
