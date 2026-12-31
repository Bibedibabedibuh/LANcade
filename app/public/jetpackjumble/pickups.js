// Sprite atlas shared by the course, the collection feedback and the HUD.
const atlas=new Image()
atlas.src=new URL('./pickups.png',import.meta.url).href
const frames={
  face:[46,42,237,244],turn:[384,41,199,247],side:[722,39,134,250],edge:[1060,39,73,248],
  bag:[35,337,257,270],shield:[351,337,247,272],magnet:[663,355,244,247],super:[975,330,240,280],
  ghost:[14,678,278,211],portal:[337,655,267,253],drive:[638,698,284,170],homing:[954,668,286,226],
  capsule:[27,957,272,275],diamond:[331,950,284,282],gate:[663,942,239,298],roller:[965,965,263,257]
}
const gold='#ffd02e',mint='#71ffdc',white='#fffef1',ink='#080f2b'
const colors={bag:gold,shield:'#52cbff',magnet:'#ff8076',car:mint,super:mint,
  ghost:'#c9baff',portal:'#d278ff',drive:gold,homing:'#ff705b'}
const sizes={bag:21,shield:23,magnet:23,super:19,ghost:24,portal:22,drive:24,homing:23}
const tau=2*Math.PI
const turns=['face','turn','side','edge','side','turn']

// Native views supply the ridged edge and foreshortened star. Hold the
// front a little longer, then ease through the narrowest part of the turn.
export function token(c,x,y,size,clock=6){
  const u=((clock%42)+42)%42
  const i=u<12?0:1+Math.floor((u-12)/6)
  const [a,b,w,h]=frames[turns[i]]
  const angle=(u-6)*Math.PI/42
  const width=size*Math.hypot(Math.cos(angle),.29*Math.sin(angle))
  c.save()
  c.translate(x,y)
  if(i>3)c.scale(-1,1)
  if(atlas.naturalWidth){
    c.imageSmoothingEnabled=true
    c.drawImage(atlas,a,b,w,h,-width/2,-size/2,width,size)
  }else{
    c.fillStyle=gold;c.beginPath();c.arc(0,0,size*.48,0,tau);c.fill()
  }
  c.restore()
}

// Cache the larger icons at display resolution to keep rotating artwork
// crisp and avoid repeatedly sampling a full atlas on handheld devices.
const cache=new Map()
export function part(c,key,x,y,width,angle=0,height){
  if(!atlas.naturalWidth)return
  let tile=cache.get(key)
  if(!tile){
    const [a,b,w,h]=frames[key]
    tile=document.createElement('canvas')
    tile.width=144;tile.height=Math.round(144*h/w)
    const ctx=tile.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(atlas,a,b,w,h,0,0,tile.width,tile.height)
    cache.set(key,tile)
  }
  height??=width*tile.height/tile.width
  c.save()
  c.translate(x,y);c.rotate(angle)
  c.imageSmoothingEnabled=true
  c.drawImage(tile,-width/2,-height/2,width,height)
  c.restore()
}
export function currency(c,fx,x,y,clock,rush=false){
  fx.glow(x,y,10,'#ed980d')
  if(rush)token(c,x+3.3,y-3,10)
  token(c,x,y,13,clock??6)
  const light=1-Math.abs(clock%42-6)/5
  if(light>0)fx.spark(x-3.8,y-4,2.4*light,white)
}

