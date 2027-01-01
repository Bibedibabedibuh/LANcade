// Build world.wasm and the separate --reference module first. No ROM in the repo.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as file} from 'node:fs'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {startZone,zoneStep} from '../app/public/jumpprix/zones.js'
import {areaFor,travel} from '../app/public/jumpprix/territories.js'
const dir='out/jumpprix/wasm/'
const rom=file(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const hash=d=>createHash('sha256').update(d).digest()
const [old,mod]=await Promise.all(['world-reference','world'].map(name=>WebAssembly.compile(file(dir+name+'.wasm'))))
const ref=machine(old,{rom,hash}),game=machine(mod,{rom,hash}),area=areaFor('all')
const buttons='B Y SELECT START UP DOWN LEFT RIGHT A X L R'.split(' ')
const script=new Map(file('tests/jumpprix-phase1/input.txt','utf8').trim().split(/\r?\n/).map(line=>{
 const [frame,k]=line.split(' '); return [+frame,k==='-'?0:k.split('+').reduce((m,key)=>m|(1<<buttons.indexOf(key)),0)]
}))
const buf=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength)

let t=0,keys=0,phase='recorded input'
function check(n,m){
  t++
  assert.equal(n,m)
  for(const [which,a,b] of [['WRAM',ref.ram(),game.ram()],['audio',ref.audio(n),game.audio(m)],['RGB',ref.video(),game.video()]]){
    if(buf(a).equals(buf(b)))continue
    const i=a.findIndex((v,i)=>v!==b[i])
    assert.fail(phase+' frame '+t+' '+which+' offset '+i+' ('+(i%256)+','+(i>>8)+') '+a[i]+' vs '+b[i])
  }
}
if(process.argv.includes('--ending')){
  phase='ending'
  while(t<2380){
    if(script.has(t+1))keys=script.get(t+1)
    check(ref.step(keys),game.step(keys))
  }
  const saved=[game,ref].map(g=>g.memory().slice())
  for(const mode of [25,29,39]){
    for(const [i,g] of [game,ref].entries()){
      g.memory().set(saved[i])
      const r=g.ram()
      r[256]=mode;r[0x13c6]=8;r[0xd9b]=0;r[0x13]=0
      g.costume(14)
    }
    for(let n=0;n<=({25:170,29:1130,39:50})[mode];n++){
      if(mode===25&&n===150)for(const g of [game,ref]){g.ram()[0xdae]=15;g.ram()[0xdaf]=0}
      check(ref.step(0),game.step(0))
    }
  }
  console.log('PASS '+t+' frames, including rescue, credits and closing scene')
  process.exit(0)
}
if(!process.argv.includes('--zones')){
  while(t<6900){
    if(script.has(t+1))keys=script.get(t+1)
    check(ref.step(keys),game.step(keys))
  }
  console.log('PASS '+t+' frames, identical RGB, audio and WRAM')
  process.exit(0)
}
while(t<1990)check(ref.step(bootPad(t+1),t>=1755?1:0),game.step(bootPad(t+1),t>=1755?1:0))
for(const g of [game,ref])startZone(g.ram(),area)
const step=k=>check(zoneStep(ref,area,k),zoneStep(game,area,k))
const r=game.ram()
function wait(){
  for(let i=0;i<200&&(r[256]!==14||r[0x13d9]!==3);i++)step(0)
  assert.equal(r[256],14)
}
wait()
// Check RGBA conversion, exact sprite occlusion and replay isolation.
for(let i=0;i<30;i++)step(0)
const base=game.video().slice()
const rgba=game.compose(null).slice()
for(let i=0;i<base.length;i++)
  assert.equal((rgba[4*i]<<16|rgba[4*i+1]<<8|rgba[4*i+2]),base[i])
const cover=new Uint8ClampedArray(rgba.length)
for(let i=0;i<cover.length;i+=4){cover[i]=253;cover[i+3]=255}
const mixed=game.compose(cover)
let untouched=0
for(let i=0;i<base.length;i++)if(mixed[i*4]!==253){
  assert.equal(mixed[i*4],rgba[i*4])
  untouched++
}
assert.ok(untouched>60&&untouched<10000,'only sprites protected '+untouched)
// In-place browser drawing must produce identical output, including the
// empty frame after a ghost leaves the room. Keep using the same view.
const expected=mixed.slice()
const drawn=game.compose(plane=>{
  assert.equal(plane,mixed)
  plane.set(cover)
  return true
})
assert.deepEqual(drawn,expected)
assert.deepEqual(game.compose(()=>false),rgba)
assert.deepEqual(game.video(),base)
assert.deepEqual(game.compose(null),rgba)
const saved=[game,ref].map(g=>g.memory().slice())
const entries=process.argv.includes('--all')?area.ids:[42,4,17,62,15,66,34,58,88,78,37,43,49,11]
for(const id of entries){
  phase='level '+id
  for(const [i,g] of [game,ref].entries())g.memory().set(saved[i])
  step(travel+id);wait()
  for(let i=0;i<19;i++){
    game.costume(i);ref.costume(i);step(0)
  }
  for(let i=0;i<320&&r[256]!==20;i++)step(i===1?1:0)
  assert.equal(r[256],20)
  assert.equal(r[0x13bf],id)
  for(let i=0;i<114;i++){
    const skin=Math.floor(i/6)
    game.costume(skin);ref.costume(skin)
    step(i<50?130:131)
  }
  console.log('PASS '+phase+' · 19 costumes')
}
console.log('PASS '+t+' frames, identical RGB, audio and WRAM')
