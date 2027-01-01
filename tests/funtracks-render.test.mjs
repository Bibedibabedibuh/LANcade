import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeTimeline} from '../app/public/funtracks/motion.js'
import {raceEffects,fxCapacity,effectPool} from '../app/public/funtracks/effects.js'
import {instanceBatches,staticSectors,occlusion,blockers} from '../app/public/funtracks/visibility.js'
import {sectors,hazardNodes,main,position,tunnel} from '../app/public/funtracks/alpine.js'
import {tunnelArt,tunnelBake,tunnelLights,tunnelLightOffset,uniformFloats} from '../app/public/funtracks/alpine-tunnel.js'
import {trafficLights} from '../app/public/funtracks/alpine-traffic.js'
import {raceDevice} from '../app/public/funtracks/gpu.js'
import {driverLabel} from '../app/public/funtracks/broadcast.js'

test('Race and spectator labels only use a slot number when names are hidden',t=>{
  globalThis.window={lcPersonal:{names:true}}
  t.after(()=>{delete globalThis.window})
  const driver={slot:11,name:'Pilot'}
  assert.equal(driverLabel(driver),'Pilot')
  driver.team=2
  assert.equal(driverLabel(driver),'T2 · Pilot')
  window.lcPersonal.names=false
  assert.equal(driverLabel(driver),'T2 · #12')
})

test('Turbo Rally uses a ready GPU and falls back when a device is unavailable',async()=>{
  const device={}
  assert.equal(await raceDevice({requestAdapter:async()=>({requestDevice:async()=>device})}),device)
  assert.equal(await raceDevice(undefined),null)
  assert.equal(await raceDevice({requestAdapter:async()=>null}),null)
  assert.equal(await raceDevice({requestAdapter:async()=>({requestDevice:async()=>{throw Error('busy')}})}),null)
})

test('Turbo Rally drops a late adapter and releases a late device after the WebGL fallback',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const pendingAdapter=Promise.withResolvers()
  const first=raceDevice({requestAdapter:()=>pendingAdapter.promise})
  t.mock.timers.tick(3000)
  assert.equal(await first,null)
  let requests=0,destroyed=0
  pendingAdapter.resolve({requestDevice(){requests++}})
  await Promise.resolve()
  assert.equal(requests,0)
  const pendingDevice=Promise.withResolvers()
  const second=raceDevice({requestAdapter:async()=>({requestDevice(){requests++;return pendingDevice.promise}})})
  await Promise.resolve()
  assert.equal(requests,1)
  t.mock.timers.tick(3000)
  assert.equal(await second,null)
  pendingDevice.resolve({destroy(){destroyed++}})
  await Promise.resolve()
  assert.equal(destroyed,1)
})

test('Opaque instance batches preserve order, gaps and independent shadow draws',()=>{
  const first={first:0,count:12,instance:1}
  const list=[first,...[2,3,5].map(instance=>({...first,instance})),{...first,count:6,instance:6}]
  instanceBatches(list)
  assert.deepEqual(list.map(c=>[c.instance,c.instances??1]),[[1,3],[5,1],[6,1]])
  assert.equal(first.instances,undefined)
})

test('A moved sector invalidates its static batch and returning restores it',()=>{
  const base=new Int32Array([0,5,10,20,0,0,0,2,1,25,30,50,0,0,0,2])
  const vertices=Array(72).fill(0)
  const meshes=[0,3].map(first=>({first,count:3,bounds:{x:0,y:0,z:0,w:4,h:3,d:4}}))
  const sectors=staticSectors({base,vertices,meshes,players:[],pages:[]})
  const p=base.slice(),group=sectors(p)
  assert.equal(group[0].count,6)
  assert.equal(group[1],false)
  assert.deepEqual(vertices.slice(108,111),[20,-20,30])
  p[9]++
  assert.deepEqual(sectors(p),[undefined,undefined])
  assert.equal(sectors(base)[0].count,6)
})

