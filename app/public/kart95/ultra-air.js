import {mist} from './materials.js'
import {screenPoint} from './scene3d.js'
import {wetTile} from './ultra-ground.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const fract=x=>x-Math.floor(x)
const tau=2*Math.PI

// Add light only around known emitters. Stepped falloff and nearest-neighbour
// scaling preserve the dark outlines, HUD and white pixels of ordinary sprites.
const masks=new Map()
export function bloom(c,x,y,r,color,strength){
  if(!(r>0&&strength>0))return
  let mask=masks.get(color)
  if(!mask){
    mask=document.createElement('canvas')
    mask.width=mask.height=32
    const ctx=mask.getContext('2d')
    ctx.fillStyle=color
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
      const d=Math.hypot(i-15.5,j-15.5)/16
      if(d<1){ctx.globalAlpha=Math.round(24*(1-d)**2)/24;ctx.fillRect(i,j,1,1)}
    }
    masks.set(color,mask)
  }
  c.save()
  c.globalCompositeOperation='lighter'
  c.globalAlpha*=strength
  c.drawImage(mask,x-r,y-r,2*r,2*r)
  c.restore()
}

export function rainRing(c,x,y,r,alpha){
  c.save()
  c.fillStyle='#cef7ff'
  for(const size of [r,r*.61]){
    c.globalAlpha=alpha*(size===r?.62:.33)
    const n=Math.min(48,Math.ceil(size*4))
    for(let i=0;i<n;i++){
      const a=i*tau/n
      c.fillRect(Math.round(x+Math.cos(a)*size),Math.round(y+Math.sin(a)*size*.31),2,1)
    }
  }
  c.restore()
}

// Map-anchored banks of haze cross the track below the driver's sightline.
// Cover is sampled in world space even while spectating or driving in reverse.
export function banks(c,cam,road,horizon){
  const {w,x,y,driftX,driftY,light,sand}=cam
  const {type}=light.style,t=light.time
  const mountain=/Alpine|Ridge/.test(road.name)
  const dust=type==='desert'||type==='mud'||sand>0
  const haze=({wood:.25,cavern:.21,swamp:.27,castle:.14,ice:.14,mud:.075,desert:.16})[type]||0
  const power=Math.max(mountain?.25:0,haze,.15*light.rain,.21*cam.snow,.32*sand)
  c.save()
  const color=cam.fogColor.map(n=>Math.round(n*255))
  c.fillStyle='rgb('+color.join(',')+')'
  if(power){
    const step=dust?2:4
    for(let j=0;j<7;j++){
      const depth=22+j*11
      const lift=mountain?3.5:Math.min(1.7,j*.26)
      const row=Math.round(cam.vanish+(cam.height-lift)*cam.f/depth)
      const size=Math.max(2,Math.round((dust?.52:1.55)*cam.f/depth))
      const drift=dust?4.8:1.1
      for(let u=0;u<w;u+=step){
        const side=(u-w/2)*depth/cam.fx
        const px=x+cam.cos*depth-cam.sin*side,py=y+cam.sin*depth+cam.cos*side
        const intensity=mist((px-driftX*drift)*.94,(py-driftY*drift)*(dust?2.75:.94))
        if(intensity<.35)continue
        const strength=clamp((intensity-.35)*2.5)
        const middle=row-Math.round((strength-.5)*size)
        const height=Math.max(1,Math.round(size*.32))
        for(let band=-3;band<=3;band++){
          c.globalAlpha=power*strength*(4-Math.abs(band))**2*.039
          c.fillRect(u,middle+band*height,step,height)
        }
      }
    }
  }
  if(cam.space&&!light.reduced){
    const a=fract((t+1.6)/7)
    if(a<.23){
      const u=Math.round(w*(1-a*4)),v=Math.round(horizon*(.1+2.6*a))
      for(let i=0;i<24;i++){
        c.fillStyle=i<3?'#fff':'#9ddfff';c.globalAlpha=.85*(1-i/24)
        c.fillRect(u+i,v-(i>>2),2,1)
      }
    }
  }
  // The lightning pulse is rare, single peaked and disabled for reduced motion.
  if(cam.flash>0){
    c.globalAlpha=cam.flash*2
    c.fillStyle='#edf6ff'
    const seed=Math.floor((cam.tick+480)/947)
    const start=Math.floor(w*(.18+.64*fract(.86+seed*.618)))
    function bolt(x,y,length,side,width){
      let dx=0
      for(let i=0;i<length;i++){
        if(i%5===0)dx=side*(fract(Math.sin(i*83+seed+width)*7981)<.45?-1:2)
        const step=i%3?dx:0
        c.fillRect(x+Math.min(0,step),y+i,Math.abs(step)+width,1)
        x+=step
        if(width===2&&i===Math.floor(length*.38))bolt(x,y+i,Math.floor(length*.42),-side,1)
      }
    }
    bolt(start,0,horizon,start>w/2?-1:1,2)
  }
  c.restore()
}

