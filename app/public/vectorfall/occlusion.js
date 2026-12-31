import * as T from '../triggerfriends/three.module.min.js'

// Build a small set of shadow volumes from actual opaque wall, bridge and
// facade quads. Never assume that the full span of a tunnel is solid.
// All tests use absolute track space, as do the section bounds.
export function blockers(){
  const eye=new T.Vector3(),forward=new T.Vector3()
  const corners=Array.from({length:4},()=>new T.Vector3())
  const cones=Array.from({length:10},()=>Array.from({length:5},()=>new T.Plane()))
  let count=0
  function begin(camera,stage){
    count=0
    eye.copy(camera.position).sub(stage.position)
    camera.getWorldDirection(forward)
  }
  function add(pos,i){
    if(count===cones.length)return
    let far=0
    for(let k=0;k<4;k++){
      const v=corners[k].fromArray(pos,i+3*k).sub(eye)
      const depth=v.dot(forward)
      if(depth<1||depth>55)return
      far=Math.max(far,depth)
    }
    const planes=cones[count]
    // A convex projected quad covers both triangles. Reject folds, slivers
    // and edge-on faces. Require the candidate beyond its farthest corner.
    for(let k=0;k<4;k++){
      const p=planes[k],n=p.normal
      n.crossVectors(corners[k],corners[(k+1)%4]).normalize()
      if(n.dot(corners[(k+2)%4])<0)n.negate()
      if(n.dot(corners[(k+2)%4])<.28||n.dot(corners[(k+3)%4])<.28)return
      p.constant=-n.dot(eye)
    }
    planes[4].normal.copy(forward)
    planes[4].constant=-eye.dot(forward)-far
    count++
  }
  function hidden(box){
    const {min:a,max:b}=box
    next:for(let i=0;i<count;i++){
      const planes=cones[i]
      for(let j=4;j>=0;j--){
        const p=planes[j],{x,y,z}=p.normal
        if(!(x*(x<0?b.x:a.x)+y*(y<0?b.y:a.y)+z*(z<0?b.z:a.z)+p.constant>=.12))continue next
      }
      return true
    }
    return false
  }
  return {begin,add,hidden,get full(){return count===cones.length},get size(){return count}}
}
