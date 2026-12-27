import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {tracks,cups,drivers,driverClass,allItems,items,GAS,course} from '../app/public/kart95/track.js'
import {deluxeRow} from '../app/public/kart95/drivers.js'
import {itemEnabled,toggleItem} from '../app/public/kart95/item-catalog.js'
import {raceFrame} from '../app/games/kart95/frame.mjs'
installPacks('app/kart95-packs',new Map(),msg=>assert.fail(msg))
const maps=tracks.filter(t=>t.id.startsWith('dx-'))
const roster=Array.from({length:12},(_,id)=>({id,driver:id,profile:driverClass[id],online:true}))
const inputs=new Map(roster.map(p=>[p.id,{keys:GAS}]))
const start=(t,mirror=false)=>makeRace(roster,{track:tracks.indexOf(t),cc:1,mode:t.arena?'arena':'race',preset:'custom',enabled:allItems,laps:5,mirror,weather:'clear'})
test('Deluxe cups, arenas and inventory',()=>{
  assert.equal(maps.length,36)
  assert.equal(maps.filter(t=>t.arena).length,6)
  assert.equal(cups.filter(c=>c.pack==='deluxe'&&!c.arena).length,6)
  assert.equal(drivers.filter(Boolean).length,47)
  assert.equal(new Set(drivers.map((_,i)=>deluxeRow(i)).filter(Number.isInteger)).size,30)
  assert.equal(deluxeRow(0,'maker'),24)
  assert.equal(deluxeRow(4,'mrl'),28)
  for(let i=1;i<items.length;i++){
    const mask=toggleItem(allItems,i)
    assert.equal(itemEnabled(mask,i),false)
    assert.equal(toggleItem(mask,i),allItems)
  }
})
test('Deluxe all grids in both directions',()=>{
  const issues=[]
  for(const t of [...maps,...tracks.slice(20,24)])for(const mirror of [false,true]){
    const r=start(t,mirror)
    r.tick=-1
    for(const p of r.players){
      const b=r.road.surface(p.x,p.y)
      if(b>=32&&b<64||b>=128)issues.push([t.id,mirror,p.id,b])
    }
    for(let i=0;i<20;i++)step(r,inputs)
    for(const p of r.players)assert.ok(Number.isFinite(p.x+p.y+p.v),t.id)
  }
  assert.deepEqual(issues,[])
})
test('Deluxe AI clears the crossings and hedge forks using controller inputs',()=>{
  const input=new Map()
  for(const id of [24,29,32,34,35,49])for(const mirror of [false,true]){
    const settings={mode:'race',track:tracks.indexOf(dx(id)),cc:1,laps:3,preset:'custom',enabled:deluxeItems,mirror,weather:'clear'}
    const r=makeRace([{...roster[0],bot:1}],settings)
    r.itemRandom.seed=0x4975
    const [p]=r.players
    for(let i=0;i<12000&&p.finish==null;i++)step(r,input)
    assert.ok(p.finish!=null&&!p.dnf,dx(id).name+' mirror='+mirror)
  }
})

test('Wario Rally 2 bots recover from item hits on both jumps',t=>{
  let seed
  t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))
  const track=tracks.indexOf(dx(35)),input=new Map()
  // The original two sequences end in a ricochet on lap three. Forced
  // draws also exercise a failed takeoff and a short second crossing.
  for(const mirror of [false,true])for(const bot of [0,1,2])for(const sequence of [153,191,3,12,13,17,19,26]){
    seed=Math.imul(sequence,0x9e3779b9)>>>0
    const r=makeRace([{...roster[0],bot}],{mode:'race',track,cc:1,laps:3,preset:'custom',enabled:deluxeItems,mirror,weather:'clear'})
    r.itemRandom.seed=0x4975
    const [p]=r.players
    for(let i=0;i<12000&&p.finish==null;i++){
      if(sequence<32&&(r.tick===160||r.tick===1040||r.tick===1980))equip(p,sequence)
      step(r,input)
    }
    const label='sequence='+sequence+' bot='+bot+' mirror='+mirror+' at '+p.x+','+p.y
    assert.ok(p.finish!=null&&!p.dnf,label)
    assert.equal(p.lap,3,label)
  }
})

