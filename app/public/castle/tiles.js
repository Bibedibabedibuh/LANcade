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
export function groundTiles(grid,sites=[]){
 const {land,cols,types,ids}=grid,stride=cols+1
 const codes=groundCodes(grid,sites)
 const lookup=terrainLookup[biome(land)],result=new Uint16Array(ids.length)
 for(let i=0;i<ids.length;i++){
  const k=i+Math.floor(i/cols)
  const key=codes[k]|codes[k+1]<<4|codes[k+stride]<<8|codes[k+stride+1]<<12
  const variants=lookup.get(key)
  if(!variants)throw Error('CV4 '+key.toString(16))
  result[i]=variants[types[ids[i]].variant%variants.length]
 }
 return result
}
export function tileLayer(map,land){
 const grid=tileMap(map,land),{cols,rows,ids,types}=grid
 let ground=groundTiles(grid),signature=''
 const src=texture(land),bridges=bridgeTiles(map,grid)
 const elevations=map.relief&&reliefTiles(map,land)
 const cache=new Map()
 function tile(i){
  const id=ground[i],t=types[ids[i]]
  if(!t.link)return [src,id%16*32,Math.floor(id/16)*32]
  const key=id*types.length+ids[i]
  if(!cache.has(key)){
   const cv=document.createElement('canvas');cv.width=cv.height=SIZE
   const c=cv.getContext('2d')
   c.drawImage(src,id%16*32,Math.floor(id/16)*32,32,32,0,0,32,32)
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
 function draw(c,left,top,w,h,sites=[]){
  const current=sites.map(b=>b.x+','+b.y).join('|')
  if(!elevations&&current!==signature){
   signature=current
   ground=groundTiles(grid,sites)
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
    const [atlas,u,v]=cells[y*cols+x],dx=Math.round(x*SIZE*a+e),dw=Math.round((x+1)*SIZE*a+e)-dx
    c.drawImage(atlas,u,v,SIZE,SIZE,dx,dy,dw,dh)
    const relief=elevations?.[y*cols+x]
    if(relief)c.drawImage(...relief,SIZE,SIZE,dx,dy,dw,dh)
    const deck=bridges.get(y*cols+x)
    if(deck)c.drawImage(deck.canvas,dx,dy,dw,dh)
   }
  }
  c.restore()
 }
 return {draw}
}
