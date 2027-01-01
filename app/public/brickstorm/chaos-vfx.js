import {WARNING_MS,DUEL_RESULT_MS,eventDuration} from './chaos-options.js'
import {shapes} from './pieces.js'
import {W,H,TAU,ice,mint,gold,fire,violet,rose,hash,clamp,line,shape,ring,glow,star,sides,fringe,shards} from './vfx-art.js'

// The event ribbon, warning lights and board share a palette and silhouette.
const styles={
  Goldrausch:[gold,'#924111',goldRush],
  Kernschmelze:[ice,'#135997',meltdown],
  Schwerelosigkeit:['#b8bdff','#5037a0',weightless],
  Adrenalin:['#ff7789','#a21946',adrenaline],
  Erdbeben:['#ffab64','#973324',quake],
  Formenwahnsinn:['#ef9bff','#9739bf',frenzy],
  Stromausfall:['#ffa24c','#4f428a',blackout],
  Blitzduell:['#85ffed','#08778b',duel]
}
function duration(e){
  return e.warning?WARNING_MS:e.result?DUEL_RESULT_MS:eventDuration(e.name)
}
function bolt(g,x,y,r,color){
  shape(g,color,x+r*.16,y-r,x-r*.68,y+r*.13,x-r*.11,y+r*.13,x-r*.32,y+r,x+r*.73,y-r*.22,x+r*.14,y-r*.22)
}
function gem(g,x,y,r){
  shape(g,'#f59618',x-r,y-r*.21,x-r*.58,y-r*.72,x+r*.58,y-r*.72,x+r,y-r*.21,x,y+r*.87)
  shape(g,'#ffec80',x-r,y-r*.21,x-r*.58,y-r*.72,x+r*.58,y-r*.72,x+r,y-r*.21)
  shape(g,'#fffada',x-r,y-r*.21,x-r*.58,y-r*.72,x-r*.3,y-r*.21)
  shape(g,'#ffc51f',x-r*.3,y-r*.21,x,y-r*.72,x+r*.4,y-r*.21)
  shape(g,'#ffdc46',x-r*.3,y-r*.21,x+r*.4,y-r*.21,x,y+r*.87)
  shape(g,'#b75c19',x+r,y-r*.21,x+r*.4,y-r*.21,x,y+r*.87)
  line(g,'#ffffcd',1,x-r,y-r*.21,x+r,y-r*.21)
}
function polyomino(g,id,x,y,size,angle,color){
  const {w,h,cells}=shapes[id][0]
  g.save();g.translate(x,y);g.rotate(angle)
  for(const [i,j] of cells){
    const u=(i-w/2)*size,v=(j-h/2)*size
    g.fillStyle=color;g.fillRect(u,v,size-1,size-1)
    g.fillStyle='#14085559';g.fillRect(u+1,v+2,size-3,size-3)
    line(g,'#ffffffcd',1,u+1,v+size*.54,u+1,v+1,u+size*.67,v+1)
  }
  g.restore()
}
function orbit(g,x,y,r,t,color){
  g.save();g.translate(x,y);g.rotate(t)
  for(let i=0;i<3;i++){
    g.rotate(TAU/3)
    g.beginPath();g.ellipse(0,0,r,r*.41,0,0,TAU)
    g.strokeStyle=color;g.lineWidth=1.6;g.stroke()
    star(g,r,0,3,'#ffffff')
  }
  glow(g,0,0,r*.66,ice);star(g,0,0,r*.42,'#ffffff')
  g.restore()
}
function emblem(g,name,color){
  if(name==='Goldrausch')gem(g,0,0,19)
  if(name==='Kernschmelze')orbit(g,0,0,19,.3,color)
  if(name==='Schwerelosigkeit'){
    ring(g,0,0,12,color,4)
    g.rotate(-.43)
    g.beginPath();g.ellipse(0,0,22,6,0,0,TAU)
    g.strokeStyle='#edebff';g.lineWidth=2;g.stroke()
    star(g,14,-10,5,'#fff')
  }
  if(name==='Adrenalin')line(g,color,4,-21,0,-12,0,-5,-16,3,15,10,-6,14,0,21,0)
  if(name==='Erdbeben'){
    shape(g,color,-19,-15,2,-15,-9,1,-1,2,-11,15,-19,15)
    shape(g,color,9,-15,19,-15,19,15,-3,15,8,-2,0,-3)
  }
  if(name==='Formenwahnsinn')polyomino(g,9,0,0,12,.2,color)
  if(name==='Stromausfall'){
    ring(g,0,0,17,color,4,-1.05,Math.PI+1.05)
    line(g,'#fff1c4',5,0,-19,0,0)
  }
  if(name==='Blitzduell')bolt(g,0,0,21,color)
}
export function eventDisplay(bar,icon,e){
  if(bar.dataset.event!==(e?.name||'')){
    bar.dataset.event=e?.name||''
    icon.hidden=!e
    if(e){
      const [color,tint]=styles[e.name]
      bar.style.setProperty('--event-color',color)
      bar.style.setProperty('--event-tint',tint)
      const g=icon.getContext('2d')
      g.clearRect(0,0,56,56)
      g.save();g.translate(28,28);g.lineCap=g.lineJoin='round'
      glow(g,0,0,26,tint);emblem(g,e.name,color);g.restore()
    }
  }
  if(e)bar.style.setProperty('--event-left',clamp(e.ms/duration(e)))
}

