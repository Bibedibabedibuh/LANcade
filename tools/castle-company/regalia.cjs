const {add,tube,bead,ball,line,bands,surface}=require('./raster.cjs')
// Skeleton, costume, trim, implement, distinctive silhouette, stone.
const designs={
 bone:['ogre','midnight','bone','skull','ossuary','soul'],
 maw:[35,'hide','bronze','club','jaw','ember'],
 mortar:['mage','red','bronze','orb','mortar','glow'],
 eclipse:['iron','midnight','silver','hammer','crescent','witch'],
 tempest:[21,'marine','gilt','storm','pennon','spell'],
 aegis:['twin','marine','gold','mace','pavise','spell'],
 brood:[26,'green','gilt',null,'frill','soul'],
 ash:[19,'blood','gold',null,'flame','ember'],
 gale:[18,'marine','silver',null,'feather','spell'],
 fang:['gnoll','blood','iron','mace','jaw','glow'],
 vorr:['twin','blood','bronze','club','pennon','ember'],
 dask:['iron','iron','silver','hammer','anvil','spell'],
 rauk:['axeman','red','gilt','axe','flame','ember'],
 veyr:['bonecaller','green','bone','skull','spine','soul'],
 keld:['blade','indigo','gold','sword','fin','spell'],
 siv:['thrower','teal','silver','axe','feather','soul'],
 stone:['iron','slate','bronze','hammer','shale','glow'],
 weaver:['bonecaller','purple','silver','orb','web','witch'],
 pyre:['mage','blood','gold','orb','sunburst','ember'],
 reaper:['blade','black','silver','scythe','spine','witch'],
 hunger:['twin','olive','bone','club','jaw','soul'],
 abyss:['ogre','teal','gold','fork','crescent','spell'],
 siege:[27,'blood','gold','sword','fin','glow'],
 rage:[35,'red','black','axe','pennon','ember'],
 cinder:[21,'ruby','gold','orb','flame','glow'],
 sky:[36,'marine','gilt','bow','feather','spell'],
 warden:[3,'iron','gold','hammer','pavise','spell'],
 sun:[1,'snow','gold','orb','sunburst','glow'],
 falcon:[4,'teal','silver','bow','fin','spell'],
 griffin:[18,'sand','gold',null,'eagle','spark'],
 caller:[11,'midnight','bone','skull','veil','soul'],
 engine:['ballista','blood','gold',null,'engine','ember'],
 bonebow:[7,'coal','bronze','bow','quiver','soul'],
 wall:[7,'team','steel','sword','pavise','soul'],
 royal:[0,'team','gold','sword','fin','spell'],
 guard:[0,'team','silver','sword','pennon','spell'],
 hire:[0,'team','bronze','sword','plain','spark']
}
function insignia(name,origin,span,step,fall){
 if(!name)return
 const [,cloth,metal,,shape,gem]=designs[name]
 const {sin,cos,PI}=Math
 const p=(x,y,z)=>add(origin,x,y,z),wide=span>16
 const crown=(z,r,m)=>bands(p(0,0,z),[[0,r,r],[3,r+.5,r+.5,m],[4,r-1,r-1,metal]],12)
 function shard(a,b,w,m){
  const u=add(a,-w,0,0),v=add(a,w,0,0),c=add(a,0,w,0)
  surface([u,c,b],m);surface([c,v,b],metal);surface([u,v,b],cloth)
 }
 if(shape==='engine'){
  for(const s of [-1,1]){
   tube(p(s*12,0,1),p(s*17,0,26),1.2,1.1,metal)
   surface([p(s*17,0,25),p(s*27,-8,18),p(s*25,-14,8),p(s*15,0,15)],cloth)
   line([p(s*17,0,25),p(s*27,-8,18),p(s*25,-14,8)],1,metal)
  }
  return
 }
 if(shape==='ossuary'||shape==='frill'){
  crown(4,11,'gilt')
  for(let n=0;n<8;n++){
   const a=n*PI/4
   tube(p(11*cos(a),10*sin(a),6),p(15*cos(a),14*sin(a),22-n%2*9),2.85,0,metal)
  }
  bead(p(0,12,8),2.7,gem)
 }
 if(shape==='sunburst'||shape==='crescent'||shape==='web'){
  const r=wide?31:24,q=a=>p(sin(a)*r,-10,cos(a)*r)
  for(let j=-7;j<7;j++){
   const u=j*.28,v=u+.28
   if(shape==='crescent'&&Math.abs(u+.14)<.8)continue
   tube(q(u),q(v),2.35,2.35,metal)
   if(shape==='web')line([p(0,-12,-12),q(u),add(q(u),3*sin(u),0,8)],1.2,'violet')
   if(shape==='sunburst')tube(q(u),add(q(u),sin(u)*8,0,cos(u)*8),2.7,0,j%2?'gold':'glow')
   if(j%3===0)bead(q(u),2.4,gem)
  }
 }
 if(shape==='pennon'){
  const top=p(-span-8,1,30)
  line([p(-span,-7,-24),top],1.3,metal)
  bead(top,2.75,gem)
  const tip=p(-span-33,5,21+3*sin(step-.3))
  surface([top,tip,add(tip,-1,-3,-13),add(top,0,0,-12)],cloth)
  line([top,tip,add(tip,-1,-3,-13)],1,'gold')
 }
 if(name==='aegis'||name==='warden'){
  const q=(x,z)=>p(x-span-4,17,z-20)
  const rim=[q(-12,10),q(0,16),q(12,10),q(11,-7),q(0,-19),q(-11,-7)]
  surface(rim,cloth);line([...rim,rim[0]],2,metal)
  line([q(-10,6),q(0,-1),q(10,6)],2,'gold')
  line([q(0,11),q(0,-11)],1.5,'silver')
  bead(add(q(0,0),0,1.5,0),3,gem)
 }
 if(name==='hunger'||name==='stone'){
  for(const s of [-1,1])tube(p(s*12,6,0),p(s*24,3,19),4,.2,name==='stone'?'bronze':'bone')
 }
 if(name==='pyre'){
  for(let n=-2;n<=2;n++){
   const a=p(n*5,-3,8)
   tube(a,add(a,n*6,-8,21-2*Math.abs(n)),4.2,0,n%2?'ember':'gold')
  }
 }
 if(name==='gale'){
  for(const s of [-1,1])line([p(4*s,0,9),p(13*s,-3,21),p(12*s,-1,14),p(22*s,0,24)],2.3,'ice')
 }
 if(shape==='mortar'){
  // Paired brass tubes and an iron basket, separate from the wizard's hat.
  for(const s of [-1,1]){
   const a=p(s*13,-7,-19),b=p(s*27,-10,14)
   tube(a,b,5.6,6,'iron')
   for(const k of [1,3,5])tube(add(b,-k*s*.44,0,-k),add(b,-(k+1)*s*.44,0,-k-1),6.6,6.6,'gilt')
   tube(b,add(b,.5*s,0,1.3),4.4,4.4,'ink')
  }
 }
 if(shape==='fin'){
  for(let n=0;n<8;n++)tube(p(0,6-n*2,8),p(0,4-n*3,21-n*.6),2.8,1,cloth)
  line([p(0,6,21),p(0,-8,18),p(0,-17,16)],1.2,metal)
 }
 if(shape==='veil')bands(origin,[[-12,12,10],[4,12,10,cloth],[16,3,7,cloth,-6],[18,1,1,metal,-11]],10)
 for(const i of [-1,1]){
  const shoulder=p(i*(span+2),1,-12)
  if(shape==='eagle'||shape==='feather'){
   if(name==='siv')bead(p(i*7,0,10),2.6,'gilt')
   for(let j=0;j<4;j++)tube(p(6*i,-2,3-j*2),p(i*(12+j*3),-13,18-5*j),3,0,j%2?metal:'teeth')
   if(shape==='eagle')tube(p(0,12,0),p(0,20,-7),4,.5,'gold')
  }
  if(shape==='frill')line([p(0,0,9),p(i*14,2,17),p(i*19,-3,5)],2,'gold')
  if(shape==='jaw'){
   const a=p(i*(wide?22:14),14,-10)
   line([p(0,12,-12),a,p(i*(wide?18:11),6,1)],2.8,metal)
   tube(a,add(a,7*i,4,22),3.7,0,'teeth')
   for(let j=1;j<4;j++)tube(p(i*j*3,13,-12),p(i*j*3,14,-5+j),1.75,0,'bone')
  }
  if(shape==='pavise'||shape==='fin'){
   const t=p(i*(span+9),5,-6)
   surface([add(t,-8,0,5),add(t,0,0,10),add(t,8,0,5),add(t,0,0,-15)],cloth)
   line([add(t,-8,0,5),add(t,0,0,10),add(t,8,0,5),add(t,0,0,-15),add(t,-8,0,5)],1.5,metal)
   bead(add(t,0,2,2),2.6,gem)
  }
  if(shape==='shale'||shape==='anvil'){
   bands(shoulder,[[0,12,11],[8,14,12,'iron'],[10,14,12,metal],[13,10,10,'steel'],[15,0,0,'iron']],6)
   if(shape==='anvil')tube(add(shoulder,-11,0,12),add(shoulder,11,0,12),5,5,'silver',4)
  }
  if(['spine','ossuary','shale','flame','frill'].includes(shape)){
   for(let j=0;j<4;j++){
    const a=add(shoulder,0,5-j*4,2)
    const b=add(a,i*(18-j*2),-4,17+j*3+sin(step+j)*1.5)
    shard(a,b,3.8,shape==='flame'?(j%2?'ruby':'glow'):shape==='shale'?'slate':metal)
    if(j===0)bead(a,3,gem)
   }
  }
 }
}
module.exports={designs,insignia}
