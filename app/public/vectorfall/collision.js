import {mix,clamp,smooth} from './rules.js'
import {tile} from './art.js'
import {families} from './fleet.js'
import {loads} from './foundry.js'
import {wreckEffects} from './wreck.js'
import {nacelleOffset} from './inertia.js'
import {Vector3} from '../triggerfriends/three.module.min.js'
const patch=new Vector3()

const {sin,cos,PI}=Math,ice=0x77edff,sun=0xffb12c,white=0xfaffff
const ease=u=>smooth(clamp(u,0,1))
const cast={cargo:'Cargo',drone:'Drone',convoy:'Trailer',collapse:'Slab',girder:'Girder',
  block:'Block',slide:'Slide',jump:'Jump',shutter:'Shutter',pipe:'Pipe',gate:'Shutter',press:'Door',switch:'Door',iris:'Iris'}
const cargoPieces=loads.map(id=>id+'#lo')
const fragments={}
for(const id of [...families,...Object.values(cast)])fragments[id]=[0,1,2,3].map(i=>id+'#'+i)
// Density, drag, restitution, friction and incandescent colour. All
// trajectories are sampled directly so a camera cut needs no replay.
const surfaces={
  steel:[1,.34,.33,.79,0xff9632],alloy:[.61,.71,.46,.66,0xffdf9f],
  carbon:[.42,.97,.18,.89,0xb7bdca],glass:[.22,1.3,.52,.57,0xb0f6ff],
  concrete:[1.24,.39,.2,.96,0xd7be96],circuit:[.36,1.08,.38,.8,0x68cfff],
  hydraulic:[.81,.57,.32,.82,0xdff4ff],plasma:[.1,2,0,1,0x9775ff]
}

export function altitude(h,vy,g,t,bounce){
  const hit=(vy+Math.sqrt(vy*vy+2*g*h))/g
  if(t<=hit)return h+t*(vy-.5*g*t)
  const v=(g*hit-vy)*bounce,u=t-hit
  return Math.max(0,u*(v-.5*g*u))
}

function scatter(f,z,x,y,part,fx,lite){
  const {c,age:a,power}=f
  const [mass,drag,bounce,friction,tint]=surfaces[c.material]
  const count=lite?8:17
  const t=a/60
  for(let i=0;i<count;i++){
    const seed=mix(c.seed,i),s=i%2?1:-1
    const weight=mass*(.61+(seed&15)*.065)
    const v=(2.6+(seed>>4&15)*.49)*(.64+power*.68)/Math.sqrt(weight+.22)
    const path=(1-Math.exp(-drag*t))/drag
    const h=altitude(y,v*(.32+(seed%7)*.15)-i%4,24,t,bounce)
    const slide=h<.04?1-friction*t*.72:1
    // Lighter chips lose forward speed faster. Friction after landing
    // increases their lag rather than pulling them back to the impact.
    const lag=f.travel*(.047+.117/(weight+.3))*path+Math.max(0,1-slide)*2
    const dx=s*(.24+v*path*slide),d=z+(1-(seed>>8&7)*.81)*path-(f.speed?lag:0)
    const alpha=clamp(1.5-t*1.98,0,1)
    if(i<(lite?3:7)&&c.material!=='plasma'){
      const size=(.08+.014*(seed%13))*alpha
      const spin=path*(8+i)/weight
      part(d,x+dx,h+.12,size*1.62,size*.44,size*2.7,i%3?0xa9aeb6:0x45495a,
        i%2?tile.grate:tile.metal,spin*s,false,spin,null,h>.03?spin*.57:0)
    }else fx.sprite(3,d,x+dx,h+.1,.22+weight*.28,.14+weight*.18,path*v*s,alpha)
    if(h<.08&&slide>.55&&a<31)fx.spark(d-.18,x+dx,.09,.08,1.33,s*1.21,tint,.92*alpha)
  }
}