function warning(g,color,t,ms){
  const lit=Math.ceil(ms/1000)
  sides(g,()=>{
    for(const dir of [1,-1]){
      const y=dir===1?4:H-4
      for(let i=0;i<5;i++){
        const x=5+i*13
        line(g,i<lit?color:color+'36',4,x,y,x+7,y)
      }
      const h=14+7*Math.cos(t*TAU)
      line(g,color,3,4,y,4,y+dir*h)
      glow(g,5,y,32,color)
    }
  })
}
function goldRush(g,t){
  sides(g,()=>{
    fringe(g,gold,38)
    for(let i=0;i<9;i++){
      const y=((i*.37+t*(.12+hash(i)*.07))%1)*(H+86)-43
      const x=9+hash(i+1)*25,r=5+hash(i+7)*9
      glow(g,x,y,r*2.7,gold)
      gem(g,x,y,r)
      star(g,x-r*.4,y-r*.54,(.6+.4*Math.sin(i+6*t))*9,'#fffde6')
      line(g,'#ffef9f70',1,x,y-r,x,y-r*3)
    }
  })
  for(let i=0;i<15;i++){
    const x=hash(i)*W,y=H-((hash(i+2)+t*.55)%1)*45
    star(g,x,y,2+hash(i)*4,'#ffe365')
  }
}
function meltdown(g,t){
  sides(g,()=>{
    fringe(g,ice,39)
    for(let i=0;i<3;i++){
      const y=112+i*240
      const phase=t*3+i*1.1
      glow(g,21,y,44+10*Math.sin(phase),'#1c95ff')
      ring(g,21,y,24,'#47dbff',2,phase,phase+3.4)
      orbit(g,21,y,19,phase*.46,'#abffff')
      for(let k=0;k<8;k++){
        const d=(t*90+k*29)%232
        const x=12+8*Math.sin(.046*d+phase)
        star(g,x,y-d,2+2*Math.cos(d*.1),'#afffff')
      }
    }
    for(let i=0;i<14;i++){
      const y=i*54
      line(g,'#64f8ff81',3,2,y,2,y+22)
      line(g,'#ffffff97',1,5,y+22,5,y+32)
    }
  })
}
function weightless(g,t){
  sides(g,()=>{
    fringe(g,'#9b69f5',44)
    for(let i=0;i<18;i++){
      const u=(hash(i)+t*(.035+.06*hash(i+4)))%1
      const y=H+30-u*(H+60),x=11+hash(i+1)*19+Math.sin(t*1.4+i)*7
      const r=3+hash(i+5)**2*15
      if(i%3===0){star(g,x,y,5,'#dcc7ff');continue}
      const sheen=g.createLinearGradient(x-r,y-r,x+r,y+r)
      sheen.addColorStop(0,'#ffffff');sheen.addColorStop(.4,'#ccbaff28');sheen.addColorStop(1,'#6cfaff')
      ring(g,x,y,r,sheen,1.8)
      ring(g,x,y,r*.68,'#ffffffaa',1.8,3.54,4.38)
    }
    const y=H*.37+Math.sin(t*1.6)*26
    glow(g,20,y,46,violet)
    g.save();g.translate(20,y);g.rotate(-.48)
    ring(g,0,0,13,'#c7c2ff',2.4)
    g.beginPath();g.ellipse(0,0,25,6,0,0,TAU)
    g.strokeStyle=ice;g.lineWidth=1.4;g.stroke()
    star(g,20,-7,5,'#fff')
    g.restore()
  })
}
function adrenaline(g,t){
  sides(g,()=>{
    fringe(g,'#ff2856',36)
    const phase=t*1.7%1
    for(let i=-1;i<5;i++){
      const y=i*158+phase*158
      const trace=[9,y,9,y+33,17,y+40,5,y+50,36,y+61,4,y+73,16,y+84,9,y+91,9,y+158]
      line(g,'#ff163c80',7,...trace)
      line(g,'#ffb4a1',2,...trace)
      glow(g,36,y+61,27,rose)
      star(g,36,y+61,6,'#fff')
      line(g,'#ff6288ae',2,24,y+92,24,y+122)
    }
  })
}
function quake(g,t){
  const reach=clamp(t*3)
  sides(g,()=>{
    fringe(g,fire,42)
    for(let i=0;i<5;i++){
      const origin=i*156+27
      let x=0,y=origin
      for(let j=0;j<7*reach;j++){
        const nx=x+5+hash(i+j)*7,ny=y+hash(14*i+j)*34-17
        line(g,'#301323',8,x,y,nx,ny)
        line(g,fire,4,x,y,nx,ny)
        line(g,'#ffe6ab',1.3,x,y,nx,ny)
        if(j===3)line(g,'#ffc056',2,x,y,x+12,y+29,x+20,y+34)
        x=nx;y=ny
      }
      glow(g,7,origin,48,fire)
      shards(g,0,origin,clamp(t/1.5),'#ffb363',12,73)
    }
  })
  for(let i=0;i<22;i++){
    const x=hash(i)*W,h=10+hash(i+8)*28
    const y=H-h*Math.sin(Math.PI*reach)
    shape(g,'#973531',x-24,H,x-9,y-h*.5,x+6,y,x+13,H)
    line(g,'#ffb362',2,x-21,H,x-9,y-h*.5,x+6,y)
  }
}
function frenzy(g,t){
  const colors=[rose,mint,ice,gold]
  sides(g,()=>{
    fringe(g,'#cd54ff',31)
    for(let i=0;i<8;i++){
      const y=(i/8+t*.079)%1*(H+90)-45
      const x=22+5*Math.sin(t*3+i)
      const color=colors[i%4]
      glow(g,x,y,32,color)
      polyomino(g,8+i%4,x,y,9,Math.PI*.5*(Math.floor(t+i)+clamp((t%1-.63)*2.71)),color)
      star(g,x+11,y-20,5,'#fff6ff')
    }
  })
}
function arc(g,x,y,length,t,color){
  const points=[x,y]
  for(let i=1;i<12;i++){
    points.push(x+11*Math.sin(t*8+i*12.7)+7*Math.cos(i*13.9-t*6),y+length*i/12)
  }
  points.push(x,y+length)
  line(g,color+'46',8,...points)
  line(g,color,3,...points)
  line(g,'#ffffff',1.2,...points)
}
function blackout(g,t){
  sides(g,()=>{
    fringe(g,'#14102d',44)
    for(let i=0;i<6;i++){
      const y=i*128+7
      line(g,'#795a9e',3,6,y,6,y+25,20,y+39,20,y+79,7,y+92)
      for(let j=0;j<3;j++){
        const x=6+j*8
        line(g,'#ffb664',3,x,y+100,x+5,y+93)
      }
      if((i+Math.floor(t*.86))%3===0){
        glow(g,19,y+54,31,violet)
        arc(g,19,y+22,69,t,ice)
      }
    }
    const y=H/2
    glow(g,24,y,40,'#ff7728')
    ring(g,24,y,20,'#ffad52',3,-1.05,Math.PI+1.05)
    line(g,'#ffeaa1',5,24,y-21,24,y-3)
  })
}
function duel(g,t,won){
  const color=won?gold:mint
  sides(g,()=>{
    fringe(g,color,34)
    for(let i=0;i<3;i++){
      const y=((i/3+t*.29)%1)*(H+205)-175
      arc(g,16,y,154,t+i,color)
      glow(g,18,y+154,35,color)
      bolt(g,21,y+154,14,'#fff7af')
    }
    if(won)shards(g,3,121,(t*.65)%1,gold,26,152)
  })
}
// Four diamonds are local to the board, unlike the global lightning effect.
function duelMeter(g,lines,won){
  for(let i=0;i<4;i++){
    const x=144+i*24
    shape(g,'#08132f',x,1,x+12,13,x,25,x-12,13)
    shape(g,won?gold:i<lines?mint:'#3e547e',x,4,x+9,13,x,22,x-9,13)
    if(i<lines)star(g,x,13,7,'#fff')
    else shape(g,'#0e1933',x,7,x+6,13,x,19,x-6,13)
  }
}

