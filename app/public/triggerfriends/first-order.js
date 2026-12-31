import {available,equipment,rifle,utilities,shopOpen} from './operations.js'

// Before the match only the starting side is known. The live role can change.
export function assignment(s,p,key){
  if(!p||s.mode<3)return ''
  const t=p.role??p.team
  if(s.mode===4)return t?'Bewache beide Geiseln und blockiere den Weg zu EVAC.':
    'Halte '+key+' bei den Geiseln und bring beide zum grünen EVAC-Kreis am Start.'
  if(!t)return 'Sichere A und B. Halte '+key+' an der Bombe zum Entschärfen.'
  if(s.phase==='lobby')return 'Bring die Bombe zu A oder B. Halte dort '+key+' zum Platzieren oder decke den Träger.'
  if(s.carrier&&s.carrier!==p.id)return 'Decke den Bombenträger auf dem Weg zu A oder B und sichere den Platz.'
  return 'Bring die Bombe zu A oder B und halte dort '+key+' zum Platzieren.'
}

// Carry-over gear fills slots for free. Do not trade a survivor's weapon
// or grenade behind their back. Prices are always the sum of missing items.
function basket(s,p,plan){
  const items=plan.filter(k=>equipment[k].mag?!p.guns[1]:utilities.includes(k)?!p.utility.length:k===6?p.armor<100:!p.kit)
  if(!items.length||!items.every(k=>available(s,p,k)))return null
  const price=items.reduce((sum,k)=>sum+equipment[k].price,0)
  return price<=p.cash?{items,price}:null
}
export function repeatOrder(s,p){
  return basket(s,p,p.rebuy??[])
}
export function starterOffers(s,p){
  if(!shopOpen(s,p)||p.starter)return []
  const kit=s.mode===3&&!p.role&&!p.kit
  const plans=[]
  if(!p.guns[1]){
    for(const [name,k,grenade] of [['Vorrücken',rifle(p.role),9],['Distanz',5,9],['Deckungsfeuer',19,21],['Tür stürmen',3,10],['Flanke',2,10]]){
      for(const extra of [[6,grenade],[grenade],[]]){
        if(basket(s,p,[k,...extra])){plans.push([name,k,...extra]);break}
      }
    }
  }
  plans.push(['Absichern',6,9],['Einstieg',10],kit?['Entschärfen',7,9]:['Weg sperren',21],
    ['Schutz',6],...(kit?[['Entschärfen',7]]:[]),['Sichtschutz',9],['Weg sperren',21])
  const offers=[]
  for(const [name,...plan] of plans){
    const order=basket(s,p,plan)
    if(!order||offers.some(v=>v.items.join()===order.items.join()))continue
    const action='starter:'+(s.stage==='live'?'live:':'')+s.round+':'+p.cash+':'+order.items.join(',')
    offers.push({name,action,...order})
    if(offers.length===3)break
  }
  return offers
}
