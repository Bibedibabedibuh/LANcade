import {turnUnit,vector,recoilSpeed,scale} from '../../public/kart95/physics.js'
import {attacks} from '../../public/kart95/rules.js'
import {draw} from './random.mjs'
import {projection,project} from './projection.mjs'

// $80:EEF9. A shared attack clock follows the leading human.
// Actor IDs are twice the cartridge's character index.
export function decide(s,input,rand){
  const {rank,lap,speed,flags,front,back,special}=input
  if(flags&32||!special&&lap<1)return
  if(s.cool){s.cool--;return}
  const q=rank===1?back:front
  if(!speed||!q?.cpu||q.id!==s.id){
    if(speed&&q?.cpu)s.id=q.id
    s.wait=s.action=0
    return
  }
  if(!s.action){
    if(s.wait<=60){s.wait++;return}
    s.wait=0
    s.roll=rand()&(special?0:attacks.masks[q.id>>1][rank-1])
    if(!s.roll)s.action=attacks.actions[q.id>>1][rank-1]
    return
  }
  const a=s.action
  const [near,far]=a===12||a===8?[32,64]:a===10?[48,144]:[16,192]
  const target=a>=10?back:front
  if(!target?.cpu||target.distance<near||target.distance>=far)return
  if(a===4&&(target.x< -136||target.x>=-120))return
  s.wait=s.action=0
  s.cool=180
  return a
}

// $80:F7F1 / $84:D629. A throw aims four navigation zones ahead.
// Division on the minor axis is quantized to multiples of 1/16.
function toss(o,anchors,zone,clock){
  const [x,y]=anchors[(zone+4)%anchors.length]
  const dx=x+(clock&4?-6:6)-(o.px>>8),dy=y+(clock&2?6:-6)-(o.py>>8)
  const span=Math.floor(Math.max(Math.abs(dx),Math.abs(dy))/6)
  const minor=d=>Math.sign(d)*(span?Math.floor(Math.abs(d)*16/span):4095)*16
  if(Math.abs(dx)>Math.abs(dy)){
    o.vx=Math.sign(dx)*1536;o.vy=minor(dy)
  }else{
    o.vx=minor(dx);o.vy=dy>0?1536:-1536
  }
  o.vz=(span&255)*4
}

export function hazard(actor,throwing){
  const kind=[0,0,9,16,2,3,16,4][actor.id>>1]
  return {rival:true,kind,owner:actor.seat,throwing,age:0,life:1,armed:8,
    px:0,py:0,z:0,vx:0,vy:0,vz:0,phase:0,carry:60}
}

export function advanceHazard(o,owner,anchors,clock){
  o.age++
  if(o.armed&&o.flight==null)o.armed--
  if(o.flight!=null){
    o.flight+=o.vz;o.vz-=8
    o.px+=o.vx;o.py+=o.vy
    if(o.flight<=0)o.life=0
    return
  }
  if(o.carry){
    if(--o.carry){
      o.px=owner.x;o.py=owner.y;o.z=owner.z
      if(o.throwing){
        const aim={heading:(owner.angle-16384)*turnUnit}
        vector(aim,2048)
        o.px+=aim.dx;o.py+=aim.dy
      }
      o.armed=5
      return
    }
    if(o.throwing){
      toss(o,anchors,owner.zone,clock)
      o.rolling=true
    }else{
      o.cx=o.px>>8;o.cy=o.py>>8
      o.armed=5
      return
    }
  }
  if(o.rolling){
    o.armed=3
    o.px+=o.vx;o.py+=o.vy;o.z+=o.vz
    if(o.z<=0){
      o.z=o.vx=o.vy=o.vz=0
      o.rolling=false
      o.cx=o.px>>8;o.cy=o.py>>8
    }else o.vz-=8
  }else if(o.kind===9){
    // $80:F78C resets only the whole pixels of the orbit centre.
    o.phase=(o.phase+1024)&65535
    const v={heading:(o.phase-16384)*turnUnit}
    vector(v,1536)
    o.vx=v.dx;o.vy=v.dy
    o.px=o.cx*256+(o.px&255)+v.dx
    o.py=o.cy*256+(o.py&255)+v.dy
  }else if(o.kind===4){
    o.z+=o.vz
    if(o.z<0){o.z=0;o.vz=64}
    else o.vz-=8
  }
}

// $81:B20C selects the two adjacent karts before the list swap. The
// front distance is sampled one step later and the rear two steps later.
// The viewport samples unsigned quarter-pixel coordinates. North of
// the map a negative Y therefore reads as a distant projected neighbour.
const pixel=x=>Math.floor(512+x/.4+1e-8)&0x3fff
function neighbors(r,p,view){
  const flip=p.mirror?-1:1,idx=p.n-1
  const phase=(r.tick+1-(idx?3:0))&(r.views.length===2?7:3)
  if(!phase){
    view.origin=[pixel(p.camera?.[4]??p.x),pixel((p.camera?.[5]??p.y)*flip)]
    const at=view.list.indexOf(p.n)
    view.front=r.players[view.list[at+1]-1]
    view.back=r.players[view.list[at-1]-1]
  }
  if((phase===1||phase===2)&&view.origin){
    const q=phase===1?view.front:view.back
    view[phase===1?'forward':'rear']=q?
      recoilSpeed(pixel(q.x)-view.origin[0],pixel(q.y*flip)-view.origin[1]):65535
  }
  function entry(q,distance){
    if(!q||!q.online||q.dnf||q.finish!=null&&!q.cpuStart||attacks.ids[q.driver]==null)return
    let x=view.cols[q.n]
    if(view.scales[q.n]<512){
      const quarter=v=>Math.floor(v*10+1e-8)
      const axes=projection((p.camera?.[3]??192)-(idx?192:0))
      x=project(axes,quarter(q.x)-quarter(p.x),quarter(q.y*flip)-quarter(p.y*flip))[1]
    }
    return {seat:q.n,id:attacks.ids[q.driver],cpu:q.bot!=null,x,distance:distance??65535}
  }
  return {front:entry(view.front,view.forward),back:entry(view.back,view.rear)}
}

