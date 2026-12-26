// Dynamic poses are shared by rendering, server, preview and bot trajectories.
import {S} from './blue-courses.js'
import {insideLoop} from './workshop.js'
const tau=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const cycle=(o,t)=>((t/(120*Math.abs(o.period)))%1+1)%1
export function pose(o,t){
  const f=cycle(o,t),s=Math.sin(f*tau)
  if(o.k==='l'){
    const u=clamp(Math.min(4*f-1,4-4*f),0,1)
    return {...o,x:o.x+u*(o.u-o.x),y:o.y+u*(o.v-o.y),u}
  }
  if(o.k==='m')return {...o,x:o.x+s*o.dx,y:o.y+s*o.dy}
  if(o.k==='q')return {...o,a:clamp(Math.min(4*f-1,4-4*f),0,1)*Math.PI/2}
  if(o.k==='p'){
    const a=o.a+o.arc*Math.cos(tau*f)
    return {...o,x:o.x-Math.sin(a)*o.r,y:o.y+Math.cos(a)*o.r}
  }
  if(o.k==='r')return {...o,a:tau*t/(o.period*120)}
  return o
}
export function local(o,p){
  const a=o.a||0,u=Math.cos(a),v=Math.sin(a),dx=p.x-o.x,dy=p.y-o.y
  return [dx*u+dy*v,dy*u-dx*v]
}
export const within=(o,p)=>{
  const [x,y]=local(o,p)
  return Math.abs(x)<=o.w/2&&Math.abs(y)<=o.h/2
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function onTrack(c,p){
  let inside=false
  for(let i=0;i<c.land;i++)if(insideLoop(c.edges[i],p.x,p.y))inside=!inside
  return inside
}
export function ground(c,p){
  let drag=240
  for(const o of c.parts){
    if(!'iszudgfy'.includes(o.k)||!within(o,p))continue
    const a=o.a||0,u=Math.cos(a),v=Math.sin(a),[x]=local(o,p)
    if(o.k==='i')drag=96
    if(o.k==='s')drag=570
    if(o.k==='z')drag=740
    if(o.k==='f')drag=1200
    if(o.k==='g'){p.vx+=245*u/120;p.vy+=245*v/120}
    if(o.k==='y'){
      p.tipped=x>=0
      p.vx+=(p.tipped?280:-285)/120
    }
    if(o.k==='u'||o.k==='d'){
      const force=o.k==='u'?-285:265
      p.vx+=u*force/120;p.vy+=v*force/120
    }
  }
  return drag
}
function bounce(p,x,y,r,vx,vy){
  const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy)
  if(d>=r+14||d<.001)return false
  const u=dx/d,v=dy/d,dot=(p.vx-vx)*u+(p.vy-vy)*v
  if(dot>=0)return false
  p.vx-=1.62*dot*u;p.vy-=1.62*dot*v
  const cap=Math.min(1,900/Math.hypot(p.vx,p.vy))
  p.vx*=cap;p.vy*=cap
  p.x+=u*Math.min(6,r+14-d);p.y+=v*Math.min(6,r+14-d)
  p.slow=0
  return true
}
function repel(o,p,t){
  const b=pose(o,t),prev=pose(o,t-1)
  if(o.k==='r'){
    for(let i=0;i<o.count;i++){
      const a=b.a+i*tau/o.count,u=Math.cos(a),v=Math.sin(a)
      const d=clamp((p.x-o.x)*u+(p.y-o.y)*v,0,o.r-14)
      if(bounce(p,o.x+u*d,o.y+v*d,14,-v*d*tau/o.period,u*d*tau/o.period))return true
    }
  }else if(o.k==='p'){
    const u=(b.x-o.x)/o.r,v=(b.y-o.y)/o.r,d=clamp((p.x-o.x)*u+(p.y-o.y)*v,0,o.r)
    const vx=(b.x-prev.x)*120,vy=(b.y-prev.y)*120
    return bounce(p,b.x,b.y,15*S,vx,vy)||bounce(p,o.x+u*d,o.y+v*d,8,vx*d/o.r,vy*d/o.r)
  }else{
    const x=clamp(p.x,b.x-b.w/2,b.x+b.w/2),y=clamp(p.y,b.y-b.h/2,b.y+b.h/2)
    if(x===p.x&&y===p.y){
      p.x=b.x+Math.sign(-p.vx||1)*(b.w/2+14)
      p.vx*=-.65
      return true
    }
    return bounce(p,x,y,0,120*(b.x-prev.x),120*(b.y-prev.y))
  }
}
function carry(p,x,y,ticks,kind){
  p.convey={x,y,sx:p.x,sy:p.y,n:0,ticks,kind}
  p.inside=true;p.vx=p.vy=p.slow=0
  return 'load'
}
export function carried(c,p,t){
  const a=p.convey,f=Math.min(1,++a.n/a.ticks)
  if(a.kind==='wheel'){
    const o=c.parts.find(v=>v.k==='r'),angle=a.start+f*a.turn
    p.x=o.x+Math.cos(angle)*o.r*.83;p.y=o.y+Math.sin(angle)*o.r*.83
  }else{
    p.x=a.sx+(a.x-a.sx)*f;p.y=a.sy+(a.y-a.sy)*f
  }
  if(f<1)return ''
  p.x=a.x;p.y=a.y;p.inside=false;p.convey=null
  p.vx=a.vx||0;p.vy=a.vy||0
  return 'unload'
}
export function mechanisms(c,p,t,ox,oy){
  let event=''
  for(const o of c.parts){
    const k=o.k
    if(k==='w'){
      if(c.plan===34&&within(o,p)&&p.z>63)return 'water'
      if(!p.z&&within(o,p)){
        if(c.plan===25&&within(pose(c.parts.find(q=>q.k==='q'),t),p))continue
        return 'water'
      }
    }
    if(p.z>0)continue
    if(k==='e'&&dist(o,p)<o.r+10&&!p.lit){p.lit=true;event='light'}
    if(k==='v'&&ox<o.x&&p.x>=o.x&&Math.abs(p.y-o.y)<o.h/2){
      p.vx=685;p.vy*=.35;event='ring'
    }
    if(k==='a'&&dist(o,p)<o.r)return carry(p,...c.tee,78,'drain')
    if(k==='c'&&cycle(o,t)>.5&&within(o,p))return carry(p,o.x,54.5+209*S,42,'drop')
    if(k==='l'&&cycle(o,t)<.25&&within(o,p)&&Math.hypot(p.vx,p.vy)<(c.plan===39?580:48)){
      const n=Math.max(1,Math.round((.25-cycle(o,t))*o.period*120))
      const index=c.channels.findIndex(a=>a.platform===o)
      p.transit={index,step:-n,duration:Math.round(o.period*30),x:o.x,y:o.y,v:90,angle:0}
      p.vx=p.vy=p.slow=0;p.inside=true
      return 'load'
    }
    if(k==='r'&&c.plan===22&&dist(o,p)<o.r){
      const start=Math.atan2(p.y-o.y,p.x-o.x),bad=p.y>o.y+.84*o.r
      const end=bad?.75:-.75,turn=-((start-end+tau)%tau)
      carry(p,o.x+Math.cos(end)*o.r,o.y+Math.sin(end)*o.r,Math.max(1,Math.round(-turn*720/tau)),'wheel')
      Object.assign(p.convey,{start,turn,vx:235,vy:bad?207:-207})
      return 'load'
    }
    if(('mpr'.includes(k)||k==='T'&&(o.period?cycle(o,t)<.5:!p.lit))&&repel(o,p,t)){
      if(!onTrack(c,p)){p.x=ox;p.y=oy}
      event=k==='T'?'blocked':'blade'
    }
  }
  if(c.plan===39&&!onTrack(c,p))return 'water'
  return event
}
// A waiting player can be collected by a ferry or lose support on the
// swinging bridge. Re-evaluate only these timed surfaces while at rest.
export function wakeOnSurface(c,p,t){
  if(!c.parts||!p.shots||p.reset)return false
  for(const o of c.parts){
    if(o.k==='l'&&cycle(o,t)<.25&&within(o,p))return true
    if(o.k==='c'&&cycle(o,t)>.5&&within(o,p))return true
    if(o.k==='w'&&c.plan===25&&within(o,p)&&!within(pose(c.parts.find(q=>q.k==='q'),t),p))return true
  }
  return false
}
