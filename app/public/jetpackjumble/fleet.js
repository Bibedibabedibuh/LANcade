import {TOP,waterLine,phaseY,contact,fireCooldown,fly,clamp} from './rules.js'
const ink='#091328',ivory='#fffad5',mint='#78ffdf',gold='#ffd145',orange='#fa5835',ice='#69efff'
const atlas=new Image()
atlas.src=new URL('./fleet.png',import.meta.url).href

// Pivot coordinates are in atlas pixels relative to the trimmed part.
// Pre-scale once to the same texel density as the 120 px courier sprites.
const parts={
  pod:[10,155,399,201,200,101],
  hoop:[441,13,384,384,192,192],
  core:[906,77,269,264,134,132],
  hull:[9,530,409,199,205,100],
  fan:[461,450,330,325,166,166],
  foil:[875,532,354,184,304,91],
  boiler:[16,911,405,259,202,130],
  wing:[441,845,352,345,303,300],
  tail:[838,962,406,171,365,82]
}
const tiles=new Map()
function tile(name){
  if(tiles.has(name))return tiles.get(name)
  const [x,y,w,h,ox,oy]=parts[name==='jaw'||name==='body'?'boiler':name]
  const image=document.createElement('canvas'),d=image.getContext('2d')
  const scale=144/Math.max(w,h)
  image.width=Math.round(w*scale);image.height=Math.round(h*scale)
  d.scale(image.width/w,image.height/h)
  d.imageSmoothingQuality='high'
  // Split along the black seam below the teeth. The jaw pivots under the
  // cheek bearing, behind the fixed head, without moving the pilot.
  if(name==='jaw'||name==='body'){
    d.beginPath()
    if(name==='body')d.rect(0,0,w,h)
    d.moveTo(277,138);d.lineTo(309,131);d.lineTo(357,146)
    d.lineTo(387,149);d.lineTo(382,185);d.lineTo(327,179)
    d.lineTo(288,165);d.closePath();d.clip('evenodd')
  }
  d.drawImage(atlas,x,y,w,h,0,0,w,h)
  const result={image,ox:ox/w,oy:oy/w,ratio:h/w}
  tiles.set(name,result)
  return result
}
function part(c,name,x,y,width,angle=0){
  const {image,ox,oy,ratio}=tile(name)
  c.save()
  c.translate(x,y)
  if(angle)c.rotate(angle)
  c.drawImage(image,-ox*width,-oy*width,width,width*ratio)
  c.restore()
}
const tau=2*Math.PI
const progress=(t,start,ticks)=>start==null?1:clamp((t-start)/ticks,0,1)

function jumper(c,fx,t,p,rider,me,reduced){
  const age=progress(t,p.phaseAt,15)
  const jump=reduced||age===1?0:Math.sin(Math.PI*age)
  const bob=reduced?0:Math.sin(t*.12)*.85
  const charge=age<1?gold:mint
  // The extra half-turn ends on an identical pair of capacitors.
  const roll=reduced?0:t*.028-Math.PI*(1-age)**3
  const r=18.5+2*jump
  if(me)fx.glow(0,-2,r+6,'#a556ff')
  part(c,'hoop',0,-2,r*2,roll)
  for(let i=0;i<4;i++){
    const a=roll+i*Math.PI/2
    fx.arc(0,-2,r*.72,1.15,charge,a+.18,a+.24+age*.88)
    if(!reduced&&me){
      const x=Math.cos(a)*r*.78,y=-2+Math.sin(a)*r*.78
      fx.glow(x,y,4+4*jump,charge)
    }
  }
  if(jump&&me){
    fx.arc(0,-2,14+age*13,1.5*jump,ice)
    fx.arc(0,-2,9+age*13,jump,ivory)
  }
  rider?.(0,-4+bob*.4)
  part(c,'pod',0,6+bob,43)
  part(c,'core',0,10+bob,10,-roll)
  if(!reduced&&rider){
    for(const dir of [-1,1]){
      const x=dir*11.4,y=15+bob
      fx.glow(x,y,5+jump*4,'#e174ff')
      if(p.y>1)fx.line(x,y,x-1.6,y+3+Math.sin(t*.35+dir)+jump*4,1.5,'#ffbaff')
    }
  }
}

