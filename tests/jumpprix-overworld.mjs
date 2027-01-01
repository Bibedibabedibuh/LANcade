// Real pad input and a fresh map, including the native event and auto-walk.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {startZone,zonePad,zoneStep,zones} from '../app/public/jumpprix/zones.js'
import {points} from '../app/public/jumpprix/territories.js'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {merge} from '../app/games/jumpprix/world.mjs'

const mod=await WebAssembly.compile(readFileSync('out/jumpprix/wasm/world.wasm'))
const rom=readFileSync(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const seed=machine(mod,{rom,hash:d=>createHash('sha256').update(d).digest()})
for(let i=1;i<=1990;i++)seed.step(bootPad(i),i>1755?1:0)
const fresh=()=>machine(mod,{snapshot:seed.memory()})
const rest=r=>r[256]===14&&r[0x13d9]===3
const point=r=>[r[0x1f11],r[0x1f1f],r[0x1f21]]
const tick=zoneStep
function walk(g,z,dir){
  const r=g.ram()
  tick(g,z,dir)
  assert.equal(r[0x13d9],4,'native walking process')
  let t=0
  for(;!rest(r)&&t<200;t++)tick(g,z,0)
  assert.ok(t>10&&t<200)
}

for(const area of Object.values(zones)){
  const game=fresh(),r=game.ram()
  startZone(r,area)
  for(let t=0;t<100;t++)tick(game,area,0)
  assert.ok(rest(r),area.name)
  if(!area.levels||area.map===1)continue
  const origin=point(r)
  assert.equal(origin[0],area.map)
  for(const pad of [16,32,64,128]){
    for(let i=0;i<16;i++)tick(game,area,i===15?0:pad)
    assert.deepEqual(point(r),origin,area.name)
    assert.ok(rest(r))
  }
  for(let i=0;i<230&&r[256]!==20;i++)tick(game,area,i?0:1)
  assert.equal(r[256],20)
  assert.equal(r[0x13bf],area.levels[0],area.name)
}

const island=zones.island,host=fresh(),guest=fresh(),ref=fresh(),r=host.ram()
for(const g of [host,guest,ref]){
  startZone(g.ram(),island)
  assert.ok(rest(g.ram()))
  for(const id of [8,20,63,69])assert.equal(g.ram().subarray(0xd000,0xd800).includes(id),false)
}
const before=r.slice()
for(const pad of [1,2,256,512,16,32,64,128,129]){
  assert.equal(zonePad(r,island,pad),pad)
  assert.equal(zonePad(r,zones.all,pad),pad)
  assert.equal(zonePad(r,zones.vanilla,pad),pad&~0x303)
}
assert.deepEqual(r,before)
const map=Buffer.alloc(115),bot=controller(2,island,()=>.46,fresh())
const normal=fresh(),fast=fresh()
function duration(g,race){
  let t=0
  do{
    const pad=t++?0:128
    if(race)tick(g,island,pad)
    else g.step(pad)
  }while(!rest(g.ram())&&t<180)
  assert.deepEqual(point(g.ram()),[1,9,8])
  return t
}
assert.deepEqual([duration(normal,false),duration(fast,true)],[63,44])
let sawWalk=false,sawEvent=false,sawLevel=false,returnState
for(let t=0;t<3500;t++){
  const pad=bot(r,'lives')
  tick(host,island,pad)
  tick(ref,island,pad)
  assert.ok(Buffer.from(r.buffer,r.byteOffset,r.byteLength).equals(ref.ram()),'replay divergence '+t)
  if(r[256]===20){assert.equal(r[0x13bf],42);sawLevel=true}
  if(sawLevel&&r[256]===12&&!returnState)returnState=r.slice()
  sawWalk||=r[256]===14&&r[0x13d9]===4
  sawEvent||=r[256]===14&&r[0x13d9]===1
  merge(map,host.read(Buffer.alloc(189)))
  if(rest(r)&&map[39]&4)break
}
assert.ok(sawWalk&&sawLevel&&sawEvent)
assert.equal(map[42]&0x88,0x88)
assert.equal(map[39]&4,4)
assert.deepEqual(point(r),[1,9,6])
const a=guest.ram()
walk(guest,island,128)
assert.deepEqual(point(a),[1,9,8])
for(let t=0;t<65;t++)tick(guest,island,16)
assert.deepEqual(point(a),[1,9,8])
assert.ok(rest(a))
assert.ok(guest.share(map))
for(let t=0;t<120;t++)tick(guest,island,0)
assert.deepEqual(point(a),[1,9,8])
walk(guest,island,16)
assert.deepEqual(point(a),[1,9,6])
for(let t=0;t<220&&a[256]!==20;t++)tick(guest,island,t?0:1)
assert.equal(a[256],20)
assert.equal(a[0x13bf],39)
console.log('PASS accelerated walking, WRAM replay, zone entrances, locked paths, normal exit, shared route and level entry')

// Replay the first post-goal map load at each border. Check both cases
// against bank 04: the event still counts, only the automatic step differs.
assert.ok(returnState)
for(const [zone,id] of [['island',37],['donut',7],['vanilla',64],['vanilla',11],
    ['twin',14],['forest',32],['chocolate',26]]){
  for(const selection of [zones.all,zones[zone]]){
    const game=fresh(),ram=game.ram(),scratch={ram:game.ram,step:game.predict}
    ram.set(returnState)
    const [m,x,y]=points[id]
    const put=(a,v)=>{ram[a]=v;ram[a+1]=v>>8}
    ram[0x13bf]=id
    ram[0x1f11]=m
    put(0x1f17,x*16+8);put(0x1f19,y*16+8)
    put(0x1f1f,x);put(0x1f21,y)
    for(let n=0;n<800;n++)tick(scratch,selection,0)
    assert.ok(rest(ram))
    assert.equal(ram[0x1f2e],1)
    assert.ok(ram[0x1ea2+id]&128)
    if(selection===zones.all)assert.notDeepEqual(point(ram),points[id])
    else assert.deepEqual(point(ram),points[id])
  }
}
console.log('PASS automatic walks at all seven boundaries, with exit credit')

const star=fresh(),s=star.ram(),area=zones.star,play=controller(2,area,()=>.46,fresh())
startZone(s,area)
let key=false
for(let t=0;t<2300;t++){
  tick(star,area,play(s,'lives'))
  if(s[256]!==20)continue
  if(s[0x13bf]===84)break
  assert.equal(s[0x13bf],88)
  key||=!!s[0x1434]
}
assert.ok(key)
assert.equal(s[256],20)
assert.equal(s[0x13bf],84)
assert.ok(s[0x1ea2+88]&128)
console.log('PASS native secret exit, star junction and second course')

// A manual retreat must also work in a first, uncompleted mission level.
tick(star,area,8192)
for(let n=0;n<200&&!rest(s);n++)tick(star,area,0)
assert.ok(rest(s))
assert.equal(s[0x1ea2+84]&128,0)
console.log('PASS retreat without unlocking a course')
