import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip} from '../app/games/kart95/items.mjs'
import {course,GAS,FIRE,DRIFT,driverClass} from '../app/public/kart95/track.js'
import {raceTimeline} from '../app/public/kart95/prediction.js'
import assert from 'node:assert/strict'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const wire=s=>JSON.parse(JSON.stringify(s,(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*10000)/10000:v))
const control=process.argv.includes('--control')
export const replays=[]
let total=0,bad=0,max=0,active=0,remote=0
for(const track of control?[1,8,19,23,26,33,42,45]:[0,2,13,20,24,38,43,47])for(const mirror of [false,true]){
  const mode=track%24>=20?'arena':'race'
  const settings={mode,track,cc:control?2:1,mirror,laps:3,enabled:1<<12}
  const seats=[0,1].map(id=>({id,driver:id,profile:driverClass[id],online:true}))
  const r=makeRace(seats,settings),road=course(track,mirror,mode),p=r.players[0]
  r.tick=500
  const keys=GAS|DRIFT|FIRE,inputs=new Map([[0,{keys}]])
  if(mode==='race'){
    const s=control?135:45,side=control?-11:9
    Object.assign(p,r.road.at(s,side),{s,side,gate:1,linePass:0})
  }
  equip(p,13)
  const frames=[]
  const record=()=>frames.push({phase:'running',round:1,tick:r.tick,settings,players:[structuredClone(p)]})
  record()
  do {step(r,inputs);record()}while(p.rocket&&frames.length<360)
  assert.ok(!p.rocket&&frames.length>=291)
  const end=frames.length-1
  for(let i=0;i<6;i++){step(r,inputs);record()}
  for(const first of [1,end-15]){
    const slice=frames.slice(first,first+22)
    replays.push({keys,settings,packets:[0,3,6,9,15].map(i=>wire(slice[i])),
      positions:slice.map(({players:[p]})=>[p.x,p.y,p.rocket])})
  }
  for(let i=1;i<end;i+=3){
    const timeline=raceTimeline(),packet=wire(frames[i])
    timeline.accept(packet,0)
    for(let j=1;j<=6;j++){
      const actual=frames[i+j].players[0]
      const predicted=timeline.sample(j*1000/60,road,0,keys).players[0]
      const error=Math.hypot(predicted.x-actual.x,predicted.y-actual.y)
      max=Math.max(max,error)
      total++
      if(error>.001)bad++
      if(predicted.rocket!==actual.rocket)active++
    }
  }
  // Other players are rendered three steps behind, including at the
  // change between a kart and the rocket sprite.
  for(const pivot of [1,end])for(const delta of [0,1,2]){
    const i=pivot+delta,j=Math.max(0,i-3),timeline=raceTimeline()
    timeline.accept(wire(frames[j]),0)
    timeline.accept(wire(frames[i]),(i-j)*1000/60)
    for(let k=0;k<=3;k++){
      const actual=frames[Math.max(j,i-3+k)].players[0]
      const seen=timeline.sample((i-j+k)*1000/60,road,null,0).players[0]
      if(!!seen.rocket!==!!actual.rocket)remote++
    }
  }
}
console.log({total,bad,max,active,remote})
assert.equal(bad+active+remote,0)

