import * as T from '../triggerfriends/three.module.min.js'

// One transferable slab per layer. Vertex streams are packed in GPU order,
// transforms in per-instance order. Fixture transforms retain Float64 precision.
function streams(strips,batch){
  const g=strips.mesh.geometry.attributes,m=batch.mesh
  return {panels:[g.position,g.uv,g.color,g.vfFloor,g.vfCast],
    instances:[m.instanceMatrix,m.instanceColor,m.geometry.attributes.cell]}
}
export function layerWriter(strips,batch,fixtures){
  const {panels,instances}=streams(strips,batch)
  const tiers=new Int8Array(instances[0].count),ends=new Uint16Array(27)
  function endCell(i){
    const k=(i+1)*3
    ends[k]=strips.count;ends[k+1]=batch.mesh.count;ends[k+2]=fixtures.length
  }
  function pack(base,buffer){
    const n=strips.count,m=batch.mesh.count,h=fixtures.length
    const bytes=56+h*136+n*220+m*85
    if(!buffer||buffer.byteLength<bytes)buffer=new ArrayBuffer(Math.ceil(bytes/8192)*8192)
    const cells=new Uint16Array(buffer,0,27)
    cells.set(ends)
    const transforms=new Float64Array(buffer,56,h*17),ids=[]
    for(let i=0;i<h;i++){
      const f=fixtures[i]
      ids.push(f.id);transforms[i*17]=f.z;transforms.set(f.matrix.elements,i*17+1)
    }
    let at=56+h*136
    const vertices=panels.map(a=>{
      const v=new a.array.constructor(buffer,at,n*4*a.itemSize)
      v.set(a.array.subarray(0,v.length));at+=v.byteLength
      return v
    })
    const parts=instances.map(a=>{
      const v=new Float32Array(buffer,at,m*a.itemSize)
      v.set(a.array.subarray(0,v.length));at+=v.byteLength
      return v
    })
    const levels=new Int8Array(buffer,at,m)
    if(base)levels.set(tiers.subarray(0,m))
    else levels.fill(-1)
    return {buffer,cells,transforms,ids,vertices,parts,levels}
  }
  return {begin(){tiers.fill(-1)},tier(first,level){tiers.fill(level,first,batch.mesh.count)},endCell,pack}
}

// Road vertices stay resident. Only the changing overlay and draw indices
// are uploaded on an LOD transition. Preserve the old cell-by-cell draw
// order, including coplanar surfaces, billboard impostors and lane shadows.
export function layerReader(strips,batch,fixtures,visibility){
  const {panels,instances}=streams(strips,batch)
  const index=strips.mesh.geometry.index,pool=[]
  let cursor=0
  function upload(a,first,size){
    if(!size)return
    a.clearUpdateRanges();a.addUpdateRange(first,size);a.needsUpdate=true
  }
  function append(layer,cell,offset,detail){
    const k=cell*3,limits=layer.cells,first=limits[k]+offset,end=limits[k+3]+offset
    const indices=index.array
    for(let p=first*4;p<end*4;p+=4){
      indices[cursor++]=p;indices[cursor++]=p+1;indices[cursor++]=p+2
      indices[cursor++]=p;indices[cursor++]=p+2;indices[cursor++]=p+3
    }
    let count=batch.mesh.count
    for(let i=limits[k+1];i<limits[k+4];i++){
      if(layer.levels[i]>detail)continue
      for(let j=0;j<3;j++){
        const a=instances[j],v=layer.parts[j],n=a.itemSize
        for(let l=0;l<n;l++)a.array[count*n+l]=v[i*n+l]
      }
      count++
    }
    batch.mesh.count=count
    for(let i=limits[k+2];i<limits[k+5];i++){
      const out=pool[fixtures.length]??={matrix:new T.Matrix4(),box:new T.Box3()}
      out.z=layer.transforms[17*i];out.id=layer.ids[i]
      out.matrix.fromArray(layer.transforms,i*17+1)
      fixtures.push(out)
    }
  }
  return function install(base,extra,detail,retain){
    const n=base.cells[24]
    if(n+extra.cells[24]>strips.max)throw Error('VECTOR FALL layer budget')
    cursor=0;fixtures.length=0;batch.mesh.count=0;visibility.begin()
    for(let j=0;j<panels.length;j++){
      const a=panels[j],offset=n*4*a.itemSize
      if(!retain)a.array.set(base.vertices[j])
      a.array.set(extra.vertices[j],offset)
      const first=retain?offset:0
      upload(a,first,offset+extra.vertices[j].length-first)
    }
    for(let i=0;i<8;i++){
      append(base,i,0,detail)
      append(extra,i,n,1)
      strips.count=cursor/6
      visibility.finishCell(i,base.cells,extra.cells,n,retain)
    }
    if(batch.mesh.count>instances[0].count)throw Error('VECTOR FALL instance budget')
    upload(index,0,cursor)
    strips.mesh.geometry.setDrawRange(0,cursor)
    batch.finish();visibility.finish()
  }
}
