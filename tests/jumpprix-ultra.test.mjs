import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Surface,sky,actor,land,lava,tileIndex,rgb,blue} from '../app/public/jumpprix/pixels.js'
import {weatherSurface,landscape} from '../app/public/jumpprix/landscapes.js'
import {lighting} from '../app/public/jumpprix/lighting.js'
import {reactions} from '../app/public/jumpprix/reactions.js'
import {atmosphere,environment,outdoors} from '../app/public/jumpprix/atmosphere.js'
import {contacts} from '../app/public/jumpprix/contacts.js'
import {remaster} from '../app/public/jumpprix/remaster.js'
import {diorama,contested} from '../app/public/jumpprix/diorama.js'
import {travelEffects} from '../app/public/jumpprix/interludes.js'
import {streamCodec} from '../app/public/jumpprix/stream.js'
import {windField,climate} from '../app/public/jumpprix/climate.js'

const bg=rgb(33,49,82)
function fixture(env='island',weather='clear'){
  const s=new Surface(),r=new Uint8Array(131072),base=new Uint32Array(256*224).fill(0x213152)
  s.pixels.fill(bg);s.kind.fill(sky,40*256)
  const w=windField(climate({round:1,t:701,weather,match:{end:7200}}),701,124,false)
  const f={r,x:124,y:144,cx:0,cy:0,ultra:true,time:124,seq:124,weather:w,env,base}
  return {s,r,f}
}
test('Ultra uses the current room for outdoor exits, bonus games and wing rooms',()=>{
  const {r}=fixture()
  function room(level,tile,room=0){
    r[0x1931]=tile
    return environment(r,{scene:'level',level,room})
  }
  assert.equal(room(1,3),'vanilla')
  for(const [level,tile] of [[1,0],[2,8],[40,4]])assert.ok(outdoors(room(level,tile)))
  for(const level of [7,21,42,55])assert.equal(room(level,4),'bonus')
  assert.equal(room(13,6,0x7ddcf),'sky')
  assert.equal(room(38,12,0x7e4ec),'sky')
  assert.equal(room(61,6),'vanilla')
  r[0x85]=1
  assert.equal(room(11,1),'deep')
})
test('Special boss arenas never inherit Map16 effects',()=>{
  const {r,s}=fixture()
  const pose={mode:20,scene:'level',light:15}
  for(const tile of [254,255]){
    r[0x1931]=tile
    assert.equal(remaster().draw(s.rgba,pose,80,{match:{}},{ram:()=>r},'ultra',false),s.rgba)
  }
})
test('Star path sparkle recognizes both native palettes without lighting the adjacent floor',()=>{
  for(const [map,color] of [[5,0xceffff],[6,0xf7f7a5]]){
    const {s,f}=fixture()
    f.pose={map};f.time=0;s.kind.fill(land)
    const i=128*256+128
    f.base[i]=color
    diorama(s,f)
    assert.notEqual(s.pixels[i],bg)
    assert.equal(s.pixels[i+64],bg)
  }
})
test('Glints track the single white crystal tip, including odd pixel coordinates',()=>{
  const {s,f}=fixture('vanilla')
  f.base.fill(0x73b5d6)
  lighting(s,f)
  assert.ok(s.pixels.every(c=>c===bg))
  f.base[59*256+83]=0xeff7ff
  lighting(s,f)
  assert.notEqual(s.pixels[59*256+83],bg)
  assert.equal(s.pixels[59*256+183],bg)
})
test('Ultra keeps moving lights and shadows continuous across solid Map16 cells',()=>{
  const {s,r,f}=fixture('castle')
  r[0x170b]=5;r[0x171f]=105;r[0x1715]=90
  const i=94*256+129
  const light=lighting(s,f)
  assert.ok(light(129,94))
  assert.notEqual(s.pixels[i],bg)
  s.pixels.fill(bg)
  r[0x1c800+tileIndex(r,113,94)]=1
  for(let y=80;y<96;y++)s.kind.fill(land,y*256+112,y*256+128)
  const shade=lighting(s,f)
  assert.deepEqual(shade(129,94),light(129,94))
  assert.notEqual(s.pixels[i],bg)
  assert.notEqual(s.pixels[i-21],bg)
  s.pixels.fill(bg)
  s.kind[134*256+124]=lava
  s.kind[129*256+124]=actor
  lighting(s,f)
  assert.notEqual(s.pixels[129*256+124],bg)
})
test('Moonbeams keep the same centre behind a passing Boo and ignore stray white pixels',()=>{
  const {s,f}=fixture('ghost')
  const frame=0x082939
  for(const x of [98,106])for(const y of [71,87]){
    for(let d=-1;d<=12;d++)for(let u=-1;u<=4;u++)
      f.base[(y+d)*256+x+u]=d<0||d===12||u<0||u===4?frame:0xffffff
  }
  const beam=123*256+94
  lighting(s,f)
  const original=s.pixels[beam]
  assert.notEqual(original,bg)
  s.pixels.fill(bg)
  for(let y=70;y<=99;y++)s.kind.fill(actor,y*256+96,y*256+104)
  lighting(s,f)
  assert.equal(s.pixels[beam],original)
  s.pixels.fill(bg)
  f.base.fill(0x213152)
  f.base.fill(0xffffff,80*256+100,80*256+104)
  f.base.fill(0xffffff,81*256+100,81*256+104)
  lighting(s,f)
  assert.ok(s.pixels.every(p=>p===bg))
})
test('Ultra marine depth affects distant blue only and stays still in reduced motion',()=>{
  const {s,f}=fixture('deep')
  f.calm=true;f.time=0
  const near=180*256+54
  s.kind[near]=land;s.kind[near+1]=actor
  atmosphere(s,f)
  assert.equal(s.pixels[near],bg)
  assert.equal(s.pixels[near+1],bg)
  assert.notEqual(s.pixels[near+2],s.pixels[50*256+56])
  const first=s.pixels.slice()
  s.pixels.fill(bg);f.seq++
  atmosphere(s,f)
  assert.deepEqual(s.pixels,first)
})
test('Ultra shadows follow the slope and stop short of unsupported pixels',()=>{
  const {s,r,f}=fixture('plains')
  f.x=127;f.y=150
  r[0x1c800+tileIndex(r,127,144)]=1
  for(let x=120;x<=133;x++){
    const y=147+Math.floor((x-120)/2)
    for(let j=0;j<4;j++)s.kind[(y+j)*256+x]=land
  }
  contacts().draw(s,f)
  assert.notEqual(s.pixels[150*256+127],bg)
  assert.notEqual(s.pixels[149*256+124],bg)
  assert.equal(s.pixels[147*256+127],bg)
  assert.equal(s.pixels[151*256+128],bg)
})
test('Ultra sprite events survive the spectator packet and expire without touching simulation',()=>{
  const stream=streamCodec(tileIndex),viewer=stream.viewer()
  for(const [name,addr,value] of [
    ['mushroom',0x19,1],['flower',0x19,3],['cape',0x19,2],['star',0x1490,250],
    ['extra life',0x18e4,1],['blue P',0x14ad,180],['silver P',0x14ae,180],
    ['egg',0x9e,0x35],['midpoint',0x13ce,1],['goal tape',0x1493,255],['water',0x75,1]]){
    const {s,r,f}=fixture()
    r[0x9e]=0x2c;r[0x14c8]=8;r[0xe4]=119;r[0xd8]=127
    const a=reactions(),b=reactions()
    const game={visibility:()=>s.kind,video:()=>f.base,ram:()=>r,frameLight:()=>15,action:()=>0,stun:()=>0}
    for(let n=0;n<10;n++){
      if(n===1)r[addr]=value
      const copy=r.slice()
      viewer.read(stream.encode(game,f.seq))
      s.pixels.fill(bg);a.draw(s,f)
      const local=s.pixels.slice()
      s.pixels.fill(bg);b.draw(s,{...f,r:viewer.ram()})
      assert.deepEqual(s.pixels,local,name)
      assert.deepEqual(r,copy,name)
      if(name==='egg')assert.ok(local.every(c=>c===bg),'native hatch only')
      else if(n===9)assert.ok(local.some(c=>c!==bg),name)
      f.seq++;f.time++
    }
    s.pixels.fill(bg);a.reset();a.draw(s,{...f,calm:true})
    assert.ok(s.pixels.every(c=>c===bg))
  }
})
test('Terrain responses follow foot height, mounts, bushes and nearby cape flight',()=>{
  function exercise({tile=0x100,ride=false,flight=false,landing=false,snow=false}={}){
    const {s,f,r}=fixture('island',snow?'snow':'clear')
    const fx=reactions()
    r[0x187a]=+ride
    if(landing){r[0x72]=1;r[0x7d]=36}
    if(flight){r[0x19]=2;r[0x72]=1;r[0x1407]=1}
    r[0x7b]=34
    const start=flight?164:144
    for(let y=tile===0x49?112:start;y<210;y++)for(let x=72;x<184;x++){
      const n=tileIndex(r,x,y)
      r[0xc800+n]=tile;r[0x1c800+n]=tile>>8
      s.kind[y*256+x]=land;f.base[y*256+x]=0x00b600
    }
    for(let n=0;n<12;n++){
      s.pixels.fill(bg);f.seq=129+n;f.time=f.seq
      if(n&&landing)r[0x72]=0
      fx.draw(s,f)
    }
    return s.pixels
  }
  const run=exercise()
  assert.ok(run.some(c=>c!==bg),'grass blades')
  assert.deepEqual(exercise({snow:true}),run,'no footprints')
  assert.notDeepEqual(exercise({landing:true,snow:true}),exercise({landing:true}),'snow still rises on landing')
  for(const settings of [{ride:true},{tile:0x49},{flight:true},{landing:true}]){
    const result=exercise(settings)
    assert.ok(result.some(c=>c!==bg))
    assert.ok(result.some((c,i)=>c!==run[i]))
  }
})

