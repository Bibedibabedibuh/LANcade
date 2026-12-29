import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {allItems,classicItems,packs,FIRE,GAS,DRIFT,LEFT} from '../app/public/kart95/track.js'
import {threats} from '../app/public/kart95/race-feedback.js'
import {fullHorns,hornSprites,paintParticle,raceEffects} from '../app/public/kart95/race-effects.js'
import {flatPixel,hornTile} from '../app/public/kart95/flat-sprites.js'
import {defenseHint,paintItemSignals,driftMarker,paintDriftMarker} from '../app/public/kart95/action-feedback.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
function race(n,format=0){
  const players=Array.from({length:n},(_,id)=>({id,name:'TEST'+id,driver:id,profile:0,online:true}))
  const r=makeRace(players,{...roomRules(false).settings,format,enabled:allItems,compactKnockout:!!format})
  r.tick=299
  return r
}
function advance(r,input){
  step(r,new Map(r.players.map(p=>[p.id,{keys:input(p.id)}])))
}
function warning(format=0){
  const r=race(8,format),[p,q]=r.players
  Object.assign(q,{x:p.x,y:p.y-36,s:p.s+36})
  equip(p,12)
  equip(q,15)
  return r
}
function paint(p,signalTick,reduced=false,feedbackFloor=-1){
  const colors=[]
  const c={save(){},restore(){},fillRect(){colors.push(this.fillStyle)}}
  paintItemSignals(c,{signalTick,reduced,feedbackFloor,settings:{doubleItems:true}},p,128)
  return colors
}

for(const format of [0,1])test('confirmed horn survives the warning lane at 20/60 FPS, format '+format,()=>{
  const r=warning(format),q=r.players[1]
  for(let i=0;i<=26;i++){
    advance(r,id=>id===0&&!i||id===1&&i===26?FIRE:0)
    if(i===25)assert.equal(defenseHint(q,threats(r.objects,q,r.road)[0],r.settings),'HUPE!')
  }
  assert.equal(q.parryTick,326)
  for(const stride of [1,3])for(let phase=0;phase<stride;phase++){
    let frames=0
    for(let i=phase;i<45;i+=stride)if(paint(q,326+i).includes('#61ffff'))frames++
    assert.equal(frames,30/stride)
  }
  assert.ok(paint(q,326,true).length<paint(q,326).length)
  assert.deepEqual(paint(q,326,false,326),[])
})

test('spin blocks horn advice until release and a fresh press',()=>{
  for(const retry of [false,true]){
    const r=warning(),q=r.players[1]
    for(let i=0;i<=60;i++){
      if(i===25)q.spin=10
      advance(r,id=>id===0&&!i||id===1&&i>=26&&(!retry||i!==35)?FIRE:0)
      const a=threats(r.objects,q,r.road)[0]
      if(i===26||i===34||retry&&i===35){
        assert.ok(a.horn)
        assert.equal(defenseHint(q,a,r.settings),i===26?'STACHI':i===34?'LOSLASSEN':'HUPE!')
      }
    }
    assert.equal(retry?q.parryTick:q.itemHit,retry?336:360)
    assert.equal(retry?q.itemHit:q.parryTick,undefined)
  }
})

test('empty slot, roulette, theft, movement locks and immediate throws cannot advertise holding',()=>{
  const a={horn:true,blue:true},s={enabled:allItems}
  for(const k of ['cycle','flash','roll','stolen','crush','spin','water','waterExit','barrel','balloonFlight','rescue','rocket']){
    assert.equal(defenseHint({item:15,[k]:1},a,s),'STACHI',k)
  }
  assert.equal(defenseHint({item:3},{blue:false},{enabled:classicItems,preset:'snes'}),'PANZER')
  assert.equal(defenseHint({item:3},{blue:false},s),'HALTEN')
  assert.equal(defenseHint({item:3,trailing:FIRE},{blue:false},s),'SCHUTZ')
  assert.deepEqual(paint({item:3,held:FIRE},300),[])
  assert.deepEqual(paint({item:3,trailing:FIRE},300),[])
})

test('eight held shells release once, six hits and four simultaneous roles at tick 324',()=>{
  const r=race(8)
  for(const p of r.players)equip(p,3)
  for(let i=0;i<=24;i++){
    advance(r,()=>i<6?FIRE:0)
    for(const p of r.players){
      assert.equal(!!p.trailing,i<6)
      if(i<24)assert.deepEqual(paint(p,r.tick),[])
    }
    if(i===6)assert.equal(r.objects.length,8)
  }
  assert.equal(r.players.filter(p=>p.itemHit===324).length,6)
  const both=r.players.filter(p=>p.itemHit===324&&p.strike===324)
  assert.equal(both.length,4)
  for(const p of both){
    assert.ok(paint(p,338).includes('#ffdf00'))
    assert.deepEqual(paint(p,339),[])
  }
})

