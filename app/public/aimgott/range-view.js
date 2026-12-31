import { Yard, ray } from './yard.js'
import { drawWeapon } from './weapon.js'
import { effect, sizeOf } from './perks.js'
import { radiusX, radiusY } from './geometry.js'
import { assist, itemLabel, vision } from './perk-view.js'

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export const radiansPerCount=sensitivity=>sensitivity*.022*Math.PI/180
export const aimingFocalLength=(w,h)=>Math.min(w*.71,h*.86)
export async function lockMouse(canvas){
  try{await canvas.requestPointerLock({unadjustedMovement:true})}
  catch(e){
    if(e.name!=='NotSupportedError')throw e
    await canvas.requestPointerLock()
  }
}
import {sight} from '../personal-preview.js'
export function drawCrosshair(c,hit=false,locked=false,zoom=0,recoil=0){
  if(globalThis.lcPersonal&&!hit&&!zoom)return sight(c,lcPersonal,4+recoil*8,locked?'#ff8b38':null)
  c.shadowColor='#000';c.shadowBlur=2
  if(!zoom||hit){
    if(hit)c.rotate(Math.PI/4)
    const gap=hit?7:4+recoil*8
    for(let i=0;i<4;i++){
      c.fillStyle='#111b';c.fillRect(-2,gap-1,4,10)
      c.fillStyle=hit?'#fff':locked?'#ff8b38':'#6dff84'
      c.fillRect(-1,gap,2,8)
      c.rotate(Math.PI/2)
    }
  }
  c.fillStyle=zoom?'#ff3020':'#75ff77'
  c.fillRect(-1,-1,2,2)
}
const el=id=>document.getElementById(id)
const lv=[1,2.25,4.5]

// Inverse of ray(). Aim coordinates are shared across screen sizes, camera
// rotations and zoom levels. Never pin a remote sight to the viewport edge.
export function projectAim(point,yaw,pitch,f){
  const x=(point.x-.5)*2,y=(point.y-.5)*1.125
  const z=Math.cos(yaw)+x*Math.sin(yaw)
  const depth=Math.cos(pitch)*z+Math.sin(pitch)*y
  if(depth<=0)return null
  return {dx:f*(Math.cos(yaw)*x-Math.sin(yaw))/depth,
    dy:f*(Math.cos(pitch)*y-Math.sin(pitch)*z)/depth}
}

function remoteSight(c,x,y,color,crowded){
  c.save()
  c.translate(Math.round(x),Math.round(y))
  if(crowded){
    c.scale(.8,.8)
    c.globalAlpha*=.9
  }
  c.beginPath()
  for(let i=0;i<4;i++){
    c.moveTo(5,0);c.lineTo(11,0)
    c.rotate(Math.PI/2)
  }
  c.lineCap='round'
  c.lineWidth=4;c.strokeStyle='#081122df';c.stroke()
  c.lineWidth=2;c.strokeStyle=color;c.stroke()
  c.restore()
}

// The sight mask and rim share the plate's projected axes, including tilt,
// zoom, jackpot size and the viewer's own Adlerauge bonus.
function plateTransform(c,plate,scale,yaw,pitch,f){
  if(!plate)return
  const centre=projectAim(plate,yaw,pitch,f)
  if(!centre)return
  const right=projectAim({x:plate.x+radiusX(plate.depth)*scale,y:plate.y},yaw,pitch,f)
  const down=projectAim({x:plate.x,y:plate.y+radiusY(plate.depth)*scale},yaw,pitch,f)
  if(!right||!down)return
  const {dx,dy}=centre
  const a=right.dx-dx,b=right.dy-dy,u=down.dx-dx,v=down.dy-dy
  const radius=Math.sqrt(Math.abs(a*v-b*u))
  if(!radius)return
  c.save()
  c.transform(a,b,u,v,dx,dy)
  return radius
}

