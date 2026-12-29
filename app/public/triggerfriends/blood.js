import {effects} from './effects.js'
import {trace} from './rules.js'

const tau=Math.PI*2

// Synthesize eight reusable decals, never a per-frame noise pass. The
// multi-scale mask breaks up the edge and leaves pores for the ground to show.
function pattern(seed,heavy){
  const tile=document.createElement('canvas')
  tile.width=tile.height=192
  const c=tile.getContext('2d')
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const grain=Float32Array.from({length:64*64},()=>random()-.5)
  function noise(x,y,scale){
    const u=x/scale,v=y/scale,i=u|0,j=v|0,fx=u-i,fy=v-j
    const a=grain[i+j*64]*(1-fx)+grain[i+1+j*64]*fx
    const b=grain[i+(j+1)*64]*(1-fx)+grain[i+1+(j+1)*64]*fx
    return a*(1-fy)+b*fy
  }
  const pixels=c.createImageData(192,192),data=pixels.data
  for(let y=0;y<192;y++)for(let x=0;x<192;x++){
    const u=(x-96),v=(y-96)+.25*u
    const r=Math.hypot(u,v*1.52)
    if(r>56)continue
    const coarse=noise(x,y,15),fine=noise(x,y,5),grit=random()
    const depth=1-r/(heavy?31:26)+coarse*1.42+fine*.9+(grit-.5)*.49
    if(depth<=0)continue
    const shine=coarse>.18&&fine<-.1&&grit>.63?46:0
    const i=4*(x+y*192)
    data[i]=55+Math.max(0,1-depth)*52+fine*54+grit*27+shine
    data[i+1]=3+grit*5+shine*.62
    data[i+2]=9+grit*7+shine*.51
    data[i+3]=Math.min(243,depth*520)*(grit<.06?.46:1)
  }
  c.putImageData(pixels,0,0)
  c.translate(96,96)
  // Fine, broken radial streaks and satellite drops, clustered along
  // a few jets. Randomness is fixed per tile, even across camera moves.
  for(let i=0;i<(heavy?19:11);i++){
    const a=i%3?random()*tau:random()*.84-.42
    const length=32+random()*54
    c.save();c.rotate(a)
    c.fillStyle=i%2?'#55000cc4':'#890813b3'
    c.beginPath();c.moveTo(12,random()*7-5);c.lineTo(length*.86,random()*4-2)
    c.lineTo(15,random()*5+1);c.fill()
    for(let n=0;n<(heavy?23:14);n++){
      const d=19+random()*(length-9),size=.45+random()**4*2.15
      c.fillStyle=n%3?'#5c010ae0':'#9b0a15ca'
      c.beginPath();c.ellipse(d,(random()-.5)*d*.4,size*(1+random()*1.35),size,random()*.45-.23,0,tau);c.fill()
    }
    c.restore()
  }
  return tile
}

// Bake landed drops into small world-space tiles. Long rounds only allocate
// tiles that actually get hit, and never replay the entire hit history.
const span=12,px=48
function floorStains(){
  const tiles=new Map()
  function stamp(m,paint){
    const {x,y,r}=m
    for(let i=Math.floor((x-r)/span);i<=Math.floor((x+r)/span);i++){
      for(let j=Math.floor((y-r)/span);j<=Math.floor((y+r)/span);j++){
        const key=i+','+j
        let c=tiles.get(key)
        if(!c){
          const tile=document.createElement('canvas')
          tile.width=tile.height=span*px
          c=tile.getContext('2d')
          tiles.set(key,c)
        }
        c.save()
        c.setTransform(px,0,0,px,(x-i*span)*px,(y-j*span)*px)
        c.clip(m.clip)
        paint(c)
        c.restore()
      }
    }
  }
  function draw(c,left,top,w,h){
    for(let i=Math.floor(left/span);i<=Math.floor((left+w)/span);i++){
      for(let j=Math.floor(top/span);j<=Math.floor((top+h)/span);j++){
        const tile=tiles.get(i+','+j)
        if(tile)c.drawImage(tile.canvas,i*span,j*span,span,span)
      }
    }
  }
  return {stamp,draw,clear:()=>tiles.clear(),active:()=>tiles.size>0}
}

