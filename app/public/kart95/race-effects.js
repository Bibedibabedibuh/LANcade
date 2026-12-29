import {shotSample} from './ultra-items.js'
import {BRAKE,tyreSlip,booHidden,explosion} from './track-core.js'
import {teamColors,turboColors,driftThresholds} from './item-catalog.js'
import {screenPoint} from './scene3d.js'
import {hornTile} from './flat-sprites.js'

const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const shell=k=>[3,5,6,12,17].includes(k)
const airborne=p=>!!(p.air||p.rampZ||p.hopZ||p.water||p.rescue||p.rocket)
const visible=(p,focus)=>!p.dnf&&!p.eliminated&&(p===focus||!booHidden(p))
const pixel=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
function sparkle(c,x,y,r,color){
  pixel(c,x-r,y-r*.25,r*2,r*.5,color)
  pixel(c,x-r*.25,y-r,r*.5,r*2,color)
  pixel(c,x-r*.25,y-r*.25,r*.5,r*.5,'#fff')
}

// Store only short, local visual histories. Packet interpolation may draw the
// same simulation tick more than once or rewind on a new race.
export function raceEffects(){
  const karts=new Map(),shots=new Map(),marks=[],bursts=[]
  let last=-Infinity,round
  function update(state,focus,road,cam){
    const t=cam.tick
    if(round!==state.round||t<last-2||t-last>12){
      marks.length=bursts.length=0
      karts.clear();shots.clear();round=state.round;last=-Infinity
    }
    if(t-last<1)return
    last=t
    for(const p of state.players){
      if(!visible(p,focus)||p.finish!=null){karts.delete(p.n);continue}
      const old=karts.get(p.n),x=p.viewX??p.x,y=p.viewY??p.y
      const connected=old&&Math.hypot(x-old.x,y-old.y)<10
      const ground=!airborne(p)&&!p.crush
      const tile=road.surface(x,y)
      const skid=cam.deluxe&&ground&&p.v>5&&(tyreSlip(p)||p.spin||p.held&BRAKE)&&tile>=64&&tile<92
      const images=connected&&p.turbo?old.images:[]
      if(connected&&p.turbo&&ground&&(!images.length||t-images.at(-1).time>=3)){
        images.push({x:old.x,y:old.y,time:t})
      }
      while(images.length&&t-images[0].time>10)images.shift()
      const landed=ground&&old?.air&&!p.rescue
      const contact=p.kartHit===state.tick||p.impact>0&&!old?.impact
      const spring=landed||contact?t:old?.spring
      karts.set(p.n,{x,y,dir:p.dir,time:t,skid,air:!!(p.air||p.rampZ||p.hopZ),impact:p.impact,spring,images})
      if(!cam.ultra&&skid&&connected&&old.skid)marks.push({a:old,b:{x,y,dir:p.dir},time:t})
    }
    while(marks.length&&(t-marks[0].time>180||marks.length>540))marks.shift()
    const active=new Set()
    for(const o of state.objects){
      const extra=cam.ultra&&!state.reduced&&(o.kind===31||o.kind===9)
      if((!shell(o.kind)&&!extra)||o.serial==null||o.flight!=null)continue
      active.add(o.serial)
      const prev=shots.get(o.serial)
      const trail=prev?.trail||[]
      if(cam.ultra&&!state.reduced&&o.kind!==12){
        const sample=shotSample(o,prev,t)
        if(sample)trail.push(sample)
        while(trail.length&&t-trail[0].time>12)trail.shift()
      }
      if(o.kind===12){
        trail.push({x:o.x,y:o.y,time:t})
        while(trail.length&&t-trail[0].time>12)trail.shift()
      }
      shots.set(o.serial,{x:o.x,y:o.y,kind:o.kind,life:o.life,trail,bounced:o.bounced,dx:prev?o.x-prev.x:0,dy:prev?o.y-prev.y:0})
    }
    for(const [id,q] of shots)if(!active.has(id)){
      if(shell(q.kind)&&(q.life>1||q.kind===12))bursts.push({...q,time:t})
      shots.delete(id)
    }
    while(bursts.length&&t-bursts[0].time>24)bursts.shift()
  }
  function groundPass(c,cam,state,focus){
    const t=cam.tick
    c.save()
    c.strokeStyle='#171329'
    for(const {a,b,time} of marks){
      const da=(a.x-cam.x)*cam.cos+(a.y-cam.y)*cam.sin
      if(da<4||da>95)continue
      c.globalAlpha=.46*clamp((180-t+time)/120)
      for(const sign of [-.86,.86]){
        const project=p=>screenPoint(cam,p.x-sign*Math.sin(p.dir),p.y+sign*Math.cos(p.dir))
        const l=project(a),r=project(b)
        if(!l||!r||l.v>cam.h+24&&r.v>cam.h+24)continue
        c.lineWidth=Math.max(.6,l.scale*.21)
        c.beginPath();c.moveTo(l.u,l.v);c.lineTo(r.u,r.v);c.stroke()
      }
    }
    c.restore()
  }
  function particles(project,cam){
    for(const q of shots.values()){
      if(q.kind!==12&&(!cam.ultra||cam.light.reduced))continue
      for(const pos of q.trail){
        const age=cam.tick-pos.time
        if(q.kind===12){
          // Don't fill the transparent space between the spikes when the
          // shell pauses above its target. Only light the wake behind it.
          const spread=clamp(Math.hypot(pos.x-q.x,pos.y-q.y)/1.5)
          project({...pos,age,spread},'blueTrail')
        }else project({...pos,age},'ultraTrail')
      }
    }
    for(const q of bursts)project({...q,age:cam.tick-q.time},'shards')
  }
  return {update,groundPass,particles,karts}
}