function breakup(f,z,x,y,part,fx,lite,lag){
  const {c,age:a}=f,type=c.type,s=c.side
  const u=Math.min(1,a/35),spin=1-Math.exp(-a*.066)
  const traffic=type==='traffic',cargo=type==='cargo',drone=type==='drone',convoy=type==='convoy'
  const asset=traffic?families[c.family]:c.k===14?'Shutter':cast[type]
  const alpha=(1-ease((a-24)/11))*(1-ease((lag-3)/3.6))
  const x0=x+clamp((c.lane-c.x)*4,-2.62,2.62)
  if(type==='rotor'){
    for(let i=-1;i<=1;i+=2){
      const theta=i*spin*(i===s?2.36:.52)
      const dx=i*(1.6+u*4.4)
      part(z+u*3,x+dx,Math.max(.24,y+sin(theta)*i*1.31+u*(4-7*u)),3.31*alpha,.57,.83,white,tile.stripe,theta,false,theta*.5)
      part(z+u*3,x+dx,y+u*2,.7,.7,.7,white,0,theta,false,0,'Counter')
    }
    part(z,x,y+u,alpha,alpha,alpha,white,0,spin*2,false,spin,'Bearing')
  }else if(asset){
    // Separate actual panels from the obstacle mesh. Roll the opposing
    // vehicle over the pilot. Heavy freight retains its forward impulse.
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,sign=i<2?1:-1
      const r=traffic?spin*.66:spin
      let dx=side*r*(.61+u*(traffic?2.2:3.6))
      let h=y+r*(i+1)*.52+u*(4.4-8.6*u),d=z+sign*u*2.6
      let roll=side*r*(1.1+i*.36),pitch=sign*r*(1.3+i*.29)
      if(traffic){
        dx+=s*spin*2.42;h+=spin*1.94;d-=u*4
        roll+=s*spin*1.87;pitch+=spin*3.47
      }else if(convoy){
        dx*=.83;d+=a*.24;pitch*=.38
      }else if(cargo){roll+=s*spin*1.42;d+=spin*2}
      else if(type==='collapse'){h=-6.1-3*u+sign*u;dx*=.24;d=z+sign*u*.33;roll=side*u*.66;pitch*=.26}
      else if(type==='press'||type==='gate'||type==='shutter'||type==='pipe'){
        dx*=1.33;h+=.46;pitch*=.46
      }
      if(!f.fatal){
        dx+=side*u*u*3.1
        d-=u*u*5
      }
      if(type==='switch'){
        // A swinging gate shears upwards. The rotary lock unwinds.
        if(c.high){h+=1.2*spin;roll+=side*spin*1.77}
        else {roll+=s*spin*2.71;dx+=sign*spin*1.27}
      }
      const shrink=alpha*(drone?.94:1)
      part(d,x0+dx,type==='collapse'?h:Math.max(.23,h),shrink,shrink,shrink,white,0,
        roll,false,(traffic?PI:0)+side*spin*.41,fragments[asset][i],pitch)
    }
  }
  for(let i=-1;i<=1;i+=2){
    if(traffic||drone){
      const at=z-u*4.9,xx=x0+i*(1.09+spin*2.94),yy=y+spin*2.08-u*u*2
      part(at,xx,yy,alpha,alpha,alpha,white,0,spin*i*5,false,u*11,drone?'Fan':'Counter',spin*3.7)
      fx.spread(at-.33,xx,yy,1.8,1.5,drone?ice:0xff6a20,alpha)
      if(a>6&&a<22)fx.sprite(1,at,xx,yy,2.64,2.53,i*u,1-(a-6)/16)
    }else if(convoy){
      const zz=z+a*.31+(i>0?7.72:3.86)
      part(zz,x0+s*spin*(i>0?1.86:.97)+s*5*u*u,1.81,alpha,alpha,alpha,white,0,i*u*.33,false,s*spin*.49,i>0?'Tractor#lo':'Bed#lo')
      if(i<0)part(zz-u*3,x0-s*spin*2.31,1.92+sin(u*PI)*2,alpha,alpha,alpha,white,0,u*3,false,spin*2,cargoPieces[c.sector])
    }else if(cargo||type==='iris'||type==='slide'){
      part(z+u,x0+i*(1.36+spin*2.06),y+u,1.34*alpha,1.89*alpha,.16,0xd5a778,tile.bulkhead,u*i*2,false,spin*i*2.4)
      if(cargo&&!lite)part(z+spin*2,x0+i*spin*1.62,y+u*1.31,.45*alpha,.45*alpha,.45*alpha,white,0,u*4,false,u*2,cargoPieces[c.sector])
    }else if(type==='girder'||type==='press'||type==='pipe'||type==='gate'){
      part(z+.7,x+i*(2+u),y+spin,alpha,alpha,alpha,white,0,i*spin*.8,false,.4*i,'Ram')
    }
    if(type==='pipe'||type==='press'||convoy||type==='shutter'){
      fx.beam(z,x+i*1.3,y+1.6,i*spin*2,.23,.68,.069,white,alpha*.73)
      fx.mist(z-.7,x+i*(1.3+spin),y+u,1.6+u*2,2+u*3,i*.42,0xbad6ff,.7*alpha)
    }
  }
}

