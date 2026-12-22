import {SIZE} from './terrain.js'

// Find both landings on the road centreline, so a curved shore cannot cut
// through one end of a board. Coordinates are shared across tile boundaries.
export function crossings(map,grid){
 if(map.relief||![0,3,5].includes(grid.land))return []
 const spans=[]
 for(const line of map.roads??map.paths){
  let samples=[]
  function finish(){
   if(samples.length>=12)spans.push(samples)
   samples=[]
  }
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y,n=Math.ceil(Math.hypot(dx,dy)/3)
   for(let j=0;j<n;j++){
    const x=a.x+dx*j/n,y=a.y+dy*j/n
    const w=grid.types[grid.ids[Math.floor(y/SIZE)*grid.cols+Math.floor(x/SIZE)]]?.water
    const u=x/SIZE%1,v=y/SIZE%1
    if(w&&((1-u)*w[0]+u*w[1])*(1-v)+((1-u)*w[2]+u*w[3])*v<64)samples.push({x,y})
    else if(samples.length)finish()
   }
  }
  finish()
 }
 return spans
}

function timber(a,b,len){
 const end=Math.min(a,len-1-a),side=Math.abs(b),row=a%8
 if(end<11){
  // Two capstones and a darker recessed joint at each end.
  const joint=(b+48)%16
  if(end===0||end===10||joint===0||side>=39)return '#33231a'
  if(end===1||joint===1)return '#ccac7e'
  if(end===9||joint===15)return '#604737'
  return (a*3+b*7)%13===0?'#ab8661':'#917254'
 }
 if(side>=34){
  if(side>=39||side===34)return '#2b170a'
  if(side===35)return '#d49047'
  return side===38?'#48220c':'#793a12'
 }
 if(side>=28&&side<=30&&row>=2&&row<=4)return row===4?'#442710':'#f1d197'
 if(row===0)return '#321a0a'
 if(row===1)return '#df9245'
 if(row===7)return '#592908'
 return (b*7+a*13+333)%31<5?'#784010':a%24<8?'#994d18':'#a45c1c'
}

export function bridgeTiles(map,grid){
 const cells=new Map()
 if(map.bridge){
  const {x,y,halfWidth:w,halfLength:h}=map.bridge
  for(let row=Math.floor((y-h)/SIZE);row<(y+h)/SIZE;row++)for(let col=Math.floor((x-w)/SIZE);col<(x+w)/SIZE;col++){
   const cv=document.createElement('canvas')
   cv.width=cv.height=SIZE
   const ctx=cv.getContext('2d')
   for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++){
    const a=row*SIZE+j-y+h,b=col*SIZE+i-x
    if(a<0||a>=2*h||b< -w||b>=w)continue
    const side=Math.min(b+w,w-1-b)
    const across=side<13?39-side:b%24
    ctx.fillStyle=timber(a,across,2*h)
    if(side>12&&a>10&&a<2*h-11&&((b+96+Math.floor(a/8)*24)%56===0))ctx.fillStyle='#522d14'
    ctx.fillRect(i,j,1,1)
   }
   cells.set(row*grid.cols+col,ctx)
  }
  return cells
 }
 for(const points of crossings(map,grid)){
  const start=points[0],end=points.at(-1),dx=end.x-start.x,dy=end.y-start.y
  const length=Math.hypot(dx,dy),u=dx/length,v=dy/length
  // Planks stay parallel at bends. Offset their centres along the road.
  const path=points.map(p=>({a:(p.x-start.x)*u+(p.y-start.y)*v,b:(p.y-start.y)*u-(p.x-start.x)*v}))
  const len=8*Math.ceil(length/8)+16,pad=(len-length)/2
  const offsets=Array.from({length:len},(_,i)=>{
   let sum=0,count=0
   for(const p of path)if(Math.abs(p.a-i+pad)<16){sum+=p.b;count++}
   return count?sum/count:0
  })
  const low=k=>Math.floor((Math.min(...points.map(p=>p[k]))-60)/SIZE)
  const high=k=>Math.ceil((Math.max(...points.map(p=>p[k]))+60)/SIZE)
  const x0=low('x'),x1=high('x'),y0=low('y'),y1=high('y')
  for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
   if(row<0||col<0||row>=grid.rows||col>=grid.cols)continue
   const key=row*grid.cols+col
   let ctx=cells.get(key)
   for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const rx=col*SIZE+x+.5-start.x,ry=row*SIZE+y+.5-start.y
    const a=Math.floor(rx*u+ry*v+pad)
    if(a<0||a>=len)continue
    const b=Math.round(ry*u-rx*v-offsets[a])
    if(Math.abs(b)>39)continue
    if(!ctx){
     const cv=document.createElement('canvas')
     cv.width=cv.height=SIZE
     ctx=cv.getContext('2d');cells.set(key,ctx)
    }
    ctx.fillStyle=timber(a,b,len)
    ctx.fillRect(x,y,1,1)
   }
  }
 }
 return cells
}
