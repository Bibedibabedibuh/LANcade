import {actors} from './actors.js'
import {Motion,hallTransition,blend} from './motion.js'
import {effects} from './effects.js'
import {frames} from './sprites.js'
import {level,hallTicks,shape,ranked,rides,tips,worlds,missions,END,HZ,TOP} from './rules.js'
const texture=src=>{const img=new Image();img.src=src+'.png';return img}
const halls=[0,1,2,3].map(i=>texture('hall'+i))
export const color=p=>parent.PARTY.playerColor(p.id)||['#ff7155','#65e8ff','#ff9cca','#b8a2ff','#ffda4c','#a8f663','#ff995c','#fcfbf2','#51efcb','#deb583','#c2b9ff','#ebff83'][p.avatar]||'#fff'
const cream='#fff0c8',white='#fff'
let c,L,transition,now,floor,ac,shade,fx,actor,reduced,history,lastTrack
function at(x,y,ang,cb,z=1){c.save();c.translate(x,y);c.rotate(ang);c.scale(z,z);cb();c.restore()}
function t(s,x,y,size,color=white,al='center',font='Barlow Condensed'){c.textAlign=al;c.fillStyle=color;c.font="800 "+size+'px "'+font+'"';c.textBaseline='middle';c.fillText(s,x,y)}

const W='#fffefa',K='#090d21',F='#ff8132',G='#ffd12c',BL='#3ed0fb',M='#78ffd1',T='#344467',H='#bfe5f6',R='#ff394d'
const floors=[227,223,230,232],shades=['#3268a2','#ad5d32','#398689','#a428b2'],accents=[BL,'#ffb14d',M,'#ff79f7']
const tint=colors=>blend(colors[transition.from],colors[transition.to],transition.progress)
function q(x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function px(x,y,col){q(x,y,1,1,col)}
function box(x,y,w,h,col,th=1){q(x+th,y,w-th*2,h,col);q(x,y+th,w,h-th*2,col)}
function rod(x,y,u,v,col,size=1){let l=Math.max(1,Math.abs(u-x),Math.abs(y-v));for(let i=0;i<=l;i++)q(x+(u-x)*i/l-size/2,y+(v-y)*i/l-size/2,size,size,col)}
function circle(x,y,rad,col){for(let j=-rad;j<=rad;j++){let i=Math.floor(Math.sqrt(rad*rad-j*j)+.2);q(x-i,y+j,i*2+1,1,col)}}
function gl(x,y,s,col){let g=c.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,col+'bd');g.addColorStop(1,col+'00');q(x-s,y-s,2*s,2*s,g)}
function star(x,y,col,z=2){q(x-z,y,z*2+1,1,col);q(x,y-z,1,z*2+1,col);px(x,y,W)}

