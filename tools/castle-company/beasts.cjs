const {model,add,mix,ball,line,tube,bands,surface,bead,TAU}=require('./raster.cjs')
const {insignia}=require('./regalia.cjs')
const {wings}=require('./infantry.cjs')
const {sin,cos,max,PI}=Math
function chain(ps,rs,mat){
 for(let i=1;i<ps.length;i++)tube(ps[i-1],ps[i],rs[i-1],rs[i],mat)
}
function cart(walk,step,strike,fall){
 const h=14-fall*6+(walk?sin(step*2+.6)*.72:0),p=(x,y,z)=>[x,y,h+z-y*fall*.32]
 for(const i of [-1,1]){
  for(const s of [-1,1]){
   const y=15*s,w=(x,a,r)=>p(i*x,y+r*cos(a),r*sin(a))
   tube(p(i*13,y,0),p(i*18,y,0),10,10,'oak',16)
   tube(p(i*14,y,0),p(i*17,y,0),12,12,'iron',16)
   for(let j=0;j<4;j++){
    const a=PI*j/4+(walk?step*.125+.12:0)
    line([w(18,a,10),w(18,a+PI,10)],1.35,'saddle')
   }
   bead(p(i*19,y,0),3,'gilt')
  }
  tube(p(i*10,-22,5),p(i*10,21,5),5,5,'leather',4)
  tube(p(i*9,8,6),p(i*5,-1,22),3,3,'oak',4)
 }
 const release=[.12,-.07,.98,.38][strike]??fall*.8
 for(const i of [-1,1]){
  const tip=p(i*(34+release*3),-6+release*15+fall*i*21,21-fall*20)
  chain([p(0,20,23),p(i*22,14,22),tip],[4,3.2,1.3],'oak')
  line([p(i*4,22,25),p(i*22,15,24),tip],.94,'gilt')
  for(const n of [9,13,17])tube(p(i*n,-10,4),p(i*n,10,9),1.2,1.2,'bronze')
  line([tip,p(0,-25+release*36,18)],.72,'teeth')
  tube(p(i*4,-30,18),p(i*4,32,23),3,3,'saddle',4)
  line([p(i*4,-30,21),p(i*4,32,26)],.7,'bronze')
 }
 if(strike<2&&fall<.5){
  const shift=release*36
  tube(p(0,-25+shift,19),p(0,31+shift,25),1.6,1.6,'oak')
  tube(p(0,31+shift,25),p(0,42+shift,26),4.3,0,'silver',5)
 }
}
function serpent(step,walk,strike,fall){
 for(let k=0;k<3;k++){
  const radius=18-k*4
  for(let n=0;n<18;n++){
   const point=j=>[cos(j*TAU/18)*radius,sin(j*TAU/18)*radius-6,5+k*6]
   tube(point(n),point(n+1),5,5,n%4===0?'olive':'green')
  }
 }
 const thrust=[-6,-12,12,22][strike]??0
 const head=[walk?sin(step)*10:0,9+thrust+(walk?4*cos(step):0),51-42*fall-max(0,thrust*.66)]
 const p=(x,y,z)=>add(head,x,y,z)
 chain([[0,-5,18],[0,-9,24],p(0,-4,-10),head],[8,6,6,7],'moss')
 for(let i of [-1,1]){
  ball(p(i*7,-2,-6),7,4,12,'green')
  ball(p(i*9,1,-5),3,1,6,'sand')
  bead(p(i*9,2,-4),1.6,'ink')
 }
 ball(head,8,10,6,'olive');ball(p(0,4,strike===3?-6:-3),7,7,3,'sand')
 for(let i of [-1,1]){
  bead(p(i*5,6,3),2,'glow')
  tube(p(i*4,8,-1),p(i*4,10,-7),1.3,0,'bone')
  line([p(0,9,-3),p(0,15,-3),p(i*2,19,-2)],.65,'ruby')
 }
}
function crawler(scorp,step,walk,strike,fall){
 const mat=scorp?'bronze':'black',accent=scorp?'sand':'violet',top=19-fall*11
 const lunge=[-3,-7,4,10][strike]??0
 const p=(x,y,z)=>[x,y+lunge,top+z+(walk?sin(step+.7):0)-.44*lunge]
 ball(p(0,-12,4),13,18,12,mat,18);ball(p(0,8,0),11,11,9,mat)
 for(let i of [-1,1]){
  for(let j=0;j<4;j++){
   const stride=walk?step+PI*(j+(i+1)/2):0
   const dy=walk?5*sin(stride):0,dx=walk?cos(stride)*2:0
   const a=p(i*6,10-j*5,0),b=p(i*(22+dx),21-j*12+dy,10-fall*16)
   const tip=[i*(31+dx),24-j*16+dy+(j?0:lunge*1.25),2+max(0,dx*3)+9*fall+(j?0:Math.max(-lunge*2,0))]
   chain([a,b,tip],[3.4,2.35,.96],mat)
   bead(b,2.55,accent)
   bead(p(i*(j+1)*1.6,17-j*.33,3),1.32,'ember')
  }
  for(let j=0;j<4;j++)tube(p(i*3,-7-j*4,16),p(i*10,-2-j*4,11),1,1,accent)
  const l=[-5,-8,3,7][strike]??0
  if(scorp){
   const palm=p(i*16,24+l,0)
   tube(p(i*6,9,0),palm,3,4,mat);ball(palm,6,8,6,mat)
   for(let s of [-1,1])tube(add(palm,3*s,4,0),add(palm,2*s,14,0),3,.2,accent)
  }else tube(p(i*4,14,0),p(i*6,22+l,-6-l*.6),2.6,.2,'bone')
 }
 if(scorp){
  const hit=[-.15,-.3,.6,1][strike]??0
  let last=p(0,-21,6)
  for(let j=0;j<8;j++){
   const a=j*.48
   const next=p((walk?sin(step)*3:2)+fall*j*3,-20-16*sin(a)+hit*j*4,(12+4*j-12*cos(a)-hit*j*j*.36)*(1-fall*.86))
   tube(last,next,4.4-j*.23,4-j*.23,mat)
   bead(next,4.4-j*.25,j%2?accent:'leather')
   last=next
  }
  tube(last,add(last,0,9,-8),3,0,'ink')
 }
}
module.exports=function beast({id,lord,walk,step,strike,fall}){
 if(id==='ballista'){cart(walk,step,strike,fall);return insignia(lord,[0,-17,30-18*fall],15,step,fall)}
 if(id===17)return serpent(step,walk,strike,fall)
 if(id===25||id==='boar')return crawler(id==='boar',step,walk,strike,fall)
 const dragon=[18,19,26].includes(id),bear=id===23,rat=id===22,hell=id===14
 const mat=lord==='griffin'?'hide':({14:'coal',16:'wolf',18:'teal',19:'blood',22:'fur',23:'fur',26:'green'})[id]
 const light=lord==='griffin'?'teeth':({14:'blood',16:'mist',18:'ice',19:'ruby',22:'sand',23:'hide',26:'olive'})[id]
 const drop=fall*fall,thrust=[-4,-7,4,10][strike]??0
 const h=(dragon?28:bear?25:rat?14:21)+(walk?dragon?-sin(step-.61)*2.1:-cos(2*step)*1.55:0)-drop*(dragon?20:bear?13:rat?8:13)
 const p=(x,y,z)=>[x,y,h+z]
 if(fall){
  const a=drop*1.48
  model(([x,y,z])=>[x*cos(a)+(z-h)*sin(a),y,max(1,h-x*sin(a)+(z-h)*cos(a))])
 }
 ball(p(0,-2,2),bear?17:11,bear?25:22,bear?16:11,mat,20)
 ball(p(0,11,5),bear?17:12,14,bear?18:13,mat,20)
 if(dragon)wings(p(0,0,10),(id===18?43:48)*(1-.59*drop),light,mat,walk?sin(step-.35)*23:strike>=0?thrust*1.5:fall?-23:0)
 for(let i of [-1,1]){
  for(let s of [-1,1]){
   const side=bear?10:7,g=walk?i*s*cos(step):0
   const swing=walk&&!dragon?max(0,-i*s*sin(step)):0
   const foot=[i*(side+8*fall),s*(15+fall*9)+(dragon?-7+g*1.6:g*9),(dragon?10-7*fall:3)+7*swing]
   if(bear&&s===1&&strike>=0&&i===1){foot[1]+=12+thrust;foot[2]+=24-thrust}
   const knee=[i*(side+2),s*13+g*(dragon?1:6)-3,h*.61+swing*5]
   const root=p(i*side,s*12,5)
   tube(root,knee,bear?8:6,bear?6:3,mat);ball(root,bear?8:6,8,8,mat)
   tube(knee,foot,bear?5:3.3,bear?4:2.5,mat)
   ball(foot,bear?5:3.5,bear?7:4,3,dragon?light:mat)
   for(let j=-1;j<=1;j++)tube(add(foot,j*1.8,2,.8),add(foot,j*2.15,bear?9:6,-1.7),.98,0,dragon?'bone':'ink')
  }
  if(dragon)for(let k=0;k<4;k++)line([p(i*6,10-k*6,13),p(i*10,8-k*6,9),p(i*11,5-k*6,4)],.92,light)
  if(!rat&&!bear)for(let j=0;j<6;j++){
   const a=p(i*6,12-j*2,14-j)
   tube(a,add(a,(3+sin(j*3))*i,-7,hell?7+cos(j*2)*4:3+sin(j)*2),3.7,0,hell?j%2?'ember':'glow':light)
  }
 }
 for(let i of [-1,1])for(let n=0;n<6;n++){
  const a=p(i*(bear?12:9),10-n*4,(bear?12:9)-n*.46)
  tube(a,add(a,3*i,-7,-4-n%2*2),3.25,.25,n%2?light:mat)
 }
 if(!bear){
  let last=p(0,-17,4)
  for(let j=1;j<=7;j++){
   const next=p((walk?cos(step+j*.32):.8)*j*1.6,-17-4*j,rat?1-j:4-j*.9+4*sin(j*.8))
   const r=rat?2.1:dragon?6:5
   tube(last,next,max(rat?1.14:0,r*(1-(j-1)/8)),max(rat?1.14:0,r*(1-j/8)),rat?'skin':j>5?light:mat)
   last=next
  }
 }
 const head=p(fall*4,23+thrust+(dragon?5:rat?1:0),(dragon?17:bear?11:7)-max(0,thrust)*.64-drop*9)
 const q=(x,y,z)=>add(head,x,y,z)
 tube(p(0,9,6),head,11,7,mat,16)
 ball(head,10,10,10,lord==='griffin'?'snow':mat,18)
 insignia(lord,head,12,step,fall)
 if(dragon){
  for(let j=0;j<9;j++){
   const a=mix(q(0,-5,7),p(0,-15,11),j/8)
   tube(a,add(a,0,-6,9-j*.42),3,0,id===19?'glow':'bone')
  }
  for(const s of [-1,1]){
   line([p(4*s,12,12),q(7*s,-4,4),q(8*s,3,4)],1.9,light)
   if(id===26)for(let j=-1;j<2;j++)tube(q(s*7,0,3),q(s*17,-9,j*8+4),3,0,'olive')
  }
 }else if(!rat){
  for(let i=0;i<28;i++){
   const t=i*.72,r=7+sin(i*4)*2
   tube(q(cos(t)*r,-1,sin(t)*r),q(cos(t)*12,-7+sin(i*3),sin(t)*11-3),2.64,.15,i%3?mat:light)
  }
 }
 const bite=[1,5,10,2][strike]??1
 tube(q(0,6,-3),q(0,15,-3-bite),5.2,3.7,light)
 tube(q(0,6,0),q(0,17,-1),7,4,light)
 bead(q(0,17,0),3,dragon?mat:'ink')
 for(const i of [-1,1]){
  if(bear||rat){
   ball(q(i*8,-2,7),rat?5:4,2.7,5,mat)
   bead(q(i*8,0,7),2.3,rat?'skin':'coal')
  }else{
   tube(q(i*6,0,5),q(i*10,-7,15),4,0,dragon||hell?'bone':mat)
   tube(q(i*7,4,4),q(i*11,-2,10),2,0,light)
  }
  bead(q(i*6,7,3),1.55,dragon||hell?'glow':'ink')
  bead(q(i*6,8,3.7),.6,'spark')
  tube(q(i*4,12,-2),q(i*4,13,-7),1.1,0,'teeth')
 }
}
