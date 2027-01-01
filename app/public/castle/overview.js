import {flow,lanes} from './labyrinth.js'
import {landmark} from './landmarks.js'
import {ruinTile} from './ruins.js'
import {stronghold,art,aperture} from './art.js'
export const portalsClosed=(state,config)=>config.waves!==0&&config.finale!==2&&(state.finalBoss||state.wave===config.waves&&config.finale!==1)&&state.remaining===0
// Wayfinding symbols are drawn in overview pixels, independent of world zoom.
function arrow(c,x,y,angle,size){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/24,size/24)
 c.strokeStyle='#352012';c.fillStyle='#ffed9a';c.lineJoin='round';c.lineWidth=3
 c.beginPath();c.moveTo(-11,-9);c.lineTo(11,0);c.lineTo(-11,9);c.lineTo(-6,0);c.closePath()
 c.fill();c.stroke();c.restore()
}
export function gate(c,x,y,size,theme=0,closed=false){
 const w=size*1.14
 stronghold(c,theme,4,x,y,w)
 const left=Math.round(x-w/2),top=Math.round(y-w/2)
 if(closed){c.drawImage(art.grate,left,top,w,w);return}
 c.save();c.translate(left,top);c.scale(w/160,w/160)
 aperture(c)
 const phase=size>=90?performance.now()/780:0
 c.translate(80,101);c.scale(1,1.58)
 const pool=c.createRadialGradient(0,0,1,0,0,24)
 pool.addColorStop(0,'#e1fff9');pool.addColorStop(.24,'#7cf7ff')
 pool.addColorStop(.65+.04*Math.sin(phase),'#1c9feb')
 pool.addColorStop(1,'#0e184c')
 c.fillStyle=pool;c.fillRect(-24,-26,48,53)
 c.strokeStyle='#c1ffff88';c.lineWidth=1.1
 for(let i=0;i<4;i++){
  const angle=phase+i*1.57
  c.beginPath();c.arc(0,0,10+i*3,angle,angle+1.9);c.stroke()
 }
 c.restore()
}
function arrows(c,points,spacing,size,placed){
 let next=spacing*.58
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  while(next<len){
   const x=a.x+dx*next/len,y=a.y+dy*next/len
   if(!placed.some(p=>Math.hypot(x-p.x,y-p.y)<size)){
    arrow(c,x,y,Math.atan2(dy,dx),size)
    placed.push({x,y})
   }
   next+=spacing
  }
  next-=len
 }
}
export function routePreview(canvas,map){
 const c=canvas.getContext('2d'),{width:w,height:h}=canvas
 canvas.toggleAttribute('data-route',!!map.roads)
 const routes=map.roads??map.paths
 // Show the initial walkable routes across the two buildable fields.
 const crossings=map.field?lanes(map.field,flow(map.field,[])):[]
 c.clearRect(0,0,w,h)
 c.strokeStyle='#fff'
 c.lineWidth=w*.024
 c.lineJoin=c.lineCap='round'
 c.beginPath()
 for(const line of [...routes,...crossings]){
  c.moveTo(line[0].x*w/map.W,line[0].y*h/map.H)
  for(let i=1;i<line.length;i++)c.lineTo(line[i].x*w/map.W,line[i].y*h/map.H)
 }
 c.stroke()
}
export function overview(canvas,map,draw,theme,closed=false,destroyed=false,level=3,tint){
 const c=canvas.getContext('2d'),{width:w,height:h}=canvas
 const sx=w/map.W,sy=h/map.H
 c.fillStyle='#101828';c.fillRect(0,0,w,h)
 c.save();c.scale(sx,sy);draw(c,{},null,true);c.restore()
 const size=18
 const limit=(v,d)=>Math.min(d-size*.53,Math.max(size*.53,v))
 if(map.field){
  const f=map.field,x=f.left*64*sx,y=f.top*64*sy,dx=64*sx,dy=64*sy
  const w=(f.right-f.left+1)*dx,h=(f.bottom-f.top+1)*dy
  c.save()
  c.fillStyle='#063c315c';c.fillRect(x,y,w,h)
  c.strokeStyle='#83ffe0';c.lineWidth=1;c.strokeRect(x,y,w,h);c.restore()
 }
 const paths=map.roads??map.paths,placed=[]
 for(const route of paths)arrows(c,route.map(p=>({x:p.x*sx,y:p.y*sy})),36,12,placed)
 const keep=(x,y,r)=>{
  c.save();c.shadowColor='#080509';c.shadowBlur=3;c.shadowOffsetY=2
  if(destroyed||!level)c.drawImage(ruinTile(theme,level),x-r*.625,y-r*.625,r*1.25,r*1.25)
  else stronghold(c,theme,level-1,x,y,r*1.25,tint)
  c.restore()
 }
 for(const [p] of map.paths)gate(c,limit(p.x*sx,w),limit(p.y*sy,h),size,theme,closed)
 for(const end of map.keeps??[map.end])keep(limit(end.x*sx,w),limit(end.y*sy,h),size)
 if(map.shrine)landmark(c,'shrine',map.shrine.x*sx,map.shrine.y*sy,15,theme)
}
