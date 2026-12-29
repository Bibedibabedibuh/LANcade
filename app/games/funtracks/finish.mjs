// Keep just the last crossing and the closest photo. The snapshot is taken
// when the first car of the pair crosses, even if the second arrives later.
export function crossings(r,s,arrivals){
  if(!arrivals.length||!s.poses||s.poses.length<160*r.players.length)return
  const shot={poses:Buffer.from(s.poses),frame:r.frames}
  for(const p of arrivals.sort((a,b)=>a.finish-b.finish||a.slot-b.slot)){
    const prev=r.crossing
    if(prev){
      const gap=p.finish-prev.finish
      if(gap>=0&&gap<200&&gap<(r.photo?.gap??Infinity)){
        r.photo={slots:[prev.slot,p.slot],gap}
        r.shot=prev.shot
      }
    }
    r.crossing={slot:p.slot,finish:p.finish,shot}
  }
}
