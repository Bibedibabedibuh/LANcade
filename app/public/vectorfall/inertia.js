import {clamp,height,HZ,JUMP} from './rules.js'

// Integral of exp(-drag*t), in seconds. Analytic sampling avoids simulation
// steps on a late spectator cut and gives the same paths at 30 and 60 Hz.
const integral=(drag,t)=>-Math.expm1(-drag*t)/drag

export function coast(f,p,kph,mass,relative){
  const c=f.c,t=f.real/HZ
  const speed=kph/3.6
  // Enter slow motion continuously. ds/dt is one at contact, including
  // hits between two server ticks. The result remains in road metres.
  const s=.38*t+.62*integral(18,t)
  const normal=1-.56*Math.abs(c.pan)
  const transfer=clamp(.53*normal*mass/(mass+1)*relative/kph,.06,.64)
  const free=1-transfer
  // The collision impulse is spread over hull compression. The following
  // camera has no direct impact, coasts past the initial recoil and then
  // brakes harder to keep the fragments in view.
  f.travel=speed*(free*integral(2.15,s)+transfer*integral(36,s))
  const eye=speed*(free*integral(2.78,s)+transfer*integral(20,s))
  f.back=f.travel-eye
  f.speed=speed
  const vx=c.steer*360/(11-3*clamp((kph-180)/540,0,1))
  const width=(p.n||3)*2-1.25
  const side=vx*integral(9,s)-c.pan*transfer*speed*integral(11,s)*.21
  f.drift=clamp(p.x*4+side,-width,width)-p.x*4
  f.eyeSide=clamp(p.x*4+vx*integral(13,s),-width,width)-p.x*4
  const n=p.jumpTicks||JUMP
  const vy=p.air?(height(p)-height({air:Math.max(0,p.air-(p.low?Math.ceil(3*n/JUMP):1)),jumpTicks:n}))*HZ:0
  f.rise=clamp(vy,-10,10)*integral(6,s)
  f.splitTime=Math.max(0,(f.age-2.4)/HZ)
  // Hot gas slows sooner than metal. Leave a short plume along the path.
  f.trail=Math.min(2.6,f.travel*.16)*clamp((f.age-5)/19,0,1)
}

// The ship's parent already travels with the centre of mass. Apply only
// the relative throw and drag in local space (+Z points to the rear).
// Allow a single restitution impulse at deck height, then slide to rest.
export function nacelleOffset(out,f,side){
  return debrisOffset(out,f,side*3.7,1.48+side*.27,-.052+.014*side,.35)
}
export function debrisOffset(out,f,vx,vy,drag,clearance){
  const t=f.splitTime
  const h=Math.max(.08,f.lift-clearance)
  const g=9.81,landing=(vy+Math.sqrt(vy*vy+2*g*h))/g
  const ground=Math.max(0,t-landing)
  const air=Math.min(t,landing),time=air+integral(5,ground)
  const y=ground?Math.max(0,ground*((g*landing-vy)*.34-.5*g*ground))-h:t*(vy-.5*g*t)
  const slide=integral(1.05,time)
  const lag=f.travel*drag*(1-Math.exp(-2.8*time))+Math.min(3,f.travel*.095)*(1-Math.exp(-7*ground*ground))
  return out.set(vx*slide,y,lag)
}
