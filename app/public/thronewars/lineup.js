import {checkSetup,fortStages} from './kingdoms.js'

export function teamTotals(slots){
  const teams=new Map()
  for(const {team,castle} of slots){
    if(!teams.has(team))teams.set(team,{team,places:0,forts:new Set(),hp:0})
    const row=teams.get(team)
    row.places++
    row.forts.add(castle)
    row.hp+=fortStages[0].hp
  }
  return [...teams.values()].sort((a,b)=>a.team-b.team)
}

// Keep seat indices and personal choices. Prefer existing bots over moving people.
export function balancedLineup(slots,seats,shared){
  if(checkSetup(slots))return
  const totals=teamTotals(slots)
  if(totals.every(t=>t.places===totals[0].places))return
  // A full room can only support divisors of twelve. Retain the largest teams.
  let count=totals.length
  while(Math.ceil(slots.length/count)*count>12)count--
  const limit=Math.ceil(slots.length/count)
  const groups=totals.sort((a,b)=>b.places-a.places).slice(0,count)
  const needs=[],moving=[],result=slots.map(s=>({...s}))
  for(const group of totals){
    const indices=slots.flatMap((s,i)=>s.team===group.team?[i]:[])
    indices.sort((a,b)=>Number(!!seats[b])-Number(!!seats[a]))
    const keep=groups.includes(group)?limit:0
    moving.push(...indices.slice(keep))
    for(let i=indices.length;i<keep;i++)needs.push(group.team)
  }
  const used=new Set(result.filter((_,i)=>!moving.includes(i)).map(s=>s.castle))
  const lastBot=slots.findLast((_,i)=>!seats[i])
  for(const team of needs){
    const i=moving.shift()??result.length
    const partner=result.find((s,j)=>s.team===team&&!moving.includes(j))
    const castle=shared?partner.castle:Array.from({length:12},(_,i)=>i).find(id=>!used.has(id))
    used.add(castle)
    result[i]={...(result[i]??{race:lastBot?.race??partner.race,difficulty:lastBot?.difficulty??1}),team,castle}
  }
  return result
}
