import {cell,closing,route,FUSE,FIRE,RATE,walk,finale,next,DX,aim,FLIGHT,canLand,concealed,WARNING_TICKS} from './rules.js'
import {drawItem,woodHeart} from './icons.js'
import {spill} from './splatter.js'
import {blast,crack,illuminate,fxReady} from './effects.js'
import {gate,woodReady} from './wood.js'
import {paintSurface,closedCell} from './surfaces.js'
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
function plank(c){sprite(c,3,0,0,1.005)}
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
    if(mine&&k>=0&&canLand(s,Math.max(t,p.ghost.ready))){
      const tx=k%s.w+.5,ty=Math.floor(k/s.w)+.5
      const col=p.ghost.ready<=t?'#80fffb':'#efe2ad'
      c.save();c.setLineDash([.07,.2]);line(c,[[x,y],[tx,ty]],col,.054);c.restore()
      c.save()
      if(p.ghost.ready>t)c.setLineDash([.18,.12])
      ring(c,tx,ty,.38,'#0c272e',.104);ring(c,tx,ty,.38,col,.055)
      c.restore()
      if(!p.returned)woodHeart(c,tx+.32,ty-.32)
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
      circle(c,bx,by,.28,'#87fff1b0');bombSprite(c,s.players[b.owner]?.bombStyle,bx,by-.05,.45,.57)
    }
  }
}
// The same threshold reveals a decoy and starts its visible countdown.
const warning=document.createElement('canvas')
warning.width=warning.height=128
const lamp=warning.getContext('2d')
const glow=lamp.createRadialGradient(64,64,0,64,64,64)
glow.addColorStop(0,'#ff630000')
glow.addColorStop(.47,'#ff8b09cc')
glow.addColorStop(.6,'#ff4910a0')
glow.addColorStop(1,'#ff4a0000')
lamp.fillStyle=glow
lamp.fillRect(0,0,128,128)

// One soft contact patch for moving pieces. A kicked bomb leaves its
// shadow on the board, even at the highest point of a jump.
const contact=document.createElement('canvas')
contact.width=contact.height=128
const shadow=contact.getContext('2d')
const falloff=shadow.createRadialGradient(64,64,0,64,64,64)
falloff.addColorStop(0,'#1c0903ce')
falloff.addColorStop(.52,'#210c058b')
falloff.addColorStop(.78,'#240f073d')
falloff.addColorStop(1,'#240f0700')
shadow.fillStyle=falloff
shadow.fillRect(0,0,128,128)

// Most bombs rest on the ground. Bake the clipped body with its shadow
// at atlas resolution instead of setting a new clip for every bomb/frame.
const painted=[],grounded=[]
function bombSprite(c,design,x,y,w,h){
  if(!design)return sprite(c,2,x,y,w,h)
  if(!painted[design]){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    const [,,width,height]=crops[2]
    canvas.width=width;canvas.height=height
    ctx.drawImage(tiles,...crops[2],0,0,width,height)
    // Glaze the wooden shell, keeping the fuse, highlights and transparency.
    ctx.globalCompositeOperation='source-atop'
    const glaze=ctx.createLinearGradient(0,height*.29,0,height)
    glaze.addColorStop(0,design===1?'#ffc13399':'#24e5ff99')
    glaze.addColorStop(1,design===1?'#b5480099':'#00589c99')
    ctx.fillStyle=glaze
    ctx.fillRect(0,height*.29,width,height)
    painted[design]=canvas
  }
  c.drawImage(painted[design],x-w/2,y-h/2,w,h)
}
function bombBody(c,size,design){
  c.save();c.beginPath();c.rect(-.55,-.375,1.1,.94);c.clip()
  bombSprite(c,design,0,-.07,size,size*1.27)
  c.restore()
}
function groundedBomb(design=0){
  if(grounded[design])return grounded[design]
  const body=document.createElement('canvas')
  body.width=body.height=550
  const c=body.getContext('2d')
  c.scale(500,500);c.translate(.55,.5)
  c.drawImage(contact,-.42,.16,.93,.4)
  bombBody(c,.78,design)
  return grounded[design]=body
}

