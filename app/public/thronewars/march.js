import {distance,fortAttackRange,marchPath,troops,unitStats,waypointRadius} from './kingdoms.js'

// Compute once per seat and map. Walk from the gate at base speed, without
// training, traffic, spells or combat. Allies stop at the gate, enemies at range.
export function marchTable(map,side,{castle,team,race}){
  const times=new Map()
  for(const fort of map.castles){
    if(fort.id===castle)continue
    const path=marchPath(map,{id:side,castle,target:fort.id})
    times.set(fort.id,troops.map(({speed},kind)=>{
      const range=fort.team===team?0:fortAttackRange(kind,unitStats(kind,race,1).range)
      const pos={...path[0]}
      let ticks=0
      for(let i=1;i<path.length;i++){
        const goal=path[i]
        const length=distance(pos,goal)
        if(length<waypointRadius)continue
        const dx=(goal.x-pos.x)*speed/length,dy=(goal.y-pos.y)*speed/length
        for(let remaining=length;remaining>=waypointRadius;remaining-=speed){
          if(range&&distance(pos,fort)<=range)return ticks
          pos.x+=dx
          pos.y+=dy
          ticks++
        }
      }
      // A melee unit can still be just outside attack range at the last bend.
      if(range)ticks+=Math.max(0,Math.ceil((distance(pos,fort)-range)/speed))
      return ticks
    }))
  }
  return times
}

export function marchKinds(p,state){
  const kinds=new Set()
  for(const plot of p.plots)if(plot)kinds.add(plot.kind)
  // A free guard can outlive its production building.
  if(state.reserves?.length){
    const guards=new Set(state.reserves)
    for(const u of state.units)if(guards.has(u[0])&&u[1]===p.id&&troops[u[10]])kinds.add(u[10])
  }
  return [...kinds]
}

export function marchLabel(times,kinds,speed){
  if(!times)return ''
  const durations=(kinds.length?kinds:[0]).map(k=>Math.round(times[k]/(10*speed)))
  const min=Math.min(...durations),max=Math.max(...durations)
  return '≈'+min+(max>min?'–'+max:'')+' s'
}
