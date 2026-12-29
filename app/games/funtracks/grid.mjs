export function grid(humans,bots,difficulty,pairs,assignments){
  const count=humans.length+bots
  const size=pairs?Math.max(4,count+count%2):count
  const players=humans.concat(Array.from({length:size-humans.length},(_,i)=>({
    id:'ft-bot-'+i,bot:difficulty,name:'Bot '+(i+1),online:true
  })))
  if(pairs){
    const same=assignments.size===size&&players.every(p=>assignments.has(p.id))
    // Spread humans across teams first. Driver slots and native mesh indices
    // must not change when the host swaps partners.
    players.forEach((p,i)=>p.team=same?assignments.get(p.id):1+i%(size/2))
  }
  return players
}
export function pairWith(players,id,partner,assignments){
  const driver=players.find(p=>p.id===id),target=players.find(p=>p.id===partner)
  if(!driver||!target||driver.team===target.team)return false
  const other=players.find(p=>p!==driver&&p.team===driver.team)
  if(!other)return false
  other.team=target.team
  target.team=driver.team
  assignments.clear()
  for(const p of players)assignments.set(p.id,p.team)
  return true
}