test('Occlusion rejects only fully hidden objects and ignores cutouts and the previous camera',()=>{
  const v=[]
  for(const [x,y] of [[-300,300],[300,300],[0,-300]])v.push(x,y,300,0,0,0,0,0,90,17,0,0)
  const mask=new Uint8Array([0,0,0,0]),opaque=new Uint8Array([1,1,1,255])
  assert.deepEqual(blockers(v,[mask],0,3),[])
  const indices=blockers(v,[opaque],0,3)
  const test=occlusion(),cam={x:0,y:0,z:0,rows:[[1,0,0],[0,1,0],[0,0,1,0]]}
  test.begin(cam)
  test.add(v,indices,0,0,0)
  assert.equal(test.hidden(0,0,700,25),true)
  assert.equal(test.hidden(0,0,250,10),false)
  assert.equal(test.hidden(334,0,700,25),false)
  test.begin(cam)
  assert.equal(test.hidden(0,0,700,25),false)
})

test('Particle slots recycle in order without overwriting live neighbours',()=>{
  const p=effectPool(2),a=p.take(),b=p.take()
  assert.equal(p.take(),a)
  assert.equal(p.live[0],b)
  p.release(p.live.shift())
  assert.equal(p.take(),b)
  assert.equal(p.live.length,2)
})

test('Tunnel lightmap has a distinct chart for each road quad and brighter lamp pools',()=>{
  const pages=[null],vertices=[],bake=tunnelBake(pages,vertices),charts=new Set()
  for(const [i,p] of main.entries())if(tunnel(i)){
    const first=vertices.length
    for(const k of [0,1,2,0,2,3]){
      const [x,y,z]=position(main[i+(k>=2?1:0)],k===1||k===2?175:-175)
      vertices.push(x,-y,z,0,0,0,0,0,10,78,1,1)
    }
    bake(i)
    charts.add(vertices[first+6]+' '+vertices[first+7])
  }
  assert.equal(charts.size,main.filter((_,i)=>tunnel(i)).length)
  const samples=pages[1].filter((v,k)=>k%4===0&&v>0)
  assert.ok(samples.length>2000)
  assert.ok(Math.max(...samples)>Math.min(...samples)+25)
})

test('Alpine tunnel fixtures each have a light just in front of the glass, independent of event lights',()=>{
  const u=new Float32Array(uniformFloats)
  u.set(tunnelLights,tunnelLightOffset)
  raceEffects(7).lights(u,1,0,0,0)
  assert.deepEqual(u.slice(tunnelLightOffset),tunnelLights)
  let page=1,offset=tunnelLightOffset
  const kit=tunnelArt({page:()=>page++,box(){},quad(a,b,c,d,material){
    if(material!==-kit.lens)return
    const distance=Math.hypot(...a.map((v,k)=>(v+b[k]+c[k]+d[k])*.25-u[offset+k]))
    assert.ok(distance>12&&distance<20)
    assert.ok(u[offset+3]>200)
    offset+=4
  }})
  const local=p=>(x,y,z)=>position(p,x,y,z)
  for(const side of [-1,1]){
    const start=offset
    for(const [i,p] of main.entries())if(tunnel(i))kit.wall(i,side,local(p),local(main[i+1]))
    assert.ok(offset>start)
  }
  assert.equal(offset,u.length)
})

test('Alpine traffic lights follow both bumpers and grades, even with four racers lit',()=>{
  const u=new Float32Array(352),poses=new Int32Array(1200)
  const n=8*(5*4+sectors+hazardNodes.length)
  for(let i=n+16;i<poses.length;i+=8)poses[i]=-1
  poses.set([4199,50,100,200,0,0,0,0,4200,100,40,90,0,900,120,0],n)
  u[27]=4
  u.fill(77,32,64)
  const lamps=trafficLights(u,poses,4,0)
  assert.equal(u[27],6)
  assert.ok(u.slice(32,64).every(x=>x===77))
  assert.deepEqual([...u.slice(268,275)],[50,115,200,39,1,0,-40])
  assert.equal(lamps.length,8)
  assert.deepEqual(lamps[0],{x:92,y:115,z:186,front:true})
  assert.deepEqual(lamps[1],{x:10,y:115,z:186,front:false})
  assert.ok(lamps[4].z>90&&lamps[5].z<90&&lamps[4].y<lamps[5].y)
  assert.ok(u[283]<0)
  const fx=raceEffects(6,0,0,undefined,7)
  const dark=fx.build(poses,4,0,0,0,[],lamps)
  assert.equal(dark.length,0)
  const lit=fx.build(poses,4,0,0,1,[],lamps)
  assert.ok(lit[9]>.8&&lit[6*12+9]<.1)
  poses[n]=-1
  poses[n+8]=-1
  u[27]=4
  assert.equal(trafficLights(u,poses,4,0).length,0)
  assert.equal(u[27],4)
  poses.set([4199,225,0,20,0,1800,0,1],n)
  const restored=trafficLights(u,poses,4,0)
  assert.equal(restored.length,4)
  assert.ok(restored[0].x<225&&restored[1].x>225)
  assert.equal(u[27],5)
})

