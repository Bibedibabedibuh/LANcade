// Leave space on both sides of the seam where the pin board is inserted.
function railLampY(i){return i===0?220:270+(i-1)*34}

function cabinet(){
  const shell=(i,y,h,a,b,c)=>[450-a,y,450+a,y,450+a+31,y+23,450+b,y+h-17,450+b-17,y+h,450-b+17,y+h,450-b,y+h-17,450-a-31,y+23];
  const casing=gy(0,200,light,theme,dark,'#201449','#100d23',theme);
  poly([110,142,790,142,893,738,883,807,858,830,42,830,17,807,7,738],'#161126',theme,4);
  poly([107,190,793,190,868,751,32,751],gy(188,560,'#100d29','#410e42','#231439','#100b29'));
  // Shallow recess below the pusher, visible as the bed empties.
  poly([175,250,725,250,820,743,80,743],gy(250,493,'#090819','#2f234b','#161331','#341c38'));
  for(let i=0;i<5;i++){
    const x=235+i*107.5;
    poly([x-38,250,x+38,250,x+50+(i-2)*28,462,x-50+(i-2)*28,462],gy(250,212,theme+'25',theme+'00'))
  }
  for(let side of [0,1]){
    g.save();if(side){g.translate(900,0);g.scale(-1,1)}
    function rail(a,b,f){
      poly([113+a,156,113+b,156,18+b,747,18+a,747],grad(113+a,156,113+b,156+(b-a)*.16,...f))
    }
    rail(-10,83,chrome);rail(-4,65,[dark,theme,dark,'#1b112e',theme,light]);rail(0,40,['#291343','#100d2b','#39154e']);
    rail(3,6,[light,theme]);rail(36,39,[theme,light]);rail(43,60,chrome);rail(60,79,['#1a1130',dark,'#0e061f']);rail(75,78,[light,theme]);
    for(let i=0;i<15;i++){
      let y=railLampY(i),x=132-(y-156)*.16;bulb(x,y,10,true,i%2?theme:'#ffbd2a')
    }
    g.restore()
  }
  poly(shell(0,6,191,326,350),gy(6,191,...chrome),'#0a0818',5);
  poly(shell(0,13,174,320,344),casing,'#f8eeff',2);
  poly(shell(0,23,152,311,333),'#190e32','#1c0c36',6);
  poly(shell(0,30,138,305,325),gy(30,138,dark,'#270e36','#1a082c',dark),light,3);
  for(let side of [0,1]){
    g.save();if(side){g.translate(900,0);g.scale(-1,1)}
    g.save();
    g.beginPath();g.rect(140,32,191,134);g.clip();
    for(let k=0;k<24;k++){
      let t=k*pi/12,x=214,y=100;
      poly([x,y,x+160*Math.cos(t),y+160*Math.sin(t),x+160*Math.cos(t+.12),y+160*Math.sin(t+.12)],theme+'42')
    }g.restore();
    for(let [x,y,r] of [[169,75,18],[266,127,24],[274,58,14],[157,133,10]]){
      star(x,y+3,r,'#9b2518','#290b2c',5);star(x,y,r,gy(y-r,2*r,'#fffec3','#fff321','#ff7722'),'#fff6a1',2)
    }
    g.translate(212,64);if(side)g.scale(-1,1);g.rotate(side?.13:-.13);
    word('7',0,0,9,['#fff799','#ff4c54','#fa0036','#aa0026'],'#790f24',.12);
    g.restore()
  }
  // Reflected strip lights stay behind the jackpot numerals.
  g.save();
  poly(shell(0,30,138,305,325));g.clip();
  poly([110,30,790,30,790,55,110,101],gy(30,71,'#ffffff3d','#ecd7ff06'));
  for(const x of [180,694]){
    for(const [a,w] of [[0,25],[34,6]]){
      poly([x+a,30,x+a+w,30,x+a+w-75,168,x+a-75,168],'#e8faff16')
    }
  }
  g.restore();
  rect(304,24,292,154,22,gy(24,153,...brass),'#290c21',4);
  rect(311,31,278,139,17,gy(31,139,'#6a1648','#260b25','#150a25'),'#391127',3);
  for(let j=0;j<20;j++)for(let i=0;i<46;i++)oval(316+i*6,39+j*6,1,1,'#ffb25433');
  word('JACKPOT',450,41,6,['#fffac9','#fff145','#ffac14','#ff6c09']);
  for(let j=0;j<4;j++){
    const x=343+j*55;
    rect(x,98,49,61,6,gy(98,61,'#13091b','#501c28','#1e0816'),'#c37849',2);
    rect(x+3,101,43,12,4,gy(101,12,'#ffc39938','#ffc39900'))
  }
  for(const x of [323,577])for(const y of [107,150]){
    oval(x,y,5,5,gy(y-5,10,...brass),'#1c0925',2);
    rect(x-3,y-1,6,2,1,'#812f1c')
  }
  for(let i=0;i<21;i++)bulb(151+29.9*i,17,6,true,i%2?theme:'#ffb100');
  for(let i=0;i<5;i++){
    let x=235+i*107.5;
    rect(x-52,199,104,51,7,gy(199,51,...chrome),'#100923',3);
    rect(x-47,203,94,42,6,gy(203,42,'#25103b','#0b0921',dark),'#090417',3)
  }
  poly([10,743,890,743,885,802,865,824,35,824,15,802],gy(743,80,...chrome),'#120b21',4);
  poly([19,752,881,752,874,798,856,815,44,815,26,798],gy(752,63,dark,'#210f34','#0f0b22',dark));
  // The actual moving catcher is painted on this metal runner every frame.
  rect(77,742,746,76,11,gy(742,76,...chrome),'#0a0617',3);
  rect(82,745,736,67,8,'#180b18');
  for(const x of [54,846]){
    oval(x,781,22,22,gx(x-22,44,...chrome),'#120728',2);
    bulb(x,781,14,true,theme)
  }
}
function assets(col){
  theme=col;light=mix(col,.66);dark=mix(col,-.63);
  tex.wall=sprite(900,H,wall);tex.frame=sprite(900,835,cabinet);
  tex.bumperOn??=sprite(120,120,()=>bumper(60,60,true));
  tex.footprint??=sprite(120,54,()=>{
    const shade=g.createRadialGradient(60,60,5,60,60,59);
    shade.addColorStop(0,'#1b0828ed');shade.addColorStop(.63,'#321124be');shade.addColorStop(1,'#26091c00');
    g.scale(1,.45);rect(0,0,120,120,0,shade)
  });
  tex.coins??=[0,1,2].map(i=>metalCoin(i));
  // Contact shadow cast by the upper layer onto the lower row, including a
  // fluted edge and a narrow reflected highlight on the coin directly below.
  tex.contact=sprite(160,146,()=>{
    g.translate(80,60);
    oval(4,16,72,49,'#42140a63');
    oval(2,13,66,47,'#4010169c');
    oval(0,9,59,46,'#451207da');
    oval(0,7,56,41,gx(-56,112,'#813000','#ff9e14','#cb5207','#ffa80f','#7a2c01'),'#5b1d03',3);
    for(let i=1;i<30;i++){
      const t=pi*i/30;
      rect(55*Math.cos(t)-1,41*Math.sin(t)-9,2,15,0,i%3?'#7b2c0fbb':'#ffdd7377')
    }
    oval(0,-3,56,41,'#511000e0');
    g.beginPath();g.ellipse(0,4,53,41,0,1.52,2.38);g.lineWidth=3;g.strokeStyle='#ffcb3e';g.stroke()
  });
  tex.polish=sprite(124,116,()=>{
    g.translate(62,48);
    oval(0,0,54,38,grad(-42,-32,45,34,'#ffffccd0','#ffffe315','#fff67430','#fffcc57a','#fffcb000'),'#fff494',3.3);
    g.beginPath();g.ellipse(0,-1,50,35,0,3.54,4.36);g.lineWidth=5;g.strokeStyle='#fffff1';g.stroke()
  });
  tex.hazard=sprite(720,67,()=>{
    rect(0,0,720,67,5,gy(0,67,'#ff6673','#b70d37','#680725','#2c0c25','#c81132'));
    for(let x=-32;x<768;x+=31)
      poly([x,7,x+17,7,x-16,62,x-33,62],'#22072072');
    rect(0,1,720,5,1,'#ff293c');rect(0,0,720,2,1,'#ffb9af');
    rect(0,60,720,4,1,'#ff2646');rect(0,65,720,2,1,'#430919')
  });
  tex.fig=[null,...[1,2,3,4].map(figure),bossSprite()];
  // Soft light and the ten reel faces are painted once, never blurred per frame.
  const bloom=color=>sprite(96,96,()=>{
    const f=g.createRadialGradient(48,48,0,48,48,48);
    f.addColorStop(0,'#ffffffee');f.addColorStop(.24,color+'a0');
    f.addColorStop(1,color+'00');rect(0,0,96,96,0,f)
  });
  tex.halo=bloom(theme);tex.goldHalo=bloom('#ffaf0d');tex.hotHalo=bloom('#ff2c5e');
  tex.reels=Array.from({length:10},(_,i)=>sprite(50,60,()=>{
    g.textAlign='center';g.font='bold 59px Consolas, monospace';g.fillStyle='#ffec84';glow('#ff7011',12);
    g.fillText(String(i),25,50)
  }));
  tex.lampOff=sprite(28,28,()=>bulb(14,14,10,false,theme));
  tex.bar=sprite(604,124,pusher)
}

