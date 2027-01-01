// Course regressions use isolated entrances. Native travel and the shared
// map are tested separately in jumpprix-overworld.mjs.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {gains} from '../app/games/jumpprix/world.mjs'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {startZone,zonePad,zones} from '../app/public/jumpprix/zones.js'
import {practiceRoute,practicePad} from './jumpprix-practice.mjs'

const rom=readFileSync(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const mod=await WebAssembly.compile(readFileSync('out/jumpprix/wasm/world.wasm'))
const game=machine(mod,{rom,hash:d=>createHash('sha256').update(d).digest()})
for(let t=1;t<=1990;t++)game.step(bootPad(t))
const fork=()=>machine(mod,{snapshot:game.memory()})
const view=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength)

// A mission change on the map cancels a door route before entering it.
{
  const area=zones.donut,g=fork(),r=g.ram(),player=controller(2,area,()=>.46,null,practiceRoute)
  let changed=false
  for(let t=0;t<900&&r[256]!==20;t++){
    const keys=player(r,changed?'key':'exit')
    if(keys===128)changed=true
    g.step(practicePad(r,area,keys))
  }
  assert.ok(changed)
  assert.equal(r[256],20)
  assert.equal(r[0x13bf],21)
}

// Vanilla Dome's first screen has only 384 initialised foreground pixels.
// Check the actual wide output including the bottom of the reserve box.
{
  const g=fork(),r=g.ram(),area=zones.vanilla
  startZone(r,area)
  g.widescreen(1)
  for(let t=0;t<110;t++)g.step(zonePad(r,area,0))
  for(let t=0;t<300&&r[256]!==20;t++)g.step(zonePad(r,area,t?0:1))
  for(let t=0;t<45;t++)g.step(0)
  const wide=g.wideVideo(),native=g.video()
  assert.equal(g.wideOrigin(),16)
  for(let y=10;y<36;y++)for(let x=112;x<144;x++){
    const pixel=native[y*256+x]
    if((pixel&255)>210&&(pixel>>16&255)<123)
      assert.equal(wide[y*400+x+72],pixel)
  }
  assert.notEqual(wide[218*400+399],wide[48*400+399])
}

function run(zone,goal,skill,level,expected,checkWide=false){
  const area=zones[zone],play=controller(skill,area,()=>.46,null,practiceRoute),g=fork(),r=g.ram()
  const wide=checkWide?fork():null,origins=new Set()
  const progress={},rooms=[],label=zone+'/'+goal+'/'+skill
  let prev=g.read(Buffer.alloc(189)),carried=false,climbed=false,riddenWide=false,t=0
  wide?.widescreen(1)
  for(;t<4700;t++){
    const keys=play(r,goal)
    assert.ok(!(keys&~0xfff)&&!((keys&192)===192))
    const n=g.step(practicePad(r,area,keys))
    if(wide){
      assert.equal(wide.step(practicePad(wide.ram(),area,keys)),n)
      const origin=wide.wideOrigin()
      origins.add(origin)
      if(origin>=0&&r[0x187a]&&r[256]===20)riddenWide=true
      assert.ok(origin>=-1&&origin<=144)
      assert.ok(view(wide.video()).equals(view(g.video())),label+' display '+t)
      assert.ok(view(wide.ram()).equals(view(r)),label+' WRAM '+t)
      assert.ok(view(wide.audio(n)).equals(view(g.audio(n))),label+' PCM '+t)
    }
    const now=g.read(Buffer.alloc(189))
    for(const [k,d] of Object.entries(gains(prev,now)))if(d)progress[k]=(progress[k]||0)+d
    prev=now
    if(goal==='berries'&&progress.berries>=expected.berries)break
    if(wide&&progress.exit&&r[256]!==20)break
    if(r[256]!==20)continue
    assert.equal(r[0x13bf],level,label)
    const room=r[206]|r[207]<<8
    if(rooms.at(-1)!==room)rooms.push(room)
    carried||=!!r[0x1470]
    climbed||=!!r[0x74]
    if(r[113]===9||progress.exit&&!wide)break
    if(wide&&progress.exit&&r[0x1435]===2)break
  }
  console.log(label,t,rooms.map(n=>n.toString(16)),progress)
  for(const [k,n] of Object.entries(expected))assert.ok(progress[k]>=n,label+' '+k)
  if(level===4)assert.ok(climbed&&rooms.filter(n=>n===0xc7bd).length===2)
  if(level===65)assert.ok(carried&&rooms.includes(0xc3f5))
  if(goal==='key')assert.ok(carried)
  if(wide&&goal==='berries'){
    assert.ok(origins.has(72))
    assert.ok(riddenWide)
  }else if(wide)for(const edge of [-1,0,72,144])assert.ok(origins.has(edge))
}
run('donut','exit',1,4,{exit:1})
run('forest','exit',2,65,{switch:1,exit:1})
run('donut','key',0,21,{feather:1,fly:120,key:1})
run('star','key',2,88,{key:1},true)
run('island','berries',2,42,{berries:3},true)
run('island','spinCoins',2,42,{spinCoins:3})
