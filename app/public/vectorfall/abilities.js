import {OVERDRIVE,WARP,WARP_RANGE,driving,travel,fall,padPhase,impactLoad,BLOCK,costs,courseTime,flight,move,height,step,crossed} from './rules.js'

export const hasAbilities=(mode,sudden)=>!sudden&&(mode==='solo'||mode==='standard')
export const scanTicks=240,warningTime=96,pulseLimit=20

const solo=[0,1,OVERDRIVE,WARP],standard=[...solo,2,3,4]
export const powerOrder=mode=>mode==='solo'?solo:standard

// Stay on this deck. Never cross a route decision, sector award or seam.
// A warp can clear a hazard, but cannot collect its cell or earn a clean pass.
function warpPlan(g,p){
  const {t,r}=g
  if(p.air||p.low||p.x!==p.to||p.lift>=t||p.queue>=t)return {reason:'level'}
  if(padPhase(p,t)<1||impactLoad(p,t))return {reason:'recover'}
  const {time,d,v}=flight(p,t,r),b=g.track(Math.floor(time/BLOCK))
  if(b.fork||time-b.base>=680)return {reason:'section'}
  // Whole course ticks preserve the ordinary integral crossing clock.
  const limit=Math.min(Math.floor(WARP_RANGE*216/v+1e-8),b.base+679-time)
  for(let shift=limit;shift>0;shift--){
    const dest=time+shift,distance=travel(dest,r).d-d
    if(distance>WARP_RANGE+1e-8)continue
    if(distance<24-1e-8)break
    const next=b.gates.find(h=>h.tick>dest)
    if(next&&next.tick-dest<(fall(next.k)?38:32))continue
    const last=b.gates[next?next.j-1:b.gates.length-1]
    const skipped=last&&last.tick>time
    if(skipped&&d+distance<(last.end??last.d)+12)continue
    const lane=next?.closed.includes(p.x)?next.target:p.x
    return {reason:'ready',shift,distance:Math.min(WARP_RANGE,distance),lane,skipped:!!skipped}
  }
  return {reason:'landing'}
}

// One read-only decision for both the server command and the HUD. The
// preview uses the last confirmed snapshot, never the predicted local ship.
export function planAbility(g,p){
  const a=p.ability
  if(!hasAbilities(g.r.mode,g.sudden)||!powerOrder(g.r.mode).includes(a))return {reason:'mode'}
  if(a===OVERDRIVE||a===WARP){
    if(driving(p,g.t))return {reason:'driving'}
    if(p.threat?.a===4)return {reason:'incoming'}
    if(p.energy<costs[a])return {reason:'energy'}
    if(a===WARP)return warpPlan(g,p)
    if(p.air||padPhase(p,g.t)<1||impactLoad(p,g.t))return {reason:'recover'}
    return {reason:'ready'}
  }
  if(a===0&&p.shield)return {reason:'shield'}
  if(a===1&&p.scan>g.t)return {reason:'scanning'}
  if(g.duel&&(a===0||a>2||a===2&&!p.threat))return {reason:'duel'}
  if(a===2&&!p.threat)return {reason:'idle'}
  if(a>2&&g.t<g.r.protect*60)return {reason:'protected'}
  if(p.energy<costs[a])return {reason:'energy'}
  if(a<3)return {reason:'ready'}
  const local=courseTime(p,g.t),b=g.track(Math.floor(local/BLOCK))
  if(g.t>=21480)return {reason:'ending'}
  if(b.fork||b.event>=0||local-b.base<25||local-b.base>555)return {reason:'section'}
  const at=g.t+warningTime
  const order=q=>(q.slot-g.cursor+12)%12
  const q=g.players.filter(q=>q!==p&&q.exit==null&&!q.threat&&q.safe<=g.t&&
    (a===3?q.energy>0:!driving(q,g.t)&&!q.air&&q.to===q.x&&q.queue<g.t))
    .sort((x,y)=>y.energy-x.energy||order(x)-order(y))[0]
  if(!q)return {reason:'target'}
  if(a===4){
    const ahead=courseTime(q,g.t),road=g.track(Math.floor(ahead/BLOCK))
    if(road.event>=0||road.fork||ahead-road.base>555||ahead-road.base<25||
      road.gates.some(h=>Math.abs(h.tick-courseTime(q,at))<(h.tick>courseTime(q,at)?65:52)))return {reason:'unsafe'}
    // A drone may only launch when the target can safely change lanes.
    const probe={...q},cmd=q.x>0?'left':'right'
    for(let t=g.t+1;t<=at;t++){
      const gate=road.gates.find(h=>h.tick===courseTime(probe,t))
      if(t===at-30)move(probe,cmd,road.n,t)
      const x=probe.x,y=height(probe)
      step(probe,t,road.n,flight(probe,t,g.r).v,road)
      if(gate&&crossed(gate,probe,x,y).collision)return {reason:'unsafe'}
    }
    if(Math.abs(probe.x-q.to)<.68)return {reason:'unsafe'}
  }
  return {reason:'ready',target:q,at}
}
