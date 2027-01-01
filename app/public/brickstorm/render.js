import {spritesFor,piece,magicCore} from './art.js'
import {shapes,W,H,CORE,LOCK_MS,PICKUP_MS,LOSS_MS,CLEAR_MS,BLAST_RADIUS,SETTLE_RADIUS,RISE_MS,TRAIL_MS} from './pieces.js'
import {dropTrail,placement,breakTile,knockout} from './piece-vfx.js'
import {drawRoundEffects} from './round-vfx.js'
import {drawOpening} from './phase-vfx.js'
import {drawClear,fallingRows} from './row-clear.js'
import {drawClearRewards} from './clear-vfx.js'
import {drawWeather} from './weather.js'
import {drawChaos} from './chaos-vfx.js'
import {drawPowers,drawLaser,fallingHazard,queueEffect} from './power-vfx.js'
import {tileDetail} from '../personal-preview.js'
const reduce=globalThis.LANcadeMotion

export function drawPreview(canvas,pref){
  const g=canvas.getContext('2d'),s=56
  g.save()
  g.imageSmoothingEnabled=false
  g.fillStyle='#0a102d';g.fillRect(0,0,canvas.width,canvas.height)
  g.translate(20,0)
  if(pref.grid!==2){
    g.fillStyle=pref.grid===1?'#6075ac':'#8caaff23'
    for(let i=0;i<=W;i++)g.fillRect(i*s,0,1,canvas.height)
    for(let i=1;i<3;i++)g.fillRect(-20,i*s,canvas.width,1)
  }
  // Sample the chosen trail without animating the settings panel.
  dropTrail(g,s,{type:3,rotation:2,x:1,y:-4,end:1},TRAIL_MS*.6,pref.fxMode===1)
  for(const [type,x,y] of [[3,1,1],[4,6,0]]){
    for(const [dx,dy] of shapes[type][2].cells){
      const a=(x+dx)*s,b=(y+dy)*s
      if(pref.ghost!==false&&type===4)ghost(g,a,b+s,s)
      g.drawImage(spritesFor(s,pref.blockStyle)[type],a,b,s,s)
      tileDetail(g,pref,a,b,s,type)
    }
  }
  g.restore()
}
function ghost(g,left,top,s){
  g.fillStyle='#8de5ff1f'
  g.fillRect(left+2,top+2,s-4,s-4)
  g.strokeStyle='#a2e8ffdd';g.lineWidth=3
  g.strokeRect(left+2,top+2,s-4,s-4)
}
// Retain one opaque backing at the primary field’s native size.
let well
function backdrop(g,c,grid){
  if(well?.width!==c.width||well.height!==c.height||well.grid!==grid){
    well=document.createElement('canvas')
    well.width=c.width;well.height=c.height;well.grid=grid
    const bg=well.getContext('2d'),s=c.width/W
    const color=bg.createLinearGradient(0,0,0,c.height)
    color.addColorStop(0,'#142146')
    color.addColorStop(.52,'#0a102d')
    color.addColorStop(1,'#180f35')
    bg.fillStyle=color;bg.fillRect(0,0,c.width,c.height)
    const inset=bg.createLinearGradient(0,0,c.width,0)
    for(const i of [0,1]){
      inset.addColorStop(i,'#03041fc9')
      inset.addColorStop(i ? .91 : .09,'#03041f00')
    }
    bg.fillStyle=inset;bg.fillRect(0,0,c.width,c.height)
    if(grid!==2){
      for(let i=1;i<H;i++){
        bg.fillStyle=grid===1?'#6075ac':'#8caaff23'
        bg.fillRect(0,i*s,c.width,1)
        if(i<W)bg.fillRect(i*s,0,1,c.height)
        if(i%5===0){
          bg.fillStyle='#82d5ff'
          bg.fillRect(0,i*s-1,5,3);bg.fillRect(c.width-5,i*s-1,5,3)
        }
      }
    }
  }
  g.drawImage(well,0,0)
}

