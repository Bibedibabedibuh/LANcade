import { aimingFocalLength, drawCrosshair, lockMouse, radiansPerCount } from './range-view.js'

// Project a free reticle onto a crop of the unscoped game view. The window,
// not the size of the test panel, determines how far each count moves it.
export function practiceField(canvas,range){
  const c=canvas.getContext('2d')
  const panel=canvas.parentElement,hint=document.getElementById('testHint')
  const readout=panel.querySelector('#testSpeed')
  const locked=()=>document.pointerLockElement===canvas
  let w,h,f,yaw=0,pitch=0,held=null,entering=false,padMode=false,lastTime=0,padHint=''
  const clamp=(v,max)=>Math.max(-max,Math.min(max,v))
  function draw(){
    if(!w||!h)return
    c.clearRect(0,0,w,h)
    const x=w/2+f*Math.tan(yaw),y=h/2+f*Math.tan(pitch)/Math.cos(yaw)
    const r=Math.min(16,w*.04,h*.105)
    // Targets light up under the crosshair. This is purely local practice.
    for(const [u,v] of [[.17,.64],[.48,.23],[.83,.56]]){
      const on=Math.hypot(u*w-x,v*h-y)<=r
      c.save();c.translate(u*w,v*h)
      if(on){c.shadowColor='#7dffae';c.shadowBlur=12}
      for(const [size,color] of [[1.14,'#030914'],[1,'#fffae5'],[.89,on?'#119360':'#ee3525'],[.55,'#fffada'],[.42,on?'#119360':'#ee3525'],[.14,'white']]){
        c.fillStyle=color;c.beginPath();c.arc(0,0,r*size,0,Math.PI*2);c.fill()
      }
      c.restore()
    }
    c.save();c.translate(Math.round(x),Math.round(y));drawCrosshair(c);c.restore()
  }
  function reset(usePad=padMode){
    padMode=usePad&&!held
    yaw=pitch=0
    panel.classList.toggle('pad',padMode)
    panel.querySelector('#testTitle').textContent=padMode?'Gamepad-Test':'Maustest'
    readout.textContent=(padMode?range.padSensitivity:range.sensitivity).toFixed(1).replace('.',',')
    hint.textContent=padMode?padHint:held?'Loslassen zum Beenden':'Halten und ziehen'
    draw()
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    if(!w||!h)return
    const style=getComputedStyle(document.querySelector('main'))
    const bars=parseFloat(style.getPropertyValue('--hud'))+parseFloat(style.getPropertyValue('--footer'))
    f=aimingFocalLength(innerWidth,Math.max(1,innerHeight-bars))
    const dpr=Math.min(devicePixelRatio,2)
    canvas.width=w*dpr;canvas.height=h*dpr
    c.setTransform(dpr,0,0,dpr,0,0)
    reset()
  }
  function rotate(dx,dy){
    yaw=clamp(yaw+dx,Math.atan((w/2-13)/f))
    pitch=clamp(pitch+dy,Math.atan((h/2-13)*Math.cos(yaw)/f))
    draw()
  }
  function move(dx,dy){
    if(padMode)reset(false)
    const a=radiansPerCount(range.sensitivity)
    rotate(dx*a,dy*a)
  }
  function stick(pad,t){
    const dt=Math.max(0,Math.min(.05,(t-lastTime)/1000))
    lastTime=t
    if(held||!w||!h)return
    if(pad.hit('shoot'))return reset(true)
    if(!pad.x&&!pad.y)return
    if(!padMode)reset(true)
    rotate(pad.x*dt,pad.y*dt)
  }
  function stop(){
    held=null
    if(locked())document.exitPointerLock()
    panel.classList.remove('held')
    if(!padMode)hint.textContent='Halten und ziehen'
  }
  canvas.addEventListener('pointerenter',()=>{
    if(held)return
    // The first movement delta includes the trip from outside the panel.
    entering=true
    reset(false)
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    e.preventDefault()
    if(padMode)reset(false)
    entering=false
    held={id:e.pointerId,x:e.clientX,y:e.clientY}
    panel.classList.add('held')
    hint.textContent='Loslassen zum Beenden'
    canvas.setPointerCapture(e.pointerId)
    // If raw input is unavailable, the captured drag remains usable.
    if(e.pointerType==='mouse')lockMouse(canvas).catch(()=>{})
  })
  canvas.addEventListener('pointermove',e=>{
    if(locked()||!e.isPrimary)return
    if(entering){entering=false;return}
    if(held&&held.id===e.pointerId){
      move(e.clientX-held.x,e.clientY-held.y)
      held.x=e.clientX;held.y=e.clientY
    }else if(!e.buttons&&e.pointerType==='mouse')move(e.movementX,e.movementY)
  })
  document.addEventListener('mousemove',e=>{if(held&&locked())move(e.movementX,e.movementY)})
  document.addEventListener('pointerlockchange',()=>{
    if(locked()&&!held)document.exitPointerLock()
    else if(!locked()&&held)stop()
  })
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
    if(e.pointerId===held?.id)stop()
  })
  window.addEventListener('blur',stop)
  window.addEventListener('pagehide',stop)
  window.addEventListener('lancadepersonalchange',draw)
  new ResizeObserver(resize).observe(canvas)
  window.addEventListener('resize',resize)
  function setPadHint(label){
    padHint=label+' zentriert'
    if(padMode)hint.textContent=padHint
  }
  return {reset,stop,stick,setPadHint}
}
