import {doubleBuffer} from './buffers.js'
import * as T from '../triggerfriends/three.module.min.js'
import {vessels,orbitalHull} from './orbital.js'
import {installations,relayModel} from './relay.js'
import {racer,families} from './fleet.js'
import {cellSurface,charges} from './cells.js'
import {casting} from './foundry.js'

const colors=[
  ['#f4fcff','#1380cb','#afc6db'],
  ['#d3b59f','#fa5916','#875847'],
  ['#b2a1ce','#963eef','#594b6b']
].map(row=>row.map(hex=>new T.Color(hex)))
const shapes=['Block','Door','Slide','Iris','Drone','Cargo','Fan','Bed','Tractor','Trailer',
  'Parcel','Coil','Capsule','Slab','Emitter','Bearing','Girder','Counter','Laser','Rail','Ram','Jump','Shutter','Pipe']
let library
function build(surface){
  const g=surface.finish(new T.Group(),'Master',null).geometry
  g.computeBoundingSphere()
  const {position,normal,uv,uv1,color}=g.attributes
  const palettes=colors.map(()=>color.array.slice())
  for(let i=0;i<color.count;i++){
    const role=-color.getX(i)-1
    if(role>=0)for(let s=0;s<3;s++)colors[s][role].toArray(palettes[s],i*3)
  }
  g.dispose()
  return {position:position.array,normal:normal.array,uv:uv.array,detail:uv1.array,
    palettes,count:position.count,index:g.index.array,sphere:g.boundingSphere}
}
// Partition the existing indexed casting by face centroid once. Retain
// normals, paint roles and UVs at each new boundary. Every triangle
// belongs to exactly one fragment and uses the existing fleet draw.
function fracture(source){
  const groups=[[],[],[],[]],p=source.position
  for(let i=0;i<source.index.length;i+=3){
    const a=source.index[i],b=source.index[i+1],c=source.index[i+2]
    const right=p[a*3]+p[b*3]+p[c*3]>0
    const front=p[a*3+2]+p[b*3+2]+p[c*3+2]>0
    groups[+right+2*front].push(a,b,c)
  }
  return groups.map(ids=>{
    const map=new Map(),vertices=[]
    const index=Uint16Array.from(ids,i=>{
      if(!map.has(i)){map.set(i,vertices.length);vertices.push(i)}
      return map.get(i)
    })
    function copy(array,n=3){
      const data=new Float32Array(vertices.length*n)
      for(let j=0;j<vertices.length;j++)for(let k=0;k<n;k++)data[j*n+k]=array[vertices[j]*n+k]
      return data
    }
    const position=copy(p)
    const sphere=new T.Box3().setFromArray(position).getBoundingSphere(new T.Sphere())
    return {position,index,sphere,count:vertices.length,normal:copy(source.normal),
      uv:copy(source.uv,2),detail:copy(source.detail,2),palettes:source.palettes.map(a=>copy(a))}
  })
}

// Immutable CPU templates are shared across replays and preview canvases.
function masters(){
  if(library)return library
  const entries=new Map()
  for(const [i,name] of families.entries())entries.set(name,[0,1,2,3].map(l=>build(racer(i,l))))
  for(const [list,create] of [[vessels,orbitalHull],[installations,relayModel]])for(const name of list){
    const low=build(create(name,0))
    const levels=[low,low,build(create(name,1)),build(create(name,2))]
    levels.orbital=true
    entries.set(name,levels)
  }
  for(const id of shapes){
    const low=build(casting(id,1)),high=build(casting(id,2))
    entries.set(id,[low,low,high,high])
    // Subassemblies that are already separating reuse the mid-distance
    // casting, including on the nearest frame of a handheld collision.
    entries.set(id+'#lo',Array(4).fill(low))
  }
  for(const id of [...families,'Cargo','Drone','Block','Shutter','Jump','Slide','Iris','Door','Pipe','Slab','Trailer','Girder']){
    const pieces=fracture(entries.get(id)[1])
    for(let i=0;i<4;i++)entries.set(id+'#'+i,Array(4).fill(pieces[i]))
  }
  for(const charge of Object.values(charges))charge.parts.forEach((name,layer)=>{
    const levels=[0,1,2,3].map(lod=>lod===0&&layer?null:build(cellSurface(charge,layer,lod)))
    levels.cell=true
    entries.set(name,levels)
  })
  return library=entries
}