export function detailsAt(c,cam,road,pt,tile,phase,seed,x,y){
  const {type}=cam.light.style,t=cam.light.time
  const u=Math.round(pt.u),v=Math.round(pt.v)
  const ground=screenPoint(cam,x,y)
  if(!ground)return
  const gy=Math.round(ground.v)
  if(type==='wood'||type==='swamp'){
    bloom(c,u,v,6,type==='wood'?cam.light.style.particle:'#b0ff63',.65)
  }else if(type==='meadow'&&seed>.78){
    const flap=1+Math.round(Math.abs(Math.cos(t*10+seed))*2)
    c.fillStyle=seed>.9?'#ff8b67':'#ffdf50'
    c.fillRect(u-flap,v-1,flap,2);c.fillRect(u+1,v-1,flap,2)
    c.fillStyle='#583e52';c.fillRect(u,v,1,2)
    return true
  }else if(type==='beach'&&wetTile(tile)){
    rainRing(c,u,gy,Math.max(2,pt.scale*.8*phase),c.globalAlpha)
  }else if(type==='cavern'){
    if(seed<.48){
      if(phase<.68){
        c.fillStyle='#bbfaff'
        c.fillRect(u,gy-Math.round((1-(phase/.68)**2)*pt.scale*3.5),1,3)
      }else if(tile>=64&&tile<128||wetTile(tile)){
        rainRing(c,u,gy,(phase-.68)*pt.scale*1.8,c.globalAlpha*.7)
      }
    }else if(tile===38||tile>=80&&tile<128){
      const h=Math.round(Math.min(16,pt.scale*.95))
      bloom(c,u,gy-h/2,h,'#76caff',.5)
      for(let i=0;i<h;i++){
        const s=Math.floor(Math.min(i,h-i)*.32)
        c.fillStyle='#65a3ff';c.fillRect(u-s,gy-i,s+1,1)
        c.fillStyle='#bbffff';c.fillRect(u+1,gy-i,s,1)
      }
    }
    return true
  }else if(type==='castle'&&tile===36){
    bloom(c,u,v,6,'#ff6926',.7)
    c.save();c.fillStyle='#504352';c.globalAlpha*=.47
    c.fillRect(u-3,v-6,7,4);c.fillRect(u-1,v-8,4,2);c.restore()
  }
}

// Lens drops live exclusively at the edges, behind the actual HUD.
export function lens(c,cam){
  const t=cam.light.time
  if(cam.light.rain&&!cam.light.reduced){
    c.save()
    for(let i=0;i<14;i++){
      const a=fract(t*(.21+i%4*.04)+i*.618)
      const x=Math.round((i%2?.91:.013)*cam.w+fract(i*.279)*cam.w*.078+a*3)
      const y=Math.round((.09+.69*fract(i*.39)+a*a*.2)*cam.h)
      c.globalAlpha=cam.light.rain*Math.sin(a*Math.PI)*.52
      c.fillStyle='#294468';c.fillRect(x-1,y,4,4);c.fillRect(x,y-2,2,7)
      c.fillStyle='#b8e3ff';c.fillRect(x-1,y,3,3);c.fillRect(x,y-1,2,5)
      c.fillStyle='#fff';c.fillRect(x,y,1,1)
    }
    c.restore()
  }
}
