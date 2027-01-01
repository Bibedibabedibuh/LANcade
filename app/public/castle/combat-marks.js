import {halo} from './indicators.js'
import {shard,stroke,tau} from './strike-art.js'

// Use the rendered foot point (including interpolation) and a single contour
// for personal colour + selection. Only the metal clasps denote selection.
export function footMark(c,x,y,size,tint,selected=false,pitch=0){
 const k=Math.max(.65,Math.abs(c.getTransform().a)),r=size*.68
 c.save();c.translate(x,y+1)
 const h=r*(.43+.13*Math.cos(pitch*Math.PI/180))
 for(const [color,w] of [['#180f0edd',3.3],[tint,1.65]]){
  c.strokeStyle=color;c.lineWidth=w/k
  c.beginPath()
  for(let i=0;i<4;i++){
   const a=i*tau/4
   c.moveTo(r*Math.cos(a+.15),h*Math.sin(a+.15))
   c.ellipse(0,0,r,h,0,a+.15,a+tau/4-.15)
  }
  c.stroke()
 }
 if(selected)for(let i=0;i<4;i++){
  const a=i*tau/4
  c.save();c.translate(Math.cos(a)*r,Math.sin(a)*h);c.rotate(a)
  c.scale(1/Math.sqrt(k),1/Math.sqrt(k))
  stroke(c,'#21160f',4,[0,-4,3,0,0,4])
  stroke(c,'#ffdb89',2,[0,-4,3,0,0,4])
  shard(c,1,0,0,-3,1.55,tint,'#fff5ce')
  c.restore()
 }
 c.restore()
}
export function orderSeal(c,unit,attack,spell,r,slide,u){
 const color=attack?'#ef483a':spell?'#61ceff':'#58ff38'
 const face=attack?'#ffd282':spell?'#c9ffff':'#e7ffad'
 if(!unit)c.scale(1,.62)
 const d=(unit?r+4:11)+slide*.62
 for(let i=0;i<4;i++){
  c.rotate(Math.PI/2)
  c.beginPath();c.arc(0,0,d,.29,1.28)
  c.lineWidth=3.6;c.strokeStyle='#1b110edd';c.stroke()
  c.lineWidth=attack||spell?1.6:2.55;c.strokeStyle=color;c.stroke()
  if(attack){
   const pts=[d+8,-6,d-2,0,d+8,6,d+5,0,d+8,-6]
   stroke(c,'#351111',3,pts);c.fillStyle=color;c.fill()
   stroke(c,face,1,[d+6,-4,d,0,d+5,0])
  }else{
   shard(c,d+3,0,Math.PI,8,4,'#102322')
   shard(c,d+3,0,Math.PI,6.6,3,color,face)
  }
 }
 if(!unit){
  halo(c,0,0,14,color,.56*(1-u))
  shard(c,0,0,-Math.PI/2,spell?7:4,2,color,face)
 }
}

// Warnings always keep their outer damage boundary, even under heavy load.
export function danger(c,x,y,r,left,now,reduced){
 c.save();c.translate(x,y)
 const t=reduced?0:now*.004
 const gradient=c.createRadialGradient(0,0,0,0,0,r)
 gradient.addColorStop(0,'#da220916');gradient.addColorStop(.8,'#ad210c2e')
 gradient.addColorStop(1,'#ff311166')
 c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=gradient;c.fill()
 c.lineWidth=3.4;c.strokeStyle='#410d09';c.stroke()
 c.strokeStyle='#ff6235';c.lineWidth=1.8;c.stroke()
 for(let j=0;j<20;j++){
  const a=tau*j/20
  c.beginPath();c.arc(0,0,r-4,a+.028,a+.281)
  c.lineWidth=2.2;c.strokeStyle='#ffab48';c.stroke()
  if(!(j%5))shard(c,(r-7)*Math.cos(a),(r-7)*Math.sin(a),a+Math.PI,10,4,'#ff481f','#ffde93')
  if(!reduced&&j%2)shard(c,(r-10)*Math.cos(a),(r-10)*Math.sin(a),a+3,3+Math.sin(j+t)*2,1.3,'#ff7b32','#fff4a8')
 }
 c.beginPath();c.arc(0,0,r-9,-tau/4,tau*(.75-Math.max(0,Math.min(1,left))))
 c.lineWidth=2.6;c.strokeStyle='#fff3ab';c.stroke()
 c.restore()
}

