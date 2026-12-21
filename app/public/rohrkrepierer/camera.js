import {W,H,clamp,weapons,NAPALM} from './rules.js'

export function camera(canvas){
  const c=canvas.getContext('2d')
  const view={x:0,y:0,w:960,h:540}
  let mode='track',manualX,instant=true
  function pan(x){
    mode='manual';manualX=clamp(x,480,W-480);instant=true
  }
  function home(){mode='track';instant=true}
  function fit(){if(mode==='all')home();else{mode='all';instant=true}}
  function scroll(dx){pan((mode==='manual'?manualX:view.x+view.w/2)+dx)}
  function locate(e){
    const r=canvas.getBoundingClientRect()
    pan((e.clientX-r.left)*W/r.width)
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);locate(e)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))locate(e)}
  function update(g,p,mark,t,dt,reduced){
    const shot=g.shots.findLast(b=>b.owner===p.slot)||g.zones.findLast(z=>z.owner===p.slot&&z.w!==NAPALM)
    const target=mode==='track'&&!reduced&&(shot||(mark&&t-mark.t<100&&mark))
    let w=960,x=p.x+(p.angle<90?155:-155),y=p.y-335
    if(mode==='all'){w=W;x=W/2}
    else if(mode==='manual'){x=manualX;y=g.columns[Math.floor(x/2)][0]-335}
    else if(target){
      const dx=target.x-p.x,dy=target.y-p.y
      w=clamp(Math.max(Math.abs(dx)+380,(-dy+190)*16/9),960,W)
      x=p.x+dx*.5
      y=Math.min(p.y-w*.35,target.y-w*.10)
    }
    const a=instant?1:1-Math.exp(-dt*8)
    view.w+=(w-view.w)*a;view.h=view.w*9/16
    view.x+=(clamp(x-view.w/2,0,W-view.w)-view.x)*a
    view.x=clamp(view.x,0,W-view.w)
    if(mode==='all')y=H-.82*view.h
    const nextY=view.y+(y-view.y)*a
    view.y=mode==='manual'?nextY:clamp(nextY,p.y-.75*view.h,p.y-.28*view.h)
    instant=false
    const sx=canvas.width/W,sy=canvas.height/H
    c.clearRect(0,0,canvas.width,canvas.height)
    c.beginPath();c.moveTo(0,canvas.height)
    for(let i=0;i<g.columns.length;i+=4)c.lineTo(i*2*sx,g.columns[i][0]*sy)
    c.lineTo(canvas.width,canvas.height);c.fillStyle='#33607b';c.fill()
    c.fillStyle='#a5fff21c';c.strokeStyle='#adfff7';c.lineWidth=3
    c.fillRect(view.x*sx,0,view.w*sx,canvas.height)
    c.strokeRect(view.x*sx+1.5,1.5,view.w*sx-3,canvas.height-3)
    for(const q of g.players)if(!q.dead&&!q.dnf){
      const x=q.x*sx,y=q.y*sy
      c.fillStyle=q.color;c.fillRect(x-6,y-9,12,10)
      if(q===p){c.beginPath();c.arc(x,y-5,11,0,Math.PI*2);c.strokeStyle='#fff';c.stroke()}
    }
    for(const z of g.zones){
      const w=weapons[z.w]
      c.fillStyle=w.color;c.fillRect((z.x-w.zone)*sx,z.y*sy-3,2*w.zone*sx,6)
    }
    for(const a of g.packs){c.fillStyle='#ffc452';c.fillRect(a.x*sx-5,a.y*sy-5,10,10)}
    for(const b of g.shots){c.fillStyle=b.owner===p.slot?'white':'#ff9676';c.fillRect(b.x*sx-3,Math.max(3,b.y*sy)-3,6,6)}
  }
  return {view,pan,home,fit,scroll,update}
}
