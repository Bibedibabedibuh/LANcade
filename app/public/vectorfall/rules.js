// Simulation time uses 60 Hz ticks. World distances are metres.
export const HZ=60, BLOCK=720, VERSION=3
export const sectors=['Metroplex','Foundry','Meltdown','Polar Rift','Tidal Lock','Solar Spine','Orbital Relay','Canopy Run']
// Compatible industrial kits for gate hardware, shaft geometry and impact sounds.
const kits=[0,1,2,0,0,1,2,0]
export const sectorKit=id=>kits[id]
export const ships=['Nadir','Talon','Kite','Wasp','Quill','Anvil','Manta','Flux','Finch','Rook','Kestrel','Drift']
export const costs=[70,35,40,50,60,40,60]
export const OVERDRIVE=5,WARP=6,DRIVE_TICKS=4*HZ,WARP_RANGE=60
export const driving=(p,t)=>p.overAt!=null&&t>=p.overAt&&t<p.overAt+DRIVE_TICKS
const extra=(p,t)=>p.overAt==null?0:.25*clamp(t-p.overAt,0,DRIVE_TICKS)
// Pads and impacts run on the accelerated clock too, so both settle
// before the following gate even at maximum speed.
const elapsed=(p,t,start)=>t-start+extra(p,t)-extra(p,start)
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const mix=(seed,i)=>{
  let x=seed^Math.imul(i+1,0x9e3779b1)
  x=Math.imul(x^x>>>16,0x7feb352d)
  x=Math.imul(x^x>>>15,0x846ca68b)
  return (x^x>>>16)>>>0
}
const speeds=[180,240,320,400,480,560,640,720],times=[0,15,45,90,150,210,270,330]
export function travel(t,r){
  const sec=Math.max(t/60,0),factor=r.tempo/100*(r.mode==='hard'?1.2:1)
  let d=0,v=0
  for(let i=0;i<times.length&&sec>=times[i];i++){
    const span=Math.min(sec,times[i+1]??Infinity)-times[i]
    const from=v||Math.min(720,speeds[i]*factor),to=Math.min(720,speeds[i]*factor)
    const ramp=Math.min(4,span)
    v=from+(to-from)*ramp/4
    d+=((from+v)*ramp*.5+to*(span-ramp))/3.6
  }
  return {d,v}
}
// The race clock controls survival, inputs and cooldowns. Only the course
// clock changes on a pad or impact. Both curves settle on a whole tick
// before the next gate, including at the shortest 50-tick spacing.
export const smooth=u=>u*u*(3-2*u)
export const PAD=42
export const FALL_TICKS=36
export const fallProgress=(p,t)=>p.exit!=null&&fall(p.cause)?clamp((t-p.exit)/FALL_TICKS,0,1):0
export const indicatedSpeed=(p,t,v)=>p.exit==null?v:fall(p.cause)?v*(1-fallProgress(p,t)):0
export const padPhase=(p,t)=>p.pad?clamp(elapsed(p,t,p.padAt)/PAD,0,1):1
// Immediate loss of half the speed followed by a quadratic recovery.
// The integral over 42 ticks is seven ticks. Return that distance debt
// gradually so contact never teleports the pilot back across the gate.
export const IMPACT_LOSS=7
export const impactLoad=(p,t)=>p.crash&&t>=p.crash.at?Math.max(0,1-elapsed(p,t,p.crash.at)/PAD)**2:0
export function courseTime(p,t){
  const remaining=p.crash?clamp(1-elapsed(p,t,p.crash.at)/PAD,0,1):0
  return t+extra(p,t)+(p.shift||0)-(p.pad||0)*6*(1-smooth(padPhase(p,t)))+IMPACT_LOSS*remaining**3
}
export function flight(p,t,r){
  const u=padPhase(p,t),time=courseTime(p,t),{v,d}=travel(time,r)
  return {time,d,v:v*(driving(p,t)?1.25:1)*(1+(p.pad||0)*36*u*(1-u)/PAD-3*IMPACT_LOSS*impactLoad(p,t)/PAD)}
}
// Invert the course clock for real-time steering, warnings and jump timing.
// Nearby contacts during pad recovery require a bounded monotonic search.
export function untilGate(p,t,tick){
  const gap=tick-t-(p.shift||0)-extra(p,t)
  const left=driving(p,t)?p.overAt+DRIVE_TICKS-t:0
  const eta=gap-Math.min(left,Math.max(0,gap)*.8)*.25
  if(eta>=PAD||padPhase(p,t)===1&&!impactLoad(p,t))return eta
  let lo=0,hi=PAD
  for(let i=0;i<10;i++){
    const mid=(lo+hi)/2
    if(courseTime(p,t+mid)<tick)lo=mid
    else hi=mid
  }
  return hi
}
export const padAt=(g,x)=>g.coast?0:Math.abs(x-g.target)<.5?1:-1
export function chasm(g){
  const half=8*Math.max(1,Math.floor((g.v||180)/180))
  const centre=Math.round(g.d/8)*8
  const max=(g.v||180)*.06
  return {start:centre-half+(g.d-centre+half>max?8:0),end:centre+half-(centre+half-g.d>max?8:0)}
}
export const lanes=n=>Array.from({length:n},(_,i)=>i-(n-1)/2)
export const limit=(x,n)=>clamp(x,-(n-1)/2,(n-1)/2)
export const snap=(x,n)=>limit(Math.round(x+(n-1)/2)-(n-1)/2,n)
export const JUMP=39,GLIDE=57
// Choose the duration once at takeoff, on the same course clock as the gates.
// In a tight sequence leave time for the next input and its six-tick buffer.
export function jumpDuration(p,t,block){
  if(!block)return JUMP
  const time=courseTime(p,t)
  const gate=block.gates.find(g=>g.tick>=time)
  if(!gate||!fall(gate.k)||untilGate(p,t,gate.tick)>40)return JUMP
  const after=block.gates[gate.j+1]
  return after?clamp(Math.floor(untilGate(p,t,after.tick))-23,JUMP,GLIDE):GLIDE
}
export const HOVER=.99,JUMP_HEIGHT=2.8
export const upperCell=g=>g.highCell||action(g.k)==='J'
export const cellHeight=g=>upperCell(g)?HOVER+JUMP_HEIGHT:action(g.k)==='C'?.74:1.62
export function height(p){
  if(!p.air)return 0
  const u=p.air/(p.jumpTicks||JUMP)
  // Match the parabola's position and slope, then settle with zero velocity.
  const tail=Math.max(0,(u-.76)/.24)
  return 4*JUMP_HEIGHT*(1-u)*(u-tail*tail)
}
export function jumpPitch(p){
  if(!p.air)return 0
  const u=p.air/(p.jumpTicks||JUMP)
  return .088*Math.cos(Math.PI*u)*smooth(Math.min(1,u*7,(1-u)*3.8))
}
// A fork is measured on the pilot's course clock, including pad and crash offsets.
export const FORK_LOCK=108,FORK_MERGE=690
export const routeSide=p=>p.branch||p.choice||(p.to>0?1:-1)
export function updateFork(p,b,time){
  const local=time-b.base
  if(!b.fork||local>=FORK_MERGE){
    p.branch=0;p.choice=0
    return
  }
  if(local<FORK_LOCK){
    if(!p.choice){
      p.choice=p.to>0?1:-1
      // Centre gently while the full road is clear. No old buffered lane change
      // may fire when control returns immediately after the decision line.
      p.queue=-1;p.n=b.n;p.from=p.x;p.to=0;p.sweep=0;p.merge=p.x!==0
    }
  }else if(!p.branch){
    p.branch=routeSide(p)
    p.choice=0
  }
}
export function move(p,cmd,n,t){
  if(p.choice&&(cmd==='left'||cmd==='right')){
    p.choice=cmd==='left'?-1:1
    return
  }
  if(cmd==='down'||cmd==='up')p.low=cmd==='down'
  if(cmd==='jump'&&!p.low&&(!p.air||p.air>=(p.jumpTicks||JUMP)-6))p.lift=t+6
  if(cmd==='left'||cmd==='right'){p.dir=cmd==='left'?-1:1;p.queue=t+6}
  if(p.queue>=t&&p.x===p.to){
    p.from=p.x;p.sweep=0;p.to=limit(p.to+p.dir,n);p.queue=-1
  }
  if(!p.air&&p.lift>=t&&!p.low){p.air=1;p.lift=-1;p.moves++}
}
export const laneDuration=(p,v)=>p.merge?28:
  (11-3*clamp((v-180)/540,0,1))*Math.max(.5,Math.abs(p.to-(p.from??p.x)))
