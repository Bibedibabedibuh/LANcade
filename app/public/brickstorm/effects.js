import {W} from './pieces.js'
import {draw} from './render.js'
const canvas=document.getElementById('trails'),g=canvas.getContext('2d')
const reduced=globalThis.LANcadeMotion
const viewAnimations=new Set()
export function cancelViewChange(){
  for(const a of viewAnimations)a.cancel()
  viewAnimations.clear()
}
reduced.addEventListener('change',cancelViewChange)
window.addEventListener('resize',cancelViewChange)

function animate(el,frames,duration,delay=0,cleanup){
  const a=el.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.36,0,.24,1)'})
  viewAnimations.add(a)
  a.onfinish=a.oncancel=()=>{
    viewAnimations.delete(a)
    cleanup?.()
  }
}
export function fadeIn(el,delay=0){
  if(!reduced.matches)animate(el,[{opacity:0},{opacity:1}],330,delay)
}

// Read geometry once, just before a layout change. Keep the actual game
// canvases live, including their pointer hit areas, throughout the move.
export function prepareViewChange(moving,outgoing,player){
  if(reduced.matches)return
  const positions=moving.map(el=>[el,el.getBoundingClientRect()])
  const exits=outgoing.map(c=>[c,c.getBoundingClientRect(),getComputedStyle(c.parentElement).opacity])
  return ()=>{
    for(const [el,from] of positions){
      const to=el.getBoundingClientRect()
      if(!from.width||!to.width)continue
      const dx=from.x-to.x+(from.width-to.width)/2
      const dy=from.y-to.y+(from.height-to.height)/2
      const scale=el.id==='center'?from.width/to.width:1
      if(dx||dy||scale!==1)animate(el,[{transform:`translate(${dx}px,${dy}px) scale(${scale})`},{transform:'none'}],540)
    }
    // Fade only detached canvases. No duplicate buttons or stale hit areas.
    for(const [c,{x,y,width,height},opacity] of exits){
      if(!width||c.isConnected)continue
      Object.assign(c.style,{position:'fixed',left:x+'px',top:y+'px',width:width+'px',height:height+'px',
        objectFit:'contain',pointerEvents:'none',opacity:'0'})
      c.setAttribute('aria-hidden','true')
      document.getElementById('play').append(c)
      // Only a player actually knocked out gets a fracture, never a live
      // spectator target that just left the featured pair.
      const p=player(c.dataset.id)
      const removed=p?.out&&p.loss<1
      if(removed)draw(c,{...p,lossMs:300})
      animate(c,[{opacity},{opacity:0}],removed?300:210,0,()=>c.remove())
    }
  }
}

export function prepareDuel(portrait,player){
  const moving=portrait?['center']:['center','stats','preview','playingRanks']
  const change=prepareViewChange(moving.map(id=>document.getElementById(id)),
    [...document.querySelectorAll('#arena .rival canvas')],player)
  if(!change)return
  return ()=>{
    change()
    const fade=portrait?['east','finalName','stats','preview','playingRanks']:['east','finalName']
    for(const id of fade)fadeIn(document.getElementById(id),210)
  }
}

let flight=[],frame=0
export function clearFlights(){
  flight=[]
  cancelAnimationFrame(frame);frame=0
  g.clearRect(0,0,canvas.width,canvas.height)
}
export function collectLight(pickup,field,slots){
  if(reduced.matches||!pickup.slots.length)return
  const box=field.getBoundingClientRect(),size=box.width/W
  pickup.slots.forEach((slot,i)=>{
    const cell=pickup.cells[i],target=slots.children[slot].getBoundingClientRect()
    const x=box.left+(cell%W+.5)*size,y=box.top+(Math.floor(cell/W)+.5)*size
    flight.push({x,y,dx:target.left+target.width/2-x,dy:target.top-y,
      alpha:.95,color:'#32faff',duration:520,at:performance.now()})
  })
  if(!frame)frame=requestAnimationFrame(paint)
}
function paint(now){
  if(reduced.matches)return clearFlights()
  if(canvas.width!==innerWidth||canvas.height!==innerHeight){
    canvas.width=innerWidth;canvas.height=innerHeight
  }
  g.clearRect(0,0,canvas.width,canvas.height)
  flight=flight.filter(s=>now-s.at<s.duration+200)
  for(const {x,y,dx,dy,color,at,duration,alpha} of flight){
    const t=Math.max(0,(now-at)/duration)
    if(t<1){
      for(let j=12;j>=0;j--){
        const f=Math.max(0,t-j*.021),size=8-j*.55
        g.fillStyle=j<2?'#fff':j>6?'#168dff':color
        g.globalAlpha=alpha*(1-j/14)
        const arc=Math.sin(f*Math.PI)
        const px=x+dx*f+Math.sign(dx)*30*arc,py=y+dy*f-42*arc
        g.fillRect(Math.round(px-size/2),Math.round(py-size/2),size,size)
        if(!j){
          g.fillRect(px-1,py-8,2,16)
          g.fillRect(px-8,py-1,16,2)
        }
      }
    }else{
      const k=(t-1)*duration/200
      g.globalAlpha=alpha*(1-k);g.fillStyle=color
      const radius=k*24,size=3
      for(let j=0;j<20;j++)g.fillRect(x+dx+Math.cos(j*2.4)*radius,y+dy+Math.sin(j*2.4)*radius,size,size)
    }
  }
  g.globalAlpha=1
  frame=flight.length?requestAnimationFrame(paint):0
}
