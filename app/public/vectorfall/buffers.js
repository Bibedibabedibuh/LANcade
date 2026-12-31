import * as T from '../triggerfriends/three.module.min.js'

// Two GPU stores, one CPU staging area. Use only for indexed streams that
// rewrite every live vertex each frame. Retained road attributes must never
// rotate: their partial updates depend on the preceding contents.
export function doubleBuffer(source){
  const next=new T.BufferGeometry()
  const alias=a=>new T.BufferAttribute(a.array,a.itemSize,a.normalized).setUsage(T.StreamDrawUsage)
  for(const [key,a] of Object.entries(source.attributes))next.setAttribute(key,alias(a))
  next.setIndex(alias(source.index))
  const fields=Object.values(next.attributes)
  let current=source
  function upload(a,n){
    a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
  }
  return {
    publish(mesh,vertices){
      current=current===source?next:source
      if(current===next){
        next.setDrawRange(source.drawRange.start,source.drawRange.count)
        for(const a of fields)upload(a,vertices)
        upload(next.index,source.drawRange.count)
      }
      mesh.geometry=current
    },
    close(){(current===source?next:source).dispose()}
  }
}
