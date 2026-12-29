import {turnUnit,unit,scale,mapBearing,reflectWall} from './physics.js'

const raw=value=>Math.round((512+value/.4)*256)/256
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))

// Top-left cloud OBJ at ground level, in driver selection order.
const cloudY=[40,39,38,42,39,40,39,40]
export const cloudAnchor=driver=>cloudY[driver]??40

// $80:CD9C. The entry OBJ is built from the incoming speed and
// material. Theme 0 has a separate eight-field plank cycle ($1062).
const plank=[0,0,1,2,2,1,0,0]
const roadLift=[
  [0,1,0,1,0,1,0,1],[3,3,3,3,3,3,3,3],
  [0,1,1,3,1,1,0,0],[0,1,2,2,1,0,1,0],[0,-1,0,-1,0,-1,0,-1]
]
const surfaceLift=[0,1,2,0,3,3,3,0,2,0,3,2,2,2,4,4]
export function approachLift(p,theme){
  const speed=Math.floor(p.v/scale+1e-8)
  const tile=p.material??64
  if(theme===0){
    if(speed<256)return 0
    if(p.plankPhase)p.plankPhase=(p.plankPhase+1)&7
    else if(tile===66)p.plankPhase=1
    else return roadLift[0][(p.guideClock+1)&7]
    return plank[p.plankPhase]
  }
  if(speed<128||tile<64||tile>=128)return 0
  return roadLift[surfaceLift[(tile&31)>>1]][(p.guideClock+1)&7]
}

// 16-pixel navigation cells. Unassigned cells keep the last valid zone.
// The consoles' coordinates are unmirrored, including the fractional remainder.
export function navigation(road,nav){
  if(!nav)return
  const grid=atob(nav.zones),flip=road.mirror?-1:1
  const flyover=new Set(nav.flyover)
  if(nav.angles){
    const bytes=atob(nav.angles)
    const angles=Int16Array.from({length:4096},(_,i)=>bytes.charCodeAt(i)|bytes.charCodeAt(i+1)<<8)
    road.bearing=p=>{
      const x=Math.floor(raw(p.x)/16),y=Math.floor(raw(p.y*flip)/16)
      if(x<0||y<0||x>=64||y>=64)return
      const cell=y*64+x
      const index=grid.charCodeAt(cell)&127
      // An airborne rival crossing a different stretch of road keeps
      // aiming at its own zone's anchor, just as on an unmapped cell.
      if(index!==127&&!(p.cpuStart&&p.rampZ&&flyover.has(index)))return angles[cell]
      // Off the mapped route the console aims at the previous zone's target.
      const target=nav.anchors[p.zone]
      // $80:B0B1 calls the integer octant lookup $81:F638 here.
      if(target&&p.cpuStart)return mapBearing(target[0]-Math.floor(raw(p.x)),target[1]-Math.floor(raw(p.y*flip)))
      if(target)return Math.round(Math.atan2(target[0]-Math.floor(raw(p.x)),Math.floor(raw(p.y*flip))-target[1])/turnUnit)
    }
  }
  road.updateZone=p=>{
    const px=raw(p.x),py=raw(p.y*flip)
    const x=Math.floor(px/16),y=Math.floor(py/16)
    if(x<0||y<0||x>=64||y>=64)return
    const cell=grid.charCodeAt(y*64+x),index=cell&127
    // The finish stripe can split a 16 px cell. Its upper part already
    // belongs to zone zero even when the raster still says final zone.
    const line=road.art.finish
    // Keep zone zero through the actual finish crossing. A subsequent
    // coast lap follows the raster without another lap trigger.
    const crossing=p.finish==null||p.zone===0
    const last=nav.anchors.length-1
    if(line&&crossing&&(index===last||index===last-1&&y===Math.floor(line[1]/16))&&
       px>=line[0]&&px<line[0]+line[2]&&py<line[1])p.zone=0
    else if(index!==127){
      // A ramp can pass over a remote part of the course. Retain the
      // approach zone until the flight reaches a neighbouring section.
      const distance=Math.abs(index-p.zone)
      if(p.rampZ&&(nav.flyover?flyover.has(index):Math.min(distance,nav.anchors.length-distance)>3))return
      p.zone=index
    }
    // $80:8934 checks the finish stripe and then the running order on
    // every visit to a flagged cell, even when the zone is unchanged.
    return !!(cell&128)
  }
  road.anchor=p=>nav.anchors[p.zone]
}

