import {banks,detailsAt} from './ultra-air.js'
import {mist,reflectionAt} from './materials.js'
import {screenPoint} from './scene3d.js'
import {shadow} from './race-art.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const fract=x=>x-Math.floor(x)

// Three hard-edged masks on the sprite pixel grid form a soft penumbra
// without filtering the sprite. A small contact core stays at the tyres.
export function castShadow(c,cam,radius,lift=0,small=false){
  if(!cam.light)return shadow(c,radius,small)
  const {sun,dusk,night}=cam.light
  const raised=clamp(lift/6),stretch=(.17+.54*dusk)*(1-night)*sun
  if(cam.ultra){
    // Increase penumbra width with separation. Grounded tyres keep a dark core.
    const soft=clamp(lift/4)
    c.save()
    c.translate(stretch*radius*(cam.cos*.66-cam.sin*.8)+cam.flash*radius*1.2,radius*.05)
    c.scale(1+stretch*.53,1+raised*.46)
    const alpha=c.globalAlpha
    for(let i=0;i<5;i++){
      c.globalAlpha=alpha*(.21-.026*i)*(.68+.38*sun+cam.flash)*(1-.68*soft)
      shadow(c,radius*(.84+i*.085+(i-1)*soft*.23),small)
    }
    c.restore()
    if(!small&&soft<.42){
      c.save();c.globalAlpha*=.55*(1-soft/.42);c.scale(1,.7);shadow(c,radius*.86);c.restore()
    }
    return
  }
  const offset=stretch*radius*(cam.cos*.66-cam.sin*.8)
  const alpha=c.globalAlpha
  c.save()
  c.translate(offset,.05*radius)
  c.scale(1+stretch*.53,1+raised*.46)
  for(const [size,power] of [[1.24,.19],[1,.29],[.76,.31]]){
    c.globalAlpha=alpha*power*(.72+.35*sun)*(1-.55*raised)
    shadow(c,radius*size*(1+raised*.18),small)
  }
  c.restore()
  if(!small&&raised<.55){
    c.save()
    c.globalAlpha*=.44*(1-raised*1.8)
    c.scale(1,.75)
    shadow(c,radius*.84)
    c.restore()
  }
}

// This pass precedes the upright sprite planes and the HUD. Only the
// distant ground and the last lines of the skyline can shimmer.
function shimmer(c,cam,horizon){
  const {w,light}=cam
  const scale=c.canvas.height/cam.h
  const top=Math.max(0,horizon-6)
  for(let y=top;y<horizon+16;y+=2){
    const shift=Math.round((mist(y*2,light.time*11)-.5)*5*Math.sin(.63*y+light.time*3))
    if(shift)c.drawImage(c.canvas,0,y*scale,w*scale,2*scale,shift,y,w,2)
  }
}

// Draw fine stepped shafts in world direction. The camera may rotate or
// cut to another kart without changing the atmospheric pattern.
function shafts(c,cam,horizon){
  const {style,time,night,rain,ultra,dusk}=cam.light
  const cave=style.type==='cavern'||style.type==='wood'
  if(!cave&&(!style.open||night>.5||rain>.5))return
  const angle=Math.atan2(cam.sin,cam.cos)
  const distance=cam.y*.018+cam.x*.012
  c.fillStyle=style.type==='wood'?style.particle:cave?'#9ccfff':dusk>.35?'#ffbf6a':'#ffe99b'
  const step=ultra?2:4
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4-angle+.32
    if(Math.cos(a)<.52)continue
    const origin=cam.w/2+cam.fx*Math.tan(a)+Math.sin(distance+i)*22
    const power=(cave?.115:.064)*(.76+.24*mist(i*23+time,distance))
    for(let y=0;y<horizon+36;y+=step){
      const size=12+y*.4
      const x=Math.round(origin-y*.56)
      if(x>cam.w+size||x< -size)continue
      c.globalAlpha=power*clamp((horizon+36-y)/56)
      c.fillRect(x,y,Math.round(size*.32),step)
      c.globalAlpha*=.53
      c.fillRect(x+Math.round(size*.43),y,Math.round(size*.53),step)
      c.fillRect(x-6,y,3,step)
    }
  }
}

