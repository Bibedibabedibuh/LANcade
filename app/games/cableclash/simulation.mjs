import {initial,defaults,move,modes,enqueue,refill,respawns} from './board.mjs'
import {forecast,plan} from './bots.mjs'

export function createRound(roster,options={},rng=Math.random){
  const s=initial(roster,{...defaults,...options},rng)
  if(!modes.includes(s.options.mode))throw RangeError('Unbekannter Spielmodus')
  s.end=s.options.duration*1000
  s.nextMove=interval(s)
  s.places=rank(s.players,s.options.mode)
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
  if(msg.type!=null&&msg.type!=='turn')return false
  p.ack=msg.seq
  return enqueue(p,msg.dir)
}
function event(s,p,kind,cell,amount){
  s.events.push({kind,slot:p.slot,cell,amount})
}
export function step(s){
  s.tick++
  for(const [c,{until}] of s.food)if(until<=s.time)s.food.delete(c)
  const live=s.players.filter(p=>p.body.length&&!p.dnf)
  const bots=live.filter(p=>p.botLevel!=null)
  if(bots.length){
    const model=forecast(s)
    for(const p of bots)plan(s,p,model)
  }
  for(const p of live)p.dir=p.queue.shift()??p.dir
  // Freeze all destinations before deciding who grows or releases a tail.
  const targets=new Map(),count=new Map(),heads=new Map()
  for(const p of live){
    const c=move(s,p.body[0],p.dir)
    targets.set(p,c)
    heads.set(p.body[0],p)
    count.set(c,(count.get(c)??0)+1)
  }
  const vacated=new Set(),solid=new Map(),dead=new Map()
  // Both tunnel mouths share one passage. Opposing heads meet inside.
  const [a,b]=s.portals
  const clash=count.has(a)&&count.has(b)
  for(const [p,c] of targets){
    if(c<0||count.get(c)>1||(clash&&s.portals.includes(c))||targets.get(heads.get(c))===p.body[0])dead.set(p,null)
    if(!p.pending&&(!s.food.has(c)||dead.has(p)))vacated.add(p.body.at(-1))
    for(const cell of p.body)if(!vacated.has(cell))solid.set(cell,p)
  }
  for(const [p,c] of targets){
    if(dead.has(p))continue
    const hit=solid.get(c)??(c===a?solid.get(b):c===b?solid.get(a):undefined)
    if(hit)dead.set(p,hit)
  }
  for(const [p,c] of targets){
    if(dead.has(p)){
      event(s,p,dead.get(p)===p?'self':'crash',p.body[0])
      p.body=[]
      p.queue=[]
      p.pending=0
      p.crashes++
      p.back=s.time+(s.players.length>=9?2500:2000)
      p.longest=Math.max(p.longest,s.time-p.life)
      continue
    }
    if(vacated.has(c)){p.gaps++;event(s,p,'gap',c)}
    const item=s.food.get(c)
    if(item){
      s.food.delete(c)
      p.collected+=item.value
      p.pending+=item.value
      event(s,p,'eat',c,item.value)
    }
    // Credit every link immediately. The tail stays put until all links unfold.
    if(p.pending)p.pending--
    else p.body.pop()
    p.body.unshift(c)
  }
  respawns(s)
  refill(s)
  s.places=rank(s.players,s.options.mode)
}
export function rank(players,mode){
  for(const p of players){
    p.length=p.body.length+p.pending
    p.record=Math.max(p.record,p.length)
    p.points=mode==='length'?p.length:mode==='collected'?p.collected:p.length+p.collected
  }
  const compare=(a,b)=>b.points-a.points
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
  while(s.nextMove<=target){
    s.time=s.nextMove
    step(s)
    s.nextMove+=interval(s)
  }
  s.time=target
  if(s.time===s.end){
    s.finished=true
    for(const p of s.players)if(p.body.length)p.longest=Math.max(p.longest,s.time-p.life)
  }
}
