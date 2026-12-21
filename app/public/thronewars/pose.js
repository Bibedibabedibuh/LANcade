const tau=Math.PI*2
const durations=[420,490,545,480,455,620,370,740,490,440,530,600,450,460,620,540,650]
export const fallTimes=[970,1060,1250,830,1150,1230,940,1380,1250,1000,1220,1400,900,1020,1210,1140,1400]
export const typeOf=p=>p.cart?17:p.hero?8+p.hero.role:p.k
export const difference=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const direction=(x,y)=>Math.atan2(2*y,x)
// A small dead band at each boundary prevents alternating images when two
// soldiers sidestep each other. Weapons still track the continuous heading.
export function facingIndex(angle,previous){
  if(previous!=null&&Math.abs(difference(previous*tau/8,angle))<=tau/16+.07)return previous
  return (Math.round(angle*8/tau)%8+8)%8
}
export function aim(p,x,y,ms){
  if(!p||p.x==null||x==null||y==null)return
  p.attack=ms
  p.aim=direction(x-p.x,y-p.y)
}

// Follow the shortest arc. The accumulated travel vector filters out the
// small corrections applied when neighbours negotiate a crossing.
export function animate(p,ms,dt,dx,dy,target){
  const k=typeOf(p),step=Math.hypot(dx,dy)
  const duration=durations[k]??0
  const attacking=ms-p.attack<duration
  const speed=step/Math.max(1,dt)
  if(speed>.001){
    p.movingUntil=ms+85
    p.travel=(p.travel??0)+Math.min(step,dt*.06)
    const w=1-Math.exp(-dt/84)
    p.vx=(p.vx??0)*(1-w)+dx/step*w
    p.vy=(p.vy??0)*(1-w)+dy/step*w
  }
  const moving=ms<p.movingUntil
  const look=target?.x!=null?direction(target.x-p.x,target.y-p.y):null
  const fallback=p.face===-1?Math.PI*.85:Math.PI*.15
  const course=moving&&Math.hypot(p.vx,p.vy)>.18?direction(p.vx,p.vy):p.angle??fallback
  const goal=attacking?p.aim:look??course
  const turn=Math.min(tau/8,dt*(attacking ? .018 : (k===5||k===7||k===17) ? .006 : .010))
  if(p.angle==null)p.angle=goal
  const delta=difference(p.angle,goal)
  p.angle=(p.angle+Math.max(-turn,Math.min(turn,delta))+tau)%tau
  p.facingIndex=facingIndex(p.angle,p.facingIndex)
  p.walk=moving&&!attacking
  p.mode=attacking?'attack':moving?'walk':'idle'
  p.phase=attacking?Math.max(0,ms-p.attack)/duration:moving?((p.travel??0)/(k===2?14:k===5||k===7?29:9))%1:0
}

export function falling(p,ms){
  const t=(ms-p.fell)/fallTimes[typeOf(p)]
  return {...p,mode:'fall',walk:false,phase:Math.max(0,Math.min(1,t))}
}
