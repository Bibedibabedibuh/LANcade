import {R} from './courses.js'

// Unit quaternion in court coordinates. The visible pole (+Z) rolls toward
// the direction of travel. Compose rotations so banking never reorients the skin.
const upright=[0,0,0,1]
export function rollBy(q,dx,dy){
  const distance=Math.hypot(dx,dy)
  if(!distance)return q
  const half=distance/(2*R),s=Math.sin(half)/distance
  const a=-dy*s,b=dx*s,c=Math.cos(half),[x,y,z,w]=q
  const product=[c*x+a*w+b*z,c*y+b*w-a*z,c*z+a*y-b*x,c*w-a*x-b*y]
  const norm=Math.hypot(...product)
  return product.map(v=>v/norm)
}
export function orientation([x,y,z,w]=upright){
  return [
    1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),
    2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),
    2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)
  ]
}
export function trackRoll(last,p,state,reduced){
  const {round,hole,tick}=state
  const {x,y,rolling}=p
  const carried=!!(p.transit||p.ride||p.convey||p.reset)
  let q=upright
  if(last&&last.round===round&&last.hole===hole&&tick>=last.tick&&!reduced){
    q=last.q
    // Include the last few centimetres as the ball settles. Tee placement,
    // water resets and rides have no contact with the playing surface.
    if(!carried&&!last.carried&&(rolling||last.rolling)){
      q=rollBy(q,x-last.x,y-last.y)
    }
  }
  return {x,y,q,round,hole,tick,rolling,carried}
}
