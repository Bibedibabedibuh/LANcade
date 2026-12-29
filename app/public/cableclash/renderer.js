import {gates,mazeCells,powers} from './arena.js'
import {displayName} from './names.js'
export const colors=['#24efd7','#ff566e','#ffbe27','#b587ff','#ff862d','#42adff','#a2e34c','#ff87d8','#e5ebfa','#eeaf91','#71bfbc','#d4d157']
export const symbols=['»','●','▰','+','×','◇',':','Ⅱ','○','▪','▲','–']
const ink='#060e1e',white='#fffcf0'
function box(g,x,y,w,h,r,c,edge,width=1){
  g.beginPath()
  g.roundRect(x,y,w,h,r)
  g.fillStyle=c
  g.fill()
  if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}
}
function path(g,points,color,width,fill){
  g.beginPath()
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
  if(fill){g.fillStyle=fill;g.fill()}
  if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
}
function label(g,value,x,y,size,c){
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillStyle=c
  g.font='900 '+size+'px Arial'
  g.fillText(value,x,y)
}
function local(g,x,y,angle,scale,draw){
  g.save()
  g.translate(x,y)
  g.rotate(angle)
  g.scale(scale,scale)
  draw()
  g.restore()
}
function metal(g,a=15){
  const grad=g.createLinearGradient(0,-a,0,a)
  for(const [t,c] of [[0,'#0006'],[.16,'#fff7'],[.4,'#fff1'],[.73,'#0001'],[1,'#0009']])grad.addColorStop(t,c)
  return grad
}
function enamel(g,top,base,bottom){
  const grad=g.createLinearGradient(0,-16,0,16)
  grad.addColorStop(0,top)
  grad.addColorStop(.45,base)
  grad.addColorStop(1,bottom)
  return grad
}
function chip(g,scale=1){
  local(g,0,0,Math.PI/4,scale,()=>{
    box(g,-11,-11,22,22,3,'#9b4806',ink,4)
    box(g,-10,-10,20,20,3,enamel(g,'#fffcc0','#ffc535','#e6780b'),'#fff3aa',2)
    path(g,[[-7,1],[-7,-7],[1,-7]],white,2)
  })
  path(g,[[-6,0],[6,0]],'#592600',4)
  path(g,[[0,-6],[0,6]],'#592600',4)
}
// Shapes and numerals match the legend in the room.
export function collectible(g,value){
  if(value===10){
    const star=Array.from({length:11},(_,i)=>{
      const r=i%2?14:21
      return [r*Math.sin(i*Math.PI/5),-r*Math.cos(i*Math.PI/5)]
    })
    path(g,star,white,2,enamel(g,'#fff795','#ffba24','#f56b15'))
    label(g,'10',0,1,18,ink)
    return
  }
  if(powers[value]){
    const color=powers[value][1]
    box(g,-18,-18,36,36,10,enamel(g,'#455878',ink,'#142139'),color,3)
    path(g,[[-10,-14],[10,-14]],'#ffffff70',1.5)
    g.lineJoin=g.lineCap='round'
    if(value==='magnet'){
      path(g,[[-9,-10],[-9,6],[0,11],[9,6],[9,-10]],color,6)
      for(const x of [-9,9])path(g,[[x,-10],[x,-6]],white,6)
    }else if(value==='firewall'){
      path(g,[[0,-13],[12,-8],[9,6],[0,13],[-9,6],[-12,-8],[0,-13]],white,2,color)
      path(g,[[0,-8],[0,7]],ink,3)
    }else if(value==='ghost'){
      path(g,[[-12,12],[-12,-6],[-6,-12],[6,-12],[12,-6],[12,12],[6,7],[0,12],[-6,7],[-12,12]],white,2,color)
      for(const x of [-5,5])box(g,x-2,-5,4,7,2,ink)
    }else if(value==='lag'){
      g.beginPath();g.arc(0,0,11,0,2*Math.PI);g.lineWidth=3;g.strokeStyle=color;g.stroke()
      path(g,[[0,-7],[0,0],[-6,0]],white,4)
    }else path(g,[[3,-14],[-11,3],[0,3],[-4,14],[11,-4],[1,-4],[3,-14]],white,1.5,color)
    return
  }
  if(value===1)return chip(g)
  if(value===2){
    box(g,-14,-13,28,26,4,'#1485bd',ink,3)
    for(let i=-9;i<=9;i+=6)path(g,[[i,-10],[i+3,10]],'#83edff',3)
    for(const y of [-17,11]){
      box(g,-18,y,36,6,3,'#48cefc',ink,2)
      box(g,-15,y+1,30,2,1,'#c7ffff')
    }
    box(g,-10,-11,20,22,5,'#072242')
    label(g,'2',0,1,22,white)
  }else{
    box(g,-12,-19,24,12,2,'#ffb427',ink,3)
    for(let x=-8;x<=8;x+=4)box(g,x,-18,2,7,0,white)
    box(g,-8,9,16,11,2,'#ffaf29',ink,3)
    box(g,-16,-11,32,26,5,enamel(g,'#fff397','#ffbb30','#dc6308'),ink,3)
    box(g,-12,-8,24,20,4,'#ffca46','#ffedaa',2)
    label(g,'3',0,3,23,ink)
  }
}
// One tile of padding around the centre keeps the glow off the sprite edges.
// The nine pickup types have separate versions with and without motion effects.
const pickupSprites=[new Map(),new Map()]
function pickupSprite(value,reduced){
  const cache=pickupSprites[reduced?1:0]
  let canvas=cache.get(value)
  if(!canvas){
    canvas=document.createElement('canvas')
    canvas.width=canvas.height=88
    const g=canvas.getContext('2d')
    g.translate(44,44)
    if(!reduced){
      g.shadowBlur=10
      g.shadowColor=powers[value]?.[1]??(value===2?'#36cdff':'#ffbf25')
    }
    collectible(g,value)
    cache.set(value,canvas)
  }
  return canvas
}
function plug(g,c,own,style){
  const shell=enamel(g,'#fff','#bdcfdf','#577188')
  if(style==='usb'){
    box(g,-21,-16,23,32,5,c,ink,3)
    box(g,1,-13,20,26,2,shell,ink,2)
    for(const y of [-8,3])box(g,9,y,6,5,1,ink,'#fff9',1)
    box(g,17,-10,2,20,1,'#fffc')
    path(g,[[-15,-7],[-7,0],[-15,7]],ink,4)
    box(g,-21,-16,23,32,5,metal(g))
    return
  }
  if(style==='hdmi'){
    path(g,[[-12,-17],[13,-17],[22,-10],[22,10],[13,17],[-12,17],[-12,-17]],ink,3,'#ffcb59')
    box(g,5,-11,11,22,2,ink)
    for(let y=-8;y<10;y+=4)box(g,8,y,6,2,0,'#ffe398')
    box(g,-21,-18,22,36,4,c,ink,3)
    for(const x of [-16,-10,-4])box(g,x,-13,3,26,1,ink)
    box(g,-21,-18,22,36,4,metal(g,18))
    return
  }
  if(style==='fiber'){
    for(const y of [-9,9]){
      box(g,-2,y-5,23,10,3,shell,ink,2)
      box(g,-15,y-8,25,16,3,c,ink,3)
      box(g,12,y-4,5,8,1,'#00cbff')
      box(g,-9,y-4,12,8,1,ink)
      box(g,-7,y-2,7,3,1,'#6befff')
    }
    box(g,-22,-12,9,24,3,c,ink,2)
    return
  }
  box(g,-22,-14,18,28,4,c,ink,3)
  for(let i=-19;i<=-11;i+=4)box(g,i,-13,2,26,1,'#0007')
  box(g,-13,-18,30,36,4,c,ink,3)
  box(g,1,-16,20,32,3,shell,ink,2)
  for(let i=-12;i<=12;i+=5)box(g,10,i,10,4,0,'#ffcf55','#754213',1)
  box(g,12,-12,2,24,1,'#fff9')
  box(g,-12,-15,22,30,3,ink)
  path(g,[[-7,-9],[3,0],[-7,9]],own?white:c,5)
  box(g,-13,-18,30,36,4,metal(g,18))
}
function end(g,c){
  path(g,[[-19,0],[11,-14],[20,-14],[20,14],[11,14],[-19,0]],ink,3,c)
  path(g,[[-12,0],[10,-10],[10,10]],null,0,metal(g,10))
  box(g,7,-13,5,26,1,white,ink,2)
}
// Draw contacts and reflections once at double resolution for rotated caps.
const caps=new Map()
function capSprite(slot,style,own){
  const key=slot+':'+style+':'+own
  if(!caps.has(key)){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=96
    const g=canvas.getContext('2d')
    g.setTransform(2,0,0,2,48,48)
    g.lineJoin=g.lineCap='round'
    if(style==='tail')end(g,colors[slot])
    else plug(g,colors[slot],own,style)
    caps.set(key,canvas)
  }
  return caps.get(key)
}
function band(g,slot){
  const c=colors[slot]
  box(g,-10,-15,20,30,3,c,ink,2)
  box(g,-10,-15,20,30,3,metal(g))
  label(g,symbols[slot],0,0,slot===6?26:19,ink)
}
function weave(g){
  for(let i=-20;i<20;i+=8){
    const points=[[i,-12],[i+6,-6],[i,0],[i+6,6],[i,12]]
    path(g,points,'#0004',3)
    path(g,points.map(([x,y])=>[x+3,y]),'#fff4',2)
  }
  box(g,-22,-13,44,26,0,metal(g,13))
}
function pattern(g,slot,style){
  const c=colors[slot]
  if(style==='neon'){
    box(g,-22,-12,44,24,3,enamel(g,'#39516e','#061328','#0f2030'))
    for(const y of [-7,7])box(g,-22,y-1.5,44,3,1,c)
    box(g,-22,-8,44,1,0,'#fffc')
    // The local x-axis follows the cable from the plug towards the tail.
    path(g,[[5,-7],[-3,0],[5,7]],white,4)
  }else if(style==='industrial'){
    for(const x of [-18,-11,8,15])box(g,x,-13,4,26,1,ink)
    box(g,-6,-15,12,30,2,'#94a9bb',ink,2)
    box(g,-22,-13,44,26,0,metal(g))
    for(const y of [-10,10])box(g,-2,y-2,4,4,2,ink)
  }else if(style==='pixel'){
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      if((i+j)%2===0)box(g,-20+i*8,-12+j*8,8,8,0,j===1?'#070f27bb':'#fff9')
    }
  }else if(style==='glitch'){
    for(const [x,y,w,tint] of [[-21,-11,22,ink],[3,5,17,'#fc409a'],[-15,8,11,white],[-8,-5,19,'#2bfaff'],[-4,1,24,ink],[14,-10,7,white]]){
      box(g,x,y,w,4,0,tint)
    }
  }else{weave(g);band(g,slot)}
}
const bands=new Map()
function bandSprite(slot,style){
  const key=slot+':'+style
  if(!bands.has(key)){
    const canvas=document.createElement('canvas')
    canvas.width=44
    canvas.height=34
    const g=canvas.getContext('2d')
    g.translate(22,17)
    pattern(g,slot,style)
    bands.set(key,canvas)
  }
  return bands.get(key)
}
const mix=(a,b,t)=>a+(b-a)*t
const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const angleOf=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
function turn(a,b,t){
  return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
}

