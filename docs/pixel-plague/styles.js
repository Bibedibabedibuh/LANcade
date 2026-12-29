// Twelve art directions for the same Pixel Plague position. All shapes drawn locally.
const c=document.querySelector('canvas'),g=c.getContext('2d')
const names=['Desktop 98','Phosphor','Gummiwelt','Krawall-Comic','Reaktor 07','Tusche']
const details=[
 'Die Partie läuft als Virenscanner auf einem LAN-Rechner. Dialogfenster, Disketten und eine freche Fehlerbox begleiten jeden Treffer.',
 'Ein grüner Röhrenmonitor zeigt den Kampf als Vektorgrafik. Der Virus verzerrt die Signallinien und zerfällt beim Treffer in leuchtende Punkte.',
 'Die Viren sind kleine, elastische Monster. Glänzende Gelchips verformen sich beim Landen und federn beim Trennen auseinander.',
 'Ein Arcade-Comic mit groben Rasterpunkten. Der Virus springt aus seinem Bildrahmen, bei einer Kette knallt ein Sprechblasen-Effekt ins Bild.',
 'Die Platine sitzt in einer schweren Quarantänestation. Mechanische Riegel, Warnstreifen und ein optischer Sensor reagieren auf den Befall.',
 'Ruhige Tuschelandschaft auf rauem Papier. Die Viren tragen Masken, die Chips sehen aus wie lackierte Siegel. Reparierte Bildteile kehren mit einem Pinselstrich zurück.'
]
const palettes=[
 ['#008282','#101324','#ffffff','#000482','#c4c6c6','#ee3558','#06a9ea','#ffc32a','Tahoma'],
 ['#041714','#71ffb3','#04241f','#c4ffe4','#082d23','#ff7e7e','#61ecff','#ffe680','Consolas'],
 ['#74dbf4','#441454','#fff3ff','#ff4aa4','#ffe8fc','#ff4272','#1fbff8','#ffbb17','Arial Rounded MT Bold'],
 ['#ffda27','#130e23','#fffbe9','#ff4532','#1687ca','#ff3643','#1da4ff','#ffc813','Impact'],
 ['#171c20','#ffba43','#0c141b','#eb8031','#30393f','#ff4844','#39d0ff','#ffe15b','Barlow Condensed'],
 ['#e9dfc6','#241f1a','#eee7d6','#bc3225','#c6bdab','#bc3225','#2c647a','#ad7824','Georgia'],
 ['#080d27','#e7f8ff','#051132','#b8ff34','#7086ab','#ff4876','#22dfff','#ffd63c','Barlow'],
 ['#03122f','#d4fff8','#031932','#60ffdb','#4d61ac','#ff619b','#52deff','#ffdb62','Barlow'],
 ['#1c4560','#34293d','#fff3d4','#e43e65','#294f70','#ce3654','#2476ac','#e68a17','Barlow'],
 ['#ebe7da','#121212','#f5f2e7','#f93818','#d0cbbe','#f93818','#2253c6','#f3be00','Arial'],
 ['#070d25','#fff2c4','#141937','#e14465','#1a1434','#e63154','#16c4e3','#edab28','Georgia'],
 ['#54291d','#ffecb4','#fff0d6','#df5129','#a36634','#e54727','#2eb3c0','#ffc331','Georgia']
]
let theme,back,ink,field,accent,base,red,blue,yellow,font,colors,seed
const white='#fff',black='#070821',tau=Math.PI*2
function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
function fill(f,s,w){if(f){g.fillStyle=f;g.fill()}if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke()}}
function box(x,y,w,h,f,r=0,s,l=2){g.beginPath();g.roundRect(x,y,w,h,r);fill(f,s,l)}
function oval(x,y,w,h,f,s,l=2){g.beginPath();g.ellipse(x,y,w,h,0,0,tau);fill(f,s,l)}
const dot=(x,y,r,f,s,l)=>oval(x,y,r,r,f,s,l)
function poly(a,f,s,w=2,close=true){g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);if(close)g.closePath();fill(f,s,w)}
function line(a,s,w=2){poly(a,null,s,w,false)}
function txt(a,x,y,z,f=ink,align='left',type=font,weight=800,border,bw=4){
 g.font=weight+' '+z+'px "'+type+'",sans-serif';g.textAlign=align;g.textBaseline='middle'
 if(border){g.strokeStyle=border;g.lineWidth=bw;g.strokeText(a,x,y)}
 g.fillStyle=f;g.fillText(a,x,y)
}
function center(a,x,y,z,f,type,weight,s,bw){txt(a,x,y,z,f,'center',type,weight,s,bw)}
function group(x,y,s,fn,angle=0){g.save();g.translate(x,y);g.scale(s,s);g.rotate(angle);fn();g.restore()}
function grad(x,y,u,v,...a){const t=g.createLinearGradient(x,y,u,v);a.forEach((f,i)=>t.addColorStop(i/(a.length-1),f));return t}
function glow(x,y,r,f){let t=g.createRadialGradient(x,y,0,x,y,r);t.addColorStop(0,f);t.addColorStop(1,f.slice(0,7)+'00');dot(x,y,r,t)}
function burst(x,y,n,r,k,f,s,w,turn=0){
 const a=[]
 for(let i=0;i<n*2;i++){let b=turn+Math.PI*i/n,d=i%2?r:k;a.push(x+Math.cos(b)*d,y+Math.sin(b)*d)}
 poly(a,f,s,w)
}
function grain(amount,col){for(let i=0;i<amount;i++)box(rand()*1440,rand()*810,1+rand()*2,1.3,col)}
function face(x,y,z,k=0){
 const neon=theme===1,paper=theme===5,hard=theme===4,cart=theme===3,candy=theme===2,desk=theme===0
 group(x,y,z/100,()=>{
  const col=k?colors[k]:['#ffe04e','#0f6d4e','#a655f4','#9d43cc','#632e15','#262222'][theme],edge=neon?ink:hard?'#84929b':desk?black:ink
  const side=k===2,cyclops=k===3||hard
  if(paper){
   for(let j=0;j<90;j++){const a=rand()*tau,d=rand()*15+35;dot(Math.cos(a)*d,Math.sin(a)*d,rand()*3,col)}
   for(let s of [-1,1])poly([s*15,-25,s*39,-50,s*36,-8],col)
   oval(0,0,42,37,col)
   poly([-33,-12,-12,-29,0,-22,13,-29,33,-12,24,16,0,34,-23,18],field)
   for(let s of [-1,1]){poly([s*7,1,s*29,-12,s*19,3,s*8,6],ink);line([s*23,8,s*13,12],red,3)}
   poly([-9,16,0,13,9,16,0,22],red)
   if(k){dot(0,-15,6,col)}else{dot(0,-15,5,red);line([-7,-9,0,-5,7,-9],red,1.5)}
   return
  }
  if(cart){
   poly([-47,-21,-24,-17,-18,-43,1,-29,34,-47,30,-21,48,-17,38,7,43,33,19,32,1,44,-30,37,-38,15],col,ink,5)
   poly([-36,4,-12,28,21,24,37,8,38,26,17,28,0,40,-27,34],ink)
   if(cyclops){dot(0,-10,17,white,ink,4);dot(4,-11,11,ink);dot(6,-15,3,white)}
   else for(const i of [-1,1]){
    poly([i*3,-6,i*35,-20,i*23,2,i*11,2],white,ink,3)
    dot(i*15,-5,5,ink)
   }
   poly([-28,8,-2,13,35,3,19,23,-14,26],white,ink,3)
   line([-21,16,2,19,26,11],ink,2)
   for(let j=-13;j<=20;j+=8)line([j,13-Math.max(j/4,0),j+3,23-Math.max(j/6,0)],ink,1.8)
   return
  }
  if(hard){
   for(let j=0;j<8;j++)group(0,0,1,()=>{
    line([18,0,34,0,41,9,49,9],'#101215',8);line([18,0,34,0,41,9,49,9],edge,4);box(46,6,6,6,col)
   },j*tau/8)
   burst(0,0,8,36,36,grad(-20,-40,15,34,'#c6cfd1','#526068','#171d21','#55646c'),black,3,.4)
   dot(0,0,29,'#080d10','#253137',3)
   dot(0,0,23,k?col:'#f45b26')
   dot(0,0,18,'#25151a','#ffffba',1.3)
   dot(0,0,12,k?col:'#ff5014');dot(1,1,7,black);dot(-4,-5,3,white)
   if(!k)glow(0,0,39,'#ff440092')
   return
  }
  if(desk){
   const matrix=k===1?['100000001','011000110','111111111','111111111','111111111','011111110','101000101']:
    side?['010000010','001000100','011111110','111111111','111111111','111111111','010101010']:
    ['000111000','101111101','011111110','111111111','011111110','101111101','000111000']
   for(const [color,pad,dy] of [[black,3,2],[col,0,0]])matrix.forEach((row,j)=>[...row].forEach((a,i)=>{if(a==='1')box(i*10-45-pad,j*10-35-pad+dy,10+pad*2,10+pad*2,color)}))
   for(let j of cyclops?[0]:[-19,19]){
    box(j-11,-13,22,22,black);box(j-9,-11,18,17,white);box(j-4,-6,9,12,black)
   }
   box(-12,13,24,6,black)
   if(!k){box(-40,-1,5,9,white);box(32,6,7,6,white)}
   return
  }
  if(neon){
   burst(0,0,side?8:12,47,33,'#05271f',k?col:ink,3,.25)
   for(const r of [30,39])dot(0,0,r,null,k?col:ink,1)
  }else{
   if(k!==2&&!candy)for(let s of [-1,1])poly([s*8,-23,s*36,-46,s*36,-8],col,edge,5)
   for(let j=0;j<8;j++){
    const a=j*tau/8
    dot(37*Math.cos(a),35*Math.sin(a),side?11:8,col,edge,4)
   }
   oval(0,1,41,38,col,edge,4)
   if(candy){oval(0,5,38,33,grad(0,-30,0,35,'#ffffff90','#ffffff00','#53154275'));oval(-13,-25,11,4,'#ffffffbc')}
  }
  for(const u of cyclops?[0]:[-16,16]){
   const y=cyclops?-5:-6,r=cyclops?19:13
   oval(u,y,r,r+2,neon?'#041e19':white,edge,3)
   oval(u+2,y+2,r*.49,r*.72,neon?col:ink)
   dot(u+3,y-2,3,white)
   if(!cyclops&&!side&&!candy)line([u*1.8,-23,u*.33,-13],edge,4)
  }
  if(candy){oval(-26,12,8,4,"#ff89b8");oval(26,12,8,4,"#ff89b8")}
  oval(0,18,side?9:16,9,neon?ink:black)
  if(!neon){oval(0,22,9,4,'#ff70a9');if(!candy){poly([-12,12,-5,12,-8,19],white);poly([5,12,12,12,8,19],white)}}
 },k?0:-.12)
}
function symbol(x,y,k,z,f){
 if(k===1)poly([x,y-z,x+z,y,x,y+z,x-z,y],f)
 if(k===2)dot(x,y,z*.93,f)
 if(k===3)poly([x,y-z,x+z,y+z*.8,x-z,y+z*.8],f)
}
function part(x,y,z,a,b=0,v=false){
 const n=b?2:1,w=z*n-4,h=z-4
 group(x+z*(v?1:n)/2,y+z*(v?n:1)/2,1,()=>{
  const neon=theme===1,candy=theme===2,cart=theme===3,paper=theme===5,hard=theme===4
  const r=[0,5,h/2,10,5,3][theme]
  const edge=neon?colors[a]:theme===0?'#120f31':hard?'#050d11':ink
  const paint=b?grad(-3,0,3,0,colors[a],colors[a],colors[b],colors[b]):colors[a]
  if(cart||paper)box(-w/2+2,-h/2+3,w,h,ink,r)
  box(-w/2,-h/2,w,h,paint,r,edge,neon?1:3)
  if(neon)box(-w/2+2,-h/2+2,w-4,h-4,field,r)
  else if(!cart&&!paper){
   box(-w/2+2,-h/2+2,w-4,h-4,grad(0,-h/2,0,h/2,'#ffffffe6','#ffffff37','#00000000','#09104a68'),r)
   box(-w/2+8,-h/2+4,w-16,3,'#ffffffb0',2)
   if(theme===0){line([-w/2,-h/2,-w/2,h/2,w/2,h/2],'#00000085',3)}
   if(hard)for(const d of [-1,1])for(const q of [-1,1])dot(d*(w/2-6),q*(h/2-6),2,black)
  }
  if(b&&!neon&&!candy)line([0,-h*.45,0,h*.45],'#00000056',1.5)
  for(const [u,k] of b?[[-z/2,a],[z/2,b]]:[[0,a]])group(u,0,1,()=>symbol(0,0,k,z*.19,neon?colors[k]:paper?field:cart?white:ink===colors[k]||hard?black:ink),v?-Math.PI/2:0)
 },v?Math.PI/2:0)
}

