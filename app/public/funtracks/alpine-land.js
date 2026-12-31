import {main,bypass,branches,position,trailEdge,fork,bridge,hazardNodes,sectorSize,sectors,radius,jump,landing} from './alpine.js'

// Open inside verges. Taper into the road before the next rail, fence,
// junction or hazard. The width is extra ground beyond the asphalt edge.
export const meadows=[
  [13,23,1,115],[61,69,1,115],[76,104,1,218],[122,148,1,218],
  [147,166,-1,148],[170,189,-1,154],[371,381,-1,115],
  [376,386,1,148],[391,403,1,155],[425,451,1,144],
  [454,474,-1,94],[496,509,1,137],[524,535,1,136],
  [534,559,-1,153],[572,586,1,119]
]
// Both verges can be open at the same cross-section.
const widths=[new Float64Array(main.length),new Float64Array(main.length)]
for(const [start,end,side,width] of meadows){
  for(let i=start+1;i<end;i++){
    const t=Math.min(1,(i-start)/6,(end-i)/6)
    widths[side>0?1:0][i]=width*t*t*(3-2*t)
  }
}
export function grassReach(index,side){
  const i=Math.floor(index),t=index-i
  const bank=widths[side>0?1:0]
  return side?(bank[i]??0)*(1-t)+(bank[i+1]??0)*t:0
}
const openings=[]
for(const sign of [-1,1])for(const [i,w] of widths[sign>0?1:0].entries())if(w){
  openings.push(position(main[i],sign*(radius+w*.5)),position(main[i],sign*(radius+w)))
}
export function inMeadow(x,z,margin=105){
  return openings.some(([u,,v])=>(x-u)**2+(z-v)**2<margin*margin)
}

// Use the same valley mesh on the host and with either texture set.
export function valleyRandom(){
  let seed=2066404847
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
}

// Use the very same diagonal as the two rendered triangles of each path.
const surfaces=new Map()
export function trailHeight(branch,x,z,fallback){
  if(!surfaces.has(branch)){
    const triangles=[]
    let a=trailEdge(branch.from,-1),b=trailEdge(branch.from,1)
    for(let i=branch.from;i<branch.to;i++){
      const c=trailEdge(i+1,1),d=trailEdge(i+1,-1)
      if(i<jump||i>=landing)triangles.push([a,b,c],[a,c,d])
      a=d;b=c
    }
    surfaces.set(branch,groundSampler([triangles]))
  }
  return surfaces.get(branch)(x,z)??fallback
}

// Sweep the valley from west to east. Retire a triangle once all subsequent
// points lie outside its circumcircle. Shared vertices keep the slopes closed
// even where switchbacks and the three mountain paths run close together.
function triangulate(points,emit){
  const active=[]
  function face(a,b,c){
    const u=b[0]-a[0],v=b[2]-a[2],w=c[0]-a[0],t=c[2]-a[2]
    const det=2*(u*t-v*w)
    if(Math.abs(det)<.001)return
    const l=u*u+v*v,h=w*w+t*t
    const x=(l*t-h*v)/det,z=(h*u-l*w)/det
    active.push({a,b,c,x:x+a[0],z:z+a[2],r:x*x+z*z})
  }
  function finish({a,b,c}){
    if(a.length>4&&b.length>4&&c.length>4)emit(a,b,c)
  }
  face([-65000,0,-45000,0],[75000,0,-45000,1],[5000,0,80000,2])
  points.sort((a,b)=>a[0]-b[0])
  for(const p of points){
    const edges=new Map()
    function add(a,b){
      const key=Math.min(a[3],b[3])*65536+Math.max(a[3],b[3])
      if(!edges.delete(key))edges.set(key,[a,b])
    }
    for(let i=active.length-1;i>=0;i--){
      const f=active[i],dx=p[0]-f.x,dz=p[2]-f.z
      if(dx>0&&dx*dx>f.r)finish(f)
      else if(dx*dx+dz*dz<=f.r){
        add(f.a,f.b);add(f.b,f.c);add(f.c,f.a)
      }else continue
      active[i]=active.at(-1)
      active.pop()
    }
    for(const [a,b] of edges.values())face(a,b,p)
  }
  active.forEach(finish)
}

