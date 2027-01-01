import {checkpoints,ramps} from './physics.js'

// Use the full speed along the slope and the same approach as the course hint.
export const tunnelLimit=83
export function tunnelSpeed(p){
  const kmh=Math.hypot(p.vx,p.vy)*3.6
  const approach=p.x>=checkpoints[4]&&p.x<ramps[4].end
  const brake=approach&&kmh>tunnelLimit&&p.grounded&&!p.crash&&!p.dnf&&p.out==null&&p.finish==null
  return {kmh,approach,brake}
}

// Feedback reads the confirmed rider. Input alone never awards a boost or trick.
export function interpolateRider(last,p,fraction){
  if(!last||last.id!==p.id||p.x<last.x||p.x-last.x>4||fraction===1)return p
  const value=k=>last[k]+fraction*(p[k]-last[k])
  const angle=p.angle-last.angle
  const pose={...p,x:value('x'),y:value('y'),angle:last.angle+fraction*Math.atan2(Math.sin(angle),Math.cos(angle))}
  // The new score is confirmed, but the interpolated wheels are still airborne.
  if(!last.grounded&&p.grounded&&!p.crash&&p.feedback!=='respawn'){
    pose.grounded=false
    pose.rotations=last.rotations
    pose.vy=last.vy
  }
  return pose
}

export function landingZoneText(p,english){
  if(p.precision==='hit'&&p.nitro>=100)return english?'On target! Tank full':'Zielzone! Tank voll'
  return p.precision==='hit'?'Zielzone! +20 Nitro':p.precision==='gravel'?'Kies!':''
}

export function nitroHint(rider,braking,english){
  if(rider.boost&&rider.grounded||rider.crash)return ''
  if(braking)return english?'Release brake':'Bremse lösen'
  const missing=30-Math.floor(rider.nitro)
  if(missing<=0)return ''
  return english?missing+' more needed':missing+(missing===1?' fehlt':' fehlen')
}

export function boostStarted(rider,previous){
  // Holding the button can restart the timer without a zero in between snapshots.
  return previous?.id===rider.id&&rider.boost>0&&rider.boostCount>previous.boostCount
}

export function turnBadge(rider,clock){
  if(!rider.rotations.length||rider.crash||rider.dnf||rider.out!=null||rider.finish!=null)return
  const landed=rider.grounded
  if(landed&&(rider.feedback!=='trick'||clock-rider.landedAt>=.45))return
  return {count:rider.rotations.reduce((sum,n)=>sum+Math.abs(n),0),
    back:rider.rotations.at(-1)>0,landed}
}
