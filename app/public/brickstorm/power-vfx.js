import {RISE_MS} from './pieces.js'
import {W,H,S,TAU,ice,mint,gold,fire,violet,rose,hash,clamp,line,shape,ring,glow,star,sides,fringe,shards,chevron} from './vfx-art.js'

function shield(g,t,hit){
  sides(g,()=>{
    fringe(g,ice,hit?85:37)
    for(let i=0;i<23;i++){
      const y=i*34,x=i%2?0:16
      const bright=Math.cos(i*.72-t*4)>.65
      const hex=[x-18,y,x-9,y-16,x+9,y-16,x+18,y,x+9,y+16,x-9,y+16,x-18,y]
      shape(g,bright?'#aaffff32':'#79e5ff0f',...hex)
      line(g,bright?'#d7ffffba':'#7bfaff54',1.3,...hex)
    }
    const y=H*((t*.36+.2)%1)
    glow(g,4,y,65,ice);star(g,8,y,10,'#ffffff')
  })
  if(hit){
    const y=H*.49
    glow(g,0,y,130,ice)
    ring(g,0,y,25+t*215,ice,5)
    ring(g,0,y,21+t*215,'#ffffff',1)
    shards(g,0,y,t,ice,30,190)
  }
}
function boomerang(g,t,returned){
  sides(g,()=>{
    for(let i=0;i<3;i++){
      const y=H*((.5+t*.32+i/3)%1)
      glow(g,9,y,36,gold)
      shape(g,gold,2,y-32,26,y-3,26,y+4,2,y+32,11,y)
      line(g,'#fffada',2,3,y-30,24,y-2,24,y+3,4,y+28)
      line(g,'#ffb53785',2,5,y+46,5,y+113)
    }
  })
  if(returned){
    const a=t*3.9-2.2
    for(let i=0;i<3;i++)ring(g,0,350,112+i*7,i===1?'#fffbd4':gold,i===1?4:2,a-1.6,a)
    const x=Math.cos(a)*120,y=350+Math.sin(a)*120
    glow(g,x,y,60,gold);star(g,x,y,22,'#fffadc')
  }
}
function anchor(g,t,rescue){
  const y=rescue?188*(1-t):42
  sides(g,()=>{
    const x=rescue?46:23
    if(!rescue){
      g.beginPath();g.arc(x,y,20,0,TAU);g.fillStyle='#06144077';g.fill()
      ring(g,x,y,20,ice,1.5)
      ring(g,x,y,22,'#ffffff',2,t,t+1.5)
    }
    glow(g,x,y,34,'#239bde')
    line(g,'#125194',7,x,y-10,x,y+14)
    ring(g,x,y-14,5,'#cfffff',3)
    line(g,'#cfffff',3,x,y-9,x,y+15)
    line(g,ice,3,x-8,y-5,x+8,y-5)
    line(g,'#e6ffff',3,x-14,y+3,x-11,y+10,x,y+16,x+11,y+10,x+14,y+3)
    for(const k of [-1,1])shape(g,ice,x+k*16,y,x+k*16,y+9,x+k*8,y+5)
  })
  if(rescue){
    for(let i=0;i<3;i++){
      const wave=y+i*9
      g.beginPath()
      for(let x=0;x<=W;x+=4)g.lineTo(x,wave+8*Math.sin(x*.056+t*12+i))
      g.strokeStyle=['#ffffff',ice,'#68afff'][i];g.lineWidth=4-i;g.stroke()
    }
    for(let i=0;i<32;i++){
      const x=hash(i)*W,h=hash(i+1)*72
      ring(g,x,y-h*(.6+t),2+hash(i+2)*4,'#c9ffffae',1.5)
    }
  }
}

