export const weatherTypes=['rain','snow','mist','embers','dust','ash']
const mod=(n,d)=>((n%d)+d)%d
// Overlapping soft lobes form one low-resolution cloud shadow. Keep it
// anchored in world coordinates when the camera moves.
function cloud(){
 const stamp=document.createElement('canvas')
 stamp.width=280;stamp.height=152
 const c=stamp.getContext('2d')
 for(let i=0;i<17;i++){
  const x=65+Math.sin(i*2.7)*69+i*9,y=73+Math.cos(i*2.1)*25,r=31+(i*19)%28
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#10142b80');g.addColorStop(.52,'#10142b66');g.addColorStop(1,'#10142b00')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 return stamp
}
let shadow
export function clouds(c,view,now){
 shadow??=cloud()
 const t=now*.001
 c.save();c.imageSmoothingEnabled=true;c.globalAlpha=.21
 for(let row=-1;row<=Math.ceil(view.map.H/510);row++){
  const y=row*510+Math.sin(row*17+t*.09)*68
  if(y>view.top+view.h||y+500<view.top)continue
  const x=mod(row*477+t*(19+row%3*3),1290)
  for(let i=x-1290;i<view.left+view.w;i+=1290){
   if(i+910>view.left)c.drawImage(shadow,i,y,910,486)
  }
 }
 c.restore()
}
export function weather(c,view,now){
 const kind=weatherTypes[view.config.land],t=now*.001
 const {left,top,w,h}=view
 const gust=.6+.4*Math.sin(t*.27)
 c.save()
 const count=Math.ceil(w*h/4800)
 if(kind==='rain'){
  c.strokeStyle='#c6ebff';c.lineWidth=1.35;c.globalAlpha=.17+.18*gust;c.beginPath()
  for(let i=0;i<count;i++){
   const x=left+mod(i*193.27-t*135-left,w),y=top+mod(i*61.51+t*(520+i%6*15)-top,h)
   c.moveTo(x,y);c.lineTo(x-3,y+11+i%6)
  }
  c.stroke()
 }else if(kind==='mist'){
  c.globalAlpha=.14;c.scale(1,.24)
  for(let i=0;i<6;i++){
   const x=left+mod(i*313+t*29-left,w+550)-275,y=top+mod(i*171-top,h)
   const fog=c.createRadialGradient(x,y/.24,0,x,y/.24,265)
   fog.addColorStop(0,'#c7bdff');fog.addColorStop(1,'#e0e3ff00')
   c.fillStyle=fog;c.fillRect(x-265,y/.24-265,530,530)
  }
 }else{
  const snow=kind==='snow',fire=kind==='embers',sand=kind==='dust'
  for(let i=0;i<count;i++){
   const speed=32+i%8*7
   const x=left+mod(i*397.6+t*(sand?180:33)+Math.sin(t*1.6+i*7)*18-left,w)
   const y=top+mod(i*113.2+t*speed*(fire?-1:sand?.15:1)-top,h)
   c.globalAlpha=.28+.48*(.5+.5*Math.sin(i+t))
   c.fillStyle=snow?'#f8feff':fire?i%2?'#ff8b21':'#ffdd72':sand?'#ffe5ae':'#c38888'
   const r=1+i%3
   c.fillRect(Math.floor(x),Math.floor(y),sand?6:1+r,snow?r+1:fire?4:2)
  }
 }
 c.restore()
}
