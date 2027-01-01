import {groups,pairs} from './art/terrain.js'
import {art,biome} from './art.js'
import {SIZE,tileMap,groundCodes} from './terrain.js'
import {reliefTiles} from './relief.js'
import {bridgeTiles} from './bridges.js'
export {SIZE,tileMap}
function blend(a,x,y){
 return (a[0]*(1-x)+a[1]*x)*(1-y)+(a[2]*(1-x)+a[3]*x)*y
}

const textures=new Map()
function texture(land){
 if(textures.has(land))return textures.get(land)
 const src=art[['forest','iceland','swamp','xswamp'][biome(land)]]
 if(land<3)return src
 const tile=document.createElement('canvas')
 tile.width=src.width;tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const image=c.getImageData(0,0,tile.width,tile.height),p=image.data
 // Keep value steps and silhouettes when adapting the two badlands sets.
 for(let i=0;i<p.length;i+=4){
  const r=p[i],g=p[i+1],b=p[i+2],l=(r*3+g*6+b)/10
  const water=land===3?b>r&&g>=r:land===5&&g>=r&&g>b
  if(land===4)p.set([l*1.52+35,l*1.25+22,l*.75+9],i)
  else if(water)p.set(land===3?[154+l*3,l*2.7+10,l*.37]:[98+l*2.8,l*.38,l*.28],i)
  else if(land===3)p.set([r*.8+18,g*.82+9,b*.75+10],i)
  else if(r>g*1.5&&r>b*1.5)p.set([l*1.36+46,l*.96+19,l*.68+14],i)
  else p.set([l*1.18+27,l*.56+12,l*.62+17],i)
 }
 c.putImageData(image,0,0);textures.set(land,tile)
 return tile
}
const terrainLookup=groups.map(tables=>{
 const lookup=new Map()
 for(const [i,[base,cover]] of pairs.entries())for(let mask=0;mask<16;mask++){
  let key=0
  for(let j=0;j<4;j++)key|=(mask&(1<<j)?cover:base)<<(j*4)
  lookup.set(key,tables[i][mask])
 }
 return lookup
})
export function groundTiles(grid,sites=[],vary=false){
 const {land,cols,types,ids}=grid,stride=cols+1
 const codes=groundCodes(grid,sites)
 const lookup=terrainLookup[biome(land)],result=new Uint16Array(ids.length)
 for(let i=0;i<ids.length;i++){
  const k=i+Math.floor(i/cols)
  const key=codes[k]|codes[k+1]<<4|codes[k+stride]<<8|codes[k+stride+1]<<12
  const variants=lookup.get(key)
  if(!variants)throw Error('CV4 '+key.toString(16))
  let start=types[ids[i]].variant%variants.length
  // Only fully covered soil or grass cells are interchangeable. Keep the
  // corner mask, shoreline and directional transitions exactly as authored.
  if(vary&&variants.length>4&&key===codes[k]*0x1111&&codes[k]>=3&&codes[k]<=6){
   // The first three variants are the quiet ground textures. Only thin
   // repeated detail motifs, leaving the weighting of those textures alone.
   const x=i%cols,id=variants[start]
   if(start>=3){
    avoid:for(let y=0;y<=2;y++)for(let dx=-2;dx<=(y?2:-1);dx++){
     if(x+dx<0||x+dx>=cols||id!==result[i-y*cols+dx])continue
     start=(Math.imul(i+1,2654435761)>>>16)%3
     break avoid
    }
   }
  }
  result[i]=variants[start]
 }
 return result
}
// One screen-sized, pixel-aligned copy per playing field. Only tile art belongs
// here. Reflections, fog, buildings and lighting still run on every frame.
export class GroundBuffer{
 constructor(maxPixels=12*1024*1024){
  this.maxPixels=maxPixels
 }
 // Sites are fixed for the lifetime of a map. Replacing the
 // list (or the tile layer) invalidates the static image.
 draw(layer,c,left,top,w,h,sites){
  const {width,height}=c.canvas
  if(!width||!height||width*height>this.maxPixels){
   if(this.view)this.release()
   return layer.draw(c,left,top,w,h,sites)
  }
  const {a,d,e,f}=c.getTransform()
  const old=this.view
  if(!old||old.layer!==layer||old.sites!==sites||old.left!==left||old.top!==top||old.w!==w||old.h!==h||
     old.width!==width||old.height!==height||old.a!==a||old.d!==d||old.e!==e||old.f!==f){
   this.view={layer,sites,left,top,w,h,width,height,a,d,e,f}
   this.valid=false
   return layer.draw(c,left,top,w,h,sites)
  }
  if(!this.buffer){
   const canvas=document.createElement('canvas')
   this.buffer=canvas.getContext('2d')
   if(!this.buffer)return layer.draw(c,left,top,w,h,sites)
   canvas.addEventListener('contextrestored',()=>{this.valid=false})
  }
  const g=this.buffer
  if(g.isContextLost?.())return layer.draw(c,left,top,w,h,sites)
  if(!this.valid){
   if(g.canvas.width!==width)g.canvas.width=width
   if(g.canvas.height!==height)g.canvas.height=height
   g.resetTransform();g.clearRect(0,0,width,height)
   g.setTransform(a,0,0,d,e,f)
   layer.draw(g,left,top,w,h,sites)
   this.valid=true
  }
  c.save();c.resetTransform();c.drawImage(g.canvas,0,0);c.restore()
 }
 release(){
  if(this.buffer)this.buffer.canvas.width=0
  this.view=this.buffer=null
  this.valid=false
 }
}

