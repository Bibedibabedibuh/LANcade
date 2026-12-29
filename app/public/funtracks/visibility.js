// Contiguous transforms (e.g. wheels and bottles) already occupy adjacent
// GPU slots. Merge their ranges without copying matrices or reordering draws.
export function instanceBatches(list){
  let write=0
  for(let i=0;i<list.length;){
    const first=list[i++]
    let n=1
    while(i<list.length&&list[i].first===first.first&&list[i].count===first.count&&list[i].instance===first.instance+n){
      i++;n++
    }
    // A command may also be used in a different pass with different neighbours.
    list[write++]=n===1?first:{first:first.first,count:first.count,instance:first.instance,instances:n}
  }
  list.length=write
}

// Batch only immobile, opaque course meshes. Store positions relative to
// the first member so the normal transform, shadow and probe paths still
// apply. A network change to any member falls back to the original meshes.
export function staticSectors(world){
  const {base,vertices,meshes,players}=world
  const cells=new Map(),groups=[]
  const overrides=new Array(base.length/8)
  for(let i=players.length*40;i<base.length-8*players.length;i+=8){
    const m=meshes[base[i]],kind=base[i+7]&1023
    if(!m?.bounds||!m.count||m.blendCount||kind>=100&&kind!==200||base[i+4]||base[i+5]||base[i+6])continue
    const {x,z,w,d}=m.bounds
    if(w>580||d>580)continue
    const cell=Math.floor((base[i+1]+x)/640)*65536+Math.floor((base[i+3]+z)/640)
    if(!cells.has(cell))cells.set(cell,[])
    cells.get(cell).push(i)
  }
  for(const members of cells.values()){
    if(members.length<2)continue
    const anchor=members[0],first=vertices.length/12
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    let core
    for(const detail of [false,true]){
      for(const i of members){
        const m=meshes[base[i]],n=m.lod?.count??m.count
        const x=base[i+1]-base[anchor+1],y=base[i+2]-base[anchor+2],z=base[i+3]-base[anchor+3]
        if(!detail){
          const b=m.bounds
          for(const [j,c,r] of [[0,x+b.x,b.w],[1,y+b.y,b.h],[2,z+b.z,b.d]]){
            lo[j]=Math.min(lo[j],c-r);hi[j]=Math.max(hi[j],c+r)
          }
        }
        for(let k=12*(m.first+(detail?n:0));k<12*(m.first+(detail?m.count:n));k+=12){
          vertices.push(vertices[k]+x,vertices[k+1]-y,vertices[k+2]+z)
          for(let j=3;j<12;j++)vertices.push(vertices[k+j])
        }
      }
      if(!detail)core=vertices.length/12-first
    }
    const count=vertices.length/12-first
    const [x,y,z]=lo.map((a,i)=>(a+hi[i])/2),[w,h,d]=lo.map((a,i)=>(hi[i]-a)/2)
    const model={first,count,bounds:{x,y,z,w,h,d},radius:Math.hypot(w,h,d),
      blockers:blockers(vertices,world.pages,first,core),lod:core<count?{first,count:core}:null}
    groups.push({members,model})
  }
  return poses=>{
    for(const {members,model} of groups){
      let ok=true
      check:for(const i of members)for(let k=i;k<i+7;k++)if(poses[k]!==base[k]){ok=false;break check}
      for(const i of members)overrides[i/8]=ok?(i===members[0]?model:false):undefined
    }
    return overrides
  }
}

// Select large, solid, immobile triangles once. Never infer occlusion from a
// sector's box: a bridge, window or mountain pass may have open space inside.
const solid=new WeakMap()
function opaque(page){
  if(!page)return false
  if(!solid.has(page)){
    let full=true
    for(let j=3;j<page.length;j+=4)if(page[j]!==255){full=false;break}
    solid.set(page,full)
  }
  return solid.get(page)
}
export function blockers(vertices,pages,first,count){
  const faces=[]
  for(let i=first*12;i<(first+count)*12;i+=36){
    const type=vertices[i+9]
    if(type!==17&&type!==21&&type!==74&&type!==71&&type!==78&&type!==81&&type!==72)continue
    if(type<50&&(vertices[i+10]||vertices[i+22]||vertices[i+34]))continue
    const a=vertices[i+12]-vertices[i],b=vertices[i+13]-vertices[i+1],c=vertices[i+14]-vertices[i+2]
    const x=vertices[i+24]-vertices[i],y=vertices[i+25]-vertices[i+1],z=vertices[i+26]-vertices[i+2]
    const area=(a*y-b*x)**2+(b*z-c*y)**2+(c*x-a*z)**2
    if(area<30000**2||!opaque(pages[vertices[i+5]]))continue
    faces.push({i,area})
  }
  return faces.sort((a,b)=>b.area-a.area).slice(0,6).map(f=>f.i)
}

// A projected bounding sphere must fit completely behind a single opaque
// triangle, with a pixel margin. No previous-frame visibility or readback.
export function occlusion(){
  const triangles=new Float64Array(48*13),xy=new Float64Array(6)
  let used,view
  function begin(camera){used=0;view=camera}
  function add(data,indices,x,y,z){
    const [u,v,w]=view.rows
    outer:for(const i of indices){
      if(used>=triangles.length)return
      let far=0
      for(let j=0;j<3;j++){
        const k=i+j*12,a=x+data[k]-view.x,b=y-data[k+1]-view.y,c=z+data[k+2]-view.z
        const d=w[0]*a+w[1]*b+w[2]*c+w[3]
        if(d<9||d>1800)continue outer
        far=Math.max(far,d)
        xy[2*j]=(u[0]*a+u[1]*b+u[2]*c)/d
        xy[2*j+1]=(v[0]*a+v[1]*b+v[2]*c)/d
      }
      const area=(xy[2]-xy[0])*(xy[5]-xy[1])-(xy[3]-xy[1])*(xy[4]-xy[0])
      if(Math.abs(area)<.035)continue
      triangles[used++]=far
      const sign=Math.sign(area)
      for(let j=0;j<6;j+=2){
        const k=(j+2)%6,a=sign*(xy[j+1]-xy[k+1]),b=sign*(xy[k]-xy[j])
        const c=-a*xy[j]-b*xy[j+1]
        triangles[used++]=a;triangles[used++]=b;triangles[used++]=c
        // Length of this edge plane in camera space. The three view axes
        // are orthogonal, but the lens scales horizontal and vertical FOV.
        triangles[used++]=Math.sqrt(a*a*(u[0]*u[0]+u[2]*u[2])+b*b*(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])+c*c)
      }
    }
  }
  function hidden(x,y,z,r){
    if(!used)return false
    const [u,v,w]=view.rows
    x-=view.x;y-=view.y;z-=view.z
    const d=w[0]*x+w[1]*y+w[2]*z+w[3]
    if(d-r<=8)return false
    const a=u[0]*x+u[1]*y+u[2]*z,b=v[0]*x+v[1]*y+v[2]*z
    outer:for(let i=0;i<used;i+=13){
      if(d-r<=triangles[i])continue
      for(let j=i+1;j<i+13;j+=4){
        const l=triangles[j],m=triangles[j+1]
        if(l*a+m*b+triangles[j+2]*d<=r*triangles[j+3]+.006*d*(Math.abs(l)+Math.abs(m)))continue outer
      }
      return true
    }
    return false
  }
  return {begin,add,hidden}
}
