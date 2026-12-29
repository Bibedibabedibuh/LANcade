import { DISTANCES } from './geometry.js'
import { village } from './village.js'
import { works } from './works.js'
import { office } from './office.js'
import { castBlock } from './daylight.js'

// Distances in metres, heights measured up from the paving. Only the far
// architecture recedes with each weapon. Floor and near props stay put.
export function buildLocation(map,face,material,stage){
  const layers=[]
  const shadows=[]
  const texture=(paint,w,h)=>material(Math.round(48*w),Math.round(48*h),paint,15)
  function wall(paint,x,z,w,h,base=0,angle=0,light=1,fixed=false){
    const panel=texture(paint,w,h)
    layers.push(scale=>{
      const s=fixed?1:scale
      face(panel,w*s,h*s,x*s,2.8-(base+h/2)*s,z*s,'rotateY('+angle+'deg)',light)
    })
  }
  function horizontal(paint,w,d,y,x,z,fixed=false){
    const panel=texture(paint,w,d)
    layers.push(scale=>{
      const s=fixed?1:scale
      face(panel,w*s,d*s,x*s,2.8-y*s,z*s,'rotateX(90deg)')
    })
  }
  // Inner faces are visible from the firing lane. Keep foreground props
  // outside |x|/z = .68, including their far corners.
  function block(paint,side,top,x,z,w,h,d,base=0,fixed=false){
    if(fixed&&!base&&z<28)shadows.push([x,z,w,d,h])
    const dir=Math.sign(x)
    wall(paint,x,z-d/2,w,h,base,0,1,fixed)
    wall(side,x-dir*w/2,z,d,h,base,-90*dir,dir>0?.76:.91,fixed)
    if(top)horizontal(top,w,d,base+h,x,z,fixed)
  }
  const builders={wall,horizontal,block,stage}
  let paving
  if(map==='campanile'||map==='mercato')paving=village(builders,map==='mercato')
  else if(map==='atrium')paving=office(builders)
  else paving=works(builders,map==='reactor')
  const floor=material(1600,1600,paving,16)
  for(const box of shadows)castBlock(floor,48,8,...box)
  let extension
  return stage=>{
    const scale=(DISTANCES[stage].at(-1)+3)/20
    face(floor,48,48,0,2.8,8,'rotateX(90deg)')
    if(stage>1){
      const end=32*scale
      extension??=material(1600,1600,paving,16)
      face(extension,48*scale,end-32,0,2.8,(end+32)/2,'rotateX(90deg)')
    }
    for(const place of layers)place(scale)
  }
}
