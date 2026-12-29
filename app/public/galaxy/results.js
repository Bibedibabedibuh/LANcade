// The simulation, the party session and every intermediate score screen
// use the same ranking rules. Equal scores keep their original seat order.
export function rankRows(rows,mode){
  const teams=[0,0]
  if(mode==='team')for(const p of rows)teams[p.team]+=p.score
  for(const p of rows)p.value=mode==='team'?teams[p.team]:mode==='survival'?p.lives:mode==='boss'?p.bosses:p.score
  // Later eliminations always beat earlier ones, even after the award reveal.
  const compare=(a,b)=>b.value-a.value||
    (mode==='survival'?(b.outAt??0)-(a.outAt??0)||b.score-a.score:mode==='boss'?b.score-a.score:0)
  rows.sort((a,b)=>compare(a,b)||a.slot-b.slot)
  rows.forEach((p,i)=>{
    const prev=rows[i-1]
    const tied=prev&&compare(prev,p)===0
    p.rank=tied?prev.rank:mode==='team'&&i?2:i+1
  })
  return rows
}

// Use elapsed match time for scoring, including in Survival and when the host
// stops early. A tiny tolerance absorbs the clock's 60 Hz rounding error.
export function achievementPoints(seconds){
  const played=Math.floor(seconds+1e-6)
  return Math.max(500,Math.round(played*250/60))
}
// The payout order reserves the first available bonus for flight and combat.
export const achievements=[
  {id:'first',name:'Erstschlag',goal:'Erster Abschuss'},
  {id:'ground',name:'Abrisskommando',goal:'Meiste Bodenziele zerstört'},
  {id:'loot',name:'Schatzjäger',goal:'Meiste Extras gesammelt'},
  {id:'accuracy',name:'Scharfschütze',goal:'Höchste Zielgenauigkeit'},
  {id:'gap',name:'Ausweichkünstler',goal:'Längste Zeit zwischen zwei Treffern'},
  {id:'nova',name:'Nova-Blitz',goal:'Meiste direkte Abschüsse mit einer Nova'},
  {id:'survivor',name:'Überlebenskünstler',goal:'Längster Flug unter 15 % Energie'},
  {id:'sabotage',name:'Störmagnet',goal:'Meiste Sabotagen kassiert'},
  {id:'last',name:'Rote Laterne',goal:'Längste Zeit auf dem letzten Platz'},
  {id:'hits',name:'Kugelfang',goal:'Meiste Treffer kassiert'},
  {id:'deaths',name:'Schrottplatz-VIP',goal:'Am häufigsten gestorben'},
  {id:'inputs',name:'Tastenakrobat',goal:'Meiste Tasteneingaben'},
  {id:'unlucky',name:'Pechvogel',goal:'Meiste frühe Treffer nach dem Wiedereinstieg'}
]

export {showDuration,showStep} from '../reveal.js'
export function scoreAt(rows,mode,awards,paid){
  const bonuses=new Map()
  for(const {slot,points} of awards.slice(0,paid))bonuses.set(slot,(bonuses.get(slot)||0)+points)
  return rankRows(rows.map(p=>{
    const bonus=bonuses.get(p.slot)||0
    return {...p,bonus,score:p.base+bonus}
  }),mode)
}