// Draw a discontinuous edge as two local paths. Never interpolate a plug,
// a mark or the tip across the intervening board.
function passages(route,start,finish,portals){
  const runs=[[]],angles=[],gaps=new Set()
  const add=point=>runs.at(-1).push(point)
  for(let i=0;i<finish;i++){
    const a=route[i],b=route[i+1],lo=Math.max(0,start-i),hi=Math.min(1,finish-i)
    if(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===44){
      angles.push(angleOf(b,a))
      if(i===0)add(between(a,b,lo))
      add(between(a,b,hi))
      continue
    }
    gaps.add(i)
    const exit=portals.find(p=>p[0]===a[0]&&p[1]===a[1])
    const entry=exit&&portals[portals.indexOf(exit)^1]
    const dx=entry?entry[0]-b[0]:Math.sign(b[0]-a[0])*44
    const dy=entry?entry[1]-b[1]:Math.sign(b[1]-a[1])*44
    angles.push(Math.atan2(dy,dx))
    // At a wall both halves meet at the canvas edge. A tunnel spans
    // the two socket centres, with the head reappearing at the far end.
    // A portal is one whole cell away. Reach its centre at the end of
    // the step instead of spending half the step parked on the exit.
    const split=entry?0:.5
    const near=u=>[a[0]-dx*u,a[1]-dy*u]
    const far=u=>[b[0]+dx*(1-u),b[1]+dy*(1-u)]
    if(lo<=split){
      if(i===0)add(near(lo))
      add(near(Math.min(split,hi)))
    }
    if(hi>split){
      if(lo<=split)runs.push([])
      add(far(Math.max(lo,split)))
      add(far(hi))
    }
  }
  return {runs,angles,gaps}
}

