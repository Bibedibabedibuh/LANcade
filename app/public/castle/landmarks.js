import {art} from './art.js'
import {castShadow} from './shadows.js'
import {halo} from './indicators.js'

// Small, deterministic pixel sprites. Render once, then blit in world or map space.
const sprites=new Map()
function paintRuin(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const c=canvas.getContext('2d')
 let seed=148
 const roll=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n)
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const oval=(x,y,w,h,color)=>{
  for(let i=-h;i<=h;i++){
   const r=Math.floor(w*Math.sqrt(1-(i/h)**2))
   box(x-r,y+i,2*r+1,1,color)
  }
 }
 const ink='#1c1518',slate=['#382e32','#564951','#786965','#988a76','#c5b79e','#f3e7c2']
 function block(x,y,w,h,tone){
  box(x-1,y-1,w+2,h+2,ink)
  box(x,y,w,h,slate[tone])
  box(x,y,w-1,1,slate[tone+2])
  box(x,y+1,1,h-2,slate[tone+1])
  box(x+1,y+h-1,w-1,1,slate[tone-1])
  if(w>5)box(x+2+roll(w-4),y+1,2,1,slate[tone+1])
 }
 oval(49,58,45,29,'#170f11a3')
 oval(48,55,38,26,'#342625')
 for(let i=0;i<580;i++){
  const x=roll(94)-47,y=roll(64)-32
  if(x*x+y*y*2.2<1900+roll(440))box(46+x,55+y,roll(5)+1,2,roll(3)?ink:'#583d2b')
 }
 for(const [x,y,rows] of [[16,48,5],[32,39,3],[64,39,2],[77,51,4],[12,64,2],[71,70,2]]){
  for(let j=0;j<rows;j++)for(let i=0;i<3;i++){
   if(i===1&&j===rows-1)continue
   block(x-9+i*6+(j%2)*2,y-j*5,5,4,1+roll(3))
  }
 }
 // Splintered timbers and embers amongst collapsed masonry.
 for(let i=0;i<8;i++){
  const x=20+roll(55),y=45+roll(21),d=roll(2)?1:-1
  for(let j=0;j<15;j++){
   box(x+d*j,y-j,5,2,ink)
   box(x+1+d*j,y-j,2,1,j<4?'#ea6612':'#764329')
  }
 }
 for(let i=0;i<115;i++){
  const x=9+roll(76),y=34+roll(47)
  if(Math.abs(x-48)+Math.abs(y-58)>48)continue
  block(x,y,3+roll(5),2+roll(3),1+roll(2))
  if(!roll(4)){box(x-1,y+2,3,2,'#ac3011');box(x,y+2,1,1,'#ffb32a')}
 }
 for(const [x,y] of [[32,54],[65,68],[49,39]])halo(c,x,y,10,'#ff5513',.48)
 return canvas
}

// Preserve the native stone and moss. Only the blue rune ramp becomes jade.
export function shrineTile(theme=0){
 const key=['rock','s_rock','rock','x_rock'][theme]
 if(sprites.has(key))return sprites.get(key)
 const stone=document.createElement('canvas')
 stone.width=stone.height=64
 const c=stone.getContext('2d')
 c.drawImage(art[key],0,0)
 const pixels=c.getImageData(0,0,64,64),p=pixels.data
 for(let i=0;i<p.length;i+=4){
  const r=p[i],g=p[i+1],b=p[i+2]
  if(!p[i+3]||b<r+24||b<g+10)continue
  p[i]=r*.72
  p[i+1]=b*1.25
  p[i+2]=g*1.09
 }
 c.putImageData(pixels,0,0)
 sprites.set(key,stone)
 return stone
}

export function landmark(c,kind,x,y,size,theme=0,time=0){
 const left=Math.round(x-size/2),top=Math.round(y-size/2)
 if(kind==='ruin'){
  if(!sprites.has(kind))sprites.set(kind,paintRuin())
  c.drawImage(sprites.get(kind),left,top,size,size)
  return
 }
 const stone=shrineTile(theme)
 if(size>=64)castShadow(c,stone,0,0,64,x,top,size)
 c.drawImage(stone,left,top,size,size)
 const pulse=Math.sin(time*.003)
 halo(c,x+size*.14,y+size*.06,size*.33,'#21ff92',.32+.09*pulse)
 if(size<64)return
 // Small motes rise from the inscription, below the fog and unit layers.
 c.save()
 c.translate(left,top);c.scale(size/64,size/64)
 for(let i=0;i<6;i++){
  const u=(time/2400+i/6)%1
  const sx=Math.round(36+Math.sin(4*i+u*2)*16),sy=Math.round(50-u*44)
  c.globalAlpha=Math.sin(u*Math.PI)*.86
  c.fillStyle='#73ffc2'
  c.fillRect(sx-2,sy,5,1);c.fillRect(sx,sy-2,1,5)
  c.fillStyle='#efffd7';c.fillRect(sx,sy,1,1)
 }
 c.restore()
}
