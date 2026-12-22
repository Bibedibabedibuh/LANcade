import {reinforcements,bossName} from './reinforcements.js'
import {passMap} from './pass.js'
import {twinMap,groveMap} from './arenas.js'
import {terrainBlock} from './terrain.js'
import {knightReach,warriorReach,shotRange,bodyRadius,heroRadius,mobRadius} from './units.js'
// Preserve the existing wire ID in rooms and reports.
export const passLayout=8,mapName='Felsenpass'
const maps=new Map([
 [passLayout,{name:mapName,land:0,create:passMap}],
 [9,{name:'Zwillingsklamm',land:1,create:twinMap}],
 [10,{name:'Natternhain',land:0,create:groveMap}]
])
export const layoutId=id=>maps.has(id)?id:passLayout
export const mapTitle=id=>maps.get(layoutId(id)).name
export const mapLand=id=>maps.get(layoutId(id)).land
export const colors=['#63bdff','#ff5555','#69ef83','#ffcd57','#ce81ff','#47efdc','#ff84be','#ff8a45','#b5e04f','#a19cff','#fff5d5','#ba8961']
export const heroColor=hero=>globalThis.parent?.PARTY?.playerColor?.(hero.id)||colors[hero.slot]
export const settings={
 mode:['Spielmodus',['Gemeinsame Burg','Jeder für sich','Teamkampf'],1,
  'Ihr verteidigt eine Burg gemeinsam, jeder eine eigene oder eine Burg pro Team. Die Teams legt der Host unter „Aufstellung“ fest.'],
 layout:['Karte',[...maps.keys()],passLayout,
  'Felsenpass führt durch die Kartenmitte. Zwillingsklamm hat zwei getrennte Brücken. Im Natternhain treffen sich die Gegner früh und laufen durch zwei enge Kehren. Die Vorschau lässt sich anklicken.'],
 land:['Landschaft',['Grünwald','Frostpass','Totengrund','Glutberge','Dünenruinen','Blutreich'],0,
  'Bestimmt das Aussehen der gewählten Karte. Wege und Bauplätze bleiben gleich. Bodeneinheiten überqueren Wasser nur auf Brücken.'],
 gore:['Gore',['Normal','Hoch','Lächerlich'],0,'Mehr Blut, Knochen und umherfliegende Teile bei besiegten Gegnern. Die Einstellung gilt für alle Spieler und verändert nur die Darstellung.'],
 fog:['Kriegsnebel',['Aus','An'],0,
  'Vor dem Start für alle Teams festlegen. An zeigt nur die aktuelle Sicht eurer Einheiten und Gebäude. Aus zeigt die gesamte Karte und alle Einheiten, auch Schatten. Die Einstellung gilt für die ganze Partie.'],
 difficulty:['Schwierigkeit',['Übung','Leicht','Normal','Schwer','Alptraum'],2,
  'Höhere Stufen erhöhen Gegnerzahl, Leben und Angriffskraft. Das Gegnerleben passt sich zusätzlich der Teamgröße bei Spielstart an. Die Bot-Stärke unter „Aufstellung“ ändert nur das Verhalten der Helden.'],
 waves:['Wellen',[1,3,5,10,15,20,25,30,40,50,60,80,100,0],30,
  '30 Wellen dauern rund 25 Minuten plus Restkampf. Alle fünf Sekunden kommt eine geschlossene Gruppe des aktuellen Typs. Endlos läuft bis zum Fall der letzten Burg. Helden können weiterhin zurückkehren.'],
 wait:['Vorbereitung (s)',[5,10,15,20,30,45,60,90],10,
  'Zeit zum Positionieren vor der ersten Welle. Sammelt mit zwölf regulären Abschüssen vier Stein für den Vorposten. Alle 50 Sekunden wechselt der Gegnertyp. Gegner früherer Wellen marschieren weiter.'],
 finale:['Endphase',['Burgwertung','Endgegner','Endlosstrom'],0,
  'Nach der letzten Welle die übrigen Gegner besiegen und werten, einen zusätzlichen Endgegner abwehren oder immer stärkere Wellen überleben. Beim Endlosstrom gewinnt im Wettbewerb die letzte stehende Burg. Mit „Endlos“ unter Wellen spielt sie weiter, bis sie ebenfalls fällt.'],
 boss:['Boss alle … Wellen',[1,2,3,4,5,6,8,10,15,20],5,
  'Bei 5 erscheint ein Boss in Welle 5, 10, 15 und so weiter. Bonusjagden ersetzen den Boss dieser Welle. Jeder besiegte Boss hinterlässt einen Lebenskristall, Beute auf der Karte und eine persönliche Belohnung zur Wahl.'],
 gold:['Gold (%)',[50,75,100,125,150,200,300],100,
  'Bestimmt, wie viel Gold Abschüsse und Goldminen einbringen. Nur lebende Helden teilen sich die Beute. 200 % verdoppelt die Erträge. Das Startgold bleibt gleich.'],
 xp:['Erfahrung (%)',[50,75,100,125,150,200,300],100,
  'Bestimmt die Erfahrung pro besiegtem Gegner. Bei 200 % erhalten lebende Helden doppelt so viele Erfahrungspunkte und steigen schneller auf.'],
 speed:['Bautempo (%)',[50,75,100,125,150,200,300],100,
  'Gilt für Neubauten, Turm- und Schlossausbau sowie Forschung. Bei 200 % dauert alles halb so lange, bei 50 % doppelt so lange.'],
 gate:['Torregel',['Belagerung','Durchbruch'],0,
  'Bei Belagerung greifen Gegner am Tor weiter an. Bei Durchbruch verschwinden sie sofort und kosten 120 Burgleben, Elite 240, Bosse 600. Dafür gibt es keine Beute.'],
 base:['Burgleben',[500,1000,2000,3000,5000,10000,20000],3000,
  'Mit so vielen Lebenspunkten startet jede Burg. Bei null fällt sie. Im Wettkampf zählen die übrigen Lebenspunkte für die Endwertung.']
}
export const botLevels=['Leicht','Mittel','Schwer']
export const defaultBotLevel=1
export const defaults=Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,v[2]]))
export function valid(k,v){
 const list=Object.hasOwn(settings,k)&&settings[k][1]
 return !!list&&Number.isInteger(v)&&(typeof list[0]==='string'?v>=0&&v<list.length:list.includes(v))
}
export const heroes=[
 ['Ritter','Allrounder',420,34,knightReach,['Rundumschlag','Schildstoß','Sonnenklinge','Plattenpanzer','Ehrenschwur'],
 ['Trifft nahe Bodengegner bei freier Schlaglinie','Betäubt Bodengegner bei freier Schlaglinie','Heilung und heiliger Flächenschaden','Weniger erlittener Schaden','Regeneration im Kampf']],
 ['Magier','Flächenschaden',255,28,shotRange(260),['Feuerball','Eisnova','Meteor','Arkaner Fluss','Überladung'],
 ['Feuer im Zielgebiet','Friert Gegner im Zielgebiet ein','Verheerender Feuerregen','Schnellere Manaregeneration','Höherer Zauberschaden']],
 ['Hexenmeister','Beschwörer',285,22,shotRange(225),['Knochenruf','Seelensog','Totenheer','Blutpakt','Grabesmacht'],
 ['Ruft zwei Skelette','Entzieht Gegnern im Zielgebiet Leben','Beschwört fünf Skelettkrieger','Heilung bei Treffern','Stärkere Diener']],
 ['Krieger','Frontkämpfer',610,25,warriorReach,['Spott','Erdbeben','Bollwerk','Eisenhaut','Vergeltung'],
 ['Bindet nahe Feinde und stärkt Rüstung','Betäubt im Umkreis','Unverwundbarkeit und Schockwelle','Weniger erlittener Schaden','Wirft Schaden zurück']],
 ['Waldläufer','Fernkampf',305,32,shotRange(325),['Pfeilhagel','Giftfalle','Sternenregen','Adlerauge','Doppelschuss'],
 ['Pfeile im Zielgebiet','Vergiftet und verlangsamt im Zielgebiet','Trifft ein riesiges Gebiet','Größere Reichweite','Jeder dritte Schuss trifft doppelt']],
 ['Druide','Heilung',345,26,shotRange(225),['Blütensegen','Wurzelgriff','Weltenbaum','Lebensaura','Wildwuchs'],
 ['Heilt nahe Verbündete','Fesselt Gegner im Zielgebiet','Heilt alle Helden und ruft Wächter','Heilt Verbündete in der Nähe','Mehr maximale Lebenspunkte']],
 ['Sturmrufer','Unterbrecher',275,23,shotRange(245),['Donnerkeil','Stille','Windhose','Leitfähigkeit','Sturmauge'],
 ['Blitzschaden im Zielgebiet','Bricht Zauber ab und blockiert Heiler, Beschwörer und Magier','Wirbelt Gegner auf und betäubt sie','Mehr Schaden gegen Spezialisten','Mehr Reichweite für Angriffe und Zauber']],
 ['Bardin','Teamverstärkung',325,21,shotRange(210),['Klangwelle','Harfenlied','Kriegstrommel','Flügelschritt','Resonanz'],
 ['Schallstoß verlangsamt Gegner','Heilt und spendet Mana im Umkreis','Alle lebenden Helden greifen schneller an und laufen schneller','Höheres Lauftempo','Stärkere Heilung und Manaspende']],
 ['Pionier','Turmmeister',380,30,shotRange(190),['Sprengsatz','Überladung','Raketensalve','Feinschliff','Zielfernrohr'],
 ['Flächenschaden, besonders gegen Panzer','Beschleunigt nahe Angriffstürme des Teams','Großes Bombardement im Zielgebiet','Eigene Türme verursachen mehr Schaden','Erhöht die Reichweite eigener Türme']]
]
export const meleeHero=h=>h.k===0||h.k===3
export const canTarget=(h,m)=>!meleeHero(h)||m.k!==4
export const attributes=['Kraft','Vitalität','Geist']
// Keep Q, W, R and the two passive indices stable across commands and effects.
export const activeSkills=[0,1,5,2],passives=[3,4],hotkeys=['Q','W','R','','','F']
const third=[
 ['Schutzruf','Gewährt nahen Helden kurz Unverwundbarkeit','+0,1 s Schutz'],
 ['Arkanblitz','Durchschlägt die Rüstung im Zielgebiet','+35 % Grundschaden'],
 ['Grabfrost','Verlangsamt und schädigt Gegner im Zielgebiet','+35 % Grundschaden'],
 ['Kampfschrei','Stärkt den eigenen Angriff und heilt Wunden','+35 % Grundheilung'],
 ['Fesselschuss','Hält die Gruppe am Ziel kurz fest','+0,1 s Fessel'],
 ['Quellgeist','Gibt nahen Helden Mana zurück','+5 Mana'],
 ['Sturmfront','Schädigt Gegner und löscht laufende Feuerzauber','+35 % Grundschaden'],
 ['Wiegenlied','Betäubt nahe Gegner','+0,1 s Betäubung'],
 ['Splitterbombe','Verlangsamt die Horde im Explosionsgebiet','+35 % Grundschaden']
]
heroes.forEach((hero,k)=>{hero[5].push(third[k][0]);hero[6].push(third[k][1])})
export const maxLevel=100
export const rankLimit=[25,25,12,10,10,25]
export const rankLevel=(i,rank)=>skillLevels[i]+Math.max(0,rank-2)*(i===2?8:i===3||i===4?10:4)
export function talentLock(h,i){
 const rank=h.skills[i]+1
 if(rank>rankLimit[i])return 'Maximum'
 const level=rankLevel(i,rank)
 return h.level<level?'Stufe '+level:''
}
export const skillLevels=[2,6,15,4,9,12]
export const skillOrder=[0,3,1,4,5,2]
// Marginal effects of one additional rank, after unlocking.
const damageGain='+35 % Grundschaden'
const stunGain=damageGain+' · +0,1 s Betäubung'
const skillGains=[
 [damageGain,stunGain,'+35 % Grundschaden und Heilung','+6 % Schadensreduktion (max. 80 %)','+2 Leben pro Sekunde'],
 [damageGain,damageGain+' · +0,1 s Frost',damageGain,'+0,45 Mana pro Sekunde','+13 % Zauberkraft'],
 ['Beide Skelette bleiben 4 s länger',damageGain+' · +35 % Grundheilung je Ziel','Alle fünf Skelette bleiben 4 s länger','Heilt pro Treffer um weitere 12 % des Angriffswerts','+5 Schaden je Dienertreffer'],
 ['+1 s Spott und Rüstung · '+damageGain,stunGain,'+1 s Schutz · '+damageGain,'+8 % Schadensreduktion (max. 80 %)','Wirft weitere 40 % des Angriffs zurück'],
 [damageGain,'+35 % Grundschaden und Giftschaden',damageGain,'+'+shotRange(30)+' Angriffsreichweite','Jeder dritte Schuss erhält +100 % Grundschaden'],
 ['+35 % Grundheilung',stunGain,'+35 % Grundheilung · +3 s Wächter','+3 Leben pro Sekunde für nahe Helden','+50 maximales Leben'],
 [damageGain,'+1 s Stille · '+damageGain,'+0,25 s Betäubung · '+damageGain,'+25 % Zauberschaden gegen Spezialisten','+'+shotRange(25)+' Angriffs- und Zauberreichweite'],
 ['+1 s Verlangsamung · '+damageGain,'+35 % Grundheilung','+1 s Teamtempo','+8 % Lauftempo','Harfenlied heilt 15 Basis-LP mehr und gibt +4 Mana'],
 [damageGain,'+1 s Turmbeschleunigung',damageGain,'+10 % Schaden eigener Türme','+6 % Reichweite eigener Angriffstürme']
]
export const skillGain=(k,i)=>i===5?third[k][2]:skillGains[k][i]
// Unresisted values at the hero's current spell power, before enemy-specific modifiers.
export const spellStrength=(h,rank)=>h.spell*(1+.35*(rank-1))
export const spellDamage=(k,i)=>i===5?[0,145,90,0,45,0,90,0,90][k]:[78,58,375][i]*(k===1?1.16:1)
export function skillValue(h,i,l=h.skills[i]){
 if(!l)return 'Inaktiv'
 const k=h.k,n=v=>String(Math.round(v*100)/100).replace('.',',')
 const pct=v=>n(v*l)+' %',sec=v=>n(v)+' s'
 if(i===3)return [pct(6)+' Schutz',n(.45*l)+' MP/s',pct(12)+' Heilung',pct(8)+' Schutz',
  '+'+shotRange(30)*l+' Reichweite',3*l+' LP/s',pct(25)+' gegen Zauberer',pct(8)+' Tempo',pct(10)+' Turmschaden'][k]
 if(i===4)return [2*l+' LP/s',pct(13)+' Zauberkraft','+'+5*l+' Dienerschaden',pct(40)+' Reflexion',
  '3. Schuss ×'+(1+l),'+'+50*l+' LP','+'+shotRange(25)*l+' Reichweite',
  '+'+15*l+' Basis-LP, +'+4*l+' MP',pct(6)+' Turmreichweite'][k]
 const q=i===0?h.paths?.[0]:null
 const mult=k===1&&q===1?1.35:k===6&&q===2?1.35:(k===7||k===8)&&q===2||k===5&&q===0?1.4:1
 const strength=spellStrength(h,l)*mult,amount=v=>Math.round(v*strength),damage=amount(spellDamage(k,i))+' Schaden'
 if(i===5){
  if(k===0)return sec(1+l*.1)+' Schutz'
  if(k===3)return amount(95)+' LP'
  if(k===5)return 30+5*l+' MP'
  if(k===7||k===4)return sec(1.5+l*.1)+' Betäubung'+(k===4?' · '+damage:'')
  return damage
 }
 if(k===2)return i===1?damage+' · '+amount(20)+' LP/Ziel':(i?h.level>=75?7:5:h.paths?.[0]===0?4:2)+' Skelette · '+sec((i?31:15)+4*l)
 if(k===5&&i!==1)return amount(i?500:110)+' LP'+(i?' · '+sec(32+3*l)+' Wächter':'')
 if(k===7&&i)return i===2?sec(12+l)+' Teamtempo':amount(55+15*h.skills[4])+' LP · '+(12+4*h.skills[4])+' MP'
 if(k===8&&i===1)return sec(4+l)+' Turmtempo'
 if(k===0&&i===2)return damage+' · '+amount(280)+' LP'
 if(k===3&&i!==1)return damage+' · '+(i?sec(9+l)+' Schutz':sec(3+l)+' Spott · '+sec(4+l)+' Rüstung')
 if(i===1&&[0,1,3,5].includes(k))return damage+' · '+sec(1.85+l*.1)+' Betäubung'
 if(k===4&&i===1)return damage+' · '+amount(18)+' Gift/s'
 if(k===6&&i)return damage+' · '+(i===1?sec(3+l)+' Stille':sec(3+.25*l)+' Betäubung')
 if(k===7)return damage+' · '+sec(2+l)+' Verlangsamung'
 return damage
}
export const aimed=(k,i)=>i===5?[1,2,4,6,8].includes(k):k===1||k===4||k===6||k===8&&i!==1||(k===2||k===5)&&i===1
export const castRange=h=>shotRange(420)+(h.k===6?shotRange(25)*h.skills[4]:0)
export const radius=(k,i)=>i===5?[220,105,155,0,120,240,150,185,160][k]:[[135,145,250],[115,150,210],[0,145,0],[190,165,240],[140,120,255],[270,145,0],[125,175,215],[160,280,0],[120,300,245]][k][i]
export const mana=[18,28,65,0,0,38], cooldown=[5,9,60,0,0,13]
export const mobs=['Ork','Skelett','Dämon','Spinne','Drache','Schwarzer Ritter','Goblin','Oger','Troll','Zombie','Geist','Lich','Höllenhund','Teufel','Wolf','Kobra','Wyvern','Feuerdrache','Lanzenträger','Kampfmagier','Ratte','Bär']
for(const [skin,model] of Object.entries(reinforcements))mobs[skin]=model.name
export const factions=[[0,6,7,8],[1,9,10,11],[2,12,13],[3,14,15,20,21],[4,16,17],[5,18,19]]
export const buildings=[
 ['Wachturm',90,'Schnelle Pfeile',220,22,.75],
 ['Kanonenturm',150,'Flächenschaden am Boden',235,47,1.85],
 ['Eisturm',135,'Verlangsamt Gegner',205,19,.9],
 ['Blitzturm',195,'Springt auf zwei weitere Ziele',220,31,1.1],
 ['Giftturm',145,'Vergiftet vier Sekunden',215,17,.95],
 ['Magierturm',210,'Starkes magisches Feuer',252,61,1.15],
 ['Flugabwehr',100,'Nur gegen Flugeinheiten',350,72,.72],
 ['Goldmine',180,'Eine Mine pro Held · 5 Stufen · Einkommen pro Sekunde, solange du lebst',0],
 ['Wachauge',80,'Vergrößert die Teamsicht im Kriegsnebel',380],
 ['Heiligtum',120,'Passive Heilung · 7 LP/s je Stufe für alle Helden im Radius',225],
 ['Bastion',125,'Senkt erlittenen Schaden',225],
 ['Kriegsbanner',150,'Stärkt Helden und Türme',225],
 ['Manabrunnen',110,'Regeneriert Mana',225],
 ['Schmiede',12,'Turmforschung für das Team',0],
 ['Akademie',15,'Erhöht Attribute des Teams',0],
 ['Händler',8,'Verkauft Ausrüstung und Verbrauchsgüter',0],
 ['Spellbringer',20,'Flüche und Gegenzauber mit eigenem Mana',0],
 ['Steinbruch',6,'Fördert Stein für die ganze Burg · 3 Stufen · alle 15, 10 oder 6 Sekunden',0]
]
export const quarry=17
export const quarrySeconds=level=>[0,15,10,6][level]
export const buildingCurrency=k=>k>=13?'Stein':'Gold'
export const buildingFunds=(t,h,k)=>k>=13?t.stone:h.gold
export const repairCost=20,repairCooldown=90
export const repairAmount=(t,c)=>Math.min(c.base-t.hp,Math.ceil(c.base*.05))
export const support=k=>k>=7&&k<=12
export const tech=[
 ['Mechanik',110,'Turmstufe 2 → 3 · Giftturm, ab Zitadelle auch Blitzturm'],
 ['Runenkunde',180,'Turmstufe 3 → 4 · Magierturm freischalten',0],
 ['Meisterbau',250,'Turmstufe 4 → 5 · auch für Unterstützungsgebäude',1],
 ['Stahlspitzen',120,'+25 % Turmschaden'],
 ['Optik',140,'+20 % Reichweite',3],
 ['Getriebe',170,'+25 % Feuerrate',3],
 ...attributes.map(a=>[a,125,'+4 '+a+' für alle Helden'])
]
export const expansionCooldown=30,spellCooldown=8,curseCooldown=30,counterCooldown=25
export const castleStages=[
 {name:'Vorposten',wave:0,seconds:12,cost:4,plans:[0,1]},
 {name:'Burg',wave:1,seconds:60,cost:12,plans:[2,8,7,17,15,16]},
 {name:'Festung',wave:2,seconds:90,cost:28,plans:[6,9,12,13,4]},
 {name:'Zitadelle',wave:5,seconds:120,cost:50,plans:[10,11,14,3,5]}
]
export const buildingLevel=buildings.map((_,k)=>castleStages.findIndex(s=>s.plans.includes(k))+1)
export const limit=(t,k)=>k===quarry?t.castle-1:k===7?[0,1,2,3,5][t.castle]:t.castle<=1?t.castle:2+t.tech.slice(0,3).filter(Boolean).length
export function upgradeLock(t,b){
 if(b.level>=(b.k===quarry?3:5))return 'Voll ausgebaut'
 if(b.level<limit(t,b.k))return ''
 if(b.k===7||b.k===quarry)return 'Benötigt Schloss '+(t.castle+1)
 return t.castle===1?'Benötigt Schloss 2':'Schmiede · '+tech[b.level-2][0]+' erforderlich'
}
export function buildingLock(t,k){
 if(t.castle===0)return 'Vorposten'
 if(k===16&&!t.competitive)return 'Nur im Wettkampf'
 if(k===8&&!t.fog&&!t.vision)return 'Kriegsnebel'
 if(t.castle<buildingLevel[k])return 'Schloss '+buildingLevel[k]
 if(k===5&&!t.tech[1])return tech[1][0]
 if((k===3||k===4)&&!t.tech[0])return tech[0][0]
 return ''
}
export const unlocked=(t,k)=>!buildingLock(t,k)
export const researchLevel=i=>[1,2,4,5].includes(i)?4:3
// The forge works through paid orders in sequence. The academy has one slot.
export const researchSeconds=i=>[20,30,40,20,30,30][i]??6
export function researchLock(t,h,i,b){
 const queue=b?.queue??[]
 const scheduled=k=>b?.study?.i===k||queue.some(order=>order.i===k)
 if(b?.study?.i===i)return 'Wird erforscht'
 if(scheduled(i))return 'Warteschlange · Platz '+(queue.findIndex(order=>order.i===i)+1)
 if(b?.study&&b.k!==13)return 'Forschung läuft'
 const [,price,,pre]=tech[i]
 if(t.tech[i])return 'Bereits erforscht'
 if(t.castle<researchLevel(i))return 'Benötigt Schloss '+researchLevel(i)+' · '+castleStages[researchLevel(i)-1].name
 if(pre!==undefined&&!t.tech[pre]&&!scheduled(pre))return 'Benötigt '+tech[pre][0]
 if(h.dead)return 'Held gefallen'
 if(h.gold<price)return 'Es fehlen '+(price-h.gold)+' Gold'
 return ''
}
export const completedWaves=s=>Math.max(0,s.wave-1)
export const upgradeSeconds=20
const mineCost=[0,200,340,540,800,0]
export const upgrade=b=>b.k===quarry?[0,8,14,0][b.level]:b.k===7?mineCost[b.level]:Math.ceil(buildings[b.k][1]*(.5+b.level*.22))
export const range=(b,t)=>{
 const owner=b.k<7&&t.heroes.find(h=>h.id===b.owner)
 return buildings[b.k][3]*(1+.045*(b.level-1)+(t.tech[4]?.2:0)+(owner?.k===8?.06*owner.skills[4]:0))
}
export function aura(t,a,k){
 let level=0
 for(const b of t.buildings)if(b.k===k&&!b.time&&distance(a,b)<=range(b,t))level=Math.max(level,b.level)
 return level
}
export const supportPower=(k,level)=>[7,9,15,4][k-9]*level
export const mineIncome=(b,config)=>[0,2,3,5,8,12][b.level]*config.gold/100
export function towerDamage(b,t){
 const owner=t.heroes.find(h=>h.id===b.owner)
 return buildings[b.k][4]*(1+.62*(b.level-1))*(t.tech[3]?1.25:1)*(1+supportPower(11,aura(t,b,11))/100)*(owner?.k===8?1+.1*owner.skills[3]:1)
}
export function upgradeBenefits(b,t,config){
 const next={...b,level:b.level+1}
 const compare=fn=>Math.round(fn(b))+' → '+Math.round(fn(next))
 if(b.k===quarry)return ['Sekunden pro Stein '+compare(o=>quarrySeconds(o.level))]
 if(b.k===7)return ['Gold/s '+[b,next].map(o=>mineIncome(o,config).toLocaleString('de-DE')).join(' → ')]
 if(b.k===8)return ['Sichtweite '+compare(o=>range(o,t))]
 const benefit=b.k<7?'Schaden '+compare(o=>towerDamage(o,t)):
   ['Heilung ','Schadensreduktion ','Angriffsbonus ','Mana '][b.k-9]+compare(o=>supportPower(o.k,o.level))+[' LP/s',' %',' %',' MP/s'][b.k-9]
 return [benefit,'Reichweite '+compare(o=>range(o,t))]
}
export const shopRadius=96