test('Puddle spray samples only wet texels and stays non-emissive, electrical sparks still glow',()=>{
  const page=new Uint8Array(256*256*4)
  const dirt=page.slice()
  page.set([40,85,80,255],4*(256*80+20))
  page.set([100,55,40,255],4*(256*80+21))
  page.set([20,190,255,255],4*(256*80+1))
  const water=puddle(page,dirt)
  assert.deepEqual(water,[40/255,85/255,80/255])
  const p=new Int32Array(56),fx=raceEffects(0)
  p.set([-301,10,20,30,0,0,0,8],40)
  fx.setPuddleColor(water)
  const spray=fx.build(p,1,1)
  assert.equal(spray[5],-6)
  assert.ok(spray[10]>spray[8]&&spray[10]<.75&&spray[11]<1)
  const green=spray[9]
  fx.setPuddleColor([.1,.15,.3])
  assert.ok(fx.build(p,1,1)[9]<green)
  p[47]=2
  assert.equal(fx.build(p,1,1)[5],-4)
})

test('Traffic and car explosions light separate positions, respawns and nitro glow blue',()=>{
  const p=new Int32Array(960),fx=raceEffects(7),u=new Float32Array(352)
  const k=(5+sectors+hazardNodes.length)*8
  function frame(t,nitro=0){
    fx.tick(p,1,t,0,[{nitro}])
    fx.lights(u,t,0,0,0)
  }
  p[k]=4199
  frame(0)
  p[k]=-1;p[k+1]=60;p[k+7]=1;p[15]=256;p[31]=1
  frame(.05)
  assert.deepEqual([u[291],u[299]],[420,420])
  assert.notEqual(u[288],u[296])
  p[31]=0
  frame(1.25)
  p[1]=87
  frame(1.45)
  assert.equal(u[288],87)
  assert.ok(u[294]>u[292])
  assert.ok(fx.build(p,1,1.45).length>0)
  p[k]=4199
  frame(4.1)
  frame(4.3)
  assert.equal(u[288],60)
  assert.ok(u[294]>u[292])
  frame(5,1)
  assert.equal(u[291],202)
  assert.ok(u[294]>u[292])
})
import {materialMap,mipChain,environment} from '../app/public/funtracks/materials.js'

test('Original palette data remains intact when building texture derivatives',()=>{
  const base=new Uint8Array(256*256*4)
  base.fill(255,0,4)
  const copy=base.slice()
  const map=materialMap(base)
  assert.deepEqual(base,copy)
  assert.notEqual(map[4],128)
  const smoothWhite=materialMap(new Uint8Array(base.length).fill(255))
  assert.ok(map[6]>smoothWhite[6]&&map[7]<255)
  const levels=mipChain(base,true)
  assert.equal(levels.length,9)
  assert.equal(levels[8].length,4)
  assert.deepEqual([...levels[1].slice(0,4)],[255,255,255,64])
  assert.notDeepEqual(environment(6),environment(1))
})

test('Intermediate frames take the short angle, preserve effect bits and use the baseline after packet loss',()=>{
  const timeline=makeTimeline(Int32Array.of(3,10,5,0,0,3590,0,0))
  const cam=yaw=>Float32Array.of(0,210,0,0,yaw,200,164,25)
  const flags=10<<26|215<<16|21
  timeline.push(cam(3590),[],1,28)
  timeline.push(cam(10),Int32Array.of(0,3,40,5,0,0,10,0,flags),2,56)
  const frame=timeline.at(82,0)
  assert.equal(frame.poses[1],25)
  assert.equal(frame.view[4],3600)
  assert.equal(frame.poses[5],3600)
  assert.equal(frame.poses[7],flags)
  timeline.push(cam(1810),[],4,112)
  assert.equal(timeline.at(124,0).view[4],1810)
  assert.equal(timeline.at(175,0).poses[1],10)
  assert.equal(timeline.at(250,0).live,false)
  assert.equal(timeline.push(cam(0),[],3,300),undefined)
})

