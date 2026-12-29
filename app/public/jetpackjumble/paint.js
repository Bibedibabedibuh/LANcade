import {actors} from './actors.js'
import {hallArt} from './hallArt.js'
import {drawBelt,drawPipe,drawPortal} from './machinery.js'
import {drawPanel} from './instruments.js'
import {guidance,passSource,distance} from './guidance.js'
import {Motion,hallTransition,blend} from './motion.js'
import {effects} from './effects.js'
import {frames} from './sprites.js'
import {cm,level,hallTicks,shape,ranked,rides,tips,worlds,END,HZ,TOP,activeEvent,eventAt,events,finale,stageOf,radius,powerFor,available,trailAt,rearView,lockTicks} from './rules.js'
const texture=src=>{const img=new Image();img.src=src+'.png';return img}
const halls=[0,1,2,3].map(i=>texture('hall'+i))
export const color=p=>parent.PARTY.playerColor(p.id)||['#ff7155','#65e8ff','#ff9cca','#b8a2ff','#ffda4c','#a8f663','#ff995c','#fcfbf2','#51efcb','#deb583','#c2b9ff','#ebff83'][p.avatar]||'#fff'
const cream='#fff0c8',white='#fff'
let c,L,transition,now,floor,ac,shade,fx,actor,reduced,history,lastTrack,event,windHint
function at(x,y,ang,cb,z=1){c.save();c.translate(x,y);c.rotate(ang);c.scale(z,z);cb();c.restore()}
function t(s,x,y,size,color=white,maxWidth){
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color
  c.font='800 '+size+'px "Barlow Condensed"'
  if(maxWidth===undefined)return c.fillText(s,x,y)
  // Measure the localized label, including long vehicle instructions.
  if(size>10&&c.measureText(s).width>maxWidth)c.font='800 10px "Barlow Condensed"'
  c.fillText(s,x,y,maxWidth)
}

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
// Reveal two sections of the actual minted edge. Leave the pilot visible
// through the centre, and keep the highlight in the sheet's upper-left corner.
const rimMask=new Path2D()
for(const a of [-2.32,Math.PI-2.32]){
  rimMask.moveTo(7.8*Math.cos(a-1.17),7.8*Math.sin(a-1.17))
  rimMask.arc(0,0,7.8,a-1.17,a+1.17)
  rimMask.arc(0,0,5.25,a+1.17,a-1.17,true)
  rimMask.closePath()
}
function coinRims(candidates,shown,p,m,track,X){
  const previous=m.rims
  m.rims=new Map()
  for(const {i,x,y} of candidates){
    if(m.rims.size===2)break
    const covered=shown.some(a=>a!==p&&Math.abs(X(a.x)-x)<(a.ride?22:14)&&Math.abs(Y(a.y)-y)<(a.ride?19:14))
    const atTick=covered?now:previous?.get(i)
    if(atTick==null||now-atTick>=3||p.shot&&Math.abs(Y(p.shot.y)-y)<13)continue
    if(nearDanger(track,p,x,y,X))continue
    m.rims.set(i,atTick)
    c.save()
    c.globalAlpha=1-(now-atTick)/3
    c.translate(x,y)
    c.lineWidth=1.1;c.lineJoin='round';c.strokeStyle=K;c.stroke(rimMask)
    c.save()
    c.clip(rimMask)
    sprite(12,0,0,15,15)
    c.restore()
    fx.spark(-5,-4.5,2.1,W)
    c.restore()
  }
}
function nearDanger(track,p,x,y,X){
  const overlaps=s=>x>=Math.min(X(s.x1),X(s.x2))-22&&x<=Math.max(X(s.x1),X(s.x2))+22&&
    y>=Math.min(Y(s.y1),Y(s.y2))-22&&y<=Math.max(Y(s.y1),Y(s.y2))+22
  for(let i=p.passed;track.hazards[i]?.x<p.x+53;i++){
    const a=track.hazards[i],dx=X(a.x)-124
    if(a.kind==='rocket'||a.kind==='salvo'){
      if(Math.abs(x-124-dx*1.4)<34&&Math.abs(y-Y(a.y))<19)return true
    }else if(a.kind==='press'){
      if(Math.abs(x-X(a.x))<32)return true
    }else if(a.kind!=='vent'){
      const s=shape(a,now)
      if(overlaps(s)||s.twin&&overlaps(s.twin))return true
    }
  }
  return false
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
function chevron(x,y,col,size=3){
  fx.line(x-size,y-size,x,y,1.8,col)
  fx.line(x-size,y+size,x,y,1.8,col)
}
function portal(x,y,col){
  drawPortal(c,fx,x,y,col,reduced?0:Math.max(0,now))
}
function powerIcon(x,y,key){
  const col={homing:'#ff705b',drive:G,portal:'#ce87ff',ghost:'#b6adff',super:M}[key]
  fx.glow(x,y,26,col)
  at(x,y,Math.PI/4,()=>{
    box(-15,-15,30,30,K,4);box(-13,-13,26,26,col,4);box(-11,-11,22,22,'#161e43',3)
  })
  if(key==='homing')sprite(16,x,y,29)
  if(key==='super')sprite(14,x,y,22)
  if(key==='portal')at(x,y,0,()=>portal(0,0,col),.65)
  if(key==='drive')for(let i=0;i<3;i++)chevron(x-3+5*i,y,i===2?W:G,6)
  if(key==='ghost'){
    circle(x,y-2,7,W);q(x-7,y,14,7,W)
    for(const j of [-5,0,5])q(x+j-1,y+6,3,3,col)
    for(const j of [-2,3])q(x+j,y-4,2,4,K)
  }
  star(x+9,y-11,W)
}
function pickup(x,y,item,p){
  if(item.kind==='power')return powerIcon(x,y,powerFor(p,item))
  if(item.kind==='ring'||item.kind==='sprint'){
    const ring=item.kind==='ring'
    if(!available(p,item,now))return
    portal(x,y,ring?G:M)
    if(!ring&&p.catchup>=4){star(x,y-23,M);star(x,y+23,M)}
    return
  }
  if(item.kind==='warp'){
    for(let i=-1;i<=1;i++)fx.line(x+10,y+i*4,x+42,y+i*4,i?1:2,i?'#c279ff80':'#edaaff')
    if(!reduced)chevron(x+14+now%24,y,W,3)
    portal(x,y,'#df8aff');portal(x+52.5,y,'#df8aff')
    return
  }
  if(item.kind==='belt')return drawBelt(c,fx,x,floor,reduced?6:Math.max(0,now))
  if(item.kind==='tube')return drawPipe(c,fx,x,y,item.y<11?-1:1,reduced?8:Math.max(0,now))
  const car=item.kind==='car'
  const id=car?23+item.ride:({bag:13,magnet:14,shield:15})[item.kind]
  const phase=reduced?0:now*.045
  y+=Math.sin(phase*2)*1.5
  fx.glow(x,y,26,M)
  fx.arc(x,y,18,1.5,'#94ffed')
  const glass=c.createLinearGradient(x-10,y-15,x+5,y+18)
  glass.addColorStop(0,'#4aa3b8ed');glass.addColorStop(.38,'#0c2e4ade')
  glass.addColorStop(.8,'#071931ea');glass.addColorStop(1,'#21778bed')
  c.fillStyle=glass;c.fill()
  fx.arc(x,y,15.5,1.6,'#ddffffb0',3.65,4.35)
  for(let j=0;j<3;j++){
    const angle=phase+j*Math.PI*2/3
    fx.arc(x,y,19,1.6,W,angle,angle+.6)
  }
  sprite(id,x,y,car?30:24)
  fx.spark(x+12,y-12,3,W);fx.spark(x-13,y+11,2,M)
  if(item.kind==='bag')t('+5',x,y+12,10,W)
}
const nums=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111']
// Cache the pixel geometry once. Colour and scale still belong to each instrument.
const digitPaths=nums.map(bits=>{
  const path=new Path2D()
  for(let i=0;i<bits.length;i++)if(bits[i]==='1')path.rect(i%3,Math.floor(i/3),1,1)
  return path
})
const stripe=new Path2D()
for(let j=0;j<3;j++)for(let i=0;i<5;i++)stripe.rect(6*j+i-1,Math.round(3*i/4)-1,2,2)
function digits(s,x,y,size,color){
  c.save();c.fillStyle=color;c.translate(x,y);c.scale(size,size)
  for(const ch of s){
    if(ch===':'){c.fillRect(0,1,1,1);c.fillRect(0,3,1,1);c.translate(2,0)}
    else{c.fill(digitPaths[+ch]);c.translate(4,0)}
  }
  c.restore()
}
function panel(x,y,w,h,acc){
  drawPanel(c,x,y,w,h,acc)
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
  // Leave the runway, pickups and warning lights at their original brightness.
  if(!options.contrast&&event!=='alarm'){
    const wash=c.createLinearGradient(0,35,0,floor)
    wash.addColorStop(0,'#07112700');wash.addColorStop(.28,'#0610253c')
    wash.addColorStop(.79,'#05102849');wash.addColorStop(1,'#060c1f00')
    q(0,35,480,floor-35,wash)
  }
  if(event==='alarm'){
    q(0,0,480,270,'#060820ac')
    for(let i=0;i<4;i++){
      const x=(i*120+480-scroll)%480
      fx.glow(x,36,reduced?50:50+8*Math.sin(now*.08),'#ef4125')
      box(x-6,32,12,4,'#ffb178')
    }
  }
  if(!reduced&&(event==='turbo'||now>END-300)){
    for(let i=0;i<15;i++)q((i*103+480000-now*9)%540,42+i*13,15+i,1,'#c6faff52')
  }
  hallArt(c,p.x,floor,transition,reduced,options.contrast,event==='alarm')
  for(let x=5-Math.round(p.x*7.5)%120;x<480;x+=120){
    if(x< -18)continue
    if(Number.isInteger(floor)){
      c.save();c.fillStyle=G;c.translate(x,floor+6);c.fill(stripe);c.restore()
    }else{
      // During a wipe the floor moves by thirds. Snap each pixel individually.
      for(let j=0;j<3;j++)rod(x+6*j,floor+6,x+6*j+4,floor+9,G,2)
    }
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
  if(event!=='alarm'&&!options.contrast){
    particles(from,p.x,1-progress)
    if(progress)particles(to,p.x,progress)
  }
}
function particles(world,distance,opacity){
  // Continuous world-space positions avoid popping when the wall wraps.
  for(let i=0;i<20;i++){
    const depth=i%3,phase=now*.036+i*3.1
    const age=(now*(.0017+.0005*depth)+i*.387)%1
    const x=(i*191+Math.sin(phase)*4-distance*(1.9+.43*depth))%504
    const u=(x+504)%504-12,y=floor-8-age*178
    c.globalAlpha=opacity*Math.min(1,age*8,(1-age)*6)*(.35+depth*.18)
    if(world===0){
      q(u,y,depth===2?3:1,1,'#c7efff')
    }else if(world===1){
      q(u,y,1,3+depth,F);px(u,y,'#ffec92')
    }else if(world===2){
      fx.arc(u,y,1+depth*.65,.6,'#80faff');px(u-1,y-1,W)
    }else{
      const col=i%2?'#fe72cc':BL
      q(u,y,2,2,col)
      if(i%4===0){q(u-2,y,6,1,col);q(u,y-2,1,6,col)}
    }
  }
  c.globalAlpha=1
}
function hazard(a,X){
  const s=shape(a,now),x=X(a.x),y=Y(a.kind==='switch'?s.y1:a.y)
  const cycle=(now+a.phase)%180
  if(s.twin)wire(x,Y(s.twin.y1),x,Y(s.twin.y2),true)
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
  }else if((a.kind==='laser'||a.kind==='switch')&&!s.live){
    const left=X(s.x1),right=X(s.x2)
    if(s.warn){
      // Switches charge on each 120-tick half-cycle. Match the live endpoints.
      const charge=a.kind==='switch'?(now+a.phase)%120/65:(cycle-18)/72
      for(let j=left+8;j<right-7;j+=9)q(j,y-1,5,2,R)
      for(const u of [left,right])fx.glow(u,y,reduced?10:4+12*charge,R)
      for(const u of [left,right]){
        fx.arc(u,y,11.5,2,K)
        fx.arc(u,y,11.5,1.5,'#ffb03c',-Math.PI/2,Math.PI*(2*charge-.5))
      }
    }
    hub(left,y,false);hub(right,y,false)
  }else wire(X(s.x1),Y(s.y1),X(s.x2),Y(s.y2),a.kind==='laser'||a.kind==='switch'||!!s.twin)
}
function wake(a,X,active){
  c.save()
  const fade=c.createLinearGradient(X(a[0]),0,X(a.at(-2))+1,0)
  fade.addColorStop(0,'#2fb7ff44')
  fade.addColorStop(.4,active?'#51ffb2':'#17e5c4ba')
  fade.addColorStop(1,active?'#efff65':'#87fff1')
  c.lineJoin='round'
  c.lineCap='round'
  c.beginPath()
  for(let j=0;j<a.length;j+=2)c.lineTo(X(a[j]),Y(a[j+1]))
  c.strokeStyle='#04142abd';c.lineWidth=19;c.stroke()
  c.strokeStyle=fade;c.lineWidth=16;c.stroke()
  c.strokeStyle=active?'#063549fb':'#05394aef';c.lineWidth=12;c.stroke()
  // Sweep along the full polyline, matching the tangent of each segment.
  // The old markers repeated the first third of each three-segment span.
  const spacing=Math.min(3,a.length/2-1)
  const phase=reduced?0:now/9%spacing
  for(let u=phase;u<a.length/2-1;u+=spacing){
    const j=Math.floor(u)*2,f=u%1
    const x=X(a[j]),y=Y(a[j+1]),dx=X(a[j+2])-x,dy=Y(a[j+3])-y
    c.save();c.translate(x+dx*f,y+dy*f);c.rotate(Math.atan2(dy,dx))
    chevron(2,0,active?G:W,3.5)
    if(active)chevron(-2,0,M,3.5)
    c.restore()
  }
  c.restore()
}
function pilot(p,x,me,options){
  const y=Y(p.y)
  const m=history.states.get(p.id)
  const grounded=Math.max(0,1-p.y/8)
  if(grounded>0){
    const radius=(p.ride===1||p.ride===4?23:16)*(.72+.28*grounded)
    c.save();c.globalAlpha*=grounded
    c.fillStyle='#040d2159'
    c.beginPath();c.ellipse(x,floor,radius+4,2.7,0,0,Math.PI*2);c.fill()
    c.fillStyle='#02071da0'
    c.beginPath();c.ellipse(x,floor,radius,1.2,0,0,Math.PI*2);c.fill()
    c.restore()
  }
  actor(p,m,x,y,me,options)
  const a=me?(options.large?18:13):5
  const h=y<(p.ride?82:70)?y+27:y-(p.ride?42:31)
  if(me){
    box(x-a,h-7,2*a,14,K,3);box(x-a+1,h-6,2*a-2,12,W,2)
    q(x-a+3,h-6,2*a-6,1,ac)
    if(!p.chain&&!p.charge){
      const side=h<y?1:-1
      for(let j=0;j<4;j++)q(x-4+j,h+side*(6+j),8-2*j,1,K)
      q(x-2,h+side*7,4,1,W)
    }
    if(options.follow){
      for(let j=0;j<5;j++)q(x-5+j,h-2+j,10-j*2,1,K)
    }
    else if(options.en){
      // Same seven-pixel lettering as the German pilot marker.
      q(x-10,h-3,2,3,K);q(x-6,h-3,2,3,K);q(x-9,h,4,1,K);q(x-8,h+1,2,3,K)
      q(x-3,h-3,6,7,K);q(x-1,h-2,2,5,W)
      q(x+4,h-3,2,6,K);q(x+8,h-3,2,6,K);q(x+5,h+2,4,2,K)
    }
    else{
      q(x-7,h-3,5,7,K);q(x-3,h-2,2,5,K);q(x-5,h-2,2,5,W)
      q(x+1,h-3,2,6,K);q(x+5,h-3,2,6,K);q(x+2,h+2,4,2,K)
    }
    if(p.chain)q(x-a,h+7,2*a*p.chain/72,2,M)
    if(p.charge)q(x-a,h+7,2*a*p.charge/36,2,G)
  }else box(x-4,y-21,8,3,color(p))
}
function feedback(p,m,advice,passed,en){
  if(!advice.alarm&&now>=0&&now-p.bonusAt<42){
    const tier={5:'NICE!',10:'GREAT!',20:'MAGNET!',30:'ENERGIE!',50:'JACKPOT!'}[p.bonus]
    panel(310,31,82,15,G)
    t(tier,351,38,10,G)
    if(!reduced)for(let i=0,n=fx.take(p.bonus===50?15:5);i<n;i++){
      const u=(now-p.bonusAt)/42
      const x=351+Math.cos(i*2.4)*u*48,y=40+Math.sin(i*2.4)*u*36+u*u*18
      if(p.bonus===50)sprite(12,x,y,8,8)
      else star(x,y,G)
    }
  }
  const age=now-p.coinAt
  if(!advice.alarm&&age>=0&&age<22){
    if(!reduced){
      for(let j=m.events.length-1;j>=0;j--){
        const e=m.events[j]
        if(e.kind!=='coin')continue
        const u=(now-e.at)/20
        if(u<0||u>=1)continue
        if(!fx.take(1))break
        const x=139+270*u*u,y=17+(Y(e.y)-17)*(1-u)**2
        c.save();c.globalAlpha=.85
        fx.glow(x,y,7,G);sprite(12,x,y,8)
        c.restore()
      }
    }
    const label=p.combo>=3?p.combo+' IN FOLGE':'+'+(p.extra==='bag'&&p.extraAt===p.coinAt?5:event==='rush'?2:1)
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
  }else if(advice.alarm)return
  else if(passed){
    const name=shortName(passed.name,12)
    label=en?'Passed '+name:'An '+name+' vorbei'
  }else if(now-p.extraAt<44){
    label=({car:rides[p.ride]?.toUpperCase(),shield:'LUFTPOLSTER',magnet:'MAGNET',bag:'+5 MÜNZEN'})[p.extra]
  }else if(now-p.flashAt<40)label=p.flash
  else if(now>0&&p.boost-now>89){label='MÜNZSCHUB!';col=G}
  else if(now>0&&p.wind-now>32)label='WINDSCHATTEN!'
  if(label){
    const height=Y(p.y)
    const y=height<108?height+53:height-(p.ride?63:53)
    c.save()
    c.font='800 14px "Barlow Condensed"'
    c.lineWidth=3.4;c.strokeStyle=K;c.lineJoin='round'
    c.textAlign='center';c.textBaseline='middle'
    c.strokeText(label,124,y,192)
    c.fillStyle=col;c.fillText(label,124,y,192)
    c.restore()
  }
}
function shortName(name,limit){
  const letters=Array.from(name||'')
  return letters.length<=limit?name:letters.slice(0,limit-1).join('')+'…'
}
function incoming(p,alarm){
  if(!p.shot)return
  const y=Y(p.shot.y),left=p.shot.at-now
  const tracking=alarm==='target'
  const x=tracking?456:124+Math.max(0,Math.min(1,left/lockTicks))*332
  const col=tracking?G:R
  for(let j=135;j<x;j+=11)q(j,y,6,1,col)
  fx.arc(124,y,14,1.5,col)
  fx.glow(x,y,19,col)
  if(tracking){
    box(x-11,y-11,22,22,K,4)
    fx.arc(x,y,7,1.5,G)
    for(const dir of [-1,1]){
      q(x+dir*7-2,y-1,4,2,G)
      q(x-1,y+dir*7-2,2,4,G)
    }
    q(x-1,y-1,2,2,W)
  }else sprite(16,x,y,40)
}
function hud(p,list,options,advice={}){
  const rank=list.find(a=>a.id===p.id)?.rank||1
  const seconds=Math.ceil(Math.max(0,END-Math.max(0,now))/HZ)
  panel(5,5,113,24,ac);panel(202,5,76,24,ac);panel(398,5,77,24,G)
  panel(121,5,78,24,'#ff9348')
  t(p.combo>=20?'ADRENALIN ×2':'ADRENALIN',160,14,10,p.combo>=20?G:cream,72)
  q(126,21,68,4,T);q(126,21,68*(p.adrenaline>now&&now>0?1:p.energy/100),4,F)
  const ready=stageOf(p.chain)
  panel(281,5,114,24,M)
  const wind=p.wind>now&&now>0
  const source=ready&&list.find(q=>q.slot===p.source&&!q.dnf)
  const compact=reduced||source&&c.canvas.clientWidth>0&&c.canvas.clientWidth<760
  const label=list.length===1?'KOMBO '+p.combo:wind?'SCHUB '+p.windLevel:
    p.cool>now&&now>0?'WIND · '+Math.ceil((p.cool-now)/60)+' s':
    source&&!compact?shortName(source.name,12)+' · '+(options.en?'L':'S')+ready:
    ready?(options.en?'LEVEL ':'STUFE ')+ready:p.chain?(options.en?'TRAIL':'SPUR'):'WINDSCHATTEN'
  if(source){
    box(286,8,15,12,color(source))
    box(287,9,13,10,K)
    sprite(source.avatar%12,293.5,14,13,12)
  }
  t(label,source?347:338,14,11,ready||wind?G:M,source?87:108)
  const slots=list.length===1?[10,20,50]:[18,42,72]
  const count=list.length===1?p.combo:p.chain
  for(let i=0;i<slots.length;i++){
    const x=287+i*35
    const start=slots[i-1]??0
    q(x,21,32,4,T)
    q(x,21,32*(wind?Number(p.windLevel>i):Math.max(0,Math.min(1,(count-start)/(slots[i]-start)))),4,count>=slots[i]||wind?G:M)
  }
  const e=eventAt(lastTrack,now)
  let banner=e?events[e.kind].toUpperCase()+(now<e.start?' IN '+Math.ceil((e.start-now)/60):' · '+Math.ceil((e.end-now)/60)+' s'):''
  if(now>=finale)banner=seconds>15?'ENDSPURT!':seconds>10?'SPRINTRINGE OFFEN':seconds+' s · FINALE'
  if(advice.alarm)banner=advice.banner
  if(options.finish)banner=reduced||options.finish.u>.5?'ZIEL':'ZEITLUPE'
  if(banner){
    const locked=advice.alarm==='locked'
    panel(173,32,134,18,locked?R:G)
    t(banner,240,41,12,locked?'#ff947d':G,124)
  }
  digits(String(rank),11,11,rank>9?2:3,G)
  t('/ '+list.length,39,17,12,W);q(51,11,1,13,T)
  digits(String(Math.floor(p.x)).padStart(4,'0'),58,12,2,W);t('m',99,17,13,ac)
  digits('0'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),214,10,3,seconds<=10?G:W)
  coin(409,17);if(!reduced&&now-p.coinAt<10)fx.arc(409,17,7+(now-p.coinAt)*.4,1,G);digits(String(p.coins).padStart(2,'0'),418,12,2,G)
  for(let j=0;j<10;j++)q(445+j%5*5,12+Math.floor(j/5)*6,4,4,j<p.coins%10?G:T)
  panel(5,242,135,22,ac)
  c.globalAlpha=Math.min(1,Math.abs(transition.progress-.5)*5)
  t(worlds[L].toUpperCase(),72,253,12,W,128)
  c.globalAlpha=1
  for(let j=0;j<4;j++){
    q(11+31*j,261,29,2,T)
    q(11+31*j,261,29*Math.max(0,Math.min(1,now/hallTicks-j)),2,j<L?W:ac)
  }
  const gap=cm(list[0])-cm(list.find(a=>a.id===p.id)??p)
  panel(376,242,99,22,ac)
  const position=options.gapLabel??(list.length===1?'SOLO':rank===1?'SPITZE':'−'+distance(gap,options.en))
  const local=/^P\d/.test(position)
  if(local){
    const dir=position.includes('+')?1:-1
    at(386,253,dir*Math.PI/2,()=>chevron(2,0,M,3.5))
  }
  t(position,local?430:425,253,12,G,local?78:89)
  const info=now<0?tips[0]:advice.alarm?'':advice.info??(
    now-p.hit<60?'Tempoverlust':now-p.boom<55?'Kurz geschützt':
    p.ghost>now?'Ghost Mode · '+Math.ceil((p.ghost-now)/60)+' s':
    p.superUntil>now?'Super Magnet · '+Math.ceil((p.superUntil-now)/60)+' s':p.drive>now?'Overdrive':
    wind?'» Windschatten «':windHint?'Türkisfarbenen Pfeilen folgen':
    p.deflect?'Raketenabwehr bereit':p.boost>now?'» Münzschub «':
    p.magnet>now?'Magnet · '+Math.ceil((p.magnet-now)/HZ)+' s':p.shield?'Luftpolster aktiv':now<360?'Loslassen zum Sinken':'')
  if(info){panel(145,242,226,22,ac);t(info,258,253,12,M,220)}
  if(p.ride){
    const remaining=Math.max(0,p.until-now)
    q(151,261,214,2,T);q(151,261,214*remaining/900,2,remaining<120?G:ac)
  }
  if(options.rocket&&!advice.alarm&&!options.follow){
    c.save()
    c.globalAlpha=options.rocket.alpha
    panel(5,31,112,18,G)
    // Match the distance instrument's inset, enamel stripe and divider.
    q(31,35,1,10,T);q(32,35,1,10,K)
    fx.glow(24,40,5,G)
    sprite(16,18,40,19)
    t(options.rocket.text.toUpperCase(),73,40,11,G,76)
    c.restore()
  }else if(p.catchup){
    panel(5,31,112,14,M)
    t(['','SAMMELRADIUS +','OVERDRIVE +','AUFHOLRING','AUFHOLKAPSEL'][p.catchup],61,38,9,M)
  }
  if(options.finish){
    const {leaders,info,u,photo}=options.finish
    if(u>.46||reduced){
      c.save();c.globalAlpha=reduced?1:Math.min(1,(u-.46)*8)
      panel(202,88,258,94,G)
      t(photo?'FOTOFINISH':'ZIELEINLAUF',331,104,14,G)
      c.fillStyle=W;c.font='800 22px "Barlow Condensed"'
      c.fillText(leaders,331,130,232)
      t(photo?info.replace('Fotofinish · ',''):info,331,158,15,M)
      for(const x of [219,443])star(x,104,G,3)
      c.restore()
    }
  }else if(now<0){
    panel(197,99,86,52,ac);t(Math.ceil(-now/HZ),240,124,32,W)
  }else if(now<42){
    panel(208,33,64,21,G);t('LOS!',240,43,16,G)
  }
}
export function draw(canvas,track,players,p,tick,options){
  c=canvas.getContext('2d');c.setTransform(3,0,0,3,0,0);now=tick;L=level(tick)
  reduced=options.reduced
  if(lastTrack!==track){history=new Motion();lastTrack=track}
  transition=hallTransition(tick)
  event=activeEvent(track,now)
  const {from,to,progress}=transition
  floor=Math.round(3*(floors[from]+(floors[to]-floors[from])*progress))/3
  fx=effects(c,now,transition,reduced,floor,p)
  actor=actors(c,atlas,sprite,fx,now,reduced)
  for(const a of players)history.sample(a,now)
  shade=tint(shades);ac=tint(accents)
  const X=x=>124+(x-p.x)*7.5
  scenery(p,options)
  if(options.finish){
    // The line is fixed at the actual winning distance. Keep the replay
    // pilots unobscured, even when both reached the same centimetre.
    const x=X(options.finish.line)
    q(0,30,480,210,'#060d256e')
    q(x-1,31,2,floor-31,G)
    for(let i=0;i<32;i++)for(let j=0;j<2;j++)
      q(x+1+j*6,33+i*6,6,6,(i+j)%2?K:W)
    for(const a of players){
      if(a===p||a.dnf||X(a.x)<-25)continue
      c.globalAlpha=.72
      actor(a,history.states.get(a.id),X(a.x),Y(a.y),false)
    }
    c.globalAlpha=1
    actor(p,history.states.get(p.id),124,Y(p.y),true,options)
    windHint=false
    hud(p,ranked(players),options)
    return
  }
  // The pipe exit is 96 logical pixels past its entrance. Keep the entire
  // machine on screen without extending the host's coin history.
  const candidates=[]
  let first=p.next
  while(first>0&&track.items[first-1].x>=p.x-rearView-96/7.5)first--
  for(let i=first;track.items[i]?.x<p.x+52;i++){
    const item=track.items[i],x=X(item.x),y=Y(item.y)
    if(item.x<p.x-rearView&&item.kind!=='tube'&&item.kind!=='warp'&&item.kind!=='belt')continue
    if(item.kind==='coin'){
      if(i<p.next&&p.picked.some(([index])=>index===i))continue
      const pull=i>=p.next&&now>0&&radius(p,now)>3&&Math.abs(item.y-p.y)<=radius(p,now)?Math.max(0,1-Math.max(0,item.x-p.x)/8)**2:0
      if(item.risk)fx.arc(x,y,8,1,G)
      if(event==='rush')sprite(12,x+3,y-4,10,10)
      const cy=y+(Y(p.y)-y)*pull
      coin(x,cy,reduced?0:Math.floor((now+i*4)/5)%7)
      if(players.length>1&&i>=p.next&&x>124&&x<490)candidates.push({i,x,y:cy})
    }
    else if(i>=p.next||['belt','tube','warp'].includes(item.kind))pickup(x,y,item,p)
  }
  const nearby=players.filter(a=>a!==p&&!a.dnf&&X(a.x)>-20&&X(a.x)<505)
    .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))
  const trails=nearby.filter(a=>a.x-p.x>=1&&a.x-p.x<=22.5&&a.trail.length>2&&!(a.slot===p.last&&p.lock>now))
    .sort((a,b)=>Number(b.slot===p.source)-Number(a.slot===p.source)||
      Math.abs((trailAt(a,p.x)??60)-p.y)-Math.abs((trailAt(b,p.x)??60)-p.y))
  windHint=now>0&&p.cool<=now&&p.guard<=now&&trails.length>0
  if(windHint)for(const a of trails.slice(0,options.reduced?1:2).reverse())wake(a.trail,X,a.slot===p.source)
  let grouped=0
  const shown=[p]
  for(const a of nearby){
    const overlap=shown.filter(b=>Math.abs(X(a.x)-X(b.x))<25&&Math.abs(Y(a.y)-Y(b.y))<34).length
    if(overlap>=2&&a.slot!==p.source){grouped++;continue}
    shown.push(a)
    // Fade neighbours around the current camera target, including spectator mode.
    const proximity=Math.max(0,Math.min(1,2-Math.hypot((a.x-p.x)/4.3,(a.y-p.y)/5.5)))
    c.globalAlpha=options.opacity/100*(overlap ? .36 : 1)*(1-.56*proximity)
    fx.bursts(history.states.get(a.id),X,Y,floor,false)
    pilot(a,X(a.x),false,options)
    if(a.shieldPop)fx.pop(a.shieldPop,X,Y,false)
    c.globalAlpha=1
  }
  const m=history.states.get(p.id)
  if(candidates.length||m.rims?.size)coinRims(candidates,shown,p,m,track,X)
  for(let i=p.passed;track.hazards[i]?.x<p.x+53;i++)hazard(track.hazards[i],X)
  fx.bursts(m,X,Y,floor,true)
  const advice=guidance(p,options.tick??now,options.en)
  incoming(p,advice.alarm)
  pilot(p,124,true,options)
  for(let j=p.picked.length-1;j>=0;j--){
    const [index,at]=p.picked[j]
    if(now-at>=19)break
    fx.glitter(track.items[index],at,X,Y)
  }
  if(p.shieldPop)fx.pop(p.shieldPop,X,Y)
  if(grouped){
    const y=Y(p.y)
    box(75,y-7,23,14,K,3);q(76,y-4,1,8,ac);t('+'+grouped,87,y,10,W)
  }
  const list=options.standings??ranked(players)
  feedback(p,m,advice,passSource(p,list,now),options.en)
  hud(p,list,options,advice)
}
