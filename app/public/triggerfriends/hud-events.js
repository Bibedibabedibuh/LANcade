// The server supplies only the watched player's inventory and damage.
// Retain visual transitions for that perspective and round alone.
export function hudHistory(old,next,history){
  const me=next.players.find(p=>p.id===next.watching)
  const before=old?.players.find(p=>p.id===next.watching)
  if(!me||!before||!me.alive||old.seed!==next.seed||old.round!==next.round||
    old.watching!==next.watching||next.stage!=='live')return {}
  const at=next.t
  if(me.hp<before.hp||me.armor<before.armor){
    history.damage=at
    history.hp=before.hp;history.armor=before.armor
  }
  if(me.slot!==before.slot||me.weapon!==before.weapon||me.utility?.[0]!==before.utility?.[0])history.swap=at
  return history
}