// $80:B2B6. Move X first. On a positive X step the sign of the preceding
// comparison can cause a one-pixel overshoot. Y retains carry above the map.
// $80:B346 compares current minus target. -512 snaps to the target,
// +512 still takes a 320-unit step. Rotation here is target minus current.
const snapLimit=rotation=>rotation>0?512:511
function transport(x,y,tx,ty,rotation){
  let frames=0
  while(x!==tx){
    x=x<tx?x+2:Math.max(tx,x-2)
    frames++
  }
  const across=frames
  let negative=0
  while(y<0){y+=3;negative++}
  frames+=negative
  for(;;){
    frames++
    if(y>=ty-3&&y<=ty+2)break
    y+=y<ty?2:-2
  }
  // The descent also waits for the facing angle to settle ($80:B346).
  const turning=Math.max(0,Math.ceil((Math.abs(rotation)-snapLimit(rotation))/320)+1)
  return {across,negative,turning,travel:Math.max(frames,turning)}
}

// A kart at rest must be able to roll away. Check the actual wheel probe
// as well as the visible centre. Super Circuit samples directly under it.
function clearRun(road,pos){
  const offset=road.gba?0:road.mirror?-.4:.4
  const dx=Math.cos(pos.dir),dy=Math.sin(pos.dir)
  for(let n=0;n<=12;n++){
    const x=pos.x+n*.8*dx,y=pos.y+n*.8*dy
    const t=road.surface(x,y-offset)
    // An authored ramp ahead is a valid exit (Bowser Castle 3). Avoid
    // *spawning* on a launch, boost, oil slick or puddle.
    if(t>=128||t>=32&&t<64||!n&&(t===16||t===22||t===24||t===28||road.gba&&t===0))return false
    if(!n&&offset){
      const center=road.surface(x,y)
      if(center>=128||center>=32&&center<64)return false
    }
    if(road.rallySection?.(x,y-offset)===0)return false
  }
  return true
}

// On a bend the outside lane can already be past the stripe's Y before
// crossing the marked portion. Use the unwrapped lap to disambiguate.
function onFinalApproach(p,road){
  return p.gate>0&&p.gate%4===0&&Math.abs(p.s-(p.lap+1)*road.length)<64
}

// Some Super Circuit jumps span two walls with apparently driveable
// ground between them. From rest the kart needs the full boost strip
// plus a run-up. Detect the ramp along the route, also in Mirror.
function beforeJump(road,pos){
  if(!road.gba||road.arena)return pos
  let ramp,wall=false,walls=0
  for(let d=-76;d<=132;d+=2){
    const q=road.at(pos.s+d),tile=road.surface(q.x,q.y)
    if(ramp==null){
      if(d>56)break
      if(tile!==16)continue
      ramp=d
    }
    if(d-ramp>76)break
    if(tile>=128&&!wall)walls++
    if(walls===2&&d>=0&&tile>=128){
      const s=pos.s+ramp-56
      return {...road.at(s),s,side:0}
    }
    wall=tile>=128
  }
  return pos
}

