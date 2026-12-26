import {W,H} from './courses.js'
import {courtBase,movingParts} from './blue-art.js'
import {rotor} from './flight.js'

function outline(loop){
  const p=new Path2D()
  p.moveTo(loop[0],loop[1])
  for(let i=2;i<loop.length;i+=2)p.lineTo(loop[i],loop[i+1])
  p.closePath()
  return p
}
function stroke(g,p,color,width){
  g.lineWidth=width;g.strokeStyle=color;g.stroke(p)
}
function disk(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
}
function bar(g,x,y,w,h,fill){
  g.fillStyle=fill;g.fillRect(x,y,w,h)
}
function gradient(g,size,colors){
  const f=g.createLinearGradient(0,-size/2,0,size/2)
  colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v))
  return f
}
function curb(g,p,theme){
  const [ink,mid,light]=theme===0?['#422a25','#ac7140','#ffe2a1']:theme===2?['#241d41','#456876','#bdfde5']:['#392a20','#9c7353','#ffe8ac']
  g.save()
  g.lineJoin='round'
  stroke(g,p,ink,27)
  stroke(g,p,mid,21)
  stroke(g,p,light,14)
  g.setLineDash([35,3]);stroke(g,p,mid,10);g.setLineDash([])
  stroke(g,p,'#ffe9b680',6)
  g.clip(p,'evenodd')
  stroke(g,p,'#6c2c1233',44)
  stroke(g,p,ink,12)
  g.restore()
}
function block(g,points,theme){
  const [x,y,a,b,u,v]=points,w=Math.hypot(a-x,b-y),h=Math.hypot(u-a,v-b)
  g.save()
  g.translate((u+x)/2,(v+y)/2);g.rotate(Math.atan2(b-y,a-x))
  if(h>w)g.rotate(Math.PI/2)
  const l=Math.max(w,h),t=Math.min(w,h)
  g.shadowColor='#210d0a99';g.shadowBlur=9;g.shadowOffsetY=9
  bar(g,-l/2,-t/2,l,t,'#351c10')
  g.shadowColor='transparent'
  bar(g,3-l/2,3-t/2,l-6,t-6,gradient(g,t,['#ffa844','#935023','#603919','#bb7843']))
  bar(g,6-l/2,9-t/2,l-12,t-18,theme?'#59391f':'#333639')
  if(!theme){
    const n=Math.floor(l/39)
    for(let i=0;i<n;i++){
      g.save();g.translate((i-(n-1)/2)*(l-36)/n,0)
      g.transform(1,0,-.55,1,0,0)
      bar(g,-8,10-t/2,16,t-20,'#ffc347');g.restore()
    }
  }
  for(const s of [-1,1]){
    const x=(l/2-9)*s
    bar(g,x-7,-t/2,14,t,'#47342d')
    for(const dir of [-1,1])disk(g,x,dir*(t/2-9),3,'#ffdea2')
  }
  g.restore()
}
function ramp(g,r){
  const w=r.length,h=r.width
  g.save()
  g.translate(r.x,r.y);g.rotate(r.angle)
  const p=new Path2D()
  p.moveTo(-w*.5,-h*.43);p.lineTo(.3*w,-h*.5);p.lineTo(.3*w,h*.5);p.lineTo(-w*.5,h*.43);p.closePath()
  g.shadowColor='#0f133f99';g.shadowBlur=12;g.shadowOffsetY=7
  g.fillStyle=gradient(g,h,['#183045','#216387','#184466','#13233b']);g.fill(p)
  g.shadowColor='transparent'
  stroke(g,p,'#183446',8);stroke(g,p,'#dec187',4)
  for(const x of [-43,-6]){
    const a=new Path2D()
    a.moveTo(x,-42);a.lineTo(x+27,0);a.lineTo(x,42)
    stroke(g,a,'#462016',19);stroke(g,a,'#ffbd38',14);stroke(g,a,'#fff0a0',6)
  }
  bar(g,w*.3-6,-h*.5,12,h,'#4d3518')
  bar(g,w*.3-4,-h*.5+2,8,h-4,'#ffd963')
  for(const s of [-1,1])for(const x of [-60,-25,12,43]){
    disk(g,x,s*(68+x*.068),6,'#183647');disk(g,x,s*(68+x*.068),3.7,'#88fffe')
  }
  g.restore()
}
function mill(g,m,tick){
  g.save()
  g.translate(m.x,m.y)
  g.rotate(rotor(m,Math.max(0,tick)))
  const w=2*m.half
  for(let i=0;i<4;i++){
    g.rotate(Math.PI/2)
    const p=new Path2D()
    p.roundRect(0,-m.half,m.r,w,m.half)
    g.shadowColor='#31180670';g.shadowBlur=8;g.shadowOffsetY=8
    g.fillStyle='#552c15';g.fill(p);g.shadowColor='transparent'
    bar(g,24,-m.half+4,m.r-42,w-8,gradient(g,w,['#75441c','#ffc259','#b06824']))
    bar(g,50,-m.half+6,m.r-68,w-12,'#174484')
    for(let x=51;x<m.r-21;x+=22){
      bar(g,x,-m.half+6,3,w-12,'#edc389')
      bar(g,x+3,-m.half+6,16,5,'#5fa1d8')
    }
    bar(g,m.r-57,-m.half+6,23,w-12,'#ffefbf')
    disk(g,m.r-m.half,0,10,'#edb744')
    disk(g,m.r-m.half,0,5,'#8e411e')
  }
  for(const [r,t] of [[39,'#452209'],[34,'#dda23c'],[29,'#673c1e'],[23,'#0e3974'],[14,'#ffe193']])disk(g,0,0,r,t)
  for(let i=0;i<8;i++){g.rotate(Math.PI/4);disk(g,0,-26,3,'#ffdd7a')}
  g.restore()
}
let cache,previous
export function drawPlan(g,c,image,tick,focus){
  if(!image.naturalWidth)return
  if(previous!==c){
    cache??=document.createElement('canvas')
    cache.width=W;cache.height=H
    const a=cache.getContext('2d')
    if(c.parts)courtBase(a,c,image,outline,curb,block,ramp)
    else{
    a.drawImage(image,0,0,W,H)
    const land=(c.shores||c.edges.slice(0,1)).map(outline)
    const exterior=new Path2D()
    exterior.rect(0,0,W,H)
    for(const p of land)exterior.addPath(p)
    a.fillStyle=c.shores?'#070a2415':'#22183238';a.fill(exterior,'evenodd')
    if(c.shores){
      for(const p of land)stroke(a,p,'#c7fff1',3)
      for(const r of c.ramps)ramp(a,r)
    }else{
      curb(a,land[0],c.theme)
      for(const loop of c.edges.slice(1))block(a,loop,c.theme)
    }
    }
    previous=c
  }
  g.drawImage(cache,0,0)
  if(c.parts)movingParts(g,c,Math.max(0,tick),focus)
  if(c.sails)mill(g,c.sails,tick)
}
