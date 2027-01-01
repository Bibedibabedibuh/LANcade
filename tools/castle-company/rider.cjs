const {add,mix,ball,bead,bands,line,tube,surface,model}=require('./raster.cjs')
const {insignia}=require('./regalia.cjs')
const {sin,cos,PI}=Math
function harness(p,crest,trim,wind=0){
 const q=(x,y,z)=>add(p,x,y,z)
 bands(p,[[-12,8,7],[-7,11,11,'black'],[6,10,10,'iron'],[12,6,6,'steel'],[14,1,1,'silver']],12)
 for(let s of [-1,1]){
  line([q(s*9,8,-2),q(s*10,3,-4),q(s*8,-6,-6)],.8,'iron')
  line([q(s*8,6,6),q(s*5,4,11),q(0,0,14)],.7,'silver')
  for(let n=0;n<3;n++)bead(q(s*10.7,1-n*3,-5),.9,'gilt')
 }
 bands(p,[[-11,7,8],[-8,10,11,'iron'],[1,11,12,'steel'],[6,10,10,'steel'],[10,7,7,'steel'],[12,3,4,'iron']],12)
 bands(p,[[.5,11,12],[2,11.6,12.6,trim],[3,11,12,'gold']],22)
 for(const i of [-1,1]){
  surface([q(0,14,-2),q(i*9,8,-2),q(i*9,7,-9),q(0,13,-12)],'steel')
  line([q(0,14,-2),q(i*9,8,-2)],.65,'silver')
  line([q(0,13,-12),q(i*9,7,-9)],.6,trim)
  line([q(0,13,1),q(i*9,8,1)],1.5,'ink')
  for(let t=1;t<=3;t++)line([q(i*t*2.15,14.4-t*1.41,-4),q(i*t*2.15,13.89-t*1.41,-9+t*.46)],.58,'ink')
  bead(q(i*11,2,1.7),1.4,'gold')
 }
 line([q(0,13,1),q(0,10,7),q(0,4,13),q(0,-6,12)],1.45,trim)
 bead(q(0,12,3),1.7,'gold')
 if(crest){
  for(let i=-1;i<=1;i++){
   const tips=[q(i,-3,13),q(i*2,-10,19),q(i*3,-18,17),q(i*2+wind*.4,-25,10+wind*.6),q(i*2+wind,-31,5+i*3+wind)]
   for(let j=0;j<4;j++)tube(tips[j],tips[j+1],[2,3,3,2][j],[3,3,2,0][j],crest)
  }
  bead(q(0,-3,13),3,'gilt')
 }
}
function shoulder(p,mat,trim,r=1){
 const q=(x,y,z)=>add(p,x*r,y*r,z*r)
 bands(p,[[-9*r,6*r,7*r],[-6*r,8*r,8*r,mat],[-5*r,8.5*r,9*r,trim],[-3*r,8*r,9*r,mat],[-2*r,10*r,10*r,trim],[2*r,9.5*r,10*r,mat],[6*r,7*r,7*r,mat],[8*r,3*r,3*r,mat],[8.4*r,0,0,mat]],12)
 for(const s of [-1,1]){
  line([q(s*7,-5,2),q(s*9,1,2),q(s*6,7,2),q(0,10,2)],.64*r,trim)
  line([q(s*8,-5,-3),q(s*8.6,1,-3),q(s*6,6,-3)],.66*r,'coal')
 }
 for(const i of [-1,1])bead(q(i*6,7.4,0),r,'gold')
}
function sword(hand,v,reach,mat='silver',trim='gilt'){
 const q=(l,w=0,t=0)=>add(hand,t,v[0]*l-v[1]*w,v[1]*l+v[0]*w)
 tube(q(-7),q(6),1.6,1.6,'boot');bead(q(-7),2.3,trim)
 line([q(4,-8),q(6,-3),q(6,3),q(4,8)],1.45,trim)
 bead(q(6),2.8,trim)
 for(const i of [-1,1]){
  surface([q(6),q(6,i*3),q(reach-7,i*2.3),q(reach),q(reach-6,0,1.42)],i<0?'steel':mat)
  surface([q(6),q(6,i*3),q(reach-7,i*2.3),q(reach),q(reach-6,0,-1.42)],i<0?mat:'steel')
  line([q(8,i*3),q(reach-7,i*2.3),q(reach)],.43,'teeth')
 }
}
function mount({id,lord,walk,step,strike,fall}){
 const dark=id===27,elite=id===32||lord==='royal',coat=dark?'coal':elite?'grey':lord==='hire'?'chestnut':'slate',team=dark?'red':'team'
 const trim=dark||lord==='hire'?'bronze':elite?'gold':lord==='guard'?'silver':'gilt'
 const armor=dark?'black':elite?'silver':lord==='hire'?'iron':'steel'
 const sag=fall*fall*26
 const bounce=walk?-Math.cos(step*2)*1.4:strike===0?-1:0
 const base=37+bounce-sag
 const p=(x,y,z)=>[x,y,base+z]
 if(fall){
  const angle=fall*fall*1.52
  model(([x,y,z])=>[x*cos(angle)-(z-base)*sin(angle)-fall*11,y,Math.max(1.5,base+(z-base)*cos(angle)+x*sin(angle))])
 }
 ball(p(0,-6,1),15,31,16,coat,24)
 ball(p(0,14,2),14,15,17,coat,20)
 ball(p(0,-24,2),15,15,16,coat,18)
 for(let i=-2;i<=2;i++){
  const t=walk?sin(step-.6)*4:fall*5
  tube(p(i,-34,11),p(i*1.6+t,-43,0),3,3,'boot')
  tube(p(i*1.6+t,-43,0),p(i*2+t*1.5,-45+i,-24+sag),3,.2,'dark')
 }
 for(const i of [-1,1]){
  for(const j of [-1,1]){
   const f=walk?i*j*cos(step):0,h=walk?Math.max(0,-i*j*sin(step)):0
   const a=p(i*8,j*20-4,2)
   const b=[i*(10+fall*4),j*20-4+(j<0?-5:2)+f*5,19+7*h-12*fall]
   const ankle=[i*(10+fall*6),j*20-4+f*10+fall*j*16,6+10*h]
   tube(a,b,8.5,4,coat);ball(b,4.2,4.6,4.8,coat)
   tube(b,ankle,3.8,3,coat)
   tube(ankle,add(ankle,0,1,-2),3.7,3.9,'grey')
   tube(add(ankle,0,1,-2),add(ankle,0,2,-5.7),3.9,4.5,'boot')
   line([add(ankle,-3,4,-4.8),add(ankle,0,6,-5),add(ankle,3,4,-4.8)],.65,'steel')
  }
  const flap=[p(i*8,-23,14),p(i*15,-26,5),p(i*16,-29,-8),p(i*14,-10,-20+fall*8),p(i*15,2,-16),p(i*15,8,2),p(i*10,8,14)]
  for(let j=0;j<flap.length;j++)surface([p(i*17,-9,-3),flap[j],flap[(j+1)%flap.length]],team)
  line(flap,1.25,trim)
  const badge=(y,z)=>p(i*17.6,y-11,z-4)
  line([badge(0,-8),badge(0,7)],.82,trim)
  for(const s of [-1,1])line([badge(0,-5),badge(s*5,1),badge(s*5,4)],1,trim)
  bead(badge(0,6),1.9,'gold')
  line([p(i*6,30,0),p(i*13,23,1),p(i*14,16,6),p(i*15,10,12)],2,'leather')
  line([p(i*6,30,-1),p(i*14,22,0),p(i*15,13,8)],.68,trim)
  bead(p(i*13,24,1),2,trim)
  surface([p(i*10,26,2),p(i*6,28,-15),p(0,31,-18),p(0,31,5)],team)
  line([p(i*10,26,2),p(i*6,28,-15),p(0,31,-18)],1,trim)
 }
 const nod=walk?cos(step*2+.6)*2:[-1,2,1,-2][strike]??0
 const head=p(fall*11,32,19+nod-27*fall)
 const q=(x,y,z)=>add(head,x,y,z)
 tube(p(0,16,4),q(0,-3,4),13,8,coat,20)
 ball(head,8.6,10,12,coat,20)
 tube(q(0,5,0),q(0,13,-12),7,5.4,coat,14)
 ball(q(0,14,-12),6,5.5,5,'coal')
 for(let j=0;j<9;j++){
  const a=mix(q(0,-5,9),p(0,8,20),j/9)
  tube(add(a,0,2,-5),add(a,1,-8,6+(j%3)),5,0,'dark')
 }
 for(const i of [-1,1]){
  tube(q(i*5,0,7),q(i*8,0,18),3,.1,coat)
  bead(q(i*7.3,6,2),1.85,'ink');bead(q(i*8.4,6.6,2.4),.65,'gold')
  bead(q(i*3,18,-11),1.4,'ink')
  const crest=[q(0,7,12),q(i*7,8,7),q(i*4,12,2),q(i*4,17,-8),q(0,18,-7)]
  surface(crest,armor);line(crest,1,trim)
  line([q(0,7,12),q(0,13,3),q(0,18,-6)],.85,'silver')
  line([q(i*5,13,-12),q(i*6,17,-10),q(0,19,-9)],1.2,'bronze')
  line([q(i*6,0,8),q(i*8,4,6),q(i*8,8,3)],1,'iron')
  line([q(i*6,2,8),q(i*8,1,-4),q(i*6,11,-11),q(0,17,-9)],1.1,'leather')
  line([q(i*6,11,-11),p(i*16,19,13),p(i*7,13,25)],1.27,'saddle')
  line([q(i*6,11,-10),p(i*16,19,14),p(i*7,13,26)],.64,'gold')
  bead(q(i*6,11,-11),2.1,trim);bead(q(i*8,1,-4),1.5,'gold')
 }
 tube(p(-13,-20,18),p(13,-20,18),6,6,'saddle',16)
 for(const i of [-1,1]){
  tube(p(i*6,-20,18),p(i*8,-20,18),6.2,6.2,'leather')
  tube(p(i*12,-20,18),p(i*13,-20,18),6.2,6.2,'bronze')
  tube(p(i*12,-20,18),p(i*13.4,-20,18),3.7,3.7,'leather')
  bead(p(i*7,-26,19),1.16,'gold')
 }
 const l=fall*fall,lean=strike>=0?[-3,0,5,8][strike]:0
 model(([x,y,z])=>{
  const a=fall*1.63,h=z-base-14
  return [x*cos(a)+h*sin(a)+l*10,y-l*14,Math.max(1.3,base+14+h*cos(a)-x*sin(a)-l*14)]
 })
 bands(p(0,-3,13),[[0,10,9],[7,10,8,team],[10,11,9,trim],[12,11,9,'leather'],[24,15,10,armor,lean],[30,12,9,armor,lean],[32,9,8,trim,lean]])
 bands(p(0,-3+lean,30),[[-2,13,11],[-1,13,11,trim],[3,12,12,team],[4,10,10,trim]])
 ball(p(0,-4+lean,46),10,10,7,team)
 harness(p(0,-2+lean,44),lord==='hire'||lord==='guard'?null:team,trim,walk?sin(step-1)*3:strike>=0?-lean*.48:0)
 for(let j=0;j<3;j++)bands(p(0,-3+lean*.67,14+j*3),[[0,12,10],[1,12,10,'black'],[3,12,10,armor]],14)
 insignia(lord,p(0,-2+lean,44),14,step,fall)
 if(elite||dark)for(const i of [-1,1]){
  const start=p(i*8,-2+lean,48)
  for(let k=0;k<3;k++)tube(start,add(start,i*(8-k*2),-7+k*2,3+k*4),2.6,.2,dark?'black':'gold')
  line([q(0,5,11),q(i*6,7,8),q(i*5,12,0)],1,dark?'blood':'gold')
 }
 for(const i of [-1,1]){
  const knee=p(i*16,7,8),foot=p(i*18,5,-11+fall*6)
  tube(p(i*7,-4,17),knee,7,6,armor);bead(knee,6.2,armor)
  tube(knee,foot,5,3.6,armor);tube(mix(knee,foot,.21),mix(knee,foot,.28),5.2,5.2,trim);ball(foot,4,7,4,armor)
  line([p(i*18,-1,8),p(i*19,3,-14+fall*6),p(i*18,10,-10+fall*6)],.9,'bronze')
  const a=p(i*14,-3+lean,38-11)
  const hand=i<0?p(-6,13,25):strike<0?p(23,9,11+(walk?sin(step-.42)*2:0)):[p(21,-10,37),p(29,9,39),p(31,20,30),p(23,26,15)][strike]
  const e=add(mix(a,hand,.55),i*4,-5,-3)
  tube(a,e,6,4,armor);tube(e,hand,5,3.5,armor)
  tube(mix(e,hand,.68),mix(e,hand,.8),4.3,4.3,trim)
  shoulder(a,elite?'gilt':armor,elite?'silver':trim);bead(hand,4.5,armor)
  if(i<0){
   // A heater shield strapped to the rein arm.
   const s=(y,z,x=0)=>p(-20-x,y+5+lean*.5,z+17+fall*4+(walk?1.4*cos(step):0))
   const rim=[s(-10,10),s(0,13),s(11,10),s(10,-2),s(0,-16),s(-9,-2)]
   for(let j=0;j<6;j++)surface([rim[j],rim[(j+1)%6],s(0,1,4)],team)
   line([...rim,rim[0]],1.25,trim)
   line([s(-7,6,2.1),s(0,2,4.6),s(7,6,2.2)],1.3,'gold')
   line([s(0,9,2),s(0,2,4.6),s(0,-10,2)],1.1,'gold')
  }
  if(i>0)sword(hand,strike<0?[.74,-.67]:[[-.77,.64],[.55,.835],[.98,.19],[.86,-.51]][strike],33,elite?'gold':'silver',trim)
 }
 model(null)
}
module.exports={mount,harness,shoulder,sword}
