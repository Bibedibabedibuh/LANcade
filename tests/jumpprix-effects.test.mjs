import {test} from 'node:test'
import assert from 'node:assert/strict'
import {climate,weather} from '../app/public/jumpprix/climate.js'
import {remaster} from '../app/public/jumpprix/remaster.js'
import {actor,sky,water,lava,materials,Surface,rgb} from '../app/public/jumpprix/pixels.js'
import {liquids} from '../app/public/jumpprix/atmosphere.js'
import {roomOptions} from '../app/public/room-menu.js'
import {personalOptions} from '../app/public/personal-options.js'

test('Jump Mania exposes one bilingual help entry per host field and local graphics choices',()=>{
  const keys=new Set()
  for(const [key,de,hint,en,description] of roomOptions.jumpprix){
    assert.ok(!keys.has(key)&&de&&en&&hint.length>10&&description.length>10)
    keys.add(key)
  }
  for(const k of ['#weather','#daylight'])assert.ok(keys.has(k))
  assert.deepEqual(personalOptions.jumpprix.find(x=>x.key==='remaster').choices,['Enhanced','Ultra','Original'])
})

test('Weather follows the room clock, respects reduced flashes and supports mission rounds',()=>{
  const shared={round:1,t:180,match:{end:54000},weather:'storm'}
  assert.equal(climate(shared).flash,1)
  assert.equal(climate(shared,true).flash,0)
  assert.equal(climate({...shared,t:54000}).night,1)
  assert.equal(climate({...shared,match:{number:4,total:4}}).night,1)
  const kinds=Array.from({length:10},(_,i)=>climate({...shared,t:2700*i+420,weather:'auto'}).kind)
  assert.deepEqual(new Set(kinds),new Set(Object.keys(weather).filter(k=>k!=='auto')))
})

test('Water mirrors a sprite on liquid only and leaves silhouettes and window masks intact',()=>{
  const s=new Surface(),r=new Uint8Array(131072),vis=new Uint8Array(256*224).fill(245)
  const c=rgb(35,90,221),source=rgb(246,50,5)
  s.pixels.fill(c)
  const dst=105*256+64
  for(let y=96;y<112;y++)for(let x=48;x<80;x++)vis[y*256+x]=240
  for(let x=60;x<=68;x++){
    vis[86*256+x]=244
    s.pixels[86*256+x]=source
  }
  vis[dst+5]=248
  vis[dst+6]=246
  r[0xc800+6*16+3]=4
  materials(s,vis,r,false,0,0)
  assert.deepEqual([s.kind[dst],s.kind[dst-16],s.kind[dst+5],s.kind[dst+6],s.kind[dst+22]],[water,lava,0,actor,sky])
  // Isolate reflections from the lava light that also colours actors.
  r[0xc800+6*16+3]=0
  materials(s,vis,r,false,0,0)
  const f={time:31,env:'island',map:false,weather:{},cx:0,cy:0}
  liquids(s,{...f,ultra:true})
  assert.ok((s.pixels[dst]&255)>35)
  assert.equal(s.pixels[dst+5],c)
  assert.equal(s.pixels[86*256+64],source)
})

test('Ownership pulses and bonus animations are local and keep the original frame untouched',()=>{
  const s=new Surface(),vis=new Uint8Array(256*224).fill(240)
  s.pixels.fill(rgb(62,183,37))
  const p={scene:'map',map:1,mode:14,cx:0,cy:0,x:104,y:104,light:15}
  const index=136*256+146,red=rgb(255,85,85)
  s.pixels[index]=red
  const mark=new Uint8ClampedArray(s.rgba.length)
  mark[index*4+3]=255
  const fx=remaster()
  fx.mark(mark,true)
  const state={round:1,t:120,daylight:'day',weather:'clear',players:[{id:1,profileColor:'#ff5555'},{id:2,online:true}],
    match:{end:1000,domination:true,ids:[42],sites:{42:{owner:1,since:20}},history:[]}}
  const r=new Uint8Array(131072)
  const game={visibility:()=>vis,ram:()=>r,video:()=>s.pixels}
  const render=()=>new Uint32Array(fx.draw(s.rgba,p,120,state,game,'enhanced',false).buffer).slice()
  const normal=render()
  assert.equal(normal[index],red)
  state.players[1].run={id:42}
  assert.notEqual(render()[index],red)
  state.match.event={targets:[42],kind:'final'}
  const before=structuredClone(state)
  assert.notDeepEqual(render(),normal)
  assert.deepEqual(state,before)
  assert.equal(s.pixels[index],red)
  assert.equal(fx.draw(s.rgba,p,120,state,game,'original'),s.rgba)
  state.match.event=null
  delete state.players[1].run
  state.match.history=[{n:1,player:1,id:42,old:2}]
  state.match.sites[42].since=120
  fx.draw(s.rgba,{...p,light:0},120,state,game,'enhanced',false)
  state.t=340
  assert.notEqual(render()[index],red,'show capture after the return to the map')
  state.t=400
  assert.equal(render()[index],red)
  assert.equal(s.pixels[index],red)
})
