import {holeBase,flag,sphere} from './equipment.js'
import {boss} from './materials.js'
import {drawPlan} from './workshop-art.js'
import {local,cover,pose} from './blue-motion.js'
import {grassFringe} from './surface-art.js'
import {trackRoll} from './roll.js'
import {site,backdrop,motion,legacyProps} from './world-art.js'
import {HZ,courses,W,H,clamp,narrow,onMat} from './courses.js'
import {green} from './greens.js'
import {sails} from './obstacles.js'
import {deg,preview} from './flight.js'
import {placeTag,accents} from './feedback.js'

export const colors=['#fffdf1','#ff615c','#48e6ff','#ffd741','#c092ff','#ff76be','#84f575','#ff934d','#8fb6ff','#ffd0a1','#9eeeda','#fea6bb']
const ink='#15394f',cream='#fff1cf',gold='#ffd76d',red='#af3d23'
const canvas=document.querySelector('#course'),ctx=canvas.getContext('2d')
let screen,scale=1,rotation=0,camera
let tagScene
const tagSides=new Map()
function line(points,color,width=2,dash=[]){
  ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width
  for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  ctx.stroke();ctx.setLineDash([])
}
function dot(x,y,r,color,border,width=2){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
  if(border){ctx.lineWidth=width;ctx.strokeStyle=border;ctx.stroke()}
}
function arrow(x,y,a,l,c,width){
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  for(const [color,w] of [[ink,width+3],[c,width]]){
    line([0,0,l,0],color,w)
    line([l-11,-9,l,0,l-11,9],color,w)
  }
  ctx.restore()
}
function label(x,y,t,z=22,bg=cream,fg=ink){
  ctx.save();ctx.translate(x,y);ctx.rotate(-rotation)
  z=Math.max(z,13/scale)
  ctx.font='800 '+z+'px Barlow'
  const w=ctx.measureText(t).width+z*1.1,h=z*1.5
  ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,z*.26)
  ctx.fillStyle=bg;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke()
  ctx.fillStyle=fg;ctx.fillText(t,0,1)
  ctx.restore()
}
function background(hole){
  return site(courses[hole].scene)
}
function landscape(g,hole,tick,focus,less,players,training=false){
  const c=courses[hole],image=background(hole)
  if(c.plan)return drawPlan(g,c,image,tick,focus,players,less,training)
  if(c.scene!=null){
    backdrop(g,c)
    motion(g,c,tick,focus,less)
    return
  }
  if(image.naturalWidth)g.drawImage(image,0,0,W,H)
  if(c.theme!=null)g.drawImage(green(c),0,0,W,H)
  if(c.mills)sails(g,c,tick)
}
const cards=new Map()
export function courseCard(hole){
  if(cards.has(hole))return cards.get(hole)
  const card=document.createElement('canvas')
  card.width=480;card.height=270
  card.setAttribute('aria-hidden','true')
  paintCard(card,hole)
  cards.set(hole,card)
  return card
}
export function paintCard(card,hole){
  const g=card.getContext('2d')
  card.dataset.hole=String(hole)
  const paint=()=>{
    if(card.dataset.hole!==String(hole))return
    const c=courses[hole]
    g.setTransform(card.width/W,0,0,card.height/H,0,0)
    landscape(g,hole,0)
    if(c.gate&&c.scene==null){
      g.fillStyle=ink;g.fillRect(c.gate[0]-19,c.gate[1]-45,38,90)
      g.fillStyle=gold;g.fillRect(c.gate[0]-8,c.gate[1]-38,16,76)
    }
    g.save()
    g.translate(...c.tee)
    g.lineWidth=5;g.strokeStyle='#231722';g.beginPath();g.arc(0,0,31,0,Math.PI*2);g.stroke()
    sphere(g,31,colors[0])
    g.restore()
    holeBase(g,c,0,true)
    flag(g,c,0,true)
    card.dataset.ready='true'
  }
  const image=background(hole)
  delete card.dataset.ready
  const loaded=()=>{
    const c=courses[hole]
    const sheet=!c.plan&&c.scene!=null?legacyProps():null
    if(!sheet||sheet.complete)paint()
    else sheet.addEventListener('load',paint,{once:true})
  }
  if(image.naturalWidth)loaded()
  else image.addEventListener('load',loaded,{once:true})
}
function terrain(s,less,now,focus,highlights){
  const c=courses[s.hole]
  const training=!s.session&&s.players.length===1&&s.phase==='playing'
  landscape(ctx,s.hole,s.tick,focus??s.players.find(p=>!p.done&&p.tilt!=null),less,s.players,training)
  if(c.posts?.length)for(const e of highlights){
    if(e.type!=='bumper')continue
    const t=e.age/36
    if(t<0||t>=1)continue
    const post=c.posts.find(o=>o.k==='k'&&Math.hypot(o.x-e.x,o.y-e.y)<o.r+24)
    if(!post)continue
    ctx.save();ctx.translate(post.x,post.y)
    const pulse=Math.sin(t*Math.PI*2.7)*(1-t)**2
    if(!less)boss(ctx,post.r*(1+.21*pulse),c.theme,true)
    ctx.globalAlpha=(1-t)**2
    dot(0,0,post.r*(less?1:1+t*.9),'transparent','#fffabb',7)
    dot(0,0,.58*post.r,'#fff6acb0')
    for(let i=0;i<e.count;i++){
      const a=i*Math.PI*2/e.count,r=post.r*(1.1+t*.9)
      line([r*Math.cos(a),r*Math.sin(a),(r+12)*Math.cos(a),(r+12)*Math.sin(a)],'#ffda62',4)
    }
    ctx.restore()
  }
  if(c.art==='dust'||c.scene!=null){
    if(focus&&!focus.shots){
      const {x,y,w,h}=c.mat
      for(const i of [-1,1])for(const j of [-1,1]){
        const u=x+(1+i)*w/2,v=y+(1+j)*h/2
        const corner=[u-i*32,v,u,v,u,v-j*32]
        line(corner,'#63371480',7)
        line(corner,'#fff8dfdf',4)
      }
    }
    if(!less&&(c.art==='dust'||c.scene<=2&&!c.plan))for(let i=0;i<42;i++){
      const t=(now/8100+i*.618)%1
      dot(85+(i*419.7)%1365+123*t,275+(i*187)%520-49*t+7*Math.sin(t*7+i),
        1+i%3*.55,'rgba(255,244,193,'+.55*Math.sin(t*Math.PI)+')')
    }
  }
  if(c.channels&&c.scene==null){
    if(!less){
      for(const [x,y] of [[710,573],[936,566],[1084,524],[135,270],[681,377],[1055,677]]){
        const t=(now/2600+x*.015)%1
        ctx.beginPath();ctx.ellipse(x,y,18+43*t,5+15*t,-.19,.25,2.1)
        ctx.strokeStyle='rgba(232,250,255,'+.58*Math.sin(Math.PI*t)+')'
        ctx.lineWidth=2.6;ctx.stroke()
      }
    }
    for(const ch of c.channels){
      for(const {x,y} of [ch,ch.out]){
        ctx.save();ctx.translate(x,y);ctx.rotate(-rotation)
        ctx.fillStyle=ch.color;ctx.font='900 40px Barlow';ctx.fillText(ch.name,0,1)
        ctx.restore()
      }
    }
    if(!less)for(const p of s.players){
      if(!p.transit||p.done)continue
      const ch=c.channels[p.transit.index],t=p.transit.step/p.transit.duration
      for(let j=1;j<=9;j++){
        const f=t-j*.013
        if(f<=0)break
        dot(p.transit.x+(ch.out.x-p.transit.x)*f,p.transit.y+(ch.out.y-p.transit.y)*f+4*ch.bend*f*(1-f)+Math.sin(j*4+now*.01)*6,
          7-j*.56,'#9cebff66','#c4f9ff',1.8)
      }
      dot(ch.out.x,ch.out.y,51+Math.sin(now/100)*6,'transparent',ch.color,4)
    }
  }
  if(!c.plan&&s.hole===2){
    // Wide open ramp overlays the illustrated diagonal. The lower rail continues to the shore.
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(426,738);ctx.lineTo(974,481);ctx.lineTo(1347,315)
    ctx.lineTo(1383,344);ctx.lineTo(964,553);ctx.lineTo(423,758)
    ctx.closePath();ctx.clip()
    ctx.fillStyle='#95633d';ctx.fillRect(400,300,1000,500)
    for(let i=0;i<69;i++){
      const x=415+14.5*i,y=750-(x-415)*.44
      line([x-25,y-58,x+25,y+58],['#d2a15d','#ddb371','#dbad69'][i%3],12)
      line([x-23,y-58,x+27,y+58],'#edc88d',2)
    }
    ctx.restore()
    line([423,758,964,553],'#973f27',10)
    line([423,755,964,550],'#ffd19d',6)
    for(const [x,y,a] of [[785,498,-151],[746,476,-151],[765,214,-14],[817,203,-14],[1100,457,-26],[1162,426,-26]])
      arrow(x,y,a*deg,28,'#fff5cd',4)
  }
  for(const w of c.water){
    const l=[w[0],w[1],w[2],w[3]]
    if(c.scene!=null){
      line(l,'#14243366',6)
      line(l,c.scene===26?'#e7b5ff':'#bdfaff',3.5,[9,15])
    }else{
      line(l,'#0b5373',12);line(l,'#a8e8ec',5,[10,13])
    }
  }
  if(c.gate&&c.scene==null){
    const [x,y]=c.gate,left=Math.max(0,s.gate-s.tick),active=s.gate>s.tick&&s.tick>=0
    ctx.fillStyle=ink+'be';ctx.fillRect(x-16,y-29,32,58)
    for(const yy of [-36,36]){
      line([x-21,y+yy,x+21,y+yy],ink,17)
      line([x-18,y+yy,x+18,y+yy],gold,9)
    }
    const a=active?-35*deg:0,b=active?0:-35*deg
    const crowd=s.players.some(p=>!p.done&&Math.hypot(p.x-x,p.y-y)<108)
    if(crowd)ctx.globalAlpha=.4
    line([x+22,y+Math.sin(b)*25,x+100*Math.cos(b),y+100*Math.sin(b)],ink,6,[8,8])
    line([x+22,y+Math.sin(b)*25,x+100*Math.cos(b),y+100*Math.sin(b)],'white',3,[8,8])
    arrow(x-7,y,a,25,gold,5)
    arrow(x+28,y+Math.sin(a)*30,a,73,gold,6)
    ctx.globalAlpha=1
    line([x,y-49,x,y-104],ink,3,[4,6])
    label(x,y-131,active?'TOR  '+(left/HZ).toFixed(1).replace('.',',')+' s':'TOR  ·  FREI',23,active&&left<60?red:cream,active&&left<60?cream:ink)
    line([x-56,y-105,x+56,y-105],ink,8)
    line([x-56,y-105,x-56+(active?left/(4*HZ):1)*112,y-105],gold,4)
  }
  holeBase(ctx,c,less?0:now/330)
  if(!less&&!c.channels&&c.scene==null&&c.art!=='dust'){
    // Circular ripples and foam on open sea, away from the putting surface.
    const water=[[[276,186],[1360,209],[1237,130]],[[732,555],[914,632],[838,367]],[[239,392],[1096,318],[1201,592]]]
    for(const [u,v] of water[s.hole]??[[510,230],[1100,760]]){
      for(let j=0;j<3;j++){
        const phase=(now/3200+j/3+u*.002)%1
        ctx.beginPath()
        ctx.ellipse(u,v,10+phase*66,4+phase*19,-.12,.2,2.4)
        ctx.strokeStyle='rgba(232,250,255,'+(.35*Math.sin(phase*Math.PI))+')'
        ctx.lineWidth=2;ctx.stroke()
      }
    }
    if(s.hole>2)return
    const [lx,ly]= [[643,58],[1601,691],[1507,494]][s.hole]
    const pulse=.5+.5*Math.cos(now/545)
    const light=ctx.createRadialGradient(lx,ly,0,lx,ly,46)
    light.addColorStop(0,'rgba(255,251,181,'+pulse+')')
    light.addColorStop(1,'#ffe49300')
    dot(lx,ly,46,light)
    const sweep=(now/70)%1750
    for(let i=0;i<3;i++){
      const a=sweep-40*i,b=(s.hole===2?110:175)+Math.sin(a/96)*12+18*i
      const u=Math.cos(now/220+i)*4
      line([a-10,b-u,a,b+4,a+10,b-u],'#fff4d8c4',2.8)
    }
  }
}
const rolls=new Map()
// One sprite per slot, at the exact subpixel position and opacity. Keep
// markers and terrain outside it. A moving camera would rebuild it every frame.
const stillBalls=new Map()
let fixedView=false
function renderBall(p,r,color){
  const q=rolls.get(p.slot).q
  if(!fixedView||p.rolling||p.inside||p.z||p.transit||p.ride||p.convey||!document.fonts.check('900 20px Barlow'))
    return sphere(ctx,r,color,p.slot+1,q,p.z>0,rotation)
  const m=ctx.getTransform(),px=Math.floor(m.e),py=Math.floor(m.f)
  const key=[r,color,rotation,ctx.globalAlpha,m.a,m.b,m.c,m.d,m.e-px,m.f-py,...q].join(',')
  let row=stillBalls.get(p.slot)
  if(!row||row.key!==key){
    const half=Math.ceil(r*Math.hypot(m.a,m.b)*1.6)+22
    const tile=row?.tile??document.createElement('canvas')
    tile.width=tile.height=2*half
    const g=tile.getContext('2d')
    g.setTransform(m.a,m.b,m.c,m.d,half+m.e-px,half+m.f-py)
    g.globalAlpha=ctx.globalAlpha
    sphere(g,r,color,p.slot+1,q,false,rotation)
    row={key,tile,half}
    stillBalls.set(p.slot,row)
  }
  ctx.save();ctx.resetTransform();ctx.globalAlpha=1
  ctx.drawImage(row.tile,px-row.half,py-row.half);ctx.restore()
}
function ball(p,s,mine,less,watched,signal){
  const color=colors[p.slot],r=Math.max(18,10.5/scale)
  if(!less&&p.rolling&&!p.inside){
    const length=110*Math.min(1,Math.hypot(p.vx,p.vy)/900)
    if(length>r){
      // The trail belongs to the ball, not its ground projection during a jump.
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-rotation)
      ctx.translate(0,-(p.z||0)*1.12)
      ctx.rotate(rotation+Math.atan2(p.vy,p.vx))
      const trail=ctx.createLinearGradient(-length,0,-r*.6,0)
      trail.addColorStop(0,color+'00');trail.addColorStop(1,color+'d9')
      ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(-r*.6,-r*.56);ctx.lineTo(-r*.6,r*.56)
      ctx.fillStyle=trail;ctx.fill()
      line([-length,0,-r*.6,0],trail,3.5)
      ctx.restore()
    }
  }
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-rotation)
  if(p.deckScale)ctx.scale(p.deckScale,p.deckScale)
  else if(p.inside){
    ctx.globalAlpha*=.73
    ctx.scale(.8,.8)
  }
  if(p.z>0){
    const height=p.z*1.12,size=1+p.z/220
    ctx.beginPath();ctx.ellipse(0,0,r*.98,r*.55,0,0,Math.PI*2)
    ctx.fillStyle='#101828c9';ctx.fill()
    // Keep the projection legible on dark water even at overview scale.
    ctx.lineWidth=Math.max(1.6,1.25/scale);ctx.strokeStyle='#c2edff9e';ctx.stroke()
    line([0,0,0,-height],cream,2,[3,6])
    ctx.translate(0,-height);ctx.scale(size,size)
  }
  const pref=globalThis.lcPersonal||{}
  if(mine?pref.mark!==false:watched){
    const status=mine?signal:''
    ctx.setLineDash(status==='pending'?[r*4,r*1.18]:status==='ready'?[]:[r*1.72,r*.87])
    dot(0,0,r*1.65,'transparent','#130d1bcb',5)
    dot(0,0,r*1.65,'transparent',status==='ready'?'#86ffeb':gold,2.8)
    ctx.setLineDash([])
  }
  const safe=p.ghost>s.tick||p.shield>s.tick||!p.shots||s.tick-p.launched<96||onMat(courses[s.hole],p)||
    Math.hypot(p.x-courses[s.hole].tee[0],p.y-courses[s.hole].tee[1])<65||
    (!p.rolling&&s.tick-p.readyAt>=96&&narrow(s.hole,p))
  if(safe&&s.contacts&&!p.inside&&!p.z){
    ctx.setLineDash([4,5]);dot(0,0,r*1.27,'transparent','#17101cc4',3.5);dot(0,0,r*1.27,'transparent','#fff',2);ctx.setLineDash([])
  }
  if(mine&&pref.ball===1)dot(0,0,r,color,ink,2)
  else renderBall(p,r,color)
  if(mine&&pref.ball===2)dot(0,0,r,'transparent','#adfff7',4)
  if(mine&&pref.pattern)label(0,0,pref.pattern===1?'○':'★',r,'white')
  if(!p.z&&!p.inside)for(const o of courses[s.hole].parts??[]){
    if(o.k!=='z')continue
    const density=cover(o,...local(o,p))
    if(density)grassFringe(ctx,r,density)
  }
  ctx.restore()
}
function point(x,y){return new DOMPoint(x,y).matrixTransform(screen)}
export function mouse(x,y){
  if(!screen)return
  return new DOMPoint(x,y).matrixTransform(screen.inverse())
}
export function orient(){return rotation}
function sink(e,now,drops=0){
  const t=clamp((now-e.start)/e.duration,0,1),water=e.type==='water'
  const r=Math.max(18,10.5/scale)*(1-t*t)
  if(!r)return
  ctx.save();ctx.translate(e.x,e.y);ctx.rotate(-rotation)
  ctx.save();ctx.translate(0,t*8)
  sphere(ctx,r,colors[e.slot],null,rolls.get(e.slot)?.q,true,rotation)
  ctx.restore()
  ctx.globalAlpha=Math.sqrt(t)
  dot(0,t*8,r,water?'#135978':'#070918')
  if(water&&drops){
    ctx.globalAlpha=1-t
    const radius=11+59*Math.sqrt(t)
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2)
    ctx.strokeStyle='#1059738a';ctx.lineWidth=6*(1-t);ctx.stroke()
    ctx.strokeStyle='#c9ffff';ctx.lineWidth=3*(1-t);ctx.stroke()
    for(let i=0;i<drops;i++){
      const a=i*2.4,d=(29+8*(i%5))*t+7
      const x=Math.cos(a)*d,y=Math.sin(a)*d-(110+27*(i%4))*t*(1-t)
      const size=(2+i%4)*(1-.55*t)
      dot(x,y,size,'#80e6ff','#196d97',1)
      dot(x-size*.28,y-size*.34,size*.55,'#f1ffff')
    }
  }
  ctx.restore()
}
// A small hand points into the mat from the side opposite the initial aim.
const handShape=new Path2D('M-3 -1 Q-3 -4 0 -4 Q3 -4 3 -1 L3 7 Q6 4 8 8 Q11 6 13 10 Q18 8 18 14 L17 21 L14 27 L0 27 L-10 15 Q-12 10 -8 10 L-3 14 Z')
function teeHand(x,y,angle){
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(-rotation)
  const side=Math.cos(angle*deg+rotation)>0?-1:1
  ctx.scale(side/scale,1/scale)
  ctx.translate(Math.max(15,21*scale),-5)
  ctx.rotate(-.43)
  ctx.lineWidth=3;ctx.strokeStyle=ink;ctx.fillStyle=cream
  ctx.stroke(handShape);ctx.fill(handShape)
  line([1,23,15,23],gold,3)
  ctx.restore()
}
export function draw(s,hero,follow,aim,less,now,overview,effects=[],hand=false,signal='',extraTicks=0){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio)
  if(!w||!h)return
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  const vertical=h>w,zoom=follow!=null
  rotation=vertical?-Math.PI/2:0
  const top=vertical?63:0,foot=vertical?88:0
  const area=h-top-foot
  scale=vertical?Math.max(w/H,area/(zoom?570:850)):Math.min(w/W,h/H)*(zoom?1.6:1)
  const focus=s.players[follow]??hero
  let x=W/2,y=H/2
  if(focus&&(vertical||zoom)&&!(vertical&&overview)){
    const half=(vertical?area:w)/scale/2,radius=(vertical?w:area)/scale/2
    const direction=aim?Math.cos(aim.angle*deg):Math.sign(focus.vx)
    const mat=courses[s.hole].mat&&!focus.shots
    x=clamp(mat?courses[s.hole].tee[0]:focus.x+direction*Math.min(half*.29,115),half,W-half)
    y=clamp(mat?courses[s.hole].tee[1]:focus.y,radius,H-radius)
  }else if(vertical)scale=Math.min(w/H,area/W)
  if(!camera||camera.hole!==s.hole||less||!focus?.rolling)camera={x,y,hole:s.hole}
  else {camera.x+=(x-camera.x)*.24;camera.y+=(y-camera.y)*.24}
  const previous=screen
  screen=new DOMMatrix().translate(w/2,top+area/2).rotate(rotation/deg).scale(scale).translate(-camera.x,-camera.y)
  fixedView=previous&&previous.e===screen.e&&previous.f===screen.f&&previous.a===screen.a&&previous.b===screen.b
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.transform(screen.a,screen.b,screen.c,screen.d,screen.e,screen.f)
  ctx.lineCap=ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle'
  if(!s.contacts)s={...s,gate:focus?.gate??0}
  const highlights=accents(s.events,s.tick+extraTicks,focus?.slot,less)
  terrain(s,less,now,focus,highlights)
  const protect=(x,y,r)=>{const pos=point(x,y);return {x:pos.x,y:pos.y,r}}
  const circles=[protect(...courses[s.hole].cup,Math.max(32*scale,20))]
  const pref=globalThis.lcPersonal||{}
  const teeAim=aim&&hero&&!hero.shots&&courses[s.hole].mat
  if(aim&&hero){
    const {angle,power}=aim
    const points=preview(hero,s.hole,angle,power,s.gate-s.tick,s.tick)
    let gap=0,px=hero.x,py=hero.y
    const a=angle*deg
    const end=points.at(-1)??[hero.x,hero.y]
    const len=Math.max(16,Math.min(28+power*1.24,(end[0]-hero.x)*Math.cos(a)+(end[1]-hero.y)*Math.sin(a)-41))
    for(let d=35;d<35+len+10;d+=10)circles.push(protect(hero.x+d*Math.cos(a),hero.y+d*Math.sin(a),16*scale))
    for(const [x,y,kind] of points){
      if(kind==='land'||kind==='water'){
        circles.push(protect(x,y,23*scale))
        const wet=kind==='water',color=wet?'#ff785f':'#45ffdf'
        dot(x,y,18,'#0f2239bc',ink,8)
        dot(x,y,18,'transparent',color,4)
        if(wet){
          line([x-7,y-7,x+7,y+7],color,4)
          line([x-7,y+7,x+7,y-7],color,4)
        }else dot(x,y,5,color)
        continue
      }
      gap+=Math.hypot(x-px,y-py);px=x;py=y
      if(gap>12&&Math.hypot(x-hero.x,y-hero.y)>46+len){
        const style=globalThis.lcPersonal?.line
        if(style===2)line([x,y,x+8*Math.cos(a),y+8*Math.sin(a)],'white',4)
        else dot(x,y,style===1?6:4.4,style===1?gold:kind==='air'?'#65faed':'white',ink,1.5)
        gap=0
      }
    }
    arrow(hero.x+35*Math.cos(a),hero.y+35*Math.sin(a),a,len,gold,7)
  }
  effects=Array.from(effects)
  for(const e of highlights){
    if(e.type==='bumper')continue
    const {age,count}=e
    if(e.type==='rim'&&e.local){
      const [x,y]=courses[s.hole].cup,a=Math.atan2(e.y-y,e.x-x)
      ctx.save();ctx.translate(x,y);ctx.rotate(a)
      ctx.globalAlpha=less?1:1-age/24
      for(const [color,width] of [[ink,9],[gold,5]]){
        ctx.beginPath();ctx.arc(0,0,34,-.53,.53)
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
      }
      for(let j=0;j<count;j++)dot(40+age*.9,(j-1)*(9+age*.5),3,gold,ink,1)
      ctx.restore()
      continue
    }
    if(less)continue
    if(e.type==='water'){
      // Replays only have the event. In live play draw the splash once.
      if(effects.some(f=>f.type==='water'&&f.slot===e.slot))continue
    }
    ctx.globalAlpha=1-age/45
    dot(e.x,e.y,13+age*1.26,'transparent',e.type==='water'?'#9ae9ff':e.type==='blade'?'#ff6339':cream,4)

    if(e.type==='glass')for(let j=0;j<count;j++){
      const x=e.x+age*(1+Math.sin(j)*1.9),y=e.y+Math.cos(j*2.7)*age*2
      line([x,y,x+8,y-7,x+5,y+4,x,y],'#c4faff',2)
    }
    if(e.type==='cup')for(let j=0;j<count;j++)dot(e.x+Math.sin(j*3.66)*(35+age*2),e.y+Math.cos(j*3.66)*(35+age*2),5,colors[j])
    ctx.globalAlpha=1
  }
  // Use interpolated world positions even when overlapping balls share a label.
  for(const p of s.players)rolls.set(p.slot,trackRoll(rolls.get(p.slot),p,s,less))
  if(!less)for(const e of effects)sink(e,now,highlights.find(f=>f.type==='water'&&f.slot===e.slot&&f.t===e.t)?.count)
  if(!less)for(const p of s.players){
    if(p.done||p.dnf)continue
    const drain=p.convey?.kind==='drain'
    if(!drain&&!(p.reset&&courses[s.hole].plan===20))continue
    const n=drain?p.convey.n:s.tick-p.reset+Math.round(1.2*HZ)
    if(n<0||n>=54)continue
    const x=drain?p.convey.sx:p.x,y=drain?p.convey.sy:p.y
    const opening=courses[s.hole].parts.find(o=>drain?o.k==='a'&&Math.hypot(o.x-x,o.y-y)<=o.r+1:o.k==='c')
    if(!opening)continue
    const f=n/54
    sink({x:x+(opening.x-x)*f*.66,y:y+(opening.y-y)*f*.66,slot:p.slot,start:now-n,duration:54},now)
  }
  const alive=s.players.filter(p=>!p.done&&!p.reset&&!p.dnf&&
    p.convey?.kind!=='drain'&&(!p.transit||courses[s.hole].channels[p.transit.index].platform))
  const tee=alive.filter(p=>!p.shots)
  // Keep the focused ball in front. Number tags share a row when several
  // players follow the same line during the protected start.
  const groups=[]
  for(const p of alive.sort((a,b)=>Number(b===focus)-Number(a===focus))){
    let x=p.x,y=p.y,deckScale
    if(p.transit){
      const b=pose(courses[s.hole].channels[p.transit.index].platform,s.tick)
      deckScale=b.scale
      x=b.x+(x-b.x)*deckScale;y=b.y+(y-b.y)*deckScale
    }
    if(courses[s.hole].plan===19){
      const board=courses[s.hole].parts[0]
      if(Math.abs(x-board.x)<=board.w/2&&Math.abs(y-board.y)<=board.h/2)
        y+=(x-board.x)*(focus?.tilt??p.tilt??-1)*.061
    }
    if(!p.shots&&tee.length>1&&p!==focus&&!courses[s.hole].mat){
      const n=tee.indexOf(p),a=n*2*Math.PI/tee.length+Math.PI*.13
      const radius=Math.max(98,43/scale)
      x+=radius*Math.cos(a);y+=radius*Math.sin(a)
      line([p.x,p.y,x,y],ink,1.3,[2,6])
    }
    const group=groups.find(q=>(p.z>0)===(q.p.z>0)&&Math.abs(p.z-q.p.z)<25&&Math.hypot(q.x-x,q.y-y)<Math.max(33,22/scale))
    if(group)group.extra.push(p.slot)
    else groups.push({p,x,y,deckScale,extra:[]})
  }
  const scene=[s.round,s.hole,vertical,focus?.slot].join('/')
  if(scene!==tagScene){tagSides.clear();tagScene=scene}
  const boxes=[],bounds={left:4,right:w-4,top:top+4,bottom:h-foot-4}
  for(const group of groups){
    const {p,x,y,deckScale}=group
    const size=(deckScale??1)*(1+(p.z||0)/220)
    const anchor=protect(x,y,Math.max(18*scale,10.5)*size*(p===focus?1.85:1.15))
    anchor.y-=(p.z||0)*1.12*scale
    circles.push(anchor)
    group.anchor=anchor
  }
  // Place complete rows in screen space before rotating back into world space.
  for(const {p,extra,anchor} of groups){
    if(anchor.x<0||anchor.x>w||anchor.y<top||anchor.y>h-foot)continue
    const tag=(items,z,key,preferred,leader=false)=>{
      z=Math.max(z,13/scale)
      ctx.save();ctx.font='800 '+z+'px Barlow'
      const gap=4,cell=Math.max(...items.map(([t])=>ctx.measureText(t).width+z*1.1))*scale+gap
      ctx.restore()
      const width=cell*items.length-gap,height=z*1.5*scale
      const box=placeTag(anchor,width,height,bounds,circles,boxes,tagSides.get(key)??preferred)
      if(!box)return false
      tagSides.set(key,box.side)
      if(leader){
        const x=clamp(anchor.x,box.x-box.hw,box.x+box.hw),y=clamp(anchor.y,box.y-box.hh,box.y+box.hh)
        const a=mouse(anchor.x,anchor.y),b=mouse(x,y)
        const cup=circles[0]
        if(Math.hypot(anchor.x-cup.x,anchor.y-cup.y)>cup.r+anchor.r+12)
          line([a.x,a.y,b.x,b.y],ink,1.6/scale)
      }
      for(const [i,[text,color]] of items.entries()){
        const pos=mouse(box.x+cell*(i-(items.length-1)/2),box.y)
        label(pos.x,pos.y,text,z,color)
      }
      return true
    }
    const mat=courses[s.hole].mat&&!p.shots
    const count='●● '+extra.length
    if(p===hero||p.slot===follow){
      const text=[p===hero?pref.mark!==false&&!p.rolling&&'DU':'#'+(p.slot+1),
        p===hero&&aim&&pref.power&&Math.round(aim.power)+' %',
        mat&&extra.length&&count].filter(Boolean).join(' · ')
      if(text)tag([[text,gold]],19,'focus',vertical||mat?'below':'above')
      if(mat)continue
    }
    if(!extra.length)continue
    const key=p.slot
    if(mat||extra.length>5||!tag(extra.map(slot=>[String(slot+1),colors[slot]]),17,key,'right',true))
      tag([[count,cream]],16,key,'right',true)
  }
  for(const {p,x,y,deckScale} of groups.reverse().sort((a,b)=>a.p.z-b.p.z)){
    if(!s.contacts&&p!==focus&&focus)ctx.globalAlpha=.5
    ball({...p,x,y,deckScale},s,p===hero,less,follow===p.slot,signal)
    ctx.globalAlpha=1
  }
  if(hand&&teeAim)teeHand(hero.x,hero.y,aim.angle)
  flag(ctx,courses[s.hole],less?0:now/330)
  if(vertical&&courses[s.hole].scene==null&&courses[s.hole].gate&&point(...courses[s.hole].gate).y<top+54){
    const t=new DOMPoint(w/2,top+24).matrixTransform(screen.inverse())
    label(t.x,t.y,s.gate>s.tick&&s.tick>=0?'TOR ↖  '+((s.gate-s.tick)/HZ).toFixed(1)+' s':'TOR ↑',21)
  }
}
