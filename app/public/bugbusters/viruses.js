import {palette} from './art.js'
import {GREEN} from './rules.js'

// Cache board-size faces, the large intruder animates independently.
function face(art,k,frame){
 const {g,colors,white,box,oval,dot,poly,line,group,grad,burst,path,around}=art
 const light=colors[k],dark='#030922',blink=frame===2,open=frame===1
 const mirror=fn=>{for(const side of [-1,1])group(0,0,1,()=>{g.scale(side,1);fn()})}
 if(k===1){
  burst(0,0,9,33,49,grad(0,-49,0,49,'#ffb9cf',light,'#d9257b'),dark,3,-Math.PI/2)
  dot(0,0,37,grad(0,-37,0,38,white,light,light,'#361749'),light,2)
  oval(0,4,32,28,dark)
  mirror(()=>path(blink?'M4 -2 L25 -10 L8 0Z':'M2 0 L25 -16 Q23 10 2 0',light,light,2))
  if(!blink)mirror(()=>poly([12,-6,17,-9,16,0],dark))
  path(open?'M-26 3 Q0 13 26 3 Q0 53 -26 3':'M-26 5 Q0 16 26 5 Q0 43 -26 5',white)
  for(let i=-2;i<=2;i++){
   const x=i*8,y=10-Math.abs(i)*1.6
   poly([x-4,y,x,y+(open?7:4),x+4,y],white)
   if(open)poly([x-4,y+10,x,y+5,x+4,y+10],dark)
   else line([x-3,y,x,y+6,x+4,y],dark,1.8)
  }
 }else if(k===2){
  around(8,()=>{line([0,0,0,39],light,9);dot(0,40,7,light);dot(-2,42,2,white)})
  dot(0,0,37,grad(0,-38,0,37,white,light,'#1983e1'))
  dot(0,0,32,dark)
  oval(0,-8,23,blink?2:16,white)
  if(!blink){
   const x=frame>=3?((frame-3)%5-2)*5:open?6:0,y=frame>=3?-12+Math.floor((frame-3)/5)*5:-8
   dot(x,y,13,light);oval(x,y,6,11,dark);dot(x-4,y-5,3,white)
  }
  path('M-21 10 Q-6 19 23 7 Q7 35 -21 10',light)
  poly([6,14,12,25,16,11],white)
 }else if(k===3){
  poly([-45,-39,-12,-29,0,-49,12,-29,45,-39,33,2,46,34,11,30,0,46,-11,30,-46,34,-33,2],grad(0,-40,0,38,'#fff6b8',light,'#ff9428'),dark,3)
  mirror(()=>poly([42,-36,23,-25,33,-7],light))
  box(-34,-26,68,55,dark,16,light,3)
  mirror(()=>{
   path(blink?'M3 -4 L28 -11 L19 -3Z':'M3 -3 Q7 -22 27 -14 L22 -2Z',white)
   if(!blink)dot(15,-8,5,dark)
   poly([10,8,17,open?30:17,24,7],white)
  })
  line([-25,6,-7,11,7,11,25,6],light,4)
 }else if(k===GREEN){
  around(6,i=>{box(-6,-46,12,25,light,5);dot(0,-42,i%2?7:5,light)})
  oval(0,0,39,35,grad(0,-33,0,36,'#efffad',light,'#30ae54'));oval(0,1,34,29,dark)
  for(const [x,y] of [[0,-14],[-20,-5],[20,-5]]){
   oval(x,y,9,blink?2:10,light)
   if(!blink){dot(x+(open?2:-2),y,4,dark);dot(x-4,y-4,2,white)}
  }
  path('M-25 9 Q0 17 24 6 Q7 37 -25 9',white)
  path(open?'M-1 16 Q13 12 16 33 Q7 46 -1 16':'M0 16 Q10 13 18 21 Q10 32 0 16','#ec3681')
 }
}

