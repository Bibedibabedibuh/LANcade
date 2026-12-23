import {achievementPoints,showDuration} from '../galaxy/results.js'

export const SURVIVAL_BONUS=5000
export const introDuration=count=>count===1?0:showDuration(count)
export const titles=[
  ['best','Kettenkönig','Längste Kette',2],
  ['comeback','Comeback Kid','Größten Punkterückstand bis zum Ende aufgeholt'],
  ['knockouts','Abrissbirne','Meiste Gegner ausgeschaltet'],
  ['finishPoints','Überraschungsgast','Meiste Punkte im letzten Fünftel (max. 15 s)'],
  ['precision','Präzisionsarbeit','Beste direkte Trefferquote ab zehn Tauschzügen',.01],
  ['metalCleared','Blitzableiter','Meiste Metallblöcke vollständig aufgelöst'],
  ['largest','Volltreffer','Größte Kombo',4],
  ['saves','In letzter Sekunde','Meiste Rettungen am oberen Rand'],
  ['opened','Blockbrecher','Meiste Störfelder befreit'],
  ['shocks','Hochspannung','Meiste Blitze abgeräumt'],
  ['sent','Paketdienst','Meiste Störfelder verschickt'],
  ['chains','Serientäter','Meiste Ketten'],
  ['stopTime','Zeitzauber','Meiste Stoppzeit gewonnen'],
  ['clears','Großreinemachen','Meiste Steine abgeräumt'],
  ['first','Blitzstart','Erster Treffer']
]
export const number=n=>n.toLocaleString('de-DE')
export const seconds=ms=>(ms/1000).toFixed(2).replace('.',',')+' s'
export function metric(key,n){
  if(n==null)return '–'
  if(['first','stopTime','eliminated','survival'].includes(key))return seconds(n)
  if(key==='best')return n>=2?'×'+n:'–'
  if(key==='precision')return number(n)+' %'
  return number(n)
}

// An award is decided once, against the original field. The catch-up
// allowance uses the pre-award median even after earlier payouts.
export function awardRound(players,elapsed){
  const active=players.filter(p=>!p.quit)
  if(active.length<2)return []
  const scores=active.map(p=>p.score).sort((a,b)=>a-b)
  const half=Math.floor(scores.length/2)
  const median=(scores[half]+scores[Math.floor((scores.length-1)/2)])/2
  const unit=achievementPoints(elapsed/1000)
  const earned=new Map(),awards=[]
  for(const [key,name,goal,min=1] of titles){
    const eligible=active.filter(p=>p[key]!=null&&p[key]>=min)
    if(!eligible.length)continue
    const best=(key==='first'?Math.min:Math.max)(...eligible.map(p=>p[key]))
    const winners=eligible.filter(p=>p[key]===best)
    if(winners.length!==1)continue
    const [p]=winners
    const limit=1+Math.min(2,Math.max(0,Math.floor((median-p.score)/unit)))
    const count=(earned.get(p.id)??0)+1
    earned.set(p.id,count)
    awards.push({key,name,goal,id:p.id,result:metric(key,best),
      points:count<=limit?unit:0,catchup:count>1&&count<=limit})
  }
  return awards
}

// Shared by the server, each reveal and the detailed statistics. Never
// change raw results or elimination times when showing a bonus.
export function standings(players,battle,awards=[],paid=awards.length){
  const bonuses=new Map(),times=new Map()
  for(const a of awards.slice(0,paid)){
    if(!a.points)continue
    bonuses.set(a.id,(bonuses.get(a.id)??0)+a.points)
    if(battle)times.set(a.id,(times.get(a.id)??0)+SURVIVAL_BONUS)
  }
  const rows=players.map(p=>{
    const bonus=bonuses.get(p.id)??0,extra=p.eliminated==null?0:times.get(p.id)??0
    const total=p.score+bonus
    const survival=p.eliminated==null?null:p.eliminated+extra
    const value=p.quit?-1:battle?survival??Infinity:total
    return {...p,bonus,extra,total,survival,value,rank:0}
  }).sort((a,b)=>b.value-a.value)
  rows.forEach((p,i)=>{
    if(!p.quit)p.rank=i&&rows[i-1].value===p.value?rows[i-1].rank:i+1
  })
  return rows
}
