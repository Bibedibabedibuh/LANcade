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

const grain=(x,y)=>((Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(x*y,83492791))>>>8)&255
const wood=['#2c190f','#482819','#60351d','#74411e','#844b22','#975c2c','#ab7036','#bd864c','#d49b5b','#e9b977']
const iron=['#191519','#332f32','#534b46','#7b7364','#aca58c','#e4d7ae']
const stone=['#2c2019','#453128','#634c40','#826855','#987d62','#b49a7e','#d1b38c','#efd4a8']
function timber(a,b,len,width=40){
 const end=Math.min(a,len-1-a),side=Math.min(b+width,width-1-b),x=b+width
 const n=grain(x,a),line=Math.floor(a/10)
 // Recessed stone piers and square iron-capped oak posts at the landings
 // and along both rails. Sunlight hits the north-west faces.
 const spacing=(len-21)/Math.max(1,Math.round((len-21)/48))
 const post=Math.round(Math.abs(a-10-Math.round((a-10)/spacing)*spacing))
 if(side<15&&post<8){
  const u=side-7,v=Math.max(Math.abs(u),post)
  if(v===7)return stone[0]
  if(v>=5)return stone[v===6?2:4+(n>>7)]
  if(v===4)return iron[1]
  if(v===3)return iron[(a<12||u<0)?5:2]
  return iron[v===0?5:3+(n>>7)]
 }
 if(end<13){
  const q=(x+(end<6?7:0))%15,v=end<6?end:end-7
  if(end===6||end===12||q===0||side<1)return stone[0]
  if(v===0||q===1)return stone[5+(n>>7)]
  if(v===5||q===14)return stone[1+(n>>7)]
  return stone[3+((grain(x-q,end-v)>>7)+(n>215))]
 }
 if(side<11){
  if(side===0||side===10)return wood[0]
  if(side===2||side===8)return wood[side===2?8:2]
  if(post<10)return iron[post===9?1:3]
  return wood[(side<8?4:1)+(grain(Math.floor(a/5),side)>>6)]
 }
 // Split, staggered planking with knots, worn centres, nail heads and
 // darker occlusion next to the trusses. The grain continues across tiles.
 const v=(a+7)%10,q=(x+line*29)%74
 if(v===0||q===0)return wood[0]
 if(v===9||q===73)return wood[1]
 if((side===15||side===16||q===4||q===69)&&(v===3||v===4))return iron[v===3?4:0]
 const knot=(q-35)**2+(v-5)**2*5
 if(knot<11)return wood[2]
 const streak=grain(Math.floor(q/9),a)
 const lit=(v===1?2:0)+(side>24&&side<width*.82?1:0)
 const wear=grain(line,Math.floor(x/74))
 if(wear>155&&q>18&&q<43&&v===4+Math.floor(q/14))return wood[2]
 const shade=(side<14?2:0)+(knot<28?1:0)+(wear<56?1:0)
 return wood[Math.min(9,Math.max(1,3+(grain(line,x-q)>>7)+(streak>>7)+(n>215?1:0)+lit-shade))]
}

export function bridgeTiles(map,grid){
 const cells=new Map()
 if(map.bridges?.length){
  for(const bridge of map.bridges)deckTiles(cells,bridge,grid.cols)
  return cells
 }
 return roadBridges(map,grid,cells)
}

// A solid sloping stone apron, one half-tile from rail to waterline.
function abutment(a,b,w){
 const side=b<0?-b-w-1:b-w,course=Math.floor(side/5)
 const v=side%5,u=(a+course*8)%17
 const shade=(b>0?1:0)+course
 if(side===15||v===4||u===0)return stone[0]
 if(grain(Math.floor(a/7),course)>163&&grain(a,b)>123)return ['#5b5934','#585633','#484528','#35351e'][course]
 if(v===0||u===1)return stone[Math.max(1,6-shade)]
 return stone[Math.max(1,4-shade+(grain(a,side)>>7))]
}
function deckTiles(cells,{x,y,halfWidth:w,halfLength:h},cols){
  for(let row=Math.floor((y-h)/SIZE);row<(y+h)/SIZE;row++)for(let col=Math.floor((x-w-16)/SIZE);col<(x+w+16)/SIZE;col++){
   const cv=document.createElement('canvas')
   cv.width=cv.height=SIZE*2
   const ctx=cv.getContext('2d');ctx.scale(2,2)
   for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++){
    const a=row*SIZE+j-y+h,b=col*SIZE+i-x
    if(a<0||a>=2*h||b< -w-16||b>=w+16)continue
    const flank=b< -w||b>=w
    if(flank&&Math.min(a,2*h-1-a)<12+Math.abs(b)-w)continue
    ctx.fillStyle=flank?abutment(a,b,w):timber(a,b,2*h,w)
    ctx.fillRect(i,j,1,1)
      if(!flank&&a%8===1){ctx.fillStyle='#ffdb9466';ctx.fillRect(i,j,1,.5)}
   }
   cells.set(row*cols+col,ctx)
  }
}

function roadBridges(map,grid,cells){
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
     cv.width=cv.height=SIZE*2
     ctx=cv.getContext('2d');ctx.scale(2,2);cells.set(key,ctx)
    }
    ctx.fillStyle=timber(a,b,len)
    ctx.fillRect(x,y,1,1)
   }
  }
 }
 return cells
}