// Bomb fuses remain legible above the blast and fragment layers.
function bomb(c,b,t,x,y,full,mine,design,lift=0){
  const left=Math.max(1,b.at-t),urgent=!b.remote&&left<=WARNING_TICKS
  if(b.disguise&&!mine&&!urgent){card(c,b.disguise,x,y+(full ? .035*Math.sin(t*.1) : 0));return}
  const size=urgent&&full ? .83+.045*Math.cos(t*.55) : .78
  if(urgent)c.drawImage(warning,x-.69,y-lift-.65,1.38,1.38)
  if(lift){
    c.drawImage(contact,x-.42,y+.16,.93,.4)
    y-=lift
    c.save();c.translate(x,y);bombBody(c,size,design);c.restore()
  }else{
    const scale=size/.78
    c.drawImage(groundedBomb(design),x-.55*scale,y-.5*scale,1.1*scale,1.1*scale)
  }
  if(design&&!urgent)label(c,design===1?'★':'ϟ',x,y+.05,.36)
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
  if(urgent){
    circle(c,x,y+.05,.293,'#221108df')
    label(c,(Math.ceil(left/6)/10).toFixed(1).replace('.',','),x,y+.075,.375)
  }
}
function playerBase(c,marked,top){
  c.drawImage(contact,-.46,.08,.98,.46)
  if(!marked)return
  const rim=c.createLinearGradient(0,-.5,0,.5)
  rim.addColorStop(0,'#fffada');rim.addColorStop(.55,'#fff6b8');rim.addColorStop(1,'#ffb431')
  ring(c,0,0,.465,rim,.057)
  c.beginPath();c.moveTo(-.145,top*1.32);c.lineTo(.145,top*1.32);c.lineTo(0,top*.92);c.closePath()
  c.lineWidth=.066;c.strokeStyle='#39200a';c.stroke();c.fillStyle='#ffed8a';c.fill()
}

// The upper-right rim stays clear of the timer below and the team badge on the left.
function plantMarker(c,x,y,mark,size){
  const pending=mark==='pending',placed=mark==='placed'
  c.save();c.translate(x+.34,y-.33)
  const r=Math.max(.15,Math.min(.24,7/size))
  c.scale(r,r)
  c.lineCap='round';c.lineJoin='round'
  if(pending){
    ring(c,0,0,.8,'#ffecaf',.33,Math.PI)
  }else{
    circle(c,0,0,1.08,'#ffe7a4')
    circle(c,0,0,.91,placed?'#086450':'#9e3020')
    line(c,placed?[[-.5,0],[-.15,.39],[.52,-.4]]:[[-.5,0],[.5,0]],'#fff9e2',.29)
  }
  c.restore()
}

