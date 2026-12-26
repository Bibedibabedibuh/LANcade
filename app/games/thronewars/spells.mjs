import {distance,spells,productionTicks} from '../../public/thronewars/kingdoms.js'

// Road junctions share point objects. Search backwards from the new gate, then
// choose the cheaper end of the current segment. A messenger never teleports units.
function routesTo(map,gate){
  const graph=new Map()
  for(const road of map.roads)for(const [i,p] of road.entries()){
    if(!graph.has(p))graph.set(p,[])
    if(i>0){
      const q=road[i-1]
      graph.get(p).push(q)
      graph.get(q).push(p)
    }
  }
  const cost=new Map([[gate,0]]),next=new Map(),open=new Set([gate])
  while(open.size){
    const p=[...open].reduce((a,b)=>cost.get(a)<cost.get(b)?a:b)
    open.delete(p)
    for(const q of graph.get(p)){
      const d=cost.get(p)+distance(p,q)
      if(d>=(cost.get(q)??Infinity))continue
      cost.set(q,d)
      next.set(q,p)
      open.add(q)
    }
  }
  return u=>{
    const a=u.route[u.way-1],b=u.route[u.way]
    let p=cost.get(a)+distance(u,a)<cost.get(b)+distance(u,b)?a:b
    const route=[{x:u.x,y:u.y}]
    while(p){route.push(p);p=next.get(p)}
    return route
  }
}

export function marching(u,tick){
  return u.kind!==5&&u.hp>0&&!u.guarding&&!u.attack&&!u.reload&&u.stunned<=tick&&
    u.engagedUntil<=tick&&u.way<u.route.length
}

// All units leaving a shared fort in the same simulation step count as one batch.
export function reinforce(f,u,tick){
  if(!(f.exhaustUntil>=tick||f.exhaustWave===tick)||u.to===u.home)return
  f.exhaustWave=tick
  f.exhaustUntil=0
  u.pace='exhaust'
  // Newly produced units already move during this step.
  u.paceUntil=tick+spells.exhaust.duration-1
}

export function cast(war,p,{spell,to,from}){
  const f=war.byId.get(spell==='rush'?p.castle:to),now=war.tick
  if(typeof spell!=='string'||!Object.hasOwn(spells,spell))return 'Unbekannter Zauber.'
  if(!f?.hp)return 'Die Zielburg ist nicht verfügbar.'
  const spec=spells[spell]
  if(now<p.cooldowns[spell])return spec.name+' lädt noch auf.'
  if(spell==='rush'){
    const column=war.units.filter(u=>u.owner===p.id&&marching(u,now)&&!(u.paceUntil>now))
    if(!column.length)return 'Keine freien Truppen im Marsch.'
    for(const u of column){
      u.pace='rush'
      u.paceUntil=now+spec.duration
    }
  }else if(spell==='exhaust'){
    if(f.team===p.team)return 'Wähle eine feindliche Burg.'
    if(f.exhaustReady>now)return 'Diese Burg ist vor weiterer Erschöpfung geschützt.'
    f.exhaustUntil=now+productionTicks
    f.exhaustReady=now+spec.cooldown
  }else if(spell==='ward'){
    if(f.team!==p.team)return 'Du kannst nur verbündete Burgen schützen.'
    if(now<f.wardReady)return 'Diese Burg hat bereits einen Schutz erhalten.'
    f.shield=now+spec.duration
    f.wardReady=now+spec.cooldown
  }else if(spell==='courier'){
    // The single-target button rallies all available columns. Bots may still
    // recall only the column they previously sent to a specific castle.
    if(from!==undefined&&(!war.byId.has(from)||from===to))return 'Wähle zwei verschiedene Burgen.'
    const column=war.units.filter(u=>u.owner===p.id&&u.to!==to&&
      (from===undefined||u.to===from)&&marching(u,now))
    if(!column.length)return 'Keine eigenen Truppen zum Umlenken.'
    const reroute=routesTo(war.map,f.gate)
    for(const u of column){
      u.route=reroute(u)
      u.way=1
      u.to=to
      u.recalled=now+24
    }
    p.redirected=column.length
  }
  p.cooldowns[spell]=now+spec.cooldown
}
