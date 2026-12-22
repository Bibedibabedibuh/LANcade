import { rect,line,shape,oval,ramp,wash,label,glow,blocks } from './paint.js'

function arch(c,x,y,r,bottom,color){
  c.beginPath();c.arc(x,y,r,Math.PI,2*Math.PI)
  c.lineTo(x+r,bottom);c.lineTo(x-r,bottom)
  c.fillStyle=color;c.fill()
}
function eaves(c,w,y){
  rect(c,0,y,w,42,'#582c21')
  for(let x=0;x<w;x+=14){
    rect(c,x,y,13,28,ramp(c,x,y,x+13,y,'#773120','#ff9754','#b74e28'))
    oval(c,x+6,y+28,7,5,'#e68b58')
    oval(c,x+6,y+29,5,3,'#562b27')
    rect(c,x,y+41,6,8,'#60372c')
  }
}
function flowers(c,x,y){
  rect(c,x-30,y,60,14,'#71351d')
  rect(c,x-34,y,68,4,'#e07a43')
  for(let i=0;i<42;i++){
    const u=x+30*Math.sin(4*i),v=y-7-8*Math.cos(i)
    oval(c,u,v,6,3,i%2?'#4d6226':'#223d22',i)
    if(i%3===0)oval(c,u,v-5,3,3,i%2?'#ff4666':'#ffb0ac')
  }
}
function house(color,trim,market=false){
  return (c,w,h)=>{
    wash(c,w,h,color,color,'#b07459')
    for(let i=0;i<900;i++){
      const x=(i*167.4)%w,y=(i*23.9)%h
      oval(c,x,y,3+i%38,2+i%13,'#683b2610',i)
    }
    const bays=Math.max(2,Math.round(w/144))
    for(let i=0;i<bays;i++){
      const x=(i+.5)*w/bays
      for(let y=79;y<h-194;y+=136){
        if(y+91>h-141)continue
        rect(c,x-31,y-5,62,90,'#ffe7b6')
        rect(c,x-26,y,52,80,'#3f2a29')
        rect(c,x-23,y+4,46,70,ramp(c,0,y,0,y+70,'#181e2a','#6a6960'))
        rect(c,x-2,y,4,80,'#dda577')
        rect(c,x-26,y+23,52,4,'#dda577')
        for(const dx of [-54,30]){
          rect(c,x+dx,y,24,80,trim)
          for(let j=5;j<77;j+=6)rect(c,x+dx+2,y+j,19,3,'#0e201f70')
        }
        shape(c,'#47223460',x-36,y+83,x+35,y+83,x+18,y+97,x-55,y+97)
        rect(c,x-35,y+78,70,6,'#ffe2ac')
        if((i+y)%3!==0)flowers(c,x,y+72)
      }
      const y=h-116
      arch(c,x,y,54,h,'#ffe2b4')
      arch(c,x,y,46,h,'#6a4537')
      arch(c,x+3,y+3,42,h,ramp(c,0,y-30,0,h,'#241822','#815139'))
      for(let j=-33;j<=39;j+=9)rect(c,x+j,y-11,2,127,'#24131e73')
      rect(c,x-39,y+6,82,6,'#342122')
      if(market){
        rect(c,x-57,y-11,114,127,'#273537')
        for(let j=0;j<5;j++)rect(c,x-53+22*j,y,17,100,'#eec18f66')
        rect(c,x-61,y-52,122,32,trim)
        label(c,['PANE','OLIO','CAFFÈ','VINO'][i%4],x,y-28,22,'#fff0c7','Georgia')
      }
    }
    eaves(c,w,0)
    rect(c,0,42,w,20,'#441d2844')
    rect(c,w-20,39,9,h,'#754332')
    rect(c,w-18,39,3,h,'#f4b672')
    wash(c,w,h,'#48233711','#ffc96a00','#29182970')
  }
}
function church(c,w,h){
  wash(c,w,h,'#ffe2a1','#b26c44')
  blocks(c,w,h,61,24)
  for(let i=0;i<5;i++){
    const x=(i+.5)*w/5
    arch(c,x,165,83,h,'#6f352a')
    arch(c,x,165,75,h,'#ffd092')
    arch(c,x,165,61,h,ramp(c,x-53,0,x+60,0,'#2b1e2b','#69413a','#321c28'))
    arch(c,x,222,39,h,'#2c1f2c')
    for(let j=0;j<9;j++)rect(c,x-36+j*9,217,7,h,'#683826')
    for(const y of [232,297])rect(c,x-36,y,79,6,'#342027')
    for(const dx of [-77,77]){
      rect(c,x+dx-12,161,24,h,'#cc9260')
      rect(c,x+dx-11,161,8,h,'#f2be86')
      rect(c,x+dx-20,150,40,16,'#ffe6b1')
      rect(c,x+dx-18,h-29,36,29,'#90563c')
    }
    glow(c,x,189,37,'#ffb04799')
    rect(c,x-4,186,8,12,'#ffdf78')
  }
  eaves(c,w,0)
  wash(c,w,h,'#ffae431c','#27142c59')
}
function tower(c,w,h){
  const x=w/2
  rect(c,18,142,w-36,h,'#c07648')
  c.globalCompositeOperation='source-atop'
  blocks(c,w,h,42,18)
  c.globalCompositeOperation='source-over'
  rect(c,18,143,41,h,'#3a1c3477')
  shape(c,'#662c29',0,144,x,21,w,144)
  shape(c,'#bf522d',x-17,144,x,21,w,144)
  rect(c,x-2,0,4,54,'#54312c')
  rect(c,x-15,11,30,4,'#54312c')
  for(const y of [142,276,425]){
    rect(c,4,y,w-8,20,'#6a3429')
    rect(c,4,y,w-8,10,'#ffeab0')
  }
  for(const u of [x-29,x+29]){
    arch(c,u,206,27,265,'#ffdda0')
    arch(c,u,206,20,265,'#38202a')
    shape(c,'#ae7a35',u-9,213,u+9,213,u+15,244,u-15,244)
    rect(c,u-17,243,34,4,'#efb859')
  }
  oval(c,x,359,54,54,'#653323')
  oval(c,x,359,48,48,'#ffedb9')
  for(let i=0;i<12;i++)oval(c,x+41*Math.cos(i*Math.PI/6),359+41*Math.sin(i*Math.PI/6),3,3,'#462723')
  line(c,x,359,x+5,322,5,'#38232a');line(c,x,359,x-24,371,6,'#38232a')
}
function cypress(c,w,h){
  rect(c,w/2-5,90,10,h,'#5d3525')
  for(let i=0;i<380;i++){
    const u=(i+1)/400,x=w*(.5+.32*Math.sin(i*37)*Math.sqrt(u)),y=20+u*(h-70)
    oval(c,x,y,6+u*11,19,x>w*.54?'#59612d':i%3?'#293926':'#414623',Math.cos(i)*.45)
  }
}
function awning(color){
  return (c,w,h)=>{
    const step=w/16
    for(let i=0;i<16;i++){
      const x=i*step,col=i%2?color:'#fff4d3'
      rect(c,x,0,step+1,h-18,col)
      oval(c,x+step/2,h-18,step/2,16,col)
      rect(c,x,h-36,step,20,'#56193540')
    }
  }
}
function produce(c,w,h){
  rect(c,0,0,w,h,'#60341c')
  for(let y=0;y<h;y+=18){
    rect(c,0,y,w,16,'#b7713e')
    rect(c,0,y,w,2,'#efb569')
  }
  for(const x of [0,w-17])rect(c,x,0,17,h,'#df9051')
  label(c,'FRESCO',w/2,h*.67,20,'#4e3120')
}
function fruit(c,w,h){
  rect(c,0,0,w,h,'#633921')
  for(let i=0;i<210;i++){
    const x=i*43%w,y=i*31%h
    oval(c,x,y,9,10,x<w/3?'#b6cb52':x<w*2/3?'#ffb017':'#d74823')
    oval(c,x-2,y-5,5,2,'#ffecac99')
  }
}
function flags(c,w){
  for(let i=0;i<2;i++){
    const sag=i?103:61
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(w/2,sag*2,w,0)
    c.strokeStyle='#4b3b31';c.lineWidth=3;c.stroke()
    for(let j=0;j<16;j++){
      const u=(j+.5)/16,x=u*w,y=sag*4*u*(1-u)
      if(!i)shape(c,['#148873','#fff6c1','#d64939'][j%3],x-24,y-5,x+24,y+1,x+4,y+43)
      else if(j%3===1){
        rect(c,x-3,y,6,14,'#403939');oval(c,x,y+17,6,8,'#fff9c5')
      }
    }
  }
}
export function village({wall,block,stage},market){
  const yellow=house('#ffcc71','#35635a',market),coral=house('#e78b65','#345755',market)
  const cream=house('#ffe3a2','#845142',market)
  if(stage===3){
    // Long avenue overlooking the hillside, with trees or stalls along its edges.
    wall(tower,market?-9:7,36,3.8,16)
    for(let i=-3;i<=3;i++){
      const paint=[coral,cream,yellow][(i+3)%3]
      const x=i*6,z=23+Math.abs(i)*1.7,h=5+((i+3)*5%4)
      block(paint,paint,null,x,z,6,h,3)
      if(market)wall(awning(i%2?'#aa3636':'#287869'),x,z-1.6,6,1,1.8)
      else wall(cypress,x+2,20,1.1,4+Math.abs(i))
    }
    if(market)wall(flags,0,24,34,4,8)
    else wall(church,-5,21,10,5.8)
  }else if(stage===2){
    // Side street with an offset square.
    wall(cream,0,32,41,9)
    wall(market?yellow:tower,market?6:-9,28,market?11:4,market?13:16)
    for(const dir of [-1,1]){
      const paint=dir>0?coral:yellow
      block(paint,cream,null,dir*10,24,11,dir>0?9:7,7)
      if(market){
        wall(awning(dir>0?'#ab3534':'#237959'),dir*10,20.3,11,1.6,3)
        wall(produce,dir*10,20,10,1.6)
      }else wall(cypress,dir*4.5,20,2.1,10)
    }
    if(market)wall(flags,0,23,32,4,8)
    else wall(church,4,28,14,9)
  }else if(market){
    wall(cream,0,30,42,13)
    for(const [x,z,w,h,paint] of [[-10,23,11,11,coral],[.5,26,10,9,yellow],[11,22,11,13,cream]]){
      block(paint,paint,null,x,z+2,w,h,4)
      wall(awning(x<0?'#af3530':'#287869'),x,z-.25,w,1.42,2.1)
    }
    wall(flags,0,17,27,4,8.7)
  }else{
    wall(tower,-5.7,30,4.6,18)
    wall(church,0,25,17,7.6)
    block(coral,coral,null,-12,23,9,11,5)
    block(yellow,yellow,null,12.5,24,10,9.5,5)
    for(const [x,z,h] of [[-7.1,21,10],[6.9,22,12],[5.3,20,8.4]])wall(cypress,x,z,2.1,h)
  }
  for(const dir of [-1,1]){
    wall(dir>0?coral:yellow,14.4*dir,7,28,market?13:11,0,-dir*90,dir>0?.77:1)
    if(stage===3)for(const z of [21,38,61]){
      const x=dir*(z*.77+3)
      if(market)block(produce,produce,fruit,x,z,3.5,2.4,3,0,true)
      else wall(cypress,x,z,3,13,0,0,1,true)
    }
    if(market){
      wall(awning(dir>0?'#c73e38':'#237959'),dir*11.8,9,15,2,3.8,-90*dir)
      for(let i=0;i<3;i++)block(produce,produce,fruit,dir*(9.5+2*i),9.2+2.6*i,2.9,1.8,2.4,0,true)
    }else{
      block(church,cream,null,dir*13.6,11,5.6,6.6,6)
      wall(cypress,dir*10,11,2.4,9.8)
    }
  }
  return (c,w,h)=>{
    wash(c,w,h,market?'#f8deb4':'#e7b37d',market?'#b19988':'#976559')
    blocks(c,w,h,market?56:35,market?40:19)
    for(const x of [478,1106]){
      rect(c,x,0,16,h,'#64443c73');rect(c,x,0,3,h,'#ffdcac')
    }
    shape(c,'#36243e67',0,0,w,0,w,352,1090,442,800,285,319,451,0,818)
    shape(c,'#241c3963',w,0,w,h,1024,h,931,902,1091,777,955,612)
  }
}
