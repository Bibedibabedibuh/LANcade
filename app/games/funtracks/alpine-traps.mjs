import {bypass,position} from '../../public/funtracks/alpine.js'
import {grassHeight} from './alpine-contact.mjs'
import {trapMesh,rottenSpan,boards,deck,breakDelay,crossings,bogSlot,trapCount,bogCenter,fractures,supportSlot} from '../../public/funtracks/alpine-traps.js'

const deg=1800/Math.PI
export function shortcutTraps(poses,base,effects,enabled){
  let brokenAt=null
  const moving=[]
  const slot=i=>(base+i)*8
  for(let i=0;i<trapCount;i++)poses[slot(i)]=-1
  poses.set([trapMesh+(enabled?bogSlot:trapCount+1),...bogCenter],slot(bogSlot))
  if(enabled)poses.set([trapMesh+supportSlot,...deck],slot(supportSlot))
  else poses.set([trapMesh+trapCount,...deck],slot(0))

  function frame(tick,ms){
    if(!enabled)return
    if(brokenAt!==null&&ms>=brokenAt+2240)brokenAt=null
    if(ms===brokenAt)effects.sound(tick,deck[0],deck[2],165,52000,14800)
    for(let i=0;i<boards;i++){
      const age=brokenAt===null?0:ms-brokenAt
      const t=Math.max(0,age-i*14)/280
      const k=slot(i)
      if(t>1.3){poses[k]=-1;continue}
      const sink=age<0?2*Math.sin(age*.06+i):340*t*t
      poses.set([trapMesh+i,deck[0],Math.round(deck[1]-sink),deck[2],t*(i%2?480:-580),0,t*(i%3-1)*310,age],k)
    }
    moving.length=0
    for(const [i,{node,delay,snow}] of crossings.entries()){
      const k=slot(boards+i),road=bypass[node]
      const phase=ms%(snow?7800:6500)-1120-delay
      const duration=snow?1320:1620
      if(phase< -980||phase>duration){poses[k]=-1;continue}
      // Start on the high bank. A short rumble and loose debris precede release.
      const t=Math.max(0,phase/duration),dir=snow?1:-1
      const side=dir*(370*t-185)
      const bounce=Math.abs(Math.sin(t*13+i))*(snow?9:4)
      const point=position(road,side)
      if(Math.abs(side)>112)point[1]=Math.max(road.y,grassHeight(point[0],point[2])??road.y)
      const emerge=Math.max(0,(-phase-700)/280,(t-.88)/.12)
      point[1]+=(snow?15:25)+bounce-66*emerge
      // Spin around local Z so the log axis stays parallel to the grade.
      const rotation=snow?[t*2700,road.yaw*deg,0]:[-Math.atan(road.grade)*deg,road.yaw*deg-900,t*8800]
      poses.set([trapMesh+boards+i,...point,...rotation,phase],k)
      if(phase>=0)moving.push({road,point,snow,dir})
    }
  }
  function contact(p,tick,ms,local,x,z){
    const board=Math.floor((local-rottenSpan)*boards)
    if(board>=0&&board<boards&&p.side>=fractures[board][0]&&p.side<=fractures[board][1]){
      if(brokenAt===null){
        brokenAt=ms+breakDelay
        effects.sound(tick,x,z,165,42000,8600)
      }else if(ms>=brokenAt+56+14*board){
        p.drop=1
        p.speed=p.boost=0
        return
      }
    }
    const wet=p.lastContact.codes.filter(code=>code===2).length
    if(wet){
      if(!p.mud){
        effects.sound(tick,x,z,18,47000,13800)
        p.speed*=1-.115*wet
      }
      p.mud=wet
      p.boost=0
      p.speed=Math.min(p.speed,142-20*wet)
      p.realign=true
    }else p.mud=false
    if(ms<p.shoveUntil)return
    for(const {road,point,snow,dir} of moving){
      const dx=x-point[0],dz=z-point[2]
      if(Math.abs(dx*road.dx+dz*road.dz)>(snow?63:86)||Math.abs(dz*road.dx-dx*road.dz)>(snow?55:43))continue
      // One impulse per wave, even when two clumps overlap a car.
      p.shoveUntil=ms+(snow?1700:700)
      p.shove=dir*(snow?10:14)
      p.speed*=snow?.70:.80
      p.realign=true
      p.boost=0
      effects.sound(tick,x,z,snow?69:35,53000,snow?13000:17300)
      break
    }
  }
  return {frame,contact}
}
