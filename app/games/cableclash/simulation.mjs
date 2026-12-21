import {initial,defaults,move,cap,canDrop,enqueue,refill,respawns} from './board.mjs'
import {forecast,plan} from './bots.mjs'

export function createRound(roster,options={},rng=Math.random){
  const s=initial(roster,{...defaults,...options},rng)
  s.end=s.options.duration*1000
  s.nextMove=interval(s)
  s.places=rank(s.players)
  return s
}
export function interval(s){
  const n=s.players.length,base=n>=9?4.5:5
  const max=n===2?7:n>=9?6:6.5
  const step=Math.min(1,Math.floor(s.time/30000)/(Math.ceil(s.end/30000)-1))
  return Math.round(1000/((base+(max-base)*step)*[.8,1,1.18][s.options.speed]))
}
export function input(s,p,msg){
  if(!p||p.dnf||s.finished||!Number.isSafeInteger(msg.seq)||msg.seq<=p.ack||
    !Number.isInteger(msg.tick)||msg.tick>s.tick||s.tick-msg.tick>2)return false
  p.ack=msg.seq
  if(msg.type==='drop'){
    if(!canDrop(s,p)||p.request)return false
    return p.request=true
  }
  return enqueue(p,msg.dir)
}
function event(s,p,kind,cell,amount){
  s.events.push({kind,slot:p.slot,cell,amount})
}
export function step(s){
  s.tick++
  for(const [c,until] of s.food)if(until<=s.time)s.food.delete(c)
  for(const [c,item] of s.scraps)if(item.until<=s.time)s.scraps.delete(c)
  const live=s.players.filter(p=>p.body.length&&!p.dnf)
  const bots=live.filter(p=>p.botLevel!=null)
  if(bots.length){
    const model=forecast(s)
    for(const p of bots)plan(s,p,model)
  }
  for(const p of live){
    if(p.warn){
      for(const c of p.body.splice(-3))s.scraps.set(c,{owner:p.slot,until:s.time+6000})
      p.warn=false
      p.cool=s.time+10000
      p.drops++
      event(s,p,'drop',p.body.at(-1))
    }
    if(p.request&&canDrop(s,p))p.warn=true
    p.request=false
    p.dir=p.queue.shift()??p.dir
  }
  // Freeze all destinations before deciding who grows or releases a tail.
  const targets=new Map(),count=new Map(),heads=new Map()
  for(const p of live){
    const c=move(s,p.body[0],p.dir)
    targets.set(p,c)
    heads.set(p.body[0],p)
    count.set(c,(count.get(c)??0)+1)
  }
  const growth=new Set(),food=new Set(),vacated=new Set(),solid=new Map(),dead=new Map()
  const covered=new Set()
  if(s.scraps.size)for(const p of live)for(const c of p.body)if(s.scraps.has(c))covered.add(c)
  for(const [p,c] of targets){
    if(c<0||count.get(c)>1||targets.get(heads.get(c))===p.body[0])dead.set(p,null)
    else if(s.food.has(c)||s.scraps.has(c)&&!covered.has(c)&&s.scraps.get(c).owner!==p.slot){
      food.add(p)
      if(p.body.length<cap)growth.add(p)
    }
    if(!growth.has(p))vacated.add(p.body.at(-1))
    p.body.forEach((cell,i)=>{
      if(!vacated.has(cell))solid.set(cell,{owner:p,index:i})
    })
  }
  for(const [p,c] of targets)if(!dead.has(p)&&solid.has(c))dead.set(p,solid.get(c))
  // Only award actual trail positions. A newly placed body hasn't driven a cut.
  for(const [p,hit] of dead){
    const q=hit?.owner
    if(q&&q!==p&&hit.index<3&&hit.index<s.tick-q.bornTick&&!dead.has(q)){
      q.points+=3
      q.cuts++
      event(s,q,'cut',targets.get(p),3)
    }
  }
  for(const [p,c] of targets){
    if(dead.has(p)){
      event(s,p,dead.get(p)?.owner===p?'self':'crash',p.body[0])
      p.body=[]
      p.queue=[]
      p.warn=p.fed=false
      p.crashes++
      p.back=s.time+(s.players.length>=9?2500:2000)
      p.longest=Math.max(p.longest,s.time-p.life)
      continue
    }
    if(vacated.has(c)){p.gaps++;event(s,p,'gap',c)}
    if(!growth.has(p))p.body.pop()
    p.body.unshift(c)
    if(food.has(p)){
      if(s.food.delete(c))p.fed=true
      else s.scraps.delete(c)
      p.eaten++
      p.record=Math.max(p.record,p.body.length)
      event(s,p,'eat',c)
    } // Own scraps stay edible to rivals once the cable has moved on.
  }
  respawns(s)
  refill(s)
}
export function rank(players){
  const compare=(a,b)=>b.points-a.points||a.crashes-b.crashes||b.record-a.record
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
  const target=Math.min(elapsed,s.end)
  while(Math.min(s.nextMove,s.nextScore)<=target){
    s.time=Math.min(s.nextMove,s.nextScore)
    if(s.time===s.nextMove){
      step(s)
      s.nextMove+=interval(s)
    }
    if(s.time===s.nextScore){
      for(const p of s.players){
        if(p.dnf)continue
        const amount=p.fed?Math.floor(p.body.length/4):0
        p.lengthPoints+=amount
        p.points+=amount
        p.fed=false
        event(s,p,'score',p.body[0],amount)
      }
      s.nextScore+=s.scorePeriod
    }
  }
  s.time=target
  if(s.time===s.end){
    s.finished=true
    for(const p of s.players)if(p.body.length)p.longest=Math.max(p.longest,s.time-p.life)
  }
  s.places=rank(s.players)
}