function pusher(){
  rect(2,2,600,108,5,gy(2,108,'#0b0819','#493862','#a299c6','#4b3b76','#191326'),'#171127',4);
  for(let i=0;i<14;i++){
    const x=9+42*i;
    rect(x,14,39,51,4,gy(14,51,'#150c24','#35234a','#816494'));
    rect(x+5,15,29,48,3,gx(x+5,29,'#170f32','#5b5487','#21193d'))
  }
  rect(1,110,602,14,0,gy(110,14,'#110724bb','#11072400'));
  rect(1,63,602,49,5,gy(63,49,...chrome),'#0d081d',3);
  rect(6,73,592,29,4,'#0b0925','#a4a8d7',2);
  for(const side of [-1,1]){
    g.save();g.translate(302,0);g.scale(side,1);
    for(let i=0;i<9;i++){
      const x=53+i*22;
      poly([x,97,x+10,78,x+22,78,x+12,97],gy(78,19,light,theme,dark))
    }
    oval(260,87,9,9,gy(78,18,...chrome),'#080519',2);
    rect(255,85,10,4,2,'#141032');
    g.restore()
  }
  poly([244,69,360,69,336,105,268,105],gy(69,36,...chrome),'#090722',2);
  poly([253,74,351,74,333,100,271,100],gy(74,26,dark,'#160d31'));
  for(const x of [277,302,327])star(x,87,x===302?13:8,gy(75,24,'#fff','#ffef79','#f88b15'));
  rect(3,105,598,4,2,light)
}