export function step(p,t,n,v,block){
  // Negative ticks belong to the countdown. -1 denotes an empty input buffer.
  if(t<0)return
  if(p.n!==n){
    p.n=n;p.from=p.x;p.sweep=0;p.to=snap(p.to,n);p.merge=p.x!==p.to
  }
  // Manual steering always takes priority over an automatic merge.
  if(p.merge&&p.queue>=t){p.merge=false;p.from=p.x;p.sweep=0;p.to=limit(p.to+p.dir,n);p.queue=-1}
  if(p.air){
    if(p.air===1)p.jumpTicks=jumpDuration(p,t,block)
    const span=p.jumpTicks||JUMP
    p.air+=p.low?Math.ceil(3*span/JUMP):1
    if(p.air>=span){p.air=0;p.jumpTicks=0}
  }
  move(p,null,n,t)
  if(p.x!==p.to){
    const from=p.from??p.x
    const duration=laneDuration(p,v)
    p.sweep=(p.sweep||0)+1/duration
    if(p.sweep>=.99999){p.x=p.to;p.moves++;p.sweep=1;p.merge=false}
    else p.x=from+(p.to-from)*smooth(p.sweep)
  }
}
export function pilot(user,slot,r){
  return {...user,slot,n:3,x:0,to:0,low:false,air:0,queue:-1,lift:-1,seq:0,
    shield:r.mode==='hard'?0:1,energy:0,total:0,ability:0,scan:0,immune:0,safe:0,
    moves:0,clean:0,streak:0,perfect:0,hits:0,near:0,attacks:0,blocks:0,branch:0,
    lastSafe:0,exit:null,rank:0}
}
// Each phrase combines a distinct action rhythm with a lateral route.
// L lateral, J lift, C compression, T timed opening.
const phrases=['LLJCL','JCLJL','CLLJC','LTLJC','CJLLT','JTLCL','LCJTL','TLJLC','JCLTC','CTLJL']
const routes=['01210','21012','02120','20102','10121','12101','02012','20210']
export const patterns=phrases.flatMap(actions=>routes.map(path=>({actions,path})))
const kinds={L:[0,1,2,3,4,5],J:[6,7,8,9],C:[10,11,12],T:[13,14,15,16,17]}
export const action=k=>k<6?'L':k<10||k===16?'J':k<13||k===14?'C':'T'
export const fall=k=>k===7||k===9||k===16
export const lateral=k=>['T','L'].includes(action(k))
export const safeLane=(gate,x)=>!gate.closed.includes(x)
export function hit(g,x,y,low){
  if(lateral(g.k))return g.closed.some(a=>Math.abs(x-a)<.68)
  return action(g.k)==='J'?y<1.13:!low||y>.08
}
export function sector(seed,r,i){return ((r.sector<0?mix(seed,0)%sectors.length:r.sector)+Math.floor(i/4))%sectors.length}
// Use course time only. Approach animations meet the same marked line
// on the same tick, independent of the pilot, pads and rendering rate.
const mechanical=['collapse','rotor','cargo'],freight=['convoy','drone']
const crisis=['traffic','girder','collapse']
function encounter(sec,i,j,sector,events,pattern){
  if(sec<30)return
  if(sec<60)return j===2?'traffic':undefined
  if(sec<120)return j===1?freight[i%2]:j===3?'traffic':undefined
  if(sec>=240&&events&&j===0)return crisis[sectorKit(sector)]
  // Preserve ordinary jumps, chasms and low gates between the late
  // combinations. Rotate one slot per pattern so runs differ by seed.
  if(sec>=300&&j===5+pattern%3)return
  if(sec>=180&&j===2)return 'wave'
  if(sec>=180&&j===3)return 'traffic'
  if(j===1)return mechanical[i%3]
  if(j===4)return freight[i%2]
  if(sec>=300&&j>=5)return ['drone','rotor','convoy','wave','cargo','collapse'][(i+j+pattern)%6]
  if(sec>=360&&j===0)return 'traffic'
}
export function sideGate(g,branch){return branch>0&&g?.right?g.right:g}
// Identical timing and jumps, independent passable lanes. The outer ring
// alternates precision gates, the gallery retains a second escape lane.
function splitGate(g,last){
  const precision=g.j===0||last
  const alt={...g,cell:g.cell===2?5:10}
  if(lateral(g.k)){
    alt.pick=alt.target=g.target===0?(last?-1:1):-g.target
    alt.closed=lanes(g.n).filter(x=>x!==alt.target)
    g.closed=g.closed.slice(0,1)
    if(precision)g.coast=true
  }else alt.pick=alt.target=-g.target||0
  g.cell=alt.cell===5?2:5
  g.right=alt
}
function generate(seed,r,i,backup=false){
  const rand=j=>mix(seed^0x5168,i*137+j)
  const event=r.events&&i%3===2&&!backup?(Math.floor(i/3)+seed)%6:-1
  const fork=i%4===3&&event<0&&!backup
  const n=backup||i<2||fork?3:event===0?2:[3,3,4,5,2][rand(1)%5]
  const district=sector(seed,r,i)
  const pattern=backup?0:rand(2)%80,{path,actions}=patterns[pattern]
  const count=i===0?3:i<4?4:i<8?5:i<14?6:i<20?7:i<28?8:9
  const gates=[],base=i*BLOCK,all=lanes(n)
  for(let j=0;j<count;j++){
    const offset=i>0&&j>0&&j<count-1?((pattern%8+j*3)%8)-4:0
    // Keep both hazards and their approach markers on fully separated decks.
    const tick=base+(fork?Math.round(204+j*416/(count-1)):Math.round(171+j*480/(count-1))+offset)
    // Centre each obstacle on an eighth-metre marker inside this tick.
    const {d:end,v}=travel(tick,r),start=travel(tick-1,r).d
    const d=Math.floor(end*8)/8,phase=clamp((d-start)/(end-start),0,1)
    const learn=tick<=r.protect*60
    let a=i===0?'LJC'[j]:actions[j%5]
    if(event>=0)a=['JL','JC','LLJ','LJL','CCL','TJC'][event][j%[2,2,3,3,3,3][event]]
    const types=kinds[a]
    let k=types[rand(3+j)%types.length]
    if(learn||i===0)k={J:6,C:10,L:0,T:0}[a]
    if(event===2&&a==='L'&&!learn)k=5
    // Introduce a broken viaduct on the first lift after the tutorial.
    if(!learn&&i>0&&a==='J'&&!gates.some(g=>action(g.k)==='J')&&i%3===1)k=7
    if(event===0&&a==='J'&&!learn)k=16
    const sec=tick/HZ
    const precision=fork&&(j===0||j===count-1)
    const hazard=learn||backup||precision?undefined:encounter(sec,i,j,district,r.events,pattern)
    if(sec<30)k={J:6,C:10,L:0,T:0}[a]
    else if(sec<120&&[3,4,5,14,16].includes(k))k=lateral(k)?0:action(k)==='C'?10:6
    if(hazard)k={traffic:0,convoy:1,collapse:2,rotor:i%2?14:6,drone:4,cargo:3,wave:8,girder:10}[hazard]
    if(precision)k=0
    const ix=Math.round(Number(path[j%5])*(n-1)/2),target=all[ix]
    const other=all.filter(x=>x!==target)
    const closed=hazard==='traffic'&&sec>=180?other.slice(0,2):
      hazard==='convoy'?other.slice(-2):!lateral(k)?[]:[0,3,4].includes(k)?[other.includes(0)?0:other[rand(14+j)%other.length]]:
      k===1?other.slice(0,2):other
    const cell=event===3?10:[2,5,10][rand(24+j)%3]
    const gate={i,j,k,n,tick,d,v,phase,target,closed,learn,cell,pick:target,hazard}
    // A single cell per lane and crossing. A high cell replaces the low one.
    if(lateral(k)&&!hazard&&cell<10&&rand(93+j)%3===0){
      gate.highCell=true
      gate.cell=10
    }
    if(fork)splitGate(gate,j===count-1)
    gates.push(gate)
    if(fall(k)){
      Object.assign(gate,chasm(gate))
      if(gate.right)Object.assign(gate.right,chasm(gate))
    }
  }
  return {i,n,pattern,event,fork,gates,sector:district,base,backup}
}
// Simulate the worst lateral traverse from every legal entry lane. A gate
// always has a recovery window before the next gate, including at a seam.
export function crossed(h,p,x0,y0){
  const u=h.phase
  const x=x0+(p.x-x0)*u,y=y0+(height(p)-y0)*u
  return {x,y,collision:hit(h,x,y,p.low)}
}
export function validate(block,branch=-1){
  for(const gate of block.gates){
    const g=sideGate(gate,branch)
    if(!safeLane(g,g.target)||!safeLane(g,g.pick))return false
    const span=g.tick-(block.gates[g.j-1]?.tick??block.base)
    if(span<50)return false
    for(const start of lanes(g.n)){
      const p={x:start,to:start,n:g.n,queue:-1,lift:-1,moves:0,air:0,low:false}
      let x0,y0
      for(let t=g.tick-48;t<=g.tick;t++){
        if(p.x===p.to&&p.x!==g.target)move(p,p.x<g.target?'right':'left',g.n,t)
        if(t===g.tick-18)move(p,action(g.k)==='J'?'jump':action(g.k)==='C'?'down':null,g.n,t)
        if(t===g.tick){x0=p.x;y0=height(p)}
        step(p,t,g.n,g.v,block)
      }
      if(crossed(g,p,x0,y0).collision||p.x!==g.target)return false
    }
  }
  return !block.fork||branch>0||validate(block,1)
}
export function course(seed,r){
  const cache=new Map()
  return i=>{
    i=Math.max(0,i)
    if(!cache.has(i)){
      const b=generate(seed,r,i)
      cache.set(i,validate(b)?b:generate(seed,r,i,true))
      if(cache.size>7)cache.delete(cache.keys().next().value)
    }
    return cache.get(i)
  }
}

