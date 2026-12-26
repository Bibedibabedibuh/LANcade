import {SIZE} from './terrain.js'

// Only the terrain renderer sees the extra columns. Gameplay and the minimap
// keep the original coordinates, including the two ends of the build grid.
const border=16
export const margin=border*SIZE
export function cameraX(x,width,span){
 const limit=Math.max(0,span/2-margin)
 return Math.max(limit,Math.min(width-limit,x))
}

export function landscape(map){
 const cols=map.W/SIZE,rows=map.H/SIZE,stride=cols+1+2*border
 const relief=new Uint8Array(stride*(rows+1)),canopy=new Set()
 const riverY=(map.bridges[0]?.y??-SIZE)/SIZE
 for(let y=0;y<=rows;y++)for(let x=-border;x<=cols+border;x++){
  const i=y*stride+x+border
  const edge=y*(cols+1)+Math.max(0,Math.min(cols,x))
  const d=Math.max(-x,x-cols)
  if(d<=0){
   relief[i]=map.relief[edge]
   if(map.canopy.has(edge))canopy.add(i)
   continue
  }
  // Continue the river through the foothills. Vary the ridge line and
  // forest clearings independently on the two banks.
  const t=y+(x<0?0:37)
  const noise=Math.sin(t*.47+d*.61)+.6*Math.cos(t*.92-d*.41)
  const ridge=d-7+2.8*Math.sin(t*.17)+1.4*Math.cos(t*.39)+noise
  const valley=Math.abs(y-(riverY+Math.sin(d*.39)*1.6))
  const river=riverY>=0&&map.relief[riverY*(cols+1)+(x<0?0:cols)]&16
  if(d<=2?map.relief[edge]&16:river&&valley<2.8+.45*noise){
   relief[i]=2|16|(4<<5)
   continue
  }
  const high=ridge>0&&(!river||valley>5)
  const rock=high&&ridge>2&&Math.cos(.36*t-.55*d)+noise*.48>-.22
  if(!rock&&(d<3||noise>-.85))canopy.add(i)
  relief[i]=(high?4:2)|((rock?7:4)<<5)
 }
 const shift=p=>({...p,x:p.x+margin})
 return {W:map.W+2*margin,H:map.H,land:map.land,relief,canopy,
  roads:map.roads.map(line=>line.map(shift)),bridges:map.bridges.map(shift),
  blocked:(x,y)=>x<2*border||x>=2*(border+cols)||map.blocked(x-2*border,y)}
}
