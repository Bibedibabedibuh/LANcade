import {pilotColor} from './rules.js'
import {scoreAt} from './results.js'

const el=id=>document.getElementById(id)
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
let animation,resize
export function showRace({rows,report,time,settings,id}){
  cancelAnimationFrame(animation)
  resize?.disconnect()
  const canvas=el('rankPlot'),c=canvas.getContext('2d')
  const legend=el('racePilots'),duration=Math.max(.001,time)
  const {history,awards}=report,mode=settings.mode
  const raceEnd=awards.length?.81:1
  const points=history.map(([ms,...ranks])=>[Math.min(1,ms/1000/duration)*raceEnd,ranks])
  points.push([raceEnd,points.at(-1)[1]])
  // Give the individually revealed bonuses their own section of the axis.
  awards.forEach((_,i)=>{
    const ranks=[]
    for(const p of scoreAt(rows,mode,awards,i+1))ranks[p.slot]=p.rank
    points.push([raceEnd+(1-raceEnd)*(i+1)/awards.length,ranks])
  })
  // A change elsewhere in the field should not shorten this pilot's curve.
  const paths=[]
  for(const {slot} of rows)paths[slot]=points
    .filter(([t,ranks],i)=>!i||t===raceEnd||ranks[slot]!==points[i-1][1][slot])
    .map(([t,ranks])=>[t,ranks[slot]])
  let progress=0,selected=rows.find(p=>p.id===id)?.slot
  const places=mode==='team'?2:rows.length
  legend.replaceChildren()
  const buttons=new Map()
  for(const p of rows){
    const button=document.createElement('button'),rank=document.createElement('b')
    button.type='button'
    button.style.setProperty('--pilot',pilotColor(p))
    button.style.color=parent.PARTY?.playerInk?.(pilotColor(p))||pilotColor(p)
    button.append(rank,p.name)
    button.onclick=()=>{
      selected=selected===p.slot?undefined:p.slot
      draw()
    }
    legend.append(button)
    buttons.set(p.slot,{button,rank})
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight,scale=devicePixelRatio
    if(!w||!h)return
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    }
    c.setTransform(scale,0,0,scale,0,0)
    c.clearRect(0,0,w,h)
    const x=t=>30+(w-41)*t,y=r=>11+(r-1)*(h-39)/Math.max(1,places-1)
    c.font='600 12px Barlow, sans-serif'
    c.textAlign='right';c.textBaseline='middle'
    for(let i=1;i<=places;i++){
      c.fillStyle=i===1?'#ffcd76':'#afc1d5'
      c.fillText('#'+i,25,y(i))
      c.fillStyle=i===1?'#685031':'#20354b'
      c.fillRect(30,Math.round(y(i)),w-41,1)
    }
    const ticks=w<500?2:4
    for(let i=0;i<=ticks;i++){
      const u=x(raceEnd*i/ticks)
      c.fillStyle='#4b688745';c.fillRect(u,5,1,h-25)
      c.fillStyle='#94adc8'
      c.textAlign=i===ticks?'right':i===0?'left':'center'
      c.fillText(clock(duration*i/ticks),u,h-10)
    }
    if(awards.length){
      c.fillStyle='#ffb94311';c.fillRect(x(raceEnd),4,x(1)-x(raceEnd),h-24)
      c.fillStyle='#ffcc78';c.textAlign='center'
      c.fillText('Bonus',x((1+raceEnd)/2),h-10)
    }
    let at=0
    while(at+1<points.length&&points[at+1][0]<=progress)at++
    const cursor=x(progress)
    c.fillStyle='#94dcff55';c.fillRect(cursor-1,4,1,h-23)
    const order=rows.slice().reverse().sort((a,b)=>Number(a.slot===selected)-Number(b.slot===selected))
    for(const p of order){
      const s=p.slot,focus=s===selected,rank=points[at][1][s]
      const entry=buttons.get(s)
      entry.button.setAttribute('aria-pressed',String(focus))
      if(entry.rank.textContent!=='#'+rank)entry.rank.textContent='#'+rank
      c.globalAlpha=focus||selected===undefined?1:.5
      c.fillStyle=c.strokeStyle=pilotColor(p)
      c.lineWidth=focus?3:1.75;c.lineJoin='round';c.lineCap='round'
      c.beginPath()
      const path=paths[s]
      let v=y(path[0][1])
      c.moveTo(x(0),v)
      for(let i=1;i<path.length;i++){
        const [t,place]=path[i],end=x(t),next=y(place)
        const span=Math.min(28,(end-x(path[i-1][0]))*.9)
        const start=end-span
        if(cursor<start)break
        c.lineTo(start,v)
        // Draw only the visible portion of the same cubic during replay.
        // Horizontal tangents keep every transition between the two ranks.
        const width=Math.min(cursor,end)-start
        const k=span>0?Math.min(1,width/span):1
        const rise=(next-v)*k*k
        const height=v+rise*(3-2*k)
        c.bezierCurveTo(start+width/3,v,start+2*width/3,v+rise,start+width,height)
        v=height
        if(cursor<end)break
      }
      c.lineTo(cursor,v);c.stroke()
      const radius=focus?4:3
      c.fillRect(cursor-radius,v-radius,radius*2,radius*2)
      c.globalAlpha=1
    }
    el('raceTime').textContent=progress===1?'Endstand':progress>raceEnd?'Bonus':clock(duration*progress/raceEnd)
  }
  function play(){
    cancelAnimationFrame(animation)
    const start=performance.now()
    function frame(now){
      progress=Math.min(1,Math.max(0,(now-start)/3400))
      draw()
      if(progress<1&&canvas.clientWidth)animation=requestAnimationFrame(frame)
    }
    frame(start)
  }
  resize=new ResizeObserver(draw)
  resize.observe(canvas)
  el('replayRanks').onclick=play
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){progress=1;draw()}
  else play()
}
