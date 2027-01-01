import {attacks} from './hero-kit.js'
import {halo} from './indicators.js'
import {cannon} from './artillery.js'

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
import {blade,shard,stroke} from './strike-art.js'

// Coordinates are local to the caster. A separate ground pass handles relief.
export function classStrike(c,f,u,own){
 const {x,y,to,r,shape,color}=f
 const dx=(to?.x??x)-x,dy=(to?.y??y)-y,len=Math.hypot(dx,dy)
 c.save();c.translate(x,y)
 c.lineJoin='round';c.lineCap='round'
 const n=f.sparse?6:12
 if(['shatter','growth','break','note'].includes(shape)){
  const col=shape==='shatter'?'#d8fbff':color
  halo(c,0,-12,24,col,.6)
  if(shape==='note'){
   oval(c,0,-15-u*18,4,3,col)
   line(c,'#fff2bc',1.5,3,-15-u*18,3,-26-u*18,9,-22-u*18)
  }else if(shape==='break'){
   for(let j=0;j<5;j++)shard(c,Math.sin(j*4)*u*13,-12-14*Math.cos(j*2)*u,j*2.7,7,2,col,'#fff6b8')
  }else for(let j=0;j<n;j++){
   const a=j*tau/n
   shard(c,Math.cos(a)*u*24,Math.sin(a)*u*16-14,a+u,6,2,col,'#fffef2')
  }
 }else{
  c.rotate(Math.atan2(dy,dx))
  if(shape==='arc')blade(c,r,u)
  else if(shape==='cone'){
   for(let j=0;j<3;j++){
    const d=r*(.25+.75*u)*(1-.18*j)
    for(let i=0;i<12;i++){
     const a=(i-5.5)*.167
     shard(c,Math.cos(a)*d,Math.sin(a)*d,a+1.6,d*.121,1.9-j*.42,j===1?'#e59e55':color,'#fffae7')
    }
   }
  }else if(shape==='crack'||shape==='quake'){
   const count=shape==='quake'?9:1
   for(let j=0;j<count;j++){
    c.rotate(tau/count)
    const l=(shape==='quake'?r*(.8+.2*Math.cos(j*8)):Math.max(r,len))*Math.min(1,.48+u*2)
    const pts=[6,0]
    for(let i=1;i<=8;i++)pts.push(l*i/8,5*Math.sin(i*17+j))
    for(const [w,col] of [[6,'#a97a47'],[4,'#29191c'],[1.2,'#ffab54']])stroke(c,col,w,pts)
    for(let i=2;i<=6;i+=2){
     const x=pts[i*2],y=pts[2*i+1],s=i===4?1:-1
     stroke(c,'#321d1b',2,[x,y,x+2,y+s*7,x+12,y+s*13])
     shard(c,x,y+s*9*u,4*i+u,3,2,'#63402a','#b89566')
    }
   }
  }else if(shape==='roots'||shape==='ice'){
   const ice=shape==='ice'
   for(let j=0;j<n+3;j++){
    c.rotate(tau/(n+3))
    const d=r*Math.min(1,.21+u*1.6),size=10+7*Math.sin(13*j)
    if(ice){
     shard(c,d-size,0,-.17,size,4,'#469ce9','#cbfcff')
     shard(c,d-size-3,3,.43,size*.67,3,'#4174ad','#93efff')
    }else{
     const path=[d*.55,0,d*.7,-4,d*.82,3,d-6,-3,d,0]
     stroke(c,'#362312',5,path);stroke(c,'#98a74b',2,path)
     shard(c,d-7,1,.75,9,3,'#258f41','#c7f879')
    }
   }
  }else if(shape==='chain'||shape==='vine'||shape==='thread'){
   const lightning=shape==='chain',vine=shape==='vine',s=lightning?Math.floor(u*5):u
   c.translate(0,-9)
   for(let k=0;k<(vine?1:2);k++){
    const pts=[0,0]
    for(let j=1;j<=n;j++){
     const d=len*j/(n+1),y=Math.sin(Math.PI*j/(n+1))*Math.sin(j*(lightning?23.5:.92)+s*6+k*2.6)*(k?5:9)
     pts.push(d,y)
     if(j%3===1){
      if(lightning){
       const h=(j%2?1:-1)*(6+3*Math.sin(j+k*3))
       stroke(c,'#a4dfff',1,[d,y,d+6,y+h,d+4,y+h*1.2,d+11,y+h*2])
      }
      if(vine)shard(c,d,y,j*2,9,3,'#285f23','#c8eb63')
      if(!lightning&&!vine)halo(c,d,y,9,'#a747ff',.7)
     }
    }
    pts.push(len,0)
    stroke(c,vine?'#41341a':lightning?'#506bffa0':'#41104e',k?2:5,pts)
    stroke(c,vine?'#78bf51':k?color:'#f8ffff',k?.85:1.75,pts)
   }
  }else{
   c.translate(0,-8)
   if(shape==='sun'){
    const a=len*Math.min(1,.34+u*1.9)
    const g=c.createLinearGradient(0,0,a||1,0)
    g.addColorStop(0,'#ffb04a00');g.addColorStop(.8,'#ffb84489');g.addColorStop(1,'#fff6b8')
    for(const s of [-1,1]){
     c.save();c.scale(1,s)
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(a*.7,r*.22,a*.48,r)
     c.quadraticCurveTo(a,r*.61,a,0);c.fillStyle=g;c.fill()
     c.beginPath();c.moveTo(a*.48,r);c.quadraticCurveTo(a,r*.61,a,0)
     c.quadraticCurveTo(a*.9,r*.55,a*.48,r);c.fillStyle='#fffbda';c.fill()
     for(let j=0;j<7;j++){
      const d=(j+.5)/8
      shard(c,a*(.8-.45*d*d+.1*Math.sin(j*23)),r*d,-.42,3+j%3,1,'#ef9824','#ffe685')
     }
     c.restore()
    }
    halo(c,a,0,23,'#ffbc52',.9)
    shard(c,a,0,0,12,2,'#fff07b','#fffdf1')
   }else{
    const dash=shape==='dash',wide=dash?12:5
    for(let j=-2;j<=2;j++){
     const y=wide*j*.39
     shard(c,len*.32,y,0,len*.68,wide*.18,color+'66',j?'#ffffdd6b':'#fffbd9')
    }
    if(!dash)halo(c,len,0,17,color,.85)
   }
  }
 }
 c.restore()
}