// Animation state never influences the authoritative game state.
const panelFx={};
function resetBoardFX(){
  Object.assign(panelFx,{jack:-5000,win:-5000,miss:-5000,drop:-5000,lane:-1,change:-5000,
    pot:'',oldPot:'',edge:[],falls:[],lastFrame:0,lost:new Map(),unmarked:0})
}
resetBoardFX();
function boardEvent(e,self){
  if(document.hidden)return;
  const t=performance.now();
  if(!self)return;
  if(e.type==='jack')panelFx.jack=t;
  if(e.type==='drop'){panelFx.drop=t;panelFx.lane=e.b}
  if(e.type==='miss'){
    panelFx.miss=t;
    for(const id of e.ids||[])panelFx.lost.set(id,t);
    panelFx.unmarked+=Math.max(0,e.n-(e.ids?.length||0))
  }
  if(e.type==='win'||e.type==='prize'||e.type==='boss')panelFx.win=t
}

function marquee(total){
  const f=panelFx,s=String(total).padStart(4,'0').slice(-4);
  if(f.pot!==s){
    f.oldPot=f.pot||s;f.pot=s;f.change=now||-5000
  }
  const jackpot=now&&now-f.jack>=0&&now-f.jack<1800;
  for(let i=0;i<4;i++){
    const x=342.5+55*i;
    const u=Math.min(1,Math.max(0,(now-f.change)/(225+(3-i)*45)));
    if(now&&u<1&&f.oldPot[i]!==s[i]){
      const shift=60*(1-Math.pow(1-u,3));
      g.save();g.beginPath();g.rect(x,99,50,60);g.clip();
      g.drawImage(tex.reels[f.oldPot[i]],x,99+shift);
      g.drawImage(tex.reels[s[i]],x,39+shift);g.restore()
    }else g.drawImage(tex.reels[s[i]],x,99);
  }
  if(!now)return;
  const beat=now/(jackpot?115:190);
  for(let i=0;i<21;i++){
    const a=151+29.9*i,phase=(Math.abs(i-10)-Math.floor(beat)+3000000)%6;
    if(phase===0)g.drawImage(jackpot?tex.goldHalo:tex.halo,a-20,-3,40,40);
    else if(phase===2||phase===3)g.drawImage(tex.lampOff,a-8.5,8.5,17,17);
  }
  const scan=jackpot?now%840/840:now%4700/900;
  if(scan<=1){
    const cp=310+scan*280;
    star(cp,40+Math.sin(scan*pi)*45,11,'#fffae1',null,0,4,.22)
  }
  if(!jackpot)return;
  g.save();
  const age=now-f.jack;
  for(const x of [214,686]){
    const r=80+Math.sin(beat)*14;
    g.globalAlpha=.4;g.drawImage(tex.goldHalo,x-r,100-r,r*2,r*2);
    for(let i=0;i<6;i++){
      const progress=((age+47*i)%820)/820;
      const u=x+85*Math.sin(i*2.7)*progress,v=96-220*progress+312*progress*progress;
      g.globalAlpha=1-progress*.75;
      g.save();g.translate(u,v);g.rotate(progress*6+i);
      if(i%3===0)star(0,0,10,'#fff380');
      else rect(-3,-8,6,16,1,i%2?light:'#ff5687');
      g.restore()
    }
  }
  g.restore()
}

