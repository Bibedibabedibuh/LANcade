import {offsets} from './art/effect-frames.js'
import {masks} from './art/team-masks.js'
import {packs} from './art/packs.js'

export const biome=land=>[0,1,3,2,2,3][land]
export const art={}
const combatPacks=packs.filter(row=>['Welle','Effekt'].includes(row[4])).map(([id])=>'packs/'+id)
// The four palettes now share identical portrait pixels.
const previews=new Set(packs.filter(row=>row[4]==='Welle').map(([id])=>'packs/'+id))
export function setPortraitTheme(){
 document.documentElement.style.setProperty('--portraits','url("art/portrait.png")')
}
// A lowered iron grate covers only the magic surface inside the stone arch.
export function aperture(c){
 c.beginPath()
 c.moveTo(72,133);c.lineTo(59,112);c.lineTo(59,84)
 c.quadraticCurveTo(60,73,81,62)
 c.quadraticCurveTo(98,73,101,84);c.lineTo(101,112)
 c.lineTo(88,133);c.closePath();c.clip()
}
function portcullis(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=320
 const c=canvas.getContext('2d')
 c.scale(2,2)
 aperture(c)
 c.fillStyle='#100e19';c.fillRect(55,58,50,78)
 for(let x=57;x<106;x+=8){
  c.fillStyle='#514552';c.fillRect(x,58,4,79)
  c.fillStyle='#927968';c.fillRect(x,58,1,79)
 }
 for(let y=71;y<=132;y+=15){
  c.fillStyle='#514552';c.fillRect(45,y,70,4)
  c.fillStyle='#b59567';c.fillRect(45,y,70,1)
 }
 document.documentElement.style.setProperty('--gate-grate','url('+canvas.toDataURL()+')')
 return canvas
}
const detailed=new WeakMap()
function overview(img){
 const c=document.createElement('canvas')
 c.width=img.width/2;c.height=img.height/2
 c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 detailed.set(c,img)
 return c
}
export const ready=typeof Image==='undefined'?Promise.resolve():Promise.all([...Array.from({length:6},(_,i)=>'canopy-'+i),'grove','menhir','rock','s_rock','x_rock','symbols','crests','commands','packs/mine','packs/barracks','merchants','warrior','axe','goods-hd','actors','oracle','ruin','forts','structures','weapons','effects','forest','iceland','swamp','xswamp','faces','portrait',...combatPacks].map(async name=>{
 const img=new Image()
 const source=previews.has(name)?name.replace('packs/','small/'):name
 img.src=new URL('./art/'+source+'.png',import.meta.url)
 await img.decode()
 art[name]=['forts','weapons','rock','s_rock','x_rock'].includes(name)?overview(img):img
 if(name==='weapons')art.siege=img
 if(name==='forts')art.grate=portcullis()
})).then(()=>{
 const atlas=document.createElement('canvas')
 atlas.width=21*128;atlas.height=12*128
 const g=atlas.getContext('2d')
 g.scale(.5,.5)
 for(let row=0;row<12;row++)for(let k=0;k<16;k++){
  const [x,y]=masonry(k,row)
  g.drawImage(art.structures,x,y,256,256,k*256,row*256,256,256)
 }
 g.drawImage(art.merchants,19*256,0)
 g.drawImage(art.oracle,16*256,0)
 for(let i=0;i<8;i++)for(let k=17;k<=18;k++){
  const src=art[k===17?'packs/mine':'packs/barracks']
  g.drawImage(src,0,(i%2)*192,192,192,k*256,i*256,256,256)
 }
 detailed.set(atlas,art.structures)
 art.structures=atlas
})
// Keep the logical atlas for shadows and masks. Sample the full-resolution
// masonry directly, including appended buildings, without a second 44 MiB copy.
function masonry(k,row){
 const t=row<8?row>>1:row-8
 const base=64+t*3
 const slot=row>=8&&(k===1||k===6)?base+2:
  row<8&&row%2?base+Number(k>=7&&k!==8):t*16+k
 return [slot%16*256,Math.floor(slot/16)*256]
}
function region(img,x,y,w,h){
 let src=detailed.get(img)
 if(!src)return [img,x,y,w,h]
 if(img===art.structures&&x<2048)return [src,...masonry(x/128,y/128),256,256]
 if(img===art.structures&&x>=2048){
  const k=x/128
  if(k===17||k===18)return [art[k===17?'packs/mine':'packs/barracks'],0,y%256?192:0,192,192]
  src=k===16?art.oracle:art.merchants
  x-=128*(k===16?16:19)
 }
 return [src,x*2,y*2,w*2,h*2]
}
// Only cache the tiles in use. A full structure atlas per player would cost
// 12 MiB even when that player has only built a single tower.
const dyedTiles=new WeakMap()
export function playerTile(img,x,y,w,h,tint,actor=false){
 if(!img||!/^#[a-f0-9]{6}$/i.test(tint))return null
 let tiles=dyedTiles.get(img)
 if(!tiles)dyedTiles.set(img,tiles=new Map())
 const key=[x,y,w,h,tint].join('/')
 if(tiles.has(key))return tiles.get(key)
 const cv=document.createElement('canvas'),scale=detailed.has(img)?2:1
 cv.width=w*=scale;cv.height=h*=scale
 const c=cv.getContext('2d'),color=tint.slice(1).match(/../g).map(s=>parseInt(s,16))
 const [src,sx,sy,sw,sh]=region(img,x,y,w/scale,h/scale)
 const name=src.src?.split('/art/').pop().split('.png')[0]
 const encoded=masks[name]?.[sx+','+sy]
 const scaled=sw!==w||sh!==h
 const ctx=scaled?document.createElement('canvas').getContext('2d'):c
 if(scaled){ctx.canvas.width=sw;ctx.canvas.height=sh}
 ctx.drawImage(src,sx,sy,sw,sh,0,0,sw,sh)
 // A 320×320 fort exceeds the 16-bit pixel offsets of the other masks.
 // Process its heraldry once per cached stage and colour, including the gate.
 if(img===art.forts){
  const pixels=ctx.getImageData(0,0,sw,sh),d=pixels.data
  for(let i=0;i<d.length;i+=4){
   const r=d[i],g=d[i+1],b=d[i+2]
   if(!d[i+3]||r<38||r<g*2.15||r<b*1.6)continue
   const shade=(r-g)/196
   for(let k=0;k<3;k++)d[i+k]=g+color[k]*shade
  }
  ctx.putImageData(pixels,0,0)
 }else if(encoded){
  const runs=atob(encoded),pixels=ctx.getImageData(0,0,sw,sh),d=pixels.data
  for(let n=0;n<runs.length;n+=3){
   const first=(runs.charCodeAt(n)+runs.charCodeAt(n+1)*256)*4
   const end=first+runs.charCodeAt(n+2)*4
   for(let i=first;i<end;i+=4){
    const l=d[i]/196
    for(let k=0;k<3;k++)d[i+k]=color[k]*l
   }
  }
  ctx.putImageData(pixels,0,0)
 }
 if(scaled)c.drawImage(ctx.canvas,0,0,w,h)
 const bytes=w*h*4,limit=actor?3*1024*1024:8*1024*1024
 while(tiles.size&&(tiles.size>=(actor?32:256)||tiles.bytes+bytes>limit)){
  const oldest=tiles.keys().next().value,entry=tiles.get(oldest)
  tiles.bytes-=entry.width*entry.height*4
  tiles.delete(oldest)
 }
 tiles.bytes=(tiles.bytes||0)+bytes
 tiles.set(key,cv)
 return cv
}
export function stronghold(c,theme,i,x,y,w,tint){
 const tile=playerTile(art.forts,i*160,theme*160,160,160,tint)
 c.drawImage(...(tile?[tile,0,0,tile.width,tile.height]:region(art.forts,i*160,theme*160,160,160)),Math.round(x-w/2),Math.round(y-w/2),w,w)
}
export function structure(c,img,theme,k,x,y,w,scaffold=false,unmounted=false,tint){
 const row=unmounted?8+theme:2*theme+Number(scaffold)
 const tile=playerTile(img,k*128,row*128,128,128,tint)
 c.drawImage(...(tile?[tile,0,0,tile.width,tile.height]:region(img,k*128,row*128,128,128)),Math.round(x-w/2),Math.round(y-w*.8),w,w)
}
export function effect(c,key,frame,x,y,w,flip=false){
 c.save();c.translate(Math.round(x),Math.round(y))
 if([5,8,9,19].includes(key))c.globalCompositeOperation='lighter'
 if(flip)c.scale(-1,1)
 const index=offsets[key]+frame
 c.drawImage(art.effects,index%16*144,Math.floor(index/16)*144,144,144,-w/2,-w/2,w,w)
 c.restore()
}
