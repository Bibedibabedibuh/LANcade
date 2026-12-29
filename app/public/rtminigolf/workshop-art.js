import {W,H} from './courses.js'
import {courtBase,movingParts} from './blue-art.js'
import {rotor} from './flight.js'
import {panel,boss,stud} from './materials.js'
import {contact,grain} from './stone.js'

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
  const [ink,mid,light,face]=[
    ['#422a25','#ac7140','#ffe2a1','#66402c'],
    ['#392a20','#ae7547','#ffe8ac','#844729'],
    ['#241d41','#585784','#bdfde5','#283452']
  ][theme]
  contact(g,p,theme)
  g.save()
  g.lineJoin='round';g.lineCap='butt'
  g.save();g.translate(1,5)
  stroke(g,p,ink,28);stroke(g,p,face,23)
  g.restore()
  stroke(g,p,ink,27)
  stroke(g,p,mid,22)
  g.save();g.translate(-1,-1.5);stroke(g,p,light,18);g.restore()
  stroke(g,p,face,15)
  g.setLineDash(theme===1?[46,3]:[84,3])
  stroke(g,p,mid,11)
  g.setLineDash([])
  stroke(g,p,theme===2?'#8efbed':light,theme===1?2:3)
  // Brass rail straps, timber joints and paired silver inlays.
  g.setLineDash([[11,163],[7,91],[4,5,4,103]][theme])
  stroke(g,p,ink,22);stroke(g,p,mid,18)
  g.lineDashOffset=-1
  stroke(g,p,light,12)
  g.setLineDash([2,theme===0?172:theme===1?96:114])
  stroke(g,p,ink,5)
  g.restore()
}
function block(g,points,theme){
  const [x,y,a,b,u,v]=points,w=Math.hypot(a-x,b-y),h=Math.hypot(u-a,v-b)
  g.save()
  g.translate((u+x)/2,(v+y)/2);g.rotate(Math.atan2(b-y,a-x))
  panel(g,w,h,theme)
  g.restore()
}
function ramp(g,r,theme){
  const w=r.length,h=r.width
  g.save()
  g.translate(r.x,r.y);g.rotate(r.angle)
  const p=new Path2D()
  p.moveTo(-w*.5,-h*.43);p.lineTo(.3*w,-h*.5);p.lineTo(.3*w,h*.5);p.lineTo(-w*.5,h*.43);p.closePath()
  g.save()
  g.shadowColor='#0f133fa8';g.shadowBlur=14;g.shadowOffsetY=9
  g.transform(1.19,.13,0,1,w*.095,w*.065)
  g.fillStyle='#160f2799';g.fill(p)
  g.restore()
  bar(g,.3*w,-h/2,12,h,gradient(g,h,['#4a2b18','#8a6337','#2d1f25']))
  const tones=[['#152231','#437589','#2f495b','#13192b'],['#472618','#b6834e','#814626','#351618'],['#191633','#5d5093','#383973','#16142c']]
  g.fillStyle=gradient(g,h,tones[theme]);g.fill(p)
  g.shadowColor='transparent'
  g.save();g.clip(p)
  for(let i=-w/2;i<w*.3;i+=14){
    bar(g,i,-h/2,2,h,'#04051977');bar(g,i+2,-h/2,2,h,'#fff6b833')
  }
  const light=g.createLinearGradient(-w/2,0,.3*w,0)
  light.addColorStop(0,'#110e2a41');light.addColorStop(1,'#fff6b747')
  g.fillStyle=light;g.fill(p)
  g.restore()
  stroke(g,p,'#183446',8);stroke(g,p,'#dec187',4)
  for(const x of [-43,-6]){
    const a=new Path2D()
    a.moveTo(x,-42);a.lineTo(x+27,0);a.lineTo(x,42)
    stroke(g,a,'#462016',19);stroke(g,a,'#ffbd38',14);stroke(g,a,'#fff0a0',6)
  }
  bar(g,w*.3-6,-h*.5,12,h,'#4d3518')
  bar(g,w*.3-4,-h*.5+2,8,h-4,'#ffd963')
  for(const s of [-1,1])for(const x of [-60,-25,12,43]){
    stud(g,x,s*(68+x*.068),5)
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
  boss(g,39,1)
  g.restore()
}
let cache,previous
export function drawPlan(g,c,image,tick,focus,players,less,training){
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
      for(const [i,p] of land.entries()){
        a.save();a.clip(p);grain(a,c,W,H);a.restore()
        contact(a,p,c.theme)
        a.fillStyle=i===1?'#fffbd64d':'#1f173935';a.fill(p)
        stroke(a,p,i===1?'#ffffdc':'#c7fff1',i===1?6:3)
      }
      for(const r of c.ramps)ramp(a,r,c.theme)
    }else{
      a.save();a.clip(land[0],'evenodd');grain(a,c,W,H);a.restore()
      curb(a,land[0],c.theme)
      for(const loop of c.edges.slice(1))block(a,loop,c.theme)
    }
    }
    previous=c
  }
  g.drawImage(cache,0,0)
  if(c.parts)movingParts(g,c,Math.max(0,tick),focus,players,less,training)
  if(c.sails)mill(g,c.sails,tick)
}
