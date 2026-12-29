import {W,H,HZ} from './courses.js'
import {wave} from './features.js'
import {rotor,blocked} from './flight.js'

import {project} from './projection.js'

// Only request pictures used in this room. Keep one full-size surface for live
// play, plus the small preview canvases that the lobby already caches.
const photos=new Map()
export const mechanisms=new Image()
export function legacyProps(){
  if(!mechanisms.src)mechanisms.src='mechanisms.png'
  return mechanisms
}
function prop(g,index,x,y,w,h=w,angle=0,mirror=false){
  if(!mechanisms.naturalWidth)return
  const side=mechanisms.naturalWidth/3
  g.save()
  g.translate(x,y)
  g.rotate(angle)
  if(mirror)g.scale(-1,1)
  g.shadowColor='#08081994';g.shadowOffsetX=4;g.shadowOffsetY=6;g.shadowBlur=6
  g.drawImage(mechanisms,index%3*side,Math.floor(index/3)*side,side,side,-w/2,-h/2,w,h)
  g.restore()
}
export function site(scene){
  if(!photos.has(scene)){
    const img=new Image()
    img.src='site'+scene+'.webp'
    photos.set(scene,img)
  }
  return photos.get(scene)
}
let surface,painted
export function backdrop(g,c){
  legacyProps()
  const img=site(c.scene)
  if(!img.naturalWidth)return
  if(painted!==c){
    surface??=document.createElement('canvas')
    surface.width=W;surface.height=H
    const paint=surface.getContext('2d')
    project(paint,c,img)
    fittings(paint,c)
    painted=mechanisms.naturalWidth?c:null
  }
  g.drawImage(surface,0,0)
}
const ink='#14232f',cream='#fff0c1',gold='#ffd46f',aqua='#62fff3',tau=Math.PI*2
function trace(g,p,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.stroke(p)
}
function path(g,v,fill,stroke=ink,w=3){
  const p=new Path2D()
  for(let i=0;i<v.length;i+=2)p.lineTo(v[i],v[i+1])
  if(fill){p.closePath();g.fillStyle=fill;g.fill(p)}
  if(stroke)trace(g,p,stroke,w)
}
function box(g,x,y,w,h,fill,border=ink){
  g.fillStyle=fill;g.fillRect(x,y,w,h)
  if(border){g.strokeStyle=border;g.lineWidth=3;g.strokeRect(x,y,w,h)}
}
function disk(g,x,y,r,fill,border=ink,width=3){
  const p=new Path2D();p.arc(x,y,r,0,tau)
  if(fill){g.fillStyle=fill;g.fill(p)}
  if(border)trace(g,p,border,width)
}
function light(g,x,y,r,color){
  const a=g.createRadialGradient(x,y,0,x,y,r)
  a.addColorStop(0,color);a.addColorStop(1,color.slice(0,7)+'00')
  disk(g,x,y,r,a,null)
}
function text(g,x,y,s,size,col=cream){
  g.textAlign='center';g.textBaseline='middle'
  g.font='900 '+size+'px Barlow, sans-serif'
  g.strokeStyle=ink;g.lineWidth=4;g.strokeText(s,x,y)
  g.fillStyle=col;g.fillText(s,x,y)
}
function arrow(g,x,y,angle,col){
  g.save();g.translate(x,y);g.rotate(angle)
  path(g,[-14,-18,6,0,-14,18,-2,18,18,0,-2,-18],col)
  g.restore()
}
function rail(g,u){
  const route=new Path2D()
  route.moveTo(u.x,u.y);route.quadraticCurveTo(...u.curve)
  trace(g,route,'#15141c90',89)
  g.setLineDash([12,10]);trace(g,route,'#a66d3a',83);g.setLineDash([])
  for(const [color,w] of [[ink,60],['#e3cfaa',51],['#715237',42]])trace(g,route,color,w)
  disk(g,u.x,u.y,u.r,'#633916',gold,7)
  arrow(g,u.x,u.y,0,gold)
}
function fittings(g,c){
  g.save()
  const u=c.feature,n=c.scene
  if(n===4){
    // Leave the snow-covered runout and the approach to the ramp rough.
    g.save()
    const yard=new Path2D()
    for(let k=0;k<c.edges[0].length;k+=2)yard.lineTo(c.edges[0][k],c.edges[0][k+1])
    g.clip(yard)
    const ice=c.zones[0]
    const patch=g.createLinearGradient(90,115,525,650)
    patch.addColorStop(0,'#72bdf373');patch.addColorStop(.57,'#b3edff48');patch.addColorStop(1,'#6291b252')
    box(g,ice.x,ice.y,ice.w,ice.h,patch,'#edffff88')
    g.restore()
  }
  if(n===13)rail(g,u)
  if(c.ramp){
    // Weathered sheet steel, oak planks or gilded black stone. The high
    // edge is the actual takeoff line used by the flight simulation.
    const {x,y,width}=c.ramp,h=width/2
    g.save();g.translate(x,y)
    g.shadowColor='#080812bd';g.shadowBlur=10;g.shadowOffsetX=8;g.shadowOffsetY=9
    box(g,-142,-h,142,width,['#383a3f','#522d0e','#211936'][c.theme],'#1f1915')
    g.shadowColor='transparent'
    for(let i=0;i<10;i++){
      const a=-142+14*i
      box(g,a,-h,13,width,['#6d7476','#996137','#4b3751'][c.theme],null)
      box(g,a,-h,2,width,'#ffe9c340',null)
      for(let j=0;j<7;j++)box(g,a+1+(j*97+i*51)%11,-h+8+j*15,1,7+j,'#321c1740',null)
    }
    const slope=g.createLinearGradient(-142,0,0,0)
    slope.addColorStop(0,'#00000085');slope.addColorStop(1,'#ffeeaf55')
    box(g,-142,-h,142,width,slope,null)
    for(const j of [-1,1]){
      const v=j*(h-5)
      box(g,-142,v-4,143,8,'#25180f','#452d1d')
      for(let i=0;i<7;i++)box(g,-141+i*20,v-3,12,6,'#ebb656',null)
    }
    for(const a of [-85,-49])arrow(g,a,0,0,'#ffde81')
    box(g,-5,-h,5,width,'#fad879',null)
    g.restore()
  }
  if(c.tunnel){
    const t=c.tunnel
    g.save();g.translate(t.x,t.y);g.rotate(Math.atan2(t.uy,t.ux))
    const h=t.width
    const shade=g.createLinearGradient(0,-h,0,h)
    shade.addColorStop(0,'#0e0716bf');shade.addColorStop(.4,'#0a040d42');shade.addColorStop(1,'#15141c90')
    box(g,0,-h,t.len,h*2,shade,null)
    if(n===11)for(let k=0;k<14;k++){
      box(g,k*t.len/14,-h-10,t.len/14,2*h+20,k%2?'#a16a39':'#996035','#583115')
      box(g,k*t.len/14+2,-h,2,2*h,'#f3d99688',null)
    }
    for(const side of [-1,1]){
      box(g,0,side*(h+6)-5,t.len,10,['#9f825a','#603c23','#533639'][c.theme],'#20151abf')
      box(g,0,side*(h+6)-5,t.len,2,'#ffdfaf99',null)
    }
    for(let i=0;i<3;i++)arrow(g,42+i*(t.len-84)/2,0,0,c.theme===2?aqua:cream)
    g.restore()
  }
  if(n===10||n===16)for(const [x,y,w] of n===10?[[570,824,275],[1525,433,8]]:[[1140,86,180],[618,844,118]]){
    box(g,x,y,w,w===8?122:7,'#ffdf82',null)
  }
  if(n===25)path(g,[82,579,360,857],null,'#f5cb6a9c',6)
  if(n===8)for(const x of [815,883])box(g,x,266,5,243,'#d7cdb5','#37312c')
  if(n===14)for(const a of c.channels){
    const cable=new Path2D()
    cable.moveTo(a.x,a.y)
    cable.quadraticCurveTo((a.x+a.out.x)/2,(a.y+a.out.y)/2+2*a.bend,a.out.x,a.out.y)
    trace(g,cable,'#3a1c0c',9);trace(g,cable,'#c7ab84',4)
  }
  if(n===24){
    path(g,[u.x,u.y-31,760,614],null,'#e7c066',5)
    disk(g,u.x,u.y,u.r,'#472d52',gold,6)
    path(g,[u.x-22,u.y,u.x,u.y-27,u.x+22,u.y,u.x,u.y+27],gold)
  }
  for(const a of c.channels??[]){
    for(const out of [false,true]){
      const {x,y}=out?a.out:a,r=out?32:a.r
      light(g,x,y,r*1.8,a.color+'a6')
      const ring=g.createLinearGradient(x-r,y-r,x+r,y+r)
      const metal=[['#eef3ed','#384148','#98a9af'],['#ffe097','#452115','#bf834c'],['#fbdfa3','#543778','#fbcc6b']][c.theme]
      metal.forEach((v,i)=>ring.addColorStop(i/2,v))
      disk(g,x+3,y+5,r+12,'#0e091969',null)
      disk(g,x,y,r+11,ring,ink,2)
      disk(g,x,y,r,'#0d1323',a.color,4)
      for(let k=0;k<12;k++){
        const d=k*tau/12
        disk(g,x+(r+6)*Math.cos(d),y+(r+6)*Math.sin(d),2,'#2c1f1b',null)
      }
      if(c.theme===2)prop(g,5,x,y,2.38*(r+8))
      if(n===14)prop(g,6,x,y,2.18*(r+7))
      if(a.roof&&!out)prop(g,7,x,y,2.5*r)
      if(n===14||a.roof||c.theme===2)disk(g,x,y,21,'#060915c9',a.color,1.5)
      text(g,x,y,a.name,34,a.color)
      if(out){
        const d=a.angle*Math.PI/180
        arrow(g,x+60*Math.cos(d),y+60*Math.sin(d),d,a.color)
      }
    }
  }
  g.restore()
}

