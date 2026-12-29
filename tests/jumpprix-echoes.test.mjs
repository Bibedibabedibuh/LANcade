import test from 'node:test'
import assert from 'node:assert/strict'
import {stamp,spriteLayer} from '../app/public/jumpprix/sprites.js'
import {motion,groups,footY,drawPins,recoveryMark,labelCoversActor} from '../app/public/jumpprix/echoes.js'
import {fps} from '../app/public/jumpprix/machine.js'
import {place} from '../app/public/jumpprix/goals.js'
import {zones} from '../app/public/jumpprix/zones.js'
import {position} from '../app/games/jumpprix/world.mjs'

const guest={id:'guest',online:true,scene:'level',room:1,map:1,level:42,x:10,y:20,mapX:152,mapY:136}
const now=t=>t*1000/fps

test('A nameplate yields to visible enemies and items without wrapping at the screen edge',()=>{
  const mask=new Uint8Array(256*224).fill(0xf1)
  const covered=()=>labelCoversActor(mask,576,390,216)
  assert.equal(covered(),false)
  mask[132*256+184]=0xf4
  assert.equal(covered(),true)
  mask[132*256+184]=0xf0
  mask[132*256+255]=0xe4
  assert.equal(covered(),false)
  assert.equal(labelCoversActor(mask,36,390,72),false)
  assert.equal(labelCoversActor(mask,732,390,72),true)
})

test('Release under the feet follows simulation frames, including sparse spectator updates',()=>{
  const ram=new Uint8Array(256)
  for(const stride of [1,3,4]){
    const mark=recoveryMark()
    assert.equal(mark(guest,48,ram),0)
    for(let seq=49;seq<229;seq+=stride)assert.equal(mark({...guest,stun:229-seq},seq,ram),0)
    assert.equal(mark(guest,229,ram),1)
    assert.equal(mark(guest,232,ram,true),1)
    const fading=mark(guest,232,ram,false)
    assert.ok(fading>0&&fading<1)
    assert.equal(mark(guest,237,ram),0)
    assert.equal(mark(guest,241,ram),0)
  }
})

test('Release cannot cross a jump, another hit, a room transition or a fresh timeline',()=>{
  for(const stop of [{room:2},{level:43},{scene:'other'},{stun:180},{jump:true},{reset:true}]){
    const mark=recoveryMark(),ram=new Uint8Array(256)
    mark({...guest,stun:3},226,ram)
    assert.ok(mark(guest,230,ram)>0)
    if(stop.jump){ram[0x72]=1;ram[0x7d]=208}
    assert.equal(mark({...guest,...stop},stop.reset?1:231,ram),0)
    ram.fill(0)
    assert.equal(mark(guest,232,ram),0)
  }
})

test('Yoshi’s Island 2 keeps ghost feet on the same ground through mounting and dismounting',()=>{
  const track=motion()
  const walking={...guest,y:352,cy:192,mounted:false}
  const riding={...walking,y:336,mounted:true}
  for(const [t,p] of [[0,walking],[4,riding],[8,walking]]){
    track.push({round:1,t,players:[p]},now(t))
    assert.equal(footY(p)-p.cy,192)
  }
  for(let t=5;t<=13;t++){
    const sample=track.sample(walking,now(t))
    assert.equal(footY(sample)-walking.cy,192)
  }
  assert.equal(footY({...riding,y:304,air:true})-walking.cy,160)
  assert.equal(footY({...riding,scene:'map',y:136}),144)
})

test('Keep the overworld entrance when entering a subroom and name every playable course',()=>{
  const ram=Buffer.alloc(189)
  ram.set([20,0,1,42,1])
  ram.writeUInt16LE(520,8)
  ram.set([152,0,136,0],16)
  const p=position(ram)
  assert.deepEqual([p.x,p.mapX,p.mapY,place(p)],[520,152,136,'Yoshi’s Island 2'])
  for(const z of Object.values(zones)){
    for(const level of z.levels||[]){
      assert.doesNotMatch(place({...p,level:Array.isArray(level)?level[1]:level}),/^Level /)
    }
  }
})

test('Interpolate every tick between packets, stop at the last sample, reset on warps',()=>{
  const track=motion()
  function push(t,delta={}){
    const p={...guest,x:10+2*t,y:20+t,...delta}
    track.push({round:1,t,players:[p]},now(t))
    return p
  }
  push(0)
  const p=push(4)
  for(let t=5;t<=9;t++){
    const sample=track.sample(p,now(t))
    assert.ok(Math.abs(sample.x-2*t)<.001)
    assert.ok(Math.abs(sample.y-15-t)<.001)
  }
  assert.equal(track.sample(p,now(11)).x,p.x)
  const changed=push(12,{room:2})
  assert.equal(track.sample(changed,now(12)),changed)
  const warp=push(16,{room:2,x:500})
  assert.equal(track.sample(warp,now(16)),warp)
  push(20,{online:false})
  const back=push(24,{room:2,x:505})
  assert.equal(track.sample(back,now(24)),back)
})