const atlas=texture('sprites')
function sprite(id,x,y,w,h){
  if(!atlas.naturalWidth)return
  const [u,v,a,b]=frames[id]
  h??=w*b/a
  c.imageSmoothingEnabled=true
  c.drawImage(atlas,u,v,a,b,x-w/2,y-h/2,w,h)
  c.imageSmoothingEnabled=false
}
function coin(x,y,spin=0){
  gl(x,y,10,'#ee970b')
  const width=[13,12,8,4,8,12,13][spin]
  sprite(12,x,y,width,13)
  if(spin===1)star(x-3,y-4,W,2)
}
function npc(x,mode=0){
  q(x-10,floor-1,21,2,'#0e12276c')
  sprite(mode===1?21:20,x,floor-11-Math.sin(now*.33+x*.2)*.55,21,22)
}
function hub(x,y,active=true){
  if(active)fx.glow(x,y,16,R)
  at(x,y,reduced?0:now*.045,()=>{
    if(!active)c.globalAlpha*=.56
    sprite(17,0,0,21)
  })
  if(active&&!reduced)fx.glow(x,y,5+Math.sin(now*.23)*2,'#ffec9f')
}
function wire(x,y,xx,yy,laser){
  fx.line(x,y,xx,yy,9,'#fe224948')
  fx.line(x,y,xx,yy,5,tint([R,'#ff383b','#ff4e70','#ff2a60']))
  if(reduced||laser)fx.line(x,y,xx,yy,1.8,W)
  else{
    // Fixed endpoints match the two live contacts even while the bar rotates.
    let u=x,v=y
    const age=Math.floor(now/3)
    for(let j=1;j<=14;j++){
      const f=j/14
      const t=x+(xx-x)*f+(j===14?0:Math.sin(j*2.7+age)*2.5)
      const h=y+(yy-y)*f+(j===14?0:Math.cos(j*3.67+age)*2.5)
      fx.line(u,v,t,h,2.4,'#ffb22f');fx.line(u,v,t,h,1.25,W)
      if(j%4===1)fx.spark(t,h,2.8,cream)
      u=t;v=h
    }
  }
  if(!reduced){
    const u=(now%24)/24
    fx.glow(x+(xx-x)*u,y+(yy-y)*u,10,'#ffbf43')
  }
  hub(x,y);hub(xx,yy)
}
function missile(x,y,warning){
  const shift=reduced?0:now%10
  for(let i=0;i<7;i++)fx.line(x-25-10*i-shift,y,x-20-10*i-shift,y,.8,'#ff8e83')
  if(x<500&&!reduced){
    for(let j=0;j<7;j++){
      const u=(now+j*3)%21/21,r=4+u*4
      const dx=x+18+u*63,dy=y+Math.sin(j*9)*u*6
      c.save();c.globalAlpha*=(1-u)*.55
      c.fillStyle=j%2?'#f9d2bc':'#95b3d2'
      c.beginPath();c.arc(dx,dy,r,0,Math.PI*2);c.fill();c.restore()
    }
    fx.glow(x+16,y,14+Math.sin(now)*3,F)
    fx.line(x+10,y,x+29+3*Math.sin(now*1.6),y,3,G)
  }
  sprite(16,x+4,y,42)
  if(warning){
    fx.glow(463,y,19,R)
    sprite(23,463,y,reduced?24:24+Math.sin(now*.24)*2)
  }
}
function pickup(x,y,item){
  const car=item.kind==='car'
  const id=car?23+item.ride:({bag:13,magnet:14,shield:15})[item.kind]
  const phase=reduced?0:now*.045
  y+=Math.sin(phase*2)*1.5
  fx.glow(x,y,26,M)
  fx.arc(x,y,18,1,'#94ffed')
  c.fillStyle='#061d34c7';c.fill()
  for(let j=0;j<3;j++){
    const angle=phase+j*Math.PI*2/3
    fx.arc(x,y,19,1.6,W,angle,angle+.6)
  }
  sprite(id,x,y,car?30:24)
  fx.spark(x+12,y-12,3,W);fx.spark(x-13,y+11,2,M)
  if(item.kind==='bag')t('+5',x,y+12,10,W)
}
const nums=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111']
function digits(s,x,y,size,color){
for(let ch of s){if(ch===':'){q(x,y+size,size,size,color);q(x,y+size*3,size,size,color);x+=size*2;continue}
nums[+ch].split('').forEach((a,i)=>{if(a==='1')q(x+(i%3)*size,y+Math.floor(i/3)*size,size,size,color)})
x+=4*size
}}
function panel(x,y,w,h,acc){
let z=L===3?1:L===2?5:3
box(x,y,w,h,K,z);box(x+1,y+1,w-2,h-2,shade,z);box(x+2,y+2,w-4,h-4,'#0c142b',z)
q(x+6,y+1,w-12,1,acc)
if(L===1)for(let j of [x+3,x+w-5])for(let i of [y+3,y+h-5])q(j,i,2,2,ac)
}


