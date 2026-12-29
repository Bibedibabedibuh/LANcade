import {patch,airflow,ripples,shaft,hollow,bowlDepth} from './surface-art.js'
import {pose,cycle,valley,hatch} from './blue-motion.js'
import {bezel,boss,panel,stud} from './materials.js'
import {W,H} from './courses.js'
import {grain} from './stone.js'
import {closing} from './closing.js'

function rect(g,w,h,fill,border,r=7){
  g.beginPath();g.roundRect(-w/2,-h/2,w,h,r);g.fillStyle=fill;g.fill()
  if(border){g.strokeStyle=border;g.lineWidth=4;g.stroke()}
}
function round(g,r,fill,border){
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=fill;g.fill()
  if(border){g.strokeStyle=border;g.lineWidth=4;g.stroke()}
}
function line(g,points,color,w=3){
  g.beginPath();g.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
  g.strokeStyle=color;g.lineWidth=w;g.stroke()
}
function label(g,value,color,size=30){
  g.font='900 '+size+'px Segoe UI, sans-serif';g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=color;g.fillText(value,0,0)
}
function shade(g,h,...colors){
  const f=g.createLinearGradient(0,-h/2,0,h/2)
  colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v))
  return f
}
const dark='#342634',gold='#ffd276',cyan='#7cfff1'
function arrows(g,offset,color,step=34){
  for(let i=-1;i<2;i++){
    const x=i*step+offset
    line(g,[x-9,-22,x+8,0,x-9,22],'#12142ab0',12)
    line(g,[x-9,-22,x+8,0,x-9,22],color,7)
  }
}
// The slope profile is upright. Travel arrows follow the local fairway.
function incline(g,o){
  const up=o.k==='u',dir=up?1:-1
  const accent=up?'#ffcb60':'#82f6ff'
  rect(g,96,50,'#172436ed',accent,9)
  g.save();g.translate(23,0);g.rotate(o.a);g.scale(.49,.49);arrows(g,0,accent,25);g.restore()
  g.translate(-21,0);g.scale(.82,.82)
  g.scale(dir,1)
  line(g,[-21,14,21,-4,21,14,-21,14],accent,3)
  g.fillStyle=accent;g.fill()
  line(g,[-20,2,15,-14],accent,4)
  line(g,up?[5,-18,15,-14,11,-4]:[-15,-9,-20,2,-9,4],accent,4)
}
function hazard(g,o,theme){
  const {w,h,k}=o
  g.save();g.translate(o.x,o.y);g.rotate(o.a||0)
  if('szwi'.includes(k))patch(g,o)
  if(k==='f')hollow(g,o.r,theme)
  if(k==='o'||k==='k')boss(g,o.r,theme,k==='k')
  if(k==='a')shaft(g,o.r)
  if(k==='t'){
    const accent=o.label==='A'?'#ffad2e':'#47fff9',r=o.r
    bezel(g,r,theme,accent)
    const core=g.createRadialGradient(0,0,0,0,0,r*.79)
    core.addColorStop(0,'#020411');core.addColorStop(.55,'#13162f');core.addColorStop(1,accent)
    round(g,r*.79,core,accent)
    round(g,r*.96,'transparent',accent)
    for(let i=0;i<6;i++){
      g.rotate(tau/6)
      const dir=o.input?-1:1
      line(g,[r*.48-dir*5,-8,r*.48+dir*5,0,r*.48-dir*5,8],accent,5)
    }
  }
  if(k==='v'){
    rect(g,o.w,o.h,shade(g,o.h,'#37446055','#fffdf044','#37446055'))
    arrows(g,0,'#bcff51',29)
    for(const dir of [-1,1]){
      g.save();g.translate(0,dir*(o.h/2-14))
      for(let i=0;i<4;i++){g.fillStyle='#182038ad';g.fillRect(i*15-27,-2-i*2,10,4+i*4)}
      g.restore()
    }
  }
  if(k==='g'||k==='y'||k==='c'){
    rect(g,w,h,shade(g,h,'#101d2e','#394465','#0b1629'),dark)
    for(let i=-w/2+7;i<w/2;i+=21)line(g,[i,7-h/2,i,h/2-7],'#9ab2c044',5)
  }
  g.restore()
}
const animated='mrlpTegycq'
// Off-course pockets, ordered like the height and slope objects in each plan.
const verges={
  3:[[526,816],[642,421],[1107,512]],
  4:[[740,568,.71],[932,568,.71]],
  9:[[654,349],[1358,701]],
  13:[[743,876],[1281,493],[1233,70]],
  20:[[877,878],[1280,732]],
  21:[[699,144],[1186,528],[839,252]],
  24:[[1032,402],[1217,852],[1305,474]],
  26:[[462,453],[1090,618]],
  33:[[670,93],[1175,93],[297,487]],
  34:[[1336,425]],
  41:[[583,333,.85],[1303,333,.86],[474,607,.85],[349,890]],
  48:[[1269,58],[612,863]],
  50:[[1172,417],[411,394]]
}
export function slopeSigns(c){
  const signs=c.plan===4?[{k:'d',a:0},{k:'u',a:0}]:c.parts.filter(o=>'udh'.includes(o.k))
  return signs.map((o,i)=>{
    const [x,y,size=1]=verges[c.plan][i]
    return {...o,x,y,size}
  })
}
function roadside(g,c){
  for(const sign of slopeSigns(c)){
    g.save();g.translate(sign.x,sign.y);g.scale(sign.size,sign.size)
    if(sign.k==='h'){
      rect(g,88,38,'#142d46ed',gold,9)
      line(g,[-34,8,-27,8,-27,0,-20,0,-20,-8,-13,-8],gold,4)
      g.translate(13,0);label(g,sign.label,'#fff5cd',23)
    }else incline(g,sign)
    g.restore()
  }
}
// Elevations in the 480 x 260 workshop coordinates. Each ramp spans
// 65 units. A change of deck at a shaft or cliff is deliberately abrupt.
const rise=d=>.5+.5*Math.sin(Math.PI*Math.min(.5,Math.max(-.5,d/65)))
const levels={
  4:(x,y)=>valley(x,y)[0],
  3:(x,y)=>rise(x-143)-rise((x-306)*.951-(y-85)*.309),
  9:(x,y)=>-rise((x-130+y-145)*.707)+rise((x-349-y+148)*.707),
  13:(x,y)=>Math.max(rise(x-211),rise(138-y))+rise(137-y),
  20:(x,y)=>-rise(y-176)*(1-rise((x-339-y+172)*.707)),
  21:(x,y)=>Math.abs((y-130)*.783-(x-241)*.622)>31?0:
    rise((x-166)*.788+(y-71)*.616)-rise((x-318)*.788+(y-191)*.616),
  24:(x,y)=>y<98?2:rise(x-359)+rise(131-y),
  26:x=>-rise(x-123),
  33:(x,y)=>-Math.max(rise(x-188),rise(y-135)),
  34:(x,y)=>rise((x-242)*.839-(y-130)*.545),
  41:(x,y)=>y<87?-rise(x-161):y<173?-1-rise(127-x):-2,
  48:(x,y)=>x<200?-1+Math.cos(Math.PI*Math.max(0,Math.min(1,(y-58)/143))):-1-rise(y-168),
  50:(x,y)=>rise(106-y)
}
function elevation(g,c){
  const height=levels[c.plan]
  if(!height)return
  const shades=document.createElement('canvas')
  shades.width=480;shades.height=260
  const ctx=shades.getContext('2d'),image=ctx.createImageData(480,260)
  const marks=[0,...c.parts.filter(o=>o.k==='h').map(o=>Number(o.label))]
  const low=Math.min(...marks,c.plan===9||c.plan===4?-1:0),high=Math.max(...marks)
  const midpoint=(low+high)/2
  for(let y=0;y<260;y++)for(let x=0;x<480;x++){
    const level=height(x,y)-midpoint,i=4*(y*480+x)
    const light=level>0
    image.data[i]=light?255:29
    image.data[i+1]=light?255:23
    image.data[i+2]=light?226:55
    image.data[i+3]=Math.abs(level)*(high-low===2?122:187)
  }
  ctx.putImageData(image,0,0)
  g.drawImage(shades,68,54.5,1536,832)
}
// Bend the paving joints only. Geometry, rails and painted objects stay fixed.
// The projection is baked once into the course cache, never per animation frame.
function pavingProjection(c){
  const height=levels[c.plan],pit=c.parts.find(o=>o.k==='f')
  if(!height&&!pit)return null
  return (x,y)=>{
    let dx=0,dy=0
    if(height){
      const u=(x-68)/3.2,v=(y-54.5)/3.2,z=height(u,v)
      const bend=(a,b)=>Math.max(-1,Math.min(1,(a+b-2*z)*7))*Math.sign(b-a)
      // Shorten the tiles on the slope, easing back to full size on the flats.
      dx=9*bend(height(u-12,v),height(u+12,v))
      dy=9*bend(height(u,v-12),height(u,v+12))-14*z
    }
    if(pit){
      const a=x-pit.x,b=y-pit.y
      const depth=bowlDepth(Math.hypot(a,b)/pit.r)
      dx-=a*.24*depth;dy+=(pit.r*.21-b*.24)*depth
    }
    return [x+dx,y+dy]
  }
}
function pavingTile(g,project,x,y,w,h,r){
  g.moveTo(...project(x,y+r))
  for(const [cx,cy,stepX,stepY] of [[x,y,0,1],[x,y+h,1,0],[x+w,y+h,0,-1],[x+w,y,-1,0]]){
    const length=(stepX?w:h)-2*r
    const sx=cx+r*stepX,sy=cy+r*stepY
    for(let d=8;d<length;d+=8)g.lineTo(...project(sx+d*stepX,sy+d*stepY))
    const ex=sx+length*stepX,ey=sy+length*stepY
    g.lineTo(...project(ex,ey))
    const px=ex+r*stepX,py=ey+r*stepY
    g.quadraticCurveTo(...project(px,py),...project(px+r*stepY,py-r*stepX))
  }
  g.closePath()
}
function crossing(g,rails){
  g.save()
  for(const [x,y,u,v] of rails){
    const side=x<800?1:-1
    for(let n=5;n>=1;n--){
      const dx=-side*n*5,dy=side*n*6
      line(g,[x+dx,y+dy,u+dx,v+dy],'#190f2c28',16)
    }
    line(g,[x,y,u,v],dark,18)
    line(g,[x,y,u,v],'#a07343',12)
    line(g,[x,y-2,u,v-2],'#ffdfa1',4)
    for(let i=0;i<=4;i++)stud(g,x+(u-x)*i/4,y+(v-y)*i/4,5)
  }
  g.restore()
}
export function courtBase(g,c,image,outline,curb,block,ramp){
  g.save()
  const mirror=c.plan%2===0,zoom=1+(c.plan%5)*.045
  g.translate(W/2,H/2);g.scale(mirror?-zoom:zoom,zoom)
  g.drawImage(image,-W/2,-H/2,W,H)
  g.restore()
  g.fillStyle=['#2212254a','#14153944','#0b082647'][c.theme];g.fillRect(0,0,W,H)
  const land=new Path2D()
  for(const loop of c.edges.slice(0,c.land))land.addPath(outline(loop))
  g.lineJoin=g.lineCap='round'
  g.save()
  g.shadowColor='#110716b8';g.shadowOffsetY=21;g.shadowBlur=22
  g.strokeStyle=dark;g.lineWidth=24;g.stroke(land)
  g.restore()
  g.save();g.clip(land,'evenodd')
  const palette=[['#ffdaa0','#ffc982','#f7b976'],['#ffdda0','#f3c683','#e0b172'],['#c4efdf','#94d5ce','#8bb7cf']][c.theme]
  g.translate(W/2,H/2);g.fillStyle=shade(g,H,...palette);g.fillRect(-W/2,-H/2,W,H);g.translate(-W/2,-H/2)
  let seed=c.plan
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const [tw,th]=[[122,74],[69,48],[102,87]][c.theme]
  const project=pavingProjection(c)
  const joint=['#9c502b30','#773e2539','#27568133'][c.theme]
  const bevel=['#fff7dd8f','#fff2c58f','#ecffffa1'][c.theme]
  for(let j=0;j*th<H;j++)for(let x=(j%2?-tw/2:0);x<W;x+=tw){
    const r=c.theme===1?6+rand()*6:3
    const tile=new Path2D()
    if(project)pavingTile(tile,project,x+1,j*th+1,tw-2,th-2,r)
    else tile.roundRect(x+1,j*th+1,tw-2,th-2,r)
    g.globalAlpha=.035+rand()*.105
    g.fillStyle=rand()>.5?'#fff':c.theme===2?'#407ca1':'#975c25'
    g.fill(tile)
    g.globalAlpha=1
    g.save();g.translate(1.6,2.1)
    g.strokeStyle=bevel;g.lineWidth=1.8;g.stroke(tile)
    g.restore()
    g.strokeStyle=joint;g.lineWidth=3;g.stroke(tile)
  }
  grain(g,c,W,H)
  elevation(g,c)
  for(const o of c.parts)if('iszfvy'.includes(o.k)||o.k==='g'&&c.plan===35)hazard(g,o,c.theme)
  g.restore()
  curb(g,land,c.theme)
  if(c.bridge)crossing(g,c.bridge)
  for(const o of c.parts){
    if(o.k==='b')block(g,o.loop,c.theme)
    if('okatw'.includes(o.k))hazard(g,o,c.theme)
    if(o.k==='j')ramp(g,o,c.theme)
    if(o.k==='l'){
      // Stop the route just outside each dock, leaving the landing area clear.
      const dx=o.u-o.x,dy=o.v-o.y
      const inset=1/Math.max(Math.abs(dx)/(o.w/2+8),Math.abs(dy)/(o.h/2+8))
      if(inset<.5){
        g.setLineDash([15,10])
        line(g,[o.x+dx*inset,o.y+dy*inset,o.u-dx*inset,o.v-dy*inset],gold,5)
        g.setLineDash([])
      }
      for(const [x,y] of [[o.x,o.y],[o.u,o.v]]){
        for(const i of [-1,1])for(const j of [-1,1]){
          const u=x+i*(o.w/2-3),v=y+j*(o.h/2-3)
          const corner=[u-i*24,v,u,v,u,v-j*24]
          line(g,corner,'#47291980',6)
          line(g,corner,'#fff0bade',3)
        }
      }
    }
  }
  roadside(g,c)
  if(c.plan===34){
    const o=c.parts.find(q=>q.k==='w')
    g.save();g.translate(o.x,o.y);g.rotate(o.a)
    rect(g,19,o.h,'#1d334f88','#ffba41');g.restore()
  }
}
// Only blueprint dimensions enter this cache. Lift, rotation and tilt
// are applied by the caller so animation never creates new wood textures.
const decks=new Map()
// Blend near and far penumbrae. Blur once on small masks rather than
// filtering the whole backing canvas at the current device pixel ratio.
const shadows=new Map()
function deckShadow(g,o,z){
  const key=o.w+'/'+o.h
  let pair=shadows.get(key)
  if(!pair){
    pair=[4,17].map(blur=>{
      const tile=document.createElement('canvas')
      tile.width=Math.ceil(o.w/2)+80;tile.height=Math.ceil(o.h/2)+80
      const a=tile.getContext('2d')
      a.translate(-tile.width/2,tile.height/2)
      a.shadowOffsetX=tile.width;a.shadowBlur=blur
      a.shadowColor='#080523'
      rect(a,o.w/2,o.h/2,'black')
      return tile
    })
    shadows.set(key,pair)
  }
  const high=Math.min(z/106,1)
  g.save();g.translate(z*.29,8+z*.42)
  for(let i=0;i<2;i++){
    g.globalAlpha=i?.44*high:.64*(1-high)
    if(g.globalAlpha>0)g.drawImage(pair[i],-pair[i].width,-pair[i].height,pair[i].width*2,pair[i].height*2)
  }
  g.restore()
}
function deck(g,w,h){
  const key=w+'/'+h
  let tile=decks.get(key)
  if(!tile){
    tile=document.createElement('canvas')
    tile.width=Math.ceil(w+44);tile.height=Math.ceil(h+44)
    const a=tile.getContext('2d')
    a.translate(tile.width/2,tile.height/2)
    paintDeck(a,w,h)
    decks.set(key,tile)
  }
  g.drawImage(tile,-tile.width/2,-tile.height/2)
}
function paintDeck(g,w,h){
  g.save()
  g.shadowColor='#1a1025ad';g.shadowBlur=9;g.shadowOffsetY=6
  rect(g,w,h,shade(g,h,'#63311b','#db9143','#7c4922'),dark)
  g.shadowColor='transparent'
  g.clip()
  const boards=Math.round(w/28),pitch=(w-6)/boards
  for(let j=0;j<boards;j++){
    const x=3-w/2+j*pitch,knot=Math.sin(j*17+2)*h*.27
    g.fillStyle=['#80391b40','#ffe27826','#51221733','#ad72361f'][j%4]
    g.fillRect(x,2-h/2,pitch,h-4)
    line(g,[x,4-h/2,x,h/2-4],'#4b221d',2.8)
    line(g,[x+2,4-h/2,x+2,h/2-4],'#ffe19a99',1.8)
    for(let i=0;i<9;i++){
      const u=x+4+(pitch-7)*i/9
      g.beginPath()
      for(let y=-h/2;y<h/2;y+=3){
        const curl=j%3===1?(i-4)*Math.exp(-((y-knot)**2)/182):0
        g.lineTo(u+Math.sin(y*.083+j+i*.44)*1.3+curl,y)
      }
      g.strokeStyle=i%2?'#5020144d':'#fff09a36';g.lineWidth=i%3?.9:1.55;g.stroke()
    }
    if(j%3===1){
      for(const r of [4,2]){
        g.beginPath();g.ellipse(x+pitch*.5,knot,r,r*2,.09,0,tau)
        g.strokeStyle='#652b1577';g.stroke()
      }
    }
  }
  for(const s of [-1,1]){
    const y=s*(h/2-10)
    line(g,[5-w/2,y,w/2-5,y],dark,15)
    const metal=g.createLinearGradient(0,y-6,0,y+6)
    for(const [t,col] of [[0,'#8e552b'],[.25,'#ffecaa'],[.4,'#e2a858'],[1,'#744225']])metal.addColorStop(t,col)
    line(g,[5-w/2,y,w/2-5,y],metal,11)
    for(let x=12-w/2;x<w/2;x+=54)stud(g,x,y,4)
  }
  g.restore()
}
function seesaw(g,o,tilt){
  const {w,h}=o,side=tilt*.061
  // The axle stays fixed. The shadow, projected deck and visible depth
  // all follow the same signed tilt as the acceleration under the ball.
  g.save()
  g.translate(5,14);rect(g,w-8,h-12,'#2012277a',null,10)
  g.restore()
  g.save()
  g.transform(1,side,0,1,0,0)
  const depth=18
  g.beginPath()
  g.moveTo(-w/2,h/2-8);g.lineTo(w/2,h/2-8)
  g.lineTo(w/2,h/2+depth-w/2*side);g.lineTo(-w/2,h/2+depth+w/2*side)
  g.closePath()
  g.fillStyle=shade(g,h,'#e1ac5f','#3d1c12');g.fill()
  g.strokeStyle=dark;g.lineWidth=4;g.stroke()
  deck(g,w,h)
  const shine=g.createLinearGradient(-w/2,0,w/2,0)
  shine.addColorStop(0,tilt>0?'#ffe9a387':'#29133c74')
  shine.addColorStop(.5,'#fff7b500')
  shine.addColorStop(1,tilt>0?'#29133c74':'#ffe9a387')
  g.globalAlpha=Math.abs(tilt);g.fillStyle=shine;g.fillRect(-w/2,17-h/2,w,h-34)
  g.globalAlpha=1
  for(const s of [-1,1])arrows(g,s*w*.25,tilt>0?cyan:gold,40)
  g.restore()
  rect(g,27,h+5,shade(g,h,'#201927','#97734a','#35202b'),dark)
  line(g,[-5,8-h/2,-5,h/2-8],'#ffda84',5)
  boss(g,23,1)
  for(const s of [-1,1]){
    g.save();g.translate(0,s*(h/2-6));boss(g,22,1);g.restore()
  }
}
function pressurePlate(g,o,players,focus){
  const r=o.r,active=focus?.key===o.label
  let travel=0
  for(const p of players){
    if(p.done||p.reset||p.inside||p.z)continue
    travel=Math.max(travel,Math.min(1,(r+10-Math.hypot(p.x-o.x,p.y-o.y))/28))
  }
  const lit=travel>0||active
  round(g,r+3,shade(g,r*2,'#3b2420','#955932','#ffedaa'))
  round(g,r-3,'#211821')
  round(g,r-11,'#55321f')
  g.translate(0,-12*(1-travel))
  round(g,r-12,shade(g,r*2,'#ffffcd','#d29451','#663b32'),dark)
  round(g,r-20,shade(g,r*2,'#5b4130','#302227'),lit?cyan:gold)
  for(const side of [-1,1])stud(g,side*(r-16),0,3)
  if(lit)line(g,[-16,0,-5,11,16,-12],cyan,7)
  else for(const y of [-8,6])line(g,[-14,y-5,0,y+5,14,y-5],gold,5)
}
function trapdoor(g,o,t){
  const {w,h}=o,open=hatch(o,t)
  rect(g,w,h,shade(g,h,'#263448','#02020a','#030411','#506174'),dark)
  g.clip()
  for(const side of [-1,1]){
    if(open<.99999){
      g.save();g.translate(0,side*h/2);g.scale(1,-side*(1-open))
      g.translate(0,h/4)
      deck(g,w,h/2)
      const shade=g.createLinearGradient(0,-h/4,0,h/4)
      shade.addColorStop(0,'#10102000');shade.addColorStop(1,'#020513')
      g.globalAlpha=open;g.fillStyle=shade;g.fillRect(-w/2,-h/4,w,h/2)
      g.restore()
    }
    for(const x of [-w*.32,w*.32]){
      g.save();g.translate(x,side*(h/2-5));rect(g,45,14,shade(g,14,'#483929','#ffefc3','#613f30'),dark,3);g.restore()
    }
  }
}
function warning(g,o,marker,less){
  const horizontal=o.k==='q'||o.k==='m'&&o.dx
  const length=horizontal?o.w:o.h
  for(const end of marker.side?[marker.side]:[-1,1]){
    g.save()
    if(horizontal)g.rotate(-Math.PI/2)
    g.translate(0,end*(length/2-20))
    g.scale(1,marker.side?end:-end)
    if(!less){
      g.shadowColor='#ffad25'
      g.shadowBlur=6+8*Math.min(1,24/marker.remaining)
    }
    rect(g,40,36,'#40251d','#e38d31',9)
    g.shadowBlur=0
    g.lineJoin=g.lineCap='round'
    for(const y of [-10,1])line(g,[-11,y,0,y+8,11,y],'#ffdf78',5)
    g.restore()
  }
}
export function movingParts(g,c,t,focus,players=[],less=false,training=false){
  const ambient=less?0:t
  for(const o of c.parts)if(o.k==='w')ripples(g,o,ambient)
  const parts=c.channels?.some(q=>q.platform)?[...c.parts].sort((a,b)=>(pose(a,t).z||0)-(pose(b,t).z||0)):c.parts
  for(const o of parts){
    const k=o.k
    if(!animated.includes(k))continue
    const b=pose(o,t)
    const marker=training&&'mTcq'.includes(k)&&closing(c,o,t)
    g.save();g.translate(b.x,b.y);g.rotate(k==='p'?0:b.a||0)
    if(k==='l'){
      deckShadow(g,o,b.z)
      g.scale(b.scale,b.scale)
      g.save();g.translate(0,9);rect(g,o.w,o.h,'#63371d',dark);g.restore()
    }
    if(k==='l'||k==='q')deck(g,o.w,o.h)
    if(k==='l')label(g,c.plan===39?'⇄':'↕','#fff3b1',35)
    if(k==='m'||k==='T'){
      const open=k==='T'&&(o.period?cycle(o,t)>=.5:focus?.lit)
      if(!open)panel(g,o.w,o.h,c.theme,true)
      if(k==='T'&&!marker)for(const s of [-1,1]){
        g.save();g.translate(0,s*(o.h/2-15));round(g,14,'#916438',dark)
        round(g,10,open?cyan:'#ff4f28','#2b1d28')
        g.translate(-3,-4);round(g,3.5,'#fff4cd');g.restore()
      }
    }
    if(k==='e')pressurePlate(g,o,players,focus)
    if(k==='g'){
      if(c.plan===35)arrows(g,(t%40)/2-10,cyan,Math.min(51,o.w/5))
      else airflow(g,o,ambient)
    }
    if(k==='y')seesaw(g,o,focus?.tilt??-1)
    if(k==='c')trapdoor(g,o,t)
    if(marker)warning(g,o,marker,less)
    if(k==='p'){
      const x=o.x-b.x,y=o.y-b.y
      line(g,[0,0,x,y],dark,18);line(g,[0,0,x,y],gold,11)
      g.setLineDash([7,9]);line(g,[0,0,x,y],'#6c4027',9);g.setLineDash([])
      boss(g,48,c.theme)
      g.translate(x,y);boss(g,23,c.theme)
    }
    if(k==='r'){
      for(let i=0;i<o.count;i++){
        g.rotate(tau/o.count)
        g.save();g.translate(o.r/2,0);panel(g,o.r,28,c.theme);g.restore()
        stud(g,o.r-12,0,5)
      }
      boss(g,32,c.theme)
    }
    g.restore()
  }
}
const tau=2*Math.PI
