import * as T from '../triggerfriends/three.module.min.js'

// The ground is drawn in world coordinates at each level, never enlarged from
// the overview. At most three tiles along either axis can intersect this view.
export function tileWindow({x,y,width,height,cs,sn}){
 const w=Math.abs(cs)*width+Math.abs(sn)*height
 const h=Math.abs(sn)*width+Math.abs(cs)*height
 const size=Math.max(16,2**Math.ceil(Math.log2(Math.max(w,h)/2)))
 return {size,left:Math.floor((x-w/2)/size),right:Math.floor((x+w/2)/size),
  top:Math.floor((y-h/2)/size),bottom:Math.floor((y+h/2)/size)}
}

export function groundTiles(base,width,paint,plane){
 const group=new T.Group()
 group.add(base)
 // A border on all sides supplies neighbouring texels to mipmaps and
 // anisotropic filtering. The drawable inner region is exactly 1024 pixels.
 const pixels=1024,pad=8,edge=pixels+2*pad
 const tiles=Array.from({length:9},()=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=edge
  const c=canvas.getContext('2d')
  const mesh=plane(c,1,0)
  mesh.visible=false
  const map=mesh.material.map
  map.repeat.setScalar(pixels/edge)
  map.offset.setScalar(pad/edge)
  group.add(mesh)
  return {c,mesh,map}
 })
 group.updateGround=cam=>{
  const {size,left,right,top,bottom}=tileWindow(cam)
  base.visible=pixels/size<=base.material.map.image.width/width
  for(const slot of tiles)slot.mesh.visible=false
  if(base.visible)return
  for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
   const x=(i+.5)*size,y=(j+.5)*size
   if(Math.max(Math.abs(x),Math.abs(y))>(width+size)/2)continue
   const slot=tiles[((i%3+3)%3)*3+(j%3+3)%3]
   const {mesh,c,map}=slot
   mesh.visible=true
   if(slot.size===size&&slot.x===x&&slot.y===y)continue
   Object.assign(slot,{size,x,y})
   mesh.scale.set(size,1,size);mesh.position.set(x,0,y)
   const scale=pixels/size
   c.clearRect(0,0,edge,edge)
   c.save()
   c.setTransform(scale,0,0,scale,pad-i*pixels,pad-j*pixels)
   c.beginPath();c.rect(-width/2,-width/2,width,width);c.clip()
   paint(c,x,y,edge/scale/2)
   c.restore()
   map.needsUpdate=true
  }
 }
 return group
}
