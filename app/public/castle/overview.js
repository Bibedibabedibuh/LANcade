// Wayfinding symbols are drawn in overview pixels, independent of world zoom.
function arrow(c,x,y,angle,size){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/24,size/24)
 c.strokeStyle='#352012';c.fillStyle='#ffed9a';c.lineJoin='round';c.lineWidth=3
 c.beginPath();c.moveTo(-11,-9);c.lineTo(11,0);c.lineTo(-11,9);c.lineTo(-6,0);c.closePath()
 c.fill();c.stroke();c.restore()
}
export function gate(c,x,y,size){
 c.save();c.translate(x,y);c.scale(size/40,size/40)
 c.lineJoin='round'
 c.beginPath();c.moveTo(-15,16);c.lineTo(-15,-2);c.arc(0,-2,15,Math.PI,0);c.lineTo(15,16)
 c.fillStyle='#221338';c.fill()
 for(const [color,width] of [['#170d24',11],['#cc9a5d',6],['#82504c',3]]){
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 c.fillStyle='#231635';c.fillRect(-21,13,42,7)
 c.fillStyle='#eabb71';c.fillRect(-18,14,36,3)
 c.beginPath();c.ellipse(0,0,9,13,0,0,Math.PI*2)
 c.fillStyle='#6734ce';c.fill();c.strokeStyle='#68ecff';c.lineWidth=3;c.stroke()
 c.beginPath();c.arc(0,-1,5,0,Math.PI*1.6);c.strokeStyle='#f2e7ff';c.stroke()
 c.fillStyle='#eac9ff';c.fillRect(-3,-21,6,6)
 c.restore()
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
export function overview(canvas,map,draw,units,name){
 const c=canvas.getContext('2d'),{width:w,height:h}=canvas
 const legend=!!map.roads&&canvas.id==='preview',mini=!canvas.id
 const width=legend?h*map.W/map.H:w
 const sx=width/map.W,sy=h/map.H
 c.fillStyle='#101828';c.fillRect(0,0,w,h)
 c.save();c.scale(sx,sy);draw(c,{},null,true);c.restore()
 const size=mini?18:Math.min(48,width*.23)
 const limit=(v,d)=>Math.min(d-size*.53,Math.max(size*.53,v))
 const paths=map.roads??map.paths
 for(const route of paths)arrows(c,route.map(p=>({x:p.x*sx,y:p.y*sy})),mini?36:Math.min(84,width*.39),mini?12:size*.7)
 const keep=(x,y,r)=>{
  c.save();c.shadowColor='#080509';c.shadowBlur=3;c.shadowOffsetY=2
  c.drawImage(units,2,386,124,124,x-r*.65,y-r*.69,r*1.3,r*1.3);c.restore()
 }
 for(const [p] of map.paths)gate(c,limit(p.x*sx,width),limit(p.y*sy,h),size)
 keep(limit(map.end.x*sx,width),limit(map.end.y*sy,h),size)
 if(!legend)return
 c.fillStyle='#ffdc96';c.font='bold 31px Georgia'
 c.fillText(name,width+14,43,w-width-26)
 const x=width+37
 gate(c,x,93,35);arrow(c,x,148,0,31);keep(x,201,36)
 c.font='600 23px Segoe UI';c.fillStyle='#edeef4'
 for(const [i,label] of ['Portal','Richtung','Schloss'].entries())c.fillText(label,x+28,101+i*54,w-x-39)
 c.fillStyle='#b8c5d6';c.font='22px Segoe UI';c.fillText(map.paths[0].at(-2).x>map.end.x+90?'Osttor':'Südtor',width+16,263)
}
