import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip,interact} from '../app/games/kart95/items.mjs'
import {drive,tracks,driverClass,GAS,FIRE} from '../app/public/kart95/track.js'
import assert from 'node:assert/strict'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const control=process.argv.includes('--control')
const groups={}
const failure=[]
for(const [track,art] of tracks.entries())for(const mirror of [false,true]){
  const label=art.key.split('/')[0]+(art.arena?' arena':' race')
  const stats=groups[label]??={cases:0,jumps:0,max:0,late:0,unsafe:0}
  const roster=[0,1].map(id=>({id,online:true,driver:id,profile:id}))
  const settings={mode:art.arena?'arena':'race',track,cc:control?2:1,mirror,laps:3,enabled:1<<12}
  const r=makeRace(roster,settings),road=r.road
  r.tick=500
  for(let driver=0;driver<8;driver++)for(const sign of [-1,1]){
    const p={...r.players[sign===1?0:1],driver,profile:driverClass[driver]}
    if(!art.arena||control){
      const s=road.length*(control?.083+.113*driver:.047+.117*driver)
      let side=sign*(control?17:12)
      for(;Math.abs(side)>0;side-=sign){
        const {x,y}=road.at(s,side),tile=road.surface(x,y+(mirror?.4:-.4))
        if(tile<128&&(tile<32||tile>=64))break
      }
      Object.assign(p,road.at(s,side),{s,side})
    }
    const distance=()=>{const a=road.at(p.s);return Math.hypot(p.x-a.x,p.y-a.y)}
    equip(p,13)
    interact(r,p,FIRE,false)
    let jump=0,joined=false
    for(let i=0;i<350&&p.rocket;i++){
      const {x,y}=p
      drive(p,GAS,road,settings.cc)
      if(!p.rocket)break
      jump=Math.max(jump,Math.hypot(x-p.x,y-p.y))
      if(i<90&&distance()<.001)joined=true
    }
    stats.cases++
    if(jump>2.45001)stats.jumps++
    stats.max=Math.max(stats.max,jump)
    if(!joined||p.rocket)stats.late++
    for(let i=0;i<5;i++){
      const tile=road.surface(p.x,p.y+(mirror?.4:-.4))
      if(p.impact||p.water||p.rescue||tile>=128||tile>=32&&tile<64){
        stats.unsafe++
        failure.push({track,mirror,driver,sign,i,tile})
        break
      }
      drive(p,GAS,road,settings.cc)
    }
  }
}
console.log(groups,failure.slice(0,4))
for(const row of Object.values(groups))assert.equal(row.jumps+row.late+row.unsafe,0)

// Cross the stripe during the lateral approach. The kart starts on its
// last lap and must not earn a split before its physical crossing.
let finishes=0,battles=0
for(const [track,art] of tracks.entries())for(const mirror of [false,true]){
  const seats=[0,1].map(id=>({id,online:true,driver:id+4,profile:driverClass[id+4]}))
  const r=makeRace(seats,{mode:art.arena?'arena':'race',track,cc:control?2:1,mirror,laps:1,enabled:1<<12})
  r.tick=500
  for(const kart of r.players){kart.dx=0;kart.dy=0}
  const p=r.players[0]
  if(!art.arena){
    const s=r.road.length-4
    const [left,y,width]=art.finish
    const x=(left+width*(control?.7:.3)-512)*.4
    Object.assign(p,{s,x,y:((y-512)*.4+4)*(mirror?-1:1),gate:4,linePass:0})
  }
  equip(p,13)
  const input=new Map([[0,{keys:FIRE|GAS}]])
  for(let i=0;i<350;i++){
    const {x,y}=p
    step(r,input)
    if(!p.rocket)break
    assert.ok(Math.hypot(p.x-x,p.y-y)<=2.45001,art.name)
    if(!art.arena){
      const past=p.y*(mirror?-1:1)<(art.finish[1]-512)*.4-.0008
      assert.equal(p.finish!=null,past,art.name)
      if(past)break
    }
  }
  if(art.arena){
    assert.ok(!p.rocket&&!p.finish&&!p.lap&&!p.splits.length&&!p.rescue&&!p.water)
    battles++
  }else{
    assert.ok(p.finish&&p.rocket&&p.splits.length===1&&p.lap===1,art.name)
    finishes++
  }
}
assert.equal(finishes,80)
assert.equal(battles,16)
console.log({finishes,battles})