function turbo(g,t){
  const color=fire
  sides(g,()=>{
    fringe(g,color)
    for(let i=0;i<10;i++){
      const y=((i*.37+t*1.04)%1)*850-60
      const x=3+hash(i)*25
      const streak=g.createLinearGradient(0,y-85,0,y)
      streak.addColorStop(0,color+'00');streak.addColorStop(1,color)
      line(g,streak,2,x,y-85,x,y)
      line(g,'#ffffffaa',1,x,y-14,x,y)
    }
    for(let i=0;i<3;i++){
      const y=((t*.6+i/3)%1)*810-45
      glow(g,16,y,34,color)
      for(let j=0;j<3;j++)chevron(g,16,y-j*13,12,j===0?'#fff6dc':color)
    }
  })
}
function gravity(g,t,h){
  sides(g,()=>{
    fringe(g,violet,30)
    for(let i=0;i<5;i++){
      const u=(t*.36+i/5)%1
      const x=17+u*5,y=(h+50)*u*u-25
      glow(g,x,y,24,violet)
      line(g,'#d4b8ff85',1.5,x,y-46*u,x,y-10)
      shape(g,'#f4e3ff',x,y-12,x+11,y-6,x,y,x-11,y-6)
      shape(g,'#9061fc',x-11,y-6,x,y,x,y+12,x-11,y+6)
      shape(g,'#d5a5ff',x+11,y-6,x,y,x,y+12,x+11,y+6)
    }
  })
  for(let i=0;i<4;i++){
    const u=(t*.63+i/4)%1
    g.beginPath()
    g.ellipse(180,h-12-(1-u)**2*73,171-94*u,9+12*(1-u),0,0,TAU)
    g.strokeStyle='rgba(194,157,255,'+.84*Math.sin(Math.PI*u)+')';g.lineWidth=2;g.stroke()
  }
}
function dial(g,x,y,r,t,color,backwards){
  g.save();g.translate(x,y)
  const a=t*(backwards?-TAU:1)
  glow(g,0,0,r*1.35,color)
  ring(g,0,0,r,color,2)
  ring(g,0,0,r-4,'#ffffffcc',2,a,a+1.9)
  for(let i=0;i<12;i++){
    g.rotate(TAU/12)
    line(g,'#efffff',i%3?1:2,0,-r*.68,0,-r*.84)
  }
  g.rotate(a)
  line(g,'#ffffff',2,0,-r*.62,0,0,r*.36,r*.2)
  if(backwards)for(let j=0;j<2;j++){
    chevron(g,r+1,0,9,color,-1)
    g.rotate(Math.PI)
  }
  g.restore()
}
function clockwork(g,t,rewind){
  const color=rewind?mint:'#72acff'
  sides(g,()=>{
    fringe(g,color,rewind?64:26)
    dial(g,rewind?51:23,rewind?H*.57:145,rewind?49:22,t,color,rewind)
    if(!rewind)for(let i=0;i<3;i++){
      const a=i*TAU/3-t*.35
      ring(g,23,145,28,'#a8e3ffb5',1.5,a,a+1.5)
      star(g,23+Math.cos(a)*28,145+Math.sin(a)*28,4,'#ffffff')
    }
    if(!rewind)for(let i=0;i<18;i++){
      const y=(i*41+t*15)%H
      line(g,'#bbeaff86',1,0,y,7+i%3*3,y)
    }
  })
  if(rewind){
    const y=H*(1-t)
    for(let i=0;i<6;i++)line(g,i?'#74ffe657':'#e0fffa',i?1:3,0,y+i*7,W,y+i*7)
    for(let i=0;i<15;i++)chevron(g,hash(i)*W,(hash(i+1)+1-t)%1*H,9,'#73ffe49c',-1)
  }
}
function mirror(g,t){
  sides(g,()=>{
    fringe(g,rose)
    for(let i=0;i<12;i++){
      const y=i*60
      shape(g,'#fdacff47',0,y,16,y+18,0,y+60)
      line(g,'#ffd7fa9a',1,0,y,16,y+18,0,y+60)
    }
    for(const y of [187,515]){
      const x=21+Math.sin(t*4)*6
      glow(g,x,y,46,rose)
      for(const d of [-1,1]){
        const v=y+d*8
        line(g,d===1?ice:'#fff5ff',3,x-d*13,v,x+d*13,v)
        line(g,'#fff4fc',3,x+d*6,v-6,x+d*13,v,x+d*6,v+6)
      }
    }
  })
}