function board(x,y,s){
 const w=s*9,h=s*14
 const edge=theme===0?ink:theme===4?'#657884':ink
 if(theme===2)box(x-14,y-14,w+28,h+36,'#9b389f',34,ink,6)
 if(theme===3)box(x+9,y+8,w,h,ink)
 if(theme===4)box(x-16,y-16,w+32,h+32,grad(0,y,0,y+h,'#8e9ba1','#202930','#445360'),12,black,4)
 box(x,y,w,h,theme===2?grad(0,y,0,y+h,'#442270','#642365'):field,theme===2?22:0,edge,[4,2,7,8,7,2][theme])
 const grid=['#a9b5c6','#25704e','#b68af348','#36324545','#7195a43d','#4b352638'][theme]
 for(let i=1;i<9;i++)line([x+i*s,y,x+i*s,y+h],grid,1)
 for(let i=1;i<14;i++)line([x,y+i*s,x+w,y+i*s],grid,1)
 if(theme===1||theme===4)for(let i=1;i<14;i++){
  line([x-9,y+i*s,x,y+i*s],ink,2)
  line([x+w,y+i*s,x+w+9,y+i*s],ink,2)
 }
 position(x,y,s,face,part)
}
function position(x,y,s,face,part){
 for(const [i,j,k] of [[1,4,1],[2,1,2],[3,7,3],[6,2,1],[7,5,2],[4,3,2],[5,0,3],[5,1,3]])face(x+(i+.5)*s,y+(13.5-j)*s,s*.98,k)
 for(const [i,j,a,b,v] of [[0,0,3,2],[2,0,1,2],[7,1,1,2],[4,5,2,3],[0,2,2,1,1],[1,2,1,3,1],[3,2,1,3,1],[8,3,3,2,1],[4,4,2],[5,2,3],[6,0,2],[7,0,3],[8,0,2],[2,2,1],[3,11,1,2]]){
  part(x+s*i,y+(13-j)*s,s,a,b,v)
 }
 g.save();g.setLineDash([6,4])
 for(let i=3;i<5;i++)box(x+i*s+5,y+5*s+5,s-10,s-10,null,7,colors[i-2],3)
 g.restore()
}
function preview(x,y,s){part(x,y,s,3,1);part(x+s*2.7,y,s,2,1)}
function counts(x,y,s){
 for(let i=0;i<3;i++){face(x+i*s*1.94,y,s,i+1);center([2,3,3][i],x+(i*1.94+.78)*s,y,33,theme===2?ink:theme===4?white:ink)}
}
function meter(x,y,w,h,n=7,m=15,f=accent){
 for(let i=0;i<m;i++)box(x+w*i/m,y,w/m-3,h,i<n?f:theme===1?'#193f30':'#08093433',theme===2?8:0)
}
function bevel(x,y,w,h,down=false){
 const u=down?'#484848':white,v=down?white:'#343434'
 box(x,y,w,h,'#c4c6c6')
 line([x,y+h,x,y,x+w,y],u,3);line([x+w,y,x+w,y+h,x,y+h],v,3)
 line([x+w-3,y+3,x+w-3,y+h-3,x+3,y+h-3],down?'#ddd':'#777',2)
}
function win(x,y,w,h,title){
 box(x+9,y+9,w,h,'#00242c70')
 bevel(x,y,w,h)
 box(x+5,y+5,w-10,32,grad(x,0,x+w,0,'#000080','#1663a2'))
 txt(title,x+13,y+20,18,white)
 bevel(x+w-37,y+9,26,23);center('×',x+w-24,y+20,21,ink)
}
function desktop(){
 box(0,0,1440,810,back)
 for(let i=0;i<4;i++){
  const y=40+i*121
  if(i===0){
   bevel(33,y,53,43);box(38,y+5,42,30,'#102440');box(40,y+7,38,26,'#2a9ede');bevel(30,y+44,59,12)
  }else if(i===2){box(34,y,50,53,'#242559');box(42,y,32,19,white);box(41,y+30,35,23,'#ddd');box(61,y,8,15,black)}
  else{box(26,y+7,31,16,'#ffe175',2,black);box(26,y+15,61,40,'#ffec8c',2,black);box(30,y+17,54,4,white)}
  center(['Rechner','Spiele','Backup','LAN'][i],59,y+76,17,white,'Tahoma',400)
 }
 win(141,84,321,304,'Virus gefunden!')
 face(301,214,177)
 center('Pixel Plague',300,321,33,black)
 center('Quarantäne aktiv',300,354,18,ink,'Tahoma',400)
 win(481,10,479,749,'Pixel Plague.exe   –   Sprint')
 txt('Datei      Spiel      Ansicht      ?',494,65,17,ink,'left','Tahoma',400)
 board(504,80,48)
 win(988,76,364,228,'Status   –   Nova')
 txt('Verbleibend',1009,155,20);txt('1:24',1325,156,40,accent,'right')
 txt('8 Viren',1010,207,21,red);txt('47 % repariert',1325,207,19,ink,'right')
 bevel(1008,246,318,33,true);meter(1013,251,311,23,7,15,accent)
 win(1001,332,359,209,'Nächste Chips')
 preview(1047,389,56);txt('Trenner',1023,490,20);meter(1152,476,184,27,4,4,accent)
 win(164,438,299,170,'Virenscanner')
 counts(211,535,42)
 win(1011,571,368,113,'Netzwerk')
 txt('Status',1033,645,19);txt('Verbunden',1352,645,20,'#086637','right')
 box(0,767,1440,43,'#c0c0c0');box(0,768,1440,3,white)
 bevel(7,774,107,31);center('Start',60,789,21)
 bevel(129,774,241,31,true);txt('Pixel Plague',144,790,18)
 bevel(1298,774,135,31,true);center('23:47',1364,790,19)
}
function phosphor(){
 box(0,0,1440,810,back)
 glow(675,405,830,'#0e644934')
 box(27,24,1386,762,null,24,ink)
 for(let i=0;i<7;i++)line([44,68+i*4,383,68+i*4],ink,1)
 txt('PP / 02   ·   LANCADE',62,53,17)
 txt('PIXEL',56,150,96);txt('PLAGUE',56,240,96)
 txt('> QUARANTÄNE AKTIV_',61,310,24)
 const x=246,y=489
 for(let r=40;r<=160;r+=30)dot(x,y,r,null,'#217952',2)
 line([59,y,433,y],ink,1);line([x,y-153,x,y+153],ink,1)
 poly([x,y,x+103,y-99,x+139,y-30],'#52d69133')
 face(x,y,234)
 txt('VIRENSIGNATUREN',62,675,19)
 counts(100,731,54)
 board(491,52,50)
 txt('SPRINT    /    NOVA',1006,77,24)
 line([1006,113,1374,113],ink)
 txt('RESTZEIT',1006,151,23)
 txt('01:24',1000,225,112)
 txt('08 VIREN',1006,322,57)
 txt('REPARATUR     47 %',1006,397,24)
 meter(1006,427,365,31,7,15,ink)
 txt('NÄCHSTE CHIPS',1006,525,24);preview(1025,558,68)
 txt('TRENNER   [4 / 4]',1006,691,24);meter(1006,725,365,16,4,4,ink)
 for(let j=0;j<810;j+=4)box(0,j,1440,1,'#000e0760')
}
function candy(){
 box(0,0,1440,810,grad(0,0,0,810,'#7b70fe','#52dff5','#fff9c9'))
 for(let i=0;i<95;i++){
  const x=rand()*1440,y=rand()*810
  if(i%3===0)burst(x,y,4,4,13,white)
  else dot(x,y,rand()*19,'#ffffff33',white,1)
 }
 for(let j=0;j<3;j++)for(let i=0;i<16;i++){
  const r=80+rand()*55
  dot(i*110,710+j*77+rand()*50,r,[white,'#ffb8e4','#fb7ccc'][j])
 }
 function sweet(x,y,w,h){box(x,y+9,w,h,'#ae56cd',34,ink,6);box(x,y,w,h,field,34,ink,6);box(x+23,y+9,w-46,8,white,6)}
 group(238,141,1,()=>{
  for(const [s,y,f] of [['PIXEL',-36,'#ffe430'],['PLAGUE',48,'#fb49ac']]){
   center(s,0,y+9,86,white,'Arial Black',900,ink,22);center(s,0,y,86,f,'Arial Black',900,white,9)
  }
 },-.11)
 face(240,435,360)
 sweet(47,643,387,112)
 counts(107,699,63)
 board(495,54,50)
 sweet(1004,49,385,253)
 center('SPRINT  •  NOVA',1196,97,26)
 center('1:24',1196,176,112,accent,'Arial Black',900,ink,6)
 center('8 Viren übrig',1196,260,32)
 sweet(1004,343,385,182)
 center('Nächste Chips',1196,390,30)
 preview(1049,427,62)
 sweet(1004,566,385,188)
 txt('Trenner',1034,620,26);meter(1183,605,168,28,4,4,accent)
 txt('47 % repariert',1034,676,25);meter(1035,701,320,22,7,15,'#2cd3c0')
}
function comic(){
 box(0,0,1440,810,back)
 for(let i=0;i<36;i++)group(720,405,1,()=>poly([0,0,1000,0,1000,86],'#ffaa1a'),i*tau/36)
 for(let i=0;i<1440;i+=12)for(let j=0;j<810;j+=12)dot(i,j,3,'#cf372448')
 function card(x,y,w,h,color){box(x+8,y+9,w,h,ink);box(x,y,w,h,color,0,ink,7)}
 group(221,131,1,()=>{
  for(const [s,y,f] of [['PIXEL',-45,white],['PLAGUE',48,accent]]){
   center(s,9,y+8,113,ink,font,400,ink,15);center(s,0,y,113,f,font,400,ink,10)
  }
 },-.15)
 burst(233,435,16,143,224,white,ink,6)
 face(222,444,299)
 group(236,689,1,()=>{card(-180,-51,360,102,field);counts(-120,0,58)},-.05)
 board(490,51,50)
 group(1182,146,1,()=>{
  card(-181,-100,362,202,blue)
  center('NOVA   /   SPRINT',0,-57,35,white,font,400,ink,5)
  center('1:24',0,33,123,back,font,400,ink,7)
 },.06)
 group(1199,357,1,()=>{card(-196,-64,392,128,red);center('8 VIREN!',0,4,90,white,font,400,ink,6)},-.07)
 card(1010,461,381,159,field);center('NÄCHSTE CHIPS',1200,497,34,ink,font,400);preview(1057,533,61)
 card(1010,654,381,104,field)
 txt('TRENNER',1032,687,28,ink,'left',font,400);meter(1183,674,180,25,4,4,blue)
 txt('REPARIERT   47 %',1032,730,25,ink,'left',font,400);meter(1210,720,153,17,7,15,red)
}