function skimmer(c,fx,t,p,rider,me,reduced){
  const wet=p.y<=waterLine
  const u=progress(t,p.splashAt,22)
  const kick=reduced||u===1?0:Math.sin(u*Math.PI)*(wet?1:-1)
  const lift=reduced?0:Math.sin(t*.2)*.38+kick*1.35
  const pitch=reduced?0:clamp(p.vy/30,-1,1)
  if(rider&&!reduced){
    const jet=wet?ice:'#ffb42c'
    fx.glow(-22,-1,6,jet)
    fx.line(-22,-1,-30-3*Math.sin(t*.6),-1,2.4,jet)
    fx.line(-22,-1,-27,-1,1.2,ivory)
    for(let i=0,n=fx.take(wet?6:3,me);i<n;i++){
      const v=(t+i*7)%29/29,x=-21-27*v,y=4+Math.sin(i*7)*4-v*(wet?9:-6)
      if(wet)fx.arc(x,y,.5+v*1.25,1-v*.65,ice)
      else fx.line(x,y,x-4,y+1,1.35-v,ice)
    }
  }
  rider?.(-1.5,-9+lift)
  part(c,'hull',0,3.8,50)
  // Rotate just the vanes inside the stationary metal flange.
  part(c,'fan',-15,7,13.4)
  if(!reduced){
    c.save()
    c.beginPath();c.arc(-15,7,4.35,0,tau);c.clip()
    part(c,'fan',-15,7,13.4,t*.16)
    c.restore()
  }
  part(c,'foil',4.5,8,15.5,pitch*.45+kick*.17)
  if(me&&!reduced){
    fx.glow(20,3,5,gold)
    if(u<1)fx.spark(15,1,3*(1-u),ivory)
  }
}

function dragon(c,fx,t,p,rider,me,reduced){
  const cycle=t*tau/32
  const flap=reduced?0:Math.sin(cycle)
  const dive=reduced?0:clamp(-p.vy/23,-1,1)
  const u=progress(t,p.fireAt,21)
  const recoil=reduced||u===1?0:Math.sin(Math.PI*u)*(1-u)
  const ready=progress(t,p.fireAt,fireCooldown)
  const lift=.75*flap+recoil
  const back=reduced?0:Math.sin(cycle-.9)
  c.translate(-2*recoil,lift)
  part(c,'tail',-13.2,8,24,-.26+dive*.25+back*.34)
  part(c,'wing',-9,3,21,.18+back*.48+dive*.12)
  if(rider&&!reduced){
    for(let j=0,n=fx.take(4,me);j<n;j++){
      const v=(t+j*6)%24/24
      const x=-17-(j%2)*4-v*12,y=-6-12*v
      fx.arc(x,y,1+2*v,1.6*(1-v),'#ffe3bdad')
    }
  }
  rider?.(-6,-11.5-flap*.55)
  // Body coordinates follow the boiler's 405 px trim. Its lower jaw
  // swings about the left end of the mouth at (292, 140).
  if(recoil>0){
    c.save();c.translate(12,2.7);c.rotate(recoil*.67)
    part(c,'jaw',-10.5,-1.2,47)
    c.restore()
    part(c,'body',1.5,1.5,47)
  }else part(c,'boiler',1.5,1.5,47)
  part(c,'wing',-12.8,9.5,23,-.12+flap*.63+dive*.19)
  if(rider){
    fx.arc(-12.8,9.5,3.1,1.35,ink)
    if(ready)fx.arc(-12.8,9.5,3.1,1.1,ready===1?gold:ice,-Math.PI/2,tau*ready-Math.PI/2)
    if(ready===1||recoil>0)fx.glow(22,2,4+10*recoil,orange)
    if(recoil&&me)fx.spark(23,3,3+recoil*4,gold)
  }
}

export function chassis(c,fx,id,t,reduced,p={},rider,me=false){
  if(!atlas.naturalWidth){
    if(rider)rider(0,-4)
    else {
      fx.arc(0,0,13,3,id===5?mint:id===6?gold:orange)
      fx.spark(0,0,8,ivory)
    }
    return
  }
  c.save()
  c.imageSmoothingEnabled=true
  const draw=id===5?jumper:id===6?skimmer:dragon
  draw(c,fx,t,p,rider,me,reduced)
  c.restore()
}

export function sea(c,fx,p,Y,now,reduced){
  const line=Y(waterLine),t=reduced?0:now
  const depth=c.createLinearGradient(0,line,0,Y(0))
  depth.addColorStop(0,'#31eeed48');depth.addColorStop(1,'#085d9730')
  c.fillStyle=depth;c.fillRect(0,line,480,Y(0)+15-line)
  for(let i=0;i<480;i+=6){
    const wave=x=>line+Math.sin(x*.065+t*.08)*1.25
    fx.line(i,wave(i),i+6,wave(i+6),1.25,i%30?ice:ivory)
  }
  if(reduced)return
  const skim=1-Math.min(1,Math.abs(p.y-waterLine)/2.6)
  if(skim){
    for(let i=0;i<3;i++){
      const v=(t+9*i)%27/27
      fx.line(102-v*54,line+2*i,116-v*43,line+1+i,skim*(2-v),i?ice:ivory)
    }
  }
  const u=progress(now,p.splashAt,28)
  if(u>=1)return
  const spread=u*36,impact=124-u*74
  for(const d of [-1,1]){
    fx.line(impact+d*spread,line,impact+d*(spread+13),line,2.4*(1-u),ivory)
    for(let j=0,n=fx.take(6);j<n;j++){
      const x=impact+d*u*(21+j*6),y=line-u*(1-u)*(113+Math.cos(j*7)*45)
      fx.line(x,y,x+d*2,y+5-10*u,2.5*(1-u),ice)
      fx.arc(x,y,1.3*(1-u),.8,ivory)
    }
  }
}

