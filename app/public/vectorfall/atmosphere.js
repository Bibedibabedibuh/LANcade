import {mix,clamp} from './rules.js'
import {bridgeAt,inside} from './scenery.js'

const lamps=[0x88deff,0xff963e,0xab9aff],steam=[0x9fe5ff,0xff771c,0xfe394e]
const {sin,PI}=Math

// Filter the light change over the 16 metres around each tunnel mouth.
// No history, so a replay or a switch to another pilot yields the same value.
export function shelter(d){
  const z=Math.floor(d/8)*8+4,f=(d-z+4)/8
  const here=Number(inside(z))
  return .5*(here+Number(inside(z-8))*(1-f)+Number(inside(z+8))*f)
}

// Bounded track-space emitters. All phases, including sparks after a
// spectator cut, come from the simulation tick and the absolute cell.
export function atmosphere(fx,band,d,t,quality,mobile,motion,width){
  const low=quality===1,high=quality===2
  const reach=low?55:high?(mobile?88:120):74
  const count=low?1:high?(mobile?5:8):3
  const clock=motion?t:0
  for(let j=Math.max(0,Math.floor(d/8));j*8+4<d+reach;j++){
    const z=j*8+4,b=band(z),s=b.sector,edge=width?.(z)??b.n*2,dist=z-d
    if(b.fork||dist<=0)continue
    const fade=clamp(Math.min(dist/8,(reach-dist)/21),0,1)
    const tunnel=inside(z),bridge=bridgeAt(j),seed=mix(761,j),side=seed%2?1:-1
    const hall=s===1&&!bridge&&!tunnel&&(j%28<8||j%28>19)
    const light=lamps[s]
    // Fixtures match their mount positions in route.js. Keep the centre
    // of the deck clear, even in a two-lane tunnel.
    const overhead=tunnel?j%2===0:bridge?j%6===0:j%6===1
    if(overhead){
      const h=tunnel?5.8:bridge?8.65:6.91
      const x=edge+(tunnel?.85:bridge?1.9:.98)
      for(let k=-1;k<=1;k+=2){
        if(low&&k!==side)continue
        fx.beam(z-.33,k*x,h,-k*1.72,.1,2.38,.83,light,.17*fade)
        fx.spread(z-.44,k*x,h,5.6,2.87,light,.64*fade)
        if(high)fx.spread(z-.47,k*x,h,8.2,.46,light,.49*fade)
      }
    }
    if(tunnel){
      if(high&&inside(z-8)&&!inside(z+8)){
        fx.beam(z+4,side*edge*.66,7.36,-side*1.2,.5,4.2,1.43,light,.13*fade)
        fx.mist(z+5,side*(edge-.6),2,8,4,0,light,.024*fade)
      }
      continue
    }
    if(hall&&j%4===0){
      fx.beam(z,side*(edge+1.2),15.28,-side*1.6,.24,5.1,2.8,0xffb05c,.21*fade)
      fx.spread(z-.44,side*(edge+1.2),15.28,10,5,0xff9621,.82*fade)
    }else if(!s&&!low&&!bridge&&j%8===3){
      // Sun breaking through the upper transit decks.
      fx.beam(z,edge+8,24,-10,.54,6.8,2.92,0xbbe8ff,.064*fade)
      if(high)fx.beam(z+.3,edge+4.4,22,-9.6,1,1.55,.72,0xe0f3ff,.044*fade)
    }
    if(j%3!==0||bridge)continue
    const x=side*(edge+1.8)
    if(!low||s){
      const drift=((clock+seed%260)%260)/260
      const power=fade*(motion?sin(drift*PI):.8)
      fx.mist(z,x,1.2+drift*1.75,9+drift*3,2.6+drift*2,.09*side,steam[s],(s?.041:.022)*power)
      if(high&&s)fx.mist(z+.5,x+side*2,4.2+sin(clock*.018+j),7,8,.35*side,steam[s],.029*fade)
    }
    if(!motion)continue
    for(let i=0;i<count;i++){
      const n=mix(seed,i),a=((clock+n%120)%120)/120
      const amp=fade*sin(a*PI),u=(n>>>8)%100/100,at=z+u*6-3
      if(s===0){
        // Fine rain and suspended dust stay in the peripheral light.
        const rain=i%3===0
        fx.mist(at,x+side*(u*5-2),rain?10-a*9:1.55+u*6+sin(a*PI),
          rain?.057:.145,rain?1.08:.14,-.18,0xb5eaff,(rain?.11:.43)*amp)
      }else if(s===1){
        // Gravity arcs from a weld, with a bright tip at the release point.
        const dx=side*(u*3.5-1.6),vy=1+u*4
        fx.sprite(4,at,x+dx*a,5.72+vy*a-9.8*a*a,.52+u*.88,.28,
          Math.atan2(vy-19.6*a,dx),amp*.96)
      }else{
        fx.mist(at,x+sin(7*a+j)*1.3,1+a*8,.14+u*.2,.21,.6,0xff5132,.9*amp)
      }
    }
    if(high&&s===1)fx.spread(z,x,5.72,2.7,1.5,0xffb776,fade*(.27+.11*sin(clock*.32)))
    if(s===2&&!low){
      // Small, intermittent arcs above the containment housing.
      const pulse=Math.max(0,sin(clock*.085+j*1.3)-.74)*3.2*fade
      if(pulse>0)for(let k=0;k<4;k++){
        fx.sprite(5,z,x+side*k*.53,5.3+k*.64,.98,.46,k%2?.54:1.19,pulse)
      }
    }
  }
}
