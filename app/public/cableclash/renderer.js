import {gates,mazeCells,powers} from './arena.js'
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
function chip(g,scale=1){
  local(g,0,0,Math.PI/4,scale,()=>{
    box(g,-10,-10,20,20,2,'#ffb117',ink,5)
    box(g,-10,-10,20,20,2,metal(g,10),white,2)
  })
  path(g,[[-6,0],[6,0]],'#663004',3.3)
  path(g,[[0,-6],[0,6]],'#663004',3.3)
}
// Shapes and numerals match the legend in the room.
export function collectible(g,value){
  if(value===10){
    const star=Array.from({length:11},(_,i)=>{
      const r=i%2?14:21
      return [r*Math.sin(i*Math.PI/5),-r*Math.cos(i*Math.PI/5)]
    })
    path(g,star,white,2,'#ffb61f')
    label(g,'10',0,1,18,ink)
    return
  }
  if(powers[value]){
    const color=powers[value][1]
    box(g,-18,-18,36,36,11,ink,color,3)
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
    for(const y of [-17,11])box(g,-18,y,36,6,3,'#7df7ff',ink,2)
    box(g,-10,-11,20,22,6,'#072242')
    label(g,'2',0,1,21,white)
  }else{
    box(g,-12,-19,24,12,2,'#ffb427',ink,3)
    for(let x=-8;x<=8;x+=4)box(g,x,-18,2,7,0,white)
    box(g,-8,9,16,11,2,'#ffaf29',ink,3)
    box(g,-16,-11,32,26,5,'#ffba22',ink,3)
    box(g,-14,-9,28,22,4,metal(g,12),'#fff4a8',2)
    label(g,'3',0,3,23,ink)
  }
}
function plug(g,c,own,style){
  if(own)box(g,-23,-22,46,44,9,white,ink,2)
  if(style==='usb'){
    box(g,-21,-16,23,32,5,c,ink,3)
    box(g,1,-13,20,26,2,'#d9e7ff',ink,2)
    for(const y of [-8,3])box(g,9,y,6,5,1,ink)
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
    return
  }
  if(style==='fiber'){
    for(const y of [-9,9]){
      box(g,-2,y-5,23,10,3,'#e1faff',ink,2)
      box(g,-15,y-8,25,16,3,c,ink,3)
      box(g,12,y-4,5,8,1,'#00cbff')
      box(g,-9,y-4,12,8,1,ink)
    }
    box(g,-22,-12,9,24,3,c,ink,2)
    return
  }
  box(g,-22,-14,18,28,4,c,ink,3)
  for(let i=-19;i<=-11;i+=4)box(g,i,-13,2,26,1,'#0007')
  box(g,-13,-18,30,36,4,c,ink,3)
  box(g,1,-16,20,32,2,'#d7f0ff',ink,2)
  for(let i=-12;i<=12;i+=5)box(g,10,i,10,4,0,'#ffca44','#754213',1)
  box(g,-12,-15,22,30,3,ink)
  path(g,[[-7,-9],[3,0],[-7,9]],own?white:c,5)
  box(g,-13,-18,30,36,4,metal(g,18))
}
function end(g,c){
  path(g,[[-19,0],[11,-14],[20,-14],[20,14],[11,14],[-19,0]],ink,3,c)
  box(g,7,-13,5,26,1,white,ink,2)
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
    box(g,-22,-11,44,22,4,'#061328')
    for(const y of [-6,6])box(g,-22,y-1.5,44,3,1,c)
    // The local x-axis follows the cable from the plug towards the tail.
    path(g,[[6,-8],[-3,0],[6,8]],white,4)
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
    const near=u=>entry?a:[a[0]-dx*u,a[1]-dy*u]
    const far=u=>entry?between(entry,b,2*u-1):[b[0]+dx*(1-u),b[1]+dy*(1-u)]
    if(lo<=.5){
      if(i===0)add(near(lo))
      add(near(Math.min(.5,hi)))
    }
    if(hi>.5){
      if(lo<=.5)runs.push([])
      add(far(Math.max(lo,.5)))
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
function line(g,points,slot,own=false,pose,design={},glow=0){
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
  for(const [width,color] of [[own?42:34,ink],[own?38:29,own?white:ink],[32,ink],[27,c],[17,'#fff3']]){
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
  cap(points[last],pose?.tailAngle??angle(last)+Math.PI,()=>end(g,c))
  cap(points[0],pose?.headAngle??angle(1)+Math.PI,()=>{ 
    plug(g,c,own,design.plugStyle)
    if(own&&globalThis.lcPersonal?.plug){
      g.textAlign='center';g.fillStyle='white';g.font='bold 20px sans-serif'
      g.fillText(lcPersonal.plug===1?'★':'ϟ',0,7)
    }
  })
}

const socketColor=(arena,c)=>['#c386ff','#34deff','#ff77ac'][arena.portals.indexOf(c)>>1]
function socket(g,color){
  g.beginPath()
  g.arc(0,0,18,0,Math.PI*2)
  g.fillStyle='#10072a'
  g.fill()
  g.strokeStyle=color
  g.lineWidth=4
  g.stroke()
  for(let i=0;i<4;i++)local(g,0,0,i*Math.PI/2,1,()=>{
    path(g,[[6,-13],[0,-8],[-6,-13]],'#f6defe',3)
  })
  g.beginPath()
  g.arc(0,0,5,0,Math.PI*2)
  g.fillStyle=color
  g.fill()
}
function barrier(g){
  box(g,-20,-20,40,40,5,'#182230','#f28051',2)
  box(g,-17,-17,34,34,3,'#493538',ink,2)
  g.save()
  g.clip()
  for(let x=-32;x<30;x+=14)path(g,[[x,18],[x+21,-18]],'#ff9949',7)
  g.restore()
  box(g,-17,-17,34,34,3,metal(g,17))
  for(const x of [-14,14])for(const y of [-14,14])box(g,x-2,y-2,4,4,1,white,ink,1)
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
function grid(w,h,arena,style){
  const canvas=document.createElement('canvas')
  canvas.width=w*44
  canvas.height=h*44
  const g=canvas.getContext('2d')
  g.fillStyle='#0a1120'
  g.fillRect(0,0,canvas.width,canvas.height)
  for(let i=0;style!=='off'&&i<w*h;i++){
    const x=i%w*44,y=Math.floor(i/w)*44
    const contrast=style==='contrast'
    box(g,x+1,y+1,42,42,5,'#132134',contrast?'#6785a8':'#29394e',contrast?2.4:1.3)
    box(g,x+18,y+19,8,6,1,'#09111e','#26354a')
  }
  if(arena){
    for(const c of arena.blocks)local(g,(c%w+.5)*44,(Math.floor(c/w)+.5)*44,0,1,()=>barrier(g))
    for(const c of arena.portals)local(g,(c%w+.5)*44,(Math.floor(c/w)+.5)*44,0,1,()=>{
      g.shadowColor=socketColor(arena,c)
      g.shadowBlur=8
      socket(g,g.shadowColor)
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
function nameTag(g,name,x,y,radius,slot,own){
  box(g,x-radius,y-14,radius*2,28,6,own?white:ink,own?ink:colors[slot],2)
  label(g,name,x,y,19,own?ink:white)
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
  const wall=(x,y)=>local(g,...point([x,y]),0,1,()=>barrier(g))
  const pickup=(x,y)=>local(g,...point([x,y]),0,1.15,()=>chip(g))
  if(key==='maze'){
    for(const c of mazeCells(w,h))wall(c%w,Math.floor(c/w))
    cable(0,[6,6],[5,6],[4,6],[3,6],[2,6],[2,7],[2,8],[2,9],[2,10],[2,11])
    cable(1,[19,9],[20,9],[21,9],[22,9],[23,9],[23,8],[23,7],[23,6],[23,5])
    pickup(8,6)
  }else if(key==='serverroom'){
    for(const x of [3,4,11,12])for(const y of [1,2,3,6,7,8])wall(x,y)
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
    if(!this.base||previous?.round!==s.round||this.base.width!==s.w*44||this.gridStyle!==this.view.gridStyle){
      this.gridStyle=this.view.gridStyle
      this.base=grid(s.w,s.h,s,this.gridStyle)
      this.canvas.width=s.w*44
      this.canvas.height=s.h*44
    }
    if(previous?.round!==s.round)this.effects=[]
    if(previous?.round!==s.round||previous.tick!==s.tick){
      for(const e of s.events)if(e.cell!=null)this.effects.push({...e,born:now})
    }
  }
  draw(now){
    if(!this.dirty)return
    const s=this.state,g=this.g,blackout=s.active?.kind==='blackout'
    const at=c=>[(c%s.w+.5)*44,(Math.floor(c/s.w)+.5)*44]
    g.drawImage(this.base,0,0)
    if(blackout){
      g.fillStyle='#010317da'
      g.fillRect(0,0,this.canvas.width,this.canvas.height)
      for(const c of [...s.blocks,...s.portals]){
        const [x,y]=at(c)
        g.drawImage(this.base,x-22,y-22,44,44,x-22,y-22,44,44)
      }
    }
    for(const c of s.food)local(g,...at(c),0,1,()=>{
      const value=s.powerCells[c]??s.values[c]??1
      if(!this.reduced){g.shadowBlur=10;g.shadowColor=powers[value]?.[1]??(value===2?'#36cdff':'#ffbf25')}
      collectible(g,value)
    })
    const occupied=new Set(s.players.flatMap(p=>p.body))
    const tags=[]
    const glow=glowStrength(this.view,now,this.reduced)
    for(const p of s.players){
      const own=this.id===p.id
      if(own&&p.crashCell!=null&&s.time-p.crashAt<1300)local(g,...at(p.crashCell),0,1,()=>{
        for(const a of [-1,1])path(g,[[-15,-15*a],[15,15*a]],'#ff596d',7)
      })
      if(p.spawn){
        g.setLineDash([6,5])
        for(const c of p.spawn.body){
          const [x,y]=at(c)
          box(g,x-18,y-18,36,36,6,'#ffffff14',own?white:colors[p.slot],3)
        }
        g.setLineDash([])
        label(g,['→','↓','←','↑'][p.spawn.dir],...at(p.spawn.body[0]),30,white)
      }
      if(!p.body.length)continue
      const {state,old,t}=this.motions[p.slot].sample(now)
      const pose=cablePose(state.player,old?.player,s.w,t,s.portals)
      const {points,released}=pose
      if(released!=null&&!occupied.has(released)&&!s.food.includes(released)){
        const [x,y]=at(released)
        for(let i=0;i<4;i++)local(g,x,y,i*Math.PI/2,1,()=>path(g,[[-16,-8],[-16,-16],[-8,-16]],'#f7fbffb0',2.4))
      }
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
      line(g,points,p.slot,own,pose,p,glow)
      g.restore()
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
    if(tags.length){
      for(const cell of [...s.food,...s.blocks,...s.portals])occupied.add(cell)
      if(s.options.wrap){
        const {cols,rows}=gates(s)
        for(const x of cols){occupied.add(x);occupied.add(x+s.w*(s.h-1))}
        for(const y of rows){occupied.add(y*s.w);occupied.add((y+1)*s.w-1)}
      }
      for(const {p,own,head:[x,y]} of tags){
        const name=tagText(p.name)
        g.font='900 19px Arial'
        const radius=Math.ceil(g.measureText(name).width/2)+10
        const side=radius+33
        const offsets=p.dir%2?[[-side,0],[side,0],[0,-58],[0,58]]:[[0,-58],[0,58],[-side,0],[side,0]]
        for(const [dx,dy] of offsets){
          const tx=x+dx,ty=y+dy
          if(tx<radius+1||tx>this.canvas.width-radius-1||ty<15||ty>this.canvas.height-15)continue
          const cells=[]
          for(let row=Math.floor((ty-14)/44);row<=Math.floor((ty+14)/44);row++){
            for(let col=Math.floor((tx-radius)/44);col<=Math.floor((tx+radius)/44);col++)cells.push(row*s.w+col)
          }
          if(cells.some(c=>occupied.has(c)))continue
          for(const cell of cells)occupied.add(cell)
          nameTag(g,name,tx,ty,radius,p.slot,own)
          break
        }
      }
    }
    this.effects=this.effects.filter(e=>now-e.born<560)
    this.dirty=s.players.some(p=>now<this.motions[p.slot].current.end)||this.effects.length>0
    for(const e of this.effects){
      const age=Math.max(0,now-e.born)/560,[x,y]=at(e.cell)
      const crash=e.kind==='self'||e.kind==='crash'
      g.save()
      g.globalAlpha=1-age
      if(crash||e.kind==='gap'||e.kind==='eat'){
        g.beginPath()
        g.arc(x,y,this.reduced?19:13+age*(crash?48:20),0,Math.PI*2)
        g.lineWidth=crash?6:3
        g.strokeStyle=crash?'#ff7e84':'#ffdd75'
        g.stroke()
      }
      if(e.amount){
        g.shadowColor=ink;g.shadowBlur=4
        label(g,'+'+e.amount,x,Math.max(16,y-22-(this.reduced?0:age*34)),32,white)
      }
      g.restore()
    }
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
