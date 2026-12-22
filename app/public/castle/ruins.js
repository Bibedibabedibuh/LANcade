import {stronghold,effect} from './art.js'
import {halo} from './indicators.js'

// Break the actual tinted keep on its native pixel grid once per stage.
// Retain enough masonry, gate and roof to recognise the original building.
const cache=new Map()
const noise=(x,y)=>((Math.imul(x,1709)^Math.imul(y,2131)^Math.imul(x*y,269))&255)/255
export function ruinTile(theme,level,tint){
 const key=[theme,level,tint].join('/')
 if(cache.has(key))return cache.get(key)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=160
 const c=canvas.getContext('2d')
 stronghold(c,theme,Math.max(0,level-1),80,80,160,tint)
 const pixels=c.getImageData(0,0,160,160),d=pixels.data
 const breaches=level?[[54,56,19],[98,81,14],[79,32,14],[124,52,10]]:[[60,63,29],[102,70,25],[74,94,12]]
 for(let y=0;y<160;y++)for(let x=0;x<160;x++){
  const i=4*(x+y*160)
  if(!d[i+3])continue
  const p=noise(x,y),n=noise(x>>2,y>>2),jag=9*n+3*p
  const edge=(level?12:64)+jag+Math.sin(x*.17)*7
  if(y<edge||level===0&&x>113&&y<75){d[i+3]=0;continue}
  let gap=Infinity
  for(const [u,v,r] of breaches)gap=Math.min(gap,Math.hypot(x-u,y-v)-r+jag-6)
  const crack=Math.abs(x-78-(y-48)*.35-4*Math.sin(y*.28)-3*n)<1.6&&y>43&&y<112
  if(!level&&!crack&&(gap<0||y-edge<8)){
   // Stagger broken courses of sandstone across the exposed foundation.
   const row=Math.floor((y+Math.sin(x*.13)*2)/5)
   const col=Math.floor((x+row*4)/9)
   const u=(x+row*4)%9,v=Math.floor(y+Math.sin(x*.13)*2)%5
   const chip=noise(col,row)
   const value=(u===0||v===4?20:v===0||u===1?116:65)*(chip+.34)+p*14
   d[i]=value*1.08;d[i+1]=value*.96;d[i+2]=value*.82
  }else if(gap<0||crack){
   const ember=level&&gap>-3&&p>.69
   d[i]=ember?221:14+10*p;d[i+1]=ember?60+68*n:10;d[i+2]=ember?13:12
  }else{
   const grey=d[i]*.32+d[i+1]*.55+d[i+2]*.13
   const light=(.65+n*.23)*Math.min(1,.26+gap/16,(y-edge+4)/9)
   for(let j=0;j<3;j++)d[i+j]=(grey*.6+d[i+j]*.4)*light*(1.08-j*.11)
  }
 }
 c.putImageData(pixels,0,0)
 if(cache.size>=48)cache.clear()
 cache.set(key,canvas)
 return canvas
}
export function smoulder(c,end,time){
 c.save()
 c.translate(end.x,end.y-40)
 for(const [i,[x,y]] of [[-30,-26],[21,1],[-1,-56]].entries()){
  const phase=time*.001+i*1.93
  halo(c,x,y,23+Math.sin(phase*5)*3,'#ff600d',.56)
  effect(c,19,(Math.floor(time/125)+2*i)%6,x,y-6,43,i===1)
  for(let j=0;j<10;j++){
   const u=(phase*.42+j*.1)%1,r=Math.round(4+u*12)
   const dx=Math.round(x+u*(24+11*Math.sin(phase+j*7))),dy=Math.round(y-8-u*102)
   c.globalAlpha=.54*Math.sin(u*Math.PI)
   c.fillStyle=j%3?'#29242a':'#686061'
   c.beginPath()
   for(let lobes=0;lobes<5;lobes++){
    const theta=lobes*Math.PI*.4+phase
    const cx=dx+Math.cos(theta)*r*.53,cy=dy+Math.sin(theta)*r*.46
    c.moveTo(cx+r*.64,cy)
    c.arc(cx,cy,r*.64,0,Math.PI*2)
   }
   c.fill()
  }
  c.globalAlpha=1
 }
 c.restore()
}
