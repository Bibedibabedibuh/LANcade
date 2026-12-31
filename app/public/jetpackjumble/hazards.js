import {segments,flight,lockDistance,beam,missile} from './director.js'
import {TOP,clamp,shape,lockTicks} from './rules.js'

const ink='#070f26',white='#fffbe6',gold='#ffd33d',red='#ff3048',mint='#71ffdc'
const tau=2*Math.PI
const sheet=new Image()
sheet.src=new URL('./hazards.png',import.meta.url).href
// Crops exclude the transparent gutters. Cache small textures once, including
// the moving sections that rotate or retract separately from their casing.
const crops={
  cell:[27,27,269,266],joint:[335,27,268,262],
  hot:[642,73,276,175],cold:[959,73,275,175],
  straight:[20,382,280,178],target:[328,378,281,182],
  bounce:[644,383,282,181],chase:[958,388,280,164],
  dud:[17,681,285,191],fan:[328,671,284,208],
  flame:[643,700,287,156],smoke:[962,670,277,204],
  press:[10,971,302,231],vent:[329,954,282,279],
  foot:[627,1009,312,192],warning:[960,976,273,232],
  plunger:[644,423,112,101],shell:[740,383,186,181]
}
const tiles=new Map()
function tile(key){
  if(tiles.has(key))return tiles.get(key)
  if(!sheet.naturalWidth)return
  const [x,y,w,h]=crops[key]
  const image=document.createElement('canvas')
  image.width=key==='plunger'?54:144
  image.height=Math.round(image.width*h/w)
  const d=image.getContext('2d')
  d.imageSmoothingQuality='high'
  d.drawImage(sheet,x,y,w,h,0,0,image.width,image.height)
  tiles.set(key,image)
  return image
}
function stamp(c,key,x,y,width,angle=0,mirror=false){
  const image=tile(key)
  const height=image?width*image.height/image.width:width*.62
  c.save()
  c.translate(x,y)
  if(angle)c.rotate(angle)
  if(mirror)c.scale(-1,1)
  if(image){
    c.imageSmoothingEnabled=true
    c.drawImage(image,-width/2,-height/2,width,height)
  }else if(key!=='flame'&&key!=='smoke'){
    // Keep hazards visible during initial decoding on a slow client.
    c.fillStyle=ink;c.fillRect(-width/2,-height/2,width,height)
    c.fillStyle=key==='cold'?gold:key==='dud'||key==='vent'?mint:red
    c.fillRect(-width*.4,-height*.35,width*.8,height*.7)
  }
  c.restore()
}
export function homingIcon(c,x,y,width){
  stamp(c,'target',x,y,width)
}
function dotted(c,x,y,u,v,col,width,offset=0){
  c.save()
  c.setLineDash([4,4])
  c.lineDashOffset=offset
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.lineWidth=width+1.4;c.strokeStyle='#090d21a6';c.stroke()
  c.lineWidth=width;c.strokeStyle=col;c.stroke()
  c.restore()
}

