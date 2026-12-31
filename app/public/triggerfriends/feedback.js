import {trace,clamp} from './rules.js'

// All preview rays use public map geometry only. Actual hits are drawn
// separately, from the server-filtered events of the current perspective.
export function sector(c,blocks,p,angle,spread,range,px,radial=false,grenade){
  const n=radial?64:spread>.07?20:8
  const ink=radial?(grenade===9?'#9bdefb':grenade===10?'#fff5b0':'#ffac60'):'#ffe19a'
  c.save();c.translate(p.x,p.y)
  function ray(a){
    const u=Math.cos(a),v=Math.sin(a)
    const r=grenade===9?range:trace(blocks,p.x,p.y,u,v,range)
    return [r*u,r*v]
  }
  c.beginPath()
  if(!radial)c.moveTo(0,0)
  for(let i=0;i<=n;i++)c.lineTo(...ray(angle+spread*(2*i/n-1)))
  c.closePath()
  c.fillStyle=radial?ink+'2b':'#ffce6119';c.fill()
  c.strokeStyle=radial?ink+'d9':'#ffe29e82'
  c.lineWidth=1.35/px;c.setLineDash([5/px,4/px]);c.stroke()
  if(!radial){
    const [x,y]=ray(angle)
    c.beginPath();c.moveTo(0,0);c.lineTo(x,y)
    c.setLineDash([8/px,5/px]);c.lineWidth=1.4/px;c.strokeStyle='#fff5c3cc';c.stroke()
    c.beginPath();c.arc(x,y,2.4/px,0,Math.PI*2);c.fillStyle=ink;c.fill()
  }
  c.restore()
}

export function tracerLine(c,p,end,age,px,offset=.7,pellet=false){
  if(age<0||age>=9||!end)return
  const dx=end.x-p.x,dy=end.y-p.y,len=Math.hypot(dx,dy)
  if(len<.08)return
  c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx))
  c.globalAlpha=clamp(1-age/9,0,1)*(pellet?.77:1)
  const start=Math.min(offset,len*.62)
  const trail=c.createLinearGradient(start,0,len,0)
  trail.addColorStop(0,'#ffb74455');trail.addColorStop(.72,'#ffdc83');trail.addColorStop(1,'#ffffee')
  c.lineCap='round';c.beginPath();c.moveTo(start,0);c.lineTo(len,0)
  c.strokeStyle='#ff892252';c.lineWidth=(pellet?3.5:6)/px;c.stroke()
  c.strokeStyle=trail;c.lineWidth=(pellet?1.15:2.1)/px;c.stroke()
  c.translate(len,0);c.beginPath()
  for(const a of [-1.12,-.54,.48,1.03]){
    c.moveTo(0,0);c.lineTo(-Math.cos(a)*7/px,Math.sin(a)*7/px)
  }
  c.lineWidth=1.25/px;c.strokeStyle='#ffe296';c.stroke();c.restore()
}
