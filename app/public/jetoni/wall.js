const H=226,bumps=[[450,318],[288,386],[612,386]],pins=[];
for(let i=0;i<4;i++)for(let j=0;j<7;j++){
 let x=199+79*j+(i%2?40:0),y=282+i*50;
 if(bumps.every(([a,b])=>Math.hypot(x-a,y-b)>61))pins.push([x,y])
}
function bumper(x,y,on){
  if(on)glow('#ff619a',24);
  oval(x,y+5,35,35,'#0e061e');oval(x,y,34,34,gx(x-34,68,...chrome),'#0c0b21',2);
  oval(x,y,29,29,'#320b36');oval(x,y,25,25,gy(y-25,50,'#ffe9a8','#ff5247','#c1095d','#7a033b'),on?'#fff':theme,4);
  oval(x,y,19,19,on?'#fffabb':'#ff2468','#940948',2);star(x,y,15,on?'#ff3e77':'#fff895');
  glow('transparent',0)
}
function wall(){
  rect(116,0,668,H,0,gy(0,H,'#0c091e',dark,'#1c102e','#0f091a'));
  for(let i=0;i<24;i++)rect(146,i*10,608,1,0,'#ffffff0f');
  for(let i=0;i<5;i++){
    let x=235+107.5*i;poly([x-21,0,x+21,0,x+42,209,x-42,209],gy(0,209,theme+'35',theme+'00'));
    rect(x-26,1,52,10,5,'#070516',theme,1.3)
  }
  for(let k=0;k<2;k++){
    g.save();if(k){g.translate(900,0);g.scale(-1,1)}
    rect(88,0,86,H,0,gx(88,86,...chrome));
    rect(98,0,60,H,0,gx(98,60,dark,theme,dark));
    rect(104,0,48,H,0,'#201239');
    for(let i=0;i<5;i++){
      let y=10+i*43;poly([108,y,128,y+13,148,y,148,y+20,128,y+33,108,y+20],gy(y,33,light,theme,dark),light,1.4)
    }
    rect(164,0,5,H,0,theme);
    g.restore()
  }
  g.translate(0,-250);
  for(let [x,y] of pins){
    oval(x,y+4,10,10,'#0b0625');
    oval(x,y,9,9,gy(y-9,18,...chrome),'#201338',1);
    oval(x,y,6,6,gy(y-6,12,light,theme,dark));
    oval(x-2,y-2,2,2,'#fff')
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
  const i=Math.floor(t/30);
  g.lineCap='round';
  for(let d=0;d<6&&i>=d;d++){
    const [u,v]=f.path[i-d];
    if(Math.abs(a-u)>190)break;
    g.globalAlpha=(6-d)*.096;
    g.lineWidth=(6-d)*2.9;
    g.strokeStyle=col;
    g.beginPath();g.moveTo(a,b);g.lineTo(u,v);g.stroke();
    if((d+f.id)%3===0)star(u,v,8-d,'#fffaaf',null,0,4,.29);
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