// Keep the bends on the grid. The plug, tip and markings travel along that path.
export function cablePose(p,previous,w,t,portals=[]){
  const at=c=>[(c%w+.5)*44,(Math.floor(c/w)+.5)*44]
  const route=p.body.map(at),last=route.length-1
  const old=previous?.body
  const moving=old?.length&&p.id===previous.id&&p.body[1]===old[0]
  const offset=moving?1-t:0
  // Growth holds the tip in place.
  const slides=moving&&route.length===old.length
  const released=slides?old[last]:undefined
  if(slides)route.push(at(released))
  let points=route.slice(0,last+1),runs,gaps
  let headAngle=angleOf(route[1],route[0]),tailAngle=angleOf(route[last],route[last-1])
  if(route.some(([x,y],i)=>i&&Math.abs(x-route[i-1][0])+Math.abs(y-route[i-1][1])!==44)){
    const split=passages(route,offset,last+(slides?offset:0),portals.map(at))
    runs=split.runs
    gaps=split.gaps
    points=[runs[0][0],runs.at(-1).at(-1)]
    headAngle=split.angles[0]
    tailAngle=split.angles[last-1]
    if(offset>0){
      headAngle=turn(previous.dir*Math.PI/2,headAngle,Math.min(1,t*2))
      if(slides)tailAngle=turn(split.angles[last],tailAngle,Math.max(0,2*t-1))
    }
  }else if(offset>0){
    points[0]=between(route[0],route[1],offset)
    headAngle=turn(previous.dir*Math.PI/2,headAngle,Math.min(1,t*2))
    if(slides){
      points.push(between(route[last],route[last+1],offset))
      tailAngle=turn(angleOf(route[last+1],route[last]),tailAngle,Math.max(0,2*t-1))
    }
  }
  const marks=[]
  for(let i=1;i<last;i++){
    // Sample the quadratic bend between the two adjacent half-cell positions.
    const j=offset<.5?i:i+1
    if(j===last&&!slides)continue
    if(gaps?.has(j)||gaps?.has(j-1))continue
    const u=i+offset-j+.5
    const a=between(route[j],route[j-1],(1-u)/2)
    const b=between(route[j],route[j+1],u/2)
    // Narrow the weave around bends. A new band emerges from the stationary tip.
    const bend=route[j-1][0]!==route[j+1][0]&&route[j-1][1]!==route[j+1][1]
    const width=bend?44-22*4*u*(1-u):44
    const opacity=!slides&&i===last-1?1-2*offset:1
    marks.push({point:between(a,b,u),angle:angleOf(a,b),width,opacity})
  }
  return {points,runs,marks,headAngle,tailAngle,released}
}
function trace(g,points){
  const last=points.length-1
  g.moveTo(...points[0])
  for(let i=1;i<last;i++){
    const [x,y]=points[i],[a,b]=points[i+1]
    const before=Math.hypot(x-points[i-1][0],y-points[i-1][1]),after=Math.hypot(a-x,b-y)
    if(!before||!after)continue
    const radius=Math.min(22,before,after)
    g.lineTo(...between(points[i],points[i-1],radius/before))
    g.quadraticCurveTo(x,y,...between(points[i],points[i+1],radius/after))
  }
  g.lineTo(...points[last])
}
function line(g,points,slot,own=false,pose,design={},glow=0,deferHead=false){
  const c=colors[slot],last=points.length-1
  const angle=i=>Math.atan2(points[i][1]-points[i-1][1],points[i][0]-points[i-1][0])
  g.lineJoin=g.lineCap='round'
  g.beginPath()
  if(pose?.runs)for(const run of pose.runs)trace(g,run)
  else trace(g,points)
  if(own&&glow){
    g.save()
    g.strokeStyle=c
    g.shadowColor=c
    g.shadowBlur=14*glow
    g.lineWidth=42+7*glow
    g.stroke()
    g.restore()
  }
  if(own){
    g.lineWidth=42;g.strokeStyle=ink;g.stroke()
    g.lineWidth=38;g.strokeStyle=white;g.stroke()
  }
  for(const [width,color] of [[own?32:35,ink],[27,c],[17,'#fff3']]){
    g.strokeStyle=color
    g.lineWidth=width
    g.stroke()
  }
  if(pose){
    const sprite=bandSprite(slot,design.cableStyle)
    for(const {point,angle,width,opacity} of pose.marks){
      local(g,...point,angle,1,()=>{
        g.globalAlpha*=opacity
        g.drawImage(sprite,22-width/2,0,width,34,-width/2,-17,width,34)
      })
    }
  }else for(let i=1;i<last;i++){
    if(angle(i)!==angle(i+1))continue
    local(g,...points[i],angle(i),1,()=>pattern(g,slot,design.cableStyle))
  }
  if(own&&globalThis.lcPersonal?.pattern)for(let i=1;i<last;i++){
    local(g,...points[i],angle(i),1,()=>{
      g.fillStyle='#061328b8'
      if(lcPersonal.pattern===1)g.fillRect(-3,-13,6,26)
      else{g.beginPath();g.arc(0,0,6,0,Math.PI*2);g.fill()}
    })
  }
  function cap([x,y],angle,draw){
    local(g,x,y,angle,1,draw)
    if(!pose?.runs)return
    // Both halves of a crossing plug are visible at the same time.
    const {width,height}=g.canvas
    if(x<22||x>width-22)local(g,x+(x<22?width:-width),y,angle,1,draw)
    if(y<22||y>height-22)local(g,x,y+(y<22?height:-height),angle,1,draw)
  }
  cap(points[last],pose?.tailAngle??angle(last)+Math.PI,()=>g.drawImage(capSprite(slot,'tail',false),-24,-24,48,48))
  const head=()=>cap(points[0],pose?.headAngle??angle(1)+Math.PI,()=>{
    if(own)box(g,-23,-22,46,44,9,white,ink,2)
    g.drawImage(capSprite(slot,design.plugStyle??'rj45',own),-24,-24,48,48)
    if(own&&globalThis.lcPersonal?.plug){
      g.textAlign='center';g.fillStyle='white';g.font='bold 20px sans-serif'
      g.fillText(lcPersonal.plug===1?'★':'ϟ',0,7)
    }
  })
  if(deferHead)return head
  head()
}

