import {halo} from './indicators.js'

// Small, deterministic pixel sprites. Render once, then blit in world or map space.
const sprites=new Map()
function paint(kind){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const c=canvas.getContext('2d')
 let seed=148
 const roll=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n)
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const oval=(x,y,w,h,color)=>{
  for(let i=-h;i<=h;i++){
   const r=Math.floor(w*Math.sqrt(1-(i/h)**2))
   box(x-r,y+i,2*r+1,1,color)
  }
 }
 const ink='#1c1518',slate=['#382e32','#564951','#786965','#988a76','#c5b79e','#f3e7c2']
 function block(x,y,w,h,tone){
  box(x-1,y-1,w+2,h+2,ink)
  box(x,y,w,h,slate[tone])
  box(x,y,w-1,1,slate[tone+2])
  box(x,y+1,1,h-2,slate[tone+1])
  box(x+1,y+h-1,w-1,1,slate[tone-1])
  if(w>5)box(x+2+roll(w-4),y+1,2,1,slate[tone+1])
 }
 if(kind==='ruin'){
  oval(49,58,45,29,'#170f11a3')
  oval(48,55,38,26,'#342625')
  for(let i=0;i<580;i++){
   const x=roll(94)-47,y=roll(64)-32
   if(x*x+y*y*2.2<1900+roll(440))box(46+x,55+y,roll(5)+1,2,roll(3)?ink:'#583d2b')
  }
  for(const [x,y,rows] of [[16,48,5],[32,39,3],[64,39,2],[77,51,4],[12,64,2],[71,70,2]]){
   for(let j=0;j<rows;j++)for(let i=0;i<3;i++){
    if(i===1&&j===rows-1)continue
    block(x-9+i*6+(j%2)*2,y-j*5,5,4,1+roll(3))
   }
  }
  // Splintered timbers and embers amongst collapsed masonry.
  for(let i=0;i<8;i++){
   const x=20+roll(55),y=45+roll(21),d=roll(2)?1:-1
   for(let j=0;j<15;j++){
    box(x+d*j,y-j,5,2,ink)
    box(x+1+d*j,y-j,2,1,j<4?'#ea6612':'#764329')
   }
  }
  for(let i=0;i<115;i++){
   const x=9+roll(76),y=34+roll(47)
   if(Math.abs(x-48)+Math.abs(y-58)>48)continue
   block(x,y,3+roll(5),2+roll(3),1+roll(2))
   if(!roll(4)){box(x-1,y+2,3,2,'#ac3011');box(x,y+2,1,1,'#ffb32a')}
  }
  for(const [x,y] of [[32,54],[65,68],[49,39]])halo(c,x,y,10,'#ff5513',.48)
 }else{
  oval(49,68,42,21,'#10100f7f')
  for(const [y,w,h,color] of [[65,39,19,ink],[63,38,19,slate[1]],[61,37,18,slate[3]],[60,33,16,slate[5]],[60,30,14,ink],[60,28,13,'#0d5454'],[58,26,12,'#148681'],[56,21,10,'#36cdb4']])oval(48,y,w,h,color)
  for(let i=0;i<20;i++){
   const a=i*Math.PI/10,x=Math.round(48+34*Math.cos(a)),y=Math.round(61+16*Math.sin(a))
   block(x-4,y-2,8,4,y<60?2:3)
  }
  for(const x of [23,73]){
   for(let j=0;j<5;j++)block(x-4,46-j*6,9,5,2)
   block(x-6,16,13,5,3)
   box(x-3,11,7,5,'#c3852c');box(x-2,9,4,5,'#fff2a1')
  }
  for(let j=0;j<3;j++)block(37+j*2,56-6*j,22-4*j,5,3)
  oval(48,42,15,7,ink);oval(48,40,15,6,'#cf9136');oval(48,39,13,5,'#fff3aa')
  oval(48,39,11,4,'#16ae8a')
  for(const x of [37,45,55])for(let i=0;i<21;i++){
   box(x+(i>>3),41+i,3,1,'#1cabaf')
   if(roll(4))box(x+(i>>3),41+i,1,1,'#b4fff3')
  }
  for(let i=-14;i<=14;i++){
   const w=Math.floor((14-Math.abs(i))*.6)
   box(47-w,22+i,2*w+3,1,ink)
   box(48-w,22+i,w+1,1,'#70ffc8');box(49,22+i,w,1,'#078566')
  }
  box(46,17,4,12,'#efffde');box(43,21,10,4,'#efffde')
  for(let i=0;i<24;i++)box(29+roll(38),59+roll(8),roll(4)+1,1,'#a4fff7')
  halo(c,48,22,25,'#30f9ac',.7)
 }
 return canvas
}
export function landmark(c,kind,x,y,size){
 if(!sprites.has(kind))sprites.set(kind,paint(kind))
 c.drawImage(sprites.get(kind),Math.round(x-size/2),Math.round(y-size/2),size,size)
}