function sweep(g,t){
  const x=W*(1-t)
  const sheen=g.createLinearGradient(x-12,0,x+95,0)
  sheen.addColorStop(0,mint+'00');sheen.addColorStop(.15,mint+'9e');sheen.addColorStop(1,mint+'00')
  g.fillStyle=sheen;g.fillRect(x-12,0,108,H)
  line(g,'#d8fff6',3,x,0,x,H)
  for(let i=0;i<32;i++){
    const y=hash(i)*H
    line(g,'#cbfff677',1,x,y,x+hash(i+3)*90,y)
    star(g,x+hash(i+2)*55,y,hash(i+1)*9+2,'#eefffc')
  }
}
function magnet(g,t,h){
  for(let i=0;i<5;i++){
    const d=42+i*33
    for(const dir of [-1,1]){
      g.beginPath();g.moveTo(180+dir*27,h)
      g.bezierCurveTo(180+dir*d,h-18,180+dir*d*1.35,h-d*2,180+dir*19,h-d*2)
      g.strokeStyle=dir<0?'#62deffc0':'#ff699ab0'
      g.lineWidth=2;g.stroke()
    }
  }
  for(let i=0;i<10;i++){
    const x=(i+.5)*S,y=h-((1-t)*1.5+hash(i)*.45)%1*290
    line(g,i<5?ice:rose,2,x,y-37,x,y)
    chevron(g,x,y,8,'#ffffff')
  }
  for(const d of [-1,1]){
    glow(g,180+d*20,h-20,55,d<0?ice:rose)
    ring(g,180,h-28,19,d<0?ice:rose,11,d<0?Math.PI/2:0,d<0?Math.PI:Math.PI/2)
    line(g,'#edffff',10,180+d*19,h-29,180+d*19,h-43)
  }
}
function patch(g,t,cells){
  if(!cells?.length){
    sides(g,()=>{fringe(g,mint);star(g,16,480,14,'#dcfff7')})
    return
  }
  for(const index of cells){
    const x=(index%10+.5)*S,y=(Math.floor(index/10)+.5)*S
    const r=15-5*Math.sin(t*Math.PI)
    g.fillStyle='#42ffbb5c';g.fillRect(x-17,y-17,34,34)
    for(const d of [-1,1]){
      line(g,mint,2,x+d*r,y-r,x+d*r,y+r)
      line(g,ice,2,x-r,y+d*r,x+r,y+d*r)
    }
    line(g,'#f3ffff',3,x-6,y,x+6,y)
    line(g,'#f3ffff',3,x,y-6,x,y+6)
  }
}
function exchange(g,t){
  for(const dir of [-1,1]){
    const color=dir===1?ice:rose
    g.save()
    g.translate(W/2,H*.63)
    g.scale(dir,dir)
    const x=400*t-200
    glow(g,x,37,70,color)
    for(let i=0;i<5;i++){
      const y=37+(i-2)*7
      line(g,i===2?'#ffffff':color,2,x-30-hash(i)*120,y,x-5,y)
    }
    shape(g,color,x-25,12,x+16,37,x-25,62,x-16,37)
    line(g,'#ffffff',3,x-16,21,x+13,37,x-16,53)
    for(let i=0;i<12;i++)star(g,x-165*hash(i),hash(i+5)*80,5,'#fff8dd')
    g.restore()
  }
}
function jackpot(g,t){
  for(let i=0;i<18;i++){
    const x=i%2?W-hash(i)*59:hash(i)*59
    const y=H*((1.5*t+hash(i+1))%1)
    const k=Math.cos(t*16+i)
    glow(g,x,y,24,gold)
    g.save();g.translate(x,y);g.scale(.25+.75*Math.abs(k),1)
    g.fillStyle='#ffae18';g.beginPath();g.arc(0,0,11,0,TAU);g.fill()
    ring(g,0,0,10,'#fff689',2)
    ring(g,0,0,7,'#c46c13',1.5)
    star(g,0,0,6,'#fffbd9');g.restore()
    star(g,x+8,y-10,6,'#ffffcb')
  }
}
function garbage(g,rise,h,motion){
  const t=motion?1-rise.time/RISE_MS:.7
  const y=h-S*rise.count*(1-(1-t)**2)
  glow(g,0,y,95,fire);glow(g,W,y,95,fire)
  g.fillStyle='#291728e8';g.fillRect(0,y-8,W,12)
  for(let i=0;i<W;i+=22)shape(g,gold,i,y-7,i+11,y-7,i+4,y+3,i-7,y+3)
  line(g,'#ffefe1',1,0,y-8,W,y-8)
  for(let i=0;i<5;i++)chevron(g,36+i*72,y-17,10,'#ffba53',-1)
}
function burst(g,x,y,t){
  const r=24+84*(1-(1-t)**3)
  glow(g,x,y,150,fire)
  for(let i=0;i<18;i++){
    const a=TAU*i/18,d=r*(.55+hash(i)*.57)
    const u=Math.cos(a),v=Math.sin(a)
    shape(g,i%2?'#ff8a28b8':'#ffe99dcc',x+u*12-v*8,y+v*12+u*8,x+u*d,y+v*d,x+u*14+v*9,y+v*14-u*9)
  }
  glow(g,x,y,74,gold);star(g,x,y,36*(1-t),'#fffae8')
  shards(g,x,y,t,gold,48,180)
}
function dynamite(g,t,h){
  for(let i=0;i<3;i++){
    const y=h-S*(i+.5),x=t*W*1.35-42*i
    const burn=g.createLinearGradient(0,y-18,0,y+18)
    burn.addColorStop(0,'#ff441810');burn.addColorStop(.5,'#ffab3bac');burn.addColorStop(1,'#ff441810')
    g.fillStyle=burn;g.fillRect(0,y-18,W,S)
    line(g,'#ffe792',2,0,y,W,y)
    glow(g,x,y,76,fire);star(g,x,y,29,'#fff7b2')
    shards(g,x,y,t,gold,20,91)
  }
}
function laser(g,column,h,t,firing){
  const x=(column+.5)*S
  const beam=g.createLinearGradient(x-18,0,x+18,0)
  beam.addColorStop(0,'#ff134433');beam.addColorStop(.36,'#ff234d9c')
  beam.addColorStop(.5,'#ffe8be');beam.addColorStop(.64,'#ff234d9c');beam.addColorStop(1,'#ff134433')
  g.fillStyle=beam;g.fillRect(x-18,0,S,h)
  for(const d of [-1,1]){
    line(g,'#ff5074',2,x+17*d,0,x+17*d,h)
    for(const edge of [0,h]){
      const y=edge?edge-13:13
      line(g,'#ffead3',3,x+d*9,y,x+d*16,y,x+d*16,edge)
    }
  }
  if(firing){
    line(g,'#fffadb',5,x,0,x,h)
    for(let i=0;i<10;i++){
      const y=hash(i)*h
      glow(g,x,y,48,rose)
      line(g,'#ffd7af',2,x,y,x+(i%2?1:-1)*t*64,y+t*(hash(i+3)-.5)*75)
    }
  }else{
    for(let y=42;y<h;y+=S*2){
      line(g,'#ffb0ac',2,x-17,y,x-12,y)
      line(g,'#ffb0ac',2,x+17,y,x+12,y)
    }
  }
}