// No independent animation clock. Only the decorative layer freezes in
// reduced motion. All contacts, lock states and timers still follow shape().
export function machines(c,fx,X,Y,floor,now,reduced,p,mode){
  const time=reduced?0:now
  const cycle=(t,length)=>((t%length)+length)%length/length
  function meter(x,y,r,charge){
    fx.arc(x,y,r,2.7,ink)
    fx.arc(x,y,r,1.6,gold,-Math.PI/2,tau*clamp(charge,0,1)-Math.PI/2)
  }
  function laser(a,s){
    const cycleTick=(now+a.phase)%180
    for(const h of segments(s)){
      const left=X(h.x1),right=X(h.x2),y=Y(h.y1)
      const charge=h.charge??(a.kind==='switch'?(now+a.phase)%120/65:(cycleTick-18)/72)
      const active=h.live
      if(active){
        fx.line(left,y,right,y,11,'#ff154439')
        fx.line(left,y,right,y,6,'#eb153f')
        fx.line(left,y,right,y,3.8,'#ff6840')
        fx.line(left,y,right,y,1.7,white)
        if(!reduced){
          const u=cycle(time+h.y1*3,26),dx=(right-left-18)*u
          fx.glow(left+9+dx,y,8,'#ffb341')
          fx.line(left+6+dx,y-2.6,left+12+dx,y-2.6,1,white)
          fx.line(right-6-dx,y+2.6,right-12-dx,y+2.6,1,white)
        }
      }else if(h.warn){
        dotted(c,left,y,right,y,gold,1.45,-time*.25)
      }
      for(const dir of [1,-1]){
        const end=dir===1?left:right
        const reach=active?0:h.warn?1.8*(1-charge):2
        stamp(c,active?'hot':'cold',end-dir*reach,y,20,0,dir<0)
        const lens=end+dir*(8-reach)
        if(active||h.warn)fx.glow(lens,y,active?10:4+4*charge,active?red:gold)
        if(active){
          fx.line(lens,y-3,lens,y+3,1.25,white)
          if(!reduced)fx.spark(lens,y,2.5+Math.sin(time*.26+h.y1),white)
        }else if(h.warn){
          if(!a.formation)meter(end,y,11.5,charge)
          else{
            // Stacked emitters have as little as 13.4 px between centres.
            // The gauge sits outside the case and leaves the lens exposed.
            const gx=end-dir*14
            fx.line(gx,y-6,gx,y+6,3.8,ink)
            fx.line(gx,y+5,gx,y+5-10*charge,1.9,gold)
          }
        }
      }
    }
  }

  function discharge(x,y,u,v,live,phase){
    if(!live){
      dotted(c,x,y,u,v,gold,1.6,-time*.22)
      return
    }
    fx.line(x,y,u,v,10,'#ff093a40')
    fx.line(x,y,u,v,5,'#ee1e39')
    fx.line(x,y,u,v,2.4,'#ff9249')
    if(reduced){fx.line(x,y,u,v,1.35,white);return}
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1
    const n=Math.max(4,Math.ceil(len/5))
    const tick=Math.floor(time/3)+phase
    c.beginPath();c.moveTo(x,y)
    for(let i=1;i<=n;i++){
      const d=i===n?0:Math.sin(i*12.7+tick*2.35)*2.3
      c.lineTo(x+dx*i/n+dy*d/len,y+dy*i/n-dx*d/len)
    }
    c.lineWidth=1.35;c.strokeStyle=white;c.stroke()
    const f=cycle(time+phase,31)
    fx.glow(x+dx*f,y+dy*f,8,gold)
    fx.spark(x+dx*f,y+dy*f,2.4,white)
  }
  function electrode(x,y,size,live,charge,angle){
    if(live){
      fx.glow(x,y,size*.8,red)
      stamp(c,'cell',x,y,size,angle)
      if(!reduced){
        // Keep the lightning symbol upright inside the rotating rim.
        c.save();c.beginPath();c.arc(x,y,size*.225,0,tau);c.clip()
        stamp(c,'cell',x,y,size);c.restore()
      }
    }else{
      stamp(c,'joint',x,y,size*.9)
      meter(x,y,size*.5,charge)
    }
  }
  function electric(a,s){
    const arms=segments(s),feed=a.slalom?arms.pop():null
    const pivot=a.motion==='hinge'
    const phase=a.phase??0
    const live=s.live,charge=cycle(now+phase,a.period||180)/.47
    if(a.motion){
      const future=segments(shape(a,now+24,p,mode))
      if(feed)future.pop()
      for(const h of future){
        const x=X(h.x1),y=Y(h.y1),u=X(h.x2),v=Y(h.y2)
        dotted(c,x,y,u,v,'#ffcf699f',.9)
        fx.arc(u,v,3,1,'#ffcf69c9')
      }
      const reach=({drift:5.85,telescope:5.05,hinge:4.8,double:3.55})[a.motion]??4.5
      for(const d of [-1,1]){
        const x=X(a.x),y=Y(a.y+reach*d)
        fx.line(x-4,y,x+4,y,1.2,gold)
      }
    }
    if(feed){
      const x=X(feed.x1),y=Y(feed.y1),end=Y(feed.y2),sign=a.high?1:-1
      discharge(x,y,x,end,live,phase)
      stamp(c,'foot',x,y+sign*5,25,a.high?0:Math.PI)
      if(arms.every(h=>Math.min(Math.hypot(X(h.x1)-x,Y(h.y1)-end),
        Math.hypot(X(h.x2)-x,Y(h.y2)-end))>12)){
        electrode(x,end,12,live,charge,0)
      }
    }
    for(const [i,h] of arms.entries()){
      const x=X(h.x1),y=Y(h.y1),u=X(h.x2),v=Y(h.y2)
      const angle=Math.atan2(v-y,u-x)
      const size=a.kind==='gate'||pivot?15:a.motion==='double'?16:18
      discharge(x,y,u,v,live,phase+i*9)
      const roll=reduced?0:angle+time*.025*(i?-1:1)
      // The two folding arms have separate inner ends. Place a bearing
      // on each one, leaving the space between the moving segments clear.
      if(pivot){
        stamp(c,'joint',i?x:u,i?y:v,14,angle)
        electrode(i?u:x,i?v:y,size,live,charge,roll)
      }else{
        electrode(x,y,size,live,charge,roll)
        electrode(u,v,size,live,charge,roll)
      }
      if((!a.motion&&a.kind==='rotor')||['spin','double','swing','telescope'].includes(a.motion)){
        const cx=(x+u)/2,cy=(y+v)/2
        stamp(c,'joint',cx,cy,a.motion==='telescope'?10:13,angle)
        if(live)fx.glow(cx,cy,4,red)
      }
    }
  }

  function reticle(x,y,r,tracking){
    const color=tracking?gold:red
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+(tracking?time*.045:0)
      fx.arc(x,y,r,3,ink,a+.18,a+1.39)
      fx.arc(x,y,r,1.5,color,a+.18,a+1.39)
      const dx=Math.cos(a),dy=Math.sin(a)
      fx.line(x+dx*(r-3),y+dy*(r-3),x+dx*(r+3),y+dy*(r+3),1.5,color)
    }
  }
  function warning(y,tracking){
    const x=464
    fx.glow(x,y,16,tracking?gold:red)
    if(tracking){
      fx.arc(x,y,9,3,ink);c.fillStyle=ink;c.fill()
      fx.arc(x,y,9,1.5,gold)
      fx.line(x,y-5,x,y+1,2.4,gold)
      fx.line(x,y+3,x,y+5,2.4,white)
    }else stamp(c,'warning',x,y,22+1.5*Math.sin(time*.23))
  }
  function rocket(x,y,angle,type,gap){
    if(x>512)return
    const fan=type==='fan',dud=type==='dud'
    const size=fan?28:type==='double'?31:34
    const pulse=Math.sin(time*.58+y*.23)
    c.save()
    c.translate(x,y);c.rotate(dud ? .28+Math.sin(time*.15)*.15:angle)
    const nozzle=size*.44
    if(!reduced){
      const count=fx.take(fan?2:dud?3:5)
      for(let j=count-1;j>=0;j--){
        const u=cycle(time+j*6,30)
        c.save()
        c.globalAlpha*=(1-u)*(dud ? .5:.36)
        stamp(c,'smoke',nozzle+6+u*52,(dud?-9:4*Math.sin(j+time*.13))*u,8+u*13)
        c.restore()
      }
    }
    if(!dud){
      const length=(fan?13:18)+2.5*pulse
      fx.glow(nozzle+2,0,10,'#ff7621')
      stamp(c,'flame',nozzle+length*.44,0,length)
    }
    if(type==='bounce'){
      // Compress the bumper into its housing on contact, keeping the
      // casing and nozzle on the same trajectory throughout the rebound.
      const recoil=reduced?0:4*Math.max(0,1-Math.abs(gap-12)/3)
      stamp(c,'plunger',-10.2+recoil,-.1,13.7)
      stamp(c,'shell',5.7,0,22.7)
    }else stamp(c,type==='double'?'straight':type,0,0,size)
    if(type==='double'){
      for(const d of [-1,1])fx.line(-3,0,-6,3*d,1.8,red)
    }
    if(type==='target'){
      fx.glow(-11.2,0,5+pulse,gold)
      fx.spark(-11.2,0,1.6,white)
    }
    c.restore()
  }
  function approach(a,s){
    const type=flight(a,mode),gap=a.x-p.x
    const tracking=gap>lockDistance(a,mode),aim=type==='target'||type==='chase'
    const y=Y((s.y1+s.y2)/2),x=X((s.x1+s.x2)/2)
    const impact=type==='bounce'||type==='fan'?shape(a,now,{x:a.x},mode):null
    if(type==='bounce'){
      // Sample the actual path at its bend and at the pilot, including
      // the camera-relative projectile speed used by the collision model.
      const bounce=shape(a,now,{x:a.x-12},mode)
      const wall=Y((bounce.y1+bounce.y2)/2),k=X((bounce.x1+bounce.x2)/2-(gap-12))
      if(gap>12){
        dotted(c,124,Y((impact.y1+impact.y2)/2),k,wall,gold,1.3,time*.15)
        dotted(c,k,wall,x,y,gold,1.3,time*.15)
        fx.arc(k,wall,5,1.5,gold)
      }else if(!reduced&&gap>6){
        const u=(12-gap)/6
        fx.arc(k,wall,3+u*13,1.8*(1-u),gold)
        for(let i=0,n=fx.take(6);i<n;i++){
          const dx=Math.cos(i*1.2)*22,dy=(a.high?-1:1)*(10+2*i)
          fx.line(k+dx*u,wall+dy*u,k+dx*(u+.2),wall+dy*(u+.2),1.8*(1-u),white)
        }
      }
    }
    if(aim&&gap>0){
      reticle(124,y,tracking?19:15,tracking)
      if(x>160)dotted(c,143,y,Math.min(x-16,450),y,tracking?gold:red,1,-time*.32)
    }
    const paths=type==='fan'?segments(impact):null
    for(const [i,h] of segments(s).entries()){
      const u=X((h.x1+h.x2)/2),v=Y((h.y1+h.y2)/2)
      const angle=Math.atan2(Y(h.y2)-Y(h.y1),X(h.x2)-X(h.x1))
      if(paths&&x>175)dotted(c,145,Y(paths[i].y1),x-15,v,'#ffa876bd',.85)
      rocket(u,v,angle,type,gap)
    }
    if(s.live&&gap>5){
      warning(y,tracking)
      if(type==='fan'){
        for(const sign of [-1,1]){
          const h=y+sign*17
          fx.line(459,h,464,h+sign*4,2,gold)
          fx.line(464,h+sign*4,469,h,2,gold)
        }
      }
    }
  }
  function incoming(alarm){
    if(!p.shot)return
    const y=Y(p.shot.y),left=p.shot.at-now
    const tracking=alarm==='target'
    const x=tracking?456:124+clamp(left/lockTicks,0,1)*332
    if(x>160)dotted(c,143,y,x-13,y,tracking?gold:red,1.3,time*.35)
    reticle(124,y,tracking?19:15,tracking)
    if(tracking){
      fx.glow(x,y,17,gold)
      reticle(x,y,10,true)
      fx.spark(x,y,2.8,gold)
    }else rocket(x,y,0,'target',0)
  }

  function vent(a){
    const x=X(a.x),base=a.high?floor-3:40,dir=a.high?-1:1
    fx.line(x-25,base,x+25,base,14,ink)
    fx.line(x-25,base,x+25,base,10,'#415780')
    for(let j=-1;j<=1;j++){
      const u=x+j*19
      stamp(c,'vent',u,base,19)
      if(!reduced){
        c.save();c.beginPath();c.arc(u,base,6.35,0,tau);c.clip()
        stamp(c,'vent',u,base,19,dir*time*.13+j)
        c.restore()
      }
    }
    if(!reduced)for(let i=0;i<7;i++){
      const f=cycle(time+13*i,51),y=base+dir*(13+142*f),u=x-24+i*8+Math.sin(f*7+i)*2
      fx.line(u,y,u+1,y+dir*11,1,'#6dfcfc86')
    }
    for(let j=0;j<5;j++){
      const v=base+dir*(15+j*27+time%27)
      fx.line(x-5,v,x,v+5*dir,2,mint);fx.line(x+5,v,x,v+5*dir,2,mint)
    }
  }
  function press(a,s){
    const x=X(a.x),base=a.high?floor:32,dir=a.high?-1:1
    const cycleTick=(now+a.phase)%180
    const edge=s.live?Y(a.high?s.y2:s.y1):base
    if(s.warn){
      const size=Math.abs(Y(a.high?10:TOP-10)-base)
      c.fillStyle='#ff314536';c.fillRect(x-19,base,38,dir*size)
      const progress=(cycleTick-18)/72
      for(const d of [-18,18]){
        dotted(c,x+d,base,x+d,base+dir*size,gold,1)
        fx.line(x+d,base,x+d,base+dir*size*progress,2,red)
      }
      stamp(c,'warning',x,base+dir*47,20)
    }
    for(const d of [-10,10]){
      const u=x+d
      fx.line(u,base,u,edge,10,ink)
      fx.line(u,base,u,edge,7,'#51617e')
      fx.line(u-1,base,u-1,edge,2,'#ceddf9')
      for(let j=18;j<Math.abs(base-edge)-16;j+=14)
        fx.line(u-4,base+dir*j,u+4,base+dir*j,2,ink)
    }
    // Put the tooth tips exactly at the simulated leading edge.
    stamp(c,'press',x,edge-dir*15,41,a.high?Math.PI:0)
    if(s.live)for(const d of [-9,9])fx.glow(x+d,edge-dir*25,6+Math.sin(time*.4)*2,red)
    if(!reduced&&cycleTick>=105&&cycleTick<119){
      const u=(cycleTick-105)/14
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const dx=x+side*(14+u*(8+i*5)),dy=edge+dir*(u*(14-i*6)-14*u*u)
        fx.line(dx,dy,dx+side*4,dy+1,1.8*(1-u),gold)
      }
    }
  }
  function draw(a){
    if(p.burned===a.x)return
    if(a.kind==='vent')return vent(a)
    const s=shape(a,now,p,mode)
    if(a.kind==='press')return press(a,s)
    if(beam(a))return laser(a,s)
    if(missile(a))return approach(a,s)
    electric(a,s)
  }
  return {draw,incoming}
}
