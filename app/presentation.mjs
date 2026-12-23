import {showDuration} from './public/reveal.js'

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

// Authorise transitions on the server. Two clients pressing "Weiter" on the
// same step can never pay two bonuses. A skip never changes the settled score.
export function advanceReport(report,msg,{duration,awards,host,participant,session,round,now=performance.now()}){
  const age=now-report.start
  if(round!=null&&msg.round!==round)return false
  if(msg.type==='skipReport'&&host&&!session&&age<duration){
    report.start=now-duration
    return true
  }
  if(age<duration||!awards||report.step>awards||msg.step!==report.step)return false
  if(msg.type==='finishReport'&&host&&!session)report.step=awards+1
  else if(msg.type==='nextAward'&&(host||participant)&&age>=report.unlock){
    report.step++
    report.unlock=age+450
  }else return false
  return true
}

export class Presentation {
  constructor(session=false){
    this.session=session
    this.round=0
    if(session)this.finished=new Promise(resolve=>{this.resolve=resolve})
  }
  begin(count,awards,notify,leadMs=0){
    this.stop()
    this.round++
    this.duration=showDuration(count)
    this.awards=awards
    this.notify=notify
    this.step=this.unlock=0
    // A game may reserve time for its closing shot. Negative elapsed
    // values keep the first podium reveal and session timer in sync.
    this.start=performance.now()+leadMs
    if(this.session&&!awards.length)this.timer=setTimeout(this.resolve,this.duration+leadMs).unref()
  }
  stop(){
    clearTimeout(this.timer)
    this.notify=null
  }
  snapshot(){
    if(!this.notify)return
    return {elapsed:performance.now()-this.start,step:this.step,unlock:this.unlock,round:this.round,awards:this.awards}
  }
  handle(msg,host,participant=true){
    if(!this.notify||!advanceReport(this,msg,{round:this.round,host,participant,session:this.session,
      duration:this.duration,awards:this.awards.length}))return
    this.notify()
    if(this.step>this.awards.length)this.resolve?.()
  }
}
