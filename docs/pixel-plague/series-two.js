// Additional style studies, with the same game state and controls.
const moreStyles=[
 ['LANwave 2001','Ein Musikplayer vom LAN-Rechner. Der Virus legt auf, die Pegel schlagen bei Ketten aus. Jede Reparatur holt einen Kanal zurück.',mixdeck],
 ['Leuchttiefe','Ein Virus frisst sich durch die LANcade-Spielebibliothek. Jedes entfernte Exemplar repariert ein Stück der befallenen Spiele. Sind alle Viren weg, ist die Bibliothek wieder sauber.',abyss],
 ['Patchwork','Ein Stoffspiel auf Jeans. Der Virus ist ein frecher Aufnäher mit Knopfaugen. Beim Trennen geht die Naht zwischen den Hälften auf.',patchwork],
 ['Signalrot','Ein Spiel wie ein Schweizer Plakat. Die Viren sind geometrische Zeichen. Bei einer Kette bewegt sich die große Zahl auf der linken Seite.',signal],
 ['Bleiglas','Ein Fenster aus leuchtendem Glas. Die Viren tragen kleine Dämonenmasken. Jeder Treffer bringt Licht in ein weiteres Segment der Rosette.',chapel],
 ['Holzkiste','Ein mechanisches Tischspiel aus Holz und Messing. Käfer besetzen die Vertiefungen. Beim Abräumen rollen die Zählperlen zur Seite.',timber]
]
function path(d,f,s,w=2){const p=new Path2D(d);if(f){g.fillStyle=f;g.fill(p)}if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke(p)}}
function arc(x,y,r,a,b,col,l){g.beginPath();g.arc(x,y,r,a,b);fill(null,col,l)}
function shadow(blur,dy,color,draw){g.save();g.shadowBlur=blur;g.shadowColor=color;g.shadowOffsetY=dy;draw();g.restore()}
function clipped(draw){g.save();g.clip();draw();g.restore()}
function around(n,fn){for(let j=0;j<n;j++)group(0,0,1,()=>fn(j),j*tau/n)}
function row(x,y,size,step,render){
 ;[2,3,3].forEach((n,j)=>{bug(x+j*step,y,size,j+1);render(x+j*step+size*.87,y,n)})
}
function queue(x,y,z){piece(x,y,z,3,1);piece(x+z*2.52,y,z,2,1)}
function playfield(x,y,z,bg,lines,r=2,stroke,w=2){
 box(x,y,z*9,z*14,bg,r,stroke,w)
 clipped(()=>{
  for(let i=1;i<9;i++)line([x+i*z,y,x+i*z,y+14*z],lines,1)
  for(let j=1;j<14;j++)line([x,y+j*z,x+9*z,y+j*z],lines,1)
 })
 position(x,y,z,bug,piece)
}
function stitch(x,y,w,h,r,col,l=2){
 g.save();g.setLineDash([6,5]);box(x,y,w,h,null,r,col,l);g.restore()
}
function fabric(x,y,w,h,step=5){
 for(let i=0;i<w;i+=step)line([x+i,y,x+i,y+h],'#fffae518',1.5)
 for(let i=0;i<h;i+=step)line([x,y+i,x+w,y+i],'#0c001d20',1.5)
}
function woodgrain(x,y,w,h){
 for(let i=0;i<h*.48;i++){
  const p=[],t=y+rand()*h,phase=rand()*6
  for(let j=0;j<w+10;j+=10)p.push(x+j,t+Math.sin(j*.026+t*.08+phase)*1.5+Math.sin(j*.009+t*.02)*4)
  line(p,i%4?'#36100525':'#ffce821f',.4+rand()*2)
 }
}
function piece(x,y,z,a,b=0,v=false){
 const n=b?2:1,w=z*n-4,h=z-4
 group(x+z*(v?1:n)/2,y+z*(v?n:1)/2,1,()=>{
  const col=b?grad(-w/2,0,w/2,0,colors[a],colors[a],colors[a],colors[b],colors[b],colors[b]):colors[a]
  const u=-w/2,t=-h/2
  function both(fn){
   for(const [p,k] of b?[[-z/2,a],[z/2,b]]:[[0,a]])group(p,0,1,()=>fn(k),v?-Math.PI/2:0)
  }
  if(theme===6){
   box(u,t,w,h,grad(0,t,0,-t,'#fff','#7795ca','#152c53','#bbddff'),9,'#061322',2)
   box(u+3,t+3,w-6,h-6,col,7)
   box(u+4,t+4,w-8,h*.42,grad(0,t,0,2,'#ffffffea','#ffffff19'),6)
   both(k=>{dot(0,0,h*.27,'#051734','#97bbca',1);symbol(0,0,k,h*.16,colors[k])})
  }else if(theme===7){
   shadow(12,0,colors[a],()=>box(u+1,t+1,w-2,h-2,col,h/2))
   box(u+3,t+3,w-6,h-6,grad(0,t,0,-t,'#ffffff88','#031536a1','#051535d8','#fff3'),h/2)
   oval(0,t+6,w*.28,1.8,'#ffffffc0')
   both(k=>symbol(0,0,k,h*.21,colors[k]))
  }else if(theme===8){
   box(u,t+3,w,h,'#10112588',10)
   box(u,t,w,h,col,10,'#35253c',1.4)
   clipped(()=>fabric(u,t,w,h,3))
   stitch(u+4,t+4,w-8,h-8,7,'#fff6df',1.3)
   if(b)for(let q=-11;q<=11;q+=6)line([-3,q-1,3,q+2],'#fff4cd',2)
   both(k=>symbol(0,0,k,h*.19,'#fffbd8'))
  }else if(theme===9){
   box(u,t,w,h,col)
   both(k=>{symbol(0,0,k,h*.27,k===3?ink:field);dot(0,0,3,colors[k])})
  }else if(theme===10){
   box(u,t,w,h,col,5,'#03081b',3)
   for(const s of [-1,1]){
    poly([u,s*t,-u,s*t,-u-9,s*(t+8),u+9,s*(t+8)],s<0?'#ffffdd91':'#21102a77')
    poly([s*u,t,s*(u+9),t+8,s*(u+9),-t-8,s*u,-t],'#fcfcc845')
   }
   if(b)line([0,t,0,-t],'#ffe7a7',2)
   both(k=>{burst(0,0,4,h*.3,h*.31,'#151834','#ffeeb7',1);symbol(0,0,k,h*.14,colors[k])})
  }else{
   box(u,t+3,w,h,'#210f0a',8)
   box(u,t,w,h,'#d58e4a',8)
   box(u+1,t,w-2,h-4,col,8,'#ffe5aa',1)
   clipped(()=>woodgrain(u,t,w,h))
   box(u+4,t+2,w-8,3,'#ffffff70',2)
   both(k=>{symbol(0,1,k,h*.22,'#ffecb3');symbol(0,-1,k,h*.22,'#502414')})
  }
 },v?Math.PI/2:0)
}
function bug(x,y,size,k=0){
 const f=k?colors[k]:accent
 group(x,y,size/100,()=>{
  if(theme===6){
   const chrome=grad(-36,-48,32,48,'#213866','#e6fbff','#86ade3','#283f75','#e6fbff')
   dot(0,0,42,chrome,'#061637',4)
   oval(0,1,37,30,grad(0,-29,0,33,'#175079','#000a27','#171b47'))
   arc(0,-3,43,3.35,6.1,'#111735',9);arc(0,-3,43,3.35,6.1,chrome,5)
   for(const s of [-1,1]){
    box(s*40-8,-10,16,30,chrome,6,'#00163c',2)
    box(s*42-4,-6,8,21,f,3)
    const p=s*15
    if(k===1)line([p-9,-14,p+6,1,p+9,-14],f,6)
    else oval(p,-6,6,10,f)
   }
   if(k===2)box(-10,11,20,6,f,2)
   else arc(0,4,14,.32,2.85,f,4)
   if(!k)for(let i=-26;i<=26;i+=2)line([-35,i,35,i],'#416d941e',.7)
  }else if(theme===7){
   malware(k,f,0)
  }else if(theme===8){
   for(let i of [-1,1]){
    line([i*12,-20,i*23,-44],'#461435',4)
    dot(i*23,-44,5,'#ffdc76','#46293b',1.4)
    for(let j=-1;j<2;j++)line([i*24,j*14+4,i*44,j*18+5],f,7)
   }
   oval(0,4,39,36,f,'#3f1e32',3)
   clipped(()=>fabric(-40,-39,80,80,k?6:1.6))
   g.setLineDash([3,2]);oval(0,4,36,33,null,'#fff9c7',1.3);g.setLineDash([])
   for(let u of k===3?[0]:[-16,16]){
    dot(u,-3,13,'#fffadb','#381632',1.7)
    dot(u,-3,9,'#3d2134')
    line([u-4,-7,u+4,1],'#ffdd9c',2);line([u+4,-7,u-4,1],'#ffdd9c',2)
   }
   arc(0,9,13,.4,2.7,'#3b1a31',2.4)
   if(!k)for(let i=-8;i<=8;i+=4)line([i-1,19-i*i*.04,i+1,24-i*i*.04],white,1)
  }else if(theme===9){
   burst(0,0,k===1?8:14,47,37,f)
   dot(0,0,31,ink)
   for(let i of k===3?[0]:[-12,12]){
    oval(i,-4,9,14,field);dot(i+4,-3,5,ink)
   }
   if(!k)arc(0,9,10,.4,2.8,field,2)
  }else if(theme===10){
   const lead='#090a1c',rim='#ffe0a2'
   poly([-43,-44,-13,-26,0,-40,13,-26,43,-44,34,-8,44,12,16,33,0,46,-16,33,-44,12,-34,-8],f,lead,5)
   for(let i of [-1,1]){
    poly([0,-34,i*37,-6,i*30,14,0,39],i>0?'#6c2b89':'#27368a',lead,2)
    poly([i*7,4,i*36,-11,i*20,13],rim,lead,2)
    poly([i*16,2,i*24,-2,i*20,9],lead)
    line([i*39,-36,i*25,-11],rim,1)
   }
   poly([-12,20,0,23,12,20,0,33],lead)
   symbol(0,-16,1,10,rim)
  }else{
   const edge='#391a10',gold='#ffd77b'
   for(let i of [-1,1]){
    line([i*8,-22,i*18,-43],edge,5);dot(i*18,-43,5,gold,edge,2)
    for(let j=0;j<3;j++)line([i*23,j*14-9,i*41,j*17-15,i*44,j*17-8],edge,5)
   }
   oval(0,7,37,37,grad(-30,-28,28,40,'#ffeb99',f,f,'#5e2318'),edge,3)
   clipped(()=>woodgrain(-40,-31,80,80))
   line([0,2,0,43],edge,2)
   for(let i of [-1,1]){
    oval(i*14,-6,14,16,'#ffeab8',edge,2)
    dot(i*11,-5,8,edge);dot(i*11-2,-8,2.7,white)
    for(const [u,v] of [[12,17],[24,11],[18,29]])dot(i*u,v,4,'#542719')
   }
   poly([-6,6,6,6,0,14],gold,edge,1)
  }
 },k===2?.12:k===1?-.09:0)
}

