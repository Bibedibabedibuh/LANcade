import {test} from 'node:test'
import {EventEmitter} from 'node:events'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,join as joinPath} from 'node:path'
import {createGame} from '../app/games/kart95/index.mjs'
import {parsePack,installPacks,guestSheet,itemSheet,catalogSheet} from '../app/games/kart95/packs.mjs'
import {drivers,soundDriver,variants,catalogRows,catalogRow,catalogCell,catalogStart} from '../app/public/kart95/track.js'
import {png} from '../build/kart95-import.mjs'
import {fixture,writeFixtures} from './kart95-fixture.mjs'
import assert from 'node:assert/strict'
import {makeRace,step,results} from '../app/games/kart95/race.mjs'
import {kartOverlap,integrate,scale,rivalRamp,clearMotion,waterMotion} from '../app/public/kart95/physics.js'
import {classic,horizons} from '../app/public/kart95/rules.js'
import {equip,interact,weapons,hit,weights,itemPool,updateItemHud} from '../app/games/kart95/items.mjs'
import {classicItems,explosion,items,course,tracks,drive,FIRE,GAS,BRAKE,BACK,LEFT,RIGHT,DRIFT,orbit,courseInCup,setExpansions,driverName,guestRow,driverClass,ryu} from '../app/public/kart95/track.js'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'

const base=parsePack(JSON.stringify(fixture('classic'))).pack
setExpansions([base])
function field(n=2,options={}){
  return makeRace(Array.from({length:n},(_,i)=>({id:String(i),online:true,bot:i%3,profile:i%4})),
    {mode:'race',track:0,cc:1,laps:1,enabled:65535,...options})
}
test('Kart overlap uses integer map cells, signed corners and both object orders',()=>{
  for(const mirror of [false,true]){
    const point=(x,y)=>({x:.4*x,y:(mirror?-.4:.4)*y,mirror})
    const a=point(0,0)
    for(const [x,y,touch] of [[4,0,true],[4.99,3.8,true],[4,-4,false],[-4,4,false],[4,4,true],[-4,-4,true],[5,0,false],[0,-4.01,false]]){
      const b=point(x,y)
      assert.equal(kartOverlap(a,b),touch)
      assert.equal(kartOverlap(b,a),touch)
    }
  }
})
test('Both cups have mirrored world coordinates including edges, grid, AI lines and coin positions',()=>{
  assert.deepEqual([0,1,2].map(n=>courseInCup(4,n)),[4,0,1])
  for(let track=0;track<tracks.length;track++){
    const a=course(track),b=course(track,true)
    assert.equal(a.length,b.length)
    for(let i=0;i<a.length;i+=7){
      const p=a.at(i,4),q=b.at(i,-4)
      assert.ok(Math.abs(p.x-q.x)+Math.abs(p.y+q.y)<1e-6)
    }
  }
})
test('All fixture routes finish at 200 cc with 12 karts, normal and mirrored',()=>{
  for(let track=0;track<tracks.length;track++)for(const mirror of [false,true]){
    const r=field(12,{track,cc:3,mirror,enabled:0})
    while(!r.done)step(r,new Map())
    assert.ok(r.players.every(p=>p.finish&&p.lap===1),'finish '+track+' '+mirror+' '+r.players.map(p=>Math.round(p.s)))
    assert.equal(r.players.filter(p=>p.rank===1).length,1)
  }
})
test('Koopa Beach keeps the steering rack and fractional engine on the second water skip',()=>{
  const kart={profile:2,v:668*scale,force:.75,water:-1,waterV:-103,waterZ:9,
    dir:0,heading:0,slide:-1952,lean:-3488,rack:2304,push:1,material:92}
  waterMotion(kart,1,true,false,1,false,2)
  assert.deepEqual([kart.water,kart.waterZ,kart.waterV,kart.rack,kart.slide],[-1,0,99,2304,-1792])
  assert.ok(Math.abs(kart.v/scale-498.75)<1e-8)
  for(const z of [73,120,141,136,105,48]){
    waterMotion(kart,1,true,false,1,false,2)
    assert.equal(kart.waterZ,z)
  }
  waterMotion(kart,1,true,false,1,false,2)
  assert.equal(kart.water,1)
  assert.equal(kart.v,0)
})

test('GP rivals split ramp velocity and retain a separate vertical arc on bumps and water',()=>{
  const kart={v:693.5*scale}
  rivalRamp(kart,16)
  assert.deepEqual([kart.rampZ,kart.cpuRamp,Math.round(kart.v/scale*2)],[640,247,1385])
  for(const z of [861,1056,1225]){
    rivalRamp(kart,16)
    assert.equal(kart.rampZ,z)
  }
  clearMotion(kart)
  assert.equal(kart.cpuRamp,undefined)
  kart.v=967.5*scale
  rivalRamp(kart,28)
  rivalRamp(kart,28)
  assert.equal(kart.rampZ,277)
  assert.equal(kart.v,967.5*scale)
  for(let i=0;i<30&&kart.cpuRamp!=null;i++)rivalRamp(kart,70)
  assert.equal(kart.rampZ,0)
  rivalRamp(kart,34)
  rivalRamp(kart,34)
  assert.equal(kart.rampZ,230)
})

