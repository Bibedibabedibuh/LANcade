import {advanceDriver,DRIFT,cancelDrift,GAS,BRAKE,LEFT,RIGHT,REVERSE} from './track-core.js'
import {vector,scale,clearMotion,followDrift} from './physics.js'

import {driftThresholds} from './item-catalog.js'
export function updateDrift(p,keys,steer,landed=false){
  if(p.driftTurbo===false&&!p.driftControl){cancelDrift(p);return}
  if(p.turbo>0){
    p.turbo--
    if(!p.turbo)p.turboLevel=0
  }
  if(p.spin||p.rocket||p.rescue||p.v<=7||p.impact&&p.impact<=8||p.shellWait||p.bananaWait||p.trapLock){
    cancelDrift(p)
    return
  }
  // The air counter reaches zero before rampMotion resolves touchdown.
  // A shallow-water skip uses its own vertical velocity, not that counter.
  const grounded=!p.air&&!p.rampZ&&!p.lowRamp&&p.skipV==null
  if(!(keys&DRIFT)){
    if(p.drift&&!p.push&&!p.kartSpin&&!p.impact){
      // End the extension, not the tyre slip. SNES Drift_control still
      // processes steering, slip and body lean on the release tick.
      p.snesReady=false
    }
    if(p.spark&&grounded&&p.driftTurbo!==false){
      if(p.gridS!=null)p.drifts=(p.drifts||0)+1
      const duration=[0,30,90,150][p.spark]
      if(duration>=p.turbo||!p.turbo){
        p.turbo=duration;p.turboLevel=p.spark
      }
    }
    delete p.driftInput
    delete p.driftBend
    p.drift=false;p.driftDir=p.charge=p.spark=0
    return
  }
  if(!p.driftDir&&steer)p.driftDir=steer
  p.drift=!!p.driftDir
  if(!p.drift)return
  // 0 = steering into the turn, 512 = neutral, 1024 = countersteer.
  // Leave the initial hop alone. Only the radius is filtered, never
  // the button edge, spark timing or direction at release.
  if(p.driftBend!=null||steer!==p.driftDir||grounded&&!landed){
    const target=(1-steer*p.driftDir)*512
    // Two stages ease both the start and end of each steering change.
    p.driftInput=followDrift(p.driftInput??0,target,4)
    p.driftBend=followDrift(p.driftBend??0,p.driftInput,5)
  }
  if(p.driftTurbo===false||!grounded||landed||!steer&&Math.abs(p.turn)<.08)return
  const [,blue,orange,pink]=driftThresholds
  p.charge=Math.min(pink,(p.charge||0)+(steer===p.driftDir?5:2))
  p.spark=p.charge>=pink?3:p.charge>=orange?2:p.charge>=blue?1:0
}
// Leave room for steering after the autopilot releases. The route itself
// crosses jumps, water and walls, so probe the outgoing tangent as well.
function rocketLanding(p,road){
  const dx=Math.cos(p.dir),dy=Math.sin(p.dir)
  const y=p.y+(road.mirror?.4:-.4)
  for(let i=0;i<=16;i++){
    const tile=road.surface(p.x+i*dx,y+i*dy)
    if(tile>=128||tile>=32&&tile<64)return false
  }
  return true
}

function autopilot(p,road,keys){
  cancelDrift(p);clearMotion(p)
  // Spend part of the flight speed closing the lateral gap. Advancing
  // by the full speed while still off course can keep the target ahead
  // indefinitely on a straight, or skip a nearby finish stripe.
  const here=road.at(p.s)
  const joining=Math.hypot(p.x-here.x,p.y-here.y)>1e-8
  p.s+=joining?1.7:2.45
  const target=road.at(p.s)
  const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)
  if(joining&&d>2.45){
    p.x+=dx*2.45/d;p.y+=dy*2.45/d
    p.dir=Math.atan2(dy,dx)
    p.side=(p.y-target.y)*Math.cos(target.dir)-(p.x-target.x)*Math.sin(target.dir)
  }else{
    Object.assign(p,target)
    p.side=0
  }
  road.updateZone?.(p)
  p.heading=p.dir;p.turn=p.rack=0;p.v=44
  p.held=keys
  if(p.rocket===1){
    if(rocketLanding(p,road))vector(p,Math.round(p.v/scale))
    else {p.rocket++;p.shield=Math.max(p.shield,62)}
  }
}

const extensions=Object.freeze({autopilot,updateDrift})
export function drive(p,keys,road,cc,onCoin){
  if(p.draftBoost){
    if(!(keys&GAS)||keys&(BRAKE|REVERSE)||p.spin||p.impact||p.rescue||p.water||p.rocket||p.boost)p.draftBoost=0
    else p.draftBoost--
  }
  const backing=!!(keys&REVERSE)
  const speed=p.reverseSpeed||0
  // Keep the normal displacement, surface, contact and rescue pass. Reverse
  // only changes the vector prepared for the next step once braking ends.
  if(backing)keys=(keys&~GAS)|BRAKE
  const steer=Number(!!(keys&RIGHT))-Number(!!(keys&LEFT))
  const facing=p.dir
  advanceDriver(p,keys,road,cc,onCoin,extensions)
  if(!speed&&!backing)return
  if(p.rescue||p.water||p.waterExit||p.spin||p.impact||p.air||p.bump||p.boost||
     p.turbo||p.rocket||p.crush||p.contactLock||p.shellWait||p.trapLock||p.rampZ){
    delete p.reverseSpeed
    return
  }
  if(!speed&&p.v>1)return
  const reverse=backing?Math.min(288,speed+8):Math.max(0,speed-(keys&(GAS|BRAKE)?32:16))
  if(reverse)p.reverseSpeed=reverse
  else delete p.reverseSpeed
  p.v=reverse*scale;p.force=0;p.rack=0
  p.dir=p.heading=facing-steer*reverse*.00011
  vector(p,-reverse)
}
