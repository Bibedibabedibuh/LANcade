// Tidewater d759f55, crates/sim/src/acquire.rs: attack band first,
// then a type priority less a squared distance penalty. Castle Wars moves
// continuously, so keep the fractional part of a 32 px terrain cell.
const priority=[2,3,3,4,4,4]
export function acquire(w,u,sight=u.range){
  let best,score=-Infinity
  const square=sight*sight,reach=u.range*u.range
  for(const v of w.units){
    if(!v.hp||v.team===u.team)continue
    const dx=v.x-u.x,dy=v.y-u.y,d2=dx*dx+dy*dy
    const retaliate=v.id===u.attacker&&w.tick<u.retaliateUntil&&d2<=360*360
    if(d2>square&&!retaliate)continue
    // Do not chase a valuable back-line unit through a front line in reach.
    // Once engaged, small formation shifts should not switch the target.
    const threat=d2<=reach?100:0
    const reply=retaliate?40:0
    const focus=v.id===u.focus?2:0
    const value=threat+priority[v.kind]+reply+focus-d2/(4*32*32)
    if(value>score||value===score&&v.id<best.id){best=v;score=value}
  }
  u.focus=best?.id
  return best
}
