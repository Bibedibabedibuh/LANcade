import {chassis} from './fleet.js'
import {frames} from './sprites.js'
import {ease} from './motion.js'
import {TOP} from './rules.js'

const poses=new Image()
poses.src='poses.png'
const outlines=new Map()

// Keep a single luminous keyline around whichever pose is actually visible.
function outlined(source,box,key){
  if(outlines.has(key))return outlines.get(key)
  const tile=document.createElement('canvas'),d=tile.getContext('2d')
  tile.width=tile.height=128
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    d.drawImage(source,...box,4+Math.cos(a)*4,4+Math.sin(a)*4,120,120)
  }
  d.globalCompositeOperation='source-in';d.fillStyle='#fffef4';d.fillRect(0,0,128,128)
  d.globalCompositeOperation='source-over';d.drawImage(source,...box,4,4,120,120)
  outlines.set(key,tile)
  return tile
}

export function actors(c,atlas,sprite,fx,time,reduced){
  function pose(id,me,x,y,w,h){
    const sheet=id>=72?poses:atlas
    if(!sheet.naturalWidth)return
    const n=id-72
    const box=id<72?frames[id]:[128*(n%4),128*Math.floor(n/4),128,128]
    if(me)c.drawImage(outlined(sheet,box,id),x-w*8/15,y-h*8/15,w*16/15,h*16/15)
    else c.drawImage(sheet,...box,x-w/2,y-h/2,w,h)
  }
  function courier(p,m,me,bounce,localThrust,stale){
    const a=p.avatar%12
    if(time<=0||p.y===0){
      const step=p.ground/5.6,phase=step%1
      const contact=time-m.contact
      if(poses.naturalWidth&&(time<=0||contact<6&&m.depth>.5)){
        pose(84+a,me,0,1.5,36,31)
      }else{
        const reach=phase<.25||phase>=.75
        const rise=reduced?0:Math.pow(Math.cos(phase*Math.PI*2),2)*2.1
        const stride=poses.naturalWidth&&Math.floor(step+.25)%2===1?96:36
        const h=reach?32:33
        pose((reach?stride:48)+a,me,0,16-h/2-rise+bounce,reach?35:30,h)
        if(!reduced&&me){
          const u=(step+.25)%1
          fx.line(-10-u*22,15-u*3,-14-u*22,15-u*3,1.5*(1-u),'#dbedffad')
        }
      }
      return
    }
    const falling=poses.naturalWidth&&(p.vy< -9&&!p.down||time-p.hit<24)
    if(!falling&&!stale&&p.tube<=time&&p.y<TOP)fx.jet(-13,10,m.power,p.slot,me,p.y,me?localThrust:p.down)
    pose((falling?72:0)+a,me,0,0,falling?35:36,falling?35:32)
    if(me&&globalThis.lcPersonal?.pack){
      c.fillStyle='#142437';c.fillRect(-18,-5,9,15)
      c.fillStyle=parent.PARTY.playerColor(p.id)||'#82ffed'
      if(lcPersonal.pack===1)c.fillRect(-17,-4,7,10)
      else for(const x of [-17,-13])c.fillRect(x,-4,3,13)
    }
  }
  function buggy(p,m,me,bounce){
    const airborne=p.y>.2
    const compression=airborne?0:bounce+Math.sin(p.x*1.6)*.45
    const wheel=(x,y,r)=>{
      // Rotate only the circular wheel inside its fender, at rolling speed.
      c.save()
      c.translate(x,y)
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip()
      c.rotate(p.x*7.5/r)
      sprite(24,-x,1-y,47,30.55)
      c.restore()
    }
    if(!reduced){
      fx.glow(21,-1,7,'#ffb438')
      if(me)for(let i=0;i<3;i++){
        const u=(time+6*i)%18/18
        fx.line(-21-21*u,-8-3*u,-25-21*u,-8-4*u,2*(1-u),'#ffbc5b')
      }
    }
    if(!reduced&&airborne)c.rotate(-Math.max(0,p.vy)*.003)
    if(!reduced&&!airborne){c.translate(0,compression);c.scale(1,1-compression/18)}
    pose(p.avatar%12,me,1,-11,24,21)
    sprite(24,0,1,47,30.55)
    if(!reduced){wheel(-12.2,7.3,8.05);wheel(12.4,8.5,6.65)}
  }
  function spring(p,m,me,bounce){
    const charge=Math.min(1,p.charge/36)
    const release=ease(1-(time-m.launch)/20)
    const gap=8-6*charge+6*release-bounce
    const top=9-gap
    // Draw the two rigid ends separately. Only the exposed coils change pitch.
    const [u,v,w,h]=frames[25]
    for(const x of [-9,6]){
      fx.line(x,top,x,11,6,'#442027')
      for(let j=0;j<4;j++){
        const y=top+j*(11-top)/4
        fx.line(x-2.7,y+1,x+2.7,y-.5,1.9,'#f29322')
        fx.line(x-1.6,y+.6,x+1,y,.8,'#fff37c')
      }
      if(charge>.1&&!reduced)fx.glow(x,top,9*charge,'#ffd12c')
    }
    pose(p.avatar%12,me,0,top-16,24,21)
    c.drawImage(atlas,u,v,w,65,-17.5,top-18,35,19)
    c.drawImage(atlas,u,v+81,w,h-81,-17.5,8,35,8.75)
  }
  function manta(p,m,me){
    const phase=reduced?0:(time-m.wing)%36
    const flap=phase<5?2:phase<10?0:phase<19?1:phase<26?0:2
    const lift=reduced?0:Math.sin(phase*Math.PI/18)*1.3
    if(!reduced){
      for(let i=0;i<5;i++){
        const u=(time+i*4)%20/20
        fx.arc(-22-23*u,3+lift+Math.sin(i*12)*4-u*6,.5+u,.6,'#aefffa')
      }
      fx.glow(18,3,7,'#63ffef')
    }
    pose(p.avatar%12,me,0,-8+lift,24,21)
    const id=26+4*(p.glide?0:flap)
    sprite(id,0,2+lift,51)
  }
  function board(p,m,me){
    const flip=reduced?+p.invert:m.flip
    const angle=Math.PI*flip
    if(!reduced&&flip>0&&flip<1){
      fx.arc(0,0,23,1.4,'#ff97fe',angle-2,angle)
      fx.arc(0,0,23,1.4,'#76fcff',angle+Math.PI-2,angle+Math.PI)
    }
    c.rotate(angle)
    if(flip>.5)c.scale(-1,1)
    if(!reduced)c.translate(0,-1+Math.sin(time*.23))
    if(!reduced)for(const x of [-14,12]){
      fx.glow(x,13,7,p.invert?'#ed5ffc':'#4afffa')
      fx.line(x,12,x-4,17+2*Math.sin(time*.63),1.25,'#ffc6ff')
    }
    fx.line(-15,12,15,12,2,p.invert?'#ff88fa':'#6fffea')
    pose(p.avatar%12,me,0,-8,25,22)
    sprite(27+(reduced?0:4*Math.floor(time/5%3)),0,5,48)
  }
  return function actor(p,m,x,y,me,{localThrust=p.down,follow=false,stale=false,finish}={}){
    if(!atlas.naturalWidth)return
    const land=time-m.contact
    const bounce=reduced?0:m.depth*Math.sin(.53*land)*Math.exp(-land*.14)*3
    const age=time-p.hit
    c.save()
    c.translate(x,y)
    const style=me&&globalThis.lcPersonal
    if(style?.avatar)p={...p,avatar:style.avatar-1}
    fx.shield(p);fx.rush(p,me)
    if(time>=0&&p.ghost>time){
      fx.glow(0,0,24,'#ae86ff')
      c.globalAlpha*=me ? .76 : .45
    }
    if(!reduced){
      const knock=age>=0&&age<25?-Math.sin(Math.PI*age/25)*.68:0
      c.rotate(m.tilt+knock)
      if(time-m.enter<14)c.translate(0,-Math.sin(Math.PI*(time-m.enter)/14)*3)
    }
    c.imageSmoothingEnabled=true
    switch(p.ride){
      case 1:buggy(p,m,me,bounce);break
      case 2:spring(p,m,me,bounce);break
      case 3:manta(p,m,me);break
      case 4:board(p,m,me);break
      case 5:case 6:case 7:
        chassis(c,fx,p.ride,time,reduced,p,(x,y)=>pose(p.avatar%12,me,x,y,24,21),me)
        break
      default:
        if(!reduced&&p.roof&&time-p.contactAt<10)c.scale(1.05,.89+.011*(time-p.contactAt))
        courier(p,m,me,bounce,localThrust,stale)
        // The small core confirms input, even during the separate recoil pose.
        // It has no attack animation and a server acknowledgement cannot replay it.
        if(me&&!follow&&!finish&&!stale&&localThrust&&time>0&&p.tube<=time){
          // The recoil sheet puts the bell further inboard than the flying pose.
          const recoil=poses.naturalWidth&&p.y>0&&age<24&&!style?.pack
          fx.core(recoil?-9:-13,recoil?12:10.5,p.y)
        }
    }
    c.restore()
  }
}
