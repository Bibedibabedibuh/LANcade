// Dynamic poses are shared by rendering, server, preview and bot trajectories.
import {S} from './blue-courses.js'
import {insideLoop} from './workshop.js'
const tau=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const cycle=(o,t)=>((t/(120*Math.abs(o.period)))%1+1)%1
export function pose(o,t){
  const f=cycle(o,t),s=Math.sin(f*tau)
  if(o.k==='l'){
    const u=clamp(Math.min(4*f-1,4-4*f),0,1)
    const z=4*u*(1-u)*(o.v>o.y?62:112)
    return {...o,x:o.x+u*(o.u-o.x),y:o.y+u*(o.v-o.y),u,z,scale:1+z/500}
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
// Signed distance in course units, positive towards the sand bank's centre.
// The noise is in local space, including on angled landing strips.
export function sandEdge(o,x,y){
  const a=o.w/2,b=o.h/2,u=x/a,v=y/b
  const phase=o.x*.13+o.y*.07
  const radius=Math.sqrt(u*u+v*v-.36*Math.min(1,u*u)*Math.min(1,v*v))
  const scale=Math.min(a,b)
  const bend=1.6*Math.sin(x*.038-y*.052+phase)
  const contour=6*Math.sin(.056*x+.033*y+phase)+5*Math.cos(.073*y-.021*x+bend)
    +3*Math.sin(.115*x+.141*y+phase+bend)+1.4*Math.cos(.34*y-.27*x+bend)
  const normal=Math.hypot(u/a,v/b)
  const distance=(1-radius)*Math.max(scale,Math.min(scale*2.5,radius/(normal||1)))
  return distance+contour*Math.min(1,scale/60)
}
// Shared by the cached surface, rolling resistance and ball occlusion.
// The irregular edge is in local coordinates so it follows rotated patches.
export function cover(o,x,y){
  const u=x*2/o.w,v=y*2/o.h
  if(o.k==='s'){
    if(Math.abs(u)>1.5||Math.abs(v)>1.5)return 0
    const f=clamp(.5+sandEdge(o,x,y)/18,0,1)
    return f*f*(3-2*f)
  }
  if(Math.abs(u)>1.24||Math.abs(v)>1.24)return 0
  const edge=Math.sqrt(u*u+v*v-.46*u*u*v*v)
  const phase=o.x*.07
  const ripple=Math.cos(x*.051+y*.082+phase)+Math.sin(y*.117-x*.037)
  const fringe=.097*Math.sin(x*.051+y*.061+ripple)+.084*Math.sin(y*.103-x*.033+phase)
    +.053*Math.sin(x*.18+y*.23+2*ripple)+.026*Math.cos(x*.47-y*.27+ripple)
  const f=clamp((1.12-edge+fringe)/.48,0,1)
  return f*f*(3-2*f)
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function onTrack(c,p){
  let inside=false
  for(let i=0;i<c.land;i++)if(insideLoop(c.edges[i],p.x,p.y))inside=!inside
  return inside
}
export function boardTilt(board,players,tilt=-1){
  let torque=0
  for(const p of players){
    if(!p.done&&!p.reset&&!p.dnf&&!p.inside&&!p.z&&within(board,p))torque+=local(board,p)[0]
  }
  // The left stop is counterweighted. The full swing takes 0.3 seconds.
  return tilt+clamp((torque>0?1:-1)-tilt,-1/18,1/18)
}
// Signed depth and downhill acceleration use the same cosine profile.
export function valley(x,y){
  if(Math.abs(y-132)>17||x<=143||x>=346)return [0,0]
  const phase=clamp(Math.min(x-143,346-x)/68,0,1)*Math.PI
  return [(Math.cos(phase)-1)/2,Math.sign(244.5-x)*Math.sin(phase)*270]
}
export function hatch(o,t){
  const f=cycle(o,t),u=clamp(Math.min(f-.5,1-f)*10,0,1)
  return 1-Math.cos(u*Math.PI/2)
}
function unsupported(o,p,t){
  return within(o,p)&&Math.abs(p.y-o.y)<hatch(o,t)*o.h/2
}
export function ground(c,p){
  let drag=240
  if(c.plan===4)p.vx+=valley((p.x-68)/S,(p.y-54.5)/S)[1]/120
  for(const o of c.parts){
    if(o.k==='i'||o.k==='z'||o.k==='s'){
      const density=cover(o,...local(o,p))
      if(density)drag=240+density*(o.k==='z'?500:o.k==='s'?720:-144)
      continue
    }
    if(!'udgfy'.includes(o.k)||!within(o,p))continue
    const a=o.a||0,u=Math.cos(a),v=Math.sin(a)
    if(o.k==='f'&&dist(o,p)<=o.r)drag=1200
    if(o.k==='g'){p.vx+=245*u/120;p.vy+=245*v/120}
    if(o.k==='y'){
      p.vx+=(p.tilt??-1)*282/120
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
    if(bounce(p,o.x,o.y,32,0,0))return true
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
  p.x=a.sx+(a.x-a.sx)*f;p.y=a.sy+(a.y-a.sy)*f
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
        if(c.plan===39&&c.channels.some(ch=>cycle(ch.platform,t)<.25&&within(ch.platform,p)))continue
        return 'water'
      }
    }
    if(p.z>0)continue
    if(k==='e'&&dist(o,p)<o.r+10&&!p.lit){p.lit=true;p.key=o.label;event='light'}
    if(k==='v'&&ox<o.x&&p.x>=o.x&&Math.abs(p.y-o.y)<o.h/2){
      p.vx=685;p.vy*=.35;event='ring'
    }
    if(k==='a'&&dist(o,p)<o.r)return carry(p,...c.tee,78,'drain')
    if(k==='c'&&unsupported(o,p,t))return 'fall'
    // Transport starts only after friction has stopped the ball on deck.
    // A fast crossing keeps all its speed and can run off the far edge.
    if(k==='l'&&cycle(o,t)<.25&&within(o,p)&&p.vx===0&&p.vy===0){
      const n=Math.max(1,Math.round((.25-cycle(o,t))*o.period*120))
      const index=c.channels.findIndex(a=>a.platform===o)
      p.transit={index,step:-n,duration:Math.round(o.period*30),x:p.x,y:p.y,v:0,angle:0}
      p.vx=p.vy=p.slow=0;p.inside=true
      return 'load'
    }
    const pinned=c.plan===2&&k==='m'&&!p.vx&&!p.vy
    if(('mpr'.includes(k)||k==='T'&&(o.period?cycle(o,t)<.5:!p.lit))&&repel(o,p,t)){
      // The shutter closes flush against a solid post. Guide a resting
      // ball towards the nearer side before the gap becomes narrower
      // than its diameter, preserving the speed imparted by the shutter.
      if(pinned&&!p.vx&&p.vy){
        p.vx=(p.x<=o.x?-1:1)*Math.abs(p.vy)*.5
        p.vy*=Math.sqrt(.75)
      }
      if(!onTrack(c,p)){p.x=ox;p.y=oy}
      event=k==='T'?'blocked':'blade'
    }
  }
  if(c.plan===39&&!onTrack(c,p))return 'water'
  return event
}
// Check moving arms against stationary balls too. The trial must not
// change the actual position or impart the collision impulse twice.
export function wakeOnSurface(c,p,t){
  if(!c.parts||!p.shots||p.reset)return false
  for(const o of c.parts){
    const moving=o.k==='m'||o.k==='p'||o.k==='r'&&dist(o,p)<o.r+14
    if(moving&&repel(o,{x:p.x,y:p.y,vx:0,vy:0},t))return true
    if(o.k==='l'&&c.plan===24&&cycle(o,t)<.25&&within(o,p))return true
    if(o.k==='c'&&unsupported(o,p,t))return true
    if(o.k==='w'&&c.plan===25&&within(o,p)&&!within(pose(c.parts.find(q=>q.k==='q'),t),p))return true
  }
  return false
}

