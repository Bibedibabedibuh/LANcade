export const lanAwards=[15,12,10,9,8,7,6,5,4,3,2,1]

export function deadline(road,balloons,timeTrial,settings){
  if(road.arena)return balloons?null:90*60
  return timeTrial?null:Math.ceil(60*(60+road.length*settings.laps/13))
}

export function gridOffset(road,roster){
  // A three-wide LAN grid on a bend can put its outer seat beyond
  // the stripe. Move the entire formation back together in that case.
  let setback=5
  if(road.art.finish&&!road.arena&&!road.art.grid){
    const flip=road.mirror?-1:1
    const across=(_,i)=>{
      const pos=road.safe(-setback-Math.floor(i/3)*5,(i%3-1)*4.5*flip)
      return 512+pos.y*flip/.4<road.art.finish[1]
    }
    while(setback<60&&roster.some(across))setback+=5
  }
  return setback
}

export function afterFinish(r,p,tick){
  // The LAN grace period starts with the first human finisher.
  // A faster GP rival must not cut off the last human's fifth lap.
  if(!['cup','series'].includes(r.settings.mode)||p.bot==null||!r.players.some(q=>q.bot==null&&!q.dnf))
    r.end=Math.min(r.end??Infinity,tick+1200)
}