export function schoolPulse(c,f,u){
 const {x,y,school:k,artSkill:i,color,r}=f
 const tint=k===2?'#b460fe':k===5?'#7eff86':k===7&&i===2?'#ffbf6a':color
 const d=r*(.35+.65*Math.sqrt(u))
 c.save();c.translate(x,y)
 halo(c,0,0,d,tint,.24)
 for(let j=0;j<(f.sparse?6:12);j++){
  c.save();c.rotate(j*tau/(f.sparse?6:12)+u*.45);c.translate(d*.9,0)
  if(k===2){
   if(i===2&&j%2){
    shard(c,0,0,0,15,3,'#7658a3','#f6e0ff')
    stroke(c,'#e6b353',2,[-4,-5,-3,0,-4,5])
    halo(c,5,0,16,tint,.7)
   }else if(i===1)shard(c,0,0,0,d*.23,4,'#773497','#fffad1')
   else{
    for(const s of [-1,1])stroke(c,'#efddbd',2,[-4,4*s,4,-4*s])
    oval(c,0,0,3,4,'#efdac7');oval(c,1,1,1,1,'#481636')
    halo(c,0,0,i===2?18:9,tint,.63)
   }
  }else if(k===0||k===3){
   stroke(c,'#552b1d',4,[-3,-7,4,-6,7,0,4,6,-3,7])
   stroke(c,i===2?'#ffe9b2':tint,2,[-3,-7,4,-6,7,0,4,6,-3,7])
  }else if(k===5){
   for(let p=0;p<4;p++)shard(c,0,0,p*1.57,6,2,'#208553','#c4ffac')
  }else if(k===7){
   shard(c,0,0,1.57,d*.16,2,tint,'#fffaaf')
   if(i===1)star(c,-3,0,'#fff7dd')
   else shard(c,0,0,0,7,2,tint)
  }else shard(c,0,0,0,8,2,'#95522f','#ffd48b')
  c.restore()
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
   halo(c,0,-z,43,'#ff630d',.87)
   for(let j=0;j<12;j++){
    const a=2.4*j,px=Math.cos(a)*10,py=-z+Math.sin(a)*8
    shard(c,px,py,-1.57+.18*Math.sin(u+j),18+11*Math.cos(2*j+u),4,'#db340b','#ffb123')
    shard(c,px*.77,py,a+u,6,5,'#552625','#f66524')
   }
   halo(c,0,-z+7,12,'#ffc01b')
  }else if(kind==='gust'){
   for(let j=0;j<9;j++){
    const R=7+j*3.2,Y=-j*5,X=4*Math.cos(u+j*.4)
    for(let i=0;i<8;i++){
     const a=u*1.6+j+i*.49,dx=Math.cos(a),dy=Math.sin(a)
     shard(c,X+dx*R,Y+dy*R*.32,Math.atan2(.32*dx,-dy),R*.39,1.35,dy>0?'#64b4d8':'#567e9d88','#ddf9ffd9')
    }
    shard(c,X+Math.cos(u+j)*R,Y+Math.sin(u+j)*R*.4,u+j,3,1.5,'#695234','#bca167')
   }
  }else if(kind==='tree'){
   halo(c,0,0,r,'#65dd74',.32)
   c.lineJoin=c.lineCap='round'
   for(const [w,col] of [[7,'#34251a'],[4,'#81502a'],[1.4,'#e6ab55']]){
    c.save();c.translate(-w*.1,0)
    line(c,col,w,-21,4,-10,1,1,-9,-3,-18,1,-29,-6,-43)
    line(c,col,w*.75,18,6,6,2,2,-11,5,-18,18,-26,20,-38)
    line(c,col,w*.59,-6,9,0,0,0,-16,-15,-24,-19,-35)
    c.restore()
   }
   for(const [j,[cx,cy]] of [[-19,-34],[16,-36],[3,-47],[-8,-42],[0,-32],[22,-31],[-12,-50]].entries()){
    const x=cx+Math.sin(j+u*.44)*.9
    oval(c,x,cy,11,8,'#123b26')
    for(let i=0;i<18;i++){
     const a=i*2.39+j,d=Math.sqrt(i)*2.65
     const px=x+d*Math.cos(a),py=cy+d*Math.sin(a)*.74-2
     const light=px+py<x+cy-4
     shard(c,px,py,a+.2*Math.sin(u+i),4+i%3,2.7,light?'#548c37':'#175336',light?'#b2d761':'#408534')
    }
    if(j%2)star(c,x-4,cy-4,'#fff1a7')
   }
   halo(c,1,-17,9,'#94ff73',.95)
  }else if(kind==='gun'){
   oval(c,0,0,18,8,'#180f09aa')
   for(const x of [-9,9]){
    oval(c,x,-3,4,7,'#281816');oval(c,x,-4,3,6,'#a36b36');oval(c,x,-4,2,4,'#332832')
   }
   c.scale(61,61);cannon(c,Math.atan2(d.y,d.x),0)
  }else if(kind==='fuse'){
   oval(c,0,0,10,7,'#231713');oval(c,0,-3,8,7,'#4b4650');oval(c,-3,-5,3,2,'#a89a87')
   line(c,'#e4b770',2,3,-7,8,-11,11,-10)
   for(let j=0;j<5;j++)shard(c,11,-10,j*1.26+u,5,1,'#f16517','#fff5aa')
   halo(c,11,-10,14,'#ff721d',.9)
  }else{
   const tint=kind==='silence'?'#86caff':kind==='shards'?'#ffd28c':'#94e04e'
   halo(c,0,0,r,tint,.24)
   if(kind==='silence'){
    for(let j=0;j<10;j++){
     const a=j*tau/10+u*.14
     const x=Math.cos(a)*r*.77,y=Math.sin(a)*r*.49-12
     line(c,'#29407b',4,x-2,y+5,x-3,y-5,x+4,y,x-1,y+2)
     line(c,'#baeaff',1.45,x-2,y+5,x-3,y-5,x+4,y,x-1,y+2)
    }
   }
   if(kind==='shards')for(let j=0;j<16;j++){
    const dx=Math.cos(j*2.7)*(24+j*4),dy=Math.sin(j*2.7)*(24+j*4)
    shard(c,dx,dy,j*1.3,6,2,'#544436',tint)
   }
   if(kind==='trap'){
    oval(c,0,0,14,7,'#1b281d')
    for(let j=0;j<10;j++){
     const a=tau*j/10
     shard(c,Math.cos(a)*12,Math.sin(a)*6,a+Math.PI,7,2,'#6b5834','#deddac')
    }
    oval(c,0,0,4,3,'#90d53d');halo(c,0,0,12,tint,.65)
   }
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