// For packs without a usable native anchor, the path can curve across
// the stripe even though the kart fell on the approach side (Boo Lake).
export function recoveryLanding(p,road,pos){
  pos=beforeJump(road,pos)
  const flip=road.mirror?-1:1,line=road.art.finish
  const pixel=.4*(road.art.resolution??1)
  const lineY=line&&(line[1]-512)*pixel
  const approaching=line&&p.gate&&p.gate%4!==1&&p.linePass===p.lap&&(p.y*flip>=lineY||onFinalApproach(p,road))&&
    p.x>=(line[0]-512)*pixel-32&&p.x<(line[0]+line[2]-512)*pixel+32
  const valid=q=>(!approaching||q.y*flip>=lineY+3.2||
    q.x<(line[0]-512)*pixel||q.x>=(line[0]+line[2]-512)*pixel)&&clearRun(road,q)
  if(valid(pos))return pos
  // The GBA battle route is a guide rectangle, sometimes entirely in
  // lava along one side. Prefer the nearest safe authored battle seat.
  if(road.arena&&road.art.grid){
    let best,distance=Infinity
    for(const [x,y] of road.art.grid){
      const q=road.world(x,y),d=Math.hypot(p.x-q.x,p.y-q.y)
      q.dir=Math.atan2(-q.y,-q.x)
      if(d<distance&&valid(q)){best=q;distance=d}
    }
    if(best)return {...best,s:road.locate({...best,s:p.s,side:23}).s,side:0}
  }
  // Stay on the same branch and only search backwards. road.safe can
  // return its starting point when its limited search is exhausted.
  for(let d=0;d<road.length;d+=2){
    const s=pos.s-d,q=road.at(s)
    if(valid(q))return {...q,s,side:0}
  }
  return pos
}

export function planRecovery(p,road,tile,protectFinish=false){
  const anchor=road.anchor?.(p)
  if(!anchor)return null
  const [tx,anchorY,heading]=anchor,flip=road.mirror?-1:1
  // One final movement uses the incoming vector, then the kart stops.
  const abyss=tile===32||tile===40
  let lava=tile===36
  let steps=(abyss||lava)&&p.impact?Math.max(1,10-p.impact):1
  let x=raw(p.x+(p.dx||0)*unit*steps),y=raw((p.y+(p.dy||0)*unit*steps)*flip)
  // A wall on the final displacement reflects the incoming vector before
  // Lakitu starts lifting. Keep both the initial kick and the damped steps.
  let rebound
  if((lava||abyss)&&road.surface((x-512)*.4,(y-513)*.4*flip)>=128){
    // A previous impact can carry the kart across a gap into a second
    // block. Probe the two axes from the last position before contact.
    const hit={dx:p.dx,dy:p.dy,v:0,mirror:road.mirror,at:steps}
    const vertical=road.surface((x-512)*.4,(y-513)*.4*flip-p.dy*unit)>=128
    const horizontal=road.surface((x-512)*.4-p.dx*unit,(y-513)*.4*flip)>=128
    reflectWall(hit,vertical,vertical===horizontal)
    rebound=hit
    steps+=9
    x+=(hit.dx+8*hit.recoilX)/256
    y+= (hit.dy+8*hit.recoilY)*flip/256
  }
  // A final displacement beyond the map replaces lava with tile $26.
  if(lava&&(x<0||y<0||x>=1024||y>=1024))lava=false
  const ix=Math.floor(x),iy=Math.floor(y)
  // The carrier moves horizontally first, then vertically at tx. A zone
  // anchor beyond the stripe would finish a live kart mid-lift. Retain the
  // native path for a reverse crossing or repayment of a backwards pass.
  let ty=anchorY
  const line=road.art?.finish
  if(protectFinish&&line&&p.gate&&p.gate%4!==1&&p.linePass===p.lap&&
     (iy>=line[1]||raw(p.y*flip)>=line[1]||onFinalApproach(p,road))&&ty<line[1]&&
     tx>=line[0]&&tx<line[0]+line[2]){
    ty=line[1]+24
    // Keep the run-up on the start straight, including narrow bridges.
    for(;ty>line[1]+3;ty--){
      const t=road.surface((tx+x-ix-512)*.4,(ty+y-iy-512)*.4*flip)
      if(t>=64&&t<80)break
    }
    if(ty<=line[1]+3)return null
  }
  const target={x:(tx+x-ix-512)*.4,y:(ty+y-iy-512)*.4*flip}
  const ground=road.surface(target.x,target.y)
  if(ground>=128||ground>=32&&ground<64)return null
  const start=Math.round((p.dir*flip+Math.PI/2)/turnUnit)
  const rotation=(heading-start)<<16>>16
  const {across,negative,turning,travel}=transport(ix,iy,tx,ty,rotation)
  // A long wall lock can miss the first four-tick lift window.
  // A wrong-way warning must fly above Y=-16 before the recovery
  // guide can take its place. It moves two scanlines per field.
  const warning=p.warning
  const exitDelay=warning?Math.max(0,Math.floor((warning.y+warning.vy+warning.ay+4096)/512)):0
  // At eight remaining steps only the measured X reflection missed
  // the first lift window. Damped vector lengths lose the wall axis.
  const late=steps>8||steps===8&&p.verticalRecoil
  // A CPU lava fall starts directly at transport height on the next field.
  const wait=abyss?60:tile===34?61:lava?(p.cpuStart?1:(late?80:76)+exitDelay):111+exitDelay
  const height=abyss?48:7
  const duration=wait+travel+height*2+1
  target.dir=p.dir+flip*rotation*turnUnit
  if(protectFinish&&!clearRun(road,target))return null
  // Project only onto the current part of the unwrapped lap. A rescue cannot
  // take a checkpoint without the next real crossing.
  const pt=road.locate({...target,s:p.s,side:23})
  target.s=Math.min(pt.s,p.gate*road.length/4-.001)
  target.side=pt.side
  return {x,y,tx,ty,steps,rebound,dx:p.dx,dy:p.dy,dir:p.dir,rotation,flip,across,negative,turning,travel,wait,height,duration,target,water:tile===34,lava,abyss}
}

