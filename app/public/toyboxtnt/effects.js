import {FIRE,RATE} from './rules.js'

const sheet=new Image()
sheet.src='./fx.webp'
export const fxReady=sheet.decode()
// Individual bounds leave room for the sparks and irregular splashes.
const frames={
  puff:[7,10,301,292],flare:[315,9,310,296],flash:[639,19,293,275],smoke:[945,19,293,270],
  plank:[9,334,298,277],chip:[351,355,249,228],spark:[651,329,265,272],scorch:[950,322,290,278],
  pool:[8,655,292,264],spray:[319,633,303,298],drop:[694,645,176,272],drip:[943,656,300,254],
  eye:[29,966,251,260],bone:[298,966,325,263],coil:[632,958,305,272],heart:[955,937,281,315]
}
export function prop(c,id,x,y,size,angle=0,source=sheet){
  const frame=frames[id],scale=size/Math.max(frame[2],frame[3])
  const w=frame[2]*scale,h=frame[3]*scale
  if(angle){
    c.save();c.translate(x,y);c.rotate(angle)
    c.drawImage(source,...frame,-w/2,-h/2,w,h)
    c.restore()
  }else c.drawImage(source,...frame,x-w/2,y-h/2,w,h)
}

// One cached falloff for both the hot core and the light spilling onto the wood.
const light=document.createElement('canvas')
light.width=light.height=160
const lamp=light.getContext('2d')
const glow=lamp.createRadialGradient(80,80,0,80,80,80)
glow.addColorStop(0,'#fff0ad')
glow.addColorStop(.1,'#ffb634c9')
glow.addColorStop(.24,'#ff85107a')
glow.addColorStop(.44,'#ff58033c')
glow.addColorStop(.72,'#ff450012')
glow.addColorStop(1,'#ff400000')
lamp.fillStyle=glow
lamp.fillRect(0,0,160,160)

// A chain can contain all three styles. Keep the two tinted atlases warm.
const fireStyles=[{sheet,light}]
function fireArt(style){
  if(style!==1&&style!==2)return fireStyles[0]
  if(fireStyles[style])return fireStyles[style]
  function tint(image,w,h){
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d')
    ctx.filter=style===1?'hue-rotate(170deg)':'hue-rotate(260deg)'
    ctx.drawImage(image,0,0,w,h,0,0,w,h)
    return canvas
  }
  return fireStyles[style]={sheet:tint(sheet,940,616),light:tint(light,160,160)}
}

export function illuminate(c,s,t,full){
  // Overlapping blasts share a light source per cell, even in a long chain.
  let lights
  function add(k,power,lamp){
    if((lights.get(k)?.power??0)<power)lights.set(k,{power,lamp})
  }
  for(const e of s.events){
    if(e.kind!=='blast')continue
    const age=(t-e.t)/FIRE
    if(age>=1.55)continue
    lights??=new Map()
    const intensity=full?Math.min(1,(1.55-age)/.72)*(1-.32*age):.32*Math.max(0,1-age)
    const lamp=fireArt(s.players[e.owner]?.blastStyle).light
    add(e.k,intensity,lamp)
    for(const path of e.paths)for(let i=1;i<path.length;i++){
      const k=path[i]
      add(k,intensity*.67,lamp)
    }
  }
  if(!lights)return
  c.save()
  c.globalCompositeOperation='lighter'
  for(const [k,{power,lamp}] of lights){
    const x=k%s.w+.5,y=Math.floor(k/s.w)+.5
    c.globalAlpha=power*.72
    c.drawImage(lamp,x-1.72,y-1.72,3.44,3.44)
  }
  c.restore()
}

// Place overlapping fireballs on each actual ray segment, including bends.
// Only pale smoke and a fading char mark remain once the fire stops hurting.
export function blast(c,e,s,age,full){
  const x=e.k%s.w+.5,y=Math.floor(e.k/s.w)+.5
  const t=age*RATE/FIRE
  if(t>=1){
    if(!full||age>=.5)return
    c.save()
    c.globalAlpha=.54*(.5-age)/.2
    prop(c,'scorch',x,y,1.22,e.k)
    prop(c,'smoke',x,y-(age-.3)*2,.65+age)
    c.restore()
    return
  }
  const swell=full?Math.sin(Math.PI*t):.6
  const art=fireArt(s.players[e.owner]?.blastStyle).sheet
  for(const path of e.paths){
    let prevX=x,prevY=y
    for(let i=1;i<path.length;i++){
      const k=path[i],px=k%s.w+.5,py=Math.floor(k/s.w)+.5
      const angle=(k%7)*.7+(full?t*.42:0)
      prop(c,'puff',(prevX+px)/2,(prevY+py)/2,.72+.18*swell,-angle,art)
      prop(c,i===path.length-1?'flare':'puff',px,py,.98+.16*swell,angle,art)
      if(full)prop(c,'spark',px,py,.32+.24*swell,-angle,art)
      prevX=px;prevY=py
    }
  }
  prop(c,'flare',x,y,1.17+.28*swell,full?t*.55:0,art)
  prop(c,'flash',x,y,.83+.17*swell,full?-t*.44:0,art)
  if(full)for(let i=0;i<8;i++){
    const a=2.4*i+e.k,r=.35+t*(.4+i%3*.29)
    prop(c,'spark',x+Math.cos(a)*r,y+Math.sin(a)*r,.22*(1-t)+.05,a,art)
  }
}
export function crack(c,e,s,age){
  const t=age/.45,x=e.k%s.w+.5,y=Math.floor(e.k/s.w)+.5
  c.save()
  c.globalAlpha=Math.min(1,(1-t)*3)
  for(let i=0;i<8;i++){
    const a=2.4*i+e.k,r=(.17+t*(2-t))*(.5+(i%4)*.23)
    prop(c,i%3?'plank':'chip',x+Math.sin(a)*r,y+Math.cos(a)*r-.38*Math.sin(t*Math.PI),
      .19+.08*(i%3),a+t*(i+4))
  }
  c.restore()
}