test('Skid marks persist on the road, clear on timeout and do not bridge a jump',()=>{
  const fx=raceEffects(2)
  const p=new Int32Array(40)
  function tick(i,flags){
    p[1]=i*8
    p[7]=85<<16|flags
    fx.tick(p,1,i*.028)
    const batch=fx.build(p,1,i*.028)
    return Array.from(batch).filter((v,j)=>j%12===5&&v===-2).length
  }
  tick(0,0)
  assert.equal(tick(1,2),0)
  assert.equal(tick(2,2),12)
  assert.equal(tick(3,1),12)
  assert.equal(tick(4,2),12)
  assert.equal(tick(5,2),24)
  assert.equal(fx.build(p,1,10).length,0)
})

test('Twelve simultaneous impacts, skids and turbos stay within a fixed GPU buffer',()=>{
  const fx=raceEffects(6)
  const p=new Int32Array(12*40)
  for(let i=0;i<80;i++){
    for(let n=0;n<12;n++){
      p[n*40+1]=i*5
      p[n*40+7]=3<<26|120<<16|30
    }
    fx.tick(p,12,i*.028)
  }
  const batch=fx.build(p,12,79*.028)
  assert.ok(batch.length>512*6*12)
  assert.ok(batch.length<=fxCapacity)
  assert.ok(batch.every(Number.isFinite))
  assert.equal(batch.length%72,0)
})

import {dressMesh,wakes} from '../app/public/funtracks/scenery.js'

test('Wheel wakes require water contact, stay bounded for twelve cars and expire',()=>{
  const waves=wakes(),p=new Int32Array(12*40),u=new Float32Array(256)
  for(let i=0;i<12;i++){
    p[i*40+7]=(6<<8)|1
    p[i*40+1]=i*40
  }
  waves.tick(p,12,0)
  waves.fill(u,.1,0,0)
  assert.equal(u[66],0)
  for(let i=0;i<12;i++)p[i*40+7]=6<<8
  waves.tick(p,12,.2)
  waves.fill(u,.3,0,0)
  assert.equal(u[66],24)
  for(let i=0;i<12;i++)p[i*40+1]+=24
  waves.tick(p,12,.5)
  waves.fill(u,.6,0,0)
  assert.equal(u[66],24)
  waves.fill(u,2.2,0,0)
  assert.equal(u[66],0)
})

test('Track decoration is deterministic across clients and leaves drivable triangles alone',()=>{
  const tex=Uint8Array.of(42,122,36,255)
  const triangle=surface=>[[0,0,0],[200,0,0],[0,0,200]].flatMap(([x,y,z])=>[x,y,z,0,0,0,0,0,surface,17,0,1])
  const a=triangle(79),b=triangle(79),road=triangle(0)
  for(const v of [a,b])assert.equal(dressMesh(v,0,36,[tex],2,5),5)
  assert.deepEqual(a,b)
  assert.deepEqual(a.slice(0,36),triangle(79))
  assert.equal(dressMesh(road,0,36,[tex],2,5),0)
  assert.deepEqual(road,triangle(0))
  assert.equal(dressMesh(triangle(79),0,36,[Uint8Array.of(42,122,166,255)],2,5),0)
})

import {engineCycle} from '../app/public/funtracks/audio.js'

test('Engine cycles overlap once on both channels and retain the original buffer',()=>{
  function createBuffer(numberOfChannels,length,sampleRate){
    const data=Array.from({length:numberOfChannels},()=>new Float32Array(length))
    return {numberOfChannels,length,sampleRate,getChannelData:i=>data[i]}
  }
  const input=createBuffer(2,1000,1000)
  input.getChannelData(0).fill(.25)
  input.getChannelData(1).fill(-.25)
  const loop=engineCycle({createBuffer},input)
  assert.equal(loop.length,965)
  for(const ch of [0,1]){
    const data=loop.getChannelData(ch),value=ch?-.25:.25
    assert.ok(input.getChannelData(ch).every(x=>x===value))
    assert.ok(data.every(x=>x/value>=1&&x/value<1.42))
    assert.ok(Math.abs(data.at(-1)-data[0])<.012)
  }
})

