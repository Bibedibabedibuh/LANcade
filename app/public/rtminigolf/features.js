// Server, trajectory preview and bot search all use the same fixed-step clock.
export function wave(u,tick){return Math.sin(tick*2*Math.PI/(u.period*120)+u.phase)}
export function interact(fly,c,p,hole,tick){
 const u=c.feature
 const {kind,x,y}=u,ox=p.x,oy=p.y
 if(kind==='rail'&&p.ride){
   const t=Math.min(1,++p.ride.step/u.duration),[a,b,d,f]=u.curve
   p.x=(1-t)**2*x+2*t*(1-t)*a+t*t*d
   p.y=(1-t)**2*y+2*t*(1-t)*b+t*t*f
   if(t<1)return ''
   const v=p.ride.speed/Math.hypot(d-a,f-b)
   p.vx=v*(d-a);p.vy=v*(f-b);p.inside=false;p.ride=null
   return 'unload'
 }
 if(kind==='lift'&&p.transit){
   if(p.wait>0){p.wait--;return ''}
 }
 if(kind==='dome'||kind==='sink'){
   const d=Math.hypot(ox-x,oy-y)
   if(d<u.r){
     const f=u.accel*(1-d/u.r)/u.r/120
     p.vx+=(ox-x)*f;p.vy+=(oy-y)*f
   }
 }
 if(kind==='tide'&&oy>y&&oy<y+u.h)p.vx+=(95+60*Math.sin(tick*Math.PI/240))/120
 if(kind==='glide'&&p.z>0)p.vz+=310/120
 const e=fly(p,hole,!!p.lit,tick)
 if(e==='water'||e==='tunnel'&&kind==='door')return e
 if((kind==='door'||kind==='glass')&&(ox<x)!==(p.x<x)&&Math.abs(p.y-y)<u.span){
   if(kind==='glass'&&p.broken)return e
   if(kind==='glass'&&p.z>=18){p.broken=true;return 'glass'}
   if(kind==='door'&&wave(u,tick)>-.1)return 'clear'
   p.x=ox;p.vx*=-.65
   return 'blocked'
 }
 if(kind==='lift'&&e==='tunnel'&&p.transit){
   const dwell=u.period*120
   p.wait=(dwell-tick%dwell)%dwell
   p.transit.duration=132
 }
 if(kind==='rail'&&!p.ride&&ox<x&&p.x>=x&&Math.abs(p.y-y)<u.r){
   p.ride={step:0,speed:Math.max(165,.74*Math.hypot(p.vx,p.vy))}
   p.inside=true;p.x=x;p.y=y
   return 'load'
 }
 if(kind==='switch'&&Math.hypot(p.x-x,p.y-y)<=u.r&&!p.lit){p.lit=true;return 'light'}
 if(kind==='ring'&&ox<x&&p.x>=x&&p.z>0&&Math.hypot(p.y-y,p.z-u.z)<u.r){
   p.vx*=1.06;p.vy*=1.06
   return 'ring'
 }
 if(kind==='shutter'||kind==='jaw'){
   const dx=kind==='shutter',a=dx?ox-x:oy-y,b=dx?p.x-x:p.y-y
   if((a<0)!==(b<0)){
     const q=dx?p.y-y:p.x-x
     if(Math.abs(q)<u.span){
       const shift=wave(u,tick)
       if(dx?Math.abs(q-u.amplitude*shift)<u.half:Math.abs(q)>u.half*(1+shift)){
         if(dx){p.x=ox;p.vx*=-.65}else{p.y=oy;p.vy*=-.65}
         return 'blocked'
       }
       return 'clear'
     }
   }
 }
 return e
}
