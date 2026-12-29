import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace} from '../app/games/kart95/race.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {equip,interact} from '../app/games/kart95/items.mjs'
import {raceEvents} from '../app/games/kart95/race-extras.mjs'
import {allItems,packs,FIRE,BACK,GAS} from '../app/public/kart95/track.js'
import {aimItem,blinkItem,canPressItem} from '../app/public/kart95/item-input.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
function setup(){
  const grid=[0,1].map(id=>({id,driver:id,profile:0,online:true}))
  const r=makeRace(grid,{...roomRules(false).settings,enabled:allItems,doubleItems:true})
  r.tick=100
  return r
}

test('Bananas drop behind by default. Explicit aim works with a held banana and multi-use items',()=>{
  for(const kind of [2,4,32])for(const direction of [0,256,512]){
    const r=setup(),p=r.players[0]
    equip(p,kind)
    const buttons=aimItem(GAS|FIRE|direction,p.item)
    assert.equal(buttons,GAS|(direction===256?FIRE:BACK))
    interact(r,p,buttons,false)
    if(p.trailing)interact(r,p,0,false)
    assert.equal(r.objects.at(-1).back,direction!==256)
  }
  assert.equal(aimItem(GAS|FIRE,3),GAS|FIRE)
  assert.equal(aimItem(GAS|BACK,3),GAS|BACK)
  assert.equal(aimItem(256|GAS,2),GAS)
  assert.equal(aimItem(GAS|FIRE,2,FIRE),GAS|FIRE)
  assert.equal(aimItem(GAS|FIRE,0,BACK),GAS|BACK)
  const r=setup(),p=r.players[0]
  equip(p,2)
  interact(r,p,aimItem(FIRE,p.item),false)
  interact(r,p,aimItem(FIRE|256,p.item,BACK,p.trailing),false)
  interact(r,p,0,false)
  assert.equal(r.objects.at(-1).back,false)
})

test('Independent slot pulses follow roulette stop, keep item usable and do not replay the chime',async()=>{
  const r=setup(),p=r.players[0]
  const {events,send}=mixer(packs.find(pack=>pack.id==='classic').audio)
  const frame=()=>send({phase:'running',round:1,tick:r.tick,settings:r.settings,players:r.players},structuredClone(p))
  Object.assign(p,{pending:3,roll:1,reserve:2,reserveRoll:7})
  await frame()
  ++r.tick;interact(r,p,0,false);raceEvents(r)
  await frame()
  assert.equal(p.rouletteAt,101)
  assert.ok(canPressItem(p))
  for(let i=0;i<6;i++){++r.tick;raceEvents(r)}
  await frame()
  assert.equal(p.reserveRouletteAt,107)
  assert.equal(blinkItem(r.tick,p.rouletteAt),false)
  assert.equal(blinkItem(r.tick,p.reserveRouletteAt),true)
  assert.equal(blinkItem(113,p.rouletteAt),true)
  assert.equal(blinkItem(113,p.rouletteAt,true),false)
  assert.equal(blinkItem(125,p.rouletteAt),false)
  ++r.tick;await frame()
  assert.deepEqual(events.filter(e=>e.key==='slotend').map(e=>e.tick),[101,107])
})

test('Double HUD draws both icons with independent brightness, reserve above the active frame',async t=>{
  globalThis.Image=class {naturalWidth=128}
  document.createElement=()=>({getContext:()=>({save(){},restore(){},translate(){},scale(){},fillRect(){},clearRect(){},drawImage(){}})})
  t.after(()=>{delete globalThis.Image;delete document.createElement})
  const {raceHud}=await import('../app/public/kart95/hud.js')
  const {road,settings,players:[p]}=setup()
  Object.assign(p,{item:1,reserve:2,rouletteAt:100,reserveRouletteAt:106,coins:5})
  const canvas={width:480,height:270,getContext:()=>ctx}
  const icons=[],frames=[],stack=[]
  const ctx={canvas,globalAlpha:1,x:0,y:0,s:1,
    save(){stack.push([this.globalAlpha,this.x,this.y,this.s])},
    restore(){[this.globalAlpha,this.x,this.y,this.s]=stack.pop()},
    translate(x,y){this.x+=x;this.y+=y},
    scale(s){this.s*=s},
    fillRect(){},clearRect(){},
    drawImage(img,sx,sy,w,h,x,y){
      if(w===32&&h===19)frames.push([this.x+x*this.s,this.y+y*this.s,this.s])
      if(w===20&&h===20)icons.push(this.globalAlpha)
    }}
  const state={players:[],settings,spectating:true,display:2,graphics:'classic'}
  for(const [signalTick,expected] of [[100,[.25,1]],[106,[1,.25]],[132,[1,1]]]){
    icons.length=frames.length=0
    assert.ok(raceHud(canvas,road,{...state,signalTick},p,p.item))
    assert.deepEqual(icons,expected)
    const [[x,y,large],[u,v,small]]=frames
    assert.ok(large===2&&small===1&&u<x&&v<y)
    // Three transparent columns per side, one transparent top row.
    assert.ok(u+29>x+6&&v+18>y+2)
    assert.equal(stack.length,0)
  }
})
