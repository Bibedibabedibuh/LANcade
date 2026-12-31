import {buildings,units,spells,tech,heroes,milestones,unlocked} from './rules.js'

// Keep the same explanation in the unlock journal and at the point of use.
export const tips={
 build:[
  'Die Burg belegt die mittleren 4 × 4 Felder. Baue sie für mehr Truppen und das nächste Zeitalter aus.|The keep occupies the central 4 × 4 tiles. Upgrade for more troops and the next age.',
  'Finanziert Gebäude, Truppen und Forschung.|Pays for buildings, troops and research.',
  'Liefert laufend Holz für Bau und Forschung.|Produces timber for construction and research.',
  'Versorgt deine Rekruten mit Brot.|Produces bread for recruits.',
  'Bilde Fußtruppen aus. Ein Ausbau verkürzt die Ausbildung. Reserven verstärken die Burg.|Train infantry. Upgrading speeds up training. Reserves strengthen the keep.',
  'Bilde Bogenschützen für Angriffe aus der Distanz aus.|Train archers for ranged attacks.',
  'Bilde schnelle Keilerreiter aus. Später kommen Plünderer und Lakaien hinzu.|Train fast hog riders, then raiders and minions.',
  'Baue Sprenger gegen Mauern. Später folgen Rammböcke und Katapulte.|Train sappers against walls, then rams and catapults.',
  'Decke den Zugang zur Burg ab. Der Turm trifft Boden- und Lufttruppen.|Cover an approach to the keep. The tower hits ground and air troops.',
  'Deckt Bodenziele ab. Kombiniere sie mit einem Wachturm gegen Flieger.|Covers ground targets. Pair with a watchtower against fliers.',
  'Bilde Magier aus und später auch Drachen.|Train mages and later dragons.',
  'Bilde Heiler aus. Bei aktiver Magie regenerierst du schneller Mana.|Train healers. With magic enabled you recover mana faster.',
  'Erforsche im Rat stärkere Waffen für Truppen und Türme.|Research stronger weapons for troops and towers in the council.',
  'Beschütze es. Jede aktive Sekunde zählt im Modus Weltwunder und bringt Ruhm.|Protect it. Each active second earns glory and counts in Wonder mode.',
  'Wähle den Markt, um 100 Holz gegen 75 Gold zu tauschen.|Select the market to trade 100 timber for 75 gold.',
  'Trifft ein Boden- oder Luftziel. Je höher dessen maximale Lebenspunkte, desto stärker der Treffer.|Hits one ground or air target. Higher maximum health means more damage.',
  'Setze mehrere Teile hintereinander und zwinge Fußtruppen zu Umwegen.|Place a line of walls to force detours on the ground.',
  'Verstärke Lücken in einer Mauer mit diesem robusten Hindernis.|Reinforce gaps in a wall with a tougher barrier.',
  'Platziere sie vor einer Mauer. Die Zündverzögerung lässt schnelle Bodentruppen entkommen.|Place by a wall. Fast ground troops can escape before the blast.',
  'Schafft Truppenplätze auf 4 × 4 Feldern. Auch Truppen in Ausbildung und unterwegs belegen Plätze.|Adds housing on 4 × 4 tiles. Troops training or away still occupy space.',
  'Erhöht den Vorratsplatz pro Stufe um 450 je Rohstoff.|Adds 450 storage per resource and level.',
  'Schützt vor Lakaien und Drachen. Stelle sie nahe an wichtige Gebäude.|Place near key buildings to defend against minions and dragons.',
  'Erlaubt pro Stufe einen weiteren gleichzeitigen Bauauftrag.|Adds one simultaneous build order per level.',
  'Granaten treffen nach kurzer Flugzeit Gruppen am Boden. Schütze den Nahbereich mit einem Turm.|Shells land after a short flight and hit ground units. Guard the blind spot with a tower.'
 ],
 unit:[
  'Günstige Reserve für die Burg oder erste Inselexpeditionen.|Cheap keep defenders or your first island expedition.',
  'Hält viel aus und greift bevorzugt Türme an.|Absorbs damage and targets towers first.',
  'Beschießen Gebäude aus sicherer Entfernung.|Shoot buildings from a distance.',
  'Erreichen gegnerische Gebäude besonders schnell.|Reach enemy buildings quickly.',
  'Suchen Rohstoffe, verursachen dort doppelten Schaden und erbeuten mehr Gold.|Seek resources, deal double damage to them and loot more gold.',
  'Sprengen sich an Hindernissen auf dem Anmarschweg. Schicke sie vor der Miliz los.|Sacrifice themselves to blast barriers on the approach. Send them ahead of militia.',
  'Langsam, aber besonders stark gegen Gebäude.|Slow but especially strong against buildings.',
  'Trifft aus großer Entfernung auch benachbarte Gebäude. Schütze es mit Wachen.|Hits clusters of buildings from long range. Protect it with guards.',
  'Treffen aus der Distanz auch Ziele neben dem Einschlag. Schicke Wachen mit.|Splash nearby targets from a distance. Send guards alongside.',
  'Fliegen mit deinen Bodentruppen und heilen Gruppen. Ohne Bodentruppen kehren sie um.|Fly with your ground troops and heal groups. Return when no ground troops remain.',
  'Überfliegen Mauern. Meide gegnerische Flak.|Fly over walls. Avoid flak.',
  'Überfliegen Mauern und treffen mit ihrem Feuer mehrere Gebäude.|Fly over walls and scorch multiple buildings.'
 ],
 spell:[
  'Trifft feindliche Truppen sofort. Ziele auf dichte Gruppen.|Hits enemy troops instantly. Aim at tight clusters.',
  'Heilt Verbündete in Wellen und repariert daheim beschädigte Gebäude.|Heals allies in pulses and repairs damaged buildings at home.',
  'Stoppt gegnerische Truppen und Türme. Wirke kurz vor dem Durchbruch.|Stops enemy troops and towers. Cast just before breaching.',
  'Schwächt Gebäude in fünf Wellen, besonders Mauern. Spart Lagerhäuser aus und lässt mindestens 1 HP übrig.|Five pulses weaken buildings, especially walls. Spares storehouses and leaves at least 1 HP.',
  'Verstärkt Angriffe und beschleunigt Truppen im Kreis. Daheim profitieren auch Geschütze.|Boosts attacks and troop speed in the circle. Also boosts home defences.',
  'Verringert Schaden an Verbündeten im Kreis, daheim auch an Gebäuden.|Reduces damage to allies in the circle, including buildings at home.'
 ],
 research:[
  'Erhöht den Schaden deiner Truppen und Türme.|Increase troop and tower damage.',
  'Verringert den Schaden an Truppen und Gebäuden.|Reduce damage to troops and buildings.',
  'Steigert die laufende Produktion um 18 % pro Stufe.|Increase regular production by 18% per level.'
 ],
 hero:[
  'Verstärkt den Angriff deiner Truppen im Kampf.|Boost troop damage during combat.',
  'Schützt deine Truppen vor Schaden.|Protect troops from damage.',
  'Füllt sofort Mana auf und beendet die Zauberpause.|Refill mana and reset the spell cooldown.',
  'Beschleunigt deine Truppen im gegnerischen Reich.|Speed up troops inside enemy kingdoms.',
  'Verdoppelt den Schaden gegen Gebäude.|Double damage against buildings.',
  'Verdoppelt vorübergehend die Produktion.|Temporarily double resource production.',
  'Verdoppelt die Feuerkraft deiner Verteidigung.|Double defensive firepower.',
  'Heilt deine ausgesandten Truppen jede Sekunde.|Heal deployed troops every second.'
 ]
}
export const objectives={
 crown:'Erobere Inseln und halte die Krone für Ruhm. Im Finale zählt die Krone doppelt.|Capture islands and hold the crown for glory. The crown scores double in the finale.',
 hill:'Entsende Truppen zur Königsfestung. Nur die Haltezeit zählt.|Send troops to the crown keep. Only time in control counts.',
 gold:'Wähle eine fremde Burg und den Befehl Plündern. Nur erbeutetes Gold zählt.|Choose an enemy keep and Raid. Only stolen gold counts.',
 team:'Halte mit deinem Team die Krone. Euer Ruhm zählt gemeinsam.|Hold the crown together. Your team shares glory.',
 last:'Schütze deine Burg mit Türmen und Reserven. Überlebe alle Rivalen.|Guard your keep with towers and reserves. Outlast every rival.',
 horde:'Halte Truppen daheim und sichere die Burg gegen elf Wellen.|Keep troops at home and defend against eleven waves.',
 wonder:'Erreiche das Imperium. Baue und verteidige das Wunder für möglichst lange Zeit.|Reach Empire. Build and defend the wonder for as long as possible.',
 siege:'Schicke deine Truppen gemeinsam mit den anderen Angreifern gegen die erste Burg.|Join the other attackers and strike the first keep together.',
 defend:'Halte deine verstärkte Burg bis zum Ende. Baue Türme und behalte Reserven.|Hold your fortified keep until time runs out. Build towers and keep reserves.'
}
export function entries(stage,p,r){
 const row=milestones[stage],list=[]
 if(!row)return list
 for(const [kind,names] of Object.entries({build:buildings,unit:units,spell:spells,research:tech})){
  if(kind==='spell'&&!r.magic)continue
  for(const k of row[kind]??[]){
   const name=typeof names[k]==='string'?names[k]:names[k][0]
   list.push({kind,k,name,tip:tips[kind][k]})
  }
 }
 if(row.age===2&&milestones[stage-1].age===1&&p.hero>=0&&(p.hero!==2||r.magic))
  list.push({kind:'hero',k:p.hero,name:heroes[p.hero],tip:tips.hero[p.hero]})
 return list
}

export function newTip(prev,p,r){
 // Announce a recruit only when both the plan and its training building are ready.
 const ready=(player,k)=>unlocked(player,'unit',k)&&player.built.includes(units[k][1])
 const unit=units.findIndex((_,k)=>ready(p,k)&&!ready(prev,k))
 if(unit>=0)return [units[unit][0],tips.unit[unit]]
 if(p.built.includes(12)&&!prev.built.includes(12))return [buildings[12][0],tips.build[12]]
 if(p.stage===prev.stage)return
 const items=entries(p.stage,p,r)
 const featured=items.find(e=>e.kind==='hero')||items.find(e=>e.kind==='spell')||items[0]
 return [featured.name,featured.tip]
}