function emblem(c,fx,key,t){
  const w=sizes[key],wave=Math.sin(t*.12)
  if(!atlas.naturalWidth){
    c.fillStyle=white;c.textAlign='center';c.textBaseline='middle'
    c.font='bold 14px sans-serif';c.fillText(key[0].toUpperCase(),0,0)
    return
  }
  switch(key){
    case 'shield':
      part(c,key,0,0,w)
      fx.glow(0,-1,5+wave*2,'#b3fcff')
      fx.spark(0,-1,3+wave*1.6,white)
      break
    case 'magnet':
    case 'super':{
      const strong=key==='super',a=wave*.1
      c.save();c.rotate(a)
      part(c,key,0,0,w)
      // The pole tips alternate. A second field runs between the coils.
      for(let j=0;j<(strong?2:1);j++){
        const f=(t/32+j*.5)%1
        c.save();c.globalAlpha*=1-f
        fx.arc(3,-4,6+f*6,1.3,strong?mint:white,3.55,6.53)
        c.restore()
      }
      fx.spark(wave>0?-1:9,wave>0?-9:-5,1.2+Math.abs(wave)*1.6,strong?gold:white)
      c.restore()
      break
    }
    case 'bag':
      part(c,key,0,-1,w,wave*.07)
      fx.spark(-4+wave*5,-7,1.8+wave,white)
      break
    case 'portal':
      part(c,key,0,0,w,-t*.052)
      fx.glow(0,0,4+wave*2,'#76faff')
      break
    case 'drive':
      for(let j=-1;j<=1;j++){
        const dx=(t*.45+j*2)%6
        fx.line(-10-dx,j*3,-7-dx,j*3,1,gold)
      }
      part(c,key,1+wave*1.2,0,w)
      break
    case 'ghost':
      c.save();c.globalAlpha*=.25
      part(c,key,-3+wave,1,w)
      c.restore()
      part(c,key,0,-wave*1.1,w,wave*.08)
      break
    case 'homing':
      fx.glow(-8,7,5+Math.sin(t*.57)*2,'#46dfff')
      part(c,key,wave,-wave,w)
      fx.spark(6+wave,-5-wave,1.6+Math.sin(t*.27),gold)
      break
  }
}

// The metal rim stays centred on the pickup. Only the contents float.
export function capsule(c,fx,x,y,key,power,time,reduced,vehicle){
  const t=reduced?0:Math.max(0,time),col=colors[key]
  c.save();c.translate(x,y)
  fx.glow(0,0,26,col)
  c.save()
  if(power)c.rotate(Math.PI/4)
  c.beginPath()
  if(power)c.rect(-15,-15,30,30)
  else c.arc(0,0,18,0,tau)
  c.fillStyle=ink;c.fill()
  c.lineWidth=2;c.strokeStyle=col;c.stroke()
  c.restore()
  fx.glow(0,0,17,col)
  if(power){
    part(c,'diamond',0,0,46)
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2)
      const d=(t*.36)%12
      fx.line(-18+d,-2-d,-14+d,-6-d,1.45,col)
      fx.glow(0,-18,3+Math.sin(t*.1+i*1.57),col)
    }
  }else{
    part(c,'capsule',0,0,41)
    for(let j=0;j<2;j++){
      const a=t*.044+j*Math.PI
      fx.arc(0,0,19.5,1.25,col,a,a+.63)
      fx.spark(Math.cos(a)*19.5,Math.sin(a)*19.5,1.85,white)
    }
  }
  c.translate(0,Math.sin(t*.08)*.85)
  if(vehicle)vehicle()
  else emblem(c,fx,key,t)
  c.restore()
}

const powers={'SUPER MAGNET':'super','GHOST MODE':'ghost','PORTAL +9 m':'portal',
  'OVERDRIVE!':'drive','HOMING ROCKET':'homing','RAKETENABWEHR':'homing'}
// Reuse the host's confirmed receipt, including a catch-up substitution or
// a rocket held for defence. Nothing fires solely on proximity to an item.
export function receipt(c,fx,p,now,reduced,x,y){
  const extra=p.extraAt>=p.flashAt
  const key=extra?p.extra:powers[p.flash]
  const age=now-(extra?p.extraAt:p.flashAt)
  if(!sizes[key]||age<0||age>=(extra?44:40))return
  const u=Math.min(1,age/19),r=reduced?9:9+3*Math.sin(u*Math.PI)
  fx.glow(x,y,r+3,colors[key])
  if(!reduced&&u<1){
    c.save();c.globalAlpha*=1-u
    for(let j=0;j<5;j++){
      const a=j*tau/5+.45,dist=6+14*u
      fx.spark(x+dist*Math.cos(a),y+dist*Math.sin(a),2.3-u,colors[key])
    }
    c.restore()
  }
  part(c,key,x,y,r*2)
}
