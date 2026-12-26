import {crystal} from './spellbringer.js'
import {daylight} from './daylight.js'
import {halo} from './indicators.js'
import {explosive} from './air.js'

// Coordinates refer to the unscaled sprite. The origin of a torch is its
// wall bracket. Panes start at the top left of their existing opening.
const amber='#ff8b23'
const torch=(x,y)=>({x,y,torch:true})
const glow=(x,y,color=amber,r=16)=>({x,y,color,r})
const pane=(x,y,rows)=>({x,y,rows,width:Math.max(...rows.map(row=>row.length))})
const front=pane(75,65,['....22','...232','..2321','.23231','.3231','.231','.21','.1'])
// Snow changes the shape and position of the outpost entrance.
const winterOutpost=[
 pane(84,57,['..1111','.122321','1232321','1233232','1223331','.12221','.12211','.111']),
 torch(80,67),torch(96,60)
]
const keep=[
 [pane(78,66,['..111','..2321','.23231','.32321','.23221','.3221','.221','.21','.1']),torch(74,76),torch(89,66)],
 [pane(81,74,['..111','.23221','122321','123231','132321','12321','1221','121','11']),torch(76,85),torch(92,75)],
 [front,torch(70,74),torch(85,67)],
 [front,torch(70,74),torch(85,67),
  pane(128,41,['11','12','12','13','13','13','12','12','11']),
  pane(138,39,['1','.1','.2','..2','..1']),
  pane(20,128,['.21','121','131','121','11']),pane(34,128,['12','131','132','121','.1']),
  pane(128,128,['.21','121','131','121','11']),pane(142,128,['12','131','132','121','.1'])]
]
const fittings=[
 // Arrow slits, then the recessed embrasures beneath the cannon's shutters.
 [pane(64,84,['.11','1221','1221','1231','1231','1231','1231','1231','1231','1231','1231','1221','1221','121','11']),
  pane(84,79,['1','11','12','.12','..12','..12','..12','...12','...12','....11'])],
 [pane(48,82,['.....1','....21','..1221','122331','123331','123331','123321','123321','12221','..121','....1']),
  pane(82,82,['1','12','1221','123221','1233221','1233321','1233321','123321','12221','121','1'])],
 [glow(66,24,'#40caff',22)],[glow(57,22,'#ffdb68',22)],[glow(65,29,'#96ed38',20)],[glow(67,26,'#c760ff',21)],
 [torch(60,102)], // ladder upright
 [torch(20,97)], // left pit prop
 [glow(65,40,'#b5df42',13)],
 // The chapel has stained glass. Preserve all three coloured panes.
 [torch(52,104),glow(72,90,'#ffd678',14),glow(86,65,'#ffe79d',15),glow(96,46,'#ffdb73',13)],
 [pane(48,51,['.11','121','132','132','121','11']),pane(57,45,['.1','12','13','13','12','11'])],
 [],
 [glow(64,60,'#318fff',34)],
 [glow(88,70,'#ff580d',17)], // forge coals
 [glow(89,90,'#ffa126',15)], // recessed entrance beneath the eagle's beak
 [torch(79,106),glow(91,94,amber,12)], // shop door
 [glow(crystal.x,crystal.y,'#ad71ff',27)],
 [],[],
 [glow(60,65,amber,13)], // Apotheke
 [glow(74,34,'#ac89ff',21)] // Arkanladen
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
  castle?(theme===1&&level===1?winterOutpost:keep[level-1]):fittings[b.k]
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
 for(const f of view.fx)if(explosive(f)&&now>=f.start&&now<f.start+f.duration){
  const u=(now-f.start)/f.duration
  add(f.x,f.y,92+(f.r||0)*.62+u*50,'#ff7915',(1-u)**2*(view.reduced.matches ? .15 : .37))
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
