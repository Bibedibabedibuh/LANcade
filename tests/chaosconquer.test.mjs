import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,order,result,spawn} from '../app/games/chaosconquer/world.mjs'
import {production,animateFactory} from '../app/public/chaosconquer/production.js'
import {workMix,workSamples} from '../app/public/chaosconquer/workshop.js'
import {motionSource,movementSamples,movementMix} from '../app/public/chaosconquer/movement.js'
import {tileWindow} from '../app/public/chaosconquer/ground-tiles.js'
import {startingOrder,neutral,fieldFor,dist,types,isClear,targetPoint} from '../app/public/chaosconquer/rules.js'
import {battle} from '../app/public/chaosconquer/battle.js'
import {conditions,landscapes} from '../app/public/chaosconquer/rules.js'
import {landscapeField,palettes,weatherDepths,weatherFrame} from '../app/public/chaosconquer/environment.js'
import {actors} from '../app/public/chaosconquer/actors.js'
import {factory} from '../app/public/chaosconquer/models.js'
import {Scene,Vector3} from '../app/public/triggerfriends/three.module.min.js'
import {samples,weatherSamples,rate} from '../app/public/chaosconquer/audio.js'
import {ambientBed,ambientCall,ambientLevels,ambientEvent} from '../app/public/chaosconquer/ambience.js'
import {localMix,localSamples} from '../app/public/chaosconquer/acoustics.js'
import {cameraTilt} from '../app/public/chaosconquer/camera.js'
import {route} from '../app/games/chaosconquer/path.mjs'
import {view} from '../app/games/chaosconquer/index.mjs'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'
const players=Array.from({length:4},(_,i)=>({id:'player'+i,name:'P'+i,team:i%2,online:true}))
const duel=players.slice(0,2)
const step=(g,n)=>{for(let i=0;i<n;i++)tick(g)}
test('Stahlhafen · crossing, factory timing and privately owned production',()=>{
 const g=match(duel)
 assert.equal(fieldFor(1),g.field)
 assert.equal(g.field.contours.length,6)
 assert.equal(g.field.sectors,5)
 assert.equal(g.field.lanes.filter(l=>l[5]).length,2)
 for(const h of g.homes){
  const approach=k=>route({...h,k},g.mill,g.field)
  const foot=approach(0),vehicle=approach(2)
  assert.ok(foot.some(p=>!g.field.land(p.x,p.y,false)),'infantry used a gangway')
  assert.ok(foot.every(p=>isClear(p.x,p.y,true)))
  assert.ok(vehicle.every(p=>isClear(p.x,p.y,false)))
  assert.ok(vehicle.length>foot.length)
 }
 for(const target of [...g.sites,...g.wrecks,...g.sites.filter(a=>a.landing).map(a=>a.landing)]){
  assert.ok(isClear(target.x,target.y,false))
  if(target===g.mill)continue
  for(const k of [0,2])assert.equal(dist(route({...target,k},g.mill).at(-1),g.mill),0)
 }
 const s=g.sites[8];s.owner=s.team=1;s.queue=[4];s.rally={x:5,y:5};s.progress=568
 Object.assign(g.units[1],{x:0,y:0})
 step(g,29);assert.equal(s.team,1);tick(g)
 assert.equal(s.team,0);assert.equal(s.queue.length,0);assert.equal(s.rally,undefined)
 step(g,2);assert.equal(g.units.at(-1).k,4);assert.equal(g.units.at(-1).team,0)
 const h=match(duel),f=h.sites[8];f.owner=f.team=1;f.attempt={0:29};f.progress=599;f.cap=29;f.by=0
 Object.assign(h.units[1],{x:0,y:0});tick(h)
 assert.equal(f.team,0);assert.equal(h.units.at(-1).team,1)
 assert.equal(view(h,1).sites[8].version,undefined)
})
test('Stahlhafen · capture reset, crane, gate, DNF and timeout',()=>{
 const g=match(duel)
 const {x,y,landing}=g.sites[6]
 Object.assign(g.units[1],{x,y});step(g,24)
 Object.assign(g.units[4],{x:x+1,y});tick(g)
 assert.equal(g.sites[6].cap,0);assert.equal(g.sites[6].contested,true)
 Object.assign(g.units[4],{x:g.homes[1].x,y:g.homes[1].y});step(g,30)
 assert.equal(g.sites[6].team,0)
 order(g,g.players[0],{action:'lift',unit:g.units[1].id,site:6})
 step(g,60);assert.equal(dist(g.units[1],landing),0)
 const h=match(duel)
 h.units=h.units.filter(u=>!u.team)
 Object.assign(h.units[1],{x:h.homes[1].x,y:h.homes[1].y})
 step(h,99);assert.ok(!h.done);tick(h);assert.equal(h.winner,0)
 assert.deepEqual(result(h).places,[['player0'],['player1']])
 const d=match(duel);d.tick=d.max-1;tick(d)
 assert.equal(d.winner,null);assert.equal(result(d).places[0].length,2)
})
test('Stahlhafen · human precedence, private orders and deterministic simulation',()=>{
 const g=match(players),u=g.units[0]
 const m={action:'move',ids:[u.id],x:0,y:0}
 for(const i of [2,0])g.pending.push({p:g.players[i],m,reply:()=>{}})
 tick(g);assert.equal(u.by,'player0')
 assert.equal(view(g,-1).units[0].orders,undefined)
 assert.equal(view(g,0).units[0].orders.length,1)
 assert.equal(order(g,g.players[2],m).accepted.length,0)
 step(g,80)
 assert.equal(order(g,g.players[2],m).accepted.length,0)
 const run=()=>{const v=match(duel.map(p=>({...p,bot:1})));step(v,9600);assert.ok(v.done);return [v.winner,v.tick,...v.score]}
 assert.deepEqual(run(),run())
})
test('Stahlhafen · empty vehicle, owner-only queue and simultaneous destruction',()=>{
 const g=match(duel),p=g.players[0],u=g.units[1]
 const board={action:'board',ids:[u.id],target:-1}
 assert.deepEqual(order(g,p,board).accepted,[u.id])
 step(g,300)
 assert.equal(u.k,2)
 assert.equal(g.wrecks.length,1)
 assert.equal(order(g,p,board).accepted.length,0)
 const s=g.sites[4];s.owner=s.team=0
 const build={action:'build',k:3,site:s.id,version:s.version,append:true}
 assert.ok(order(g,g.players[1],build).reason)
 assert.ok(!order(g,p,build).reason)
 assert.ok(order(g,g.players[0],build).reason)
 assert.deepEqual(view(g,0).sites[4].queue,[3])
 assert.ok(!('queue' in view(g,1).sites[4]))
 g.sites[0].hp=g.sites[1].hp=0
 tick(g);assert.equal(g.winner,null)
})
test('Stahlhafen · duel travel from both gates, including the two crane landings',()=>{
 const g=match(duel)
 function travel(a,b,k){
  let ticks=0,from=a
  for(const to of route({...a,k},b,g.field)){
   ticks+=Math.ceil(dist(from,to)*20/(types[k].speed*(g.field.road(from.x,from.y)?1.22:1)))
   from=to
  }
  assert.ok(ticks>0&&dist(from,b)<.01)
  return ticks
 }
 const fair=times=>assert.ok(Math.max(...times)<=Math.min(...times)*1.05,'duel travel ticks '+times)
 for(const k of [0,2]){
  fair(g.homes.map(h=>travel(h,g.mill,k)))
  fair(g.homes.map(h=>travel(h,g.homes[1-h.id],k)))
 }
 for(const [id,k] of [[2,0],[4,2],[6,0]]){
  fair(g.homes.map(h=>travel(h,g.sites[id+h.id],k)))
 }
 for(const h of g.homes){
  assert.ok(Math.abs(dist(h,g.wrecks[h.id])-72)<.001)
  assert.ok([2,4].every(id=>dist(h,g.sites[id+h.id])<dist(g.homes[1-h.id],g.sites[id+h.id])))
 }
 fair(g.homes.map(h=>travel(g.sites[6+h.id].landing,g.homes[1-h.id],0)))
})
test('Stahlhafen · longer routes, fair start times, no paths through yards',()=>{
 for(const k of [0,2])for(const id of [1,2,4,8]){
  const times=[0,1].map(team=>{
   const g=match(duel),u=g.units.find(v=>v.team===team&&v.k===k)
   const site=g.sites[id===8?id:id^team]
   g.units=[u]
   // Measure the movement order without reinforcement waves at the enemy gate.
   for(const h of g.homes)h.k=null
   assert.ok(route(u,site).every(p=>isClear(p.x,p.y,k<2)))
   order(g,g.players[team],{action:'move',ids:[u.id],x:site.x,y:site.y})
   while(g.tick<1200&&dist(u,site)>3)tick(g)
   assert.ok(dist(u,site)<=3)
   return g.tick/20
  })
  assert.ok(Math.max(...times)<=Math.min(...times)*1.05,types[k].name+' site '+id+': '+times)
  if(id===8)assert.ok(times[0]>(k===2?12:17))
  if(id===1)assert.ok(times[0]>(k===2?26:35))
 }
 const detour=route({x:58,y:-56,k:2},{x:80,y:-56})
 assert.ok(detour.length>0&&detour.some(p=>Math.abs(p.y+56)>7))
})
test('Stahlhafen · both HQs can be focused and fire back, cover blocks direct fire',()=>{
 for(const team of [0,1]){
  const g=match(duel),u=g.units.find(v=>v.k===2&&v.team===team),hq=g.sites[1-team]
  g.units=[u]
  Object.assign(u,{x:hq.x,y:hq.y})
  order(g,g.players[team],{action:'attack',ids:[u.id],target:hq.id})
  tick(g)
  const hit=g.fx.find(f=>f.target===hq.id)
  assert.equal(hit.material,'building')
  assert.equal(hit.y,targetPoint(hq).y)
  assert.equal(hit.damage,hq.max-hq.hp)
  assert.ok(g.fx.some(f=>f.k===5&&f.target===u.id))
  assert.equal(u.orders[0].target,hq.id)
 }
 const g=match(duel),[a,,,b]=g.units
 g.units=[a,b]
 const lot=g.field.yards.find(v=>v.kind==='cargo'&&v.h<3&&[-4,4].every(d=>isClear(v.x,v.y+d,false)&&isClear(v.x+7,v.y+d,false)))
 assert.ok(lot)
 Object.assign(a,{x:lot.x,y:lot.y-4});Object.assign(b,{x:lot.x,y:lot.y+4})
 tick(g);assert.equal(g.fx.length,0)
 a.x=b.x=lot.x+7;tick(g);assert.equal(g.fx.filter(f=>f.type==='hit').length,2)
})
test('Stahlhafen · cannon flight, splash, repair, destruction and single event playback',()=>{
 const g=match(duel),[a,b,,c]=g.units
 g.units=[a,b,c]
 Object.assign(a,{x:-7,y:0,k:4,hp:300})
 Object.assign(b,{x:-7,y:4,k:3})
 Object.assign(c,{x:4,y:0,hp:35})
 tick(g)
 assert.equal(c.hp,35)
 assert.ok(g.fx.some(e=>e.type==='launch'))
 assert.equal(a.hp,313)
 assert.ok(g.fx.some(e=>e.type==='repair'&&e.damage===-13))
 step(g,15);assert.ok(g.units.includes(c))
 tick(g);assert.ok(!g.units.includes(c))
 assert.equal(g.fx.filter(e=>e.type==='destroy').length,1)
 const played=[],sink={spatial:e=>played.push(e.id),play(){},silence(){}}
 const alerts=battle(sink,()=>{}),state=view(g,1)
 for(let i=0;i<3;i++)alerts.receive(state,1,{})
 assert.ok(played.length>0);assert.equal(new Set(played).size,played.length)
 played.length=0;alerts.reset(state);alerts.receive(state,1,{})
 assert.deepEqual(played,[])
})
test('Stahlhafen · threats outrank pings, interrupted gate alarms clear, sites are unambiguous',()=>{
 const g=match(duel),played=[]
 const alerts=battle({spatial(){},play:key=>played.push(key)},()=>{})
 g.tick=40
 g.sites[0].cap=1
 g.sites[2].hp=90
 g.fx=[{id:20,at:40,type:'hit',target:2,side:0},{id:21,at:40,type:'hit',target:0,side:0}]
 g.pings=[{by:'player1',end:120,label:'Halten',x:0,y:0}]
 const list=()=>alerts.receive(g,0,{}).map(c=>c.label)
 assert.deepEqual(list(),['Tor · P0','Hauptquartier West unter Beschuss','Halten · P1','Kaserne West kritisch'])
 const count=played.length
 g.tick++
 assert.equal(list()[0],'Tor · P0')
 assert.equal(played.length,count)
 g.sites[0].cap=0
 assert.equal(list()[0],'Hauptquartier West unter Beschuss')
 g.tick+=89
 assert.deepEqual(list(),[])
})
test('Stahlhafen · distinct finite combat sound buffers playable offline',()=>{
 const ids=['rifle','burst','guard','torch','cannon','blast','collapse','steel','wall','crew','repair','alarm','loss','claim','ping','built','deny','order']
 const energy=ids.map(k=>{
  const data=samples(k)
  assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  return data.reduce((sum,v)=>sum+v*v,0)
 })
 assert.equal(new Set(energy).size,ids.length)
 assert.ok(energy.every(v=>v>1))
})
test('Stahlhafen · map names describe the units actually produced',()=>{
 const names={hq:'Hauptquartier',press:'Kaserne',garage:'Fahrzeugfabrik',mill:'Panzerfabrik',crane:'Transportkran'}
 assert.deepEqual(types.map(u=>u.name),['Schützentrupp','Flammenwerfer','MG-Buggy','Reparaturwagen','Kampfpanzer'])
 assert.ok(types.every(u=>u.role))
 for(let n=2;n<=12;n++)for(const site of fieldFor(n).sites)assert.ok(site.name.startsWith(names[site.kind]))
})

