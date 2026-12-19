import { TAU, sin, cos, clamp, colors, TEAM_SIZE, arena, at, lineup, ballStart, dist, mult } from './game.js'

const art = new Image()
art.src = './art.jpg'
const $=id=>document.getElementById(id),canvas=$('pitch'),ctx=canvas.getContext('2d'),bg=document.createElement('canvas')
let c=ctx,W=0,H=0,dpr=1,R=0,Y=.84,X0=0,Y0=0,ar,cache='',scene=null,me=0,tick=0,fx=[],trail=[],shake=0,cin=null,mark=0,zoom=1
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
let seed=123,crash=null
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
  box(-span,-span,span*2,span,'#060d2477')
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
   box(x-41,-31,82,17,j%2?'#314799':'#caff12')
   word(j%2?'KICKRING':'»  »  »',x,-22,13,j%2?'#fff':ink)
  }
  c.restore()
 }
 shape(poly,'#177c55','#80ebb4',22);shape(poly,'#229958','#156d46',18)
 c.save();c.clip()
 let sw=62
 for(let j=-12;j<12;j++)box(j*sw,-750,sw,1500,j%2?'#239458':'#28a25e')
 for(let i=0;i<63000;i++){
  let x=(rnd()*1100-550)*ar.scale,y=(rnd()*1100-550)*ar.scale
  box(x,y,1+rnd()*4,1+rnd()*2,rnd()<.5?'#002d2830':'#baff8c2c')
 }
 let g=c.createRadialGradient(0,-50,60,0,0,510*ar.scale)
 g.addColorStop(0,'#b3ff4a24');g.addColorStop(.63,'#00452d03');g.addColorStop(1,'#00263188');box(-650,-650,1300,1300,g)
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
function player(p,k,i,t,lobby){
 let [x,y,dx,dy,stun,dash,sp,kick]=p,col=colors[k],active=i===0,isMe=k==me&&active,keeper=i===1
 c.save();c.translate(x,y);c.scale(1,1/Y)
 let z=clamp(1.03/R,.91,1.31)*(scene.num>=6?.87:1)/Math.pow(ar.scale,.35)
 c.scale(z,z)
 let step=sp>25?sin(tick*.021+i)*5:0,bob=sp>25?Math.abs(step)*.65:sin(tick*.004+i+k)*.7
 oval(1,3,15,6,'#031d27a3')
 if(active&&!lobby||isMe)oval(0,2,18,8,null,isMe?lime:'#fff9',isMe?3:1.4)
 if(t.charge>.05&&active){
  glow(0,-14,44,'#ffd609aa')
  for(let q=0;q<7;q++){let a=tick*.017+q*.9;line([20*cos(a),-14+22*sin(a),17*cos(a+.3),-14+18*sin(a+.3),27*cos(a+.6),-14+27*sin(a+.6)],'#fff15a',2)}
 }
 if(active&&(isMe||t.c>=2)){
  let h=-47-bob
  if(isMe)shape([-7,h,7,h,0,h+8],lime,ink,1.5)
  let txt=lobby?'DU':t.c>=2?'×'+mult(t):''
  if(txt){
   let nearBall=lobby&&Math.abs(x*R)<48&&Math.abs(y*R*Y+(h-9)*z*R)<47
   word(txt,nearBall?27:0,nearBall?h+6:h-9,15,lobby?lime:'#ffdc4c',4,'bold')
  }
 }
 if(active&&t.charge){box(-17,-44,34,4,ink);box(-16,-43,32*Math.min(1,t.charge/.54),2,'#ffec36')}
 if(stun){c.translate(0,-12-15*Math.abs(sin(stun/50*Math.PI)));c.rotate(stun>20?stun*.27:1.6);c.translate(0,13)}
 if(dash){c.translate(0,-8);c.rotate(dx>=0?1:-1);c.translate(0,11)}
 if(dx<0)c.scale(-1,1)
 c.translate(0,-bob)
 let skin=['#ffc792','#c8794c','#ffe0ac','#a45738'][(k+i)%4],hair=['#152042','#733526','#222039','#ffd244','#24335c'][(k*2+i)%5]
 c.lineCap='round';c.lineJoin='round'
 for(let j of [-1,1]){
  let u=5*j+step*j+(kick&&j==1?8:0),v=-1-Math.max(0,-step*j)-(kick&&j==1?6:0)
  line([4*j,-11,u,v],ink,7);line([4*j,-10,u,v],col,4)
  line([u,v,u+3,v],ink,5);line([u+1,v+1,u+4,v+1],'white',1)
  let ax=11*j-step*.6,ay=keeper?-23:-12+step*j
  line([6*j,-19,ax,ay],ink,7);line([6*j,-19,ax,ay],skin,4)
  if(keeper)oval(ax,ay,4,4,'white',ink,1.5)
 }
 shape([-7,-14,7,-14,8,-8,1,-7,0,-10,-1,-7,-8,-8],'#142143',ink,2)
 shape([-7,-22,7,-22,11,-18,8,-15,6,-16,7,-11,-7,-11,-6,-16,-9,-15,-11,-18],keeper?ink:col,ink,1.7)
 line([-6,-20,-6,-13],keeper?col:'#ffffffaa',2)
 shape([1,-21,-3,-16,1,-16,-1,-12,5,-18,2,-18,4,-21],keeper?col:'white')
 oval(0,-26,9.3,8.5,skin,ink,1.8)
 oval(-8,-25,2.7,3,skin,ink,1)
 if(stun)line([2,-28,6,-24,2,-24,6,-28],ink,1.5)
 else{
  oval(3,-26,1.7,2.5,ink);oval(7,-26,1.3,2,ink)
  line([0,-29,4,-28],ink,1.3);line([4,-22,6,-22],ink,1.3)
 }
 let style=(k+i)%3
 shape([-8,-24,-12,-30,-9,-30,-13,-35,-6,-34,-8,-39+style*2,-2,-36,3,-40+style*3,4,-36,11,-36,8,-33,12,-30,5,-30,2,-32,-3,-27,-3,-31],hair,ink,1.5)
 line([-8,-32,-4,-34,0,-33],'#fff4',1.5)
 if(active||keeper)line([-9,-29,-3,-30,7,-32],col,2.4)
 c.restore()
}
function football(x,y,r,angle){
 c.save();c.translate(x,y);c.rotate(angle)
 oval(0,0,r,r,'#fff',ink,r*.15);oval(-r*.08,-r*.05,r*.34,r*.34,ink)
 for(let i=0;i<5;i++){c.rotate(TAU/5);line([0,0,r*.76,0],'#465675',r*.074);shape([r*.64,0,r*.9,-.31*r,r,0,r*.9,.31*r],ink)}
 c.restore()
}
function addFX(e){
 let [id,type,x,y,k,v]=e
 if(type=='super'&&scene.ballCount==1)cin={born:performance.now(),k}
 if(type=='hit'&&v>1)crash={born:performance.now(),v}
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
function comic(goal,elapsed){
 if(!art.naturalWidth)return
 let age=goal?elapsed:(tick-cin.born)/1000
 let phase=goal?(age-.22)/.87:age/.42
 if(phase<=0||phase>=1)return
 let f=clamp(Math.min(phase,1-phase)*6,0,1),h=Math.min(W*.29,H*.38)*f,w=W*1.08
 c.save();c.translate(W/2,H*(goal?.43:.29));c.rotate(-.07)
 box(-w/2,-h/2-6,w,h+12,ink);box(-w/2,-h/2-3,w,h+6,lime)
 c.beginPath();c.rect(-w/2,-h/2,w,h);c.clip()
 if(goal)c.drawImage(art,785+phase*24,609,556,224,-w/2,-h*.60,w,h*1.2)
 else c.drawImage(art,0,582,761,145,-w/2-25*phase,-h/2,w+25,h)
 for(let j=0;j<52;j++){
  let x=((j*151+tick*2)%W)-W/2,y=((j*17)%h)-h/2
  line([x,y,x+(j%7)*24,y],'#fff6',1+j%2)
 }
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
 c.setTransform(dpr,0,0,dpr,0,0);c.save();shake*=.84
 let z=1+(g?.58*clamp(Math.min(age*4,(2-age)*3),0,1):0)
 let focus=g?at(s,g.u):{x:0,y:0}
 c.translate((Math.random()-.5)*shake-(z-1)*(X0+focus.x*R),(Math.random()-.5)*shake-(z-1)*(Y0+focus.y*R*Y))
 c.scale(z,z);c.drawImage(bg,0,0,W,H);c.translate(X0,Y0);c.scale(R,R*Y)
 let tension=g?Math.min(age*7,1)*(.6+.4*Math.cos(age*18)*Math.exp(-age*2)):0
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
 if(b[2]<0)path.forEach((a,i)=>{
  let f=(i+1)/path.length
  if(dist(a,pos)>300)return
  c.globalAlpha=f*.8
  oval(a.x,a.y,(b[3]?17:7)*f,(b[3]?17:7)*f,b[3]?'#ff8b00':'white')
  if(b[3])oval(a.x,a.y,9*f,9*f,'#fff86d')
 });c.globalAlpha=1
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
 if(cin&&!g)comic(false)
 if(crash&&!g&&tick-crash.born<560&&art.naturalWidth){
  let t=(tick-crash.born)/560,f=clamp(Math.min(t,1-t)*7,0,1)
  c.save();c.translate(W*.19-W*.45*(1-f),H*.2);c.rotate(-.08)
  let w=Math.min(W*.41,H*.54),h=w*.37
  shape([-w*.58,-h*.5,w*.54,-h*.5,w*.42,h*.5,-w*.58,h*.5],ink,'#ffb300',5)
  c.clip();c.drawImage(art,829,226,682,252,-w*.53,-h*.5,w*1.08,h)
  c.restore();word('×'+crash.v+' → ×1',W*.18,H*.2+h*.49,Math.max(20,w*.12),'#ffe225',5)
 }
 if(g){
  let font=Math.min(W*.138,H*.19)
  if(g.points==3)comic(true,age)
  else if(age<.08)box(0,0,W,H,'#fff9')
  let y=H*(g.points==3?.66:.49)
  c.save();c.translate(W/2,y);let pop=1+.22*Math.exp(-age*6)*sin(age*22)
  c.scale(pop,pop);word((g.reb?'ABSTAUBER!':g.k<0?'EIGENTOR!':'TOR!')+(g.points?' +'+g.points:''),0,0,g.reb||g.k<0?font*.73:font,'#ffdf23',10)
  word((g.k>=0?scene.teams[g.k].name+'   •   ':'')+scene.teams[g.against].name+' −1',0,font*.76,Math.max(14,font*.24),'white',5,'bold')
  c.restore()
 }else if(scene.delay>0)word(scene.delay<.72?'LOS!':Math.ceil(scene.delay),W/2,H/2,Math.min(105,W*.18),lime,8)
}
requestAnimationFrame(draw)

function setFrame(next,id,reset) {
 if(reset){mark=0;fx=[];trail=[];cin=null;shake=0;crash=null}
 scene=next;me=scene.teams.findIndex(t=>t.id===id)
}
function playEvents(audioFX){
 for(let e of scene.ev)if(e[0]>mark){addFX(e);audioFX(e[1]);mark=e[0]}
}
export { $, art, scene, me, setFrame, playEvents }
