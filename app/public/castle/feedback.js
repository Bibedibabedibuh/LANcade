import {halo} from './indicators.js'
import {smoke} from './ruins.js'
import {effect} from './art.js'
import {heroColor} from './rules.js'

// Keep flashes local to the current view. An initial snapshot is never a hit.
export function updateAlerts(alerts,previous,team,tick){
 for(const [id,until] of alerts)if(until<=tick)alerts.delete(id)
 if(!previous)return
 if(team.hp<previous.hp)alerts.set(null,tick+30)
 for(const h of team.heroes){
  if(h.hp<previous.heroes.find(a=>a.id===h.id)?.hp)alerts.set(h.id,tick+16)
 }
}
export function outline(c,x,y,width,height,color,scale){
 c.save()
 const stroke=Math.max(1,Math.round(scale*2))/scale
 c.lineWidth=stroke
 c.strokeStyle=color
 c.strokeRect(Math.round(x-width/2),Math.round(y-height/2),Math.round(width),Math.round(height))
 c.restore()
}
export function fortFire(c,end,hp,max,time){
 if(hp<=0||hp*4>=max*3)return
 // The local atlas has six frames of fire. Spread the blaze across the roof
 // at half health and offset its animation at each additional ignition point.
 const heavy=hp*2<max,frame=Math.floor(time/115)
 const blaze=(x,y,r,offset)=>halo(c,end.x+x,end.y+y,r*(1+.08*Math.sin(time*.021+offset)),'#ff630d',.68)
 smoke(c,end.x-30,end.y-70,time,0)
 if(heavy){smoke(c,end.x+33,end.y-71,time,1);smoke(c,end.x,end.y-104,time,2)}
 blaze(-30,-61,heavy?49:38,0)
 if(heavy){blaze(33,-62,48,2);blaze(0,-94,56,4)}
 effect(c,19,frame%6,end.x-30,end.y-61,heavy?80:56)
 if(heavy){
  effect(c,19,(frame+2)%6,end.x+33,end.y-62,76,true)
  effect(c,19,(frame+4)%6,end.x,end.y-94,90)
 }
}
export function drawSignals(c,t,tick,small,sx,sy,reduced){
 if(!t.signals?.length)return
 c.save()
 for(const p of t.signals){
  const age=tick-p.tick
  if(age<0||tick>=(p.until??p.tick+50))continue
  const owner=t.heroes.find(h=>h.slot===(p.helper??p.slot))
  if(!owner)continue
  const phase=reduced?0:(age%10)/10
  const x=p.x*sx,y=p.y*sy,r=(small?6:23)*(1+phase)
  c.globalAlpha=reduced?1:1-phase*.65
  c.beginPath()
  if(p.kind==='help'){c.moveTo(x,y-r);c.lineTo(x+r,y+r);c.lineTo(x-r,y+r)}
  else if(p.kind==='build')c.rect(x-r,y-r,2*r,2*r)
  else{c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y)}
  c.closePath()
  c.strokeStyle='#16120e';c.lineWidth=small?4:6;c.stroke()
  c.strokeStyle=heroColor(owner);c.lineWidth=small?2:4;c.stroke()
  c.fillStyle='#ffed87';c.fillRect(x-2,y-2,4,4)
 }
 c.restore()
}

// Pulses point towards the keep and follow the camera while the alarm lasts.
export function dangerEdges({left,top,w,h,depth},end){
 if(depth){
  const {x,y,k}=depth.project(end.x,end.y)
  return dangerEdges({left:0,top:0,w:depth.w*depth.scale/k,h:depth.h*depth.scale/k},{x:x/k,y:y/k})
 }
 const sides=[]
 if(end.x+85<left)sides.push(3)
 if(end.x-85>left+w)sides.push(1)
 if(end.y+42<top)sides.push(0)
 if(end.y-122>top+h)sides.push(2)
 return sides
}
export function siegeWarning(c,view,end,now,reduced){
 const sides=dangerEdges(view,end)
 if(!sides.length)return
 const {width:w,height:h}=c.canvas
 const depth=Math.min(68,Math.min(w,h)*.095)
 c.save()
 c.resetTransform()
 c.globalAlpha=reduced?.6:.48+.33*Math.cos(now*Math.PI/490)
 for(const edge of sides){
  c.save()
  c.translate([0,w,w,0][edge],[0,0,h,h][edge])
  c.rotate(edge*Math.PI/2)
  const fade=c.createLinearGradient(0,0,0,depth)
  fade.addColorStop(0,'#ff4533')
  fade.addColorStop(.12,'#fc1c0cbb')
  fade.addColorStop(.48,'#d5080759')
  fade.addColorStop(1,'#99000000')
  c.fillStyle=fade;c.fillRect(0,0,edge%2?h:w,depth)
  c.restore()
 }
 c.restore()
}
