import {flow,route} from './path.js'
import {routeLength} from './world.js'
import {surface,landscape,W,project} from './art.js'
import {random} from './world.js'

// Keep the discovered ground separate from the current line of sight.
// In exploration the browser never constructs a map from the secret seed.
export class Fog{
  constructor(n,explore){
    this.n=n;this.explore=explore
    this.paths=new Map()
    this.tiles=new Uint8Array(n*n).fill(255)
    this.mask=surface(n,n)
    this.ink=this.mask.getContext('2d')
    this.image=this.ink.createImageData(n,n)
    const rand=random(524)
    const data=this.image.data
    for(let i=0;i<n*n;i++){
      const x=i%n,y=Math.floor(i/n)
      const glow=Math.floor(3*Math.sin(x*.45+y*.3)+3*Math.cos(y*.55-x*.25)+rand()*6)
      const glint=rand()<.015?16:0
      data.set([21+glow+glint,39+glow+glint,60+glow+glint,255],i*4)
    }
    this.ink.putImageData(this.image,0,0)
  }

  update(encoded,land,starts){
    const runs=atob(encoded),changed=[]
    const data=this.image.data
    let index=0
    for(let i=0;i<runs.length;i+=2){
      const end=index+runs.charCodeAt(i),code=runs.charCodeAt(i+1)
      if(!code){index=end;continue}
      for(;index<end;index++){
        if(this.explore&&this.tiles[index]===255){
          this.tiles[index]=(code&7)-1
          changed.push(index)
        }
        const offset=4*index
        data[offset]=8;data[offset+1]=18;data[offset+2]=36
        data[offset+3]=code&8?0:157
      }
    }
    this.ink.putImageData(this.image,0,0)
    if(changed.length){
      landscape(null,null,{n:this.n,canvas:land,starts,changed,tiles:this.tiles})
      this.paths.clear()
    }
  }

  // Unknown terrain is impassable for estimates only. The actual simulation
  // still routes troops on the server and may find a shorter way.
  preview(from,to){
    if(!this.explore||from?.[0]==null||to?.[0]==null)return
    const key=from+'>'+to
    if(!this.paths.has(key)){
      const tiles=this.tiles.map(t=>t===255?3:t)
      const points=route(flow(tiles,...to),...from)
      this.paths.set(key,points.length>1?{points,length:routeLength(points,tiles)}:null)
    }
    return this.paths.get(key)
  }

  draw(ctx){
    ctx.save()
    ctx.imageSmoothingEnabled=true
    ctx.transform(8,4,-8,4,W/2,26)
    ctx.drawImage(this.mask,0,0)
    ctx.restore()
  }
}

export function drawFrontier(ctx,frontier,scout,z){
  const marks=scout?[scout]:frontier
  if(!marks?.length)return
  ctx.save()
  const size=Math.max(9,11/z)
  ctx.font='bold '+size+'px Segoe UI'
  ctx.textAlign='center'
  for(const [x,y] of marks){
    const [a,b]=project(x,y)
    ctx.beginPath();ctx.arc(a,b,size,0,Math.PI*2)
    ctx.fillStyle='#132436ee';ctx.fill()
    ctx.strokeStyle=scout?'#7affd3':'#ffdf95';ctx.lineWidth=1.5/z;ctx.stroke()
    ctx.fillStyle=ctx.strokeStyle;ctx.fillText(scout?'➤':'?',a,b+size*.35)
  }
  ctx.restore()
}
