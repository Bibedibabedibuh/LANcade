import {frontiers} from './frontiers.js'
import {fieldError} from './labyrinth.js'
import {paceFor,castleStages,researchWave} from './pacing.js'
export {paceFor,castleStages,researchWave,stagesFor,researchSeconds,upgradeSeconds} from './pacing.js'
import {airBossCycle,bosses,bossIndex} from './advancement.js'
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
 [10,{name:'Natternhain',land:0,create:groveMap}],
 ...frontiers
])
export const layoutId=id=>maps.has(id)?id:passLayout
export const mapTitle=id=>maps.get(layoutId(id)).name
export const mapLand=id=>maps.get(layoutId(id)).land
export const colors=['#63bdff','#ff5555','#69ef83','#ffcd57','#ce81ff','#47efdc','#ff84be','#ff8a45','#b5e04f','#a19cff','#fff5d5','#ba8961']
export const heroColor=hero=>globalThis.parent?.PARTY?.playerColor?.(hero.id)||colors[hero.slot]
// Lobby value only. The simulation uses the continuous-stream finale.
export const lastFlag=-1
export const flagGoal='Unbegrenzte Wellen. Sobald nur noch eine Burg steht, gewinnt sie und die Runde endet.'
export const settings={
 mode:['Spielmodus',['Gemeinsame Burg','Jeder für sich','Teamkampf'],1,
  'Ihr verteidigt eine Burg gemeinsam, jeder eine eigene oder eine Burg pro Team. Die Teams legt der Host unter „Spieler“ fest.'],
 layout:['Karte',[...maps.keys()],passLayout,
  'Felsenpass führt durch die Kartenmitte. Zwillingsklamm hat zwei getrennte Brücken. Im Natternhain treffen sich die Gegner früh und laufen durch zwei enge Kehren. Drachenauge umrundet einen See, Frostgeflecht hat drei Kreuzungen. Auf Schilftor und Freimark lenken Türme die Gegner im markierten Baufeld. Zum Vergrößern die Karte anklicken.'],
 land:['Landschaft',['Grünwald','Frostpass','Totengrund','Glutberge','Dünenruinen','Blutreich'],0,
  'Bestimmt das Aussehen der gewählten Karte. Wege und Bauplätze bleiben gleich. Bodeneinheiten überqueren Wasser nur auf Brücken.'],
 gore:['Gore',['Normal','Hoch','Lächerlich'],0,'Mehr Blut, Knochen und umherfliegende Teile bei besiegten Gegnern. Die Einstellung gilt für alle Spieler und verändert nur die Darstellung.'],
 fog:['Kriegsnebel',['Aus','An'],0,
  'An zeigt die Sicht eurer Einheiten und Gebäude. Aus zeigt die ganze Karte. Schattenbosse und Sonnenfinsternis können die Sicht vorübergehend einschränken. Unsichtbare Gegner brauchen immer ein Wachauge.'],
 difficulty:['Schwierigkeit',['Leicht','Normal','Schwer'],1,
  'Leicht verringert Gegnerzahl, Leben und Schaden. Auf Schwer steigt der zusätzliche Druck ab Welle 3 bis Welle 10. Gegnerleben und Schaden hängen auch von der Teamgröße bei Spielstart ab. Die Bot-Stärke unter „Spieler“ ändert nur das Verhalten der Helden.'],
 waves:['Wellen',[0,lastFlag,1,3,5,10,15,20,25,30,40,50,60,80,100],0,
  'Endlosrekord läuft bis zum Fall aller Burgen. Letzte Fahne endet mit der letzten stehenden Burg und braucht mindestens zwei Parteien. Bei einem Wellenlimit gilt die gewählte Endphase. Die Entwicklung folgt immer dem 100-Wellen-Plan.'],
 wait:['Vorbereitung (s)',[5,10,15,20,30,45,60,90],10,
  'Zeit zum Positionieren vor der ersten Welle. Der Vorposten kostet vier Stein. Die ersten zwölf regulären Abschüsse liefern dafür vier Stein. Alle 50 Sekunden wechselt der Gegnertyp. Gegner früherer Wellen marschieren weiter.'],
 finale:['Endphase',['Burgwertung','Endgegner','Endlosstrom'],0,
  'Nach der letzten Welle die übrigen Gegner besiegen und werten, einen zusätzlichen Endgegner abwehren oder immer stärkere Wellen überleben. Beim Endlosstrom gewinnt im Wettbewerb die letzte stehende Burg. Mit „Endlos“ unter Wellen spielt sie weiter, bis sie ebenfalls fällt.'],
 boss:['Boss alle … Wellen',[1,2,3,4,5,6,8,10,15,20],5,
  'Bei 5 erscheint ein Boss in Welle 5, 10, 15 und so weiter. Bonusjagden ersetzen den regulären Boss. Ab Welle 44 kommt alle 20 Wellen ein Luftboss. Bei Überschneidungen erscheint nur ein Boss. Alle 25 Wellen kommt zusätzlich ein Titan. Jeder besiegte Boss hinterlässt einen Lebenskristall, Beute auf der Karte und eine persönliche Belohnung zur Wahl.'],
 gold:['Gold (%)',[50,75,100,125,150,200,300],100,
  'Bestimmt, wie viel Gold Abschüsse und Goldminen einbringen. Nur lebende Helden teilen sich die Beute. 200 % verdoppelt die Erträge. Das Startgold bleibt gleich.'],
 xp:['Erfahrung (%)',[50,75,100,125,150,200,300],100,
  'Bestimmt die Erfahrung pro besiegtem Gegner. Der Anteil jedes lebenden Helden zählt im Kampf voll, bei Turmwache zur Hälfte. Gold bleibt unverändert.'],
 speed:['Bautempo (%)',[50,75,100,125,150,200,300],100,
  'Gilt für Neubauten, Turm- und Schlossausbau sowie Forschung. Bei 200 % dauert alles halb so lange, bei 50 % doppelt so lange.'],
 gate:['Torregel',['Belagerung','Durchbruch'],0,
  'Bei Belagerung greifen Gegner am Tor weiter an. Bei Durchbruch verschwinden sie sofort und kosten 95 Burgleben, Elite 190, Bosse 500. Dafür gibt es keine Beute.'],
 base:['Burgleben',[500,1000,2000,3000,5000,10000,20000],3000,
  'Mit so vielen Lebenspunkten startet jede Burg. Bei null fällt sie. Im Wettkampf zählen die übrigen Lebenspunkte für die Endwertung.']
}
export {botLevels} from '../bot-levels.js'
export const defaultBotLevel=1
export const defaults=Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,v[2]]))
export function valid(k,v){
 const list=Object.hasOwn(settings,k)&&settings[k][1]
 return !!list&&Number.isInteger(v)&&(typeof list[0]==='string'?v>=0&&v<list.length:list.includes(v))
}
import {abilities,attacks,recharge,ranksText} from './hero-kit.js'
export * from './hero-kit.js'
export const attributes=['Kraft','Vitalität','Geist']
export const heroes=[
 ['Ritter','Frontkämpfer',460,42,knightReach],
 ['Magier','Flächenschaden',255,28,shotRange(260)],
 ['Hexenmeister','Beschwörung',315,28,shotRange(225)],
 ['Krieger','Frontkämpfer',680,54,warriorReach],
 ['Waldläufer','Fernkampf',325,35,shotRange(325)],
 ['Druide','Unterstützung',345,26,shotRange(225)],
 ['Sturmrufer','Kontrolle',275,23,shotRange(245)],
 ['Bardin','Unterstützung',358,21,shotRange(230)],
 ['Pionier','Technik',380,30,shotRange(190)]
].map((row,k)=>[...row,abilities[k].map(a=>a[0]),abilities[k].map(a=>a[1])])
export const meleeHero=h=>h.k===0||h.k===3
export const canTarget=(h,m)=>!meleeHero(h)||m.k!==4
export const castRange=h=>shotRange(420)
export const skillValue=ranksText
export const mobs=['Ork','Skelett','Dämon','Spinne','Drache','Schwarzer Ritter','Goblin','Oger','Troll','Zombie','Geist','Lich','Höllenhund','Teufel','Wolf','Kobra','Wyvern','Feuerdrache','Lanzenträger','Kampfmagier','Ratte','Bär']
for(const [skin,model] of Object.entries(reinforcements))mobs[skin]=model.name
export const factions=[[0,6,7,8],[1,9,10,11],[2,12,13],[3,14,15,20,21],[4,16,17],[5,18,19]]
import {boost,titans,wavesOfAttack} from './endgame.js'
export const buildings=[
 ['Wachturm',90,'Schnelle Pfeile',220,22,.75],
 ['Kanonenturm',150,'Flächenschaden am Boden',235,47,1.85],
 ['Eisturm',135,'Verlangsamt Gegner',205,19,.9],
 ['Blitzturm',195,'Springt auf zwei weitere Ziele',220,31,1.1],
 ['Giftturm',145,'Vergiftet vier Sekunden',215,17,.95],
 ['Magierturm',210,'Starkes magisches Feuer',252,61,1.15],
 ['Flugabwehr',100,'Nur Flieger · 150 % Schaden',350,72,.72],
 ['Goldmine',150,'Eine Mine pro Held · 5 Stufen · Einkommen pro Sekunde, solange du lebst',0],
 ['Wachauge',80,'Deckt unsichtbare Gegner im Radius auf · Vergrößert die Teamsicht',380],
 ['Heiligtum',120,'Passive Heilung · 7 LP/s je Stufe für alle Helden im Radius',225],
 ['Bastion',125,'Schützt Helden und stellt pro Stufe einen Krieger zur Wache ab',225],
 ['Kriegsbanner',150,'Stärkt Helden und Türme',225],
 ['Manabrunnen',110,'Regeneriert Mana',225],
 ['Schmiede',30,'Turmforschung für das Team',0],
 ['Akademie',40,'Erhöht Attribute des Teams',0],
 ['Waffenkammer',5,'Waffen, Rüstungen und Söldner',0],
 ['Spellbringer',50,'Bosse rufen, Runenzauber und Zeitspalte wirken · Im Wettkampf auch Angriff und Flüche',0],
 ['Steinbruch',12,'Fördert Stein für die ganze Burg · 3 Stufen · alle 15, 10 oder 6 Sekunden',0],
 ['Halle der Ahnen',50,'Wiederholbare Teamforschung nach Abschluss aller regulären Forschungen',0],
 ['Apotheke',4,'Tränke und Schriftrollen für Schutz und Heilung',0],
 ['Arkanladen',6,'Magische Ausrüstung, Heimkehrbuch und Seelenstein',0]
]
export const guardSeconds=12
export const quarry=17
export const quarrySeconds=level=>[0,15,10,6][level]
export const buildingCurrency=k=>k>=13?'Stein':'Gold'
export const buildingFunds=(t,h,k)=>k>=13?t.stone:h.gold
export const repairCost=20,repairCooldown=90
export const repairAmount=(t,c)=>Math.min((t.maxHp??c.base)-t.hp,Math.ceil((t.maxHp??c.base)*.05))
export const supportSpacing=170
export const support=k=>k>=7&&k<=12
export const tech=[
 ['Mechanik',200,'Turmstufe 2 → 3 · Giftturm, ab Zitadelle auch Blitzturm'],
 ['Runenkunde',400,'Turmstufe 3 → 4 · Magierturm freischalten',0],
 ['Meisterbau',750,'Turmstufe 4 → 5 · auch für Unterstützungsgebäude',1],
 ['Stahlspitzen',250,'+25 % Turmschaden'],
 ['Optik',300,'+20 % Reichweite',3],
 ['Getriebe',400,'+25 % Feuerrate',3],
 ...attributes.map(a=>[a,300,'+4 '+a+' für alle Helden'])
]
export const spellCooldown=8,curseCooldown=30,counterCooldown=25
export const buildingCost=(t,k)=>k<13?buildings[k][1]:Math.round(buildings[k][1]*paceFor(t).cost)
export function researchCost(t,i){
 // Extra allies increase the party bounty, but each pays from a personal purse.
 const allies=(t.heroes?.length??1)-1
 return Math.round(tech[i][1]*paceFor(t).cost*(1+Math.min(5,allies)*.08))
}
export const buildingLevel=buildings.map((_,k)=>castleStages.findIndex(s=>s.plans.includes(k))+1)
export const limit=(t,k)=>k===quarry?t.castle-1:k===7?[0,1,2,3,t.tech[1]?5:4][t.castle]:t.castle<=1?t.castle:2+t.tech.slice(0,3).filter(Boolean).length
export function upgradeLock(t,b){
 if(b.level>=(b.k===quarry?3:5))return 'Voll ausgebaut'
 if(restores(b.k)){
  const conflict=auraConflict(t,{...b,level:b.level+1})
  if(conflict)return conflict
 }
 if(b.level<limit(t,b.k))return ''
 if(b.k===7&&b.level===4)return 'Schmiede · Runenkunde erforderlich'
 if(b.k===7||b.k===quarry)return 'Benötigt Schloss '+(t.castle+1)
 return t.castle===1?'Benötigt Schloss 2':'Schmiede · '+tech[b.level-2][0]+' erforderlich'
}
export function buildingLock(t,k){
 if(t.castle===0)return 'Vorposten'
 if(t.castle<buildingLevel[k])return 'Schloss '+buildingLevel[k]
 if(k===5&&!t.tech[1])return tech[1][0]
 if((k===3||k===4)&&!t.tech[0])return tech[0][0]
 return ''
}
export const unlocked=(t,k)=>!buildingLock(t,k)
export const researchLevel=i=>[1,2,4,5].includes(i)?4:3
// The forge works through paid orders in sequence. The academy has one slot.
export function researchLock(t,h,i,b){
 const queue=b?.queue??[]
 const scheduled=k=>b?.study?.i===k||queue.some(order=>order.i===k)
 if(b?.study?.i===i)return 'Wird erforscht'
 if(scheduled(i))return 'Warteschlange · Platz '+(queue.findIndex(order=>order.i===i)+1)
 if(b?.study&&b.k!==13)return 'Forschung läuft'
 const price=researchCost(t,i),pre=tech[i][3]
 if(t.tech[i])return 'Bereits erforscht'
 if(i===4){
  const conflict=auraConflict(t,null,true)
  if(conflict)return conflict
 }
 if(t.castle<researchLevel(i))return 'Benötigt Schloss '+researchLevel(i)+' · '+castleStages[researchLevel(i)-1].name
 const wave=researchWave(t,i)
 if((t.cleared??0)<wave)return 'Nach Welle '+wave
 if(pre!==undefined&&!t.tech[pre]&&!scheduled(pre))return 'Benötigt '+tech[pre][0]
 if(h.dead)return 'Held gefallen'
 if(h.gold<price)return 'Es fehlen '+(price-h.gold)+' Gold'
 return ''
}
export const completedWaves=s=>Math.max(0,s.wave-1)
export function upgrade(b,t){
 const level=b.level
 const factor=paceFor(t).cost
 if(b.k===quarry)return Math.round(([0,8,14][level]??0)*factor)
 const price=b.k===7?[0,200,350,500,750][level]:buildings[b.k][1]*[0,1,150/90,250/90,400/90][level]
 // The first upgrade only pays a quarter of the surcharge.
 return Math.round((price||0)*(1+(factor-1)*level/4))
}
export const range=(b,t)=>{
 const owner=b.k<7&&t.heroes.find(h=>h.id===b.owner)
 return buildings[b.k][3]*(1+.045*(b.level-1)+(t.tech[4]?.2:0))
}
// An upgrade retains the last operational sight radius until the new level completes.
export function buildingSight(b,t){
 if(b.time&&b.level<=1)return 0
 const r=range(b.time?{...b,level:b.level-1}:b,t)
 return b.k===8?r:Math.max(200,r+48)
}
export function aura(t,a,k){
 let level=0
 for(const b of t.buildings)if(b.k===k&&!b.time&&distance(a,b)<=range(b,t))level=Math.max(level,b.level)
 return level
}
export const supportPower=(k,level)=>[7,9,15,4][k-9]*level
export const mineIncome=(b,config)=>[0,1,2,3.5,5,7][b.level]*config.gold/100
export const airDamage=k=>k===6?1.5:k===1?0:.5
export function towerDamage(b,t){
 const owner=t.heroes.find(h=>h.id===b.owner)
 return boost(t,0)*buildings[b.k][4]*[0,1,1.62,2.24,2.95,4.35][b.level]*(t.tech[3]?1.25:1)*(1+supportPower(11,aura(t,b,11))/100)
}
export function upgradeBenefits(b,t,config){
 const next={...b,level:b.level+1}
 const compare=fn=>Math.round(fn(b))+' → '+Math.round(fn(next))
 if(b.k===quarry)return ['Sekunden pro Stein '+compare(o=>quarrySeconds(o.level))]
 if(b.k===7)return ['Gold/s '+[b,next].map(o=>mineIncome(o,config).toLocaleString('de-DE')).join(' → ')]
 if(b.k===8)return ['Sichtweite '+compare(o=>range(o,t))]
 const benefit=b.k===6?'Luftschaden '+compare(o=>towerDamage(o,t)*airDamage(6)):b.k<7?'Schaden '+compare(o=>towerDamage(o,t)):
   ['Heilung ','Schadensreduktion ','Angriffsbonus ','Mana '][b.k-9]+compare(o=>supportPower(o.k,o.level))+[' LP/s',' %',' %',' MP/s'][b.k-9]
 return [...(b.k===10?['Krieger '+b.level+' → '+next.level]:[]),benefit,'Reichweite '+compare(o=>range(o,t))]
}
export const shopRadius=96

