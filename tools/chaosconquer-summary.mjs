// Usage: node tools/chaosconquer-summary.mjs before after
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {fieldFor} from '../app/public/chaosconquer/rules.js'

const labels=process.argv.slice(2)
assert.ok(labels.length===2&&labels.every(label=>/^[a-z0-9-]+$/i.test(label)))
const suites=['screen','check','teams','long']
const mean=ar=>ar.reduce((a,b)=>a+b,0)/ar.length
const rms=ar=>Math.sqrt(mean(ar.map(x=>x*x)))
const format=(v,d=1)=>v.toFixed(d).replace('.',',')
const data=labels.map(label=>suites.map(suite=>{
 const rows=JSON.parse(readFileSync('out/chaosconquer/'+label+'-'+suite+'.json'))
 assert.ok(rows.every(r=>r&&r.stats.length===r.n&&r.stats.every(a=>a.rank>=1)))
 return rows
}))
const schedule=r=>[r.n,r.turn,r.minutes,r.stats.map(p=>[p.bot,p.team])]
for(let k=0;k<suites.length;k++){
 assert.deepEqual(data[0][k].map(schedule),data[1][k].map(schedule))
 for(let n=k===2?3:2;n<=12;n++){
  const rows=data[0][k].filter(r=>r.n===n)
  assert.ok(rows.length>=n)
  const mix=i=>rows.map(r=>r.stats[i].bot).sort()
  for(let i=1;i<n;i++)assert.deepEqual(mix(i),mix(0))
 }
}
function measure(rows,n){
 const seats=Array.from({length:n},(_,i)=>{
  const all=rows.map(r=>r.stats[i])
  return {
   wins:all.reduce((v,s)=>v+s.win,0),
   rank:mean(all.map(s=>s.rank)),
   early:mean(all.map(s=>s.early/20)),
   survival:mean(all.map(s=>s.out==null?100:0))
  }
 })
 return {seats,count:rows.length,
  spread:rms(seats.map(s=>(s.rank-1)/(n-1)-.5))*100,
  top:Math.max(...seats.map(s=>s.wins))/rows.length*100}
}
const pair=(n,groups)=>data.map(set=>measure(groups.flatMap(g=>set[g]).filter(r=>r.n===n),n))
const sizes=Array.from({length:11},(_,i)=>i+2)
const output=[]
function line(text=''){output.push(text)}
function table(head){
 line()
 line('| '+head.join(' | ')+' |')
 line('| '+head.map(()=>'---').join(' | ')+' |')
}
function row(values){line('| '+values.join(' | ')+' |')}
const arrow=(a,b,d)=>format(a,d)+' → '+format(b,d)
line('# Stahlhafen · Auswertung der Bot-Partien')
line()
line('Die Werte links vom Pfeil stammen aus dem Ausgangsstand. Rechts steht das Ergebnis mit den geänderten Startgebieten und der überarbeiteten KI.')
line()
line('## Spielplan')
line()
line('Pro Stand liefen '+data[0][0].length+' freie Gefechte mit vier Minuten Zeitlimit, '+data[0][1].length+ ' weitere mit acht Minuten, '+data[0][3].length+' Kontrollpartien mit zwölf Minuten und '+data[0][2].length+' Teamspiele mit vier Minuten. Die Server-Simulation lief mit 20 Schritten pro Spielsekunde bis zum regulären Rundenende. Ein vorzeitiges Ende durch Werkverlust zählt mit. Alle Profile waren synthetisch.')
line()
line('Die KI spielt deterministisch. Für die erste Serie traten alle drei Schwierigkeitsstufen jeweils unter sich an. Dazu kamen normale Bots mit einem leichten oder schweren Gegner und eine wiederholte Folge aus leicht, normal und schwer. Die Achtminutenserie kombiniert schwere Bots mit einem normalen Gegner sowie die Folge schwer, leicht und normal. Im Duell kommt leicht gegen normal dazu. Der Spielplan dreht jede Aufstellung durch alle Plätze und entfernt identische Belegungen innerhalb einer Serie. Jede Stufe kommt auf jedem Platz gleich oft vor. Die Partien sind keine unabhängigen Zufallsstichproben.')
line()
line('Die Zwölfminutenserie prüft im Duell und im Dreiergefecht alle Kombinationen der drei Schwierigkeitsstufen. Bei größeren Partien rotieren ein leichter und ein schwerer Bot zwischen normalen Gegnern. Diese Ergebnisse werden separat ausgewiesen.')
line()
line('## Vergleich nach Spielerzahl')
line()
line('Die Hauptauswertung fasst die Vier- und Achtminutenserien zusammen. Die Rangstreuung misst die Unterschiede zwischen Startplätzen. Dazu wird jeder Rang auf eine Skala von 0 für den ersten bis 100 für den letzten Platz umgerechnet. Angegeben ist die Standardabweichung der mittleren Ränge aller Werke. Bei null hätten alle Werke denselben Durchschnittsrang. Der höchste Sieganteil ist der Anteil des jeweils erfolgreichsten Werks in Prozent. Geteilte Siege zählen anteilig, Gleichstände mit dem mittleren Rang.')
table(['Plätze','Partien','Streuung 4 min','Streuung 8 min','Streuung gesamt','Höchster Sieganteil (%)'])
const summary=sizes.map(n=>{
 const short=pair(n,[0]),long=pair(n,[1]),both=pair(n,[0,1])
 row([n,both[0].count,...[short,long,both].map(p=>arrow(p[0].spread,p[1].spread)),arrow(both[0].top,both[1].top)])
 return [short,long,both]
})
row(['Mittel je Größe',data[0][0].length+data[0][1].length,...[0,1,2].map(j=>arrow(...[0,1].map(k=>mean(summary.map(a=>a[j][k].spread))))),arrow(...[0,1].map(k=>mean(summary.map(a=>a[2][k].top))))])
line()
line('## Kontrollpartien mit zwölf Minuten Zeitlimit')
table(['Plätze','Partien','Rangstreuung','Siege je Werk vorher','Siege je Werk danach'])
const control=sizes.map(n=>{
 const p=pair(n,[3])
 row([n,p[0].count,arrow(p[0].spread,p[1].spread),...p.map(r=>r.seats.map(s=>s.wins).join(' · '))])
 return p
})
row(['Mittel je Größe',data[0][3].length,arrow(...[0,1].map(k=>mean(control.map(a=>a[k].spread)))),'',''])
line()
line('## Werke im Duell und im freien Gefecht')
line()
line('Die Nummer entspricht dem Werk auf der Karte. Die erste Minute wird in Sektorsekunden gemessen. Zum Beispiel ergeben zwei gleichzeitig 30 Sekunden gehaltene Sektoren zusammen 60 Sektorsekunden. Das Überleben gibt an, in wie viel Prozent der Partien das Werk am Ende noch stand.')
for(const n of sizes){
 const [before,after]=pair(n,[0,1])
 line()
 line('### '+n+' Spieler · '+before.count+' Partien pro Stand')
 const zones=fieldFor(n).zones
 table(['Werk und Viertel','Siege','Ø Rang','Erste Minute','Überleben (%)'])
 before.seats.forEach((s,i)=>{
  const t=after.seats[i]
  row([(i+1)+' · '+zones[i][0],arrow(s.wins,t.wins,1),arrow(s.rank,t.rank,2),arrow(s.early,t.early),arrow(s.survival,t.survival,0)])
 })
}
line()
line('## Teamspiele')
line()
line('Zwei zusammenhängende Gruppen normaler Bots wechseln gemeinsam ihre Startpositionen. Bei ungerader Spielerzahl hat Team A ein Werk mehr. Die Tabelle zählt Siege von Team A und zeigt je Werk die Zahl der Siege seiner jeweiligen Mannschaft. Die Mannschaftswerte erlauben keine isolierte Bewertung eines einzelnen Werks.')
table(['Spieler','Größe A/B','Runden','Siege A','Siege je Werk vorher','Siege je Werk danach'])
for(const n of sizes.slice(1)){
 const result=data.map(d=>d[2].filter(r=>r.n===n))
 const wins=result.map(rows=>rows.reduce((v,r)=>v+r.stats.find(a=>!a.team).win,0))
 row([n,Math.ceil(n/2)+'/'+Math.floor(n/2),result[0].length,arrow(...wins),...result.map(rows=>measure(rows,n).seats.map(s=>s.wins).join(' · '))])
}
line()
line('## Wiederholen')
line()
line('Im Projektverzeichnis für jeden Stand jeweils die vier Serien mit `node tools/chaosconquer-league.mjs before screen`, `node tools/chaosconquer-league.mjs before check`, `node tools/chaosconquer-league.mjs before long` und `node tools/chaosconquer-league.mjs before teams` starten. Beim zweiten Stand `after` als Namen verwenden. `node tools/chaosconquer-summary.mjs before after` prüft die Belegungen und schreibt den Vergleich nach `out/chaosconquer/`. Die Namen kennzeichnen die Messdateien. Es läuft immer der aktuell vorliegende Spielcode.')
writeFileSync('out/chaosconquer/'+labels.join('-')+'.md',output.join('\n')+'\n')
console.log(output.slice(16,30).join('\n'))
