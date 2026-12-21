import {HZ,LIMIT,tower,random,jumper,remaining,RESONANCE,fly,bounce,ranked} from '../../public/hoehenrausch/rules.js'
import {steer} from './bots.mjs'

export function race(roster,seed){
  const players=roster.map(jumper)
  return {seed,players,pads:tower(seed),tick:-3*HZ,end:LIMIT,done:false,
    brains:players.map((_,i)=>({rnd:random(seed^Math.imul(i+1,9019))}))}
}
export function land(g,hits){
  const t=g.tick
  // Resolve the group against the pre-contact state. Never consume a spring
  // in socket order or spawn a second charge on the same tick.
  for(const [a,group] of hits){
    let used=0
    for(const {p,gap} of group){
      bounce(p,a,t,gap)
      if(p.vy===RESONANCE)used++
    }
    a.hit=t
    if(a.kind==='spring'){
      if(used){
        a.charge=null
        a.cool=t+24
        a.pop=t
        if(used>=3)g.overload=t
      }else if(t>=(a.cool??0)&&!remaining(a,t)){
        a.charge=t
        a.owners=group.map(({p})=>p.id)
      }
    }
    if(a.kind==='glass'&&(a.crack==null||t>=a.crack+267))a.crack=t
  }
}
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<=0)return
  const hits=new Map()
  for(const p of g.players){
    if(p.dnf||p.finish!=null)continue
    if(p.bot!=null&&p.reset==null)steer(g,p,g.brains[p.slot])
    const hit=fly(p,g.pads,t)
    if(hit){
      if(!hits.has(hit.a))hits.set(hit.a,[])
      hits.get(hit.a).push(hit)
    }
    if(p.finish!=null)g.end=Math.min(g.end,t+12*HZ)
  }
  land(g,hits)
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
