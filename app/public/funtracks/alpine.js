// Alpine Overdrive. One periodic centreline for rendering, collision, AI and map.
// Control points are [east, south, elevation], in native vehicle units.
const pass=[
  [0,0,0],[1850,0,35],[3240,180,120],[4470,1320,165],[5690,1550,165],
  [7110,260,120],[8340,0,120],[9480,-660,320],[10850,-940,530],
  [11720,-230,760],[11200,680,990],[10650,1640,1200],
  [9510,2040,1380],[7870,2170,1620],[7520,3140,1840],[8980,3640,2120],
  [10900,3950,2360],[11860,4590,2620],[11510,5520,2780],
  [10200,5680,2950],[9170,6500,3180],[9980,7460,3420],[11680,7820,3650],
  [11870,8870,3880],[10330,9620,3990],[8910,8990,3760],[7550,9420,3540],
  [6450,8860,3280],[6510,7600,3030],[7450,6450,2840],[6690,5380,2610],
  [5380,5650,2370],[4700,7250,2070],[3810,8200,1820],[2580,7900,1550],
  [1560,8230,1340],[630,7500,1120],[970,6410,920],[2380,5730,740],
  [3010,4650,540],[1950,3850,370],[360,4360,210],[-950,5290,90],
  [-2380,4880,25],[-2780,3690,100],[-1870,2770,250],[-2030,1800,180],
  [-3370,1100,100],[-3190,90,35],[-1790,0,0]
]
export const steps=12,count=pass.length*steps,sectorSize=6,sectors=count/sectorSize,meshBase=4096
export const fork=steps,merge=6*steps,jump=3*steps,landing=jump+9
export const bridge=i=>i>=2*steps&&i<5*steps
export const tunnel=i=>i>=19*steps&&i<21*steps
export const hazardNodes=[9*steps,23*steps,43*steps]
export const traffic=[{start:18*steps,speed:390},{start:39*steps,speed:325}]
export const slideStart=hazardNodes.length+traffic.length
export const slideNodes=[261,262,263,264]
export const springs=[{node:419,side:-77},{node:423,side:76}]
export const springStart=slideStart+slideNodes.length,mobileCount=springStart+springs.length
// The time carried in each pose is relative to green, shared by every
// spectator. Negative values mean a warning, zero starts the eruption.
export function passEvent(id,ms){
  if(id<springStart){
    const j=id-slideStart,road=main[slideNodes[j]]
    const phase=(ms+4200)%8400-1350-j*295
    const u=Math.min(1,Math.max(0,phase/2110))
    const side=363-726*u
    const bounce=Math.abs(Math.sin(u*12+j))*16
    const xyz=position(road,side,37+bounce+Math.max(0,side-170)*.72-Math.max(0,-side-165)*.67)
    return {xyz,phase,active:phase>=0&&phase<2110,yaw:road.yaw,roll:u*14400}
  }
  const j=id-springStart,{node,side}=springs[j]
  const road=main[node],phase=(ms+5600-j*1140)%5600-1200
  return {xyz:position(road,side,1),phase,active:phase>=0&&phase<1150,yaw:road.yaw,roll:0,grade:road.grade}
}
export const radius=175
// Branch progress shares the main route's segment numbers. A fork never
// awards a lap or skips a checkpoint, even when taken in reverse.
export const branches=[
  {from:fork,to:merge,side:-1},
  {from:10*steps,to:17*steps,side:-1,bend:510},
  {from:26*steps,to:34*steps,side:-1,bend:805},
  {from:440,to:488,side:-1,bend:-365}
]
export const branchAt=i=>branches.find(b=>i>=b.from&&i<b.to)
export const timber=i=>i>=23&&i<61
export const openDeck=i=>i>=26&&i<44
export function guardRail(i,side,short){
  if(short)return timber(i)&&(i<jump||i>=landing)&&branchAt(i)?.from===fork
  if(bridge(i))return side<0||!openDeck(i)
  if(tunnel(i))return true
  if(i<11||i>586||i>=503&&i<526)return false
  if(branches.some(b=>side===b.side&&(i>=b.from-1&&i<=b.from+11||i>=b.to-13&&i<=b.to+1)))return false
  return Math.sin(main[wrap(i+1)].yaw-main[wrap(i)].yaw)*side<-.041
}
export const snowLine=2520
const wrap=i=>(i%count+count)%count
function knot(i){
  const k=Math.floor(i/steps),t=i/steps-k
  const get=j=>pass[(k+j+pass.length)%pass.length]
  return get(0).map((b,j)=>{
    const a=get(-1)[j],c=get(1)[j],d=get(2)[j]
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))
  })
}
// A lane shares the bank and grade of its approach. Its first and last
// cross sections sit inside the shoulder so there is no square road end.
function lane(i,short){
  const branch=short&&branches.find(b=>i>=b.from&&i<=b.to)
  if(!branch)return knot(i)
  const {from,to,side}=branch,t=(i-from)/(to-from)
  const edge=j=>{
    const p=main[j]
    return [p.x-p.dz*side*106,p.z+p.dx*side*106,p.y]
  }
  const a=edge(from),b=edge(to),x=b[0]-a[0],z=b[1]-a[1]
  const len=Math.hypot(x,z),dx=x/len,dz=z/len
  const tangent=(j,turn)=>{
    const yaw=main[j].yaw+turn
    return [Math.cos(yaw),Math.sin(yaw),main[j].grade]
  }
  if(from===fork){
    const y=a[2]+(b[2]-a[2])*t+Math.max(0,1-Math.abs(i-jump)/5)*115
    const blend=Math.max(0,(t-.89)/.11)**2
    return [a[0]+x*t,a[1]+z*t-238*Math.sin(Math.PI*t)**2-blend*2160*(t-1),y]
  }
  const center=[a[0]+x*.5+dz*branch.bend,a[1]+z*.5-dx*branch.bend,
    (a[2]+b[2])*.5+(from===10*steps?92:-72)]
  const middle=[dx,dz,(b[2]-a[2])/len]
  const [start,end,u,v]=t<.5?[a,center,tangent(from,-.18),middle]:[center,b,middle,tangent(to,.18)]
  const f=t<.5?t*2:t*2-1,g=1-f
  return start.map((h,k)=>h+(end[k]-h)*f*f*(3-2*f)+len*.52*f*g*(g*u[k]-f*v[k]))
}
function build(short){
  const points=Array.from({length:count},(_,i)=>{
    const point=lane(i,short)
    if(short&&branchAt(i))point[2]=approach(...point)
    return point
  })
  return points.map(([x,z,y],i)=>{
    const [a,b]=points[wrap(i-1)],[c,d,e]=points[wrap(i+1)]
    const start=short&&branches.some(s=>s.from===i),end=short&&branches.some(s=>s.to===i)
    const yaw=Math.atan2(end?z-b:start?d-z:d-b,end?x-a:start?c-x:c-a),len=Math.hypot(c-x,d-z)
    return {x,z,y,len,yaw,grade:(e-y)/len,dx:Math.cos(yaw),dz:Math.sin(yaw)}
  })
}
export const main=build(false)
// The cableway and its moving cabins share a cross-section of the pass.
export const cableway={node:304,halfSpan:545,rise:.13,sag:58}
// Project onto the real polyline, including the changing grade in a bend.
// Both the tyres and the path mesh use this transition to the common verge.
function verge(x,z){
  let dist=Infinity,result
  for(let i=0;i<count;i++){
    const a=main[i],b=main[(i+1)%count],dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(a.len*a.len)))
    const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2
    if(d>=dist)continue
    dist=d
    result={x:a.x+t*dx,z:a.z+t*dz,y:a.y+t*(b.y-a.y),dx:dx/a.len,dz:dz/a.len}
  }
  return {...result,d:Math.sqrt(dist)}
}
function approach(x,z,y){
  const r=verge(x,z),f=Math.max(0,Math.min(1,(r.d-201)/174))
  return r.y+(y-r.y)*f*f*(3-2*f)
}
export const bypass=build(true)
export function trailWidth(i,branch){
  const width=branch.from===fork?120:112
  const touch=Math.min(1,(i-branch.from)/6,(branch.to-i)/6)
  return 60+(width-60)*touch
}
export function trailEdge(i,side){
  const a=bypass[i],branch=branches.find(b=>i>=b.from&&i<=b.to)
  const l=side*trailWidth(i,branch)
  const x=a.x-a.dz*l,z=a.z+a.dx*l,r=verge(x,z)
  if(r.d<radius)return [r.x+r.dz*(radius-4),r.y+.6,r.z-r.dx*(radius-4)]
  const f=Math.max(0,Math.min(1,(r.d-radius)/95))
  return [x,r.y+(a.y-r.y)*f+.6,z]
}
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function sample(index,short=false){
  const path=short?bypass:main,i=Math.floor(index),t=index-i
  const a=path[wrap(i)],b=path[wrap(i+1)]
  const turn=angle(b.yaw-a.yaw),yaw=a.yaw+turn*t
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
    yaw,dx:Math.cos(yaw),dz:Math.sin(yaw),len:a.len,grade:a.grade,turn}
}
export const position=(p,side=0,height=0,along=0)=>[p.x-p.dz*side+p.dx*along,p.y+height,p.z+p.dx*side+p.dz*along]
// Timber kicker on the left lane. Bevel both sides for diagonal approaches.
export const timberLip=51.25,rampCenter=-86,rampWidth=78
export function rampRise(i,side){
  const across=Math.max(0,Math.min(1,(rampWidth-Math.abs(side-rampCenter))/20))
  const along=Math.max(0,Math.min((i-50)/1.25,(52-i)/.75))
  return 64*Math.min(across,along)
}
const mileage=[0]
for(const node of main)mileage.push(mileage.at(-1)+node.len)
export function oncoming(i,seconds){
  const {start,speed}=traffic[i],lap=mileage[count]
  const at=((mileage[start]-speed*seconds)%lap+lap)%lap
  let lo=0,hi=count
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(mileage[mid]<=at)lo=mid
    else hi=mid
  }
  const index=lo+(at-mileage[lo])/main[lo].len,road=sample(index)
  const grade=road.grade+(rampRise(index+.05,-76)-rampRise(index-.05,-76))/(.1*road.len)
  return {xyz:position(road,-76,1+rampRise(index,-76)),yaw:road.yaw+Math.PI,grade:-grade}
}
export function hazard(i,seconds){
  const tram=i===2
  const f=((seconds+(i?2.7:0))%(tram?10:6))/(tram?10:6)
  const offset=tram?Math.sin(f*Math.PI*2)*530:Math.min(1,f*2.7)*720-360
  const height=tram?0:43+Math.abs(Math.sin(f*33))*48
  return {offset,height,visible:tram||f<.37}
}
