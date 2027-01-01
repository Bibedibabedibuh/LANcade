import {crashHold} from './descent.js'
import {driving,BLOCK,FORK_LOCK,courseTime,flight,fall,sideGate,action} from './rules.js'
import {inside} from './scenery.js'

export const views=['CHASE','LOW CHASE','SIDE','FRONT','TRACKSIDE','AERIAL','COCKPIT','ORBIT']
const cuts={
  duel:[2,5,3],pass:[2,3,5],jump:[2,5],fork:[5,0],traffic:[3,0],boost:[1,0],
  rotor:[2,0],collapse:[3,2],tunnel:[6,1],impact:[2,5],critical:[0,1],crash:[2,7],
  field:[4,7,0,1,6,3,5,2],hero:[7]
}
// Read the next encounter on this pilot's own clock. Never change the course.
export function headline(p,t,track){
  const u=courseTime(p,t),i=Math.floor(Math.max(0,u)/BLOCK),b=track(i)
  const local=u-b.base
  if(p.flash>t)return 'impact'
  if(b.fork&&local>=FORK_LOCK-106&&local<FORK_LOCK+46)return 'fork'
  const gate=sideGate(b.gates.find(g=>g.tick>u-13)??track(i+1).gates[0],p.branch||p.choice)
  if(gate.tick-u<76){
    if(fall(gate.k))return 'jump'
    if(['traffic','collapse','rotor'].includes(gate.hazard))return gate.hazard
    if(action(gate.k)==='J')return 'jump'
  }
  if(p.air)return 'jump'
  if(driving(p,t)||p.pad>0&&t-p.padAt<42)return 'boost'
  if(p.threat&&p.threat.at-t<50)return 'critical'
  return 'field'
}
const weight={impact:95,jump:80,fork:75,traffic:79,collapse:80,rotor:78,boost:65,critical:60,tunnel:55,field:0}

// All cuts are local to the screen. Score at 7.5 Hz, except for an explicit
// request, a pilot disappearing, or the end of the race.
export function director(){
  let target,locked,cutAt,checkAt,lastLeader,shot,serial,force,previousCut,incident,quiet
  const shown=new Map(),rows=[]
  function reset(){
    target=null;locked=false;shot=null;cutAt=0;checkAt=-Infinity
    serial=quiet=0;lastLeader=null;previousCut=-Infinity;force=false;incident=null;shown.clear()
  }
  reset()
  function take(id,t,kind,mode){
    target=id
    if(mode==null){
      const list=cuts[kind],first=kind==='field'?quiet++%list.length:0
      mode=list[first]===shot?.mode?list[(first+1)%list.length]:list[first]
    }
    const sign=serial++%2?-1:1
    shot={id,mode,kind,start:t,sign}
    cutAt=Math.max(t,0)
    shown.set(id,t)
    return shot
  }
  function choose(live,t,direction){
    if(!live.length)return
    const i=Math.max(0,live.findIndex(q=>q.id===target))
    locked=true;force=false
    take(live[(i+direction+live.length)%live.length].id,t,'field',shot?.mode??0)
  }
  function evaluate(s,track,live,t){
    let best,lead=-Infinity,leader
    for(let i=0;i<live.length;i++){
      const p=live[i],row=rows[i]??={}
      row.p=p;row.d=flight(p,t,s.settings).d
      if(row.d>lead){lead=row.d;leader=p.id}
    }
    const pass=lastLeader!=null&&leader!==lastLeader&&live.some(p=>p.id===lastLeader)
    // Ties have no unique leader. Do not invent a pass on the starting grid.
    if(!live.some((p,i)=>p.id!==leader&&lead-rows[i].d<.08))lastLeader=leader
    for(let i=0;i<live.length;i++){
      const row=rows[i],p=row.p
      let kind=headline(p,t,track)
      if(kind==='field'&&(p.branch<0||!p.branch&&inside(row.d+21)))kind='tunnel'
      let score=weight[kind]
      if(p.shield===0&&s.settings.mode!=='hard')score=Math.max(60,score)
      if(p.id===leader)score=Math.max(40,score)
      const close=live.some((q,j)=>i!==j&&Math.abs(rows[j].d-row.d)<10&&
        !(q.branch*p.branch<0)&&(Math.abs(p.x-q.x)>.35||Math.abs(rows[j].d-row.d)>2))
      if(score<90&&pass&&lastLeader===leader&&p.id===leader){kind='pass';score=90}
      else if(close&&score<85){
        // Keep the event camera while framing a close pair.
        if(kind==='field'||kind==='tunnel'||kind==='critical')kind='duel'
        score=85
      }
      if(s.duel&&p.threat&&p.threat.at-t<45&&!p.shield)score=100
      row.kind=kind;row.priority=score
      row.score=score+(force?0:Math.min(96,(t-(shown.get(p.id)??-420))*.035))
      if(!best||row.score>best.score)best=row
    }
    return best
  }
  function program(s,track,live,t,external){
    const current=s.players.find(q=>q.id===target)
    const winner=s.closing!=null&&live.length===1?live[0]:null
    if(winner&&s.closing>=64){
      return shot?.kind==='hero'?shot:take(winner.id,t,'hero',7)
    }
    const remote=live.find(q=>q.id===external)
    if(remote&&s.closing==null&&target!==remote.id)return take(remote.id,t,'field',0)
    // Stay on the wreck through the blast, including the delayed fall into a pit.
    if(!force&&current?.exit!=null&&t-current.exit<(winner?64:fall(current.cause)?crashHold(current):42)){
      if(shot.kind!=='crash')take(current.id,t,'crash',shot.mode===6?0:2)
      return shot
    }
    if(!live.length)return shot
    if(!force&&current&&current.exit==null&&t>=cutAt-2&&t<checkAt&&!winner)return shot
    checkAt=t+8
    if(!force&&shot&&(!locked||winner)&&(!remote||winner)){
      const crash=s.players.find(q=>q.exit!=null&&t>=q.exit&&t-q.exit<8&&q.id!==incident)
      if(crash&&(winner||t-previousCut>120)&&(!current?.air||winner)){
        incident=crash.id;previousCut=t
        return take(crash.id,t,'crash',2)
      }
    }
    if(locked&&!force){
      if(!current||current.exit!=null)return take(live[0].id,t,'field',shot?.mode??0)
      if(shot.mode===4&&shot.passed&&t-cutAt>220&&!current.air)return take(current.id,t,'field',4)
      return shot
    }
    if(winner&&current?.id===winner.id)return shot
    const best=evaluate(s,track,remote?[remote]:live,t)
    const age=t-cutAt
    const important=best.priority>=90||best.kind!==shot?.kind&&['fork','jump','collapse','rotor','traffic','boost','tunnel'].includes(best.kind)
    const due=age>=240+(serial%4)*60||shot?.mode===4&&age>78||important&&age>126
    if(!force&&current&&current.exit==null&&(current.air||!due||s.closing!=null))return shot
    force=false
    const kind=best.kind==='field'&&!shot?'critical':best.kind
    return take(best.p.id,t,kind)
  }
  return {
    reset,choose,program,
    get manual(){return locked},
    angle(t,dir){
      if(!shot)return
      locked=true;force=false
      take(target,t,'field',(shot.mode+dir+views.length)%views.length)
    },
    highlight(){force=true;locked=false;checkAt=-Infinity},
    toggle(t){locked=!locked;force=false;cutAt=t;checkAt=t},
    get shot(){return shot}
  }
}
