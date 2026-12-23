import {angle,drive,advanceCoinPose,beginCoinStep,applyShellLoss} from './track.js'
import {interpolateCamera} from './camera.js'

// One server step is 1/60 s. Prediction is bounded to 100 ms. Advance
// the lower bound on packet arrival, never on a display refresh.
export function raceTimeline(){
  let current,previous,received,floor,displayAt,displayTick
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
      displayAt=undefined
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
    let tick=time(now)
    // Keep a fraction of a frame of headroom for early packets. Correct
    // phase gradually, staying within the same six-step prediction budget.
    if(current.settings?.preset&&current.tick>=0){
      const target=Math.min(current.tick+6,tick+.5)
      const dt=now-displayAt
      if(dt>=0&&dt<150){
        const running=displayTick+dt*.06
        const eased=running+(target-running)*(1-Math.exp(-dt/90))
        tick=Math.min(current.tick+6,Math.max(current.tick,displayTick,eased))
      }else tick=target
      displayAt=now;displayTick=tick
    }
    const frames=tick-current.tick
    const steps=Math.floor(frames)
    // Interpolate other karts one nominal broadcast interval behind.
    // Extra messages in a single step must not restart this interval.
    const blend=previous?Math.max(0,Math.min(1,(tick-3-previous.tick)/(current.tick-previous.tick))):1
    const players=current.players.map((p,i)=>{
      const q={...p},last=previous?.players[i]
      const local=driver!=null&&driver===p.id
      const active=p.online&&!p.eliminated&&current.tick>=0&&!p.dnf&&p.finish==null&&p.duelAge==null
      // Rotate at the rendered pose time instead of the packet rate.
      if(active&&p.item>=4&&p.item<=7)q.orbitTick=local?tick:current.tick
      // Only replay losses already scheduled by the host. P2 samples
      // the contact debit inside beginCoinStep, after the P1 latch.
      const pending=active&&(p.lostCoin||p.shellLoss)&&current.coinPhase!=null
      if(active&&steps){
        if(p.hudCoins!=null)q.hudCoins=p.coins
        if(pending){
          beginCoinStep(q,current.panelPhase^1,(current.coinPhase+1)%12)
          if(!local)applyShellLoss(q)
        }
        advanceCoinPose(q,steps-(pending?1:0))
      }
      if(local&&active){
        // The wire rounds x, y and route distance independently to 4
        // decimals. Recover the exact centreline before predicting a
        // flight, or each packet triggers a new lateral approach.
        if(p.rocket&&p.side===0&&frames>0){
          const point=road.at(p.s)
          if(Math.hypot(point.x-p.x,point.y-p.y)<.00013){
            q.x=point.x;q.y=point.y
            q.dir=q.heading=point.dir
          }
        }
        for(let j=0;j<steps;j++){
          if(j&&p.hudCoins!=null)q.hudCoins=q.coins
          drive(q,keys,road,current.settings.cc)
        }
        const f=frames%1
        if(f){
          const next={...q}
          drive(next,keys,road,current.settings.cc)
          pose(q,q,next,f)
        }
      }else if(!local&&last&&last.id===p.id&&last.online===p.online&&blend<1){
        pose(q,last,p,blend)
        if(q.orbitTick!=null)q.orbitTick=previous.tick+(current.tick-previous.tick)*blend
        // Sprite and spectator HUD follow the same delayed pose.
        if(!!last.rocket!==!!p.rocket&&tick-3<p.rocketChanged)q.rocket=last.rocket
      }
      if(!local&&pending&&steps>1&&p.hudCoins!=null)q.hudCoins=q.coins
      return q
    })
    const objects=current.objects?.map(o=>{
      if(!previous||blend>=1||o.serial==null)return o
      const old=previous.objects?.find(a=>a.serial===o.serial&&a.kind===o.kind)
      if(!old||Math.hypot(old.x-o.x,old.y-o.y)>32)return o
      const copy={...o}
      for(const field of ['x','y','viewX','viewY','viewLift','flight','z','age']){
        if(Number.isFinite(old[field])&&Number.isFinite(o[field]))
          copy[field]=old[field]+(o[field]-old[field])*blend
      }
      return copy
    })
    return {players,objects,renderTick:tick,signalTick:Math.floor(tick)}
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
