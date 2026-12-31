import {shortLabel} from '../bot-label.js'
import {heldItem} from './armament.js'
import {casualties,infectedGlow} from './operators.js'
import {bloodEffects} from './blood.js'
import {hitMarker} from './hit-marker.js'
import {sector,tracerLine} from './feedback.js'
import {spatialScene} from './spatial.js'
import {colors,teams} from './modes.js'
import {defaultTarget,follow} from './camera.js'
import {RATE,workshop,widthFor,weapons,spread,solids,nearbySolids,trace,sees,clamp,NEAR,REACH,HALF} from './rules.js'
import {effects,fxReady} from './effects.js'
import {fieldReady,terrain,fallbackTerrain,crate,gate,weapon,pickup,soldier,portrait} from './field.js'
export const ready=Promise.all([fieldReady,fxReady])
export const face=portrait
const tau=Math.PI*2,ink='#101411',cream='#fff5cf',gold='#ffd46b'

function box(c,x,y,w,h,r,color,edge,n=.035){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
  if(edge){c.lineWidth=n;c.strokeStyle=edge;c.stroke()}
}
function dot(c,x,y,r,color,edge,n=.035){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
  if(edge){c.lineWidth=n;c.strokeStyle=edge;c.stroke()}
}
function ring(c,x,y,r,color,w=.05,part=1){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,tau*part-Math.PI/2)
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function text(c,str,x,y,size,color,limit){
  c.font='900 '+size+'px Arial';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
  c.fillText(str,x,y,limit||50)
}