function mixdeck(){
 const silver=grad(0,0,0,810,'#36418b','#0c1231','#141a43','#05051a')
 box(0,0,1440,810,silver)
 for(let i=0;i<94;i++)line([0,i*9,1440,i*9],'#01051a55',4)
 function panel(x,y,w,h,r=26){
  box(x,y+7,w,h,'#03041d',r)
  box(x,y,w,h,grad(x,y,x,y+h,'#fff','#8596b2','#ccd5e8','#545d93','#aab4ca'),r,'#e0efff',2)
  box(x+9,y+10,w-18,h-20,'#080d27',r-5,'#18254e',4)
 }
 panel(486,24,468,763)
 playfield(501,65,48,field,'#2d4376')
 txt('01    NOVA',510,49,17,accent);txt('SPRINT    •    PLAY',928,49,16,blue,'right')
 for(let j=0;j<52;j++){
  const h=10+23*Math.abs(Math.sin(.3*j)*Math.cos(.17*j))
  for(let n=0;n<h;n+=5)box(511+j*8,770-n,6,3,n>24?red:n>16?yellow:accent)
 }
 panel(31,40,432,686,52)
 const x=246,y=362
 for(let r=195;r>155;r-=3)dot(x,y,r,grad(x-r,y-r,x+r,y+r,'#111348','#a4aaff','#080c24','#92a3d8','#1c2958'))
 dot(x,y,158,'#030825')
 for(let r=150;r>=97;r-=5)dot(x,y,r,null,'#374271',1.8)
 group(x,y,1,()=>around(64,j=>line([0,-174,0,-184],j<30?accent:'#344269',4)))
 glow(x,y,155,'#2064ffa9');bug(x,y,267)
 group(245,105,1,()=>{
  g.transform(1,0,-.17,1,0,0)
  center('PIXEL PLAGUE',0,0,76,grad(0,-29,0,30,white,'#8eeeff','#a5b1ff','#153796',white),'Barlow Condensed',900,'#172171',4)
 })
 center('S T E R E O   /   L A N   •   2 0 0 1',246,152,14,blue)
 center('47 %   REPARIERT',246,596,21,accent)
 row(106,650,63,117,(x,y,n)=>center(n,x,y,32,white))
 panel(979,40,433,295)
 txt('T I M E   L E F T',1016,87,16,blue);txt('08  VIREN',1375,87,22,accent,'right')
 center('01:24',1194,167,119,accent,'Consolas')
 for(let j=0;j<42;j++){
  const n=1+9*Math.abs(Math.sin(j*.24)*Math.cos(j*.08))
  for(let m=0;m<n;m++)box(1017+j*8.6,299-m*7,6,4,m>=8?yellow:blue)
 }
 panel(979,352,433,183)
 txt('NEXT   /   CHIPS',1017,398,21,white)
 queue(1038,429,68)
 panel(979,552,433,174)
 txt('TRENNER    4 / 4',1017,605,21,white)
 for(let j=0;j<4;j++){
  const xx=1041+j*98
  dot(xx,663,35,'#0e1845','#4f5685',2)
  arc(xx,663,29,2.4,6.99,accent,5)
  dot(xx,663,23,grad(xx-20,635,xx+20,685,white,'#445789','#a6b0d7'))
  line([xx,663,xx+14,672],black,4)
 }
 for(let x of [51,1005])for(let i=0;i<11;i++)box(x+i*36,756,24,7,i%2?blue:'#444d92',2)
}
// The virus has a separate silhouette at board size so the expression survives at 25 px.
function malware(k,light,phase){
 const dark='#030922',jade='#72ffed'
 if(k){
  if(k===1)burst(0,0,9,33,49,light,dark,3,-Math.PI/2)
  if(k===2)around(8,()=>{line([0,0,0,39],light,9);dot(0,40,7,light)})
  if(k===3)poly([-44,-35,-16,-26,0,-49,16,-26,44,-35,35,3,46,34,13,31,0,47,-13,31,-46,34,-35,3],light,dark,3)
  dot(0,0,37,grad(0,-37,0,38,white,light,light,'#361749'),light,2)
  oval(0,4,32,28,dark)
  for(const s of [-1,1])group(0,0,1,()=>{
   g.scale(s,1)
   path(k===2?'M3 -2 Q11 -2 23 -16 Q23 10 3 -2':'M2 0 L25 -15 Q23 8 2 0',light,light,2)
  })
  path(k===1?'M-26 4 Q0 16 26 4 Q0 46 -26 4':'M-25 5 Q-5 16 27 3 Q6 44 -25 5',white)
  poly([-12,9,-7,19,-4,10,1,12,6,20,10,9],dark)
  return
 }
 const laugh=phase||0
 glow(0,0,73,'#00ffe281')
 around(13,i=>{
  const h=46+Math.sin(i*8)*3
  path('M-8 -25 Q-1 -33 -4 -'+h+' L4 -'+h+' Q0 -33 9 -26',grad(-6,-45,6,-29,jade,'#037790',dark),jade,.55)
  box(-4,-h-2,8,4,'#157da0',1,jade,.8)
  box(-2,-h-1,4,1,white)
 })
 const shell='M0 -36 Q13 -37 22 -28 L37 -35 L34 -17 Q42 -6 33 8 L38 16 L27 17 Q22 34 0 38 Q-21 36 -28 19 L-40 15 L-34 7 Q-42 -9 -34 -19 L-38 -34 L-22 -28 Q-13 -36 0 -36Z'
 path(shell,grad(-13,-36,10,37,'#e1fff9',jade,'#068f9c','#152859','#54217b','#41fada'),jade,1.1)
 path('M-32 -25 Q0 -42 32 -25 L29 -18 Q42 0 26 16 Q21 31 0 36 Q-25 30 -28 14 Q-39 5 -30 -17Z',grad(0,-38,0,28,'#139baf','#132151',dark,'#300940'))
 for(const side of [-1,1])group(0,0,1,()=>{
  g.scale(side,1)
  path('M4 -16 Q13 -32 21 -30 L36 -44 Q35 -24 27 -16 L31 -16 Q26 -6 4 -5Z',grad(12,-36,25,-4,'#f1ffff',jade,'#106083','#0b1037'),dark,.8)
  path('M7 -17 L23 -28 L34 -41 L26 -26Z',jade)
  path('M1 -4 Q12 -10 32 -22 Q27 3 8 2 L3 1Z',dark,dark,2)
  glow(15,-7,16,'#ff196e98')
  path('M4 -4 Q12 -6 28 -17 Q24 3 4 -4',grad(17,-15,17,0,'#ff096e','#ff3763','#fff3ad'),'#ff7b99',.65)
  path('M13 -8 L17 -10 L15 -2Z',dark)
  path('M4 -7 L21 -20 L15 -13 L31 -22 Q17 -10 4 -7','#9efeee')
  path('M34 -6 L28 1 L36 -2 L28 8 L25 4Z','#00c6ba')
  path('M33 8 L24 14 L28 13 L22 23 L34 14 L30 14Z',jade)
  for(let i=0;i<5;i++)box(9+i*3,-24+i%2*3,1.7,1.7,'#8effff88')
 })
 group(0,4,1,()=>{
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
function library(){
 txt('LANcade',54,538,25,white)
 txt('SPIELEBIBLIOTHEK',177,540,17,accent)
 txt('47 %',451,537,27,accent,'right')
 for(let j=0;j<15;j++)box(55+26.6*j,563,23,5,j<7?accent:'#18566b',2)
 ;['Brickstorm','Galaxy Brawl','Cable Clash'].forEach((name,i)=>{
  const y=610+60*i,col=[accent,yellow,red][i]
  box(50,y-26,410,52,'#031932cb',9,'#73ffe530',1)
  group(85,y,1,()=>{
   if(i===0)for(let [x,z,f] of [[-1,0,blue],[0,0,blue],[1,0,blue],[1,1,blue],[-1,1,yellow],[0,1,yellow],[-1,-1,red],[0,-1,red]])box(x*11-5,z*11-5,10,10,f,1)
   if(i===1)poly([0,-19,6,-5,9,3,15,-5,18,14,7,9,0,16,-7,9,-18,14,-15,-5,-9,3],white,blue,2)
   if(i===2){line([-14,12,9,12,9,2,-11,2,-11,-11,9,-11],red,6);box(5,-16,11,10,white,2)}
   if(i)for(let n=0;n<6;n++)box(-26+n*7,(n*11)%32-14,6+n*2,2,n%2?red:blue)
  })
  txt(name,120,y,23,white,'left','Barlow',700)
  txt(['✓  Bereinigt','3 Viren','5 Viren'][i],435,y,20,col,'right','Barlow',700)
 })
}
function abyss(){
 box(0,0,1440,810,grad(0,0,0,810,'#0c5d85','#072845','#03122f','#030f24'))
 for(let i=0;i<26;i++){
  const x=rand()*1800
  poly([x,0,x+rand()*120,0,x-500,808,x-815,808],grad(0,0,0,655,'#81ffff0c','#0ab1d100'))
 }
 for(let i=0;i<430;i++){
  const x=rand()*1440,y=rand()*810,r=rand()**3*9+.6
  if(i%4===0)box(x,y,r,r,'#90ffe861')
  else dot(x,y,r,'#90ffe816','#89ffc74a',.6)
  if(i%5===0)glow(x,y,r*3.4,'#3effee4b')
 }
 for(let j=0;j<48;j++){
  const x=rand()*1440,y=rand()*210,step=j%2?35:-35
  line([x,810,x,810-y,x+step,775-y,x+step,750-y],'#1ec4db36',1.8)
  dot(x+step,750-y,3,'#25ffd68b')
 }
 glow(247,327,300,'#00d5d455')
 for(let j=0;j<18;j++){
  const x=(j%2?370:43)+rand()*74,y=200+rand()*260
  line([x,y,x+12,y,x+25,y-13,x+55,y-13],'#48efd765',1)
  box(x-3,y-3,6,6,j%4?accent:red)
 }
 txt('P I X E L',73,63,29,accent,'left','Georgia',400)
 txt('Plague',67,132,99,white,'left','Georgia',400)
 laughLoop()
 library()
 const x=525,y=55
 box(x-17,y-18,485,737,'#54e1e11a',32,'#9bffe395',2)
 playfield(x,y,50,'#031932e8','#2a4662',20,'#75e4ef7f',2)
 txt('N O V A    /    S P R I N T',1052,86,19,accent)
 txt('1:24',1040,199,124,white,'left','Barlow',500)
 txt('8 Viren',1053,291,36,accent,'left','Barlow',600)
 row(1071,357,47,105,(x,y,n)=>center(n,x,y,29,white))
 line([1047,415,1364,415],'#a0f4e469')
 txt('N Ä C H S T E   C H I P S',1050,470,18,accent)
 queue(1051,507,61)
 txt('TRENNER',1052,626,22,white)
 for(let i=0;i<4;i++){glow(1070+51*i,677,28,'#42fff48b');dot(1070+51*i,677,13,accent,'#ceffff',2)}
}
// Redraw only the mascot. Keep the static playfield steady, including on slow devices.
let laughFrame
function laughLoop(){
 cancelAnimationFrame(laughFrame)
 const backdrop=g.getImageData(58,165,395,355)
 function draw(phase){
  group(251,344+phase*4,3.15,()=>malware(0,accent,phase),-.085+phase*.035)
 }
 draw(.65)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let last=0
 function tick(now){
  if(theme!==7||reduced.matches)return
  if(now-last>48){
   last=now
   const time=now/1000
   const laugh=Math.max(0,Math.sin(time*1.6))
   g.putImageData(backdrop,58,165)
   draw(.26*Math.sin(time*2.7)+laugh*Math.sin(time*24)*.85)
  }
  laughFrame=requestAnimationFrame(tick)
 }
 laughFrame=requestAnimationFrame(tick)
}
function patchwork(){
 box(0,0,1440,810,'#1c4560');fabric(0,0,1440,810)
 for(let i=-840;i<1440;i+=9)line([i,0,i+810,810],'#ffffff08',3)
 function patch(x,y,w,h,color,r=19){
  shadow(7,7,'#070f20b2',()=>box(x,y,w,h,color,r,'#49233377',3))
  clipped(()=>fabric(x,y,w,h,4))
  stitch(x+7,y+7,w-14,h-14,r-3,color===field?'#a8784f':field)
 }
 stitch(18,16,1404,778,23,'#c7ab71',3)
 group(242,146,1,()=>{
  patch(-180,-95,360,182,field)
  center('PIXEL',0,-43,73,red,'Arial Black',900)
  center('PLAGUE',0,30,72,'#28506c','Arial Black',900)
 },-.073)
 shadow(10,9,'#06122c8c',()=>bug(247,440,326))
 group(239,696,1,()=>{patch(-172,-56,344,112,'#213448');row(-125,0,50,106,(x,y,n)=>center(n,x,y,28,field))},.06)
 patch(477,32,487,746,'#163044')
 playfield(496,51,50,'#f9ecd4','#72512b37',10)
 group(1191,161,1,()=>{
  patch(-181,-105,362,210,red)
  center('NOVA   /   SPRINT',0,-59,24,field)
  center('1:24',0,23,99,field,'Arial Black')
 },.054)
 patch(1010,303,361,96,field)
 center('8 Viren übrig',1190,350,34,ink)
 patch(1010,425,361,168,'#327c72')
 center('Nächste Chips',1190,471,26,field)
 queue(1060,504,58)
 patch(1010,619,361,138,field)
 txt('Trenner',1038,659,23,ink);meter(1183,647,158,22,4,4,red)
 txt('47 %',1038,711,24,ink);meter(1120,700,221,22,7,15,'#16847f')
 for(const [x,y,col] of [[53,301,yellow],[423,591,blue],[374,296,red],[997,206,yellow],[1400,489,blue]]){
  dot(x,y,21,col,'#132137',2);dot(x,y,16,null,'#fff7',2)
  for(const a of [-1,1])line([x-6,y-6*a,x+6,y+6*a],field,3)
 }
}
function signal(){
 box(0,0,1440,810,field)
 box(0,0,503,810,red)
 txt('Pixel',35,105,131,ink,'left','Arial',900)
 txt('Plague',35,220,131,ink,'left','Arial',900)
 bug(253,496,386)
 txt('01',42,744,44,ink)
 txt('NOVA    /    SPRINT',458,748,22,ink,'right')
 playfield(555,55,50,'#dad8cd','#17191959',0,ink,3)
 const x=1051
 for(const y of [55,275,495,655,755])box(x,y,339,4,ink)
 txt('RESTZEIT',x,90,20)
 txt('1:24',x-6,183,130,ink,'left','Arial',900)
 txt('VIREN',x,311,20)
 txt('08',x-5,407,137,red,'left','Arial',900)
 for(let i=0;i<3;i++){bug(x+220,345+i*54,42,i+1);txt([2,3,3][i],x+273,345+i*54,32)}
 txt('DANACH',x,530,20);queue(x,561,72)
 txt('47 % REPARIERT',x,690,18);txt('TRENNER',1386,690,17,ink,'right')
 meter(x,718,188,19,7,15,red);meter(1290,718,103,19,4,4,ink)
}

function chapel(){
 const lead='#060916',brass='#e9b569'
 box(0,0,1440,810,grad(0,0,0,810,'#191a3a','#331c44','#0b0d27'))
 const jewel=['#252276','#077486','#61387b','#232460','#2c4f9d','#983857']
 for(let y=-80;y<910;y+=82)for(let x=0;x<1500;x+=65){
  const u=x+(y%164===2?32:0)
  poly([u,y-41,u+32,y,u,y+41,u-32,y],jewel[Math.floor(rand()*6)],lead,3)
 }
 box(0,0,1440,810,'#09051eb2')
 function frame(x,y,w,h){
  box(x-6,y-6,w+12,h+12,lead,6,brass,2)
  box(x,y,w,h,grad(0,y,0,y+h,'#191334','#0e101e'),3,brass,2)
  for(const u of [x,x+w])for(const v of [y,y+h])burst(u,v,4,14,7,brass,lead,1)
 }
 function rose(x,y,r){
  group(x,y,r/200,()=>{
   dot(0,0,202,lead,brass,4)
   around(32,j=>{
    poly([-18,-193,18,-193,12,-160,0,-142,-12,-160],jewel[j%6],lead,3)
    poly([-7,-177,0,-191,7,-177,0,-166],brass)
   })
   dot(0,0,156,lead,brass,2)
   around(12,j=>{
    path('M0 -155 Q60 -105 0 -33 Q-60 -105 0 -155Z',grad(0,-153,0,-49,j%2?'#f88848':'#61dded',j%2?'#b32c6c':'#2332bb'),lead,4)
    poly([0,-139,11,-108,0,-68,-11,-108],j%2?'#ffe98e':'#8de1fc',lead,2)
   })
   dot(0,0,95,'#131536',brass,4)
   dot(0,0,85,'#2d1443',brass,1)
  })
 }
 frame(41,49,379,135)
 center('Pixel Plague',230,117,49,ink,'Georgia',700)
 rose(230,412,204);bug(230,414,164)
 frame(45,650,372,104);row(105,701,53,113,(x,y,n)=>center(n,x,y,32,ink))
 frame(477,39,486,732)
 playfield(495,55,50,'#070d25','#4c4762',1,brass)
 for(let i=0;i<11;i++)for(let u of [486,954])burst(u,87+i*64,4,7,4,brass)
 frame(1020,49,374,284)
 center('NOVA   •   SPRINT',1207,100,21,brass)
 center('1:24',1207,193,101,ink)
 center('8 Viren',1207,284,37,brass)
 frame(1020,372,374,168)
 center('Nächste Chips',1207,411,26,ink)
 queue(1061,449,65)
 frame(1020,581,374,171)
 txt('Trenner',1045,627,25,ink)
 for(let j=0;j<4;j++)symbol(1216+j*43,627,1,16,blue)
 txt('47 % repariert',1045,684,25,ink);meter(1045,716,327,16,7,15,brass)
 grain(55000,'#fff6b418')
}
function timber(){
 const gold='#f5cb79',deep='#432316'
 box(0,0,1440,810,'#64311f')
 for(let j=0;j<9;j++){
  const y=j*101
  box(0,y,1440,100,grad(0,y,0,y+100,'#af7044','#804322','#6f381b','#391e15'))
  woodgrain(0,y,1440,100)
 }
 function tray(x,y,w,h){
  box(x,y+9,w,h,'#23100b',23)
  box(x,y,w,h,grad(x,y,x+w,y+h,'#f8cb8c','#ae6b30','#ebaf68'),23,deep,3)
  clipped(()=>woodgrain(x,y,w,h))
  box(x+13,y+13,w-26,h-26,'#321708',15,'#ffdea4',2)
  box(x+15,y+18,w-30,h-34,grad(x,y,x+w,y+h,'#87512f','#59301e'),13)
  clipped(()=>woodgrain(x,y,w,h))
  for(let u of [x+14,x+w-14])for(let v of [y+14,y+h-14]){
   dot(u,v,6,gold,deep);line([u-3,v-3,u+3,v+3],deep,1.5)
  }
 }
 tray(48,31,509,743)
 const x=86,y=52,z=50
 for(let j=0;j<14;j++)for(let i=0;i<9;i++){
  const u=x+i*z,v=y+j*z
  box(u,v+2,49,49,'#c48842',7)
  box(u,v,49,48,grad(0,v,0,v+48,'#281309','#6e3823'),7)
 }
 position(x,y,z,bug,piece)
 tray(600,33,789,130)
 center('PIXEL  PLAGUE',994,103,71,deep,'Georgia',900)
 center('PIXEL  PLAGUE',994,99,71,gold,'Georgia',900)
 tray(600,198,376,392)
 center('NOVA    /    SPRINT',790,247,22,gold)
 shadow(10,8,'#28120690',()=>bug(782,402,231))
 center('8 Viren',790,539,36,ink)
 tray(1004,198,385,177)
 center('Restzeit',1197,243,21,gold)
 center('1:24',1197,309,83,ink)
 tray(1004,406,385,184)
 center('Nächste Chips',1197,456,24,gold)
 queue(1053,490,64)
 tray(600,622,789,151)
 txt('47 % repariert',641,666,25,ink)
 txt('Trenner',1099,666,25,ink)
 for(const [u,n] of [[646,15],[1111,4]]){
  line([u,714,u+n*27+29,714],deep,10);line([u,712,u+n*27+29,712],gold,4)
  for(let i=0;i<n;i++){
   const h=i<7?red:gold
   const x=u+14+i*27+(i>=7?27:0)
   oval(x,713,12,23,grad(x-12,0,x+12,0,deep,h,'#ffe6af',h,deep),deep,1)
  }
 }
 for(let i=0;i<4;i++)symbol(1273+i*21,714,1,8,gold)
}

