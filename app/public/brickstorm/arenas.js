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
  function glow(x,y,r,color){
    const light=g.createRadialGradient(x,y,0,x,y,r)
    light.addColorStop(0,color)
    light.addColorStop(1,color.slice(0,7)+'00')
    rect(x-r,y-r,2*r,2*r,light)
  }
  function planet(x,y,r,colors){
    glow(x,y,r*1.5,colors[0]+'69')
    // Slice a lit sphere along a curved terminator. Vary the widths of
    // atmospheric bands, leaving the bright limb intact.
    for(let i=-r;i<=r;i++){
      const n=Math.round(Math.sqrt(r*r-i*i))
      const mix=Math.sin(i*.68)+Math.sin(i*.32)
      rect(x-n,y+i,n*2+1,1,colors[0])
      if(n<4)continue
      const limb=Math.max(0,Math.floor(n*.09-i*.06))
      rect(x-n,y+i,n*2+1-limb,1,colors[mix>.65?1:2])
      const shade=Math.round(n*(1.55+.33*i/r-.7*(i/r)**2))
      rect(x-n,y+i,shade,1,colors[mix<-.8?4:3])
      if(i%7===1)rect(x-n+shade,y+i,Math.floor((n*2-limb-shade)*.7),1,'#ffffff28')
      if(n>8)rect(x-n,y+i,1,1,colors[1]+'66')
    }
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
      if(ice&&peak>height*.7){
        const lit=Math.sin(x*.044+phase*2)+Math.sin(x*.22)*.45>0
        rect(x,y-peak,1,peak-height*.67+Math.sin(x*.45)*3,lit?'#cef4ff':'#8fc5f0')
        rect(x,y-peak,1,2,'#ecffff')
      }
    }
  }
  const dark='#100f2c'
  if(id===1){
    gradient(['#170e37','#962341','#ff7634','#ffcb48'])
    stars(150)
    glow(382,77,124,'#ff8521df')
    disk(382,77,36,'#ffb537')
    disk(382,76,34,'#ffe085')
    for(let i=0;i<32;i++)rect(300+rand()*112,74+rand()*40,rand()*60+8,1+rand()*2,'#ff633b44')
    for(let i=0;i<35;i++){
      const d=rand()
      disk(85+d*37+(rand()-.5)*d*82,78-d*78,Math.floor(6+rand()*16),'#3911397a',1.45)
    }
    ridge(177,'#aa3341',34)
    for(const [x,y,size] of [[85,80,113],[381,135,90]]){
      for(let i=-size;i<=size;i++){
        const top=y+Math.max(0,Math.abs(i)-14)*.94+rand()*3
        rect(x+i,top,1,190,'#431434')
        const flank=Math.sin(i*.21)+Math.cos(i*.61)
        rect(x+i,top,1,19+flank*8+rand()*6,i<0?'#752041':'#a42b39')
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
      glow(x,y,57,'#ff4316d9')
      glow(x,y,24,'#ffdb4be8')
      rect(x-14,y,29,2,'#fffac9')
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
    for(let x=0;x<480;x++){
      const y=59+Math.sin(x/47)*25+Math.cos(x/23)*14
      const brightness=.45+.16*Math.sin(x/8)+rand()*.16
      const curtain=g.createLinearGradient(0,y-70,0,y+11)
      curtain.addColorStop(0,'#864dff00')
      curtain.addColorStop(.7,'#25ffd670')
      curtain.addColorStop(.85,'#81ffcc')
      curtain.addColorStop(1,'#45ffff00')
      g.globalAlpha=brightness
      rect(x,y-70,1,81,curtain)
      rect(x,y-2,1,2,'#a4ffdf68')
    }
    g.globalAlpha=1
    stars(370)
    glow(387,70,64,'#b7eeff9f')
    disk(387,70,21,'#ffffe4')
    disk(380,66,5,'#c7e9f4')
    disk(390,60,2,'#c7e9f4')
    disk(397,78,4,'#e1f4ef')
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
    for(let i=0;i<11;i++){
      const x=rand()*480,y=rand()*145
      glow(x,y,11,'#899affaa')
      rect(x-3,y,7,1,'#e6f4ff');rect(x,y-4,1,9,'#fff')
    }
    for(const [x,y] of [[45,62],[326,111],[425,35]]){
      for(let j=0;j<35;j++)rect(x+j,y-j*.32,1,1,'#8bd8ff'+(240-j*6).toString(16))
      rect(x,y,2,2,'#fff')
    }
    planet(382,77,32,['#ffe3a2','#ff995e','#f56473','#a63270','#842d70'])
    disk(414,37,6,'#ffe2a6')
    for(let i=0;i<2;i++){
      for(let j=0;j<400;j++){
        const t=Math.PI*(i+j/400),x=87+98*Math.cos(t),y=144+20*Math.sin(t)-(x-87)*.37
        rect(x,y,2,4,'#a6efff');rect(x,y+6,1,2,'#7e64da')
      }
      if(!i)planet(87,144,61,['#a0faff','#69bbfa','#5579df','#3c3589','#2e2676'])
    }
    for(let i=0;i<24;i++){
      const x=rand()*480,y=219+rand()*66,r=Math.floor(2+rand()*19)
      disk(x,y,r,'#8571ae');disk(x+1,y+1,r-1,'#3b3060')
      if(r>5){
        disk(x+2,y+3,r-4,'#231d49')
        disk(x-r*.4,y-r*.29,Math.floor(r*.24),'#171636')
        disk(x+r*.26,y-r*.52,Math.floor(r*.14),'#292044')
      }
    }
  }else if(id===4){
    gradient(['#100938','#69189b','#fd4081','#ffb749'])
    stars(220)
    glow(240,97,145,'#ff9348f9')
    for(let i=-54;i<=54;i++){
      if(i>0&&i%9<3)continue
      const r=Math.floor(Math.sqrt(54**2-i**2))
      rect(240-r,97+i,r*2,1,i<0?'#ffe561':'#ff9751')
    }
    ridge(174,'#852177',24);ridge(186,'#25103f',36)
    for(let x=0;x<480;x+=6){
      const h=7+rand()*(13+44*Math.abs(x-240)/240)
      rect(x,173-h,6,h,'#201449')
      rect(x,173-h,1,h,x<240?'#dc47c6':'#458bef')
      for(let y=175-h;y<172;y+=4)if(rand()>.36)rect(x+2,y,2,1,'#ffb2ee')
    }
    gradient(['#43185c','#090b2a'],173,97)
    glow(240,173,110,'#ff6593a8')
    rect(0,173,480,2,'#ffbcfc')
    for(let i=-16;i<=16;i++)line(240+i*15,173,240+i*90,270,'#25bef1')
    for(let i=0;i<=10;i++)rect(0,173+i*i,480,1,'#cb56ff')
    for(const side of [0,1])for(let i=0;i<6;i++){
      const x=side?472-i*24:i*24,y=29+i*19
      rect(x,y,8,186-y,dark);rect(x+3,y,2,186-y,'#ff5ad8')
      rect(x-2,y,12,4,'#57eeff')
      glow(x+4,y,19,'#45eaffbe')
      rect(x,y,8,2,'#ddffff')
      rect(x,185,8,2,'#ff80ff')
      for(let j=0;j<12;j++)rect(x+2,189+j*j*.5,4,2,'#ff62ee55')
    }
  }else if(id===5){
    gradient(['#0b1236','#453082','#ea6097','#794383'])
    stars(175)
    glow(82,73,94,'#ffe8b698')
    disk(82,73,43,'#ffe1aa');disk(83,73,39,'#fff0b8')
    for(let i=0;i<45;i++)disk(rand()*480,50+rand()*80,Math.floor(1+rand()*5),'#d595d933',6)
    ridge(227,'#5b3168',61)
    rect(331,147,118,73,'#291d4d')
    for(let i=0;i<12;i++)rect(331+10*i,141,5,7,'#291d4d')
    for(const [x,y] of [[390,62],[351,92],[428,108],[51,140],[114,154]]){
      rect(x-18,y,36,202,'#231640')
      rect(x-18,y,7,202,'#3b2056')
      for(let j=0;j<45;j++)rect(x-j*.49,y-45+j,j*.98+1,1,dark)
      line(x,y-53,x,y-40,'#ffaf55');rect(x,y-53,15,5,'#d63763')
      rect(x-20,y,40,4,'#0e1336');rect(x-20,y,40,1,'#b76799')
      for(let j=0;j<7;j++)rect(x-18+j*2,y-2-j*4,2,3,'#893e74')
      for(let j=y+10;j<200;j+=27){
        rect(x-18,j+16,36,2,'#121438')
        for(let k=-1;k<=1;k++){
          const a=x+k*10
          rect(a-3,j,7,12,'#150d31')
          rect(a-2,j+1,5,9,'#ff852c')
          rect(a-1,j,3,7,'#ffed86')
          glow(a,j+4,10,'#ffa02e7a')
          rect(a-2,j+5,5,1,'#421539')
        }
      }
    }
    ridge(251,'#24133f',52);ridge(280,dark,47)
    for(let i=0;i<18;i++){
      const x=rand()*480,y=21+rand()*125
      line(x-6,y-3,x,y+1,dark,2);line(x,y+1,x+6,y-3,dark,2)
    }
  }else if(id===6){
    gradient(['#181d59','#c44091','#ffbd6f','#f48d4c'])
    glow(389,138,113,'#ff914de0')
    disk(389,138,39,'#fff392')
    for(let i=0;i<54;i++){
      const x=rand()*480,y=rand()*90,r=Math.floor(5+rand()*13)
      disk(x,y,r,'#e7658f',2.4)
      disk(x,y-2,r,'#633375',2.4)
      disk(x,y-5,r-1,'#362969',2.4)
    }
    glow(91,105,73,'#ffa1f391')
    line(118,62,81,114,'#ffefcc',3);line(81,114,99,110,'#ffefcc',3);line(99,110,67,157,'#ffefcc',2)
    ridge(189,'#5a3570',33)
    gradient(['#2383ad','#114476','#14193d'],175,96)
    glow(389,181,64,'#ffb35ea0')
    for(let j=0;j<90;j++){
      const w=10+j*.68
      rect(389+(rand()-.9)*w,175+j,rand()*w*1.5,1,'#ff986450')
      rect(389+(rand()-.7)*w,175+j,rand()*w*.9,1,'#ffe2a1')
    }
    for(let i=0;i<370;i++){
      const x=rand()*480,y=175+rand()*90
      rect(x,y,4+rand()*20,1,Math.abs(x-380)<rand()*60?'#ffcd70':'#45ccdb')
    }
    for(const [x,y,dir] of [[71,89,-1],[422,115,1],[23,143,-1]]){
      for(let j=0;j<170;j++)rect(x+dir*j*j/525,y+j,6+j/30,1,dark)
      for(let j=0;j<9;j++){
        const dx=(j%2?1:-1)*(.5+rand()*.65),dy=rand()*1.5
        for(let k=0;k<60;k++){
          const a=x+k*dx,b=y+k*(k*.024-dy)
          rect(a,b,2,3+Math.sin(k/19)*(k%6?11:5),dark)
          if(j%3===0)rect(a,b,2,1,'#ff6a7259')
        }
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
      glow(x+33,y+10,45,col+'8a')
      rect(x,y,66,2,col);rect(x,y+2,2,89,'#65629a')
      rect(x+2,y+3,62,2,'#ffffffaa')
      for(let k=0;k<5;k++){
        rect(x+9+k*10,y+6,7,9,dark)
        rect(x+10+k*10,y+7,5,5,k===i%5?'#ffffff':col)
      }
      rect(x+7,y+24,52,61,'#364489');rect(x+10,y+27,46,55,'#0e1544')
      for(let j=0;j<7;j++)for(let k=0;k<6;k++)if(rand()>.36)rect(x+12+k*7,y+72-j*6,6,5,j%2?col:'#54ffd5')
      for(let j=0;j<55;j+=2)rect(x+10,y+27+j,46,1,'#110e2d54')
      for(let j=0;j<28;j++)rect(x+10,y+27+j,28-j,1,'#ffffff21')
      rect(x-2,y+90,70,17,col);rect(x,y+107,66,132-y,dark)
      rect(x+11,y+83,3,15,'#abbad1');disk(x+12,y+84,4,'#ff3056')
      for(let j=0;j<3;j++)disk(x+35+j*9,y+97,3,dark)
      rect(x-2,y+90,70,2,'#ffffff99');rect(x-2,y+102,70,5,'#17113878')
      rect(x+10,y+81,3,2,'#fff')
      rect(x+1,y+107,2,130-y,'#49477b')
      rect(x+4,231,58,2,col);glow(x+32,232,36,col+'39')
      for(let k=0;k<4;k++)rect(x+15,210+k*4,36,2,'#242554')
      rect(x+22,y+114,22,23,'#552a6e');rect(x+26,y+117,4,8,col)
    }
  }
  return c
}

const cards=[]
let selected=-1
export function showArena(id){
  if(selected===id)return
  selected=id
  const canvas=document.getElementById('sky')
  // Keep the most recognisable landmark in frame on portrait displays.
  canvas.style.objectPosition=[18,18,79,79,50,80,81,50][id]+'% 50%'
  canvas.getContext('2d').drawImage(cards[id].firstElementChild,0,0)
  canvas.dataset.arena=arenas[id]
  cards.forEach((card,i)=>card.setAttribute('aria-pressed',i===id))
}
export function arenaPicker(select){
  const box=document.getElementById('scenes')
  arenas.forEach((name,i)=>{
    const card=document.createElement('button'),title=document.createElement('span')
    title.textContent=name
    title.translate=false
    card.type='button'
    card.disabled=true
    card.setAttribute('aria-label',name)
    card.append(landscape(i),title)
    card.onclick=()=>select(i)
    cards.push(card)
    box.append(card)
  })
}
