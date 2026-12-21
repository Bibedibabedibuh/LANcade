import {troops,capacity,maxHealth} from '../../public/thronewars/world.js'
import {facilities,trainingTime,lineLimit,siegeLimit,life,branches,researchCosts,researchTime} from '../../public/thronewars/military.js'
import {pay} from './economy.mjs'

export function train(f,roster,{k,amount=1},t){
  if(!Number.isInteger(k)||!troops[k]||![1,5,10].includes(amount))return 'Ungültige Ausbildung.'
  const spec=troops[k],queued=[...f.queue,...f.second]
  if(f.level+1<spec.level)return 'Zuerst das Schloss ausbauen.'
  if(spec.needs&&!f.facilities[spec.needs])return 'Zuerst bauen · '+facilities[spec.needs].name
  if(roster.length+queued.length+amount>capacity(f))return 'Bevölkerungsgrenze erreicht.'
  if(spec.siege&&roster.filter(u=>troops[u.k].siege).length+queued.filter(i=>troops[i].siege).length+amount>siegeLimit(f))
    return 'Höchstens zwei Belagerungsgeräte je Schlossstufe.'
  if(queued.length+amount>lineLimit*(f.level>=3?2:1))return 'Die Kaserne ist ausgelastet.'
  if(!pay(f,spec.cost.map(v=>v*amount)))return 'Zu wenig Rohstoffe.'
  for(let i=0;i<amount;i++){
    const secondary=f.level>=3&&f.second.length<f.queue.length
    const line=secondary?f.second:f.queue
    if(!line.length)f[secondary?'ready2':'ready']=t+trainingTime(f,k)
    line.push(k)
  }
}

export function cancel(f,{lane,index,k,ready}){
  if(![0,1].includes(lane)||!Number.isInteger(index)||index<1||!Number.isInteger(k))return 'Nur wartende Aufträge sind stornierbar.'
  const line=lane?f.second:f.queue
  if(line[index]!==k||ready!==(lane?f.ready2:f.ready))return 'Die Warteschlange hat sich geändert.'
  line.splice(index,1)
  f.stock=f.stock.map((n,i)=>Math.min(300,n+troops[k].cost[i]))
}

export function research(f,branch,t,duration){
  if(!Number.isInteger(branch)||!branches[branch])return 'Unbekannter Forschungsbereich.'
  if(f.research)return 'Die Schreibstube ist beschäftigt.'
  const i=f.tech[branch]
  if(i>=4)return 'Bereich vollständig erforscht.'
  if(f.level<=i)return 'Zuerst das Schloss ausbauen.'
  const end=t+researchTime(i)
  if(branch===1&&i===3&&end>=duration*.9)return 'Die Torbeschläge wären erst im Endspiel fertig.'
  if(!pay(f,researchCosts[i]))return 'Zu wenig Rohstoffe.'
  f.research={branch,end}
}

export function develop(game,f){
  const max=maxHealth(f)
  if(game.t>=game.duration*.9)f.endgame=true
  if(f.research&&game.t>=f.research.end){
    const {branch}=f.research
    const tier=++f.tech[branch]
    f.research=null
    if(branch===1&&tier===2)for(const u of game.roster(f.side)){
      const improved=life(f,u.k)
      u.hp+=improved-u.max
      u.max=improved
    }
    game.events.push(['researched',f.side,branch,tier-1])
  }
  // Losing the temporary gate bonus cannot destroy a damaged castle.
  const next=maxHealth(f)
  if(next!==max)f.hp=Math.min(next,f.hp+Math.max(0,next-max))
}