// Keep both edges visible when the compositor shrinks the 3-D material to
// just a few pixels. Fade into the original bevel at close range.
function plateRim(c,plate,scale,yaw,pitch,f){
  const r=plateTransform(c,plate,scale,yaw,pitch,f)
  if(!r)return
  if(r<27){
    c.globalAlpha*=Math.min(1,(27-r)/9)
    const width=Math.min(.38,1.2/r)
    c.lineWidth=width
    c.beginPath();c.arc(0,0,1+1.5*width,0,2*Math.PI)
    c.strokeStyle='#101824';c.stroke()
    c.beginPath();c.arc(0,0,1+.5*width,0,2*Math.PI)
    c.strokeStyle='#fff9e9';c.stroke()
  }
  c.restore()
}

function clearPlateCentre(c,plate,scale,yaw,pitch,f){
  if(!plateTransform(c,plate,scale,yaw,pitch,f))return
  const mask=c.createRadialGradient(0,0,.62,0,0,1)
  mask.addColorStop(0,'black')
  mask.addColorStop(1,'transparent')
  c.globalCompositeOperation='destination-out'
  c.fillStyle=mask
  c.fillRect(-1,-1,2,2)
  c.restore()
}

// Draw the machined housing entirely outside the playable aperture. Keep
// the fine grooves in a single reusable vector path at any pixel density.
let grooves
function scopeHousing(c,r){
  c.save()
  c.scale(r,r)
  const metal=c.createRadialGradient(0,0,1,0,0,1.15)
  for(const [t,color] of [[0,'#131d23'],[.045,'#65858a'],[.10,'#232e38'],[.19,'#10131c'],
    [.25,'#4e5864'],[.31,'#151c25'],[.68,'#303843'],[.74,'#080c14'],[.78,'#46505b'],[1,'#050608']]){
    metal.addColorStop(t,color)
  }
  c.beginPath()
  c.arc(0,0,1.16,0,Math.PI*2)
  c.arc(0,0,1,0,Math.PI*2,true)
  c.fillStyle=metal
  c.fill('evenodd')
  if(!grooves){
    grooves=new Path2D()
    for(let i=0;i<180;i++){
      const x=Math.cos(i*Math.PI/90),y=Math.sin(i*Math.PI/90)
      grooves.moveTo(x*1.05,y*1.05)
      grooves.lineTo(x*1.098,y*1.098)
    }
  }
  c.lineWidth=.014
  c.strokeStyle='#060912b5'
  c.stroke(grooves)
  const shine=c.createLinearGradient(-.7,-.7,.7,.7)
  shine.addColorStop(0,'#b8e3f09c')
  shine.addColorStop(.26,'#49698800')
  shine.addColorStop(.82,'#160c0900')
  shine.addColorStop(1,'#d4874e52')
  c.strokeStyle=shine
  c.lineWidth=.017
  c.beginPath();c.arc(0,0,1.011,0,Math.PI*2);c.stroke()
  c.restore()
}

function hitBadge(c,name,color,age,dx,dy,w,h){
  c.save()
  c.translate(dx,dy)
  c.globalAlpha=clamp((650-age)/200,0,1)
  const spread=Math.min(1,age/300)
  c.shadowColor='#081222';c.shadowBlur=3
  c.strokeStyle=color;c.lineWidth=3
  c.beginPath();c.arc(0,0,13+spread*10,0,2*Math.PI);c.stroke()
  if(spread<1&&!globalThis.LANcadeMotion?.matches){
    c.save()
    c.globalAlpha*=1-spread*spread
    c.shadowBlur=0
    c.translate(0,21*spread*spread)
    for(let i=0;i<12;i++){
      c.rotate(2.4)
      const travel=(27+i*17%39)*spread*(1.55-.55*spread)
      c.fillStyle=i%2?color:'#fff3bb'
      c.fillRect(18+travel,-1,12-10*spread,2)
    }
    c.restore()
  }
  c.font='800 '+(w<600?16:19)+'px "Barlow Condensed",sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  const width=Math.min(w-16,218,Math.ceil(c.measureText(name).width)+28)
  const left=clamp(-width/2,-w/2-dx+6,w/2-dx-width-6)
  const top=(dy+h/2<74?32:-62)-spread*4
  c.fillStyle='#081324f5';c.lineWidth=2
  c.beginPath();c.roundRect(left,top,width,30,7);c.fill();c.stroke()
  c.fillStyle=color
  c.fillText(name,left+width/2,top+15,width-18)
  c.restore()
}

