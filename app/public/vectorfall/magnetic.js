import {clamp,JUMP,jumpDuration,height} from './rules.js'

const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
// An input prediction can show the first airborne tick before step has
// assigned the duration. Ask the same (read-only) course query as step.
export function span(p,t,block){
  return p.air===1?jumpDuration(p,t,block):p.jumpTicks||JUMP
}
export function glide(p,t,block){
  if(!p.air||p.exit!=null)return 0
  const n=span(p,t,block)
  return Math.sin(Math.PI*p.air/n)**2*(n>JUMP?1:.35)
}
// Average over the final approach because the simulation's easing makes
// the instantaneous vertical speed exactly zero at contact.
export function impact(n,hard){
  const step=hard?Math.ceil(3*n/JUMP):1
  const rate=height({air:n-Math.min(n/2,8*step),jumpTicks:n})/8
  return clamp(.68+rate*1.65+(hard?.22:0),.8,1.48)
}

export function suspension(){
  let lastT=0,altitude=0,angle=0,touch=-Infinity,previous=0,duration=JUMP,force=1,compressed=false
  const fx={}
  return (p,t,block,cut,motion)=>{
    if(cut||p.exit!=null){
      previous=0;touch=-Infinity;compressed=false;altitude=angle=0
    }
    const a=p.exit==null?p.air:0
    if(a){
      duration=span(p,t,block)
      touch=-Infinity
      compressed=!!p.low
    }else if(previous){
      touch=t
      force=impact(duration,compressed||p.low)
    }
    previous=a
    const age=t-touch
    const dt=clamp(t-lastT,0,6)
    lastT=t
    if(!a&&(age<0||age>=21)){altitude=angle=0;return null}
    const u=a/duration,long=duration>JUMP
    const k=long?1:.35
    const pulse=a?ramp((16-a)/15):ramp(1-age/16)
    const apex=Math.sin(Math.PI*u)**2
    const flight=a?ramp(a/13)*ramp((duration-a)/14):0
    const charge=a?ramp(1-(duration-a)/(p.low?9*Math.ceil(3*duration/JUMP):9)):0
    const power=k*(a?1:force)
    const spring=!a&&motion?-Math.sin(age*Math.PI/8)*Math.exp(-age/7)*ramp((21-age)/5)*power:0
    fx.age=a?a:age
    fx.air=a
    fx.apex=k*apex
    fx.launch=a?k*pulse:0
    fx.pre=charge*k
    fx.pulse=pulse*power*(motion?1:.38)
    fx.radius=motion?.45+fx.age*.264:1.55
    fx.shadow=a?k*ramp((u-.48)*4)*ramp((1-u)*30):0
    fx.settle=.34*spring
    fx.camera=.105*spring
    // Ease out even if the player advances several flight ticks at once.
    const blend=cut||!motion?1:1-Math.exp(-dt*.44)
    altitude+=((motion?k*apex*2.52:0)-altitude)*blend
    angle+=((motion?5*k*flight:0)-angle)*blend
    fx.back=angle*.168
    fx.rise=altitude
    fx.fov=angle
    return fx
  }
}

const ion=0x67eaff,white=0xeaffff
// Reuse the exhaust/bloom stream. The horizontal ribbons taper towards
// the camera. All scattering stays beneath or behind the silhouette.
export function ionWake(f,lights,z,x,y,t,turn,small,motion){
  const {launch,air,age,pre,pulse,apex}=f
  const field=pulse+pre*.62+apex*(motion?.32+.08*Math.sin(t*.47):.22)
  if(field>.01)lights.spread(z-.66,x,y-.34,4.7,1.27,ion,Math.min(.91,field))
  for(let s=-1;s<=1;s+=2){
    const wing=x+s*1.58
    if(motion&&air&&apex>.03){
      const tail=wing-turn*.95+s*.23
      lights.deck(z-4.9,tail,z-.86,wing,.015,.154,ion,.84*apex,.62,y+.17,y-.04)
      lights.deck(z-4.4,tail,z-.86,wing,.05,.44,ion,.29*apex,.8,y+.17,y-.04)
      const u=(t/19+(s+1)*.25)%1
      lights.spark(z-1-u*3,wing+s*(.32+u*.36),y+.08,.055,1.15,s*.31,white,apex*.59*Math.sin(u*Math.PI))
    }
    if(field>.025){
      lights.spread(z-1.42,x+s*.84,y-.22,1.32,.56,white,Math.min(.89,field))
      if(!air||pre)lights.beam(z-.87,x+s*.93,y-.2,s*.54,.07,.45,.12,ion,Math.min(.85,field))
    }
    if(!motion||pulse<.025)continue
    const u=age/16
    if(air){
      for(let j=0;j<2;j++){
        const v=Math.max(0,u*1.4-j*.26)
        lights.spread(z-1.3+v*1.7,x+s*(.37+1.12*v),y-.26+.51*v,1.2,1.65,ion,launch*.9)
      }
    }else{
      lights.mist(z-1.2,wing+s*u*2,.19,1.8+u*3,.51+u*.64,0,0xaccfe4,pulse*.57)
      lights.spark(z-1.48,wing+s*u*2,.23,.22,1.7,s*1.49,white,pulse*.84)
    }
    for(let i=0;i<(small?4:8);i++){
      const v=(u+i*.382)%1
      lights.spark(z-1.3-v*3.1,wing+s*v*(1+i*.16),air?y*(1-v):.13+.48*Math.sin(v*3.14),
        .065,.31+v*.54,s*(air?.34:1.01),i%3?ion:white,Math.min(1,pulse*(1-v)*1.5))
    }
  }
}
