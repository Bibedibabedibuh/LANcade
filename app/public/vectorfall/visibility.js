import * as T from '../triggerfriends/three.module.min.js'

// Intersect in track space. The camera and the rebased stage must both be
// final for this frame, including cuts to a different pilot or fork.
export function trackFrustum(){
  const clip=new T.Matrix4(),frustum=new T.Frustum()
  return (cam,stage)=>{
    cam.updateMatrixWorld()
    stage.updateWorldMatrix(true,false)
    clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(stage.matrixWorld)
    return frustum.setFromProjectionMatrix(clip)
  }
}

const point=new T.Vector3()
// The profile fits a unit cube. The row sums of the absolute linear part
// give its exact axis-aligned half extents under scale, roll and shear.
function envelope(out,m,k=0,r=.5){
  const x=m[k+12],y=m[k+13],z=m[k+14]
  const a=r*(Math.abs(m[k])+Math.abs(m[k+4])+Math.abs(m[k+8]))+.04
  const b=r*(Math.abs(m[k+1])+Math.abs(m[k+5])+Math.abs(m[k+9]))+.04
  const c=r*(Math.abs(m[k+2])+Math.abs(m[k+6])+Math.abs(m[k+10]))+.04
  out.min.set(x-a,y-b,z-c);out.max.set(x+a,y+b,z+c)
  return out
}

// Carry only the intersecting planes down the hierarchy. A zero mask
// accepts every child. Bounds crossing the centre go into a third group.
function classify(box,frustum,mask){
  if(!frustum||!mask)return 0
  if(!frustum.planes)return frustum.intersectsBox(box)?mask:-1
  const {min:a,max:b}=box
  for(let i=0;i<6;i++)if(mask&(1<<i)){
    const p=frustum.planes[i],{x,y,z}=p.normal
    if(x*(x<0?a.x:b.x)+y*(y<0?a.y:b.y)+z*(z<0?a.z:b.z)+p.constant<0)return -1
    if(x*(x<0?b.x:a.x)+y*(y<0?b.y:a.y)+z*(z<0?b.z:a.z)+p.constant>=0)mask&=~(1<<i)
  }
  return mask
}
export function sectionVisibility(strips,batch,fixtures,cover){
  const faces=cover?new Uint16Array(strips.max):null
  let faceCount=0
  const mesh=batch.mesh,geo=strips.mesh.geometry
  const box=new T.Box3(),cells=Array.from({length:8},()=>({box:new T.Box3(),road:new T.Box3()}))
  const groups=Array.from({length:24},()=>new T.Box3())
  const groupOf=new Uint8Array(mesh.instanceMatrix.count),masks=new Int8Array(24)
  const matrices=mesh.instanceMatrix,capacity=matrices.count
  const bounds=[],last=new Uint16Array(capacity)
  const sources=[matrices,mesh.instanceColor,mesh.geometry.attributes.cell]
  const originals=sources.map(a=>new Float32Array(a.array.length))
  let total=0
  function begin(){
    box.makeEmpty()
    cells[0].start=0;cells[0].instance=0
  }
  function extend(out,first,end){
    const floor=geo.attributes.vfFloor.array
    for(let k=first*4;k<end*4;k++){
      point.fromArray(strips.pos,k*3)
      if(floor[k*4+3]<0){
        const radius=Math.abs(floor[k*4])
        point.x-=radius;point.z-=radius;out.expandByPoint(point)
        point.x+=2*radius;point.z+=2*radius
      }
      out.expandByPoint(point)
    }
  }
  function finishCell(i,base,extra,n,retain){
    const c=cells[i],k=i*3
    c.end=strips.count
    if(i<7){cells[i+1].start=c.end;cells[i+1].instance=mesh.count}
    if(!retain)extend(c.road.makeEmpty(),base[k],base[k+3])
    extend(c.box.copy(c.road),n+extra[k],n+extra[k+3])
    c.box.expandByScalar(.04);box.union(c.box)
    for(let j=k;j<k+3;j++)groups[j].makeEmpty()
    const mid=(c.road.min.x+c.road.max.x)*.5
    for(let j=c.instance;j<mesh.count;j++){
      const b=envelope(bounds[j]??=new T.Box3(),matrices.array,j*16)
      const g=k+(b.max.x<mid?0:b.min.x>mid?1:2)
      groups[g].union(b);groupOf[j]=g
      last[j]=j
    }
    for(let j=k;j<k+3;j++)box.union(groups[j])
  }
  function finish(){
    total=mesh.count
    if(cover){
      const floor=geo.attributes.vfFloor.array,pos=strips.pos
      faceCount=0
      for(let j=0;j<strips.count;j++){
        const v=geo.index.array[6*j],k=v*3
        if(floor[v*4+3]!==0)continue // no billboards or road lanes
        const rise=Math.max(Math.abs(pos[k+1]-pos[k+4]),Math.abs(pos[k+1]-pos[k+10]))
        if(rise>1.3||Math.abs(pos[k]-pos[k+3])>6)faces[faceCount++]=j
      }
    }
    for(let j=0;j<sources.length;j++){
      const a=sources[j]
      originals[j].set(a.array.subarray(0,total*a.itemSize))
    }
    // Trim on pylons and lamps projects past the reduced atlas cores.
    for(const f of fixtures)box.union(envelope(f.box,f.matrix.elements,0,.75))
  }
  function show(active,frustum){
    const mask=active?classify(box,frustum,63):-1
    if(mask<0){
      mesh.visible=strips.mesh.visible=false
      return false
    }
    let lo=0,hi=7
    if(frustum){
      while(lo<=hi&&!frustum.intersectsBox(cells[lo].box))lo++
      while(hi>=lo&&!frustum.intersectsBox(cells[hi].box))hi--
    }
    strips.mesh.visible=lo<=hi
    if(lo<=hi)geo.setDrawRange(cells[lo].start*6,(cells[hi].end-cells[lo].start)*6)
    // Keep a single draw for the surviving instances. Repack only changed
    // slots and never upload the matrices on a steady frame.
    for(let i=0;i<24;i++)masks[i]=groups[i].isEmpty()?-1:classify(groups[i],frustum,mask)
    if(cover&&frustum&&lo<=hi&&!cover.full){
      const start=cells[lo].start,end=cells[hi].end
      for(let i=0;i<faceCount&&!cover.full;i++){
        const face=faces[i]
        if(face>=start&&face<end)cover.add(strips.pos,geo.index.array[face*6]*3)
      }
    }
    const occlude=frustum&&cover?.size
    let count=0,first=total,end=0
    for(let i=0;i<total;i++){
      const remaining=masks[groupOf[i]]
      if(remaining<0||remaining&&classify(bounds[i],frustum,remaining)<0)continue
      if(occlude&&cover.hidden(bounds[i]))continue
      if(last[count]!==i){
        first=Math.min(first,count);end=count+1
        last[count]=i
        for(let j=0;j<sources.length;j++){
          const a=sources[j],n=a.itemSize,src=originals[j]
          for(let k=0;k<n;k++)a.array[count*n+k]=src[i*n+k]
        }
      }
      count++
    }
    mesh.count=count;mesh.visible=count>0
    if(end>first)for(const a of sources){
      a.addUpdateRange(first*a.itemSize,(end-first)*a.itemSize)
      a.needsUpdate=true
    }
    return true
  }
  return {begin,finishCell,finish,show}
}
