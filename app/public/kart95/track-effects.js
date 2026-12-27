import {rainRing} from './ultra-air.js'
import {wetPatch} from './materials.js'
import {screenPoint} from './scene3d.js'

const clamp=t=>Math.max(0,Math.min(1,t))
function dot(c,x,y,width,height,color){
  c.fillStyle=color
  c.fillRect(Math.round(x*12)/12,Math.round(y*12)/12,width/12,height/12)
}

// Projected at the base of a falling block, using its shared landing clock.
export function stoneImpact(c,age,reduced){
  if(!(age>=0&&age<14))return
  const t=age/14
  c.save()
  const alpha=c.globalAlpha
  c.globalAlpha=alpha*(1-t)**2
  dot(c,-2.25,-.11,54,3,'#fff6b8')
  if(!reduced)for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=side*(1.25+.13*i+t*(1.1+.36*i)),h=(i*3%5)*.19+.23
      const y=-4*t*(1-t)*h
      c.globalAlpha=alpha*(1-t*t)*.95
      dot(c,x-.29,y,7,4,'#a69b90')
      dot(c,x-.22,y-.16,5,3,'#fff1d2')
      dot(c,x*1.1,y*1.45-.18,2,2,i%2?'#ffcd76':'#837468')
    }
  }
  c.restore()
}

// The two wheels emit a short, deterministic burst on the green light.
export function launchBurst(c,level,t){
  if(level<2||t<0||t>=39)return
  const perfect=level===3
  c.save()
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const a=(t-2*i)/29
      if(a<0||a>=1)continue
      const x=side*(1.02+a*(.85+i*.21)),y=.12-a*a*(1.1+i%3*.45)
      const r=2+Math.floor(a*7)
      c.globalAlpha=(1-a)*.64
      dot(c,x-r/12,y-r/24,2*r,r,'#c6c1bd')
      dot(c,x-r/16,y-r/12,r+1,r,'#fff9e6')
    }
    for(let i=0;i<(perfect?18:11);i++){
      const a=(t-(i*7%13))/(12+i%7)
      if(a<0||a>=1)continue
      c.globalAlpha=1-a*a
      const x=side*(.91+a*(1.2+(i*17%11)*.19))
      const y=.1+a*.78-4*a*(1-a)*(.3+(i*7%11)*.12)
      dot(c,x-.1,y,4,2,perfect?'#ff7711':'#ffb020')
      dot(c,x+(side>0?.09:-.11),y,2,1,i%3?'#fffbd1':'#fff34d')
    }
  }
  c.restore()
}

// $5c / $5e are resistive surfaces, $22 can skip, submerge or eject.
export function waterContact(c,p,t,tile){
  if(p.rocket||p.air||p.rampZ||p.crush)return
  const lift=p.fall?.water&&p.fall.duration?p.fall.duration+1-p.rescue-p.fall.wait+27:null
  const exit=p.waterExit?(255-p.waterV)/26:lift
  const age=p.water>0?p.water:exit
  if(p.rescue&&lift==null)return
  if(age!=null){
    if(age<0||age>=18){
      if(exit!=null&&age>=0)return
      for(let i=0;i<7;i++){
        const a=((Math.floor(t)+i*7)%27)/27
        const x=(i%2?1:-1)*(.5+.18*(i%4))+.12*Math.sin(i+a*6)
        dot(c,x,-a*1.6,2,2,'#83ecff')
        dot(c,x,-a*1.6,1,1,'#fff')
      }
    }else{
      const a=age/18,r=.6+a*2.35
      for(let i=0;i<32;i++){
        const angle=i*Math.PI/16
        const x=Math.cos(angle)*r,y=Math.sin(angle)*r*.23
        dot(c,x,y,4,1,'#edffff')
        const z=4*a*(1-a)*(1.2+i%5*.43)
        dot(c,x*1.12,y-z,2,3,i%2?'#eaffff':'#83dfff')
        dot(c,x*1.12,y-z-.3,1,1,'#fff')
      }
    }
    return
  }
  if(!(p.v>0)||p.skipV!=null&&p.hopZ>90||p.waterZ>90)return
  if(![34,92,94].includes(tile)&&!p.puddle&&p.water!==-1)return
  const power=.35+.65*clamp(p.v/22)
  for(const side of [-1,1])for(let i=0;i<14;i++){
    const a=((t+16+i*7+side)%16)/16
    const x=side*(1+a*power*(1.1+i%3*.44))
    const y=a*.62-Math.sin(a*Math.PI)*power*(.35+i%5*.27)
    dot(c,x,y,2,2,i%2?'#fff':'#9deaff')
    dot(c,x,a*.55,3,1,'#e1ffffce')
  }
}

// Anchor precipitation to a world grid. Recompute just the cells near
// the camera, so turns, mirrors and replay frames never drag decals.
export function weatherFootprints(c,road,cam,weather){
  const snow=weather.kind==='snow'
  if(!(snow||weather.kind==='rain')||!weather.intensity)return
  const stride=snow?3:4,period=snow?118:51
  const cx=Math.floor((cam.x+cam.cos*19)/stride),cy=Math.floor((cam.y+cam.sin*19)/stride)
  c.save()
  for(let i=cx-9;i<=cx+9;i++)for(let j=cy-9;j<=cy+9;j++){
    const seed=(Math.imul(i,73856093)^Math.imul(j,19349663))>>>0
    const time=cam.tick+seed%period,cycle=Math.floor(time/period)
    const age=(time-cycle*period)/(snow?94:14)
    if(age>=1)continue
    let h=Math.imul(seed^Math.imul(cycle,2654435761),2246822519)
    h^=h>>>16
    const x=stride*(i+(h&1023)/1024),y=stride*(j+((h>>>10)&1023)/1024)
    const pt=screenPoint(cam,x,y)
    if(!pt||pt.z>45||pt.u<0||pt.u>=cam.w||pt.v>=cam.h+3||pt.scale<1)continue
    const tile=road.surface(x,y)
    if(tile>=128||tile>=32&&tile<64&&!(tile===34&&!snow)||snow&&tile===92)continue
    const u=Math.round(pt.u),v=Math.round(pt.v)
    c.globalAlpha=weather.intensity*clamp((45-pt.z)/20)*(snow?clamp((1-age)*2):1-age*.85)
    if(snow){
      const size=Math.max(1,Math.round(pt.scale*.24*(1-.65*age)))
      c.fillStyle='#effaff'
      c.fillRect(u,v,size,Math.max(1,size>>1))
    }else{
      const r=Math.max(1,Math.round((.07+.45*age)*pt.scale))
      if(cam.ultra&&(tile===34||tile===92||wetPatch(x,y,cam.light)>.12))rainRing(c,u,v,r*1.6,c.globalAlpha)
      const rise=Math.round(.28*pt.scale*Math.sin(age*Math.PI))
      c.fillStyle='#c1eaff'
      c.fillRect(u-r,v,2,1);c.fillRect(u+r,v,2,1)
      c.fillRect(u-r+1,v-rise,1,1);c.fillRect(u+r-1,v-rise,1,1)
      c.fillRect(u-1,v+(r>>2),3,1)
    }
  }
  c.restore()
}
