import {cell,closing,route,FUSE,walk,finale,next,DX} from './rules.js'
import {drawItem} from './icons.js'
import {spill} from './splatter.js'
import {blast,crack,illuminate,fxReady} from './effects.js'
import {gate,woodReady} from './wood.js'

const sheet=new Image(),tiles=new Image()
sheet.src='./animals.webp';tiles.src='./tiles.webp'
export const ready=Promise.all([sheet.decode(),tiles.decode(),fxReady,woodReady])
const crops=[[98,90,457,459],[714,85,425,461],[109,625,418,563],[734,713,405,412]]
const tau=Math.PI*2
function sprite(c,i,x,y,w,h=w){
  c.drawImage(tiles,...crops[i],x-w/2,y-h/2,w,h)
}
function animal(c,i,x,y,size){
  const row=Math.floor(i/4),col=i%4
  const sx=row===2&&col===2?710:col*362
  const width=row===2&&col===2?383:362
  c.drawImage(sheet,sx,row*362,width,362,x-size/2,y-size/2,size,size)
}
export function face(i){
  const el=document.createElement('canvas')
  el.width=el.height=96
  const c=el.getContext('2d')
  animal(c,i,48,48,96)
  return el
}
function line(c,points,col,w){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.lineWidth=w;c.strokeStyle=col;c.stroke()
}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
}
function label(c,t,x,y,size,col='#fff8e4'){
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 '+size+'px Arial';c.fillStyle=col;c.fillText(t,x,y)
}
// Bomb fuses remain legible above the blast and fragment layers.
function bomb(c,b,t,x,y,full){
  const left=Math.max(0,b.at-t),urgent=left<=42
  const size=urgent&&full ? .83+.045*Math.cos(t*.55) : .78
  sprite(c,2,x,y-.07,size,size*1.27)
  if(b.pierce)drawItem(c,'pierce',x-.22,y+.18,.39)
  if(b.remote){drawItem(c,'remote',x+.19,y+.18,.43);return}
  c.beginPath();c.arc(x,y+.045,.37,-Math.PI/2,tau*left/FUSE-Math.PI/2)
  c.lineWidth=.057;c.strokeStyle=urgent?'#fff5b4':'#ffb341';c.stroke()
  if(urgent)label(c,(Math.ceil(left/6)/10).toFixed(1).replace('.',','),x,y+.075,.34)
}
export function renderer(canvas){
  const c=canvas.getContext('2d',{alpha:false}),field=canvas.closest('#field')
  const positions=new Map()
  let lastTime=0,lastRound,lastSeed
  let scale=0,size=0,base,cache='',stains,stainKey
  function resize(s){
    const touch=document.body.classList.contains('touch'),portrait=innerHeight>innerWidth
    const width=field.clientWidth*(touch&&!portrait ? .61 : 1)
    const height=field.clientHeight-(touch&&portrait?Math.min(innerWidth*.29,innerHeight*.25):0)
    size=Math.max(1,Math.min((width-16)/s.w,(height-16)/s.h))
    scale=Math.ceil(Math.min(devicePixelRatio,2)*size)
    if(canvas.width!==scale*s.w||canvas.height!==scale*s.h){
      canvas.width=scale*s.w;canvas.height=scale*s.h;cache=''
    }
    canvas.style.width=size*s.w+'px';canvas.style.height=size*s.h+'px'
  }
  function background(s){
    if(cache===s.grid)return
    cache=s.grid;stainKey=null
    base=document.createElement('canvas');base.width=canvas.width;base.height=canvas.height
    const g=base.getContext('2d');g.scale(scale,scale)
    g.fillStyle='#4b4c29';g.fillRect(0,0,s.w,s.h)
    for(let k=0;k<s.grid.length;k++){
      const x=k%s.w,y=Math.floor(k/s.w)
      g.save();g.translate(x+.5,y+.5);g.scale(k%3?1:-1,k%2?-1:1)
      sprite(g,3,0,0,1.005)
      g.fillStyle=k%3?'#1f58422b':'#163f352b';g.fillRect(-.5,-.5,1,1)
      g.fillStyle='#fff7bf44';g.fillRect(-.5,-.5,1,.014)
      g.strokeStyle='#27180345';g.lineWidth=.019;g.strokeRect(-.5,-.5,1,1)
      g.restore()
    }
    const shade=g.createRadialGradient(s.w/2,s.h/2,.5,s.w/2,s.h/2,s.w*.61)
    shade.addColorStop(0,'#ffdc8109');shade.addColorStop(1,'#29100452')
    g.fillStyle=shade;g.fillRect(0,0,s.w,s.h)
    g.shadowColor='#220b04ac';g.shadowBlur=scale*.095;g.shadowOffsetX=scale*.05;g.shadowOffsetY=scale*.09
    for(let k=0;k<s.grid.length;k++){
      const obj=s.grid[k],x=k%s.w+.5,y=Math.floor(k/s.w)+.5
      if(obj==='#')sprite(g,1,x,y-.04,.88,.97)
      if('+E'.includes(obj))sprite(g,0,x,y-.026,.94,.98)
      if(obj==='X'){g.fillStyle='#27130d';g.fillRect(x-.51,y-.51,1.02,1.02)}
    }
  }
  function draw(s,id,dt,prefs,dir){
    if(!size)resize(s)
    background(s)
    const t=s.t+dt,full=prefs.fx,outs=s.events.filter(e=>e.kind==='out')
    if(s.seed!==lastSeed||s.round!==lastRound||s.phase!=='play')positions.clear()
    lastSeed=s.seed;lastRound=s.round
    const now=performance.now(),blend=1-Math.exp(-(now-lastTime)/19)
    lastTime=now
    const frozen=s.phase==='pause'?s.end-180:t
    // Settled debris stays for the whole round. Repaint it only on a change
    // to the board, settings or the set of landed pieces.
    const settled=outs.filter(e=>t-e.t>=100)
    const key=[s.seed,s.round,prefs.gore,full,settled.length].join('/')
    if(stainKey!==key&&settled.length){
      stains??=document.createElement('canvas')
      stains.width=canvas.width;stains.height=canvas.height
      const g=stains.getContext('2d')
      g.drawImage(base,0,0);g.scale(scale,scale)
      for(let stage=0;stage<3;stage++)for(const e of settled)spill(g,s,e,2,prefs.gore,full,stage)
      stainKey=key
    }
    c.setTransform(1,0,0,1,0,0);c.drawImage(settled.length?stains:base,0,0)
    c.scale(scale,scale);c.lineJoin='round';c.lineCap='round'
    for(let stage=0;stage<3;stage++)for(const e of outs){
      if(t-e.t<100)spill(c,s,e,(t-e.t)/60,prefs.gore,full,stage)
    }
    if(frozen>=finale(s))for(let k=0;k<s.grid.length;k++){
      const left=closing(s,k)-frozen
      if(left>90||left<0)continue
      const x=k%s.w,y=Math.floor(k/s.w)
      c.fillStyle='#ef2c1f88';c.fillRect(x,y,1,1)
      for(let j=0;j<3;j++)line(c,[[x+j*.33,y+.93],[x+j*.33+.33,y+.07]],'#ffd477',.08)
    }
    for(const [k,item] of Object.entries(s.items)){
      if(s.fire.includes(+k))continue
      const x=k%s.w+.5,y=Math.floor(k/s.w)+.5+(full ? .035*Math.sin(t*.1) : 0)
      c.fillStyle='#190c0580';c.beginPath();c.roundRect(x-.42,y-.35,.85,.85,.14);c.fill()
      drawItem(c,item,x,y,.88)
    }
    for(const e of s.events){
      const age=(t-e.t)/60
      if(e.kind==='blast')blast(c,e,s,age,full)
      if(e.kind==='crack'&&full&&age<.45)crack(c,e,s,age)
    }
    illuminate(c,s,t,full)
    for(const [k,g] of Object.entries(s.gates)){
      c.save();c.translate(k%s.w+.5,Math.floor(k/s.w)+.5);gate(c,g,frozen);c.restore()
    }
    for(const b of s.bombs){
      const pushed=full&&s.events.findLast(e=>e.kind==='push'&&e.k===b.k&&t-e.t<(e.frames||7))
      const f=pushed?1-(t-pushed.t)/(pushed.frames||7):0
      const x=b.k%s.w+.5,y=Math.floor(b.k/s.w)+.5
      const lift=pushed?.jump ? .8*Math.sin(f*Math.PI) : 0
      bomb(c,b,frozen,pushed?x+(pushed.from%s.w+.5-x)*f:x,pushed?y+(Math.floor(pushed.from/s.w)+.5-y)*f-lift:y,full)
    }
    for(const p of s.players.filter(p=>p.alive).sort((a,b)=>(a.id===id)-(b.id===id)||a.y-b.y)){
      const mine=p.id===id,v={...p}
      if(!mine&&p.curse==='ghost')continue
      if(s.phase==='play'&&s.t>=0){
        for(let i=0;i<dt;i++)walk(s,v,mine?dir:p.dir,Math.min(1,dt-i))
      }
      // Smooth small 25 Hz network corrections only. Respawns and new rounds
      // jump straight to the authoritative location, with no slide across walls.
      const prev=positions.get(p.slot)
      if(prev&&Math.hypot(v.x-prev.x,v.y-prev.y)<.38){
        v.x=prev.x+(v.x-prev.x)*blend
        v.y=prev.y+(v.y-prev.y)*blend
      }
      positions.set(p.slot,v)
      const x=v.x+.5,y=v.y+.5
      if(mine&&p.roll&&dir>=0&&dir<4){
        const b=s.bombs.find(b=>b.k===next(s,cell(s,v),dir))
        if(b)for(const k of route(s,b.k,dir,4))circle(c,k%s.w+.5,Math.floor(k/s.w)+.5,.088,'#fff39c')
      }
      c.save();c.translate(x,y)
      if(p.shield>0&&p.shield>t){
        circle(c,0,0,.47,'#5bf8fa66')
        c.strokeStyle='#80ffff';c.lineWidth=.065;c.beginPath();c.arc(0,0,.44,0,tau);c.stroke()
      }
      c.fillStyle='#210d0477';c.beginPath();c.ellipse(0,.29,.39,.17,0,0,tau);c.fill()
      if(mine){
        c.beginPath();c.arc(0,0,.465,0,tau);c.lineWidth=.1;c.strokeStyle='#38210c';c.stroke()
        const rim=c.createLinearGradient(0,-.5,0,.5)
        rim.addColorStop(0,'#fffada');rim.addColorStop(.55,'#fff6b8');rim.addColorStop(1,'#ffb431')
        c.lineWidth=.057;c.strokeStyle=rim;c.stroke()
        const top=y<.7 ? .54 : -.54
        c.beginPath();c.moveTo(-.145,top*1.32);c.lineTo(.145,top*1.32);c.lineTo(0,top*.92);c.closePath()
        c.lineWidth=.066;c.strokeStyle='#39200a';c.stroke();c.fillStyle='#ffed8a';c.fill()
      }
      const moving=p.dir>=0&&s.phase==='play'&&s.t>=0
      if(moving&&full){
        c.translate(0,-Math.abs(Math.sin(t*.22))*.066)
        c.rotate(.1*Math.sin(t*.22)+DX[p.dir]*.13)
      }
      if(!p.online||p.curse==='ghost')c.globalAlpha=.54
      animal(c,p.avatar,0,-.035,.88)
      c.restore()
      const under=s.bombs.find(b=>b.k===cell(s,p))
      if(under?.remote)drawItem(c,'remote',x+.28,y+.21,.43)
      else if(under){
        const small=size<32
        circle(c,x+.29,y+.24,small ? .26 : .19,'#a5120b')
        label(c,(Math.max(0,Math.ceil((under.at-frozen)/6))/10).toFixed(1).replace('.',','),x+.29,y+.24,small ? .31 : .21)
      }
    }
    // Keep the direction and cooldown readable even with a toy on the plate.
    for(const [key,g] of Object.entries(s.gates)){
      const k=Number(key)
      if(s.bombs.some(b=>b.k===k)||s.players.some(p=>p.alive&&cell(s,p)===k)){
        c.save();c.translate(k%s.w+.21,Math.floor(k/s.w)+.78)
        const zoom=size<32 ? .69 : .55
        c.scale(zoom,zoom);gate(c,g,frozen);c.restore()
      }
    }
  }
  return {draw,resize}
}