import {voiceCurve} from '../app/public/funtracks/audio.js'
import {islandPack} from '../app/public/funtracks/island.js'

test('Original engine pitch and level curves have different offsets and clamp the RPM index',()=>{
  const table=new Int8Array(800)
  table[1]=7;table[200]=100;table[599]=43;table[798]=50
  assert.deepEqual(voiceCurve(table,0,0),{hz:24200,gain:65000/65536})
  assert.deepEqual(voiceCurve(table,255,1),{hz:45800,gain:32500/65536})
})

test('Explosion counters survive dropped frames, ignore contact, and do not replay on reconnect',()=>{
  const p=new Int32Array(80),fx=raceEffects(2)
  p[15]=256+80
  assert.equal(fx.tick(p,2,0),0)
  p[7]=16
  assert.equal(fx.tick(p,2,.028),0)
  p[7]=128
  p[15]=512+1
  assert.equal(fx.tick(p,2,.056),1)
  assert.ok(fx.build(p,2,.112).length>=52*6*12)
  assert.equal(fx.tick(p,2,.14),0)
  p[55]=256
  p[41]=1500
  assert.equal(fx.tick(p,2,.168),0)
  assert.equal(fx.build(p,2,2).length,0)
})

test('Island swatches are stable and unknown pages pass through without modifying the mesh',()=>{
  const pack=islandPack()
  assert.deepEqual(pack.textures,islandPack().textures)
  const out=[]
  pack.register(new Uint8Array(65536))
  assert.equal(pack.replace(new Int32Array(20),new Int32Array(11),out),false)
  assert.equal(pack.finish(out),0)
  assert.equal(pack.replaced,0)
  assert.deepEqual(out,[])
})

import {paintedGrid,colorBytes,paintShade} from '../app/public/funtracks/paint.js'
test('Two drivers can share a model without sharing their paint or changing the source',()=>{
  const raw=new Uint8Array(256*256*4)
  raw.set([210,20,10,255])
  const world={players:[{slot:0,model:0,profileColor:'#2388ff'},{slot:1,model:0,profileColor:'#ff6611'}],
    meshes:[{first:0,count:3,blendFirst:3,blendCount:0}],
    vertices:Array.from({length:3},()=>[0,0,0,0,0,0,0,0,1,17,0,0]).flat(),pages:[raw]}
  const {layers,data,bodies}=paintedGrid(world,new Int32Array(80))
  assert.notEqual(bodies[0].first,bodies[1].first)
  const [a,b]=bodies.map(body=>layers[data[body.first*12+5]])
  assert.ok(a[2]>a[0]&&b[0]>b[2])
  assert.equal(raw[0],210)
  assert.equal(colorBytes('invalid'),null)
  assert.equal(paintShade(3,30,30,30,70,130),0)
  assert.equal(paintShade(9,30,30,30,192,1),0)
})

import {raceView,driverView,defaultView} from '../app/public/funtracks/motion.js'
test('Wheel camera follows the selected seat, including slopes and a rear-view cut',()=>{
  const poses=new Int32Array(80),native=[0,0,0,421,900,200,164,25]
  poses.set([1,100,20,800,0,0,0,0],40)
  assert.equal(raceView(native,poses,1,defaultView),native)
  const [x,y,z,pitch]=raceView(native,poses,1,0)
  assert.equal(pitch,900)
  assert.ok(x>100&&y>600&&Math.abs(z-800)<.01)
  assert.ok(raceView(native,poses,1,4)[1]<raceView(native,poses,1,3)[1])
  const eye=raceView(native,poses,1,driverView)
  assert.ok(eye[0]>100&&eye[1]>20&&eye[1]<80)
  poses[46]=120
  assert.ok(raceView(native,poses,1,driverView)[3]>eye[3])
  native[4]+=1800
  assert.ok(raceView(native,poses,1,driverView)[3]<eye[3])
  poses[40]=-1
  assert.equal(raceView(native,poses,1,driverView),native)
})

