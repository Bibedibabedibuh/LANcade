import {art} from './art.js'
import {sockets} from './lighting.js'

// One light mask per atlas tile. The same mask works with every owner's
// palette, at any camera scale. Windows and animated flames are drawn later.
const cache=new Map()
function exposure(theme,kind,keep){
 const key=theme*64+(keep?32:0)+kind
 if(cache.has(key))return cache.get(key)
 const size=keep?160:128,row=keep?theme:kind===6||kind===1?8+theme:theme*2
 const tile=document.createElement('canvas')
 tile.width=tile.height=size
 const g=tile.getContext('2d')
 g.drawImage(keep?art.forts:art.structures,kind*size,row*size,size,size,0,0,size,size)
 const pixels=g.getImageData(0,0,size,size),d=pixels.data
 const original=d.slice()
 const b={x:size/2,y:keep?134:Math.round(size*.8),k:kind,spriteWidth:size}
 const lights=sockets(b,keep?kind+1:null,theme)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4
  if(!d[i+3])continue
  const rim=y<2||!original[i-8*size+3]||x>size-3||!original[i+11]
  // Preserve team paint and the deepest ink lines. Light grazes the
  // exposed upper contour, leaving the recesses cool.
  const signal=d[i]>50&&d[i+1]<8&&d[i+2]<8
  const value=Math.max(d[i],d[i+1],d[i+2])/255
  const sky=rim&&value>.18
  let warmth=0
  for(const p of lights){
   if(!p.light.torch&&!p.light.rows)continue
   const dx=x-p.cx,dy=y-p.cy
   warmth=Math.max(warmth,1-(dx*dx+dy*dy*.72)/330)
  }
  d[i]=sky?143:13+warmth*226
  d[i+1]=sky?181:22+warmth*89
  d[i+2]=sky?235:60-warmth*38
  d[i+3]*=(signal?.55:1)*(sky?.49:.31+.24*y/size)*Math.min(1,value*5)
 }
 g.putImageData(pixels,0,0)
 cache.set(key,tile)
 return tile
}

export function shadeFacade(c,b,level,theme,night){
 if(night<.01||b.time)return
 const keep=level!=null,size=keep?188:67+b.level*2
 const tile=exposure(theme,keep?level-1:b.k,keep)
 c.save()
 c.globalAlpha*=night
 c.drawImage(tile,Math.round(b.x-size/2),Math.round(b.y-(keep?134:size*.8)),size,size)
 c.restore()
}

// Soft contact below the masonry without dimming the team's banners.
let patch
export function foundation(c,x,y,width){
 if(!patch){
  patch=document.createElement('canvas')
  patch.width=96;patch.height=48
  const g=patch.getContext('2d')
  g.scale(1,.5)
  const grad=g.createRadialGradient(48,48,5,48,48,47)
  grad.addColorStop(0,'#1b100edb');grad.addColorStop(.58,'#160d19a9');grad.addColorStop(1,'#1b100e00')
  g.fillStyle=grad;g.fillRect(0,0,96,96)
 }
 c.drawImage(patch,x-width*.64,y-width*.33,width*1.28,width*.64)
}
