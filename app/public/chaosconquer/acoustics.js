import {clamp,neutral,targetPoint} from './rules.js'
import {randomStream} from './districts.js'

// Ground coordinates projected onto the tilted camera's screen axes.
export function spatialLevel(cam,p){
 const {x,y,width,height,cs,sn}=cam
 const dx=p.x-x,dy=p.y-y
 const u=(dx*cs+dy*sn)/(.54*width+6),v=(dy*cs-dx*sn)/(.54*height+6)
 const zoom=1/Math.sqrt(1+(width/61)**3)
 return {level:zoom*Math.max(0,1-u*u-v*v)**2,pan:clamp(u*1.24,-.93,.93)}
}

// cam.width and height are the visible ground dimensions, including tilt.
// Integrate water coverage and its stereo centre across the same rotated
// rectangle that drives picking. A wide overview must not sum every factory.
export function localMix({field,cam},sites){
 const {x,y,width,height,cs,sn}=cam
 const zoom=clamp(72/width,.06,1)
 let water=0,shore=0,total=0
 for(let row=-4;row<=4;row++)for(let col=-6;col<=6;col++){
  const u=col/6,v=row/4,w=(1-.76*u*u)*(1-.76*v*v)
  const dx=u*width/2,dy=v*height/2
  total+=w
  if(!field.onLand(x+cs*dx-sn*dy,y+sn*dx+cs*dy)){
   water+=w;shore+=w*u
  }
 }
 let power=0,moment=0,trees=0,treeMoment=0
 function source(p,strength,grove=false){
  const dx=p.x-x,dy=p.y-y
  const u=(dx*cs+dy*sn)/(width*.52+9),v=(dy*cs-dx*sn)/(height*.52+9)
  const weight=strength*Math.max(0,1-u*u-v*v)**2
  if(grove){trees+=weight;treeMoment+=weight*u}
  else{power+=weight;moment+=weight*u}
 }
 for(const a of sites){
  if(!a.hp||a.kind==='crane')continue
  const volume=a.kind==='hq'?.42:a.kind==='press'?.55:1
  source(targetPoint(a),volume*(a.owner===neutral?.48:1))
 }
 for(const a of field.yards){
  if(a.kind==='grove')source(a,.45,true)
  if(a.kind==='kiln'||a.kind==='rig')source(a,.33)
 }
 return {
  waves:{level:zoom*Math.min(1,water/total*2.35),pan:water?shore/water:0},
  machines:{level:zoom*Math.min(1,power),pan:power?moment/power:0},
  woods:{level:zoom*Math.min(1,trees),pan:trees?treeMoment/trees:0},
  zoom
 }
}

// One mono loop per family, panned towards the audible sources. Oscillators
// complete an integer number of cycles and the noise overlaps at the seam.
export function localSamples(kind,rate){
 const rand=randomStream(3917),machine=kind==='machines'
 const length=rate*(machine?4:8),overlap=rate/4
 const data=new Float32Array(length+overlap)
 let low=0,foam=0
 for(let i=0;i<data.length;i++){
  const t=i/rate,phase=t*2*Math.PI,n=rand()*2-1
  low+=(n-low)*.085
  foam+=(n-foam)*.55
  if(machine){
   const stroke=t%.8
   const motor=Math.sin(phase*78)+.45*Math.sin(phase*156)+.23*Math.sin(phase*312)
   const piston=Math.exp(-stroke*14)*(.18*Math.sin(phase*121)+.24*foam)
   data[i]=motor*(.049+.014*Math.sin(phase*5))+low*.21+piston
  }else{
   const wave=(.5+.5*Math.sin(phase*.375+.65*Math.sin(phase*.5)))**2
   data[i]=low*(.18+.48*wave)+(foam-low)*(.016+.093*wave)
  }
 }
 for(let i=0;i<overlap;i++){
  const a=i/overlap
  data[i]=data[i]*a+data[length+i]*(1-a)
 }
 return data.subarray(0,length)
}
