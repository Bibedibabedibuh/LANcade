import {HZ,END,course,runner,ranked,shape,touches,fly,missions,random,trailAt} from '../../public/jetpackjumble/rules.js'
import {steer} from './bots.mjs'

export function race(roster,seed){
  return {seed,players:roster.map(runner),...course(seed),tick:-3*HZ,done:false,
    brains:roster.map((_,i)=>({rnd:random(seed^Math.imul(i+1,9019)),at:0}))}
}
function eject(p,t){
  p.ride=0;p.charge=0;p.invert=false;p.guard=t+90;p.boom=t
  p.vy=Math.min(10,Math.max(-8,p.vy))
}
export function collide(p,t){
  if(p.guard>t)return
  if(p.ride){eject(p,t);p.broken++;return}
  p.guard=t+90
  if(p.shield){p.shield=false;p.boom=t;return}
  p.hit=t;p.hits++;p.boost=p.wind=p.queued=0
  p.startX=p.x;p.startT=t
}
export function collect(p,a,t){
  if(a.kind!=='coin'){p.extra=a.kind;p.extraAt=t}
  if(a.kind==='car'){
    p.ride=a.ride;p.until=t+900;p.guard=t+75;p.rides++;p.invert=false;p.charge=0
  }else if(a.kind==='magnet')p.magnet=t+420
  else if(a.kind==='shield')p.shield=true
  else{
    const old=Math.floor(p.coins/10)
    const count=a.kind==='bag'?5:1
    p.streak=(t-p.coinAt<=22?p.streak:0)+count
    p.coinAt=t
    p.coins+=count
    if(Math.floor(p.coins/10)>old)p.queued++
  }
}
function solo(g,p,t){
  if(p.ride&&p.until<=t)eject(p,t)
  const near=g.hazards
  let vent=0
  while(near[p.passed]?.x<p.x-9){
    const a=near[p.passed++]
    if(p.brush===a.x&&p.lastHit!==a.x&&p.guard<=t)p.nearAt=t
    if((a.kind==='rocket'||a.kind==='salvo')&&p.lastHit!==a.x)p.dodges++
  }
  for(let i=p.passed;near[i]?.x<p.x+10;i++){
    const a=near[i]
    if(a.kind==='vent'&&Math.abs(a.x-p.x)<6)vent=a.high?14:-14
  }
  const prev=p.x
  fly(p,t,vent)
  if(!p.y&&!p.ride)p.ground+=p.x-prev
  // Each player's cursor consumes a pickup exactly once, including a miss.
  while(g.items[p.next]?.x<=p.x){
    const a=g.items[p.next++]
    const radius=a.kind==='coin'?(p.magnet>t?5.5:2):3
    if(Math.abs(p.y-a.y)<=radius)collect(p,a,t)
  }
  if(p.guard<=t)for(let i=p.passed;near[i]?.x<p.x+9;i++){
    const a=near[i]
    if(a.kind==='vent')continue
    const s=shape(a,t)
    if(!s.live)continue
    const rocket=a.kind==='rocket'||a.kind==='salvo'
    const position=rocket?{x:p.x+(p.x-a.x)*.4,y:p.y}:p
    const hit=a.kind==='press'?Math.abs(p.x-a.x)<3&&(a.high?p.y<s.y2+1:p.y>s.y1-1):
      touches(position,s,rocket?1.65:1.75)
    if(hit){p.lastHit=a.x;collide(p,t);break}
    if(a.kind!=='press'&&touches(position,s,2.85))p.brush=a.x
  }
  if(p.queued&&p.wind<=t&&p.boost<=t&&t-p.hit>=60){
    p.queued--;p.boosts++;p.boost=t+121
  }
  p.best=Math.max(p.best,Math.floor(p.x-p.startX))
  p.safe=Math.max(p.safe,t-p.startT)
}
export function draft(players,p,t){
  if(p.guard>t||p.cool>t||p.wind>t||p.boost>t){p.chain=0;p.source=-1;return}
  let source=-1,dist=Infinity
  for(const other of players){
    if(other.dnf||other===p||other.x-p.x<1||other.slot===p.last&&p.lock>t)continue
    const y=trailAt(other,p.x)
    if(y==null||Math.abs(y-p.y)>1.2)continue
    if(other.slot===p.source){source=p.source;break}
    if(other.x-p.x<dist){dist=other.x-p.x;source=other.slot}
  }
  p.chain=source<0?0:source===p.source?p.chain+1:1
  p.source=source
  if(p.chain>=18){
    p.wind=t+61;p.cool=t+300;p.lock=t+480;p.last=source;p.chain=0;p.drafts++
  }
}
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<=0)return
  const live=g.players.filter(p=>!p.dnf)
  for(const p of live)if(p.bot!=null)steer(g,p,g.brains[p.slot])
  for(const p of live){
    solo(g,p,t)
    if(p.boost>t||p.wind>t||p.guard>t)p.trail.length=0
    else if(t%3===0){
      p.trail.push(Math.round(p.x*10)/10,Math.round(p.y*10)/10)
      if(p.trail.length>38)p.trail.splice(0,2)
    }
  }
  // All riders sample the same completed step. A wake is never consumed.
  for(const p of live){
    draft(live,p,t)
    g.jobs.forEach((job,i)=>{
      const [,key,value]=missions[job]
      if(!(p.stamp&(1<<i))&&p[key]>=value){p.stamp|=1<<i;p.jobAt=t;p.job=job}
    })
  }
  g.done=t>=END||!live.length
}
export function result(players){
  const places=[],participants=[],dnfIds=[]
  for(const p of ranked(players)){
    if(p.bot==null){
      participants.push(p.id)
      if(p.dnf)dnfIds.push(p.id)
    }
    if(p.rank)(places[p.rank-1]??=[]).push(p.id)
  }
  return {places,participants,dnfIds}
}
