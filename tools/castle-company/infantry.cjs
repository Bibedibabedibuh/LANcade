const {model,add,mix,ball,line,tube,bands,surface,bead,TAU}=require('./raster.cjs')
const {harness,shoulder,sword}=require('./rider.cjs')
const {sin,cos,PI,max,min}=Math
// Garment, trim / skin, face, implement, enchantment.
const {designs,insignia}=require('./regalia.cjs')
const units={
 1:'marine gold skin wizard orb spell',2:'midnight bronze bone cowl skull witch',3:'iron gilt skin greathelm axe',
 4:'green gilt skin hood bow',5:'moss bronze skin antler oak soul',6:'leather iron orc orc axe',
 7:'coal bronze bone skull sword',8:'ruby bronze orc goblin knife',9:'boot bronze skin ogre club',
 10:'hide bronze jade troll axe',11:'olive boot olive corpse claw',12:'teal silver mist ghost orb spell',
 13:'midnight gilt bone crown skull witch',15:'red bronze ruby horns fork glow',20:'marine steel skin soldier spear',
 21:'red bronze skin turban orb glow',24:'purple black blood demon claw ember',
 28:'teal silver skin hood storm spell',29:'red gold skin braid lute',30:'saddle bronze skin miner hammer',
 31:'snow gilt skin veil cross soul',33:'black gold skin greathelm hammer',
 34:'teal gold skin hood bow',35:'iron gilt skin ogre club',36:'marine gold jade troll axe',
 gnoll:'leather iron fur dog mace',berserker:'coal bronze jade troll axe',ogre:'purple gilt skin ogre orb witch',
 twin:'green bronze orc twin club',iron:'black steel grey twin hammer',axeman:'ruby bronze orc orc axe',
 bonecaller:'midnight bone orc cowl skull soul',blade:'blood steel orc soldier sword',
 thrower:'moss bronze jade troll axe',mage:'red gold skin wizard orb glow'
}
function implement(hand,type,trim,gem,strike,lift){
 const rake=type==='axe'||type==='hammer'||type==='club'||type==='mace'||type==='scythe'
 const pitch=strike<0?(rake?.65:.47):[.36,.25,.12,-.08][strike]
 const q=(l,w=0,x=0)=>add(hand,x+l*pitch,l*cos(lift)-w*sin(lift),l*sin(lift)+w*cos(lift))
 if(type==='claw'){
  for(let i=-1;i<=1;i++)tube(q(1,i*2.7),q(10,i*3,-1),1.2,0,'bone')
  return
 }
 if(type==='sword'||type==='knife')return sword(hand,[cos(lift),sin(lift)],type==='sword'?32:21,'silver',trim)
 if(type==='lute'){
  ball(q(2),4,8,9,'saddle',18);bead(q(2,0,3),3,'ink')
  tube(q(5),q(29),2.4,1.8,'oak')
  ball(q(29),2,3,4,'gilt')
  for(let i=-1;i<=1;i++)line([q(-3,i,4),q(28,i,2)],.32,'teeth')
  return
 }
 const length=type==='spear'?36:type==='club'?26:29
 tube(q(-14),q(length),1.6,1.5,'saddle')
 line([q(-13,1.5),q(length-1,1.5)],.56,'sand')
 for(const h of [-12,6,length-6,length-4])tube(q(h),q(h+1.55),1.82,1.82,trim)
 if(type==='scythe'){
  const arch=[q(29,-3),q(30,8),q(24,18),q(15,21),q(6,23)]
  surface([q(23,1),...arch],'steel');line(arch,1,'silver')
  bead(q(27),3,'witch')
 }else if(type==='club'||type==='mace'){
  tube(q(9),q(30),2.1,6,'oak')
  for(const z of [21,27]){
   tube(q(z),q(z+2),6,6,'iron')
   for(let j=0;j<6;j++)tube(q(z,4*cos(j),4*sin(j)),q(z,9*cos(j),9*sin(j)),1.6,0,'silver')
  }
 }else if(type==='axe'){
  for(const i of [-1,1]){
   const edge=[q(35,i*10),q(32,i*13),q(24,i*14),q(17,i*11)]
   const pts=[q(30),...edge,q(23)]
   for(const s of [-1,1])for(let j=0;j<pts.length;j++)surface([q(27,5*i,3*s),pts[j],pts[(j+1)%pts.length]],j<3?'steel':'iron')
   line(edge,1.18,'silver')
   line([q(32,i*9),q(25,i*10),q(20,i*9)],.81,'gilt')
  }
  bead(q(27),3.1,trim)
 }else if(type==='hammer'){
  tube(q(26,-11),q(26,11),6,6,'iron',6)
  for(const i of [-1,1]){
   tube(q(26,9*i),q(26,12*i),7,7,'steel',6)
   tube(q(26,5*i),q(26,7*i),6.5,6.5,trim,6)
  }
 }else if(type==='spear'||type==='fork'){
  for(let i=type==='fork'?-1:0;i<=(type==='fork'?1:0);i++){
   const h=i?27:length
   tube(q(h-4),q(h,i*6),1.4,1.5,trim)
   tube(q(h,i*6),q(h+9,i*6),i?2:3,0,'silver',5)
  }
 }else{
  const c=q(32),power=strike===1||strike===2
  if(type==='storm'){
   for(let i of [-1,1])line([q(22),q(29,8*i),q(35,6*i),q(40,8*i)],1.4,'silver')
   line([q(39,1),q(34,-2),q(31,2),q(25,0)],1.6,'spell')
  }else if(type==='skull'){
   ball(c,5.1,4.8,5.9,'bone')
   for(const i of [-1,1])bead(add(c,i*2,4,0),1.6,'ink')
  }else if(type==='oak'){
   for(let i=-2;i<=2;i++)tube(q(25),q(35-i*i,i*4),3.25,.1,i%2?'leaf':'olive')
  }else if(type==='cross'){
   tube(q(31,-7),q(31,7),1.9,1.9,'gold');tube(q(28),q(38),2,2,'gold')
  }else{
   for(let i of [-1,1])line([q(26),q(31,i*6),q(37,i*4)],1.2,trim)
  }
  if(type==='orb')ball(c,5,5,5,'teal')
  bead(type==='skull'?q(37):c,power?5:type==='storm'?1.5:3.3,gem)
  if(type==='orb')bead(add(c,0,4,2),1.85,'spell')
  if(power)for(let i=0;i<5;i++)bead(q(33+8*cos(i*1.257),8*sin(i*1.257)),1,gem)
 }
}
function head(center,face,cloth,trim,skin,team,id){
 const q=(x,y,z)=>add(center,x,y,z)
 if(face==='greathelm'){
  harness(center,null,trim)
  for(let i of [-1,1]){
   tube(q(i*8,0,4),q(i*15,1,7),4,3,'bronze')
   tube(q(i*15,1,7),q(i*16,2,15),3,0,'bone')
  }
  return
 }
 const ogre=face==='ogre'||face==='twin',skull=skin==='bone',elf=face==='hood'||face==='braid'
 const hood=/hood|veil|ghost|cowl/.test(face),beast=/orc|troll|goblin|ogre|twin|dog|corpse|demon|horns/.test(face)
 const width=ogre?10:elf?7:8
 if(hood){
  ball(q(0,-2,1),10,10,12,cloth,18)
  tube(q(0,-3,6),q(0,-14,2),7,2,cloth)
  for(const i of [-1,1])tube(q(i*7,1,5),q(i*10,3,-13),3,5,cloth)
 }
 ball(center,width,8.2,10,skin,16)
 if(beast)ball(q(0,5,-4),width*.91,6,6,skin)
 if(face==='dog'){
  tube(q(0,5,-3),q(0,16,-3),6,3,'sand')
  bead(q(0,16,-2),2.6,'ink')
 }else if(!skull)tube(q(0,7,2),q(0,face==='troll'?15:10,-3),1.5,2,skin)
 if(!hood&&!skull&&!ogre&&face!=='corpse'){
  const hair=elf?'blond':face==='wizard'?'snow':id==='berserker'?'ruby':'hair'
  ball(q(0,-2,5),width+1,8,6,hair)
  for(let i=-3;i<=3;i++)tube(q(i*2,-5,4),q(i*2.4,-9-i%2,-(elf?19:8)),3,1,hair)
 }
 for(const i of [-1,1]){
  const eye=skull||face==='ghost'||face==='demon'
  ball(q(i*3.35,7,1),skull?2.8:2,1.8,skull?2.7:1.55,'ink')
  bead(q(i*3.35,8.5,1),eye?1.38:.77,eye||beast?face==='ghost'?'spell':'glow':'teeth')
  tube(q(i*.7,8,2),q(i*7.4,5,4.5),1.2,1.5,beast?skin:skull?'bone':'hair')
  if(skull){
   for(let j=0;j<3;j++)tube(q(i*(j+1),7,-5),q(i*(j+1),7,-8),.75,.65,'bone')
  }
  if(beast){
   tube(q(i*6,7,-7),q(i*7,11,face==='troll'?5:-1),1.7,.1,'bone')
   tube(q(i*6,0,2),q(i*(face==='goblin'?19:13),-4,9),3.3,0,skin)
  }
  if(/horns|demon/.test(face)){
   tube(q(i*6,0,6),q(i*14,-2,10),3.6,2.4,'black')
   tube(q(i*14,-2,10),q(i*12,-4,20),2.4,0,'bone')
  }
  if(hood)line([q(0,7,9),q(i*7,6,6),q(i*9,6,-3),q(i*11,7,-10)],.95,trim)
  if(['miner','wizard','antler','turban'].includes(face)){
   const hair=face==='miner'?'chestnut':'snow'
   tube(q(i*5,4,-3),q(i*2,11,-18),4,.72,hair)
   tube(q(i,10,-4),q(i*7,8,-8),1.7,.6,'beard')
  }
  if(face==='antler'){
   line([q(i*5,-1,6),q(i*12,-2,11),q(i*20,-1,14),q(i*22,2,20)],1.32,'bone')
   for(const j of [12,17])tube(q(i*j,-2,j-1),q(i*j,0,j+6),1.4,0,'bone')
  }
 }
 if(face==='braid'){
  for(let i=0;i<6;i++)ball(q(-6+i%2*2,-8,-i*4),3.7-i*.28,3,4,i===4?'gilt':'blond')
 }
 if(id===28||id===5)bands(center,[[3,10,10],[6,10.3,10.2,'team'],[7,10,10,trim]])
 if(face==='wizard'){
  bands(center,[[5,13,13],[6,14,14,trim],[7,10,10,cloth],[10,9,9,cloth],[11,8,8,trim],[17,5,6,cloth,-2],[23,1,1,cloth,-9]],12)
  for(const s of [-1,1]){
   line([q(s*9,8,6),q(s*5,7,10),q(s*3,3,14)],.7,trim)
   tube(q(s*4,5,-4),q(s*2,9,-21),2.6,.25,'teeth')
  }
  bead(q(0,11,7),2.3,team)
  line([q(-7,8,8),q(0,11,8),q(7,8,8)],.79,'gold')
 }else if(face==='crown'||face==='antler'||face==='braid'){
  bands(center,[[4,9,9],[7,9.5,9.5,trim],[8,7,8,trim]])
  if(face==='crown')for(let j=0;j<7;j++)tube(q(8*cos(j),8*sin(j),6),q(10*cos(j),10*sin(j),15),2,0,'gilt')
 }else if(face==='soldier'||face==='miner'){
  ball(q(0,0,6),10,10,7,'steel')
  bands(center,[[4,11,11],[5,11,11,trim],[7,10,10,'iron']])
  if(face==='miner')bead(q(0,10,7),3,'spark')
 }else if(face==='turban'){
  for(let j=0;j<3;j++)ball(q(0,0,6+3*j),11-j,11-j,4,cloth)
  bead(q(0,10,8),2.5,'glow')
 }else if(face==='troll'||face==='orc'){
  for(let i=0;i<6;i++)tube(q(0,i*2-6,9),q(0,i*2-11,14+sin(i)*3),2.6,0,id==='berserker'?'ruby':'dark')
 }
}
function wings(p,span,mat,rib,flap){
 for(let side of [-1,1]){
  const shoulder=add(p,side*span*.42,-3,span*.48+flap*.38)
  line([p,shoulder],2.65,rib)
  let last=p
  for(const [w,y,z] of [[.98,9,.31],[1,-10,.02],[.82,-23,-.13],[.52,-27,-.11],[.18,-19,-.18]]){
   const tip=add(p,side*span*w,y,span*z+flap*w)
   const mid=add(mix(last,tip,.46),-side*3,0,3)
   surface([shoulder,last,mid],mat);surface([shoulder,mid,tip],mat)
   tube(shoulder,tip,1.9,.75,rib)
   line([last,mid,tip],.91,rib)
   line([mix(shoulder,last,.7),mix(shoulder,mid,.77),mix(shoulder,tip,.72)],.68,rib)
   tube(tip,add(tip,side*1.6,-2,-2.5),1.3,0,'bone')
   last=tip
  }
  tube(shoulder,add(shoulder,side*4,4,5),2,0,'bone')
 }
}
module.exports=function infantry({id,lord,walk,step,strike,fall}){
 let [cloth,trim,skin,face,weapon,gem]=units[id].split(' ')
 if(lord)[,cloth,trim,weapon,,gem]=designs[lord]
 const hero=[1,2,3,4,5,28,29,30,33,34].includes(id),team=hero||id===7?'team':cloth
 const giant=face==='ogre'||face==='twin',bones=id===7,bow=weapon==='bow'
 const brute=giant||[3,33,24,6,'axeman','blade'].includes(id)
 const slim=face==='hood'||face==='braid'||bones
 const robe=['skull','storm','oak','cross','orb'].includes(weapon)
 const gait=walk?cos(step):0,hit=strike!==-1,reach=hit?[-4,-2,5,9][strike]:0
 const height=walk?-Math.cos(2*step)*1.12:hit?[-2,1,0,-2][strike]:0
 const wide=giant?18:brute?15:slim?10:12,waist=giant?14:slim?7:10
 const hip=giant?24:id===8?21:30,neck=hip+26+height+(giant?3:0)
 const lean=reach+(giant||id===11||id===8?6:1)
 if(fall){
  const a=fall*1.54,h=fall*fall
  model(([x,y,z])=>[x+sin(a)*(z-30)*.16,y*cos(a)-sin(a)*(z-29),max(1.4,z*cos(a)+y*sin(a)+h*9-6*sin(a*2))])
 }
 const belt=[0,0,hip+height]
 const scatter=bones?fall**2:0
 for(const i of [-1,1]){
  const foot=[i*(giant?11:7)+fall*i*5+scatter*i*11,i*(gait*(hero?13:8)+(walk?0:3))+max(0,reach)*(i<0?0:1),4+(walk?max(0,-sin(step)*i)*7:0)]
  const knee=[i*(giant?11:7),foot[1]*.6+4,hip*.53+foot[2]*.42]
  if(face!=='ghost'){
   tube(add(belt,i*waist*.6,0,0),knee,bones?1.8:giant?9:6,bones?1.2:4.2,bones?'bone':giant?skin:'coal')
   tube(knee,foot,bones?1.6:brute?5.8:4.7,bones?1.1:3.3,bones?'bone':brute?'iron':'boot')
   bead(knee,bones?2.3:brute?5.4:4,bones?'bone':brute?'steel':'leather')
   ball(add(foot,0,2,0),bones?2.7:4,giant?9:6.4,3.8,bones?'bone':brute?'black':'boot')
   if(!bones)tube(mix(knee,foot,.21),mix(knee,foot,.32),5.2,5.2,trim)
  }
 }
 if(robe||hero||id===20||id===13){
  const tail=({2:2,5:14,28:11,4:19,34:16,30:22,29:17})[id]??(robe?6:14)
  const p=(s,z,y)=>[s,-9+y+lean*z/neck,z]
  for(let i=-4;i<4;i++){
   const hem=j=>p(j*(id===2?5:4.4),tail+(id===2?6:1)*(Math.abs(j)%2)+(id===28?2*Math.abs(j):0),-10+sin(j*2+(walk?step-.7:0))*2-reach*.45)
   const a=hem(i),b=hem(i+1)
   surface([a,b,p((i+1)*2.8,neck,2),p(i*2.8,neck,2)],hero&&(Math.abs(i+.5)<1||id===1||id===3||id===33)?team:cloth)
   line([a,b],.92,trim)
   if(i===-1||i===1)line([a,p(i*2.8,neck,2)],.84,trim)
  }
 }
 if(bones){
  tube(belt,[0,lean,neck-9*scatter],2.4,2,'bone')
  for(let j=0;j<4;j++)bands([scatter*(j%2?7:-4),lean,hip+9+4*j],[[0,8+j,7],[2.12,8+j,7,'bone']],10)
  tube(add(belt,0,7+lean,10),add(belt,0,7+lean,22),1.2,2,'teeth')
  for(const s of [-1,1])line([add(belt,0,7+lean,20),add(belt,s*7,6+lean,24),add(belt,s*12,lean,22)],1.35,'bone')
  ball(belt,7,4,5,'bone')
  if(bow){
   tube([4,-7,34],[12,-12,56],4,5,'leather')
   for(let i=-1;i<=1;i++)tube([12+i*2,-12,56],[13+i*3,-14,66+i],1.7,.7,team)
  }
 }else{
  const hem=robe?(id===5?14:id===28?11:7)-hip:-7,fl=robe?17:waist+4
  bands(belt,[[hem,fl,fl*.8],[hem+2,fl,fl*.8,trim],[2,waist+2,8,robe&&id!==1?cloth:team],[5,waist+1,9,'boot'],[6,waist,9,trim],
   [17,wide+1,giant?14:10,giant?skin:cloth,lean*.68],[24,wide,10,giant?skin:cloth,lean],[28,7,7,trim,lean]],24,robe?.07:.02)
  bead(add(belt,0,9,4),2.4,'gold')
  line([add(belt,-wide*.7,7+lean,24),add(belt,0,11+lean*.7,17),add(belt,waist,4,6)],2,'leather')
  if(giant){ball(add(belt,0,3,12),14,11,13,skin);bands(belt,[[4,15,13],[9,16,14,'boot'],[10,16,14,trim]],12);bead(add(belt,0,14,7),3.7,trim)}
  if(robe)for(let i=-2;i<=2;i++){
   const shift=walk?sin(step-i*.44)*1.8:reach*.19
   const x=i*6.4+shift,y=fl*.83*Math.sqrt(1-(i*.38)**2)
   line([add(belt,i*3,8-Math.abs(i),2),add(belt,x*.76,y*.88,hem*.62),add(belt,x,y,hem+1)],i===0?1.65:1.04,Math.abs(i)===1?trim:cloth)
  }
  if(bow){
   tube([6,-10,33],[12,-14,54],4.6,6,'saddle')
   tube([12,-14,53],[12,-14,56],6.1,6.1,trim)
   for(let i=-2;i<=2;i++){
    tube([6,-9,34],[12+i*2,-14,65+i],1,1.3,'oak')
    tube([11+i*2,-14,59+i],[13+i*2,-14,66+i],1.6,.6,team)
   }
  }
  if(id===30){tube([-12,-14,42],[12,-14,42],8,8,'leather');for(let i of [-1,1])tube([i*7,-14,42],[i*9,-14,42],8.3,8.3,'bronze')}
 }
 if(id===11){
  for(let j=0;j<4;j++)line([[-6,9+lean,hip+9+j*3],[1,11+lean,hip+8+j*3],[6,10+lean,hip+10+j*3]],.85,'bone')
 }
 if(id===12)for(let i=-4;i<5;i++){
  const h=walk?sin(i+step)*4:sin(i)
  tube([i*3,-8,26],[i*4+h,-19+h,3+h],4,0,i%2?'ice':'teal')
 }
 if(id===24)wings([0,-3,neck-6],42,'red','black',walk?gait*6:hit?-10:0)
 if(hero||bones){
  // Visible team cloth on the front and back, independently of class colours.
  const length=robe?hip-10:9
  for(const s of [-1,1]){
   const y=s*(robe?13:bones?4:10)
   surface([add(belt,-4,y,2),add(belt,4,y,2),add(belt,5,y+s*4,2-length),add(belt,0,y+s*5,-length),add(belt,-5,y+s*4,2-length)],team)
   line([add(belt,-5,y+s*4,2-length),add(belt,0,y+s*5,-length),add(belt,5,y+s*4,2-length)],.68,trim)
  }
  if(bones){
   bands([0,lean,neck], [[-1,8,7],[3,9,7,'team'],[4,8,7,'bronze']])
   tube([0,lean-4,neck],[8,-13,neck-13],3.7,1,'team')
  }
 }
 if(id===35||id===36){
  for(const s of [-1,1])for(let n=0;n<3;n++)tube([s*wide,lean+n,neck],[s*(wide+7+n*2),lean+n*3-3,neck+11-n*2],2.65,.1,'gold')
  bands([0,0,hip],[[4,waist+1,10],[14,wide+2,14,'iron',lean*.7],[19,wide+3,14,'bronze',lean],[21,wide+3,14,'gold',lean]])
 }
 const headAt=[11*scatter,lean+2-9*scatter,neck+9+scatter*4]
 insignia(lord,headAt,wide,step,fall)
 if(face==='twin')for(let i of [-1,1])head(add(headAt,i*9,0,i*2),face,cloth,trim,skin,team,id)
 else head(headAt,face,cloth,trim,skin,team,id)
 for(let side of [-1,1]){
  const a=[side*wide,lean,neck-4]
  let hand=add(a,side*(7+fall*7),9-gait*side*8-fall*12,-17+fall*7),lift=robe?1.42:weapon==='lute'?.72:weapon==='sword'?.3:weapon==='spear'?1.36:1.43
  if(hit){
   const key=robe?[[0,-5,1.87],[5,1,1.41],[18,1,.61],[13,-9,.82]]:
    weapon==='spear'?[[0,-7,.69],[7,-5,.23],[16,-6,.12],[22,-7,.05]]:
    [[-9,1,2.2],[6,9,1.0],[17,0,.12],[20,-10,-.58]]
   if(side===1||weapon==='claw'){
    const [y,z,r]=key[strike]
    hand=add(a,side*(robe?10:5),y,z);lift=r
   }else hand=add(a,-3,9+reach,-12+reach)
  }
  if(id===34)for(let k=0;k<3;k++)tube(add(a,side*3,0,4),add(a,side*(10-k*2),-7,7+k*2),2,0,'gold')
  if(id===11&&!hit)hand=add(a,side*3,15+gait*side*6,-9)
  if(robe&&side>0&&!hit) {
   hand=add(a,12+fall*5,7-gait*4-fall*10,-15+fall*6)
   lift=1.65+gait*.06
  }
  if(bow){
   const front=hit?[18,24,26,19][strike]:14
   hand=[side<0?0:1,front-(side<0?0:hit?[12,23,8,8][strike]:9),neck-(hit?[11,7,7,11][strike]:16)]
  }
  const e=add(mix(a,hand,.54),side*5,-4,-4)
  tube(a,e,bones?1.65:brute?7:5,bones?1.6:brute?5:4,bones?'bone':beastArm(face)?skin:cloth)
  tube(e,hand,bones?1.5:brute?6:4.5,bones?1:3,bones?'bone':robe?cloth:brute?'iron':'leather')
  if(hero||bones)tube(mix(a,e,.37),mix(a,e,.77),bones?2.45:brute?6.6:5.2,bones?2.3:brute?6:5,team)
  if(!bones){
   tube(mix(e,hand,.69),mix(e,hand,.84),brute?4.8:4,brute?4.7:4,trim)
   shoulder(a,brute?'steel':id===28?'iron':id===12?'ice':robe&&id!==5?team:cloth,trim,giant?1.15:brute?1:.8)
   if(id===2||id===13||id===24||id==='iron')for(let k=-1;k<=1;k++)tube(add(a,side*4,k*4,4),add(a,side*11,k*7,12-Math.abs(k)*2),2.6,0,'bone')
   if(id===5||id===28)tube(mix(e,hand,.32),mix(e,hand,.68),5.5,5,'team')
   if(id===5)for(let k=-2;k<=2;k++)tube(add(a,0,k*2,4),add(a,side*10,k*3.5,8+k),3,0,k%2?'olive':'leaf')
   if(id===28)for(let k=0;k<3;k++)tube(add(a,side*4,0,k*2),add(a,side*(15-k*3),-4,9+k*2),2.1,0,'ice')
  }
  bead(hand,bones?2.8:brute?5:4,bones?'bone':brute?'steel':skin)
  if(bow&&side===-1){
   const q=(y,z)=>add(hand,z*.19,y,z)
   const tips=[q(hit&&strike===1?-12:-8,-23),q(-2,-14),q(0,-6),hand,q(-2,14),q(hit&&strike===1?-12:-8,23)]
   line(tips,1.6,'oak');line(tips.map(v=>add(v,0,1.5,0)),.72,trim)
   const draw=hit?[12,23,8,8][strike]:9
   line([tips[0],q(-draw,0),tips.at(-1)],.48,'teeth')
   if(strike<2){line([q(-draw,0),q(26-draw,0)],1,'oak');tube(q(26-draw,0),q(32-draw,0),2.3,0,'silver')}
  }else if(!bow&&(side>0||weapon==='claw'))implement(hand,weapon,trim,gem,strike,lift)
  else if(side<0&&[3,7,20,33,'blade'].includes(id)){
   const s=add(hand,-4,7,2)
   for(const [r,m] of [[13,trim],[11,hero?'team':'iron'],[4,trim]]){
    tube(s,add(s,-3+r*.1,5-r*.2,0),r,r,m,14)
   }
  }
 }
 model(null)
}
function beastArm(face){return ['orc','troll','ogre','twin','horns','goblin','corpse'].includes(face)}
module.exports.wings=wings