test('Stahlhafen · camera tilt accumulates smoothly and respects both limits',()=>{
 const tilt=cameraTilt()
 const base=tilt.update(0,true)
 const degrees=angle=>Math.round(angle*180/Math.PI)
 assert.equal(degrees(base),39)
 assert.equal(tilt.wheel({deltaY:-120}),42)
 assert.equal(tilt.wheel({deltaY:-120}),45)
 assert.ok(tilt.update(16,false)>base&&degrees(tilt.update(32,false))<45)
 assert.equal(degrees(tilt.update(1000,false)),45)
 for(let i=0;i<20;i++)tilt.wheel({deltaY:-500})
 assert.equal(degrees(tilt.update(1010,true)),58)
 for(let i=0;i<20;i++)tilt.wheel({deltaY:500})
 assert.equal(degrees(tilt.update(1020,true)),0)
})

test('Stahlhafen · field acoustics follow banks, active factories, viewport axes and zoom',()=>{
 const field=fieldFor(2)
 const garage={...field.sites.find(a=>a.kind==='garage'),hp:100,owner:0}
 const {x,y}=targetPoint(garage)
 const at=(x,y,width=45)=>localMix({field,cam:{x,y,width,height:width*.7,cs:1,sn:0}},[garage])
 assert.equal(at(x,y).waves.level,0)
 assert.equal(at(x,y).machines.level,1)
 assert.ok(at(x-10,y).machines.pan>0&&at(x+10,y).machines.pan<0)
 assert.ok(at(x,y,400).machines.level<.2)
 garage.owner=neutral
 assert.ok(at(x,y).machines.level<.6)
 garage.hp=0
 assert.equal(at(x,y).machines.level,0)
 assert.equal(at(-100,0).waves.level,1)
 assert.ok(at(-100,0,400).waves.level<.2)
 const shore={onLand:x=>x<=0,yards:[]}
 for(const sign of [-1,1]){
  const {waves}=localMix({field:shore,cam:{x:0,y:0,width:30,height:30,cs:sign,sn:0}},[])
  assert.ok(waves.pan*sign>.2)
 }
 for(const data of [localSamples('waves',16000),localSamples('machines',16000),ambientCall('gull',7919)]){
  assert.ok(data.some(v=>Math.abs(v)>.04))
  assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
 }
})