export function motion(g,c,tick,focus,less=false){
 const u=c.feature,n=c.scene,t=Math.max(0,tick)
 g.save()
 g.lineJoin=g.lineCap='round'
 const time=less?0:t
 for(const z of c.zones){
   if(z.ax==null)continue
   const d=Math.atan2(z.ay,z.ax)
   for(let j=0;j<3;j++){
     const v=(j+.5)/3-.5
     arrow(g,z.x+z.w*(.5+v*Math.cos(d)),z.y+z.h*(.5+v*Math.sin(d)),d,'#cfffffcd')
   }
 }
 if(u){
  const {kind,x,y,r}=u
  if(kind==='dome'||kind==='sink'){
    const sink=kind==='sink'
    light(g,x,y,r,sink?'#26094394':'#fff79d6b')
    for(let i=0;i<8;i++){
      const a=i*tau/8+(sink?time*.003:0),d=r*(.75+.055*Math.sin(time*.036)*(sink?-1:1))
      g.save();g.globalAlpha=.72
      arrow(g,x+Math.cos(a)*d,y+Math.sin(a)*d,a+(sink?Math.PI:0),sink?'#9cf8ff':'#fff3b8')
      g.restore()
    }
  }
  if(kind==='glide'){
    for(let i=0;i<4;i++)arrow(g,704+i*88,670+10*Math.sin(time*.04+i),-Math.PI/2,cream)
  }
  if(kind==='shutter'){
    const z=y+u.amplitude*wave(u,t)
    if(n===8)prop(g,8,x,z,132,142,Math.PI/2)
    else prop(g,4,x,z,105,98,Math.PI/2)
  }
  if(kind==='door'){
    const open=wave(u,t)>-.1
    for(const i of [-1,1]){
      const h=open?9:83
      const lamp=open?'#68ff89':'#ff5136'
      if(!open)prop(g,7,x,y+i*41,56,110)
      else box(g,x-23,y+i*78-h/2,46,h,'#4c544e')
      light(g,x,y+i*95,26,lamp+'a8')
      disk(g,x,y+i*95,9,lamp,'#27242c',4)
    }

  }
  if(kind==='glass'){
    for(const a of [-1,1])box(g,x-31,y+a*81-5,62,10,'#c4cbd0')
    if(!focus?.broken){
      box(g,x-16,y-80,32,160,'#b4f4ffc7','#2f5773')
      for(let j=0;j<4;j++)path(g,[x-13,y-43+j*31,x+13,y-66+j*31],null,'#f3ffff',5)
    }
  }
  if(kind==='jaw'){
    const z=u.half*(1+wave(u,t))
    for(const i of [-1,1]){
      prop(g,3,x+i*(z+91),y,198,181,0,i===1)
    }
  }
  if(kind==='rail'){
    const s=focus?.ride?focus.ride.step/u.duration:0
    prop(g,4,s?focus.x:x,s?focus.y:y,101,103,-s*.86)
    if(!s)arrow(g,x,y,0,gold)
  }
  if(kind==='lift'){
    for(const a of c.channels){
      g.beginPath();g.arc(a.x,a.y,a.r+15,-tau/4,-tau/4+tau*(t%(u.period*HZ))/(u.period*HZ))
      g.lineWidth=7;g.strokeStyle=gold;g.stroke()
      text(g,a.x,a.y+a.r+39,String(Math.ceil(u.period-(t/HZ)%u.period))+' s',25)
    }
    if(focus?.transit)prop(g,6,focus.x,focus.y,92)
  }
  if(kind==='ring'){
    const hoop=new Path2D()
    hoop.ellipse(x,y-u.z,16,r,0,0,tau)
    trace(g,hoop,ink,13);trace(g,hoop,gold,8)
    path(g,[x,y-u.z+r,x,y+32],null,cream,6)
    disk(g,x,y+32,9,gold)
  }
  if(kind==='switch'){
    const active=focus?.lit
    light(g,x,y,70,active?'#affe4fba':'#f3c24366')
    const [a,b]=c.gate
    disk(g,a,b,42,active?'#39782a':'#503077',active?'#c2ff42':'#df94ff',6)
    arrow(g,a,b,active?-.611:0,cream)
    if(active)path(g,[x+41,y,a-44,b],null,'#c3ff80',7)
  }
  if(kind==='tide'){
    for(let i=0;i<3;i++)arrow(g,675+i*120,419,0,'#c6fffcc9')
    if(!less)for(let i=0;i<55;i++){
      const a=578+(i*59+t*1.6)%385,b=y+10+i*43%(u.h-20)
      box(g,a,b,17+10*Math.sin(t*Math.PI/240),2,'#b3fffcaa',null)
    }
  }
 }
 for(const mill of c.mills){
   const closed=blocked(mill,t),r=rotor(mill,t),magic=c.theme===2
   g.save();g.translate(mill.x,mill.y)
   const cold=mill.period===10
   const accent=magic?(cold?'#87e4ff':'#ffb738'):'#b9c9d1'
   if(!magic){
     disk(g,0,-103,88,'#10151ce0','#455266',6)
     disk(g,0,-103,83,null,'#94a6aa',2)
   }else light(g,0,-103,117,accent+'79')
   prop(g,magic?(cold?2:1):0,0,-103,210,210,r)
   const lamp=closed?'#ff3e1a':'#3afda3'
   for(const a of [-1,1]){
     light(g,52*a,0,21,lamp+'ba')
     disk(g,52*a,0,7,lamp,magic?'#a07642':ink,3)
   }
   if(closed){
     path(g,[0,-42,0,42],null,'#3b0e19b8',10)
     path(g,[0,-41,0,41],null,'#ff5534',4)
   }else arrow(g,0,0,n===23?Math.PI:0,'#64ffc9')
   g.restore()
 }
 if(!less&&[4,9,16,17].includes(n))for(let i=0;i<55;i++)disk(g,25+(i*79+t*.16)%(n===4?500:1600),(i*199+t*.39)%H,2+i%3,'#ffffffaf',null)
 if(!less&&n===3)for(let i=0;i<90;i++){
   const x=(i*67+t*.9)%W,y=(i*133+t*4)%H
   path(g,[x,y,x+4,y+17],null,'#d7f0ff52',2)
 }

 if(!less&&c.theme===2)for(let j=0;j<50;j++){
   const k=(time/680+j*.618)%1
   disk(g,(j*613+42*Math.sin(time/140+j))%W,((j*193)%H)-k*94,1.3+j%3, 'rgba(255,230,149,'+.66*Math.sin(k*Math.PI)+')',null)
 }
 if(!less&&c.theme===2)for(const a of c.channels??[]){
   light(g,a.x,a.y,73+15*Math.cos(t*.06),a.color+'72')
 }
 g.restore()
}