test('Wario Rally 2 distinguishes flying, aborted and short jumps from isolated landings',()=>{
  for(const mirror of [false,true]){
    const r=start(dx(35),mirror),{road}=r,flip=mirror?-1:1
    for(const [x,y,s,lower] of [[34,-90,867,214],[-14,-88,869,262],[31,81,1522,1039]]){
      const pose={x,y:y*flip,s:road.length+s,side:0,padBot:true}
      const projection=road.locate(pose)
      assert.ok(Math.abs(projection.s-road.length-lower)<7)
      assert.ok(Math.abs(road.locate({...pose,air:4,rampZ:900}).s-pose.s)<7)
      assert.ok(Math.abs(road.locate({...pose,s:projection.s}).s-projection.s)<2)
    }
    assert.ok(road.locate({x:40,y:-105.22*flip,s:852,side:0,padBot:true}).s>840)
    assert.equal(road.rallySection(-48,-124*flip),0)
    assert.equal(road.rallySection(32,-90*flip),1)
    assert.equal(road.rallySection(32,81*flip),2)
    const p=r.players[0]
    r.tick=1
    Object.assign(p,{x:-48,y:-124*flip,s:710,side:35,gate:2,linePass:0})
    step(r,inputs)
    assert.ok(p.rescue>0&&p.fall.target.s<710)
    for(let i=0;i<300&&p.rescue;i++)step(r,inputs)
    assert.equal(p.rescue,0)
    assert.equal(road.rallySection(p.x,p.y),1)
    assert.equal(p.lap,0)
  }
})

test('Surface changes are consistent on host and mirror clients',()=>{
  for(const id of [25,35,45,27,40])for(const mirror of [false,true]){
    const t=maps.find(t=>t.id==='dx-'+id),r=start(t,mirror)
    const {road}=r
    const a=road.dxChanges.find(tile=>!tile.motion)
    assert.ok(a,t.id)
    const {x,y}=road.world(a.i%128+.5,(a.i>>7)+.5)
    assert.equal(road.surface(x,y),a.base)
    r.tick=330;r.players[0].lap=4
    step(r,inputs)
    const frame=raceFrame(r)
    const client=course(tracks.indexOf(t),mirror,'race')
    client.updateDeluxe(frame.tick-1,frame.dxStage,frame.sun)
    assert.equal(road.surface(x,y),a.active,t.id)
    assert.equal(client.surface(x,y),a.active,t.id)
    if(a.active===22){road.updateDeluxe(520,0);assert.equal(road.surface(x,y),a.base)}
  }
})
import {equip,interact,weapons} from '../app/games/kart95/items.mjs'
import {FIRE,LEFT,deluxeOrder,deluxeItems} from '../app/public/kart95/track.js'
const dx=id=>maps.find(t=>t.id==='dx-'+id)
test('Deluxe selector, reserve pairs and action timers',()=>{
  assert.equal(deluxeOrder.filter(k=>itemEnabled(deluxeItems,k)).length,24)
  for(const k of [27,28,29,30,31,32,33,34,35]){
    const r=makeRace(roster.slice(0,1),{track:tracks.indexOf(dx(24)),mode:'race',preset:'custom',cc:1,laps:3,enabled:allItems})
    r.tick=0
    const p=r.players[0],dir=p.dir
    equip(p,k)
    step(r,new Map([[0,{keys:FIRE}]]))
    assert.equal(p.ammo,k>=32||k===29?1:0)
    if([27,30,31].includes(k))assert.equal(r.objects[0].kind,k)
    if(k===28){
      const heights=new Map([[1,64],[16,1024],[41,1752],[160,2512],[173,146],[174,0]])
      const turn=new Map([[0,{keys:LEFT}]])
      let locked
      for(let frame=1;frame<=174;frame++){
        if(frame>1)step(r,turn)
        if(heights.has(frame))assert.equal(p.hopZ,heights.get(frame),'frame '+frame)
        if(frame===17)locked=p.dir
        if(frame>17&&frame<160)assert.equal(p.dir,locked)
      }
      assert.ok(!p.feather&&!p.balloonFlight)
    }
    if(k===29)assert.ok(p.tail&&p.tailSwing)
  }
})
test('Yellow shell passes multiple karts, stopping on a wall',()=>{
  const r=start(dx(24)),[p,a,b]=r.players
  r.players=[p,a,b];r.tick=50
  Object.assign(p,{dir:0,x:0,y:0})
  Object.assign(a,{x:6,y:0});Object.assign(b,{x:10,y:0})
  r.road.surface=x=>x>14?128:64
  equip(p,27);interact(r,p,FIRE,false)
  for(let n=0;n<11;n++)weapons(r)
  assert.ok(a.spin&&b.spin)
  assert.equal(r.objects[0].kind,27)
  weapons(r)
  assert.equal(r.objects[0].kind,99)
})
test('Jungle uses the last-lap daylight assets and preserves explicit weather',()=>{
  for(const id of [34,37,43]){
    const r=start(dx(id))
    assert.ok(r.road.art.sunSky&&r.road.art.sunGround&&r.road.art.sunTrial)
    r.tick=3;r.players[0].lap=4
    for(let n=0;n<155;n++)step(r,new Map())
    assert.equal(r.skyProgress,1)
    assert.equal(makeRace(roster,{...r.settings,weather:'night'}).settings.sky,'night')
  }
})