test('Stahlhafen · six stereo soundscapes and seven local calls have bounded signals',()=>{
 const signals=new Set(),kinds=new Set()
 for(const type of landscapes){
  for(const night of [0,1]){
   const left=ambientBed(type,night,0),right=ambientBed(type,night,1)
   assert.equal(left.length,right.length)
   assert.ok(left.some((v,i)=>v!==right[i]))
   for(const data of [left,right]){
    assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<.5))
    const rms=Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length)
    assert.ok(rms>.015&&rms<.05)
    signals.add(rms)
   }
  }
  for(let slot=0;slot<66;slot++){
   const event=ambientEvent(type,slot)
   assert.deepEqual(event,ambientEvent(type,slot))
   assert.ok(event.at>=slot*11+2&&event.at<=slot*11+8)
   assert.ok(Math.abs(event.pan)<=.75)
   kinds.add(event.day);kinds.add(event.night)
  }
 }
 assert.equal(signals.size,12)
 assert.equal(kinds.size,7)
 for(const kind of kinds){
  const data=ambientCall(kind,7919)
  assert.ok(data.some(v=>Math.abs(v)>.04))
  assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
 }
})

test('Stahlhafen · ambient crossfade tracks dusk and dawn, independently of weather',()=>{
 const day=ambientLevels(conditions(0,true,false))
 assert.equal(day[1],0)
 assert.deepEqual(ambientLevels(conditions(2400,true,false)),[0,day[0]])
 assert.deepEqual(ambientLevels(conditions(2400,false,false)),day)
 let previous=day
 for(let tick=1;tick<=4800;tick++){
  const levels=ambientLevels(conditions(tick,true,false))
  assert.ok(Math.abs(Math.hypot(...levels)-day[0])<1e-8)
  assert.ok(levels.every((v,i)=>Math.abs(v-previous[i])<.001))
  previous=levels
 }
 assert.deepEqual(previous,day)
 const [storm]=ambientLevels(conditions(420,false,true))
 assert.ok(storm>0&&storm<day[0]*.2)
})

