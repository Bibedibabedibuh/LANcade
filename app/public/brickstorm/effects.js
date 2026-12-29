import {W} from './pieces.js'
const canvas=document.getElementById('trails'),g=canvas.getContext('2d')
const reduced=globalThis.LANcadeMotion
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
