import {GAS,BRAKE,FIRE,BACK,DRIFT,LEFT,RIGHT,REVERSE,classicItems,courseFish} from '../../public/kart95/track-core.js'
import {unit,scale} from '../../public/kart95/physics.js'
import {drive} from '../../public/kart95/driving-extras.js'
import {canTouchDrop} from './lightning-drops.mjs'
import {collectLine} from './coin-line.mjs'
import {threats,liveDriver} from '../../public/kart95/race-feedback.js'
import {steeringError,approachBend} from './simulation.mjs'
import {hornKartRadius} from '../../public/kart95/item-input.js'
import {ally,vulnerable,distance} from './items.mjs'

// Times are controller ticks. The levels share engines, tyres, hitboxes,
// item ranges and coin pickups. Only perception and pad inputs differ.
const skill=[
  {reaction:24,scan:12,look:37,margin:6,reserve:65,pace:16},
  {reaction:14,scan:8,look:50,margin:8,reserve:125,pace:21},
  {reaction:7,scan:5,look:62,margin:12,reserve:210,pace:25}
]

function outsideLine(p,r,level,rivals,hazards){
  const {line,road}=r
  if(!line||p.spin||p.rocket||p.rescue||p.wrong||p.water||p.crush)return false
  const gap=line.s+p.lap*road.length-p.s
  const mask=p.lineLap===p.lap?p.lineMask:0
  if(gap>level.look||gap< -10||mask===7)return false
  if(!p.chasingLine){
    // Avoid a desperate late swerve. Leaders can still build their coin
    // reserve, but need a better reason to leave the short inside line.
    const delta=Math.abs(p.side-line.offset)
    if(gap<8+delta*3||delta>level.margin+2)return false
    const chasing=p.rank>1||rivals.some(q=>q.s>p.s)
    if(!chasing&&p.coins>=4||!p.driftTurbo&&p.coins>=10)return false
    const eta=gap/Math.max(.4,p.v*unit/scale)
    if(p.coins>=10&&(p.turbo>eta||p.boost>eta||!chasing))return false
    if(!p.bot&&p.coins>=7)return false
  }
  for(const [i,coin] of line.coins.entries()){
    if(mask&(1<<i))continue
    if(hazards.some(o=>distance(o,coin)<16)||r.objects.some(o=>o.life>0&&distance(o,coin)<16))return false
    if(!p.star&&rivals.some(q=>distance(q,coin)<12&&q.v<6))return false
  }
  if(p.bot===2&&p.linePlanLap!==p.lap){
    p.linePlanLap=p.lap
    p.lineAim=planApproach(p,r,level)
  }
  return p.bot!==2||p.lineAim!=null
}

// Test a few turn-in points once per lap. Simulate only our kart and
// static terrain, never future inputs from other drivers. No preview state
// is copied back. Traffic can still force an abort or spoil the attempt.
function planApproach(p,r,level){
  const {road,line,settings}=r
  let best=0,aim=null
  for(const inset of [0,2,4,-1.5]){
    const q=structuredClone(p)
    q.chasingLine=true
    q.lineTarget=line.offset
    q.lineAim=line.offset-inset*line.side
    const preview={road,line,players:[q],tick:r.tick}
    for(let i=0;i<136;i++){
      if(!i||(preview.tick+q.n*3)%level.scan===0)q.bend=approachBend(q,road)
      const keys=steerKart(q,r,level)
      drive(q,keys,road,settings.cc)
      if(q.rescue||q.water||q.impact||q.spin||q.lap!==p.lap)break
      collectLine(preview)
      if(q.s>p.lap*road.length+line.s+14){
        const count=[1,2,4].filter(bit=>q.lineMask&bit).length
        if(count>best&&(count===3||p.coins<9&&count>=2)){
          best=count;aim=q.lineAim
        }
        break
      }
      preview.tick++
    }
    if(best===3)break
  }
  return aim
}