test('Deluxe projectile offsets, turnaround and bounce match the US cartridge',()=>{
  for(const kind of [9,14,27]){
    const r=start(dx(24)),p=r.players[0]
    r.players=[p];r.tick=50
    Object.assign(p,{dir:0,x:0,y:0})
    r.road.surface=()=>64
    equip(p,kind)
    interact(r,p,FIRE,false)
    const o=r.objects[0]
    assert.equal(p.ammo,kind===9?1:0)
    const stride=kind===9?.8:kind===14?1.2:1.6
    for(let frame=1;frame<=(kind===14?243:22);frame++){
      weapons(r)
      const n=frame<=4?1:frame>123?243-frame:frame-3
      if(frame===243)assert.ok(!r.objects.includes(o))
      else assert.ok(Math.abs(o.x-stride*n)<1e-6,kind+' at '+frame)
      if(kind===9&&frame===12)assert.equal(o.lift,1.8)
    }
  }
})
test('Deluxe tail holds its slot for 180 ticks and requires a fresh input after 60',()=>{
  const r=start(dx(24)),p=r.players[0]
  r.players=[p];r.tick=0
  equip(p,29)
  for(let i=1;i<=180;i++){
    step(r,new Map([[0,{keys:[1,25,61,121].includes(i)?FIRE:0}]]))
    assert.equal(p.tailShot,i<61?1:i<121?61:121)
    assert.equal(p.item,i<180?29:0)
    assert.equal(p.tail,180-i)
  }
})
test('Deluxe POW has a three second warning and spares airborne karts',()=>{
  const r=start(dx(24)),[p,a,b]=r.players
  r.players=[p,a,b];r.tick=20
  p.s=0;a.s=b.s=10
  equip(p,25);interact(r,p,FIRE,false)
  assert.equal(p.powShot,20)
  for(let i=1;i<180;i++)weapons(r)
  assert.equal(a.pow,1)
  assert.ok(!a.spin)
  b.rampZ=2200
  weapons(r)
  assert.ok(a.spin&&!b.spin)
})
test('Stormy Jungle barrels hold the kart, then use the three measured launch impulses',()=>{
  for(const [id,speed,rise] of [[34,1955,503],[37,1617,437],[43,1565,521]])for(const mirror of [false,true]){
    const r=start(dx(id),mirror),p=r.players[0]
    r.players=[p];r.tick=0
    const o=r.road.obstacles[0]
    Object.assign(p,{x:o.x,y:o.y,dir:0,heading:0,shield:0})
    const input=new Map()
    step(r,input)
    assert.equal(p.barrelIn,1,'contact on '+id)
    for(let i=1;i<30;i++)step(r,input)
    assert.equal(p.rampZ,486)
    assert.equal(p.x,o.x)
    step(r,input)
    assert.equal(p.barrelOut,1)
    assert.equal(p.rampZ,1152+rise)
    assert.equal(p.v,speed*(26/912))
    step(r,input)
    assert.equal(p.rampZ,1152+2*rise-26)
    assert.ok(p.x>o.x)
  }
})
test('Deluxe moving actor slots retain their mirrored position and height',()=>{
  for(const id of [26,30,44,33,41,48,27,38,40]){
    const a=start(dx(id)).road,b=start(dx(id),true).road
    assert.ok(a.art.dxPaths)
    for(const frame of [0,36,99,1023,1024,1330,5200,15423,35999,36000,63560]){
      a.updateDeluxe(frame);b.updateDeluxe(frame)
      for(const [i,o] of a.obstacles.entries()){
        const q=b.obstacles[i]
        assert.equal(q.x,o.x)
        assert.equal(q.y,-o.y)
        assert.equal(q.lift,o.lift)
      }
    }
  }
})



