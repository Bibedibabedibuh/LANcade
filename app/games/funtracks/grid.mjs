import {createBotNames} from '../../bot-names.mjs'
export function grid(humans,bots,skills,pairs,assignments,order,botName=createBotNames(()=>humans)){
  const count=humans.length+bots
  const size=pairs?Math.max(4,count+count%2):count
  const ids=Array.from({length:size-humans.length},(_,slot)=>order?.[slot]??slot)
  const keys=ids.map(i=>'ft-bot-'+i)
  skills.sync(keys)
  const players=humans.concat(keys.map((id,slot)=>({
    id,bot:skills.get(id),name:botName(ids[slot]),online:true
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
