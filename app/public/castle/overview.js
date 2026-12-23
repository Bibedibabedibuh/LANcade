import {landmark} from './landmarks.js'
import {ruinTile} from './ruins.js'
import {stronghold,art} from './art.js'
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
 if(closed)c.drawImage(art.grate,Math.round(x-w/2),Math.round(y-w/2),w,w)
}
function arrows(c,points,spacing,size){
 let next=spacing*.58
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  while(next<len){
   arrow(c,a.x+dx*next/len,a.y+dy*next/len,Math.atan2(dy,dx),size)
   next+=spacing
  }
  next-=len
 }
}
export function overview(canvas,map,draw,theme,closed=false,destroyed=false,level=3){
 const c=canvas.getContext('2d'),{width:w,height:h}=canvas
 const mini=!canvas.id,width=w
 const sx=width/map.W,sy=h/map.H
 c.fillStyle='#101828';c.fillRect(0,0,w,h)
 c.save();c.scale(sx,sy);draw(c,{},null,true);c.restore()
 const size=mini?18:Math.min(48,width*(map.relief?.09:.23))
 const limit=(v,d)=>Math.min(d-size*.53,Math.max(size*.53,v))
 const paths=map.roads??map.paths
 for(const route of paths)arrows(c,route.map(p=>({x:p.x*sx,y:p.y*sy})),mini?36:Math.min(84,width*.39),mini?12:size*.7)
 const keep=(x,y,r)=>{
  c.save();c.shadowColor='#080509';c.shadowBlur=3;c.shadowOffsetY=2
  if(destroyed||!level)c.drawImage(ruinTile(theme,level),x-r*.625,y-r*.625,r*1.25,r*1.25)
  else stronghold(c,theme,level-1,x,y,r*1.25)
  c.restore()
 }
 for(const [p] of map.paths)gate(c,limit(p.x*sx,width),limit(p.y*sy,h),size,theme,closed)
 for(const end of map.keeps??[map.end])keep(limit(end.x*sx,width),limit(end.y*sy,h),size)
 if(map.shrine)landmark(c,'shrine',map.shrine.x*sx,map.shrine.y*sy,mini?15:size,theme)
}
