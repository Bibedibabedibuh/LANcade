import {randomStream} from './districts.js'

export const palettes={
 desert:{forecast:['Sandsturm','Sandstorm'],map:'#a57a55',block:'#4b3b38',road:'#c1a982',water:'#135765',trail:'239,195,140'},
 forest:{forecast:['Regen','Rain'],map:'#608958',block:'#253f34',road:'#d7c6a0',water:'#135765',trail:'162,166,135',
  soil:['#73a24c','#83a954','#56874a','#96ac54','#659349','#70964e'],
  brush:['#445f43','#446742','#bbcb63','#adc553','#3d8454'],
  flecks:['#213d383e','#ebee8439','#245a413f','#d4c4734b']},
 snow:{forecast:['Schneefall','Snowfall'],map:'#d4e4ee',block:'#596e88',road:'#808a9a',water:'#265172',trail:'218,239,255',
  soil:['#d6e5f1','#e5f1f8','#cfdeee','#eef6fc','#c4d7e8','#e3edf6'],
  brush:['#b8cee3','#eaf5fe','#9fbcd8','#ffffff','#ccdeed'],
  flecks:['#5c81a32f','#ffffff93','#7893b531','#fbffff80']}
}

// Trees occupy existing cover lots only. Keep the simulation's field immutable.
export function landscapeField(field,landscape){
 if(landscape==='desert')return field
 const yards=field.yards.map(a=>{
  const grove=['rock','salt','mesa','slag'].includes(a.kind)||
   (a.variant%4===0&&['cargo','tenement','shacks','depot'].includes(a.kind))
  return grove?{...a,kind:'grove'}:a
 })
 return {...field,landscape,yards}
}

// Use the same camera axes as the ground projection. A ground-plane
// splash stays put, while higher sheets move farther for the same pan.
export const weatherDepths=[.83,1.12,1.58]
export function weatherFrame(cam,angle,pitch,scale,depth){
 const c=Math.cos(angle),s=Math.sin(angle)
 return {x:c*cam.x+s*cam.y,y:(c*cam.y-s*cam.x)*Math.sin(pitch),zoom:scale*depth}
}

export function weatherLayer(){
 const rand=randomStream(9043)
 const seeds=Array.from({length:1024},()=>[rand(),rand(),rand(),rand()])
 const haze=document.createElement('canvas')
 haze.width=256;haze.height=64
 const c=haze.getContext('2d')
 for(let i=0;i<35;i++){
  const x=30+rand()*196,y=30+rand()*10,r=9+rand()*20
  const shade=c.createRadialGradient(x,y,0,x,y,r)
  shade.addColorStop(0,'#ffb5456e');shade.addColorStop(1,'#e1974200')
  c.fillStyle=shade;c.fillRect(x-r,y-r,2*r,2*r)
 }
 // Cross-fade neighbouring grids on zoom. Each cell has a stable world
 // position, and only cells around the current viewport are visited.
 function grid(frame,w,h,gap,dx,dy,pad,seed,draw){
  const level=Math.log2(gap/frame.zoom),base=Math.floor(level)
  for(const l of [base,base+1]){
   const step=2**l*frame.zoom,weight=1-Math.abs(level-l)
   if(weight<.001)continue
   const x0=w/2+(dx-frame.x)*frame.zoom,y0=h/2+(dy-frame.y)*frame.zoom
   const left=Math.floor((-x0-pad)/step),right=Math.floor((w-x0+pad)/step)
   const top=Math.floor((-y0-pad)/step),bottom=Math.floor((h-y0+pad)/step)
   for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
    const [a,b,d,e]=seeds[(i*167+j*317+l*53+seed)&1023]
    draw(x0+(i+a)*step,y0+(j+b)*step,d,e,weight)
   }
  }
 }
 return (ctx,landscape,w,h,tick,scale,{night,storm,twilight,flash},quiet,cam,angle,pitch)=>{
  if(!(storm||twilight))return
  const sand=landscape==='desert',snow=landscape==='snow'
  const z=Math.min(1.45,Math.max(.25,(scale/12)**.65))
  const v=storm*(.54+.46*Math.min(z,1))
  ctx.save()
  function wash(color,a){
   if(a<=0)return
   ctx.globalAlpha=a;ctx.fillStyle=color;ctx.fillRect(0,0,w,h)
  }
  wash('#ff9958',twilight*.095)
  if(flash)wash('#bcdcff',flash*(.07+.07*night))
  wash(sand?'#e59236':snow?'#dcefff':'#3e5b7e',v*(sand?.13-.075*night:.085))
  if(!storm||quiet){ctx.restore();return}
  const t=tick/20
  const density=Math.max(1,Math.sqrt(w*h/1600000))
  const frame=depth=>weatherFrame(cam,angle,pitch,scale,depth)
  if(!sand&&!snow){
   ctx.strokeStyle='#c6e7ff';ctx.lineWidth=1
   grid(frame(1),w,h,145*density,0,0,12,712,(x,y,d,e,a)=>{
    const phase=(t*2.7+e)%1,r=phase*5*z
    ctx.globalAlpha=v*a*(1-phase)*.49
    ctx.beginPath();ctx.ellipse(x,y,r,r*.44,0,0,Math.PI*2);ctx.stroke()
   })
  }
  for(const [i,depth] of weatherDepths.entries()){
   const layer=frame(depth),size=z*depth
   const speed=t*(.87+.09*i)
   const dx=speed*(sand?32:snow?1.9:-9),dy=speed*(sand?2:snow?6.6:43)
   if(sand){
    grid(layer,w,h,520*density,dx*.42,dy*.42,Math.min(600,w*.5),421+i*94,(x,y,d,e,a)=>{
     const len=Math.min(w*1.25,850*size*(.6+.6*d))
     ctx.globalAlpha=v*a*(.08+.07*e)*(1-.36*night)
     ctx.drawImage(haze,x-len*.5,y-len*.125,len,len*.25)
    })
   }
   ctx.fillStyle='#ffffff';ctx.strokeStyle=sand?'#ffcd79':'#c6e7ff'
   grid(layer,w,h,(90+i*17)*density,dx,dy,64,i*197,(x,y,d,e,a)=>{
    const k=(.61+d*.52)*size
    ctx.globalAlpha=v*a*(.35+e*.49)*(.75+.12*i)
    if(snow){
     x+=Math.sin(t*1.6+e*18)*12*k
     ctx.beginPath();ctx.arc(x,y,.42+k*1.83,0,Math.PI*2);ctx.fill()
    }else{
     ctx.lineWidth=.48+.72*k
     ctx.beginPath();ctx.moveTo(x,y)
     ctx.lineTo(x+(sand?17:-4)*k,y+(sand?1:19)*k);ctx.stroke()
    }
   })
  }
  ctx.restore()
 }
}