function arc(f,z,x,y,lights){
  const a=f.age,seed=Math.floor(a*.52),v=1-ease(a/24)
  for(let s=-1;s<=1;s+=2){
    let prev=0
    for(let i=0;i<5;i++){
      const next=s*(i*.4+.39)+.32*sin(i*3+seed*4)
      lights.beam(z,x+prev,y+1.22-i*.42,next-prev,y+.8-i*.42,.084,.085,0xdceaff,v)
      prev=next
    }
    lights.spread(z,x+s*1.21,y,2.2,2.53,0x906aff,v*.67)
  }
}

export function collisionFX(f,z,x,lift,part,lights,lite,motion){
  const {age:a,c,power:k}=f
  const s=c.side,electric=c.material==='plasma',tone=surfaces[c.material][4]
  const y=c.low?.56:c.high?1.56:1+c.y
  const cx=x+(c.x-f.lane)*4
  const contact=cx+c.pan*1.19
  if(f.near){
    if(motion&&a<8)lights.spark(z-1-a*.36,x+s*1.88,lift,.067,2.46,s*.28,white,(1-a/8)*.48)
    return
  }
  if(a<35&&motion&&!electric){
    // Parts of the obstacle receive only a fraction of the ship's impulse.
    // The opposing craft departs aft. Freight keeps its original velocity.
    const lag=f.travel*(c.type==='traffic'?.61:c.type==='convoy'?.37:c.type==='drone'?.12:.29)
    if(lag<6.6)breakup(f,z+.98-lag,cx-f.drift*.56,y,part,lights,lite,lag)
  }
  if(f.split===f.pit){
    wreckEffects(f.pit,z,x+f.pit.x,lift,lights,lite,motion)
    if(a<17&&motion)lights.mist(z,x,0,5,3,0,0xb6a994,.53)
    if(a>15&&a<45){
      const v=(a-15)/30
      lights.spread(z,x+f.pit.x,-.14,3.8,4,c.sector===2?0xa385ff:sun,.84*sin(v*PI))
      if(motion)for(let i=0;i<(lite?8:17);i++){
        const w=(v+i*.22)%1
        lights.spark(z+(i%5-2),x+f.pit.x+sin(7*i)*1.6,-4+w*9,.081,1.67,sin(i)*.27,sun,1-v)
      }
    }
    return
  }
  const u=Math.min(1,a/29),fade=1-u
  const flash=(1-ease(a/13))*k,hot=c.guard?ice:tone
  if(flash>0){
    lights.flash(z+.77,contact,y,hot,(motion?4.7:1.55)*flash)
    lights.spread(z+.24,contact,y,6,3,hot,flash)
    lights.deck(z-2.6,cx,z+4.4,cx,6.1,5,hot,.76*flash)
  }
  if(!motion)return
  if(c.guard&&a<23){
    const t=a/23
    lights.shell(z-1.42,x,lift,c.pan,c.high?1:c.low?-1:0,t,.92,ice)
    lights.sprite(7,z,x,.13,2+t*9,2+t*9,0,(1-t)*.87)
    for(let i=0;i<(lite?8:18)&&t>.33;i++){
      const theta=i*2.4,r=1.5+(t-.33)*3.1
      lights.sprite(5,z-1+cos(theta),x+sin(theta)*r,lift+cos(theta)*r*.67,.62,.22,theta+t,(1-t)*1.26)
    }
  }
  if(electric||c.type==='drone'){
    if(a<23)arc(f,z-.54,x,lift,lights)
    if(c.type==='laser'&&a<16){
      // The severed line retracts towards both emitters.
      const p=a/16
      for(let i=-1;i<=1;i+=2){
        const at=cx+i*(1.3+4.4*p),w=4.5*(1-p)
        lights.beam(z,at,.59,i*w,.37,.09,.13,sun,1-p)
        lights.spread(z,at,.59,2.1,1.12,sun,1-p)
      }
    }
    if(c.type==='wave'&&a<22){
      const p=a/22
      lights.deck(z-1-3*p,x,z+1+3*p,x,12,12,0xff9632,1-p)
      for(let i=-1;i<=1;i+=2)lights.spread(z,x+i*p*5.5,.87,3.8,1.6,sun,1-p)
    }
    if(electric&&a<24){
      if(!c.guard)lights.shell(z-1.27,x,lift,c.pan,-.61,u,.8,0xb887ff)
      lights.sprite(7,z+1,cx,.27,2+u*14,2+u*13,0,fade*.9)
      lights.deck(z-2,cx,z+5,cx,11,8,0x9670ff,fade*.74)
    }
  }
  if(f.fatal&&a<53){
    const v=Math.max(0,a-5)/48,energy=(1-v)**2
    if(a>=5){
      const radius=1+9*(1-(1-v)**4)
      const core=z-f.trail*.54
      lights.flash(core,x,lift,electric?0xa171ff:0xff7822,4.7*energy)
      lights.sprite(electric?7:6,core,x,.16,radius,radius,0,energy)
      lights.spread(core-.67,x,lift,radius*1.44,radius,electric?0x936bff:0xff7c29,energy)
      for(let j=0;j<(lite?5:10);j++){
        const angle=j*2.4,r=radius*(.07+j%3*.081)
        const h=lift+v*(j%4+1),size=radius*(.22+.12*(j%3))
        lights.sprite(2,z+.5-f.trail*(.68+j%3*.15),x+cos(angle)*r,h+v,size,size*1.18,angle+v,.42*sin(PI*v))
        if(electric)lights.spark(core,x+cos(angle)*r,h,size,size,angle,0xbb91ff,energy)
        else lights.sprite(j%2,core+sin(angle)*r,x+cos(angle)*r,h,size,size*1.11,angle+v,energy)
      }
    }
  }
  if(f.speed&&a>22&&a<56){
    // Scrape at the nacelles' contact patches. The sparks stay behind
    // as the heavier housings slide along the track.
    for(let side=-1;side<=1;side+=2){
      const offset=nacelleOffset(patch,f,side)
      const glow=(1-ease((lift+offset.y-.35)/.27))*(1-ease((a-46)/10))
      if(glow<=0)continue
      const at=z-offset.z-1.08,xx=x+offset.x+side*.86
      lights.deck(at-2.3,xx,at,xx,.21,.53,sun,.72*glow)
      for(let j=0;j<(lite?3:6);j++){
        const u=(a/8+j*.31)%1
        lights.spark(at-u*2.7,xx+sin(j*3.6)*u,.08+.47*u*(1-u),.07,.94,-side*(1.12+.25*sin(j)),sun,(1-u)*glow)
      }
    }
  }
  if(a<34&&!electric)scatter(f,z,contact,y,part,lights,lite)
  if(u>=1)return
  const dust=c.material==='concrete'||c.type==='collapse'||c.material==='carbon'
  if(dust)for(let i=0;i<(lite?3:6);i++){
    const r=1+u*4.7
    lights.mist(z-.47-f.trail,contact+sin(i*4)*r*.61,y+u*(i%3),r,r,i,
      c.material==='carbon'?0x586579:0xd9c8ac,.56*fade)
  }
  const count=Math.floor((lite?56:127)*k)
  for(let i=0;i<count;i++){
    const seed=mix(c.seed+17,i),v=(a-(seed%6))/(14+(seed%14))
    if(v<=0||v>=1)continue
    const dir=(seed&1?1:-1)+c.pan*.39
    const dx=dir*v*(1.3+(seed%10)*.46),dy=v*(seed%9-2)-v*v*4.8
    const zz=z+.68-v*(seed%7)-f.trail*.46
    const h=Math.max(.08,y+dy)
    const glass=c.high&&i%4===0
    lights.spark(zz,contact+dx,h,glass?.16:.061,.35+seed%9*.096,
      -Math.atan2(dx,dy+.13),glass?surfaces.glass[4]:i%4?tone:white,1-v)
  }
}
