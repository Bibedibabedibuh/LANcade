import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tyreAtlas,lightDepth,blocked,conditions,ultraPixel,debris} from '../app/public/kart95/ultra-ground.js'
import {lightFrame,landscape,reflectionAt} from '../app/public/kart95/materials.js'
import {headlightAt} from '../app/public/kart95/scene3d.js'
import {shotSample} from '../app/public/kart95/ultra-items.js'

const style=landscape({art:{theme:1}})
const weather={kind:'rain',night:1,dusk:0,intensity:1}
const light=lightFrame(style,weather,0,true,false)
test('Ultra light visibility covers walls, solid obstacles and point sources',()=>{
  const road={surface:(x,y)=>x>=8&&x<11?128:64}
  const cam={lamps:[0,0,1,0,12,0,1,0],glows:[3,0,15,1]}
  cam.occlusion=lightDepth(road,cam,[{x:16,y:0,solid:true}])
  assert.equal(headlightAt(cam,5,0),1)
  assert.equal(headlightAt(cam,11,0),0)
  assert.equal(headlightAt(cam,15,0),1)
  assert.equal(headlightAt(cam,22,0),0)
  assert.equal(blocked(cam,2,8,0),true)
  cam.occlusion=lightDepth(road,cam,[{x:16,y:0,solid:false}])
  assert.equal(headlightAt(cam,22,0),1)
})
test('Snow cover builds and clears with weather. Flash and wind respect reduced motion',()=>{
  const snow={...weather,kind:'snow'}
  const c=t=>conditions(lightFrame(style,snow,t,true,false),snow,t)
  assert.ok(c(1500).snow>c(50).snow)
  assert.ok(conditions(light,weather,472).flash>0)
  assert.equal(conditions(light,weather,472).snow,0)
  const still=t=>conditions(lightFrame(style,weather,t,true,true),weather,t)
  assert.equal(still(472).flash,0)
  assert.deepEqual(still(472).wind,still(1150).wind)
})
test('Dirt, snow and water react to the physical surface',()=>{
  assert.equal(debris(94,'mud'),'mud')
  assert.equal(debris(92,'beach'),'water')
  assert.equal(debris(90,'meadow'),'grass')
  assert.equal(debris(88,'ice'),'snow')
  assert.equal(debris(84,'asphalt'),'gravel')
})
for(const resolution of [1,2])test('Persistent tracks, landing and round reset at resolution '+resolution,()=>{
  const road={art:{resolution},surface:x=>x<0?94:x>4?92:64}
  const atlas=tyreAtlas(road)
  const p={n:1,x:-1,y:0,v:12,dir:0}
  const cam={tick:0,snow:0,light:{...light,pools:0,style:{type:'mud'}},atlas}
  function step(x,fields={},round=1){
    Object.assign(p,{x},fields)
    atlas.update({players:[p],round},cam,{n:2})
    cam.tick++
  }
  const samples=kind=>atlas.pixels.some((k,i)=>!(i%4)&&k===kind)
  step(-1);step(1)
  assert.ok(samples(2))
  step(5);step(3)
  assert.ok(samples(3))
  step(2,{drift:true})
  assert.ok(samples(1))
  cam.snow=.6;step(1)
  assert.ok(samples(4))
  step(2,{air:1});step(3,{air:0})
  assert.equal(atlas.drivers.get(1).landing,cam.tick-1)
  cam.tick+=600
  step(1)
  assert.ok(samples(1))
  step(1,{},2)
  assert.equal(atlas.pixels.some(Boolean),false)
  step(2,{ghost:200},2)
  assert.equal(atlas.pixels.some(Boolean),false)
})
test('Software pass preserves the colour of pickups and gaps even with snow',()=>{
  const cam={...conditions(light,weather,500),tick:500,light,night:1,snow:1,
    mask:new Uint8Array(128**2),atlas:{pixels:new Uint8Array(4)}}
  const rgb=0xff404040|0
  for(const k of [5,8,12]){
    cam.mask[0]=k
    assert.equal(ultraPixel(rgb,rgb,0,0,cam,40),rgb)
  }
  cam.mask[0]=4
  assert.notEqual(ultraPixel(rgb,rgb,0,0,cam,40),rgb)
})

test('Dry alpine asphalt does not acquire an ice reflection',()=>{
  const mountain=landscape({name:'Alpine Pass 1',art:{theme:1}})
  const lake=landscape({name:'Vanilla Lake 1',art:{theme:4}})
  assert.equal(reflectionAt(0,0,64,{style:mountain,rain:0,pools:0}),0)
  assert.ok(reflectionAt(0,0,78,{style:lake,rain:0,pools:0})>0)
})

test('Steady fog advection after a long race follows the wind without reversing',()=>{
  for(const t of [50,1200,1800,3600]){
    const a=conditions({...light,time:t},weather,t*60)
    const b=conditions({...light,time:t+.001},weather,t*60)
    assert.ok(Math.abs((b.driftX-a.driftX)*1000-a.wind.x)<.001)
    assert.ok(Math.abs((b.driftY-a.driftY)*1000-a.wind.y)<.001)
  }
})

test('Clearing rain never restores faded tyre tracks, including after a skipped render',()=>{
  const atlas=tyreAtlas({art:{resolution:1},surface:()=>64})
  const cam={light:{...light,pools:0},atlas,night:0,fog:0,fogColor:[0,0,0],mask:new Uint8Array(128**2).fill(4)}
  const p={n:1,x:0,y:0,dir:0,v:12,drift:true}
  function step(tick,rain){
    cam.tick=tick;cam.light.rain=rain
    atlas.update({players:[p],round:1},cam,p)
    const rgb=0xff606060|0
    return ultraPixel(rgb,rgb,1024,1028,cam,14)&255
  }
  step(0,0);p.x=1
  const fresh=step(1,0)
  p.drift=false
  const faded=step(1500,1)
  assert.ok(fresh<faded&&faded<96)
  assert.ok(step(1501,0)>=faded)
  const clock=atlas.clock
  step(1500,0)
  assert.equal(atlas.clock,clock)
  assert.equal(step(8000,0),96)
})

test('Only ricochets throw green sparks. Fire and red shells keep a trail',()=>{
  const old={x:4,y:0,dx:1,dy:0}
  assert.equal(shotSample({x:5,y:0,kind:3},old,10),undefined)
  assert.equal(shotSample({x:3,y:0,kind:3},old,10).hit,true)
  for(const kind of [17,6,9,31])assert.equal(shotSample({x:5,y:0,kind},old,10).time,10)
})
test('Ghost Valley uses neutral motes and fades to near-black without recoloring caverns',()=>{
  const deck=landscape({name:'Ghost Valley 1',art:{theme:0}})
  assert.match(deck.particle,/^#([0-9a-f]{2})\1\1$/i)
  const fog=(style,night)=>conditions({...light,style,night},weather,0).fogColor
  const [r,g,b]=fog(deck,0)
  assert.ok(r===g&&g===b&&r<.1)
  assert.ok(fog(deck,1)[0]<=r)
  const cave=fog(landscape({name:'Hazy Cavern',art:{theme:0}}),0)
  assert.ok(cave[2]>cave[0])
})
