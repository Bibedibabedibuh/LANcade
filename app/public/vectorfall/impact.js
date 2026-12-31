import * as T from '../triggerfriends/three.module.min.js'
import {fall,clamp,smooth} from './rules.js'

// Rear panels are independent vertex islands within the existing hull draw.
// Only the two small affected ranges ever move. No per-frame geometry builds.
export function breakaway(body,wings){
  const g=body.geometry,{position,normal}=g.attributes
  const v=new T.Vector3(),rotation=new T.Euler(),spin=new T.Quaternion(),offset=new T.Vector3()
  let previous=0,side=0,u=0,repair=0
  for(const w of wings){
    w.pos=position.array.slice(w.first,w.end)
    w.norm=normal.array.slice(w.first,w.end)
    w.pivot=new T.Box3().setFromArray(w.pos).getCenter(new T.Vector3())
    w.indices=g.index.array.slice(w.start,w.start+w.count)
  }
  function panel(w,detach,hide){
    if(!!w.hidden!==hide){
      if(hide)g.index.array.fill(w.indices[0],w.start,w.start+w.count)
      else g.index.array.set(w.indices,w.start)
      w.hidden=hide
      g.index.addUpdateRange(w.start,w.count);g.index.needsUpdate=true
    }
    if(hide||(!detach&&!w.moved))return
    const s=w.side
    if(detach){
      if(repair){
        offset.set(s*.32*repair,-.42*repair,.3*repair)
        spin.setFromEuler(rotation.set(0,0,s*.49*repair))
      }else{
        offset.set(s*(4*u+1.25*u*u),(s>0?5:4)*u-9*u*u,2.9*u)
        spin.setFromEuler(rotation.set(5*u,s*3*u,-s*8*u))
      }
      for(let j=0;j<w.pos.length;j+=3){
        v.fromArray(w.pos,j).sub(w.pivot).applyQuaternion(spin).add(w.pivot).add(offset).toArray(position.array,w.first+j)
        v.fromArray(w.norm,j).applyQuaternion(spin).toArray(normal.array,w.first+j)
      }
    }else{
      position.array.set(w.pos,w.first);normal.array.set(w.norm,w.first)
    }
    w.moved=detach
    for(const a of [position,normal]){
      a.addUpdateRange(w.first,w.end-w.first)
      a.needsUpdate=true
    }
  }
  function update(p,t,motion){
    const fatal=p.exit!=null&&p.brokenGate!=null&&!fall(p.cause)&&p.reason!=='drone'
    const age=t-(fatal?p.exit:p.crash?.at)
    side=age>=0&&age<(fatal?34:100)?(fatal?2:p.crash.side):0
    if(!side&&!previous)return false
    if((previous===2)!==(side===2)){
      for(const o of body.parent.children)if(!o.isInstancedMesh&&o!==body)o.visible=side!==2
      // Only the two flying panels survive the fireball.
      if(side===2){
        g.setDrawRange(wings[0].start,wings[1].start+wings[1].count-wings[0].start)
        const start=wings[0].start+wings[0].count,end=wings[1].start
        g.index.array.fill(0,start,end)
        g.index.needsUpdate=true
      }else{
        g.setDrawRange(0,Infinity)
        g.index.array.set(middle,wings[0].start+wings[0].count)
        g.index.needsUpdate=true
      }
      g.index.clearUpdateRanges()
      g.index.addUpdateRange(wings[0].start+wings[0].count,middle.length)
    }
    previous=side
    u=motion?clamp(age/34,0,1):1
    repair=motion&&side&&age>=88?1-smooth((age-88)/12):0
    for(const a of [position,normal])a.clearUpdateRanges()
    for(const w of wings){
      const detach=side===2||side===w.side
      panel(w,detach,!!(detach&&u===1&&!repair))
    }
    return side===2&&motion
  }
  const middle=g.index.array.slice(wings[0].start+wings[0].count,wings[1].start)
  function fitting(matrix,i){
    if(!side||side!==(i%2?1:-1))return false
    if(u===1)return true
    const a=matrix.elements,k=1.6+i*.24+Math.abs(a[14])*.49
    spin.setFromEuler(rotation.set(u*k*3,side*u*5,-side*u*4))
    offset.set(a[12]+side*k*u,a[13]+u*(k*2-10*u),a[14]+u*(4-i*.38))
    v.setFromMatrixScale(matrix)
    matrix.compose(offset,spin,v)
    return false
  }
  return {update,fitting}
}
