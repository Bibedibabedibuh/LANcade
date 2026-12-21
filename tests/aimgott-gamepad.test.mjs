import {test} from 'node:test'
import assert from 'node:assert/strict'
import {aimSpeed,createGamepad,padDefaults} from '../app/public/aimgott/gamepad.js'

const device=index=>({index,connected:true,axes:[0,0,0,0],buttons:[]})

test('custom aim keeps the stronger physical stick and its analog precision per phase',()=>{
  const pad=device(0),profiles=structuredClone(padDefaults)
  Object.assign(profiles.aimgott,{left:[33,37],right:[32,36]})
  const read=createGamepad(profiles)
  pad.axes=[.41,.2,0,.4]
  const normal=aimSpeed(pad.axes),test=read([pad],'lobby'),game=read([pad],'play')
  assert.equal(test.x,normal.x)
  assert.equal(test.y,normal.y)
  assert.equal(game.x,-normal.x)
  assert.equal(game.y,normal.y)
  pad.axes=[0,.18,.65,-.3]
  assert.equal(read([pad],'play').x,-aimSpeed(pad.axes).x)
})

test('all button and axis codes can drive actions and held inputs stay blocked after a dialog',()=>{
  const pad=device(0),profiles=structuredClone(padDefaults)
  Object.assign(profiles.aimgott,{shoot:[39,31],zoom:[30],down:[3],slower:[7],faster:[0]})
  const read=createGamepad(profiles),frame=()=>read([pad],'play')
  frame()
  pad.buttons[7]={pressed:true}
  assert.equal(frame().adjust,-1)
  assert.equal(frame().automatic,false)
  pad.buttons[7].pressed=false
  pad.axes[3]=.8
  assert.ok(frame().fire)
  assert.equal(frame().y,0)
  pad.buttons[3]={pressed:true}
  assert.equal(frame().y,2.4)
  read([pad],'blocked')
  assert.equal(frame().automatic,false)
  assert.equal(frame().y,0)
  pad.axes[3]=0
  pad.buttons[3].pressed=false
  frame()
  pad.buttons[31]=pad.buttons[30]={pressed:true}
  const shot=frame()
  assert.ok(shot.fire&&shot.zoom)
  assert.equal(frame().fire,false)
})

test('test field and gameplay share stick sensitivity without changing the dead zone',()=>{
  const pad=device(0),read=createGamepad()
  pad.axes=[0,0,.4,-.6]
  const normal=read([pad],'lobby',2.5)
  const fast=read([pad],'play',5)
  assert.equal(fast.x,normal.x*2)
  assert.equal(fast.y,normal.y*2)
  assert.deepEqual(aimSpeed([.1,.1],10),{x:0,y:0})
  assert.deepEqual(aimSpeed([1,0],2.5),aimSpeed([1,0]))
})

test('sensitivity buttons repeat only while held in the same mode',()=>{
  const pad=device(0),read=createGamepad()
  const step=(t,mode='lobby')=>read([pad],mode,2.5,t).adjust
  step(0)
  pad.buttons[5]={pressed:true}
  assert.equal(step(1),1)
  assert.equal(step(399),0)
  assert.equal(step(401),1)
  assert.equal(step(481),1)
  assert.equal(step(561,null),0)
  assert.equal(step(900),0)
  pad.buttons[5].pressed=false
  pad.buttons[4]={pressed:true}
  assert.equal(step(950),-1)
  assert.equal(step(1150,'play'),0)
  pad.buttons[14]={pressed:true}
  assert.equal(step(1200,'play'),-1)
  assert.equal(step(1600,'lobby'),0)
})

test('both sticks allow fine aiming, reject drift and cap diagonal speed',()=>{
  assert.deepEqual(aimSpeed([.1,.1,-.15,0]),{x:0,y:0})
  assert.deepEqual(aimSpeed([1,0]),{x:2.4,y:0})
  assert.deepEqual(aimSpeed([.2,.3,0,-1]),{x:0,y:-2.4})
  const {x,y}=aimSpeed([0,0,1,1])
  assert.ok(Math.abs(Math.hypot(x,y)-2.4)<1e-10)
  assert.ok(aimSpeed([.25,0]).x>0&&aimSpeed([.25,0]).x<.04)
})

test('trigger hysteresis, single shots, automatic fire and zoom edges',()=>{
  const pad=device(2),read=createGamepad()
  function frame(value,zoom=false){
    pad.buttons[7]={value}
    pad.buttons[6]={pressed:zoom}
    return read([null,null,pad],'play')
  }
  frame(0)
  assert.equal(frame(.4).fire,false)
  const first=frame(.6,true)
  assert.ok(first.fire&&first.automatic&&first.zoom)
  const held=frame(.35,true)
  assert.ok(!held.fire&&held.automatic&&!held.zoom)
  assert.equal(frame(.15).automatic,false)
  assert.ok(frame(1,true).zoom)
  frame(0)
  pad.buttons[0]={pressed:true}
  assert.ok(frame(0).fire)
})

test('no shots carry over from countdown, break, focus loss or a disconnected pad',()=>{
  const read=createGamepad(),pad=device(0),other=device(1)
  for(const p of [pad,other])p.buttons[7]={pressed:true}
  read([pad],null)
  const playing=()=>read([pad],'play')
  assert.equal(playing().automatic,false)
  pad.buttons[7].pressed=false
  playing()
  pad.buttons[7].pressed=true
  assert.ok(playing().fire)
  assert.equal(read([pad],null).automatic,false)
  assert.equal(playing().automatic,false)
  assert.equal(read([],'play'),null)
  assert.equal(playing().automatic,false)
  pad.connected=false
  assert.equal(read([pad,other],'play').automatic,false)
  assert.equal(read(undefined,'play'),null)
})

test('a fresh zoom press works on the first frame of the AWP leg',()=>{
  const pad=device(0),read=createGamepad()
  read([pad],null)
  pad.buttons[6]={pressed:true}
  assert.ok(read([pad],'play').zoom)
  assert.equal(read([pad],'play').zoom,false)
})
