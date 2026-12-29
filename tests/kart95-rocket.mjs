import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {drive,tracks,GAS,FIRE,DRIFT,LEFT} from '../app/public/kart95/track.js'
import assert from 'node:assert/strict'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const control=process.argv.includes('--control')
const unsafe=t=>t>=128||t>=32&&t<64
assert.equal(tracks.filter(t=>!t.arena).length,40)
const packs={classic:0,horizons:0}
let failures=0,total=0,max=0,stalls=0,held=0
for(const [track,art] of tracks.entries())if(!art.arena)for(const mirror of [false,true]){
  const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track,mode:'race',enabled:1<<12,cc:control?3:1,laps:3,mirror})
  const {road}=r,probe=mirror?.4:-.4
  let bad=0
  for(let s=control?.73:0;s<road.length;s+=control?3.13:2.45){
    const p={...r.players[0],...road.at(s-2.45),s:s-2.45,rocket:2,shield:62}
    let ticks=0
    while(p.rocket&&ticks++<100)drive(p,GAS|LEFT|DRIFT,road,r.settings.cc)
    max=Math.max(max,ticks)
    if(p.hopping)held++
    if(Math.hypot(p.dx,p.dy)<100)stalls++
    let failed=p.rocket||!p.shield
    for(let i=0;i<5;i++){
      if(i)drive(p,GAS,road,r.settings.cc)
      if(p.rescue||p.water||p.impact||unsafe(road.surface(p.x,p.y+probe)))failed=true
    }
    if(failed)bad++
    packs[art.key.split("/")[0]]++
    total++
  }
  if(bad&&!mirror)console.log(track,art.name,bad)
  failures+=bad
}
console.log({packs,total,failures,stalls,held,max})
assert.equal(failures+stalls+held,0)

let crossings=0
for(const [track,art] of tracks.entries())if(!art.arena)for(const mirror of [false,true]){
  const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track,mode:'race',enabled:1<<12,cc:control?3:1,laps:3,mirror})
  const p=r.players[0],s=r.road.length-(control?500:210)
  Object.assign(p,r.road.at(s),{s,linePass:0,gate:4,side:0})
  r.tick=500
  equip(p,13)
  const input=new Map([[0,{keys:FIRE|GAS|DRIFT|LEFT}]])
  const zones=new Set()
  let prev=p.s
  for(let i=0;i<350;i++){
    step(r,input)
    if(!p.rocket)break
    assert.equal(p.item,0)
    zones.add(p.zone)
    assert.ok(Math.abs(p.s-prev-2.45)<1e-8,art.name)
    prev=p.s
  }
  const label=art.name+' mirror '+mirror
  assert.ok(!p.rocket&&!p.rescue&&!p.water&&!p.hopping,label)
  // A new draw is legal on the first manual step, only on an actual panel.
  assert.equal(p.item,r.pickups.some(o=>o.box&&o.wait&&Math.hypot(p.x-o.x,p.y-o.y)<5)?13:0,label)
  assert.ok(zones.size>=3,label)
  assert.equal(p.lap,1,label)
  assert.equal(p.linePass,1,label)
  assert.equal(p.splits.length,1,label)
  assert.ok(p.gate>=5,label)
  crossings++
}
assert.equal(crossings,80)
console.log({crossings})

let passes=0
for(const track of [2,3,15,33,38,43])for(const mirror of [false,true])for(const offset of [15,22]){
  const seats=Array.from({length:12},(_,id)=>({id,driver:id,profile:id%4,online:true}))
  const r=makeRace(seats,{track,mode:'race',enabled:1<<12,cc:control?3:1,laps:1,mirror})
  const [p,q]=r.players
  r.tick=500
  const gap=r.road.length-(control?120:200)
  for(const [i,k] of r.players.entries()){
    const s=gap+(i===1?offset:-10*i)
    Object.assign(k,r.road.at(s),{s,linePass:0,gate:4,side:0})
  }
  equip(p,13)
  const input=new Map([[0,{keys:FIRE|GAS}]])
  // An embedded kart rebounds and is protected before the flyby.
  const wall=r.road.surface(q.x,q.y+(mirror?.4:-.4))>=128
  for(let i=0;i<100&&!p.finish;i++){
    step(r,input)
    if(wall&&i===5)assert.ok(q.shield&&q.air&&q.impact)
  }
  assert.ok(p.finish&&p.rocket&&p.rank===1,tracks[track].name)
  assert.equal(p.hits,wall?0:1,tracks[track].name)
  assert.ok(!q.finish&&q.rank>1)
  const stamp=p.finish
  for(let i=0;i<35;i++)step(r,input)
  assert.equal(p.finish,stamp)
  assert.equal(p.hits,wall?0:1,tracks[track].name)
  assert.equal(p.splits.length,1)
  passes++
}
console.log({passes})