function lampMist(c,cam,road){
  const {lamps,light}=cam
  if(!lamps.length)return
  const thick=light.rain||light.style.type==='wood'||light.style.type==='cavern'
  const strength=cam.ambient.beams*(thick?.085:.043)
  const slices=12
  c.fillStyle='#ffefb5'
  for(let i=0;i<lamps.length;i+=4){
    const x=lamps[i],y=lamps[i+1],dx=lamps[i+2],dy=lamps[i+3]
    if(Math.abs(cam.x-x)+Math.abs(cam.y-y)>100)continue
    // Stop each shaft at a raised border instead of shining through it.
    let old
    for(let j=0;j<=slices;j++){
      const d=1.6+j*29/slices,px=x+dx*d,py=y+dy*d
      if(road.surface(px,py)>=128)break
      const radius=.92+d*.27
      const a=screenPoint(cam,px-dy*radius,py+dx*radius,.52+d*.024)
      const b=screenPoint(cam,px+dy*radius,py-dx*radius,.52+d*.024)
      if(!a||!b||a.z<4||b.z<4){old=null;continue}
      if(old){
        c.globalAlpha=strength*(1-j/(slices+1))*(.7+mist(px+light.time,py)*.6)
        c.beginPath()
        c.moveTo(Math.round(old.a.u),Math.round(old.a.v))
        for(const pt of [a,b,old.b])c.lineTo(Math.round(pt.u),Math.round(pt.v))
        c.closePath();c.fill()
      }
      old={a,b}
    }
  }
}

// Sample a bounded lattice around the eye. Each cell has the same seed
// when revisited, regardless of frame time, player count or network jitter.
function motes(c,cam,road){
  const {style,time,ultra}=cam.light
  const type=style.type
  const up=['castle','swamp','cavern','wood','space'].includes(type)
  const cell=ultra?7:10
  const i0=Math.floor(cam.x/cell),j0=Math.floor(cam.y/cell)
  const range=Math.ceil(82/cell)
  c.fillStyle=style.particle
  for(let j=j0-range;j<=j0+range;j++)for(let i=i0-range;i<=i0+range;i++){
    const seed=fract(Math.sin(i*17.73+j*97.61)*9532)
    const phase=fract(seed*23+time*(up?.22:.15))
    const wind=ultra?(phase-.5)*3.2:0
    const fixed=ultra&&type==='cavern'
    const x=(i+seed)*cell+(fixed?0:Math.sin(phase*5+seed)*1.8+(ultra?wind*cam.wind.x:0))
    const y=(j+fract(seed*87))*cell+(fixed?0:Math.cos(phase*4)*1.2+(ultra?wind*cam.wind.y:0))
    const z=(x-cam.x)*cam.cos+(y-cam.y)*cam.sin
    if(z<9||z>78||Math.abs((y-cam.y)*cam.cos-(x-cam.x)*cam.sin)>z*.5*cam.w/cam.fx)continue
    const tile=road.surface(x,y)
    if((type==='asphalt'||type==='mountain')&&(cam.light.rain||cam.night||tile<80||seed<.75))continue
    const water=tile===34||tile===92
    const elevation=type==='beach'&&water?1.2*Math.sin(phase*Math.PI):
      (up?phase:1-phase)*(type==='desert'?1.6:6)
    const pt=screenPoint(cam,x,y,elevation)
    if(!pt||pt.v>cam.h)continue
    const u=Math.round(pt.u),v=Math.round(pt.v)
    c.globalAlpha=(ultra?.77:.52)*Math.sin(phase*Math.PI)*clamp((78-z)/24)*clamp((z-9)/15)
    if(fixed&&seed>=.48)c.globalAlpha=.79*clamp((78-z)/24)*clamp((z-9)/15)
    if(ultra&&detailsAt(c,cam,road,pt,tile,phase,seed,x,y))continue
    c.fillStyle=water&&type==='beach'?'#d9ffff':style.particle
    if(type==='swamp'){
      c.fillRect(u-1,v,1,2);c.fillRect(u+1,v,1,2)
      c.fillRect(u,v-1,1,1);c.fillRect(u,v+2,1,1)
    }else if(type==='ice'||type==='space'){
      c.fillRect(u-1,v,3,1);c.fillRect(u,v-1,1,3)
    }else if(type==='forest'||type==='garden'||type==='asphalt'||type==='mountain'){
      c.fillRect(u,v,2,1);c.fillRect(u+(phase<.5?1:-1),v+1,2,1)
    }else c.fillRect(u,v,type==='desert'?4:2,type==='castle'?2:1)
  }
}

export function airPass(c,cam,road,horizon){
  const l=cam.light
  c.save()
  if(l.ultra&&!l.reduced&&l.style.hot&&!l.rain&&l.night<.5)shimmer(c,cam,horizon)
  if(l.ultra)banks(c,cam,road,horizon)
  shafts(c,cam,horizon)
  if(!l.ultra)lampMist(c,cam,road)
  if(!l.reduced)motes(c,cam,road)
  c.restore()
}

// Reflect the source frame, never a rectangle copied from the full scene.
// Restrict the mirrored image to wet or glossy terrain under the object.
export function mirrorSprite(c,cam,road,o,z,paint){
  if(!cam.light?.ultra||z>82)return
  const tile=road.surface(o.x,o.y)
  const amount=reflectionAt(o.x,o.y,tile,cam.light)*clamp((82-z)/42)
  if(amount<.015)return
  c.save()
  c.globalAlpha*=amount*.8
  c.scale(1,tile===34||tile===92?-.51:-.69)
  paint()
  c.restore()
}
