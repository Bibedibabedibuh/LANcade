import {test} from 'node:test'
import assert from 'node:assert/strict'
import {climate,weather} from '../app/public/jumpprix/climate.js'
import {remaster} from '../app/public/jumpprix/remaster.js'
import {actor,sky,land,water,lava,materials,Surface,rgb,mix} from '../app/public/jumpprix/pixels.js'
import {atmosphere,liquids,motes} from '../app/public/jumpprix/atmosphere.js'
import {nameInk} from '../app/public/jumpprix/flags.js'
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

test('Scoreboard brightens dark names and keeps already bright colors',()=>{
  assert.equal(nameInk('#ff5555'),'rgb(255,187,187)')
  assert.equal(nameInk('#f55'),nameInk('#ff5555'))
  assert.equal(nameInk('#fff'),'rgb(255,255,255)')
  assert.equal(nameInk('#ffda74'),'rgb(255,218,116)')
})

test('Night leaves the sky ramp intact and separates terrain, actors and the map',()=>{
  const c=rgb(255,190,120),tint=rgb(19,24,91),i=96*256+60
  for(const map of [false,true]){
    const s=new Surface()
    s.pixels.fill(c)
    s.kind.set([sky,land,actor],i)
    // Use a negative shade to isolate the night mix from the moving cloud layer.
    const weather={kind:'clear',night:1,shade:-.043,warm:0,flash:0}
    atmosphere(s,{env:'island',time:0,cx:0,cy:0,map,weather,calm:true})
    const shade=Math.floor(96/6)*.3
    assert.equal(s.pixels[i],mix(c,rgb(5+shade*3,11+shade*3,76+shade*5),.885-shade*.017))
    assert.equal(s.pixels[i+1],mix(c,tint,.68*(map?.74:.84)*.6))
    assert.equal(s.pixels[i+2],map?c:mix(c,tint,.19*.5*.6))
  }
})

test('Storm, snow, wind and stars leave the first 36 lines clear of particles',()=>{
  const s=new Surface()
  s.kind.fill(sky)
  for(const kind of ['rain','storm','snow','wind','clear']){
    const weather={kind,power:1,wind:1,drift:150,rain:['storm','rain'].includes(kind)}
    for(const ultra of [true,false]){
      s.pixels.fill(0)
      const f={weather,ultra,env:'island',cx:0,cy:0,time:120}
      motes(s,f)
      assert.ok(s.pixels.subarray(0,36*256).every(c=>!c))
      assert.ok(s.pixels.subarray(36*256).some(Boolean))
    }
  }
  // Observe star placement independently of the continuous night sky tint.
  const stars=[]
  s.dot=(x,y)=>stars.push(y)
  atmosphere(s,{time:20,cx:0,cy:0,env:'island',weather:{night:1,shade:0},calm:true})
  assert.ok(stars.length>0&&stars.every(y=>y>=36))
})

test('Dry frames skip liquid work without losing Enhanced underwater caustics',()=>{
  const s=new Surface(),c=rgb(24,16,40)
  s.kind.fill(land);s.pixels.fill(c)
  const f={env:'deep',time:12,cx:0,cy:0,map:false}
  liquids(s,{...f,ultra:true})
  assert.ok(s.pixels.every(p=>p===c))
  liquids(s,{...f,ultra:false})
  assert.ok(s.pixels.some(p=>p!==c))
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
  fx.mark(mark,false)
  assert.notEqual(render()[index],red,'previous overlay is ignored on an empty frame')
  fx.mark(mark,true)
  assert.deepEqual(render(),normal)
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
