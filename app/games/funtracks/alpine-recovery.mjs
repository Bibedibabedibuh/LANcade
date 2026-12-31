import {angle,count,sample} from '../../public/funtracks/alpine.js'

// Type 3 in update_super_plot_object. The first half stays at the impact,
// the second carries the hidden car to a safe point above the road.
const duration=80,clearanceWait=18,slideTicks=12
const mix=(a,b,t)=>a+(b-a)*t
export function crash(p,x,y,z){
  const index=Math.min((p.laps+1)*count-1,Math.floor(p.index)+2)
  const target=sample(index)
  p.recovery={age:0,x,y,z,yaw:p.yaw,index,target}
  p.flight=p.leap=null
  p.flat=p.lift=p.drop=p.side=p.speed=p.boost=p.yawRate=p.joining=0
  p.skid=false
  p.mud=false
  p.shove=0
  p.crashes++
}

export function recover(p,drivers){
  const r=p.recovery
  if(r.slide>0&&--r.slide>0)return
  if(++r.age<duration)return
  // A car already descending has claimed its landing spot, even while
  // its model is too high to trip the normal vertical clearance check.
  const occupied=q=>drivers.some(o=>{
    if(o===p||o.out||o.place||o.recovery)return false
    const car=o.descent?sample(o.index):o
    return Math.abs(car.x-q.x)<120&&Math.abs(car.z-q.z)<120&&Math.abs(car.y-q.y)<120
  })
  if(occupied(r.target)){
    r.age=duration-1
    // Let passing traffic clear first. Never move a blocked driver ahead
    // of the intended reset or across the start line of the current lap.
    r.wait=(r.wait??0)+1
    if(r.wait<clearanceWait)return
    r.wait=0
    const first=Math.max(p.laps*count,r.index-12)
    for(let i=r.index-1;i>=first;i--){
      const target=sample(i)
      if(occupied(target))continue
      r.from=r.target
      r.slide=slideTicks
      r.index=i
      r.target=target
      break
    }
    return
  }
  p.index=r.index
  p.short=false
  p.branch=null
  p.yaw=r.target.yaw
  p.realign=true
  p.charge=100
  p.descent=1
  p.recovery=p.lastContact=null
}

export function recoveryPose(p){
  const {age,x,y,z,yaw,target,slide,from}=p.recovery
  if(slide){
    const u=1-slide/slideTicks,f=u*u*(3-2*u)
    p.yaw=angle(from.yaw+angle(target.yaw-from.yaw)*f)
    return [mix(from.x,target.x,f),mix(from.y,target.y,f)+250,mix(from.z,target.z,f)]
  }
  const t=Math.max(0,(age-40)/40)
  // Quantized S-curve in the horizontal plane, linear height and heading.
  const f=Math.round(200*t**2.15/(t**2.15+(1-t)**2.15))/200
  p.yaw=angle(yaw+angle(target.yaw-yaw)*t)
  return [mix(x,target.x,f),mix(y,target.y+250,t),mix(z,target.z,f)]
}

// Same transient mesh and positional audio slots as the other courses.
// Keep sounds for four ticks so a dropped network update cannot swallow them.
export const recoverySlots=total=>15*total+24
export function recoveryEffects(poses,start,total){
  const sounds=start+15*total
  let serial=0
  function clear(k){
    poses.fill(0,k+1,k+8)
    poses[k]=-1
  }
  for(let i=start;i<sounds+24;i++)clear(i*8)
  function sound(tick,x,z,id,level,rate=0){
    const k=(sounds+serial%24)*8
    poses.set([-802,x,id,z,level,rate,++serial,tick],k)
  }
  function expire(tick){
    for(let i=sounds*8;i<(sounds+24)*8;i+=8)if(poses[i]===-802&&tick-poses[i+7]>=4)clear(i)
  }
  function draw(p,tick){
    const r=p.recovery
    if(!r&&p.stars==null)return
    const age=r?.age
    if(age===0){
      sound(tick,r.x,r.z,36,57344,22000)
      p.stars=0
    }
    if(age===60){
      sound(tick,p.x,p.z,67,57344)
      p.stars=60
    }
    for(let j=0;j<15;j++){
      const k=(start+15*p.i+j)*8
      const phase=j*2.4+p.i+p.crashes
      if(age<60){
        const speed=2+j%5,h=5+j%6
        const x=r.x+Math.cos(phase)*speed*age,z=r.z+Math.sin(phase)*speed*age
        const y=r.y+age*(h-.175*age)
        poses.set([-300,x,y,z,age*(j*7-50),phase*570+age*34,age*(46-j*5),32+j*7],k)
        if(age===5+j*4&&j%3===0)sound(tick,x,z,40,16384)
      }else if(p.stars&&j<10){
        const t=60-p.stars
        poses.set([-302,p.x,p.y,p.z,phase*540,phase*880+t*54,phase*395+t*38,50+200*(1-t/60)**2],k)
      }else clear(k)
    }
    if(p.stars)p.stars--
    else if(!r)p.stars=null
  }
  return {draw,expire,sound}
}
