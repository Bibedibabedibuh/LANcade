import {FLIGHT_MS,W} from './pieces.js'
const canvas=document.getElementById('trails'),g=canvas.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let last=0,flight=[],frame=0
export function clearFlights(){
  flight=[];last=0
  cancelAnimationFrame(frame);frame=0
  g.clearRect(0,0,canvas.width,canvas.height)
}
export function collectLight(pickup,field,slots){
  if(reduced.matches||!pickup.slots.length)return
  const box=field.getBoundingClientRect(),size=box.width/W
  pickup.slots.forEach((slot,i)=>{
    const cell=pickup.cells[i],target=slots.children[slot].getBoundingClientRect()
    const x=box.left+(cell%W+.5)*size,y=box.top+(Math.floor(cell/W)+.5)*size
    flight.push({core:true,x,y,dx:target.left+target.width/2-x,dy:target.top-y,
      alpha:.95,color:'#32faff',duration:520,at:performance.now()})
  })
  if(!frame)frame=requestAnimationFrame(paint)
}
export function launch(shots,locate){
  if(reduced.matches)return
  for(const shot of shots){
    if(shot.n<=last)continue
    last=shot.n
    const a=locate(shot.from),b=locate(shot.to)
    if(!a||!b)continue
    const start=a.getBoundingClientRect(),end=b.getBoundingClientRect()
    if(!start.width||!end.width)continue
    const x=start.x+start.width/2,y=start.y+start.height*.65
    flight.push({x,y,alpha:a.id==='field'||b.id==='field'?1:.4,dx:end.x+end.width/2-x,dy:end.y+end.height*.6-y,
      color:shot.item==='Tausch'?'#65f6ff':shot.item==='Störreihen'?'#ffa431':'#ff538e',
      duration:shot.item==='Störreihen'||shot.item==='Müll'?400:FLIGHT_MS,
      at:performance.now()})
  }
  if(flight.length&&!frame)frame=requestAnimationFrame(paint)
}
function paint(now){
  if(canvas.width!==innerWidth||canvas.height!==innerHeight){
    canvas.width=innerWidth;canvas.height=innerHeight
  }
  g.clearRect(0,0,canvas.width,canvas.height)
  flight=flight.filter(s=>now-s.at<s.duration+200)
  for(const {x,y,dx,dy,color,at,duration,alpha,core} of flight){
    const t=Math.max(0,(now-at)/duration)
    if(t<1){
      for(let j=12;j>=0;j--){
        const f=Math.max(0,t-j*.021),size=core?8-j*.55:14-j
        g.fillStyle=j<2?'#fff':core&&j>6?'#168dff':color
        g.globalAlpha=alpha*(1-j/14)
        const arc=Math.sin(f*Math.PI)
        const px=x+dx*f+(core?Math.sign(dx)*30*arc:0),py=y+dy*f-(core?42:75)*arc
        g.fillRect(Math.round(px-size/2),Math.round(py-size/2),size,size)
        if(core&&!j){
          g.fillRect(px-1,py-8,2,16)
          g.fillRect(px-8,py-1,16,2)
        }
      }
    }else{
      const k=(t-1)*duration/200
      g.globalAlpha=alpha*(1-k);g.fillStyle=color
      const radius=k*(core?24:56),size=core?3:6
      for(let j=0;j<20;j++)g.fillRect(x+dx+Math.cos(j*2.4)*radius,y+dy+Math.sin(j*2.4)*radius,size,size)
    }
  }
  g.globalAlpha=1
  frame=requestAnimationFrame(paint)
}
