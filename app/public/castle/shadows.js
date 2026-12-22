// The imported shadow consists of isolated black dots, some doubled by
// nearest-neighbour scaling. Leave dark outlines and interior details intact.
export function cleanAtlas(src){
 const cv=document.createElement('canvas')
 cv.width=src.width;cv.height=src.height
 const c=cv.getContext('2d')
 c.drawImage(src,0,0)
 const pixels=c.getImageData(0,0,cv.width,cv.height)
 const p=pixels.data,w=cv.width,seen=new Uint8Array(w*cv.height)
 const dark=k=>p[k*4+3]===255&&p[k*4]<=28&&p[k*4]===p[k*4+1]&&p[k*4]===p[k*4+2]
 const offsets=[-1,1,-w,w]
 for(let k=0;k<seen.length;k++){
  if(seen[k]||!dark(k))continue
  const group=[k]
  seen[k]=1
  let open=0
  for(const a of group)for(const step of offsets){
   const b=a+step
   if(!p[b*4+3])open++
   else if(!seen[b]&&dark(b)&&p[a*4]===p[b*4]){group.push(b);seen[b]=1}
  }
  if(group.length>4)continue
  if(open>=group.length+1){
   for(const a of group)p[a*4+3]=0
  }else if(!p[k*4]){
   // The checkerboard also continues over opaque foundation soil. Restore
   // the local ground colour instead of punching holes into the foundation.
   let sample=-1,neighbors=0
   for(const a of group)for(const step of offsets){
    const b=a+step
    if(p[b*4+3]&&!dark(b)){sample=b;neighbors++}
   }
   if(neighbors>=group.length+1)for(const a of group)p.copyWithin(a*4,sample*4,sample*4+4)
  }
 }
 c.putImageData(pixels,0,0)
 return cv
}

const cache=new WeakMap()
export function castShadow(c,img,sx,sy,size,x,y,width){
 let pages=cache.get(img)
 if(!pages)cache.set(img,pages=new Map())
 const key=sy*img.width+sx
 if(!pages.has(key)){
  // Shear the silhouette towards the back left, anchored near the base.
  // Cache the penumbra at sprite resolution, independent of player colour.
  const mask=document.createElement('canvas'),shade=document.createElement('canvas')
  mask.width=shade.width=size*2;mask.height=shade.height=size
  const g=mask.getContext('2d'),s=shade.getContext('2d')
  g.setTransform(1,0,.62,.48,size*.5-.62*size*.85,size*.85*.52)
  g.drawImage(img,sx,sy,size,size,0,0,size,size)
  g.resetTransform()
  g.globalCompositeOperation='source-in'
  g.fillStyle='#100e1d';g.fillRect(0,0,mask.width,size)
  s.filter='blur(2px)'
  s.drawImage(mask,0,0)
  pages.set(key,shade)
 }
 c.save()
 c.globalAlpha*=.43
 c.drawImage(pages.get(key),Math.round(x-width),Math.round(y),width*2,width)
 c.restore()
}
