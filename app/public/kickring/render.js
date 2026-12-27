import { TAU, sin, cos, clamp, colors, TEAM_SIZE, arena, at, lineup, ballStart, dist, mult } from './game.js'
import {teamPortraits,imageFor} from './portraits.js'
import {athlete} from './players.js'

let faces=[]
const stands=new Image()
stands.onload=()=>{cache=''}
stands.src='./stands.webp'
const reducedMotion=globalThis.LANcadeMotion
const $=id=>document.getElementById(id),canvas=$('pitch'),ctx=canvas.getContext('2d'),bg=document.createElement('canvas')
let c=ctx,W=0,H=0,dpr=1,pad=0,R=0,Y=.84,X0=0,Y0=0,ar,cache='',scene=null,me=0,tick=0,fx=[],trail=[],shake=0,cin=null,mark=0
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
 c=bg.getContext('2d');c.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr);seed=201
 box(-pad,-pad,W+2*pad,H+2*pad,'#0e1931')
 let n=scene.num,vs=ar.v,min=Math.min(...vs.map(p=>p.y)),max=Math.max(...vs.map(p=>p.y)),w=Math.max(...vs.map(p=>p.x))*2,h=max-min
 Y=clamp(H/W*w/h*1.14,.76,.98)
 R=Math.min(W/(w+154),(H-58)/((h+136)*Y))
 X0=W/2;Y0=H/2+5-(max+min)*R*Y/2
 c.translate(X0,Y0);c.scale(R,R*Y)
 let poly=vs.flatMap(p=>[p.x,p.y]),span=Math.max(W/R,H/(R*Y))*1.3
 // Tile the illustrated grandstand along each side, clipped at the corners.
 const crowd=stands.naturalWidth&&c.createPattern(stands,'repeat')
 if(crowd)crowd.setTransform(new DOMMatrix().translate(-365,-38).scale(.57))
 for(let s of ar.sides){
  local(s)
  let col=colors[s.t<0?0:s.t],slope=n==2?1:Math.tan(Math.PI/n)
  shape([-s.w,0,s.w,0,s.w+span*slope,-span,-s.w-span*slope,-span],crowd||'#234579');c.clip()
  let shade=c.createLinearGradient(0,-35,0,-300)
  shade.addColorStop(0,'#1b397b33');shade.addColorStop(1,'#02133da8')
  box(-span,-span,span*2,span,shade)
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
   const team=colors[s.t]||'#2662db'
   box(x-45,-32,90,20,j%2?'#1644ae':'#fffbea')
   if(j%2)word('KICKRING',x,-22,14,'white')
   else for(let offset of [-24,0,24]){
    const a=x+offset
    shape([a-10,-30,a+1,-30,a+11,-22,a+1,-14,a-10,-14,a,-22],team,ink,.7)
   }
  }
  c.restore()
 }
 shape(poly,'#177c55','#80ebb4',22);shape(poly,'#229958','#156d46',18)
 c.save();c.clip()
 // Sunlit grass with a painted blue shadow under the roof.
 let sw=72
 for(let j=-11;j<11;j++)box(j*sw,-750,sw,1500,j%2?'#36b867':'#41c36b')
 for(let i=0;i<12800;i++){
  const x=(rnd()*1100-550)*ar.scale,y=(rnd()*1100-550)*ar.scale
  const l=2+5*rnd()
  shape([x,y,x-l,y-l*.4,x-2,y-1,x+1,y-l*.6,x+2,y],rnd()<.5?'#00584128':'#f9ff9d38')
 }
 let g=c.createRadialGradient(-100,-115,40,0,0,530*ar.scale)
 g.addColorStop(0,'#f8ff702d');g.addColorStop(.58,'#05713d0a');g.addColorStop(1,'#0038667a')
 box(-680,-680,1360,1360,g)
 shape(poly,null,'#063d6747',46)
 for(let x of [-390,-365,-205,187,209,307]){
  let width=x===-365||x===209?92:12
  shape([x+390,-650,x+390+width,-650,x-390+width,650,x-390,650],'#fffcc914')
 }
 let white='#eaffebbc'
 if(n==2)line([0,-400,0,400],white,2.4)
 else for(let v of vs)line([0,0,v.x,v.y],'#edffdb36',1.8)
 oval(0,0,n==3?43:61,n==3?43:61,'#056b5638',white,3)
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
 for(const s of ar.goals)net(s)
 c.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr)
 const scale=clamp(Math.min(W/1100,H/760),.30,1.20)
 const inset=Math.min(W*.26,Math.max(160+53*scale,W*.14))
 const edge=clamp((H-h*R*Y)*.24,56*scale,H*.2)
 for(const x of [inset,W-inset]){
  floodlight(x,edge,scale)
  floodlight(x,H-edge,scale)
 }
 c=ctx
}
// The corner rigs are painted into the cached stadium. Their beams point
// toward midfield even on a tall screen, and fade before the centre spot.
function floodlight(x,y,scale){
 c.save();c.translate(x,y)
 c.rotate(Math.atan2(H/2-y,W/2-x)-Math.PI/2)
 c.scale(scale,scale)
 const length=Math.hypot(H/2-y,W/2-x)/scale*.87
 const beam=c.createLinearGradient(0,0,0,length)
 beam.addColorStop(0,'#e1faff75');beam.addColorStop(.24,'#c4f7ff26');beam.addColorStop(1,'#a8e7ff00')
 shape([-45,0,45,0,154,length,-154,length],beam)
 for(let j of [-1,1]){
  shape([j*32,0,j*40,0,j*130,length,j*103,length],beam)
  shape([j*10,0,j*15,0,j*30,length,j*14,length],beam)
 }
 // Steel truss, brackets, an angled hood and three staggered lamp banks.
 for(let j of [-1,1]){
  line([j*12,-145,j*12,-16],ink,7)
  line([j*11,-145,j*11,-16],'#7795bc',3)
  line([j*13,-55,j*36,-18],ink,6)
  line([j*13,-55,j*36,-18],'#729fcd',2)
  for(let n=0;n<4;n++)line([j*11,-24-n*28,-j*11,-52-n*28],'#95b3d9',2)
 }
 c.lineJoin='round'
 shape([-51,-20,-41,-30,42,-30,51,-20,46,19,40,25,-40,25,-46,19],'#112749',ink,3)
 shape([-51,-20,-41,-30,42,-30,51,-20],'#80a6d9',ink,1.7)
 line([-45,-24,44,-24],'#dbfaff',2)
 shape([-50,-19,50,-19,46,19,-46,19],'#175198','#b6ddff',2)
 for(let row=-1;row<=1;row++)for(let col=-3;col<=3;col++){
  const lx=col*(13.4-row*.48),ly=row*12
  oval(lx,ly,6.1,5.9,'#94ecff','#0c3268',1.7)
  oval(lx,ly+.5,4.6,4.3,'#fff')
 }
 c.globalCompositeOperation='lighter'
 glow(0,5,106,'#489fff9e')
 for(let j of [-1,1])glow(29*j,3,44,'#4fcaff8e')
 c.restore()
 // Optical streaks stay horizontal, independent of tower rotation.
 c.save();c.translate(x,y);c.scale(scale,scale)
 c.globalCompositeOperation='lighter'
 const dx=x<W/2?16:-16,dy=y<H/2?11:-11
 c.translate(dx,dy)
 shape([-89,0,-6,-2,0,-38,3,-2,89,0,4,2,0,38,-3,2],'#eefeffc7')
 shape([-33,-26,0,-2,31,-21,3,1,29,25,0,3,-26,20,-2,1],'#a2edff8a')
 glow(0,0,24,'#fbfff7')
 c.restore()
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
// The white goal line stays at y=0. Only the net behind the rigid frame
// follows the impact, with the mesh pinned to both posts and the crossbar.
function net(s,amount=0,u=0){
 local(s)
 const w=ar.g,col=colors[s.t],back=w-10,roof=-27,depth=47
 c.lineJoin='round';c.lineCap='round'
 const shade=c.createLinearGradient(0,-depth,0,1)
 shade.addColorStop(0,'#1c3462');shade.addColorStop(.58,'#101d39')
 shade.addColorStop(1,'#0e5b55')
 shape([-w,0,-w-3,roof,-back,-depth,back,-depth,w+3,roof,w,0],shade,ink,3)
 shape([-w,0,-back,-20,back,-20,w,0],col+'62')
 shape([-back,-depth,back,-depth,w+3,roof,-w-3,roof],'#abe2ff59')
 line([-back,-depth,back,-depth],col,6)
 line([-back,-depth+2,back,-depth+2],'#fff9',1)
 // Project a woven grid over the roof and the sloped back of the net.
 const cols=Math.round(w/4)*2,rows=9
 const points=[]
 for(let j=0;j<=rows;j++){
  const t=j/rows,row=[]
  for(let i=0;i<=cols;i++){
   const a=2*i/cols-1,x=a*(w-10*t)
   const hit=amount*Math.max(0,1-Math.abs(x-u)/50)**2*Math.min(1,(w-Math.abs(a*w))/9)
   const bend=hit*t*(2-t)*19
   row.push([x+(u-x)*hit*.4,-depth*t-2*(1-a*a)*sin(t*Math.PI)-bend])
  }
  points.push(row)
 }
 c.beginPath()
 for(let j=0;j<rows;j++){
  for(let i=0;i<cols;i++){
   const offset=(i+j)%2
   const a=points[j][i+offset],b=points[j+1][i+1-offset]
   c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])
  }
 }
 c.strokeStyle=amount?'#fff':'#cde9ffcc';c.lineWidth=1.3;c.stroke()
 for(let i=0;i<=cols;i+=4){
  const lane=[]
  for(const row of points)lane.push(...row[i])
  line(lane,'#c7e9ff80',.9)
 }
 if(amount){
  const rim=points[rows].flat()
  line(rim,col,3);line(rim,'white',1)
  c.globalAlpha=clamp(amount,0,1)
  glow(u,-depth,55,col)
  for(let i=0;i<11;i++){
   const a=Math.PI*(1+i/10),l=amount*(40+i%3*13)
   shape([u,-34,u+l*cos(a),-34+l*sin(a),u+4,-34],'#fff9')
  }
  c.globalAlpha=1
 }
 for(const j of [-1,1]){
  const x=w*j,b=back*j
  shape([x,0,b,-20,b,-depth,x+3*j,roof],col+'80')
  line([x,0,b,-20,b,-depth,x+3*j,roof],'#cbe6ff',2.4)
  line([x,0,b,-depth],col,2)
  shape([x-6,1,x+6,1,x+13,11,x,9],'#06132b44')
 }
 // White enamel, blue shadow edge and team tape.
 line([-w,0,w,0],'#eefaff',2.5)
 const frame=[-w,0,-w-3,roof,w+3,roof,w,0]
 line(frame,ink,9);line(frame,'#8cb0db',6.6)
 line([-w-1,0,-w-4,roof-1,w+2,roof-1,w-1,0],'white',4)
 for(let j of [-1,1]){
  const x=j*w
  line([x,-1,x+1*j,-8],col,6)
  line([x+3*j,roof,x-10*j,roof],col,6)
  oval(x,0,4,2.4,'white',ink,.8)
  const f=x+2*j
  shape([f-12,roof,f-2,roof-2,f,roof-11,f+2,roof-2,f+12,roof,f+2,roof+2,f,roof+9,f-2,roof+2],'#fffd')
 }
 c.restore()
}
function player(p,k,i,t,lobby){
 let [x,y,dx,dy,stun,dash,sp]=p,active=i===0,isMe=k==me&&active,charging=t.charge>.05&&active
 c.save();c.translate(x,y);c.scale(1,1/Y)
 let z=clamp(1.06/R,.84,1.28)*(scene.num>=6?.69:scene.num>2?.9:1)/Math.pow(ar.scale,.35)
 c.scale(z,z)
 // Cast two angled shadows in the light from the opposite corners.
 for(const j of [-1,1])shape([-8,1,7,0,25*j,12,30*j,18,22*j,20,14*j,13],'#092d5557')
 oval(1,3,18,6,'#031d27a3')
 const prefs=globalThis.lcPersonal||{}
 if(isMe?prefs.mark!==false:active&&!lobby)oval(0,2,18,8,null,isMe?lime:'#fff9',isMe?3:1.4)
 const motion=!reducedMotion.matches
 if(motion&&(dash||sp>210)&&!stun){
  c.save();c.translate(0,dash?-8:-24);c.rotate(Math.atan2(dy*Y,dx))
  for(let j=-3;j<=3;j++){
   const l=37+((tick*.22+j*21)%33),v=j*6
   shape([-l,v,-10,v-1.6,1,v+1],j%2?'#ffffffca':colors[k]+'bf')
  }
  c.restore()
 }
 if(motion&&(dash||sp>160||p[7])&&!stun){
  c.save();if(dx<0)c.scale(-1,1)
  for(let j=0;j<7;j++){
   const f=(tick*.004+j*.381)%1
   const x=-12-(dash?48:26)*f,y=2-(5+j%4*3)*sin(Math.PI*f)
   shape([x,y,x-5,y-5,x+1,y-2,x+4,y],j%2?'#e1ff80':'#14734a')
  }
  c.restore()
 }
 if(charging){
  glow(0,-35,60,'#ffb826c0')
  for(let j=0;j<8;j++){
   const f=motion?(tick*.004+j*.618)%1:.43
   const x=(j%2?1:-1)*(20+j%4*3),y=-f*62
   shape([x,y+12,x*.86,y-7,x,y-2,x*.83,y-25,x*1.12,y-1,x,y-4],j%3?'#fff785':'white')
  }
 }
 if(motion&&p[7]&&active){
  c.save();if(dx<0)c.scale(-1,1)
  c.translate(0,-34)
  const angle=-1.24+(13-p[7])*.025
  for(let j=0;j<3;j++){
   c.beginPath();c.arc(0,0,45+j*4,angle+j*.25,1.4-j*.31)
   c.arc(0,0,40+j*5,1.4-j*.31,angle+j*.25,true)
   c.fillStyle=j===1?'#fff':colors[k]+'af';c.fill()
  }
  c.restore()
 }
 // Keepers shuffle along the line facing the pitch. Only the replay turns
 // them toward a missed ball, without moving the simulated player.
 let dive=0,angle=0
 if(!active){
  const side=ar.goals[k]
  if(motion&&scene.goal?.against===k){
   const target=at(side,scene.goal.u,-45)
   const age=2.05-scene.delay
   dive=clamp(Math.min(age*5,scene.delay*3),0,1)
   dive*=2-dive
   dx=target.x-x;dy=target.y-y
   // At the end lines a straight dive would hide the face behind the ball.
   // Show a lateral reach past it, keeping the keeper upright in projection.
   if(Math.abs(side.y)>.95){
    dx=dx>0?-1:1
    angle=side.y<0?1.02:1.55
    if(side.y<0)c.translate(dx*30*dive,0)
   }else angle=clamp(1.18+Math.atan2(dy*Y,Math.abs(dx)),.6,1.65)
   dy=clamp(dy*.25,-10,10)
  }else if(Math.abs(side.x)>.1)dx=-side.x*10
  p=[x,y,dx,dy,stun,dash,sp,p[7]]
 }
 athlete(c,p,k,!active,charging,faces[k],tick,dive,angle)
 if(active&&(isMe||t.c>=2)){
  let h=Math.max((dash||stun?-65:-112)-(charging?5:0),18-(Y0+y*R*Y)/(z*R))
  if(isMe&&prefs.mark!==false)shape([-8,h,8,h,0,h+9],lime,ink,1.8)
  let txt=lobby&&prefs.mark!==false?'DU':t.c>=2?'×'+mult(t):''
  if(txt)word(txt,0,h-9,15,lobby?lime:'#ffdc4c',4,'bold')
 }
 if(active&&!lobby&&prefs.names)word(t.face?faces[k].name:t.name.slice(0,12),0,20,13,'#fff',3,'bold')
 if(charging){box(-18,-105,36,5,ink);box(-17,-104,34*Math.min(1,t.charge/.54),3,'#ffec36')}
 c.restore()
}
function football(x,y,r,angle){
 c.save();c.translate(x,y);c.scale(r,r)
 oval(0,0,1,1,'#fffcf4',ink,.14)
 c.save();c.rotate(angle)
 for(let i=0;i<5;i++){
  c.rotate(TAU/5);line([.28,0,.8,0],'#45435b',.07)
  shape([.64,0,.87,-.33,1,0,.87,.33],ink)
 }
 shape([.38,0,.12,.36,-.31,.22,-.31,-.22,.12,-.36],ink)
 c.restore()
 c.beginPath();c.arc(0,0,1,-.38,2.77);c.quadraticCurveTo(.47,.95,.93,-.37)
 c.fillStyle='#15388660';c.fill()
 oval(-.34,-.51,.24,.1,'#ffffffc0')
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
function closeUp(k,x,y,w,h,mirror,push=0){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
 c.translate(x+w/2,y+h/2);if(mirror)c.scale(-1,1)
 const gradient=c.createLinearGradient(-w/2,-h/2,w/2,h/2)
 gradient.addColorStop(0,ink);gradient.addColorStop(.68,colors[k]);gradient.addColorStop(1,'#fff')
 box(-w/2,-h/2,w,h,gradient)
 for(let j=0;j<20;j++){
  const y=h*((j*.712)%1-.5)
  shape([-w/2,y,-w/2,y+2+j%5,w/2,y-h*.3],'#ffffff80')
 }
 const pick=faces[k],photo=imageFor(pick)
 const side=Math.max(w,h)*(1+push)
 if(photo.naturalWidth){
  if(!pick.facesRight)c.scale(-1,1)
  c.drawImage(photo,-side*.5,-side*.5,side,side)
 }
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
 const k=goal?goal.k:cin.k,phase=goal?(age-.55)/1.34:age/.32
 if(k<0||!imageFor(faces[k]).naturalWidth)return false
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
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  // Extra stands keep the frame filled when panning to a goal at the edge.
  pad=Math.ceil(Math.min(w,h)*.14)
  bg.width=Math.round((w+2*pad)*dpr);bg.height=Math.round((h+2*pad)*dpr)
  ar=arena(scene.num,scene.size,scene.obstacles);stadium()
 }
 let lobby=!scene.p,g=scene.goal,age=g?2.05-scene.delay:0,s=g?ar.goals[g.against]:null
 c.setTransform(dpr,0,0,dpr,0,0);c.save();shake*=reducedMotion.matches?0:.84
 if(g&&!reducedMotion.matches){
  const f=clamp(Math.min(age*4.6,(2.05-age)*2.8),0,1),pan=f*(2-f),z=1+1.12*pan
  const focus=at(s,g.u,-21)
  const shift=(size,p,dir)=>clamp((1-z)*p+pan*(size*(.5+dir*.20)-p),(1-z)*size-pad*z,pad*z)
  c.translate(shift(W,X0+focus.x*R,s.x),shift(H,Y0+focus.y*R*Y,s.y))
  c.scale(z,z)
 }
 c.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake)
 c.drawImage(bg,-pad,-pad,W+2*pad,H+2*pad);c.translate(X0,Y0);c.scale(R,R*Y)
 let balls=scene.balls||Array.from({length:scene.ballCount},(_,i)=>{
  let pos=ballStart(i,scene.ballCount);return [pos.x,pos.y,-1]
 })
 let shots=balls.map((b,index)=>{
  let goal=g||b[8],age=goal?(g?2.05-scene.delay:1.15-b[7]):0
  let bulge=goal?clamp(age*7,0,1)*(.56+.44*Math.cos((age-.14)*19)*Math.exp(-Math.max(0,age-.14)*3)):0
  let pos=goal?at(ar.goals[goal.against],goal.u,-bulge*46-5):{x:b[0],y:b[1]}
  return {b,index,pos,goal,age,bulge}
 })
 for(const hit of shots)if(hit.goal)net(ar.goals[hit.goal.against],hit.bulge,hit.goal.u)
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
 if(globalThis.lcPersonal?.ball)oval(0,-2,rad+5,rad+5,null,'#ffe774',2.5)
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
 }else if(scene.delay>.8&&faces.every(p=>imageFor(p).naturalWidth))faceOff()
 else if(scene.delay>0)word(scene.delay<=.72?'LOS!':Math.ceil(scene.delay),W/2,H/2,Math.min(105,W*.18),lime,8)
}
requestAnimationFrame(draw)

function setFrame(next,id,reset) {
 if(reset){mark=0;fx=[];trail=[];cin=null;shake=0}
 if(!scene||scene.num!==next.num||next.teams.some((t,k)=>t.face!==scene.teams[k]?.face)){
  faces=teamPortraits(next.teams)
  faces.forEach(imageFor)
 }
 scene=next;me=scene.teams.findIndex(t=>t.id===id)
}
function playEvents(audioFX){
 for(let e of scene.ev)if(e[0]>mark){addFX(e);audioFX(e[1]);mark=e[0]}
}
export { $, scene, me, faces, setFrame, playEvents }