function spore(g,x,y,r){
  const lime='#bcff55'
  glow(g,x,y,r*2.7,'#77f22e')
  for(let i=0;i<8;i++){
    const u=Math.cos(i*TAU/8),v=Math.sin(i*TAU/8)
    line(g,lime,2,x+u*r*.6,y+v*r*.6,x+u*r*1.35,y+v*r*1.35)
    ring(g,x+u*r*1.35,y+v*r*1.35,1.3,lime,2)
  }
  g.fillStyle='#336328';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
  ring(g,x,y,r,lime,2)
  ring(g,x-r*.3,y-r*.3,r*.24,'#edffd2')
  ring(g,x+r*.35,y+r*.28,r*.15,lime)
}
function infection(g,t){
  sides(g,()=>{
    fringe(g,'#90ef32',22)
    for(let i=0;i<4;i++)spore(g,11+Math.sin(i+t*2)*4,72+i*182+Math.cos(i+t*3)*13,5+i)
  })
}
function rock(g,x,y,r){
  shape(g,'#453848',x-r,y-r*.3,x-r*.25,y-r,x+r*.8,y-r*.72,x+r,y+r*.35,x+r*.18,y+r,x-r*.72,y+r*.7)
  shape(g,'#c6af98',x-r,y-r*.3,x-r*.25,y-r,x+r*.8,y-r*.72,x-r*.3,y-r*.16)
  shape(g,'#80758b',x-r*.3,y-r*.16,x+r*.8,y-r*.72,x+r*.45,y+r*.18,x+r*.18,y+r)
  line(g,'#ffb454',1.8,x-r,y-r*.3,x-r*.3,y-r*.16,x+r*.18,y+r)
}
function rain(g,t){
  sides(g,()=>{
    for(let i=0;i<3;i++){
      const y=((i+t*3)/3%1)*H,x=9+i*11
      line(g,'#ff8737ad',2,x,y,x+8,y-48)
      glow(g,x,y,23,fire)
      star(g,x,y,7,'#fffade')
    }
  })
}
export function fallingHazard(g,cell,x,y,s,motion){
  g.save();g.translate((x+.5)*s,(y+.5)*s);g.scale(s/S,s/S)
  if(cell.meteor){
    if(motion){
      shape(g,'#ff3a1780',-15,0,19,-130,20,-42,15,0)
      shape(g,'#ff8b23',-9,0,12,-100,16,0)
      shape(g,'#ffe97b',-5,0,6,-74,9,0)
      for(let i=0;i<9;i++)star(g,hash(i)*44-16,-hash(i+1)*88,3,'#ffcb71')
    }
    glow(g,0,0,39,fire);rock(g,0,0,16)
    if(motion&&cell.time<90)shards(g,0,0,1-cell.time/90,gold,14,39)
  }else spore(g,0,0,12)
  g.restore()
}
function mutation(g,t){
  sides(g,()=>{
    fringe(g,violet,42)
    for(const dir of [-1,1]){
      g.beginPath()
      for(let y=0;y<=H;y+=4)g.lineTo(21+dir*Math.sin((y-20)*.65/30+t*8)*14,y)
      g.strokeStyle=dir<0?'#84ffd5c2':'#ff89c2c2';g.lineWidth=2;g.stroke()
    }
    for(let i=0;i<24;i++){
      const u=Math.sin(i*.65+t*8)*14,y=20+i*30
      line(g,'#f3d9ff92',1,21-u,y,21+u,y)
      for(const d of [-1,1]){
        const x=21+d*u
        const color=d<0?mint:rose
        glow(g,x,y,11,color)
        g.fillStyle=color;g.fillRect(x-3,y-3,6,6)
      }
    }
  })
}
function boulder(g,t){
  sides(g,()=>{
    const y=45+100*t
    glow(g,24,y,64,fire);rock(g,24,y,21)
    shards(g,24,y,t,gold,13,73)
    for(let i=0;i<3;i++)chevron(g,22,y-33-i*11,10,gold)
  })
}
function outage(g,t){
  sides(g,()=>{
    fringe(g,'#6948ee',28)
    for(let i=0;i<7;i++){
      const y=i*112+12,d=9+i%3*8
      line(g,'#9682fc8a',2,5,y,d,y+16,d,y+55,5,y+70)
      ring(g,d,y+55,3,ice,1)
      if((i+Math.floor(t*4))%4===0){
        glow(g,d,y+55,24,violet)
        line(g,'#cfffff',2,d,y+53,d+9,y+40,d+3,y+40,d+12,y+23)
      }
    }
  })
}

