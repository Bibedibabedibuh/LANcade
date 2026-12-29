const a=[[2,5,-1],[3,2,-2],[4,8,-3],[7,3,-1],[8,6,-2],
 [1,1,3],[1,2,1],[2,1,2],[2,2,3],[2,3,1],[3,1,1],[4,1,2],[4,2,3],[4,3,1],[7,1,2],[8,1,3],[8,2,1],[9,1,2],[9,2,2],[9,3,3],
 [5,4,-2],[5,5,2],[5,6,2],[6,1,-3],[6,2,-3],[6,3,3],[6,6,3]]
const rivalBoard=[[1,1,2],[1,2,1],[1,3,-3],[1,5,-2],[2,1,3],[2,2,1],[2,3,3],[2,4,1],[2,5,2],[2,6,3],[2,7,2],
 [3,1,1],[3,2,-1],[3,5,-2],[3,6,1],[3,7,1],[4,1,3],[4,2,1],[4,4,-3],[4,5,2],[5,1,3],[5,2,2],[5,3,1],
 [6,1,2],[6,2,-2],[6,3,1],[6,4,3],[6,5,3],[7,1,2],[7,2,1],[8,1,-1],[8,2,3],[8,4,-3],[8,5,2],[9,1,3],[9,2,2],[9,3,2],[9,4,1],[9,5,1]]
