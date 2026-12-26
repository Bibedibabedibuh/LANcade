import {attacks} from './hero-kit.js'
import {halo} from './indicators.js'
import {art} from './art.js'

const tau=Math.PI*2
function line(c,color,w,...path){
 c.beginPath()
 c.strokeStyle=color;c.lineWidth=w
 for(let i=0;i<path.length;i+=2)c.lineTo(path[i],path[i+1])
 c.stroke()
}
function oval(c,x,y,rx,ry,col){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill()
}
function star(c,x,y,tint){
 c.fillStyle=tint;c.fillRect(x-1,y-4,2,8);c.fillRect(x-4,y-1,8,2)
}
export function classStrike(c,f,u,own){
 const {x,y,to,r,shape,color}=f
 const dx=(to?.x??x)-x,dy=(to?.y??y)-y,len=Math.hypot(dx,dy)
 c.save()
 c.translate(x,y)
 c.globalAlpha*=(own?1:.55)
 c.lineJoin='round';c.lineCap='round'
 if(shape==='shatter'||shape==='growth'||shape==='break'||shape==='note'){
  const col=shape==='shatter'?'#d8fbff':color
  halo(c,0,-12,24,col,.6)
  if(shape==='note'){
   oval(c,0,-15-u*18,4,3,col)
   line(c,col,2,3,-15-u*18,3,-26-u*18,9,-22-u*18)
  }else if(shape==='break'){
   line(c,col,3,-2,-27,-7,-17,5,-18,-3,-9)
   line(c,'#fff',2,-8,-25,7,-10)
  }else for(let j=0;j<7;j++){
   const a=j*tau/7
   star(c,Math.cos(a)*u*24,Math.sin(a)*u*16-14,col)
  }
 }else{
  c.rotate(Math.atan2(dy,dx))
  if(shape==='arc'||shape==='cone'){
   const radius=shape==='arc'?r*.92:r*(.25+.75*u)
   for(let j=0;j<(shape==='arc'?1:3);j++){
    c.strokeStyle=color;c.lineWidth=j?2:4
    c.beginPath();c.arc(0,0,radius*(1-.18*j),-1.09,1.09);c.stroke()
   }
  }else if(shape==='crack'||shape==='quake'){
   const count=shape==='quake'?7:1
   for(let j=0;j<count;j++){
    c.rotate(tau/count)
    const l=shape==='quake'?r:Math.max(r,len)
    for(const [w,col] of [[6,'#39271c'],[2,color]])line(c,col,w,6,0,l*.38,-6,l*.65,5,l,-2)
    line(c,color,1.5,l*.41,-5,l*.61,-20,l*.78,-21)
   }
  }else if(shape==='roots'||shape==='ice'){
   for(let j=0;j<12;j++){
    c.rotate(tau/12)
    line(c,shape==='ice'?'#96edff':'#8aca65',3,r*u,0,r*u+7,2,r*u+15,-4)
   }
  }else if(shape==='chain'||shape==='vine'){
   const pts=[0,0]
   for(let j=1;j<8;j++)pts.push(len*j/8,(shape==='chain'?j%2?6:-4:Math.sin(j*1.6)*7))
   line(c,color,4,...pts,len,0);line(c,'#f7ffec',1,...pts,len,0)
  }else{
   const width=shape==='sun'?r:shape==='dash'?10:5
   c.globalAlpha*=.35;line(c,color,width,0,0,len,0)
   c.globalAlpha*=2.6;line(c,color,2,0,0,len,0)
   if(shape==='sun')line(c,'#fff7cb',4,len-8,-r,len,0,len-8,r)
  }
 }
 c.restore()
}
export function classFields(c,depth,t,hero,selected,now){
 const own=selected?.kind==='heroes'&&selected.id===hero.id
 for(const h of t.heroes){
  if(h.dead)continue
  if(h.flower){
   const {x,y}=h.flower
   depth?.anchor(c,x,y);halo(c,x,y,24,'#65ff86',.55)
   for(let j=0;j<3;j++)oval(c,x+Math.cos(j*tau/3)*5,y+Math.sin(j*tau/3)*5,4,4,'#67d995')
   star(c,x,y,'#ffe899')
  }
  if(h.tuned!=null){
   const b=t.buildings.find(o=>o.id===h.tuned)
   if(b){
    depth?.anchor(c,b.x,b.y);c.save();c.translate(b.x+19,b.y-23);c.rotate(now*.001)
    for(let j=0;j<8;j++){c.rotate(tau/8);line(c,'#ffcb71',3,4,0,7,0)}
    c.restore()
   }
  }
  if(own&&hero.id===h.id)for(const {x,y,time} of h.bones??[]){
   depth?.anchor(c,x,y)
   c.save();c.globalAlpha=Math.min(1,time);halo(c,x,y,17,'#bd73fe',.68)
   line(c,'#f6e1bb',3,-6+x,y-4,x+6,y+4);line(c,'#fff2d6',3,x-6,y+4,x+6,y-4)
   c.restore()
  }
 }
 for(const f of t.fields??[]){
  const {kind,x,y,time,d,r}=f
  if(kind==='sun'||kind==='pierce')continue
  depth?.anchor(c,x,y)
  c.save();c.translate(x,y)
  c.globalAlpha=(f.owner===hero.id?1:.7)*Math.min(1,(f.age??5)/5,time*2)
  const u=now*.005
  if(kind==='meteor'){
   oval(c,0,0,r*.5,r*.31,'#23160983')
   const z=Math.min(230,time*180)
   halo(c,0,-z,42,'#ff6100',.85)
   oval(c,0,-z,11,11,'#cc461d');oval(c,0,-z+2,7,7,'#ffde72')
  }else if(kind==='gust'){
   for(let j=0;j<7;j++){
    c.strokeStyle='#c1edff';c.lineWidth=2;c.beginPath()
    c.ellipse(0,-j*6,10+j*5,4+j*1.6,0,u*2+j,u*2+j+3.9);c.stroke()
   }
  }else if(kind==='tree'){
   halo(c,0,0,r,'#65dd74',.33)
   for(const [w,col] of [[11,'#382616'],[6,'#aa7449']])line(c,col,w,-9,3,1,-7,0,-34,15,-42)
   for(let j=0;j<10;j++){
    const a=2.4*j,px=Math.cos(a)*19,py=-39+Math.sin(a)*13
    oval(c,px,py,14,13,'#13392a');oval(c,px,py-2,12,10,j%2?'#307337':'#458f45')
    star(c,px-3,py-5,'#c8f89d')
   }
  }else if(kind==='gun'){
   oval(c,0,0,18,8,'#180f09aa')
   const row=Math.round(Math.abs(Math.atan2(d.x,-d.y))*4/Math.PI)
   if(d.x<0)c.scale(-1,1)
   c.drawImage(art.weapons,row*64,0,64,64,-26,-33,52,52)
  }else if(kind==='fuse'){
   oval(c,0,0,9,7,'#24190e')
   line(c,'#d7bd86',2,3,-4,9,-14);star(c,9,-14,'#fff9b4');halo(c,9,-14,18,'#ff761d',.9)
  }else{
   const tint=kind==='silence'?'#73baff':kind==='shards'?'#ffd28c':'#94e04e'
   halo(c,0,0,r,tint,.31)
   for(let j=0;j<8;j++){
    const a=tau*j/8
    line(c,tint,2,Math.cos(a)*r*.9,Math.sin(a)*r*.9,Math.cos(a)*r,Math.sin(a)*r)
   }
   if(kind==='shards')for(let j=0;j<16;j++){
    const dx=Math.cos(j*2.7)*(24+j*4),dy=Math.sin(j*2.7)*(24+j*4)
    line(c,'#472e14',4,dx-3,dy+2,dx+2,dy-5)
    line(c,tint,2,dx-3,dy+1,dx+2,dy-6)
   }
   if(kind==='trap')for(let j=-1;j<2;j++)line(c,'#f3d683',3,j*5,4,j*6,-6)
   if(kind==='poison')for(let j=0;j<10;j++)oval(c,Math.sin(j*5)*55,Math.cos(j*2)*44-((j*7+u*5)%20),3,3,tint)
  }
  c.restore()
 }
}
export function classStatus(c,a,x,y){
 if(a.level>=30){
  const color=attacks[a.k][3]
  for(let i=0;i<3;i++)star(c,x+10*(i-1),y+9+2*(i%2),color)
 }
 if(a.braced||a.bulwark)for(const j of [-1,1]){
  const offset=j*14
  line(c,a.bulwark?'#ffb25c':'#fff1c1',a.k===3?4:2,x+offset,y-5,x+offset,y+5,x+offset*.55,y+9)
 }
 if(a.root||a.frost)for(let j=-1;j<=1;j++){
  line(c,a.frost?'#bceaff':'#91c84b',3,x+j*6,y+4,x+j*8-2,y-2,x+j*9,y-9)
 }
 if(a.archer)line(c,'#e3bf81',2,x+8,y-18,x+15,y-10,x+8,y-3)
 if(a.defender)oval(c,x-7,y-6,6,8,'#c9bb9a')
 if(a.incantation){
  halo(c,x,y-22,19,'#cd84ff',.85);star(c,x,y-22,'#fff')
  line(c,'#da9cff',3,x-12,y+7,x-12+16*a.incantation,y+7)
 }
}
