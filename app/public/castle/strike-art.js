import {halo} from './indicators.js'
import {heroSize} from './units.js'

export const tau=Math.PI*2
export function stroke(c,ink,w,pts){
 c.strokeStyle=ink;c.lineWidth=w;c.beginPath()
 for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.stroke()
}
export function shard(c,x,y,angle,length,w,ink,glint){
 c.save();c.translate(x,y);c.rotate(angle)
 c.fillStyle=ink;c.beginPath();c.moveTo(-length*.45,0);c.lineTo(0,-w);c.lineTo(length,0);c.lineTo(0,w);c.fill()
 if(glint){c.fillStyle=glint;c.beginPath();c.moveTo(0,-w);c.lineTo(length,0);c.lineTo(-length*.4,0);c.fill()}
 c.restore()
}
// Blade tip in the four mounted-rider strike frames (tools/castle-company/rider.cjs).
// Local axes are right, forward and up, with the same pivot as the baked atlas.
const tips=[[21,-10-.77*33,37+.64*33],[29,9+.55*33,39+.835*33],[31,20+.98*33,30+.19*33],[23,26+.86*33,15-.51*33]]
export function bladeTip(angle,frame,size=heroSize){
 const a=Math.round((angle+Math.PI/2)*4/Math.PI)*Math.PI/4
 const [x,y,z]=tips[frame],s=size*1.38*.46/68.98
 return [(x*Math.cos(a)+y*Math.sin(a))*s,-size*.31-(.548*(y*Math.cos(a)-x*Math.sin(a))+.8365*(z-4))*s]
}
export function edgeGlint(c,angle,frame,size){
 const [x,y]=bladeTip(angle,frame,size)
 if(frame>0){
  const [a,b]=bladeTip(angle,frame-1,size)
  const len=Math.hypot(x-a,y-b)
  shard(c,x,y,Math.atan2(b-y,a-x),len*.76,1,'#91ceff54','#def9ffa3')
 }
 halo(c,x,y,5,'#b3deff',.7)
 shard(c,x,y,-.55,3,.65,'#d9faff','#fff')
}
// A single swept silhouette, tapering at both ends. The point of contact
// fixes its leading edge; it cannot enlarge the gameplay attack radius.
export function blade(c,reach,u,style=1){
 if(u>=1)return
 const d=Math.min(1,u*2.7),v=Math.max(0,(u-.21)/.79)
 const start=-1.05+v*1.96,end=.12+.99*(1-(1-d)**2)
 const rim=style===0?'#bfddf6':style===1?'#e4faff':'#ffeba0'
 c.save();c.globalAlpha*=(1-u*u)
 const r=reach*.91
 function band(offset,width,ink,alpha){
  c.save();c.globalAlpha*=alpha;c.fillStyle=ink;c.beginPath()
  for(const side of [0,1])for(let i=0;i<=26;i++){
   const t=side?1-i/26:i/26,a=start+(end-start)*t
   const w=Math.sin(Math.PI*t)**.73*(.48+t)
   const R=r+offset*w-side*width*w-3*(1-t)**3
   c.lineTo(Math.cos(a)*R,Math.sin(a)*R)
  }
  c.fill();c.restore()
 }
 if(style!==0){
  band(0,10,'#3774ab',.23);band(-1,5.3,'#67acd1',.46)
  band(-5.3,1.15,'#afebe4',.55)
 }
 band(1.1,2.4,style===0?'#74b9ee':'#db963e',.78)
 band(.4,1.5,rim,1)
 if(style===2){band(5,1.1,'#ffb537',.9);band(-9,1.2,'#ffd353',.95)}
 for(let i=0;i<(style===0?2:style===1?6:14);i++){
  const a=start+(end-start)*(i*.382%1),l=r+(i%3-1)*(2+i%4+u*5)
  shard(c,Math.cos(a)*l,Math.sin(a)*l,a+1.57,1+i%3,.53,i%2?rim:'#ffe093')
 }
 c.restore()
}
const chips={
 steel:['#ff852a','#fff2ad'],bone:['#ab8863','#fff4d1'],wood:['#65361c','#e7af60'],
 blood:['#721120','#e23925'],stone:['#554b46','#ccae8c'],ward:['#4788ef','#aaffff'],water:['#42a8dd','#c2fbff']
}
export function substance(track,wall,gore){
 if(wall||track?.tower)return 'stone'
 if(track?.ward)return 'ward'
 if(track?.pack==='ballista')return 'wood'
 if(track?.row===7||track?.pack==='bonecaller')return 'bone'
 if(track?.hero&&[0,3,8].includes(track.k)||[0,6,9,27].includes(track?.row))return 'steel'
 return gore?'blood':'stone'
}
export function contact(c,kind,x,y,u,angle,reduced,detail){
 const [ink,bright]=chips[kind]??chips.steel
 c.save();c.translate(x,y)
 if(reduced)u=.32
 c.globalAlpha*=1-u*u
 if(kind==='steel'||kind==='ward'){
  halo(c,0,0,16,bright,.72*(1-u))
  if(u<.5)for(let i=0;i<4;i++)shard(c,0,0,i*1.57+.27,8*(1-u*2),1.25,bright,'#fff')
 }
 if(kind==='water'||kind==='ward'){
  c.strokeStyle=bright;c.lineWidth=1;c.beginPath()
  c.ellipse(0,0,4+12*u,(4+12*u)*(kind==='water'?.38:.88),0,0,tau);c.stroke()
 }
 const n=reduced?2:detail?9:4
 for(let i=0;i<n;i++){
  const a=angle+Math.sin(i*15.3)*1.62,d=2+(12+i%4*4)*u
  const dx=Math.cos(a)*d,dy=Math.sin(a)*d*.65-36*u*(1-u)
  shard(c,dx,dy,a+(kind==='steel'?0:u*4),kind==='steel'?5-4*u:1.9,.6+(i%3)*.33,ink,bright)
 }
 c.restore()
}

