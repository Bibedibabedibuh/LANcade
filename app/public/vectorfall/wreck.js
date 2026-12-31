import {clamp,smooth,mix} from './rules.js'
const {cos,sin,PI}=Math
const tones=[0xff7127,0xff530e,0x9362ff]
const white=0xe6faff
const ramp=x=>smooth(clamp(x,0,1))

// Keep the lens over the track, separate from the pitching ship. The
// edge shot lags the falling vehicle, the impact shot moves off-axis.
export function dropCamera(cam,arm,aim,up,f,roll,dir,slope,x,motion){
  const u=ramp((f.u-.06)/.94)
  const edge=f.view==='edge',impact=f.view==='impact'
  const spread=motion&&impact?Math.min(3.9,f.width*.62):0
  const side=x+f.x
  const shift=spread*(side>0?-1:1)
  const back=f.view==='collapse'?7.38-u*5.45:7.38+u*(edge?Math.min(3.1,f.travel*.23):impact?-1:-.52)
  const high=edge?Math.min(6.6,3.8-.2*f.y):impact?5.25:6.42
  const jolt=motion&&f.age>0?.125*Math.sin(f.age*1.22)*Math.exp(-f.age*.13):0
  const top=side*sin(roll)
  arm.set((x+f.x*.33+shift*u)*cos(roll),2.61+top+(high-2.61)*u+jolt-slope*back,back).applyAxisAngle(up,dir)
  cam.position.lerp(arm,u)
  arm.set(side*cos(roll)-f.y*sin(roll),top+f.y*cos(roll)+.45+1.24*ramp(f.age/25),0).applyAxisAngle(up,dir)
  // Blend directions of equal length so a steep dive stays in frame.
  aim.sub(cam.position).setLength(arm.distanceTo(cam.position)).add(cam.position)
  aim.lerp(arm,ramp(f.u*1.35))
  cam.lookAt(aim)
}

export function wreckEffects(f,z,x,y,lights,small,motion){
  const k=f.sector,a=f.age,u=f.u,t=f.t
  const tone=tones[k],electric=k===2
  if(a<0){
    const glow=Math.min(1,f.power)
    lights.spread(z-1.6,x,y,2.4,1.12,0xffba57,glow*.84)
    if(!motion)return
    for(let i=0;i<(small?3:6);i++){
      const v=(t/15+i*.39)%1,s=i%2?1:-1
      lights.sprite(2,z-1.4-v*3,x+s*.53,y+v*(.8+u*1.6),.54+v,.7+v,i+v,.55*u*(1-v))
    }
    if(u>.22&&u<.95){
      const offset=sin(t*1.4)*.58
      lights.beam(z-.85,x-.87,y+.54,.92+offset,y+.13,.066,.048,0x87ceff,.96)
      lights.beam(z-.85,x+.05+offset,y+.13,.83-offset,y-.32,.048,.07,0xc0eaff,.88)
      lights.spread(z-.86,x,y+.17,2.84,.77,0x6daaff,.34+.21*cos(t*2))
    }
    if(f.scrape>=0&&f.scrape<8){
      const at=x+f.side*1.38
      lights.spread(z,at,y,2.4,2.2,0xffb03e,.87)
      for(let j=0;j<(small?5:12);j++){
        const v=(f.scrape*.14+j*.19)%1
        lights.spark(z-4.3*v,at-f.side*v,y+v*sin(j),.073,1.3,f.side*.52,0xffcc66,1-v)
      }
    }
    if(!electric)return
  }
  if(a>51)return
  // Branching discharges converge on the hot hull before the core vents.
  if(electric&&motion&&a>-12&&a<22){
    for(let side=-1;side<=1;side+=2){
      let dx=0
      for(let i=0;i<5;i++){
        const xx=(i+1)*side*.69+sin(i*4+Math.floor(t*.5))*.46
        lights.beam(z-.63,x+dx,y+.81-i*.42,xx-dx,y+.39-i*.42,.116,.107,0xd4acff,.94)
        dx=xx
      }
    }
    lights.spread(z-.46,x,y,6,3,tone,.62)
  }
  if(a<0)return
  const age=Math.max(0,a-8.4),life=1-age/43
  const burst=1-(1-Math.min(1,age/23))**3
  const front=1-ramp(a/7),blast=a<8.4?0:life*life
  const engine=a<4.8?0:1-ramp((a-4.8)/10)
  const flash=Math.min(1,front+.51*engine+blast)
  const center=y+.26+burst*.8
  lights.flash(z-.66,x,center,tone,(motion?5:1.6)*flash)
  lights.spread(z-.5,x,center,3.5+burst*11,2.5+burst*9,tone,flash)
  lights.spread(z-.73,x,center,6+burst*6,.83,white,.78*flash)
  if(!motion)return
  if(k===1&&a>=5){
    const v=Math.min(1,(a-5)/37)
    for(let i=0;i<(small?3:6);i++){
      const dx=(i%2?1:-1)*(.46+i*.3)
      lights.beam(z-.31-i*.15,x+dx*burst,y+.35+(7.6-i*.56)*sin(PI*v),-dx*.73*burst,y,
        .21,.08,i%2?0xff7014:0xffe491,(1-v)*.94)
    }
  }
  for(let side=-1;side<=1;side+=2){
    if(engine)lights.sprite(1,z-1.24,x+side*.89,y+.35,2.62,2.12,a*side*.17,engine)
    if(k===1||f.surface==='pipe'){
      const v=Math.min(1,a/34)
      lights.mist(z-.4,x+side*v*2,y+v*3,2+v*3,v*6,side*.33,0xffc489,(1-v)*.87)
    }
    if(a>=26&&a<45){
      const v=(a-26)/19
      lights.sprite(1,z-1.24,x+side*(1.9+v),y+.48+v*1.65,1.3+v,1.8+v,side*v,(1-v)*.83)
    }
  }
  if(blast>0){
    lights.sprite(electric?7:6,z-1,x,y+.53,1+burst*10,1+burst*10,0,blast)
    for(let i=0;i<(small?4:9);i++){
      const angle=i*2.4,r=(.61+i%4*.61)*burst,size=(2.6+i%3)*(.34+burst)
      const dx=x+cos(angle)*r,d=z-.49+sin(angle)*r
      lights.sprite(2,d,dx,center+burst*(1.1+i%3),size,size,angle+burst,.65*sin(PI*age/43))
      if(electric)lights.spark(d,dx,center+burst*(i%3),size,size*1.17,angle,i%2?0xa666ff:white,blast)
      else lights.sprite(i%2,d,dx,center+burst*(i%4),size*.87,size,angle+burst,blast)
    }
  }
  // Fragment trajectories depend only on the incident clock, never FPS.
  const count=small?47:116
  for(let i=0;i<count;i++){
    const seed=mix(k+57,i),v=(a-(i%4?8.4:0))/(19+seed%32)
    if(v<0||v>=1)continue
    const s=i%2?1:-1,dx=s*(1+seed%9*.46)*v
    const dy=(k===1?10:5.3)*v+(seed%7)*v-12*v*v
    const d=z-.46-v*(seed%5),tone=electric?0xa376ff:k===1?0xff901b:0xffcd6a
    if(!k&&i%6===0)lights.sprite(3,d,x+dx,y+dy,.38,.56,v*6,1-v)
    else lights.spark(d,x+dx,y+dy,.06+(k===1?.074:.036),.29+(seed%5)*.13,-Math.atan2(dx,dy+.1),
      i%4?tone:white,1-v)
  }
}
