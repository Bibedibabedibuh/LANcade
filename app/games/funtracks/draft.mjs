// Run once per 28 ms physics step, never on a client or a display clock.
// World +Y points up. Body yaw is in tenths of a degree and zero faces +X.
const AIR=1,SKID=2,BRAKE=4,BOOST=8,HIT=16,DROWNED=32,THROTTLE=64,RECOVERY=128
const OUT=16,REQUEST_BRAKE=8,REQUEST_BOOST=64
export function draftStep(levels,cars,poses,keys){
  const field=cars.map((car,i)=>{
    const at=i*160,flags=poses.readUInt32LE(at+28)
    if(keys[i]&OUT||car.place||car.speed<65||flags&(AIR|SKID|HIT|DROWNED|RECOVERY))return null
    const yaw=poses.readInt32LE(at+20)*Math.PI/1800
    return {x:poses.readInt32LE(at+4),y:poses.readInt32LE(at+8),z:poses.readInt32LE(at+12),
      dx:Math.cos(yaw),dz:Math.sin(yaw),flags,segment:poses.readInt32LE(at+92)}
  })
  for(const [i,p] of field.entries()){
    if(!p||!(p.flags&THROTTLE)||p.flags&(BRAKE|BOOST)||keys[i]&(REQUEST_BRAKE|REQUEST_BOOST)||cars[i].speed>=205){
      levels[i]=0
      continue
    }
    let best=0
    for(const lead of field){
      if(!lead||lead===p||lead.dx*p.dx+lead.dz*p.dz<.966)continue
      const diff=Math.abs(lead.segment-p.segment)
      if(Math.min(diff,1000-diff)>45)continue
      const x=lead.x-p.x,z=lead.z-p.z
      const along=x*lead.dx+z*lead.dz
      if(along<62||along>385||Math.abs(lead.y-p.y)>30+.13*along)continue
      const lateral=Math.abs(z*lead.dx-x*lead.dz)/(33+.055*along)
      if(lateral>=1)continue
      const strength=Math.min(1,(385-along)/245)*(1-lateral*lateral)
      best=Math.max(best,Math.round(strength*100))
    }
    // A single strongest wake, about 0.7 s to build, 0.45 s to pull out.
    levels[i]=Math.max(levels[i]-6,Math.min(best,levels[i]+4))
  }
  return levels
}