export function manoeuvre(c,fx,p,track,X,Y,now,reduced,tilt){
  const y=Y(p.y),t=Math.floor(now)
  if(p.ride===5){
    const dest=phaseY(p,t),h=Y(dest),probe={...p,y:dest}
    let unsafe=false
    probe.down=probe.held=probe.tap=false
    for(let n=0;n<=15&&!unsafe;n++){
      if(n)fly(probe,t+n)
      for(let i=p.passed;track.hazards[i]?.x<probe.x+9;i++){
        if(contact(probe,track.hazards[i],t+n,track.mode)?.hit){unsafe=true;break}
      }
    }
    const color=unsafe?'#ff4669':now-p.phaseAt<15?gold:mint
    for(let k=0;k<6;k++){
      const u=k/6
      fx.line(124+39*u,y+(h-y)*u,127+39*u,y+(h-y)*u,1.2,color)
    }
    fx.arc(163,h,9,4,ink);fx.arc(163,h,9,2,color)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      fx.line(163+Math.cos(a)*5,h+Math.sin(a)*5,163+Math.cos(a)*13,h+Math.sin(a)*13,2,color)
    }
    if(unsafe)for(const d of [-1,1])fx.line(159,h+4*d,167,h-4*d,2,color)
    if(!reduced&&now-p.phaseAt<15&&atlas.naturalWidth){
      const u=progress(now,p.phaseAt,15)
      const x=124-u*42,from=Y(p.phaseFrom)
      c.save()
      c.globalAlpha*=1-u
      part(c,'hoop',x,from,36-26*u,-u*Math.PI)
      for(let i=0,n=fx.take(9);i<n;i++){
        const f=(i+u*5)%9/9
        const dx=x+(124-x)*f+Math.sin(i*12+u*7)*9
        const dy=from+(y-from)*f
        fx.line(dx,dy,dx+2,dy+(y-from)*.09,2.5,i%2?mint:'#da95ff')
        if(i%3===0)fx.spark(dx,dy,2.6,ivory)
      }
      c.restore()
    }
  }
  if(reduced)return
  if(p.ride===7&&now-p.fireAt<26){
    const u=progress(now,p.fireAt,26),x=X(p.burned),h=Y(p.fireY)
    const mouthX=124+21*Math.cos(tilt),mouthY=y+3+21*Math.sin(tilt)
    fx.glow(x,h,24*(1-u),orange)
    if(x>mouthX){
      c.save()
      c.translate(mouthX,mouthY)
      c.rotate(Math.atan2(h-mouthY,x-mouthX))
      const length=Math.hypot(x-mouthX,h-mouthY)
      // Taper at the muzzle, fan out in tongues towards the destroyed bar.
      for(const [w,col] of [[10,'#ed3327'],[7,'#ff8523'],[4,gold],[2,ivory]]){
        c.beginPath();c.moveTo(0,0)
        for(let i=1;i<=17;i++){
          const side=i<9?1:-1,f=Math.min(i,18-i)/9
          const ripple=Math.sin(1.7*i-now*.61+w)
          c.lineTo(length*f,side*w*(.28+f*.72+ripple*.23)*(1-u)+ripple*f*2)
        }
        c.fillStyle=col;c.fill()
      }
      c.restore()
    }
    for(let j=0,n=fx.take(9);j<n;j++)fx.spark(x+Math.cos(j*7)*31*u,h+Math.sin(j*7)*31*u,4*(1-u),gold)
  }
  if(now-p.contactAt<18&&p.impact>9){
    const u=(now-p.contactAt)/18,h=p.roof?Y(TOP)-13:Y(0)+14
    if(p.ride===2||p.ride===4)fx.arc(124-u*45,h,4+u*34,3*(1-u),p.ride===4?ice:gold)
    for(let i=-4;i<=4;i++){
      const x=124+u*(i*11-42)
      const v=h+(p.roof?1:-1)*u*(1-u)*(24+2*i)
      fx.line(x,v,x+i,v,2*(1-u),p.ride===4?ice:gold)
    }
  }
  if(!p.ride&&p.y===TOP&&p.down)for(const d of [-1,1]){
    fx.line(113,y-10,113+d*(18+Math.sin(t)*3),y-13,2.1,orange)
  }
  if(p.guard<=now&&now-p.scrape?.at<15){
    const u=(now-p.scrape.at)/15,x=X(p.scrape.x),h=Y(p.scrape.y)
    fx.arc(x,h,3+u*12,1.4*(1-u),ivory)
    for(let j=-2;j<=2;j++)fx.line(x-u*28,h+j*6*u,x-u*28-8,h+j*8*u,1.7*(1-u),j?gold:ivory)
  }
}