export function landscape(rand){
  const crossing=main[hazardNodes[2]]
  const points=[],banks=[],parts=Array.from({length:sectors},()=>[])
  function add(p,i){points.push([...p,points.length+3,i])}
  for(const [i,p] of main.entries()){
    if(bridge(i)&&i!==24)continue
    banks.push({p,i,width:radius})
    for(const side of [-radius,0,radius]){
      const w=grassReach(i,Math.sign(side))
      add(position(p,side,side?(w?0:-4):-31),i)
      if(w>0)add(position(p,side+Math.sign(side)*(w+36),-5+8*Math.sin(i*.65)),i)
    }
  }
  for(const b of branches){
    for(let i=b.from;i<=b.to;i++){
      if(b.from===fork&&i>23&&i<61)continue
      const p=bypass[i]
      banks.push({p,i,width:112})
      for(const side of [-112,0,112]){
        const v=side?trailEdge(i,Math.sign(side)):position(p)
        v[1]-=side?9:60
        if(main.every(q=>(q.x-v[0])**2+(q.z-v[2])**2>185**2))add(v,i)
      }
    }
  }
  // Blend neighbouring elevations by distance to the carriageway. Irregular
  // samples make broad meadows, broken ledges and tree groups independent of
  // the density of road nodes. Cut out the river under the viaduct.
  for(let u=-5400;u<14000;u+=195)for(let v=-2900;v<11600;v+=195){
    const x=u+rand()*173,z=v+rand()*173
    let best=Infinity,index=0,sum=0,weight=0
    for(const {p,i,width} of banks){
      const d2=(x-p.x)**2+(z-p.z)**2
      if(d2>2700**2)continue
      const d=Math.sqrt(d2)-width
      if(d<best){best=d;index=i}
      const w=1/(d2+10000)**2
      sum+=p.y*w;weight+=w
    }
    if(best<45||!weight)continue
    const noise=Math.sin(x*.004+z*.002)+Math.sin(z*.006-x*.003)*.48+rand()*.63-.3
    let y=sum/weight+Math.min(450,best*.48)*noise
    if(index<11||index>588||index>502&&index<526)y=sum/weight+noise*Math.max(0,best-300)*.32
    if(x>2740&&x<7420&&z<2450){
      const gorge=Math.min(1,(x-2740)/1210,(7420-x)/1240,(2450-z)/800)
      y-=gorge*1170
      // The road deck is absent from the triangulation on the viaduct.
      // Keep ridge triangles below both rails in both graphics sets.
      for(let j=24;j<60;j++){
        const p=main[j]
        if((x-p.x)**2+(z-p.z)**2<345**2)y=Math.min(y,p.y-115)
      }
    }
    // Keep the crossing level through both verges. Outside the ballast
    // the embankment fades back into the hillside.
    const rx=x-crossing.x,rz=z-crossing.z
    const across=rx*crossing.dx+rz*crossing.dz,along=rz*crossing.dx-rx*crossing.dz
    const weightRail=Math.max(0,Math.min(1,(315-Math.abs(across))/155,(848-Math.abs(along))/192))
    y+=(crossing.y-6-y)*weightRail
    if(!inMeadow(x,z,82))add([x,y,z],index)
  }
  triangulate(points,(a,b,c)=>{
    const i=a[4]
    parts[Math.floor(i/sectorSize)].push([a,b,c])
  })
  return parts
}

// Scenery follows the triangles actually drawn, even on banks that depart
// sharply from the road grade. Index once, only while building the course.
export function groundSampler(parts,contact){
  const cells=new Map(),cell=x=>Math.floor(x/320)
  for(const sector of parts)for(const triangle of sector){
    const [a,b,c]=triangle
    const x0=cell(Math.min(a[0],b[0],c[0])),x1=cell(Math.max(a[0],b[0],c[0]))
    const z0=cell(Math.min(a[2],b[2],c[2])),z1=cell(Math.max(a[2],b[2],c[2]))
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const key=i+256*j
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(triangle)
    }
  }
  return (x,z)=>{
    for(const [a,b,c] of cells.get(cell(x)+256*cell(z))??[]){
      const u=b[0]-a[0],v=b[2]-a[2],m=c[0]-a[0],n=c[2]-a[2],det=u*n-v*m
      if(Math.abs(det)<.001)continue
      const s=((x-a[0])*n-(z-a[2])*m)/det,t=(u*(z-a[2])-v*(x-a[0]))/det
      if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001){
        const height=a[1]+(b[1]-a[1])*s+(c[1]-a[1])*t
        return contact?contact(a,b,c,s,t,height):height
      }
    }
    return null
  }
}