function ground(c,base,map,view,broken){
  const tile=base.width/map.W
  c.drawImage(base,view.x*tile,view.y*tile,view.w*tile,view.h*tile,view.x,view.y,view.w,view.h)
  map.crates.forEach(([x,y],i)=>{
    if(!(broken>>i&1)&&inside(view,x,y,1))crate(c,x,y)
  })
}
function inside(view,x,y,pad=0){
  return x>=view.x-pad&&x<=view.x+view.w+pad&&y>=view.y-pad&&y<=view.y+view.h+pad
}
function drawDoors(c,map,opened,view,own,me,blocks){
  map.doors.forEach(([x,y,w],i)=>{
    if(!inside(view,x,y,w/2))return
    // Sample the near face so a closed door can catch the flashlight.
    const near=me&&{x:clamp(me.x,x-w/2+.1,x+w/2-.1),y:y+Math.sign(me.y-y)*.13}
    c.save()
    if(own&&(!me||!sees(blocks,me,near)))c.globalAlpha=.66
    if(map.arena===2)for(const edge of [-1,1])box(c,x+edge*w/2-.14,y-.47,.28,.94,.06,i<map.doors.length/2?'#46caca':'#fa9948',ink)
    gate(c,x,y,w,opened[i])
    c.restore()
  })
}
export function preview(canvas,n,arena,layout){
  const map=workshop(widthFor(n),arena,layout)
  terrain(canvas,map)
  const c=canvas.getContext('2d')
  for(const [x,y] of map.crates)crate(c,x,y)
  for(const [x,y,w] of map.doors)gate(c,x,y,w,0)
  for(const [x,y,k] of map.plates)pickup(c,k,x,y,2)
}
export function rack(canvas,p){
  const c=canvas.getContext('2d')
  c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
  c.scale(38,38)
  for(let i=0;i<3;i++){
    c.save();c.translate(.78+1.6*i,.7)
    box(c,-.73,-.64,1.46,1.28,.19,i===p.index?'#42645a':'#0c1719',i===p.index?gold:'#495854',.06)
    if(i!==p.index)c.globalAlpha=.72
    pickup(c,p.bag[i]?.[0],0,0,1.19)
    c.restore()
  }
}
function bullet(c,[x,y,k,a,end],t){
  c.save();c.translate(x,y);c.rotate(a)
  if(k===6){
    const glow=c.createRadialGradient(0,0,.03,0,0,.41)
    glow.addColorStop(0,'#fff6bd');glow.addColorStop(.52,'#ff7b12');glow.addColorStop(1,'#ed240000')
    dot(c,0,0,.41,glow)
  }else if(k===9){
    dot(c,0,0,.16,'#ff80d4',ink);dot(c,-.04,-.04,.06,cream)
  }else if(k===4){
    c.rotate(-a)
    c.setLineDash([.2,.11]);ring(c,0,0,2.2,'#ffdf89',.055);c.setLineDash([])
    dot(c,0,0,.39,'#3f1015',cream);ring(c,0,0,.42,'#ff6240',.09,clamp((end-t)/54,0,1))
    text(c,Math.max(0,(end-t)/60).toFixed(1),0,0,.34,cream)
    c.rotate(t*.09);box(c,-.67,-.1,.24,.2,.04,'#ffb126',ink);box(c,.43,-.1,.24,.2,.04,'#ffb126',ink)
  }else{
    c.fillStyle='#fff5b680';c.fillRect(-.52,-.04,.45,.08)
    dot(c,0,0,k===3?.2:.135,k===3?'#4eddea':'#a2ef43',ink);dot(c,-.035,-.05,.05,'white')
  }
  c.restore()
}
function tracer(c,[,at,,x,y,k,a,len],t,me,blocks,px){
  if(t-at>=9)return
  if(me&&(!sees(blocks,me,{x,y})||!sees(blocks,me,{x:x+len*Math.cos(a),y:y+len*Math.sin(a)})))return
  tracerLine(c,{x,y},{x:x+len*Math.cos(a),y:y+len*Math.sin(a)},t-at,px,.65,k===1)
}
function zombie(c,p,t,z,mesh){
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  if(!mesh){
    soldier(c,{...p,x:0,y:0,moving:true},t,10+p.avatar%2)
    const glow=c.createRadialGradient(0,0,0,0,0,1.07)
    glow.addColorStop(0,infectedGlow+'4A');glow.addColorStop(1,infectedGlow+'00')
    c.globalCompositeOperation='lighter'
    dot(c,0,0,1.07,glow)
    c.globalCompositeOperation='source-over'
  }
  if(p.hp<p.maxHP)box(c,-.36,-.71,.72*p.hp/p.maxHP,.05,.02,'#c4f968')
  c.restore()
}
function figure(c,p,mine,t,scale,locked,mesh){
  const a=p.a,k=p.k

  c.save();c.translate(p.x,p.y);c.scale(scale,scale)
  if(!mesh){c.beginPath();c.ellipse(.03,.31,.52,.2,0,0,tau);c.fillStyle='#110a06a3';c.fill()}
  if(p.shield>t){
    box(c,-.54,.08,1.08,.43,.06,'#b87138',gold)
    dot(c,0,0,.63,'#7bf8db42');ring(c,0,0,.65,'#8dfff2',.07,(p.shield-t)/54)
  }
  if(p.team!=null)ring(c,0,0,.63,colors[p.team],.095)
  if(mine){
    ring(c,0,0,.63,ink,.16);ring(c,0,0,.68,colors[p.team]||'white',.055);ring(c,0,0,.58,'white',.04)
    if(p.recover>t)ring(c,0,0,.745,gold,.045,1-(p.recover-t)/80)
    if(p.collect!=null)ring(c,0,0,.8,'#75ffc0',.06,(t-p.collect)/21)
    c.save();c.rotate(a);c.beginPath();c.moveTo(.61,-.32);c.lineTo(.97,-.21);c.lineTo(.71,-.07)
    c.fillStyle=locked?gold:'white';c.fill();c.restore()
  }
  if(!mesh)soldier(c,{...p,x:0,y:0,a:p.spin?t*.24:a},t)
  if(p.shield>t)dot(c,-.43,-.15+Math.sin(t*.45)*.13,.12,'#fcbd76',ink)
  if(p.loading>t)ring(c,0,0,.72,'#ffb744',.085,1-(p.loading-t)/(weapons[k].reload*60))
  c.restore()
}
function label(c,p,mine,z,view,px,reserved){
  c.save()
  const name=(p.team!=null?teams[p.team][0]+' · ':'')+(mine?'DU':shortLabel(p.name,p.level!=null,11))
  const f=Math.max(.31*z,12/px),w=Math.max(1.1*z,Math.min(3.1*z,f*(.63*name.length+.52)))
  const x=clamp(p.x,view.x+w/2,view.x+view.w-w/2),offset=.84*z+f*.65
  // Keep the muzzle and aim marker clear when the weapon points up.
  const side=Math.sin(p.a)<-.65?1:-1
  const options=[offset,-offset,offset+f*1.6,-offset-f*1.6].map(d=>p.y+d*side)
  const free=y=>y>view.y+f*.7&&y<view.y+view.h-f*.9&&reserved.every(r=>Math.abs(x-r.x)>w/2+r.w||Math.abs(y-r.y)>f*.86+r.h)
  const y=options.find(free)??options.find(y=>y>view.y+f*.7&&y<view.y+view.h-f*.9)??p.y
  reserved.push({x,y,w:w/2,h:f*.86})
  c.translate(x,y)
  box(c,-w/2,-f*.61,w,f*1.25,f*.5,mine?cream:'#05100ff5',colors[p.team]||(mine?ink:'#baaa7a'),.023)
  text(c,name,0,0,f,mine?ink:colors[p.team]||cream,w-.14)
  box(c,-w*.44,f*.55,w*.88,f*.32,.08,ink)
  box(c,-w*.43,f*.60,w*.86*p.hp/100,f*.2,.04,p.hp>50?'#8cffb5':p.hp>30?gold:'#ff5845')
  c.restore()
}
// Intersect the warm torch and the short peripheral light with the first solid
// on each ray. Never use the light texture as a substitute for host visibility.
function illuminate(c,base,blocks,p,map,view,broken,spatial){
  const {x,y,a}=p
  const nearby=nearbySolids(blocks,x,y,REACH)
  c.save()
  c.beginPath()
  for(let i=0;i<=300;i++){
    const offset=-Math.PI+i*tau/300,r=Math.abs(offset)<=HALF?REACH:NEAR
    const u=Math.cos(a+offset),v=Math.sin(a+offset)
    const length=trace(nearby,x,y,u,v,r)
    c.lineTo(x+u*length,y+v*length)
  }
  c.closePath()
  if(spatial){
    c.rect(view.x,view.y,view.w,view.h)
    c.fillStyle='#06112755';c.fill('evenodd');c.restore();return
  }
  c.clip()
  ground(c,base,map,view,broken)
  const g=c.createRadialGradient(x,y,0,x,y,REACH)
  g.addColorStop(0,'#fff0b45c');g.addColorStop(.31,'#ffce611c');g.addColorStop(1,'#061729b3')
  c.fillStyle=g;c.fillRect(x-REACH,y-REACH,2*REACH,2*REACH)
  // Soften the peripheral pool and the edges of the beam, keeping the solid shadows sharp.
  const shade=c.createConicGradient(a-HALF,x,y)
  const span=2*HALF/tau
  for(const [f,v] of [[0,'#040d1a96'],[.038,'#040d1a00'],[span-.038,'#040d1a00'],[span,'#040d1a96'],[1,'#040d1a96']])shade.addColorStop(f,v)
  c.fillStyle=shade;c.fillRect(x-REACH,y-REACH,2*REACH,2*REACH)
  const glow=c.createRadialGradient(x,y,0,x,y,NEAR)
  glow.addColorStop(0,'#fff4b37a');glow.addColorStop(.66,'#ffe89826');glow.addColorStop(1,'#fff8c200')
  c.fillStyle=glow;c.fillRect(x-NEAR,y-NEAR,2*NEAR,2*NEAR)
  c.restore()
}
function reticle(c,x,y,px,p,t,locked){
  const gap=4+spread(p.k,p.heat)*.38
  const color=locked?gold:'#fff'
  c.save();c.translate(x,y);c.scale(1/px,1/px)
  c.lineCap='round'
  function ticks(start,end,paint){
    c.beginPath()
    for(let i=0;i<4;i++){
      c.moveTo(start,0);c.lineTo(end,0);c.rotate(Math.PI/2)
    }
    c.strokeStyle='#060b13';c.lineWidth=4;c.stroke()
    c.strokeStyle=paint;c.lineWidth=2;c.stroke()
  }
  ticks(gap,gap+6,color)
  if(p.loading>t){
    const part=clamp(1-(p.loading-t)/(weapons[p.k].reload*RATE),0,1)
    ring(c,0,0,gap+10,'#07101ad9',4)
    ring(c,0,0,gap+10,gold,2,part)
  }
  c.restore()
}

