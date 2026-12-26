import {distance} from '../../public/thronewars/kingdoms.js'
import {potion,purchaseSlot} from '../../public/thronewars/gear.js'
import {navigation} from './hero-roads.mjs'

const first=1200,interval=900,warning=100,lifetime=600,radius=42

// Rotate around the map independently of terrain generation and previous pickups.
function location(w,index,random){
  const {W,H}=w.map
  w.navigation??=navigation(w.map,w.land)
  const gates=w.forts.filter(f=>f.hp).map(f=>f.gate)
  const phase=w.treasure.angle+index*2.39996323
  for(let i=0;i<120;i++){
    const angle=phase+(random()-.5)*(i<16?1.1:2*Math.PI)
    const r=.12+random()*.19
    const point={x:Math.round(W*(.5+r*Math.cos(angle))),y:Math.round(H*(.5+r*Math.sin(angle)))}
    if(w.forts.some(f=>distance(f,point)<420)||!w.navigation.open(point))continue
    if(i<96&&!w.navigation.clearing(point))continue
    // A blocked goal normally snaps to the nearest reachable tile. Require
    // the actual chest to be accessible to every surviving castle instead.
    if(gates.every(g=>distance(w.navigation.path(g,point).at(-1),point)<1))return point
  }
  // Fall back to the reachable point nearest the hub on fragmented terrain.
  const point=w.navigation.path(gates[0],w.map.end).at(-1)
  if(w.navigation.open(point)&&w.forts.every(f=>distance(f,point)>=420)&&
      gates.every(g=>distance(w.navigation.path(g,point).at(-1),point)<1))return point
}

export function treasures(seed){
  let x=seed^0xad12e54b
  const random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
  return {angle:random()*2*Math.PI,random,point:null}
}

export function announceTreasure(w){
  const at=w.tick+warning
  if(at<first||at>=w.end||(at-first)%interval)return
  const t=w.treasure
  const roll=t.random()
  t.reward=roll<.6?25:roll<.9?'potion':50
  const point=location(w,(at-first)/interval,t.random)
  if(point)t.point={x:point.x,y:point.y,at,expires:at+lifetime}
}

export function collectTreasure(w){
  const t=w.treasure,point=t.point
  if(!point||w.tick<point.at)return
  if(w.tick>=point.expires){t.point=null;return}
  let winner,best=radius,ties=0
  for(const u of w.units){
    if(u.kind!==5||!u.hp||!w.byId.get(u.home).hp)continue
    const d=distance(u,point)
    if(d>best)continue
    if(d<best)ties=0
    if(++ties===1||t.random()<1/ties)winner=u
    best=d
  }
  if(!winner)return
  t.point=null
  const p=w.players[winner.owner]
  const bag=p.hero.inventory
  let reward=t.reward
  if(reward==='potion'){
    const slot=purchaseSlot(bag,potion)
    if(slot<0||bag.includes(potion))reward=25
    else bag[slot]=potion
  }
  if(typeof reward==='number')p.gold+=reward
  winner.symbol=reward==='potion'?'+ Trank':'+'+reward+' Gold'
  winner.showUntil=w.tick+18
  p.treasure={tick:w.tick,reward}
}
