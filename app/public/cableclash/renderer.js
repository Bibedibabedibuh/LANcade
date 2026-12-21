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
function plug(g,c,own){
  if(own)box(g,-23,-22,46,44,9,white,ink,2)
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
const bands=[]
function bandSprite(slot){
  if(!bands[slot]){
    const canvas=document.createElement('canvas')
    canvas.width=44
    canvas.height=34
    const g=canvas.getContext('2d')
    g.translate(22,17)
    weave(g)
    band(g,slot)
    bands[slot]=canvas
  }
  return bands[slot]
}
const mix=(a,b,t)=>a+(b-a)*t
const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const angleOf=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
function turn(a,b,t){
  return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
}

// Keep the bends on the grid. The plug, tip and markings travel along that path.
export function cablePose(p,previous,w,t){
  const at=c=>[(c%w+.5)*44,(Math.floor(c/w)+.5)*44]
  const route=p.body.map(at),last=route.length-1
  const old=previous?.body
  const moving=old?.length&&p.id===previous.id&&p.body[1]===old[0]
  const offset=moving?1-t:0
  // A drop removes three cells before the move. Growth holds the remaining tip.
  const slides=moving&&route.length===old.length-(previous.warn?3:0)
  const released=slides?old[last]:undefined
  if(slides)route.push(at(released))
  const points=route.slice(0,last+1)
  let headAngle=angleOf(route[1],route[0]),tailAngle=angleOf(route[last],route[last-1])
  if(offset>0){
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
    const u=i+offset-j+.5
    const a=between(route[j],route[j-1],(1-u)/2)
    const b=between(route[j],route[j+1],u/2)
    // Narrow the weave around bends. A new band emerges from the stationary tip.
    const bend=route[j-1][0]!==route[j+1][0]&&route[j-1][1]!==route[j+1][1]
    const width=bend?44-22*4*u*(1-u):44
    const opacity=!slides&&i===last-1?1-2*offset:1
    marks.push({point:between(a,b,u),angle:angleOf(a,b),width,opacity})
  }
  return {points,marks,headAngle,tailAngle,released}
}
function line(g,points,slot,own=false,pose){
  const c=colors[slot],last=points.length-1
  const angle=i=>Math.atan2(points[i][1]-points[i-1][1],points[i][0]-points[i-1][0])
  g.lineJoin=g.lineCap='round'
  g.beginPath()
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
  for(const [width,color] of [[own?42:34,ink],[own?38:29,own?white:ink],[32,ink],[27,c],[17,'#fff3']]){
    g.strokeStyle=color
    g.lineWidth=width
    g.stroke()
  }
  if(pose){
    const sprite=bandSprite(slot)
    for(const {point,angle,width,opacity} of pose.marks){
      local(g,...point,angle,1,()=>{
        g.globalAlpha=opacity
        g.drawImage(sprite,22-width/2,0,width,34,-width/2,-17,width,34)
      })
    }
  }else for(let i=1;i<last;i++){
    if(angle(i)!==angle(i+1))continue
    local(g,...points[i],angle(i),1,()=>{weave(g);band(g,slot)})
  }
  local(g,...points[last],pose?.tailAngle??angle(last)+Math.PI,1,()=>end(g,c))
  local(g,...points[0],pose?.headAngle??angle(1)+Math.PI,1,()=>plug(g,c,own))
}

function grid(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w*44
  canvas.height=h*44
  const g=canvas.getContext('2d')
  g.fillStyle='#0a1120'
  g.fillRect(0,0,canvas.width,canvas.height)
  for(let i=0;i<w*h;i++){
    const x=i%w*44,y=Math.floor(i/w)*44
    box(g,x+1,y+1,42,42,5,'#132134','#29394e',1.3)
    box(g,x+18,y+19,8,6,1,'#09111e','#26354a')
  }
  return canvas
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
    this.canvas=canvas
    this.g=canvas.getContext('2d')
    this.effects=[]
    this.motion=new Motion()
  }
  set(s,id,reduced){
    const previous=this.motion.current?.state
    const now=performance.now()
    this.motion.set(s,now)
    this.dirty=true
    this.id=id
    this.reduced=reduced
    if(!this.base||this.base.width!==s.w*44){
      this.base=grid(s.w,s.h)
      this.canvas.width=s.w*44
      this.canvas.height=s.h*44
    }
    if(previous?.round!==s.round)this.effects=[]
    if(previous?.round!==s.round||previous.tick!==s.tick||previous.nextScore!==s.nextScore){
      for(const e of s.events)if(e.cell!=null)this.effects.push({...e,born:now})
    }
  }
  draw(now){
    if(!this.dirty)return
    const {state:s,old,t}=this.motion.sample(now),g=this.g
    const at=c=>[(c%s.w+.5)*44,(Math.floor(c/s.w)+.5)*44]
    g.drawImage(this.base,0,0)
    for(const c of s.food)local(g,...at(c),0,1,()=>{
      if(!this.reduced){g.shadowBlur=10;g.shadowColor='#ffbf25'}
      chip(g)
    })
    const occupied=new Set(s.players.flatMap(p=>p.body))
    for(const {cell,owner} of s.scraps)if(!occupied.has(cell))local(g,...at(cell),0,1,()=>{
      g.setLineDash([12,5])
      box(g,-15,-15,30,30,5,ink,white,2)
      box(g,-10,-10,20,20,3,colors[owner])
      label(g,symbols[owner],0,0,18,ink)
    })
    let tag
    for(const p of s.players){
      const own=this.id===p.id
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
      const pose=cablePose(p,old?.players[p.slot],s.w,t)
      const {points,released}=pose
      if(released!=null&&!occupied.has(released)&&!s.food.includes(released)){
        const [x,y]=at(released)
        for(let i=0;i<4;i++)local(g,x,y,i*Math.PI/2,1,()=>path(g,[[-16,-8],[-16,-16],[-8,-16]],'#f7fbffb0',2.4))
      }
      line(g,points,p.slot,own,pose)
      if(p.warn){
        g.setLineDash([7,4])
        for(const c of p.body.slice(-3)){
          const [x,y]=at(c)
          box(g,x-19,y-19,38,38,5,'#ff942c66',white,3)
        }
        g.setLineDash([])
      }
      if(own){
        const [x,y]=points[0]
        // Keep the label out of a contested gap or a nearby player's face.
        const offsets=p.dir%2?[[-59,0],[59,0]]:[[0,-42],[0,42]]
        for(const [dx,dy] of offsets){
          const tx=x+dx,ty=y+dy
          if(tx<33||tx>this.canvas.width-33||ty<15||ty>this.canvas.height-15)continue
          let clear=true
          for(let row=Math.floor((ty-14)/44);row<=Math.floor((ty+14)/44);row++){
            for(let col=Math.floor((tx-32)/44);col<=Math.floor((tx+32)/44);col++){
              const c=row*s.w+col
              if(occupied.has(c)||s.food.includes(c)||s.scraps.some(a=>a.cell===c))clear=false
            }
          }
          if(!clear)continue
          tag=()=>{
            box(g,tx-32,ty-14,64,28,5,white,ink,2)
            label(g,'DU',tx,ty,21,ink)
          }
          break
        }
      }
    }
    tag?.()
    this.effects=this.effects.filter(e=>now-e.born<560)
    this.dirty=(!!this.motion.current.old&&now<this.motion.current.end)||this.effects.length>0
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
