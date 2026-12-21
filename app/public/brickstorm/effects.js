import {FLIGHT_MS} from './pieces.js'
const canvas=document.getElementById('trails'),g=canvas.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let last=0,flight=[],frame=0
export function clearFlights(){
  flight=[];last=0
  cancelAnimationFrame(frame);frame=0
  g.clearRect(0,0,canvas.width,canvas.height)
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
  for(const {x,y,dx,dy,color,at,duration,alpha} of flight){
    const t=Math.max(0,(now-at)/duration)
    if(t<1){
      for(let j=12;j>=0;j--){
        const f=Math.max(0,t-j*.021),size=14-j
        g.fillStyle=j<2?'#fff':color
        g.globalAlpha=alpha*(1-j/14)
        g.fillRect(Math.round(x+dx*f-size/2),Math.round(y+dy*f-75*Math.sin(f*Math.PI)-size/2),size,size)
      }
    }else{
      const k=(t-1)*duration/200
      g.globalAlpha=alpha*(1-k);g.fillStyle=color
      for(let j=0;j<20;j++)g.fillRect(x+dx+Math.cos(j*2.4)*k*56,y+dy+Math.sin(j*2.4)*k*56,6,6)
    }
  }
  g.globalAlpha=1
  frame=requestAnimationFrame(paint)
}
