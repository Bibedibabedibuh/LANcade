import {daylight} from './daylight.js'
import {halo} from './indicators.js'
import {magicTint} from './combat-view.js'
import {explosive} from './air.js'

// Coordinates refer to the unscaled sprite. The origin of a torch is its
// wall bracket. Panes start at the top left of their existing opening.
const amber='#ff8b23'
const torch=(x,y)=>({x,y,torch:true})
const glow=(x,y,color=amber,r=16)=>({x,y,color,r})
const pane=(x,y,rows)=>({x,y,rows,width:Math.max(...rows.map(row=>row.length))})
const keep=[
 [glow(80,107,amber,13)],[torch(60,113),torch(93,113)],
 [torch(60,112),torch(95,112)],[torch(61,121),torch(99,121)]
]
// Locations in the visual coordinate system, independent of atlas density.
const fittings=[
 [torch(46,95),torch(68,95)],[torch(44,91),torch(79,91)],
 [glow(64,31,'#76e8ff',21)],[glow(64,47,'#ffdf44',20)],
 [glow(64,57,'#b4f036',23)],[glow(64,25,'#c47dff',21)],
 [torch(47,87),torch(81,87)],[glow(60,81,amber,12)],
 [glow(64,33,'#ffb545',17)],[glow(62,64,'#acff81',18)],
 [torch(38,93),torch(64,93)],[],
 [glow(64,51,'#56bbff',25)],[glow(77,84,'#ff5a1a',20)],
 [glow(62,73,amber,14)],[glow(57,86,amber,12)],
 [glow(64,36,'#cc88ff',27)],[],[glow(45,99,amber,10),glow(77,99,amber,10)],
 [glow(48,89,'#a4ff70',11)],[glow(78,91,'#ce96ff',12)]
]
const strongholdOrc=[glow(67,94,'#ff440c',23),glow(82,88,'#ff5015',17),torch(49,109),torch(103,98)]
const workshops={
 stable:[torch(52,77)],invent:[glow(51,79,'#ff6015',21)],
 barr:[torch(30,75)],lmill:[glow(63,52,amber,16)],black:[glow(43,58,'#ff5b10',26)]
}
export function dusk(tick){
 const [r,g]=daylight(tick)
 return Math.min(1,(510-r-g)/231)
}
function flame(time,x){return .91+.06*Math.sin(time*.017+x)+.03*Math.sin(time*.039-x)}

