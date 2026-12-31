import * as T from '../triggerfriends/three.module.min.js'
import {bank,cx,cy,pitch,yaw,inside} from './route.js'
import {bridgeAt} from './scenery.js'
import {height,fall,clamp,smooth,sideGate} from './rules.js'

// Lens, shoulder height, aerial height, orbit handedness and roadside height.
// The city favours high angles, the mill low angles, the reactor tilted arcs.
const style=[
  [72,2.25,13,1,4.35],
  [78,1.31,9,-1,1.82],
  [68,1.82,11,1,3.35]
]
const {sin,cos,PI}=Math
const ease=x=>smooth(clamp(x,0,1))
function place(out,z,x,y,origin,d){
  const a=bank(z),b=yaw(z),side=x*cos(a)-y*sin(a)
  return out.set(cx(z)-origin.x+side*cos(b),cy(z)-origin.y+x*sin(a)+y*cos(a),d-z-side*sin(b))
}
// Conservative clearance along the camera boom. The deck, gallery, portal,
// and gate extents are already known, so a scene-wide raycast isn't needed.
function headroom(path,d,branch){
  let limit=1
  for(let i=-2;i<=3;i++){
    const z=d+i*8,b=path.band(z),j=Math.floor(z/8)
    if(b.fork){
      if(branch<0&&path.gap(z)>7||Math.abs(b.split-z)<7)return 0
    }else if(inside(z)||j===6||(j>12&&(j+b.sector*5)%27===6)||
      b.sector===2&&[12,15,21].includes(j%32))return 0
    else if(bridgeAt(j))limit=Math.min(limit,.83)
  }
  return limit
}
export function cameraRig(){
  const eye=new T.Vector3(),aim=new T.Vector3(),other=new T.Vector3()
  const origin=new T.Vector2(),oldEye=new T.Vector3(),oldRot=new T.Quaternion()
  let previous,post,station,trip,position,lens,ceiling,checked=-Infinity,sign,priorMode
  return function shoot(cam,shot,me,rival,d,t,v,path,sector,cameraX,dt,cut,motion,tilt,plunge,hit){
    const fresh=previous!==shot||cut
    const [fov,shoulder,altitude,hand,stand]=style[sector]
    const age=Math.max(0,t-shot.start),hero=shot.kind==='hero'
    const branch=me.branch||0,gap=path.gap(d)*branch
    const lift=height(me),level=1+lift-.48*(me.low?1:0)
    const x=gap+me.x*4+(hit?.drift||0),range=path.width(d,branch)-.55
    const jump=shot.kind==='jump'
    let mode=shot.mode
    // A reduced-motion broadcast keeps the horizon fixed and avoids fly-bys.
    if(!motion&&(mode===4||mode===7))mode=hero?3:2
    if(fresh){
      sign=(me.x>.38?-1:me.x<-.38?1:shot.sign||1)*hand
      if(me.x*sign>.38)sign=-sign
      post=null;trip=0;previous=shot
    }
    origin.set(cx(d),cy(d))
    if(mode===5&&(fresh||t-checked>=6||t<checked)){
      checked=t;ceiling=headroom(path,d,branch)
    }
    const pair=rival&&Math.abs(rival.ahead)<=12&&rival.branch*branch>=0&&
      (Math.abs(rival.ahead)>1.5||Math.abs(rival.x-me.x)>.38)
    const together=pair&&['duel','pass'].includes(shot.kind)
    let side=cameraX,back=7.1,y=2.65+lift*.38,roll=0,angle=fov,look=0
    let pan=0,pass=0
    place(aim,d,x,Math.max(-2,level-5*plunge*plunge),origin,d)
    if(together){
      const z=d+rival.ahead
      place(other,z,(rival.branch||0)*path.gap(z)+4*rival.x,1+height(rival),origin,d)
      aim.lerp(other,.46)
    }
    if(mode===1){
      back=6.7;y=1.12+lift*.58;side+=sign*.77;angle=96+Math.min(10,v/80)
      look=12;roll=sign*.025
    }else if(mode===2){
      side=gap+sign*range
      back=jump?4.9:shot.kind==='crash'?4.4:3.3
      y=shoulder+lift*.42+(jump?1.18:0);angle=fov+9
      if(together){
        // Frame both lanes from the less occupied shoulder.
        if(fresh&&Math.abs(me.x+rival.x)>.2)sign=me.x+rival.x<0?1:-1
        side=gap+sign*range
        back=5.6+Math.max(0,-rival.ahead);y=4.2;angle=91
      }
      back+=Math.max(0,4.4-Math.abs(side-x))*.78
      roll=.046*sign
    }else if(mode===3){
      back=together?-9.8-Math.max(0,rival.ahead):-9.1
      side=gap+clamp((cameraX-gap)*.6+sign*1.52,-range,range)
      y=shoulder+.25+lift*.38;angle=together?89:fov+1
      roll=-sign*.025
    }else if(mode===4){
      // Hold an absolute camera post through the pass. On a manual hold,
      // follow from behind between posts instead of teleporting upstream.
      if(post==null){
        post=d+clamp(v/3.6*.46,18,57)
        station=(path.width(post,branch)-.65)*sign
        position=station+branch*path.gap(post)
        trip=post-d
      }
      const delta=d-post
      back=delta>18?18+(delta-18)*(1-ease((delta-18)/35))-11*ease((delta-18)/35):delta
      side=position+(station+branch*path.gap(d-back)-position)*ease((delta-18)/35)
      y=stand+1.1
      const close=1/(1+(delta/9)**2)
      pass=close;pan=sign*Math.tanh(delta/6)
      angle=38+60*Math.sqrt(close)+27*ease((delta-15)/24)
      shot.passed=delta>Math.max(trip,40)
      roll=motion?.019*sin(t*2.7)*close:0
      if(motion)y+=.034*close*sin(t*1.8)
    }else if(mode===5){
      const fork=shot.kind==='fork'
      side=fork?gap*.52:gap+sign*Math.min(3,range-.5)
      back=9+(fork?10:4)*ceiling+Math.max(0,together?-rival.ahead:0)
      y=4.4+(altitude-4.4+(fork?5:0))*ceiling
      angle=fork?94:83
      if(fork)look=9
      if(ceiling===0){side=gap;y=4.2;back=8.5;look=2}
    }else if(mode===6){
      side=x;back=-.4;y=level+.93;look=36;angle=101;roll=.48*bank(d)
    }else if(mode===7){
      const arc=hero?1.93+1.01*ease(age/74):.14+2.86*(.5-.5*cos(PI*age/282))
      side=cameraX+sign*(hero?7.3:6.4)*sin(arc)
      back=cos(arc)*(hero?9.8:8.55);y=1.96+lift*.63+1.8*sin(arc)
      angle=hero?68:fov+5;roll=.057*sign*sin(arc)
    }
    if(mode===0&&!together&&!plunge){
      // Preserve the familiar chase composition supplied by scene.js.
      shot.active=0;shot.pass=0;shot.pan=0;priorMode=0
      oldEye.copy(cam.position);oldRot.copy(cam.quaternion);lens=cam.fov
      return
    }
    if(mode===0){look=plunge?0:1;back=plunge?7:10+Math.max(0,-rival.ahead);angle=91;y=3.6}
    if(hit?.speed&&shot.kind==='crash')back+=hit.back
    const laneMid=branch*path.gap(d-back)
    if(mode!==4&&mode!==6)side+=laneMid-gap
    const edge=path.width(d-back,branch)-.46
    side=laneMid+clamp(side-laneMid,-edge,edge)
    if(mode===7){
      if(hero)back=-Math.max(-back,Math.sqrt(Math.max(0,8.6**2-(side-x)**2)))
      else{
        // Clear narrow decks over the shoulder instead of snapping from
        // behind to in front when a pilot hugs the wall during the orbit.
        const tight=1-ease((Math.hypot(side-x,back)-3)/3)
        y+=(5.65-y)*tight
        angle+=20*tight
      }
    }
    const floorDist=Math.hypot(side-x,back)
    let fallback=mode!==6&&mode!==7&&floorDist<3.8
    if(mode!==6&&back<0&&!hero){
      for(const base of path.gates){
        const g=sideGate(base,branch)
        if(g.d<d-1||g.d>d-back+2||fall(g.k)||g.tick===me.brokenGate)continue
        const u=clamp((g.d-d)/-back,0,1)
        if(g.k>=6||g.hazard||g.closed.some(a=>Math.abs(a*4+branch*path.gap(g.d)-(x+(side-x)*u))<2.55)){
          fallback=true;break
        }
      }
      if(path.band(d).fork&&d<path.band(d).split&&d-back>=path.band(d).split-2)fallback=true
    }
    if(fallback){
      side=branch*path.gap(d-7)+me.x*3.5;back=7;y=2.7+lift*.44;angle=89;look=19
      mode=0;roll=0;pass=0
    }
    if(look)place(aim,d+look,mode===6?x+branch*(path.gap(d+look)-path.gap(d)):x*.82,
      mode===6?1.75+lift*.45:1.55+lift*.4,origin,d)
    place(eye,d-back,side,y,origin,d)
    cam.position.copy(eye)
    cam.lookAt(aim)
    if(tilt)cam.rotateZ(roll+.32*bank(d))
    const vertical=360/PI*Math.atan(Math.tan(angle*PI/360)/Math.max(1.25,cam.aspect))
    // Same-subject tracking uses a short eased dolly. Never interpolate
    // across a hard cut or through the craft on an emergency chase fallback.
    if(!fresh&&motion&&mode===priorMode&&mode!==4&&mode!==6){
      const a=1-Math.exp(-Math.max(.25,dt)*.52)
      cam.position.lerp(oldEye,1-a)
      cam.quaternion.slerp(oldRot,1-a)
      lens+=(vertical-lens)*a
    }else lens=vertical
    oldEye.copy(cam.position);oldRot.copy(cam.quaternion);priorMode=mode
    cam.fov=lens;cam.updateProjectionMatrix()
    shot.active=mode;shot.pass=pass;shot.pan=pan;shot.direction=sign
  }
}
