import {COMBO_FX_MS,PERFECT_FX_MS,COUNTER_FX_MS} from './pieces.js'
import {W,H,S,TAU,clamp,hash,glow,line,shape,ring,sides,star} from './vfx-art.js'

// A short chain of interlocking neon links grows with the streak. Keep it
// above the usual pile and away from the crown and the incoming row gauge.
function streak(g,t,count){
  const n=Math.min(6,count),hot=count>=4
  const color=hot?'#ff477c':'#d876ff',light=hot?'#ffdc90':'#ffd3ff'
  const y=H*.37-66*t
  sides(g,()=>{
    const reach=clamp(t*3)*185
    const front=y+118-reach
    line(g,color+'88',3,4,y+125,4,front)
    glow(g,4,front,38,color)
    star(g,5,front,13,light)
    for(let i=0;i<n;i++){
      const u=clamp(t*5-i*.21)
      if(!u)continue
      const x=21+4*Math.sin(i*2.7-t*9),cy=y+(n-1-2*i)*12
      const zoom=1-(1-u)**3+.18*Math.sin(u*Math.PI)
      g.save()
      g.translate(x,cy);g.scale(zoom,zoom)
      g.rotate((i%2?1:-1)*.52)
      glow(g,0,0,29,color)
      for(const [w,c] of [[11,'#461569'],[7,color],[2.5,'#fff6ff']]){
        g.beginPath()
        g.roundRect(-8,-15,16,30,8)
        g.lineWidth=w;g.strokeStyle=c;g.stroke()
      }
      g.restore()
      if(i===n-1)star(g,x+10,cy-10,11,light)
    }
    for(let i=0;i<10;i++){
      const x=6+hash(i+1)*42,cy=y+118-((hash(i)+t)%1)*210
      line(g,i%2?light:color,1.8,x,cy,x,cy+4+hash(i+4)*13)
    }
  })
}

function jewel(g,x,y){
  glow(g,x,y,48,'#ffb61a')
  g.save()
  g.translate(x,y)
  shape(g,'#632b35',-23,-6,-12,-20,12,-20,23,-6,0,23)
  shape(g,'#fff1a1',-20,-6,-10,-17,10,-17,20,-6,0,19)
  shape(g,'#ff9b0c',-20,-6,20,-6,0,19)
  shape(g,'#fffad4',-9,-6,9,-6,0,19)
  shape(g,'#ffffff',-9,-6,0,-17,9,-6)
  line(g,'#fff',1.8,-20,-6,20,-6)
  star(g,11,-14,10,'#ffffff')
  g.restore()
}

// Gold light climbs from the last playable row. Only the side channels
// carry confetti, so a quick hard drop still has an unobstructed path.
function perfect(g,t,h,compact){
  const rise=1-(1-clamp(t*1.6))**3
  const top=h-(h-52)*rise
  sides(g,()=>{
    const beam=g.createLinearGradient(0,0,compact?32:78,0)
    beam.addColorStop(0,'#ff9b12a6');beam.addColorStop(1,'#ffb20e00')
    g.fillStyle=beam;g.fillRect(0,top,W/2,h-top)
    line(g,'#ffdc62',2,3,top,3,h-14,15,h-2,W/2,h-2)
    line(g,'#fffbe1',2,7,top+4,7,h-20,21,h-6,75,h-6)
    glow(g,6,top,57,'#ffba19')
    star(g,7,top,17,'#ffffea')
    const y=h-(h*.47)*rise
    jewel(g,26,y)
    for(let i=0;i<3;i++){
      const d=32+i*12
      line(g,'#ffffbc',2,12,y-d,26,y-d-7,40,y-d)
      line(g,'#ffd44a',2,12,y+d,26,y+d+7,40,y+d)
    }
    for(let i=0;i<(compact?16:33);i++){
      const u=clamp((t-hash(i)*.27)*1.5)
      if(u<=0||u>=1)continue
      const x=7+(compact?38:80)*hash(i+51)*Math.sin(u*2.4)
      const cy=h-(h-25)*(1.76*u-u*u)*(.4+hash(i+22))
      const size=(3+hash(i+7)*6)*Math.sin(u*Math.PI)
      if(i%3===0)star(g,x,cy,size*1.6,'#fffed9')
      else{
        const dx=size*Math.cos(u*14+i)
        shape(g,i%2?'#ffce44':'#fff9b6',x-dx,cy-2,x+dx,cy-size,x+dx,cy+2,x-dx,cy+size)
      }
    }
  })
}

function counter(g,t,h,partial){
  const color=partial?'#ffb633':'#42ffd9',light=partial?'#ffefb5':'#affff4'
  const y=h*.78,hit=clamp((t-.18)*2.1)
  sides(g,()=>{
    const arc=48+hit*95
    line(g,color,3,2,y-arc,2,y+arc)
    for(const dir of [-1,1]){
      const cy=y+dir*arc
      star(g,4,cy,9,light)
      line(g,light,2,2,cy,11,cy-dir*10,11,cy-dir*24)
    }
    const x=29
    glow(g,x,y,62,color)
    ring(g,x,y,27,color,2,-1+t*TAU,3+t*TAU)
    ring(g,x,y,32,light,1.5,1.1-t*TAU,3.8-t*TAU)
    shape(g,color,x-20,y-16,x,y-23,x+20,y-16,x+17,y+7,x,y+25,x-17,y+7)
    shape(g,'#102748',x-16,y-13,x,y-19,x+16,y-13,x+13,y+5,x,y+19,x-13,y+5)
    shape(g,color+'50',x-16,y-13,x,y-19,x,y+19,x-13,y+5)
    if(partial)line(g,light,5,x-8,y,x+8,y)
    else{
      // Keep the checkmark readable on both sides.
      g.save()
      g.translate(x,y)
      if(g.getTransform().a<0)g.scale(-1,1)
      line(g,light,4,-10,-1,-3,6,10,-8)
      g.restore()
    }
    for(let i=0;i<14;i++){
      const u=clamp((t-.15-hash(i)*.16)*1.6)
      const dx=9+hash(i+14)*64
      const cy=y+(i%2?1:-1)*(24+u*(40+hash(i+9)*115))
      const px=9+u*dx
      if(u>0&&u<1)line(g,i%3?color:'#fffdf0',2,px,cy,px-4,cy+(i%2?-1:1)*(1-u)*16)
    }
  })
}

export function drawClearRewards(g,p,motion,delta=0,full=true){
  const a=p.anim
  const h=H-S*p.floor
  const busy=p.chaos||p.fever||p.riseIn!=null||p.chance||p.anchor||p.reflect||Object.keys(p.effects).some(k=>k!=='Schutz')
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  g.lineJoin=g.lineCap='round'
  function play(left,duration,strength,draw){
    if(left<=delta)return
    const t=motion?clamp(1-(left-delta)/duration):.52
    g.globalAlpha=strength*clamp((1-t)*4)*clamp(t*10+.22)*(full ? 1 : .68)
    draw(t)
  }
  if(a.streak&&p.combo>1)play(a.streak,COMBO_FX_MS,busy||a.perfect ? .68 : 1,t=>streak(g,t,p.combo))
  if(a.perfect)play(a.perfect,PERFECT_FX_MS,busy ? .82 : 1,t=>perfect(g,t,h,!full||busy||a.streak||a.counter))
  if(a.counter)play(a.counter,COUNTER_FX_MS,1,t=>counter(g,t,h,p.partialCounter))
  g.restore()
}
