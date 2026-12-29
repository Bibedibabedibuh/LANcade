import {test} from 'node:test'
import assert from 'node:assert/strict'
import {terrainRenderer} from '../app/public/kart95/scene3d.js'

test('Terrain switches to software during context loss and rebuilds GL resources on recovery',t=>{
  const canvases=[]
  const screen={}
  let lost=false
  const gl=new Proxy({
    isContextLost:()=>lost,
    getShaderParameter:()=>true,
    getProgramParameter:()=>true
  },{get:(target,key)=>target[key]??(()=>{})})
  const document={createElement(){
    const canvas=new EventTarget()
    canvas.getContext=()=>gl
    canvases.push(canvas)
    return canvas
  }}
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'document',previous)
    else delete globalThis.document
  })
  globalThis.document=document
  let draw=terrainRenderer(screen)
  for(let i=0;i<2;i++){
    assert.equal(typeof draw,'function')
    assert.equal(terrainRenderer(screen),draw)
    lost=true
    const event=new Event('webglcontextlost',{cancelable:true})
    canvases[i].dispatchEvent(event)
    assert.ok(event.defaultPrevented)
    assert.equal(terrainRenderer(screen),null)
    assert.equal(canvases.length,i+1)
    lost=false
    canvases[i].dispatchEvent(new Event('webglcontextrestored'))
    const restored=terrainRenderer(screen)
    assert.notEqual(restored,draw)
    draw=restored
  }
  assert.equal(canvases.length,3)
})