// A smoothed centre line can run along the outside of a castle wall.
// Aim through the centre of real takeoff tiles towards the landing.
// This is a steering target only: missing the ramp still means falling.
const rampCache=new WeakMap()
function ramps(road){
  if(rampCache.has(road))return rampCache.get(road)
  const list=[],scale=road.art.resolution??1
  const material=(x,y)=>{
    const a=road.world((x+.5)/scale,(y+.5)/scale)
    return road.surface(a.x,a.y)
  }
  for(let y=0;y<128*scale;y++)for(let x=0;x<128*scale;x++){
    if(material(x,y)!==16||material(x-1,y)===16||material(x,y-1)===16)continue
    const vertical=material(x,y+1)===16
    let n=1
    while(n<32&&material(x+(vertical?0:n),y+(vertical?n:0))===16)n++
    if(n<3)continue
    const pos=road.world((x+(vertical?.5:n/2))/scale,(y+(vertical?n/2:.5))/scale)
    let best=225,s
    for(const [i,node] of road.nodes.entries()){
      const d=distance(pos,node)
      if(d<best){best=d;s=i*road.step}
    }
    if(s==null)continue
    const a=road.at(s-16),b=road.at(s+16)
    const dx=vertical?Math.sign(b.x-a.x):0,dy=vertical?0:Math.sign(b.y-a.y)
    if(![3,6,9,12].some(d=>road.surface(pos.x+d*dx,pos.y+d*dy)===36))continue
    list.push({...pos,s,dx,dy})
  }
  rampCache.set(road,list)
  return list
}
function jumpTarget(p,road,ahead){
  if(road.dx===35){
    const flip=road.mirror?-1:1,y=p.y*flip
    if(p.x>13&&p.x<51&&y> -151&&y< -106&&Math.sin(p.dir)*flip>.5)
      return {x:33,y:(y+20)*flip,gas:true}
    if(p.x> -39&&p.x<14&&y>64&&y<96&&Math.cos(p.dir)>.5)
      return {x:p.x+20,y:81*flip,gas:true}
  }
  if(road.dx===49){
    // Leave room for the stationary ghosts on the inside of the bend.
    const flip=road.mirror?-1:1
    if(p.x> -14&&p.x<65&&p.y*flip< -137&&Math.cos(p.dir)>.4)
      return {x:p.x+16,y:(p.x<28?-165:-160)*flip}
  }
  if(road.dx===24){
    const flip=road.mirror?-1:1,y=p.y*flip
    if(Math.abs(p.x+82)<20&&y> -94&&y< -12&&Math.sin(p.dir)*flip>.5)
      return {x:-82,y:(y+20)*flip,gas:true}
  }
  if(road.dx===34){
    // Stormy Jungle 1 has a diagonal turbo ramp over a separate road.
    // Line up before the pad and hold the accelerator through takeoff.
    const flip=road.mirror?-1:1,y=p.y*flip
    if(p.x>-115&&p.x< -40&&y> -106&&y< -20&&Math.abs(p.x-y+6)<30&&Math.cos(p.dir)>0&&Math.sin(p.dir)*flip>0){
      const x=(p.x+y-6)/2+14
      return {x,y:(x+6)*flip,gas:true}
    }
  }
  // GBA castles have staggered landing islands and optional side ramps.
  // Follow the imported driving line through the jump instead of locking
  // steering to the ramp normal, which points into lava on these courses.
  if(road.art.theme!==6||road.arena||road.art.resolution===2)return
  let next,closest=38
  for(const ramp of ramps(road)){
    const gap=ramp.s+p.lap*road.length-p.s
    if(gap< -24||gap>=closest)continue
    next=ramp;closest=gap
  }
  if(!next)return
  const forward=(p.x-next.x)*next.dx+(p.y-next.y)*next.dy+ahead
  return {x:next.x+forward*next.dx,y:next.y+forward*next.dy}
}

