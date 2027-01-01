import {laneDuration,smooth} from './rules.js'

// Render time is in 60 Hz simulation ticks. Integrate a critically damped
// spring against the line between samples, including the target's velocity.
// The same ramp therefore has the same response at 30 and 60 fps.
export function followLane(rate){
  let value,prior,velocity=0
  return function sample(target,dt,reset){
    if(reset||prior==null){
      velocity=0
      return value=prior=target
    }
    if(dt<=0)return value
    const speed=(target-prior)/dt,lag=2*speed/rate
    const error=value-prior+lag,slope=velocity-speed+rate*error
    const decay=Math.exp(-rate*dt)
    velocity=speed+(velocity-speed-rate*slope*dt)*decay
    prior=target
    value=target-lag+(error+slope*dt)*decay
    return value
  }
}

// Keep the authoritative lane for collisions, scoring and the scanner.
// The chassis follows closely, while the nose and wings settle more slowly.
export function laneMotion(){
  const slide=followLane(1.95),bank=followLane(1)
  let warp
  return function update(model,p,dt,reset,fraction=0,speed=0){
    let u=p.sweep||0,x=p.x
    // Prediction stops at a whole tick. Sample only the remaining fraction
    // of this lane change, never the next buffered command.
    if(fraction>0&&p.from!=null&&p.x!==p.to&&p.exit==null){
      u=Math.min(1,u+fraction/laneDuration(p,speed))
      x=p.from+(p.to-p.from)*smooth(u)
    }
    const steer=p.to===p.x||p.merge?0:Math.sign(p.to-p.x)*4*u*(1-u)
    reset=reset||p.warp?.at!==warp
    warp=p.warp?.at
    model.turn=bank(steer,dt,reset)
    model.laneTarget=x
    model.laneX=slide(x,dt,reset)
    return p.exit==null?model.laneX:p.x
  }
}

// Share part of the hull's motion so it never darts across the screen
// while the more distant chase camera catches up.
export function chaseLane(){
  const pan=followLane(.4)
  return (model,dt,reset)=>.45*model.laneX+.55*pan(model.laneTarget,dt,reset)
}
