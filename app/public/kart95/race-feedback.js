import {unit,scale} from './physics.js'
import {hornRadius} from './item-input.js'

// ETA in simulation ticks. Use route distance to reject a parallel straight
// and actual velocity to reject a red shell already moving away.
export function threats(objects,p,road,yaw=p?.dir){
  if(!p||p.finish!=null||p.dnf||p.ghost||p.star||p.rocket||p.rescue)return []
  const alerts=[]
  const cos=Math.cos(p.dir),sin=Math.sin(p.dir)
  const rightX=-Math.sin(yaw),rightY=Math.cos(yaw)
  for(const o of objects){
    const blue=o.kind===12
    if(o.life<=0||o.flight!=null||o.back||(!blue&&o.kind!==17&&o.kind!==6)||(o.lock||o.target)!==p.n)continue
    const x=o.x-p.x,y=o.y-p.y,d=Math.hypot(x,y)
    let eta
    if(blue){
      if(!o.lock)continue
      eta=o.life
    }else{
      const gap=road.arena||o.s==null?d:p.s-o.s
      if(Math.abs(gap)>115||d>115||gap<-6)continue
      const vx=o.kind===6?2.35*Math.cos(o.dir):o.vx*unit
      const vy=o.kind===6?2.35*Math.sin(o.dir):o.vy*unit*(road.mirror?-1:1)
      const closing=(-(x*vx+y*vy)+(x*cos+y*sin)*p.v*unit/scale)/Math.max(.1,d)
      if(!(closing>0))continue
      eta=Math.max(0,Math.max(d,gap)-1.8)/closing
      if(eta>48)continue
    }
    // The camera lags behind steering. Only the screen direction uses
    // its yaw. Closing speed and the horn window stay in world space.
    const offset=x*rightX+y*rightY
    const side=blue||Math.abs(offset)<.9?0:Math.sign(offset)
    const above=blue||!side&&x*rightY-y*rightX>0
    alerts.push({serial:o.serial,blue,eta,side,above,horn:p.item===15&&d<=hornRadius})
  }
  return alerts.sort((a,b)=>a.eta-b.eta)
}

export const liveDriver=p=>!p.eliminated&&!p.dnf&&p.finish==null&&p.duelAge==null&&p.online!==false
export function closestDuel(players){
  const active=players.filter(liveDriver).sort((a,b)=>b.s-a.s)
  let gap=Infinity,driver=active[0],rival
  for(let i=1;i<active.length;i++){
    const a=active[i-1],b=active[i]
    if(a.rescue||b.rescue||a.s-b.s>=gap)continue
    driver=b;rival=a;gap=a.s-b.s
  }
  return {driver,rival}
}