export function starStep(remaining,seat,clock){
  return (clock&7)===seat-1?Math.max(0,remaining-8):remaining
}

// Mount_fire scans the slot list in address-table order. The oldest
// still active object is the tail of the SNES list, first in our array.
export function addProjectile(r,o){
  const pool=r.rivals||r.itemSlots
  if(pool){
    const used=r.objects.filter(v=>v.life>0&&(v.projectile||v.rival||v.placed))
    if(used.length===(pool.capacity??2)){
      const oldest=used[0]
      r.objects.splice(r.objects.indexOf(oldest),1)
      o.slot=oldest.slot
    }else{
      o.slot=0
      while(used.some(v=>v.slot===o.slot))o.slot++
    }
    if(o.rival)o.phase=r.rivals.angles[o.slot]
    // The first attachment overwrites only the integer coordinates.
    const prev=pool.positions?.[o.slot]
    if(prev){o.px=prev[0];o.py=prev[1]}
  }
  r.objects.push(o)
}

export function rivalAttacks(r){
  const s=r.rivals
  if(!s||!r.views)return
  let leader,near
  for(const [i,view] of r.views.entries()){
    const p=r.players[i],pair=neighbors(r,p,view)
    if(p.bot!=null||!p.online||p.dnf||p.finish!=null)continue
    if(!leader||p.rank<leader.rank){leader=p;near=pair}
  }
  if(!leader)return
  // $80:EEF9 tests the previous integer speed word. A fraction
  // retained while flattened must not advance the attack generator.
  const speed=Math.floor(leader.inSpeed/scale+1e-8)
  const a=decide(s,{...near,rank:leader.rank,lap:leader.linePass,speed,
    // $1010 bit 5 marks rescue. A skip or swim sets bit 11 and
    // keeps the attack timer running, including the first zero speed.
    flags:leader.rescue?32:0},()=>{
      draw(r.itemRandom)
      return r.itemRandom.seed
    })
  if(!a)return
  const actor=a>=10?near.back:near.front
  const p=r.players[actor.seat-1]
  s.fired=a;s.tick=r.tick
  if(a===8||a===12){
    p.star=300;p.rivalStar=true;p.starClock=(337+r.tick)&7
    p.mini=0;p.lightning=false
    return
  }
  const o=hazard(actor,a===10)
  o.x=p.x;o.y=p.y
  addProjectile(r,o)
}

export function moveHazard(r,o,p){
  if(o.lostAtEdge){o.life=0;return}
  const flip=r.road.mirror?-1:1
  const pos=x=>Math.round((512+x/.4)*256)
  const angle=Math.round((p.inHeading*flip+Math.PI/2)/turnUnit)
  o.viewX=o.previousX??o.x;o.viewY=o.previousY??o.y;o.viewLift=o.flight??o.z
  o.previousX=o.x;o.previousY=o.y
  const x=pos(p.x),y=pos(p.y*flip)
  if(o.age<4){
    // $80:F3B6 / F3DC. For the first four projections the weapon
    // starts eight pixels behind the owner. Its old subpixels survive
    // even when a slot is reused. Movement still uses the normal throw.
    const facing=Math.round(((p.inDir+(p.inFace||0)*turnUnit)*flip+Math.PI/2)/turnUnit)
    const offset={heading:(facing+16384)*turnUnit}
    vector(offset,2048)
    o.previousX=(((x&-256)+(o.px&255)+offset.dx)/256-512)*.4
    o.previousY=(((y&-256)+(o.py&255)+offset.dy)/256-512)*.4*flip
    o.viewLift=0
  }
  // $80:F3B6 positions both throws and drops behind the kart before
  // testing the ground. A ramp can carry the owner over a lava gap.
  const ground=o.carry&&o.age<4&&o.flight==null?r.road.surface(o.previousX,o.previousY-flip*.4):null
  if(ground===32||ground===36){
    o.x=o.previousX;o.y=o.previousY
    o.px=pos(o.x);o.py=pos(o.y*flip)
    o.z=o.flight=0;o.vz=128;o.armed--
    o.lostAtEdge=true
    o.age++
    const positions=r.rivals.positions??=[]
    positions[o.slot]=[o.px,o.py]
    return
  }
  advanceHazard(o,{x,y,z:p.inLift||0,angle,zone:p.zone||0},
    r.road.art.navigation.anchors,337+r.tick)
  r.rivals.angles[o.slot]=o.phase
  const positions=r.rivals.positions??=[]
  positions[o.slot]=[o.px,o.py]
  o.x=(o.px/256-512)*.4
  o.y=(o.py/256-512)*.4*flip
  if(o.flight==null&&!o.carry&&!o.rolling&&(r.road.surface(o.x,o.y-flip*.4)&32)){
    o.flight=o.z;o.vz=128
  }
}
