// Run with the locally supplied US cartridge. Fork a common NTSC state
// at each cue, compare the entire WRAM and PCM, then collect game captures.
import assert from 'node:assert/strict'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {zones,zonePad,startZone} from '../app/public/jumpprix/zones.js'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFileSync as file,writeFileSync as write} from 'node:fs'
const {PNG}=createRequire(import.meta.url)('pngjs')
const hash=data=>createHash('sha256').update(data).digest()
const dir='out/jumpprix/wasm/'
const rom=file(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const mod=await WebAssembly.compile(file(dir+'world.wasm'))
const game=machine(mod,{rom,hash})
for(let t=1;t<=1990;t++)game.step(bootPad(t))
const fork=g=>machine(mod,{snapshot:g.memory()})
const times=[]
for(let skill=0;skill<3;skill++){
  const instance=fork(game),bot=controller(skill,zones.all,()=>.46),r=instance.ram()
  let t=0
  while(!r[0x187a]&&t++<1600)instance.step(bot(r,'yoshi'))
  assert.ok(r[0x187a])
  times.push(t)
}
assert.ok(times[0]>times[1]&&times[1]>times[2])
console.log('First mount, easy to hard',times)
for(const [id,z] of Object.entries(zones)){
  if(!z.levels)continue
  const g=fork(game),r=g.ram()
  startZone(r,z)
  for(let i=0;i<110;i++)g.step(zonePad(r,z,0))
  assert.equal(r[0x1f11],z.map,id)
  const base=fork(g)
  for(const [keys,level] of id==='island'?[[64,41],[128,42]]:[[0,z.levels[0]],[128,z.levels[0]]]){
    const a=fork(base),r=a.ram()
    if(keys)for(let i=0;i<110;i++)a.step(zonePad(r,z,i?0:keys))
    for(let i=0;i<300&&r[256]!==20;i++)a.step(zonePad(r,z,i?0:1))
    assert.equal(r[256],20,id)
    assert.equal(r[0x13bf],level,id)
  }
}
for(let t=1991;t<=2380;t++)game.step(t>=2040&&t<2120?128:t>=2220&&t<2224?1:0)
const wide=fork(game)
wide.widescreen(1)
for(let t=0;t<240;t++){
  if(t%60===0){
    const a=fork(game),b=fork(game)
    let lag=0
    for(;lag<12;lag++){
      const n=a.step(1)
      b.step(0)
      if(!Buffer.from(a.audio(n).slice().buffer).equals(Buffer.from(b.audio(n).slice().buffer)))break
    }
    assert.ok(lag<=5,'jump lag '+lag)
    console.log('Jump PCM diverged after',lag,'frames')
  }
  game.step(0);wide.step(0)
  assert.deepEqual(game.video(),wide.video())
  assert.deepEqual(game.ram(),wide.ram())
}
const gallery=new PNG({width:7*96,height:7*100})
function sample(scene,row,x,y){
  const frames=new Set()
  let reference
  for(const skin of [0,12,13,14,15,16,17,18]){
    const g=fork(scene)
    g.costume(skin)
    const n=g.step(0)
    if(!skin){reference=g;continue}
    if(row<3)assert.equal(g.action(),102+row)
    assert.deepEqual(g.ram(),reference.ram())
    assert.deepEqual(g.audio(n),reference.audio(n))
    const data=g.video()
    const colors=[]
    for(let v=0;v<100;v++)for(let u=0;u<96;u++){
      const c=data[(y+v)*256+x+u]
      colors.push(c)
      gallery.data.writeUInt32BE((c<<8|255)>>>0,4*((row*100+v)*gallery.width+(skin-12)*96+u))
    }
    frames.add(hash(new Uint32Array(colors)).toString('hex'))
  }
  assert.equal(frames.size,7,'costumes in scene '+row)
}
// The rescue sprite writes the blush tile to OAM $034C before DMA.
for(let suit=0;suit<3;suit++){
  const g=fork(game),r=g.ram()
  r[0x71]=11;r[0x19]=suit===2?3:suit;r[0x13e0]=15
  r[0x34d]=120;r[0x34e]=suit?0x6e:0x88;r[0x34f]=0x31
  sample(g,suit,0,100)
}
for(const mode of [25,29,39]){
  const g=fork(game),r=g.ram()
  r[256]=mode;r[0x13c6]=8;r[0xd9b]=0;r[0x13]=0
  for(let t=0;t<=({25:170,29:1130,39:50})[mode];t++){
    if(mode===25&&t===150){r[0xdae]=15;r[0xdaf]=0}
    if(mode===25&&t===170)sample(g,3,20,99)
    if(mode===29&&t===430)sample(g,4,73,109)
    if(mode===29&&t===1130)sample(g,5,73,109)
    if(mode===39&&t===50)sample(g,6,56,95)
    g.step(0)
  }
}
write(dir+'Schlusssequenz.png',PNG.sync.write(gallery))
console.log('PASS 9 zones, 3 bots, wide rendering, jump latency, 49 ending comparisons')
