// Compare server frames, so walking, reservations and joining an existing
// round never trigger a spurious hammer strike.
export function constructionCue(previous,current,owner){
 if(!previous)return
 const before=new Map(previous.map(b=>[b.id,b]))
 let best
 for(const b of current){
  const old=before.get(b.id)
  let kind
  if(b.time&&!old?.time)kind='start'
  else if(!b.time&&old?.time)kind='done'
  else if(b.time&&Math.floor(old.time*2)>Math.floor(b.time*2)&&b.time>=.2){
   kind=Math.floor(b.time*2)%2?'nail':'wood'
  }
  if(!kind)continue
  const own=b.owner===owner
  const priority=(own?4:0)+(kind==='done'?3:kind==='start'?2:1)
  if(!best||priority>best.priority)best={kind,own,priority,site:b}
 }
 return best
}
