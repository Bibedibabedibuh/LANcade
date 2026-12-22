import { rect,line,shape,oval,ramp,wash,label,glow,blocks } from './paint.js'

function hazard(c,x,y,w){
  rect(c,x,y,w,21,'#efaa26')
  for(let i=0;i<w-32;i+=34)shape(c,'#222630',x+i,y+21,x+i+14,y,x+i+31,y,x+i+17,y+21)
}
function shutter(c,x,h,w){
  rect(c,x-w/2-9,h-232,w+18,232,'#1b2432')
  rect(c,x-w/2,h-219,w,219,ramp(c,0,h-219,0,h,'#233040','#707a7f','#303845'))
  for(let y=h-216;y<h;y+=12){
    rect(c,x-w/2,y,w,2,'#192536')
    rect(c,x-w/2,y+2,w,1,'#fafbf98a')
  }
  hazard(c,x-w/2-5,h-240,w+10)
  for(const a of [-1,1]){
    const u=x+a*(w/2+26)
    rect(c,u-6,h-97,12,97,'#e59818')
    for(let i=0;i<3;i++)rect(c,u-6,h-32*i-19,12,14,'#1f2636')
  }
}
function pipe(c,x,h,width,color){
  rect(c,x,0,width,h,ramp(c,x,0,x+width,0,'#2c3041',color,'#fff6',color,'#2b2e3b'))
  for(let i=20;i<h;i+=86){
    rect(c,x-4,i,width+8,15,'#354152')
    rect(c,x-4,i+2,width+8,5,color)
  }
}
function factory(reactor){
  return (c,w,h)=>{
    if(reactor){
      wash(c,w,h,'#fbfff7','#b3c2c9','#667384')
      rect(c,0,0,w,64,'#2484b7');rect(c,0,h-119,w,119,'#185c87')
      rect(c,0,69,w,8,'#e4a42c')
      for(let x=0;x<w;x+=12){
        rect(c,x,0,4,h,'#2c485730');rect(c,x+4,0,2,h,'#ffffff68')
      }
    }else{
      wash(c,w,h,'#a85e49','#783c31','#312635')
      blocks(c,w,h,34,14)
    }
    rect(c,0,0,w,13,'#172436')
    rect(c,0,12,w,4,'#e6debf')
    for(let x=16;x<w-66;x+=82){
      rect(c,x,94,77,76,'#1e2c37')
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){
        const lit=!reactor&&Math.sin(x+4*k+j)>-.25
        rect(c,x+5+23*j,99+22*k,20,19,lit?'#ffc169':reactor?'#6c92af':'#38445a')
      }
      rect(c,x-2,170,80,5,'#c7c6ba')
    }
    const bays=Math.max(1,Math.floor(w/322))
    for(let i=0;i<bays;i++){
      const x=w*(i+.5)/bays
      if(h>=427)shutter(c,x,h,210)
      rect(c,x-49,h-273,98,12,'#273443')
      rect(c,x-43,h-269,86,6,'#fffdd5')
      if(!reactor){
        shape(c,'#f8b26323',x-40,h-262,x+40,h-262,x+190,h,x-190,h)
        glow(c,x,h-265,137,'#ffb24c9c')
      }
      if(w>360)pipe(c,x-w/bays/2+7,h,19,reactor?'#ebaf32':'#545463')
    }
    wash(c,w,h,'#0e1e3311','#0e193100','#0b152d70')
  }
}
function cooling(c,w,h){
  c.beginPath();c.moveTo(8,h);c.quadraticCurveTo(w*.29,h*.57,w*.16,15)
  c.lineTo(w*.84,15);c.quadraticCurveTo(w*.71,h*.57,w-8,h)
  c.closePath();c.save();c.clip()
  rect(c,0,0,w,h,ramp(c,0,0,w,0,'#728296','#fff8db','#c3cdd0','#637582','#414e63'))
  for(let y=5;y<h;y+=16)rect(c,0,y,w,2,'#29364a2b')
  rect(c,0,44,w,41,'#bb422ed1')
  rect(c,0,128,w,41,'#bb422ed1')
  c.restore()
  oval(c,w/2,16,w*.35,14,'#eae6d9');oval(c,w/2,16,w*.328,8,'#34445c')
}
function vessel(c,w,h){
  const x=w/2
  oval(c,x,64,x,62,'#ced4d8')
  rect(c,0,64,w,h,ramp(c,0,0,w,0,'#a1aeb7','#fffbee','#d7dde0','#6f8190','#455560'))
  for(let y=80;y<h;y+=88){
    rect(c,0,y,w,6,'#34425580');rect(c,0,y,w,2,'#fff8')
  }
  rect(c,0,128,w,44,'#086591cf');rect(c,0,126,w,5,'#ffcc39')
  oval(c,x,265,54,54,'#192b3c');oval(c,x,265,49,49,'#ffbf2f')
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(x,265);c.arc(x,265,41,i*2*Math.PI/3,(i*2+1)*Math.PI/3)
    c.fillStyle='#182a36';c.fill()
  }
  oval(c,x,265,13,13,'#ffbf2f');oval(c,x,265,8,8,'#182a36')
  label(c,'07',x,395,76,'#164669')
  for(let j=0;j<2;j++)rect(c,18+28*j,36,5,h,'#3e4c59')
  for(let y=36;y<h;y+=19)rect(c,18,y,30,4,'#3e4c59')
}
function bridge(c,w,h){
  rect(c,0,h-57,w,57,'#1c2432')
  for(let x=0;x<w;x+=78){
    rect(c,x,6,6,h-58,'#151c2d')
    line(c,x,h-50,x+78,h-9,6,'#586677')
    line(c,x,h-9,x+78,h-50,6,'#48566a')
  }
  for(const y of [6,41,h-58])rect(c,0,y,w,6,'#d58b39')
  rect(c,0,h-7,w,7,'#0c1826')
  for(let x=80;x<w;x+=210)rect(c,x,h-7,71,7,'#fff6bf')
}
function city(c,w,h){
  for(let j=0;j<26;j++){
    const x=j*w/26,y=120+Math.sin(j*71)*90
    rect(c,x,y,98,h,'#3d415d')
    for(let k=0;k<5;k++)for(let b=0;b<14;b++)if(Math.sin(k*17+2*b+j)>0)
      rect(c,x+16*k+7,y+11+b*20,9,10,'#edc290')
    rect(c,x+18,y-38,4,42,'#28283d')
    oval(c,x+20,y-37,4,4,'#ff473b')
  }
}
function freight(color){
  return (c,w,h)=>{
    rect(c,0,0,w,h,color)
    for(let x=9;x<w-12;x+=24){
      rect(c,x,7,17,h-14,'#101d3444')
      rect(c,x,7,5,h-14,'#14223a72')
      rect(c,x+14,7,3,h-14,'#fdb57570')
    }
    rect(c,7,21,66,34,'#eee8c2')
    label(c,'AG-26',40,45,19,'#172936')
    rect(c,0,0,w,4,'#ffe8ab87')
    wash(c,w,h,'#17233800','#0a122d78')
  }
}
export function works({wall,block,stage},reactor){
  const shed=factory(reactor)
  if(stage===3){
    // Outer perimeter, across the tank farm or the loading docks.
    wall(city,0,40,58,14,2)
    if(reactor)for(const x of [6,12])wall(cooling,x,34,6,14)
    for(const x of [-14,-7,0,7,14]){
      wall(shed,x,25+Math.abs(x)/4,7.1,4.6+Math.abs(x)*.13)
      if(reactor&&x<=0)wall(vessel,x-2,21,3.4,7.5-x*.17)
      if(!reactor)wall(freight(x%2?'#176172':'#92352a'),x,21,6.8,2.5)
    }
    if(!reactor)wall(bridge,0,23,35,2.2,6)
  }else if(stage===2){
    if(reactor)wall(cooling,10,33,12,19)
    else wall(city,0,36,54,14,4)
    wall(shed,0,30,40,8)
    for(const dir of [-1,1]){
      if(reactor)wall(vessel,dir*9,22,6,11)
      else block(shed,shed,null,dir*11,24,10,dir>0?9:12,7)
    }
    if(reactor)wall(bridge,0,23,22,2,6)
    else for(const x of [-6,0,6])wall(freight(x?'#a84432':'#1f6075'),x,22,5.9,3)
  }else if(reactor){
    wall(cooling,-9.6,34,11,20)
    wall(cooling,-.6,37,9.7,17.5)
    wall(shed,0,26,38,9)
    for(const x of [6.8,12.4])wall(vessel,x,21,5.5,x<8?13.5:11.2)
    wall((c,w,h)=>{
      rect(c,0,0,w,h,'#105587')
      label(c,'REAKTOR  07',w/2,h*.75,46,'#fff7dd')
    },-3.8,25.9,8,1.35,7.36)
  }else{
    wall(city,0,37,56,13,6)
    wall(shed,0,27,36,10)
    block(shed,shed,null,10.6,23,9.8,13,6)
    block(shed,shed,null,-11.6,23,9,11.4,6)
    wall(bridge,0,18,29,2.4,7.2)
    wall((c,w,h)=>{
      rect(c,0,0,w,h,'#1c2a3a');rect(c,4,4,w-8,h-8,'#7c382b')
      label(c,'DEPOT   14',w/2,h*.76,49,'#ffdfa1')
    },-1,26.8,7.8,1.5,4.55)
  }
  for(const dir of [-1,1]){
    wall(shed,14.6*dir,7,28,12,0,-dir*90,dir>0?.81:1)
    const container=freight(reactor?(dir>0?'#226ea0':'#e5a331'):(dir>0?'#91392f':'#16606d'))
    if(stage>1)for(const z of (stage===2?[23]:[22,39,65])){
      block(container,container,container,dir*(z*.78+3.8),z,4,3.4,5,0,true)
    }
    block(container,container,container,dir*11.4,10,3.8,3.3,4.8,0,true)
    if(!reactor&&dir<0)block(container,container,container,dir*11.4,10,3.8,3.3,4.8,3.3,true)
  }
  return (c,w,h)=>{
    wash(c,w,h,...reactor?['#a9b5b4','#6c8088']:['#5d4850','#192637'])
    for(let x=0;x<w;x+=97)rect(c,x,0,2,h,'#0d1e2e60')
    for(let y=0;y<h;y+=88)rect(c,0,y,w,2,'#11192f67')
    for(const x of [570,1020]){
      rect(c,x,0,10,h,reactor?'#fff5b4':'#e49844')
      for(let y=0;y<h;y+=93)rect(c,x+16,y,5,45,'#ffe9b7')
      if(!reactor)glow(c,x,460,370,'#ff944074')
    }
    shape(c,'#0a1a337d',0,0,1600,0,1600,670,1040,825,654,350,0,540)
    for(let x=687;x<925;x+=37)rect(c,x,565,20,82,'#eae6cc99')
  }
}