import {tracks} from '../app/public/funtracks/tracks.js'
test('All seven Turbo Rally packs retain stable native IDs, distinct swatches and a safe fallback',()=>{
  assert.equal(new Set(tracks).size,8)
  assert.equal(tracks[7],'Alpine Overdrive')
  const swatches=new Set()
  for(let id=0;id<7;id++){
    const pack=islandPack(id)
    assert.equal(pack.offset,pack.textures.length)
    for(const page of pack.textures)assert.equal(page.length,256*256*4)
    swatches.add(pack.textures[0].slice(0,3).join())
    pack.register(new Uint8Array(65536))
    assert.equal(pack.replace([],new Int32Array(11),[]),false)
    assert.equal(pack.replaced,0)
    assert.equal(pack.finish([]),0)
  }
  assert.equal(swatches.size,7)
  assert.equal(islandPack(7),null)
})

import {redraw} from '../tools/funtracks/retro-paint.mjs'
import {retroMaterials} from '../app/public/funtracks/retro.js'
test('Retro Mix processes unnamed and late pages, preserving alpha, tile edges and paint masks',()=>{
  const base=new Uint8Array(256*256*4)
  for(let i=0;i<65536;i++)base.set([112,86,60,i%7?255:0],4*i)
  const scene=retroMaterials(0,redraw),vehicle=base.slice(),a=base.slice(),b=base.slice()
  scene.register(120591259,undefined,vehicle)
  assert.deepEqual(vehicle,base)
  scene.register(941,undefined,a)
  scene.register(942,'cliff',base.slice())
  scene.register(941,undefined,b)
  assert.equal(scene.count,3)
  assert.deepEqual(a,b)
  assert.notDeepEqual(a,base)
  for(let i=0;i<base.length;i+=4){
    assert.equal(a[i+3],base[i+3])
    if(!base[i+3])assert.equal(a[i],base[i])
    assert.ok(Math.abs(a[i]-base[i])<24)
  }
  const neighbor=base.slice()
  for(let y=0;y<64;y++)neighbor.fill(210,y*1024+256,y*1024+512)
  const first=base.slice()
  for(const image of [first,neighbor])scene.register(27,'canopy',image)
  for(let y=0;y<64;y++)assert.deepEqual(first.subarray(y*1024,y*1024+256),neighbor.subarray(y*1024,y*1024+256))
})
test('Retro Mix uses source UVs on each raised triangle, including after a vehicle page',()=>{
  const retro=retroMaterials(2),page=new Uint8Array(256*256*4).fill(128)
  retro.register(323188989,undefined,page)
  retro.register(3371426848,'rock',page)
  const f=new Int32Array([(90<<16)|17,0,1,2,0,0,32768,0,0,32768,1])
  assert.ok(retro.terrain(f,'rock'))
  const out=[]
  retro.facets(out,[[0,0,0],[90,0,0],[0,0,90]],[30,-4,30],f,1,()=>.5)
  assert.equal(out.length,108)
  for(let i=0;i<out.length;i+=12){
    const [x,y,z,u,v,layer]=out.slice(i,i+6)
    assert.equal(layer,2)
    assert.equal(u,x/180)
    assert.equal(v,z/180)
    assert.equal(y,i%36===24?-4:0)
  }
})


import {sunset} from '../app/public/funtracks/scene.js'
import {climate} from '../app/public/funtracks/materials.js'
import {telemetry} from '../app/games/funtracks/formats.mjs'
test('The sunset spans three complete laps and never reverses after a spin',()=>{
  const r={elapsed:100,sectors:[],first:[],dirt:[],progress:0}
  const p={slot:0,speed:90},poses=Buffer.alloc(160)
  const levels=[]
  for(const [laps,segment] of [[0,0],[1,0],[1,500],[1,300],[2,0],[3,0]]){
    poses.writeInt32LE(segment,92)
    telemetry(r,{...p,laps},poses,false)
    levels.push(sunset(1,r.progress).at(-1))
  }
  assert.equal(levels[0],0)
  assert.equal(levels[2],.5)
  assert.equal(levels[3],.5)
  assert.ok(levels[1]>.2&&levels[4]>.7)
  assert.equal(levels[5],1)
  assert.deepEqual(sunset(1,0),climate(1))
})
test('Rolling wheels leave paired tracks without braking, water cleans accumulated dirt',()=>{
  const fx=raceEffects(1),p=new Int32Array(40)
  const r={elapsed:100,sectors:[],first:[],dirt:[],progress:0}
  const driver={slot:0,speed:90,laps:0}
  for(let i=0;i<100;i++){
    p[1]=i*12
    p[7]=90<<16|1<<8
    fx.tick(p,1,i*.028)
    telemetry(r,driver,Buffer.from(p.buffer),false)
  }
  assert.ok(fx.markCount>2&&fx.markCount%2===0)
  assert.ok(driver.dirt>10)
  p[7]=90<<16|6<<8
  for(let i=0;i<60;i++)telemetry(r,driver,Buffer.from(p.buffer),false)
  assert.equal(driver.dirt,0)
  fx.build(p,1,20)
  assert.equal(fx.markCount,0)
})