// Queue effects never reconstruct a hidden piece. Hold uses its own canvas.
export function queueEffect(g,p,sideways,visible){
  if(p.blackout){
    const w=g.canvas.width,h=g.canvas.height
    g.fillStyle='#090d22';g.fillRect(0,0,w,h)
    for(let i=0;i<h;i+=6)line(g,'#5e69b233',1,0,i,w,i)
    g.translate(w/2,h/2)
    glow(g,0,0,59,'#7844ff')
    ring(g,0,0,27,'#c7c0ff',2)
    shape(g,'#fff3b4',4,-19,-13,4,-2,4,-6,20,13,-5,2,-5)
    line(g,'#ff547b',4,-19,-19,19,19)
    return
  }
  const n=Math.min(visible.length,p.anim.boulder?1:3)
  for(let i=0;i<n;i++){
    if(p.anim.boulder?visible[i]!==12:visible[i]<8||visible[i]>11)break
    const x=sideways?60+i*120:60,y=sideways?36:36+i*72
    for(const d of [-1,1]){
      const color=p.anim.boulder?gold:d===1?rose:mint
      line(g,color,3,x+d*43,y-30,x+d*56,y-30,x+d*56,y-14)
      line(g,color,3,x+d*43,y+30,x+d*56,y+30,x+d*56,y+14)
    }
  }
}

