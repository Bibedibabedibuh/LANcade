import {aim,follow} from './camera.js'
import {RATE,workshop,widthFor,weapons,solids,trace,sees,clamp,NEAR,REACH,HALF} from './rules.js'
import {effects,fxReady} from './effects.js'
import {woodReady,wood,gate,pickup,weapon} from './wood.js'
import {animal} from '../toyboxtnt/animals.js'
import {animal8,animals8Ready} from './animals-eight.js'

const tiles=new Image()
tiles.src='/toyboxtnt/tiles.webp'
export const ready=Promise.all([animals8Ready,tiles.decode(),woodReady,fxReady])
const tau=Math.PI*2,ink='#101411',cream='#fff5cf',gold='#ffd46b'
export function face(i){
  const el=document.createElement('canvas')
  el.width=el.height=90;animal(el.getContext('2d'),i,45,45,i===10?82:90)
  return el
}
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
function beam(c,[x,y,w,h],arena){
  c.save();c.translate(x,y)
  if(h>w){c.rotate(Math.PI/2);[w,h]=[h,w]}
  c.translate(-w/2,-h/2)
  const g=c.createLinearGradient(0,0,0,h)
  ;['#ffe09c','#b87d3d','#935124','#643213'].forEach((v,i)=>g.addColorStop(i/3,v))
  box(c,.025,.11,w,h,.1,'#29170c')
  box(c,0,0,w,h,.08,g,'#341b0d')
  c.save()
  c.beginPath();c.rect(.07,.07,w-.14,h-.15);c.clip()
  for(let i=0;i<w;i+=3){
    wood(c,['maple','teal','oak'][arena],i-.4,-.14,3.8,h+.28)
  }
  c.restore()
  for(const u of [.25,w-.25]){
    box(c,u-.18,.02,.36,.75,.03,g,ink,.02)
    wood(c,'bolt',u-.16,.21,.32)
  }
  c.restore()
}
function terrain(canvas,map){
  const c=canvas.getContext('2d'),scale=canvas.width/map.W
  c.setTransform(scale,0,0,scale,0,0)
  for(let x=0;x<map.W;x+=4)for(let y=0;y<map.H;y+=3){
    c.drawImage(tiles,734,713,405,412,x,y,4.01,3.01)
    c.strokeStyle='#191d1b55';c.lineWidth=.025;c.strokeRect(x,y,4,3)
  }
  const {arena,W,H}=map
  c.fillStyle=['#bc5b15a8','#072f4199','#66422cb0'][arena];c.fillRect(0,0,W,H)
  for(const right of [false,true]){
    c.save()
    if(right){c.translate(W,H);c.rotate(Math.PI)}
    if(arena===0){
      // Painted tile borders and sun inlays along the market streets.
      c.fillStyle='#ffcb7540';c.fillRect(0,0,12,H)
      for(let x=.6;x<W;x+=1.2){
        c.save();c.translate(x,.48);c.rotate(Math.PI/4)
        c.fillStyle='#55342177';c.fillRect(-.28,-.28,.56,.56)
        c.fillStyle='#ffdc95bd';c.fillRect(-.16,-.16,.32,.32);c.restore()
      }
      const y=H/2
      for(let i=0;i<12;i++){
        c.save();c.translate(6,y);c.rotate(i*tau/12)
        c.fillStyle='#fff0ad75';c.fillRect(-.1,1.9,.2,i%2?.38:.66);c.restore()
      }
      ring(c,6,y,1.65,'#fff0ad75',.11)
    }else if(arena===1){
      // Loading stripes and arrows in the long bay.
      c.fillStyle='#1c272f96';c.fillRect(0,0,W/6,H)
      for(let i=0;i<H;i+=.8){
        c.save();c.translate(W/6,i);c.rotate(.56)
        c.fillStyle='#ffbd48b0';c.fillRect(-.52,0,1.04,.34);c.restore()
      }
      for(let i=0;i<3;i++){
        c.beginPath();c.moveTo(1+i*.7,2.4);c.lineTo(1.45+i*.7,1.7);c.lineTo(1+i*.7,1)
        c.lineWidth=.2;c.strokeStyle='#ffdc8caa';c.stroke()
      }
    }else{
      // Narrow walnut parquet and a green carpet runner.
      for(let x=0;x<W;x+=.8){
        c.fillStyle='#240f0859';c.fillRect(x,0,.03,H/2)
        for(let y=x%3;y<H/2;y+=3)c.fillRect(x,y,.8,.038)
      }
      c.fillStyle='#14433fc2';c.fillRect(0,0,W,2.45)
      c.fillStyle='#f9db9294'
      for(const y of [.23,.36,2.09,2.22])c.fillRect(0,y,W,.04)
    }
    c.restore()
    text(c,right?'OST':'WEST',right?W-2.8:2.8,right?1.3:H-1.3,.68,'#ffe9b695')
  }
  for(const [x,y,w,h,id] of map.rooms){
    c.fillStyle=['#8c3415a8','#183c4dba',id.startsWith('A')?'#275551bb':'#792e2fba'][arena];c.fillRect(x,y,w,h)
    for(let i=.55;i<h;i+=.55){
      c.fillStyle='#100c0857';c.fillRect(x,y+i,w,.04)
      c.fillStyle='#ffd99250';c.fillRect(x,y+i+.04,w,.02)
    }
    text(c,id,x+w/2,y+h/2,2.1,'#fffada54')
  }
  const X=map.W/2,Y=map.H/2
  ring(c,X,Y,2.1,'#fff8c073');ring(c,X,Y,2.24,'#fff8c055')
  for(let i=0;i<24;i++){
    c.save();c.translate(X,Y);c.rotate(i*tau/24)
    c.fillStyle='#fff8c077';c.fillRect(-.04,1.81,.08,.23);c.restore()
  }
  for(const [x,y] of map.starts){
    ring(c,x,y,.46,'#ffecaf68',.04)
    text(c,'◇',x,y,.62,'#fff4c475')
  }
  for(const b of map.beams)beam(c,b,map.arena)
  for(const [x,y,r] of map.posts)c.drawImage(tiles,714,85,425,461,x-r,y-r*1.05,r*2,r*2.15)
}
function ground(c,base,map,view,broken){
  const tile=base.width/map.W
  c.drawImage(base,view.x*tile,view.y*tile,view.w*tile,view.h*tile,view.x,view.y,view.w,view.h)
  map.crates.forEach(([x,y],i)=>{
    if(!(broken>>i&1)&&inside(view,x,y,1))c.drawImage(tiles,98,90,457,459,x-.51,y-.5,1.02,1.04)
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
    gate(c,x,y,w,opened[i])
    c.restore()
  })
}
export function preview(canvas,n,arena){
  const map=workshop(widthFor(n),arena)
  terrain(canvas,map)
  const c=canvas.getContext('2d')
  for(const [x,y] of map.crates)c.drawImage(tiles,98,90,457,459,x-.51,y-.5,1.02,1.04)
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
  if(k===4){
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
function tracer(c,[,at,,x,y,k,a,len],t,me,blocks){
  if(t-at>=6)return
  if(me&&(!sees(blocks,me,{x,y})||!sees(blocks,me,{x:x+len*Math.cos(a),y:y+len*Math.sin(a)})))return
  c.save();c.translate(x,y);c.rotate(a)
  c.globalAlpha=clamp(1-(t-at)/6,0,1)
  c.fillStyle=k===1?'#ff9b4a77':'#ffd94599';c.fillRect(.55,-.055,len-.55,.11)
  c.fillStyle=k===1?'#ffeaba':'#fffedb';c.fillRect(.55,-.016,len-.55,.032)
  c.restore()
}
function armedPaw(c,p,t){
  const a=p.spin?t*.24:p.a
  const left=Math.cos(a)<-.001
  c.save();c.rotate(a)
  c.translate((p.spin?.93:.54)-.13*clamp(1-(t-p.shot)/6,0,1),left?-.14:.14)
  if(left)c.scale(1,-1)
  weapon(c,p.k)
  dot(c,-.15,.12,.107,'#e6a651','#744524')
  c.restore()
}
function figure(c,p,mine,t,scale,locked){
  const a=p.a,k=p.k,walking=p.walk?Math.sin(t*.51):0
  // Quantize only the body. The barrel and light still follow the exact aim.
  const heading=(Math.round(Math.round(a*1000)/1000*4/Math.PI)+2)&7
  const behind=(heading===0||heading===1||heading===7)&&!p.spin
  c.save();c.translate(p.x,p.y);c.scale(scale,scale)
  c.beginPath();c.ellipse(.03,.31,.52,.2,0,0,tau);c.fillStyle='#110a06a3';c.fill()
  if(p.shield>t){
    box(c,-.54,.08,1.08,.43,.06,'#b87138',gold)
    dot(c,0,0,.63,'#7bf8db42');ring(c,0,0,.65,'#8dfff2',.07,(p.shield-t)/54)
  }
  if(mine){
    ring(c,0,0,.63,ink,.16);ring(c,0,0,.68,'white',.04);ring(c,0,0,.58,'white',.04)
    if(p.recover>t)ring(c,0,0,.745,gold,.045,1-(p.recover-t)/80)
    if(p.collect!=null)ring(c,0,0,.8,'#75ffc0',.06,(t-p.collect)/21)
    c.save();c.rotate(a);c.beginPath();c.moveTo(.61,-.32);c.lineTo(.97,-.21);c.lineTo(.71,-.07)
    c.fillStyle=locked?gold:'white';c.fill();c.restore()
  }
  if(behind)armedPaw(c,p,t)
  c.save();c.translate(0,-Math.abs(walking)*.07)
  c.rotate(p.slide>t?.38:walking*.072)
  const hit=t-p.hit<6
  if(hit||p.slide>t)c.scale(1.13,.76)
  if(p.walk&&p.slide<=t)for(const side of [-1,1]){
    dot(c,side*.18,.41+walking*.075*side,.106,'#bd7136','#502e17')
  }
  animal8(c,p.avatar,0,0,1.26,heading)
  if(hit){
    if(heading===4)for(const x of [-.135,.135]){dot(c,x,-.016,.087,cream);dot(c,x,-.016,.033,ink)}
    c.strokeStyle='#57220e';c.lineWidth=.024;c.beginPath();c.moveTo(0,-.4);c.lineTo(-.06,-.27);c.lineTo(.03,-.19);c.stroke()
  }
  c.restore()
  if(!behind)armedPaw(c,p,t)
  if(p.shield>t)dot(c,-.43,-.15+Math.sin(t*.45)*.13,.12,'#fcbd76',ink)
  if(p.loading>t)ring(c,0,0,.72,'#ffb744',.085,1-(p.loading-t)/(weapons[k].reload*60))
  c.restore()
}
function label(c,p,mine,z,view,px,reserved){
  c.save()
  const name=mine?'DU':p.name.replace(/ · Bot$/,'').slice(0,11)
  const f=Math.max(.31*z,12/px),w=Math.max(1.1*z,Math.min(3.1*z,f*(.63*name.length+.52)))
  const x=clamp(p.x,view.x+w/2,view.x+view.w-w/2),offset=.84*z+f*.65
  // Keep the muzzle and aim marker clear when the weapon points up.
  const side=Math.sin(p.a)<-.65?1:-1
  const options=[offset,-offset,offset+f*1.6,-offset-f*1.6].map(d=>p.y+d*side)
  const free=y=>y>view.y+f*.7&&y<view.y+view.h-f*.9&&reserved.every(r=>Math.abs(x-r.x)>w/2+r.w||Math.abs(y-r.y)>f*.86+r.h)
  const y=options.find(free)??options.find(y=>y>view.y+f*.7&&y<view.y+view.h-f*.9)??p.y
  reserved.push({x,y,w:w/2,h:f*.86})
  c.translate(x,y)
  box(c,-w/2,-f*.61,w,f*1.25,f*.5,mine?cream:'#05100ff5',mine?ink:'#baaa7a',.023)
  text(c,name,0,0,f,mine?ink:cream,w-.14)
  box(c,-w*.44,f*.55,w*.88,f*.32,.08,ink)
  box(c,-w*.43,f*.60,w*.86*p.hp/100,f*.2,.04,p.hp>50?'#8cffb5':p.hp>30?gold:'#ff5845')
  c.restore()
}
// Intersect the warm torch and the short peripheral light with the first solid
// on each ray. Never use the light texture as a substitute for host visibility.
function illuminate(c,base,blocks,p,map,view,broken){
  const {x,y,a}=p
  // Only test solids whose bounding box intersects the light's reach.
  const nearby=blocks.filter(o=>o.radius
    ?Math.abs(o.x-x)<=REACH+o.radius&&Math.abs(o.y-y)<=REACH+o.radius
    :o.l<=x+REACH&&o.r>=x-REACH&&o.t<=y+REACH&&o.b>=y-REACH)
  c.save()
  c.beginPath()
  for(let i=0;i<=300;i++){
    const offset=-Math.PI+i*tau/300,r=Math.abs(offset)<=HALF?REACH:NEAR
    const u=Math.cos(a+offset),v=Math.sin(a+offset)
    const length=trace(nearby,x,y,u,v,r)
    c.lineTo(x+u*length,y+v*length)
  }
  c.closePath();c.clip()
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
export function renderer(canvas){
  const c=canvas.getContext('2d',{alpha:false}),base=document.createElement('canvas'),field=canvas.parentElement
  const fx=effects()
  let map,blocks,opened=[],seed,lastEvent=0,nowState,view,focus,touch,cssWidth
  let time=0,lastFrame,frames=[],from,f
  function resize(){
    touch=document.body.classList.contains('touch')
    const portrait=innerHeight>innerWidth
    const w=field.clientWidth*(touch&&!portrait?.70:1)-18,h=field.clientHeight-18-(touch&&portrait?Math.min(innerHeight*.36,224):0)
    cssWidth=Math.max(2,Math.min(w,h*2))
    const real=Math.round(cssWidth*Math.min(devicePixelRatio,2)/2)*2
    if(canvas.width!==real){canvas.width=real;canvas.height=real/2}
    canvas.style.width=cssWidth+'px';canvas.style.height=cssWidth/2+'px'
  }
  function accept(s,id,prefs,sound){
    if(seed!==s.seed){
      seed=s.seed;lastEvent=0;map=workshop(widthFor(s.players.length),s.arena)
      nowState=null;opened=map.doors.map(()=>0);fx.reset();resize()
      const tile=clamp(Math.round(canvas.width*2/map.W),24,56)
      base.width=map.W*tile;base.height=map.H*tile
      terrain(base,map)
      focus=view=lastFrame=null;frames=[]
    }
    if(!nowState||nowState.broken!==s.broken||nowState.open!==s.open)blocks=solids(map,s.broken,s.open)
    if(s.t===nowState?.t)frames.pop()
    frames.push(s)
    if(frames.length>5)frames.shift()
    nowState=s
    for(const ev of s.events){
      if(ev[0]<=lastEvent)continue
      lastEvent=ev[0]
      if(ev[2]==='ray')continue
      sound(ev[2],ev[5],prefs)
      fx.add(ev,blocks,prefs)
    }
  }
  function interpolate(v){
    const old=from?.players.find(o=>o.id===v.id)
    if(old?.x==null||Math.hypot(old.x-v.x,old.y-v.y)>1)return v
    return {...v,x:old.x+(v.x-old.x)*f,y:old.y+(v.y-old.y)*f}
  }
  // Sample the host timeline just behind the latest packet. Motion can
  // advance on each display refresh, but never extrapolates through cover.
  function prepare(s,id,now){
    const dt=lastFrame==null?0:clamp((now-lastFrame)*RATE/1000,0,4)
    if(lastFrame==null||s.t-time>6)time=s.t
    else time=clamp(time+dt*clamp(1+(s.t-time-1.6)*.08,.9,1.1),s.t-3,s.t)
    lastFrame=now
    const next=frames.find(v=>v.t>=time)||s
    from=frames[frames.indexOf(next)-1]
    f=from?clamp((time-from.t)/(next.t-from.t),0,1):1
    const own=s.players.find(p=>p.id===id)
    const p=next.players.find(v=>v.id===id)
    const was=focus
    focus=own?.alive?interpolate(p?.alive?p:own):null
    if(!own||focus||!view)view=follow(map,focus,was?view:null)
    for(let i=0;i<opened.length;i++)opened[i]+=((s.open>>i&1)-opened[i])*(1-.68**dt)
    return next
  }
  function mouseAngle(cursor,p){
    return aim(view||follow(map,p),focus||p,cursor,canvas.getBoundingClientRect())
  }
  function draw(s,id,next,prefs,angle,locked){
    const own=s.players.find(p=>p.id===id),t=time
    const me=focus?{...focus,a:angle}:null
    const scale=canvas.width/view.w,px=cssWidth/view.w
    c.setTransform(scale,0,0,scale,-view.x*scale,-view.y*scale)
    ground(c,base,map,view,s.broken)
    const z=clamp(27/px,1,1.64)
    c.fillStyle=own?'#020a1cb5':'#02101b58';c.fillRect(view.x,view.y,view.w,view.h)
    if(me)illuminate(c,base,blocks,me,map,view,s.broken)
    fx.draw(c,t,s,prefs,blocks,me,!!own)
    const shown=[],reserved=[]
    s.pads.forEach((pad,i)=>{
      const [x,y]=map.plates[i]
      if(!inside(view,x,y,1))return
      c.save();c.translate(x,y)
      const lit=pad&&pad[0]!==-1&&(!own||me&&sees(blocks,me,{x,y}))
      if(!lit)c.globalAlpha=.47
      else if(pad[1]>t){
        ring(c,0,0,.89,cream,.055,clamp(1-(pad[1]-t)/60,0,1));c.globalAlpha=.55
      }
      if(lit)reserved.push({x,y,w:.68,h:.68})
      pickup(c,lit?pad[0]:-1,0,0,lit?1.52:1.28)
      c.restore()
    })
    drawDoors(c,map,opened,view,own,me,blocks)
    if(!own||me)for(const e of s.events)if(e[2]==='ray')tracer(c,e,t,me,blocks)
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
    for(const v of s.players){
      if(v.x==null)continue
      const mine=v.id===id,sample=next.players.find(o=>o.id===v.id)
      const p=mine?me:interpolate(sample?.x!=null?sample:v)
      if(!mine&&!inside(view,p.x,p.y))continue
      if(!p||!mine&&own&&(!me||!sees(blocks,me,p)))continue
      figure(c,p,mine,t,z,locked);shown.push(p)
      reserved.push({x:p.x,y:p.y,w:z*.5,h:z*.5})
    }
    if(me){
      const u=Math.cos(angle),v=Math.sin(angle)
      const d=Math.min(4.5,trace(blocks,me.x,me.y,u,v,REACH)-.11)
      if(d>1.3*z){
        const x=me.x+u*d,y=me.y+v*d
        reserved.push({x,y,w:.33*z,h:.33*z})
        ring(c,x,y,.25*z,ink,.09);ring(c,x,y,.25*z,locked?gold:cream,.046);dot(c,x,y,.049,cream)
      }
    }
    for(const p of shown)label(c,p,p.id===id,z,view,px,reserved)
  }
  return {resize,accept,prepare,mouseAngle,draw}
}
