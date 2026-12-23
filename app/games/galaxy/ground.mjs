import {layout,mapTop,structures,batteries,stations,fleet} from '../../public/galaxy/sites.js'
import {H,openSpace,seekerKind} from '../../public/galaxy/rules.js'

const maps=Array.from({length:10},(_,i)=>layout(i))
// Sweep the obstacle's whole visible path against the slower background.
// For each pixel of flight, the map moves 0.8 pixels and the obstacle moves 1.
export function clearLane(p,x,y){
  if(!openSpace(p.stage))return false
  const start=mapTop(p.stage,p.scroll)+y*.8
  const overlaps=(cx,cy,w,h)=>Math.abs(cx-x)<w+22&&cy+h>=start-24&&cy-h<=start+H*.2+24
  if(maps[p.stage].some(a=>overlaps(a.x,a.y,structures[a.type].w,structures[a.type].h)))return false
  if(p.stage===8)return !stations.some(([x,y])=>overlaps(x,y,140,96))&&
    !fleet.some(([x,y,z])=>overlaps(x,y,z*12+4,z*43+10))
  if(overlaps(232,177,116,116))return false
  for(let i=0;i<6;i++){
    const cy=655+i*467
    const dx=Math.abs(x-220)
    if(Math.hypot(Math.max(0,dx-22),Math.max(0,start-24-cy,cy-start-H*.2-24))<150&&
       Math.hypot(dx+22,Math.max(Math.abs(start-24-cy),Math.abs(start+H*.2+24-cy)))>116)return false
  }
  return true
}
export function surface(p,t=0){
  if(p.mapSector!==p.sector||p.mapStage!==p.stage){
    p.mapSector=p.sector
    p.mapStage=p.stage
    p.surfaceTime=0
    p.sites=maps[p.stage].map(({type,x,y,patrol},i)=>({
      type,x,mapX:x,mapY:y,offset:0,patrol,id:-1-i,...structures[type],hitAt:-1,
      angles:batteries[type]?.mounts.map(()=>type==='ship'?-Math.PI/2:Math.PI),
      cooldown:.9+(i%4)*.26,nextGun:0,firedAt:-1
    }))
  }
  p.surfaceTime+=t
  const top=mapTop(p.stage,p.scroll)
  p.ground=[]
  for(const a of p.sites){
    if(a.hp>0&&a.patrol){
      // Independent from scroll, including during boss fights. Wrecks keep
      // their final world position when the hull stops moving.
      if(a.type==='ship'){
        const phase=p.surfaceTime*.68+(a.id%3===-1?Math.PI:0)
        a.x=a.mapX-Math.round(a.patrol*(1-Math.cos(phase))*.5)
        a.reverse=Math.sin(phase)<0
      }else{
        const phase=p.surfaceTime*1.14+a.id
        a.offset=Math.round(a.patrol*Math.sin(phase))
        a.reverse=Math.cos(phase)>0
      }
    }
    a.y=a.mapY+a.offset-top
    if(a.y+a.h<-12||a.y-a.h>H+70)continue
    a.visible=a.y+a.h>=0&&a.y-a.h<H
    p.ground.push(a)
  }
}
// Match the air projectile convention: zero points down and +pi/2 right.
export function groundFire(p,t,time,speed,rate,bolt){
  for(const a of p.ground){
    if(!a.angles||a.hp<=0||!a.visible)continue
    const {mounts,length,slew,interval}=batteries[a.type]
    a.cooldown=Math.max(0,a.cooldown-t)
    for(const [i,dx] of mounts.entries()){
      const x=a.x+dx
      const delta=Math.atan2(p.x-x,p.y-a.y)-a.angles[i]
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
      const angle=a.angles[i]+Math.max(-slew*t,Math.min(slew*t,turn))
      a.angles[i]=Math.atan2(Math.sin(angle),Math.cos(angle))
      if(p.dead||p.slow||a.cooldown||i!==a.nextGun||Math.abs(turn)>.065)continue
      if(a.y<a.h||a.y>H-25||Math.hypot(p.x-x,p.y-a.y)<62)continue
      bolt(p,x+Math.sin(angle)*length,a.y+Math.cos(angle)*length,angle,speed)
      a.firedAt=time
      a.firedGun=i
      a.nextGun=(i+1)%mounts.length
      a.cooldown=interval*rate
    }
  }
}
export function groundView(p){
  return p.ground.map(a=>{
    const row=[a.type,a.x,a.y,a.hp,a.hitAt,!!a.reverse]
    if(a.earned!==undefined)row.push(a.earned)
    if(a.hp>0&&a.angles){
      row.push(a.angles.map(angle=>Math.round(angle*1000)),a.firedGun??-1,a.firedAt)
      if(a.cooldown<.48&&a.visible&&!p.dead&&!p.slow&&Math.hypot(p.x-a.x,p.y-a.y)>62)
        row.push(a.nextGun,Math.round((.48-a.cooldown)*100))
    }
    return row
  })
}
// Carry fractional points between hits, including small single-shot kills.
export function combatPoints(p,base){
  const hundredths=base*(p.speedBonus||0)+(p.remainder||0)
  const extra=Math.round(hundredths/100)
  p.remainder=hundredths-extra*100
  p.score+=base+extra
  return base+extra
}
function strike(p,a,power,time){
  if(!a.visible||a.hp<=0)return
  a.hitAt=time
  a.hp=Math.max(0,a.hp-power)
  if(a.hp)return
  p.groundKills++
  a.earned=combatPoints(p,a.points)
  // The client uses hitAt to animate the blast on the scrolling map. Send
  // one sound cue, independently of the persistent state of the wreck.
  p.fx.push({type:'ground',id:++p.uid,t:0,size:Math.min(30,a.w)})
}
export function groundBlast(p,time,power,origin,radius){
  for(const a of p.ground){
    if(origin&&Math.hypot(a.x-origin.x,a.y-origin.y)>radius)continue
    strike(p,a,power,time)
  }
}
// A laser's head and its trailing segment share the same per-target hit list.
export function shotContact(b,a,margin){
  const radius=margin+(b.radius??2)-2
  return Math.abs(b.x-a.x)<a.w+radius&&b.y<a.y+a.h+radius&&b.y+(b.beam||0)>a.y-a.h-radius
}
export function strafe(p,b,time){
  if(b.used||b.strafed||b.y+(b.beam||0)<0||b.y>=H)return
  for(const a of p.ground){
    if(b.kind===seekerKind&&a!==b.target)continue
    if(!a.visible||a.hp<=0||b.hit?.includes(a.id))continue
    if(!shotContact(b,a,1))continue
    strike(p,a,b.power,time)
    b.onTarget=true
    if(b.kind===4||b.kind===6){
      const radius=b.kind===4?54:96
      for(const other of p.ground){
        if(other!==a&&Math.hypot(other.x-a.x,other.y-a.y)<radius)strike(p,other,b.power*.8,time)
      }
    }
    if(b.kind===1)(b.hit??=[]).push(a.id)
    else{
      // Ordinary shots still cover the air lane above a building.
      b.strafed=true
      if(b.kind===4||b.kind===seekerKind)b.used=true
      break
    }
  }
}