import {viewTransition} from '../app/public/funtracks/motion.js'
test('Wheel camera eases in both directions and retargets from the current view',()=>{
  const move=viewTransition()
  move.to(3,10)
  assert.equal(move.at(10),2)
  assert.equal(move.at(205),2.5)
  move.to(0,205)
  assert.equal(move.at(205),2.5)
  assert.ok(move.at(400)<2.5&&move.at(400)>0)
  assert.equal(move.at(800),0)
  const native=[30,400,40,460,3599,160,160,0],poses=new Int32Array(40)
  const halfway=raceView(native,poses,0,2.5)
  assert.equal(halfway[1],(400+235)/2)
  assert.equal(halfway[4],3599)
})

import {joinTerrain,waterFrames,puddle,prepareTerrain,finishFlag} from '../app/public/funtracks/terrain.js'

test('Moosebit tricolour keeps the chequered cloth and its cutout mask',()=>{
  const page=new Uint8Array(256*256*4).fill(179)
  finishFlag(page)
  const pixel=(x,y)=>page.slice(4*(y*256+x),4*(y*256+x+1))
  assert.ok(pixel(64,155)[0]<40)
  assert.ok(pixel(64,164)[0]>160&&pixel(64,164)[1]<45)
  assert.ok(pixel(64,173)[1]>140&&pixel(64,173)[2]<50)
  for(let i=0;i<page.length;i++){
    const x=(i>>2)%256,y=i>>10
    if(x<43||x>84||y<149||y>176||i%4===3)assert.equal(page[i],179)
  }
})

test('Only horizontal spray markers disappear, leaving particle placements intact',()=>{
  function omitted(track,material,kind=358,slope=0){
    const world={players:[],track}
    const placement=Int32Array.of(0,40,100,35,0,0,0,kind)
    const data=Int32Array.of(3,1,49,0,-22,-11,slope,58,-38,0,-36,material<<16|17,0,1,2,0,0,0,0,0,0,1)
    prepareTerrain(world,placement,[data],{17:11})
    assert.equal(placement[7],kind)
    return world.items.get(0).omit?.has(11*4)??false
  }
  assert.ok(omitted(3,79)&&omitted(0,80))
  assert.ok(!omitted(1,79)&&!omitted(3,80)&&!omitted(3,79,359)&&!omitted(3,79,358,5))
})

test('Recycled animation buffers restore the base and never overwrite the interpolation pair',()=>{
  const base=Int32Array.of(1,111,0,0,0,0,0,5)
  const timeline=makeTimeline(base),cam=new Float32Array(8),buffers=new Set()
  for(let i=1;i<=40;i++){
    const update=i%2?Int32Array.of(0,1,121,0,0,0,0,0,9):new Int32Array(0)
    const sample=timeline.push(cam,update,i,i*28)
    buffers.add(sample.members)
    const shown=timeline.at(i*28+26,0)
    if(i>1)assert.equal(shown.poses[1],116)
    assert.equal(shown.poses[7],i%2?9:5)
  }
  assert.equal(buffers.size,3)
  assert.equal(timeline.push(cam,[],70,1960).members[1],111)
  assert.equal(timeline.at(1960,0).poses[1],111)
})
import {glVertex} from '../app/public/funtracks/shading.js'
test('Cliff and bridge in Cape Thor share a partial edge. Close the wedge without changing the route',()=>{
  const sector={x:0,y:0,z:0,offset:0,fill:[],
    data:Int32Array.of(5,2,17735,817,23236,18063,697,23150,18018,724,23163,17729,570,23146,17948,984,23224),
    faces:[[17,0,1,3,2000,2000,14000,2000,2000,9000,4],[17,0,4,2,2000,2000,2000,9000,14000,2000,4]]}
  const before=sector.data.slice()
  assert.equal(joinTerrain([sector]).stitched,1)
  assert.equal(sector.fill.length,36)
  assert.deepEqual(sector.data,before)
  assert.ok(glVertex.includes('vWorld=world'))
})