test('150 cc lowers the slip threshold without lowering the engine ceiling',()=>{
  for(const mirror of [false,true])for(const cc of [1,2,3]){
    const sign=mirror?-1:1
    const p={profile:0,dir:0,heading:0,mirror,rack:-808*sign,v:800*scale,coins:5}
    integrate(p,cc,-sign,true,false,false,64)
    assert.equal(!!p.skid,cc===2)
    assert.ok(p.force>0)
    integrate(p,cc,-sign,true,false,false,64)
    assert.equal(p.slide,cc===2?64*sign:0)
    assert.equal(p.lean,cc===2?288*sign:0)
  }
})
test('Finishing bots give the remaining GP driver time to finish',()=>{
  const r=field(8,{mode:'cup',cc:2,enabled:0}),startEnd=r.end
  r.players[0].bot=null
  while(!r.done&&!r.players.some(p=>p.finish!=null))step(r,new Map())
  assert.ok(r.players.slice(1).some(p=>p.finish!=null))
  assert.equal(r.players[0].finish,null)
  assert.equal(r.end,startEnd)
  const first=r.tick
  while(!r.done&&r.tick<=first+1200)step(r,new Map())
  assert.ok(!r.done)
})
test('Classes accelerate to different maximum speeds',()=>{
  const speeds=[0,1,2,3].map(cc=>{
    const r=field(1),p=r.players[0]
    p.bot=null
    for(let i=0;i<1100;i++)drive(p,GAS,flat,cc)
    return p.v
  })
  assert.ok(speeds.every((v,i)=>!i||v>speeds[i-1]))
})
const flat={arena:true,surface:()=>0,paint:()=>false,locate:()=>({side:0,s:0})}
test('Standing hop matches the measured height, landing and earliest next press',()=>{
  const heights=[0,0,198,370,516,636,730,798,840,856,846,810,748,660,546,406,240,48,0]
  for(const press of [0,18,19]){
    const p=field(1).players[0]
    Object.assign(p,{bot:null,v:0})
    for(let i=1;i<=38;i++){
      drive(p,!press||i===1||i===press?DRIFT:0,flat,1)
      const frame=press===19&&i>=19?i-18:i
      assert.equal(p.hopZ,heights[frame-1]??0)
      assert.equal(p.air,Math.max(0,19-frame))
      assert.equal(p.charge,0)
    }
  }
})
test('Reference configuration keeps the hop and steering without extra turbo',()=>{
  const p=field(1).players[0]
  Object.assign(p,{bot:null,v:26,driftTurbo:false})
  for(let i=0;i<80;i++){
    drive(p,GAS|DRIFT|RIGHT,flat,1)
    if(i===9)assert.equal(p.hopZ,856)
  }
  assert.notEqual(p.rack,0)
  assert.deepEqual([p.charge,p.spark,p.turbo],[0,0,0])
})
test('Drifting charges on the ground, releases all three speed boosts and expires at 60 Hz',()=>{
  for(const [stage,frames,duration] of [[1,52,30],[2,90,90],[3,132,150]]){
    const r=field(1),p=r.players[0]
    Object.assign(p,{bot:null,v:26,coins:0})
    const turn=DRIFT|GAS|(stage===2?RIGHT:LEFT)
    for(let i=0;i<19;i++)drive(p,turn,flat,1)
    assert.equal(p.charge,0)
    for(let i=1;i<frames;i++)drive(p,turn,flat,1)
    assert.equal(p.spark,stage-1)
    drive(p,turn,flat,1)
    assert.equal(p.spark,stage)
    assert.equal(p.turbo,0)
    drive(p,GAS,flat,1)
    assert.deepEqual([p.spark,p.charge,p.turboLevel,p.turbo],[0,0,stage,duration])
    for(let i=1;i<duration;i++)drive(p,GAS,flat,1)
    assert.ok(p.v>28&&p.v<29.2)
    assert.equal(p.turbo,1)
    drive(p,GAS,flat,1)
    assert.equal(p.turboLevel,0)
    assert.equal(p.turbo,0)
  }
})
test('Straight hops give no turbo, countersteering charges slowly and impacts cancel the drift',()=>{
  const p=field(1).players[0]
  Object.assign(p,{bot:null,v:23})
  for(let i=0;i<190;i++)drive(p,GAS|DRIFT,flat,1)
  assert.equal(p.charge,0)
  drive(p,GAS|DRIFT|LEFT,flat,1)
  drive(p,GAS|DRIFT|RIGHT,flat,1)
  assert.equal(p.charge,7)
  for(let i=0;i<60;i++)drive(p,GAS|DRIFT|LEFT,flat,1)
  assert.equal(p.spark,1)
  assert.ok(hit(p))
  drive(p,GAS,flat,1)
  assert.deepEqual([p.charge,p.spark,p.turbo],[0,0,0])
})
test('Imported tracks use grounded item roulette, early stop and off-road mushroom acceleration',()=>{
  const r=field(1),p=r.players[0],{x,y}=r.pickups.find(o=>o.box)
  r.road={...flat,surface:()=>84}
  Object.assign(p,{x,y,air:1,v:24,bot:null})
  interact(r,p,0)
  assert.ok(!p.roll&&!p.item)
  p.air=0
  interact(r,p,0)
  assert.equal(p.roll,150)
  for(let i=0;i<37;i++)interact(r,p,0)
  assert.equal(p.item,0)
  interact(r,p,FIRE)
  assert.ok(p.item&&!p.roll)
  drive(p,GAS,r.road,1)
  drive(p,GAS,r.road,1)
  assert.ok(p.v<24)
  equip(p,7);interact(r,p,FIRE)
  assert.equal(p.boost,32)
  drive(p,GAS,r.road,1)
  drive(p,GAS,r.road,1)
  assert.ok(p.v>24)
})
test('Empty pool leaves coins, trial omits all pickups, single enabled item always respected even for first place',()=>{
  assert.ok(field(2,{enabled:0}).pickups.every(p=>!p.box))
  assert.equal(field(1,{mode:'trial'}).pickups.length,0)
  for(let k=1;k<items.length;k++){
    const r=field(2,{enabled:2**(k-1)}),p=r.players[0]
    const {x,y}=r.pickups.find(o=>o.box);Object.assign(p,{x,y})
    interact(r,p,0)
    assert.equal(p.item,k>=32?k-28:k)
    if(k>=32)assert.equal(p.ammo,2)
    interact(r,p,FIRE)
    assert.ok(p.item===0||p.ammo>0)
  }
})
test('Orbit shields, homing, backwards launch, horn interception and triple boosts',()=>{
  const r=field(),[p,q]=r.players
  r.tick=0
  equip(p,4);Object.assign(q,orbit(p,0,0));weapons(r)
  assert.equal(p.ammo,2);assert.ok(q.spin)
  q.s=p.s+12;Object.assign(q,r.road.at(q.s));q.shield=0
  equip(p,6);interact(r,p,FIRE);assert.equal(r.objects[0].target,q.n)
  for(let i=0;i<20;i++)weapons(r)
  assert.equal(p.hits,2)
  interact(r,p,BACK);assert.equal(r.objects[0].target,0)
  equip(p,12);interact(r,p,FIRE)
  for(let i=0;i<10;i++)weapons(r)
  assert.equal(r.objects.find(o=>o.kind===12).lock,q.n)
  q.spin=0;equip(q,15);interact(r,q,FIRE)
  assert.equal(r.objects.some(o=>o.kind===12),false)
  equip(p,7)
  for(const left of [2,1,0]){interact(r,p,FIRE);assert.equal(p.ammo,left);assert.ok(p.boost)}
})
test('Ink, gold timer, mini trap, autopilot, fire, bomb and returning boomerang',()=>{
  const r=field(),[p,q]=r.players
  r.tick=5;q.s=p.s+2
  equip(p,8);interact(r,p,FIRE);assert.ok(q.ink)
  equip(q,11);interact(r,q,FIRE);assert.equal(q.ink,0);assert.equal(q.item,11)
  r.tick+=361;interact(r,q,0);assert.equal(q.item,0)
  equip(p,16);interact(r,p,FIRE);q.x=r.objects[0].x;q.y=r.objects[0].y
  weapons(r);assert.ok(q.mini)
  equip(q,13);interact(r,q,FIRE)
  const before=q.s;drive(q,0,r.road,1);assert.ok(q.s>before);assert.equal(hit(q,p),false)
  equip(p,9);interact(r,p,FIRE);assert.equal(p.ammo,9)
  equip(p,10);interact(r,p,FIRE)
  for(let i=0;i<166;i++)weapons(r)
  assert.ok(r.objects.some(o=>o.kind===explosion))
  p.spin=0;equip(p,14);interact(r,p,FIRE);interact(r,p,FIRE)
  assert.equal(p.item,0)
  assert.equal(r.objects.find(o=>o.kind===14).remaining,2)
  for(let i=0;i<90;i++)weapons(r)
  assert.ok(!r.objects.some(o=>o.kind===14))
  assert.equal(p.ammo,2)
})
test('ROM pools use the map slot, pack, mode, lap and rank including a twelve-kart grid',()=>{
  const r=field(12,{enabled:classicItems}),p=r.players[0]
  r.road.art={id:'map-7',key:'classic/test/map-7'}
  p.rank=12
  assert.deepEqual(weights(r,p),[2,0,0,10,8,2,0,10,0])
  r.road.art.key='horizons/test/map-7'
  assert.deepEqual(weights(r,p),[2,0,0,8,10,2,0,10,0])
  r.road.art.key='classic/test/map-7'
  p.lap=1
  assert.deepEqual(weights(r,p),[13,0,4,1,1,12,0,0,1])
  p.rank=6
  assert.deepEqual(weights(r,p),[6,0,1,7,8,6,0,4,0])
  assert.equal(itemPool(r,p).length,32)
  assert.ok(!itemPool(r,p).includes(22))
  r.players.length=2;p.rank=2
  assert.ok(itemPool(r,p).includes(22))
  r.road.arena=true
  assert.deepEqual(weights(r,p),[2,4,2,2,10,10,2,0,0])
  for(const rules of [classic,horizons]){
    for(const row of [...rules.gp.flat(),...rules.match.flat(),rules.arena]){
      assert.equal(row.reduce((x,y)=>x+y),32)
    }
  }
})
test('Classic panels refresh together, coins keep counting but cap speed at ten',()=>{
  const r=field(1,{enabled:classicItems}),p=r.players[0]
  r.road.art={id:'map-7'}
  r.pickups=[{x:10,y:0,box:true},{x:20,y:0,box:true}]
  Object.assign(p,{bot:null,x:10,y:0})
  interact(r,p,0)
  assert.equal(r.pickups[0].wait,-1)
  for(let i=0;i<330&&p.pending;i++)interact(r,p,0)
  equip(p,0);p.x=20
  interact(r,p,0)
  assert.ok(r.pickups.every(o=>!o.wait))
  for(let i=0;i<330&&p.pending;i++)interact(r,p,0)
  r.pickups=[];p.coins=10
  for(let i=0;i<1100;i++)drive(p,GAS,flat,1)
  const reference={...p}
  drive(reference,GAS,flat,1)
  equip(p,20);interact(r,p,FIRE);drive(p,GAS,flat,1)
  assert.equal(p.coins,12);assert.equal(p.v,reference.v)
  hit(p)
  assert.equal(p.coins,8)
})
test('Match Race presents each sampled item window on the following frame, including LAN slots',()=>{
  const r=field(12,{enabled:classicItems})
  for(const p of r.players)p.shown=3
  for(const [phase,flash,odd,even] of [[0,64,0,0],[1,64,3,0],[0,63,3,3],[1,62,0,3],[0,61,0,0]]){
    r.panelPhase=phase
    for(const p of r.players)p.flash=flash
    updateItemHud(r)
    for(const p of r.players)assert.equal(p.hudItem,p.n%2?odd:even)
  }
})
test('SNES roulette seeks the predetermined symbol before the 64-tick flash, including manual stop',()=>{
  for(const early of [false,true]){
    const r=field(8,{enabled:classicItems}),p=r.players[0]
    r.pickups=[{x:p.x,y:p.y,box:true}]
    interact(r,p,0)
    const result=p.pending
    assert.equal(p.roll,193)
    for(let i=0;i<20;i++)interact(r,p,0)
    interact(r,p,early?FIRE:0)
    let frames=21
    while(!p.flash&&frames<300){interact(r,p,0);frames++}
    assert.ok(early?frames<70:frames>=194&&frames<240)
    assert.equal(p.shown,result)
    assert.equal(p.flash,64)
    for(let i=0;i<64;i++)interact(r,p,0)
    assert.equal(p.item,0)
    assert.equal(p.flash,0)
    interact(r,p,FIRE)
    assert.equal(p.item,result)
    assert.equal(p.pending,0)
  }
})
test('Star uses two acceleration bands, explicit braking and terrain-dependent expiry for all profiles',()=>{
  for(const profile of [0,1,2,3])for(const cc of [0,1,2,3])for(const tile of [64,82,90]){
    const r=field(2,{cc}),[p,q]=r.players
    r.pickups=[]
    const road={...flat,surface:()=>tile}
    Object.assign(p,{bot:null,profile})
    equip(p,19);interact(r,p,FIRE)
    drive(p,GAS,road,cc)
    assert.equal(p.force,32)
    assert.equal(p.star,512)
    q.s=p.s-10
    equip(q,8);interact(r,q,FIRE)
    assert.ok(!p.ink)
    for(let i=2;i<=25;i++)drive(p,GAS,road,cc)
    assert.equal(p.force,2)
    assert.equal(p.star,tile>=82?464:488)
    drive(p,0,road,cc)
    assert.equal(p.force,-8)
    drive(p,BRAKE,road,cc)
    assert.equal(p.force,-32)
    for(let i=0;i<512&&p.star>2;i++)drive(p,0,road,cc)
    assert.equal(p.star,2)
    assert.equal(hit(p,q),false)
    if(tile<82)drive(p,0,road,cc)
    drive(p,0,road,cc)
    assert.equal(p.star,0)
    assert.equal(hit(p,q),true)
  }
})
test('Feather crosses walls, star protects against lightning and Boo transfers remaining ammo',()=>{
  const r=field(3),[p,q,z]=r.players
  r.pickups=[]
  Object.assign(p,{bot:null,v:20,dir:0,heading:0})
  drive(p,GAS,flat,1)
  const x=p.x
  equip(p,18);interact(r,p,FIRE)
  for(let i=1;i<=4;i++)drive(p,GAS,flat,1)
  assert.equal(p.hopZ,1285)
  drive(p,GAS,{...flat,surface:()=>128},1)
  assert.ok(p.x>x&&p.feather&&p.air&&!p.impact)
  for(let i=6;i<=37;i++)drive(p,GAS,flat,1)
  assert.deepEqual([p.air,p.feather,p.hopZ,p.hopV],[0,0,0,0])
  equip(p,19);interact(r,p,FIRE)
  equip(q,21);interact(r,q,FIRE)
  assert.ok(z.mini&&z.spin&&!p.mini&&!p.spin)
  assert.equal(hit(p,q),false)
  equip(z,7);z.ammo=2
  equip(q,22);interact(r,q,FIRE)
  assert.equal(q.ghost,1152)
  assert.deepEqual([q.item,q.ammo,z.item],[7,2,0])
  assert.equal(hit(q,z),false)
})
test('Trailing defence, stationary green shell, bank shot and forward-only red shell',()=>{
  const r=field(2),[p,q]=r.players
  r.road={...flat,surface:x=>x>6?128:0}
  r.pickups=[]
  Object.assign(p,{x:0,y:0,dir:0})
  Object.assign(q,{x:15,y:0})
  equip(p,2);interact(r,p,BACK)
  assert.ok(p.trailing)
  r.objects.push({kind:3,owner:2,x:-2.3,y:0,age:10,life:5})
  weapons(r)
  assert.equal(r.objects.length,0);assert.equal(p.item,0)
  equip(p,3);interact(r,p,BACK);interact(r,p,0)
  weapons(r)
  assert.equal(r.objects[0].x,-3.2)
  assert.equal(r.objects[0].vx,0)
  equip(p,3);interact(r,p,FIRE);interact(r,p,0)
  for(let i=0;i<10;i++)weapons(r)
  assert.ok(r.objects[1].vx<0)
  equip(p,17);interact(r,p,BACK);interact(r,p,0)
  assert.equal(r.objects.at(-1).target,q.n)
  weapons(r)
  assert.ok(r.objects.at(-1).vx>0)
  for(let i=0;i<10;i++)weapons(r)
  assert.ok(r.objects.at(-1).flight>0)
  for(let i=0;i<70;i++)weapons(r)
  assert.ok(!r.objects.some(o=>o.kind===17))
})
test('SNES fires immediately, charges only once, and places a dropped banana behind the kart',()=>{
  const r=field(2,{enabled:classicItems}),[p,q]=r.players
  r.road=flat;r.pickups=[]
  Object.assign(p,{x:0,y:0,dir:0})
  Object.assign(q,{x:40,y:0})
  equip(p,2);interact(r,p,BACK)
  assert.equal(p.trailing,0)
  assert.equal(p.item,0)
  for(let i=0;i<10;i++)weapons(r)
  assert.equal(r.objects.length,1)
  assert.equal(r.objects[0].x,-3.2)
  assert.equal(r.objects[0].z,0)
  equip(p,17);interact(r,p,FIRE);weapons(r)
  assert.equal(r.objects[1].target,q.n)
  assert.equal(r.objects[1].vx,767)
})
test('Placed banana and dropped banana use the same trap logic with delayed loss, immunity and one hit',()=>{
  for(const placed of [true,false])for(const protectedBy of ['star','ghost','shield','feather',null]){
    const r=field(2,{enabled:classicItems}),[p,q]=r.players
    r.tick=0
    Object.assign(p,{bot:null,coins:7})
    if(protectedBy)p[protectedBy]=10
    if(protectedBy==='feather')p.air=10
    q.s=50;Object.assign(q,r.road.at(50))
    const {x,y}=p
    const o={kind:2,owner:placed?0:2,placed,projectile:!placed,back:true,life:500,age:40,
      x,y,px:Math.round((x/.4+512)*256),py:Math.round((y/.4+512)*256),vx:0,vy:0,z:0,vz:0}
    r.objects=[o]
    step(r,new Map())
    assert.equal(p.coins,7)
    if(protectedBy){
      assert.equal(p.spin,0)
      assert.equal(o.flight,protectedBy==='star'?256:undefined)
      continue
    }
    assert.ok(p.banana)
    assert.equal(o.flight,256)
    assert.equal(p.drift,false)
    step(r,new Map())
    assert.equal(p.coins,3)
    for(let i=0;i<120;i++)step(r,new Map())
    assert.equal(p.coins,3)
    assert.equal(q.hits,placed?0:1)
    assert.equal(p.spin,0)
    assert.equal(p.bananaWait,0)
    assert.ok(!r.objects.includes(o))
  }
})
test('Profile, surface, steering ramp and ice change the shared integration',()=>{
  function accelerate(profile,tile,ticks){
    const p=field(1).players[0]
    Object.assign(p,{bot:null,profile,coins:0})
    for(let i=0;i<ticks;i++)drive(p,GAS,{...flat,surface:()=>tile},1)
    return p.v
  }
  assert.ok(Math.abs(accelerate(0,64,33)-64*26/912)<1e-8)
  assert.ok(Math.abs(accelerate(0,64,34)-70*26/912)<1e-8)
  assert.ok(accelerate(1,0,20)>accelerate(2,0,20))
  assert.ok(accelerate(2,0,1100)>accelerate(1,0,1100))
  assert.ok(accelerate(0,86,180)<accelerate(0,84,180))
  assert.ok(accelerate(1,90,180)>accelerate(2,90,180))
  const p=field(1).players[0]
  Object.assign(p,{bot:null,v:20})
  const q={...p}
  for(let i=0;i<12;i++){
    drive(p,GAS|LEFT,flat,1)
    drive(q,GAS|LEFT,{...flat,surface:()=>82},1)
  }
  assert.equal(p.turn,-12*104/2453)
  assert.ok(Math.abs(q.dir-q.heading)>Math.abs(p.dir-p.heading))
})
test('Bots occupy places, human retirees stay in participants',()=>{
  assert.deepEqual(results([{id:'b',rank:1,bot:0},{id:'a',rank:2},{id:'c',dnf:true}]),
    {participants:['a','c'],places:[['b'],['a'],[]],dnfIds:['c']})
})
test('Separate packages keep stable ghost keys, distinct cups and mirrored terrain',t=>{
  t.after(()=>setExpansions([]))
  const load=id=>parsePack(JSON.stringify(fixture(id))).pack
  const a=load('classic'),b=load('horizons')
  setExpansions([b,{id:"lancade"},a])
  assert.equal(tracks.length,40)
  const key=tracks[39].key
  assert.notEqual(tracks[19].key,key)
  assert.equal(courseInCup(39,1),35)
  for(const mirror of [true,false]){
    const r=course(39,mirror)
    assert.equal(r.nodes[0].y,mirror?-80:80)
    assert.equal(r.gap(.21*r.length),true)
    assert.equal(r.paint(.75*r.length),true)
    assert.ok(Math.abs(r.at(r.length-.01).x-10)<.02)
  }
  setExpansions([b])
  assert.equal(tracks[19].key,key)
  assert.match(tracks[0].key,/^horizons\//)
})
test('Invalid expansion data is rejected before registration',()=>{
  const broken=fixture('example')
  const parse=()=>parsePack(JSON.stringify(broken))
  broken.id='lancade'
  assert.throws(parse,/Unbekanntes Streckenpaket/)
  broken.id='classic'
  broken.cups[0].tracks[1].id='test-0-0'
  assert.throws(parse,/Doppelte/)
  broken.cups[0].tracks[1].id='repaired'
  broken.images.floor='../file.png'
  assert.throws(parse,/PNG/)
})
test('Optional driver and item sheets validate independently and Ken shares the Ryu slot',t=>{
  const dir=mkdtempSync(join(tmpdir(),'kart95-guests-'))
  t.after(()=>{rmSync(dir,{recursive:true});installPacks(dir,new Map())})
  const assets=new Map(),warnings=[]
  const load=()=>installPacks(dir,assets,m=>warnings.push(m))
  const guests=join(dir,'guest-drivers.png')
  writeFileSync(guests,png(640,192,()=>0))
  writeFileSync(join(dir,'items-smw.png'),png(663,267,()=>0))
  load()
  assert.equal(guestSheet,null)
  assert.equal(warnings.length,1)
  assert.equal(assets.get(itemSheet).type,'image/png')
  writeFileSync(guests,png(640,224,()=>0))
  load()
  assert.equal(assets.get(guestSheet).type,'image/png')
  assert.equal(tracks.length,0)
  assert.equal(driverName(ryu,'ken'),'Ken')
  assert.equal(driverName(ryu),'Ryu')
  assert.equal(driverName(17,'ken'),'Kirby')
  assert.deepEqual([guestRow(16),guestRow(17),guestRow(ryu),guestRow(ryu,'ken')],[0,1,5,6])
})
test('Catalog alone enables its own seats, restricts skins by driver and keeps profile and audio valid',t=>{
  const dir=mkdtempSync(join(tmpdir(),'kart95-catalog-')),assets=new Map()
  t.after(()=>{rmSync(dir,{recursive:true});installPacks(dir,new Map())})
  const file=join(dir,'catalog-drivers.png')
  writeFileSync(file,png(640,224,()=>0))
  installPacks(dir,assets,()=>{})
  assert.equal(catalogSheet,null)
  writeFileSync(file,png(catalogCell*20,catalogCell*catalogRows.length,()=>0))
  installPacks(dir,assets)
  assert.equal(guestSheet,null)
  assert.equal(assets.get(catalogSheet).type,'image/png')
  assert.equal(drivers.filter(Boolean).length,47)
  assert.equal(driverClass.length,drivers.length)
  assert.equal(catalogRows.length,39)
  assert.equal(new Set(catalogRows.filter(r=>/^\d\d[A-Z]$/.test(r[2])).map(r=>r[2])).size,34)
  const host={id:'host',name:'Test'}
  let state
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(data){
    const p=JSON.parse(data)
    if(p.type==='state')state=p.state
  }})
  const game=createGame({host})
  t.after(()=>game.close())
  game.connect(ws,host)
  const select=(value,skin)=>ws.emit('message',JSON.stringify({type:'driver',value,skin}))
  for(const [row,[id,skin]] of catalogRows.entries()){
    assert.equal(catalogRow(id,skin),row)
    assert.ok(soundDriver(id)>=0&&soundDriver(id)<8)
    select(id,skin)
    assert.equal(state.players[0].driver,id)
    assert.equal(state.players[0].skin,skin)
    assert.equal(state.players[0].profile,driverClass[id])
    assert.ok(driverClass[id]>=0&&driverClass[id]<=3)
  }
  assert.deepEqual(variants(3,true,false).map(v=>v[0]),['','aqua','wings'])
  select(3,'aqua')
  assert.equal(state.players[0].skin,'aqua')
  assert.equal(driverName(3,'aqua'),'Aqua-Koopa')
  select(22)
  assert.equal(state.players[0].driver,3)
  assert.deepEqual(variants(5,true,false).map(v=>v[0]),['','red','blue','yellow'])
  assert.deepEqual(variants(0,false,true),[])
  select(0,'helmet')
  assert.equal(state.players[0].skin,undefined)
  select(14) // Dixie Kong is available on the bundled Deluxe sheet.
  assert.equal(state.players[0].driver,14)
  assert.equal(state.players[0].skin,undefined)
  select(ryu,'ken')
  assert.equal(state.players[0].driver,14)
  select(catalogStart+3,'helmet')
  assert.equal(state.players[0].skin,'helmet')
  select(5,'red')
  assert.equal(state.players[0].skin,'red')
  select(5,'helmet')
  assert.equal(state.players[0].skin,undefined)
  select(drivers.length)
  assert.equal(state.players[0].driver,5)
})
test('Single driver per kart with bots, live replacement, disconnect grace and release',t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']})
  const host={id:'a',name:'A'},guest={id:'b',name:'B'}
  const game=createGame({host})
  t.after(()=>game.close())
  let players
  function connect(user){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(data){
      const packet=JSON.parse(data)
      if(packet.type==='state')players=packet.state.players
      if(packet.type==='error')ws.error=packet.message
    }})
    game.connect(ws,user)
    return Object.assign(ws,{request:msg=>ws.emit('message',JSON.stringify(msg))})
  }
  function check(n){
    assert.equal(players.length,n)
    assert.equal(new Set(players.map(p=>p.driver)).size,n)
    for(const p of players)assert.equal(p.profile,driverClass[p.driver])
  }
  assert.equal(game.status().max,8)
  const a=connect(host)
  a.request({type:'bot',action:'fill',level:1})
  check(8)
  a.request({type:'driver',value:2})
  assert.equal(players[0].driver,2)
  check(8)
  const b=connect(guest)
  check(8)
  const chosen=players[1].driver
  b.emit('close')
  a.request({type:'driver',value:chosen})
  assert.match(a.error,/bereits/)
  assert.equal(players[0].driver,2)
  const back=connect(guest)
  assert.equal(players[1].driver,chosen)
  back.emit('close')
  t.mock.timers.tick(15001)
  a.request({type:'driver',value:chosen})
  assert.equal(players[0].driver,chosen)
  check(7)
  connect(guest)
  game.leave(guest)
  check(7)
})
for(const expansion of [false,true])test('200 cc, cup transitions and separate time trial, expansion='+expansion,t=>{
  const folder=mkdtempSync(join(tmpdir(),'kart95-cup-'))
  t.after(()=>{rmSync(folder,{recursive:true});installPacks(folder,new Map())})
  if(expansion)writeFileSync(join(folder,'guest-drivers.png'),png(640,224,()=>0))
  installPacks(folder,new Map())
  setExpansions(expansion?[base,parsePack(JSON.stringify(fixture('horizons'))).pack]:[base])
  t.after(()=>setExpansions([]))
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const host={id:'host',name:'Fahrer'},reports=[],courses=new Set()
  let now=0,state
  const ws=Object.assign(new EventEmitter(),{
    readyState:1,bufferedAmount:0,close(){},
    send(data){
      const packet=JSON.parse(data)
      if(packet.type!=='state')return
      state=packet.state
      if(state.phase==='running'&&state.settings.mode==='cup'){
        assert.equal(state.players[0].driver,expansion?ryu:0)
        assert.equal(state.players[0].skin,expansion?'ken':undefined)
        assert.equal(state.settings.cc,3)
        assert.equal(state.settings.mirror,true)
        courses.add(state.settings.track)
      }
    }
  })
  const game=createGame({host,clock:()=>now,onResult:r=>reports.push(r)})
  t.after(()=>game.close())
  game.connect(ws,host)
  const send=msg=>ws.emit('message',JSON.stringify(msg))
  for(let i=8;i<16;i++){
    send({type:'driver',value:i})
    assert.equal(state.players[0].driver,0)
  }
  for(let i=16;i<=ryu;i++){
    send({type:'driver',value:i,skin:'ken'})
    assert.equal(state.players[0].driver,expansion?i:0)
    assert.equal(state.players[0].profile,expansion?driverClass[i]:0)
    assert.equal(state.players[0].skin,expansion&&i===ryu?'ken':undefined)
  }
  send({type:'driver',value:ryu+1})
  assert.equal(state.players[0].driver,expansion?ryu:0)
  const option=(key,value)=>send({type:'option',key,value})
  const complete=()=>{
    for(let i=0;i<1000&&state.phase==='running';i++){
      now+=1000
      t.mock.timers.tick(1000)
    }
    assert.equal(state.phase,'finished')
  }
  option('mode','cup');option('bonusAwards',false);option('track',expansion?24:5);option('cc',3);option('mirror',true)
  option('laps',1);option('enabled',0)
  send({type:'bot',action:'add',level:2})
  send({type:'start'})
  complete()
  assert.deepEqual([...courses],expansion?[20,21,22,23,24]:[5,6,7,8,9])
  assert.deepEqual(state.players.map(p=>p.points),[60,75])
  assert.equal(reports.length,1)
  send({type:'lobby'})
  option('mode','trial')
  send({type:'start'})
  assert.equal(state.players.length,1)
  assert.equal(state.settings.cc,3)
  assert.equal(state.available,'')
  assert.equal(state.end,null)
  // Let the stationary trial run past the old deadline, then leave.
  for(let i=0;i<610;i++){now+=1000;t.mock.timers.tick(1000)}
  assert.equal(state.phase,'running')
  assert.ok(state.tick>36146)
  game.leave(host)
  now+=1000
  t.mock.timers.tick(1000)
  assert.equal(game.status().phase,'finished')
  assert.equal(reports.length,1)
})
test('Party server synchronizes a full grid, host controls, read-only audience and reconnect',async t=>{
  const dir=mkdtempSync(joinPath(tmpdir(),'kart95-room-'))
  writeFixtures(dir)
  writeFileSync(joinPath(dir,'guest-drivers.png'),png(640,224,()=>0))
  writeFileSync(joinPath(dir,'catalog-drivers.png'),png(catalogCell*20,catalogCell*catalogRows.length,()=>0))
  const old=process.env.LANCADE_KART95_PACKS
  process.env.LANCADE_KART95_PACKS=dir
  t.after(()=>{
    if(old===undefined)delete process.env.LANCADE_KART95_PACKS
    else process.env.LANCADE_KART95_PACKS=old
    rmSync(dir,{recursive:true})
  })
  const {join,until}=await partyClients(t)
  const all=await Promise.all(Array.from({length:13},(_,i)=>join('Kart'+i,i)))
  const host=all[0].party
  host.send({type:'open',game:'kart95'})
  await until(()=>host.state.active.kart95)
  const seats=all.slice(0,12),rooms=seats.map(c=>c.connect('kart95'))
  await until(()=>host.state.active.kart95.ready?.players.length===12)
  const audience=all[12].connect('kart95?watch=1')
  const view=()=>audience.state?.state
  rooms[0].send({type:'option',key:'enabled',value:16384})
  rooms[0].send({type:'option',key:'mirror',value:true})
  await until(()=>view()?.settings.mirror)
  rooms[1].send({type:'option',key:'enabled',value:0})
  const unique=()=>assert.equal(new Set(view().players.map(p=>p.driver)).size,12)
  unique()
  // Two clients claim different looks of the same, previously free character.
  const contenders=[rooms[2],rooms[3]]
  const initial=contenders.map(room=>view().players.find(p=>p.id===room.welcome.id).driver)
  contenders.forEach((room,i)=>{
    room.expectError=true
    room.send({type:'driver',value:25,skin:i?'helmet':'red'})
  })
  await until(()=>contenders.some(room=>room.error)&&view().players.some(p=>p.driver===25))
  const loser=contenders.findIndex(room=>room.error)
  assert.match(contenders[loser].error.message,/bereits/)
  assert.equal(view().players.find(p=>p.id===contenders[loser].welcome.id).driver,initial[loser])
  unique()
  for(const room of contenders)room.expectError=false
  contenders[1-loser].send({type:'driver',value:25,skin:'helmet'})
  const yoshi=view().players.find(p=>p.driver===5)
  rooms.find(room=>room.welcome.id===yoshi.id).send({type:'driver',value:5,skin:'blue'})
  await until(()=>view().players.some(p=>p.driver===25&&p.skin==='helmet')&&view().players.some(p=>p.driver===5&&p.skin==='blue'))
  const driver=ryu
  rooms[1].send({type:'driver',value:driver,skin:'ken'})
  await until(()=>view().players.some(p=>p.driver===driver))
  assert.equal(view().players.find(p=>p.driver===driver).skin,'ken')
  unique()
  await ready('kart95',seats,until)
  rooms[0].send({type:'start'})
  await until(()=>view()?.phase==='running')
  assert.equal(view().players.length,12)
  assert.equal(view().settings.enabled,16384)
  assert.ok(!view().players.some(p=>p.id===all[12].party.me.id))
  const id=all[1].party.me.id
  rooms[1].ws.close()
  await until(()=>view().players.find(p=>p.id===id)?.online===false)
  const back=all[1].connect('kart95')
  await until(()=>back.state?.state.players.find(p=>p.id===id)?.online)
  assert.equal(back.state.state.players.find(p=>p.id===id).driver,driver)
  assert.equal(back.state.state.players.find(p=>p.id===id).skin,'ken')
  assert.equal(back.state.state.players.length,12)
  unique()
  assert.equal(back.state.state.players.find(p=>p.driver===25).skin,'helmet')
  assert.equal(back.state.state.players.find(p=>p.driver===5).skin,'blue')
})