// All boards in one snapshot use the same event timer. Rasterise the shared
// layer once and composite it under the falling piece, even in spectator mode.
let sheet,stamp
export function drawChaos(g,p,motion,full=true){
  const e=p.chaos
  const style=styles[e.name]
  if(!style)return
  const key=[e.name,e.warning,!!e.result,motion?e.ms:0].join('/')
  if(!sheet){
    const c=document.createElement('canvas')
    c.width=W;c.height=H
    sheet=c.getContext('2d')
    c.addEventListener('contextrestored',()=>{stamp=null})
  }
  if(key!==stamp){
    stamp=key
    sheet.clearRect(0,0,W,H)
    sheet.save()
    sheet.lineJoin=sheet.lineCap='round'
    const t=motion?Math.max(0,duration(e)-e.ms)/1000:.7
    if(e.warning)warning(sheet,style[0],t,motion?e.ms:WARNING_MS)
    else{
      sheet.globalAlpha=motion?clamp(Math.min((t+.08)*5,e.ms/330)):1
      style[2](sheet,t,!!e.result)
    }
    sheet.restore()
  }
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  // Leave the stronger local power-up cues legible during overlapping events.
  if(p.reflect||p.anchor||Object.keys(p.effects).some(k=>k!=='Schutz'))g.globalAlpha=.68
  if(!full)g.globalAlpha*=.58
  const won=e.result&&p.duelLines>=4&&!p.quit
  if(!e.result||won)g.drawImage(sheet.canvas,0,0)
  g.globalAlpha=1
  if(e.name==='Blitzduell'&&!e.warning)duelMeter(g,p.duelLines||0,won)
  g.restore()
}
