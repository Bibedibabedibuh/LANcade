import {spritesFor,palette,piece,magicCore} from './art.js'
import {shapes,W,H,CORE,LOCK_MS,PICKUP_MS,TRAIL_MS,CLEAR_MS,BLAST_RADIUS,SETTLE_RADIUS} from './pieces.js'
import {drawClear,fallingRows} from './row-clear.js'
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

// One fading light ribbon per occupied column, behind both the stack and ghost.
function dropTrail(g,s,{type,rotation,x,y,end},time){
  const shape=shapes[type][rotation],t=time/TRAIL_MS
  const bottom=(end+shape.h)*s
  const top=bottom-(end+shape.h-y)*s*t
  const light=g.createLinearGradient(0,top,0,bottom)
  light.addColorStop(0,'#'+palette[type]+'00')
  light.addColorStop(.88,'#'+palette[type]+'72')
  light.addColorStop(1,'#e1ffffc9')
  g.save()
  g.globalAlpha=Math.min(1,t*3)
  g.fillStyle=light
  for(let i=0;i<shape.w;i++){
    const left=(x+i)*s
    g.fillRect(left+1,top,s-2,bottom-top)
    g.fillRect(left+s*.18,top,s*.08,bottom-top)
    const start=top+(bottom-top)*((i*3+1)%5)/8
    g.fillRect(left+s*.81,start,s*.06,bottom-start)
  }
  g.restore()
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
  return !p.out&&!p.rise&&!p.virusCell&&!p.flash&&!p.blast&&!p.pickup&&!p.beam&&
    !p.incoming&&!p.reflect&&!p.fever&&p.core<0&&
    !Object.keys(p.anim).length&&!Object.keys(p.effects).length
}
export function draw(c,p,main=false,aim=-1){
  const cache=canvasState(c)
  if(cache.frame){cancelAnimationFrame(cache.frame);cache.frame=0}
  const age=p.flash?CLEAR_MS-p.flash.time:CLEAR_MS
  // Interpolate the large boards between 40 ms snapshots. Network time can
  // advance the effect, but a delayed packet must never rewind the sweep.
  if(!p.flash||!p.flash.tiles||p.out||reduce.matches||!c.isConnected||c.width<240){
    cache.clear=null
    return paint(c,p,main,aim,cache,age)
  }
  const now=performance.now()
  const key=p.id+'|'+p.lines
  if(cache.clear!==key){
    cache.clear=key
    cache.start=now-age
  }else cache.start=Math.min(cache.start,now-age)
  function frame(){
    const elapsed=performance.now()-cache.start
    paint(c,p,main,aim,cache,elapsed)
    cache.frame=elapsed<CLEAR_MS&&c.isConnected&&!reduce.matches?requestAnimationFrame(frame):0
  }
  frame()
}
function paint(c,p,main,aim,cache,age){
  const pref=globalThis.lcPersonal||{}
  const key=!main&&aim<0&&staticRival(p)
    ?[p.id,p.x,p.y,p.rotation,p.type,p.critical,c.width,c.height,pref.symbols,pref.blockStyle].join('|')
    :null
  if(key&&cache.key===key&&cache.grid===p.grid)return
  cache.key=null
  const g=c.getContext('2d'),s=c.width/W
  const motion=!reduce.matches
  const now=motion?performance.now()/1000:0
  const a=p.anim
  const impact=Math.max(p.blast?.time/420||0,a.dynamite/500||0)
  c.style.transform=main&&motion&&impact?'translate('+Math.sin(now*104)*impact*5+'px,'+Math.cos(now*85)*impact*4+'px)':''
  c.classList.toggle('danger',p.critical&&!p.out)
  c.classList.toggle('shield',!!p.effects.Schild&&!p.out)
  c.classList.toggle('reflect',!!p.reflect&&!p.out)
  const sprites=spritesFor(s,pref.blockStyle)
  if(main)backdrop(g,c,pref.grid)
  else{
    g.fillStyle='#0a0c26'
    g.fillRect(0,0,c.width,c.height)
  }
  if(motion&&a.drop&&p.trail)dropTrail(g,s,p.trail,a.drop)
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
  const clearing=p.flash&&age<CLEAR_MS&&!p.out
  const falling=clearing&&motion&&!rise&&fallingRows(p.flash,age)
  for(let i=0;i<data.length;i++){
    let id=data.charCodeAt(i)
    if(!id)continue
    const row=Math.floor(i/W)
    let x=i%W,y=falling?falling[row]:row+rise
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
  if(p.fever&&motion&&!p.out){
    for(let i=0;i<24;i++){
      const size=s*(.05+.06*(i%3))
      g.fillStyle=i%3?'#fff5b4':'#ffb22b'
      g.fillRect(i%2?0:c.width-size,c.height-(now*5+i*3.71)%H*s,size,size)
    }
  }
  if(clearing){
    // Keep the new piece in front of the previous clear. Exclude the
    // translucent landing cells too, so sparks cannot fill the outline.
    g.save()
    if(main&&!p.out&&pref.ghost!==false&&p.y!==p.ghost){
      g.beginPath()
      g.rect(0,0,c.width,c.height)
      for(const [x,y] of shapes[p.type][p.rotation].cells)g.rect((p.x+x)*s,(p.ghost+y)*s,s,s)
      g.clip('evenodd')
    }
    drawClear(g,s,p.flash,age,motion,c.width>=240,pref)
    g.restore()
  }
  if(!p.out){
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
    g.fillStyle='rgba(255,198,58,'+time/1150+')'
    g.beginPath();g.arc(cx,cy,motion?t*4*s:BLAST_RADIUS*s,0,Math.PI*2);g.fill()
    for(const radius of [BLAST_RADIUS,SETTLE_RADIUS]){
      const outer=radius===SETTLE_RADIUS
      g.globalAlpha=(outer ? .75 : 1)*(1-t*t)
      g.lineWidth=Math.max(1,s*(outer ? .05 : .085))
      g.strokeStyle=outer?'#ffb541':'#fff5b0'
      if(outer)g.setLineDash([s*.24,s*.16])
      g.beginPath();g.arc(cx,cy,radius*scale,0,Math.PI*2);g.stroke()
    }
    g.restore()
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
  if(a.rescue&&motion){
    const t=1-a.rescue/900
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(5*s,0)
      for(let j=1;j<=20;j++)g.lineTo((5+Math.sin(j*17+i+Math.floor(now*20))*3)*s,j*s)
      g.strokeStyle=i===0?'#fff':'#66eaff';g.lineWidth=s*.12*(1-t);g.stroke()
    }
    debris(g,s,5,9,t,5)
  }
  if(a.dynamite&&motion)debris(g,s,5,H-p.floor-2,1-a.dynamite/500,5)
  if(p.beam||aim>=0){
    const x=(p.beam?.column??aim)*s,h=(H-p.floor)*s
    const energy=g.createLinearGradient(x,0,x+s,0)
    energy.addColorStop(0,'#ff175440');energy.addColorStop(.38,'#ff215fa0')
    energy.addColorStop(.5,'#ffb975');energy.addColorStop(.62,'#ff215fa0')
    energy.addColorStop(1,'#ff175440')
    g.save()
    g.globalAlpha=p.beam?p.beam.time/400:.65
    g.fillStyle=energy;g.fillRect(x,0,s,h)
    g.fillStyle='#ff5379'
    for(const dx of [0,s-2])g.fillRect(x+dx,0,2,h)
    g.fillStyle='#fff9cc'
    g.fillRect(x+s*.46,0,.08*s,h)
    for(let i=0;i<3;i++){
      const w=s*(.8-.22*i)
      for(const y of [i*3,h-3-i*3])g.fillRect(x+(s-w)/2,y,w,3)
    }
    g.restore()
  }
  if(p.out){
    g.save()
    if(motion)g.globalAlpha=Math.min(1,loss*3)
    g.fillStyle='#0c082e88';g.fillRect(0,0,c.width,c.height)
    g.restore()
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
function debris(g,s,x,y,t,width,magic=false,count=54){
  g.save();g.globalAlpha=Math.max(0,1-t*t)
  for(let i=0;i<count;i++){
    const u=Math.sin(i*17),v=Math.cos(i*43)
    g.fillStyle=(magic?sparks:fragments)[i%5]
    const dx=x+width*u+v*t*4,dy=y+t*(u*4-7)+9*t*t
    g.fillRect(Math.floor(dx*s),Math.floor(dy*s),s*.13,s*.13)
  }
  g.restore()
}
export function queue(c,types,position=1,core=-1,sideways=false){
  const cache=canvasState(c)
  const {next,blockStyle=0}=globalThis.lcPersonal||{}
  const limit=[5,3,1][next]??5
  const width=sideways?600:120
  if(c.width!==width){c.width=width;c.height=sideways?72:360;cache.key=null}
  const visible=types.slice(0,limit)
  const key=core>=0&&position<=visible.length?null:[c.width,c.height,blockStyle,...visible].join('|')
  if(key&&cache.key===key)return
  const g=c.getContext('2d')
  g.clearRect(0,0,c.width,c.height)
  visible.forEach((type,i)=>piece(g,type,sideways?60+i*120:60,sideways?36:36+i*72,type===11?22:24,0,i+1===position?core:-1,blockStyle))
  cache.key=key
}