test('Native animation addresses wrap across atlas pages and skip neighbouring textures',()=>{
  const frame=(page,t)=>[17,0,1,2,...[0,1,2].flatMap(n=>[(t%4)*16384+530+n,(t>>2)*16384+844]),page]
  const seq=[frame(13,0),frame(13,1),frame(13,2),frame(10,15)]
  const frames=waterFrames([{faces:seq}],2),u=new Float32Array(288)
  frames.set(u,1)
  assert.equal(u[227-frames.slot(seq[3])],15*16)
  assert.equal(frames.slot(frame(10,7)),0)
  frames.set(u,4)
  assert.equal(u[231],12*16+15)
})

test('Event lights follow the impact location, cool down and leave no light on reconnect',()=>{
  const p=new Int32Array(56),fx=raceEffects(0),u=new Float32Array(352)
  fx.tick(p,1,1)
  fx.lights(u,1,0,0,0)
  assert.equal(u[291],0)
  p[1]=100;p[15]=256
  fx.tick(p,1,1.028)
  p[1]=500
  fx.lights(u,1.028,500,0,0)
  assert.equal(u[288],100)
  assert.ok(u[292]>2&&u[292]>u[294])
  fx.lights(u,1.428,500,0,0)
  assert.ok(u[292]>0&&u[292]<1)
  p[47]=301
  fx.tick(p,1,2)
  fx.lights(u,2,500,0,0)
  assert.ok(u[294]>u[292])
  fx.lights(u,2.4,500,0,0)
  assert.ok(u.slice(288).every(v=>v===0))
})

test('Night explosions illuminate a wider area and cool down at the impact point',()=>{
  const p=new Int32Array(56),fx=raceEffects(6),u=new Float32Array(uniformFloats)
  p[1]=100
  fx.tick(p,1,0)
  p[15]=256
  fx.tick(p,1,.028)
  fx.lights(u,.028,100,0,0)
  const day=u.slice(288,296)
  u[19]=1
  fx.lights(u,.028,100,0,0)
  const peak=u.slice(288,296)
  assert.ok(peak[3]>day[3]&&peak[4]>day[4]&&peak[7]>0)
  p[1]=600
  fx.tick(p,1,.59)
  fx.lights(u,.59,600,0,0)
  assert.equal(u[288],100)
  assert.ok(u[289]>peak[1]&&u[292]>0&&u[292]<peak[4])
  assert.ok(u[294]/u[292]<peak[6]/peak[4])
  fx.lights(u,1,600,0,0)
  assert.ok(u.slice(288,352).every(v=>v===0))
})

test('One native strike lights five ticks once, then the image recovers',()=>{
  const p=new Int32Array(56),fx=raceEffects(0),u=new Float32Array(352)
  for(const [frame,level] of [.4,.8,.4,0,-.5,-.5,0].entries()){
    const time=frame*.028
    p[47]=frame<5?301:0
    fx.tick(p,1,time)
    fx.lights(u,time,0,0,0)
    assert.equal(u[71],Math.fround(level))
    assert.equal(u[299],0)
    assert.equal(u[291],frame<5?530:0)
  }
})

test('Recovery sparks rotate and converge on the restored vehicle',()=>{
  const fx=raceEffects(1),p=new Int32Array(56)
  p.set([-302,10,20,30,0,0,0,100],40)
  const spark=()=>fx.build(p,1,1)
  assert.deepEqual([...spark().slice(0,6)],[110,20,30,-1,-1,-5])
  p[45]=900
  p[47]=20
  assert.deepEqual([...spark().slice(0,3)],[10,20,50])
})
