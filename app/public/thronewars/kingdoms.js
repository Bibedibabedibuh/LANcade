import {settings,colors} from '../castle/rules.js'
import {castleStages} from '../castle/pacing.js'
export {colors}
export const lands=settings.land[1]
export const goreLevels=settings.gore[1]
export const races=['Menschen','Orks']
export const botLevels=['Leicht','Mittel','Schwer']
// Same stages as Castle Carnage, with the shorter gold economy of Castle Wars.
export const fortStages=castleStages.map(({name},i)=>({
  name,cost:[0,75,100,125][i],hp:1500+150*i,damage:9+i,width:[156,180,200,216][i]
}))
export const fortBuildTicks=100
export const killGold={unit:2,hero:5}
export const infantryPair={radius:65,bonus:60}
const pairTip=' Zu zweit gegen denselben Ritter oder Oger: +'+infantryPair.bonus+' % Schaden pro Fußsoldat. Weitere Kämpfer erhöhen den Bonus nicht.'
// The index is the production role in build orders. Each race has its own skill.
export const troops=[
  {name:['Schwertkämpfer','Axtkrieger'],house:['Kaserne','Kriegerhütte'],row:[3,6],building:[10,'barr'],
    hp:116,range:39,damage:16,cost:100,speed:7.3,reload:11,
    ability:['Schildblock','Erstschlag'],
    info:['Der Schild halbiert den ersten Geschosstreffer.'+pairTip,'Der erste Hieb gegen jede gegnerische Truppe verursacht 50 % mehr Schaden.'+pairTip]},
  {name:['Bogenschütze','Axtwerfer'],house:['Schießplatz','Wurflager'],row:[4,10],building:[15,'lmill'],
    hp:57,range:178,damage:12,cost:100,speed:6.6,reload:14,projectile:38,
    ability:['Weitschuss','Springende Axt'],
    info:['25 % mehr Reichweite. Gegen Truppen jenseits der normalen Reichweite richtet ein Pfeil 40 % mehr Schaden an.','Die Axt springt mit einem Drittel des Schadens auf einen zweiten Gegner in der Nähe.']},
  {name:['Ritter','Oger'],house:['Stall','Ogerlager'],row:[0,9],building:['stable',11],
    hp:185,range:44,damage:22,cost:150,speed:7.1,reload:14,
    ability:['Ansturm','Rundumschlag'],
    info:['Stürmt in den ersten Nahkampf, unterbricht den Gegner und betäubt ihn 1,5 s.','Jeder dritte Treffer gegen Truppen trifft auch einen benachbarten Feind mit voller Wucht.']},
  {name:['Heiler','Schamane'],house:['Kapelle','Tempel'],row:[31,2],building:[9,12],
    hp:72,range:145,damage:7,cost:150,speed:6.5,reload:16,projectile:30,
    ability:['Wundheilung','Kampfrausch'],
    info:['Heilt alle 6 s den am stärksten verletzten Verbündeten in Reichweite um 36 LP, auf Stufe II um 47 LP.','Beschleunigt im Gefecht alle 6 s die Angriffe zweier naher Verbündeter für 4 s um 30 %, auf Stufe II um 39 %. Nicht stapelbar.']},
  {name:['Balliste','Katapult'],house:['Werkstatt','Schmiede'],row:[40,41],building:['invent','black'],
    hp:88,range:245,damage:18,cost:200,speed:5.2,reload:27,projectile:31,
    ability:['Mauerbrecher','Steinschlag'],
    info:['Beschießt die Zielburg aus großer Entfernung mit fünffachem Schaden.','Der Stein trifft den anvisierten Bodenpunkt mit vierfachem Burgschaden und einem Drittel des Grundschadens an bis zu drei nahen Feinden.']}
]
export const spells={
  rush:{name:'Eilmarsch',cooldown:450,duration:80,speed:1.2,info:'Eigene marschierende Truppen laufen 8 s lang 20 % schneller. Endet bei Feindkontakt. Keine Helden oder erschöpften Truppen.'},
  exhaust:{name:'Erschöpfung',cooldown:600,duration:60,speed:.8,info:'Der nächste ausrückende Nachschub der Feindburg innerhalb von 15 s läuft 6 s lang 20 % langsamer. Endet bei Feindkontakt. Pro Burg nur einmal in 60 s.'},
  courier:{name:'Feldbote',cooldown:450,info:'Lenkt alle eigenen marschierenden Truppen zur Zielburg um. Wachen, Kämpfende und die Flagge bleiben unverändert.'},
  ward:{name:'Belagerungsschutz',cooldown:900,duration:100,info:'Halbiert 10 s lang den Schaden an deiner eigenen Burg. Gemeinsame Abklingzeit pro Burg.'}
}
export const buildTicks=50
export const productionTicks=150
export function unitStats(kind,race,level){
  const s=troops[kind],factor=level===2?1.3:1
  return {
    max:Math.round(s.hp*factor),damage:Math.round(s.damage*(kind===3?1:factor)),
    range:Math.round(s.range*(kind===1&&!race?1.25:1)),
    power:kind===3?Math.round((race?30:36)*factor):0
  }
}
export const waveTicks=150
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const numberList=n=>Array.from({length:n},(_,i)=>i)
export function formation(count,teams,shared){
  return numberList(count).map(i=>{
    const team=i%teams
    return {team,castle:shared?team:i,race:team%2}
  })
}
export function checkSetup(slots){
  const owners=new Map()
  for(const s of slots){
    if(owners.has(s.castle)&&owners.get(s.castle)!==s.team)return 'Burg '+(s.castle+1)+' ist zwei Teams zugeteilt.'
    owners.set(s.castle,s.team)
  }
  if(new Set(owners.values()).size<2)return 'Mindestens zwei gegnerische Teams werden benötigt.'
}
export function arena(seed,slots,grouped){
  let x=seed
  const rand=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
  function shuffle(list){
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1))
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  const castles=[...new Set(slots.map(s=>s.castle))].map(id=>{
    const owners=numberList(slots.length).filter(i=>slots[i].castle===id)
    const {team,race}=slots[owners[0]]
    return {id,team,race,owners,max:fortStages[0].hp*owners.length}
  })
  const n=castles.length
  const ring=shuffle([...castles])
  if(grouped){
    const teams=[...new Set(ring.map(f=>f.team))]
    ring.sort((a,b)=>teams.indexOf(a.team)-teams.indexOf(b.team))
  }
  const W=32*Math.max(96,10*n+12),H=32*(n===2?54:Math.max(86,10*n))
  const center={x:W/2,y:H/2}
  const hub={x:center.x+rand()*128-64,y:center.y+rand()*160-80}
  const roads=[],paths={},turn=(rand()-.5)*Math.PI/n
  ring.forEach((f,i)=>{
    const angle=Math.PI+turn+i*Math.PI*2/n
    const px=center.x+Math.cos(angle)*(W/2-328)
    // Keep the banks of Castle Carnage's western river clear in every theme.
    f.x=Math.round(Math.abs(px-W*.19)<270?W*.19+(px<W*.19?-270:270):px)
    f.y=Math.round(center.y+Math.sin(angle)*(H/2-328))
    const dx=hub.x-f.x,dy=hub.y-f.y,d=Math.hypot(dx,dy)
    f.gate={x:f.x+dx/d*122,y:f.y+dy/d*122}
    f.bend={x:f.x+dx*.53+rand()*132-66,y:f.y+dy*.53+rand()*132-66}
    roads.push([f.gate,f.bend,hub])
  })
  for(const a of ring){
    paths[a.id]={}
    for(const b of ring)paths[a.id][b.id]=a===b?[a.gate]:[a.gate,a.bend,hub,b.bend,b.gate]
  }
  // Neighbours can fight locally instead of funnelling every army through the centre.
  if(n>=3)ring.forEach((a,i)=>{
    const b=ring[(i+1)%n]
    const path=[a.gate,{x:(a.gate.x+b.gate.x)*.46+hub.x*.08,y:(a.gate.y+b.gate.y)*.46+hub.y*.08},b.gate]
    roads.push(path)
    paths[a.id][b.id]=path
    paths[b.id][a.id]=[...path].reverse()
  })
  // Separate fronts keep large waves from permanently blocking the only pass.
  const flanks=[]
  if(n===2&&ring.every(f=>f.owners.length>=4)){
    const [a,b]=ring
    const routes=[paths[a.id][b.id]]
    for(const dir of ring.every(f=>f.owners.length>=5)?[-1,1]:[1]){
      const flank=f=>({x:f.gate.x*.55+hub.x*.45,y:H/2+dir*480})
      const road=[a.gate,flank(a),flank(b),b.gate]
      roads.push(road)
      routes.push(road)
    }
    for(const [side,f] of ring.entries())f.owners.forEach((id,i)=>{
      const path=routes[i%routes.length]
      flanks[id]=side?[...path].reverse():path
    })
  }
  return {W,H,castles,roads,paths,flanks,end:hub}
}
export function marchPath(map,p){
  return p.target===p.castle?map.paths[p.castle][p.castle]:map.flanks[p.id]??map.paths[p.castle][p.target]
}

// Keep the preview and War.advance on the same road and attack thresholds.
export const waypointRadius=30
export const fortAttackRange=(kind,range)=>range+105+(kind===4?190:0)