// A flattened kart still slides during the lift. Apply Lakitu's motion
// to the current integer coordinates, retaining the kart's subpixels.
export function carryCrushed(p,f){
  if(f.landed)return
  f.elapsed++
  if(f.lowering){
    p.rescueZ=Math.max(0,p.rescueZ-.5)
    if(!p.rescueZ){
      f.landed=true
      f.landedAge=p.crush.age
    }
    return
  }
  p.rescueZ=heightAt(f,Math.min(f.wait,f.elapsed))
  if(p.crush.phase<4||p.crush.age-p.crush.delay===40)return
  const dx=f.tx-Math.floor(raw(p.x)),dy=f.ty-Math.floor(raw(p.y*f.flip))
  if(dx)p.x+=Math.max(-2,Math.min(2,dx))*.4
  else p.y+=(dy<=3&&dy>=-2?dy:Math.sign(dy)*2)*.4*f.flip
  const turn=Math.abs(f.rotation)<=snapLimit(f.rotation)?f.rotation:Math.sign(f.rotation)*320
  f.rotation-=turn
  p.heading=p.dir+=turn*turnUnit*f.flip
  p.material=64
  if(!dx&&dy<=3&&dy>=-2&&!f.rotation)f.lowering=true
}

export function moveRecovery(p,remaining=p.rescue){
  const f=p.fall
  const tick=f.duration+1-remaining
  if(tick<f.steps){
    const hit=f.rebound
    const incoming=!hit||tick<=hit.at?f:tick===hit.at+1?hit:{dx:hit.recoilX,dy:hit.recoilY}
    p.x+=incoming.dx*unit
    p.y+=incoming.dy*unit
    p.dx=!hit||tick<hit.at?f.dx:tick===hit.at?hit.dx:hit.recoilX
    p.dy=!hit||tick<hit.at?f.dy:tick===hit.at?hit.dy:hit.recoilY
    return
  }
  const frame=clamp(tick-f.wait,0,f.travel)
  const x=Math.floor(f.x),y=Math.floor(f.y)
  const dx=frame>=f.across?f.tx-x:Math.sign(f.tx-x)*frame*2
  const ny=Math.max(0,frame-f.across)
  const start=y+3*f.negative
  const delta=f.ty-start
  const dy=ny<=f.negative?ny*3:3*f.negative+
    (delta>0&&delta<=2*(ny-f.negative)+1?delta:clamp(delta,-2*(ny-f.negative),2*(ny-f.negative)))
  p.x=(f.x+dx-512)*.4
  p.y=(f.y+dy-512)*.4*f.flip
  const amount=frame&&Math.abs(f.rotation)-320*(frame-1)<=snapLimit(f.rotation)?f.rotation:Math.sign(f.rotation)*320*frame
  p.heading=p.dir=f.dir+amount*turnUnit*f.flip
  p.rescueZ=heightAt(f,tick)
}