// Leave space for the tallest vehicle and its pilot below the top instruments.
const Y=h=>floor-16-h*(floor-16-56)/TOP
function hall(index,scroll){
  const bg=halls[index]
  if(!bg.naturalWidth)return
  for(const x of [-scroll,480-scroll]){
    if(floor===floors[index])c.drawImage(bg,x,0,480,270)
    else{
      // Both paintings must meet the same moving runway under the pilots.
      const w=bg.naturalWidth,h=bg.naturalHeight,cut=h*floors[index]/270
      c.drawImage(bg,0,0,w,cut,x,0,480,floor)
      c.drawImage(bg,0,cut,w,h-cut,x,floor,480,270-floor)
    }
  }
}
function scenery(p,options){
  const {from,to,progress}=transition
  const scroll=(p.x*(reduced ? .25 : 1.55))%480
  q(0,0,480,270,K)
  c.imageSmoothingEnabled=true
  hall(from,scroll)
  if(progress&&halls[to].naturalWidth){
    c.save()
    if(reduced)c.globalAlpha=progress
    else{
      // Feathered diagonal wipe. Fill the erased area from behind, before
      // drawing anything interactive, so there is no flash or double image.
      const x=600-720*progress
      const mask=c.createLinearGradient(x-72,119,x+72,151)
      mask.addColorStop(0,'#0000');mask.addColorStop(.25,'#0002')
      mask.addColorStop(.75,'#000d');mask.addColorStop(1,'#000')
      c.globalCompositeOperation='destination-out'
      q(0,0,480,270,mask)
      c.globalCompositeOperation='destination-over'
    }
    hall(to,scroll)
    if(!reduced)q(0,0,480,270,K)
    c.restore()
  }
  c.imageSmoothingEnabled=false
  for(const x of [-scroll,480-scroll]){
    // Service columns hide the joins between adjacent halls.
    box(x-5,0,11,floor-1,K);q(x-3,0,7,floor-1,shade)
    for(let j=40;j<floor;j+=52)q(x-2,j,5,12,ac)
  }
  q(0,0,480,270,options.contrast?'#050d23ac':'#030c2430')
  for(let i=0;i<4;i++){
    const x=Math.floor((1800+i*120-p.x*7.5)%480+480)%480
    q(x,floor+1,19,2,ac)
    for(let j=0;j<3;j++)rod(x+6*j,floor+6,x+6*j+4,floor+9,G,2)
  }
  if(options.reduced)return
  for(let i=0;i<3;i++){
    const x=Math.round(((i*177+310-p.x*6.2+now*.24)%540+540)%540-30)
    const panic=x<145&&x>81&&p.down
    npc(x,panic?1:i===0?2:0)
    if(panic){
      const f=(145-x)*.5
      at(x-f,floor-29-Math.sin(f/32*Math.PI)*29,f*.16,()=>{
        sprite(22,0,0,13)
      })
    }
  }
  particles(from,scroll,1-progress)
  if(progress)particles(to,scroll,progress)
}
function particles(world,scroll,opacity){
  c.globalAlpha=opacity
  for(let i=0;i<22;i++){
    const x=(i*89+4800-scroll*2)%480
    const y=floor-((now*.48+i*39)%175)
    if(world===1)q(x,y,1,2,i%2?F:G)
    if(world===2){circle(x,y,2,'#67faff77');px(x-1,y-1,W)}
    if(world===3)q(x,42+i*7,2,2,i%2?'#fe72cc':BL)
    if(world===0&&i%5===0)q((x+now*.7)%480,127,7,2,'#b4eeff88')
  }
  c.globalAlpha=1
}
function hazard(a,X){
  const s=shape(a,now),x=X(a.x),y=Y(a.y)
  const cycle=(now+a.phase)%180
  if(a.kind==='vent'){
    const base=a.high?floor:37,dir=a.high?-1:1
    for(const dx of [-17,17])sprite(19,x+dx,base,34,14)
    if(!reduced)for(let i=0;i<8;i++){
      const u=((now+i*13)%49)/49,v=base+dir*(8+u*133)
      const dx=x-29+i*8+Math.sin(u*6+i)*2
      fx.line(dx,v,dx+1,v+dir*11,1,'#6dfcfc6e')
    }
    for(let j=0;j<5;j++){
      const v=base+dir*(14+j*27+(reduced?0:now%27))
      fx.line(x-5,v,x,v+5*dir,2,M);fx.line(x+5,v,x,v+5*dir,2,M)
    }
  }else if(a.kind==='press'){
    const base=a.high?floor:32,dir=a.high?-1:1
    const edge=Y(a.high?s.y2:s.y1)
    const v=s.live?edge:base
    if(s.warn){
      const size=Math.abs(Y(a.high?10:TOP-10)-base)
      q(x-17,a.high?base-size:base,35,size,'#ff314542')
      const progress=(cycle-18)/72
      for(const dx of [-17,17])q(x+dx,base,1,dir*size*progress,R)
      sprite(23,x,base+dir*55,17)
    }
    for(const dx of [-9,9]){
      const h=Math.abs(base-v),top=Math.min(base,v)
      q(x+dx-4,top,9,h,T);q(x+dx-2,top,3,h,H)
      for(let j=12;j<h-10;j+=14)q(x+dx-4,base+dir*j,9,2,K)
    }
    at(x,v,0,()=>{if(a.high)c.scale(1,-1);sprite(18,0,-8,40,28)})
    if(!reduced&&cycle>=105&&cycle<119){
      const u=(cycle-105)/14
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const dx=x+side*(14+u*(8+i*5)),dy=v+dir*(u*(14-i*6)-14*u*u)
        fx.line(dx,dy,dx+side*4,dy+1,1.8*(1-u),G)
      }
    }
  }else if(a.kind==='salvo'||a.kind==='rocket'){
    missile(x+(x-124)*.4,y,x>152)
  }else if(a.kind==='laser'&&!s.live){
    if(s.warn){
      for(let j=-42;j<=42;j+=9)q(x+j,y,6,2,R)
      for(const side of [-1,1])fx.glow(x+side*44,y,4+12*(cycle-18)/72,R)
    }
    for(const j of [-44,44])hub(x+j,y,false)
  }else wire(X(s.x1),Y(s.y1),X(s.x2),Y(s.y2),a.kind==='laser')
}
function wake(a,X){
  c.save()
  const fade=c.createLinearGradient(X(a[0]),0,X(a.at(-2))+1,0)
  fade.addColorStop(0,'#2fb7ff00')
  fade.addColorStop(.4,'#1dbfc28a')
  fade.addColorStop(1,'#6bfceaca')
  c.lineJoin='round'
  c.lineCap='round'
  c.beginPath()
  for(let j=0;j<a.length;j+=2)c.lineTo(X(a[j]),Y(a[j+1]))
  c.strokeStyle=fade;c.lineWidth=10;c.stroke()
  c.strokeStyle='#06485a70';c.lineWidth=7;c.stroke()
  c.strokeStyle='#ebfffe';c.lineWidth=1.3
  for(let j=6;j<a.length;j+=8){
    const x=X(a[j]),y=Y(a[j+1])
    c.beginPath();c.moveTo(x-3,y-3);c.lineTo(x,y);c.lineTo(x-3,y+3);c.stroke()
  }
  c.restore()
}
function pilot(p,x,me,options){
  const y=Y(p.y)
  const m=history.states.get(p.id)
  const grounded=Math.max(0,1-p.y/8)
  if(grounded>0&&!reduced){
    c.fillStyle='#06112770'
    c.beginPath();c.ellipse(x,floor,16*grounded,2,0,0,Math.PI*2);c.fill()
  }
  actor(p,m,x,y,me)
  const a=me?(options.large?18:13):5
  const h=y<(p.ride?82:70)?y+27:y-(p.ride?42:31)
  if(me){
    box(x-a,h-7,2*a,14,K,2);box(x-a+1,h-6,2*a-2,12,W,2)
    if(options.follow){
      for(let j=0;j<5;j++)q(x-5+j,h-2+j,10-j*2,1,K)
    }
    else{
      q(x-7,h-3,5,7,K);q(x-3,h-2,2,5,K);q(x-5,h-2,2,5,W)
      q(x+1,h-3,2,6,K);q(x+5,h-3,2,6,K);q(x+2,h+2,4,2,K)
    }
    if(p.chain)q(x-a,h+7,2*a*p.chain/18,2,M)
    if(p.charge)q(x-a,h+7,2*a*p.charge/36,2,G)
  }else box(x-4,y-21,8,3,color(p))
}
function feedback(p,m){
  const age=now-p.coinAt
  if(age>=0&&age<22){
    if(!reduced){
      for(const e of m.events){
        if(e.kind!=='coin')continue
        const u=(now-e.at)/20
        if(u<0||u>=1)continue
        const x=139+270*u*u,y=17+(Y(e.y)-17)*(1-u)**2
        c.save();c.globalAlpha=.85
        fx.glow(x,y,7,G);sprite(12,x,y,8)
        c.restore()
      }
    }
    const label=p.streak>=3?p.streak+' IN FOLGE':'+'+(p.extra==='bag'&&p.extraAt===p.coinAt?5:1)
    panel(399,31,75,15,G)
    t(label,436,38,10,G)
  }
  const impact=now-p.hit,loss=now-p.boom
  let label,col=M
  if(impact<54){
    label='TREFFER!';col='#ff8a73'
    if(!reduced&&impact<16){
      c.save();c.globalAlpha=.7*(1-impact/16)
      for(const side of [0,480]){
        const end=side===0?62:418
        const g=c.createLinearGradient(side,0,end,0)
        g.addColorStop(0,'#ff401d');g.addColorStop(1,'#ff401d00')
        c.fillStyle=g;c.fillRect(side,0,end-side,270)
      }
      c.restore()
    }
  }else if(loss<42){
    label=m.loss||'ABGEFEDERT!'
    if(m.loss==='SCHROTT!')col=G
  }else if(now-p.extraAt<44){
    label=({car:rides[p.ride]?.toUpperCase(),shield:'LUFTPOLSTER',magnet:'MAGNET',bag:'+5 MÜNZEN'})[p.extra]
  }else if(now-p.nearAt<34)label='KNAPP!'
  else if(now>0&&p.boost-now>89){label='MÜNZSCHUB!';col=G}
  else if(now>0&&p.wind-now>32)label='WINDSCHATTEN!'
  if(label){
    const height=Y(p.y)
    const y=height<108?height+53:height-(p.ride?63:53)
    c.save()
    c.font='800 14px "Barlow Condensed"'
    c.lineWidth=3.4;c.strokeStyle=K;c.lineJoin='round'
    c.textAlign='center';c.textBaseline='middle'
    c.strokeText(label,124,y)
    t(label,124,y,14,col)
    c.restore()
  }
}
function hud(p,list,options){
  const rank=list.find(a=>a.id===p.id)?.rank||1
  const seconds=Math.ceil(Math.max(0,END-Math.max(0,now))/HZ)
  panel(5,5,113,24,ac);panel(202,5,76,24,ac);panel(398,5,77,24,G)
  digits(String(rank),11,11,rank>9?2:3,G)
  t('/ '+list.length,39,17,12,W);q(51,11,1,13,T)
  digits(String(Math.floor(p.x)).padStart(4,'0'),58,12,2,W);t('m',99,17,13,ac)
  digits('0'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),214,10,3,seconds<=10?G:W)
  coin(409,17);if(!reduced&&now-p.coinAt<10)fx.arc(409,17,7+(now-p.coinAt)*.4,1,G);digits(String(p.coins).padStart(2,'0'),418,12,2,G)
  for(let j=0;j<10;j++)q(445+j%5*5,12+Math.floor(j/5)*6,4,4,j<p.coins%10?G:T)
  panel(5,242,135,22,ac)
  c.globalAlpha=Math.min(1,Math.abs(transition.progress-.5)*5)
  t(worlds[L].toUpperCase(),72,253,11,W)
  c.globalAlpha=1
  for(let j=0;j<4;j++){
    q(11+31*j,261,29,2,T)
    q(11+31*j,261,29*Math.max(0,Math.min(1,now/hallTicks-j)),2,j<L?W:ac)
  }
  const gap=(list[0].x-p.x).toFixed(1).replace('.',',')
  panel(376,242,99,22,ac);t(rank===1?'SPITZE':'−'+gap+' m',425,253,12,G)
  let info=now<0?tips[0]:now-p.jobAt<100?'✓ '+missions[p.job][0]:
    now-p.hit<60?'Tempoverlust':now-p.boom<55?'Kurz geschützt':
    p.ride?rides[p.ride]+' · '+tips[p.ride]:p.boost>now?'» Münzschub «':p.wind>now?'» Windschatten «':
    p.magnet>now?'Magnet · '+Math.ceil((p.magnet-now)/HZ)+' s':p.shield?'Luftpolster aktiv':now<360?'Loslassen zum Sinken':''
  if(info){panel(145,242,226,22,ac);t(info,258,253,10,M)}
  if(p.ride){
    const remaining=Math.max(0,p.until-now)
    q(151,261,214,2,T);q(151,261,214*remaining/900,2,remaining<120?G:ac)
  }
  if(now<42){
    panel(197,99,86,52,ac);t(now<0?Math.ceil(-now/HZ):'LOS!',240,124,32,W)
  }
}
export function draw(canvas,track,players,p,tick,options){
  c=canvas.getContext('2d');c.setTransform(3,0,0,3,0,0);now=tick;L=level(tick)
  reduced=options.reduced
  if(lastTrack!==track){history=new Motion();lastTrack=track}
  transition=hallTransition(tick)
  fx=effects(c,now,transition,reduced)
  actor=actors(c,atlas,sprite,fx,now,reduced)
  for(const a of players)history.sample(a,now)
  const {from,to,progress}=transition
  floor=Math.round(3*(floors[from]+(floors[to]-floors[from])*progress))/3
  shade=tint(shades);ac=tint(accents)
  const X=x=>124+(x-p.x)*7.5
  scenery(p,options)
  for(let i=p.next;track.items[i]?.x<p.x+52;i++){
    const item=track.items[i],x=X(item.x),y=Y(item.y)
    if(item.kind==='coin'){
      const pull=now>0&&p.magnet>now&&Math.abs(item.y-p.y)<=5.5?Math.max(0,1-Math.max(0,item.x-p.x)/8)**2:0
      coin(x,y+(Y(p.y)-y)*pull,reduced?0:Math.floor((now+i*4)/5)%7)
    }
    else pickup(x,y,item)
  }
  const nearby=players.filter(a=>a!==p&&!a.dnf&&X(a.x)>-20&&X(a.x)<505)
    .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))
  const trails=nearby.filter(a=>a.x>p.x&&a.x-p.x<22&&a.trail.length>2)
    .sort((a,b)=>Number(b.slot===p.source)-Number(a.slot===p.source))
  for(const a of trails.slice(0,options.reduced?1:2))wake(a.trail,X)
  let grouped=0
  const shown=[p]
  for(const a of nearby){
    const overlap=shown.filter(b=>Math.abs(X(a.x)-X(b.x))<25&&Math.abs(Y(a.y)-Y(b.y))<34).length
    if(overlap>=2&&a.slot!==p.source){grouped++;continue}
    shown.push(a)
    c.globalAlpha=options.opacity/100*(overlap ? .36 : 1)
    fx.bursts(history.states.get(a.id),X,Y,floor,false)
    pilot(a,X(a.x),false,options)
    c.globalAlpha=1
  }
  for(let i=p.passed;track.hazards[i]?.x<p.x+53;i++)hazard(track.hazards[i],X)
  const m=history.states.get(p.id)
  fx.bursts(m,X,Y,floor,true)
  pilot(p,124,true,options)
  if(grouped){box(61,Y(p.y)-7,25,14,K);t('+'+grouped,73,Y(p.y),10)}
  feedback(p,m)
  hud(p,ranked(players),options)
}
