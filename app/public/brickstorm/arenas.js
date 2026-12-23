import {sky} from './art.js'
import {arenas} from './pieces.js'

// Draw once at game resolution. Every scene uses its own cosmetic random stream.
function landscape(id){
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=480;c.height=270
  if(!id){sky(c);return c}
  let seed=7+id*3329
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function rect(x,y,w,h,color){
    g.fillStyle=color;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
  }
  function disk(x,y,r,col,scale=1){
    for(let i=-r;i<=r;i++){
      const n=Math.round(Math.sqrt(r*r-i*i)*scale)
      rect(x-n,y+i,n*2+1,1,col)
    }
  }
  function line(x,y,u,v,col,size=1){
    const n=Math.max(Math.abs(u-x),Math.abs(v-y),1)
    for(let i=0;i<=n;i++)rect(x+(u-x)*i/n,y+(v-y)*i/n,size,size,col)
  }
  function gradient(colors,y=0,h=270){
    const grad=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((s,i)=>grad.addColorStop(i/(colors.length-1),s))
    rect(0,y,480,h,grad)
  }
  function stars(n){
    for(let i=0;i<n;i++){
      const x=rand()*480,y=rand()*220
      rect(x,y,1,1,'#ffffffaa')
      if(i%27===0){rect(x-1,y,3,1,'#fff');rect(x,y-2,1,5,'#fff')}
    }
  }
  function ridge(y,color,height,ice=false){
    let z=0
    const phase=rand()*7
    for(let x=0;x<480;x++){
      z=z*.95+rand()*4-2
      const peak=height*Math.abs(Math.sin(x*.022+phase))+z
      rect(x,y-peak,1,270,color)
      if(ice&&peak>height*.7)rect(x,y-peak,1,peak-height*.67+Math.sin(x*.45)*3,'#cef4ff')
    }
  }
  const dark='#100f2c'
  if(id===1){
    gradient(['#170e37','#962341','#ff7634','#ffcb48'])
    stars(150)
    disk(392,95,38,'#ffb537')
    ridge(177,'#aa3341',34)
    for(const [x,y,size] of [[85,80,113],[381,135,90]]){
      for(let i=-size;i<=size;i++){
        const top=y+Math.max(0,Math.abs(i)-14)*.94+rand()*3
        rect(x+i,top,1,190,'#431434')
        rect(x+i,top,1,3,'#ff5821')
        if(Math.abs(i)<16)rect(x+i,y,1,5,'#ffe04c')
      }
      for(let j=0;j<4;j++){
        let a=x-12+j*8
        for(let i=y;i<222;i++){
          a+=(rand()-.48)*2+(j-1.5)*.49
          rect(a-3,i,7,1,'#b41f29');rect(a,i,3,1,'#ff9440')
        }
      }
      for(let i=0;i<48;i++){
        const d=rand()
        rect(x+(rand()-.5)*d*106,y-d*68,2,rand()*4+1,'#ffcf51')
      }
    }
    ridge(231,'#26112e',57)
    gradient(['#ffdb51','#f64023','#9e1630'],223,47)
    for(let i=0;i<165;i++)rect(rand()*480,223+rand()*47,rand()*22,2,'#ffbf43')
    ridge(278,dark,31)
  }else if(id===2){
    gradient(['#061336','#21598a','#7fffc1','#a2d9ff'])
    for(let x=0;x<480;x+=2){
      const y=65+Math.sin(x/47)*25+Math.cos(x/23)*14
      for(let j=0;j<18;j++)rect(x,y-j*4+rand()*4,2,5,'rgba(109,255,194,'+(.55-j*.03)+')')
    }
    stars(370)
    disk(387,70,21,'#ffffe4')
    ridge(205,'#5d97c1',91,true);ridge(234,'#30568a',90,true);ridge(245,'#1a3262',52)
    for(let i=0;i<43;i++){
      const x=rand()*480,y=177+rand()*52
      for(let j=0;j<4;j++)for(let k=0;k<15;k++){
        const r=Math.floor(k*(j+2)*.18)
        rect(x-r,y+j*10+k,2*r+1,1,k<6?'#a7dcef':'#11214a')
      }
    }
    ridge(281,'#b7e7ff',32);ridge(304,'#5285be',47)
  }else if(id===3){
    gradient(['#08072a','#31145d','#172053','#060823'])
    for(let i=0;i<720;i++){
      const x=rand()*480
      disk(x,185-x*.28+(rand()-.5)*80,Math.floor(rand()*21),i%2?'#48acff09':'#ef49ff0c')
    }
    stars(1000)
    disk(382,77,32,'#ffda88');disk(380,79,31,'#eb6a77');disk(370,93,26,'#98377e')
    disk(414,37,6,'#ffe2a6')
    for(let i=0;i<2;i++){
      for(let j=0;j<400;j++){
        const t=Math.PI*(i+j/400),x=87+98*Math.cos(t),y=144+20*Math.sin(t)-(x-87)*.37
        rect(x,y,2,4,'#a6efff');rect(x,y+6,1,2,'#7e64da')
      }
      if(!i){disk(87,144,61,'#92f3ff');disk(84,148,59,'#5d8fed');disk(68,158,51,'#443689')}
    }
    for(let i=0;i<24;i++){
      const x=rand()*480,y=219+rand()*66,r=Math.floor(2+rand()*19)
      disk(x,y,r,'#8571ae');disk(x+2,y+2,r-1,'#231d49')
    }
  }else if(id===4){
    gradient(['#100938','#69189b','#fd4081','#ffb749'])
    stars(220)
    for(let i=-54;i<=54;i++){
      if(i>0&&i%9<3)continue
      const r=Math.floor(Math.sqrt(54**2-i**2))
      rect(240-r,97+i,r*2,1,i<0?'#ffe561':'#ff9751')
    }
    ridge(174,'#852177',24);ridge(186,'#25103f',36)
    gradient(['#43185c','#090b2a'],173,97)
    for(let i=-16;i<=16;i++)line(240+i*15,173,240+i*90,270,'#25bef1')
    for(let i=0;i<=10;i++)rect(0,173+i*i,480,1,'#cb56ff')
    for(const side of [0,1])for(let i=0;i<6;i++){
      const x=side?472-i*24:i*24,y=29+i*19
      rect(x,y,8,186-y,dark);rect(x+3,y,2,186-y,'#ff5ad8')
      rect(x-2,y,12,4,'#57eeff')
    }
  }else if(id===5){
    gradient(['#0b1236','#453082','#ea6097','#794383'])
    stars(175)
    disk(82,73,43,'#ffe1aa');disk(83,73,39,'#fff0b8')
    ridge(227,'#5b3168',61)
    for(const [x,y] of [[390,51],[351,92],[428,108],[51,140],[114,154]]){
      rect(x-18,y,36,202,'#231640')
      rect(x-18,y,7,202,'#3b2056')
      for(let j=0;j<45;j++)rect(x-j*.49,y-45+j,j*.98+1,1,dark)
      line(x,y-53,x,y-40,'#ffaf55');rect(x,y-53,15,5,'#d63763')
      for(let j=y+10;j<200;j+=27)for(let k=-1;k<=1;k++)rect(x+k*10-1,j,3,10,'#ffc252')
    }
    ridge(251,'#24133f',52);ridge(280,dark,47)
    for(let i=0;i<18;i++){
      const x=rand()*480,y=21+rand()*125
      line(x-6,y-3,x,y+1,dark,2);line(x,y+1,x+6,y-3,dark,2)
    }
  }else if(id===6){
    gradient(['#181d59','#c44091','#ffbd6f','#f48d4c'])
    disk(389,138,39,'#fff392')
    for(let i=0;i<54;i++)disk(rand()*480,rand()*90,Math.floor(5+rand()*13),'#4a397e',2.4)
    line(118,62,81,114,'#ffefcc',3);line(81,114,99,110,'#ffefcc',3);line(99,110,67,157,'#ffefcc',2)
    ridge(189,'#5a3570',33)
    gradient(['#2383ad','#114476','#14193d'],175,96)
    for(let i=0;i<370;i++){
      const x=rand()*480,y=175+rand()*90
      rect(x,y,4+rand()*20,1,Math.abs(x-380)<rand()*60?'#ffcd70':'#45ccdb')
    }
    for(const [x,y,dir] of [[71,89,-1],[422,115,1],[23,143,-1]]){
      for(let j=0;j<170;j++)rect(x+dir*j*j/525,y+j,6+j/30,1,dark)
      for(let j=0;j<9;j++){
        const dx=(j%2?1:-1)*(.5+rand()*.65),dy=rand()*1.5
        for(let k=0;k<60;k++)rect(x+k*dx,y+k*(k*.024-dy),2,3+Math.sin(k/19)*10,dark)
      }
    }
    ridge(285,dark,48)
  }else{
    gradient(['#110b35','#70206d','#151438'])
    for(let x=0;x<480;x+=30)rect(x,0,1,270,'#852685')
    for(let y=0;y<270;y+=20)rect(0,y,480,1,'#852685')
    for(const y of [16,21,250,255])rect(0,y,480,2,'#ff54d7')
    for(let i=0;i<7;i++){
      const x=i*74-17,y=45+(i%3)*15,col=['#37dcfe','#fc6099','#fdbc30'][i%3]
      rect(x,y,66,201-y,dark);rect(x+2,y+3,62,15,col)
      for(let k=0;k<5;k++)rect(x+9+k*10,y+6,7,9,dark)
      rect(x+7,y+24,52,61,'#364489');rect(x+10,y+27,46,55,'#0e1544')
      for(let j=0;j<7;j++)for(let k=0;k<6;k++)if(rand()>.36)rect(x+12+k*7,y+72-j*6,6,5,j%2?col:'#54ffd5')
      rect(x-2,y+90,70,17,col);rect(x,y+107,66,132-y,dark)
      rect(x+11,y+83,3,15,'#abbad1');disk(x+12,y+84,4,'#ff3056')
      for(let j=0;j<3;j++)disk(x+35+j*9,y+97,3,dark)
      rect(x+22,y+114,22,23,'#552a6e');rect(x+26,y+117,4,8,col)
    }
  }
  return c
}

const cache=[]
let selected=-1
export function showArena(id){
  if(selected===id)return
  selected=id
  const canvas=document.getElementById('sky')
  canvas.getContext('2d').drawImage(cache[id]??=landscape(id),0,0)
  canvas.dataset.arena=arenas[id]
  document.getElementById('arenaName').textContent=arenas[id]
  for(const [i,b] of [...document.getElementById('scenes').children].entries())b.setAttribute('aria-pressed',i===id)
}
export function arenaPicker(host,select){
  const dialog=document.getElementById('gallery')
  const box=document.getElementById('scenes')
  document.getElementById('chooseArena').onclick=()=>{
    if(!box.childElementCount)arenas.forEach((name,i)=>{
      const b=document.createElement('button')
      b.append(cache[i]??=landscape(i),name)
      b.disabled=!host()
      b.setAttribute('aria-pressed',i===selected)
      b.onclick=()=>{select(i);dialog.close()}
      box.append(b)
    })
    dialog.showModal()
  }
}
