import {tile,piece,magicCore} from './art.js'
import {shapes,W,H,FLOOR,CORE,LOCK_MS,PICKUP_MS,TRAIL_MS} from './pieces.js'
const reduce=globalThis.LANcadeMotion

// Pre-render the bevels once for all twelve boards.
const sprites=Array.from({length:FLOOR+1},(_,id)=>{
  if(!id)return null
  const c=document.createElement('canvas')
  c.width=c.height=36
  tile(c.getContext('2d'),id,0,0,36)
  if(id===FLOOR){
    const g=c.getContext('2d')
    for(let i=0;i<32;i+=4){
      g.fillStyle=i%8?'#ffbf35':'#21102e'
      g.fillRect(i+2,15,4,8)
    }
  }
  return c
})
import {tileDetail} from '../personal-preview.js'
export function draw(c,p,main=false,aim=-1){
  const g=c.getContext('2d'),s=c.width/W
  const now=performance.now()/1000
  const motion=!reduce.matches
  const a=p.anim
  const impact=Math.max(p.rise?.time/340||0,p.blast?.time/420||0,a.dynamite/500||0,a.swap/600||0)
  c.style.transform=main&&motion&&impact?'translate('+Math.sin(now*104)*impact*5+'px,'+Math.cos(now*85)*impact*4+'px)':''
  c.classList.toggle('danger',p.critical&&!p.out)
  c.classList.toggle('shield',!!p.effects.Schild&&!p.out)
  g.fillStyle='#0a0c26'
  g.fillRect(0,0,c.width,c.height)
  const pref=globalThis.lcPersonal||{}
  if(main&&pref.grid!==2){
    g.fillStyle=pref.grid===1?'#6075ac':'#1a1b3d'
    for(let i=0;i<H;i++){
      g.fillRect(0,i*s,c.width,1)
      if(i<W)g.fillRect(i*s,0,1,c.height)
    }
  }
  // Draw behind the new piece and the pile. The upper afterimages expire first.
  if(motion&&a.drop&&p.trail){
    const {type,rotation,x,y,end}=p.trail
    const fade=1-a.drop/TRAIL_MS
    const cells=shapes[type][rotation].cells
    const span=end-y+shapes[type][rotation].h
    g.save()
    for(let row=y;row<end;row++){
      for(const [dx,dy] of cells){
        const depth=(row+dy-y+1)/span
        const alpha=Math.min(1,Math.max(0,(depth-fade)*5))
        if(!alpha)continue
        g.globalAlpha=alpha*(.07+.19*depth)
        g.drawImage(sprites[type],(x+dx)*s,(row+dy)*s,s,s)
      }
    }
    g.restore()
  }
  const cores=[]
  const block=(id,x,y)=>{
    g.drawImage(sprites[id&(CORE-1)],x*s,y*s,s,s)
    tileDetail(g,pref,x*s,y*s,s,id&(CORE-1))
    if(id&CORE)cores.push([x,y])
  }
  const rise=p.rise&&motion?p.rise.count*(p.rise.time/340)**2:0
  const loss=motion?p.loss??0:0
  const seed=p.id.charCodeAt(0)+p.id.charCodeAt(p.id.length-1)
  const data=atob(p.grid)
  for(let i=0;i<data.length;i++){
    let id=data.charCodeAt(i)
    if(!id)continue
    let x=i%W,y=Math.floor(i/W)+rise
    if(loss){
      const t=Math.max(0,loss-(i*17%29)/100)
      x+=t*(seed%3===0?(x-4.5)*2:Math.sin(seed+i*37)*6)
      y+=t*t*35-(seed%3===2?10:4)*t
    }
    if(p.virusCell?.x===x&&p.virusCell.y===y&&motion){
      y*=1-(p.virusCell.time/270)**2
      if(p.virusCell.meteor){
        for(let i=1;i<=5;i++){
          g.fillStyle=i<3?'#ffe651':'#ff6238aa'
          g.fillRect((x+.08*i)*s,(y-i*.64)*s,s*(1-.16*i),s*.8)
        }
        id=5
      }
    }
    block(id,x,y)
  }
  if(!p.out){
    const grounded=main&&p.y===p.ghost&&!p.effects.Frost
    const t=Math.min(1,(p.lock||0)/LOCK_MS)
    const pulse=motion ? .17*Math.sin(Math.PI*Math.min(1,t*1.65))**2:0
    const glow=.09+pulse+.48*t**3
    for(const [i,[x,y]] of shapes[p.type][p.rotation].cells.entries()){
      if(main&&pref.ghost!==false){
        g.strokeStyle='#c1e8ff99';g.lineWidth=2
        g.strokeRect((p.x+x)*s+2,(p.ghost+y)*s+2,s-4,s-4)
        if(i===p.core&&p.y!==p.ghost)magicCore(g,(p.x+x+.2)*s,(p.ghost+y+.2)*s,s*.6)
      }
      block(p.type,p.x+x,p.y+y)
      if(grounded){
        const left=(p.x+x)*s,top=(p.y+y)*s
        g.fillStyle='rgba(255,255,255,'+glow+')'
        g.fillRect(left,top,s,s)
        g.lineWidth=2
        g.strokeStyle='rgba(255,255,255,'+(.35+.65*t)+')'
        g.strokeRect(left+1,top+1,s-2,s-2)
      }
      if(i===p.core)cores.push([p.x+x,p.y+y])
    }
  }
  for(const [x,y] of cores)magicCore(g,x*s,y*s,s)
  if(p.flash&&motion){
    const magic=p.flash.magic
    g.fillStyle=(magic?'rgba(26,212,255,':'rgba(255,255,190,')+.34*(p.flash.time/520)**5+')'
    for(const y of p.flash.rows)g.fillRect(0,y*s,W*s,s)
    for(const y of p.flash.rows)debris(g,s,5,y+.5,1-p.flash.time/520,5,magic)
  }
  if(p.blast){
    const {x,y,time}=p.blast
    const t=1-time/420
    g.fillStyle='rgba(255,198,58,'+time/640+')'
    g.beginPath();g.arc((x+.5)*s,(y+.5)*s,t*4*s,0,Math.PI*2);g.fill()
    for(const radius of [3,6]){
      g.strokeStyle=radius===3?'#fff5b0':'#ffb541';g.lineWidth=s*(1-t)*.35
      g.beginPath();g.arc((x+.5)*s,(y+.5)*s,radius*Math.sqrt(t),0,Math.PI*2);g.stroke()
    }
    if(motion)debris(g,s,x+.5,y+.5,t,2)
  }
  if(a.rewind){
    const t=a.rewind/660
    g.fillStyle='rgba(62,252,236,'+t*.26+')'
    g.fillRect(0,0,c.width,c.height)
    if(motion)for(let k=0;k<8;k++)g.fillRect(0,(t*H+k*2.5)%H*s,c.width,s*.13)
  }
  if(p.pickup&&motion){
    const t=(PICKUP_MS-p.pickup.time)/720
    if(t<1)for(const at of p.pickup.cells)coreBurst(g,s,at,t)
  }
  if(p.effects.Nebel){
    const drift=p.effects.Nebel/800
    g.fillStyle='#484678'
    g.fillRect(0,10*s,W*s,7*s)
    for(let layer=0;layer<5;layer++){
      const y=9+layer*1.6
      for(let i=0;i<40;i++){
        const wave=Math.sin(i*.32+drift+layer*2)+Math.cos(i*.75-drift)
        const top=(y+Math.round(wave*2)/4)*s
        g.fillStyle=['#aba6da','#8684c4','#6966ac','#54538e','#424079'][layer]
        g.fillRect(i*s/4,top,s/4+1,1.9*s)
        g.fillStyle='#e7e1ff66'
        g.fillRect(i*s/4,top,s/4+1,.12*s)
      }
    }
  }
  if(p.effects.Frost){
    const t=1-p.effects.Frost/1600
    g.fillStyle='#88eaff77';g.fillRect(0,0,c.width,c.height)
    for(let j=0;j<20;j++){
      g.fillStyle='#d5ffffa6'
      g.fillRect(j*s/2,0,s/2,s*(1+Math.sin(j*19))*(1-t)*2)
    }
    for(let i=0;i<12;i++){
      g.beginPath();g.moveTo(5*s,10*s)
      for(let j=1;j<=t*24;j++){
        const angle=i*2.4+Math.sin(i*j)*.07
        g.lineTo(s*(5+Math.cos(angle)*j*.38),s*(10+Math.sin(angle)*j*.52))
      }
      g.lineWidth=.06*s;g.strokeStyle='#e7ffff';g.stroke()
    }
  }
  if(a.swap||a.block||a.rescue){
    const t=1-(a.swap/600||a.block/550||a.rescue/900)
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(5*s,0)
      for(let j=1;j<=20;j++)g.lineTo((5+Math.sin(j*17+i+Math.floor(now*20))*3)*s,j*s)
      g.strokeStyle=i===0?'#fff':'#66eaff';g.lineWidth=s*.12*(1-t);g.stroke()
    }
    if(motion)debris(g,s,5,9,t,5)
  }
  if(a.dynamite&&motion)debris(g,s,5,H-p.floor-2,1-a.dynamite/500,5)
  if(p.beam||aim>=0){
    const col=p.beam?.column??aim,opacity=p.beam?p.beam.time/400:.32
    g.fillStyle='rgba(255,62,104,'+opacity+')'
    g.fillRect(col*s,0,s,(H-p.floor)*s)
    g.fillStyle='#fff9ab';g.fillRect((col+.47)*s,0,.06*s,(H-p.floor)*s)
  }
  if(p.effects.Schild||p.reflect){
    g.strokeStyle=p.reflect?'#ffda50':'#7efcff'
    g.lineWidth=s*(.11+.045*Math.sin(now*7))
    g.strokeRect(s*.12,s*.12,c.width-s*.24,c.height-s*.24)
    for(let i=0;i<12;i++){
      g.fillStyle='#fff'
      g.fillRect(i%2?c.width-5:1,(i*31+now*58)%c.height,4,6)
    }
  }
  if(p.incoming?.rows){
    g.fillStyle='#ff4949'
    g.fillRect(0,(H-p.floor-p.incoming.rows)*s,s*.32,p.incoming.rows*s)
  }
  if(p.fever&&motion&&!p.out){
    for(let i=0;i<24;i++){
      const size=s*(.05+.06*(i%3))
      g.fillStyle=i%3?'#fff5b4':'#ffb22b'
      g.fillRect(i%2?0:c.width-size,c.height-(now*5+i*3.71)%H*s,size,size)
    }
  }
  if(p.out){
    g.fillStyle='#0c082e88';g.fillRect(0,0,c.width,c.height)
    if(loss>0&&loss<1)debris(g,s,5,9,loss,4)
  }
}
function coreBurst(g,s,at,t){
  g.save()
  g.translate((at%W+.5)*s,(Math.floor(at/W)+.5)*s)
  g.scale(s,s)
  const spread=1-(1-t)**3
  g.globalAlpha=1-t
  const aura=g.createRadialGradient(0,0,0,0,0,.7+spread)
  aura.addColorStop(0,'#defeffc0')
  aura.addColorStop(.4,'#00dcff66')
  aura.addColorStop(1,'#1744ff00')
  g.fillStyle=aura
  g.fillRect(-2,-2,4,4)
  g.strokeStyle='#55faff'
  g.lineWidth=.09*(1-t)
  g.beginPath();g.arc(0,0,.26+1.23*spread,0,2*Math.PI);g.stroke()
  const rays=1.1*(1-t)**3
  g.fillStyle='#e3ffff'
  g.fillRect(-rays,-.048,2*rays,.096)
  g.fillRect(-.048,-rays,.096,2*rays)
  for(let i=0;i<16;i++){
    const angle=i*2.4+t*.9,r=(.32+spread*(.64+(i%5)*.24))
    const x=r*Math.cos(angle),y=r*Math.sin(angle)-t*t*1.6
    const size=.055+.035*Math.sin(i+12*t)
    g.fillStyle=['#aaffff','#009aff','#33ffff','#ffffff'][i%4]
    g.fillRect(x-size,y-size,size*2,size*2)
    if(i%3===0){
      g.fillRect(x-size*2,y-size*.5,size*4,size)
      g.fillRect(x-size*.5,y-size*2,size,size*4)
    }
  }
  g.restore()
}
const fragments=['#7afaff','#ffd94a','#ff8741','#fff','#ed80ff']
const sparks=['#99fdff','#00baff','#688eff','#fff','#00ffff']
function debris(g,s,x,y,t,width,magic=false){
  g.save();g.globalAlpha=Math.max(0,1-t*t)
  for(let i=0;i<54;i++){
    const u=Math.sin(i*17),v=Math.cos(i*43)
    g.fillStyle=(magic?sparks:fragments)[i%5]
    const dx=x+width*u+v*t*4,dy=y+t*(u*4-7)+9*t*t
    g.fillRect(Math.floor(dx*s),Math.floor(dy*s),s*.13,s*.13)
  }
  g.restore()
}
export function queue(c,types,position=1,core=-1,sideways=false){
  if(c.width!==(sideways?600:120)){c.width=sideways?600:120;c.height=sideways?72:360}
  const g=c.getContext('2d')
  g.clearRect(0,0,c.width,c.height)
  types.slice(0,[5,3,1][globalThis.lcPersonal?.next]??5).forEach((type,i)=>piece(g,type,sideways?60+i*120:60,sideways?36:36+i*72,type===11?22:24,0,i+1===position?core:-1))
}