// Match the origin and scale used in stronghold() and structure(), including
// their rounding at odd tower sizes. Ground pools and flames share sockets.
export function sockets(b,level,theme=0){
 const castle=level!=null
 if(!castle&&b.time)return []
 const width=b.spriteWidth??(castle?188:67+b.level*2),scale=width/(b.sheet?96:castle&&!b.orc?160:128)
 const left=Math.round(b.x-width/2),top=Math.round(b.y-(b.spriteTop??(castle?134:width*.8)))
 const list=b.orc?strongholdOrc:b.sheet?workshops[b.k]:
  castle?keep[level-1]:fittings[b.k]
 return (list??[]).map(light=>{
  const x=left+light.x*scale,y=top+light.y*scale
  const size=castle?1:.72
  const cx=light.rows?x+light.width*scale/2:x
  const cy=light.torch?y-7*size:light.rows?y+light.rows.length*scale/2:y
  return {light,x,y,cx,cy,scale,size}
 })
}
const inks={b:'#754024',c:'#ba7134',g:'#fabb58',r:'#f24f0c',a:'#ff9912',y:'#ffdb53',w:'#fff4b6'}
const fire=[
 ['...r.','..ar.','..aa.', '.aya.', '.yya.', 'rayar','.awa.','.ryr.'],
 ['.r...','.ar..','.aa.r','.ayay','rayar','ayyyr','.ywa.','.ryr.'],
 ['.....','..r..','..a..','r.ar.','.yya.', '.ayyr','.awa.','.ryr.']
]
const bracket=['cgggc','.cbc.','..g..','..c..','..b..']
const frames=new Map()
function sconce(frame){
 if(!frames.has(frame)){
  const cv=document.createElement('canvas')
  cv.width=5;cv.height=13
  const c=cv.getContext('2d')
  const rows=[...fire[frame],...bracket]
  rows.forEach((row,j)=>[...row].forEach((p,i)=>{
   if(inks[p]){c.fillStyle=inks[p];c.fillRect(i,j,1,1)}
  }))
  frames.set(frame,cv)
 }
 return frames.get(frame)
}
const panes=new WeakMap()
function litPane(rows){
 if(!panes.has(rows)){
  const cv=document.createElement('canvas')
  cv.width=Math.max(...rows.map(row=>row.length));cv.height=rows.length
  const c=cv.getContext('2d')
  rows.forEach((row,j)=>[...row].forEach((p,i)=>{
   if(p==='.')return
   c.fillStyle=['','#bf510d','#ff9d22','#ffe186'][+p]
   c.fillRect(i,j,1,1)
  }))
  panes.set(rows,cv)
 }
 return panes.get(rows)
}
export function lamps(c,b,level,now,night,theme){
 for(const {light,x,y,cx,cy,scale,size} of sockets(b,level,theme)){
  const f=flame(now,cx)
  if(light.torch){
   halo(c,cx,cy,(10+night*9)*size*f,amber,.14+night*.19)
   const frame=Math.floor(now/104+x)&3
   c.drawImage(sconce(frame===3?0:frame),x-2.5*size,y-11*size,5*size,13*size)
  }else if(light.rows){
   if(night<.01)continue
   const tile=litPane(light.rows)
   c.save()
   c.globalAlpha*=night*.76
   c.globalCompositeOperation='screen'
   c.drawImage(tile,x,y,tile.width*scale,tile.height*scale)
   halo(c,cx,cy,scale*10,amber,.18)
   c.restore()
  }else halo(c,cx,cy,light.r*scale,light.color,night*f*([8,9,16].includes(b.k) ? .25 : .40))
 }
}
export function lightsFor(view,t,now){
 const night=dusk(view.state.tick),lights=[]
 const add=(x,y,r,color,power)=>{
  if(x+r<view.left||x-r>view.left+view.w||y+r<view.top||y-r>view.top+view.h)return
  lights.push({x,y,r,color,power})
 }
 const {end}=view.map,time=view.reduced.matches?0:now
 function illuminate(b,level){
  if(night<.01)return
  const points=sockets(b,level,view.theme)
  for(const {light,cx,cy,size} of points){
   // Project window light down onto the ground at the foot of the wall.
   const y=Math.max(b.y-10,cy)
   const energy=light.torch ? .32 : light.rows ? .16 : light.color===amber ? .18 : .26
   const power=night*energy*flame(time,cx)/Math.sqrt(points.length)
   if(power>.01)add(cx,y,light.torch?76*size:50,light.color??amber,power)
  }
 }
 if(t.hp&&t.castle){
  illuminate(end,t.castle)
  if(t.hp<(t.maxHp??view.config.base)*.75)add(end.x,end.y-40,160,'#ff560d',.54*flame(time,end.x))
 }
 for(const keep of t.keeps??[])if(keep.hp){
  illuminate(keep,keep.level)
  if(keep.hp<keep.max*.75)add(keep.x,keep.y-40,160,'#ff560d',.54*flame(time,keep.x))
 }
 for(const b of t.buildings)illuminate(b,null)
 for(const {p,color} of view.shots)if(color){
  add(p.x,p.groundY,78+p.height*.34,color,(.28+night*.20)/(1+p.height*.013))
 }
 const reduced=view.reduced.matches
 const wet=1+.22*(view.conditions?.rain??0)
 for(const f of view.fx){
  const u=(now-f.start)/f.duration
  if(u<0||u>=1||f.sparse&&u>.55)continue
  const factor=wet*(reduced?.42:1)*(f.sparse?.46:1)
  if(explosive(f)){
   add(f.x,f.y,92+(f.r||0)*.62+u*50,'#ff7915',(1-u)**2*factor*.39)
  }else if(view.graphics?.level!==0&&(f.type==='class'||f.type==='contact'||f.artSkill!=null)){
   const hit=f.to??f,col=magicTint(f)??'#ffe19a'
   const power=(f.type==='contact'?.17:f.shape==='chain'?.52:.32)*factor*(1-u)
   add(hit.x,hit.y,Math.min(116,35+(f.r||0)*.6),col,power)
   if(f.to&&['chain','sun','thread'].includes(f.shape))add((hit.x+f.x)/2,(hit.y+f.y)/2,70,col,power*.72)
  }
 }
 for(const f of t.fields??[])if(f.kind==='meteor'||f.kind==='tree'||f.kind==='fuse'){
  add(f.x,f.y,65,f.kind==='tree'?'#68ff93':'#ff751b',f.kind==='meteor'?.4/(1+f.time):.17)
 }
 return lights
}
export function groundLight(c,view){
 for(const {x,y,r,power,color} of view.lights)if(power>.01)halo(c,x,y,r,color,power)
 for(const {p,color} of view.shots)if(!color){
  c.fillStyle='#130b1877';c.beginPath()
  c.ellipse(p.x,p.groundY,p.sprite===1?6:4,2,p.angle,0,Math.PI*2);c.fill()
 }
}
// A softer second pass lets moving lights spill onto nearby upright sprites.
export function lightSpill(c,view){
 c.save()
 for(const {x,y,r,power,color} of view.lights){
  if(power<.06)continue
  view.depth?.anchor(c,x,y)
  halo(c,x,y-8,r*.8,color,power*.17)
 }
 c.restore()
}
