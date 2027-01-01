import {W,H,clamp,weapons,NAPALM,tiers,rarity} from './rules.js'

const normal=960,closest=520
function tankFrame(players,p){
  const active=players.filter(q=>!q.dead&&!q.dnf)
  if(!active.length)active.push(p)
  const xs=active.map(q=>q.x),ys=active.map(q=>q.y)
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
  // Keep the labels above the turrets and the controls below the tracks.
  const w=clamp(Math.max(right-left+280,(bottom-top+90)*16/9/.55),closest,W)
  return {w,x:(left+right)/2,y:(top+bottom-65)/2-w*9/16*.5}
}

export function camera(canvas){
  const c=canvas.getContext('2d')
  const view={x:0,y:0,w:normal,h:540}
  let mode='track',manualX,instant=true,width=normal,zoomed=false
  function pan(x){
    mode='manual';manualX=clamp(x,width/2,W-width/2);instant=true
  }
  function home(){mode='track';width=normal;zoomed=false;instant=true}
  function respawn(){if(mode==='manual')mode='track';instant=true}
  function fit(){
    if(mode==='tanks')return home()
    mode=mode==='all'?'tanks':'all'
    instant=true
  }
  function tanks(){mode=mode==='tanks'?'track':'tanks';instant=true}
  function zoom(delta){
    if(!delta)return
    const base=mode==='manual'||mode==='track'&&zoomed?width:view.w
    width=clamp(base*Math.exp(clamp(delta,-300,300)*.0018),closest,W)
    if(mode!=='manual')mode='track'
    zoomed=true;instant=true
  }
  function scroll(dx){pan((mode==='manual'?manualX:view.x+view.w/2)+dx)}
  function locate(e){
    const r=canvas.getBoundingClientRect()
    pan((e.clientX-r.left)*W/r.width)
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);locate(e)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))locate(e)}
  function update(g,p,mark,t,dt,reduced,comparison,showStart,targeting=false){
    const shot=g.shots.findLast(b=>b.owner===p.slot)||g.zones.findLast(z=>z.owner===p.slot&&z.w!==NAPALM)
    const target=mode==='track'&&!zoomed&&!reduced&&(shot||(mark&&t-mark.t<100&&mark))
    let w=mode==='track'&&!zoomed?clamp(normal*(globalThis.lcPersonal?.camera??100)/100,closest,W):width,x=p.x+(p.angle<90?1:-1)*w*.16,y=p.y-w*.35
    if(mode==='all'){w=W;x=W/2}
    else if(mode==='tanks'){({w,x,y}=tankFrame(g.players,p))}
    else if(mode==='manual'){x=manualX;y=g.columns[Math.floor(x/2)][0]-w*.35}
    else if(target){
      const dx=target.x-p.x,dy=target.y-p.y
      w=clamp(Math.max(Math.abs(dx)+380,(-dy+190)*16/9),normal,W)
      x=p.x+dx*.5
      y=Math.min(p.y-w*.35,target.y-w*.10)
    }
    if(targeting){w=W;x=W/2}
    if(g.turn&&target&&shot&&g.shots.length>1){
      const xs=[p.x,...g.shots.map(b=>b.x)]
      const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...g.shots.map(b=>b.y))
      w=clamp(Math.max(w,right-left+340,(p.y-top+190)*16/9),normal,W)
      x=(left+right)/2;y=Math.min(p.y-w*.35,top-w*.1)
    }
    const a=instant||targeting||mode==='tanks'||g.turn&&reduced?1:1-Math.exp(-dt*(g.turn?.stage==='intro'?4:8))
    view.w+=(w-view.w)*a;view.h=view.w*9/16
    view.x+=(clamp(x-view.w/2,0,W-view.w)-view.x)*a
    view.x=clamp(view.x,0,W-view.w)
    if(targeting)y=H*.55-view.h*.5
    else if(mode==='all')y=H-.82*view.h
    const nextY=view.y+(y-view.y)*a
    view.y=!targeting&&mode==='track'?clamp(nextY,p.y-.75*view.h,p.y-.28*view.h):nextY
    instant=targeting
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
      if(q.slot===g.wanted){
        c.strokeStyle='#ffcf56';c.lineWidth=4;c.strokeRect(x-14,y-18,28,28)
      }
      if(q===p){c.beginPath();c.arc(x,y-5,11,0,Math.PI*2);c.strokeStyle='#fff';c.stroke()}
    }
    if(comparison||showStart){
      const x=(comparison?.origin??p.x)*sx
      if(showStart){
        c.fillStyle='#ffffff33'
        c.fillRect(x-19,0,38,canvas.height)
        c.font='bold 34px sans-serif';c.textAlign='center';c.fillStyle='white'
        c.fillText(String(Math.floor(p.x*g.players.length/W)+1),x,canvas.height-4)
      }
      c.beginPath();c.moveTo(x-9,1);c.lineTo(x,14);c.lineTo(x+9,1)
      c.fillStyle=comparison?'#ffda79':'white';c.fill()
    }
    for(const z of g.zones){
      const w=weapons[z.w]
      c.fillStyle=w.color;c.fillRect((z.x-(z.left??w.zone))*sx,z.y*sy-3,((z.left??w.zone)+(z.right??w.zone))*sx,6)
    }
    for(const a of g.packs){
      c.fillStyle=tiers[rarity(a.w)].color
      c.fillRect(a.x*sx-5,a.y*sy-5,10,10)
      if(a.contested){
        const x=a.x*sx
        c.strokeStyle=c.fillStyle;c.lineWidth=3
        c.beginPath();c.moveTo(x,4);c.lineTo(x,canvas.height-4);c.stroke()
        c.beginPath();c.arc(x,Math.max(14,a.y*sy),11,0,Math.PI*2);c.stroke()
      }
    }
    for(const b of g.shots){c.fillStyle=b.owner===p.slot?'white':'#ff9676';c.fillRect(b.x*sx-3,Math.max(3,b.y*sy)-3,6,6)}
  }
  return {view,pan,home,respawn,fit,tanks,zoom,scroll,update}
}
