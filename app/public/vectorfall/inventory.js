import {doubleBuffer} from './buffers.js'
import * as T from '../triggerfriends/three.module.min.js'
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
// Immutable CPU templates are shared across replays and preview canvases.
function masters(){
  if(library)return library
  const entries=new Map()
  for(const [i,name] of families.entries())entries.set(name,[0,1,2,3].map(l=>build(racer(i,l))))
  for(const id of shapes){
    const low=build(casting(id,1)),high=build(casting(id,2))
    entries.set(id,[low,low,high,high])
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
  const m=new T.Matrix4(),nm=new T.Matrix3(),point=new T.Vector3()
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
    const l=Math.min(cap,d>(choices.cell?150:180)?0:d>80?1:d>30?2:3)
    if(!choices[l])return true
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
      for(let i=0;i<a.count;i++){
        point.fromArray(a.position,3*i).applyMatrix4(m).toArray(pos,3*(vertices+i))
        point.fromArray(a.normal,3*i).applyMatrix3(nm).normalize().toArray(normal,3*(vertices+i))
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