const b=a.filter(cell=>cell[0]!==5&&!(cell[0]===6&&cell[1]===6)).concat([[6,4,3],[4,9,1]])
const states=['Sprint','Kettenreaktion','LAN-Duell','12 Spieler','Repariert']
const hints=['Ein Doppelchip schwebt über zwei unterschiedlich hohen Stapeln.','Die zweite Welle entfernt zwei gelbe Viren.','Ein Duell im Modus Kurzschluss mit einem ankommenden Störchip.','Platine mit einer Rangliste für zwölf Spieler.','Das reparierte Burglevel vor der Siegerehrung.']
function drawGrid(x,y,s,cells,opts={}){
 const {accent=lime,name='NOVA',stage=0,compact=false,other=false}=opts
 const w=9*s,h=14*s
 const left=cells.filter(c=>c[2]<0 && (stage!==1||c[0]!==6)).length
 panel(x-14,y-55,w+28,h+72,accent)
 rect(x-7,y-5,w+14,h+10,'#252e56')
 rect(x-3,y-3,w+6,h+6,'#060820')
 grad(x,y,w,h,['#0d1533','#090e26','#090c22'])
 for(let j=0;j<14;j++)for(let i=0;i<9;i++){
  const u=x+i*s,v=y+j*s
  rect(u+1,v+1,s-2,s-2,(i+j)%2?'#151d3a80':'#171e3f80')
  rect(u+s/2-1,v+s/2-1,2,2,'#303a5d')
 }
 function at(i,j){return [x+(i-1)*s,y+(14-j)*s]}
 for(const [i,j,k] of cells){
  const [u,v]=at(i,j)
  if(k<0)enemy(u,v,-k,s)
  else chip(u,v,k,s)
 }
 function line(i,j){const [u,v]=at(i,j);join(u+s,v,s)}
 if(other){line(2,7);line(3,1);line(5,3);line(8,5)}
 else {line(1,1);line(3,1);line(8,2);if(stage!==1)line(5,6)}
 if(stage===1){
  const [u,v]=at(6,4)
  light(u+s/2,v+s*1.7,140,'#ffb62099')
  ctx.strokeStyle='#fffbcf';ctx.lineWidth=5;ctx.strokeRect(u,v,s,s*4)
  for(let i=0;i<21;i++){
   const k=i*1.87
   rect(u+24+Math.cos(k)*(40+i*2),v+10+i*10,i%3+4,i%3+4,i%2?white:gold)
  }
  for(const yy of [5,6,7]){const pt=at(5,yy);star(pt[0]+s/2,pt[1]+s/2,8,ice)}
 }else{
  const col=other?6:4,alt=stage===2
  const p=other?[3,1]:alt?[2,3]:[1,2]
  const [u,v]=at(col,other?11:12)
  if(!other){
   for(const [i,j,k,cut] of [[4,9,p[0],false],[5,9,p[1],false],[5,7,p[1],true]]){
    const [cx,cy]=at(i,j)
    ctx.strokeStyle=colors[k][0];ctx.lineWidth=cut?4:2;ctx.setLineDash(cut?[6,6]:[])
    ctx.strokeRect(cx+5,cy+5,s-10,s-10)
    ctx.setLineDash([])
   }
   for(let j=0;j<3;j++){
    const dx=u+s*1.5,dy=v+s*3.9+j*10
    pixline(dx-6,dy,dx,dy+5,colors[p[1]][0],2);pixline(dx,dy+5,dx+6,dy,colors[p[1]][0],2)
   }
  }
  light(u+s,v+s/2,90,'#3673ef40');duo(u,v,p[0],p[1],s)
 }
 if(other){
  const [xx,yy]=at(2,14)
  rect(xx,yy,s,7*s,'#fe52711a')
  rect(xx,yy,s,4,pink)
  chip(xx+5,yy+7,2,s-10)
  for(let i=0;i<4;i++)pixline(xx+8+i*7,yy+35,xx+12+i*7,yy+29,ink,2)
  for(let i=0;i<22;i++)rect(xx+s/2,yy+s+i*12,2,5,'#ff91ae')
 }
 block(x+1,y-43,32,28,5,accent);text(other?'P2':'P1',x+17,y-30,18,ink,'center')
 tag(name,x+45,y-30,23,white)
 enemy(x+w-141,y-46,1,31)
 tag(left+' VIREN',x+w-5,y-30,23,accent,'right')
 for(const tx of [x-10,x+w+6]){
  for(let j=0;j<8;j++)rect(tx,y+11+j*9,4,6,accent)
  for(let j=0;j<8;j++)rect(tx,y+h-80+j*9,4,6,accent)
 }
}
function cartridge(x,y,w,kind,stage,totalLeft){
 const h=248,ratio=(15-totalLeft)/15
 panel(x,y,w,h,'#67749c')
 tag('SPIELDATEN',x+32,y+30,20)
 text(round(ratio*100)+' %',x+w-26,y+30,28,lime,'right')
 const u=x+17,v=y+54,ww=w-34,hh=112
 ctx.save();ctx.beginPath();ctx.rect(u,v,ww,hh);ctx.clip()
 ctx.drawImage(landscape(kind),60,24,268,168,u,v,ww,hh)
 damage(u,v,ww,hh,ratio)
 for(let i=0;i<hh;i+=4)rect(u,v+i,ww,1,'#0e133533')
 ctx.restore()
 meter(u,y+183,ww+4,15-totalLeft,15,lime,14)
 tag({valley:'TAL DER PIXEL',city:'NEON CITY',galaxy:'ORBIT 07'}[kind],x+w/2,y+221,19,white,'center')
}
function timebox(x,y,w,seconds,mode='SPRINT'){
 panel(x,y,w,113,'#6382b5')
 const mid=x+w/2
 tag(mode,x+28,y+32,21,mint)
 tag('RESTZEIT',x+28,y+77,18,lav)
 const str=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
 text(str,x+w-24,y+53,72,seconds<=10?pink:gold,'right')
}
function queue(x,y,w,charge,duel=false){
 panel(x,y,w,duel?200:250,'#5b779c')
 tag('NÄCHSTE CHIPS',x+w/2,y+28,21,lav,'center')
 const center=x+w/2
 duo(center-127,y+52,3,1,51);duo(center+25,y+52,2,1,51)
 rect(x+18,y+120,w-36,2,'#26375a')
 const tint=charge===4?lime:lav
 for(const sign of [-1,1]){
  block(x+24,y+149+sign*6-5,10,10,2,tint)
  rect(x+27,y+149+sign*6-2,4,4,ink)
  for(let j=0;j<7;j++)rect(x+33+3*j,y+147+sign*(4-2*j),4,4,white)
 }
 tag('TRENNER',x+65,y+149,21,tint)
 text(charge+' / 4',x+w-24,y+148,23,white,'right')
 meter(x+23,y+171,w-42,charge,4,mint,duel?12:19)
 if(!duel){
  if(charge===4)keysym(x+23,y+202,'C',38)
  text(charge===4?'Chip trennen':'Noch 1 Virus bis zum Trenner',x+(charge===4?76:24),y+216,20,white,'left','Barlow',700)
 }
}
function scan(x,y,w,cells){
 panel(x,y,w,130,'#5c719b')
 tag('VIRENSCANNER',x+w/2,y+27,20,lav,'center')
 for(let j=1;j<=3;j++){
  const u=x+22+(j-1)*(w-26)/3
  enemy(u,y+55,j,51)
  text(cells.filter(c=>c[2]===-j).length,u+62,y+80,31,colors[j][0])
 }
}
function controls(x,y){
 for(const [i,buttons,label] of [[0,['←','→'],'Bewegen'],[1,['W','E'],'Drehen'],[2,['↓'],'Schneller fallen'],[3,['SPACE'],'Ablegen']]){
  const v=y+45*i
  if(i===3)keysym(x,v,buttons[0],92)
  else buttons.forEach((name,n)=>keysym(x+50*n,v,name))
  text(label,x+110,v+15,21,'#e1ebff','left','Barlow',700)
 }
}
function wave(x,y){
 const rnd=randomStream(2451)
 for(let i=0;i<45;i++){
  const t=rnd(),u=x+145+125*t+Math.sin(i*1.2)*24,v=y+65+260*t
  const c=[gold,white,mint][i%3]
  if(i%4)rect(u,v,rnd()*12+3,8,c);else star(u,v,9,c)
 }
 ctx.save();ctx.translate(x,y);ctx.rotate(-.11)
 block(-6,-18,299,98,17,'#05071b')
 block(0,-12,288,85,11,gold)
 text('2× KETTE',144,26,64,'#21152f','center')
 block(73,73,142,40,6,ink)
 tag('−3 VIREN',144,92,28,white,'center')
 ctx.restore()
}
function corrupt(stage){
 const rnd=randomStream(285)
 for(const [x,y] of [[0,330],[410,210],[1480,360],[47,510],[436,654],[1030,210],[1480,615],[355,448]]){
  for(let i=0;i<20;i++){
   const u=x+Math.floor(rnd()*5)*16,v=y+Math.floor(rnd()*5)*16
   if(i>= (stage?5:14))continue
   rect(u,v,16,16,'#080a21')
   if(i%4===0)rect(u-10,v+4,20,4,i%8?'#9944c8':'#4cadbb')
  }
 }
}
function sprint(stage){
 bg('valley',.41)
 corrupt(stage)
 title(257,45,9.3)
 drawBoss(252,351,5.75,stage)
 cartridge(74,552,358,'valley',stage,stage?5:8)
 drawGrid(525,74,54,stage?b:a,{stage})
 timebox(1096,55,358,stage?83:84)
 queue(1096,194,358,stage?3:4)
 scan(1096,469,358,stage?b.filter(cell=>cell[0]!==6):a)
 controls(1124,634)
 if(stage)wave(593,209)
}
function duel(){
 bg('galaxy',.21)
 drawGrid(84,101,49,a,{stage:2})
 drawGrid(1011,101,49,rivalBoard,{name:'RAZOR',accent:pink,other:true,stage:2})
 title(775,39,9.7)
 timebox(594,229,348,57,'KURZSCHLUSS')
 drawBoss(768,459,4.2,1)
 for(let j=0;j<13;j++){
  const u=587+j*28
  const c=j<5?'#b4fa52':j<10?'#fbdc49':'#ff8297'
  for(let i=0;i<10;i++)rect(u-Math.abs(i-5),567+i*2,11,2,c)
 }
 block(639,542,258,64,10,ink)
 tag('1 STÖRCHIP  →',768,573,29,pink,'center')
 queue(595,640,346,4,true)
 for(const [x,count,c] of [[85,7,lime],[1012,7,pink]]){
  meter(x,810,445,count,15,c,12)
  tag('ORBIT 07',x,840,16,white);tag(round(count/15*100)+' % REPARIERT',x+441,840,16,c,'right')
 }
}
function battle(){
 bg('city',.37)
 corrupt(0)
 title(259,40,9.4)
 drawBoss(253,346,5.35,0)
 cartridge(75,548,358,'city',0,8)
 drawGrid(525,74,54,a,{stage:2})
 timebox(1090,24,375,43,'KURZSCHLUSS')
 queue(1090,157,375,4,true)
 const names=['KIRA','BYTE','M4X','NOVA','NEXUS','SUSHI','RAZOR','LUNA','PING','CRASH','ZERO','GHOST']
 const left=[3,5,7,8,8,9,10,10,11,12,12,14],ranks=[1,2,3,4,4,6,7,7,9,10,10,12]
 panel(1090,380,375,451,'#67749c')
 tag('12 SPIELER',1116,411,20);tag('VIREN',1436,411,20,lav,'right')
 for(let i=0;i<12;i++){
  const y=452+i*30,c=i===3?lime:i===4?pink:white
  if(i===3)block(1104,y-15,342,29,4,'#254537')
  else if(i%2===0)rect(1106,y-14,338,28,'#151f3a')
  text(ranks[i]+'.',1141,y,18,i<3?gold:lav,'right')
  text(names[i],1158,y,20,c)
  if(i===4)tag('ZIEL',1235,y,14,pink)
  const recovered=15-left[i]
  rect(1296,y-11,90,22,'#060820')
  ctx.drawImage(landscape('city'),60,24,268*recovered/15,168,1296,y-11,6*recovered,22)
  rect(1296,y+9,6*recovered,2,i===3?lime:ice)
  text(left[i],1434,y,20,c,'right')
 }
 tag('Q   ANSICHT WECHSELN',1277,854,15,lav,'center')
}
function win(){
 bg('valley',.05)
 title(777,50,10)
 light(747,426,393,'#ffeba63b')
 const rnd=randomStream(305)
 for(let i=0;i<126;i++){
  const x=rnd()*1500+12,y=rnd()*737+22
  if(x>528&&x<990&&y<554)continue
  const c=[mint,gold,ice,pink,white][i%5]
  if(i%4===0)star(x,y,6+Math.floor(rnd()*10),c)
  else rect(x,y,rnd()*9+4,rnd()*13+6,c)
 }
 panel(360,550,816,231,lime)
 tag('SPRINT    /    TAL DER PIXEL',768,586,23,mint,'center')
 text('LEVEL WIEDERHERGESTELLT!',768,645,61,white,'center')
 meter(407,692,727,15,15,lime,18)
 tag('NOVA     •     15 / 15 VIREN     •     01:08,42',768,744,25,gold,'center')
}
function select(i){
 ctx.setTransform(1,0,0,1,0,0)
 ctx.imageSmoothingEnabled=false
 ;[()=>sprint(0),()=>sprint(1),duel,battle,win][i]()
 canvas.setAttribute('aria-label',hints[i])
 document.querySelectorAll('nav button[data-index]').forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
 current=i
}
let current=0
const nav=document.querySelector('nav')
states.forEach((s,i)=>{
 const b=document.createElement('button');b.textContent=s;b.dataset.index=i;b.onclick=()=>select(i);nav.append(b)
})
const full=document.createElement('button')
full.textContent='Vollbild';full.onclick=()=>document.querySelector('main').requestFullscreen();nav.append(full)
canvas.onclick=()=>select((current+1)%5)
window.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select((current+(e.key==='ArrowRight'?1:4))%5)}
})
select(0)
document.fonts.ready.then(()=>select(current))
