import {width} from './defense.js'
import {pixelsPerSourceUnit,actors,buildings,forest,ruins,terrain,spells,heroes,research} from './catalog.js'

// Load each texture once per player, including the shared custom sheet. A
// spectator joining mid-round may need a higher tier before the starter art.
const cache=new Map()
export function texture(url){
 if(!cache.has(url)){
  const img=new Image()
  img.src=new URL(url,import.meta.url)
  cache.set(url,img)
 }
 return cache.get(url)
}
export const levelArt=(k,level=1)=>buildings[k][Math.min(level,buildings[k].length)-1]
export const grass=texture(terrain[0]),island=texture('island.webp'),ocean=texture('ocean.webp')
export const ready=Promise.all([grass,island,ocean,...[0,1,2,3,4].map(k=>texture(levelArt(k)[0]))].map(im=>im.decode()))
export function prepareCouncil(p,magic){
 if(p.hero>=0)texture(heroes[p.hero][0])
 for(const [url] of research)texture(url)
 if(magic)for(const [url] of spells)texture(url)
}

// Width and height constrain the visible body. Leave room outside it for
// shadows. The anchor is at the base on the field and centered in menus.
function fit(c,frame,x,y,w,h,anchor=1){
 const [url,sx,sy,sw,sh,cx=sw/2,body=sw]=frame,img=texture(url)
 if(!img.complete||!img.naturalWidth)return
 const scale=Math.min(w/body,h/sh)
 c.drawImage(img,sx,sy,sw,sh,x-cx*scale,y-sh*scale*anchor,sw*scale,sh*scale)
}
export function icon(frame){
 const canvas=document.createElement('canvas'),img=texture(frame[0])
 canvas.width=canvas.height=96
 canvas.className='sprite'
 canvas.setAttribute('aria-hidden','true')
 const paint=()=>{
  const c=canvas.getContext('2d')
  c.imageSmoothingQuality='high'
  fit(c,frame,48,48,88,92,.5)
 }
 if(img.complete)paint()
 else img.addEventListener('load',paint,{once:true})
 return canvas
}
// web-coc projects one tile with a 32 px half-width and scales village art by 1.2.
export const worldScale=tile=>tile*pixelsPerSourceUnit/32
export const villageScale=(k,span)=>worldScale(span/width(k))
export const troopBody=k=>actors[k].body
export function structure(c,k,x,y,z,level=1,broken=false,archer=true){
 const frame=broken?ruins[+(level>1||[0,8,9,13,15,16,17,23].includes(k))]:levelArt(k,level)
 const w=z*(frame[0]==='village.png'?1.34:1.75)
 const [url,sx,sy,sw,sh,,,dx,dy]=frame
 if(dx!=null){
  const img=texture(url),scale=villageScale(k,z)
  if(img.naturalWidth)c.drawImage(img,sx,sy,sw,sh,x+dx*scale,y-z+dy*scale,sw*scale,sh*scale)
 }else if(!broken&&url!=='village.png'){
  const scale=villageScale(k,z)
  fit(c,frame,x,y+z*.35,sw*scale,sh*scale)
 }else fit(c,frame,x,y+w*.3,w,w*1.16)
 if(k===8&&!broken&&archer)fighter(c,2,x,y-z*(.75+.13*level),z/width(k))
}
export const siteArt=[levelArt(13,3),levelArt(1,2),forest,levelArt(3),levelArt(15,2)]
export function landmark(c,j,x,y,w,player){
 const frame=player?levelArt(0,player.age):siteArt[j]
 fit(c,frame,x,y+w*.2,w,w)
}
export function spellEffect(c,k,x,y,z,f){
 c.save()
 c.globalAlpha=1-f*f
 fit(c,spells[k],x,y-z*(.35+f),z*1.35,z*1.35,.5)
 c.restore()
}
export function fighter(c,k,x,y,tile,time=0,walking=false,left=false){
 const {frame,walk,ms,origin,span}=actors[k],w=span*worldScale(tile)
 const [url,sx,sy,sw,sh]=frame,img=texture(url)
 if(!img.complete||!img.naturalWidth)return
 const index=walking&&walk?Math.floor(time/ms)%walk:walk
 if(left){c.save();c.translate(x,y);c.scale(-1,1);x=y=0}
 c.drawImage(img,sx+sw*index,sy,sw,sh,x-w/2,y-w*origin,w,w)
 if(left)c.restore()
}