export class RangeView {
  constructor(canvas){
    this.canvas=canvas
    this.ctx=canvas.getContext('2d')
    this.down=new Set()
    this.sensitivity=2.5
    this.reset()
  }
  reset(){
    this.yaw=this.pitch=this.zoom=this.swayX=this.swayY=this.kick=0
    this.driftX=this.driftY=0
    this.impacts=[]
    this.lastShot=this.lastHit=-Infinity
    this.down.clear()
    this.lastTime=performance.now()
    this.nextShot=this.lastShot
    this.shooting=false
    this.keyboard=false
    this.gamepad=false
    this.lastCamera=null
    this.projection=null
    this.sights=new Map()
    if(!this.yard)this.yard=new Yard(el('camera'))
  }
  get locked(){return document.pointerLockElement===this.canvas}
  get firstPerson(){return this.locked||this.keyboard||this.gamepad||this.tv===true}
  rotate(dx,dy){
    const scale=1/lv[this.zoom]
    this.yaw=clamp(this.yaw+dx*scale,-.77,.77)
    this.pitch=clamp(this.pitch+dy*scale,-.44,.38)
    this.swayX=clamp(this.swayX+dx*2,-1,1)
    this.swayY=clamp(this.swayY+dy*2,-1,1)
  }
  mouse(event){
    if(!this.locked)return
    const a=radiansPerCount(this.sensitivity)
    this.rotate(event.movementX*a,event.movementY*a)
  }
  cycle(){
    this.zoom=(this.zoom+1)%3
    el('zoom').textContent=this.zoom?'Zoom '+this.zoom+'×':'Zoom'
    if(!this.firstPerson&&!this.zoom)this.yaw=this.pitch=0
  }
  pan(dx,dy){
    // Drag the image under the finger. rotate() already applies the zoom.
    const wide=Math.min(this.w*.685,this.h*1.35)
    if(wide>0)this.rotate(-dx/wide,-dy/wide)
  }
  recoil(t){
    const age=t-this.lastShot
    return Math.max(0,1-age/215)**2
  }
  fit(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    const ratio=Math.min(2,window.devicePixelRatio||1)
    if(this.w!==w||this.h!==h||this.ratio!==ratio){
      this.w=w;this.h=h;this.ratio=ratio
      this.canvas.width=w*ratio;this.canvas.height=h*ratio
      this.ctx.setTransform(ratio,0,0,ratio,0,0)
    }
    const wide=this.firstPerson?aimingFocalLength(w,h):Math.min(w*.685,h*1.35)
    // At 94 m the whole plate is only a few pixels wide on a phone. Enlarge
    // the whole view under the scope instead of enlarging the hit area.
    this.f=wide*lv[this.zoom]
  }
  point(t,event){
    if(this.firstPerson)return ray(this.yaw+this.driftX,this.pitch+this.driftY-this.kick*this.recoil(t))
    // Use the camera of the painted target, even between zoom and repaint.
    if(!this.projection||!event)return
    const {yaw,pitch,f,radius}=this.projection
    const rect=this.canvas.getBoundingClientRect()
    const dx=event.clientX-rect.left-rect.width/2,dy=event.clientY-rect.top-rect.height/2
    if(Math.hypot(dx,dy)>radius)return
    return ray(yaw,pitch,dx/f,dy/f)
  }
  fire(t,gun){
    this.kick=({pistol:.016,m4:.011,ak:.017,awp:.036})[gun]
    this.lastShot=t
  }
  otherSights(c,state,pitch,id,dt){
    if(state.phase!=='running'||state.nextStageAt)return
    const step=1-Math.exp(-dt*30)
    const yaw=this.yaw+this.driftX
    let drawn=false
    for(const p of state.players){
      if(p.id===id)continue
      if(!p.online||p.dnf||!p.aim||state.now-p.aim.at>850){
        this.sights.delete(p.id)
        continue
      }
      const prev=this.sights.get(p.id)
      const point=prev?{x:prev.x+(p.aim.x-prev.x)*step,y:prev.y+(p.aim.y-prev.y)*step}:p.aim
      this.sights.set(p.id,point)
      const pos=projectAim(point,yaw,pitch,this.f)
      if(!pos||Math.abs(pos.dx)>this.w/2||Math.abs(pos.dy)>this.h/2)continue
      if(this.zoom&&Math.hypot(pos.dx,pos.dy)>this.scopeRadius)continue
      remoteSight(c,pos.dx,pos.dy,p.ink,state.players.length>=5)
      drawn=true
    }
    if(drawn){
      const player=state.players.find(p=>p.id===id&&!p.dnf)
      clearPlateCentre(c,state.target,sizeOf(state.target,player,state.now),yaw,pitch,this.f)
      clearPlateCentre(c,state.extra,sizeOf(state.extra),yaw,pitch,this.f)
    }
    for(const p of state.players){
      if(!p.lastMiss||p.id===id||p.dnf||!p.online)continue
      const miss=projectAim(p.lastMiss,yaw,pitch,this.f)
      if(!miss||this.zoom&&Math.hypot(miss.dx,miss.dy)>=this.scopeRadius)continue
      const age=Math.max(0,(state.now-p.lastMiss.at)/450)
      c.save()
      c.translate(miss.dx,miss.dy)
      c.globalAlpha=Math.max(0,1-age)
      c.beginPath()
      c.arc(0,0,3+age*10,0,2*Math.PI)
      c.lineWidth=4;c.strokeStyle='#141621';c.stroke()
      c.lineWidth=2;c.strokeStyle=p.ink;c.stroke()
      c.restore()
    }
  }
  marker(c,state,pitch){
    while(this.impacts.length&&state.now-this.impacts[0].at>=650)this.impacts.shift()
    for(const hit of this.impacts){
      const pos=projectAim(hit,this.yaw+this.driftX,pitch,this.f)
      if(!pos||Math.abs(pos.dx)>this.w/2||Math.abs(pos.dy)>this.h/2)continue
      if(this.zoom&&Math.hypot(pos.dx,pos.dy)>this.scopeRadius)continue
      const shooter=state.players.find(p=>p.id===hit.playerId)
      if(shooter)hitBadge(c,shooter.name,shooter.ink,state.now-hit.at,pos.dx,pos.dy,this.w,this.h)
    }
    this.targetPoint=state.target&&projectAim(state.target,this.yaw+this.driftX,pitch,this.f)
    const point=this.targetPoint
    if(!point)return
    const {dx,dy}=point
    // In the long lane the player must actually search, even while scoped.
    if(state.stage===3)return
    const f=this.zoom?this.scopeRadius/Math.hypot(dx,dy):
      Math.min(this.w/2/Math.abs(dx),this.h/2/Math.abs(dy))
    if(f>=1)return
    c.save();c.translate(dx*f*.89,dy*f*.89);c.rotate(Math.atan2(dy,dx))
    c.fillStyle='#ffcb55';c.strokeStyle='#321e0c';c.lineWidth=2
    c.beginPath();c.moveTo(12,0);c.lineTo(-8,-9);c.lineTo(-4,0);c.lineTo(-8,9)
    c.closePath();c.fill();c.stroke();c.restore()
  }
  draw(state,gun,t,locked,id,spectator,stick){
    const dt=clamp((t-this.lastTime)/1000,0,.05)
    this.lastTime=t
    const key=k=>Number(this.down.has(k))
    const speed=dt*1.22
    this.rotate((key('right')-key('left'))*speed,(key('down')-key('up'))*speed)
    if(stick)this.rotate(stick.x*dt,stick.y*dt)
    this.fit()
    const {w,h,f,ctx:c}=this
    if(!w||!h)return
    const player=state.players.find(p=>p.id===id&&!p.dnf)
    if(this.firstPerson&&state.target&&effect(player,'magnet',state.now))assist(this,state.target,dt)
    // The scene and shot ray drift together under a stationary reticle.
    const sway=effect(player,'sway',state.now)?state.now-player.debuff.start:0
    const fade=sway?Math.min(1,(player.debuff.until-state.now)/350):0
    this.driftX=.3*.038*Math.sin(sway*.0051)*fade
    this.driftY=.3*.024*Math.sin(sway*.0073)*fade
    const recoil=this.recoil(t)
    const yaw=this.yaw+this.driftX,pitch=this.pitch+this.driftY-(this.firstPerson?this.kick*recoil:0)
    this.centerAim=ray(yaw,pitch)
    const transform='translateZ('+f+'px) rotateX('+(-pitch)+'rad) rotateY('+yaw+'rad)'
    if(transform!==this.lastCamera){
      el('world').style.perspective=f+'px'
      this.yard.camera.style.transform=transform
      this.lastCamera=transform
    }
    const preview=state.preview?.until>state.now?state.preview:null
    const scale=sizeOf(state.target,player,state.now)
    this.yard.show(state.target,state.stage,state.map,state.extra,scale,preview)
    this.yard.placePlayers(state.players,id,w/h)
    c.clearRect(0,0,w,h)
    this.scopeRadius=Math.min(w,h)*.475
    this.projection={yaw,pitch,f,radius:this.zoom?this.scopeRadius:Infinity}
    c.save()
    c.translate(w/2,h/2)
    this.otherSights(c,state,pitch,id,dt)
    plateRim(c,state.target,scale,yaw,pitch,f)
    plateRim(c,state.extra,sizeOf(state.extra),yaw,pitch,f)
    c.restore()
    if(state.extra&&state.extra.kind!=='skull'){
      const pos=projectAim(state.extra,yaw,pitch,f)
      if(pos&&Math.abs(pos.dx)<w/2&&Math.abs(pos.dy)<h/2){
        const r=f*.49*sizeOf(state.extra)/state.extra.depth
        itemLabel(c,state.extra.kind,w/2+pos.dx,h/2+pos.dy,r,w,h)
      }
    }
    vision(c,w,h,player,state.now)
    if(!this.zoom&&!spectator){
      c.save()
      if(!this.firstPerson)c.translate(0,h*.085)
      drawWeapon(c,w,h,t/1000,recoil,this.swayX,this.swayY,locked,gun)
      c.restore()
      this.swayX*=Math.exp(-dt*12);this.swayY*=Math.exp(-dt*12)
    }
    c.save()
    c.translate(w/2,h/2)
    if(this.zoom){
      const r=this.scopeRadius
      c.beginPath();c.rect(-w/2,-h/2,w,h);c.arc(0,0,r,0,Math.PI*2)
      c.fillStyle='#050608';c.fill('evenodd')
      scopeHousing(c,r)
      const ring=c.createRadialGradient(0,0,.73*r,0,0,r)
      ring.addColorStop(0,'#1c313000');ring.addColorStop(1,'#0e171bb8')
      c.fillStyle=ring;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
      c.fillStyle='#0a0a0c'
      c.fillRect(-r,-1,2*r,1.5);c.fillRect(-1,-r,1.5,2*r)
      for(let j=0;j<4;j++){
        c.rotate(Math.PI/2)
        c.fillRect(-2,r*.46,4,r*.54)
        for(let i=1;i<=5;i++)c.fillRect(-4,r*i*.075,8,1.2)
      }
      c.fillStyle='#fff';c.font='700 18px Barlow';c.textAlign='center'
      c.fillText('ZOOM '+this.zoom+'×',0,-r*.77)
    }
    this.marker(c,state,pitch)
    if(this.firstPerson&&!spectator)drawCrosshair(c,t-this.lastHit<210,locked,this.zoom,recoil)
    c.restore()
  }
}