function chooseLine(p,r,level){
  const {road}=r,flip=road.mirror?-1:1
  const reach=14+p.bot*3+p.v*.5
  const hazards=road.propsAt?.(r.tick).filter(o=>o.solid)??courseFish(r,p)?.filter(o=>o.lift>=0&&o.lift<6.4&&!road.actorEvents?.[o.poleIndex])??
    (road.art.objectType===1?[]:road.actorEvents?road.obstacles.filter((_,i)=>!road.actorEvents[i]):road.obstacles??[])
  const rivals=r.players.filter(q=>q.n!==p.n&&liveDriver(q)&&!q.rescue)
  const nearby=r.pickups.filter(o=>!o.wait&&(o.box?!p.item&&!p.roll||r.settings.doubleItems&&!p.reserve:p.coins<10)&&distance(o,p)<reach*reach)
  const loose=r.looseItems?.filter(o=>r.tick-o.land>=level.reaction&&distance(o,p)<reach*reach&&canTouchDrop(r,p,o))
  const chase=outsideLine(p,r,level,rivals,hazards)
  const lanes=chase?[r.line.offset,0,3*flip,-3*flip]:[0,3*flip,-3*flip,6*flip,-6*flip]
  let best=Infinity,chosen=0
  for(const side of lanes){
    const outside=chase&&side===r.line.offset
    let cost=Math.abs(side-(p.lineTarget??p.side))*.32+Math.abs(side)*.8-(outside?17:0)
    for(let i=1;i<=5;i++){
      const step=i*reach/5
      const a=road.at(p.s+step,p.side+(side-p.side)*Math.min(1,step/(outside?25:16)))
      const tile=road.surface(a.x,a.y)
      if(tile>=128||tile>=32&&tile<64)cost+=100
      else if(tile>=84)cost+=5
      if(hazards.some(o=>distance(o,a)<12)||r.objects.some(o=>o.owner!==p.n&&distance(o,a)<12))cost+=22
      for(const q of rivals)if(!p.star&&distance(q,a)<15)cost+=5
      for(const o of nearby)if(distance(o,a)<7)cost-=o.box?4:1.5
      if(loose)for(const o of loose)if(distance(o,a)<(o.trap?11:5))
        cost+=o.trap?12+5*p.bot:-(4+2*p.bot)
    }
    if(cost<best){best=cost;chosen=side}
  }
  p.lineTarget=chosen
  p.chasingLine=chase&&chosen===r.line.offset
  p.bend=approachBend(p,road)
}

// Use only the alerts the HUD would show. A new missile has to earn its
// own reaction delay, even when it replaces another in the same frame.
function defend(p,r,level){
  const alerts=threats(r.objects,p,r.road)
  const red=alerts.find(a=>!a.blue),blue=alerts.find(a=>a.blue)
  for(const [key,a] of [['redAlert',red],['blueAlert',blue]]){
    if(!a){delete p[key];continue}
    if(!p[key]||p[key].serial!==a.serial)p[key]={serial:a.serial,at:r.tick}
  }
  if(!red&&!blue)return
  const ready=a=>{
    const noticed=p[a.blue?'blueAlert':'redAlert']
    return noticed.serial===a.serial&&r.tick-noticed.at>=level.reaction
  }
  const down=p.held&(FIRE|BACK)
  if(!p.trailing&&alerts.every(a=>a.eta<Math.max(p.shield||0,p.itemGuard||0)-1))return 0
  if(p.item===15){
    // Wait for actual horn range. A locked spiny stays in range.
    return !down&&alerts.some(a=>a.horn&&ready(a))?FIRE:0
  }
  if([19,22,13,23].includes(p.item))return !down&&alerts.some(ready)?FIRE:0
  if(!red)return
  if(p.item>=4&&p.item<=6)return 0 // keep the orbit intact
  if([2,3,17].includes(p.item)&&(r.settings.enabled!==classicItems||r.settings.preset!=='snes')){
    if(p.trailing)return p.trailing
    return !down&&ready(red)?BACK:0
  }
}

