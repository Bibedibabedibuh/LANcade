// All four timestamps use the iframe clock. A server step becomes visible
// only when Motion has advanced into that step, sometimes a frame later.
export class TurnTiming {
  enabled=false
  samples=[]
  pending=new Map()
  maxGap=null
  frame(now){
    if(this.lastFrame!=null){
      const gap=now-this.lastFrame
      if(gap>(this.maxGap?.ms??0))this.maxGap={ms:gap,at:this.lastFrame}
    }
    this.lastFrame=now
  }
  press(seq,dir,at,countdown=false){
    if(!this.enabled)return
    if(this.samples.length===128)this.pending.delete(this.samples.shift().seq)
    const sample={seq,dir,at,countdown,status:'pending'}
    this.samples.push(sample)
    this.pending.set(seq,sample)
  }
  finish(sample,status){
    sample.status=status
    this.pending.delete(sample.seq)
  }
  ack(message,now){
    const sample=this.pending.get(message.requestSeq??message.seq)
    if(!sample||sample.reply!=null)return
    sample.reply=now-sample.at
    if(!message.accepted)return this.finish(sample,'rejected')
    sample.target=message.steps+message.queue.length
  }
  sync(player,shield,now){
    for(const sample of this.pending.values()){
      if(sample.target==null||sample.step!=null||player.steps<sample.target&&!shield)continue
      if(shield||player.steps!==sample.target||player.dir!==sample.dir){
        this.finish(sample,shield?'interrupted':'missed')
      }else sample.step=now-sample.at
    }
  }
  drawn(step,now){
    for(const sample of this.pending.values()){
      if(sample.step==null||step<sample.target)continue
      if(step>sample.target)this.finish(sample,'missed')
      else{
        sample.draw=now-sample.at
        this.finish(sample,'drawn')
      }
    }
  }
  interrupt(){
    this.lastFrame=null
    for(const sample of this.pending.values())this.finish(sample,'interrupted')
  }
  clear(){
    this.maxGap=this.lastFrame=null
    this.samples.length=0
    this.pending.clear()
  }
}
