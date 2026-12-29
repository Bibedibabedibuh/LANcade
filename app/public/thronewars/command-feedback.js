// Only the sender needs these short-lived intents. Server state always owns
// movement, cooldowns and damage, including after a reconnect.
export class CommandFeedback{
  seq=0
  constructor(){this.reset()}
  reset(){
    this.ward=null
    this.clearHero()
  }
  clearHero(){
    this.route=null
    this.skill=null
  }
  begin(m,point,now){
    const ward=m.type==='spell'&&m.spell==='ward'
    const skill=m.type==='hero'&&m.action==='skill'
    const route=m.type==='hero'&&['attack','castle','move','stop'].includes(m.action)
    if(!ward&&!route&&!skill)return m
    const key=ward?'ward':skill?'skill':'route'
    // Keep a second click between a successful receipt and its cooldown
    // snapshot from replacing the success with a spurious rejection.
    if(!route&&this[key]?.pending||ward&&this.ward&&!this.ward.error)return null
    if(route)this.skill=null
    const seq=++this.seq
    this[key]={seq,pending:true,since:now,action:m.action,to:m.to,unit:m.unit,point}
    return {...m,seq}
  }
  receive(reply,now){
    const key=['route','skill','ward'].find(k=>this[k]?.pending&&this[k].seq===reply.seq)
    if(!key)return
    const intent=this[key]
    intent.pending=false
    intent.since=now
    intent.tick=reply.tick
    if(key==='route'){
      if(reply.message)this.route=null
      else intent.point=reply.goal
    }else if(key==='skill'){
      if(reply.message){
        intent.error=reply.message
        intent.range=reply.range
      }else this.skill=null
    }else{
      intent.error=reply.message
      intent.blocked=reply.blocked
    }
    return key
  }
  // Once a newer snapshot arrives the hero can already be chasing a moving
  // target, at the destination, or stopped. Do not pin the original click.
  destination(hero,tick){
    const r=this.route
    if(r&&(r.pending||tick<=r.tick))return r.point
    return hero?.goal
  }
  target(hero,tick){
    const r=this.route
    if(r&&(r.pending||tick<=r.tick))return {unit:r.unit,fort:r.to}
    return {unit:hero?.foe,fort:hero?.fort}
  }
}