const socketColor=(arena,c)=>['#c386ff','#34deff','#ff77ac'][arena.portals.indexOf(c)>>1]
function socket(g,color,pair){
  // The cut-outs have different silhouettes even if two hues look alike.
  box(g,-21,-21,42,42,12,ink,'#49647b',2)
  g.beginPath()
  g.arc(0,0,16,0,Math.PI*2)
  g.fillStyle='#0c1128'
  g.fill()
  g.strokeStyle=color
  g.lineWidth=4
  g.stroke()
  g.shadowBlur=0
  for(let i=0;i<4;i++)local(g,0,0,i*Math.PI/2,1,()=>box(g,-4,-20,8,6,2,white,ink,1.5))
  const key=[[[0,-10],[10,7],[-10,7],[0,-10]],[[-7,-7],[7,-7],[7,7],[-7,7],[-7,-7]],
    [[0,-10],[10,0],[0,10],[-10,0],[0,-10]]][pair]
  g.lineJoin='round'
  path(g,key,color,4)
}
function rack(g,width){
  box(g,1,1,width-2,42,6,'#281925','#ff9552',3)
  box(g,5,4,width-10,34,4,'#455066',ink,2)
  box(g,5,4,width-10,34,4,metal(g,32))
  for(const x of [3,width-9])box(g,x,6,6,30,2,'#ff9348',ink,1)
  for(const y of [10,23]){
    box(g,12,y,width-24,10,2,ink,'#8797a2',1)
    for(let x=15;x<width-27;x+=5)box(g,x,y+2,2,6,1,'#465570')
    box(g,width-22,y+2,7,5,1,y===10?'#ffcd68':'#ff793d')
  }
}
// Connect adjacent wall faces on the static board only. Coordinates come
// from the actual occupied cells, including holes left for starting lanes.
function obstacles(g,w,blocks,server){
  const cells=new Set(blocks)
  for(const cell of cells){
    const col=cell%w,x=col*44,y=Math.floor(cell/w)*44
    const left=col>0&&cells.has(cell-1),right=col<w-1&&cells.has(cell+1)
    if(server){
      if(!left)local(g,x,y,0,1,()=>rack(g,right?88:44))
      continue
    }
    const up=cells.has(cell-w),down=cells.has(cell+w)
    local(g,x+22,y+22,0,1,()=>{
      const face=(size,color)=>{
        box(g,-size,-size,size*2,size*2,5,color)
        if(left||right)g.fillRect(left?-22:0,-size,left&&right?44:22,size*2)
        if(up||down)g.fillRect(-size,up?-22:0,size*2,up&&down?44:22)
      }
      face(21,ink)
      face(19,'#ffb964')
      face(16,'#a84421')
      face(12,'#553025')
      if((left&&right&&!up&&!down)||(up&&down&&!left&&!right)){
        local(g,0,0,up?Math.PI/2:0,1,()=>{
          box(g,-22,-9,44,18,0,'#2d2731')
          for(const a of [-12,2])path(g,[[a-4,9],[a+5,-9]],'#ed8646',6)
          box(g,-22,-18,44,3,0,'#ffda92')
        })
      }else{
        box(g,-13,-13,26,26,5,'#d5602a',ink,2)
        box(g,-13,-13,26,26,5,metal(g,13))
        box(g,-7,-7,14,14,5,'#201e2b','#ffb768',2)
        box(g,-4,-1,8,2,1,'#b4c1ce')
      }
    })
  }
}
function floorTile(contrast){
  const tile=document.createElement('canvas')
  tile.width=tile.height=44
  const g=tile.getContext('2d')
  const coat=g.createLinearGradient(0,0,0,44)
  coat.addColorStop(0,'#1b2f48')
  coat.addColorStop(1,'#101e33')
  box(g,1,1,42,42,5,coat,contrast?'#779ab9':'#243b55',contrast?2.4:1.2)
  path(g,[[6,3],[38,3]],'#ffffff0c',1.5)
  box(g,18,20,8,5,2,'#0c182b','#304761',1)
  return tile
}
export function drawGates(g,s,preview=false){
  const {w,h}=s,{cols,rows}=gates(s)
  // Each pair shares its coordinate and color. The two outer posts span
  // exactly one tile. Keep them legible over plugs and during Blackout.
  function mark(x,y,angle,color){
    local(g,x,y,angle,1,()=>{
      if(preview){
        // Exaggerate the arrows on the small lobby card.
        for(const y of [6,29])path(g,[[-19,y+13],[0,y],[19,y+13]],color,12)
        return
      }
      g.lineCap='butt'
      path(g,[[-22,2],[22,2]],ink,5)
      for(const sign of [-1,1]){
        const post=[[sign*20,13],[sign*20,2],[sign*13,2]]
        path(g,post,ink,8)
        path(g,post,color,4)
      }
      for(const offset of [2,12]){
        const arrow=[[-11,offset+7],[0,offset],[11,offset+7]]
        path(g,arrow,ink,9)
        path(g,arrow,color,5)
      }
    })
  }
  for(const x of cols){
    mark((x+.5)*44,0,0,'#83ffbc')
    mark((x+.5)*44,h*44,Math.PI,'#83ffbc')
  }
  for(const y of rows){
    mark(0,(y+.5)*44,-Math.PI/2,'#56eaff')
    mark(w*44,(y+.5)*44,Math.PI/2,'#56eaff')
  }
}
function grid(w,h,arena,style,blackout=false,canvas=document.createElement('canvas')){
  if(canvas.width!==w*44)canvas.width=w*44
  if(canvas.height!==h*44)canvas.height=h*44
  const g=canvas.getContext('2d')
  g.fillStyle='#081526'
  g.fillRect(0,0,canvas.width,canvas.height)
  if(style!=='off'){
    g.fillStyle=g.createPattern(floorTile(style==='contrast'),'repeat')
    g.fillRect(0,0,canvas.width,canvas.height)
    const light=g.createLinearGradient(0,0,canvas.width,canvas.height)
    light.addColorStop(0,'#00cbdb0f')
    light.addColorStop(.52,'#02071a24')
    light.addColorStop(1,'#706cfc12')
    g.fillStyle=light
    g.fillRect(0,0,canvas.width,canvas.height)
  }
  if(blackout){
    g.fillStyle='#010317da'
    g.fillRect(0,0,canvas.width,canvas.height)
  }
  if(arena){
    obstacles(g,w,arena.blocks,arena.options.arena==='serverroom')
    for(const c of arena.portals)local(g,(c%w+.5)*44,(Math.floor(c/w)+.5)*44,0,1,()=>{
      g.shadowColor=socketColor(arena,c)
      g.shadowBlur=8
      socket(g,g.shadowColor,arena.portals.indexOf(c)>>1)
    })
  }
  return canvas
}
function glowStrength(view,now,reduced){
  if(view.highlight==='pulse'&&!reduced)return .6+.4*Math.sin(now*Math.PI/800)
  return view.highlight==='glow'||view.highlight==='pulse'?1:0
}
function tagText(name){
  const chars=Array.from(name)
  return chars.length>12?chars.slice(0,11).join('')+'…':name
}
function nameTag(g,name,x,y,radius,slot,own,size=19){
  const half=Math.ceil(size/2)+4
  box(g,x-radius,y-half,radius*2,half*2,6,own?white:ink,own?ink:colors[slot],2)
  label(g,name,x,y,size,own?ink:white)
}
// Reserve complete cells for labels. The original size is the fallback
// in crowded corners, even when the arena normally uses larger type.
function placeName(g,s,occupied,{p,own,head:[x,y]}){
  const name=tagText(displayName(p))
  for(const size of s.w>=34?[23,19]:[19]){
    g.font='900 '+size+'px Arial'
    const radius=Math.ceil(g.measureText(name).width/2)+10
    const half=Math.ceil(size/2)+4,side=radius+33
    const offsets=p.dir%2?[[-side,0],[side,0],[0,-58],[0,58]]:[[0,-58],[0,58],[-side,0],[side,0]]
    for(const [dx,dy] of offsets){
      const tx=x+dx,ty=y+dy
      if(tx<radius+1||tx>g.canvas.width-radius-1||ty<half+1||ty>g.canvas.height-half-1)continue
      const cells=[]
      for(let row=Math.floor((ty-half)/44);row<=Math.floor((ty+half)/44);row++){
        for(let col=Math.floor((tx-radius)/44);col<=Math.floor((tx+radius)/44);col++)cells.push(row*s.w+col)
      }
      if(cells.some(c=>occupied.has(c)))continue
      for(const cell of cells)occupied.add(cell)
      nameTag(g,name,tx,ty,radius,p.slot,own,size)
      return
    }
  }
}
const pullMs=220
// Follow the interpolated plug. A tunnel jump must never pull a chip
// across the entire board, and a gate crossing uses the nearer copy.
export function magnetPose(s,from,target,head,t){
  const width=s.w*44,height=s.h*44
  const near=(d,size)=>s.options.wrap?d-size*Math.round(d/size):d
  let dx=near(target[0]-from[0],width),dy=near(target[1]-from[1],height)
  if(head){
    const x=near(head[0]-target[0],width),y=near(head[1]-target[1],height)
    if(Math.hypot(x,y)<=88){dx+=x;dy+=y}
  }
  const u=t*t,curve=.1*Math.sin(t*Math.PI)
  return {x:from[0]+u*dx-curve*dy,y:from[1]+u*dy+curve*dx,scale:1-.85*u*u}
}
function pull(g,s,e,head,at,t){
  const target=at(e.cell)
  for(const item of e.items){
    const from=at(item.cell)
    const {x,y,scale}=magnetPose(s,from,target,head,t)
    const sprite=pickupSprite(item.amount,false),r=44*scale
    const draw=(x,y)=>g.drawImage(sprite,x-r,y-r,2*r,2*r)
    draw(x,y)
    if(s.options.wrap){
      const w=s.w*44,h=s.h*44
      if(Math.abs(target[0]-from[0])>w/2)draw(x+(x<w/2?w:-w),y)
      if(Math.abs(target[1]-from[1])>h/2)draw(x,y+(y<h/2?h:-h))
    }
  }
}
function impact(g,e,x,y,age,reduced){
  const crash=e.kind==='self'||e.kind==='crash'
  const color=crash?'#ff697d':e.kind==='return'?'#65ffdb':e.power?powers[e.power][1]:e.amount===2?'#7ceaff':'#ffce65'
  const progress=1-(1-age)**2
  const radius=reduced?19:e.kind==='return'?50-27*progress:13+progress*(crash?41:20)
  g.save()
  g.globalAlpha=1-age
  g.beginPath()
  g.arc(x,y,radius,0,Math.PI*2)
  g.lineWidth=crash?5:3
  g.strokeStyle=color
  g.stroke()
  if(!reduced&&(crash||e.power||e.amount>1)){
    const count=crash?8:4
    g.beginPath()
    for(let i=0;i<count;i++){
      const a=(i+.5)*Math.PI*2/count,dx=Math.cos(a),dy=Math.sin(a)
      const end=radius+(crash?15:9)*(1-age)
      g.moveTo(x+dx*radius,y+dy*radius)
      g.lineTo(x+dx*end,y+dy*end)
    }
    g.stroke()
  }
  g.restore()
}
// A pickup caption stays anchored. Never chase a moving plug with text.
function pickupCaption(g,s,occupied,e,age){
  if(e.caption===undefined){
    const x=e.cell%s.w
    const neighbors=[e.cell-s.w,e.cell+s.w]
    if(x>0)neighbors.push(e.cell-1,e.cell-s.w-1,e.cell+s.w-1)
    if(x<s.w-1)neighbors.push(e.cell+1,e.cell-s.w+1,e.cell+s.w+1)
    e.caption=neighbors.find(c=>c>=0&&c<s.w*s.h&&!occupied.has(c))??-1
  }
  if(e.caption<0)return
  if(occupied.has(e.caption)){e.caption=-1;return}
  occupied.add(e.caption)
  const x=(e.caption%s.w+.5)*44,y=(Math.floor(e.caption/s.w)+.5)*44
  g.save()
  g.globalAlpha=Math.min(1,(1-age)*2)
  box(g,x-20,y-16,40,32,8,'#040c1cde')
  label(g,'+'+e.amount,x,y+1,e.amount===10?21:27,e.amount===2?'#a8eeff':'#ffe19a')
  g.restore()
}
const sampleGrids=new Map()
export function drawLook(canvas,player,view,now,reduced){
  if(!sampleGrids.has(view.gridStyle))sampleGrids.set(view.gridStyle,grid(11,4,null,view.gridStyle))
  const g=canvas.getContext('2d'),slot=player?.slot??0
  g.drawImage(sampleGrids.get(view.gridStyle),0,0)
  const pose=cablePose({body:[30,29,28,27,26,25,14,13,12],dir:0},null,11,1)
  line(g,pose.points,slot,true,pose,view,glowStrength(view,now,reduced))
  local(g,440,110,0,1.1,()=>chip(g))
  if(view.nameTags!=='off'&&player){
    const name=tagText(player.name)
    g.font='900 19px Arial'
    const radius=g.measureText(name).width/2+10
    nameTag(g,name,Math.min(374,canvas.width-radius-8),54,radius,slot,true)
  }
}
// Static close-ups with the same plugs, barriers and pickups as the game.
export function arenaPreview(key){
  const [w,h]=key==='maze'?[26,20]:key==='serverroom'?[16,11]:[12,8]
  const canvas=grid(w,h),g=canvas.getContext('2d')
  const point=([x,y])=>[(x+.5)*44,(y+.5)*44]
  const cable=(slot,...cells)=>line(g,cells.map(point),slot)
  const pickup=(x,y)=>local(g,...point([x,y]),0,1.15,()=>chip(g))
  if(key==='maze'){
    obstacles(g,w,mazeCells(w,h),false)
    cable(0,[6,6],[5,6],[4,6],[3,6],[2,6],[2,7],[2,8],[2,9],[2,10],[2,11])
    cable(1,[19,9],[20,9],[21,9],[22,9],[23,9],[23,8],[23,7],[23,6],[23,5])
    pickup(8,6)
  }else if(key==='serverroom'){
    obstacles(g,w,[3,4,11,12].flatMap(x=>[1,2,3,6,7,8].map(y=>y*w+x)),true)
    cable(0,[7,4],[6,4],[5,4],[4,4],[3,4],[2,4],[1,4],[1,3],[1,2])
    cable(1,[9,3],[9,2],[9,1],[9,0])
    pickup(8,5)
  }else if(key==='infinity'){
    const options={arena:key}
    const [y]=gates({w,h,options}).rows
    cable(0,[3,y],[2,y],[1,y],[0,y],[-1,y])
    cable(0,[w,y],[w-1,y],[w-2,y],[w-3,y],[w-4,y],[w-4,y+1],[w-4,y+2])
    cable(1,[5,4],[5,5],[5,6],[6,6],[7,6])
    pickup(5,y)
    drawGates(g,{w,h,options},true)
  }else{
    cable(0,[4,3],[3,3],[2,3],[2,2],[2,1],[1,1],[0,1])
    cable(1,[7,3],[7,2],[7,1],[8,1],[9,1],[10,1],[10,2],[10,3],[10,4])
    pickup(5,2)
    pickup(8,4)
  }
  // Downsample once so small cards retain the stripes on the barriers.
  const card=document.createElement('canvas')
  card.setAttribute('aria-hidden','true')
  card.width=240
  card.height=Math.round(card.width*h/w)
  const ctx=card.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(canvas,0,0,card.width,card.height)
  return card
}
// Follow the server cadence instead of restarting the animation at packet arrival.
// Retain the previous step briefly when the next packet arrives early.
export class Motion{
  set(s,now){
    const prev=this.current
    if(prev?.state.round===s.round&&prev.state.tick===s.tick){
      prev.state=s
      return
    }
    const old=prev?.state.round===s.round&&prev.state.tick+1===s.tick?prev.state:null
    const drift=old?now-prev.end:0
    const onTime=old&&Math.abs(drift)<s.interval*.3
    const start=onTime?prev.end:now
    const end=start+s.interval+(onTime?drift*.15:0)
    this.previous=onTime?prev:null
    this.current={state:s,old,start,end}
  }
  sample(now){
    const frame=this.previous&&now<this.current.start?this.previous:this.current
    const {state,old,start,end}=frame
    const t=old?Math.max(0,Math.min(1,(now-start)/(end-start))):1
    return {state,old,t}
  }
}
export class Renderer{
  constructor(canvas){
    this.view={}
    this.canvas=canvas
    this.g=canvas.getContext('2d')
    this.effects=[]
    this.motions=[]
  }
  set(s,id,reduced){
    const previous=this.state
    const now=performance.now()
    this.state=s
    for(const p of s.players){
      const m=this.motions[p.slot]??=new Motion()
      m.set({round:s.round,tick:p.steps,interval:p.interval,player:p},now)
    }
    this.dirty=true
    this.id=id
    this.reduced=reduced
    const blackout=s.active?.kind==='blackout'
    if(!this.base||previous?.round!==s.round||this.base.width!==s.w*44||this.base.height!==s.h*44||
        this.gridStyle!==this.view.gridStyle||this.blackout!==blackout){
      this.gridStyle=this.view.gridStyle
      this.blackout=blackout
      this.base=grid(s.w,s.h,s,this.gridStyle,blackout,this.base)
      if(this.canvas.width!==s.w*44)this.canvas.width=s.w*44
      if(this.canvas.height!==s.h*44)this.canvas.height=s.h*44
    }
    if(previous?.round!==s.round)this.effects=[]
    if(previous?.round!==s.round||previous.tick!==s.tick){
      // Score immediately on the server. Fly each sprite separately and
      // show a single total for simultaneous arrivals at the same plug.
      let pulls
      for(const e of s.events){
        if(e.cell==null)continue
        if(e.attractedTo==null||reduced){
          this.effects.push({...e,born:now})
          continue
        }
        pulls??=[]
        let group=pulls[e.slot]
        if(!group||group.cell!==e.attractedTo){
          group=pulls[e.slot]={kind:'eat',slot:e.slot,cell:e.attractedTo,items:[],amount:0,born:now+pullMs}
          this.effects.push(group)
        }
        group.items.push(e)
        group.amount+=e.amount
      }
    }
  }
  draw(now){
    if(!this.dirty)return
    const s=this.state,g=this.g,blackout=s.active?.kind==='blackout'
    const at=c=>[(c%s.w+.5)*44,(Math.floor(c/s.w)+.5)*44]
    g.drawImage(this.base,0,0)
    this.effects=this.effects.filter(e=>now-e.born<560)
    let heads
    for(const e of this.effects){
      if(e.items&&now<e.born){
        if(!this.reduced){heads??=[];continue}
        e.born=now
      }
      impact(g,e,...at(e.cell),Math.max(0,now-e.born)/560,this.reduced)
    }
    for(const c of s.food){
      const value=s.powerCells[c]??s.values[c]??1
      const [x,y]=at(c)
      g.drawImage(pickupSprite(value,this.reduced),x-44,y-44)
    }
    const occupied=new Set(s.players.flatMap(p=>p.body))
    const tags=[]
    const glow=glowStrength(this.view,now,this.reduced)
    let localHead,drawnStep
    for(const p of s.players){
      const own=this.id===p.id
      if(own&&p.crashCell!=null&&s.time-p.crashAt<1300)local(g,...at(p.crashCell),0,1,()=>{
        if(s.food.includes(p.crashCell)){
          // Keep the unclaimed collectible readable at a shared impact.
          for(let i=0;i<4;i++)local(g,0,0,i*Math.PI/2,1,()=>{
            path(g,[[-20,-9],[-20,-20],[-9,-20]],ink,7)
            path(g,[[-20,-9],[-20,-20],[-9,-20]],'#ff596d',4)
          })
        }else for(const a of [-1,1])path(g,[[-15,-15*a],[15,15*a]],'#ff596d',7)
      })
      if(p.spawn){
        g.setLineDash([6,5])
        for(const c of p.spawn.body){
          occupied.add(c)
          const [x,y]=at(c)
          box(g,x-18,y-18,36,36,6,'#ffffff14',own?white:colors[p.slot],3)
        }
        g.setLineDash([])
        label(g,['→','↓','←','↑'][p.spawn.dir],...at(p.spawn.body[0]),30,white)
      }
      if(!p.body.length)continue
      const {state,old,t}=this.motions[p.slot].sample(now)
      if(own&&t>0)drawnStep=state.tick
      const pose=cablePose(state.player,old?.player,s.w,t,s.portals)
      const {points}=pose
      if(heads)heads[p.slot]=points[0]
      g.save()
      if(p.ghost>s.time)g.globalAlpha=.58
      if(blackout&&!this.reduced){
        g.shadowBlur=15
        g.shadowColor=colors[p.slot]
        g.lineWidth=26;g.strokeStyle=colors[p.slot]
        g.beginPath()
        for(const run of pose.runs??[points])trace(g,run)
        g.stroke()
        g.shadowBlur=0
      }
      const head=line(g,points,p.slot,own,pose,p,glow,own)
      g.restore()
      // Only lift the player's plug, never the entire crossing cable.
      if(own)localHead=()=>{
        g.save()
        g.lineJoin=g.lineCap='round'
        head()
        if(this.turn)local(g,...points[0],this.turn.dir*Math.PI/2,1,()=>{
          const tip=[[21,0],[10,-8],[10,8],[21,0]]
          path(g,tip,ink,5)
          path(g,tip,this.turn.confirmed?'#24efd7':white,2,this.turn.confirmed?'#24efd7':ink)
        })
        g.restore()
      }
      local(g,...points[0],0,1,()=>{
        if(p.firewall||p.safe>s.time||p.ghost>s.time||p.magnet>s.time){
          g.strokeStyle=p.safe>s.time?'#62ffda':powers[p.firewall?'firewall':p.ghost>s.time?'ghost':'magnet'][1]
          if(!p.firewall)g.setLineDash([9,4])
          g.lineWidth=4
          g.beginPath();g.arc(0,0,26,0,Math.PI*2);g.stroke()
          g.setLineDash([])
        }
        if(p.rank===1&&s.players.every(q=>q===p||q.rank!==1)){
          const y=points[0][1]<42?30:-28
          path(g,[[-13,y+5],[-16,y-8],[-6,y-2],[0,y-12],[6,y-2],[16,y-8],[13,y+5],[-13,y+5]],ink,2,'#ffc540')
        }
      })
      if(this.view.nameTags==='all'||own&&this.view.nameTags!=='off'){
        const tag={p,own,head:points[0]}
        if(own)tags.unshift(tag)
        else tags.push(tag)
      }
    }
    if(heads)for(const e of this.effects){
      if(e.items&&now<e.born)pull(g,s,e,heads[e.slot],at,Math.max(0,1-(e.born-now)/pullMs))
    }
    localHead?.()
    if(s.portals.some(c=>occupied.has(c))){
      for(const c of s.portals)local(g,...at(c),0,1,()=>{
        for(let i=0;i<4;i++)local(g,0,0,i*Math.PI/2,1,()=>{
          const rim=[[-10,-19],[-19,-19],[-19,-10]]
          path(g,rim,ink,7)
          path(g,rim,socketColor(s,c),4)
        })
      })
    }
    if(s.options.wrap)drawGates(g,s)
    // Reserve room for the local name first. Leave pickups, plugs, gates
    // and other names readable even when players are tightly grouped.
    if(tags.length||this.effects.some(e=>e.amount)){
      for(const cell of [...s.food,...s.blocks,...s.portals])occupied.add(cell)
      if(s.options.wrap){
        const {cols,rows}=gates(s)
        for(const x of cols){occupied.add(x);occupied.add(x+s.w*(s.h-1))}
        for(const y of rows){occupied.add(y*s.w);occupied.add((y+1)*s.w-1)}
      }
      for(const tag of tags)placeName(g,s,occupied,tag)
      for(const e of this.effects)if(e.amount&&now>=e.born)pickupCaption(g,s,occupied,e,(now-e.born)/560)
    }
    this.dirty=s.players.some(p=>now<this.motions[p.slot].current.end)||this.effects.length>0
    return drawnStep
  }
}

// Original close-up drawn with the same plugs, weave and chips as the arena.
export function poster(canvas){
  const g=canvas.getContext('2d')
  g.fillStyle=ink
  g.fillRect(0,0,960,494)
  local(g,470,220,-.16,2.1,()=>{
    const base=grid(15,10)
    g.drawImage(base,-330,-220)
    line(g,[[-25,0],[-69,0],[-113,0],[-157,0],[-157,44],[-157,88],[-201,88],[-245,88],[-289,88]],0,true)
    line(g,[[45,0],[89,0],[133,0],[133,-44],[133,-88],[177,-88],[221,-88],[265,-88]],1)
    line(g,[[0,-76],[-44,-76],[-88,-76],[-132,-76],[-176,-76],[-220,-76],[-264,-76]],2)
    line(g,[[90,88],[134,88],[178,88],[222,88],[222,44],[266,44]],3)
    for(const [x,y] of [[10,0],[175,8],[-202,-31],[-76,49],[79,-55]])local(g,x,y,0,1,()=>chip(g))
  })
}
