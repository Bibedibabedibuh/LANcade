import {HZ,jumpStatus} from './rules.js'

// Local, per flight. The world still advances on server ticks. A prediction
// can change its launch tick on acknowledgement, but must not replay its ring.
export function springFeedback(){
  let attempt,ring
  function reset(){attempt=ring=null}
  function press(seq,now){attempt={seq,at:now}}
  function answer({seq,status},now){
    if(attempt?.seq!==seq||attempt.status)return
    attempt.status=status
    attempt.answered=now
  }
  function sample(now,p,t){
    let mark,hold=false,ringAge
    if(attempt){
      const {seq,at,status,answered}=attempt
      if(!status||status==='double'){
        // A successful reply can precede the snapshot that spends the charge.
        hold=p.seq<seq&&now-at<100
        if(hold)mark='press'
        else attempt=null
      }else if(now-answered>=150)attempt=null
      else if(jumpStatus(p,t)===status)mark=status
      // The reply can precede the snapshot that explains a rejection, e.g.
      // two presses straddling a launch. Do not lose that second verdict.
      else if(p.seq>=seq)attempt=null
    }
    if(p.type==='double'){
      const age=Math.max(0,t-p.launch)
      if(ring?.jumps!==p.jumps)ring={jumps:p.jumps,start:now-age*1000/HZ}
      ringAge=Math.max(age,(now-ring.start)*HZ/1000)
      ring.start=now-ringAge*1000/HZ
    }
    return {hold,mark,ringAge}
  }
  return {press,answer,sample,reset}
}

export const contactTicks=9
export function recentContact(p,t){
  return p.impact&&t>=p.bump&&t-p.bump<contactTicks&&!p.reset&&!p.pipe&&!p.cannon&&
    p.finish==null&&!p.dnf
}