test('Group nearby bots and mark shared entrances, preferring a human in the same room',()=>{
  const me={...guest,id:'host'}
  const bots=Array.from({length:11},(_,i)=>({...guest,id:i,difficulty:2,x:10+i}))
  const players=[me,...bots,{...guest,id:'offline',online:false},{...guest,id:'elsewhere',room:2,map:2}]
  const track=motion()
  const level=groups(players,me,me,track,0)
  assert.equal(level.runners.length,1)
  assert.equal(level.runners[0].count,11)
  assert.equal(level.pins.size,0)
  const map=groups([...players,guest],me,{...me,scene:'map'},track,0)
  assert.equal(map.pins.size,1)
  assert.equal(map.pins.get(42).count,12)
  assert.equal(map.pins.get(42).p,guest)
  assert.equal(map.runners.length,0)
})

test('Composed poses retain their alpha, blend with rings and stop at the map and HUD edges',()=>{
  const pose=new Uint32Array(64*80).fill(0xff0000ff)
  const frame=new Uint32Array(256*224)
  const at=(x,y)=>frame[y*256+x]
  stamp(frame,pose,-15,3,.5,true)
  assert.equal(at(16,40),0)
  assert.equal(at(17,39),0)
  assert.equal(at(17,40),0x800000ff)
  frame[40*256+17]=0xffff0000
  stamp(frame,pose,17,40,.5,true)
  assert.equal(at(17,40),0xff7f0080)
  stamp(frame,pose,235,203,1,true)
  assert.equal(at(238,205),0xff0000ff)
  assert.equal(at(239,205),0)
  assert.equal(at(238,206),0)
  stamp(frame,pose,250,10,1,false)
  assert.equal(at(255,39),0)
  assert.equal(at(255,40),0xff0000ff)
  assert.equal(at(0,41),0)
})

test('Map labels stay inside the frame even at the edges',()=>{
  const ctx={save(){},restore(){},fillRect(){}}
  for(const x of [17,238])for(const y of [40,205]){
    const placed=[]
    drawPins(ctx,new Map([[42,{p:{...guest,name:'Jo',mapX:x,mapY:y},count:1}]]),{cx:0,cy:0},placed)
    assert.equal(placed.length,1)
    const box=placed[0]
    assert.ok(box.left-box.width/2>=51 && box.left+box.width/2<=717)
    assert.ok(box.top>=120 && box.top+box.height<=618)
  }
})

test('Local plane reuses poses and invalidates rings on capture, travel and transfer',()=>{
  let reads=0
  const pixels=new Uint8ClampedArray(64*80*4)
  pixels.fill(255,4*(63*64+32),4*(63*64+33))
  const cell={save(){},restore(){},translate(){},clearRect(){},drawImage(){},getImageData(){
    reads++;return {data:pixels}
  }}
  globalThis.document={createElement:()=>({getContext:()=>cell})}
  globalThis.Image=class {naturalWidth=32;addEventListener(){}}
  try{
    const layer=spriteLayer(),out=new Uint8ClampedArray(256*224*4)
    const at=(x,y)=>[...out.slice(4*(y*256+x),4*(y*256+x+1))]
    const users=[{id:'one',profileColor:'#2468ac'},{id:'two',profileColor:'#abcdef'}]
    const state=owner=>({round:1,players:users,match:{ids:[42],sites:{42:{owner}}}})
    const map=(s,cx=0)=>{
      layer.begin(out)
      layer.territories(null,s,{map:1,cx,cy:0},[])
    }
    const s=state('one')
    map(s)
    assert.deepEqual(at(146,136),[36,104,172,255])
    for(let i=0;i<20;i++){
      map(s)
      layer.actor(null,{skin:0,action:1},true,i,90+i,80,.5)
      assert.deepEqual(at(90+i,79),[255,255,255,128])
      assert.equal(at(89+i,79)[3],0)
    }
    assert.equal(reads,1)
    layer.actor(null,{skin:0,action:2},true,22,80,80,.5)
    assert.equal(reads,2)
    map(s,32)
    assert.equal(at(146,136)[3],0)
    assert.deepEqual(at(114,136),[36,104,172,255])
    map(state('two'))
    assert.deepEqual(at(146,136),[171,205,239,255])
    map(state(null))
    assert.equal(at(146,136)[3],0)
  }finally{
    delete globalThis.document
    delete globalThis.Image
  }
})