export function paintParticle(c,kind,o){
  const age=Math.max(0,o.age)
  if(kind==='blueTrail'){
    const r=clamp(1-age/13)*(o.spread??1)
    if(!r)return
    c.globalAlpha=.72*r
    pixel(c,-.7*r,-4.15-.39*r,1.4*r,.78*r,'#1953ff')
    pixel(c,-.39*r,-4.15-.7*r,.78*r,1.4*r,'#1953ff')
    pixel(c,-.36*r,-4.15-.36*r,.72*r,.72*r,'#7effff')
    return
  }
  const color=o.kind===12?'#428aff':o.kind===3||o.kind===5?'#54ea64':'#ff4635'
  c.globalAlpha=clamp(1-age/24)
  for(let i=0;i<12;i++){
    const a=i*2.4,x=Math.cos(a)*age*.2,y=-.7-(i%4+3)*age*.044+age*age*.011+Math.sin(a)*age*.05
    if(y>.25)continue
    pixel(c,x-.16,y-.15,.32,.28,'#171328')
    pixel(c,x-.12,y-.12,.24,.21,i%3?color:'#fffad9')
  }
}
// A loose coin can pass between the follow camera and the driver.
// Bound its artwork in screen space while it flies past the lens.
export function flyingCoinScale(scale,height,remaining){
  if(!(remaining>0))return 1
  const limit=Math.min(1,height*.09/(1.6*scale))
  const t=clamp(remaining/6)
  return 1+(limit-1)*t*t*(3-2*t)
}
// Count projected coins, not the global inventory or drops behind the camera.
export function coinSparkles(list,tick,compact,reduced){
  if(reduced)return 0
  if(!compact)return 3
  let airborne=0
  for(const entry of list){
    if(entry.kind==='drop'&&entry.o.land>tick&&++airborne===4)return 1
  }
  return 3
}
export function sparkleCoin(c,tick,x,count=3){
  for(let i=0;i<count;i++){
    const a=tick*.105+x+i*tau/3,r=.13+.1*Math.sin(tick*.33+i*7)
    sparkle(c,Math.cos(a)*.89,Math.sin(a)*.82,r,'#ffe049')
  }
}
export function smoke(c,o,cam){
  const t=clamp(1-o.life/24)
  const drift=cam?.wind?(cam.wind.y*cam.cos-cam.wind.x*cam.sin)*t*t*2.5:0
  for(let j=0;j<12;j++){
    const a=j*2.4,x=drift+Math.cos(a)*o.radius*(.22+.55*t),y=-o.radius*(.25+t*.5+.35*Math.sin(a))
    const r=o.radius*(.08+.14*t)
    c.globalAlpha=.8*Math.sin(t*Math.PI)
    for(let i=-2;i<=2;i++){
      const w=r*(3-Math.abs(i)*.56)/3
      pixel(c,x-w,y+i*r*.38,2*w,.39*r,i<0?'#aaa0ae':'#504963')
    }
    sparkle(c,x*1.25,y*1.24,.35,'#ffc038')
  }
  c.globalAlpha=1
}
// Retain the local wave and the nearest two visible horns in a crowded field.
export function fullHorns(players,focus){
  const active=players.filter(p=>p.horn&&visible(p,focus)&&!p.rescue&&!p.water)
  if(active.length<=3)return null
  const distance=p=>p===focus?-1:(p.x-focus.x)**2+(p.y-focus.y)**2
  return new Set(active.sort((a,b)=>distance(a)-distance(b)).slice(0,3))
}