// One indexed draw for all visible machinery. Reuse fixed storage, write
// only visible ranges and rebase before the conversion to Float32.
export function inventory(world,kit){
  const stock=masters(),geo=new T.BufferGeometry(),capacity=kit.mobile?32768:49152
  function buffer(name,n){
    const a=new T.BufferAttribute(new Float32Array(capacity*n),n).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name,a)
    return a.array
  }
  const pos=buffer('position',3),normal=buffer('normal',3),uv=buffer('uv',2),detail=buffer('uv1',2),color=buffer('color',3)
  const indices=new Uint16Array(capacity*6)
  geo.setIndex(new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage))
  const streams=Object.values(geo.attributes)
  const buffers=kit.mobile?doubleBuffer(geo):null
  const mesh=new T.Mesh(geo,kit.parts.inventory||kit.parts.skin)
  mesh.frustumCulled=false;mesh.name='Obstacle fleet';world.add(mesh)
  const queue=Array.from({length:256},()=>({matrix:new T.Matrix4(),sphere:new T.Sphere()}))
  const m=new T.Matrix4(),nm=new T.Matrix3()
  let size=0,limit=3,sector=0,submitted=0
  function begin(compact,mobile){
    size=0;submitted=0;limit=compact?1:mobile?2:3;sector=0
  }
  function place(id,matrix,d){
    const choices=stock.get(id)
    if(!choices)return false
    // Reserve the handheld's closest machinery detail for the last
    // 30 metres. Traffic keeps its intermediate silhouette up to 80 m.
    const cap=limit===2&&d>30&&choices[0]===choices[1]?1:limit
    let l=Math.min(cap,d>(choices.cell?150:180)?0:d>80?1:d>30?2:3)
    if(!choices[l]?.count)return true
    // Orbital scenery is submitted after the racing objects. A busy grid
    // may omit a flyby, but it never displaces a hazard or a collectible.
    if(choices.orbital){
      while(l>0&&submitted+choices[l].count>capacity)l--
      if(submitted+choices[l].count>capacity||size>=queue.length)return true
    }
    const item=queue[size++]
    if(!item)throw Error('VECTOR FALL obstacle queue')
    item.shape=choices[l];item.low=choices[0]||choices[1];item.sector=sector
    submitted+=item.shape.count
    item.matrix.copy(matrix)
    item.sphere.copy(item.shape.sphere).applyMatrix4(matrix)
    return true
  }
  function finish(shift,frustum){
    // Gates arrive in course order. On a densely occupied fork prefer
    // simpler distant casings over dropping a vehicle or its warnings.
    for(let i=size-1;i>=0&&submitted>capacity;i--){
      const item=queue[i]
      submitted-=item.shape.count-item.low.count
      item.shape=item.low
      item.sphere.copy(item.low.sphere).applyMatrix4(item.matrix)
    }
    let vertices=0,count=0
    for(let j=0;j<size;j++){
      const item=queue[j]
      if(frustum&&!frustum.intersectsSphere(item.sphere))continue
      const a=item.shape
      if(vertices+a.count>capacity)throw Error('VECTOR FALL obstacle vertices')
      m.multiplyMatrices(shift,item.matrix);nm.getNormalMatrix(m)
      // Poses are affine. All fragments have uniform absolute scale, so
      // normalize the normal matrix once instead of every transformed vertex.
      const e=m.elements,n=nm.elements,p=a.position,b=a.normal
      const sx=n[0]**2+n[1]**2+n[2]**2,sy=n[3]**2+n[4]**2+n[5]**2,sz=n[6]**2+n[7]**2+n[8]**2
      const uniform=sx>0&&Math.abs(sx-sy)+Math.abs(sx-sz)<sx*1e-6
      const factor=uniform?1/Math.sqrt(sx):1
      for(let i=0,o=vertices*3;i<p.length;i+=3,o+=3){
        const x=p[i],y=p[i+1],z=p[i+2]
        pos[o]=e[0]*x+e[4]*y+e[8]*z+e[12]
        pos[o+1]=e[1]*x+e[5]*y+e[9]*z+e[13]
        pos[o+2]=e[2]*x+e[6]*y+e[10]*z+e[14]
        const u=b[i],v=b[i+1],w=b[i+2]
        const nx=n[0]*u+n[3]*v+n[6]*w,ny=n[1]*u+n[4]*v+n[7]*w,nz=n[2]*u+n[5]*v+n[8]*w
        const norm=uniform?factor:1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
        normal[o]=nx*norm;normal[o+1]=ny*norm;normal[o+2]=nz*norm
      }
      color.set(a.palettes[item.sector],3*vertices)
      uv.set(a.uv,2*vertices);detail.set(a.detail,2*vertices)
      for(let i=0;i<a.index.length;i++)indices[count++]=vertices+a.index[i]
      vertices+=a.count
    }
    mesh.visible=count>0
    geo.setDrawRange(0,count)
    if(!count)return
    for(const a of streams){
      a.clearUpdateRanges();a.addUpdateRange(0,vertices*a.itemSize);a.needsUpdate=true
    }
    geo.index.clearUpdateRanges();geo.index.addUpdateRange(0,count);geo.index.needsUpdate=true
    buffers?.publish(mesh,vertices)
  }
  return {place,begin,finish,dispose(){buffers?.close()},district:s=>{sector=s}}
}
