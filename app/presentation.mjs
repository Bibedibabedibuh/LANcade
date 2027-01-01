import {baseReadMs,bonusReadMs,placementDuration,bonusDuration,scoringAward,showStep} from './public/reveal.js'

// Games without scoring bonuses still celebrate unique records. These titles
// deliberately have no effect on the sport's result or on party points.
export function honors(players,metrics){
  const awards=[]
  if(players.length<2)return awards
  for(const [key,name,goal] of metrics){
    const best=Math.max(...players.map(p=>p[key]))
    const top=players.filter(p=>p[key]===best)
    if(best>0&&top.length===1)awards.push({id:top[0].id,name,goal,result:String(best),points:0,honor:true})
  }
  return awards
}

export class Presentation {
  constructor(session=false,clock=()=>performance.now()){
    this.session=session
    this.clock=clock
    this.round=0
    if(session)this.finished=new Promise(resolve=>{this.resolve=resolve})
  }
  begin(count,awards,notify,leadMs=0,{settle=true,round=this.round+1}={}){
    this.stop()
    this.round=round
    this.count=count
    this.awards=awards
    this.scoringCount=awards.filter(scoringAward).length
    this.notify=notify
    this.step=this.phaseAt=0
    this.unlock=baseReadMs
    // A game may reserve time for its closing shot. Negative elapsed
    // values keep the first podium reveal and session timer in sync.
    this.start=this.clock()+leadMs
    this.settle=settle
    if(this.scoringCount)this.schedule(placementDuration(count)+leadMs)
    else if(this.session)this.schedule(leadMs)
  }
  schedule(delay){
    clearTimeout(this.timer)
    this.nextAt=this.clock()-this.start+delay
    this.timer=setTimeout(()=>{
      if(this.scoringCount)this.advance()
      else if(this.settle)this.resolve?.()
    },delay)
    this.timer.unref?.()
  }
  advance(){
    this.phaseAt=this.clock()-this.start
    if(!this.step){
      this.step=this.awards.length
      this.unlock=this.phaseAt+bonusReadMs
      this.schedule(bonusDuration(this.scoringCount))
    }else{
      clearTimeout(this.timer)
      this.nextAt=undefined
      this.step=this.awards.length+1
      if(this.settle)this.resolve?.()
    }
    this.notify()
  }
  stop(){
    clearTimeout(this.timer)
    this.nextAt=undefined
    this.notify=null
  }
  snapshot(){
    if(!this.notify)return
    return {elapsed:this.clock()-this.start,step:this.step,unlock:this.unlock,round:this.round,
      awards:this.awards,phaseAt:this.phaseAt,nextAt:this.nextAt}
  }
  get active(){return !!this.notify}
  get done(){
    return this.active&&showStep(this.count,this.awards,this.clock()-this.start,this.step).done
  }
  handle(msg,host,participant){
    if(!this.active||!this.scoringCount||this.done||msg?.round!==this.round||msg.step!==this.step)return false
    const age=this.clock()-this.start
    if(age<0)return false
    const skip=host&&!this.session&&(this.step?msg.type==='finishReport':msg.type==='skipReport')
    const next=msg.type==='nextAward'&&(host||participant&&age>=this.unlock)
    if(!skip&&!next)return false
    this.advance()
    return true
  }
}