function reactor(){
 box(0,0,1440,810,grad(0,0,0,810,'#34414a','#0d1318','#232e35'))
 for(let x=0;x<1440;x+=33)for(let y=0;y<810;y+=34)dot(x,y,6,'#111a20','#53616b',1)
 const steel=grad(0,0,1440,810,'#41494f','#69747b','#161f28','#525a5d')
 function stripe(x,y,w){
  box(x,y,w,19,ink)
  for(let u=0;u<w-20;u+=36)poly([x+u,y+19,x+u+12,y,x+u+28,y,x+u+16,y+19],black)
 }
 function plate(x,y,w,h){
  box(x+5,y+7,w,h,'#101519',9)
  box(x,y,w,h,steel,9,'#929da3',2)
  box(x+12,y+12,w-24,h-24,field,7,'#11171d',3)
  for(let i of [x+10,x+w-10])for(let j of [y+10,y+h-10]){dot(i,j,7,'#8395a0',black);line([i-3,j+3,i+3,j-3],black,2)}
 }
 plate(34,30,392,750)
 stripe(57,55,346)
 txt('QUARANTÄNE    /    07',70,111,25,'#c8d0d5')
 txt('PIXEL',64,178,101,white)
 txt('PLAGUE',64,262,101,ink)
 for(let i=0;i<60;i++)group(230,466,1,()=>box(-2,144,4,i%5?7:15,i%5?'#5c6872':ink),i*tau/60)
 dot(230,466,133,'#11171d','#596875',6)
 glow(230,466,130,'#ff440036');face(230,466,246)
 counts(100,683,58);stripe(57,733,346)
 board(494,55,50)
 plate(1007,30,397,263)
 txt('NOVA   /   SPRINT',1047,79,28,'#b3c2c9')
 txt('01:24',1040,165,116,ink,'left','Consolas')
 box(1045,225,314,35,'#57231d',3)
 center('08 VIREN   •   ISOLIERT',1202,240,23,'#ffb092')
 plate(1007,321,397,192);txt('ZUFUHR',1044,370,26,'#c3d6e1');preview(1051,407,66)
 plate(1007,542,397,238)
 txt('TRENNER',1044,592,27,white);meter(1190,582,171,24,4,4,ink)
 txt('REPARATUR',1044,668,28,white);txt('47 %',1357,668,36,ink,'right');meter(1044,713,322,24,7,15,ink)
 grain(41000,'#ffffff15')
}
function paper(){
 box(0,0,1440,810,back)
 dot(234,364,151,red)
 for(let j=0;j<4;j++){
  const path=[]
  for(let x=-5;x<1450;x+=5)path.push(x,558+j*95+Math.sin(x*.008+j*3)*68+Math.cos(x*.023)*21+rand()*12)
  poly([...path,1445,810,-5,810],['#c4b8a5','#aa9e8b','#677777','#3a4745'][j])
 }
 for(let i=0;i<9;i++){
  const x=rand()*385+42,y=rand()*65+193
  line([x-9,y-4,x,y,x+8,y-6],ink,2)
 }
 for(let j=0;j<15;j++){
  const y=701+rand()*122,x=rand()*1450
  line([x,y,x+rand()*170,y-3],'#e9dfc650',3)
 }
 group(60,102,1,()=>{
  txt('Pixel',0,0,86,ink);txt('Plague',0,79,86,ink)
  box(269,-24,67,61,red,4)
  center('PP',303,8,36,field)
 },-.065)
 face(240,399,308)
 box(55,625,372,104,field,0,ink)
 counts(114,676,58)
 board(495,55,50)
 txt('NOVA     /     SPRINT',1013,95,24)
 line([1010,129,1370,126],ink,3)
 txt('1:24',1008,212,105,red)
 txt('8 Viren',1015,302,43)
 txt('Nächste Chips',1015,390,26)
 preview(1014,425,65)
 box(1000,553,379,190,field,0,ink)
 txt('Trenner',1023,606,25);meter(1190,597,160,20,4,4,ink)
 txt('47 % repariert',1024,669,25);meter(1025,700,327,16,7,15,red)
 grain(110000,'#42250c11')
}
const artists=[desktop,phosphor,candy,comic,reactor,paper]
for(const [name,detail,draw] of moreStyles){
 names.push(name);details.push(detail);artists.push(draw)
}
function paint(i){
 theme=i;seed=421
 ;[back,ink,field,accent,base,red,blue,yellow,font]=palettes[i]
 colors=[null,red,blue,yellow]
 g.lineJoin='round';g.lineCap='round'
 artists[i]()
 document.querySelectorAll('nav button').forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
 document.querySelector('p').textContent=details[i]
 c.setAttribute('aria-label','Pixel Plague • '+names[i])
}
names.forEach((s,i)=>{
 const b=document.createElement('button');b.textContent=(i+1)+'  '+s;b.onclick=()=>paint(i);document.querySelector('nav').append(b)
})
window.onkeydown=e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();paint((theme+(e.key==='ArrowRight'?1:names.length-1))%names.length)}
 if(/^[1-9]$/.test(e.key))paint(+e.key-1)
}
c.onclick=()=>paint((theme+1)%names.length)
document.querySelector('header button').onclick=()=>document.querySelector('main').requestFullscreen()
function openStyle(){
 const requested=Number(location.hash.slice(1))
 paint(names[requested-1]?requested-1:7)
}
window.onhashchange=openStyle
openStyle()
document.fonts.load('800 32px "Barlow Condensed"').then(()=>paint(theme))
