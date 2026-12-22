import {angle,drive,advanceCoinPose} from './track.js'
import {interpolateCamera} from './camera.js'

// One server step is 1/60 s. Prediction is bounded to 100 ms. Advance
// the lower bound on packet arrival, never on a display refresh.
export function raceTimeline(){
  let current,previous,received,floor
  function time(now){
    return Math.max(floor,current.tick+Math.min(6,Math.max(0,now-received)*.06))
  }
  function accept(state,now){
    if(state.phase!=='running'||state.next){
      current=previous=null
      return
    }
    if(!current||current.round!==state.round||state.tick<current.tick){
      previous=null
      floor=state.tick
    }else if(current.tick===state.tick){
      // A connection change can rebroadcast the same simulation step.
      current=state
      return
    }else{
      floor=Math.max(state.tick,time(now))
      previous=current
    }
    current=state
    received=now
  }
  function sample(now,road,driver,keys){
    const tick=time(now)
    const frames=tick-current.tick
    // Interpolate other karts one nominal broadcast interval behind.
    // Extra messages in a single step must not restart this interval.
    const blend=previous?Math.max(0,Math.min(1,(tick-3-previous.tick)/(current.tick-previous.tick))):1
    const players=current.players.map((p,i)=>{
      const q={...p},last=previous?.players[i]
      if(driver!=null&&driver===p.id){
        if(p.online&&current.tick>=0&&!p.dnf&&p.finish==null&&p.duelAge==null){
          for(let j=0;j<Math.floor(frames);j++)drive(q,keys,road,current.settings.cc)
          const f=frames%1
          if(f){
            const next={...q}
            drive(next,keys,road,current.settings.cc)
            pose(q,q,next,f)
          }
        }
      }else if(last&&last.id===p.id&&last.online===p.online&&blend<1){
        pose(q,last,p,blend)
      }
      if(p.online&&!p.dnf&&p.finish==null&&p.duelAge==null&&frames>=1)advanceCoinPose(q,Math.floor(frames))
      return q
    })
    return {players,signalTick:Math.floor(tick)}
  }
  return {accept,sample}
}

function pose(out,a,b,f){
  out.camera=interpolateCamera(a.camera,b.camera,f)
  if(a.shellView!=null&&b.shellView!=null)out.shellView=a.shellView+angle(b.shellView-a.shellView)*f
  out.x=a.x+(b.x-a.x)*f
  out.y=a.y+(b.y-a.y)*f
  out.dir=a.dir+angle(b.dir-a.dir)*f
}
