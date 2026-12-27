import {effects} from './effects.js'
import {trace} from './rules.js'

const tau=Math.PI*2

// A small atlas is reused across impacts. Make the landing pattern once,
// then animate its expansion and the short airborne spray independently.
function pattern(seed,heavy){
  const tile=document.createElement('canvas')
  tile.width=tile.height=192
  const c=tile.getContext('2d')
  c.translate(96,96)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function spot(x,y,w,h,angle,ink){
    c.fillStyle=ink
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill()
  }
  for(let i=0;i<(heavy?135:32);i++){
    const a=i%4?random()*tau:random()-.5,r=12+random()**1.5*72
    const size=.7+random()**3*(heavy?5:3.5)
    spot(Math.cos(a)*r,Math.sin(a)*r,size*(1.3+r/85),size,a,i%4?'#6a0411ec':'#9f0816')
  }
  for(let i=0;i<24;i++){
    const a=random()*tau,r=random()*22
    spot(Math.cos(a)*r,Math.sin(a)*r,7+random()*13,5+random()*8,a,'#63020bee')
  }
  spot(0,0,20,16,.47,'#49010ac9')
  for(let i=0;i<5;i++)spot(11+random()*8,random()*14,1+random()*3,1,.65,'#ef747058')
  return tile
}

export function bloodEffects(){
  let mode=0
  const stains=[],tiles=new Map(),remains=effects()
  function reset(){stains.length=0;remains.reset()}
  function active(setting){
    level(setting)
    return !!(stains.length||remains.active())
  }
  function level(value){
    if(value!==mode){reset();mode=value}
  }
  function add(event,blocks,setting){
    level(setting)
    if(!mode||!['hit','out'].includes(event.type))return
    const {x,y,id,t}=event,dead=event.type==='out',heavy=mode===2
    const r=heavy?(dead?3.2:1.55):(dead?1.13:.56)
    if(dead&&heavy)remains.add([id,t,'remains',x,y,0,id*2.39],blocks,{gore:2})
    const key=(heavy?4:0)+id%4
    if(!tiles.has(key))tiles.set(key,pattern(key+173,heavy))
    // Use only server-visible impacts and the local solids at that tick.
    // No origin or shot direction is inferred from an unseen attacker.
    const clip=new Path2D()
    for(let i=0;i<48;i++){
      const a=i*tau/48,u=Math.cos(a),v=Math.sin(a)
      const length=trace(blocks,x,y,u,v,r)
      clip.lineTo(u*length,v*length)
    }
    clip.closePath()
    stains.push({x,y,t,clip,tile:tiles.get(key),r,angle:id*2.39,
      jets:heavy?(dead?30:12):(dead?6:3),life:heavy?(dead?1080:480):(dead?360:95)})
    if(stains.length>(heavy?48:24))stains.shift()
  }
  function draw(c,t,setting,left,top,w,h,state,blocks){
    level(setting)
    for(let i=stains.length-1;i>=0;i--){
      const m=stains[i],age=t-m.t
      if(age>=m.life){stains.splice(i,1);continue}
      const {x,y,r}=m
      if(age<0||x+r<left||x-r>left+w||y+r<top||y-r>top+h)continue
      c.save();c.translate(x,y);c.clip(m.clip);c.rotate(m.angle)
      const extent=r*Math.min(1,.17+age/19)
      c.globalAlpha=Math.min(1,(m.life-age)/48)*(mode===2?.86:.72)
      c.drawImage(m.tile,-extent,-extent,2*extent,2*extent)
      if(age<26){
        const u=age/26
        c.globalAlpha=1-u
        c.fillStyle='#be0916'
        c.beginPath()
        for(let j=0;j<m.jets;j++){
          const a=j*2.4,d=r*(.32+.59*(j*7%13)/13)*(2*u-u*u)
          const px=Math.cos(a)*d,py=Math.sin(a)*d-.24*r*Math.sin(u*Math.PI)
          c.moveTo(px,py)
          c.ellipse(px,py,(.05+.075*(1-u))*r,.021*r+.016,a,0,tau)
        }
        c.fill()
      }
      c.restore()
    }
    if(mode===2&&state&&remains.active())remains.draw(c,t,state,{gore:2},blocks,null,false)
  }
  return {add,draw,reset,active}
}
