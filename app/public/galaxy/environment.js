import {W,H,waveDistance,warpDuration} from './rules.js'
import {bitmap,background,terrain} from './art.js'
import {drawGround} from './ground-art.js'
import {mapTop} from './sites.js'

function scene(c,w,time,scroll=w.scroll){
  background(c,w.stage,scroll,time)
  c.save()
  c.translate(0,mapTop(w.stage,w.scroll)-mapTop(w.stage,scroll))
  drawGround(c,w.ground,time,mapTop(w.stage,w.scroll),w.stage)
  c.restore()
}

// Each viewport follows a single pilot, including in spectator mode.
const views=new WeakMap()
const duration=1.05
function layers(){
  return {old:bitmap(W,H),a:bitmap(W,H),b:bitmap(W,H)}
}
function slide(c,img,d){
  c.drawImage(img,0,d)
  // Extend the top scanline into the newly exposed area.
  if(d)c.drawImage(img,0,0,W,1,0,0,W,d)
}
function warpTrails(c,t,strength){
  c.save()
  c.globalAlpha=strength
  c.fillStyle='#6222c52b'
  c.fillRect(0,0,W,H)
  for(let i=0;i<76;i++){
    const depth=(i*59%79)/79
    const x=(i*137+17)%W
    const y=Math.round(((i*97+t*(630+depth*540))%(H+145))-145)
    const len=Math.round((34+depth*105)*strength)
    c.fillStyle=i%3?'#ae85ff52':'#76dcff55'
    c.fillRect(x-1,y,3,len)
    c.fillStyle=i%3?'#decaffb5':'#cbffffbb'
    c.fillRect(x,y+Math.round(.44*len),1,Math.round(.56*len))
    c.fillStyle='#fbf6ff'
    c.fillRect(x,y+len,1,3)
  }
  c.restore()
}
export function environment(c,w,time){
  const prev=views.get(c)
  let fade=prev?.fade
  let buffers=prev?.buffers
  if(!prev||time<prev.time||w.slot!==prev.slot||w.sector<prev.sector)fade=null
  else if(w.stage!==prev.stage){
    buffers??=layers()
    scene(buffers.old,prev,prev.time)
    fade={start:null}
  }
  const jump=w.fx?.findLast(f=>f.pickup==='teleport'&&f.t<warpDuration)
  if(jump)buffers??=layers()
  const view={stage:w.stage,slot:w.slot,sector:w.sector,scroll:w.scroll,ground:w.ground,time,fade,buffers}
  views.set(c,view)
  if(fade&&fade.start===null){
    if(!terrain(w.stage).naturalWidth){c.drawImage(buffers.old.canvas,0,0);return 0}
    fade.start=time
  }
  if(fade&&time-fade.start>=duration)view.fade=fade=null
  if(!fade&&!jump){
    scene(c,w,time)
    return 1
  }
  const t=fade?(time-fade.start)/duration:1,mix=t*t*(3-2*t)
  const progress=jump?jump.t/warpDuration:1
  const warp=jump?Math.sin(Math.PI*progress)**2:0
  // The server awards the distance immediately. Ease the map through the
  // same stretch, leaving the collision layer and HUD at their live positions.
  const scroll=Math.max(0,w.scroll-waveDistance*(1-progress*progress*(3-2*progress)))
  let {a,b}=buffers
  scene(a,w,time,scroll)
  if(fade){
    a.globalAlpha=1-mix
    a.drawImage(buffers.old.canvas,0,0)
    a.globalAlpha=1
  }
  // Reuse two buffers for up to 64 vertical samples of scenery only.
  const blur=Math.max(Math.sin(Math.PI*t)**2,warp)
  for(let n=1;n<=(warp?32:16);n*=2){
    const dy=Math.round(blur*n)
    if(!dy)continue
    b.drawImage(a.canvas,0,0)
    b.globalAlpha=.5
    slide(b,a.canvas,dy)
    b.globalAlpha=1
    const swap=a;a=b;b=swap
  }
  c.drawImage(a.canvas,0,0)
  if(warp)warpTrails(c,progress,warp)
  return mix
}
