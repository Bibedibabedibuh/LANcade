import {HZ,R} from './courses.js'
import {cycle} from './blue-motion.js'

const lead=.45*HZ
const apertures=new WeakMap()

// Find the two boundaries of the lane on the shutter's axis. The first
// instant at which a whole ball no longer fits is earlier than wall contact.
function sliderClosures(c,o){
  if(apertures.has(o))return apertures.get(o)
  const vertical=!!o.dy,travel=o.dy||o.dx,half=(vertical?o.h:o.w)/2
  const x=vertical?o.x:o.y,y=vertical?o.y:o.x
  const limits=[Infinity,Infinity]
  for(const wall of c.walls){
    const {x:a,y:b,u:d,v:e}=wall
    const [x0,y0,x1,y1]=vertical?[a,b,d,e]:[b,a,e,d]
    if(x1===x0||(x-x0)*(x-x1)>0)continue
    const gap=y0+(y1-y0)*(x-x0)/(x1-x0)-y
    const i=gap>0?1:0
    limits[i]=Math.min(limits[i],Math.abs(gap))
  }
  const result=[]
  for(const side of [-1,1]){
    const ratio=(limits[side>0?1:0]-half-2*R)/Math.abs(travel)
    if(Math.abs(ratio)>=1)continue
    const phase=Math.asin(ratio)/(2*Math.PI)+(side*travel<0?.5:0)
    result.push({side,phase})
  }
  apertures.set(o,result)
  return result
}

// phase is the first unsafe instant. side 0 marks both ends of a timed gate.
export function closing(c,o,t){
  if(!o.period||t<0)return null
  const f=cycle(o,t)
  function cue(phase,side){
    const remaining=((phase-f+1)%1)*HZ*Math.abs(o.period)
    if(remaining>1e-6&&remaining<=lead+1e-6)return {side,remaining}
    return null
  }
  if(o.k==='m'){
    for(const {phase,side} of sliderClosures(c,o)){
      const marker=cue(phase,side)
      if(marker)return marker
    }
  }
  if(o.k==='T')return cue(1,0)
  if(o.k==='c')return cue(.5,0)
  if(o.k==='q')return cue(.25,0)
  return null
}
