import { Yard, ray } from './yard.js'
import { drawWeapon } from './weapon.js'
import { neighbor } from './neighbors.js'
import { weapon } from './geometry.js'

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
export function drawCrosshair(c,hit=false,locked=false,zoom=0,recoil=0){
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
    this.lastShot=this.lastHit=-Infinity
    this.down.clear()
    this.lastTime=performance.now()
    this.nextShot=this.lastShot
    this.shooting=false
    this.keyboard=false
    this.lastCamera=null
    if(!this.yard)this.yard=new Yard(el('camera'))
  }
  get locked(){return document.pointerLockElement===this.canvas}
  get mobile(){return matchMedia('(pointer:coarse)').matches}
  get firstPerson(){return this.locked||this.keyboard}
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
    const zoomFactor=this.mobile&&this.zoom?clamp(440/wide,1,1.8):1
    this.f=wide*lv[this.zoom]*zoomFactor
  }
  point(t,event){
    this.fit()
    if(this.firstPerson)return ray(this.yaw,this.pitch-this.kick*this.recoil(t))
    const rect=this.canvas.getBoundingClientRect()
    const dx=event.clientX-rect.left-this.w/2,dy=event.clientY-rect.top-this.h/2
    if(this.zoom&&Math.hypot(dx,dy)>this.scopeRadius)return
    return ray(this.yaw,this.pitch,dx/this.f,dy/this.f)
  }
  fire(t,gun){
    this.kick=({pistol:.016,m4:.011,ak:.017,awp:.036})[gun]
    this.lastShot=t
  }
  marker(c,state,pitch,t){
    const disc=state.target??state.lastHit
    if(!disc)return
    const x=(disc.x-.5)*2,y=(disc.y-.5)*1.125
    const z=Math.cos(this.yaw)+x*Math.sin(this.yaw)
    const depth=Math.cos(pitch)*z+Math.sin(pitch)*y
    const dx=this.f*(Math.cos(this.yaw)*x-Math.sin(this.yaw))/depth
    const dy=this.f*(Math.cos(pitch)*y-Math.sin(pitch)*z)/depth
    if(!state.target){
      if(this.hitID!==disc.id){this.hitID=disc.id;this.hitAt=t}
      const age=(t-this.hitAt)/340
      if(age>=1)return
      c.save();c.translate(dx,dy)
      c.globalAlpha=1-age
      for(let i=0;i<15;i++){
        c.rotate(2.4)
        const distance=(16+age*55)*(.7+.4*Math.sin(i*8))
        c.fillStyle=i%2?'#ffbf35':'#fffad1'
        c.fillRect(distance,0,10*(1-age),3)
      }
      c.restore()
      return
    }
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
  draw(state,gun,t,locked,id,spectator){
    const dt=clamp((t-this.lastTime)/1000,0,.05)
    this.lastTime=t
    const key=k=>Number(this.down.has(k))
    const speed=dt*1.22
    this.rotate((key('right')-key('left'))*speed,(key('down')-key('up'))*speed)
    this.fit()
    const {w,h,f,ctx:c}=this
    if(!w||!h)return
    const recoil=this.recoil(t)
    const pitch=this.pitch-(this.firstPerson?this.kick*recoil:0)
    const transform='translateZ('+f+'px) rotateX('+(-pitch)+'rad) rotateY('+this.yaw+'rad)'
    if(transform!==this.lastCamera){
      el('world').style.perspective=f+'px'
      this.yard.camera.style.transform=transform
      this.lastCamera=transform
    }
    this.yard.show(state.target,state.stage)
    c.clearRect(0,0,w,h)
    this.scopeRadius=Math.min(w,h)*.475
    if(!this.zoom){
      // Nearest occupied firing lanes, outside the central line of fire.
      const buddies=state.players.filter(p=>p.id!==id&&!p.dnf).slice(0,2)
      const key=buddies.map(p=>p.id+weapon(state.stage,p.side)).join('/')
      if(this.lastRow!==key){
        this.lastRow=key
        this.others=buddies.map((p,i)=>neighbor(p.side,weapon(state.stage,p.side),i))
      }
      this.others.forEach((img,i)=>{
        c.save()
        if(i){c.translate(w,0);c.scale(-1,1)}
        const height=Math.min(h*.60,w*.52)
        const edge=clamp(.16+this.yaw*(i?1:-1)*.7,-.02,.31)
        // On narrow screens the two end lanes overlap the aiming area. Keep
        // their silhouettes below the lowest possible plate in a direct view.
        const y=this.firstPerson&&w>h*1.55?h*.5-height*.22-this.pitch*f:
          h*.5+f*(state.stage===1?.18:state.stage===2?.071:.032)
        c.drawImage(img,w*edge-height*.864,y,height*.864,height)
        c.restore()
      })
    }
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
    this.marker(c,state,pitch,t)
    if(this.firstPerson&&!spectator)drawCrosshair(c,t-this.lastHit<210,locked,this.zoom,recoil)
    c.restore()
  }
}