// Keep only the identity of the pixels already on each canvas.
const canvases=new WeakMap()
function canvasState(c){
  let state=canvases.get(c)
  if(!state){
    state={}
    canvases.set(c,state)
    c.addEventListener('contextrestored',()=>{state.key=null})
  }
  return state
}
function staticRival(p){
  return p.opening==null&&!p.out&&!p.rise&&!p.virusCell&&!p.flash&&!p.blast&&!p.pickup&&!p.beam&&
    !p.chaos&&!p.incoming&&!p.reflect&&!p.anchor&&!p.blackout&&!p.fever&&!p.chance&&
    p.finalTime==null&&p.riseIn==null&&p.core<0&&
    !Object.keys(p.anim).length&&!Object.keys(p.effects).length
}
export function draw(c,p,main=false,aim=-1){
  const cache=canvasState(c)
  if(cache.frame){cancelAnimationFrame(cache.frame);cache.frame=0}
  const age=p.flash?CLEAR_MS-p.flash.time:CLEAR_MS
  const left=p.out?(1-(p.loss??1))*(p.lossMs||LOSS_MS):
    Math.max(p.flash?.tiles?p.flash.time:0,p.anim.perfect||0,p.anim.streak||0,p.anim.counter||0,
      p.trail?p.anim.drop:0,p.landed?p.anim.land:0)
  // Interpolate the large boards between 40 ms snapshots. Network time can
  // advance the effect, but a delayed packet must never rewind the sweep.
  if(!left||reduce.matches||!c.isConnected||c.width<240&&!p.out){
    cache.clear=null
    return paint(c,p,main,aim,cache,age)
  }
  const now=performance.now()
  const key=p.id+'|'+p.lines+'|'+p.pieces+'|'+p.out
  if(cache.clear!==key){
    cache.clear=key
    cache.end=now+left
  }else cache.end=Math.min(cache.end,now+left)
  function frame(){
    const delta=performance.now()+left-cache.end
    paint(c,p,main,aim,cache,age+delta,delta)
    cache.frame=delta<left&&c.isConnected&&!reduce.matches?requestAnimationFrame(frame):0
  }
  frame()
}
function paint(c,p,main,aim,cache,age,delta=0){
  const pref=globalThis.lcPersonal||{}
  const finished=p.out&&((p.loss??1)>=1||reduce.matches)
  const key=finished?['out',p.id,main,c.width,c.height,reduce.matches,pref.blockStyle,pref.grid].join('|'):!main&&aim<0&&staticRival(p)
    ?[p.id,p.x,p.y,p.rotation,p.type,p.critical,c.width,c.height,pref.symbols,pref.blockStyle].join('|')
    :null
  if(key&&cache.key===key&&cache.grid===p.grid)return
  cache.key=null
  const g=c.getContext('2d'),s=c.width/W
  const motion=!reduce.matches
  const full=pref.fxMode===1
  const now=motion?performance.now()/1000:0
  const a=p.anim
  const impact=!p.out&&Math.max(p.blast?.time/420||0,a.dynamite/500||0)
  c.style.transform=main&&full&&motion&&impact?'translate('+Math.sin(now*104)*impact*5+'px,'+Math.cos(now*85)*impact*4+'px)':''
  c.classList.toggle('danger',p.critical&&!p.out)
  c.classList.toggle('shield',!!p.effects.Schild&&!p.out)
  c.classList.toggle('reflect',!!p.reflect&&!p.out)
  const sprites=spritesFor(s,pref.blockStyle)
  if(main)backdrop(g,c,pref.grid)
  else{
    g.fillStyle='#0a0c26'
    g.fillRect(0,0,c.width,c.height)
  }
  const data=atob(p.grid)
  if(p.out){
    const loss=motion?Math.min(1,(p.loss??1)+delta/(p.lossMs||LOSS_MS)):1
    const seed=p.id.charCodeAt(0)+p.id.charCodeAt(p.id.length-1)
    if(loss<1||!motion)for(let i=0;i<data.length;i++){
      const id=data.charCodeAt(i)&(CORE-1)
      if(id)breakTile(g,s,sprites[id],i%W,Math.floor(i/W),motion?loss:0,seed)
    }
    knockout(g,loss,main,motion,full)
    if(finished){cache.key=key;cache.grid=p.grid}
    return
  }
  if(motion&&a.drop&&p.trail)dropTrail(g,s,p.trail,a.drop-delta,full)
  const cores=[]
  const block=(id,x,y)=>{
    g.drawImage(sprites[id&(CORE-1)],x*s,y*s,s,s)
    tileDetail(g,pref,x*s,y*s,s,id&(CORE-1))
    if(id&CORE)cores.push([x,y])
  }
  const rise=p.rise&&motion?p.rise.count*(p.rise.time/RISE_MS)**2:0
  const clearing=p.flash&&age<CLEAR_MS
  const falling=clearing&&motion&&!rise&&fallingRows(p.flash,age)
  for(let i=0;i<data.length;i++){
    const id=data.charCodeAt(i)
    if(!id)continue
    const row=Math.floor(i/W)
    let x=i%W,y=falling?falling[row]:row+rise
    if(p.virusCell?.x===x&&p.virusCell.y===y){
      if(motion)y*=1-(p.virusCell.time/270)**2
      fallingHazard(g,p.virusCell,x,y,s,motion)
      continue
    }
    block(id,x,y)
  }
  const reward=a.streak||a.perfect||a.counter
  const landed=a.land&&p.landed
  if(clearing||reward||landed){
    // Keep the new piece in front of the previous clear. Exclude the
    // translucent landing cells too, so sparks cannot fill the outline.
    g.save()
    if(main&&pref.ghost!==false&&p.y!==p.ghost){
      g.beginPath()
      g.rect(0,0,c.width,c.height)
      for(const [x,y] of shapes[p.type][p.rotation].cells)g.rect((p.x+x)*s,(p.ghost+y)*s,s,s)
      g.clip('evenodd')
    }
    if(landed)placement(g,s,landed,a.land-delta,!!p.trail,motion,data,full)
    if(reward)drawClearRewards(g,p,motion,delta,full)
    if(clearing)drawClear(g,s,p.flash,age,motion,full&&c.width>=240,pref)
    g.restore()
  }
  if(!p.out){
    // Keep the live piece and its landing outline above power-up particles.
    drawRoundEffects(g,p,motion,rise,full)
    if(p.chaos)drawChaos(g,p,motion,full)
    drawPowers(g,p,motion,now,full)
    if(p.opening>=0&&p.opening!=null)drawOpening(g,p.opening,p.showCount,motion,full)
    const grounded=main&&p.y===p.ghost&&!p.effects.Frost
    const t=Math.min(1,(p.lock||0)/LOCK_MS)
    const pulse=motion ? .17*Math.sin(Math.PI*Math.min(1,t*1.65))**2:0
    const glow=.09+pulse+.48*t**3
    for(const [i,[x,y]] of shapes[p.type][p.rotation].cells.entries()){
      if(main&&pref.ghost!==false&&p.y!==p.ghost){
        // The landing marker represents the *settled* grid even while a row
        // above it is falling through that position. Keep the outline legible.
        if(falling){
          const left=(p.x+x)*s,top=(p.ghost+y)*s
          g.drawImage(well,left,top,s,s,left,top,s,s)
        }
        ghost(g,(p.x+x)*s,(p.ghost+y)*s,s)
        if(i===p.core)magicCore(g,(p.x+x+.2)*s,(p.ghost+y+.2)*s,s*.6)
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
  // Embedded cores pulse even when neither the grid nor the piece has moved.
  if(key&&!cores.length){cache.key=key;cache.grid=p.grid}
  for(const [x,y] of cores)magicCore(g,x*s,y*s,s)
  if(p.blast){
    const {x,y,time}=p.blast
    const t=1-time/420
    const cx=(x+.5)*s,cy=(y+.5)*s,scale=s*(motion?1-(1-t)**4:1)
    g.save()
    for(const radius of [BLAST_RADIUS,SETTLE_RADIUS]){
      const outer=radius===SETTLE_RADIUS
      g.globalAlpha=(outer ? .75 : 1)*(1-t*t)
      g.lineWidth=Math.max(1,s*(outer ? .05 : .085))
      g.strokeStyle=outer?'#ffb541':'#fff5b0'
      if(outer)g.setLineDash([s*.24,s*.16])
      g.beginPath();g.arc(cx,cy,radius*scale,0,Math.PI*2);g.stroke()
    }
    g.restore()
  }
  if(p.pickup&&motion&&full){
    const t=(PICKUP_MS-p.pickup.time)/720
    if(t<1)for(const at of p.pickup.cells)coreBurst(g,s,at,t)
  }
  if(p.effects.Nebel||p.effects.Frost)drawWeather(g,p.effects,motion)
  if(p.beam||aim>=0)drawLaser(g,p,motion,aim)
  // A high handicap can put the landing outline right under the numeral.
  if(p.opening<0)drawOpening(g,p.opening,p.showCount,motion,full)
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
export function queue(c,types,position=1,core=-1,sideways=false,player){
  const cache=canvasState(c)
  const {next,blockStyle=0}=globalThis.lcPersonal||{}
  const limit=[5,3,1][next]??5
  const width=sideways?600:120
  if(c.width!==width){c.width=width;c.height=sideways?72:360;cache.key=null}
  const visible=player?.blackout?[]:types.slice(0,limit)
  const accent=player?.blackout?'off':player?.anim?.boulder?'rock':player?.anim?.mutate?'dna':''
  const key=core>=0&&position<=visible.length?null:[c.width,c.height,blockStyle,accent,...visible].join('|')
  if(key&&cache.key===key)return
  const g=c.getContext('2d')
  g.clearRect(0,0,c.width,c.height)
  visible.forEach((type,i)=>piece(g,type,sideways?60+i*120:60,sideways?36:36+i*72,type===11?22:24,0,i+1===position?core:-1,blockStyle))
  if(accent){
    g.save()
    queueEffect(g,player,sideways,visible)
    g.restore()
  }
  cache.key=key
}
