const H=226,bumps=[[450,318],[288,386],[612,386]],pins=[];
for(let i=0;i<4;i++)for(let j=0;j<7;j++){
 let x=199+79*j+(i%2?40:0),y=282+i*50;
 if(bumps.every(([a,b])=>Math.hypot(x-a,y-b)>61))pins.push([x,y])
}
function bumper(x,y,on){
  g.save();g.translate(x,y);
  const aura=g.createRadialGradient(0,0,23,0,0,60);
  aura.addColorStop(0,on?'#fff2a5':'#ff286ba8');aura.addColorStop(1,'#ed147000');
  oval(0,0,60,60,aura);
  oval(0,9,37,36,'#0b051cbb');
  oval(0,5,35,35,gx(-35,70,...chrome),'#07091c',3);
  oval(0,0,35,35,grad(-24,-32,23,30,'#f9fcff','#8383ba','#25193d','#ab9bce'),'#100c27',2);
  oval(0,0,32,32,'#18112d');
  for(let i=0;i<12;i++){
    rect(-5,-31,10,4,1,on?'#fffcb2':i%3?theme:light);
    g.rotate(pi/6)
  }
  oval(0,0,25,25,gy(-25,50,'#ffe1aa','#fc5776','#9f0649','#ff4271'),'#660d47',2);
  oval(0,-2,21,21,gy(-23,42,...(on?['#fff','#ffec6e','#ff8927']:['#ff99ae','#ff1854','#a90050'])));
  star(0,1,18,'#94123f');star(0,-2,18,on?'#fff':'#fff89b');
  oval(-8,-16,8,2.6,'#ffffffaa');oval(10,14,4,1.8,'#ffb7bb');
  g.restore()
}
function wall(){
  // Recessed back plate. All reflections and sockets are baked once per theme.
  rect(116,0,668,H,0,gy(0,H,'#090619','#1d1b40','#292053','#120f30','#08051b'));
  rect(165,0,570,H,0,gx(165,570,theme+'64','#00000000',theme+'16','#00000000',theme+'64'));
  for(let x=180;x<730;x+=14)for(let y=16;y<H;y+=14)oval(x,y,1.2,1.2,'#b1ceff26');
  for(const [x,w] of [[225,52],[292,12],[590,78],[680,16]]){
    poly([x,0,x+w,0,x+w-114,H,x-114,H],gy(0,H,'#d7eaff14','#b7cfff03'))
  }
  for(let i=0;i<5;i++){
    let x=235+107.5*i;poly([x-21,0,x+21,0,x+42,154,x-42,154],gy(0,154,theme+'55',theme+'00'));
    rect(x-26,1,52,10,5,'#070516',theme,1.3)
  }
  for(let k=0;k<2;k++){
    g.save();if(k){g.translate(900,0);g.scale(-1,1)}
    rect(88,0,86,H,0,gx(88,86,...chrome));
    rect(90,0,5,H,0,gy(0,H,light,theme,dark,theme,light));
    rect(98,0,60,H,0,gx(98,60,dark,theme,dark));
    rect(104,0,48,H,0,gx(104,48,'#100821','#35295c','#0c0622'));
    rect(169,0,6,H,0,'#0b041d');
    for(let i=0;i<5;i++){
      const y=10+i*43;
      poly([108,y,128,y+13,148,y,148,y+20,128,y+33,108,y+20],gy(y,33,light,theme,dark),light,1.4);
      poly([108,y,128,y+13,128,y+33,108,y+20],'#f4fcff3a');
      poly([108,y+17,128,y+30,148,y+17,148,y+20,128,y+33,108,y+20],'#2d1458a0')
    }
    rect(164,0,5,H,0,theme);
    for(let i=0;i<4;i++)rect(165,8+i*54,3,44,1,light);
    for(const y of [0,H-8]){
      rect(87,y,88,8,2,gy(y,8,...chrome),'#0a0521',1);
      for(const x of [98,164])oval(x,y+4,3,3,'#201433','#eef3ff',1)
    }
    g.restore()
  }
  g.translate(0,-250);
  for(let [x,y] of pins){
    oval(x,y+6,13,12,'#080620a8',theme+'5c',1.5);
    oval(x,y+3,10,10,gx(x-10,20,...chrome),'#0a0521',2);
    oval(x,y,9,9,gy(y-9,18,'#ffffff','#a6bdea','#332953','#cfc1fb'));
    oval(x,y,6.5,6.5,gy(y-6,12,light,theme,dark),'#0c123d',1.5);
    oval(x-2,y-2,2.5,2,'#fff')
  }
  for(let [x,y] of bumps)bumper(x,y,false)
}

// The lamps follow the route of the last throw, from the chute to the tray.
function wallFlow(t,throwAge){
  if(!t)return;
  const pace=throwAge>=0&&throwAge<670?throwAge/88-1:(t/260)%9-1;
  g.save();
  for(let i=0;i<5;i++){
    const power=1-Math.abs(i-pace)/1.44;
    if(power<=0)continue;
    g.globalAlpha=power*.86;
    const y=260+i*43;
    for(let x of [128,772]){
      poly([x-20,y,x,y+13,x+20,y,x+20,y+20,x,y+33,x-20,y+20],throwAge<670?'#ffeb69':light);
      g.drawImage(tex.halo,x-39,y-16,78,67)
    }
  }
  g.restore()
}

// Draw a short, tapered wake using the actual samples of the ball's path.
// The cross-cabinet handoff is a discontinuity; never paint across that gap.
function flightSpark(f,t,x,y,source){
  if(!now||!tex.halo)return;
  const col=seatColor(f.src)||theme;
  g.save();
  let a=x,b=y;
  const sample=t/30,i=Math.floor(sample);
  g.lineCap='round';
  for(let d=0;d<6&&i>=d;d++){
    const [u,v]=f.path[i-d];
    if(Math.abs(a-u)>190)break;
    const strength=6-(sample-i+d);
    g.globalAlpha=strength*.096;
    g.lineWidth=strength*2.9;
    g.strokeStyle=col;
    g.beginPath();g.moveTo(a,b);g.lineTo(u,v);g.stroke();
    if((i-d+f.id)%3===0)star(u,v,2+strength,'#fffaaf',null,0,4,.29);
    a=u;b=v
  }
  g.globalAlpha=1;
  for(let [px,py] of pins){
    const dx=x-px,dy=y-py;
    if(dx*dx+dy*dy<1089){
      g.drawImage(tex.halo,px-22,py-22,44,44);
      star(px,py,14,'white',null,0,4,.29)
    }
  }
  // A bumper sends out a shock ring and a handful of metal sparks on impact.
  const age=t-f.hitAt;
  if(source&&f.hit>=0&&age>=0&&age<390){
    const [cx,cy]=bumps[f.hit],u=age/390,r=37+33*u;
    g.globalAlpha=(1-u)*.94;
    g.drawImage(tex.goldHalo,cx-r*1.4,cy-r*1.4,r*2.8,r*2.8);
    oval(cx,cy,r,r,null,'#fffaae',4-u*3);
    for(let j=0;j<9;j++){
      const angle=j*pi*2/9+f.id,radius=r+u*(13+j%3*13);
      g.save();g.translate(cx+Math.sin(angle)*radius,cy+Math.cos(angle)*radius);
      g.rotate(-angle);rect(-2,-7,4,13,2,j%2?'#fff':col);g.restore()
    }
  }
  g.restore()
}