test('pixel hit stays clear of the parry and warning even with a double slot',()=>{
  const c={save(){},restore(){},fillRect(x,y,w,h){
    if(this.fillStyle==='#61ffff'||this.fillStyle==='#061524')return
    assert.ok(x>=128+54&&x+w<=128+89&&y>=33&&y+h<=55)
    assert.ok([x,y,w,h].every(Number.isInteger))
  }}
  const p={strike:100,parryTick:100}
  for(const reduced of [true,false])for(let signalTick=100;signalTick<115;signalTick++){
    const state={settings:{doubleItems:true},signalTick,reduced}
    paintItemSignals(c,state,p,128)
    const inks=paint(p,signalTick,reduced)
    for(const ink of ['#61ffff','#f82418','#000000','#ffffff'])assert.ok(inks.includes(ink))
  }
  assert.deepEqual(paint(p,100,false,100),[])
})

test('own damage takes audio priority and rapid strikes share one cue',async()=>{
  const r=race(2),p=r.players[0],{events,send}=mixer(packs[0].audio)
  const emit=(tick,fields)=>send({phase:'running',round:1,tick,settings:r.settings,players:[p]},
    {...p,strikeSound:'shellhit',hitSound:'shellhit',...fields})
  await emit(300,{})
  await emit(303,{strike:303})
  await emit(306,{strike:306})
  await emit(315,{strike:315,itemHit:315})
  await emit(318,{strike:318,itemHit:315})
  const hits=events.filter(e=>e.key==='shellhit')
  assert.deepEqual(hits.map(e=>e.tick),[303,315])
  assert.equal(hits[0].rate,1.35)
  assert.equal(hits[1].rate,1)
})

test('a hovering blue shell leaves the gaps between spikes clear and retains its moving wake',()=>{
  const fx=raceEffects(),o={serial:1,kind:12,x:1,y:2,life:55}
  const s={round:1,players:[],objects:[o]}
  function sample(tick){
    const cam={tick},painted=[]
    fx.update(s,null,null,cam)
    fx.particles((pos,k)=>paintParticle({fillRect(){painted.push(pos.time)}},k,pos),cam)
    return [...new Set(painted)]
  }
  assert.deepEqual(sample(1),[])
  o.x+=2
  assert.deepEqual(sample(2),[1])
  assert.deepEqual(sample(3),[1])
  assert.deepEqual(sample(14),[])
})

test('full waves are reserved for the driver and the two nearest visible horns',()=>{
  const r=race(8),p=r.players[7]
  for(const v of r.players)equip(v,15)
  advance(r,()=>FIRE)
  assert.equal(r.players.filter(v=>v.horn).length,8)
  const distance=v=>Math.hypot(v.x-p.x,v.y-p.y)
  assert.deepEqual([...fullHorns(r.players,p)],[...r.players].sort((a,b)=>distance(a)-distance(b)).slice(0,3))
  const sprites=hornSprites(r.players,p,{x:10,y:15})
  assert.equal(sprites.length,32)
  assert.deepEqual(sprites.slice(-4,-2),[10,15])
  assert.equal(sprites.filter((v,i)=>i%4===3&&v>=384).length,3)
})

test('flat horn sprites are circular in world space with no ink past the last ring',()=>{
  const bg=0xff000000|0
  for(const full of [true,false])for(let t=1;t<=24;t++){
    const sprites=[]
    hornTile(sprites,10,20,t,full)
    const radius=(25-t)*.47
    let active=0
    for(let i=0;i<64;i++){
      const d=(i+.5)/5
      const color=flatPixel(bg,sprites,10+d,20)
      assert.equal(color,flatPixel(bg,sprites,10,20-d))
      assert.equal(color,flatPixel(bg,sprites,10-d,20))
      if(color!==bg)active++
      if(d>radius)assert.equal(color,bg)
    }
    assert.ok(active)
    assert.equal(flatPixel(bg,sprites,30,30),bg)
  }
})

test('drift marker follows the actual 255/256 boundary and expires after 12 ticks',()=>{
  for(const [charge,level] of [[255,0],[256,1],[450,2],[660,3]]){
    const r=race(1),p=r.players[0]
    p.v=24
    r.road.surface=()=>64
    for(let i=0;i<40;i++)advance(r,()=>GAS|DRIFT|LEFT)
    p.charge=charge-5
    advance(r,()=>GAS|DRIFT|LEFT)
    assert.equal(p.charge,charge)
    assert.equal(p.spark,level)
    advance(r,()=>GAS)
    assert.equal(p.turbo,[0,30,90,150][level])
    assert.equal(p.driftBurst,level?r.tick:undefined)
    const signalTick=r.tick+11
    assert.equal(driftMarker({signalTick},p)?.level,level||undefined)
    const bars=[]
    paintDriftMarker({save(){},restore(){},fillRect(x,y,w){if(w===3)bars.push(x)}},driftMarker({signalTick},p),0,0)
    assert.equal(bars.length,level)
    assert.equal(driftMarker({signalTick:signalTick+1},p),undefined)
    assert.equal(driftMarker({signalTick,spectating:true},p),undefined)
    if(level)assert.equal(driftMarker({signalTick,reduced:true},p).alpha,1)
  }
})
