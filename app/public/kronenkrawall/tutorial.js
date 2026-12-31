import {firstSquad,housing,units,power,towers} from './rules.js'
import {approach,directions,canHit} from './defense.js'
import {entries} from './coach.js'
import {drills} from './practice-data.js'

// Opening-raid-19 separates choosing a plan, placing it and completing it.
// Keep LANcade's zero-resource opening. Completion always comes from the host.
export const opening=[
 ['Holz ist dein erster Baustoff. Wähle das kostenlose Sägewerk.|Timber comes first. Choose the free sawmill.',
  'Lass neben der Burg Platz für Türme. Tippe auf den Vorschlag oder ein anderes freies Feld.|Leave room for towers near the keep. Tap the suggested spot or any clear tile.',
  'Das Sägewerk liefert gleich Holz für die Goldmine. Danach produziert es automatisch weiter.|The sawmill will supply timber for the mine and keep producing automatically.'],
 ['Mit Holz aus dem Sägewerk kannst du jetzt eine Goldmine bauen.|Use the sawmill’s timber to build a gold mine.',
  'Verteile deine Betriebe. So erreicht ein Angriff von einer Seite nicht gleich beide.|Spread out your producers so a raid from one side cannot reach both at once.',
  'Dein Gold steigt automatisch. Gold und Holz finanzieren den Hof.|Gold accumulates automatically. Spend gold and timber on the farm.'],
 ['Deine erste Truppe braucht Brot. Wähle den Hof.|Your first squad needs bread. Choose the farm.',
  'Baue auf einem freien Feld und lass die Wege zur Burg für deine Verteidigung frei.|Choose an empty tile. Save the approaches to the keep for defences.',
  'Der Hof liefert Brot für die Ausbildung. Als Nächstes baust du die Kaserne.|The farm feeds your recruits. Build the barracks next.'],
 ['In der Kaserne bildest du Soldaten für Wache und Angriff aus.|The barracks train troops for defence and raids.',
  'Wähle einen Platz im Schutz der Burg. Während der Reparatur kannst du keine neuen Aufträge geben.|Choose a spot under the keep’s protection. Repairs block new training orders.',
  'Halte Gold und Brot für die erste Miliz bereit.|Save gold and bread for your first militia.'],
 ['Bilde die erste Miliz aus. Daheim verteidigt sie die Burg automatisch.|Train your first militia. Troops at home automatically defend the keep.',
  null,'Gleich öffnen sich Bauen und Armee. Du entscheidest, wie viele Soldaten zu Hause bleiben.|Build and Army open next. You decide how many troops stay home.']
]

// Reconstruct actionable discoveries after a reconnect, including recruits
// whose training facility was built after the original unlock.
export function discoveries(p,r){
 const available=[]
 for(let stage=p.stage;stage>=0;stage--){
  for(const item of entries(stage,p,r)){
   const {kind,k}=item
   if(kind==='build'||kind==='unit'&&!k)continue
   const req=kind==='unit'?units[k][1]:kind==='research'?12:null
   if(req&&!p.base.some(b=>b.k===req&&power(b)))continue
   if(kind==='research'&&p.tech[k]>0)continue
   available.push({...item,stage,id:kind+'-'+k})
  }
 }
 return available
}

// Preserve the player's choice of destination. This preview never sends orders.
export function practicePlan(p,target,mode,contested=false,selection=null,underAttack=false){
 const army=p.reserve.slice()
 const raid=!!target
 const minimum=raid||contested?firstSquad*2:firstSquad
 const initial=housing(army)
 // Keep a small garrison when possible, without leaving only support units.
 let held=0
 const fighters=()=>army.some((n,k)=>n&&k!==9&&k!==5)
 if(!fighters())return null
 const budget=underAttack?Math.floor(initial/2):Math.min(initial-minimum,raid||contested?Math.floor(initial*.25):firstSquad)
 for(const k of [0,2,8,3,4,1,7,10,11,6]){
  const slots=units[k][9]
  while(army[k]&&held+slots<=budget){
   army[k]--
   if(!fighters()){army[k]++;break}
   held+=slots
  }
 }
 const air=(selection??army).every((n,k)=>!n||k>=9)
 const lanes=raid?directions.map((_,edge)=>approach(target,edge,air)):[]
 const risk=a=>a.guns.length*2+Number(a.wall)
 const lane=lanes.sort((a,b)=>risk(a)-risk(b))[0]
 const guarded=raid&&target.base.some(b=>towers.includes(b.k)&&power(b)&&canHit(b.k,air))
 const order=mode==='gold'?1:guarded?2:4
 return {army,lane,order,small:initial<minimum}
}

// Giant Smash and Meat Shield both start with a guard, then wall breakers.
// Show counts only when the corresponding units and obstruction are present.
export function breachLesson(army,wall){
 if(!wall||!army[1]||!army[5])return
 const [guards,sappers]=drills[army[8]?93:91]
 return {guards:Math.min(guards,army[1]),sappers:Math.min(sappers,army[5])}
}