// Keep inventory and command IDs stable across merchants and boss drops.
export const armory=15,apothecary=19,arcana=20
export const stores=[armory,apothecary,arcana]
export const isStore=k=>stores.includes(k)
export const vendorFor=(type,i)=>type==='equip'?
 ([1,5,6,7,8].includes(i)?arcana:armory):
 (i===8?armory:i<6?apothecary:arcana)
export const canShop=(h,b)=>!!b&&isStore(b.k)&&!b.time&&!h.dead&&h.hp>0&&distance(h,b)<=shopRadius
export const heroAttack=(h,t)=>h.damage*(h.k===4&&h.braced?1.82:1)*(h.power?2:1)*(h.bag.includes(relicStart)?1.2:1)*(1+supportPower(11,aura(t,h,11))/100)
export const attackInterval=h=>(h.k===4&&h.braced?1.25:attacks[h.k][2])/(h.beat?1.45:1)/(h.overdrive?1.65:1)
export function attackRange(h,t,target={}){
 const reach=h.range*(h.k===4&&h.braced?1.6:1)*(h.artifact===3?1.25:1)
 if(!meleeHero(h))return Math.round(reach*(t.night?.5:1))
 const weapon=reach-heroRadius-mobRadius
 return heroRadius+bodyRadius(target)+Math.round(weapon*(t.night?.5:1))
}
export const equipped=(h,i)=>h.bag.includes(goods.length+i)
export const recovery=(h,i)=>recharge[h.k][i]*(h.artifact===7?.8:1)*(i!==2&&equipped(h,7)?.8:1)
export const defense=(h,t)=>Math.min(.8,(h.k===3&&h.braced?.18+.032*h.skills[3]:0)+(h.bulwark?.52:0)+supportPower(10,aura(t,h,10))/100+(h.armor?.4:0))
export const healthRegen=h=>(1+(meleeHero(h)?h.max*.004:0))*(h.k===3?1.2:1)+(h.artifact===5?15:0)+(equipped(h,8)?9:0)+(h.bag.includes(relicStart+1)?30:0)
export const manaRegen=(h,t)=>t.night?0:2.5+(h.artifact===5?5:0)+((h.level??1)-1)*.03+supportPower(12,aura(t,h,12))+(equipped(h,5)?3:0)+(h.bag.includes(relicStart+1)?8:0)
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
export const championCost=100,championCooldown=60
export const tempos=[1,2,4,8,16]
export const invaders=[
 {name:'Eisenzorn',skin:7,role:'tank',radius:240,tip:'Welleneinheiten im Ring erhalten +30 % Schaden und Tempo. Nicht stapelbar.'},
 {name:'Glutvergelter',skin:19,role:'mage',radius:290,tip:'Feuerbälle gegen Helden. Komet auf die Burg nach 10 s, dann alle 15 s.'},
 {name:'Himmelsrufer',skin:8,role:'archer',radius:410,tip:'Langbogen und bis zu zwei Greifen. Erster Ruf nach 10 s, dann alle 15 s.'}
]
export const champions=[
 {name:'Eisenwacht',k:3,radius:225,tip:'Bindet Bodengegner im Nahkampf und zieht ihre Angriffe auf sich.'},
 {name:'Glutweber',k:1,radius:310,tip:'Feuerkugeln treffen Gruppen im Umkreis von 95. Auch gegen Flieger.'},
 {name:'Himmelsjäger',k:4,radius:390,tip:'Zielt zuerst auf Flieger, dann auf Bosse. Doppelter Schaden gegen beide.'}
]
export const spellCapacity=300
export const spellSource=t=>t.buildings.find(b=>b.k===16&&!b.time)
export const respawnTime=h=>30+h.level
export const curses=[
 ['Blutrausch',95,'+55 % Lauftempo für die Horde','rush'],['Zeitkrümmung',120,'30 s halbes Feuertempo für Türme','ban'],
 ['Höllenpforte',155,'Nach 4 s kommen drei Elitegegner.','portal'],
 ['Finsternis',110,'Halbiert Schussweite und Waffenreichweite ab Körperkontakt und blockiert Manaregeneration','night'],
 ['Doppelgänger',135,'30 s doppelte Truppen mit halben LP und halbem Schaden','echo'],
 ['Werkbann',125,'30 s Stillstand bei Ausbauten und Forschung','delay'],
 ['Goldfluch',120,'30 s keine Goldproduktion in Minen. Abschüsse und Beute zählen weiter.','goldCurse'],
 ['Knochenregen',145,'30 s lang erscheinen alle 5 s zwei Skelette auf dem Weg zur Burg.','boneRain']
]
export const counters=[['Zeitspalte',85,'Hält vorhandene Welleneinheiten 15 s an. Neue Gegner laufen weiter.'],['Runenzauber',120,'Burg 15 s immun gegen Schaden und neue Flüche.']]
export const ritualRange=180,ritualTime=2,raisedHealth=.35
export const roles={
  raiser:['Seelenrufer','Belebt einmal einen nahen Gefallenen mit '+Math.round(raisedHealth*100)+' % Leben wieder. Ritual dauert '+ritualTime+' s.'],
  grunt:['Kämpfer','Greift im Nahkampf an'],tank:['Schildträger','Rüstung reduziert Schaden'],
  archer:['Schütze','Feuert aus der Entfernung auf Helden'],healer:['Heiler','Heilt verwundete Gegner im Umkreis'],
  summoner:['Beschwörer','Ruft zweimal Verstärkung'],mage:['Kampfmagier','Wirkt einen verzögerten Feuerkreis. Ausweichen oder unterbrechen!'],
  air:['Flieger','Flugabwehr 150 % · Kanonen 0 % · andere Türme 50 % · Fernkampf und Magie der Helden unverändert'],shade:['Schatten','Nahkämpfer mit Eisresistenz']
}
// One unit profile per portal wave. Bosses lead their own kind.
export const waves=[
 ['Orks','Nahkämpfer früh abfangen','grunt',0],
 ['Schwarze Ritter','Panzerung mit Magie überwinden','tank',5],
 ['Geister','Eisresistenz · Feuer einsetzen','shade',10],
 ['Wyvern','Ab der Burg Flugabwehr errichten','air',16],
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
export const airWave=w=>w===4||w>=24&&w%10===4
export const raidBoss=(w,c)=>w>0&&!waveFor(w)[4]&&(w%c.boss===0||w>=44&&(w-44)%20===0)
export const fireRadius=105,fireDelay=1.6
// Phase in additional enemies after the outpost. Large count swings also
// change income, so health and damage carry most of the difficulty scale.
export const difficultyRamp=wave=>Math.min(1,Math.max(0,(wave-2)/8))
export function waveSize(wave,difficulty){
 const delta=[-.10,0,.08][difficulty]
 // More frequent attacks still bring more enemies overall. Trim batch
 // size as the interval shortens so a single crossing can keep up.
 const batch=Math.min(40,21+wave)-Math.max(0,wavesOfAttack(wave)-11)
 return Math.round(batch*(1+delta*(delta>0?difficultyRamp(wave):1)))
}
const huntWaves=[9,14,21,26]
const cycle=Array.from({length:30},(_,i)=>hunts[huntWaves.indexOf(i+1)]??waves[i%waves.length])
for(const [skin,{wave,name,title}] of Object.entries(reinforcements)){
 const entry=cycle[wave-1].slice()
 entry[0]=title??name
 entry[3]=Number(skin)
 cycle[wave-1]=entry
}
const soulWave=['Seelenrufer','Ritual durch Betäubung, Stille oder Töten unterbrechen','raiser',9]
const firstFlight=['Wyvern','Leichte Flieger · Wachtürme reichen aus. Flugabwehr folgt ab der Burg.','air',16]
const heavyFlights=[['Drachen',4],['Feuerdrachen',17],['Wyvern',16]].map(([name,skin])=>
 [name,'Verstärkte Flieger · Flugabwehr am letzten Wegstück ausbauen','air',skin])
export function waveFor(w){
 if(w===4)return firstFlight
 if(airWave(w))return w>=44?heavyFlights[airBossCycle(w)]:waves[3]
 // From the second cycle onward the life hunt gives way to flyers on 44, 74, …
 if(w>=42&&(w-42)%cycle.length===0)return cycle[13]
 if(w>=38&&(w-38)%cycle.length===0)return soulWave
 return cycle[(Math.max(1,w)-1)%cycle.length]
}
export const invisibleWave=w=>w>=15&&waveFor(w)[2]==='shade'
export function enemyLabel(unit){
 if(unit.titan!=null)return titans[unit.titan][0]
 if(unit.brood)return 'Junge Wyvern'
 if(unit.raised)return 'Wiederbelebt · '+mobs[unit.skin]
 if(unit.role==='raiser')return 'Seelenrufer'
 const name=bossName(unit)
 return name?'Boss · '+name:(unit.boss?'Boss · ':unit.elite?'Elite · ':'')+mobs[unit.skin]
}
export function waveLeader(w,c){
 if(c&&airWave(w)&&raidBoss(w,c))return bosses[bossIndex(w,c,true)][0]
 const name=reinforcements[waveFor(w)[3]]?.bossName
 return name?'Boss '+name:'Boss'
}
export const bossPath=(w,c,n)=>(Math.max(1,Math.floor(w/c.boss))-1)%n
export const breachCost=m=>m.boss?500:m.elite?190:95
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
 if(k<13&&!restores(k))return ''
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
const restores=k=>k===9||k===12
// Reserve the full radius as soon as an upgrade or range research is ordered.
function auraConflict(t,plan,research=false){
 const sites=[...t.buildings,...(t.heroes??[]).flatMap(h=>h.buildQueue??[])]
 const find=k=>plan?.k===k?plan:sites.find(b=>b.k===k)
 const a=find(9),b=find(12)
 if(!a||!b)return ''
 const boost=research||sites.some(s=>s.k===13&&(s.study?.i===4||s.queue?.some(o=>o.i===4)))
 const team=boost?{...t,tech:{...t.tech,4:true}}:t
 const radius=s=>range({...s,level:s.level||1},team)
 const min=radius(a)+radius(b)
 return distance(a,b)<=min?'Heiligtum und Manabrunnen brauchen mehr als '+Math.round(min)+' Abstand':''
}
export const wardRadius=8*CELL
export function landingError(map,t,p){
 if(!inside(p,map)||terrainBlock(map,p))return 'Begehbare Landekachel wählen'
 if(distance(map.end,p)<=wardRadius)return 'Acht Felder um die Burg freihalten'
 if(t.buildings.some(b=>Math.abs(p.x-b.x)<52&&Math.abs(p.y-b.y)<52)||occupiedSite(t,p))return 'Landekachel belegt'
 return ''
}
export function blocked(map,t,p,k,builder){
 if(!inside(p,map))return 'Zu nah am Kartenrand'
 p=buildSite(p)
 if(k===7&&serviceStatus(t,k,builder))return 'Nur eine Goldmine pro Held'
 if((k>=13||restores(k))&&serviceStatus(t,k))return 'Im Team bereits vorhanden'
 if(restores(k)){
  const error=auraConflict(t,{...p,k})
  if(error)return error
 }
 if(courtyardOnly(k)&&!inCourtyard(map,p))return 'Nur im Burghof · maximal 5 Felder vom Schloss'
 const unsuitable=groundBlock(map,p)
 if(unsuitable)return unsuitable
 function conflict(sites){
  for(const b of sites){
   if(b.x===p.x&&b.y===p.y)return 'Bauplatz belegt'
   if(support(k)&&support(b.k)&&distance(b,p)<supportSpacing)return 'Unterstützungstürme brauchen '+supportSpacing+' Abstand'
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
 if(map.field)return fieldError(map.field,t,p)
}
// Eight simulation seconds, independent of host speed or wall time.
export const combatXpTicks=80
// Shift 124 base XP out of the first three levels and spread it across
// levels 5 to 9. The total to level 10 and the late game stay unchanged.
export const nextXP=h=>{
 const shift=[0,-44,-42,-38,0,24,24,24,26,26][h.level]??0
 const scale=h.xpScale??1
 return Math.round((245+37*h.level+1.1*h.level**2)*scale)+Math.round(shift*scale)
}
export const effects=['#fff2a1','#ff7039','#6beaff','#ffe965','#9bf237','#ce77ff','#ffce84']
