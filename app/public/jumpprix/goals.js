export const goals={
  yoshi:{title:'Yoshi finden',target:1,tip:'Steig in einem Level auf Yoshi.'},
  coins:{title:'100 Münzen sammeln',target:100,tip:'Jede normale Münze zählt, auch über 99 hinaus.'},
  feather:{title:'Feder sammeln',target:1,tip:'Hol dir eine Cape-Feder, zum Beispiel in Donut Plains 1.'},
  star:{title:'5 Gegner mit Stern besiegen',target:5,tip:'Besiege Gegner, solange der Superstern wirkt.'},
  lives:{title:'10 Leben sammeln',target:10,tip:'Sammle 1-Ups. Verlorene Leben ziehen nichts ab.'},
  sprint:{title:'10 Münzen sammeln',target:10,tip:'Sammle Münzen in einem oder mehreren Leveln.'},
  dragons:{title:'3 Drachenmünzen sammeln',target:3,tip:'Suche die großen goldenen Yoshi-Münzen.'},
  halfway:{title:'Zwischenband treffen',target:1,tip:'Berühre das Band am Kontrollpunkt eines Levels.'},
  berries:{title:'3 rote Beeren fressen',target:3,tip:'Lass Yoshi die roten Beeren an den Büschen fressen.'},
  switch:{title:'P-Schalter drücken',target:1,tip:'Aktiviere einen blauen oder silbernen P-Schalter.'},
  spinCoins:{title:'3 Münzen im Drehsprung',target:3,tip:'Springe mit A durch Münzen. Mehrere Drehsprünge sind erlaubt.'},
  saddle:{title:'Mit Yoshi ins Ziel',target:1,tip:'Passiere den Levelausgang auf Yoshi.'},
  set:{title:'5 Drachenmünzen im Level',target:1,tip:'Finde die fünfte Drachenmünze eines Levels. Ein angefangener Satz zählt.'},
  fly:{title:'2 Sekunden Cape-Flug',target:120,unit:'frames',tip:'Hebe mit vollem Anlauf ab. Mehrere Flüge zählen zusammen, Gleiten allein reicht nicht.'},
  key:{title:'Geheimausgang mit Schlüssel',target:1,tip:'Bringe den Schlüssel zum Schlüsselloch, etwa in Donut Plains 1.'},
  fire:{title:'Feuerform erreichen',target:1,tip:'Sammle eine Feuerblume und erreiche die Feuerform.'},
  superstar:{title:'Superstern aktivieren',target:1,tip:'Hol dir einen Stern und werde unverwundbar.'},
  exit:{title:'Ein Level abschließen',target:1,tip:'Erreiche einen normalen oder geheimen Ausgang.'}
}
export function progress(k,n){
  const g=goals[k]
  return g.unit==='frames'?(Math.floor(n/6)/10).toFixed(1).replace('.',',')+'/2 s':n+'/'+g.target
}
export const areas=['Dinosaur Land','Yoshi’s Island','Vanilla Dome','Forest of Illusion','Valley of Bowser','Special Zone','Star World']
// US overworld translevels (bank 04, LevelNames). Room IDs change inside a course.
const stages={
  1:'Vanilla Secret 2',2:'Vanilla Secret 3',3:'Top Secret Area',4:'Donut Ghost House',
  5:'Donut Plains 3',6:'Donut Plains 4',7:'#2 Morton’s Castle',8:'Green Switch Palace',
  9:'Donut Plains 2',10:'Donut Secret 1',11:'Vanilla Fortress',12:'Butter Bridge 1',
  13:'Butter Bridge 2',14:'#4 Ludwig’s Castle',15:'Cheese Bridge Area',16:'Cookie Mountain',
  17:'Soda Lake',19:'Donut Secret House',20:'Yellow Switch Palace',21:'Donut Plains 1',
  24:'Sunken Ghost Ship',26:'#6 Wendy’s Castle',27:'Chocolate Fortress',28:'Chocolate Island 5',
  29:'Chocolate Island 4',31:'Forest Fortress',32:'#5 Roy’s Castle',33:'Choco-Ghost House',
  34:'Chocolate Island 1',35:'Chocolate Island 3',36:'Chocolate Island 2',37:'#1 Iggy’s Castle',
  38:'Yoshi’s Island 4',39:'Yoshi’s Island 3',40:'Yoshis Haus',41:'Yoshi’s Island 1',
  42:'Yoshi’s Island 2',43:'Vanilla Ghost House',45:'Vanilla Secret 1',46:'Vanilla Dome 3',
  47:'Donut Secret 2',49:'Front Door',50:'Back Door',51:'Valley of Bowser 4',
  52:'#7 Larry’s Castle',53:'Valley Fortress',55:'Valley of Bowser 3',56:'Valley Ghost House',
  57:'Valley of Bowser 2',58:'Valley of Bowser 1',59:'Chocolate Secret',60:'Vanilla Dome 2',
  61:'Vanilla Dome 4',62:'Vanilla Dome 1',63:'Red Switch Palace',64:'#3 Lemmy’s Castle',
  65:'Forest Ghost House',66:'Forest of Illusion 1',67:'Forest of Illusion 4',68:'Forest of Illusion 2',
  69:'Blue Switch Palace',70:'Forest Secret Area',71:'Forest of Illusion 3',73:'Funky',
  74:'Outrageous',75:'Mondo',76:'Groovy',78:'Gnarly',79:'Tubular',80:'Way Cool',
  81:'Awesome',84:'Star World 2',86:'Star World 3',88:'Star World 1',89:'Star World 4',90:'Star World 5'
}
export function place(p){
  if(!p.scene)return 'Startet …'
  if(p.scene==='map')return areas[p.map]||'Weltkarte'
  if(p.scene==='level')return stages[p.level]||'Level '+(p.level>36?p.level+0xdc:p.level).toString(16).toUpperCase()
  return 'Übergang'
}