// The two bits at each forest corner select a cluster shared by all
// adjoining tiles. Hash world coordinates once so scrolling never rerolls it.
function scenery(grid,sites){
 const {cols,ids}=grid,stride=cols+1,codes=groundCodes(grid,sites)
 const hash=i=>{const h=Math.imul(i^(i>>>16),0x45d9f3b);return (h^(h>>>16))>>>0}
 const trees=codes.map((v,k)=>v===7?1+hash(k+23)%3:0)
 const cells=new Int16Array(ids.length).fill(-1)
 for(let i=0;i<ids.length;i++){
  const k=i+Math.floor(i/cols)
  const cluster=trees[k]|trees[k+1]<<2|trees[k+stride]<<4|trees[k+stride+1]<<6
  if(cluster)cells[i]=cluster
  else{
   const kind=codes[k]
   if(kind>=3&&kind<=6&&kind===codes[k+1]&&kind===codes[k+stride]&&kind===codes[k+stride+1])
    cells[i]=256+(6-kind)*32+hash(i+71)%32
  }
 }
 return cells
}
export function tileLayer(map,land,{vary=false,grove=false}={}){
 const grid=tileMap(map,land),{cols,rows,ids,types}=grid
 let ground=groundTiles(grid,[],vary),signature=''
 let varied=grove?scenery(grid,[]):null
 const src=texture(land),bridges=bridgeTiles(map,grid)
 const elevations=map.relief&&reliefTiles(map,land)
 const cache=new Map()
 function tile(i){
  const id=ground[i],t=types[ids[i]]
  const detail=varied?.[i]
  if(!t.link&&detail>=0)return [art.grove,detail%16*64,Math.floor(detail/16)*64]
  if(!t.link)return [src,id%16*64,Math.floor(id/16)*64]
  const key=id*types.length+ids[i]
  if(!cache.has(key)){
   const cv=document.createElement('canvas');cv.width=cv.height=SIZE*2
   const c=cv.getContext('2d')
   c.drawImage(src,id%16*64,Math.floor(id/16)*64,64,64,0,0,64,64)
   c.scale(2,2)
   for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const u=(x+.5)/SIZE,v=(y+.5)/SIZE
    const dist=t.road?blend(t.road,u,v):80
    const join=t.link?blend(t.link,u,v):80
    if(join<40&&dist>40){
     const j=(x+8*Math.floor(y/8))%16
     c.fillStyle=join>37||j===0||y%8===0?'#242428':j===1||y%8===1?'#bcaca0':j===15||y%8===7?'#504848':'#80746c'
    }else continue
    c.fillRect(x,y,1,1)
   }
   cache.set(key,[cv,0,0])
  }
  return cache.get(key)
 }
 let cells=Array.from(ground,(_,i)=>tile(i))
 // In the full Castle field the crowns are separate wind-animated sprites.
 // Retain original tiles for overview, previews and other consumers.
 let floor
 function draw(c,left,top,w,h,sites=[],understory=false){
  if(understory&&!floor){
   floor=cells.slice()
   const codes=groundCodes(grid),variants=terrainLookup[biome(land)].get(0x6666)
   for(let i=0;i<ids.length;i++){
    const k=i+Math.floor(i/cols)
    if(codes[k]===7||codes[k+1]===7||codes[k+cols+1]===7||codes[k+cols+2]===7){
     const n=variants[i%Math.min(3,variants.length)]
     floor[i]=[src,n%16*64,Math.floor(n/16)*64]
    }
   }
  }
  const active=understory?floor:cells
  const current=sites.map(b=>b.x+','+b.y).join('|')
  if(!elevations&&current!==signature){
   signature=current
   ground=groundTiles(grid,sites,vary)
   if(grove)varied=scenery(grid,sites)
   cells=Array.from(ground,(_,i)=>tile(i))
  }
  const x0=Math.max(0,Math.floor(left/SIZE)),x1=Math.min(cols,Math.ceil((left+w)/SIZE))
  const y0=Math.max(0,Math.floor(top/SIZE)),y1=Math.min(rows,Math.ceil((top+h)/SIZE))
  // Snap shared edges in screen space to avoid hairlines at fractional zoom.
  const {a,d,e,f}=c.getTransform()
  c.save();c.resetTransform();c.imageSmoothingEnabled=false
  for(let y=y0;y<y1;y++){
   const dy=Math.round(y*SIZE*d+f),dh=Math.round((y+1)*SIZE*d+f)-dy
   for(let x=x0;x<x1;x++){
    const [atlas,u,v]=active[y*cols+x],dx=Math.round(x*SIZE*a+e),dw=Math.round((x+1)*SIZE*a+e)-dx
    c.drawImage(atlas,u,v,64,64,dx,dy,dw,dh)
    const relief=elevations?.[y*cols+x]
    if(relief)c.drawImage(...relief,64,64,dx,dy,dw,dh)
    const deck=bridges.get(y*cols+x)
    if(deck)c.drawImage(deck.canvas,dx,dy,dw,dh)
   }
  }
  c.restore()
 }
 return {draw}
}