function heightAt(f,tick){
  if(tick<f.wait)return f.abyss?1/256:clamp(7-(f.wait-tick)*.25,0,7)
  return Math.max(0,f.height-Math.max(0,tick-f.wait-f.travel)*.5)
}

export const flatRise=t=>Math.ceil(clamp(Math.min(t-40,144-t),0,52)/4)
function lavaApproach(tick){
  const t=Math.max(0,tick-3)
  return tick<2?null:-40+Math.floor((776*t-4*t*(t-1))/256)
}

// Position of the top-left 16px OBJ in the 112-line viewport. The
// cloud slows down during approach, then follows the hoist. After
// release it rises independently of the kart, one scanline per tick.
export function rescueSprites(p,delay=0){
  const lift=p.crush?.hoist
  if(lift){
    // The compressed kart keeps its own flutter animation above lava.
    // Lakitu follows that OBJ's rise, then leaves from the release pose.
    const age=p.crush.age-delay
    const tick=lift.elapsed+p.crush.age-(lift.landedAge??p.crush.age)-delay
    const exit=Math.max(0,age-(lift.landedAge??age)-2)
    const pose=Math.min(age,lift.landedAge??age)-p.crush.delay
    const top=tick<49?lavaApproach(tick):39-flatRise(pose)-exit
    return {top,splash:-1}
  }
  if(delay===1&&p.exitLift!=null)return {top:p.exitTop-p.exitLift,shift:p.exitLift,splash:-1}
  if(p.lakituExit)return {top:Math.min(p.exitTop??40,p.lakituExit-33+delay),splash:-1}
  const f=p.fall
  if(!f?.duration)return {top:p.water>0&&!p.warning?Math.min(32,p.water-(p.gbaDriver!=null?105:184)-delay-(p.waterDelay||0)):null,splash:-1}
  const tick=f.duration+1-p.rescue-delay
  // The driver OBJ reads the preceding simulation height. The chasm
  // drop is a screen offset, independent of the stored 1/256 height.
  const shift=Math.floor(heightAt(f,tick-1)*33/8)
  if(f.abyss){
    if(tick<=f.wait)return {top:null,splash:-1,shift:tick===0?f.entryLift||0:-4*clamp(tick,0,15),drop:true,hidden:tick>=15}
    return {top:cloudAnchor(p.driver)-shift,splash:-1,shift,hidden:shift>=134}
  }
  if(f.water){
    const submerged=tick<=f.wait-27
    return {top:tick<f.wait-27?clamp(31+tick,32,64):40-shift,splash:-1,shift,hidden:submerged}
  }
  if(!f.lava){
    return {top:tick<2?null:tick<=f.wait-28?Math.max(-40,tick-43):40-shift,splash:-1,shift}
  }
  const top=tick<49?lavaApproach(tick):40-shift
  let splash=-1
  if(tick>0&&tick<50){
    if(tick<4)splash=0
    else if(tick>=5&&tick<10)splash=1
    else if(tick>=11&&tick<14)splash=2
    else if(tick>=15&&tick<17)splash=3
    else splash=tick>=40||tick>=18&&tick<23?5:4
  }
  return {top,splash,partial:tick>=1&&tick<=4,shift,hidden:splash>=0&&tick>4}
}

export function recoveryAnimation(f,remaining){
  const tick=f.duration+1-remaining
  const phase=(first,last)=>clamp((tick-first)/(last-first),0,1)
  const lift=heightAt(f,tick)
  return {
    sink:f.abyss?phase(0,23)**2*(1-phase(42,60)):1-phase(f.wait-28,f.wait),
    lift:lift/7,arrive:phase(f.wait-55,f.wait-26),depart:phase(f.duration-12,f.duration),
    carry:phase(f.wait,f.wait+f.travel)
  }
}
