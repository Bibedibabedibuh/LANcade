import {initial,settings,move,modes,enqueue,refill,respawns} from './board.js'
import {adjacent,phased,mate} from '../arena.js'
import {attract,schedule,take,updateEvent} from './events.js'
import {forecast,plan} from './bots.js'

export function createRound(roster,options={},rng=Math.random){
  const s=initial(roster,settings(options),rng)
  if(!modes.includes(s.options.mode))throw RangeError('Unbekannte Siegbedingung')
  s.end=s.options.mode==='lms'?null:s.options.duration*1000
  s.schedule=schedule(s)
  s.nextMove=interval(s)
  for(const p of s.players)p.due=p.interval=s.nextMove
  s.places=rank(s.players,s.options.mode)
  return s
}
export function interval(s,p){
  const n=s.players.length,base=n>=9?4.5:5
  const max=n===2?7:n>=9?6:6.5
  const paceDuration=s.end??120000
  const progress=s.time/paceDuration
  const phase=paceDuration-s.time<=15000?1:progress<.125?0:progress<.375 ? .2 : progress<.625 ? .48 : .76
  const rate=(base+(max-base)*phase)*[.8,1,1.18][s.options.speed]
  const boost=(p?.clock>s.time?1.25:1)*(s.active?.kind==='drive'?1.2:1)
  return Math.round(1000/(rate*boost*(p?.lag>s.time ? .7 : 1)))
}
export function input(s,p,msg){
  if(!p||p.dnf||p.lives===0||s.finished||!Number.isSafeInteger(msg.seq)||msg.seq<=p.ack)return false
  const current=msg.steps==null?s.tick:p.steps,seen=msg.steps??msg.tick
  if(!Number.isInteger(seen)||seen>current||current-seen>2)return false
  if(msg.type!=null&&msg.type!=='turn')return false
  p.ack=msg.seq
  return enqueue(p,msg.dir)
}
function event(s,p,kind,cell,amount){
  const entry={kind,slot:p.slot,cell,amount}
  s.events.push(entry)
  return entry
}
// All cables due at this instant move together. Slower cables still occupy
// their entire path, including the tip, between their own moves.
export function step(s,due=s.players){
  s.tick++
  for(const [c,{until}] of s.food)if(until<=s.time)s.food.delete(c)
  updateEvent(s)
  const live=due.filter(p=>p.body.length&&!p.dnf)
  const bots=live.filter(p=>p.botLevel!=null)
  if(bots.length){
    const model=forecast(s)
    for(const p of bots)plan(s,p,model)
  }
  const targets=new Map(),count=new Map(),heads=new Map()
  for(const p of live){
    p.steps++
    p.dir=p.queue.shift()??p.dir
    const c=move(s,p.body[0],p.dir)
    targets.set(p,c)
    if(phased(p,s.time))continue
    for(const target of new Set([c,mate(s.portals,c)]))count.set(target,(count.get(target)??0)+1)
    heads.set(p.body[0],p)
  }
  const leaving=new Set(),solid=new Map(),hits=new Map()
  const shielded=p=>p.safe>s.time||p.firewall
  const hit=(p,owner,reason)=>{
    hits.set(p,{owner,reason})
    if(shielded(p))leaving.delete(p)
  }
  for(const [p,c] of targets){
    if(c<0){
      const entry=adjacent(s,p.body[0],p.dir,s.options.wrap)
      hit(p,null,entry<0?'edge':'obstacle')
    }else if(!phased(p,s.time)&&(count.get(c)>1||targets.get(heads.get(c))===p.body[0])){
      hit(p,null,count.get(c)>2?'collision':'headOn')
    }
    if(!p.pending&&!s.food.get(c)?.value&&!(hits.has(p)&&shielded(p)))leaving.add(p)
  }
  // Protected cables can cross other bodies. A crossing may still occupy
  // two paths after protection ends, so retain every owner of a cell.
  for(const p of s.players)for(const c of p.body){
    if(!solid.has(c))solid.set(c,[p])
    else solid.get(c).push(p)
  }
  // A firewall can stop a tail that would otherwise have vacated a cell.
  let retry
  do{
    retry=false
    for(const [p,c] of targets){
      if(hits.has(p))continue
      for(const cell of [c,mate(s.portals,c)]){
        const owner=solid.get(cell)?.find(q=>
          !(cell===q.body.at(-1)&&leaving.has(q))&&
          (q===p||(!phased(p,s.time)&&!phased(q,s.time))))
        if(owner){
          // A crossing can have several owners. Keep the existing scoring
          // order, but don't single out a cause for an ambiguous contact.
          const shared=solid.get(cell).length>1||s.portals.includes(c)&&solid.has(mate(s.portals,cell))
          hit(p,owner,shared?'collision':owner===p?'self':'cable')
          if(shielded(p))retry=true
          break
        }
      }
    }
  }while(retry)
  // Ghosts and protected cables can legally share a destination. Rotate
  // priority among the actual claimants, without changing collision order.
  let claims
  for(const [p,c] of targets){
    if(hits.has(p)||!s.food.has(c))continue
    claims??=new Map()
    if(!claims.has(c))claims.set(c,[])
    claims.get(c).push(p)
  }
  const vacated=new Set([...leaving].map(p=>p.body.at(-1)))
  for(const [p,c] of targets){
    if(hits.has(p)){
      const {owner,reason}=hits.get(p)
      if(shielded(p)){
        if(p.safe<=s.time)p.firewall=false
        p.queue=[]
        const escape=[(p.dir+1)%4,(p.dir+3)%4].find(d=>{
          const next=move(s,p.body[0],d)
          return next>=0&&!solid.has(next)&&!solid.has(mate(s.portals,next))&&!count.has(next)
        })
        p.dir=escape??p.dir
        event(s,p,'shield',p.body[0]).protection=p.safe>s.time?'spawn':'firewall'
        continue
      }
      // Mark the point of contact for converging heads. Wall impacts,
      // swaps and separate tunnel entrances have no single shared cell.
      const contact=c>=0&&count.get(c)>1&&!s.portals.includes(c)&&!phased(p,s.time)?c:p.body[0]
      event(s,p,owner===p?'self':'crash',contact)
      if(owner===p)p.selfHits++
      else if(owner)owner.kills++
      p.crashCell=contact
      p.crashAt=s.time
      p.carry=s.options.retain?Math.max(4,Math.floor((p.body.length+p.pending)/4)):4
      if(p.lives!=null)p.lives--
      if(p.lives===0)p.carry=0
      p.lastCrash={reason,before:p.body.length+p.pending,carry:p.carry}
      p.body=[]
      p.queue=[]
      p.pending=0
      p.magnet=p.ghost=p.safe=0
      p.crashes++
      p.back=p.lives===0?0:s.time+(s.players.length>=9?1800:1500)
      p.longest=Math.max(p.longest,s.time-p.life)
      continue
    }
    if(vacated.has(c)){p.gaps++;event(s,p,'gap',c)}
    if(s.portals.includes(c))p.tunnels++
    const group=claims?.get(c)
    if(group&&group[s.tick%group.length]===p)take(s,p,c)
    if(p.pending)p.pending--
    else p.body.pop()
    p.body.unshift(c)
  }
  attract(s)
  respawns(s)
  refill(s)
  standings(s)
  for(const p of s.players){
    if(p.dnf)continue
    p.worst=Math.max(p.worst,p.rank)
    p.comeback=Math.max(p.comeback,p.worst-p.rank)
  }
}
function finish(s){
  s.finished=true
  for(const p of s.players)if(p.body.length)p.longest=Math.max(p.longest,s.time-p.life)
}
export function standings(s){
  s.places=rank(s.players,s.options.mode)
  // Resolve the entire simultaneous move before deciding who survived.
  // A cable waiting for its next spawn still has a life.
  if(s.options.mode==='lms'&&s.players.filter(p=>!p.dnf&&p.lives>0).length<=1)finish(s)
}
export function rank(players,mode){
  for(const p of players){
    p.length=p.body.length+p.pending
    p.record=Math.max(p.record,p.length)
    p.points=mode==='lms'?p.lives:mode==='length'?p.length:mode==='collected'?p.collected:3*p.length+p.collected
  }
  const compare=(a,b)=>b.points-a.points||(mode==='lms'&&!a.lives?b.crashAt-a.crashAt:0)
  const order=players.filter(p=>!p.dnf).sort(compare),places=[]
  for(const [i,p] of order.entries()){
    p.rank=i&&!compare(p,order[i-1])?order[i-1].rank:i+1
    ;(places[p.rank-1]??=[]).push(p.id)
  }
  for(const p of players)if(p.dnf)p.rank=null
  return places
}
export function advance(s,elapsed){
  if(s.finished)return
  s.events=[]
  const target=Math.min(elapsed,s.end??Infinity)
  while(s.nextMove<=target){
    s.time=s.nextMove
    const due=s.players.filter(p=>p.due<=s.time&&!p.dnf&&p.lives!==0)
    step(s,due)
    if(s.finished)return
    // Process timed transitions even if no head reaches a new cell then.
    // The remaining fraction of a move is rescaled at the new speed.
    s.nextMove=Math.min(s.schedule[0]?.start??Infinity,s.active?.until??Infinity)
    for(const p of s.players){
      if(p.dnf||p.lives===0)continue
      for(const until of [p.clock,p.lag,p.magnet,p.safe,p.ghost]){
        if(until>s.time)s.nextMove=Math.min(s.nextMove,until)
      }
      const delay=interval(s,p)
      // Respawns may land on somebody else's step or an event boundary.
      // Start the first move from the landing, not the old cable's clock.
      if(p.due<=s.time||p.bornTick===s.tick)p.due=s.time+delay
      else if(p.interval!==delay)p.due=s.time+Math.max(1,Math.round((p.due-s.time)*delay/p.interval))
      p.interval=delay
      s.nextMove=Math.min(s.nextMove,p.due)
    }
  }
  s.time=target
  if(s.time===s.end)finish(s)
}
