import { TAU, sin, cos, clamp, colors, TEAM_SIZE, arena, at, lineup, ballStart, dist, mult } from './game.js'

const art = new Image()
art.src = './aces.webp'
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const $=id=>document.getElementById(id),canvas=$('pitch'),ctx=canvas.getContext('2d'),bg=document.createElement('canvas')
let c=ctx,W=0,H=0,dpr=1,R=0,Y=.84,X0=0,Y0=0,ar,cache='',scene=null,me=0,tick=0,fx=[],trail=[],shake=0,cin=null,mark=0
const ink='#070f22',lime='#d6ff00'
function box(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function shape(a,fill,line,lw=1,closed=true){
 c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
 if(closed)c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}
 if(line){c.lineWidth=lw;c.strokeStyle=line;c.stroke()}
}
function line(a,col,w=1){shape(a,null,col,w,false)}
function oval(x,y,r,h,fill,stroke,lw=1){
 c.beginPath();c.ellipse(x,y,r,h,0,0,TAU)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
function word(s,x,y,size,color,stroke=0,font='italic 900'){
 c.font=font+' '+size+'px '+(font=='bold'?'Arial':'Impact, Arial Black, sans-serif')
 c.textAlign='center';c.textBaseline='middle'
 if(stroke){c.lineJoin='round';c.lineWidth=stroke;c.strokeStyle=ink;c.strokeText(s,x,y)}
 c.fillStyle=color;c.fillText(s,x,y)
}
function glow(x,y,r,color){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');box(x-r,y-r,r*2,r*2,g)
}
let seed=123
function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
function local(s){c.save();c.transform(-s.y,s.x,-s.x,-s.y,s.x*s.d,s.y*s.d)}
function stadium(){
 c=bg.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);seed=201
 box(0,0,W,H,'#0e1931')
 let n=scene.num,vs=ar.v,min=Math.min(...vs.map(p=>p.y)),max=Math.max(...vs.map(p=>p.y)),w=Math.max(...vs.map(p=>p.x))*2,h=max-min
 Y=clamp(H/W*w/h*1.14,.76,.98)
 R=Math.min(W/(w+120),(H-58)/((h+112)*Y))
 X0=W/2;Y0=H/2-5-(max+min)*R*Y/2
 c.translate(X0,Y0);c.scale(R,R*Y)
 let poly=vs.flatMap(p=>[p.x,p.y]),span=Math.max(W/R,H/(R*Y))*1.3
 // Rows of supporters behind the boards
 for(let s of ar.sides){
  local(s)
  let col=colors[s.t<0?0:s.t],slope=n==2?1:Math.tan(Math.PI/n)
  shape([-s.w,0,s.w,0,s.w+span*slope,-span,-s.w-span*slope,-span],'#132548');c.clip()
  for(let j=0;j<span/13;j++){
   let y=-48-j*14
   box(-span,y+6,span*2,4,'#050e20')
   if(j%8==6){box(-span,y-3,span*2,7,'#405370');continue}
   for(let x=-span;x<span;x+=11){
    if(Math.abs(x%207)<14)continue
    let a=x+rnd()*3,b=y+rnd()*5,clr=rnd()<.42?col:['#425695','#9caac4','#e9ecff','#667db2','#253766'][Math.floor(rnd()*5)]
    box(a-4,b,9,7,clr);box(a-3,b-5,6,6,rnd()<.48?'#ac7556':'#f3bf98');box(a-3,b-7,6,3,rnd()<.8?'#141c36':clr)
    if(rnd()<.24){box(a-6,b-4,2,8,clr);box(a+5,b-4,2,8,clr)}
   }
  }
  box(-span,-span,span*2,span,'#09184399')
  // Reflections of the floodlights in the stands.
  for(let j=0;j<20;j++){
   let x=(rnd()-.5)*s.w*3,y=-60-rnd()*180
   glow(x,y,16,'#48bdffbb')
   shape([x-9,y,x-1,y-1,x,y-6,x+1,y-1,x+9,y,x+1,y+1,x,y+6,x-1,y+1],'#fffd')
  }
  for(let q of [-1,1]){
   for(let j=0;j<3;j++){
    let x=q*(s.w*.56+j*92),y=-66-j%2*47
    line([x,y+30,x-8,y-22],'#96a3b8',2)
    shape([x-8,y-22,x+21,y-17,x+39,y-22,x+43,y+8,x+24,y+12,x-4,y+6],col,ink,1)
    shape([x+17,y-15,x+8,y-3,x+17,y-4,x+14,y+6,x+29,y-8,x+21,y-8,x+24,y-14],'white')
   }
  }
  c.restore()
 }
 shape(poly,'#1a694b','#060f20',83);shape(poly,null,'#3b5276',75);shape(poly,null,'#101d36',69)
 for(let s of ar.sides){
  local(s)
  let blocks=Math.floor(s.w*2/92)
  for(let j=0;j<blocks;j++){
   let x=(j-(blocks-1)/2)*(s.w*2/blocks)
   if(s.t>=0&&Math.abs(x)<ar.g+28)continue
   box(x-43,-31,86,17,j%2?'#124ece':'#ffd93d')
   word(j%2?'KICKRING':'»  »  »',x,-22,13,j%2?'#fff':ink)
  }
  c.restore()
 }
 shape(poly,'#177c55','#80ebb4',22);shape(poly,'#229958','#156d46',18)
 c.save();c.clip()
 let sw=62
 for(let j=-12;j<12;j++)box(j*sw,-750,sw,1500,j%2?'#15935e':'#20a961')
 for(let i=0;i<26000;i++){
  let x=(rnd()*1100-550)*ar.scale,y=(rnd()*1100-550)*ar.scale
  box(x,y,1+rnd()*5,1+rnd()*2,rnd()<.5?'#002d2822':'#baff8c21')
 }
 let g=c.createRadialGradient(-60,-80,60,0,0,510*ar.scale)
 g.addColorStop(0,'#b3ff4a2d');g.addColorStop(.6,'#00452d03');g.addColorStop(1,'#002651aa');box(-650,-650,1300,1300,g)
 for(let j of [-1,1]){
  let x=ar.scale*j*310
  for(let d of [0,76,108])shape([x+280+d,-650,x+280+d+(d?14:62),-650,x-280+d+(d?14:62),650,x-280+d,650],'#fdffd812')
 }
 let white='#eaffebbc'
 if(n==2)line([0,-400,0,400],white,2.4)
 else for(let v of vs)line([0,0,v.x,v.y],'#edffdb36',1.8)
 oval(0,0,n==3?43:61,n==3?43:61,'#239257',white,3)
 oval(0,0,4,4,white)
 for(let v of vs)oval(v.x,v.y,19,19,null,white,2)
 for(let s of ar.goals){
  local(s)
  let w=ar.g,h=n==3?55:82
  if(n<6){c.beginPath();c.arc(0,h-19,34,.59,Math.PI-.59);c.strokeStyle=white;c.lineWidth=2;c.stroke()}
  line([-w-34,0,-w-34,h,w+34,h,w+34,0],white,2.5)
  line([-w-10,0,-w-10,32,w+10,32,w+10,0],white,2.3)
  oval(0,h*.72,3,3,white);c.restore()
 }
 c.restore();shape(poly,null,'#f3fff2',3)
 for(let s of ar.goals){
  local(s);let w=ar.g
  box(-w,-32,2*w,32,'#06162b');box(-w-5,-34,w*2+10,5,colors[s.t])
  box(-w-5,-30,2*w+10,30,colors[s.t]+'44');c.restore()
 }
 c.setTransform(dpr,0,0,dpr,0,0)
 // Stadium lights
 for(let x of [W*.09,W*.91])for(let y of [H*.155,H*.845]){
  let sign=(x<W/2?1:-1)*(y<H/2?1:-1)
  c.save();c.translate(x,y);c.rotate(-.53*sign);let z=Math.min(1,W/850)
  c.scale(z,z);box(-33,-17,66,34,'#0e1a34')
  for(let i=0;i<5;i++)for(let j of [-1,1]){
   box(-29+i*12,j*7-5,10,10,'#c7eaff');box(-27+i*12,j*7-4,6,8,'white')
  }
  c.globalCompositeOperation='lighter';glow(0,0,81,'#7cbeffbc');c.restore()
 }
 c=ctx
}
function obstacle(o){
 let r=o.r,lit=o.electric,col=lit?'#4efbff':'#ffb32e'
 let event=fx.find(f=>(f.type=='bump'||f.type=='zap')&&Math.abs(f.x-o.x)<2&&Math.abs(f.y-o.y)<2&&tick-f.born<240)
 let pulse=event?Math.max(0,1-(tick-event.born)/240):0
 c.save();c.translate(o.x,o.y)
 oval(4,6,r+4,r+2,'#06213688')
 if(lit){c.globalCompositeOperation='lighter';glow(0,-5,r*(1.9+pulse),'#08e1ff80');c.globalCompositeOperation='source-over'}
 oval(0,0,r+1,r+1,'#11192e',ink,2)
 oval(0,-4,r,r,'#394460',col,2)
 c.translate(0,-10+pulse*5)
 oval(0,0,r,r,'#1c2a43',ink,2)
 c.save()
 if(lit)c.rotate(tick*.001)
 for(let j=0;j<8;j++){
  c.rotate(TAU/8)
  shape([-r*.24,-r*.91,r*.24,-r*.91,r*.08,-r*.63,-r*.27,-r*.63],col)
 }
 c.restore()
 oval(0,0,r*.58,r*.58,pulse>.4?'#fff':lit?'#163978':'#26334a',col,1.8)
 if(lit){c.scale(r/20,r/20);shape([1,-10,7,-10,1,-2,7,-2,-6,11,-2,2,-7,2],'white')}
 else{oval(0,0,r*.27,r*.27,'#8293ac',ink,1.2);line([-3,2,3,-2],ink,2)}
 c.restore()
}
function net(s,amount=0,u=0){
 local(s)
 let w=ar.g,col=colors[s.t],stretch=x=>amount*43*Math.max(0,1-Math.abs(x-u)/(w*.96))
 c.lineCap='round'
 for(let i=0;i<=6;i++){
  let a=[]
  for(let j=0;j<=20;j++){let x=(j/10-1)*w;a.push(x,-3-i*(30+stretch(x))/6)}
  line(a,i==6?col:'#ffffff93',i==6?4:1.2)
 }
 for(let j=0;j<=20;j++){
  let x=(j/10-1)*w;line([x,0,x,-33-stretch(x)],'#e5fdffab',1.4)
 }
 line([-w,0,-w,-33,w,-33,w,0],col,6)
 line([-w,0,w,0],'#0007',7);line([-w,0,w,0],'white',4)
 for(let j of [-1,1])oval(j*w,0,5,5,'#fff',col,2)
 c.restore()
}
// Skin, shadow, hair and reflected light, in the same team order as aces.webp.
const styles=[
 ['#ffb879','#c9633e','#101438','#294ecd'],['#ffbf95','#c06a4b','#8b0b25','#ff3433'],
 ['#cb8146','#8c462e','#f6a71a','#fff28c'],['#ffcfad','#dc876e','#331749','#ad69ce'],
 ['#ffcda3','#cd7650','#bdd3ee','#fff'],['#ba6534','#763824','#34172a','#884343'],
 ['#ffc5a4','#d67259','#bb104d','#ff6081'],['#ffaa6c','#bd603d','#143529','#7cda62'],
 ['#ffc38e','#ca6642','#111843','#424cb3'],['#ffc898','#cd6b42','#9b2717','#ff6726'],
 ['#b56338','#7b382c','#e4c69d','#fff3c9'],['#f7a262','#ba583e','#4c1a17','#ab5234']
]
function head(k,keeper,stun,yell,wind){
 const [skin,shade,hair,shine]=styles[k]
 if(k===3||k===9){
  shape([-3,-9,-11,-16,-20,-14,-26,-4,-18,-9,-21,4+wind,-13,-2,-10,5,-4,-5],hair,ink,1.5)
  line([-7,-10,-14,-13,-20,-9],shine,2)
 }
 if(k===6)shape([-10,-8,-16,7,-9,6,-5,9,3,7,-1,-9],hair,ink,1.4)
 oval(0,-1,10,10,hair,ink,1.5)
 shape([-7,-7,8,-8,10,0,11,2,9,3,8,7,4,10,-4,7,-9,2],skin,ink,1.5)
 shape([-7,-6,8,-7,9,-3,1,-2,-2,3,4,9,-5,6,-8,2],shade)
 oval(-6,2,2.4,3,skin,ink,1)
 if(stun)line([-1,0,4,2,-1,3],ink,2)
 else{
  for(const x of [0,7]){
   c.save();c.translate(x,0);if(x)c.scale(.56,.9)
   shape([-2,-1,5,0,4,3,0,3],'white',ink,.8)
   oval(2.7,1.1,1.55,2.2,ink);oval(3,0,.65,.7,'white')
   line([-3,-3,5,-.4],ink,1.6);c.restore()
  }
 }
 if(k===11)line([5,3,9,3],'white',1.8)
 if(yell){oval(5,6,2.5,2.1,'#81222b',ink,1);line([3.5,5,6.6,5],'white',1)}
 else line([3,6,7,5],ink,1.3)
 if(k===2||k===10){
  for(let i=0;i<7;i++){
   let x=i*3-9,y=-6-4*sin(i*Math.PI/6),r=k===2?4:2.4
   oval(x,y,r,r,hair,ink,.8);line([x-2,y,x-1,y-2,x+1,y-2],shine,1.4)
  }
  if(k===10)line([-10,-1,-7,-4,-7,-2,-4,-5],'#ffd481',1)
 }else if(k===3||k===6||k===9){
  shape([-8,2,-12,-6,-8,-12,1,-14,9,-10,12,-2,6,-7,4,-2,2,-7,-3,-1,-3,-6],hair,ink,1.4)
  line([-9,-5,-5,-10,3,-11,7,-8],shine,2)
  if(k===6)for(let y of [-8,-5])line([-10,y,-6,y+1],'#ffda45',1.6)
 }else{
  let peak=k===1||k===7?5:0
  shape([-7,1,-14,-3,-10,-5,-18,-11,-9,-10,-14,-16-peak,-4,-12,-4,-17-peak,2,-13,8,-17,7,-12,15,-11,10,-7,13,-2,6,-6,5,-2,1,-6,-4,0,-4,-5],hair,ink,1.4)
  shape([-15,-10,-6,-9,-10,-13,1,-9,-6,-7],shine)
  shape([0,-14-peak,4,-10,11,-11,5,-8],shine)
 }
 if(k===0||k===5||k===8){
  let ribbon=k===0?'#29edff':colors[k]
  shape([-8,-5,-17,-5+wind,-25,-1+wind,-18,-1+wind,-24,5+wind,-9,-2],ribbon,ink,1.2)
  line([-10,-2,-5,-5,3,-6,9,-5],ribbon,3)
 }
 if(keeper)line([-10,-3,-5,-5,5,-6,13,-5],colors[k],2)
}
function athlete(p,k,keeper,charging){
 let [,,dx,,stun,dash,sp,kick]=p
 let [skin,shade]=styles[k],col=colors[k],kit=keeper?'#14233d':col
 let running=sp>25&&!dash&&!stun,phase=tick*.022+k,step=running?sin(phase):0
 let bob=running?Math.abs(step)*2.5:sin(tick*.004+k)*.6
 let strike=kick?sin(Math.min(1,kick/16)*Math.PI*.82):0
 c.save();c.lineJoin='round';c.lineCap='round'
 if(dx<0)c.scale(-1,1)
 if(stun){c.translate(0,-15-14*Math.abs(sin(stun/50*Math.PI)));c.rotate(stun>20?stun*.27:-1.45);c.translate(0,21)}
 if(dash){c.translate(0,-7);c.rotate(-1.06);c.translate(0,11)}
 c.translate(0,-bob)
 // The planted foot stays low while the opposite knee drives forward.
 for(let j of [-1,1]){
  let swing=step*j,up=running?Math.max(0,cos(phase)*j):0
  let knee=5*j+swing*8+up*6,ky=-9-up*5,foot=6*j+swing*13-up*10,fy=-2-up*8
  if(j===1&&strike){knee+=strike*8;ky-=strike*9;foot=7+strike*17;fy-=strike*21}
  if(j===-1&&charging){foot=-15;fy=-13}
  if(dash){knee=j*8;foot=j*6;fy=j>0?-1:-9}
  let leg=[4*j,-18,knee,ky,foot,fy]
  line(leg,ink,8);line(leg,j<0?shade:skin,5)
  line([knee,ky+1,foot,fy],kit,5);line([knee-1,ky,knee+1,ky],'white',2)
  line([foot-1,fy,foot+4,fy],ink,6);line([foot,fy+1,foot+4,fy+1],'white',1.4)
 }
 c.translate(0,-19);c.rotate(dash?.4:charging?-.28:strike?-.36*strike:running?.33:.08)
 function arm(j){
  let swing=step*j,elbow=j*12-swing*4,y=-7+swing*4,x=j*14-swing*8,handY=-1+swing*7
  if(keeper){x=j*18;handY=-17-7*strike;y=-10}
  if(strike&&!keeper||dash){x=j*20;y=-11;handY=-14+j*3}
  const a=[j*6,-13,elbow,y,x,handY]
  line(a,ink,7.5);line(a,j<0?skin:shade,4.8)
  line([j*6,-13,(j*6+elbow)/2,(-13+y)/2],kit,6)
  oval(x,handY,keeper?4.6:2.9,keeper?5.3:3,keeper?'white':skin,ink,1.3)
  if(keeper)line([x-3,handY+2,x+3,handY+2],col,2)
 }
 arm(1)
 shape([-7,-3,7,-3,10,5,2,7,0,4,-2,7,-10,5],keeper?col:'#172650',ink,1.7)
 line([-7,0,-8,4],'white',1.5)
 shape([-7,-16,5,-16,9,-12,6,-2,8,1,-8,1,-6,-5,-10,-12],kit,ink,1.8)
 shape([-8,-13,-3,-7,-5,-2,4,0,-7,0,-6,-6],'#08153980')
 line([-7,-13,-3,-15,2,-10,6,-14],keeper?col:'white',2.2)
 shape([2,-10,-2,-5,2,-5,0,-1,6,-7,3,-7,5,-10],keeper?col:k===8?ink:'white')
 arm(-1)
 c.translate(1,-23);c.rotate(running?-.15:0)
 head(k,keeper,stun,!!(strike||charging),sin(phase)*2)
 c.restore()
}
function player(p,k,i,t,lobby){
 let [x,y,dx,dy,stun,dash,sp]=p,active=i===0,isMe=k==me&&active,charging=t.charge>.05&&active
 c.save();c.translate(x,y);c.scale(1,1/Y)
 let z=clamp(1.02/R,.85,1.32)*(scene.num>=6?.8:1)/Math.pow(ar.scale,.35)
 c.scale(z,z)
 oval(1,3,16,6,'#031d27a3')
 if(active&&!lobby||isMe)oval(0,2,18,8,null,isMe?lime:'#fff9',isMe?3:1.4)
 if((dash||sp>220)&&!stun&&!reducedMotion.matches){
  c.save();c.translate(0,dash?-8:-18);c.rotate(Math.atan2(dy*Y,dx))
  for(let j=-2;j<=2;j++){
   let l=26+((tick*.23+j*13)%24),y=j*5
   shape([-l,y,-8,y-1,-3,y+1],j%2?'#ffffffcc':colors[k]+'bf')
  }
  c.restore()
 }
 if(charging){
  glow(0,-22,46,'#ffd609aa')
  for(let q=0;q<7;q++){let a=tick*.017+q*.9;line([21*cos(a),-20+24*sin(a),17*cos(a+.3),-20+20*sin(a+.3),27*cos(a+.6),-20+31*sin(a+.6)],'#fff15a',2)}
 }
 athlete(p,k,!active,charging)
 if(active&&(isMe||t.c>=2)){
  let h=(dash||stun?-50:-73)-(charging?5:0)
  if(isMe)shape([-8,h,8,h,0,h+9],lime,ink,1.8)
  let txt=lobby?'DU':t.c>=2?'×'+mult(t):''
  if(txt)word(txt,0,h-9,15,lobby?lime:'#ffdc4c',4,'bold')
 }
 if(charging){box(-17,-66,34,4,ink);box(-16,-65,32*Math.min(1,t.charge/.54),2,'#ffec36')}
 c.restore()
}
function football(x,y,r,angle){
 c.save();c.translate(x,y);c.rotate(angle)
 oval(0,0,r,r,'#fff',ink,r*.15);oval(-r*.08,-r*.05,r*.34,r*.34,ink)
 for(let i=0;i<5;i++){c.rotate(TAU/5);line([0,0,r*.76,0],'#465675',r*.074);shape([r*.64,0,r*.9,-.31*r,r,0,r*.9,.31*r],ink)}
 c.restore()
}
// The ball's current direction controls the vanishing point of the speed lines.
function speedLines(pos,k){
 const x=X0+pos.x*R,y=Y0+pos.y*R*Y
 c.save();c.translate(x,y)
 for(let i=0;i<64;i++){
  const a=i*TAU/64,dx=cos(a),dy=sin(a)
  let d=Math.min((dx>0?W-x:-x)/dx,(dy>0?H-y:-y)/dy)
  if(d<80)continue
  c.save();c.rotate(a)
  const length=d*(.07+.22*((i*.38197+tick*.0025)%1))
  shape([d-length,0,d+4,-i%5,d+4,2],i%3?'#ffffff66':(colors[k]||'#ffee44')+'a0')
  c.restore()
 }
 c.restore()
}
function addFX(e){
 let [id,type,x,y,k,v]=e
 if(type=='super'&&scene.ballCount==1)cin={born:performance.now(),k}
 if(type=='goal'&&scene.ballCount==1)trail=[]
 if(['goal','super','hit','blast','post','save'].includes(type))shake=type=='goal'?14:type=='hit'?7:4
 if(scene.ballCount>1)shake=Math.min(shake,5)
 let list={hit:v>1?'×'+v+' → ×1':'CRASH!',blast:'BAM!',save:'RETTUNG +2',post:'ABPRALLER!',super:'POWER!'}
 fx.push({type,x,y,k,v,born:performance.now(),text:list[type],a:Math.random()*TAU})
}
function sparks(f){
 let a=(tick-f.born)/1000,goal=f.type=='goal',lite=f.type=='dash'||f.type=='kick',h=a/(goal?1.2:lite?.23:.59)
 if(h>=1||h<0)return
 c.save();c.translate(f.x,f.y);c.globalAlpha=clamp(1.6-h*1.7,0,1)
 let col=f.type=='zap'?'#43faff':f.type=='bump'?'#ffbf2e':colors[f.k]||'#fff',r=1+Math.sqrt(h)*(goal?167:lite?27:57)
 if(h<.54)oval(0,0,r,r,null,'#fff9',(1-h)*4)
 for(let j=0;j<(goal?64:lite?6:15);j++){
  let z=f.a+j*2.4,d=r*(.45+(j%8)/10),x=cos(z)*d,y=sin(z)*d+(goal?110:22)*h*h
  line([x,y,x+cos(z)*11*(1-h),y+sin(z)*11*(1-h)],['white',col,'#ffeb33','#ff942b'][j%4],goal?5:3)
 }
 if(f.text)word(f.text,0,-39-h*42,Math.min(1,.65+h*3)*(f.type=='hit'?25:18),f.type=='save'?lime:'#ffe636',4)
 c.restore()
}
// Every panel crops its own atlas cell without stretching the drawing.
function closeUp(k,x,y,w,h,mirror,push=0){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
 c.translate(x+w/2,y+h/2);if(mirror)c.scale(-1,1)
 let side=Math.max(w,h)*(1+push)
 c.drawImage(art,k%4*400,Math.floor(k/4)*400,400,400,-side*.5,-side*.47,side,side)
 c.restore()
}
const moves=['Blitzschuss','Feuerstoß','Tigerpranke','Schattenstoß','Eislanze','Giftzahn','Sternenfall','Wirbelsturm','Polarlicht','Kometenstoß','Sturzflug','Donnerschlag']
function headline(label,x,y,w,h,color){
 c.save();c.translate(x,y)
 c.font='italic 900 '+h+'px Impact, Arial Black, sans-serif'
 c.scale(Math.min(1,w/c.measureText(label).width),1)
 word(label,0,h*.065,h,'#cc4221',h*.13)
 word(label,0,0,h,color,h*.06)
 c.restore()
}
function ribbon(goal,age){
 const k=goal?goal.k:cin.k,phase=goal?(age-.19)/1.62:age/.32
 if(k<0||!art.naturalWidth)return false
 if(phase<=0||phase>=1)return true
 const f=reducedMotion.matches?1:clamp(Math.min(phase,1-phase)*8,0,1)
 const w=W*1.08,h=Math.min(W*.32,H*(goal?.41:.26))
 const ballY=Y0+scene.b[1]*R*Y
 c.save();c.translate(W/2,goal?H*.5:ballY<H/2?H*.73:H*.27);c.rotate(-.055)
 c.scale(1,f);box(-w/2,-h/2-7,w,h+14,ink);box(-w/2,-h/2-3,w,h+6,'white')
 box(-w/2,-h/2,w,h,colors[k])
 const grad=c.createLinearGradient(-w*.1,0,w*.5,0)
 grad.addColorStop(0,'#030921ee');grad.addColorStop(.8,'#03102e77');grad.addColorStop(1,'#05174233')
 box(-w/2,-h/2,w,h,grad)
 for(let j=0;j<52;j++){
  const t=reducedMotion.matches?0:tick*.0013
  const x=w*((j*.634+t)%1-.5),y=h*((j*.413)%1-.5)
  shape([x,y,x+w*(.07+j%8*.03),y,x,y+1+j%3],j%4?'#ffffff30':'#ffffff77')
 }
 c.save()
 const border=[-w*.51,-h/2,w*.04,-h/2,-w*.06,h/2,-w*.51,h/2]
 shape(border,null,ink,14);shape(border,null,'white',7);c.clip()
 closeUp(k,-w*.51,-h/2,w*.55,h,false,reducedMotion.matches?0:phase*.15)
 c.restore()
 const title=goal?(goal.reb?'ABSTAUBER!':'TOR!')+' +'+goal.points:moves[k].toUpperCase()
 headline(title,w*.224,goal?-h*.06:0,w*.39,Math.min(w*.088,h*(goal?.56:.41)),'#ffdf36')
 if(goal){
  c.save();c.translate(w*.206,h*.295)
  c.font='bold '+h*.113+'px Arial'
  const label=scene.teams[k].name+'  •  '+scene.teams[goal.against].name+' −1'
  c.scale(Math.min(1,w*.39/c.measureText(label).width),1)
  word(label,0,0,h*.113,'white',4,'bold');c.restore()
 }
 c.restore()
 return true
}
function faceOff(){
 const n=scene.num,rows=n>6?2:1,cols=Math.ceil(n/rows)
 const h=Math.min(H*.56,W/cols*1.08*rows)
 const f=reducedMotion.matches?1:clamp(Math.min(2.5-scene.delay,scene.delay-.8)*6,0,1)
 c.save();c.translate(W/2,H/2);c.globalAlpha=f
 c.scale(1,.7+.3*f);c.rotate(-.04)
 box(-W,-h/2-6,W*2,h+12,ink)
 box(-W,-h/2-3,W*2,h+6,'white')
 for(let row=0;row<rows;row++){
  const count=Math.min(cols,n-row*cols),w=W*1.06/count
  for(let i=0;i<count;i++){
   let k=row*cols+i,x=(i-count/2)*w,y=(row-rows/2)*h/rows
   closeUp(k,x,y,w,h/rows,i>=count/2)
   if(i)line([x,y,x,y+h/rows],ink,4)
   if(k===me)box(x,y+h/rows-5,w,5,lime)
  }
 }
 if(rows===2)line([-W,0,W,0],ink,4)
 let size=Math.min(H*.16,W*.14)
 if(n===2)headline('VS',0,0,size*1.8,size,'#ffe148')
 headline(String(Math.ceil(scene.delay)),0,h/2,size,size*.8,'white')
 c.restore()
}
function draw(ts){
 requestAnimationFrame(draw);tick=ts
 if(!scene)return
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||h<80)return
 let key=[w,h,scene.num,scene.size,scene.obstacles,devicePixelRatio].join()
 if(key!=cache){
  cache=key;W=w;H=h;dpr=Math.min(devicePixelRatio,2)
  canvas.width=bg.width=Math.round(w*dpr);canvas.height=bg.height=Math.round(h*dpr)
  ar=arena(scene.num,scene.size,scene.obstacles);stadium()
 }
 let lobby=!scene.p,g=scene.goal,age=g?2.05-scene.delay:0,s=g?ar.goals[g.against]:null
 c.setTransform(dpr,0,0,dpr,0,0);c.save();shake*=reducedMotion.matches?0:.84
 let z=1+(g&&!reducedMotion.matches?.58*clamp(Math.min(age*4,(2-age)*3),0,1):0)
 let focus=g?at(s,g.u):{x:0,y:0}
 c.translate((Math.random()-.5)*shake-(z-1)*(X0+focus.x*R),(Math.random()-.5)*shake-(z-1)*(Y0+focus.y*R*Y))
 c.scale(z,z);c.drawImage(bg,0,0,W,H);c.translate(X0,Y0);c.scale(R,R*Y)
 let balls=scene.balls||Array.from({length:scene.ballCount},(_,i)=>{
  let pos=ballStart(i,scene.ballCount);return [pos.x,pos.y,-1]
 })
 let shots=balls.map((b,index)=>{
  let goal=g||b[8],age=goal?(g?2.05-scene.delay:1.15-b[7]):0
  let bulge=goal?Math.min(age*7,1)*(.6+.4*Math.cos(age*18)*Math.exp(-age*2)):0
  let pos=goal?at(ar.goals[goal.against],goal.u,-bulge*38-4):{x:b[0],y:b[1]}
  return {b,index,pos,goal,age,bulge}
 })
 for(let side of ar.goals){
  let hit=shots.find(q=>q.goal?.against===side.t)
  net(side,hit?.bulge||0,hit?.goal.u||0)
 }
 let figures=ar.posts.map(o=>({p:[o.x,o.y],o}))
 scene.teams.forEach((t,k)=>{
  let side=ar.goals[k]
  for(let i=0;i<TEAM_SIZE;i++){
   let home=lobby&&(i===1?at(side,0,15):lineup(side))
   let p=lobby?[home.x,home.y,-side.x*10,-side.y*10,0,0,0,0]:scene.p[k*TEAM_SIZE+i]
   figures.push({p,k,i,t})
  }
 })
 for(let {b,pos,index,goal} of shots){
 let path=trail[index]||[]
 if(goal)path=[]
 if(!lobby&&!goal&&!scene.paused&&!scene.end){
  let tail=path.at(-1)
  if(!tail||dist(tail,pos)>3)path.push({...pos,ts})
 }
 path=trail[index]=path.filter(t=>ts-t.ts<(b[3]?260:130))
 if(b[2]<0&&path.length>1){
  const col=colors[b[5]]||'#ff8b00'
  c.save();c.lineCap='round'
  for(let j=1;j<path.length;j++){
   const a=path[j-1],end=path[j],f=j/path.length
   if(dist(a,end)>100)continue
   const segment=[a.x,a.y,end.x,end.y]
   c.globalAlpha=f*.8
   if(b[3]){
    line(segment,col,32*f)
    line(segment,'#ffe950',18*f)
    let side=j%2?1:-1
    line([a.x-18*side,a.y+11*side,end.x,end.y],'#fffab5',1.8)
   }
   line(segment,'white',(b[3]?10:7)*f)
  }
  c.restore()
 }
 }
 figures.sort((a,b)=>a.p[1]-b.p[1]).forEach(({p,k,i,t,o})=>o?obstacle(o):player(p,k,i,t,lobby))
 for(let {b,pos,goal,bulge} of shots){
 c.save();c.translate(pos.x,pos.y);c.scale(1,1/Y)
 let rad=clamp(10/R,8,14)*(goal?1+bulge*.68:1)
 if(b[3]||goal||b[4]){glow(0,0,47,'#ffce17');oval(0,0,rad+4,rad+4,null,'#fffd88',2)}
 oval(1,5,rad+2,rad*.66,'#061b2b88');football(0,-2,rad,lobby?0:ts*.013)
 c.restore()
 }
 fx=fx.filter(f=>ts-f.born<1250);fx.forEach(sparks)
 c.restore()
 if(lobby)return
 if(!g&&scene.ballCount===1&&scene.b[3]&&!reducedMotion.matches) speedLines(shots[0].pos,scene.b[5])
 if(!g){
  let rows={}
  for(let {goal,age} of shots)if(goal){
   let side=ar.goals[goal.against],pt=at(side,0,64)
   let name=scene.teams[goal.k]?.name||'Eigentor',n=rows[side.t]||0
   rows[side.t]=n+1
   let msg=goal.points?name+' +'+goal.points:name+' −1'
   let x=clamp(X0+pt.x*R,88,W-88),y=clamp(Y0+pt.y*R*Y,22,H-22)
   c.save();c.globalAlpha=clamp((1.15-age)*5,0,1)
   word(msg,x,y+(y<H/2?1:-1)*n*25,clamp(W*.021,13,20),colors[goal.k]||'#fff',5,'bold')
   c.restore()
  }
 }
 if(cin&&!g&&!scene.paused){
  if(tick-cin.born>320)cin=null
  else if(!reducedMotion.matches)ribbon(null,(tick-cin.born)/1000)
 }
 if(g){
  if(!ribbon(g,age)){
   const size=Math.min(W*.135,H*.17)
   headline(g.k<0?'EIGENTOR!':(g.reb?'ABSTAUBER!':'TOR!')+' +'+g.points,W/2,H*.48,W*.86,size,'#ffdf23')
   word(scene.teams[g.against].name+' −1',W/2,H*.48+size*.76,Math.max(14,size*.24),'white',5,'bold')
  }
 }else if(scene.delay>.8&&art.naturalWidth)faceOff()
 else if(scene.delay>0)word(scene.delay<=.72?'LOS!':Math.ceil(scene.delay),W/2,H/2,Math.min(105,W*.18),lime,8)
}
requestAnimationFrame(draw)

function setFrame(next,id,reset) {
 if(reset){mark=0;fx=[];trail=[];cin=null;shake=0}
 scene=next;me=scene.teams.findIndex(t=>t.id===id)
}
function playEvents(audioFX){
 for(let e of scene.ev)if(e[0]>mark){addFX(e);audioFX(e[1]);mark=e[0]}
}
export { $, scene, me, setFrame, playEvents }
