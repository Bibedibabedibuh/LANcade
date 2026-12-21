export const colors=['#63bdff','#ff5555','#69ef83','#ffcd57','#ce81ff','#47efdc','#ff84be','#ff8a45','#b5e04f','#a19cff','#fff5d5','#ba8961']
export const heroColor=hero=>globalThis.parent?.PARTY?.playerColor?.(hero.id)||colors[hero.slot]
export const settings={
 mode:['Spielmodus',['Gemeinsame Burg','Jeder für sich','Teamkampf'],0,
  'Ihr verteidigt eine Burg gemeinsam, jeder eine eigene oder eine Burg pro Team. Die Teams legt der Spielleiter unter „Aufstellung“ fest.'],
 layout:['Wege',['Schlangenpfad','Drei Pfade','Vier Fronten','Zwillingspass · groß','Schleifental','Spiralwacht','Kreuzpfade'],2,
  'Wählt die Angriffswege. Im Schleifental teilen sich die Horden den Engpass, in Spiralwacht umrunden sie das Schloss. Auf Kreuzpfade folgen beide Horden an der Kreuzung ihrem eigenen Weg. Alle Wege bleiben frei.'],
 land:['Landschaft',['Grünwald','Frostpass','Totengrund','Glutberge','Dünenruinen','Blutreich'],0,
  'Ändert das Aussehen der Karte. Wege, Gegner und Spielregeln bleiben gleich.'],
 difficulty:['Schwierigkeit',['Übung','Leicht','Normal','Schwer','Alptraum'],2,
  'Je höher die Stufe, desto mehr Gegner kommen pro Welle und desto mehr Leben und Angriffskraft haben sie. KI-Helden stellst du unter „Aufstellung“ ein.'],
 waves:['Wellen',[1,3,5,10,15,20,25,30,40,50,60,80,100],10,
  'So viele Angriffswellen gibt es höchstens. Mehr Wellen verlängern die Partie. Jede Welle bringt stärkere Gegner.'],
 wait:['Baupause (s)',[5,10,15,20,30,45,60,90],10,
  'So viele Sekunden habt ihr vor der ersten Welle und zwischen den Wellen zum Bauen, Forschen und Einkaufen.'],
 revive:['Hero Respawn (s)',[5,10,15,30,45,60,90,120],60,
  'Nach dieser Zeit kehrt dein gefallener Held automatisch an der Burg zurück. Bis dahin bekommst du weder Gold noch Erfahrung.'],
 boss:['Boss alle … Wellen',[1,2,3,4,5,6,8,10,15,20],5,
  'Bei 5 erscheint ein Boss in Welle 5, 10, 15 und so weiter. Jeder besiegte Boss hinterlässt einen Lebenskristall für das Team.'],
 gold:['Gold (%)',[50,75,100,125,150,200,300],100,
  'Bestimmt, wie viel Gold Abschüsse und Goldminen einbringen. 200 % verdoppelt die Erträge. Das Startgold bleibt gleich.'],
 xp:['Erfahrung (%)',[50,75,100,125,150,200,300],100,
  'Bestimmt die Erfahrung pro besiegtem Gegner. Bei 200 % erhalten lebende Helden doppelt so viele Erfahrungspunkte und steigen schneller auf.'],
 speed:['Bautempo (%)',[50,75,100,125,150,200,300],100,
  'Gilt für Neubauten, Turmausbauten und Forschung. Bei 200 % dauert alles halb so lange, bei 50 % doppelt so lange.'],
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
 ['Ritter','Allrounder',420,34,84,['Rundumschlag','Schildstoß','Sonnenklinge','Plattenpanzer','Ehrenschwur'],
 ['Trifft alle nahen Gegner','Betäubt Gegner im Umkreis','Heilung und heiliger Flächenschaden','Weniger erlittener Schaden','Regeneration im Kampf']],
 ['Magier','Flächenschaden',255,28,260,['Feuerball','Eisnova','Meteor','Arkaner Fluss','Überladung'],
 ['Feuer im Zielgebiet','Friert Gegner im Zielgebiet ein','Verheerender Feuerregen','Schnellere Manaregeneration','Höherer Zauberschaden']],
 ['Hexenmeister','Beschwörer',285,22,225,['Knochenruf','Seelensog','Totenheer','Blutpakt','Grabesmacht'],
 ['Ruft zwei Skelette','Entzieht Gegnern im Zielgebiet Leben','Beschwört fünf Skelettkrieger','Heilung bei Treffern','Stärkere Diener']],
 ['Krieger','Frontkämpfer',610,25,78,['Spott','Erdbeben','Bollwerk','Eisenhaut','Vergeltung'],
 ['Bindet nahe Feinde und stärkt Rüstung','Betäubt im Umkreis','Unverwundbarkeit und Schockwelle','Weniger erlittener Schaden','Wirft Schaden zurück']],
 ['Waldläufer','Fernkampf',305,32,325,['Pfeilhagel','Giftfalle','Sternenregen','Adlerauge','Doppelschuss'],
 ['Pfeile im Zielgebiet','Vergiftet und verlangsamt im Zielgebiet','Trifft ein riesiges Gebiet','Größere Reichweite','Jeder dritte Schuss trifft doppelt']],
 ['Druide','Heilung',345,26,225,['Blütensegen','Wurzelgriff','Weltenbaum','Lebensaura','Wildwuchs'],
 ['Heilt nahe Verbündete','Fesselt Gegner im Zielgebiet','Heilt alle Helden und ruft Wächter','Heilt Verbündete in der Nähe','Mehr maximale Lebenspunkte']],
 ['Sturmrufer','Unterbrecher',275,23,245,['Donnerkeil','Stille','Windhose','Leitfähigkeit','Sturmauge'],
 ['Blitzschaden im Zielgebiet','Bricht Zauber ab und blockiert Heiler, Beschwörer und Magier','Wirbelt Gegner auf und betäubt sie','Mehr Schaden gegen Spezialisten','Mehr Reichweite für Angriffe und Zauber']],
 ['Bardin','Teamverstärkung',325,21,210,['Klangwelle','Harfenlied','Kriegstrommel','Flügelschritt','Resonanz'],
 ['Schallstoß verlangsamt Gegner','Heilt und spendet Mana im Umkreis','Alle lebenden Helden greifen schneller an und laufen schneller','Höheres Lauftempo','Stärkere Heilung und Manaspende']],
 ['Pionier','Turmmeister',380,30,190,['Sprengsatz','Überladung','Raketensalve','Feinschliff','Zielfernrohr'],
 ['Flächenschaden, besonders gegen Panzer','Beschleunigt nahe Angriffstürme des Teams','Großes Bombardement im Zielgebiet','Eigene Türme verursachen mehr Schaden','Erhöht die Reichweite eigener Türme']]
]
export const attributes=['Kraft','Vitalität','Geist']
export const aimed=(k,i)=>k===1||k===4||k===6||k===8&&i!==1||(k===2||k===5)&&i===1
export const castRange=h=>420+(h.k===6?25*h.skills[4]:0)
export const radius=(k,i)=>[[135,145,250],[115,150,210],[0,145,0],[190,165,240],[140,120,255],[270,145,0],[125,175,215],[160,280,0],[120,300,245]][k][i]
export const mana=[18,28,65], cooldown=[5,9,32]
export const mobs=['Ork','Skelett','Dämon','Spinne','Drache','Schwarzer Ritter','Goblin','Oger','Troll','Zombie','Geist','Lich','Höllenhund','Teufel','Wolf','Kobra','Wyvern','Feuerdrache','Lanzenträger','Kampfmagier','Ratte','Bär']
export const factions=[[0,6,7,8],[1,9,10,11],[2,12,13],[3,14,15,20,21],[4,16,17],[5,18,19]]
export const buildings=[
 ['Wachturm',90,'Schnelle Pfeile',220,22,.75],
 ['Kanonenturm',150,'Flächenschaden am Boden',235,47,1.85],
 ['Eisturm',135,'Verlangsamt Gegner',205,19,.9],
 ['Blitzturm',195,'Springt auf zwei weitere Ziele',220,31,1.1],
 ['Giftturm',145,'Vergiftet vier Sekunden',215,17,.95],
 ['Magierturm',210,'Starkes magisches Feuer',252,61,1.15],
 ['Flugabwehr',100,'Nur gegen Flugeinheiten',350,72,.72],
 ['Goldmine',180,'Alle 5 s Gold für den Besitzer',0],
 ['Wachauge',80,'Enttarnt Schatten',285],
 ['Heiligtum',120,'Heilt Helden in der Nähe',225],
 ['Bastion',125,'Senkt erlittenen Schaden',225],
 ['Kriegsbanner',150,'Stärkt Helden und Türme',225],
 ['Manabrunnen',110,'Regeneriert Mana',225],
 ['Schmiede',170,'Turmforschung für das Team',0],
 ['Akademie',165,'Erhöht Attribute des Teams',0],
 ['Händler',115,'Verkauft Ausrüstung und Verbrauchsgüter',0]
]
export const support=k=>k>=7&&k<=12
export const tech=[
 ['Mechanik',110,'Blitz- und Gifttürme, Stufe 3'],
 ['Runenkunde',180,'Magiertürme, Stufe 4',0],
 ['Meisterbau',250,'Maximale Turmstufe 5',1],
 ['Stahlspitzen',120,'+25 % Turmschaden'],
 ['Optik',140,'+20 % Reichweite',3],
 ['Getriebe',170,'+25 % Feuerrate',3],
 ...attributes.map(a=>[a,125,'+4 '+a+' für alle Helden'])
]
export const limit=t=>2+t.tech.slice(0,3).filter(Boolean).length
export const unlocked=(t,k)=>k===5?t.tech[1]:k===3||k===4?t.tech[0]:true
export const upgrade=b=>Math.ceil(buildings[b.k][1]*(.5+b.level*.22))
export const range=(b,t)=>{
 const owner=b.k<7&&t.heroes.find(h=>h.id===b.owner)
 return buildings[b.k][3]*(1+.045*(b.level-1)+(t.tech[4]?.2:0)+(owner?.k===8?.06*owner.skills[4]:0))
}
export const goods=[
 ['Heiltrank',35,'+60 % Leben'],['Manatrank',25,'+80 Mana'],['Eiltrank',35,'15 s doppeltes Lauftempo'],
 ['Stärketrank',45,'15 s doppelter Angriff'],['Unverwundbarkeit',90,'6 s Schutz'],['Gruppenheilung',80,'+45 % Leben im Team'],
 ['Heimkehr',20,'Sofort zur Burg'],['Seelenstein',180,'Im Tod selbst wiederbeleben'],['Söldner',90,'Zwei Kämpfer für 30 s']
]
export const equipment=[
 ['Glutklinge',180,'+24 Angriff'],['Sternenstab',190,'+35 % Zauberkraft'],['Mondbogen',190,'+65 Reichweite und +10 Angriff'],
 ['Burgpanzer',175,'+180 Leben'],['Läuferweste',145,'+25 % Lauftempo und +60 Leben'],['Seidenrobe',150,'+60 Mana und +3 Mana pro Sekunde'],
 ['Blutamulett',220,'Normale Angriffe heilen um 15 % des verursachten Schadens'],['Eiskristall',210,'20 % kürzere Abklingzeiten für Fähigkeiten'],['Smaragdring',165,'+9 Leben pro Sekunde']
]
export const gearSlots=['Waffe','Rüstung','Artefakt']
export const mastery=[
 ['Duellant','+30 % Angriffsschaden'],['Burgwacht','+120 Leben und 15 % weniger erlittener Schaden'],['Arkanist','+25 % Zauberkraft und +2 Mana pro Sekunde']
]
export const curses=[
 ['Blutrausch',95,'+55 % Lauftempo für die Horde','rush'],['Bann',120,'Halbes Feuertempo für Türme','ban'],
 ['Höllenpforte',155,'Nach 4 s kommen drei Elitegegner. Läuterung schließt das Portal vorher.','portal'],
 ['Finsternis',110,'Halbiert die Reichweite von Heldenangriffen und blockiert Manaregeneration','night']
]
export const counters=[['Läuterung',85,'Hebt alle aktiven Flüche auf und schließt offene Portale'],['Runenschutz',120,'Blockiert neue Flüche für 12 Sekunden']]
export const roles={
  grunt:['Kämpfer','Greift im Nahkampf an'],tank:['Schildträger','Rüstung reduziert Schaden'],
  archer:['Schütze','Feuert aus 235 Entfernung auf Helden'],healer:['Heiler','Heilt verwundete Gegner im Umkreis'],
  summoner:['Beschwörer','Ruft zweimal Verstärkung'],mage:['Kampfmagier','Wirkt einen verzögerten Feuerkreis. Ausweichen oder unterbrechen!'],
  air:['Flieger','Immun gegen Kanonentürme'],shade:['Schatten','Wird von Helden und Wachaugen enttarnt']
}
// Formation order repeats within each wave. Later cycles add extra specialists.
export const waves=[
 ['Vorhut','Kämpfer und Schützen',['grunt','grunt','grunt','archer']],
 ['Schildwall','Schildträger mit Heilern',['tank','grunt','archer','healer','grunt']],
 ['Nachtjagd','Schatten enttarnen',['shade','grunt','shade','archer','grunt']],
 ['Flügelsturm','Flugabwehr aufbauen',['air','air','archer','air','grunt']],
 ['Ascheregen','Feuerkreisen ausweichen',['tank','grunt','mage','healer','grunt','archer']],
 ['Knochenpakt','Beschwörer zuerst töten',['summoner','grunt','grunt','tank','archer','healer']],
 ['Todesstoß','Schützen hinter dem Schildwall',['tank','archer','archer','healer','shade']],
 ['Himmelsbrand','Flieger und Magier',['air','mage','air','archer','air','healer']],
 ['Geisterheer','Schatten und Verstärkung',['shade','summoner','grunt','healer','shade','mage']],
 ['Letztes Aufgebot','Heiler und Beschwörer unterbrechen',['tank','mage','summoner','archer','air','healer','shade']]
]
export const waveFor=w=>waves[(Math.max(1,w)-1)%waves.length]
export const bossPath=(w,c,n)=>(Math.max(1,Math.floor(w/c.boss))-1)%n
export const breachCost=m=>m.boss?600:m.elite?240:120
export const crossroad=(map,p)=>map.link&&Math.abs(p.x-map.link[0].x)<48&&p.y>=map.link[0].y&&p.y<=map.link[1].y
const mapScale=1.25
export const W=1600*mapScale,H=960*mapScale
const point=([x,y])=>({x,y})
// The drawing uses a 1000 × 3000 grid. Shared road sections are painted once
// and referenced by both routes, including the final turn back north.
function loopValley(){
 const line=points=>points.map(([x,y])=>({x:x*1.2,y:y*1.2}))
 const west=line([[177,76],[179,390],[173,470],[173,580],[166,620],[166,700],[186,740],[215,770],[290,827],[412,875],[454,906]])
 const east=line([[766,58],[778,142],[805,291],[820,390],[819,490],[788,630],[757,730],[742,795],[731,824],[704,834],[616,850],[535,878],[516,891]])
 const middle=line([[482,940],[494,982],[507,1040],[509,1120],[523,1205],[523,1575]])
 const left=line([[501,1633],[460,1686],[430,1734],[373,1775],[302,1784],[224,1812],[184,1859],[167,1948],[164,2190],[139,2440],[137,2802],[151,2816],[283,2864],[383,2890],[500,2890],[521,2874]])
 const right=line([[547,1610],[650,1683],[690,1708],[782,1795],[858,1883],[883,1930],[883,2090],[867,2250],[867,2590],[886,2688],[929,2765],[934,2845],[920,2901],[777,2899],[706,2888],[660,2869],[570,2850]])
 const approach=line([[551,2811],[551,2685],[530,2612],[530,2510],[535,2410]])
 const paths=[[...west,...middle,...left,...approach],[...east,...middle,...right,...approach]]
 const roads=[[...west,middle[0]],[...east,middle[0]],middle,[middle.at(-1),...left,approach[0]],[middle.at(-1),...right,approach[0]],approach]
 return {W:1200,H:3600,paths,roads,end:approach.at(-1),directions:['Nordwest','Nordost'],perAlly:.84,
  guide:'Beide Nordportale führen durch den Engpass. Danach nimmt die linke Horde den Westbogen, die rechte den Ostbogen. Beide greifen das Schloss von Süden an.'}
}
const doubled=points=>points.map(([x,y])=>({x:x*2,y:y*2}))
function spiral(){
 const line=doubled([[74,35],[74,87],[78,98],[103,104],[362,104],[492,101],[586,101],[601,109],[622,141],[636,176],[642,202],[642,233],[633,269],[633,419],[645,513],[640,572],[640,668],[520,669],[382,680],[61,680],[61,568],[66,510],[62,402],[52,318],[62,261],[63,226],[211,226],[309,217],[465,211],[491,215],[495,243],[490,283],[498,322],[498,530],[444,535],[277,536],[281,480],[277,387]])
 return {W:1400,H:1500,paths:[line],roads:[line],end:line.at(-1),directions:['Nordwest'],perAlly:.84,
  guide:'Die Horde kommt aus dem Nordwesten. Sie läuft im Uhrzeigersinn um das Schloss und folgt der Spirale bis zum Südtor.'}
}
function crossing(){
 // No turn at the intersection. The two routes only merge on the eastern side.
 const junction={x:974,y:422}
 const upper=[...doubled([[99,38],[100,116],[91,191],[91,222],[99,228],[245,224],[393,213]]),junction,...doubled([[694,209],[797,214],[795,269],[771,361],[772,424],[785,502]])]
 const lower=[...doubled([[489,43],[485,78],[490,127]]),junction,...doubled([[484,244],[484,287],[279,287],[155,302],[99,304],[124,468],[124,570],[110,667],[108,759],[99,802],[503,798],[746,792],[792,800],[791,764],[777,675],[777,584]])]
 const approach=doubled([[791,549],[723,556],[627,552],[499,552],[450,554]])
 const paths=[upper,lower].map(line=>line.concat(approach))
 return {W:1876,H:1736,paths,roads:[upper.concat(approach[0]),lower.concat(approach[0]),approach],
  end:approach.at(-1),directions:['Nordwest','Nord'],perAlly:.79,
  guide:'Beide Horden laufen an der Kreuzung geradeaus. Die westliche Horde nimmt den kurzen Nordweg, die andere den langen Südbogen. Beide greifen von Osten an.'}
}
function blueprint(layout){
 if(layout===4)return loopValley()
 if(layout===5)return spiral()
 if(layout===6)return crossing()
 if(layout===3){
  const end={x:2100,y:720},link=[{x:1280,y:280},{x:1280,y:1160}]
  const paths=[0,1].map(i=>[[0,375],[380,375],[640,165],[990,165],[1150,280],[1490,280],[1680,405],[1970,405],[2100,540]].map(([x,y])=>({x,y:i?1440-y:y})).concat(end))
  return {paths,end,link,W:2400,H:1440}
 }
 const end=point(layout===2?[800,480]:[1370,480])
 const paths=[
  [[[0,220],[370,220],[470,345],[470,690],[600,790],[890,790],[990,660],[990,270],[1110,180],[1260,180],[1370,310]]],
  [165,480,795].map((y,i)=>[[0,y],[400,y],[620,y+(i===1?-55:50)],[900,y],[1110,y],[1280,480]]),
  [[[0,210],[320,210],[495,405],[655,480]],[[550,0],[550,145],[740,250],[800,390]],[[1600,715],[1300,715],[1110,550],[975,480]],[[1030,960],[1030,810],[860,690],[800,570]]]
 ][layout].map(line=>[...line.map(point),end])
 return {paths,end,W:1600,H:960}
}
export function mapFor(layout){
 const map=blueprint(layout)
 // Shared junctions, the castle and common stretches reference the same points.
 const points=new Set([map.end,...map.paths.flat(),...(map.roads??[]).flat(),...(map.link??[])])
 for(const p of points){p.x*=mapScale;p.y*=mapScale}
 map.W*=mapScale;map.H*=mapScale
 return map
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
export const buildSite=p=>({x:Math.floor(p.x/CELL)*CELL+CELL/2,y:Math.floor(p.y/CELL)*CELL+CELL/2})
export const workPoint=(map,p)=>({x:p.x,y:p.y+(p.y+55<map.H?42:-42)})
export function groundBlock(map,p){
 if(!inside(p,map)||p.x<CELL/2||p.y<CELL/2||p.x>map.W-CELL/2||p.y>map.H-CELL/2)return 'Zu nah am Kartenrand'
 if(distance(map.end,p)<120||onRoad(map,p,80)||map.link&&Math.abs(p.x-map.link[0].x)<80&&p.y>=map.link[0].y&&p.y<=map.link[1].y)return 'Burg und Wege freihalten'
}
export function blocked(map,t,p,k){
 if(!inside(p,map))return 'Zu nah am Kartenrand'
 p=buildSite(p)
 const unsuitable=groundBlock(map,p)
 if(unsuitable)return unsuitable
 function conflict(sites){
  for(const b of sites){
   if(k>=13&&b.k===k)return 'Im Team bereits vorhanden'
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
}
export const nextXP=h=>90+35*h.level
export const effects=['#fff2a1','#ff7039','#6beaff','#ffe965','#9bf237','#ce77ff','#ffce84']