export function drawLaser(g,p,motion,aim){
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  const h=H-p.floor*S
  if(p.beam){
    const t=motion?clamp(1-p.beam.time/400):.42
    g.globalAlpha=clamp((1-t)*3)
    laser(g,p.beam.column,h,t,true)
  }else laser(g,aim,h,0,false)
  g.restore()
}

export function drawPowers(g,p,motion,now,full=true){
  const a=p.anim,e=p.effects,h=H-p.floor*S
  const sec=motion?now*(full ? 1 : .6):0
  g.save()
  const opacity=full ? 1 : .7
  g.globalAlpha=opacity
  g.scale(g.canvas.width/W,g.canvas.height/H)
  g.lineJoin=g.lineCap='round'
  // Short effects fade on the simulation clock, including after a reconnect.
  function pulse(left,duration,draw){
    const t=motion?clamp(1-left/duration):.42
    g.globalAlpha=opacity*clamp((1-t)*3)
    draw(t)
    g.globalAlpha=opacity
  }
  if(e.Schild)shield(g,sec,false)
  if(a.absorb)pulse(a.absorb,560,t=>shield(g,t,true))
  if(p.reflect)boomerang(g,sec,false)
  if(a.returning)pulse(a.returning,600,t=>boomerang(g,t,true))
  if(p.anchor)anchor(g,sec,false)
  if(a.rescue)pulse(a.rescue,900,t=>anchor(g,t,true))
  if(e.Turbo)turbo(g,sec)
  if(e.Schwerkraft)gravity(g,sec,h)
  if(e.Zeitlupe)clockwork(g,sec,false)
  if(e.Spiegel)mirror(g,sec)
  if(e.Virus)infection(g,sec)
  if(e.Meteoritenschauer)rain(g,sec)
  if(p.blackout&&(!p.chaos||p.chaos.warning||p.chaos.name!=='Stromausfall'))outage(g,sec)
  if(a.boulder)pulse(a.boulder,1050,t=>boulder(g,t))
  if(a.mutate)pulse(a.mutate,1250,t=>mutation(g,t))
  if(a.sweep)pulse(a.sweep,640,t=>sweep(g,t))
  if(a.magnet)pulse(a.magnet,800,t=>magnet(g,t,h))
  if(a.patch)pulse(a.patch,720,t=>patch(g,t,p.filled))
  if(a.swap)pulse(a.swap,760,t=>exchange(g,t))
  if(a.jackpot)pulse(a.jackpot,1100,t=>jackpot(g,t))
  if(a.rewind)pulse(a.rewind,660,t=>clockwork(g,t,true))
  if(a.dynamite)pulse(a.dynamite,500,t=>dynamite(g,t,h))
  if(p.rise&&!p.rise.solid)pulse(p.rise.time,RISE_MS,()=>garbage(g,p.rise,h,motion))
  if(p.blast)pulse(p.blast.time,420,t=>burst(g,(p.blast.x+.5)*S,(p.blast.y+.5)*S,t))
  g.restore()
}
