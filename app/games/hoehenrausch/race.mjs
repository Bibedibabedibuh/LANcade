import {HZ,V,DOCK,distance,tower,random,jumper,fly,bounce,ranked,delta,defaults,launch,goal,score,aids,compare} from '../../public/hoehenrausch/rules.js'
import {steer} from './bots.mjs'
import {honors} from '../../presentation.mjs'

export function race(roster,seed,settings={}){
  const players=roster.map(jumper),s={...defaults,...settings}
  return {seed,players,settings:s,pads:tower(seed,s),tick:-3*HZ,end:s.seconds*HZ,done:false,
    ahead:players.map(()=>new Set()),
    brains:players.map((_,i)=>({rnd:random(seed^Math.imul(i+1,9019))}))}
}

// Store distinct sets of rivals ahead, not snapshots of the race. At the end
// remove withdrawals from every set so a disconnect cannot earn a comeback.
export function trackPlaces(g){
  if(g.tick<3*HZ)return
  const rows=g.players.filter(p=>!p.dnf).sort(compare)
  let mask=0,ahead=0
  for(let i=0;i<rows.length;i++){
    const p=rows[i]
    if(i&&compare(p,rows[i-1]))ahead=mask
    g.ahead[p.slot].add(ahead)
    mask|=1<<p.slot
  }
}
export function distinctions(g){
  const rows=ranked(g.players.filter(p=>!p.dnf))
  const eligible=rows.reduce((mask,p)=>mask|1<<p.slot,0)
  const comebacks=g.players.map(()=>0)
  for(const p of rows){
    for(const ahead of g.ahead[p.slot]){
      let places=1-p.rank
      for(let bits=ahead&eligible;bits;bits&=bits-1)places++
      comebacks[p.slot]=Math.max(places,comebacks[p.slot])
    }
    p.comeback=comebacks[p.slot]
  }
  const awards=honors(rows,[
    ['uranium','Atomaufsicht','Uran'],['jumps','Flummo','Sprünge'],['shoves','Platz da','Schubser'],
    ['heads','Kopfjäger','Kopfsprünge'],['falls','Bruchpilot','Stürze'],
    ['comeback','Comeback King','Aufgeholte Plätze'],['shots','Raketenwissenschaftler','Kanonenabschüsse']
  ])
  return {awards,comebacks}
}
export function land(g,hits){
  const t=g.tick
  for(const [a,group] of hits){
    let tilt=0
    for(const {p,gap} of group){
      bounce(p,a,t,gap)
      if(a.kind==='mushroom')tilt-=delta(p.x,a.x)
    }
    a.hit=t
    if(a.kind==='mushroom')a.sideUp=Math.sign(tilt)
    if(a.kind==='log'&&group.some(({p})=>p.pipe))a.open=t
    if(a.kind==='crack'&&(a.crack==null||t>=a.crack+267))a.crack=t
  }
}
function push(p,t,amount){p.push=amount;p.pushEnd=t+12}
export function contacts({players,tick:t,settings:s}){
  if(!s.contact||t<3*HZ)return
  const active=p=>!p.dnf&&p.finish==null&&!p.reset&&!p.pipe&&!p.cannon&&t>=p.immune
  for(let i=0;i<players.length;i++){
    const a=players[i]
    if(!active(a))continue
    for(const b of players.slice(i+1)){
      if(!active(b))continue
      const [top,low]=a.y>b.y?[a,b]:[b,a]
      const dx=delta(top.x,low.x),dy=top.y-low.y,side=Math.sign(dx||1)
      if(Math.abs(dx)>.72||dy>1.3)continue
      if(dy>.74){
        if(low.vy>3&&low.type==='double'&&low.vy>top.vy){
          push(top,t,side*.8)
          low.shoves++
        }
        else if(top.vy<0&&top.vy<low.vy){
          launch(top,t,4.5,'head')
          top.heads++
          low.vy=Math.min(low.vy,2)
        }else continue
      }else{
        const speed=(low.vx-top.vx)*side
        if(speed<.5)continue
        const d=Math.min(.8,(.25+speed*.04)*(s.contact===2?1.6:1))
        push(top,t,side*d);push(low,t,-side*d)
        // A head-on collision credits both if both were pushing inward.
        if(low.vx*side>0)low.shoves++
        if(top.vx*side<0)top.shoves++
      }
      a.immune=b.immune=t+48
      a.bump=b.bump=t
      break
    }
  }
}
// Compare both gaps against the SAME rival, before anyone moves this tick.
// The lower exit threshold prevents flicker near the start of the aid.
export function updateAssists({settings,players,tick,end}){
  const tier=settings.assist
  const enabled=tier&&tick>=5*HZ&&end-tick>5*HZ
  const cutoff=(goal(settings)-10)*100
  for(const p of players){
    if(!enabled||p.dnf||!p.online||p.finish!=null||p.best>=cutoff){
      p.assist=0
      continue
    }
    const gap=p.assist?aids[tier].stop:aids[tier].start
    const target=score(p)+gap*10
    const behind=players.some(r=>!r.dnf&&(r.online||r.finish!=null)&&
      r.best-p.best>=gap*100&&score(r)>=target)
    p.assist=behind?tier:0
  }
}
// Set one shared docking height at half-time. Give the back of the field
// most of the weight so that a single fast rider cannot move the goal away.
function setDock(g){
  const s=g.settings,base=distance(s)
  const heights=g.players.filter(p=>!p.dnf).map(p=>p.best/100).sort((a,b)=>a-b)
  s.target=base
  if(!heights.length||heights.at(-1)>=base-2*V)return
  const middle=heights[Math.floor((heights.length-1)/2)]
  const projected=2*(heights[0]*.65+middle*.35)
  // Leave one six-metre block of leeway and cap the extension at 25%.
  const target=6*Math.min(Math.round(projected/6)-1,Math.floor(base*1.25/6))
  if(target<=base)return
  s.target=target
  // Only rebuild the unseen approach, preserving live cracks, open tunnels
  // and every previously visited ledge and pickup ID.
  const start=g.pads.findIndex(a=>a.y>=base-V)
  g.pads.splice(start,g.pads.length-start,...tower(g.seed,s).slice(start))
}
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<=0)return
  if(t===g.end/2&&g.settings.seconds>=120)setDock(g)
  updateAssists(g)
  const hits=new Map()
  for(const p of g.players){
    if(p.dnf||p.finish!=null)continue
    if(p.bot!=null&&p.reset==null)steer(g,p,g.brains[p.slot])
    const hit=fly(p,g.pads,t,g.settings)
    if(hit){
      if(!hits.has(hit.a))hits.set(hit.a,[])
      hits.get(hit.a).push(hit)
    }
  }
  land(g,hits)
  contacts(g)
  trackPlaces(g)
  g.done=t>=g.end||g.players.every(p=>p.dnf||p.finish!=null&&t-p.finish>=DOCK)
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
