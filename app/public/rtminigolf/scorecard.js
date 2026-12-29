// All comparisons use completed cards in server units, never formatted values.
export function bestCards(players,index,timed){
  const field=timed?'ticks':'shots'
  let best=Infinity
  const winners=new Set()
  for(const p of players){
    const card=p.cards[index]
    if(p.dnf||!card?.holed)continue
    const value=card[field]
    if(value<best){best=value;winners.clear()}
    if(value===best)winners.add(p.id)
  }
  return winners
}

export function personalBest(player,bests,holes,timed){
  if(!player||player.dnf)return null
  const win=bests.findIndex(ids=>ids.has(player.id))
  if(win!==-1)return {index:win,win:true}
  let index=-1,value=Infinity
  player.cards.forEach((card,i)=>{
    if(!card.holed)return
    const v=timed?card.ticks:card.shots-holes[i].par
    if(v<value){value=v;index=i}
  })
  return index<0?null:{index,win:false}
}

// Explain ties in the primary total without sorting or changing server ranks.
export function tieReason(a,b,timed){
  if(!b||a.dnf||b.dnf||(timed?a.elapsed!==b.elapsed:a.total!==b.total))return
  if(a.rank===b.rank)return 'shared'
  if(a.holes!==b.holes)return 'holes'
  if(a.rest!==b.rest)return 'rest'
  return timed?'shots':'time'
}
