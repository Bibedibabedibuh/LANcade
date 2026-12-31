import {aimRocket,missile,flight} from '../../public/jetpackjumble/director.js'
import {HZ,END,course,runner,ranked,contact,nearRadius,resetDrive,fireCooldown,rides,fly,eject,ventAt,activeEvent,random,radius,available,rearView,coinBoostTicks,arcLength,arcEnergy} from '../../public/jetpackjumble/rules.js'
import {steer} from './bots.mjs'
import {prepare,projectile,flash,special,closeCall,combo,energy,draft,milestones,launch} from './specials.mjs'

export function race(roster,seed,mode='party'){
  return {seed,players:roster.map(runner),...course(seed,mode),tick:-3*HZ,done:false,
    trips:roster.map(()=>({distance:0,best:Array(rides.length-1).fill(0)})),
    brains:roster.map((_,i)=>({rnd:random(seed^Math.imul(i+1,9019)),at:0}))}
}
export function collide(p,t){
  if(p.guard>t)return 'blocked'
  if(p.deflect){
    p.deflect=false;p.guard=t+85;flash(p,t,'ABGEWEHRT!')
    return 'blocked'
  }
  p.combo=0;p.nearChain=0
  if(p.ride||!p.shield)p.clean=0
  if(p.ride){eject(p,t);p.broken++;return 'vehicle'}
  p.guard=t+90
  if(p.shield){
    p.shield=false;p.boom=t
    p.shieldPop={at:t,x:p.x,y:p.y}
    return 'shield'
  }
  p.vy=p.y<5?9:p.y>18?-9:-p.vy*.45
  p.hit=t;p.hits++;p.boost=p.wind=p.queued=p.route=p.adrenaline=0
  p.immune=Math.max(p.immune,t+210)
  p.startX=p.x;p.startT=t
  return 'hit'
}
export function collect(p,a,t){
  if(a.kind!=='coin'){p.extra=a.kind;p.extraAt=t}
  if(a.kind==='car'){
    resetDrive(p)
    p.vy=Math.min(12,Math.max(-10,p.vy))
    p.ride=a.ride;p.until=t+900;p.guard=Math.max(p.guard,t+75);p.rides++
    p.rideHelpUntil=t+120
  }else if(a.kind==='magnet')p.magnet=t+420
  else if(a.kind==='shield')p.shield=true
  else{
    const old=Math.floor(p.coins/10)
    const count=a.kind==='bag'?5:a.value||1
    p.streak=(t-p.coinAt<=22?p.streak:0)+count
    p.coinAt=t
    p.coins+=count
    if(a.kind==='coin'){
      p.missed=0;combo(p,t,1)
      // One step per physical pickup, irrespective of Coin Rush or combo gifts.
      if(a.arc){
        p.arc=(a.arc===1||a.arc===p.arc+1)?a.arc:0
        if(p.arc===arcLength){
          p.arc=0;p.arcs++;p.arcAt=t
          energy(p,t,arcEnergy)
        }
      }
    }
    p.queued+=Math.floor(p.coins/10)-old
  }
}
function solo(g,p,t,event){
  if(p.ride&&p.until<=t)eject(p,t)
  const near=g.hazards
  while(near[p.passed]?.x<p.x-9){
    const a=near[p.passed++]
    if(p.brush===a.x&&p.lastHit!==a.x&&p.guard<=t)closeCall(p,a,t)
    else if(a.kind!=='vent')p.nearChain=0
    if(missile(a)&&flight(a,g.mode)!=='dud'&&p.lastHit!==a.x)p.dodges++
    if(p.aim?.x===a.x)delete p.aim
    if(p.scrape?.id===a.x&&p.lastHit===a.x)delete p.scrape
  }
  const prev=p.x
  fly(p,t,ventAt(p,near))
  // Count this vehicle's actual flight up to impact, excluding portal jumps.
  if(p.ride){
    const trip=g.trips[p.slot],i=p.ride-1
    trip.distance+=p.x-prev
    trip.best[i]=Math.max(trip.best[i],Math.round(trip.distance*100))
  }
  for(let i=p.passed;near[i]?.x<=p.x+48;i++){
    const a=near[i]
    if(missile(a))aimRocket(p,a,g.mode)
    if(p.ride===7&&a.kind==='bar'&&a.x>p.x&&a.x-p.x<14&&
       !(t-p.fireAt<fireCooldown)&&Math.abs(a.y-p.y)<6){
      p.fireAt=t;p.fireY=a.y;p.burned=a.x
    }
  }
  const shot=p.shot
  const outcome=projectile(p,t,collide)
  // Resolve at impact, before pickups or other collisions on this tick.
  if(outcome&&shot.source>=0&&p.online!==false){
    const source=g.players[shot.source]
    if(source&&source!==p&&!source.dnf&&source.online!==false)
      g.onRocket?.(source,p,shot.at,outcome)
  }
  if(!p.y&&!p.ride)p.ground+=p.x-prev
  // next is the collision cursor. Only confirmed pickups hide coins, even
  // after a skipped snapshot, a reconnect or a spectator changing focus.
  while(g.items[p.next]?.x<=p.x){
    const a=g.items[p.next++]
    if(a.x<p.x-1||!available(p,a,t)){
      if(a.arc)p.arc=0
      continue
    }
    const dy=Math.abs(p.y-a.y)
    if(a.kind==='coin'){
      if(dy<=radius(p,t)){
        p.picked.push([p.next-1,t])
        collect(p,event==='rush'?{...a,value:2}:a,t)
      }
      // Parallel paths share a column. Misses count only at actual coins,
      // never while crossing an empty stretch of track.
      else{
        if(a.arc)p.arc=0
        if(p.coinAt!==t&&g.items[p.next]?.x!==a.x&&++p.missed>2){
          if(p.combo>=5)p.lesson??={at:t,kind:'combo'}
          p.combo=0
        }
      }
    }else if(dy<=(p.catchup>=4&&a.kind==='sprint'?5:3)){
      if(a.kind==='car')g.trips[p.slot].distance=0
      if(['bag','magnet','shield','car'].includes(a.kind))collect(p,a,t)
      else special(p,a,t)
    }
  }
  while(p.picked.length&&g.items[p.picked[0][0]].x<p.x-rearView)p.picked.shift()
  if(p.shieldPop&&t>=p.guard)delete p.shieldPop
  if(p.guard<=t)for(let i=p.passed;near[i]?.x<p.x+9;i++){
    const a=near[i]
    if(a.kind==='vent')continue
    const point=contact(p,a,t,g.mode)
    if(!point)continue
    if(point.hit){p.lastHit=a.x;collide(p,t);break}
    if(a.kind==='gate'&&prev<a.x&&p.x>=a.x&&Math.abs(p.y-11.5)<=2.25){
      p.lastGate=a.x;p.brush=a.x
    }else if(point.d<=nearRadius(p)){
      p.brush=a.x
      if(p.scrape?.id!==a.x||p.scrape.d>point.d){
        p.scrape={id:a.x,x:point.x,y:point.y,d:point.d,at:t}
      }
    }
  }
  if(p.queued&&p.boost<=t&&t-p.hit>=60){
    p.queued--;p.boosts++;p.boost=t+coinBoostTicks
  }
  p.best=Math.max(p.best,Math.floor(p.x-p.startX))
  p.safe=Math.max(p.safe,t-p.startT)
}
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<=0)return
  const live=g.players.filter(p=>!p.dnf)
  const event=activeEvent(g,t)
  prepare(g,live,t,event)
  for(const p of live)if(p.bot!=null)steer(g,p,g.brains[p.slot])
  for(const p of live){
    if(t===1)p.trail.push(p.x,p.y)
    solo(g,p,t,event)
    if(p.wind>t||p.guard>t)p.trail.length=0
    else if(t%3===0){
      p.trail.push(Math.round(p.x*10)/10,Math.round(p.y*10)/10)
      if(p.trail.length>38)p.trail.splice(0,2)
    }
  }
  // All riders sample the same completed step. A wake is never consumed.
  for(const p of live){
    if(p.launchAt===t)launch(live,p,t,g.hazards)
    draft(live,p,t)
    milestones(live,p,t)
  }
  g.done=t>=END||!live.length
  if(g.done)for(const p of g.players)if(p.rides)p.rideBest=g.trips[p.slot].best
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