// Keep the hit windows in world space. Convert them at the very lip of
// the bed, exactly where the server decides whether a coin was caught.
function redCross(x,y,r){
  const k=.48*r;
  const bars=[-r,-r+k,-r+k,-r,0,-k,r-k,-r,r,-r+k,k,0,r,r-k,r-k,r,0,k,-r+k,r,-r,r-k,-k,0];
  g.save();g.translate(x,y);
  poly(bars,'#ffb6b9','#52051d',4);
  g.scale(.74,.74);poly(bars,'#ff2544');g.restore()
}
function lossMarkers(l,r,hit){
  const w=r-l,m=(r+l)/2;
  if(w<18)return;
  g.save();
  if(hit){
    g.globalAlpha=hit*.45;rect(l,744,w,61,3,'#ff2b3c');g.globalAlpha=1
  }
  if(w>245){
    g.textAlign='center';g.font='900 30px Consolas, monospace';g.fillStyle='#52001a';
    g.fillText('VERLUST',m,789);g.fillStyle='#ffb7b7';g.fillText('VERLUST',m,786)
  }
  const span=w>245?87:w>130?w*.23:0,radius=Math.min(16,w*.29);
  redCross(m-span,775,radius);
  if(span)redCross(m+span,775,radius);
  g.restore()
}
function catchRail(lo,hi,l,r,locked,pay,miss){
  const mid=(l+r)/2,w=r-l;
  g.save();
  // Reflect each lamp onto the front row. The white fiducials mark the
  // two exact limits so that a coin's centre can be lined up by eye.
  g.drawImage(tex.hazard,lo,741,hi-lo,67);
  lossMarkers(lo,l,miss);lossMarkers(r,hi,miss);
  for(const [a,b,c] of [[lo,l,'#ff193e'],[l,r,'#26ff85'],[r,hi,'#ff193e']]){
    if(a>=b)continue;
    rect(a,717,b-a,25,0,gy(717,25,c+'00',c+'28',c+'c0'));
    rect(a,740,b-a,5,0,c)
  }
  // Narrow the artwork, but never the actual target, if the tray is clipped
  // at one end. The short white chevrons are textured grips.
  g.translate(mid,0);
  rect(-w/2,736,w,78,11,gy(736,78,'#f5fffb','#1affe6','#027c51','#003b36','#4aff99'),'#061c28',3);
  rect(-w/2+3,740,w-6,68,8,gy(740,68,'#77ff91','#07e958','#079755','#00874e','#00e86b'),'#b6ffba',2);
  rect(-w/2+8,749,w-16,51,6,gy(749,51,'#002319','#004f31','#00512f','#05281e'),'#045432',2);
  rect(-w/2+10,742,w-20,4,2,'#d7ffec');
  rect(-w/2+16,802,w-32,3,1,'#93ffb5');
  for(const s of [-1,1]){
    const edge=s*w/2;
    poly([edge-8,738,edge,722,edge+8,738],'#d7fff1','#04181b',2);
    rect(edge-2,736,4,65,2,'#dbfff9');
  }
  if(pay){
    g.save();g.globalAlpha=pay;
    rect(-w/2+5,738,w-10,72,8,null,'#fff37b',5);
    for(const s of [-1,1])g.drawImage(tex.goldHalo,s*(w/2-19)-33,713,66,66);
    g.restore()
  }
  g.scale(Math.min(w/298,1.14),1);
  for(const side of [-1,1]){
    g.save();g.translate(side*94,775);g.scale(side,1);
    for(let i=0;i<2;i++){
      const x=i*17;
      g.globalAlpha=now?.76+.24*Math.cos(now/153-i*1.7):1;
      poly([x,0,x+12,-14,x+21,-14,x+9,0,x+21,14,x+12,14],locked?'#ffeb86':'#92ffb6')
    }
    g.restore()
  }
  if(locked){
    rect(-78,769,23,19,3,'#ffc429','#412000',2);
    g.beginPath();g.arc(-66.5,767,7,pi,2*pi);g.lineWidth=5;g.strokeStyle='#fff7ac';g.stroke();
    oval(-66.5,778,3,4,'#29132c')
  }
  g.textAlign='center';g.font='900 37px Consolas, monospace';
  g.fillStyle='#001711';g.fillText('GEWINN',locked?16:0,790);
  g.fillStyle=pay?'#fff393':'#e3ffec';g.fillText('GEWINN',locked?16:0,787);
  g.restore()
}
function coinLift(y,z=0){return (40+y*.98)*.20*z}
function payoutTray(list,X,Y,state){
  const f=panelFx,cx=state.catchX??7,radius=(state.catchWidth??6.6)/2;
  const lip=x=>X(Math.max(0,Math.min(14,x)),11.53);
  const lo=lip(0),hi=lip(14),l=lip(cx-radius),r=lip(cx+radius);
  const pay=now?Math.max(0,1-(now-f.win)/820):0;
  const miss=now?Math.max(0,1-(now-f.miss)/640):0;
  catchRail(lo,hi,l,r,state.locked,pay,miss);
  // A falling coin disappears from the server snapshot. Keep its last
  // position and use the authoritative disc ID for the red/green reaction.
  if(!now||now-f.lastFrame>550){f.edge=[];f.falls=[];f.lost.clear();f.unmarked=0}
  f.lastFrame=now;
  if(!now)return;
  for(const [id,t] of f.lost)if(now-t>650)f.lost.delete(id);
  if(now-f.miss>350)f.unmarked=0;
  if(now-Math.max(f.win,f.miss)<350){
    const removed=f.edge.filter(coin=>!list.some(d=>d[3]===coin[3]));
    if(f.unmarked)removed.sort((a,b)=>Math.abs(b[0]-cx)-Math.abs(a[0]-cx));
    for(const coin of removed){
      if(f.falls.length>=20)break;
      let lost=f.lost.delete(coin[3]);
      if(!lost&&f.unmarked>0){lost=true;f.unmarked--}
      if(!lost&&now-f.win>=350)lost=true;
      f.falls.push({coin,t:now,lost,side:coin[0]<cx?-1:1})
    }
  }
  f.edge=list.filter(d=>d[1]>10);
  f.falls=f.falls.filter(d=>now-d.t<590);
  for(const {coin,t,lost,side} of f.falls){
    const [x,y,k,id,z]=coin,u=(now-t)/590;
    const start=X(x,y),dest=lost?
      (side===-1?Math.max(lo,Math.min(l-18,start)):Math.min(hi,Math.max(r+18,start))):
      Math.max(l+18,Math.min(r-18,start));
    const v=Math.min(1,u*1.74),y0=Y(y)-coinLift(y,z);
    const a=start+(dest-start)*v,b=y0+(778-y0)*v*v-19*Math.sin(pi*v);
    if(v<1){
      g.save();g.translate(a,b);g.globalAlpha=Math.min(1,3-3*v);
      g.rotate((id%2?1:-1)*v*1.3);
      const w=60-30*v,h=w*(.24+.76*Math.abs(Math.cos(v*4.8)));
      g.drawImage(tex.coins[id%3],-w/2,-h*.43,w,h);
      if(k)g.drawImage(tex.fig[k],-41,-78,82,90);
      g.restore()
    }
    if(u<.36)continue;
    const p=(u-.36)/.64;
    g.save();g.globalAlpha=1-p;
    if(lost){
      g.drawImage(tex.hotHalo,dest-51,697,102,100);
      redCross(dest,742-56*p,21-4*p);
    }else{
      g.drawImage(tex.goldHalo,dest-50,706,100,100);
      for(let j=0;j<5;j++)star(dest+34*(j-2)*p,766-p*(145-12*Math.abs(j-2))+p*p*104,
        8-4*p,j%2?'#fff':light,null,0,4,.28);
    }
    g.restore()
  }
}
function drawBoard(ctx,state,t,lane,fx=[],calm=false){
  g=ctx;now=calm?0:t;g.clearRect(0,0,900,835+H);
  if(state.color!==theme)assets(state.color);
  g.drawImage(tex.frame,0,0,900,250,0,0,900,250);g.drawImage(tex.wall,0,250);g.drawImage(tex.frame,0,250,900,585,0,250+H,900,585);
  const dropAge=now-panelFx.drop;
  marquee(state.pot);wallFlow(now,dropAge);
  for(let i=0;i<5;i++){
    let x=235+107.5*i,active=i===lane&&globalThis.lcPersonal?.lane!==false;
    if(active){
      rect(x-46,203,92,42,5,gy(203,42,light,theme,dark),light,2);
      rect(x-47,202,94,44,6,null,'#fff6b4',4);
      rect(x-25,252,50,8,4,'#fff4a8');
      poly([x-16,265,x,276,x+16,265,x+16,273,x,285,x-16,273],'#ffed82','#351531',3)
    }
    let y=224+(active?3*Math.sin(now/180):0);
    if(now&&panelFx.lane===i&&dropAge>=0&&dropAge<310){
      const d=Math.sin(pi*dropAge/310);
      g.save();g.globalAlpha=d;rect(x-46,203,92,42,5,'#ffb524','#fff6a6',3);g.restore();y+=d*5
    }
    glow(theme,active?14:7);
    poly([x-18,y-5,x-8,y-5,x-8,y-13,x+8,y-13,x+8,y-5,x+18,y-5,x,y+12],active?'#fff':theme,active?dark:light,2);glow('transparent',0)
  }
  const paying=now&&(now-panelFx.win<900||now-panelFx.jack<1800);
  for(let i=0;i<15&&now;i++){
    let y=railLampY(i),x=132-(y-156)*.16;
    const phase=(i+(paying?1:-1)*Math.floor(now/(paying?95:162))+3000000)%5;
    y+=y>=250?H:0;
    for(const a of [x,900-x]){
      if(phase===0)g.drawImage(tex.lampOff,a-14,y-14);
      if(phase===2)g.drawImage(paying?tex.goldHalo:tex.halo,a-24,y-24,48,48)
    }
  }
  g.save();g.translate(0,H);const Y=y=>284+y*34+y*y*.43,X=(x,y)=>450+(x-7)*(40+y*.98);
  const bar=Y(state.push);
  g.save();poly([174,250,726,250,821,743,79,743],'#0000');g.clip();
  g.drawImage(tex.bar,148,bar-109);
  // A full step puts the coin in front of every lower neighbour it overlaps.
  // Fractional heights let a token slide onto, and back off, the second tier.
  const list=state.coins.slice().sort((a,b)=>a[1]-b[1]+1.25*((a[4]||0)-(b[4]||0)));
  const pref=globalThis.lcPersonal,stamp=pref?.token;
  // Keep the selected die out of the per-coin text and font path.
  if(stamp&&tex.stamp!==stamp){
    tex.stamped=[0,1,2].map(i=>metalCoin(i,stamp));
    tex.stamp=stamp
  }
  const metal=stamp?tex.stamped:tex.coins;
  for(let [x,y,k,id,z=0] of list){
    const u=X(x,y),v=Y(y)-coinLift(y,z),base=(40+y*.98)/110,s=base*(1+z*.088);
    if(v<245)continue;
    if(z>0){
      g.globalAlpha=z;
      g.drawImage(tex.contact,u-80*base,Y(y)-60*base,160*base,146*base);
      g.globalAlpha=1
    }
    g.drawImage(metal[id%3],u-62*s,v-48*s,124*s,116*s);
    if(pref?.highlight&&state.ownDrops?.has(id)){
      g.save();g.strokeStyle=theme;g.lineWidth=3;g.beginPath();g.ellipse(u,v,48*s,37*s,0,0,7);g.stroke();g.restore()
    }
    if(z>0){
      g.globalAlpha=z;
      g.drawImage(tex.polish,u-62*s,v-48*s,124*s,116*s);
      g.globalAlpha=1
    }
    const phase=(now+id*1733)%(z>.5?5500:11200);
    if(!calm&&phase<310){
      const w=(16+z*4)*Math.sin(pi*phase/310);
      star(u-14+phase*.054,v-10,w,'#fff',null,0,4,.22)
    }
  }
  g.restore();
  for(let [x,y,k,id,z=0] of list)if(k){
    let u=X(x,y),v=Y(y)-coinLift(y,z),s=(40+y*.98)/56*(1+.06*z);
    if(k===5){
      const r=83*s+6*Math.sin(now/230);
      g.drawImage(tex.hotHalo,u-r,v-r-31,2*r,2*r);
      oval(u,v,52*s,17*s,'#7d134d88','#ffed74',3)
    }
    g.drawImage(tex.footprint,u-60*s,v-22*s,120*s,54*s);
    g.save();g.translate(u,v+Math.sin(now/340+id)*2);g.rotate(Math.sin(now/490+id)*.045);
    glow(k===5?'#ff4382':'#fff49d',9);g.drawImage(tex.fig[k],-55*s,-101*s,110*s,120*s);
    const phase=(now+id*259)%3700;
    if(!calm&&phase<490)star((id%2?39:-39)*s,-79*s,14*Math.sin(pi*phase/490),'#fff',null,0,4,.23);
    g.restore()
  }
  payoutTray(list,X,Y,state);
  g.restore();for(let f of fx)f(g,X,Y)
}

