import {actors} from './actors.js'
import {Motion,hallTransition,blend} from './motion.js'
import {effects} from './effects.js'
import {frames} from './sprites.js'
import {level,hallTicks,shape,ranked,rides,tips,worlds,END,HZ,TOP,activeEvent,eventAt,events,finale,stageOf,radius,powerFor,available,trailAt,rearView} from './rules.js'
const texture=src=>{const img=new Image();img.src=src+'.png';return img}
const halls=[0,1,2,3].map(i=>texture('hall'+i))
export const color=p=>parent.PARTY.playerColor(p.id)||['#ff7155','#65e8ff','#ff9cca','#b8a2ff','#ffda4c','#a8f663','#ff995c','#fcfbf2','#51efcb','#deb583','#c2b9ff','#ebff83'][p.avatar]||'#fff'
const cream='#fff0c8',white='#fff'
let c,L,transition,now,floor,ac,shade,fx,actor,reduced,history,lastTrack,event,windHint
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
function chevron(x,y,col,size=3){
  fx.line(x-size,y-size,x,y,1.8,col)
  fx.line(x-size,y+size,x,y,1.8,col)
}
function portal(x,y,col){
  fx.glow(x,y,21,col)
  c.save();c.translate(x,y);c.scale(.53,1)
  fx.arc(0,0,17,5,K)
  fx.arc(0,0,17,3,col)
  for(let i=0;i<3;i++){
    const start=i*2.094+(reduced?0:now*.07)
    fx.arc(0,0,17,1.5,W,start,start+.9)
  }
  c.restore()
  for(let i=0;i<2;i++)chevron(x-2+5*i,y,W)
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
    portal(x,y,'#df8aff');portal(x+52.5,y,'#df8aff')
    fx.line(x+10,y,x+42,y,1,'#edafffcc')
    return
  }
  if(item.kind==='belt'){
    box(x-6,floor-3,92,9,K)
    q(x-4,floor-2,88,2,M)
    for(let j=0;j<7;j++)chevron(x+12*j+(reduced?0:now%10),floor+2,G,2)
    return
  }
  if(item.kind==='tube'){
    const dir=item.y<11?-1:1
    for(const [width,col] of [[25,K],[22,'#2fb7ff'],[19,'#123952'],[14,'#287ca9']]){
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+50,y+dir*40,x+96,y)
      c.lineWidth=width;c.strokeStyle=col;c.stroke()
    }
    for(let i=0;i<6;i++){
      const u=(i+(reduced ? .5 : now%16/16))/6
      chevron(x+u*96,y+dir*80*u*(1-u),M,4)
    }
    portal(x,y,BL);portal(x+96,y,BL)
    return
  }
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
    if(s.warn){
      for(let j=-42;j<=42;j+=9)q(x+j,y,6,2,R)
      for(const side of [-1,1])fx.glow(x+side*44,y,4+12*(cycle-18)/72,R)
    }
    for(const j of [-44,44])hub(x+j,y,false)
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
  c.strokeStyle='#04142ac0';c.lineWidth=20;c.stroke()
  c.strokeStyle=fade;c.lineWidth=17;c.stroke()
  c.strokeStyle='#05425ddd';c.lineWidth=12;c.stroke()
  for(let j=2;j<a.length;j+=6){
    const u=reduced?0:now%14/14
    const x=X(a[j-2]+(a[j]-a[j-2])*u),y=Y(a[j-1]+(a[j+1]-a[j-1])*u)
    chevron(x,y,active?G:W,4)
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
    if(p.chain)q(x-a,h+7,2*a*p.chain/72,2,M)
    if(p.charge)q(x-a,h+7,2*a*p.charge/36,2,G)
  }else box(x-4,y-21,8,3,color(p))
}
function feedback(p,m){
  if(now>=0&&now-p.bonusAt<42){
    const tier={5:'NICE!',10:'GREAT!',20:'MAGNET!',30:'ENERGIE!',50:'JACKPOT!'}[p.bonus]
    panel(310,31,82,15,G)
    t(tier,351,38,10,G)
    if(!reduced)for(let i=0;i<(p.bonus===50?15:5);i++){
      const u=(now-p.bonusAt)/42
      const x=351+Math.cos(i*2.4)*u*48,y=40+Math.sin(i*2.4)*u*36+u*u*18
      if(p.bonus===50)sprite(12,x,y,8,8)
      else star(x,y,G)
    }
  }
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
    c.strokeText(label,124,y)
    t(label,124,y,14,col)
    c.restore()
  }
}
function incoming(p){
  if(!p.shot)return
  const y=Y(p.shot.y),left=p.shot.at-now
  const x=124+Math.max(0,Math.min(1,left/62))*332
  const col=left>62?G:R
  for(let j=135;j<x;j+=11)q(j,y,6,1,col)
  fx.arc(124,y,14,1.5,col)
  fx.glow(x,y,19,col)
  sprite(left>62?23:16,x,y,left>62?24:40)
}
function hud(p,list,options){
  const rank=list.find(a=>a.id===p.id)?.rank||1
  const seconds=Math.ceil(Math.max(0,END-Math.max(0,now))/HZ)
  panel(5,5,113,24,ac);panel(202,5,76,24,ac);panel(398,5,77,24,G)
  panel(121,5,78,24,'#ff9348')
  t(p.combo>=20?'ADRENALIN ×2':'ADRENALIN',160,14,9,p.combo>=20?G:cream)
  q(126,21,68,4,T);q(126,21,68*(p.adrenaline>now&&now>0?1:p.energy/100),4,F)
  const ready=stageOf(p.chain)
  panel(281,5,114,24,M)
  const wind=p.wind>now&&now>0
  const label=list.length===1?'KOMBO '+p.combo:wind?'SCHUB '+p.windLevel:
    p.cool>now&&now>0?'WIND · '+Math.ceil((p.cool-now)/60)+' s':
    ready?'RAUS FÜR SCHUB '+ready:p.chain?'SPUR HALTEN':'WINDSCHATTEN'
  t(label,338,14,10,ready||wind?G:M)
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
  if(p.shot)banner=p.shot.at-now>62?'ZIELERFASSUNG':'HÖHE WECHSELN!'
  if(options.finish)banner=reduced||options.finish.u>.5?'ZIEL':'ZEITLUPE'
  if(banner){
    panel(173,32,134,18,p.shot?R:G)
    t(banner,240,41,12,p.shot?'#ff947d':G)
  }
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
  panel(376,242,99,22,ac);t(list.length===1?'SOLO':rank===1?'SPITZE':'−'+gap+' m',425,253,12,G)
  let info=now<0?tips[0]:p.chain?ready?'Spur verlassen für Schub · Stufe '+ready:'Windschatten · In der Spur bleiben':
    p.shot?'Rakete · Höhe wechseln!':
    now-p.hit<60?'Tempoverlust':now-p.boom<55?'Kurz geschützt':
    p.ride?rides[p.ride]+' · '+tips[p.ride]:p.ghost>now?'Ghost Mode · '+Math.ceil((p.ghost-now)/60)+' s':
    p.superUntil>now?'Super Magnet · '+Math.ceil((p.superUntil-now)/60)+' s':p.drive>now?'Overdrive':
    wind?'» Windschatten «':windHint?'Türkisfarbenen Pfeilen folgen':
    p.deflect?'Raketenabwehr bereit':p.boost>now?'» Münzschub «':
    p.magnet>now?'Magnet · '+Math.ceil((p.magnet-now)/HZ)+' s':p.shield?'Luftpolster aktiv':now<360?'Loslassen zum Sinken':''
  if(info){panel(145,242,226,22,ac);t(info,258,253,10,M)}
  if(p.ride){
    const remaining=Math.max(0,p.until-now)
    q(151,261,214,2,T);q(151,261,214*remaining/900,2,remaining<120?G:ac)
  }
  if(p.catchup){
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
  }else if(now<42){
    panel(197,99,86,52,ac);t(now<0?Math.ceil(-now/HZ):'LOS!',240,124,32,W)
  }
}
export function draw(canvas,track,players,p,tick,options){
  c=canvas.getContext('2d');c.setTransform(3,0,0,3,0,0);now=tick;L=level(tick)
  reduced=options.reduced
  if(lastTrack!==track){history=new Motion();lastTrack=track}
  transition=hallTransition(tick)
  event=activeEvent(track,now)
  fx=effects(c,now,transition,reduced)
  actor=actors(c,atlas,sprite,fx,now,reduced)
  for(const a of players)history.sample(a,now)
  const {from,to,progress}=transition
  floor=Math.round(3*(floors[from]+(floors[to]-floors[from])*progress))/3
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
    actor(p,history.states.get(p.id),124,Y(p.y),true)
    windHint=false
    hud(p,ranked(players),options)
    return
  }
  let first=p.next
  while(first>0&&track.items[first-1].x>=p.x-rearView)first--
  for(let i=first;track.items[i]?.x<p.x+52;i++){
    const item=track.items[i],x=X(item.x),y=Y(item.y)
    if(item.kind==='coin'){
      if(i<p.next&&p.picked.some(([index])=>index===i))continue
      const pull=i>=p.next&&now>0&&radius(p,now)>3&&Math.abs(item.y-p.y)<=radius(p,now)?Math.max(0,1-Math.max(0,item.x-p.x)/8)**2:0
      if(item.risk)fx.arc(x,y,8,1,G)
      if(event==='rush')sprite(12,x+3,y-4,10,10)
      coin(x,y+(Y(p.y)-y)*pull,reduced?0:Math.floor((now+i*4)/5)%7)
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
    c.globalAlpha=options.opacity/100*(overlap ? .36 : 1)
    fx.bursts(history.states.get(a.id),X,Y,floor,false)
    pilot(a,X(a.x),false,options)
    if(a.shieldPop)fx.pop(a.shieldPop,X,Y)
    c.globalAlpha=1
  }
  for(let i=p.passed;track.hazards[i]?.x<p.x+53;i++)hazard(track.hazards[i],X)
  const m=history.states.get(p.id)
  fx.bursts(m,X,Y,floor,true)
  incoming(p)
  pilot(p,124,true,options)
  for(const [index,at] of p.picked)fx.glitter(track.items[index],at,X,Y)
  if(p.shieldPop)fx.pop(p.shieldPop,X,Y)
  if(grouped){box(61,Y(p.y)-7,25,14,K);t('+'+grouped,73,Y(p.y),10)}
  feedback(p,m)
  hud(p,ranked(players),options)
}
