// Only the confirmed part of the queue can be consumed by an incoming step.
// The server may publish that step immediately before handling a new input.
export class TurnFeedback{
  constructor(){this.clear()}
  clear(){
    this.confirmed=[]
    this.pending=[]
    this.steps=0
    this.rejected=null
  }
  sync(player,shield){
    if(!player?.body.length)return this.clear()
    // A shield clears the server queue, but a request still in flight may
    // be accepted immediately after the automatic change of direction.
    if(shield){
      this.confirmed=[]
      this.rejected=null
    }else if(player.steps>this.steps)this.confirmed.splice(0,player.steps-this.steps)
    this.steps=player.steps
    this.dir=player.dir
  }
  preview(){
    const queue=this.confirmed.map(dir=>({dir,confirmed:true}))
    for(const {dir} of this.pending){
      if(queue.length===2)break
      if((queue.at(-1)?.dir??this.dir)%2!==dir%2)queue.push({dir,confirmed:false})
    }
    return queue
  }
  predict(seq,dir){
    const queue=this.preview()
    const repeat=dir===(queue.at(-1)?.dir??this.dir)
    this.pending.push({seq,dir,repeat})
    if(!repeat)this.rejected=null
  }
  acknowledge(m,now){
    const index=this.pending.findIndex(p=>p.seq===(m.requestSeq??m.seq))
    if(index<0)return false
    const request=this.pending[index]
    this.pending.splice(0,index+1)
    if(m.steps<this.steps)return true
    this.steps=m.steps
    this.confirmed=m.queue.slice()
    if(!request.repeat&&!this.pending.length){
      this.rejected=m.accepted?null:{dir:request.dir,until:now+160}
    }
    return true
  }
}

export function speedFeedback(events,slot,english=false){
  const hints=new Set()
  for(const e of events){
    const own=e.slot===slot
    if(e.power==='clock')hints.add(own?(english?'Others +25 %':'Andere +25 %'):(english?'You +25 %':'Du +25 %'))
    if(own&&e.power==='lag')hints.add(english?'You −30 %':'Du −30 %')
  }
  return [...hints]
}
