import {landscape} from './materials.js'

// Split the original sky strip by palette. Keep silhouettes fixed on the
// near plane, and move the clouds and distant details behind them.
export function layeredSky(source,road){
  // Ghost outlines and faces, like Alpine snow caps, span both palette
  // groups. Keep each panorama intact while the camera turns.
  // Super Circuit also supplies a flattened panorama. Bright castle
  // highlights must rotate with their walls, never with a cloud layer.
  if(road.art.grid||['wood','mountain'].includes(landscape(road).type))return ()=>source
  const copy=()=>{
    const el=document.createElement('canvas')
    el.width=source.width;el.height=source.height
    const c=el.getContext('2d')
    c.drawImage(source,0,0)
    return c
  }
  const front=copy(),back=copy(),out=copy()
  const a=front.getImageData(0,0,1024,120),b=back.getImageData(0,0,1024,120)
  const near=new Uint32Array(a.data.buffer),far=new Uint32Array(b.data.buffer)
  const classic=road.art.key.startsWith('classic/'),theme=road.art.theme
  for(let y=60;y<108;y++){
    const counts=new Map()
    let base=0,best=0
    for(let i=y*1024;i<(y+1)*1024;i++){
      const n=(counts.get(near[i])||0)+1
      counts.set(near[i],n)
      if(n>best){best=n;base=near[i]}
    }
    for(let i=y*1024;i<(y+1)*1024;i++){
      const r=a.data[4*i],g=a.data[4*i+1],blue=a.data[4*i+2]
      const cloud=r>216&&g>205&&blue>197
      const distant=theme===7||theme===5&&classic||
        theme===6&&classic&&r>170&&g<162||theme===1&&!classic&&blue>=g&&r>90||
        theme===3&&!classic&&r>242||theme===5&&!classic&&r>22&&blue>46||
        theme===4&&classic&&blue>200||cloud
      if(distant||near[i]===base)near[i]=0
      else far[i]=base
    }
  }
  front.putImageData(a,0,0);back.putImageData(b,0,0)
  let previous
  return (cam,yaw)=>{
    const lateral=cam.y*Math.cos(yaw)-cam.x*Math.sin(yaw)
    const wind=theme===0||theme===6||theme===4?0:cam.tick*.022
    const shift=Math.round(lateral*.14+wind)
    if(shift!==previous){
      previous=shift
      const x=(shift%1024+1024)%1024
      out.drawImage(back.canvas,x-1024,0);out.drawImage(back.canvas,x,0)
      out.drawImage(front.canvas,0,0)
    }
    return out.canvas
  }
}

// Small themed particles are deterministic in camera heading and race time.
export function scenery(c,road,cam,yaw,horizon){
  const {w,tick:t}=cam
  const name=road.name
  const ember=name.startsWith('Bowser Castle'),space=name.startsWith('Rainbow')
  const wood=cam.light.style.type==='wood',fog=name.startsWith('Ghost'),frost=/^(Vanilla|Frigid|Alpine)/.test(name)
  const jungle=/^(Evening|Jungle|Rice)/.test(name)
  const desert=/^(Sparkle|Choco|Sunrise)/.test(name)
  c.save()
  if(fog){
    for(let i=0;i<5;i++){
      const u=((i*163+t*.14-yaw*112)%900+900)%900-90
      for(let j=0;j<7;j++){
        c.fillStyle=wood?'#1010100b':'#bad6ff0b'
        c.fillRect(Math.floor(u+j*6),horizon-5+Math.round(3*Math.sin(i+j*.4)),111-12*j,5)
      }
    }
  }
  for(let i=0;i<(space?48:19);i++){
    const a=i*2.39996-yaw
    const x=Math.round(w*.5+cam.fx*Math.tan(a)+Math.sin(i+t*.023)*7)
    if(Math.cos(a)<0||x<0||x>=w)continue
    const phase=((t*.008+i*.618)%1+1)%1
    const y=Math.floor(horizon*(space?.1+.85*((i*17)%47)/47:ember||jungle?1.18-phase*.92:frost?phase*1.32:.55+phase*.52))
    c.globalAlpha=(space?.68:.45)*(.55+.45*Math.sin(i+t*.08))
    c.fillStyle=wood?cam.light.style.particle:ember?'#ff8b27':space?'#ffbaff':frost?'#fff':jungle||fog?'#e7ff76':desert?'#ffca81':'#ffeaa2'
    c.fillRect(x,y,space||jungle?3:2,1)
    if(space||ember||jungle)c.fillRect(x+1,y-1,1,3)
  }
  c.restore()
}
