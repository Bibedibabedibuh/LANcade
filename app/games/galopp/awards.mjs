import {honors} from '../../presentation.mjs'
import {ruleMs,samePlace} from '../../public/galopp/timing.js'

// Cosmetic records only. Use elapsed times, not rounded HUD figures.
export function raceAwards(race){
  const ranked=race.players.filter(p=>p.finishAt!=null&&!p.dnf).sort((a,b)=>a.finishAt-b.finishAt)
  const rows=ranked.map((p,i)=>{
    const gap=ruleMs(ranked[i+1]?.finishAt-p.finishAt)
    const opportunities=p.beats.filter(beat=>beat<=p.finishAt-race.startAt).length
    return {...p,accuracy:opportunities?Math.round(p.perfects/opportunities*1000)/10:0,
      comeback:Math.max(0,p.worstPlace-p.place),
      blocks:p.defended===p.received?p.defended:0,
      opening:p.openingAt-race.startAt,sprint:p.finishAt-p.sprintAt,
      gap:gap>=1?gap:Infinity}
  })
  const awards=honors(rows,[
    ['accuracy','Metronom','Perfekte Treffer in %'],['bestCombo','Dauerbrenner','Längste Serie'],
    ['perfectJumps','Lattenkönigin','Perfekte Sprünge'],['landed','Peitschenprofi','Erfolgreiche Seitenhiebe'],
    ['comeback','Comeback des Tages','Aufgeholte Plätze'],['blocks','Unberührbar','Alle Angriffe abgewehrt']
  ])
  if(rows.length<2)return []
  for(const [key,name,goal] of [
    ['opening','Raketenstart','Schnellste 300 m'],['sprint','Spätzünder','Schnellste letzte 150 m'],
    ['gap','Fotomodell','Knappster Vorsprung']
  ]){
    const best=Math.min(...rows.map(p=>p[key]))
    const top=rows.filter(p=>samePlace(p[key],best))
    if(top.length===1&&best>0)awards.push({id:top[0].id,name,goal,result:(best/1000).toFixed(3).replace('.',',')+' s',points:0,honor:true})
  }
  return awards
}
