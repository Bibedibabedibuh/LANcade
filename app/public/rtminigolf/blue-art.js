import {pose,cycle} from './blue-motion.js'
import {W,H} from './courses.js'

function rect(g,w,h,fill,border,r=7){
  g.beginPath();g.roundRect(-w/2,-h/2,w,h,r);g.fillStyle=fill;g.fill()
  if(border){g.strokeStyle=border;g.lineWidth=4;g.stroke()}
}
function round(g,r,fill,border){
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=fill;g.fill()
  if(border){g.strokeStyle=border;g.lineWidth=4;g.stroke()}
}
function line(g,points,color,w=3){
  g.beginPath();g.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
  g.strokeStyle=color;g.lineWidth=w;g.stroke()
}
function label(g,value,color,size=30){
  g.font='900 '+size+'px Segoe UI, sans-serif';g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=color;g.fillText(value,0,0)
}
function shade(g,h,...colors){
  const f=g.createLinearGradient(0,-h/2,0,h/2)
  colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v))
  return f
}
const dark='#342634',gold='#ffd276',cyan='#7cfff1'
function arrows(g,offset,color,step=34){
  for(let i=-1;i<2;i++){
    const x=i*step+offset
    line(g,[x-9,-22,x+8,0,x-9,22],'#12142ab0',12)
    line(g,[x-9,-22,x+8,0,x-9,22],color,7)
  }
}
function hazard(g,o){
  const {w,h,k}=o
  g.save();g.translate(o.x,o.y);g.rotate(o.a||0)
  if(k==='s'||k==='z'||k==='i'||k==='w'||k==='f'){
    const [main,rim]=({s:['#e8ad55','#ac6a28'],z:['#65723f','#3b4927'],i:['#97e4fe','#4691c2'],w:['#1079ad','#0b466d'],f:['#8e4333','#622a29']})[k]
    rect(g,w,h,shade(g,h,rim,main,main,rim),rim,12)
    g.clip()
    if(k==='s'){
      for(let j=1;j<w*h/58;j++){
        g.fillStyle=j%3?'#ffe9ae':'#915126'
        g.fillRect((j*91.271)%w-w/2,(j*j*17.82)%h-h/2,2.4,2.4)
      }
    }else if(k==='w'){
      for(let i=-h/2;i<h/2;i+=25)for(let j=-w/2;j<w/2;j+=63)
        line(g,[j,i,j+15,i+6,j+31,i-1,j+46,i+6,j+63,i],'#9de9ed99',3)
    }else if(k==='f'){
      g.scale(w/100,h/100);round(g,40,shade(g,80,'#3f1924','#aa6350','#ffc080'));round(g,27,'#30132899')
    }else for(let i=-w-h;i<w+h;i+=k==='z'?12:62)
      line(g,[i,-h,i-h,h],k==='z'?'#dce19a99':'#eaffff99',k==='z'?4:12)
  }
  if(k==='o'||k==='k'||k==='a'){
    const r=o.r
    g.shadowColor='#220c2777';g.shadowBlur=12;g.shadowOffsetY=8
    round(g,r,shade(g,2*r,'#fff0ae','#714625','#b07846'),dark)
    g.shadowColor='transparent'
    round(g,r-9,k==='a'?'#09091c':k==='k'?'#bf4215':'#303e4d',k==='a'?'#ff6439':gold)
    if(k==='a'){
      line(g,[-10,-10,10,10],'#ff844d',5);line(g,[-10,10,10,-10],'#ff844d',5)
    }else{
      round(g,r*.59,k==='k'?shade(g,r,'#fffed4','#ff981d','#ab1d12'):shade(g,r,'#acc2cc','#506574','#293952'),dark)
      for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.fillStyle=gold;g.fillRect(-3,r*.75,6,6)}
    }
  }
  if(k==='t'){
    round(g,o.r,'#372854',dark);round(g,o.r-6,'#17182d',o.input?gold:cyan)
    g.setLineDash([12,8]);round(g,o.r-15,'#0e122a',o.input?gold:cyan);g.setLineDash([])
    label(g,o.label+(o.input?' ↓':' ↑'),o.input?gold:cyan,27)
  }
  if(k==='u'||k==='d'||k==='v'){
    const up=k==='u'
    rect(g,o.w,o.h,shade(g,o.h,'#37446055','#fffdf044','#37446055'))
    arrows(g,0,k==='v'?'#bcff51':up?'#ffbd50':'#76eeff',k==='v'?29:37)
    for(const dir of [-1,1]){
      g.save();g.translate(0,dir*(o.h/2-14))
      g.rotate(up?Math.PI:0)
      for(let i=0;i<4;i++){g.fillStyle='#182038ad';g.fillRect(i*15-27,-2-i*2,10,4+i*4)}
      g.restore()
    }
  }
  if(k==='h'){
    rect(g,62,38,'#142d46cd',gold,9);label(g,o.label,'#fff5cd',23)
  }
  if(k==='g'||k==='y'||k==='c'){
    rect(g,w,h,shade(g,h,'#101d2e','#394465','#0b1629'),dark)
    for(let i=-w/2+7;i<w/2;i+=21)line(g,[i,7-h/2,i,h/2-7],'#9ab2c044',5)
  }
  g.restore()
}
const animated='mrlpTegycq'
export function courtBase(g,c,image,outline,curb,block,ramp){
  g.save()
  const mirror=c.plan%2===0,zoom=1+(c.plan%5)*.045
  g.translate(W/2,H/2);g.scale(mirror?-zoom:zoom,zoom)
  g.drawImage(image,-W/2,-H/2,W,H)
  g.restore()
  g.fillStyle=['#2212254a','#14153944','#0b082647'][c.theme];g.fillRect(0,0,W,H)
  const land=new Path2D()
  for(const loop of c.edges.slice(0,c.land))land.addPath(outline(loop))
  g.lineJoin=g.lineCap='round'
  g.save()
  g.shadowColor='#110716b8';g.shadowOffsetY=21;g.shadowBlur=22
  g.strokeStyle=dark;g.lineWidth=24;g.stroke(land)
  g.restore()
  g.save();g.clip(land,'evenodd')
  const palette=[['#ffdaa0','#ffc982','#f7b976'],['#ffdda0','#f3c683','#e0b172'],['#c4efdf','#94d5ce','#8bb7cf']][c.theme]
  g.translate(W/2,H/2);g.fillStyle=shade(g,H,...palette);g.fillRect(-W/2,-H/2,W,H);g.translate(-W/2,-H/2)
  let seed=c.plan
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const [tw,th]=[[122,74],[57,46],[102,87]][c.theme]
  for(let j=0;j*th<H;j++)for(let x=(j%2?-tw/2:0);x<W;x+=tw){
    g.save();g.translate(x+tw/2,j*th+th/2)
    g.globalAlpha=.04+rand()*.05
    rect(g,tw-2,th-2,rand()>.5?'#fff':'#975c25',c.theme===2?'#236489':'#b06022',c.theme===1?10:4)
    g.restore()
  }
  for(let i=0;i<90000;i++){
    g.fillStyle=i%2?'#fff8dd26':'#693b3014'
    g.fillRect(rand()*W,rand()*H,1+rand()*2,1.3)
  }
  for(const o of c.parts)if('iszfudvgyc'.includes(o.k))hazard(g,o)
  g.restore()
  curb(g,land,c.theme)
  for(const o of c.parts){
    if(o.k==='b')block(g,o.loop,c.theme)
    if('okatwh'.includes(o.k))hazard(g,o)
    if(o.k==='j')ramp(g,o)
    if(o.k==='l'){
      g.setLineDash([15,10]);line(g,[o.x,o.y,o.u,o.v],gold,5);g.setLineDash([])
      for(const [x,y] of [[o.x,o.y],[o.u,o.v]]){g.save();g.translate(x,y);rect(g,o.w,o.h,'#3c32298a',gold);g.restore()}
    }
  }
  if(c.plan===34){
    const o=c.parts.find(q=>q.k==='w')
    g.save();g.translate(o.x,o.y);g.rotate(o.a)
    rect(g,19,o.h,'#1d334f88','#ffba41');g.restore()
  }
}
function deck(g,w,h){
  rect(g,w,h,shade(g,h,'#63311b','#db9143','#7c4922'),dark)
  for(let x=14-w/2;x<w/2;x+=24)line(g,[x,4-h/2,x,h/2-4],'#5d351d',3)
  for(const s of [-1,1])line(g,[5-w/2,s*(h/2-8),w/2-5,s*(h/2-8)],gold,6)
}
export function movingParts(g,c,t,focus){
  for(const o of c.parts){
    const k=o.k
    if(!animated.includes(k))continue
    const b=pose(o,t)
    g.save();g.translate(b.x,b.y);g.rotate(k==='p'?0:b.a||0)
    if(k==='l'||k==='q')deck(g,o.w,o.h)
    if(k==='l')label(g,c.plan===39?'⇄':'↕','#fff3b1',35)
    if(k==='m'||k==='T'){
      const open=k==='T'&&(o.period?cycle(o,t)>=.5:focus?.lit)
      if(!open){
        rect(g,o.w,o.h,shade(g,o.h,'#f4af4c','#a33715','#fc8036'),dark)
        g.clip()
        for(let i=-o.h-o.w;i<o.h+o.w;i+=42)line(g,[i,-o.h,i+o.h,o.h],'#37212daa',17)
      }
      if(k==='T')for(const s of [-1,1]){
        g.save();g.translate(0,s*(o.h/2-15));round(g,11,open?cyan:'#ff4f28',dark);g.restore()
      }
    }
    if(k==='e'){round(g,o.r,focus?.lit?'#007867':'#c66d18',dark);round(g,o.r-9,dark,focus?.lit?cyan:gold);label(g,focus?.lit?'✓':o.label,gold,36)}
    if(k==='g')arrows(g,(t%40)/2-10,cyan,Math.min(51,o.w/5))
    if(k==='y'){
      const flipped=focus?.tipped
      g.fillStyle='#ffcb6755';g.fillRect(flipped?0:-o.w/2,-o.h/2,o.w/2,o.h)
      line(g,[0,-o.h/2,0,o.h/2],gold,9);arrows(g,0,flipped?cyan:gold,90)
    }
    if(k==='c'){
      if(cycle(o,t)<.5)deck(g,o.w,o.h)
      else{rect(g,o.w,o.h,'#150d29','#db532c');g.rotate(Math.PI/2);arrows(g,0,'#ff815a')}
    }
    if(k==='p'){
      const x=o.x-b.x,y=o.y-b.y
      line(g,[0,0,x,y],dark,18);line(g,[0,0,x,y],gold,7)
      round(g,48,shade(g,96,'#a8b8b8','#394e61','#111928'),dark);round(g,30,'#263543',gold)
      g.translate(x,y);round(g,20,dark,gold)
    }
    if(k==='r'){
      for(let i=0;i<o.count;i++){
        g.rotate(tau/o.count)
        line(g,[0,0,o.r-14,0],dark,32);line(g,[0,0,o.r-14,0],'#704295',24)
        line(g,[0,0,o.r-14,0],cyan,6)
      }
      round(g,28,'#462766',gold);round(g,11,cyan)
    }
    g.restore()
  }
}
const tau=2*Math.PI
