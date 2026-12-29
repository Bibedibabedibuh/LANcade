// The race already supplies the world positions to the host. Pick a shot at
// HUD frequency, without sending extra positions or trusting viewer inputs.
export function direct(race,poses){
  const active=race.players.filter(p=>!p.dnf&&!p.outAt&&!p.finish&&p.online!==false)
    .sort((a,b)=>a.rank-b.rank)
  const current=active.find(p=>p.slot===race.camera)
  if(current&&race.elapsed<race.holdUntil)return
  let best=Infinity,subject
  for(let i=1;i<active.length;i++){
    const a=active[i-1],b=active[i]
    if(a.rank==null||a.laps!==b.laps||b.rank!==a.rank+1||a.bot!=null&&b.bot!=null)continue
    // Each car has a body and four wheels, eight int32s per pose.
    const x=a.slot*160,y=b.slot*160
    if(poses.length<Math.max(x,y)+16)continue
    const delta=k=>poses.readInt32LE(x+k)-poses.readInt32LE(y+k)
    const gap=Math.hypot(delta(4),delta(8),delta(12))
    if(gap>580||Math.abs(delta(8))>90)continue
    const cost=gap*(a.team&&a.team===b.team?2:1)*(b.laps===2?.8:1)
    if(cost<best){
      best=cost
      subject=b
    }
  }
  // With no duel in sight, rotate through active humans in race order.
  const humans=active.filter(p=>p.bot==null)
  const field=humans.length?humans:active
  const next=subject??field[(field.indexOf(current)+1)%field.length]
  race.camera=next?.slot
  race.holdUntil=race.elapsed+(subject?4200:6000)
}