// A frozen sample uses the same art, scale and compositing order as a match.
export function drawPreview(canvas,p={},avatar){
  avatar??=Number(document.querySelector('#characters [aria-pressed=true]')?.dataset.avatar??0)
  canvas.dataset.avatar=avatar
  const c=canvas.getContext('2d'),scale=canvas.width/6
  c.save();c.translate(-scale/2,canvas.height/2-1.5*scale);c.scale(scale,scale)
  c.lineJoin='round';c.lineCap='round'
  paintSurface(c,7,3,0,plank)
  const event={kind:'blast',owner:0,k:10,paths:[[10,9],[10,11]],t:0}
  const scene={w:7,events:[event],players:[{blastStyle:p.blast}]}
  const age=.125
  blast(c,event,scene,age,true)
  illuminate(c,scene,age*RATE,true)
  bomb(c,{k:8,at:90},0,1.35,1.5,true,true,p.bomb)
  c.translate(5.65,1.56)
  playerBase(c,p.mark!==false,-.54)
  animal8(c,avatar,0,-.035,.88,4)
  c.restore()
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
  const floor=document.createElement('canvas'),base=document.createElement('canvas')
  let scale=0,size=0,layout,cache,stains,stainKey,rim=0
  let crate,post,pad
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
    const tag=[s.w,s.h,rim,scale].join('/')
    if(layout!==tag){
      layout=tag
      canvas.width=base.width=floor.width=scale*w
      canvas.height=base.height=floor.height=scale*h
      cache=stains=stainKey=null
      pad=Math.ceil(scale*.34)
      paintFloor(s)
      crate=obstacle(0)
      post=obstacle(1)
    }
    canvas.style.width=size*w+'px';canvas.style.height=size*h+'px'
    return panels?Math.floor((width-size*w)/2)-32:0
  }
  function paintFloor(s){
    const g=floor.getContext('2d');g.scale(scale,scale)
    g.translate(rim,rim)
    paintSurface(g,s.w,s.h,rim,plank)
  }
  // Bake each shadow once at the board's pixel scale. Keep its soft edges
  // outside the cell, including where two adjacent objects overlap.
  function obstacle(index){
    const tile=document.createElement('canvas')
    tile.width=tile.height=scale+2*pad
    const g=tile.getContext('2d')
    g.translate(pad,pad);g.scale(scale,scale)
    g.shadowColor='#220b04ac';g.shadowBlur=scale*.095;g.shadowOffsetX=scale*.05;g.shadowOffsetY=scale*.09
    if(index===1)sprite(g,1,.5,.46,.88,.97)
    else sprite(g,0,.5,.474,.94,.98)
    return tile
  }
  function background(s){
    if(cache===s.grid)return
    cache=s.grid;stainKey=null
    const g=base.getContext('2d')
    g.drawImage(floor,0,0)
    for(let k=0;k<s.grid.length;k++){
      const obj=s.grid[k],x=(k%s.w+rim)*scale,y=(Math.floor(k/s.w)+rim)*scale
      if(obj==='#'||obj==='+'||obj==='E')g.drawImage(obj==='#'?post:crate,x-pad,y-pad)
      if(obj==='X'){
        g.save();g.scale(scale,scale);g.translate(rim,rim)
        closedCell(g,s,k,k%s.w,Math.floor(k/s.w))
        g.restore()
      }
    }
  }
  function draw(s,id,dt,prefs,dir,plantMark){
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
    for(const [k,g] of Object.entries(s.gates)){
      c.save();c.translate(k%s.w+.5,Math.floor(k/s.w)+.5);gate(c,g,frozen,full);c.restore()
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
        // Extrapolate animation, never a transition to safety. Otherwise a
        // late frame shows smoke followed by fire on the next live snapshot.
        const hold=s.phase==='play'&&s.t<e.t+FIRE&&t>=e.t+FIRE&&s.fire.includes(e.k)
        blast(c,e,s,hold?(FIRE-1)/RATE:age,full)
      }
      if(e.kind==='crack'&&full&&age<.45)crack(c,e,s,age)
    }
    illuminate(c,s,t,full)
    for(const b of s.bombs){
      const pushed=full&&s.events.findLast(e=>e.kind==='push'&&e.k===b.k&&t-e.t<(e.frames||7))
      const f=pushed?1-(t-pushed.t)/(pushed.frames||7):0
      const x=b.k%s.w+.5,y=Math.floor(b.k/s.w)+.5
      const lift=pushed?.jump ? .8*Math.sin(f*Math.PI) : 0
      const bx=pushed?x+(pushed.from%s.w+.5-x)*f:x
      const by=pushed?y+(Math.floor(pushed.from/s.w)+.5-y)*f:y
      const owner=s.players[b.owner]
      bomb(c,b,frozen,bx,by,full,owner.id===id,owner.bombStyle,lift)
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
        const bombs=s.bombs.filter(b=>!concealed(b,p.slot,frozen))
        const b=bombs.find(b=>b.k===next(s,cell(s,v),dir))
        if(b)for(const k of route({...s,bombs},b.k,dir,4,true))circle(c,k%s.w+.5,Math.floor(k/s.w)+.5,.088,'#fff39c')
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
      playerBase(c,mine&&globalThis.lcPersonal?.mark!==false,y<.7 ? .54 : -.54)
      const moving=p.dir>=0&&s.phase==='play'&&s.t>=0
      if(moving&&full){
        c.translate(0,-Math.abs(Math.sin(t*.22))*.066)
        c.rotate(.1*Math.sin(t*.22)+DX[p.dir]*.13)
      }
      if(!p.online||p.curse==='ghost')c.globalAlpha=.54
      const panic=full&&((p.carrying&&s.hot.at-t<120)||s.bombs.some(b=>!b.remote&&b.at-t<45&&
        !concealed(b,mine?p.slot:null,frozen)&&Math.hypot(b.k%s.w-v.x,Math.floor(b.k/s.w)-v.y)<1.6))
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
        bombSprite(c,p.bombStyle,x+.26,y+.1,.57,.72)
        label(c,String(Math.ceil(left/60)),x+.26,y+.17,.36)
        ring(c,x+.26,y+.17,.32,'#fff285',.042,tau*left/540)
      }
      for(let j=0;j<p.lives;j++){
        const a=(full?t*.054:0)+j*Math.PI
        woodHeart(c,x+.44*Math.cos(a),y-.09+.36*Math.sin(a))
      }
      if(mine&&plantMark)plantMarker(c,x,y,plantMark,size)
      const under=s.bombs.find(b=>b.k===cell(s,p))
      if(under&&concealed(under,mine?p.slot:null,frozen))continue
      if(under?.remote)drawItem(c,'remote',x+.28,y+.21,.43)
      else if(under){
        const small=size<32
        circle(c,x+.29,y+.24,small ? .26 : .19,'#a5120b')
        label(c,(Math.max(1,Math.ceil((under.at-frozen)/6))/10).toFixed(1).replace('.',','),x+.29,y+.24,small ? .31 : .21)
      }
    }
    // Keep the direction and cooldown readable even with a toy on the plate.
    for(const [key,g] of Object.entries(s.gates)){
      const k=Number(key)
      // Real cards and decoys must give the same clue. Never expose a hidden player.
      if((s.items[k]&&!s.fire.includes(k))||s.bombs.some(b=>b.k===k)||
          s.players.some(p=>p.alive&&(p.id===id||p.curse!=='ghost')&&cell(s,p)===k)){
        c.save();c.translate(k%s.w+.21,Math.floor(k/s.w)+.78)
        const zoom=size<32 ? .69 : .55
        c.scale(zoom,zoom);gate(c,g,frozen,full);c.restore()
      }
    }
    if(rim)spirits(c,s,id,t,full)
  }
  return {draw,resize}
}
