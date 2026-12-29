import { rect,line,shape,oval,ramp,wash,label,glow,blocks } from './paint.js'

function glass(c,w,h){
  wash(c,w,h,'#4d87bc','#b7dff5','#f7feff','#8095b2')
  for(let i=0;i<16;i++){
    const x=i*w/16,y=h*(.34+Math.sin(i*12)*.15)
    rect(c,x,y,120,h,'#829bb4');rect(c,x,y,120,7,'#f3ffff')
    for(let k=0;k<4;k++)for(let j=0;j<12;j++)
      rect(c,x+k*24+9,y+j*24+17,16,13,'#4d6380')
  }
  for(let x=0;x<w;x+=183){
    const y=h*.7+37*Math.sin(x)
    for(let j=0;j<6;j++){
      const u=x+50,r=17+j*9,v=y+26*j-65
      shape(c,'#386077',u-r,v+59,u,v-21,u+r,v+59)
      shape(c,'#efffff',u-r,v+43,u,v-21,u+r,v+43,u,v+24)
    }
  }
  for(let i=0;i<660;i++)oval(c,i*87.42%w,i*38.1%h,2,2,'#fffD')
  wash(c,w,h,'#2534517a','#b8e3ff55','#d2f6ffba')
  for(let x=0;x<w;x+=148){
    rect(c,x,0,13,h,'#263750');rect(c,x+2,0,2,h,'#c6e8f7')
    shape(c,'#ffffff25',x+13,h*.35,x+147,h*.19,x+147,h*.43,x+13,h*.59)
    const glint=ramp(c,x+13,0,x+147,0,'#defaff62','#ffffff08','#a2cde627')
    shape(c,glint,x+13,h*.7,x+147,h*.54,x+147,h*.58,x+13,h*.74)
    rect(c,x+13,0,8,h,'#12263b2e')
  }
  for(const y of [0,h*.36,h*.77,h-14])rect(c,0,y,w,14,'#25344a')
  for(let i=0;i<5;i++)rect(c,0,h*.52+i*12,w,6,'#ebffff9f')
}
function wood(c,w,h){
  wash(c,w,h,'#a86840','#cf9161','#865032')
  for(let i=0;i<w;i++){
    rect(c,i,0,1,h,'rgba(40,22,22,'+(.12+.1*Math.sin(i*7))+')')
    if(i%42===0)rect(c,i,0,3,h,'#392731')
  }
  rect(c,0,h-19,w,19,'#233348')
}
function reception(c,w,h){
  wood(c,w,h)
  for(const x of [w*.2,w*.5,w*.8])glow(c,x,h*.26,h*.39,'#ffecbc87')
  const x=w/2,y=h*.38
  for(let i=0;i<3;i++){
    const u=x-82+i*57
    shape(c,['#1c344b','#227880','#7ff7df'][i],u,y+40,u+39,y-44,u+87,y-44,u+48,y+40)
  }
  label(c,'N O R D L I C H T',x,y+113,43,'#232839')
  label(c,'N O R D L I C H T',x,y+110,43,'#fff6d8')
  rect(c,0,h-160,w,8,'#f5cb92')
  rect(c,0,h-151,w,145,'#2c4150')
}
function desk(c,w,h){
  wash(c,w,h,'#c3d6e1','#91aabe','#4c6078')
  rect(c,0,0,w,19,'#253451');rect(c,0,19,w,7,'#7effea')
  rect(c,0,h-19,w,19,'#24334b')
  for(let x=0;x<w;x+=113)rect(c,x,25,2,h-44,'#4c5771')
}
function screens(c,w,h){
  for(const x of [w*.23,w*.74]){
    rect(c,x-8,20,16,h,'#1d2938')
    rect(c,x-57,0,114,64,'#111f2d')
    rect(c,x-53,4,106,56,'#243341')
    rect(c,x-23,24,46,3,'#9babb0')
  }
}
function plant(c,w,h){
  const x=w/2
  for(let i=0;i<43;i++){
    const a=2.4*i,u=x+Math.sin(a)*x*.82,y=h*.28+Math.cos(i)*h*.19
    line(c,x,h*.85,u,y,4,'#235243')
    oval(c,u,y,12,30,['#24533a','#398263','#68a760'][i%3],a)
  }
  rect(c,x-55,h*.7,110,h*.3,ramp(c,0,0,w,0,'#506478','#dae8ed','#5f768c'))
  rect(c,x-60,h*.69,120,13,'#dbe6f5')
}
function ceiling(c,w,h){
  rect(c,0,0,w,h,'#bdc9d4')
  for(let x=0;x<w;x+=96){
    for(let y=0;y<h;y+=96){
      rect(c,x,y,94,94,'#78879a')
      if(x%384===192&&y%288!==0){
        rect(c,x+5,y+5,84,84,'#314054')
        rect(c,x+9,y+9,76,76,'#fcfff9')
        glow(c,x+49,y+49,120,'#ffffffa1')
      }else if(x%384===0&&y%480===0){
        for(let i=0;i<9;i++)rect(c,x+12,y+9*i+6,72,5,'#384657')
      }
    }
  }
}
function drawers(c,w,h){
  rect(c,0,0,w,h,'#253950')
  for(let y=4;y<h-16;y+=44){
    rect(c,5,y,w-10,41,'#8196a8')
    rect(c,w/2-16,y+11,32,8,'#29394c')
    rect(c,w/2-14,y+11,28,2,'#e7eae9')
  }
}
export function office({wall,block,horizontal,stage}){
  if(stage===3){
    // Gallery with two floors of windows and a distant skybridge.
    for(const level of [0,6])wall(glass,0,27,42,6,level)
    wall(wood,0,26.8,42,.65,5.8)
    for(const x of [-12,-4,4,12])block(wood,wood,null,x,25,1.3,12,3)
    for(const x of [-8,8]){
      wall(desk,x,21,7,1.6)
      wall(screens,x,21.1,6,1.2,1.6)
    }
  }else if(stage===2){
    wall(glass,0,27,38,12)
    wall(reception,-9,24,10,11)
    for(const x of [-7,6]){
      wall(desk,x,20,10,2.2)
      wall(screens,x,20.5,9,1.5,2.2)
    }
  }else{
    wall(glass,0,26,34,12.5)
    wall(reception,0,24,12,12)
    wall(desk,0,20,11,2.7)
    wall(screens,0,20.5,10,1.8,2.7)
  }
  horizontal(ceiling,32,34,12,0,9)
  for(const dir of [-1,1]){
    wall(glass,dir*14.6,7,28,12,-.01,-90*dir)
    if(stage===1){
      block(wood,wood,null,dir*8.2,22,2.4,12,4)
      wall(plant,dir*6.4,20,3.8,5.5)
    }else{
      wall(plant,dir*(stage===2?2:11),20,2.7,4.5)
      for(const z of (stage===2?[21]:[19,34,55,80])){
        block(wood,wood,null,dir*(z*.75+2),z,2.4,14,2.4,0,true)
      }
    }
    block(drawers,desk,wood,dir*10.7,10,3.2,3.1,3.6,0,true)
    wall(plant,dir*9.1,9.3,3.6,4.7,0,0,1,true)
    block(wood,desk,wood,dir*13.3,14,2.8,6,3)
  }
  return (c,w,h)=>{
    wash(c,w,h,'#8ca8ba','#384e66')
    // Broad reflections from the two rows of luminaires. The central
    // carpet is matte and is painted over them.
    for(const x of [439,1161]){
      for(let y=116;y<h;y+=166){
        const reflection=ramp(c,x,y-46,x,y+46,'#91e6ff00','#d6ffff81','#b7efff00')
        rect(c,x-71,y-46,142,92,reflection)
        glow(c,x,y,187,'#acecff45')
      }
    }
    blocks(c,w,h,68,68)
    rect(c,625,0,350,h,'#243652af')
    for(const x of [625,967]){
      rect(c,x,0,8,h,'#79c9d6')
      glow(c,x,418,231,'#ceffff72')
    }
    for(let y=0;y<h;y+=11)rect(c,0,y,w,3,'#1b2b4338')
    for(let y=0;y<h;y+=92)for(const x of [643,946]){
      rect(c,x,y,11,32,'#21465f')
      rect(c,x+2,y,7,28,'#a1ebffbc')
    }
  }
}