export function cast(art){
 const {g,colors,white,red,box,oval,dot,poly,line,group,grad,glow,fixedPath:path,around}=art
 const sprites=new Map()
 let crown
 function enemy(x,y,k,size,frame=0,context=g){
  const key=k*32+frame
  if(!sprites.has(key)){
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=100
   const sprite=palette(canvas)
   sprite.g.translate(50,50)
   sprite.g.lineJoin='round'
   face(sprite,k,frame)
   sprites.set(key,canvas)
  }
  context.drawImage(sprites.get(key),x,y,size,size)
 }
 function boss(pose,phase,tier=1,aim=0){
  const dark='#030922',jade=['','#72ffed','#a890ff','#ff587e'][tier]
  const charging=pose==='charge',cracked=tier>1,exposed=tier===3
  const hot=exposed?'#ffbf57':'#63ffff'
  const shock=pose==='panic'||pose==='finish'||pose==='blocked'
  const laugh=phase||0
  glow(0,0,73,jade+'77')
  // Broken telemetry arcs leave the profile and the reactor unobstructed.
  group(0,0,1,()=>{
   g.beginPath()
   for(let j=0;j<12;j++){
    const a=j*Math.PI/6,r=j%3?53:56
    g.moveTo(Math.cos(a)*r,Math.sin(a)*r)
    g.arc(0,0,r,a,a+(j%3?.38:.19))
   }
   g.lineWidth=.52;g.strokeStyle=jade+'74';g.stroke()
  },phase*.035)
  if(cracked)around(7,i=>{
   if(exposed&&i===1)return
   const h=(charging?35:48)+phase*(i%3+1)
   line([0,-27,6,-36,6,-h,-1,-h-5],dark,3)
   line([0,-27,6,-36,6,-h,-1,-h-5],hot,1.1)
   dot(-1,-h-5,2,jade,white,.6)
  })
  if(exposed){
   around(13,i=>{
    if(i<=3)return
    const h=(charging?34:46)+Math.sin(i*8)*3
    poly([-5,-29,1,-h-6,5,-29],jade,dark,.8)
    poly([0,-34,1,-h-4,4,-33],hot)
   })
  }else{
   // Rebuild only on mutation or charge. Moving cables, eyes and jaw are live.
   if(!crown||crown.tier!==tier||crown.charging!==charging){
    const sheet=document.createElement('canvas')
    sheet.width=sheet.height=512
    const a=palette(sheet)
    a.g.setTransform(4,0,0,4,256,256)
    a.around(13,i=>{
     const h=(charging?34:46)+Math.sin(i*8)*3
     a.path('M-8 -25 Q-1 -33 -4 -'+h+' L4 -'+h+' Q0 -33 9 -26',a.grad(-6,-45,6,-29,jade,'#037790',dark),jade,.55)
     a.line([-3,-h+2,-1,-h+5,1,-h+5,2,-h+7],jade,.7)
     a.box(-4,-h-2,8,4,'#157da0',1,jade,.8)
     a.box(-2,-h-1,4,1,white)
     a.glow(0,-h,7,jade+'5c')
    })
    crown={sheet,tier,charging}
   }
   g.drawImage(crown.sheet,-64,-64,128,128)
  }
  if(exposed){
   // A missing upper shell quadrant leaves the reactor and its leads exposed.
   line([5,-25,19,-39,33,-29,32,-9],hot,2)
   for(let i=0;i<5;i++){
    const u=24+i*4+phase*2,v=-44+i*7
    poly([u,v,u+6,v+1,u+1,v+6],i%2?jade:hot,dark,.6)
   }
   g.save()
   const mask=new Path2D('M-65 -65 H7 V-32 L16 -20 L14 -14 L25 -12 L28 -6 L41 -9 H65 V65 H-65Z')
   g.clip(mask)
  }
  const shell='M0 -36 Q13 -37 22 -28 L37 -35 L34 -17 Q42 -6 33 8 L38 16 L27 17 Q22 34 0 38 Q-21 36 -28 19 L-40 15 L-34 7 Q-42 -9 -34 -19 L-38 -34 L-22 -28 Q-13 -36 0 -36Z'
  path(shell,grad(-13,-36,10,37,'#e1fff9',jade,cracked?'#65247e':'#068f9c','#152859','#54217b',jade),jade,1.1)
  path('M-32 -25 Q0 -42 32 -25 L29 -18 Q42 0 26 16 Q21 31 0 36 Q-25 30 -28 14 Q-39 5 -30 -17Z',grad(0,-38,0,28,'#139baf','#132151',dark,'#300940'))
  for(const side of [-1,1])group(0,0,1,()=>{
   g.scale(side,1)
   path('M4 -16 Q13 -32 21 -30 L36 -44 Q35 -24 27 -16 L31 -16 Q26 -6 4 -5Z',grad(12,-36,25,-4,'#f1ffff',jade,'#106083','#0b1037'),dark,.8)
   path('M7 -17 L23 -28 L34 -41 L26 -26Z',jade)
   path('M1 -4 Q12 -10 32 -22 Q27 3 8 2 L3 1Z',dark,dark,2)
   glow(15,-7,16,'#ff196e98')
   if(shock){
    oval(16,-8,8,7,'#ffb9ca');oval(15,-7,3,6,dark)
   }else if(pose==='hit'||pose==='rage'){
    line([22,-14,9,-7,23,-4],'#ff477a',2.4)
   }else{
   path('M4 -4 Q12 -6 28 -17 Q24 3 4 -4',grad(17,-15,17,0,'#ff096e','#ff3763','#fff3ad'),'#ff7b99',.65)
   if(charging){
    oval(16,-8,9,7,'#fff5b9',red,1)
    oval(16+side*aim*5,-10,3.8,5.6,dark)
   }else{
    path('M13 -8 L17 -10 L15 -2Z',dark)
    dot(17,-8.6,.92,white)
   }
   }
   path('M4 -7 L21 -20 L15 -13 L31 -22 Q17 -10 4 -7','#9efeee')
   path('M34 -6 L28 1 L36 -2 L28 8 L25 4Z',cracked?jade:'#00c6ba')
   path('M33 8 L24 14 L28 13 L22 23 L34 14 L30 14Z',jade)
   for(let i=0;i<5;i++)box(9+i*3,-24+i%2*3,1.7,1.7,'#8effff88')
  })
  if(exposed)g.restore()
  if(cracked){
   for(const a of [[-36,-29,-27,-22,-29,-15,-19,-19,-16,-12],[-37,9,-26,9,-27,19,-19,20,-21,28,-10,31],[34,10,24,16,25,24,14,26,10,34],[1,-35,-5,-26,3,-23,0,-13]]){
    line(a,dark,3.6);line(a,hot,1.15);dot(a.at(-2),a.at(-1),1.3,white)
   }
  }
  if(exposed)group(14,-22,1,()=>{
   glow(0,0,24,'#ff3159ee')
   dot(0,0,12,dark,hot,1.4)
   around(8,i=>box(-1,-14,2,i%2?4:6,jade))
   const r=7+phase*1.6
   dot(0,0,r,red,hot,1)
   poly([0,-r,r*.61,0,0,r,-r*.61,0],white)
   glow(0,0,16,'#ffdf7199')
  },phase*.28)
  if(shock){
   oval(0,15,12,10,dark,red,1.3)
   path('M-9 10 L-5 15 L-3 7 L3 7 L6 14 L9 10 Q0 0 -9 10Z',white)
   if(pose==='blocked'){
    box(-6,11,12,11,hot,3,white,1)
    line([-16,12,-22,8,-21,4],hot,1.5)
    line([16,15,23,13,27,6],hot,1.5)
   }
  }else if(pose==='rage'||pose==='hit'){
   path('M-21 17 Q0 -1 21 17 L15 22 Q0 14 -16 22Z',white,red,1)
   for(let i=-12;i<=12;i+=6)line([i,8,i,20],dark,.9)
  }else group(0,4,1,()=>{
   g.scale(1,.88+laugh*.18)
   path('M-30 -4 Q-4 9 30 -6 Q22 27 -1 27 Q-22 26 -30 -4Z',dark,'#db1e7a',1)
   path('M-16 17 Q0 10 13 19 Q0 30 -16 17Z','#ba1370')
   path('M-29 -4 L-21 9 L-19 1 L-14 15 L-11 3 L-6 10 L-3 3 L2 12 L5 3 L10 10 L13 1 L17 13 L20 -1 L23 6 L29 -6 Q-2 7 -29 -4Z',grad(0,0,0,14,'#fff','#7fffe8'))
   path('M-23 9 L-15 17 L-15 11 L-8 19 L-6 14 L0 21 L5 15 L7 19 L13 11 L14 16 L22 8 Q0 41 -23 9Z','#adfbff')
   path('M-31 -6 Q-5 7 31 -8 Q5 11 -31 -6',white)
  },-.065)
  for(let j=0;j<20;j++){
   const y=-35+j*3.5
   const side=j%2?1:-1
   box(side*(28+(j*17)%15)-6,y,j%3?5:13,.9,j%4?'#46ffe9a8':'#ff2a86cc')
  }
 }
 return {enemy,boss}
}
