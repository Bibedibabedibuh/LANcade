import {cell,closing,route,FUSE,walk,finale,next,DX,aim,FLIGHT} from './rules.js'
import {drawItem,woodHeart} from './icons.js'
import {spill} from './splatter.js'
import {blast,crack,illuminate,fxReady} from './effects.js'
import {gate,woodReady} from './wood.js'
import {animal} from './animals.js'
import {animal8,animals8Ready} from '../triggerfriends/animals-eight.js'

const tiles=new Image()
tiles.src='./tiles.webp'
export const ready=Promise.all([animals8Ready,tiles.decode(),fxReady,woodReady])
const crops=[[98,90,457,459],[714,85,425,461],[109,625,418,563],[734,713,405,412]]
const tau=Math.PI*2
function sprite(c,i,x,y,w,h=w){
  c.drawImage(tiles,...crops[i],x-w/2,y-h/2,w,h)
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
function card(c,item,x,y){
  c.fillStyle='#190c0580';c.beginPath();c.roundRect(x-.42,y-.35,.85,.85,.14);c.fill()
  drawItem(c,item,x,y,.88)
}
function ring(c,x,y,r,color,width,end=tau){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,end-Math.PI/2)
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function spirits(c,s,id,t,full){
  for(const p of s.players.filter(p=>p.ghost&&!p.dnf).sort((a,b)=>(a.id===id)-(b.id===id))){
    const mine=p.id===id,{x,y,k,d}=aim(s,p.ghost)
    if(mine&&k>=0&&t+FLIGHT<finale(s)){
      const tx=k%s.w+.5,ty=Math.floor(k/s.w)+.5
      const col=p.ghost.ready<=t?'#80fffb':'#efe2ad'
      c.save();c.setLineDash([.07,.2]);line(c,[[x,y],[tx,ty]],col,.054);c.restore()
      ring(c,tx,ty,.38,'#0c272e',.104);ring(c,tx,ty,.38,col,.055)
      for(const sign of [-1,1]){
        line(c,[[tx+.21*sign,ty],[tx+.51*sign,ty]],col,.06)
        line(c,[[tx,ty+.21*sign],[tx,ty+.51*sign]],col,.06)
      }
    }
    c.save()
    circle(c,x,y,.45,mine?'#4cf3df88':'#92edff33')
    ring(c,x,y,.44,mine?'#d8ffff':'#8de6ed99',mine ? .055:.025)
    c.globalAlpha=mine ? .84:.62
    animal(c,p.avatar,x,y+(full ? .049*Math.sin(t*.09+p.slot):0),.9,d)
    c.restore()
  }
  for(const b of s.throws){
    const x=b.k%s.w+.5,y=Math.floor(b.k/s.w)+.5,f=Math.min(1,(t-b.at+FLIGHT)/FLIGHT)
    circle(c,x,y,.48,'#d1253480')
    ring(c,x,y,.46,'#571018',.11);ring(c,x,y,.46,'#ffec77',.075,tau*f)
    label(c,'!',x,y+.035,.6)
    if(full){
      const u=Math.min(1,f*1.35)
      const bx=b.x+(x-b.x)*u,by=b.y+(y-b.y)*u-Math.sin(u*Math.PI)*1.25
      circle(c,bx,by,.28,'#87fff1b0');sprite(c,2,bx,by-.05,.45,.57)
    }
  }
}
// Bomb fuses remain legible above the blast and fragment layers.
function bomb(c,b,t,x,y,full,mine){
  const left=Math.max(0,b.at-t),urgent=left<=42
  if(b.disguise&&!mine&&!urgent){card(c,b.disguise,x,y+(full ? .035*Math.sin(t*.1) : 0));return}
  const size=urgent&&full ? .83+.045*Math.cos(t*.55) : .78
  // Use the body of the wooden bomb with a live fuse tied to the server clock.
  c.save();c.beginPath();c.rect(x-.55,y-.375,1.1,.94);c.clip()
  sprite(c,2,x,y-.07,size,size*1.27);c.restore()
  if(mine&&globalThis.lcPersonal?.bomb)label(c,lcPersonal.bomb===1?'★':'ϟ',x,y+.05,.36)
  if(b.pierce)drawItem(c,'pierce',x-.22,y+.18,.39)
  if(b.disguise&&mine)drawItem(c,'decoy',x+.28,y-.24,.38)
  if(b.remote){
    if(mine){
      ring(c,x,y+.04,.415,'#004353',.13)
      ring(c,x,y+.04,.415,'#55fff0',.078)
    }
    drawItem(c,'remote',x+.19,y+.18,.43);return
  }
  const f=Math.min(1,left/FUSE),sx=x+.06+f*.23,sy=y-.325-f*.28
  line(c,[[x+.06,y-.325],[sx,sy]],'#442410',.081)
  line(c,[[x+.06,y-.325],[sx,sy]],'#e4b85e',.043)
  circle(c,sx,sy,.075,'#ff760b');circle(c,sx,sy,.046,'#fff6b8')
  if(full)for(let j=0;j<4;j++){
    const u=((t+b.k+j*6)%24)/24
    circle(c,sx+Math.sin(j*13+b.k)*.27*u,sy-.6*u+1.23*u*u,.041*(1-u),'#ffe676')
  }
  c.beginPath();c.arc(x,y+.045,.37,-Math.PI/2,tau*left/FUSE-Math.PI/2)
  c.lineWidth=.057;c.strokeStyle=urgent?'#fff5b4':'#ffb341';c.stroke()
  if(urgent)label(c,(Math.ceil(left/6)/10).toFixed(1).replace('.',','),x,y+.075,.34)
}
// Centres of the painted eyes in each front-facing toy.
const eyes=[[.025,.03,.085],[0,-.07,.108],[0,-.05,.094],[0,.065,.078],
  [-.042,-.046,.10],[0,.045,.089],[-.077,-.063,.09],[0,-.129,.098],
  [-.01,-.16,.128],[-.07,-.105,.10],[0,-.077,.095],[0,-.12,.09]]
function emote(c,p,t,panic,cheer){
  const [mid,y,dx]=eyes[p.avatar]
  if(p.facing===4){
    for(const sign of [-1,1]){
      const x=mid+dx*sign
      circle(c,x,y,.069,'#fff9e3')
      if(panic)circle(c,x,y,.026,'#271507')
      else line(c,[[x-.044,y+.018],[x,y-.025],[x+.044,y+.018]],'#271507',.026)
    }
  }
  if(panic){
    const drop=(t%17)/17
    circle(c,.33,-.33+drop*.26,.066,'#65eaff')
    label(c,'!',-.34,-.32,.29,'#ffeb69')
  }else{
    label(c,cheer?'★':'♥',.32,-.32,.3,cheer?'#ffe045':'#ff739a')
  }
}
export function renderer(canvas){
  const c=canvas.getContext('2d',{alpha:false}),field=canvas.closest('#field')
  const positions=new Map()
  let lastTime=0,lastRound,lastSeed
  let scale=0,size=0,base,cache='',stains,stainKey,rim=0
  function resize(s){
    const width=field.clientWidth
    const height=field.clientHeight
    rim=s.revenge?1:0
    const w=s.w+2*rim,h=s.h+2*rim
    // Use the existing gutters. At intermediate widths allow a small reduction
    // in tile size, keeping the board centred and the HUD clear of camera shake.
    const natural=Math.min((width-16)/w,(height-16)/h)
    const available=(width-(s.players.length>=5?480:448))/w
    const panels=height>=480&&width>=1100&&available>=natural*.88
    size=Math.max(1,panels?Math.min(natural,available):natural)
    scale=Math.ceil(Math.min(devicePixelRatio,2)*size)
    if(canvas.width!==scale*w||canvas.height!==scale*h){
      canvas.width=scale*w;canvas.height=scale*h;cache=''
    }
    canvas.style.width=size*w+'px';canvas.style.height=size*h+'px'
    return panels?Math.floor((width-size*w)/2)-32:0
  }
  function background(s){
    if(cache===s.grid)return
    cache=s.grid;stainKey=null
    base=document.createElement('canvas');base.width=canvas.width;base.height=canvas.height
    const g=base.getContext('2d');g.scale(scale,scale)
    g.translate(rim,rim)
    if(rim){
      g.fillStyle='#163332';g.fillRect(-1,-1,s.w+2,s.h+2)
      g.save();g.strokeStyle='#b5945d';g.lineWidth=.043
      g.beginPath();g.roundRect(-.5,-.5,s.w+1,s.h+1,.52);g.stroke()
      g.strokeStyle='#fff3c377';g.lineWidth=.11;g.setLineDash([.04,.46]);g.stroke()
      g.restore()
    }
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
      g.drawImage(base,0,0);g.scale(scale,scale);g.translate(rim,rim)
      for(let stage=0;stage<3;stage++)for(const e of settled)spill(g,s,e,2,prefs.gore,full,stage)
      stainKey=key
    }
    c.setTransform(1,0,0,1,0,0);c.drawImage(settled.length?stains:base,0,0)
    c.scale(scale,scale);c.translate(rim,rim);c.lineJoin='round';c.lineCap='round'
    if(s.showdown&&full&&frozen-s.showdown.start<180&&frozen<finale(s)){
      for(let k=0;k<s.grid.length;k++)if('+E'.includes(s.grid[k])){
        c.save();c.translate(k%s.w+.5,Math.floor(k/s.w)+.474)
        c.rotate(.085*Math.sin(t*.69+k));sprite(c,0,0,0,.98,1);c.restore()
      }
    }
    for(let stage=0;stage<3;stage++)for(const e of outs){
      if(t-e.t<100)spill(c,s,e,(t-e.t)/60,prefs.gore,full,stage)
    }
    if(s.showdown||frozen>=finale(s))for(let k=0;k<s.grid.length;k++){
      const left=closing(s,k)-frozen
      if(left>90||left<0)continue
      const x=k%s.w,y=Math.floor(k/s.w)
      c.fillStyle='#ef2c1f88';c.fillRect(x,y,1,1)
      for(let j=0;j<3;j++)line(c,[[x+j*.33,y+.93],[x+j*.33+.33,y+.07]],'#ffd477',.08)
    }
    for(const [k,item] of Object.entries(s.items)){
      if(s.fire.includes(+k))continue
      const x=k%s.w+.5,y=Math.floor(k/s.w)+.5+(full ? .035*Math.sin(t*.1) : 0)
      card(c,item,x,y)
    }
    for(const e of s.events){
      const age=(t-e.t)/60
      if(full&&e.kind==='take'&&e.via!=null&&age<.15){
        const p=s.players[e.slot],f=age/.15,a=f<.5?e.k:e.via
        const tx=f<.5?e.via%s.w:p.x,ty=f<.5?Math.floor(e.via/s.w):p.y
        const u=f<.5?f*2:f*2-1
        drawItem(c,e.item,.5+a%s.w*(1-u)+tx*u,.5+Math.floor(a/s.w)*(1-u)+ty*u,.74-.45*f)
      }
      if(e.kind==='comeback'&&age<.5)ring(c,e.k%s.w+.5,Math.floor(e.k/s.w)+.5,full ? .36+age:.52,'#a1fff1',.08)
      if(e.kind==='blast'){
        c.save()
        if(globalThis.lcPersonal?.blast)c.filter=lcPersonal.blast===1?'hue-rotate(170deg)':'hue-rotate(260deg)'
        blast(c,e,s,age,full)
        c.restore()
      }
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
      bomb(c,b,frozen,pushed?x+(pushed.from%s.w+.5-x)*f:x,pushed?y+(Math.floor(pushed.from/s.w)+.5-y)*f-lift:y,full,s.players[b.owner].id===id)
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
        v.dust=prev.dust
        if(prev.dir>=0&&p.dir>=0&&prev.dir!==p.dir)v.dust={t,x:prev.x+.5,y:prev.y+.83}
        v.x=prev.x+(v.x-prev.x)*blend
        v.y=prev.y+(v.y-prev.y)*blend
      }
      positions.set(p.slot,v)
      const x=v.x+.5,y=v.y+.5
      if(full&&v.dust){
        const u=(t-v.dust.t)/14
        if(u<1)for(let j=-1;j<2;j++)circle(c,v.dust.x+j*u*.29,v.dust.y-u*.18,.105*(1-u),'#f4d396ad')
      }
      if(mine&&p.kick&&p.roll&&dir>=0&&dir<4){
        const b=s.bombs.find(b=>b.k===next(s,cell(s,v),dir))
        if(b)for(const k of route(s,b.k,dir,4))circle(c,k%s.w+.5,Math.floor(k/s.w)+.5,.088,'#fff39c')
      }
      c.save();c.translate(x,y)
      if(p.team!=null){
        ring(c,0,0,.4,p.team?'#3fabff':'#ff473b',.13)
        circle(c,-.33,.27,.15,p.team?'#1753bc':'#b42d12');label(c,p.team?'B':'A',-.33,.27,.19)
      }
      if(p.carrying)ring(c,0,0,.475,'#ff4a26',.14)
      if(p.shield>0&&p.shield>t){
        circle(c,0,0,.47,'#5bf8fa66')
        c.strokeStyle='#80ffff';c.lineWidth=.065;c.beginPath();c.arc(0,0,.44,0,tau);c.stroke()
      }
      c.fillStyle='#210d0477';c.beginPath();c.ellipse(0,.29,.39,.17,0,0,tau);c.fill()
      if(mine&&globalThis.lcPersonal?.mark!==false){
        const rim=c.createLinearGradient(0,-.5,0,.5)
        rim.addColorStop(0,'#fffada');rim.addColorStop(.55,'#fff6b8');rim.addColorStop(1,'#ffb431')
        ring(c,0,0,.465,rim,.057)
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
      const panic=full&&((p.carrying&&s.hot.at-t<120)||s.bombs.some(b=>!b.remote&&b.at-t<45&&Math.hypot(b.k%s.w-v.x,Math.floor(b.k/s.w)-v.y)<1.6))
      const cheer=full&&s.events.find(e=>e.kind==='cheer'&&e.slot===p.slot&&t-e.t<30)
      const happy=full&&p.lastItem&&!p.lastItem.capped&&t-p.lastItem.t<24
      if(panic)c.translate(Math.sin(t*1.3)*.033,0)
      else if(cheer)c.translate(0,-.21*Math.abs(Math.sin((t-cheer.t)*Math.PI/15)))
      animal8(c,p.avatar,0,-.035,.88,v.facing)
      if(panic||cheer||happy)emote(c,v,t,panic,cheer)
      c.restore()
      if(p.carrying){
        const left=Math.max(0,s.hot.at-Math.max(0,t))
        circle(c,x+.26,y+.17,.33,'#f14316')
        sprite(c,2,x+.26,y+.1,.57,.72)
        label(c,String(Math.ceil(left/60)),x+.26,y+.17,.36)
        ring(c,x+.26,y+.17,.32,'#fff285',.042,tau*left/540)
      }
      for(let j=0;j<p.lives;j++){
        const a=(full?t*.054:0)+j*Math.PI
        woodHeart(c,x+.44*Math.cos(a),y-.09+.36*Math.sin(a))
      }
      const under=s.bombs.find(b=>b.k===cell(s,p))
      if(under?.disguise&&s.players[under.owner].id!==id&&under.at-frozen>42)continue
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
    if(rim)spirits(c,s,id,t,full)
  }
  return {draw,resize}
}
