import {achievementPoints} from '../galaxy/results.js'

export const titles=[
  ['lines','Blockkönig','Meiste Reihen'],
  ['attacks','Terrorist','Meiste erfolgreiche Angriffe'],
  ['blocks','Unantastbar','Meiste abgewehrte Angriffe'],
  ['rate','Blitzfinger','Steine pro Minute'],
  ['bestCombo','Combomeister','Höchste Combo'],
  ['perfects','Putzteufel','Meiste Perfect Clears'],
  ['taken','Lieblingsopfer','Meiste Treffer kassiert'],
  ['first','Frühzünder','Als Erster ausgeschieden'],
  ['rival','Erzfeind','Meiste Treffer gegen dasselbe Ziel'],
  ['danger','Überlebenskünstler','Längste Zeit in Gefahr'],
  ['fullTime','Messi','Längste Zeit mit vollem Inventar'],
  ['destroyed','Abrissbirne','Meiste zerstörte Quadrate'],
  ['inputRate','Panikspieler','Meiste gültige Eingaben pro Minute'],
  ['recovery','Phönix','Meiste Reihen aus der Gefahrenzone abgebaut'],
  ['sent','Pazifist','Wenigste gestartete Angriffe bei aktiver Teilnahme'],
  ['comboTime','Dauerbrenner','Längste Combo in Sekunden'],
  ['margin','Fotofinish','Einzelsieg mit höchstens 5 % Vorsprung vor Boni'],
  ['coldLines','Eiskalt','Meiste Reihen bei kritischer Stapelhöhe abgeräumt'],
  ['holes','Architekt','Wenigste eingeschlossene Lücken im Schnitt ab 5 Steinen'],
  ['climb','Underdog','Größter Platzgewinn in den letzten 30 Sekunden'],
  ['nerves','Nerven aus Stahl','Längste Gesamtzeit in der Gefahrenzone'],
  ['opponents','Doppelagent','Meiste verschiedene Gegner getroffen, mindestens zwei'],
  ['bestStreak','Serientäter','Längste Trefferfolge ohne Abwehr, mindestens zwei Treffer']
]
export function metric(key,n){
  if(n==null)return '–'
  if(['danger','first','fullTime','comboTime','nerves'].includes(key))return (n/1000).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:2})+' s'
  if(key==='holes')return n.toLocaleString('de-DE',{maximumFractionDigits:3})
  if(key==='rate'||key==='inputRate')return n.toFixed(1).replace('.',',')
  if(key==='recovery')return n+(n===1?' Reihe':' Reihen')
  if(key==='margin')return n?('+'+n+(n===1?' Punkt':' Punkte')):'–'
  return String(n)
}

// The host and the reveal screen rank the same round at each payout step.
export function standings(players,goal,awards=[],paid=awards.length,series=false){
  const groups=new Map(),bonuses=new Map()
  for(const a of awards.slice(0,paid))bonuses.set(a.id,(bonuses.get(a.id)||0)+a.points)
  const rows=players.map(p=>{
    const bonus=bonuses.get(p.id)||0
    const points=series?p.total:p.score+bonus
    const key=goal==='team'?p.team:p.id
    if(!p.quit){
      if(!groups.has(key))groups.set(key,{alive:0,time:0,value:0,wins:p.wins})
      const g=groups.get(key)
      g.value+=points
      if(goal!=='score'){
        g.alive+=Number(!p.out)
        g.time=Math.max(g.time,p.eliminated??0)
      }
    }
    return {id:p.id,key,bonus,points,rank:0}
  })
  for(const g of groups.values())if(g.alive)g.time=0
  const compare=series?(a,b)=>b.wins-a.wins||b.value-a.value:
    (a,b)=>b.alive-a.alive||b.time-a.time||b.value-a.value
  const sorted=[...groups.values()].sort(compare)
  sorted.forEach((g,i)=>g.rank=i&&!compare(sorted[i-1],g)?sorted[i-1].rank:i+1)
  for(const r of rows){
    const p=players.find(p=>p.id===r.id)
    if(!p.quit)Object.assign(r,groups.get(r.key))
  }
  return rows.sort((a,b)=>(a.rank||99)-(b.rank||99))
}

// Compare the pre-bonus standings only when points actually decide the win.
export function photoFinish(rows,goal){
  const [first,second]=rows.filter(r=>r.rank)
  if(goal==='team'||!second||second.rank===1||first.alive!==second.alive||first.time!==second.time)return null
  const gap=first.value-second.value
  return gap>0&&gap*20<=first.value?{id:first.id,gap}:null
}
export function awardRound(players,goal,elapsed){
  const active=players.filter(p=>!p.quit)
  if(active.length<2)return []
  const rows=standings(active,goal)
  const values=[...new Map(rows.map(r=>[r.key,r.value])).values()].sort((a,b)=>a-b)
  const middle=(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2
  const unit=achievementPoints(elapsed/1000)
  const awards=[],earned=new Map()
  const finish=photoFinish(rows,goal)
  const participants=active.filter(p=>p.sent!=null&&p.inputs>0&&p.pieces>0)
  for(const [key,name,goalText] of titles){
    const fewest=key==='sent'||key==='holes'
    const candidates=key==='sent'?participants:key==='holes'?active.filter(p=>p.holes!=null):active
    if(candidates.length<2)continue
    const scores=candidates.map(p=>{
      if(key==='first')return p.out?elapsed-p.eliminated+1:0
      if(key==='margin')return finish?.id===p.id?finish.gap:0
      return p[key]??0
    })
    const best=fewest?Math.min(...scores):Math.max(...scores)
    if((key==='bestStreak'||key==='opponents')&&best<2)continue
    if((!fewest&&!best)||scores.indexOf(best)!==scores.lastIndexOf(best))continue
    const p=candidates[scores.indexOf(best)]
    const value=rows.find(r=>r.id===p.id).value
    const limit=1+Math.min(2,Math.max(0,Math.floor((middle-value)/unit)))
    const count=(earned.get(p.id)||0)+1
    earned.set(p.id,count)
    awards.push({id:p.id,key,name,goal:goalText,result:metric(key,key==='first'?p.eliminated:best),
      points:count<=limit?unit:0,catchup:count>1&&count<=limit})
  }
  return awards
}

// A mutual attack, impending garbage, danger and a narrow score gap favour a duel.
export function closestDuel(players,team){
  let pair=[],best=-1
  const live=players.filter(p=>!p.out)
  for(const [i,p] of live.entries())for(const q of live.slice(i+1)){
    if(team&&p.team===q.team)continue
    const weight=4*(Number(p.target===q.id)+Number(q.target===p.id))+
      3*Number((p.incoming||p.warning)?.from===q.id||(q.incoming||q.warning)?.from===p.id)+
      Number(p.critical)+Number(q.critical)+1-Math.abs(p.score-q.score)/Math.max(1,p.score,q.score)
    if(weight>best){pair=[p,q];best=weight}
  }
  return pair
}