export function bloodEffects(){
  let mode=0
  const bursts=[],patterns=new Map(),floor=floorStains(),remains=effects()
  function reset(){bursts.length=0;floor.clear();remains.reset()}
  function active(setting){
    level(setting)
    return !!(bursts.length||floor.active()||remains.active())
  }
  function level(value){
    if(value!==mode){reset();mode=value}
  }
  function add(event,blocks,setting){
    level(setting)
    if(!mode||!['hit','out'].includes(event.type))return
    const {x,y,id,t}=event,dead=event.type==='out',heavy=mode===2
    // Pellets can all hit the same body in a tick. Layering eight decals
    // there would fill the pores and hide the texture. Prefer the fatal hit.
    const existing=bursts.findIndex(m=>m.t===t&&m.x===x&&m.y===y)
    if(existing!==-1){
      if(!dead||bursts[existing].dead)return
      bursts.splice(existing,1)
    }
    const r=heavy?(dead?3.2:1.75):(dead?1.55:1.12)
    if(dead&&heavy)remains.add([id,t,'remains',x,y,0,id*2.39],blocks,{gore:2})
    const key=(heavy?4:0)+id%4
    if(!patterns.has(key))patterns.set(key,pattern(key+173,heavy))
    // Use only server-visible impacts and the local solids at that tick.
    // No origin or shot direction is inferred from an unseen attacker.
    const clip=new Path2D()
    for(let i=0;i<48;i++){
      const a=i*tau/48,u=Math.cos(a),v=Math.sin(a)
      const length=trace(blocks,x,y,u,v,r)
      clip.lineTo(u*length,v*length)
    }
    clip.closePath()
    const angle=id*2.39,drops=[],count=heavy?(dead?39:28):(dead?21:15)
    let seed=id
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<count;i++){
      const a=angle+(i%3?random()*tau:random()-.5),dx=Math.cos(a),dy=Math.sin(a)
      const size=.013+.041*random()**1.85
      const range=r*(.22+.73*random())
      const d=Math.max(0,trace(blocks,x,y,dx,dy,range)-size)
      const duration=17+random()*12
      drops.push({dx:d*dx,dy:d*dy,size,duration,a,height:1.55+random()*.31,landed:false})
    }
    bursts.push({x,y,t,dead,clip,tile:patterns.get(key),r,angle,drops})
  }

  // Height is measured above the floor. Use the same flight and landing
  // coordinates in both renderers, including when a frame is skipped.
  function airborne(t,emit){
    if(globalThis.LANcadeMotion?.matches)return
    for(const m of bursts){
      const age=t-m.t
      if(age<0)continue
      for(const drop of m.drops){
        const {duration,dx,dy,size}=drop
        const u=age/duration
        if(u>=1)continue
        const travel=.19+.81*u
        const arc=12*(duration/60)**2,height=(1-u)*(drop.height+u*arc)
        const pitch=Math.atan2(arc*(1-2*u)-drop.height,.81*Math.hypot(dx,dy))
        emit(m.x+dx*travel,m.y+dy*travel,height,size,drop.a,pitch)
      }
    }
  }
  function spray2d(c,t){
    c.save()
    airborne(t,(x,y,z,size,a)=>{
      c.fillStyle=size>.032?'#8f0413':'#bc0c19'
      c.beginPath();c.ellipse(x,y-z*.32,size*2.6,size*.76,a,0,tau);c.fill()
    })
    c.restore()
  }

  function draw(c,t,setting,left,top,w,h,state,blocks){
    level(setting)
    for(let i=bursts.length-1;i>=0;i--){
      const m=bursts[i],age=t-m.t
      if(age<0)continue
      const elapsed=globalThis.LANcadeMotion?.matches?Infinity:age
      if(!m.drops.some(d=>!d.landed&&elapsed>=d.duration))continue
      floor.stamp(m,ink=>{
        if(!m.pooled){
          ink.save();ink.rotate(m.angle)
          ink.globalAlpha=mode===2?.94:.85
          ink.drawImage(m.tile,-m.r,-m.r,2*m.r,2*m.r)
          ink.restore()
        }
        for(const d of m.drops)if(!d.landed&&elapsed>=d.duration){
          ink.save();ink.translate(d.dx,d.dy);ink.rotate(d.a)
          const r=d.size
          ink.fillStyle='#60000cd9'
          ink.beginPath();ink.moveTo(-r*4,0);ink.lineTo(0,-r)
          ink.arc(0,0,r,-tau/4,tau/4);ink.fill()
          ink.fillStyle='#bd1b24a3'
          ink.fillRect(-r*.45,-r*.68,r*.84,r*.38)
          ink.restore()
        }
      })
      m.pooled=true
      for(const d of m.drops)if(elapsed>=d.duration)d.landed=true
      if(m.drops.every(d=>d.landed))bursts.splice(i,1)
    }
    floor.draw(c,left,top,w,h)
    if(mode===2&&state&&remains.active())remains.draw(c,t,state,{gore:2},blocks,null,false)
  }
  return {add,draw,airborne,spray2d,reset,active}
}