test('Running bends grass above the real one-pixel black lip without covering it',()=>{
  const {s,r,f}=fixture()
  r[0x7b]=34
  r[0x1c800+tileIndex(r,125,144)]=1
  const i=143*256+125
  s.kind.fill(land,143*256)
  f.base[i]=0;s.pixels[i]=rgb(0,0,0)
  reactions().draw(s,f)
  assert.equal(s.pixels[i],rgb(0,0,0))
  assert.notEqual(s.pixels[i-256],bg)
  assert.notEqual(s.pixels[i-512+3],bg)
})

test('Wind, storm, snow and fog retain the player silhouette and HUD',()=>{
  for(const weather of ['storm','snow','fog']){
    const {s,f}=fixture('donut',weather)
    s.kind.fill(land,150*256)
    const player=149*256+129
    s.kind[player]=actor
    f.weather.flash=weather==='storm'?1:0
    weatherSurface(s,f)
    assert.equal(s.pixels.some(c=>c!==bg),weather!=='snow','no snow caps')
    assert.equal(s.pixels[player],bg)
    assert.equal(s.pixels.subarray(0,40*256).every(c=>c===bg),true)
    assert.notEqual(windField(f.weather,701,171,false).wind,f.weather.wind)
  }
  for(const env of ['forest','vanilla','cave','chocolate','plains']){
    const {s,f}=fixture(env,'storm')
    f.weather.flash=1
    landscape(s,f)
    assert.ok(s.pixels.every(c=>c===bg),env+' keeps its native scenery')
  }
  for(const env of ['island','donut','twin','valley','star','special']){
    const {s,f}=fixture(env)
    landscape(s,f)
    assert.ok(s.pixels.some(c=>c!==bg),env)
  }
})
test('World map keeps fast travel stardust without an iris, plus takeover, defense and rival colors',()=>{
  const {s,f}=fixture()
  s.kind.fill(land)
  const travel=travelEffects()
  f.pose={cx:0,cy:0,map:1,light:15,x:104,y:120}
  travel.draw(s,f,14)
  assert.ok(s.pixels.every(c=>c===bg),'no startup fade')
  f.pose.light=6
  travel.draw(s,f,11)
  assert.ok(s.pixels.every(c=>c===bg),'no departure iris')
  f.pose={cx:0,cy:0,map:2,light:15,x:172,y:120}
  s.pixels.fill(bg)
  travel.draw(s,f,13)
  assert.ok(s.pixels.every(c=>c===bg),'no arrival iris')
  f.seq+=10
  travel.draw(s,f,14)
  assert.ok(s.pixels.some(c=>c!==bg))
  const red=rgb(231,49,33),ring=128*256+135
  s.kind[ring]=actor;s.pixels[ring]=red
  contested(s,f,128,128,10,red,null,null,1,blue)
  assert.equal(s.pixels[ring],blue)
  let colored=false
  for(let i=0;i<80;i++){
    s.pixels[ring]=red
    contested(s,{time:i},128,128,10,red,blue,null,90)
    if((s.pixels[ring]>>16&255)>(s.pixels[ring]&255))colored=true
  }
  assert.ok(colored)
  s.pixels.fill(bg);s.pixels[ring]=red
  contested(s,f,128,128,10,red,null,3,80)
  assert.ok(s.pixels[111*256+128]!==bg)
})