test('Stahlhafen · offline wind, rain, snow and rolling thunder have distinct bounded signals',()=>{
 const rms=data=>Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/data.length)
 const levels=landscapes.map(type=>{
  const left=weatherSamples(type,0),right=weatherSamples(type,1)
  assert.equal(left.length,8*rate)
  assert.ok(left.some((v,i)=>v!==right[i]))
  for(const channel of [left,right]){
   assert.ok(channel.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
   assert.ok(rms(channel)>.03&&rms(channel)<.09)
  }
  return rms(left)
 })
 assert.equal(new Set(levels).size,3)
 const roll=samples('thunder')
 assert.ok(roll.length>rate*3&&roll.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
 assert.ok(rms(roll.slice(0,rate))>5*rms(roll.slice(-rate)))
})

test('Stahlhafen · occasional lightning and delayed thunder follow only heavy rain',()=>{
 for(const seed of [0,1,2,39,89,109]){
  let strike=-1,previous=null,flashes=0,rolls=0
  for(let tick=0;tick<240*20;tick++){
   const env=conditions(tick,true,true,seed,'forest')
   if(env.flash||env.thunder!=null){
    assert.equal(env.storm,1)
    for(const other of [conditions(tick,false,false,seed,'forest'),conditions(tick,true,true,seed,'snow'),conditions(tick,true,true,seed,'desert')]){
     assert.equal(other.flash,0)
     assert.equal(other.thunder,null)
    }
   }
   if(env.flash&&!previous?.flash){strike=tick;flashes++}
   if(env.thunder!=null&&previous?.thunder==null){
    assert.ok(tick-strike>=18&&tick-strike<=45)
    assert.equal(env.thunder,Math.floor(tick/1600))
    rolls++
   }
   previous=env
  }
  assert.equal(flashes,2)
  assert.equal(rolls,flashes)
 }
})

test('Stahlhafen · daylight and local weather follow the simulation clock independently',()=>{
 assert.equal(conditions(1200,true,false).twilight,1)
 assert.equal(conditions(2400,true,false).night,1)
 assert.equal(conditions(4800,true,false).night,0)
 assert.equal(conditions(2400,false,true).night,0)
 assert.equal(conditions(420,true,false).storm,0)
 assert.equal(conditions(420,false,true).storm,1)
 assert.equal(conditions(1220,false,true).storm,0)
 assert.equal(conditions(2020,true,true).storm,1)
 assert.deepEqual(landscapes.map(k=>palettes[k].forecast[0]),['Sandsturm','Regen','Schneefall'])
})
test('Stahlhafen · every weather schedule starts clear and leaves long clear breaks',()=>{
 for(let seed=0;seed<110;seed++){
  let fronts=0,previous=0,start=0,end=0
  for(let tick=0;tick<=12*60*20;tick++){
   const {storm}=conditions(tick,true,true,seed)
   assert.ok(Math.abs(storm-previous)<=.015)
   if(storm>0&&previous===0){
    start=tick-1
    if(!fronts)assert.ok(start>=15*20&&start<=24*20)
    else assert.ok(start-end>=37*20)
    fronts++
   }
   if(!storm&&previous>0){
    end=tick
    assert.ok(end-start>=24*20&&end-start<=34*20)
    assert.equal(conditions(start+5*20,false,true,seed).storm,1)
    assert.equal(conditions(start+5*20,false,false,seed).storm,0)
   }
   if(tick%(4*60*20)===0){
    assert.equal(fronts,tick/(80*20))
    assert.equal(storm,0)
   }
   previous=storm
  }
 }
})

test('Stahlhafen · three weather depths scroll on camera axes and zoom around the view centre',()=>{
 const a=.094,pitch=.89
 const cam={x:3,y:-5},move={x:cam.x+Math.cos(a),y:cam.y+Math.sin(a)}
 const speeds=weatherDepths.map(depth=>{
  const first=weatherFrame(cam,a,pitch,8,depth),second=weatherFrame(move,a,pitch,8,depth)
  const zoomed=weatherFrame(cam,a,pitch,16,depth)
  assert.ok(Math.abs(first.y-second.y)<1e-8)
  assert.equal(zoomed.x,first.x)
  assert.equal(zoomed.y,first.y)
  assert.equal(zoomed.zoom,2*first.zoom)
  return (second.x-first.x)*first.zoom
 })
 assert.equal(speeds.length,3)
 assert.ok(speeds[0]<8&&speeds[1]>8&&speeds[2]>speeds[1])
})
test('Stahlhafen · ground tiles cover rotated, tilted views with a fixed nine-slot pool',()=>{
 for(const x of [-457.72,-64,0,124.1])for(const width of [23,32,63,105,325,1234]){
  for(const height of [width*.56,width*1.6])for(const angle of [0,.094,-.36,1.3]){
   const y=-x/2,cs=Math.cos(angle),sn=Math.sin(angle)
   const {left,right,top,bottom,size}=tileWindow({x,y,width,height,cs,sn})
   assert.ok(right-left<3&&bottom-top<3)
   for(const u of [-width/2,width/2])for(const v of [-height/2,height/2]){
    const a=x+cs*u-sn*v,b=y+sn*u+cs*v
    assert.ok(a>=left*size-1e-8&&a<=(right+1)*size+1e-8)
    assert.ok(b>=top*size-1e-8&&b<=(bottom+1)*size+1e-8)
   }
  }
 }
})

test('Stahlhafen · moving units sound the same to owners and observers without revealing orders',()=>{
 const g=match(duel),u=g.units[0],read=seat=>view(g,seat).units.find(v=>v.id===u.id)
 const old=read(-1)
 order(g,g.players[0],{action:'move',ids:[u.id],x:6,y:-86})
 step(g,2)
 const observer=read(-1),owner=read(0)
 assert.equal(observer.orders,undefined)
 const moving=motionSource(observer,old,observer,2)
 assert.ok(moving?.speed>0)
 assert.deepEqual(motionSource(owner,old,owner,2),moving)
 for(const before of [owner,null,{...old,lift:20},{...old,k:0},{...old,x:old.x+20}]){
  assert.equal(motionSource(owner,before,owner,2),undefined)
 }
 for(const now of [{...owner,lift:20},{...owner,hp:0}])assert.equal(motionSource(now,old,now,2),undefined)
 for(const ticks of [0,8])assert.equal(motionSource(owner,old,owner,ticks),undefined)
})

test('Stahlhafen · five movement loops, road speed, camera axes and crowd limits',()=>{
 const sounds=new Set()
 const cam={x:0,y:0,width:45,height:30,cs:1,sn:0}
 for(const {k,speed} of types){
  const data=movementSamples(k,rate)
  assert.equal(data.length,4*rate)
  const rms=Math.sqrt(data.reduce((s,n)=>s+n*n,0)/data.length)
  assert.ok(rms>.03&&rms<.15)
  assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
  sounds.add(rms)
  const source={id:101,k,x:10,y:0,speed}
  const [a]=movementMix(cam,[source])
  assert.ok(a.pan>0)
  assert.ok(movementMix({...cam,x:20},[source])[0].pan<0)
  assert.equal(movementMix({...cam,cs:0,sn:1},[source])[0].pan,0)
  assert.ok(movementMix({...cam,width:230},[source])[0].gain<a.gain)
  assert.equal(movementMix({...cam,x:100},[source]).length,0)
  assert.ok(movementMix(cam,[{...source,speed:speed*1.22}])[0].pitch>a.pitch)
 }
 assert.equal(sounds.size,5)
 const army=Array.from({length:144},(_,id)=>({id,k:id%5,x:0,y:0,speed:5}))
 const voices=movementMix(cam,army)
 assert.equal(voices.length,8)
 assert.ok(Math.hypot(...voices.map(a=>a.gain))<=.891)
 assert.deepEqual(movementMix(cam,army.reverse()),voices)
})

test('Stahlhafen · production stages sound distinct and follow camera, progress and availability',()=>{
 const sounds=new Set()
 for(let k=0;k<6;k++)for(const finish of [false,true]){
  const data=workSamples(k,finish,rate)
  const rms=Math.sqrt(data.reduce((s,n)=>s+n*n,0)/data.length)
  assert.ok(rms>.02&&rms<.13)
  assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
  sounds.add(rms)
 }
 assert.equal(sounds.size,12)
 const a={kind:'garage',id:0,x:0,y:-7,offset:7,k:2,hp:500,owner:0,progress:15}
 const mix=(x,width=50,cs=1)=>workMix({x,y:0,width,height:width*.7,cs,sn:0},[a],[production(a)])
 assert.ok(mix(-10)[0].pan>0&&mix(-10,50,-1)[0].pan<0)
 assert.ok(mix(0,24)[0].level>mix(0)[0].level&&mix(0)[0].level>mix(0,300)[0].level)
 assert.ok(mix(0)[0].level>mix(-15)[0].level)
 assert.equal(mix(90).length,0)
 assert.equal(mix(0)[0].blend,0)
 a.progress=350
 assert.equal(mix(0)[0].blend,1)
 a.progress=360
 assert.equal(mix(0).length,0)
 Object.assign(a,{k:3,progress:12})
 assert.equal(mix(0)[0].kind,3)
 for(const status of [{owner:neutral},{owner:0,hp:0}]){Object.assign(a,status);assert.equal(mix(0).length,0)}
 Object.assign(a,{kind:'crane',hp:500,cool:530,k:undefined})
 assert.equal(mix(0)[0].kind,5)
 const sites=Array.from({length:48},(_,id)=>({...a,id}))
 const voices=workMix({x:0,y:0,width:45,height:37,cs:1,sn:0},sites,sites.map(s=>production(s)))
 assert.equal(voices.length,4)
 assert.ok(Math.hypot(...voices.map(a=>a.level))<.821)
 a.cool=500
 assert.equal(mix(0).length,0)
})

test('Stahlhafen · full army stops machinery only at completion and releases the correct unit',()=>{
 const g=match(duel),a=g.sites.find(s=>s.kind==='garage')
 Object.assign(a,{owner:0,team:0,k:2,queue:[3],progress:types[2].time*20-1})
 while(g.units.filter(u=>u.owner===0).length<g.field.limit)spawn(g,g.homes[0],0)
 assert.ok(production(a).running)
 tick(g)
 const waiting=view(g,1).sites[a.id]
 assert.equal(waiting.queue,undefined)
 assert.equal(production(waiting).wait,true)
 assert.equal(production(waiting).pct,1)
 g.units.pop();tick(g)
 assert.equal(g.units.at(-1).k,2)
 assert.ok(g.fx.some(f=>f.type==='built'&&f.site===a.id&&f.k===2))
 assert.equal(a.k,3)
 assert.equal(production(a,waiting,.5).pct,0)
 assert.ok(production(a).running)
 const next={...a,progress:10}
 assert.equal(production(next,a,.5).seconds,.25)
 assert.equal(production(next,{...a,owner:1},.5).seconds,.5)
 assert.equal(production(next,{...a,progress:420},.5).seconds,.5)
})

test('Stahlhafen · animated factory parts follow the public job and stop under reduced effects',()=>{
 for(const [kind,k,part,detail,hidden] of [
  ['hq',0,'radar'],['press',0,'searchlight','rifles','bottles'],
  ['press',1,'searchlight','bottles','rifles'],['garage',2,'welder','gun','tool'],
  ['garage',3,'welder','tool','gun'],['mill',4,'turret','furnace']
 ]){
  const m=factory(kind,0).clone(),a={kind,k,hp:500,owner:0,progress:0}
  const pose=(progress,quiet=false)=>{
   a.progress=progress
   animateFactory(m,a,production(a),quiet)
   const p=m.getObjectByName(part)
   p.updateMatrix()
   return p.matrix.toArray()
  }
  assert.notDeepEqual(pose(0),pose(15))
  assert.deepEqual(pose(0,true),pose(15,true))
  if(detail)assert.ok(m.getObjectByName(detail).visible)
  if(hidden)assert.equal(m.getObjectByName(hidden).visible,false)
  pose(types[k].time*20-1)
  const door=m.getObjectByName('right'),open=door.position.x
  pose(types[k].time*20)
  assert.ok(door.position.x<open)
  for(const inactive of [{...a,owner:neutral},{...a,hp:0}]){
   const job=production(inactive)
   assert.ok(!job.wait&&!job.running)
   animateFactory(m,inactive,job,false)
   if(detail)assert.equal(m.getObjectByName(detail).visible,false)
  }
 }
 const m=factory('crane',0),hook=m.getObjectByName('hook'),cable=m.getObjectByName('cables')
 const a={kind:'crane',owner:0,hp:500,cool:530}
 const idle=hook.position.y
 animateFactory(m,a,production(a),false)
 assert.ok(hook.position.y>idle&&cable.scale.y<1)
 a.cool=500
 assert.equal(production(a).transport,false)
 animateFactory(m,a,production(a),false)
 assert.equal(hook.position.y,idle)
 assert.equal(cable.scale.y,1)
})

test('Stahlhafen · production sites have distinct silhouettes independent of ownership',()=>{
 const forms=new Set()
 for(const kind of ['hq','press','garage','mill','crane']){
  const a=factory(kind,neutral).geometry,b=factory(kind,1).geometry
  for(const name of ['position','normal','color'])assert.ok(a.attributes[name].array.every(Number.isFinite))
  assert.deepEqual(a.attributes.position.array,b.attributes.position.array)
  assert.notDeepEqual(a.attributes.color.array,b.attributes.color.array)
  a.computeBoundingBox()
  forms.add(a.boundingBox.getSize(new Vector3()).toArray().join(','))
  a.dispose();b.dispose()
 }
 assert.equal(forms.size,5)
})

test('Stahlhafen · animated weapons and tracks fit a full 12-unit batch of each type',()=>{
 const limit=fieldFor(12).limit
 for(const {k} of types){
  const scene=new Scene(),fleet=actors(scene,limit,{shade(){}})
  const units=Array.from({length:limit},(_,id)=>({id,k,owner:0,x:0,y:id*5,dir:0}))
  const frame=x=>{
   fleet.begin({units})
   for(const u of units){
    const shot={id:u.id,fromX:x,fromY:u.y,x:x+12,y:u.y,at:1}
    fleet.draw(u,{x,y:u.y},.15,shot,1+x,100+50*x,false)
    const tip=fleet.muzzles.get(u.id)
    assert.ok(tip.x>x+1.5&&tip.y>1&&Math.abs(tip.z-u.y)<.5)
   }
   fleet.end()
   for(const m of scene.children){
    assert.ok(m.count>0&&m.count<=m.instanceMatrix.count)
    assert.ok(m.instanceMatrix.array.every(Number.isFinite))
   }
  }
  frame(0)
  const tread=scene.children.find(m=>m.count===26*limit)
  const before=tread?.instanceMatrix.array.slice(0,16)
  frame(.38)
  if(k===4)assert.notDeepEqual(tread.instanceMatrix.array.slice(0,16),before)
  fleet.begin({units:[]});fleet.end()
  assert.ok(scene.children.every(m=>!m.visible))
  assert.equal(fleet.muzzles.size,0)
  fleet.close()
 }
})

test('Stahlhafen · lamps follow crew and chassis, including both front lights',()=>{
 const beams=[]
 const fleet=actors(new Scene(),12,{shade:(m,mobile)=>assert.ok(mobile),headlight(matrix,x,y,z,range){
  beams.push({origin:new Vector3(x,y,z).applyMatrix4(matrix),range})
 }})
 for(const k of [0,1,2,3,4]){
  const u={k,owner:0,id:k,dir:Math.PI/2,x:12,y:14}
  fleet.begin({units:[u]})
  const draw=enabled=>fleet.draw(u,u,.15,null,0,100,true,0,enabled)
  draw(false)
  assert.equal(beams.length,0)
  draw(true)
  assert.equal(beams.length,k<2?3:2)
  if(k>=2){
   assert.ok(beams.every(b=>b.origin.z>u.y+1.9))
   assert.ok(Math.abs(beams[0].origin.x-beams[1].origin.x)>1.7)
   if(k!==2)assert.ok(beams.every(b=>b.origin.y>1.7))
  }
  assert.ok(beams.every(b=>b.range===(k<2?6.5:k===4?16:12)))
  beams.length=0
 }
 fleet.close()
})
test('Stahlhafen · visual landscapes preserve cover, roads and server state',()=>{
 for(let n=2;n<=12;n++){
  const field=fieldFor(n),before=structuredClone(field.yards)
  for(const name of landscapes){
   const area=landscapeField(field,name)
   assert.equal(area.sites,field.sites)
   assert.equal(area.lanes,field.lanes)
   assert.equal(area.isClear,field.isClear)
   if(name!=='desert')assert.ok(area.yards.some(y=>y.kind==='grove'))
   assert.deepEqual(area.yards.map((y,i)=>({...y,kind:before[i].kind})),before)
   assert.deepEqual(field.yards,before)
  }
 }
})
test('Stahlhafen · four independent LANcade sockets, guest and reconnect',async t=>{
 const game='chaosconquer'
 const {join,until}=await partyClients(t,{exe:process.env.CC_EXE})
 const people=[]
 for(let i=0;i<5;i++)people.push(await join('Pilot'+i,i))
 people[0].party.send({type:'open',game})
 await until(()=>people[0].party.state.active[game])
 const peers=[]
 for(const p of people.slice(0,4)){
  const c=p.connect(game);peers.push(c)
  await until(()=>c.state)
 }
 const state=i=>peers[i].state?.state
 const settings=s=>[s.landscape,s.dayNight,s.weather]
 assert.deepEqual(settings(state(0)),['desert',false,false])
 peers[1].send({type:'landscape',round:0,value:'forest'})
 peers[0].send({type:'landscape',round:0,value:'unknown'})
 peers[0].send({type:'weather',round:0,value:'on'})
 peers[0].send({type:'dayNight',round:0,value:1})
 peers[0].send({type:'mode',round:0,value:'teams'})
 await until(()=>state(3).mode==='teams')
 assert.deepEqual(settings(state(3)),['desert',false,false])
 for(const [type,value] of [['landscape','snow'],['dayNight',true],['weather',true]])peers[0].send({type,value,round:0})
 await until(()=>state(3).weather)
 const winter=['snow',true,true]
 assert.deepEqual(settings(state(3)),winter)
 await ready(game,people.slice(0,4),until)
 peers[0].send({type:'start',round:0})
 await until(()=>state(3)?.tick>0)
 const spectator=people[4].connect(game)
 await until(()=>spectator.state)
 assert.ok(spectator.welcome.watch)
 assert.deepEqual(settings(spectator.state.state),winter)
 const seed=state(0).weatherSeed
 assert.ok(Number.isInteger(seed)&&seed>=0&&seed<110)
 assert.equal(state(3).weatherSeed,seed)
 assert.equal(spectator.state.state.weatherSeed,seed)
 peers[0].send({type:'landscape',round:1,value:'forest'})
 assert.deepEqual(state(0).players.map(p=>p.team),[0,0,1,1])
 const id=state(0).units[0].id
 const cmd={type:'action',round:1,seq:1,action:'move',ids:[id],x:0,y:0}
 peers[0].send(cmd)
 await until(()=>peers[0].ack)
 assert.deepEqual(peers[0].ack.accepted,[id])
 peers[0].send({...cmd,seq:2,action:'ping'})
 await until(()=>state(2).pings.length)
 assert.equal(state(1).pings.length,0);assert.equal(spectator.state.state.pings.length,0)
 assert.ok(!('orders' in state(2).units[0]))
 for(const state of [spectator.state.state,peers[1].state.state])assert.ok(!('orders' in state.units[0]))
 peers[2].send(cmd);peers[1].send(cmd)
 await until(()=>peers[2].ack&&peers[1].ack)
 assert.deepEqual(peers[2].ack.rejected,[id])
 assert.match(peers[2].ack.reason,/eigene/)
 assert.equal(peers[1].ack.accepted.length,0)
 peers[0].ws.close()
 await until(()=>!state(2).players[0].online)
 const press=state(2).sites.find(s=>s.kind==='press')
 peers[2].send({...cmd,seq:2,y:press.y,x:press.x})
 await until(()=>peers[2].ack.seq===2)
 assert.deepEqual(peers[2].ack.accepted,[])
 peers[0]=people[0].connect(game)
 await until(()=>state(0)?.players[0].online)
 assert.equal(peers[0].welcome.seq,2)
 assert.deepEqual(settings(state(0)),winter)
 assert.equal(state(0).weatherSeed,seed)
 assert.equal(state(0).units[0].orders[0].y,0)
 for(const i of [1,3])people[i].party.send({type:'leave',game})
 await until(()=>state(0).phase==='finished')
 assert.equal(state(0).winner,0)
 assert.ok(state(2).report)
})
test('Stahlhafen · both banks, four islands, unobstructed approaches and fair production routes',()=>{
 for(let n=3;n<=12;n++){
  const g=match(Array.from({length:n},(_,id)=>({id})))
  const {field}=g
  assert.equal(g.homes.length,n)
  assert.equal(g.units.length,3*n)
  assert.equal(field.sectors,2*n+1)
  assert.equal(new Set([...g.sites,...g.units].map(u=>u.id)).size,g.units.length+g.sites.length)
  for(const u of g.units)assert.ok(field.isClear(u.x,u.y,u.k<2))
  const targets=[...g.sites,...g.wrecks,...g.sites.filter(a=>a.landing).map(a=>a.landing)]
  assert.equal(new Set(field.zones.map(z=>z[0])).size,n)
  assert.equal(field.contours.length,6)
  assert.ok(field.rx>field.ry)
  assert.equal(g.wrecks.length,n)
  for(const [i,w] of g.wrecks.entries()){
   assert.ok(Math.abs(dist(g.homes[i],w)-72)<.001)
   assert.equal(route({...g.homes[i],k:0},w,field).length,1)
  }
  for(const a of field.yards){
   assert.ok(field.ground(a.x,a.y),n+' building in water')
  }
  assert.ok(field.yards.length>=n*8)
  for(const k of [0,2]){
   const times=[],foundry=[]
   for(const a of targets){
    assert.ok(field.isClear(a.x,a.y,k<2),n+' blocked '+a.name)
    if(a===g.mill)continue
    const path=route({...a,k},g.mill,field)
    assert.ok(path.length&&dist(path.at(-1),g.mill)<1,n+' no route from '+a.name)
    if(a.kind!=='hq')continue
    let ticks=0,from=a
    for(const to of path){
     const speed=types[k].speed*(field.road(from.x,from.y)?1.22:1)/20
     ticks+=Math.ceil(dist(from,to)/speed)
     from=to
    }
    foundry.push(ticks)
   }
   assert.ok(Math.max(...foundry)<=Math.min(...foundry)*1.05,n+' seats, '+types[k].name+' arrival ticks '+foundry)
   for(const h of g.homes){
    assert.equal(h.hp,1500)
    assert.deepEqual(g.units.filter(u=>u.owner===h.owner).map(u=>u.k),[2,0,0])
    const dest=g.sites[(k?2:1)*n+h.id],path=route({...h,k},dest,field)
    assert.ok(g.homes.every(other=>dist(other,dest)>=dist(h,dest)),n+' nearer rival at '+dest.name)
    assert.equal(path.length,1,'straight approach from '+h.name+' to '+dest.name+' / '+n)
    times.push(Math.ceil(dist(h,dest)*20/(1.22*types[k].speed))/20)
   }
   assert.ok(Math.max(...times)<=Math.min(...times)*1.05)
   assert.ok(times.every(t=>t>=10&&t<=14))
  }
 }
})
test('Stahlhafen · opening roads on the duel, five- and eight-player maps stay clear and equally fast',()=>{
 for(const n of [2,5,8]){
  const field=fieldFor(n)
  for(const [base,k] of [[n,0],[2*n,2]]){
   const ticks=field.sites.slice(0,n).map(h=>{
    const goal=field.sites[base+h.id]
    const path=route({...h,k},goal,field)
    assert.equal(path.length,1,goal.name)
    assert.ok(dist(path[0],goal)<.01)
    const length=dist(h,goal)
    for(let d=0;d<length;d+=.5){
     const t=d/length
     assert.ok(field.ground(h.x+(goal.x-h.x)*t,h.y+(goal.y-h.y)*t),goal.name)
    }
    return Math.ceil(length*20/(1.22*types[k].speed))
   })
   assert.ok(Math.max(...ticks)-Math.min(...ticks)<=2,n+' seats, opening ticks '+ticks)
  }
 }
})
test('Stahlhafen · normal bots split up and complete both local captures on every map',()=>{
 for(let n=2;n<=12;n++){
  const g=match(Array.from({length:n},(_,id)=>({id:String(id),bot:1})))
  step(g,340)
  for(const h of g.homes){
   for(const base of [n,2*n]){
    const site=g.sites[base+h.id]
    assert.equal(site.owner,h.id,n+' seats, opening '+site.name)
    for(const rival of g.homes)if(rival!==h){
     assert.ok(dist(rival,site)-dist(h,site)>=25,n+' seats, margin '+site.name)
    }
   }
  }
 }
})
test('Stahlhafen · changing team labels leaves formations and collisions unchanged',()=>{
 function run(flip){
  const g=match(players.map(p=>({...p,team:p.team^flip})))
  const squad=g.units.slice(0,3)
  order(g,g.players[0],{action:'move',ids:squad.map(u=>u.id),x:0,y:0})
  const formation=squad.map(u=>u.orders[0])
  for(const u of squad)Object.assign(u,{x:0,y:0,orders:[],dir:Math.PI/3})
  step(g,20)
  assert.ok(dist(squad[0],squad[1])>1)
  return [formation,squad.map(u=>[u.x,u.y])]
 }
 assert.deepEqual(run(0),run(1))
})
test('Stahlhafen · siege selection is independent of the shared event counter',()=>{
 function run(extra){
  const g=match(players.map((p,team)=>({...p,team,bot:1})))
  g.tick=1120
  for(const u of g.units)u.id+=extra
  g.id+=extra
  tick(g)
  return g.units.map(u=>u.orders)
 }
 assert.deepEqual(run(0),run(1))
})
test('Stahlhafen · rotating six teams, private production and ownership after defeat',()=>{
 const roster=Array.from({length:12},(_,id)=>({id,team:id%6,online:true}))
 const g=match(startingOrder(roster,'teams',1))
 assert.deepEqual(g.players.map(p=>p.team),[0,1,1,2,2,3,3,4,4,5,5,0])
 const a=g.players[0],partner=g.players[11],s=g.sites[12]
 Object.assign(g.units[1],{x:s.x,y:s.y});step(g,30)
 assert.equal(s.owner,a.seat)
 assert.equal(order(g,a,{action:'build',site:s.id,k:1,version:s.version,append:true}).reason,undefined)
 assert.equal(view(g,11).sites[s.id].queue,undefined)
 assert.equal(order(g,partner,{action:'build',site:s.id,k:1,version:s.version}).reason,'Keine eigene Anlage')
 const rate=s.progress;tick(g)
 assert.ok(Math.abs(s.progress-rate-1-.3/25)<1e-6)
 assert.equal(g.homes[11].progress,31)
 g.homes[0].hp=0;tick(g)
 assert.equal(s.owner,neutral);assert.deepEqual(s.queue,[])
 assert.equal(g.players[11].out,null)
 for(const h of g.homes)if(h.team)h.hp=0
 tick(g)
 assert.equal(a.rank,1);assert.equal(partner.rank,1)
})
test('Stahlhafen · private markers, defensive substitute and personal timeout',()=>{
 const g=match(players.map((p,team)=>({...p,team})))
 const p=g.players[1]
 order(g,p,{action:'ping',x:10,y:15,label:'Hilfe'})
 assert.equal(view(g,1).pings.length,1);assert.equal(view(g,0).pings.length,0)
 p.online=false;p.offline=g.tick
 const u=g.units[4];u.x=0;u.y=0
 step(g,99);assert.equal(u.orders.length,0)
 step(g,2);assert.ok(u.orders.length)
 step(g,1098);assert.equal(p.out,null);tick(g)
 assert.ok(p.dnf);assert.equal(p.out,1200);assert.ok(!g.done)
 g.tick=g.max-1;tick(g)
 assert.deepEqual(result(g).dnfIds,[p.id])
 assert.ok(!result(g).places.flat().includes(p.id))
})
test('Stahlhafen · hostile third party resets progress, allied attendance is individual',()=>{
 const g=match(players),s=g.mill
 const [a,b,c]=[1,4,7].map(i=>g.units[i])
 g.units=[a,b,c]
 const put=(u,x)=>Object.assign(u,{x,y:0,ready:99999})
 put(a,-2);put(b,2);step(g,31)
 assert.equal(s.cap,0)
 put(b,40);step(g,10);put(c,2);step(g,10);put(a,-40);step(g,19)
 assert.equal(s.cap,29);tick(g);assert.equal(s.owner,2)
 assert.equal(g.players[2].sectors,1)
 assert.equal(g.score[0],1)
 assert.ok(order(g,g.players[0],{action:'rally',version:s.version,site:s.id,x:10,y:10}).reason)
 const h=match(players.slice(0,3).map((p,team)=>({...p,team})))
 for(const [i,x] of [[1,-2],[4,2]])Object.assign(h.units[i],{x,y:0,ready:99999})
 step(h,31);assert.equal(h.mill.cap,0)
})
test('Stahlhafen · gate defense, allied crane consent, no ally takeover or friendly fire',()=>{
 const g=match(players),[p,q,r]=g.players
 const [a,b,c]=[1,4,7].map(i=>g.units[i])
 const crane=g.sites.find(s=>s.kind==='crane')
 Object.assign(a,{x:crane.x,y:crane.y});step(g,30)
 assert.equal(crane.owner,0);assert.equal(g.score[0],0)
 Object.assign(c,{x:crane.x+2,y:crane.y})
 assert.ok(!order(g,r,{action:'lift',site:crane.id,unit:c.id}).reason)
 const confirm={action:'confirm',site:crane.id,request:g.pings[0].id}
 assert.ok(order(g,q,confirm).reason);assert.ok(!c.lift)
 assert.ok(!order(g,p,confirm).reason);assert.ok(c.lift)
 step(g,60);assert.equal(c.owner,2);assert.ok(dist(c,crane.landing)<1)
 assert.ok(order(g,p,{action:'attack',ids:[a.id],target:c.id}).reason)
 g.units=[b,c]
 const home=g.homes[0]
 Object.assign(b,{x:home.x,y:home.y,ready:9999});step(g,50)
 assert.ok(home.cap)
 Object.assign(c,{x:home.x+2,y:home.y,ready:9999});tick(g)
 assert.equal(home.cap,0)
})
test('Stahlhafen · eliminations, shared ranks, DNF and timed team tiebreakers',()=>{
 const ffa=players.map((p,team)=>({...p,team}))
 const g=match(ffa)
 g.homes[1].hp=0;tick(g);assert.ok(!g.done)
 assert.ok(!g.units.some(u=>u.owner===1))
 assert.ok(order(g,g.players[1],{action:'ping',x:0,y:0}).reason)
 g.homes[2].hp=g.homes[3].hp=0;tick(g)
 assert.deepEqual(result(g).places,[['player0'],['player2','player3'],[],['player1']])
 const h=match(players)
 h.homes[0].hp=0;tick(h);assert.ok(!h.done)
 h.homes[1].hp=h.homes[3].hp=0;tick(h)
 assert.deepEqual(result(h).places,[['player0','player2'],['player1','player3']])
 const w=match(players);w.players[1].dnf=w.players[3].dnf=true;tick(w)
 assert.equal(w.winner,0);assert.deepEqual(result(w).dnfIds,['player1','player3'])
 const d=match(players);d.homes[2].hp=0;d.tick=d.max-1;tick(d)
 assert.equal(d.winner,1);assert.equal(d.reason,'HQ-Zustand')
 const e=match(ffa);e.homes[0].hp=e.homes[1].hp=0;tick(e)
 e.homes[2].hp=e.homes[3].hp=0;tick(e)
 assert.deepEqual(result(e).places,[['player2','player3'],[],['player0','player1']])
})
for(const teams of [false,true])for(const count of [3,6,12])test('Stahlhafen · '+count+(teams?' teams':' ffa')+' connected LAN seats, individual orders and shared ending',async t=>{
 const game='chaosconquer'
 const {join,until}=await partyClients(t,{exe:process.env.CC_EXE})
 const people=[],peers=[]
 for(let i=0;i<count;i++)people.push(await join('Pilot'+i,i))
 people[0].party.send({type:'open',game})
 await until(()=>people[0].party.state.active[game])
 for(const p of people){
  const c=p.connect(game);peers.push(c)
  await until(()=>c.state)
 }
 if(teams){
  peers[0].send({type:'mode',round:0,value:'teams'})
  await until(()=>peers.every(c=>c.state.state.mode==='teams'))
 }
 const parties=teams?(count===6?3:2):count
 if(teams&&count===6){
  peers[0].send({type:'teams',round:0,value:parties})
  await until(()=>peers.every(c=>c.state.state.teams===parties))
 }
 await ready(game,people,until)
 peers[0].send({type:'start',round:0})
 await until(()=>peers.every(c=>c.state.state.tick>0))
 const g=peers[0].state.state
 assert.equal(g.players.length,count)
 assert.equal(g.sites.length,4*count+1)
 assert.equal(g.players.filter(p=>!p.team).length,Math.ceil(count/parties))
 if(count>=6){
  for(const c of peers){
   const u=c.state.state.units.find(u=>c.state.state.players[u.owner].id===c.welcome.id)
   c.send({type:'action',round:1,seq:1,action:'move',ids:[u.id],x:u.x,y:u.team?127:-127})
  }
  await until(()=>peers.every(c=>c.ack))
  for(const c of peers)assert.equal(c.ack.accepted.length,1)
 }
 peers[0].send({type:'action',round:1,seq:2,action:'ping',label:'Hilfe',x:10,y:15})
 await until(()=>peers.every((c,i)=>i%parties!==0||c.state.state.pings.length===1))
 for(const [i,c] of peers.entries())if(i%parties)assert.equal(c.state.state.pings.length,0)
 for(let i=1;i<count;i++)if(i%parties)people[i].party.send({type:'leave',game})
 const winners=peers.filter((_,i)=>!(i%parties))
 await until(()=>winners.every(c=>c.state.state.phase==='finished'))
 assert.ok(winners.every(c=>c.state.state.winner===0&&c.state.state.report.elapsed<0))
})
