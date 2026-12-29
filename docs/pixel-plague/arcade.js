const ink='#070b21',white='#f6ffff',lime='#b5fa50',mint='#55ffe0',gold='#ffd45c',pink='#ff5981',ice='#56dfff',lav='#b0bcde'
const colors=[null,['#ff5277','#a41f53','#ffacac','#ffdae2'],['#31cbff','#1564ba','#92f8ff','#daffff'],['#ffbf35','#c55a23','#ffe478','#fff8c0']]
function text(s,x,y,size,c=white,align='left',font='Barlow Condensed',w=800){
 ctx.textAlign=align;ctx.textBaseline='middle'
 ctx.font=w+' '+size+'px "'+font+'",sans-serif'
 ctx.fillStyle=c;ctx.fillText(s,x,y)
}
function tag(s,x,y,size,c=lav,align='left'){
 ctx.letterSpacing='1.5px'
 text(s,x,y,size,c,align)
 ctx.letterSpacing='0px'
}
function block(x,y,w,h,n,c){
 rect(x+n,y,w-2*n,h,c);rect(x,y+n,w,h-2*n,c)
 rect(x+n*.5,y+n*.5,w-n,h-n,c)
}
function panel(x,y,w,h,accent='#6572a2'){
 block(x-5,y-3,w+10,h+14,16,'#060820ea')
 block(x,y,w,h+4,12,'#293359')
 block(x,y,w,h,12,accent)
 block(x+3,y+3,w-6,h-6,9,'#131938')
 block(x+6,y+6,w-12,h-12,7,'#090f27')
 rect(x+12,y+7,w-24,3,'#1f2c51')
 for(const v of [x+12,x+w-23]){rect(v,y+14,10,10,'#182549');rect(v+2,y+15,6,3,'#62759b')}
}
const letters={
 P:['11110','11001','11001','11111','11000','11000','11000'],
 I:['1111','0110','0110','0110','0110','0110','1111'],
 X:['11011','11011','01110','00100','01110','11011','11011'],
 E:['11111','11000','11000','11110','11000','11000','11111'],
 L:['11000','11000','11000','11000','11000','11000','11111'],
 A:['01110','11011','11011','11111','11011','11011','11011'],
 G:['01111','11000','11000','11011','11001','11001','01111'],
 U:['11011','11011','11011','11011','11011','11011','01110']
}
function title(x,y,scale){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.transform(1,-.04,-.09,1,1,0)
 function word(str,dy,top,face,dark,shadow){
  const n=Array.from(str).reduce((a,c)=>a+letters[c][0].length+1,-1)
  const pixels=[]
  let col=-n/2
  for(const c of str){
   const lines=letters[c]
   for(let i=0;i<7;i++)for(let j=0;j<lines[i].length;j++)if(lines[i][j]==='1')pixels.push([col+j,dy+i,i])
   col+=lines[0].length+1
  }
  for(const [a,b] of pixels)ctx.fillStyle=ink,ctx.fillRect(a-.58,b-.47,2.2,3.2)
  for(const [a,b] of pixels)ctx.fillStyle=shadow,ctx.fillRect(a+.22,b+1.1,1.08,1.15)
  for(const [a,b] of pixels)ctx.fillStyle=dark,ctx.fillRect(a,b+.52,1.08,1.15)
  for(const [a,b,i] of pixels)ctx.fillStyle=i<2?top:face,ctx.fillRect(a,b,1.04,1.04)
 }
 word('PIXEL',0,'#ffffff','#d9f9ff','#66b0e8','#394490')
 word('PLAGUE',8.4,'#e1ff78','#a6f943','#42b856','#146161')
 ctx.restore()
}
// Paint on an integer grid before scaling so fractional zoom leaves no seams.
const sprites=new Map()
function sprite(key,w,h,x,y,scale,paint){
 if(!sprites.has(key)){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  const previous=g
  g=el.getContext('2d')
  try{paint();sprites.set(key,el)}finally{g=previous}
 }
 g.imageSmoothingEnabled=false
 g.drawImage(sprites.get(key),round(x),round(y),round(w*scale),round(h*scale))
}
// Fraß, the pixel eater.
function boss(cx,cy,z,angry=false){
 if(z!==1)return sprite('boss'+angry,56,48,cx-28*z,cy-24*z,z,()=>boss(28,24,1,angry))
 const ctx=g
 ctx.save();ctx.translate(round(cx),round(cy));ctx.scale(z,z)
 const violet='#9b3ce1',plum='#4e209b',flame='#f571ff',lip='#fc9dff'
 function twin(f){for(const sign of [-1,1]){ctx.save();ctx.scale(sign,1);f();ctx.restore()}}
 function horn(){
  for(let n=0;n<11;n++){
   const x=17-Math.floor(n*.64),w=2+Math.floor(n*.72)
   rect(x-1,-23+n,w+2,2,ink);rect(x,-23+n,w,1,n<4?'#ffe5ac':n<7?'#ff8ade':violet)
  }
  rect(18,-22,1,4,white)
 }
 twin(horn)
 twin(()=>{
  rect(15,-7,7,3,ink);rect(18,-10,5,4,ink);rect(21,-13,3,5,ink)
  rect(15,-6,6,4,plum);rect(20,-9,2,4,flame)
 })
 block(-18,-16,36,33,8,ink);block(-16,-15,32,30,6,plum)
 block(-16,-15,32,25,6,violet);block(-13,-15,26,17,5,'#c84efa')
 rect(-9,-15,18,2,flame);rect(-10,-13,6,1,lip);rect(-13,-11,3,2,lip)
 rect(-3,-17,5,4,'#cb51f9');rect(-2,-18,3,1,flame)
 block(-14,-7,28,8,2,ink)
 twin(()=>{
  rect(2,-6,10,5,white);rect(4,-7,8,2,white)
  rect(3,-5,4,5,angry?pink:'#ffb228');rect(3,-4,3,4,ink);rect(5,-5,1,1,white)
  for(let i=0;i<6;i++)rect(1+i*2,-7-Math.floor(i*.68),2,3,ink)
  rect(13,0,2,2,flame);rect(11,2,3,1,lip)
 })
 block(-12,2,24,12,3,ink)
 rect(-7,10,14,4,'#ac255e');rect(-4,10,7,2,pink)
 twin(()=>{
  rect(7,3,4,4,white);rect(7,6,3,2,'#bbdaff');rect(7,8,2,1,'#bbdaff')
  rect(2,3,3,2,'#f8f2ff');rect(8,10,2,2,white)
  const y=angry?-2:4
  block(16,y,10,10,3,ink);block(17,y+1,8,7,2,violet)
  rect(19,y+1,4,2,flame);rect(18,y+4,3,1,plum)
  rect(17,y+6,3,2,white);rect(22,y+6,2,2,white)
  block(7,14,8,5,2,ink);rect(8,15,6,2,plum)
 })
 rect(-3,4,4,4,lime);rect(-2,4,3,1,'#f6ffba')
 ctx.restore()
}
function drawBoss(x,y,z,stage){
 light(x,y,z*39,'#e343ff80')
 const rnd=randomStream(18)
 for(let i=0;i<40;i++){
  const a=rnd()*Math.PI*2,d=(22+rnd()*11)*z
  const dx=x+Math.sin(a)*d,dy=y+Math.cos(a)*d*.74
  const size=round(2+rnd()*7)
  const color=['#c052fd',ice,pink,'#fddf80'][i%4]
  if(i%7)rect(dx,dy,size,size,color);else star(dx,dy,6,color)
 }
 boss(x,y,z,stage===1)
 for(let n=0;n<10;n++){
  const f=n/10,a=round(z*(.8+1.6*f))
  const dx=x+z*(f*21-3)+Math.sin(n*2)*8,dy=y+z*(6+f*22)
  rect(dx-2,dy-2,a+4,a+4,ink);rect(dx,dy,a,a,[lime,gold,ice,pink][n%4])
 }
}
function glyph(x,y,k,size,col){
 const ctx=g
 ctx.save();ctx.translate(x,y);ctx.scale(size/10,size/10)
 if(k===1){for(let j=-4;j<=4;j++)rect(-5+Math.abs(j),j,10-2*Math.abs(j),1,col)}
 else if(k===2){block(-4,-4,8,8,2,col)}
 else for(let j=0;j<5;j++)rect(-j-1,-5+j*2,j*2+2,2,col)
 ctx.restore()
}
function chip(x,y,k,size=54){
 if(size!==24)return sprite('chip'+k,24,24,x,y,size/24,()=>chip(0,0,k,24))
 const ctx=g
 ctx.save();ctx.translate(x,y);ctx.scale(size/24,size/24)
 const [face,shadow,lightest,frost]=colors[k]
 block(0,0,24,24,4,ink);block(1,1,22,22,4,shadow)
 block(1,1,22,19,4,face);block(2,1,20,17,3,lightest);block(3,3,18,16,2,face)
 rect(5,2,13,1,frost);rect(3,4,3,2,frost);rect(3,6,1,4,lightest)
 rect(5,18,14,1,shadow);rect(6,20,10,1,'#ffffff40')
 glyph(12,11,k,10,'#16162f')
 ctx.restore()
}
function enemy(x,y,k,size=54){
 if(size!==24)return sprite('virus'+k,24,24,x,y,size/24,()=>enemy(0,0,k,24))
 const ctx=g
 ctx.save();ctx.translate(x,y);ctx.scale(size/24,size/24)
 const [f,d,h,l]=colors[k]
 const two=fn=>{for(let a of [1,-1]){ctx.save();if(a<0){ctx.translate(24,0);ctx.scale(-1,1)}fn();ctx.restore()}}
 two(()=>{
  if(k===1){rect(3,1,3,7,f);rect(6,4,2,4,f);rect(3,1,2,2,l)}
  if(k===2){rect(5,3,2,5,f);block(3,0,5,5,2,h);rect(4,1,2,2,l)}
  rect(1,10,4,7,d);rect(1,10,3,4,f);rect(2,10,1,2,h)
  rect(5,18,4,4,d);rect(4,20,4,2,h)
 })
 block(3,5,18,16,4,d);block(3,4,18,14,4,f);block(6,3,12,5,2,h);rect(8,3,7,1,l)
 if(k===3){
  rect(9,1,6,4,h);rect(11,0,2,2,l)
  block(6,6,12,10,3,ink);block(8,7,8,7,2,white);rect(10,9,4,5,ink);rect(11,9,2,2,white)
 }else{
  block(4,8,16,8,2,ink)
  two(()=>{rect(6,9,5,5,white);rect(8,11,3,3,ink);if(k===1){rect(9,9,2,2,ink);rect(7,8,2,1,ink)}})
  if(k===2){rect(7,14,2,3,l);rect(15,14,2,3,l)}
 }
 rect(9,16,6,4,f);glyph(12,18,k,4,ink)
 ctx.restore()
}
function join(x,y,size=54){
 rect(x-size*.17,y+size*.37,size*.34,size*.26,ink)
 rect(x-size*.15,y+size*.42,size*.30,size*.16,'#7699d1')
 rect(x-size*.15,y+size*.42,size*.30,size*.09,white)
}
function duo(x,y,a,b,size=54){
 chip(x,y,a,size);chip(x+size,y,b,size);join(x+size,y,size)
}
function keysym(x,y,value,w=42){
 block(x,y,w,34,4,'#46537c');block(x,y,w,29,4,'#2b3759')
 rect(x+5,y+1,w-10,2,'#7185a6');text(value,x+w/2,y+14,19,white,'center','Barlow',800)
}
function meter(x,y,w,n,total,color,h=22){
 const part=w/total
 for(let j=0;j<total;j++){
  const c=j<n?color:'#273154'
  rect(x+j*part,y,part-4,h,c);rect(x+j*part,y,part-4,4,j<n?'#ffffff72':'#0c1123')
  rect(x+j*part,y+h-4,part-4,4,'#00000037')
 }
}
