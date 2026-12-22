import {HZ,tower,random,jumper,fly,bounce,ranked,delta,defaults,launch,goal,score,aids} from '../../public/hoehenrausch/rules.js'
import {steer} from './bots.mjs'

export function race(roster,seed,settings={}){
  const players=roster.map(jumper),s={...defaults,...settings}
  return {seed,players,settings:s,pads:tower(seed,s),tick:-3*HZ,end:s.seconds*HZ,done:false,
    brains:players.map((_,i)=>({rnd:random(seed^Math.imul(i+1,9019))}))}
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
        if(low.vy>3&&low.type==='super'&&low.vy>top.vy)push(top,t,side*.8)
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
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<=0)return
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
  g.done=t>=g.end||g.players.every(p=>p.dnf||p.finish!=null)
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
