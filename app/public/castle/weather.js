import {rainRing} from './water-detail.js'
import {daylight} from './daylight.js'
import {waveTicks} from './rules.js'
export const weatherTypes=['rain','snow','mist','embers','dust','ash']
const mod=(n,d)=>((n%d)+d)%d
// Everyone gets the same fronts, including players who reconnect mid-wave.
const fronts=[
 ['rain','rain','clear','mist'],['snow','snow','clear','snow'],
 ['mist','ash','clear','mist'],['embers','ash','clear','embers'],
 ['dust','dust','clear','dust'],['ash','embers','clear','mist']
]
export function forecast(land,wave){
 const index=(Math.max(wave,1)-1)%4
 return {kind:fronts[land][index],strength:[.72,1,0,.42][index]}
}
function front(view){
 const {land,wait}=view.config,{tick,wave}=view.state
 const elapsed=wave>1?tick-wait*10-(wave-1)*waveTicks:tick
 const phase=Math.max(0,Math.min(1,elapsed/50))
 return [wave>1?forecast(land,wave-1):{kind:'clear',strength:0},forecast(land,wave),phase*phase*(3-2*phase)]
}
// One continuous weather state for material response, gusts and precipitation.
export function surfaceWeather(view){
 const [a,b,t]=front(view)
 const weight=kind=>+(a.kind===kind)*a.strength*(1-t) + +(b.kind===kind)*b.strength*t
 const rain=weight('rain'),snow=weight('snow'),mist=weight('mist')
 const phase=((view.state.tick+183)%237)
 const flash=!view.reduced.matches&&rain>.78&&phase<6?rain*(phase<2?.36:phase===4?.18:.04):0
 return {rain,snow,mist,flash,wind:.25+rain+snow*.5+weight('dust')*.7}
}
// The return stroke and its echo share a flash ID, even across a view switch.
export function thunderCue(view){
 if(!view.conditions?.flash)return
 const front=Math.floor((view.state.tick+183)/237)
 if(front===view.lastThunder)return
 view.lastThunder=front
 return {delay:230+front*173%430,rate:.82+front*7%5*.055}
}
function random(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
const sprites=new Map()
function stamp(key,w,h,paint){
 if(!sprites.has(key)){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  paint(cv.getContext('2d'))
  sprites.set(key,cv)
 }
 return sprites.get(key)
}
// Periodic, layered value noise. Both edges share their samples so the cloud
// banks can drift over the entire map without seams or repeating puff outlines.
export function bank(kind,depth){
 return stamp(kind+depth,256,256,c=>{
  const rng=random(8421+depth*207)
  const field=new Float32Array(256*256)
  const smooth=t=>t*t*(3-2*t)
  for(let n=4;n<=128;n*=2){
   const grid=Float32Array.from({length:n*n},rng),weight=(4/n)**.79
   for(let y=0;y<256;y++){
    const v=y*n/256,j=Math.floor(v),t=smooth(v-j)
    for(let x=0;x<256;x++){
     const u=x*n/256,i=Math.floor(u),s=smooth(u-i)
     const at=row=>grid[row*n+i]*(1-s)+grid[row*n+(i+1)%n]*s
     field[y*256+x]+=(at(j)*(1-t)+at((j+1)%n)*t-.5)*weight
    }
   }
  }
  const pixels=c.createImageData(256,256)
  const color={shadow:[18,23,43],mist:[198,211,228],night:[89,120,176],dust:[231,178,99],ash:[158,141,148]}[kind]
  for(const [i,n] of field.entries()){
   const value=Math.min(1,Math.max(0,(n+.13)*1.6))
   const shade=.77+.23*value
   const j=i*4
   for(let k=0;k<3;k++)pixels.data[j+k]=color[k]*shade
   pixels.data[j+3]=Math.round(20*smooth(value))*12
  }
  c.putImageData(pixels,0,0)
 })
}
function drift(c,view,t,kind,depth,alpha){
 if(alpha<.001)return
 const {left,top,w,h}=view
 const size=depth?912:1296,high=depth?536:820
 const x=mod(t*(depth?31:13)-left*(depth?1.16:1.04),size)-size
 const y=mod(t*(depth?6:3)-top*(depth?1.16:1.04),high)-high
 const img=bank(kind,depth)
 c.globalAlpha=alpha
 const startX=Math.floor(left+x),startY=Math.floor(top+y)
 for(let j=startY;j<top+h;j+=high)for(let i=startX;i<left+w;i+=size)c.drawImage(img,i,j,size,high)
}
export function clouds(c,view,now){
 const [a,b,u]=front(view)
 const night=(255-daylight(view.state.tick)[0])/137
 c.save()
 c.imageSmoothingEnabled=false
 const opacity=.06+.14*(a.strength*(1-u)+b.strength*u)
 drift(c,view,now*.001,'shadow',0,opacity*(1-.45*night))
 if(view.graphics?.level!==0)drift(c,view,now*.001,'shadow',1,opacity*.65)
 c.restore()
}
const patterns={
 rain:['...1','...1','...1','..2.','..2.','..2.','.3..','.3..','.3..','4...','4...'],
 drop:['..1..','..2..','.343.','2...2'],
 splash:['2.....2','.3...3.','..444..'],
 snow:['..2..','.141.','23432','.141.','..2..'],
 flake:['.2','43'],
 embers:['.1.','121','242','131','.1.'],
 dust:['...12.','123421'],
 ash:['..2','341','1..'],
 mist:['.1223343211.','..121.......']
}
const colors={
 rain:['#7194cc61','#9ac6ef99','#accdebce','#defaff'],
 snow:['#9cc9e47a','#c3e1ff','#ebfdff','#fff'],
 embers:['#ff5b162f','#ff6f24af','#ff9d33','#ffec91'],
 dust:['#ab652463','#e1a566a1','#f5cd8a','#ffe8a6'],
 ash:['#442f438a','#93535f','#d48675','#ffd6ab'],
 mist:['#71669447','#cebaf578','#d3daffab','#e9edff']
}
function mote(type){
 const rows=patterns[type],palette=colors[type==='flake'?'snow':type]??colors.rain
 return stamp(type,rows[0].length,rows.length,c=>{
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{
   if(v!=='.'){c.fillStyle=palette[v-1];c.fillRect(x,y,1,1)}
  }))
 })
}
// Repeat world-space cells instead of redistributing particles on zoom or scroll.
const period=1024,rng=random(359)
const seeds=Array.from({length:225},()=>[rng()*period,rng()*period,rng()*6.28,rng()])
// Drops and flakes have a fixed landing point per cycle. A small oblique
// component keeps precipitation visible looking directly down.
function precipitation(c,v,t,rain,opacity){
 const {depth,left,top,w,h,scale}=v
 const wind=Math.sin(t*.59)*18
 c.save();c.resetTransform()
 const count=v.graphics?.level===0?90:seeds.length
 for(let i=0;i<count;i++){
  const [x0,y0,phase,layer]=seeds[i]
  const cycle=t*(rain?1.08+layer*.6:.16+layer*.14)+phase
  const n=Math.floor(cycle),age=cycle-n
  const fall=rain ? .84 : .96,progress=Math.max(0,1-age/fall)
  const height=progress*(135+layer*175)
  const x=x0+n*391+height*(rain ? .22 : .29)+(!rain?progress*(wind+Math.sin(phase+t*2)*28):0)
  const y=y0+n*147-height*.55
  const type=rain?(age>.91?'splash':age>fall?'drop':'rain'):layer>.74?'snow':'flake'
  const img=mote(type)
  const size=(.81+layer*.35+progress*(rain ? .35 : .68))*(type==='flake'?1.24:1)
  c.globalAlpha=opacity*(rain ? .68 : .88)*(.52+.48*layer)*Math.min(1,age*10,(1-age)*14)
  const startX=left-32+mod(x-left+32,period),startY=top-40+mod(y-top+40,period)
  for(let a=startX;a<left+w+36;a+=period)for(let b=startY;b<top+h+height+40;b+=period){
   const p=depth?depth.project(a,b,depth.mesh.height(a,b)+height):{x:(a-left)*scale,y:(b-top)*scale,k:scale}
   if(rain&&age>fall&&v.graphics?.level>0&&v.water?.contains(a,b)){
    rainRing(c,p,age)
    continue
   }
   const k=p.k*size
   c.drawImage(img,Math.round(p.x),Math.round(p.y),Math.max(1,Math.round(img.width*k)),Math.max(1,Math.round(img.height*k)))
  }
 }
 c.restore()
}
function layer(c,v,t,{kind,strength},alpha){
 if(!strength||alpha<=0)return
 const {left,top,w,h}=v,wind=Math.sin(t*.59)*18
 const rain=kind==='rain',snow=kind==='snow',fire=kind==='embers',sand=kind==='dust',mist=kind==='mist'
 const opacity=alpha*strength
 if(rain||snow)return precipitation(c,v,t,rain,opacity)
 if(mist||sand||kind==='ash'){
  const night=(255-daylight(v.state.tick)[0])/137
  for(const depth of [0,1]){
   const amount=opacity*(depth?.23:.32)
   drift(c,v,t,kind,depth,amount*(1-night))
   drift(c,v,t,'night',depth,amount*night)
  }
 }
 const count=mist?52:fire?110:225
 for(let i=0;i<count;i++){
  const [x0,y0,phase,depth]=seeds[i]
  let x,y,type=kind,scale=depth>.8?2:1,fade=.44+.5*depth
  const sway=Math.sin(t*(.68+depth)+phase)
  x=x0+t*(sand?120+depth*105:mist?31:fire?19:24+depth*22)+wind+sway*(sand?6:23)
  y=y0+(sand||mist?sway*9:t*(30+depth*50)*(fire?-1:1))
  fade*=.7+.3*Math.sin(t*(fire?4:1.55)+phase)
  const img=mote(type),nx=Math.round(left+mod(x-left+16,period))-16,ny=Math.round(top+mod(y-top+24,period))-24
  c.globalAlpha=fade*opacity
  for(let u=nx;u<left+w;u+=period)for(let p=ny;p<top+h;p+=period)c.drawImage(img,u,p,img.width*scale,img.height*scale)
 }
}
export function weather(c,view,now){
 const [a,b,u]=front(view)
 c.save();c.imageSmoothingEnabled=false
 if(a.kind===b.kind)layer(c,view,now*.001,{kind:b.kind,strength:a.strength+(b.strength-a.strength)*u},1)
 else{layer(c,view,now*.001,a,1-u);layer(c,view,now*.001,b,u)}
 c.restore()
}
