import {R,HZ,courses,W,H,clamp,narrow,onMat} from './courses.js'
import {green} from './greens.js'
import {sails} from './obstacles.js'
import {deg,preview} from './flight.js'

export const colors=['#fffdf1','#ff615c','#48e6ff','#ffd741','#c092ff','#ff76be','#84f575','#ff934d','#8fb6ff','#ffd0a1','#9eeeda','#fea6bb']
const ink='#15394f',cream='#fff1cf',gold='#ffd76d',red='#af3d23'
const images=[0,1,2,"sea0","sea1","sea2"].map(i=>{const a=new Image();a.src=i+'.webp';return a})
const harbor=new Image()
harbor.src='harbor.png'
const canvas=document.querySelector('#course'),ctx=canvas.getContext('2d')
let screen,scale=1,rotation=0,camera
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
function terrain(s,less,now){
  const c=courses[s.hole]
  const image=c.channels?harbor:images[c.theme==null?s.hole:3+c.theme]
  if(image.naturalWidth)ctx.drawImage(image,0,0,W,H)
  if(c.theme!=null)ctx.drawImage(green(c),0,0,W,H)
  if(c.mills)sails(ctx,c,s.tick)
  if(c.channels){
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
  if(s.hole===2){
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
    line(l,'#0b5373',12);line(l,'#a8e8ec',5,[10,13])
  }
  if(c.gate){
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
  const [x,y]=c.cup
  dot(x,y,31,'#fce5a226','#fff1cfa0',2)
  dot(x,y,21,'#141623','#e6bb76',3)
  line([x,y,x+4,y-87],cream,4)
  const flutter=less?0:Math.sin(now/260)*3
  ctx.beginPath();ctx.moveTo(x+6,y-86);ctx.lineTo(x+52,y-69+flutter);ctx.lineTo(x+5,y-53);ctx.fillStyle='#ff6819';ctx.fill()
  if(!less&&!c.channels){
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
function ball(p,s,mine,less,watched){
  const color=colors[p.slot],r=Math.max(18,10.5/scale)
  if(!less&&p.rolling&&!p.inside){
    const l=110/Math.max(900,Math.hypot(p.vx,p.vy))
    for(const width of [-7,0,7]){
      const a=Math.atan2(p.vy,p.vx),x=p.x-width*Math.sin(a),y=p.y+width*Math.cos(a)
      line([x,y,x-p.vx*l,y-p.vy*l],color+'cb',width?2.3:5)
    }
  }
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-rotation)
  if(p.inside){
    ctx.globalAlpha*=.73
    ctx.scale(.8,.8)
  }
  if(p.z>0){
    const height=p.z*1.12,size=1+p.z/220
    ctx.beginPath();ctx.ellipse(0,0,r*.98,r*.55,0,0,Math.PI*2)
    ctx.fillStyle='#19233099';ctx.fill()
    line([0,0,0,-height],cream,2,[3,6])
    ctx.translate(0,-height);ctx.scale(size,size)
  }
  if(mine||watched){
    dot(0,0,r*1.78,'transparent',ink,7)
    dot(0,0,r*1.78,'transparent',gold,4)
    if(!mine||!p.rolling){
      const offset=rotation||courses[s.hole].mat&&!p.shots?1:-1
      ctx.save();ctx.translate(0,offset*r*3.3);ctx.rotate(rotation)
      label(0,0,mine?'DU':'#'+(p.slot+1),19,gold)
      ctx.restore()
    }
  }
  const safe=p.ghost>s.tick||p.shield>s.tick||!p.shots||s.tick-p.launched<96||onMat(courses[s.hole],p)||
    Math.hypot(p.x-courses[s.hole].tee[0],p.y-courses[s.hole].tee[1])<65||
    (!p.rolling&&s.tick-p.readyAt>=96&&narrow(s.hole,p))
  if(safe&&s.contacts&&!p.inside&&!p.z){
    ctx.setLineDash([6,5]);dot(0,0,r*1.4,'transparent',ink,5);dot(0,0,r*1.4,'transparent','#fff',3);ctx.setLineDash([])
  }
  const grad=ctx.createRadialGradient(-r*.36,-r*.55,0,0,0,r)
  grad.addColorStop(0,'white');grad.addColorStop(.4,color);grad.addColorStop(.71,color);grad.addColorStop(1,'#243348')
  ctx.shadowColor='#17203490';ctx.shadowBlur=6;ctx.shadowOffsetY=4
  dot(0,0,r,grad,ink,1.8)
  ctx.shadowColor='transparent'
  ctx.font='900 '+r*(p.slot>8?1:1.2)+'px Barlow'
  ctx.fillStyle='#0c243b';ctx.fillText(p.slot+1,0,1)
  ctx.restore()
}
function point(x,y){return new DOMPoint(x,y).matrixTransform(screen)}
export function mouse(x,y){
  if(!screen)return
  return new DOMPoint(x,y).matrixTransform(screen.inverse())
}
export function orient(){return rotation}
export function draw(s,hero,follow,aim,less,now,overview){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio)
  if(!w||!h)return
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  const vertical=h>w,zoom=follow!=null
  rotation=vertical?-Math.PI/2:0
  const touch=canvas.parentElement.classList.contains('touch')
  const top=vertical?63:0,foot=vertical?(hero&&touch?187:88):0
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
  screen=new DOMMatrix().translate(w/2,top+area/2).rotate(rotation/deg).scale(scale).translate(-camera.x,-camera.y)
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.transform(screen.a,screen.b,screen.c,screen.d,screen.e,screen.f)
  ctx.lineCap=ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle'
  if(!s.contacts)s={...s,gate:focus?.gate??0}
  terrain(s,less,now)
  if(aim&&hero){
    const {angle,power}=aim
    const points=preview(hero,s.hole,angle,power,s.gate-s.tick,s.tick)
    let gap=0,px=hero.x,py=hero.y
    const a=angle*deg
    const end=points.at(-1)??[hero.x,hero.y]
    const len=Math.max(16,Math.min(28+power*1.24,(end[0]-hero.x)*Math.cos(a)+(end[1]-hero.y)*Math.sin(a)-41))
    for(const [x,y] of points){
      gap+=Math.hypot(x-px,y-py);px=x;py=y
      if(gap>12&&Math.hypot(x-hero.x,y-hero.y)>46+len){
        dot(x,y,4.4,'white',ink,1.5);gap=0
      }
    }
    arrow(hero.x+35*Math.cos(a),hero.y+35*Math.sin(a),a,len,gold,7)
  }
  if(!less)for(const e of s.events){
    const age=s.tick-e.t
    if(age<0||age>44||!['water','rim','bank','cup','click','blade','land','jump','exit'].includes(e.type))continue
    ctx.globalAlpha=1-age/45
    dot(e.x,e.y,13+age*1.26,'transparent',e.type==='water'?'#9ae9ff':e.type==='blade'?'#ff6339':cream,4)
    if(e.type==='water')for(let j=-3;j<=3;j++)dot(e.x+j*age*.75,e.y-age*(4-Math.abs(j)*.45)+.105*age*age,5,'#abf1ff',ink,1)
    if(e.type==='cup')for(let j=0;j<12;j++)dot(e.x+Math.sin(j*3.66)*age*2,e.y+Math.cos(j*3.66)*age*2-age,5,colors[j])
    ctx.globalAlpha=1
  }
  const alive=s.players.filter(p=>!p.done&&!p.reset&&!p.dnf)
  const tee=alive.filter(p=>!p.shots)
  // Keep the focused ball in front. Number tags share a row when several
  // players follow the same line during the protected start.
  const groups=[]
  for(const p of alive.sort((a,b)=>Number(b===focus)-Number(a===focus))){
    let x=p.x,y=p.y
    if(!p.shots&&tee.length>1&&p!==focus&&!courses[s.hole].mat){
      const n=tee.indexOf(p),a=n*2*Math.PI/tee.length+Math.PI*.13
      const radius=Math.max(98,43/scale)
      x+=radius*Math.cos(a);y+=radius*Math.sin(a)
      line([p.x,p.y,x,y],ink,1.3,[2,6])
    }
    const group=groups.find(q=>Math.abs(p.z-q.p.z)<25&&Math.hypot(q.x-x,q.y-y)<Math.max(33,22/scale))
    if(group)group.extra.push(p.slot)
    else groups.push({p,x,y,extra:[]})
  }
  for(const {p,x,y,extra} of groups.reverse()){
    if(extra.length&&courses[s.hole].mat&&!p.shots){
      label(x-48,y,'+'+extra.length,16)
    }else if(extra.length){
      ctx.save();ctx.translate(x,y);ctx.rotate(-rotation)
      const gap=Math.max(32,26/scale),cols=Math.min(5,extra.length)
      const dy=point(x,y).y<h*.6?1:-1
      line([0,0,0,dy*gap*2],ink,2)
      ctx.restore()
      for(const [i,slot] of extra.entries()){
        const u=(i%cols-(cols-1)/2)*gap*1.25,v=dy*gap*(2+Math.floor(i/cols))
        label(x+(vertical?-v:u),y+(vertical?u:v),String(slot+1),17,colors[slot])
      }
    }
    if(!s.contacts&&p!==focus&&focus)ctx.globalAlpha=.5
    ball({...p,x,y},s,p===hero,less,follow===p.slot)
    ctx.globalAlpha=1
  }
  if(vertical&&courses[s.hole].gate&&point(...courses[s.hole].gate).y<top+54){
    const t=new DOMPoint(w/2,top+24).matrixTransform(screen.inverse())
    label(t.x,t.y,s.gate>s.tick&&s.tick>=0?'TOR ↖  '+((s.gate-s.tick)/HZ).toFixed(1)+' s':'TOR ↑',21)
  }
}