// Columns and rows follow the injected US item IDs 3,4,5,11,12,13,15,20,21,23,24.
// Two characters per cell are the outcomes of WRAM slots $1A00/$1A80.
// X = ejected ($14 bit 15), B = explosion ($70 = 56), . = still live.
test('Deluxe US pair contacts and separated controls for eleven projectile types',()=>{
  const keys=[2,3,17,30,31,16,12,27,9,14,10]
  const ordinary='XX XX XX XX XX XX X. X. XX XX XB'
  const strong='.X .X .X .X .X .X XX XX .X .X .B'
  const bomb='BX BX BX BX BX BX B. B. BX BX BB'
  const matrix=[ordinary,ordinary,ordinary,ordinary,ordinary,ordinary,strong,strong,ordinary,ordinary,bomb]
  const r=start(dx(24)),p=r.players[0]
  r.players=[p];r.tick=50
  const outcome=o=>o.kind===99?'B':o.flight!=null?'X':'.'
  for(const [i,k] of keys.entries())for(const [j,h] of keys.entries())for(const gap of [0,8]){
    const a={kind:k,age:22,owner:1,x:0,y:0,life:500}
    const b={kind:h,age:11,owner:1,x:gap,y:0,life:500}
    r.objects=[a,b]
    r.policy.items.defendKarts(r)
    assert.equal(outcome(a)+outcome(b),gap?'..':matrix[i].split(' ')[j],[k,h,gap].join('/'))
  }
})
test('Deluxe item contacts respect elevation, team protection and the flight lock',()=>{
  const r=start(dx(24)),[p,q]=r.players
  r.players=[p,q];r.tick=50
  const a={kind:27,age:12,owner:1,x:0,y:0,dir:0,life:100}
  const b={...a,owner:2,kind:14,lift:1057/640}
  r.objects=[a,b]
  r.policy.items.defendKarts(r)
  assert.equal(b.flight,undefined)
  b.lift=0
  p.team=q.team=1
  r.policy.items.defendKarts(r)
  assert.equal(b.flight,undefined)
  q.team=2
  weapons(r)
  assert.equal(p.dxClash,50)
  assert.equal(a.flight,undefined)
  assert.equal(b.flight,256)
  assert.equal(b.vz,248)
  r.tick++;weapons(r)
  assert.equal(b.flight,504)
  assert.equal(p.dxClash,50)
})
test('Deluxe projectiles can clash with unowned Match Race traps',()=>{
  const r=start(dx(24)),p=r.players[0]
  r.players=[p];r.tick=50
  const trap={kind:2,age:40,placed:true,owner:0,x:0,y:0,px:131072,py:131072,vx:0,vy:0,life:1}
  const shot={kind:14,age:12,owner:1,x:0,y:0,dir:0,life:100}
  r.objects=[trap,shot]
  weapons(r)
  assert.equal(p.dxClash,50)
  assert.equal(trap.flight,256)
  assert.equal(shot.flight,256)
  assert.ok(Number.isFinite(trap.x+trap.y))
})

