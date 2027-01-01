import {art,stronghold,effect} from './art.js'
import {halo} from './indicators.js'

// The outpost has two lower wings and a raised central hall. Preserve the
// existing plinths, stairs and portico. Lay broken courses along the actual
// isometric wall edges, with rubble recessed behind the cut line.
const cache=new Map()
const noise=(x,y)=>((Math.imul(x,1709)^Math.imul(y,2131)^Math.imul(x*y,269))&255)/255
function outpost(d,theme){
 const snow=theme===1
 const height=x=>{
  const left=x<68
  const ridge=left?37+Math.abs(x-50)*.69:40+Math.abs(x-91)*.75
  const roof=left?80-Math.abs(x-47)*.76:90-Math.abs(x-106)*.78
  const step=Math.abs(x-69)*.8
  const hall=79-step
  const lip=Math.max(roof,hall)
  return {lip,ridge,step,wall:roof>hall?(left?47:106):69}
 }
 for(let y=0;y<160;y++)for(let x=0;x<160;x++){
  const i=(160*y+x)*4
  if(!d[i+3])continue
  const {lip,ridge,step,wall}=height(x)
  const grain=noise(x,y),chip=noise(x>>2,y>>2)
  const edge=Math.max(Math.min(ridge+18,50+step*.75),lip-7-17*noise(x>>3,wall))+chip*4
  const depth=y-lip
  const roof=d[i]>d[i+1]*1.65||snow&&d[i+2]>d[i]*1.38
  if(y<edge&&y<lip+6||y<48||x>110&&y<74){d[i+3]=0;continue}
  const shade=d[i]*.32+d[i+1]*.55+d[i+2]*.13
  const raw=shade*(.74+.16*chip)
  let v=raw
  if(y<lip+6||roof&&y<108&&x>30&&x<126){
   const slope=(x-wall)*(x<wall?.78:-.78)
   const z=Math.floor(y-slope),row=Math.floor(z/4)
   const u=(x+row*4+160)%8,b=z%4
   const shade=noise(Math.floor((x+row*4)/8),row)
   const bright=x>wall?1:.71
   if(y<edge+4+chip||depth< -7){
    v=(grain*.38+chip*.62)*(depth< -6?102:182)+12
    if(snow&&y<edge+2)v+=68
   }else if(depth< -2&&x>55&&x<92)v=22+25*chip
   else v=(u===0||b===3?36:b===0?166:u===1?138:100)*bright*(.74+.42*shade)+grain*13
  }
  if(y>102&&grain>.95&&chip>.58)v+=38
  for(let j=0;j<3;j++)d[i+j]=v*(1.1-.12*j)+(snow?j*9:0)
 }
}
// Custom structures already carry the team colour and biome in their atlas tile.
const wrecks=new WeakMap()
export function ruinTile(theme,level,tint,sprite){
 const key=!sprite&&art.ruin?theme:[theme,level,tint].join('/')
 const store=sprite?wrecks:cache,id=sprite??key
 if(store.has(id))return store.get(id)
 const canvas=document.createElement('canvas')
 if(!sprite&&art.ruin){
  canvas.width=canvas.height=320
  const c=canvas.getContext('2d')
  c.drawImage(art.ruin,0,theme*320,320,320,0,0,320,320)
  // Ruins have no allegiance. Preserve stone and scorched wood around the slate.
  const pixels=c.getImageData(0,0,320,320),d=pixels.data
  for(let i=0;i<d.length;i+=4){
   const r=d[i],g=d[i+1],b=d[i+2]
   if(r<=g*1.65||r<=b*1.35)continue
   const ash=r*.38+g*.45+b*.17
   d[i]=ash*.93;d[i+1]=ash;d[i+2]=ash*1.06
  }
  c.putImageData(pixels,0,0)
  store.set(id,canvas)
  return canvas
 }
 canvas.width=canvas.height=160
 const c=canvas.getContext('2d')
 if(sprite){
  c.imageSmoothingEnabled=false
  c.drawImage(sprite,0,0,160,160)
 }else stronghold(c,theme,Math.max(0,level-1),80,80,160,tint)
 const pixels=c.getImageData(0,0,160,160),d=pixels.data
 if(!level)outpost(d,theme)
 else{
  const breaches=[[54,56,19],[98,81,14],[79,32,14],[124,52,10]]
  for(let y=0;y<160;y++)for(let x=0;x<160;x++){
   const i=4*(x+y*160)
   if(!d[i+3])continue
   const p=noise(x,y),n=noise(x>>2,y>>2),jag=9*n+3*p
   const edge=12+jag+Math.sin(x*.17)*7
   if(y<edge){d[i+3]=0;continue}
   let gap=Infinity
   for(const [u,v,r] of breaches)gap=Math.min(gap,Math.hypot(x-u,y-v)-r+jag-6)
   const crack=Math.abs(x-78-(y-48)*.35-4*Math.sin(y*.28)-3*n)<1.6&&y>43&&y<112
   if(gap<0||crack){
    const ember=gap>-3&&p>.69
    d[i]=ember?221:14+10*p;d[i+1]=ember?60+68*n:10;d[i+2]=ember?13:12
   }else{
    const grey=d[i]*.32+d[i+1]*.55+d[i+2]*.13
    const light=(.65+n*.23)*Math.min(1,.26+gap/16,(y-edge+4)/9)
    for(let j=0;j<3;j++)d[i+j]=(grey*.6+d[i+j]*.4)*light*(1.08-j*.11)
   }
  }
 }
 c.putImageData(pixels,0,0)
 if(!sprite&&cache.size>=48)cache.clear()
 store.set(id,canvas)
 return canvas
}
// Scroll two charcoal noise bands through a rising, wind-bent plume.
// Prepaint the cycle once so mass battles do not pay per-pixel costs.
const smokeFrames=[]
export function smoke(c,x,y,time,offset){
 const frame=(Math.floor(time/115)+offset*13)%32
 if(!smokeFrames[frame]){
  const tile=document.createElement('canvas')
  tile.width=120;tile.height=184
  const g=tile.getContext('2d');g.scale(2,2)
  for(let j=0;j<92;j++){
   const h=j/92,z=(j+92-frame*2)%64
   const mid=14+h*24+Math.sin(z*Math.PI/16)*h*5
   for(let i=0;i<60;i++){
    const w=5+h*14,edge=Math.abs(i-mid)/w
    const n=noise(i>>2,z>>2)*.48+noise(i>>1,z>>1)*.27+noise(i,z)*.25
    const density=Math.min(1,1.35-edge*1.35+n-.55)
    if(density<.13)continue
    g.globalAlpha=Math.round(12*density*(1-h)*(1-h)*.83)/12
    g.fillStyle=['#26212a','#413639','#594c49','#776961','#908473'][Math.min(4,Math.floor((n+(mid-i)/w*.19+.22)*3.6))]
    g.fillRect(i,91-j,1,1)
   }
  }
  smokeFrames[frame]=tile
 }
 c.drawImage(smokeFrames[frame],x-18,y-115,75,115)
}
export function smoulder(c,end,time){
 c.save()
 c.translate(end.x,end.y-40)
 for(const [i,[x,y]] of [[-30,-15],[21,1],[-1,-28]].entries()){
  const phase=time*.001+i*1.93
  halo(c,x,y,23+Math.sin(phase*5)*3,'#ff600d',.56)
  effect(c,19,(Math.floor(time/125)+2*i)%6,x,y-6,43,i===1)
  smoke(c,x,y-9,time,i)
  c.globalAlpha=1
 }
 c.restore()
}
