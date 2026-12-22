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
 const phase=wave>1?Math.max(0,Math.min(1,(tick-wait*10-(wave-1)*waveTicks)/32)):1
 return [forecast(land,wave-1),forecast(land,wave),phase*phase*(3-2*phase)]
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
// Quantised overlapping lobes, with a two-pixel dither along the palette steps.
function bank(kind){
 return stamp(kind,152,80,c=>{
  const rng=random(81),lobes=Array.from({length:15},(_,j)=>[27+j*7,30+rng()*20,12+rng()*15])
  const color={shadow:'#111937',mist:'#c6cff5',dust:'#f0bc78',ash:'#896078'}[kind]
  c.fillStyle=color
  for(let y=0;y<80;y++)for(let x=0;x<152;x++){
   let f=0
   for(const [u,v,r] of lobes)f=Math.max(f,1-((x-u)**2+(y-v)**2)/(r*r))
   if(f<=0)continue
   c.globalAlpha=Math.floor(6*f+((x+y)%2)*.5)/6
   c.fillRect(x,y,1,1)
  }
 })
}
export function clouds(c,view,now){
 const [a,b,u]=front(view)
 const t=now*.001
 c.save();c.imageSmoothingEnabled=false
 c.globalAlpha=.05+.13*(a.strength*(1-u)+b.strength*u)
 const img=bank('shadow')
 for(let row=-1;row<=Math.ceil(view.map.H/500);row++){
  const y=Math.round(row*500+Math.sin(row*17+t*.09)*68)
  if(y>view.top+view.h||y+480<view.top)continue
  const x=Math.round(mod(row*477+t*(19+row%3*3),1290))
  for(let i=x-1290;i<view.left+view.w;i+=1290)if(i+912>view.left)c.drawImage(img,i,y,912,480)
 }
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
function layer(c,v,t,{kind,strength},alpha){
 if(!strength||alpha<=0)return
 const {left,top,w,h}=v,wind=Math.sin(t*.59)*18
 const rain=kind==='rain',snow=kind==='snow',fire=kind==='embers',sand=kind==='dust',mist=kind==='mist'
 const opacity=alpha*strength
 if(mist||sand||kind==='ash'){
  const img=bank(kind)
  c.globalAlpha=opacity*(mist?.22:.12)
  for(let j=0;j<Math.ceil(h/175)+1;j++){
   const row=j+Math.floor(top/175),y=Math.floor(row*175+Math.sin(row*13+t*.45)*33)-86
   for(let x=Math.floor(left+mod(row*349+t*(sand?105:26)-left,820))-820;x<left+w;x+=820)
    c.drawImage(img,x,y,608,mist?160:80)
  }
 }
 const count=mist?52:fire?110:225
 for(let i=0;i<count;i++){
  const [x0,y0,phase,depth]=seeds[i]
  let x,y,type=kind,scale=depth>.8?2:1,fade=.44+.5*depth
  if(rain){
   const age=mod(t*(.7+depth*.45)+phase,1)
   const hit=Math.floor(t*(.7+depth*.45)+phase)
   const height=Math.max(0,.84-age)*(470+depth*224)
   x=x0+hit*391+height*.31;y=y0+hit*147-height
   if(age>.84){type=age<.91?'drop':'splash';fade*=.8}
   else fade*=.68
  }else{
   const drift=Math.sin(t*(.68+depth)+phase)
   x=x0+t*(sand?120+depth*105:mist?31:fire?19:24+depth*22)+wind+drift*(sand?6:23)
   y=y0+(sand||mist?drift*9:t*(30+depth*50)*(fire?-1:1))
   fade*=.7+.3*Math.sin(t*(fire?4:1.55)+phase)
   if(snow&&depth<.72)type='flake'
   if(snow&&type==='snow'&&depth<.97)scale=1
  }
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
