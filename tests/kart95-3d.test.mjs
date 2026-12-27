import test from 'node:test'
import assert from 'node:assert/strict'
import {buildScene,screenPoint,wallTop,gridSignal} from '../app/public/kart95/scene3d.js'
import {raceTimeline} from '../app/public/kart95/prediction.js'
import {tyreSlip} from '../app/public/kart95/track-core.js'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {classicItems,FIRE,BACK,GAS,REVERSE} from '../app/public/kart95/track.js'
import {equip,interact} from '../app/games/kart95/items.mjs'
installPacks('app/kart95-packs',new Map())
function race(n=2,mode='race',preset='custom',track=0){const r=makeRace(Array.from({length:n},(_,id)=>({id,driver:id,profile:0,online:true,bot:id>1?1:null})),{track,mode,cc:1,laps:3,preset,enabled:classicItems});r.tick=-1;return r}
function tick(r,k=0,b=0){step(r,new Map([[0,{keys:k}],[1,{keys:b}]]))}

test('The starter and lights approach on the same depth plane as the driver',()=>{
  const cam={cos:1,sin:0,fx:500,f:600,w:480,height:8,vanish:60,x:0,y:0}
  const signal=x=>gridSignal(cam,{x,y:0},20,300,8,2)
  assert.deepEqual(signal(20),{x:67.5,y:16,unit:2})
  assert.deepEqual(signal(80),{x:196.875,y:49,unit:.5})
  assert.equal(signal(-5),undefined)
})

test('Projection uses world elevation and clips behind the eye',()=>{
  const cam={cos:1,sin:0,fx:500,f:600,w:480,height:8,vanish:60,x:0,y:0}
  assert.deepEqual(screenPoint(cam,20,2,1),{z:20,u:290,v:270,scale:30})
  assert.equal(screenPoint(cam,-20,2),undefined)
  const wall={surface:x=>x>16&&x<19.2?128:64}
  assert.equal(wallTop(wall,cam,240,15),Infinity)
  assert.ok(Math.abs(wallTop(wall,cam,240,20)-260)<1e-5)
  assert.equal(wallTop(wall,cam,240,30),Infinity)
})

test('Textured blocks straddle the road, Ghost Valley supports end below the deck',()=>{
  const road={art:{},surface:(x,y)=>x>0&&x<3.2&&y>0&&y<3.2?128:64}
  const wall=buildScene(road)
  assert.equal(wall.groundCount,6)
  assert.equal(wall.data.length/7,6+5*6)
  const heights=new Set(wall.data.filter((_,i)=>i%7===2).map(n=>Math.round(n*10)))
  assert.deepEqual(heights,new Set([0,16,-16]))
  const bridge=race(1,'race','custom',2).road
  const mesh=buildScene(bridge)
  assert.ok(mesh.groundCount>6)
  const supports=mesh.data.filter((_,i)=>i%7===2&&mesh.data[i+4]===1)
  assert.deepEqual(new Set(supports),new Set([-9,0]))
  assert.equal(supports.length,56*24)
})

test('LAN reverse decelerates independently and slip effects stop in the air',()=>{
  const r=race(1),p=r.players[0],start=p.y
  for(let n=0;n<30;n++)tick(r,REVERSE)
  assert.ok(p.y>start+4&&p.reverseSpeed>0)
  for(let n=0;n<10;n++)tick(r,GAS)
  assert.ok(!p.reverseSpeed)
  assert.equal(tyreSlip({v:16,skid:true,slide:170}),true)
  assert.equal(tyreSlip({v:16,drift:true,air:1}),false)
})

test('Coin award counts past ten, only the first ten add 0.6 percent each',()=>{
  const r=race(),p=r.players[0]
  p.coins=9;equip(p,20);tick(r,FIRE)
  assert.equal(p.coins,11)
  let base
  for(const coins of [0,1,2,3,4,5,6,7,8,9,10,11,100,1000]){
    const run=race(1),kart=run.players[0]
    kart.coins=coins
    // Keep the kart on the same straight tile until engine force settles.
    for(let n=0;n<1300;n++){kart.x=166.7;kart.y=5;tick(run,GAS)}
    base??=kart.v
    assert.ok(Math.abs(kart.v/base-1-Math.min(coins,10)*.006)<.002)
  }
})

test('An extended banana follows the last aim before releasing the item button',()=>{
  const r=race(3),p=r.players[0]
  r.settings.enabled=0x3fffff
  equip(p,2)
  interact(r,p,FIRE);interact(r,p,BACK)
  assert.equal(p.trailing,BACK)
  assert.equal(r.objects.length,0)
  interact(r,p,0)
  assert.equal(r.objects.length,1)
  assert.equal(r.objects[0].back,true)
})

test('Match Race simultaneous star and lightning preserve port order',()=>{
  for(const item of [19,21]){
    const r=race(),[p,q]=r.players
    equip(p,item);equip(q,21);tick(r,FIRE,FIRE)
    assert.equal(p.mini,1087)
    if(item===19)assert.equal(p.star,512)
    else assert.equal(q.mini,1088)
  }
})

test('Modern opponents choose multiple lines deterministically in a full field',()=>{
  function run(){
    const r=race(12)
    for(let n=0;n<250;n++)tick(r,GAS)
    return r.players.slice(2).map(p=>[p.lineTarget,p.x,p.y,p.v])
  }
  const a=run()
  assert.ok(new Set(a.map(row=>row[0])).size>1)
  assert.ok(a.every(row=>row.every(Number.isFinite)))
  assert.deepEqual(a,run())
  assert.equal(race(2,'race','snes').policy.planBot,undefined)
})