function useItem(p,r,level){
  if(p.tail&&!p.tailCooldown&&!p.spin&&!p.rescue&&!(p.held&FIRE)&&r.players.some(q=>
    q!==p&&(!p.team||q.team!==p.team)&&liveDriver(q)&&distance(p,q)<30))return FIRE
  if(!p.item){
    p.itemAge=0
    delete p.redAlert;delete p.blueAlert
    return 0
  }
  if(p.spin||p.rescue||p.crush||p.water||p.waterExit||p.rocket)return 0
  p.itemAge=(p.itemAge||0)+1
  const cover=defend(p,r,level)
  if(cover!=null){
    if(cover&&p.item===15)p.itemAge=0
    return cover
  }
  if(p.trailing||p.held&(FIRE|BACK)||p.itemAge<18-p.bot*6)return 0
  const front=Math.cos(p.dir),across=Math.sin(p.dir)
  let ahead=false,behind=false,close=false
  for(const q of r.players){
    if(q.n===p.n||p.team&&q.team===p.team||!liveDriver(q)||q.rescue||q.ghost)continue
    const dx=q.x-p.x,dy=q.y-p.y
    if(dx*dx+dy*dy<81)close=true
    if(Math.abs(dx*across-dy*front)>4)continue
    const range=dx*front+dy*across
    if(range>0&&range<40)ahead=true
    if(range<0&&range>-24)behind=true
  }
  const expired=p.itemAge>115
  const save=!r.road.arena&&p.rank<=2&&p.itemAge<level.reserve
  if(save&&([2,4].includes(p.item)&&!behind||[3,5].includes(p.item)&&!ahead))return 0
  let action=FIRE
  switch(p.item){
    case 27:action=ahead||expired?FIRE:0;break
    case 28:action=!p.air&&p.bend<.24?FIRE:0;break
    case 29:action=close||expired?FIRE:0;break
    case 30:action=behind||expired?BACK:ahead?FIRE:0;break
    case 31:action=ahead||expired?FIRE:behind?BACK:0;break
    case 24:action=behind||expired?BACK:0;break
    case 25:action=r.road.arena||p.rank>1||expired?FIRE:0;break
    case 26:action=close||ahead||expired?FIRE:0;break
    case 2:case 4:case 10:case 16:action=behind||expired?BACK:ahead?FIRE:0;break
    case 3:case 5:case 9:case 14:action=ahead||expired?FIRE:behind?BACK:0;break
    case 6:case 17:action=save&&!ahead?0:FIRE;break
    case 1:case 7:case 11:action=!p.chasingLine&&(p.bend<.4||expired)?FIRE:0;break
    case 15:
      // Keep the defensive reserve against pursuers, but take an opening
      // to pass. A timeout alone cannot make an empty blast useful.
      action=r.players.some(q=>q!==p&&!ally(p,q)&&(!save||q.rank<p.rank)&&
        vulnerable(q)&&!q.itemGuard&&distance(p,q)<hornKartRadius**2)?FIRE:0
      break
  }
  if(action)p.itemAge=0
  return action
}

