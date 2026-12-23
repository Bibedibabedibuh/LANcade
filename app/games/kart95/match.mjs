import {turnUnit} from '../../public/kart95/physics.js'
import {classicItems} from '../../public/kart95/track-core.js'

// These are the items already on the track at the start of Match Race.
// Positions and velocities are in 1/256 map pixels, before Mirror.
export function matchItems(road,enabled=classicItems){
  const objects=[]
  for(const [slot,kind,px,py,vx,vy] of road.art.matchStart||[]){
    if(!(enabled&1<<(kind-1)))continue
    objects.push({...road.world(px/2048,py/2048),placed:true,slot,kind,
      px,py,vx,vy,owner:0,back:true,age:0,life:1})
  }
  return objects
}

export function advancePlaced(o,road){
  if(o.kind!==3&&o.flight==null)return
  const flip=road.mirror?-1:1
  // Match the buffered OBJ position without changing the collision point.
  o.viewX=o.previousX??o.x;o.viewY=o.previousY??o.y
  o.previousX=o.x;o.previousY=o.y;o.viewLift=o.flight
  const tile=road.surface(o.x,o.y-flip*.4)
  if(o.flight!=null){
    o.flight+=o.vz
    o.vz-=8
    if(!o.flight)o.life=0
  }else if(tile>=128){
    o.vx=-o.vx
    o.vy=-o.vy
  }
  o.px+=o.vx
  o.py+=o.vy
  o.x=(o.px/256-512)*.4
  o.y=(o.py/256-512)*.4*flip
  if(o.flight==null&&tile>=128){
    o.vx=Math.sign(o.vx)*448
    o.vy=Math.sign(o.vy)*448
  }
}

// $81:982A uses the same asymmetric interval as the kart contact,
// with the projectile still at its position from the previous tick.
export function touchesPlaced(p,o,r){
  const flip=p.mirror?-1:1
  const dx=(o.px>>8)-Math.floor(p.x/.4+512+1e-8)
  const dy=(o.py>>8)-Math.floor(p.y*flip/.4+512+1e-8)
  if(dx>=-4&&dx<4&&dy>=-4&&dy<4)return true
  // The other viewport can test the same pair in reverse order.
  return dx>-4&&dx<=4&&dy>-4&&dy<=4&&!!(r?.placedFirst?.[o.slot]&(1<<(p.n-1)))
}

// $80:ACB6 sets the DSP camera. $80:C7BA sends positions in quarter
// pixels. An object's projected size determines its order in each list.
// Never use the browser zoom or viewport dimensions for this calculation.
const quarter=v=>Math.floor(v*10+1e-8)
const pitch=Math.sin(0x3400*turnUnit)
function neighbors(p,q,objects,arena=false){
  const flip=p.mirror?-1:1
  const yaw=p.shellYaw!=null?p.shellYaw*flip:p.inDir*flip+(p.cameraBias??192)*turnUnit
  const x=quarter(p.x),y=quarter(p.y*flip)
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  const depth=o=>{
    const distance=(quarter(o.x)-x)*cos+(quarter(o.y*flip)-y)*sin
    return Math.round(65536/(256+pitch*distance))
  }
  const own=264,other=depth(q)
  if(other<224)return 0
  for(const o of objects){
    if(!o.placed||!o.life||o.flight!=null)continue
    const z=depth(o)
    if((z-other)*(z-own)<0)return 0
  }
  return other<own||arena&&other===own?1:2
}

// $81:9751 and $81:9777 inspect adjacent entries from the preceding
// frame. During projection the karts have moved, the moving obstacles have not.
function placedOrder(r,viewer,other){
  const flip=viewer.mirror?-1:1
  const angle=((viewer.camera?.[3]??192)-(viewer.n-1)*192)*turnUnit
  const x=quarter(viewer.x),y=quarter(viewer.y*flip)
  const sx=Math.sin(angle),sy=Math.cos(angle)
  const projected=(o,mask=-1)=>{
    const d=((quarter(o.x)&mask)-x)*sx-((quarter(o.y*flip)&mask)-y)*sy
    return Math.floor(65535/(256+Math.floor(pitch*d)))&65535
  }
  // Offscreen karts only refresh once per eight fields, like the GP list.
  const scales=r.placedScales??=[]
  const clipped=scales[other.n]>=512
  if(!clipped||((r.tick+337)&7)===other.n-1)scales[other.n]=projected(other,clipped?-4:-1)
  const size=scales[other.n],bit=1<<(other.n-1)
  const next=r.nextPlacedFirst??=[]
  for(const o of r.objects){
    if(!o.placed||!o.life||o.flight!=null)continue
    const z=projected(o)
    if(z>size)next[o.slot]|=bit
    else if(z<size)next[o.slot]&=~bit
  }
}

export function contactOrder(r){
  const [a,b]=r.players
  if(r.road.arena)return neighbors(a,b,r.objects,true)
  r.placedFirst=r.nextPlacedFirst?.slice()
  placedOrder(r,a,b)
  placedOrder(r,b,a)
  const first=neighbors(a,b,r.objects),second=neighbors(b,a,r.objects)
  return first|(second===1?2:second===2?1:0)
}