export const canShop=(h,b)=>!!b&&b.k===15&&!b.time&&!h.dead&&distance(h,b)<=shopRadius
export const heroAttack=(h,t)=>h.damage*(h.armor&&h.rage?1+.06*h.rage:1)*(h.power?2:1)*(h.bag.includes(relicStart)?1.2:1)*(1+supportPower(11,aura(t,h,11))/100)
export const attackInterval=h=>h.beat?.5:.8
export function attackRange(h,t,target={}){
 if(!meleeHero(h))return Math.round(h.range*(t.night?.5:1))
 const weapon=h.range-heroRadius-mobRadius
 return heroRadius+bodyRadius(target)+Math.round(weapon*(t.night?.5:1))
}
export const equipped=(h,i)=>h.bag.includes(goods.length+i)
export const recovery=(h,i)=>cooldown[i]*(i===2&&h.level>=40||i<2&&h.paths?.[2]===0?.8:1)*(i!==2&&equipped(h,7)?.8:1)
export const defense=(h,t)=>Math.min(.8,(h.k===0?.06:h.k===3?.08:0)*h.skills[3]+supportPower(10,aura(t,h,10))/100+(h.armor?.4:0))
export const healthRegen=h=>1+(h.k===0?2*h.skills[4]:0)+(equipped(h,8)?9:0)+(h.bag.includes(relicStart+1)?30:0)
export const manaRegen=(h,t)=>t.night?0:2.5+(h.paths?.[2]===2?3:0)+Math.min(1.5,h.attr[2]*.0225)+(h.k===1?h.skills[3]*.45:0)+supportPower(12,aura(t,h,12))+(equipped(h,5)?3:0)+(h.bag.includes(relicStart+1)?8:0)
export const pickupRadius=54
export const goods=[
 ['Heiltrank',35,'+60 % Leben'],['Manatrank',25,'+80 Mana'],['Eiltrank',35,'15 s doppeltes Lauftempo'],
 ['Stärketrank',45,'15 s doppelter Angriff'],['Unverwundbarkeit',90,'6 s Schutz'],['Gruppenheilung',80,'+45 % Leben im Team'],
 ['Heimkehr',20,'Sofort zur Burg. Anfliegende Geschosse verfehlen dich.'],['Seelenstein',180,'Im Tod selbst wiederbeleben'],['Söldner',90,'Zwei Kämpfer mit je 180 Leben bleiben bis zum Tod']
]
export const equipment=[
 ['Glutklinge',180,'+24 Angriff'],['Sternenstab',190,'+35 % Zauberkraft'],['Mondbogen',190,'+10 Angriff, für Fernkämpfer zusätzlich +'+shotRange(65)+' Reichweite'],
 ['Burgpanzer',175,'+180 Leben'],['Läuferweste',145,'+25 % Lauftempo und +60 Leben'],['Seidenrobe',150,'Maximales Mana +60 · Manaregeneration +3 MP/s'],
 ['Blutamulett',220,'Normale Angriffe heilen um 15 % des verursachten Schadens'],['Eiskristall',210,'20 % kürzere Abklingzeiten für Q, W und F'],['Smaragdring',165,'+9 Leben pro Sekunde']
]
// Hunt relics share normal inventory slots, but cannot be bought.
export const relics=[
 ['Sonnenherz',400,'+20 % Angriff und Zauberkraft'],
 ['Mondträne',400,'+30 Leben und +8 Mana pro Sekunde']
]
export const relicStart=goods.length+equipment.length
export const inventoryItem=k=>goods[k]??equipment[k-goods.length]??relics[k-relicStart]
export const spellCapacity=300
export const spellSource=t=>t.buildings.find(b=>b.k===16&&!b.time)
export const respawnTime=h=>30+h.level
export const curses=[
 ['Blutrausch',95,'+55 % Lauftempo für die Horde','rush'],['Zeitkrümmung',120,'30 s halbes Feuertempo für Türme','ban'],
 ['Höllenpforte',155,'Nach 4 s kommen drei Elitegegner. Läuterung schließt das Portal vorher.','portal'],
 ['Finsternis',110,'Halbiert Schussweite und Waffenreichweite ab Körperkontakt und blockiert Manaregeneration','night'],
 ['Doppelgänger',135,'30 s doppelte Truppen mit halben LP und halbem Schaden','echo'],
 ['Werkbann',125,'30 s Stillstand bei Ausbauten und Forschung','delay'],
 ['Goldfluch',120,'30 s keine Goldproduktion in Minen. Abschüsse und Beute zählen weiter.','goldCurse'],
 ['Knochenregen',145,'30 s lang erscheinen alle 5 s zwei Skelette auf dem Weg zur Burg. Läuterung stoppt den Nachschub.','boneRain']
]
export const counters=[['Läuterung',85,'Hebt alle aktiven Flüche auf und schließt offene Portale'],['Runenschutz',120,'Blockiert neue Flüche für 12 Sekunden']]
export const roles={
  grunt:['Kämpfer','Greift im Nahkampf an'],tank:['Schildträger','Rüstung reduziert Schaden'],
  archer:['Schütze','Feuert aus der Entfernung auf Helden'],healer:['Heiler','Heilt verwundete Gegner im Umkreis'],
  summoner:['Beschwörer','Ruft zweimal Verstärkung'],mage:['Kampfmagier','Wirkt einen verzögerten Feuerkreis. Ausweichen oder unterbrechen!'],
  air:['Flieger','Nur mit Fernangriffen oder Magie zu treffen · Immun gegen Kanonentürme'],shade:['Schatten','Nahkämpfer mit Eisresistenz']
}
// One unit profile per portal wave. Bosses lead their own kind.
export const waves=[
 ['Orks','Nahkämpfer früh abfangen','grunt',0],
 ['Schwarze Ritter','Panzerung mit Magie überwinden','tank',5],
 ['Geister','Eisresistenz · Feuer einsetzen','shade',10],
 ['Wyvern','Flugabwehr aufbauen','air',16],
 ['Kampfmagier','Feuerkreisen ausweichen','mage',19],
 ['Liche','Beschwörungen unterbrechen','summoner',11],
 ['Trolle','Fernkämpfer in den Nahkampf zwingen','archer',8],
 ['Zombieheiler','Ziele einzeln ausschalten','healer',9],
 ['Höllenhunde','Elite · Den Weg mit Eis sichern','grunt',12],
 ['Oger','Schwer gepanzerte Nahkämpfer','tank',7]
]
export const groupTicks=50,waveTicks=groupTicks*10
const hunts=[
 ['Goldläufer','Jeder Abschuss bringt dreifaches Gold','grunt',6,'gold'],
 ['Lebensboten','Jeder Abschuss heilt die Burg um 60 LP','grunt',14,'life'],
 ['Kristallträger','Je fünf Abschüsse ergeben einen Lebenskristall','grunt',20,'crystal'],
 ['Reliquienjäger','Je zehn Abschüsse bringen eine seltene Reliquie','grunt',21,'relic']
]
export const finalWave=['Belagerungsfürst','Besiegt den Endgegner vor dem Burgtor','tank',5]
export const raidBoss=(w,c)=>w>0&&w%c.boss===0&&!waveFor(w)[4]
export const fireRadius=105,fireDelay=1.6
export const waveSize=(wave,difficulty)=>Math.round(Math.min(40,21+wave)*[.68,.84,1,1.18,1.36][difficulty])
const huntWaves=[9,14,21,26]
const cycle=Array.from({length:30},(_,i)=>hunts[huntWaves.indexOf(i+1)]??waves[i%waves.length])
for(const [skin,{wave,name,title}] of Object.entries(reinforcements)){
 const entry=cycle[wave-1].slice()
 entry[0]=title??name
 entry[3]=Number(skin)
 cycle[wave-1]=entry
}
export const waveFor=w=>cycle[(Math.max(1,w)-1)%cycle.length]
export function enemyLabel(unit){
 const name=bossName(unit)
 return name?'Boss · '+name:(unit.boss?'Boss · ':unit.elite?'Elite · ':'')+mobs[unit.skin]
}
export function waveLeader(w){
 const name=reinforcements[waveFor(w)[3]]?.bossName
 return name?'Boss '+name:'Boss'
}
export const bossPath=(w,c,n)=>(Math.max(1,Math.floor(w/c.boss))-1)%n
export const breachCost=m=>m.boss?600:m.elite?240:120
export const W=52*32,H=112*32
// Retired layout IDs still resolve to Felsenpass.
export function mapFor(layout,land=mapLand(layout)){
 return maps.get(layoutId(layout)).create(land)
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const inside=(p,map)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=(map?.W??W)&&p.y<=(map?.H??H)
export function onRoad(map,p,r=58){
 return (map.roads??map.paths).some(line=>line.slice(1).some((b,i)=>{
  const a=line[i],dx=b.x-a.x,dy=b.y-a.y
  const u=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)))
  return distance(p,{x:a.x+dx*u,y:a.y+dy*u})<r
 }))
}
export const CELL=64
export const courtyardOnly=k=>k===7||k>=13
export const repairKit='repair'
export const courtyardRadius=5*CELL
export const inCourtyard=(map,p)=>distance(map.end,p)<=courtyardRadius
export function serviceStatus(t,k,builder){
 if(k===7&&builder){
  const mine=t.buildings.find(o=>o.k===7&&o.owner===builder.id)
  if(mine)return mine.time?'Im Bau':'Vorhanden'
  if(builder.buildQueue?.some(o=>o.k===7))return 'Geplant'
 }
 if(k<13)return ''
 const site=t.buildings.find(b=>b.k===k)
 if(site)return site.time?'Im Bau':'Vorhanden'
 return t.heroes?.some(h=>h.buildQueue?.some(b=>b.k===k))?'Geplant':''
}
export const buildSite=p=>({x:Math.floor(p.x/CELL)*CELL+CELL/2,y:Math.floor(p.y/CELL)*CELL+CELL/2})
export const workPoint=(map,p)=>({x:p.x,y:p.y+(p.y+55<map.H?42:-42)})
export function groundBlock(map,p){
 if(!inside(p,map)||p.x<CELL/2||p.y<CELL/2||p.x>map.W-CELL/2||p.y>map.H-CELL/2)return 'Zu nah am Kartenrand'
 if(map.shrine&&distance(map.shrine,p)<88)return 'Heilungsschrein freihalten'
 if(distance(map.end,p)<120||onRoad(map,p,80))return 'Burg und Wege freihalten'
 return terrainBlock(map,p)
}
export function occupiedSite(t,p,builder){
 for(const list of [t.heroes,t.mobs,t.pets])for(const a of list??[]){
  if(a===builder||list===t.pets&&builder&&a.owner===builder.id||a.dead||a.hp<=0||list===t.mobs&&a.k===4)continue
  if(Math.abs(p.x-a.x)<41&&Math.abs(p.y-a.y)<41)return true
 }
 return false
}
export function blocked(map,t,p,k,builder){
 if(!inside(p,map))return 'Zu nah am Kartenrand'
 p=buildSite(p)
 if(k===7&&serviceStatus(t,k,builder))return 'Nur eine Goldmine pro Held'
 if(k>=13&&serviceStatus(t,k))return 'Im Team bereits vorhanden'
 if(courtyardOnly(k)&&!inCourtyard(map,p))return 'Nur im Burghof · maximal 5 Felder vom Schloss'
 const unsuitable=groundBlock(map,p)
 if(unsuitable)return unsuitable
 function conflict(sites){
  for(const b of sites){
   if(b.x===p.x&&b.y===p.y)return 'Bauplatz belegt'
   if(support(k)&&support(b.k)&&distance(b,p)<170)return 'Unterstützungstürme brauchen 170 Abstand'
  }
 }
 const error=conflict(t.buildings)
 if(error)return error
 for(const h of t.heroes??[]){
  if(!h.buildQueue?.length)continue
  const reserved=conflict(h.buildQueue)
  if(reserved)return reserved
 }
 if(occupiedSite(t,p,builder))return 'Einheit auf dem Bauplatz'
}
export const nextXP=h=>90+5*h.level
export const effects=['#fff2a1','#ff7039','#6beaff','#ffe965','#9bf237','#ce77ff','#ffce84']
