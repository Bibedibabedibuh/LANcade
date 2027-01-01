import {happenings} from '../arena.js'
import {direct,occupied} from './board.js'

export function schedule(s){
  if(!s.options.events)return []
  const pool=Object.keys(happenings).filter(k=>k!=='overload')
  const times=s.end==null?[s.time+30000]:s.end===60000?[22000]:[Math.round(s.end*.27),Math.round(s.end*.60)]
  const list=times.map(start=>({start,kind:pool.splice(Math.floor(s.rng()*pool.length),1)[0]}))
  if(s.end!=null)list.push({start:s.end-15000,kind:'overload'})
  return list.map(e=>({...e,until:e.start+happenings[e.kind][2]}))
}
export function updateEvent(s){
  if(s.active&&s.time>=s.active.until)s.active=null
  const next=s.schedule[0]
  s.upcoming=next&&next.start-s.time<=3000?next:null
  if(!next||next.start>s.time)return
  s.active=s.schedule.shift()
  if(s.end==null)s.schedule=schedule(s)
  s.upcoming=null
  if(s.active.kind==='jackpot'){
    const blocked=occupied(s)
    for(const p of s.players)if(p.spawn)for(const c of p.spawn.area)blocked.add(c)
    const center=Math.floor(s.h/2)*s.w+Math.floor(s.w/2)
    let cell,best=Infinity
    for(let i=0;i<s.w*s.h;i++){
      const d=direct(s,i,center)
      if(!blocked.has(i)&&d<best){cell=i;best=d}
    }
    if(cell!=null)s.food.set(cell,{value:10,until:s.active.until})
  }
}

export function take(s,p,cell,viaMagnet=false){
  const item=s.food.get(cell)
  if(!item)return
  s.food.delete(cell)
  p.pickups++
  if(item.power){
    const key=item.power
    if(key==='firewall')p.firewall=true
    else if(key==='clock'){
      // The collector sees the same countdown, but only the other cables speed up.
      const until=s.time+5000
      for(const q of s.players)if(q!==p&&!q.dnf&&q.lives!==0){
        q.clock=until
        p.boostOthersUntil=until
      }
    }else p[key]=s.time+(key==='ghost'?4000:5000)
    s.events.push({kind:'power',slot:p.slot,cell,power:key})
  }else{
    if(item.value===10&&s.active?.kind==='jackpot')s.active=null
    p.collected+=item.value
    p.pending+=item.value
    const pickup={kind:'eat',slot:p.slot,cell,amount:item.value}
    if(viaMagnet)pickup.attractedTo=p.body[0]
    s.events.push(pickup)
  }
}

// Direct pickups have priority. Competing magnets split ties by rotating seat.
export function attract(s){
  const magnets=s.players.filter(p=>p.body.length&&p.magnet>s.time)
  if(!magnets.length)return
  const n=s.players.length
  for(const [cell,item] of s.food){
    if(item.power||item.value===10)continue
    let best=3*n,winner
    for(const p of magnets){
      const cost=direct(s,p.body[0],cell)*n+(p.slot+s.tick)%n
      if(cost<best){best=cost;winner=p}
    }
    if(winner)take(s,winner,cell,true)
  }
}

export function titles(players,rng=Math.random){
  const rows=players.filter(p=>!p.dnf)
  if(rows.length<2)return []
  const results=[]
  function title(name,goal,p,result){
    if(p)results.push({id:p.id,name,goal,result:String(result),points:0,honor:true})
  }
  const winner=rows.find(p=>p.rank===1)
  if(winner&&winner.lives==null&&rows.filter(p=>p.rank===1).length===1){
    const second=rows.filter(p=>p.rank===2)
    if(second.length===1)title('Almost Famous','Abstand zum Sieg',second[0],(winner.points-second[0].points)+' P.')
  }
  const metrics=[
    ['comeback','Comeback King','Größter Platzgewinn'],
    ['kills','LAN Killer','Verursachte Crashes'],
    ['selfHits','Kabelsalat','Selbstkollisionen'],
    ['tunnels','Tunnel Rat','Tunnelfahrten'],
    ['gaps','Escape Artist','Knappe Ausweichmanöver'],
    ['record','Cable King','Längstes Kabel'],
    ['pickups','Loot Goblin','Gesammelte Objekte'],
    ['crashes','Disconnected','Meiste Crashes'],
    ['longest','Unbreakable','Längste Fahrt ohne Crash']
  ]
  for(const [key,name,goal] of metrics){
    const value=Math.max(...rows.map(p=>p[key]))
    const top=rows.filter(p=>p[key]===value)
    if(value>0&&top.length===1)title(name,goal,top[0],key==='longest'?(value/1000).toFixed(1)+' s':value)
  }
  // Prefer a variety of recipients. Record all stats even when only four titles fit.
  for(let i=results.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[results[i],results[j]]=[results[j],results[i]]
  }
  const seen=new Set(),first=[],rest=[]
  for(const entry of results){
    ;(seen.has(entry.id)?rest:first).push(entry)
    seen.add(entry.id)
  }
  return first.concat(rest).slice(0,4)
}