export function hornSprites(players,focus,anchor){
  const full=fullHorns(players,focus),sprites=[]
  for(const p of players){
    if(!p.horn||!visible(p,focus)||p.rescue||p.water)continue
    const centre=p===focus&&anchor?anchor:p
    hornTile(sprites,centre.viewX??centre.x,centre.viewY??centre.y,p.horn,!full||full.has(p))
  }
  return sprites
}

export function kartFloor(c,p,t,rain,water){
  if(p.team&&teamColors[p.team]){
    const color=teamColors[p.team]
    for(const side of [-1,1]){
      pixel(c,side*1.55-.24,-.08,.48,.21,'#10132e')
      pixel(c,side*1.55-.2,-.13,.4,.18,color)
      pixel(c,side*1.33-.3,.10,.6,.14,color)
    }
    pixel(c,-1.16,.19,2.32,.11,color)
  }
  if((rain||water)&&p.v>5&&!airborne(p)){
    const power=clamp(p.v/25)*(water?1:rain*.55)
    for(const side of [-1,1])for(let i=0;i<14*power;i++){
      const age=((t+i*7+side+16)%16)/16
      const x=side*(.8+age*(.85+i%3*.42)),y=age*.48-Math.sin(Math.PI*age)*power*(.65+i%4*.31)
      pixel(c,x,y,.18,.09,i%2?'#e1ffffcd':'#88d0ffba')
    }
  }
}
export function kartAura(c,p,t){
  if(p.star){
    for(let i=0;i<8;i++){
      const a=i*tau/8+t*.095
      sparkle(c,1.72*Math.cos(a),-1.42+1.6*Math.sin(a),.2+.11*Math.sin(t*.3+i),'#ffe534')
    }
  }
  const age=t-p.zappedAt
  if(age>=0&&age<32){
    const frame=Math.floor(age/3)
    for(const side of [-1,1]){
      let x=0
      for(let j=0;j<28;j++){
        const next=side*(Math.sin(j*24+frame*41)*.38+.055*j)
        const y=-8.4+j*.30
        pixel(c,Math.min(x,next)-.09,y,Math.abs(x-next)+.19,.39,'#4e69ff')
        pixel(c,Math.min(x,next),y+.08,Math.abs(x-next)+.1,.2,j%2?'#fff':'#fff65c')
        x=next
      }
    }
  }
}
export function driftProgress(c,p,t){
  const level=p.spark||0
  if(!p.drift||level===3||p.driftTurbo===false)return
  const thresholds=driftThresholds
  const progress=clamp(((p.charge||0)-thresholds[level])/(thresholds[level+1]-thresholds[level]))
  if(progress<.38)return
  const count=Math.floor(2+progress*6)
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const age=(Math.floor(t*(1+progress))+i*7)%13
    const x=side*(14+age),y=1-Math.round(Math.sin(age*.24)*progress*(3+i%5))
    pixel(c,x,y,age<5?2:1,2,turboColors[level+1])
    if(progress>.82&&i%3===0)pixel(c,x,y-1,1,1,'#fff')
  }
}
export function protectionAlpha(p,t,reduced){
  const left=p.itemGuard||p.shield
  if(!left||!p.itemGuard&&p.shield===p.rescueShield)return 1
  if(reduced)return .77
  const speed=left<12?2:left<24?3:6
  return Math.floor(t/speed)%2?(p.itemGuard?.48:.64):1
}
export function suspension(p,history,t,tile){
  if(!history||airborne(p)||p.crush||p.spin||p.v<1)return 0
  const age=t-history.spring
  const rebound=age>=0&&age<22?Math.sin(age*.42)*Math.exp(-age*.16)*.22:0
  const rough=tile>=80||tile===18||tile===28
  return rebound+(rough?.09:.022)*Math.sin(p.x*1.1+p.y*.85)*clamp(p.v/20)
}

export function pointLights(state,focus,cam){
  const lights=[]
  function add(p,radius,kind){
    if(Math.hypot(p.x-cam.x,p.y-cam.y)<110&&lights.length<32)lights.push(p.x,p.y,radius,kind)
  }
  for(const o of state.objects){
    if(o.kind===explosion)add(o,o.radius*(.55+o.life/25),1)
    if(o.kind===12)add(o,6,2)
    if(cam.ultra&&(o.kind===9||o.kind===31))add(o,4,1)
  }
  for(const p of state.players)if(visible(p,focus)){
    if(p.star)add(p,7+Math.sin(cam.tick*.25),0)
    if(cam.tick-p.zappedAt<22)add(p,8,2)
  }
  return lights
}