export function planBot(p,r){
  const level=skill[p.bot]
  if(r.road.dx===35){
    // After landing on the lower road, discard the target across the wall.
    if(p.progressS-p.s>r.road.length/4){
      p.progressAt=null
      p.lineTarget=null
    }
    // A hit can leave a kart against the first wall of either jump.
    // Back up across the whole strip to gain enough speed on the next run.
    const flip=r.road.mirror?-1:1,y=p.y*flip
    const vertical=p.x>12&&p.x<52&&y> -143&&y< -103
    const horizontal=p.x> -26&&p.x<16&&y>64&&y<96
    if(vertical||horizontal){
      const offset=vertical?y+115.2:p.x-3.2
      const facing=vertical?Math.sin(p.dir)*flip:Math.cos(p.dir)
      const stalled=p.progressAt!=null&&r.tick-p.progressAt>60
      if(offset>=0&&facing>.45&&(p.impact||stalled)&&!p.boost)p.retryRally=true
      if(p.retryRally){
        const error=steeringError(p,vertical?{x:p.x*2-33,y:(y+22)*flip}:{x:p.x+22,y:p.y*2-81*flip})
        return REVERSE|(Math.abs(error)<.04?0:error>0?LEFT:RIGHT)
      }
    }else if(p.retryRally){
      delete p.retryRally
      p.progressAt=null
    }
  }
  if(r.road.dx===24){
    // A hit on the turbo strip can drop the kart onto the lower road.
    // Follow that road west to get another run at the jump.
    const flip=r.road.mirror?-1:1,y=p.y*flip
    if(!p.air&&!p.rampZ&&p.x> -112&&p.x< -52&&y> -17&&y<2&&Math.sin(p.dir)*flip>.52&&p.impact)
      p.retryBridge=true
    if(p.retryBridge){
      p.progressAt=null
      if(p.x< -113||y< -18||y>2||p.rescue)delete p.retryBridge
      else{
        const error=steeringError(p,{x:p.x-12,y:-9*flip})
        const steer=Math.abs(error)<.035?0:error>0?RIGHT:LEFT
        return steer|(p.v>(Math.abs(error)>.48?4:13)?BRAKE:GAS)
      }
    }
  }
  if(!r.road.arena&&!p.rescue&&!p.spin&&!p.water&&!p.rocket&&!p.crush){
    // Repeated contacts can leave a kart circling a tight hairpin.
    // Brake to walking pace so the normal steering can turn it around.
    if(p.progressAt==null||p.s>p.progressS+8){
      p.progressAt=r.tick;p.progressS=p.s
    }else if(r.tick-p.progressAt>120){
      const bypass=r.road.dx===49&&jumpTarget(p,r.road,16)
      // A distant target barely changes the steering angle after a
      // head-on rebound. Aim through the gap between the Rally obstacles.
      const flip=r.road.mirror?-1:1
      const gap=r.road.dx===35&&p.x>6&&p.x<51&&p.y*flip> -8&&p.y*flip<12
      const error=steeringError(p,gap?{x:29,y:15*flip}:bypass||r.road.at(p.progressS+38))
      const steer=Math.abs(error)<.04?0:error>0?RIGHT:LEFT
      const speed=Math.abs(error)>.48?4.5:10
      return steer|(p.v>speed?BRAKE:GAS)|useItem(p,r,level)
    }
  }else p.progressAt=null
  if(p.lineTarget==null||(r.tick+p.n*3)%level.scan===0)chooseLine(p,r,level)
  let keys=steerKart(p,r,level)|useItem(p,r,level)
  if(p.pow&&p.bot>0&&p.pow<=16&&(p.bot===2||p.n%2)){
    keys&=~DRIFT
    if(p.pow<=8)keys|=DRIFT
  }
  return keys
}

function steerKart(p,r,level){
  const ahead=Math.max(10+p.v*.5,Math.min(45,Math.abs(p.side-p.lineTarget)*2))
  const jump=jumpTarget(p,r.road,ahead)
  const lane=p.chasingLine?p.lineAim??p.lineTarget:p.lineTarget
  const target=jump||r.road.at(p.s+ahead,lane)
  const error=steeringError(p,target)
  const speed=jump?Math.min(21,level.pace+2):Math.max(8+p.bot*.5,Math.min(level.pace+r.settings.cc*2,(7+p.bot*.5)/Math.max(.1,p.bend),20+2*p.bot-Math.abs(error)*10))
  const opening=p.turbo&&Math.abs(error)<.22&&p.bend<.47&&!p.skid
  const steer=Math.abs(error)<.025?0:error>0?RIGHT:LEFT
  const drift=!jump&&p.driftTurbo&&p.bot>0&&!p.chasingLine&&p.bend>.6&&p.v>13&&steer&&Math.abs(error)>.48&&(!p.air||p.drift)
  return steer|(jump?.gas||opening||p.v<speed?GAS:p.v>speed+1?BRAKE:0)|(drift?DRIFT:0)
}
