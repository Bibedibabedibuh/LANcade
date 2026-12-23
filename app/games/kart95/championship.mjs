// Grid order, qualification and extra lives are simulation state.
// Presentation, socket ownership and intermission timers stay in the host.
export function standings(players,solo){
  const rows=players.map(p=>({id:p.id,points:0,wins:0}))
  return solo?rows.reverse():rows
}

export function transitionSeed(race,retry){
  if(!retry||race.fish?.jumpCuts||race.moles?.shared)return race.itemRandom.seed
}

export function scoreRace(players,cup,attempts,rules,awards=rules.gpPoints){
  const solo=attempts!=null&&players.find(p=>p.bot==null)
  const failed=solo&&!solo.dnf&&(solo.finish==null||solo.rank>rules.gpQualifiers)
  if(failed){
    solo.gpOut=true
    attempts--
  }
  for(const p of players){
    const row=cup.find(c=>c.id===p.id)
    if(!failed){
      row.points+=p.dnf?0:awards[p.rank-1]
      row.wins+=Number(!p.dnf&&p.rank===1)
      row.last=p.rank
    }
    p.points=row.points
  }
  // ROM offsets $5C496 and $5C512. Stable sort by points, then
  // swap the human with the first equally scoring kart.
  if(solo&&!failed&&!solo.dnf){
    // $84:D50D counts equal ranks across completed heats, even when
    // separated by another result. Failed runs reuse the same heat.
    const row=cup.find(entry=>entry.id===solo.id)
    row.places??=[]
    row.places.push(solo.rank)
    if(row.places.filter(place=>place===solo.rank).length===3){
      attempts++
      solo.gpBonus=true
    }
    cup.sort((a,b)=>b.points-a.points)
    const from=cup.findIndex(row=>row.id===solo.id)
    const to=cup.findIndex(row=>row.points===solo.points)
    ;[cup[to],cup[from]]=[cup[from],cup[to]]
  }
  return {solo,failed:!!failed,attempts}
}
export function nextGrid(players,soloStandings){
  // A player can retire after crossing the line, while other
  // karts are still racing. Retain the completed heat's points.
  for(const p of players)if(p.retired)p.dnf=true
  const grid=p=>p.dnf?Infinity:p.rank
  const order=players.slice().sort((a,b)=>grid(a)-grid(b))
  // $81:EF17 assigns $DA in Cup order, skipping the human. A failed
  // attempt changes the starting grid but retains the Cup order.
  const priorities=new Map()
  if(soloStandings){
    for(const row of soloStandings){
      if(players.find(p=>p.id===row.id)?.bot!=null)
        priorities.set(row.id,Math.max(0,4-priorities.size))
    }
  }
  return players.map(({id,name,avatar,driver,skin,bot,profile,dnf,online},i)=>({
    ...(priorities.has(id)?{cpuPriority:priorities.get(id)}:{}),
    id,name,avatar,driver,skin,bot,profile,dnf,online,gridRank:order.indexOf(players[i])+1
  }))
}
