import * as T from '../triggerfriends/three.module.min.js'
import {debrisOffset,nacelleOffset} from './inertia.js'
import {fall,clamp,smooth} from './rules.js'

// Rear panels are independent vertex islands within the existing hull draw.
// Only the two small affected ranges ever move. No per-frame geometry builds.
export function breakaway(body,wings,turbines,pods=[],canopy){
  const g=body.geometry,{position,normal}=g.attributes
  const v=new T.Vector3(),rotation=new T.Euler(),spin=new T.Quaternion(),offset=new T.Vector3()
  let previous=0,side=0,u=0,repair=0
  let exploded=false,coasting=null,fade=1
  for(const w of [...wings,...pods]){
    const g=pods.includes(w)?turbines.geometry:body.geometry
    const {position,normal}=g.attributes
    w.pos=position.array.slice(w.first,w.end)
    w.norm=normal.array.slice(w.first,w.end)
    w.pivot=new T.Box3().setFromArray(w.pos).getCenter(new T.Vector3())
    w.indices=g.index.array.slice(w.start,w.start+w.count)
  }
  function panel(w,detach,hide,g=body.geometry){
    const {position,normal}=g.attributes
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
      }else if(coasting){
        const engine=g!==body.geometry
        // Dense nacelles fall earlier and outpace the light wing skins.
        if(engine)nacelleOffset(offset,coasting,s)
        else debrisOffset(offset,coasting,s*5.7,2.86+s*.48,.076+.023*s,.23)
        spin.setFromEuler(rotation.set(5*u,s*3*u,-s*8*u))
      }else{
        offset.set(s*(4*u+1.25*u*u),(s>0?5:4)*u-9*u*u,2.9*u)
        spin.setFromEuler(rotation.set(5*u,s*3*u,-s*8*u))
      }
      for(let j=0;j<w.pos.length;j+=3){
        v.fromArray(w.pos,j).sub(w.pivot).multiplyScalar(fade).applyQuaternion(spin).add(w.pivot).add(offset).toArray(position.array,w.first+j)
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
  // Crumple the actual nose and lower rails. Save the original vertices
  // once and always restore the cached airframe after a repair or seek.
  const surfaces=[]
  if(turbines)for(const [mesh,end] of [[body,wings[0].first],[turbines,pods[0].first]]){
    const attr=mesh.geometry.attributes.position
    surfaces.push({attr,rest:attr.array.slice(0,end)})
  }
  let bent=0,zone=null,loose=0
  function damageShape(p,t){
    const scar=p.scar
    const recovering=scar&&p.repairAt>=scar.at
    const life=scar?1-(recovering?smooth(clamp((t-p.repairAt)/20,0,1)):0):0
    const next=scar?.zone
    const depth=next==='keel'||next==='nose'?life:0
    if(bent!==depth||depth&&zone!==next){
      for(const {attr,rest} of surfaces){
        attr.array.set(rest)
        for(let i=0;i<rest.length;i+=3){
          const z=rest[i+2]
          if(next==='nose'&&z< -3.2){
            const fold=depth*(-3.2-z)
            attr.array[i]+=fold*.14*scar.side
            attr.array[i+1]-=fold*.13
            attr.array[i+2]+=fold*.55
          }else if(next==='keel'&&rest[i+1]<-.19)attr.array[i+1]+=depth*.115
        }
        attr.addUpdateRange(0,rest.length);attr.needsUpdate=true
      }
    }
    bent=depth;zone=next
    loose=life?scar.side:0
    return life
  }
  function update(p,t,motion,loss){
    if(!loss&&!p.scar&&!p.crash&&!previous&&!exploded&&!bent&&p.exit==null)return false
    if(turbines){
      turbines.geometry.attributes.position.clearUpdateRanges()
      turbines.geometry.attributes.normal.clearUpdateRanges()
    }
    position.clearUpdateRanges();normal.clearUpdateRanges()
    const life=damageShape(p,t)
    const split=!!(loss&&loss.age>=2.4&&loss.age<(loss.travel&&loss.fatal?59:38)&&motion)
    coasting=split&&loss.fatal&&loss.travel?loss:null
    fade=coasting?1-smooth(clamp((loss.age-47)/12,0,1)):1
    if(split||exploded){
      const g=turbines.geometry
      const a=coasting?1.52*-Math.expm1(-1.6*loss.splitTime):split?clamp((loss.age-4.8)/34,0,1):0
      g.setDrawRange(split?pods[0].start:0,Infinity)
      u=a*.78
      repair=0
      for(const pod of pods)panel(pod,split,false,g)
      const b=coasting?a:split?clamp((loss.age-2.4)/35,0,1):0
      if(coasting)debrisOffset(canopy.position,coasting,-3.3,3.98,.134,.21)
      else canopy.position.set(-b*2.7,b*(7-10*b),b*3.1)
      canopy.scale.setScalar(fade)
      canopy.rotation.set(b*6,-b*4,b*5)
      exploded=split
    }
    const fatal=split||!loss&&p.exit!=null&&p.brokenGate!=null&&!fall(p.cause)&&p.reason!=='drone'
    const age=split?loss.age-2.4:t-(fatal?p.exit:p.crash?.at)
    side=split?2:age>=0&&age<(fatal?34:100)?(fatal?2:p.crash.side):0
    const legacy=p.hits==null&&!p.scar
    if(!fatal&&!legacy)side=life?loose:0
    if(!side&&!previous)return false
    if((previous===2)!==(side===2)){
      for(const o of body.parent.children)if(!o.isInstancedMesh&&o!==body)o.visible=side!==2
      // Keep the wings in their original draw. In a shaft the canopy and
      // detached engines also remain visible until the debris expires.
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
    if(split)canopy.visible=turbines.visible=true
    previous=side
    u=coasting?1.42*-Math.expm1(-1.82*coasting.splitTime):motion?clamp((!fatal&&p.scar?t-p.scar.at:age)/(split?36:34),0,1):1
    repair=p.scar&&!fatal&&life<1?life:legacy&&motion&&side&&age>=88?1-smooth((age-88)/12):0
    for(const w of wings){
      const detach=side===2||side===w.side&&(legacy||zone==='wing')
      panel(w,detach,!!(detach&&u===1&&!repair&&!coasting))
    }
    return side===2&&motion
  }
  const middle=g.index.array.slice(wings[0].start+wings[0].count,wings[1].start)
  function fitting(matrix,i){
    if(!side||side!==(i%2?1:-1))return false
    if(repair)return false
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
