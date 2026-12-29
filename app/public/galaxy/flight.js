// Moving fittings are drawn over cached, lit bank poses. Never put a clock,
// throttle or cooldown in the sprite atlas key.
import {rect,glow} from './art.js'
import {rollX,jets,canopy,outlets,lateralJets,headingVector} from './hulls.js'
import {throttle} from './rules.js'
const round=Math.round
const sides=[-1,1]
export function exhaust(c,x,y,bank,ship,time){
  const thrust=(throttle(y)-.8)*2.5
  for(const d of sides){
    const a=x+rollX(d*jets[ship],5,bank)
    const length=round(10+thrust*13+1.35*Math.sin(time*33+d)+bank*d*.56)
    glow(c,a,y+17,8+thrust*6,'#448affc0')
    const nozzle=ship===2?3:ship===1?1.5:2
    for(let i=0;i<length;i++){
      const t=i/length,radius=round(nozzle*(1-.83*t))
      const u=a-bank*t*t*1.35
      rect(c,u-radius,y+14+i,radius*2+1,1,t<.18?'#beeeff':t<.44?'#5cbcffef':t<.74?'#378af7af':'#518ffa4c')
      if(t<.65)rect(c,u,y+14+i,1,1,t<.34?'#ffffff':'#a5eaffc9')
    }
    if(thrust>.62){
      const phase=(time*6+d*.23)%1
      rect(c,a-bank*(1.4+phase),y+14+length+phase*6,1,2,'#acddff99')
    }
  }
}
export function controls(c,x,y,bank,ship,time,slow){
  const throttleLevel=slow?0:(throttle(y)-.8)*2.5
  for(const d of sides){
    // Split air brakes open on the slower wing. The actuator and its
    // shadow slide over the fixed panel, inside the existing silhouette.
    const lift=round(Math.max(0,2.1*(1-throttleLevel)-d*bank*.39))
    const u=x+rollX(d*[12,6,15][ship],4,bank),v=y+[10,12,8][ship]
    const w=ship===1?1:2
    if(lift){
      rect(c,u-w,v-lift,2*w+1,lift+1,'#0c1828')
      rect(c,u-w,v-lift,2*w+1,1,d*bank<0?'#c9dded':'#8291a3')
      rect(c,u,v-lift+1,1,lift,'#727883')
    }
    const a=x+rollX(d*jets[ship],6,bank)
    const hot=throttleLevel+.12*Math.sin(time*26+d)
    rect(c,a-w,y+13,2*w+1,1,slow?'#364260':hot>.63?'#e1fcff':'#83cfff')
    if(hot>.26)rect(c,a-1,y+9,3,1,hot>.68?'#73bafa':'#32567f')
    if((time*1.25+2)%1<.12){
      const tip=rollX(d*[16,14,18][ship],4,bank)
      rect(c,x+tip,y+[8,-7,0][ship],1,2,d>0?'#92ffd2':'#ff6752')
    }
  }
  const sweep=(time*.51+bank*.036+2)%1
  if(sweep<.2){
    const a=x+rollX(0,9,bank),v=y+canopy[ship]-3+round(sweep*23)
    rect(c,a,v,2,1,'#a5eaff')
    rect(c,a+1,v-1,1,1,'#f3ffff')
  }
}
export function wake(c,e,time){
  const [id,type,x,y]=e,bank=e[9]??0
  if(lateralJets[type]){
    const [dx,dy]=headingVector(bank),[offset,tail,r]=lateralJets[type]
    for(const d of sides){
      const length=round(7+r+1.6*Math.sin(time*32+d+id))
      for(let k=1;k<=length;k++){
        const w=round(r*(1-k/length)),u=x+dx*(tail-k)+d*dy*offset,v=y+dy*(tail-k)-d*dx*offset
        rect(c,u,v-w,2,2*w+1,k<3?'#fff5b0':k<6?'#ff8b38b9':'#e5e5e941')
      }
    }
    return
  }
  const exit=outlets[type]
  if(!exit)return
  const [offset,tail,r]=exit,dir=Math.sign(tail)
  for(const d of sides){
    const u=x+rollX(d*offset,5,bank),v=y+tail
    const length=round(5+r+Math.sin(time*32+id+d)*1.5+.32*d*bank)
    for(let k=1;k<=length;k++){
      const t=k/length,w=round(r*(1-t*.86))
      rect(c,u-w-bank*t*t,v+dir*k,w*2+1,1,t<.27?'#ffcd81':t<.55?'#ff925381':'#e5d7c340')
    }
    rect(c,u,v+dir,1,dir*2,'#fff9d5')
  }
}
export function fittings(c,e,pose,time){
  const [id,type,x,y]=e,bank=e[9]??0,ready=e[10]??8
  const aim=8-ready
  const at=(u,z)=>x+rollX(u,z,bank)
  if(type==='carrier'){
    // Two sliding doors per launch rail. Reveal the lit catapult track.
    for(const d of sides){
      const u=at(d*16,5),gap=round(aim*.4)
      for(const side of sides){
        const w=3-gap
        if(!w)continue
        const a=u+(side<0?-3:gap+1)
        rect(c,a,y-8,w,20,'#526172')
        rect(c,a,y-8,1,20,'#94a4b0')
        for(let i=-6;i<12;i+=5)rect(c,a,y+i,w,1,'#202633')
      }
      for(let k=0;k<3;k++)rect(c,u-gap,y-7+(time*23+k*6)%18,2*gap+1,1,aim?'#ffe7a0':'#ed9031')
    }
  }else if(type==='layer'){
    const u=at(0,9),v=y+5
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+time*2.7
      rect(c,u+6*Math.cos(a)-1,v+6*Math.sin(a)-1,2,2,aim?'#ffcc6c':'#b7b6ac')
    }
    rect(c,u-1,v-1,3,3,aim?'#fff5b4':'#e65025')
  }else if(type==='sniper'&&e[11]!==undefined){
    const n=1+Math.floor(aim/2)
    for(let i=0;i<n;i++)for(const d of sides){
      rect(c,at(d*2,7),y+2+i*3,1,2,ready>3?'#ff752e':'#ffe785')
    }
    rect(c,x,y+1,1,15,ready?'#ff7b32':'#fffad4')
    return
  }else if(type==='spinner'){
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2-pose*Math.PI/32-.7
      rect(c,x+14*Math.cos(a)-1,y+14*Math.sin(a)-1,2,2,aim?'#ffbd50':'#7fedff')
    }
  }else if(type==='wing'&&(time*1.6+id*.18)%1<.14){
    for(const d of sides)rect(c,at(d*12,4),y-6,1,2,d===1?'#91ffd2':'#ff7749')
  }
  if(!aim)return
  const muzzle=(u,v)=>{
    glow(c,u,v,3+aim,'#ffaa39de')
    if(ready<3)rect(c,u-1,v,3,2,'#ffffb3')
  }
  if(lateralJets[type]){
    const [dx,dy]=headingVector(pose)
    if(type==='corsair')muzzle(x-3*dx,y-3*dy)
    else muzzle(x+dx*9,y+dy*9)
  }else if(type==='heavy'||type==='raider'||type==='carrier'||type==='turret'){
    for(const d of sides){
      if(type==='turret'){
        const a=pose*Math.PI/16
        muzzle(x+Math.sin(a)*15+d*3*Math.cos(a),y+Math.cos(a)*15-d*3*Math.sin(a))
      }else if(type==='heavy'){
        const u=at(d*19,4),v=y+11+round(aim*.4)
        rect(c,u-1,y+8,3,v-y-7,'#222630')
        rect(c,u,y+8,1,v-y-7,'#b4bfc5')
        muzzle(u,v)
      }else if(type==='raider')muzzle(at(d*6,4),y-10)
      else muzzle(at(d*16,5),y+14)
    }
  }else if(type==='spinner')muzzle(x,y)
  else if(outlets[type])muzzle(x,y+e[5]*.65)
}