test('Display clock eases packet jitter, projectiles interpolate by identity',()=>{
  const timeline=raceTimeline()
  const send=(tick,at)=>timeline.accept({tick,phase:'running',settings:{preset:'custom'},players:[],
    objects:[{serial:1,kind:3,x:tick,y:0},{serial:2,kind:2,x:6-tick,y:0,viewLift:tick}].sort((a,b)=>tick===3?b.serial-a.serial:a.serial-b.serial)},at)
  send(0,0);timeline.sample(0)
  send(3,44)
  const a=timeline.sample(44),b=timeline.sample(61)
  assert.ok(b.renderTick>a.renderTick&&b.renderTick<5)
  assert.ok(b.objects[0].viewLift>0&&b.objects[0].viewLift<3)
  assert.equal(b.objects[1].x,b.objects[0].viewLift)
  send(6,105)
  assert.ok(timeline.sample(105).renderTick>=6)
  assert.equal(timeline.sample(1000).renderTick,12)
})

test('Bridge borders fall from their native tile in both directions and expose the gap',async()=>{
  const {fallDistance}=await import('../app/public/kart95/scene3d.js')
  for(const track of [2,6,17,26,32,38])for(const mirror of [true,false]){
    const {road}=makeRace([{id:1,driver:0,profile:0,online:true}],{track,mirror,mode:'trial',cc:1})
    let index=0
    for(;index<16384;index++){
      const {x,y}=road.world((index&127)+.5,(index>>7)+.5)
      if(road.surface(x,y)===130)break
    }
    assert.ok(index<16384)
    road.hitBlock(index)
    road.advanceBlocks(0,100)
    const {data,falling}=buildScene(road)
    assert.equal(falling.length,1)
    const [cube]=falling
    assert.equal(cube.start,100)
    assert.equal(fallDistance(cube,100),0)
    assert.ok(fallDistance(cube,119)>fallDistance(cube,112)*2)
    assert.equal(data.length/7-cube.first,30)
    for(let i=8;i<=24;i+=8)road.advanceBlocks(i,i+100)
    assert.equal(buildScene(road).falling.length,0)
    assert.equal(road.blockTimes[0],100)
  }
})
test('Real contact bounds, shell feedback, horn and Blooper launch reach the next snapshot',()=>{
  for(const distance of [1,2.4]){
    const r=race(3),[p,q]=r.players
    Object.assign(q,{x:p.x+distance,y:p.y})
    tick(r)
    assert.equal(p.kartSound,distance===1?'kartvs':undefined)
    assert.equal(p.kartHit,q.kartHit)
  }
  for(const item of [3,5,6,17,8,15]){
    const r=race(),[p,q]=r.players
    Object.assign(q,{x:p.x,y:p.y-16,s:p.s+16})
    equip(p,item);tick(r,FIRE)
    if(item===8){assert.equal(p.blooperLaunch,0);assert.ok(q.ink);continue}
    if(item===15){assert.equal(p.hornShot,0);continue}
    for(let n=0;n<40&&!p.hits;n++)tick(r)
    assert.equal(p.strikeSound,'shellhit')
    assert.equal(p.strike,q.itemHit)
    assert.equal(q.hitSound,'shellhit')
  }
})
test('Finishers coast through the orbit without moving the timed crossing or accepting input',()=>{
  const r=race(3),timeline=raceTimeline()
  r.tick=500
  for(const p of r.players)Object.assign(p,r.road.at(0),{s:0,v:24,finishTick:501,finish:8300+p.n*17})
  tick(r)
  const frame=()=>timeline.accept({phase:'running',round:1,tick:r.tick,settings:r.settings,players:structuredClone(r.players)},r.tick*1000/60)
  frame()
  const crossing=structuredClone(r.players)
  for(let i=0;i<90;i++)tick(r,GAS|FIRE)
  frame()
  const {players}=timeline.sample(r.tick*1000/60,r.road,null,0)
  for(const [i,p] of players.entries()){
    const origin=crossing[i]
    assert.equal(p.rollAge,90)
    assert.equal(p.finish,origin.finish)
    assert.equal(p.rank,origin.rank)
    assert.equal(r.players[i].x,origin.x)
    assert.equal(r.players[i].y,origin.y)
    assert.ok(Math.hypot(p.x-origin.x,p.y-origin.y)>25)
    assert.equal(p.camera,undefined)
    assert.ok(p.v>0&&p.v<origin.v)
  }
})
test('The winner keeps a 64-step orbit and the alternating V pose before the results',async()=>{
  const {victoryPose}=await import('../app/public/kart95/guide.js')
  const r=race(3),[p]=r.players
  r.tick=500
  for(const q of r.players)Object.assign(q,{finish:8300+q.n*16.6,finishTick:500+q.n})
  for(let n=0;n<=180;n++){
    tick(r)
    assert.equal(p.winAge,n)
    assert.equal(r.done,n>=180)
    if(n===84)assert.ok(victoryPose(p))
    if(n===100)assert.ok(!victoryPose(p))
  }
})
test('Shell aim follows the next bend and releases the steering aid near its target',async()=>{
  const {shellAim}=await import('../app/games/kart95/projectiles.mjs')
  const {road}=race()
  const o={...road.at(50),s:50},target={...road.at(195),s:195}
  const aim=shellAim(road,o,target)
  assert.ok(Math.hypot(aim.x-o.x,aim.y-o.y)<17)
  assert.notDeepEqual(aim,target)
  assert.equal(shellAim(road,o,{...target,s:56}).x,target.x)
})
