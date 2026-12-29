import {gateExit,GATE_LOCK} from './rules.js'
// The same carved pieces supply the board, scoreboard and guide.
const sheet=new Image()
sheet.src='./hud.webp'
const cuts={
  base:[35,36,273,271],bend:[336,44,280,250],button:[643,31,273,284],pad:[943,28,282,290],
  cup:[29,333,281,278],cog:[333,325,284,286],flags:[625,349,304,246],group:[939,322,298,295],
  fuse:[38,612,248,316],flame:[334,626,270,301],shoe:[610,670,333,221],sand:[975,626,224,291],
  walnut:[54,965,230,218],maple:[361,966,224,216],teal:[662,967,232,218],brass:[950,939,266,273]
}
export const woodReady=sheet.decode().then(()=>{
  // Slice once so the buttons and planks can scale independently in CSS.
  for(const [name,rect] of Object.entries(cuts)){
    if(name==='base'||name==='bend')continue
    const tile=document.createElement('canvas')
    tile.width=rect[2];tile.height=rect[3]
    tile.getContext('2d').drawImage(sheet,...rect,0,0,tile.width,tile.height)
    document.body.style.setProperty('--wood-'+name,'url('+tile.toDataURL('image/webp',.94)+')')
  }
})
// Interior grain, without the pre-cut rounded edge of the HUD plaques.
export function grain(c,finish,x,y,w,h){
  const [u,v,a,b]=cuts[finish]
  c.drawImage(sheet,u+22,v+22,a-44,b-44,x,y,w,h)
}
export function screw(c,x,y,size){
  c.drawImage(sheet,...cuts.brass,x-size/2,y-size/2,size,size)
}
export function gate(c,g,t,full=false){
  c.drawImage(sheet,...cuts.base,-.51,-.51,1.02,1.02)
  c.save()
  c.translate(0,-.035)
  // Incoming east turns north. Quarter-turns preserve the exact server direction.
  c.rotate(gateExit(g.d)*Math.PI/2)
  c.drawImage(sheet,...cuts.bend,-.373,-.328,.746,.656)
  // The inlet is round and the outlet pointed, even without colour.
  c.beginPath();c.arc(-.28,.217,.086,0,Math.PI*2)
  c.fillStyle='#542509';c.fill()
  c.beginPath();c.arc(-.28,.217,.048,0,Math.PI*2)
  c.fillStyle='#fff9ce';c.fill()
  c.beginPath();c.moveTo(.161,-.274);c.lineTo(.079,-.147);c.lineTo(.243,-.147);c.closePath()
  c.fillStyle='#662709';c.fill()
  // Trace the turn around its hub without delaying the actual new direction.
  const u=(t-g.until+GATE_LOCK)/14
  if(full&&g.by!=null&&u>=0&&u<1){
    c.beginPath();c.arc(0,0,.411,-Math.PI,-Math.PI+u*Math.PI/2)
    c.strokeStyle='#fff5ab';c.lineWidth=.06;c.stroke()
  }
  c.restore()
  const left=Math.max(0,Math.min(1,(g.until-t)/GATE_LOCK))
  if(left>0){
    c.fillStyle='#381806';c.beginPath();c.roundRect(-.34,.353,.68,.11,.047);c.fill()
    c.fillStyle='#ffaf21';c.fillRect(-.31,.375,.62*left,.065)
    c.fillStyle='#fff4a8';c.fillRect(-.31,.375,.62*left,.025)
  }
}
export function sampleGate(){
  const el=document.createElement('canvas')
  el.width=el.height=144
  const c=el.getContext('2d')
  c.translate(72,72);c.scale(142,142);gate(c,{d:1,until:62},0)
  return el
}

export function setupGateDemo(button,caption,motion,english){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=canvas.height=240
  button.prepend(canvas)
  const sides=english?['North','East','South','West']:['Norden','Osten','Süden','Westen']
  let d=1,frame
  function draw(u){
    c.setTransform(120,0,0,120,120,120)
    c.clearRect(-1,-1,2,2)
    gate(c,{d,until:0},0)
    c.save();c.rotate(gateExit(d)*Math.PI/2)
    c.lineWidth=.075;c.strokeStyle='#ffb431';c.lineCap='round'
    c.beginPath();c.moveTo(-.89,.18);c.lineTo(-.53,.18)
    c.moveTo(.16,-.53);c.lineTo(.16,-.89);c.stroke()
    const x=Math.min(.16,-.89+u*2.12),y=Math.min(.18,1.23-u*2.12)
    for(const [radius,color] of [[.105,'#ff760b'],[.067,'#fffada']]){
      c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fillStyle=color;c.fill()
    }
    c.restore()
  }
  function preview(){
    cancelAnimationFrame(frame)
    caption.textContent=sides[(d+2)%4]+' → '+sides[gateExit(d)]
    const start=performance.now()
    function step(now){
      const u=motion.matches?1:Math.min(1,(now-start)/650)
      draw(u)
      if(u<1)frame=requestAnimationFrame(step)
    }
    step(start)
  }
  button.onclick=()=>{d=(d+1)%4;preview()}
  preview()
}