test('Super Leaf swats low shots inside 20 native pixels and leaves piercing shells alone',()=>{
  const r=start(dx(24)),[p,q]=r.players
  r.players=[p,q];r.tick=50
  p.tail=150;p.tailCooldown=57
  const shot=(kind,x)=>({kind,age:11,life:100,owner:2,x:p.x+x,y:p.y,dir:0})
  const a=shot(14,7.6),b=shot(9,8),c=shot(12,3),d=shot(27,-3)
  r.objects=[a,b,c,d]
  r.policy.items.defendKarts(r)
  assert.equal(p.dxSwat,50)
  assert.equal(a.vz,64)
  for(const o of [b,c,d])assert.equal(o.flight,undefined)
})

import {desertSuns} from '../app/games/kart95/deluxe-sun.mjs'
test('Desert Land targets each kart on even laps and retries after a successful dodge',()=>{
  for(const id of [28,39])for(const mirror of [false,true]){
    const r=start(dx(id),mirror),[p,q,t]=r.players
    r.players=[p,q,t]
    r.tick=0
    desertSuns(r)
    assert.equal(r.sun.length,0)
    p.lap=q.lap=t.lap=1
    p.shield=q.shield=t.shield=0
    desertSuns(r)
    assert.equal(r.sun.length,3)
    assert.equal(r.sun[0].lift,8.8)
    for(const kart of r.players)kart.sunAttack.wait=148
    r.tick=181;desertSuns(r)
    assert.equal(r.sun[0].lift,3571/640)
    q.air=8;t.star=77
    r.tick=261;desertSuns(r)
    assert.ok(p.skidSpin)
    assert.ok(!q.spin&&!t.spin)
    r.tick=293;desertSuns(r)
    r.tick=325;desertSuns(r)
    assert.equal(r.sun.length,2)
    for(const kart of r.players)kart.lap=2
    desertSuns(r)
    assert.equal(r.sun.length,0)
    p.lap=3;desertSuns(r)
    assert.equal(r.sun.length,1)
  }
})


import {crc32} from 'node:zlib'
// Four slots sampled directly after green for 36,000 NTSC fields.
// Each record is map X,Y (whole pixels), then nonnegative height in Q8.
test('Ten minutes of native Deluxe movement survive packing and seeking',()=>{
  const reference={26:1101976244,30:3355565971,44:3961544956,33:335074624,41:3693783533,
    48:3849977840,27:40094388,38:3524488714,40:550305145}
  const data=Buffer.alloc(36000*24)
  for(const [id,expected] of Object.entries(reference)){
    const road=start(dx(id)).road
    // On Volcano 2 the grid sees the last bank of four anchors.
    const first=id==='38'?12:0
    // Traverse backwards as a check against accidental incremental state.
    for(let i=35999;i>=0;i--){
      road.updateDeluxe(i)
      for(let j=0;j<4;j++){
        const o=road.obstacles[first+j],k=i*24+j*6
        data.writeUInt16LE(Math.round(o.x/.4)+512,k)
        data.writeUInt16LE(Math.round(o.y/.4)+512,k+2)
        data.writeUInt16LE(Math.round(o.lift*640),k+4)
      }
    }
    assert.equal(crc32(data),expected,id)
  }
})


