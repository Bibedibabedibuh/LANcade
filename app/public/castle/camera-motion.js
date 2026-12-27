const ease=t=>t*t*t*(10+t*(-15+6*t))
const scrollMultiplier=2
export function glide(view,point,intro=false){
 if(view.reduced.matches){view.center(point);return}
 // The opening follows the last stretch of road towards the player's hero.
 const x=intro?point.x+78:view.x,y=intro?point.y-420:view.y
 view.travel={x,y,dx:point.x-x,dy:point.y-y,elapsed:0,duration:intro?1.65:1.9}
 view.x=x;view.y=y
 view.vx=view.vy=0
}
export function cameraMotion(v,dt,pan){
 const reduced=v.reduced.matches
 const key=code=>Number(v.keys.has('Arrow'+code))
 const dx=key('Right')-key('Left'),dy=key('Down')-key('Up')
 const k=630/Math.max(1,Math.hypot(dx,dy)),scale=v.scale||1
 const speed=scrollMultiplier*(globalThis.lcPersonal?.scroll??100)/100
 const x=speed*(dx*k+(pan?.x||0)/scale)
 const y=speed*(dy*k+(pan?.y||0)/scale)
 if(x||y)v.travel=null
 if(v.travel){
  const g=v.travel
  const t=reduced?1:Math.min(1,(g.elapsed+=dt)/g.duration)
  v.x=g.x+ease(t)*g.dx;v.y=g.y+ease(t)*g.dy
  if(t===1)v.travel=null
 }else{
  const step=(speed,target)=>{
   if(reduced||pan===false)return target
   const next=target+(speed-target)*Math.exp(-dt*(target?14:19))
   return Math.abs(next)<.5?0:next
  }
  v.vx=step(v.vx,x);v.vy=step(v.vy,y)
  v.x+=v.vx*dt;v.y+=v.vy*dt
 }
 if(v.targetPitch!=null){
  // Critically damped spring. Keep tilt velocity across repeated wheel events.
  const delta=v.pitch-v.targetPitch,rate=v.tiltRate||0
  if(reduced||Math.abs(delta)<.04&&Math.abs(rate)<1){
   v.pitch=v.targetPitch;v.targetPitch=null;v.tiltRate=0
  }else{
   const w=23,fall=Math.exp(-w*dt),b=rate+w*delta
   v.pitch=v.targetPitch+(delta+b*dt)*fall
   v.tiltRate=(rate-w*b*dt)*fall
  }
 }
}

export function shakeOffset(view,now){
 const s=view.shake
 if(!s||view.reduced.matches||now<s.start||now-s.start>=310)return
 const t=(now-s.start)/310
 const strength=s.size*(1-t)**2/(view.scale||1)
 return {x:Math.sin(t*29)*strength,y:Math.sin(t*47)*strength*.76}
}