export function renderer(canvas,{use3d=true}={}){
  const c=canvas.getContext('2d',{alpha:false}),floor=fallbackTerrain(),field=canvas.parentElement
  const fx=effects(),deaths=casualties(),blood=bloodEffects(),debris={gore:0}
  let layer
  function release(){
    layer?.dispose()
    blood.reset()
    floor.clear()
    layer=seed=nowState=null
    canvas.dataset.actors='2d'
  }
  let map,blocks,opened=[],seed,lastCue=0,lastEvent=0,nowState,view,focus,cssWidth
  let time=0,lastFrame,frames=[],from,f
  function resize(){
    const w=field.clientWidth-18,h=field.clientHeight-18
    cssWidth=Math.max(2,Math.min(w,h*2))
    const real=Math.round(cssWidth*Math.min(devicePixelRatio,2)/2)*2
    if(canvas.width!==real){canvas.width=real;canvas.height=real/2}
    canvas.style.width=cssWidth+'px';canvas.style.height=cssWidth/2+'px'
  }
  function accept(s,id,prefs,sound){
    if(seed!==s.seed){
      seed=s.seed;lastCue=lastEvent=0;map=workshop(widthFor(s.players.length),s.arena,s.layout)
      layer?.dispose();layer=null;blood.reset();floor.clear()
      if(use3d){
        try{layer=spatialScene(map)}catch(error){console.warn('Trigger Squad 3D',error)}
      }
      nowState=null;opened=map.doors.map(()=>0);fx.reset();resize()
      focus=view=lastFrame=null;frames=[]
    }
    if(!nowState||nowState.broken!==s.broken||nowState.open!==s.open)blocks=solids(map,s.broken,s.open)
    if(s.t===nowState?.t)frames.pop()
    frames.push(s)
    if(frames.length>5)frames.shift()
    deaths.accept(nowState,s)
    nowState=s
    const viewer=s.players.find(p=>p.id===id)
    for(const [key,,kind,pan,band,wall] of s.cues||[]){
      if(key<=lastCue)continue
      lastCue=key
      const seen=s.events.find(e=>e[0]===key)
      sound(kind,kind==='step'?map.floor:seen?.[5],prefs,pan,band,wall)
    }
    for(const ev of s.events){
      if(ev[0]<=lastEvent)continue
      lastEvent=ev[0]
      if(ev[2]==='ray')continue
      if(!viewer||!['shot','slide','burst','break','snap','load'].includes(ev[2]))sound(ev[2],ev[5],prefs)
      const [id,t,type,x,y]=ev
      if(type==='hit'||type==='out')blood.add({id,t,type,x,y},blocks,prefs.gore)
      else fx.add(ev,blocks,debris)
    }
  }
  function interpolate(v,list='players'){
    const old=from?.[list]?.find(o=>o.id===v.id)
    if(old?.x==null||Math.hypot(old.x-v.x,old.y-v.y)>1)return v
    return {...v,x:old.x+(v.x-old.x)*f,y:old.y+(v.y-old.y)*f}
  }
  // Sample the host timeline just behind the latest packet. Motion can
  // advance on each display refresh, but never extrapolates through cover.
  function prepare(s,id,now,zoom=1){
    const dt=lastFrame==null?0:clamp((now-lastFrame)*RATE/1000,0,4)
    if(lastFrame==null||s.t-time>6)time=s.t
    else time=clamp(time+dt*clamp(1+(s.t-time-1.6)*.08,.9,1.1),s.t-3,s.t)
    lastFrame=now
    const next=frames.find(v=>v.t>=time)||s
    from=frames[frames.indexOf(next)-1]
    f=from?clamp((time-from.t)/(next.t-from.t),0,1):1
    const own=s.players.find(p=>p.id===id)
    const viewer=s.watching!=null?s.players.find(v=>v.id===s.watching):own
    const p=next.players.find(v=>v.id===viewer?.id)
    focus=viewer?.x!=null?interpolate(p?.x!=null?p:viewer):null
    if(!own||focus||!view)view=follow(map,focus,zoom)
    for(let i=0;i<opened.length;i++)opened[i]+=((s.open>>i&1)-opened[i])*(1-.68**dt)
    return next
  }
  function fallback(angle){return defaultTarget(map,angle)}
  function draw(s,id,next,prefs,angle,locked,cursor){
    const own=s.players.find(p=>p.id===id),t=time
    const me=focus?{...focus,a:s.watching!=null?focus.a:angle}:null
    const scale=canvas.width/view.w,px=cssWidth/view.w
    c.setTransform(scale,0,0,scale,-view.x*scale,-view.y*scale)
    // Clear the entire viewport so scrolling never leaves stale pixels outside
    // the arena. Only the reticle may extend across the map boundary.
    c.fillStyle='#080d17';c.fillRect(view.x,view.y,view.w,view.h)
    c.save();c.beginPath();c.rect(0,0,map.W,map.H);c.clip()
    const z=layer?1:clamp(27/px,1,1.64)
    const shown=[],reserved=[],rigs=[],drops=[],infected=[]
    for(const v of s.zombies||[]){
      const p=interpolate(next.zombies?.find(q=>q.id===v.id)||v,'zombies')
      if(!inside(view,p.x,p.y)||own&&(!me||!sees(blocks,me,p)))continue
      infected.push(p);rigs.push({...p,infected:true})
    }
    for(const v of s.players){
      if(v.x==null)continue
      const mine=v.id===id,sample=next.players.find(o=>o.id===v.id)
      const p=mine?me:interpolate(sample?.x!=null?sample:v)
      if(!mine&&!inside(view,p.x,p.y))continue
      if(!p||!mine&&own&&(!me||!sees(blocks,me,p)))continue
      const actor=s.teamPlay?p:{...p,team:null}
      shown.push(actor)
      rigs.push(actor.spin?{...actor,a:t*.24}:actor)
      reserved.push({x:p.x,y:p.y,w:z*.5,h:z*.5})
    }
    const litPad=(pad,x,y)=>pad&&pad[0]!==-1&&(!own||me&&sees(blocks,me,{x,y}))
    if(layer){
      s.pads.forEach((pad,i)=>{
        const [x,y]=map.plates[i]
        if(litPad(pad,x,y))drops.push({x,y,gun:{k:heldItem({k:pad[0]},t)}})
      })
      for(const [x,y] of s.traps||[])if(!own||me&&sees(blocks,me,{x,y}))drops.push({x,y,gun:{k:26}})
    }
    const center=me?{...me,alive:true}:{x:view.x+view.w/2,y:view.y+view.h/2}
    const stains=blood.active(prefs.gore)?ctx=>blood.draw(ctx,t,prefs.gore,view.x,view.y,view.w,view.h,s,blocks):null
    const mesh=!!layer?.paint(c,center,view.w,opened,s.broken,null,rigs.concat(deaths.list),t,drops,[],null,prefs.tilt,stains,blood.airborne)
    canvas.dataset.renderer=mesh?'webgl2':'2d'
    canvas.dataset.actors=mesh?'3d':'2d'
    let base
    if(!mesh){
      base=floor.get(map,clamp(Math.round(canvas.width*2/map.W),24,56))
      ground(c,base,map,view,s.broken)
      c.fillStyle=own?'#020a1cb5':'#02101b58';c.fillRect(view.x,view.y,view.w,view.h)
    }
    if(me)illuminate(c,base,blocks,me,map,view,s.broken,mesh)
    if(!mesh)stains?.(c)
    fx.draw(c,t,s,debris,blocks,me,!!own)
    if(me&&s.watching==null){
      const w=weapons[me.k],a=spread(me.k,own?.heat)*Math.PI/180
      if(me.k===5||me.k===7)sector(c,blocks,me,0,Math.PI,w.range,scale,true)
      else sector(c,blocks,me,angle,a,Math.min(w.range,REACH),scale)
    }
    s.pads.forEach((pad,i)=>{
      const [x,y]=map.plates[i]
      if(!inside(view,x,y,1))return
      c.save();c.translate(x,y)
      const lit=litPad(pad,x,y)
      if(!lit)c.globalAlpha=.47
      else if(pad[1]>t){
        ring(c,0,0,.89,cream,.055,clamp(1-(pad[1]-t)/60,0,1));c.globalAlpha=.55
      }
      if(lit)reserved.push({x,y,w:.68,h:.68})
      if(lit&&mesh&&pad[0]!=null&&pad[0]>=0){
        ring(c,0,0,.68,'#69d9ce',.042)
      }else pickup(c,lit?pad[0]:-1,0,0,lit?1.52:1.28)
      c.restore()
    })
    if(!mesh)drawDoors(c,map,opened,view,own,me,blocks)
    if(!own||me)for(const e of s.events)if(e[2]==='ray')tracer(c,e,t,me,blocks,scale)
    for(const [x,y,armed,ours] of s.traps||[]){
      if(own&&(!me||!sees(blocks,me,{x,y})))continue
      ring(c,x,y,.53,ours?'#6ff9dc':armed>t?gold:'#ff573d',.085)
      if(!mesh){c.save();c.translate(x,y);weapon(c,7);c.restore()}
    }
    for(const shot of s.shots){
      const q=next.shots.find(v=>v[5]===shot[5])||shot
      const old=from?.shots.find(v=>v[5]===shot[5])
      let x=q[0],y=q[1]
      if(old&&old[3]===q[3]){
        x=old[0]+(x-old[0])*f;y=old[1]+(y-old[1])*f
      }
      if(!inside(view,x,y,2.2)||own&&(!me||!sees(blocks,me,{x,y})))continue
      bullet(c,[x,y,q[2],q[3],q[4]],t)
      if(q[2]===4)reserved.push({x,y,w:.54,h:.54})
    }
    for(const p of infected)zombie(c,p,t,z,mesh)
    for(const actor of shown){
      c.save()
      if(mesh&&actor.id===me?.id&&layer.behind)c.globalAlpha*=.3
      figure(c,actor,actor.id===id,t,z,locked,mesh)
      c.restore()
    }
    if(!mesh)blood.spray2d(c,t)
    c.restore()
    c.lineWidth=.09;c.strokeStyle='#966438';c.strokeRect(0,0,map.W,map.H)
    const target=me&&s.watching==null&&(cursor||fallback(angle))
    if(target){
      const u=Math.cos(angle),v=Math.sin(angle)
      if(me.k===4){
        const d=Math.min(5,trace(blocks,me.x,me.y,u,v,REACH)-.11)
        if(d>0){
          c.save();c.setLineDash([.15,.12]);ring(c,me.x+u*d,me.y+v*d,.44,gold,.06);c.restore()
        }
      }
      reserved.push({x:view.x+target.x*view.w,y:view.y+target.y*view.h,w:18/px,h:18/px})
    }
    for(const p of shown)label(c,p,p.id===id,z,view,px,reserved)
    if(target){
      const x=target.x*960,y=target.y*480
      c.setTransform(canvas.width/960,0,0,canvas.width/960,0,0)
      reticle(c,x,y,cssWidth/960,own,t,locked)
      hitMarker(c,s.t,own.confirmed,x,y)
    }
  }
  return {resize,accept,prepare,fallback,draw,release}
}
