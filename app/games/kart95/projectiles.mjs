import {scale,turnUnit,vector,shellImpact,separateVectors,rivalImpact} from '../../public/kart95/physics.js'
import {bearings} from '../../public/kart95/rules.js'
import {touchesPlaced} from './match.mjs'

// Work in native, unmirrored 8.8 coordinates. Steering and rendering
// stay in world coordinates, including when a race is mirrored.
const whole=v=>Math.floor(v/.4+512+1e-8)
const signed=v=>v<<16>>16
const brake=v=>Math.abs(v)<512?v:v*224>>8

export function launch(p,kind,back,target){
  return {kind,owner:p.n,projectile:true,back,age:0,target:target?.n||0,
    x:p.x,y:p.y,px:0,py:0,z:0,vz:0,life:1800}
}

// $80:F3B6 rereads the owner for the first four frames. Overwrite
// only the integer bytes, preserving the projectile's own fraction.
function attach(o,p,flip){
  o.px=whole(p.x)*256+(o.px&255)
  o.py=whole(p.y*flip)*256+(o.py&255)
  const angle=Math.round((p.inDir??p.dir)*flip/turnUnit)+16384+(p.inFace||0)*flip
  o.bearing=signed(angle+(o.back?32768:0))
  o.radius=o.back?2048:768+Math.floor((p.inSpeed??p.v)/scale+1e-8)
  const v={heading:(o.bearing-16384)*turnUnit}
  vector(v,o.radius)
  if(o.back){
    o.px+=v.dx;o.py+=v.dy
    o.vx=o.vy=0
  }else{
    o.vx=v.dx;o.vy=v.dy
    if(o.kind===2){o.z=0;o.vz=320}
  }
}

// $81:9F5C divides the smaller distance shifted left by four by the
// high byte of the larger one. A zero divisor saturates the table index.
// Aim ahead on the current stretch, blending into direct pursuit
// in the last metres. Only change the bearing, never snap to a node.
export function shellAim(road,o,target){
  if(road.arena)return target
  const pos=road.locate(o)
  o.s=pos.s
  const remaining=target.s-pos.s
  if(remaining<=9)return target
  const waypoint=road.at(pos.s+Math.min(16,remaining),pos.side*.28)
  const t=Math.min(1,(remaining-9)/13)
  return {x:target.x+(waypoint.x-target.x)*t,y:target.y+(waypoint.y-target.y)*t}
}
function guide(o,p,flip){
  const dx=whole(p.x)-(o.px>>8),dy=whole(p.y*flip)-(o.py>>8)
  const x=Math.abs(dx),y=Math.abs(dy),den=Math.max(x,y)>>4
  const i=den?Math.min(255,Math.floor(Math.min(x,y)*16/den)):255
  const octant=bearings[i],a=x>y?64-octant:octant
  const aim=signed((dy>0?128-a:a)*(dx>0?1:-1)*256)
  const delta=signed(aim-o.bearing)
  const close=o.age>16&&x<=12&&y<=12&&!p.air
  o.bearing=close||delta>=-2048&&delta<=2048?aim:signed(o.bearing+Math.sign(delta)*1024)
  const v={heading:(o.bearing-16384)*turnUnit}
  vector(v,o.radius)
  o.vx=v.dx;o.vy=v.dy
}

function reflect(o,road,flip){
  const x=o.x,y=o.y-flip*.4
  const prevX=x-o.vx*.4/256,prevY=y-o.vy*flip*.4/256
  const vertical=road.surface(prevX,y)>=128,horizontal=road.surface(x,prevY)>=128
  if(horizontal||!vertical)o.vx=-o.vx
  if(vertical||!horizontal)o.vy=-o.vy
  o.bounced=true
}

// $81:9A0D turns green-shell momentum through a quarter turn and halves
// it. Red shells exchange vectors with the kart instead ($81:9B7F).
export function shellContact(r,p,o){
  const flip=r.road.mirror?-1:1
  let x=o.vx,y=o.vy,u=p.inX||0,v=(p.inY||0)*flip
  if(o.kind===3&&!o.placed){
    const sign=r.panelPhase?-1:1
    x=(-sign*o.vy)>>1
    y=(sign*o.vx)>>1
  }else if((x<0)===(u<0)&&(y<0)===(v<0)){
    [u,x,v]=separateVectors(u,x,v)
  }
  if(p.cpuStart){
    rivalImpact(p,false,337+r.tick)
    p.dx=x;p.dy=y*flip
  }else shellImpact(p,x,y*flip,(r.rivals?337:r.matchClock??r.road.art.matchClock??0)+r.tick)
  o.vx=u;o.vy=v;o.flight=0;o.vz=256
}

export function projectileContact(p,o){
  if(o.flight!=null||o.age<=8||o.z>=5*256)return false
  return touchesPlaced(p,o)
}

export function advanceProjectile(r,o,owner){
  const {road,players}=r,flip=road.mirror?-1:1
  if(o.lostAtEdge){
    // $80:F3B6 still reattaches a wall hit before unlinking the slot.
    // Its last, damped displacement survives in the next throw's fractions.
    if(o.age<=4){
      attach(o,owner,flip)
      o.px+=brake(o.vx);o.py+=brake(o.vy)
    }
    o.life=0
    return
  }
  o.viewX=o.previousX??o.x;o.viewY=o.previousY??o.y
  o.previousX=o.x;o.previousY=o.y;o.viewLift=o.flight??o.z
  const tile=o.z>0?64:road.surface(o.x,o.y-flip*.4)
  if(o.flight!=null){
    o.flight+=o.vz;o.vz-=8
    if(o.flight<=0)o.life=0
  }else if(o.age<=4){
    attach(o,owner,flip)
    if(r.rivals){
      // The GP projection list sees the newly attached position before
      // the projectile moves, including the slot's retained subpixels.
      o.previousX=(o.px/256-512)*.4
      o.previousY=(o.py/256-512)*.4*flip
      // A newly attached red shell can already be in the wall before
      // its first free movement. Keep the impact for one projection.
      if(o.kind===17&&road.surface(o.previousX,o.previousY-flip*.4)>=128){
        o.vx=o.vy=0
        o.vz=o.flight=256
        o.lostAtEdge=true
      }
    }
  }
  else if(tile&32){
    o.flight=o.z;o.vz=128
    return
  }else if(o.kind===3){
    if(tile>=128)reflect(o,road,flip)
    else if(o.bounced){
      o.vx=brake(o.vx);o.vy=brake(o.vy)
      o.bounced=false
    }
  }else if(o.kind===17){
    if(tile>=128){
      o.flight=256;o.vz=256;o.vx=o.vy=0
      return
    }
    const p=players[o.target-1]
    // An evaded shell flies straight for its eight-field rearm interval.
    if(o.age>8&&!o.armed&&p?.online&&!p.eliminated&&!p.ghost&&!p.rescue){
      if(r.settings.preset&&!road.arena){
        o.s??=owner.s
        guide(o,shellAim(road,o,p),flip)
      }else guide(o,p,flip)
    }
  }
  o.px+=o.vx;o.py+=o.vy
  if(o.kind===2&&o.flight==null&&(o.vz||o.z)){
    o.z+=o.vz;o.vz-=8
    if(o.z<=0)o.z=o.vx=o.vy=o.vz=0
  }
  o.x=(o.px/256-512)*.4
  o.y=(o.py/256-512)*.4*flip
}
