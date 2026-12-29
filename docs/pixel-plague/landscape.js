// Pixel Plague • three fictional cartridge screens, drawn on a low resolution pixel grid.
const canvas=document.getElementById('screen')
const ctx=canvas.getContext('2d')
let g=ctx
const round=Math.round
function randomStream(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h))}
function grad(x,y,w,h,cols,vertical=true){
 const a=g.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0))
 cols.forEach((v,i)=>a.addColorStop(i/(cols.length-1),v))
 rect(x,y,w,h,a)
}
function light(x,y,size,c){
 const l=g.createRadialGradient(x,y,0,x,y,size)
 l.addColorStop(0,c);l.addColorStop(1,'#00000000')
 rect(x-size,y-size,size*2,size*2,l)
}
function disk(x,y,r,c){
 for(let dy=-r;dy<=r;dy++){
  const w=Math.floor(Math.sqrt(r*r-dy*dy))
  rect(x-w,y+dy,w*2+1,1,c)
 }
}
function star(x,y,r,c){rect(x-r,y,r*2+1,1,c);rect(x,y-r,1,2*r+1,c);if(r>3)rect(x-1,y-1,3,3,c)}
function pixline(x,y,xx,yy,col,w=1){
 const n=Math.max(Math.abs(xx-x),Math.abs(yy-y),1)
 for(let i=0;i<=n;i++)rect(x+(xx-x)*i/n,y+(yy-y)*i/n,w,w,col)
}
function stepCastle(x,y,scale){
 g.save();g.translate(x,y);g.scale(scale,scale)
 function tower(x,h,w,top){
  rect(x,-h,w,h+6,'#312550');rect(x,-h,Math.ceil(w/3),h,'#75406f');rect(x,-h,1,h,'#fa8861')
  for(let i=0;i<h-5;i+=8){
   rect(x+2,-h+i+3,1,3,'#ffb86b')
   rect(x+w-4,-h+i+4,2,3,'#200f3a')
  }
  rect(x-1,-h-3,w+2,4,'#402755');rect(x-1,-h,w+2,1,'#97475f')
  if(top){
   const half=Math.floor(w/2)
   for(let j=0;j<=half+2;j++){
    rect(x+half-j,-h-5-(half+2-j)*2,j*2+1,2,'#432456')
    rect(x+half-j,-h-5-(half+2-j)*2,Math.max(1,j),2,'#bf425d')
   }
   rect(x+half,-h-w-16,1,8,'#2c214a')
   rect(x+half+1,-h-w-16,5,3,'#ffbd50');rect(x+half+6,-h-w-15,4,3,'#ff5b56')
  }else for(let i=-1;i<w+1;i+=3)rect(x+i,-h-5,2,3,'#5b345e')
 }
 tower(-5,47,11,true);tower(-15,31,9,true);tower(6,34,9,true)
 tower(-20,17,8,false);tower(13,18,8,false);tower(-10,22,21,false)
 rect(-3,-8,6,9,'#171437');rect(-2,-10,4,2,'#171437')
 for(let j=0;j<4;j++)rect(-17+j*3,-j*4-4,9,4,'#201e40')
 g.restore()
}
function pine(x,y,h,col){
 rect(x,y-h,1,h,col)
 for(let k=0;k<4;k++){
  const start=y-h+k*h*.16,reach=h*(.055+.04*k)
  for(let j=0;j<=reach;j++)rect(x-j,start+j*1.6,j*2+1,2,col)
 }
}
function valley(rnd){
 grad(0,0,384,216,['#190f43','#493087','#a44793','#ed6c71','#ffa85d','#563479','#11132e'])
 light(252,94,105,'#ffbf6dce');disk(249,79,31,'#ffcf78');disk(249,79,27,'#ffe699')
 for(let i=0;i<8;i++)rect(213,81+i*3,74,1+i/6,'#ff9970')
 for(let i=0;i<145;i++){
  const x=rnd()*384,y=rnd()*78
  if(i<14)star(x,y,1,'#ffe7b0');else rect(x,y,1,1,'#ffe8fa99')
 }
 for(let i=0;i<34;i++){
  const x=rnd()*425-40,y=36+rnd()*65
  for(let j=0;j<3;j++){
   const w=12+rnd()*54
   rect(x+j*5,y+j*3,w,2,'#ff91a04d')
   rect(x+j*5+5,y+j*3+2,w/2,1,'#ffcf9863')
  }
 }
 for(let layer=0;layer<3;layer++){
  let h=0
  for(let x=0;x<384;x++){
   const n=x+layer*71
   h=h*.86+(rnd()-.5)*3
   const y=114+layer*14-17*Math.sin(n*.043)-6*Math.sin(n*.101)+h-7*Math.cos(n*.22)
   const col=['#c05480','#883b76','#49306e'][layer]
   rect(x,y,1,181-y,col)
   if(Math.cos(.043*n)>0)rect(x,y,1,rnd()*6,['#ed837c','#bb537b','#804075'][layer])
   if(layer===2&&x%3===0)pine(x,y+5,4+10*rnd(),col)
  }
 }
 stepCastle(185,126,1)
 for(let x=0;x<384;x++){
  const h=150-35*Math.exp(-(((x-185)/34)**2))+rnd()*4
  rect(x,h,1,42,'#2d2355')
  if(x%2===0&&Math.abs(x-185)>21)pine(x,h+2,5+rnd()*15,'#2d2355')
 }
 grad(0,155,384,61,['#f38678','#763d7a','#382c68','#122052'])
 for(let i=0;i<750;i++){
  const x=rnd()*384,y=156+rnd()*60
  rect(x,y,1+rnd()*10,1,Math.abs(x-250)<(y-141)*.74?'#ffc280ab':i%3?'#ed89ac42':'#21195868')
 }
 for(let s=0;s<2;s++){
  for(let x=0;x<145;x++){
   const xx=s?383-x:x
   const y=126+x*.69+Math.sin(x*.17)*5+Math.sin(x*.05)*9+rnd()*3
   rect(xx,y,1,100,'#111531')
   if(x%5===0)pine(xx,y+8,rnd()*46+13,'#141738')
   if(rnd()<.6)rect(xx,y,1,2,'#356073')
  }
 }
 for(const [x,y,w] of [[-5,164,92],[302,171,91],[113,194,44]]){
  rect(x,y,w,65,'#10112d')
  for(let i=0;i<w;i+=4){
   rect(x+i,y,4,3+rnd()*15,'#292053')
   rect(x+i,y-4,4,4+rnd()*6,'#14686a')
   rect(x+i,y-5,4,2+rnd()*3,'#37cd93')
   if(i%8===0)rect(x+i,y+9+rnd()*23,4,3,'#233060')
  }
  rect(x,y-6,w,2,'#b3ed79')
  for(let i=0;i<6;i++)rect(x+rnd()*w,y-8-rnd()*2,1,3,'#5bc990')
 }
 for(const [x,y] of [[12,168],[351,165],[30,166],[322,167],[63,179]])pine(x,y,37+rnd()*49,'#0b102b')
 for(let i=0;i<32;i++)rect(rnd()*384,140+rnd()*50,1,1,'#ffdc87')
}
function galaxy(rnd){
 grad(0,0,384,216,['#070b26','#1c1647','#502477','#321852','#0b0c23'])
 for(let i=0;i<2200;i++){
  const x=rnd()*384,y=60+x*.18+Math.sin(x*.025)*23+(rnd()+rnd()+rnd()-1.5)*34
  rect(x,y,1+rnd()*7,1+rnd()*4,i%2?'#9e42e526':'#fd72c019')
 }
 for(let i=0;i<490;i++){
  const x=round(rnd()*384),y=round(rnd()*216)
  const c=['#fff2bb','#fff','#83e7ff','#a286fc'][i%4]
  if(i%33===0)star(x,y,2,c);else rect(x,y,1,1,c)
 }
 light(190,122,99,'#ad60d9de')
 for(let j=-54;j<=54;j++){
  const w=Math.floor(Math.sqrt(54**2-j*j))
  rect(192-w,119+j,2*w+1,1,j<-46?'#ffefa9':j<-33?'#ffba66':j<-20?'#ff815e':j<3?'#d34472':j<19?'#8f326d':'#57266a')
  if(j%3===0)rect(192-w+2,119+j,w*1.65,1,'#ef479466')
  rect(192-w,119+j,Math.min(w,2+j*.02),1,'#ffd57d')
  rect(192+w-Math.min(w*2,(j+54)*.59),119+j,Math.min(w*2,(j+54)*.59),1,'#201955a8')
 }
 for(let i=0;i<5;i++)pixline(111,145+i,273,91+i,['#ff70ad','#ffbf9b','#ffe7ab','#db65ff','#a739c5'][i])
 for(let i=0;i<8;i++)pixline(15+i*44,18+i*5,25+i*44,15+i*5,'#99dafb')
 for(let x=0;x<384;x++){
  const y=185+Math.abs(x-192)*.085+rnd()*3
  rect(x,y,1,60,'#120e32')
  if(x%4===0)rect(x,y-8*rnd(),4,25,'#28184a')
  rect(x,y,1,1,'#ba5ca0')
 }
}
function city(rnd){
 grad(0,0,384,216,['#050f29','#163367','#14628c','#3ed5b5','#10517e','#0f1743'])
 for(let x=0;x<384;x+=7)rect(x,0,1,160,'#81ffff0d')
 for(let i=0;i<110;i++)rect(rnd()*384,rnd()*95,rnd()*20,1,'#91ffff33')
 disk(84,86,35,'#b5fff1');disk(98,78,32,'#297b98')
 for(let layer=0;layer<3;layer++)for(let x=-5;x<384;){
  const w=9+Math.floor(rnd()*24),y=60+layer*40+rnd()*57
  const dark=['#24577b','#172f59','#091631'][layer]
  rect(x,y,w,216-y,dark);rect(x+4,y-4,w*.6,5,dark)
  if(rnd()<.5){rect(x+6,y-19,1,20,dark);rect(x+6,y-20,1,2,pink)}
  rect(x,y,1,216-y,'#3eb4b6')
  for(let u=3;u<w-2;u+=4)for(let j=y+3;j<216;j+=5)if(rnd()<.35)rect(x+u,j,2,2,rnd()<.18?'#ffdc65':'#3cc9b9')
  if(w>16&&layer===1){
   rect(x+4,y+4,6,24,'#1d2245');rect(x+5,y+5,4,21,'#fd4998')
   for(let j=0;j<4;j++)rect(x+5,y+7+5*j,3,1,'#fff')
  }
  x+=w+1
 }
 for(let x=0;x<384;x+=4)rect(x,198+7*Math.cos(x*.1),4,30,'#0a0c27')
 for(let s=0;s<3;s++)for(let x=0;x<384;x++)rect(x,15+s*10+20*Math.sin(x*.015),1,2,'#080e28')
}
const scenery={}
function landscape(kind){
 if(!scenery[kind]){
  const el=document.createElement('canvas')
  el.width=384;el.height=216
  g=el.getContext('2d')
  ;({valley,galaxy,city})[kind](randomStream(4871))
  g=ctx;scenery[kind]=el
 }
 return scenery[kind]
}
function damage(x,y,w,h,progress,seed=723){
 const rnd=randomStream(seed)
 const step=w/24
 for(let j=0;j<Math.ceil(h/step);j++)for(let i=0;i<24;i++){
  const noise=rnd()*.49+.2*Math.cos(i*.51+j*.23)+.31*i/24
  if(noise<progress*.92+.08)continue
  const dx=x+step*i,dy=y+step*j
  rect(dx,dy,Math.ceil(step),Math.ceil(step),'#090b24')
  if((i*23+j*7)%7===0)rect(dx,dy+step*.38,step*.83,Math.ceil(step*.19),'#b737d7')
 }
}
function bg(kind,lightness=.72){
 ctx.imageSmoothingEnabled=false
 ctx.drawImage(landscape(kind),0,0,1536,864)
 rect(0,0,1536,864,'rgba(4,6,30,'+lightness+')')
 grad(0,0,1536,864,['#03062190','#060b2300','#07072900','#03061793'])
 for(let i=0;i<864;i+=4)rect(0,i,1536,1,'#10102522')
}
