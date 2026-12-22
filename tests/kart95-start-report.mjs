// Summarize the GP measurements without feeding any ROM state into the race.
// Historical runs are optional. Never manufacture a baseline on a fresh checkout.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'

const dir='out/kart95-snes/'
function runs(file){
  return JSON.parse(readFileSync(dir+file+'.json','utf8')).filter(q=>!q.mirror&&q.mode==='cup')
}
const id=r=>[r.pack,r.cc,r.driver,r.name].join('/')
const first=a=>a.length?Math.min(...a.map(v=>v[0])):'–'
const number=n=>n<1e-8?'0':n.toFixed(5).replace('.',',')
const error=(r,field)=>r[field].map(number).join(' / ')
function fields(r){
  if(!r)return Array(7).fill('k. A.')
  return [r.wrongOrder?'abweichend':'OK',error(r,'pos'),first(Object.values(r.issues)),
    error(r,'cpuPos'),first(Object.values(r.cpu)),r.placeCount,r.places?.[0]??'–']
}
const detail=[],summary=[]
function total(label,rows){
  const count=fn=>rows.filter(fn).length
  const stats=k=>[rows.reduce((s,r)=>s+r[k][0],0)/rows.length,Math.max(...rows.map(r=>r[k][1]))].map(number).join(' / ')
  summary.push([label,rows.length,count(r=>!r.wrongOrder),count(r=>!Object.keys(r.issues).length),
    count(r=>!Object.keys(r.cpu).length),count(r=>!r.placeCount),stats('pos'),stats('cpuPos')])
}
const table=(header,rows)=>[header,header.map(()=>'---'),...rows].map(v=>'| '+v.join(' | ')+' |').join('\n')
const series=[
  ['launch','ranks-before'],['gp-check','before'],['gp-validation','before'],
  ['gp-pair','timing-before'],['gp-duel','before'],
  ['gp-holdout','reconstructed'],['gp-control','reconstructed'],
  ['gp-cross','recovery-before'],['gp-follow','recovery-before'],['gp-view','projection-before']
]
const pairs=[],prior=[],projections=[],beforeProjection=[],controls=[]
for(const [prefix,suffix] of series){
  const current=runs(prefix+'-comparison')
  const baseline=existsSync(dir+prefix+'-'+suffix+'.json')?runs(prefix+'-'+suffix):[]
  const before=prefix+'-recovery-before'
  const previous=existsSync(dir+before+'.json')?runs(before):[]
  const last=new Map(previous.map(q=>[id(q),q]))
  const old=new Map(baseline.map(q=>[id(q),q]))
  if(old.size){
    assert.equal(current.length,old.size)
    total(prefix+' vorher',baseline)
  }
  if(previous.length){
    assert.equal(last.size,current.length)
    prior.push(...previous)
    if(suffix!=='recovery-before')total(prefix+' vor Folgekontakt-Korrektur',previous)
  }
  const pre=prefix+'-projection-before'
  const start=existsSync(dir+pre+'.json')?runs(pre):[]
  const saved=new Map(start.map(q=>[id(q),q]))
  if(start.length){
    assert.equal(saved.size,current.length)
    if(suffix!=='projection-before')total(prefix+' vor DSP-Projektion',start)
  }
  total(prefix+' aktuell',current)
  if(current.every(r=>/^\d-/.test(r.name))){
    if(prefix==='gp-view')controls.push(...current)
    else {
      pairs.push(...current)
      beforeProjection.push(...start)
    }
    for(const kind of new Set(current.map(r=>r.name.slice(2)))){
      total(prefix+' · '+kind,current.filter(q=>q.name.endsWith('-'+kind)))
    }
  }
  for(const r of current){
    if(old.size)assert.ok(old.has(id(r)))
    if(previous.length)assert.ok(last.has(id(r)))
    if(saved.size)assert.ok(saved.has(id(r)))
    detail.push([prefix,id(r),r.repeatCount,...fields(old.get(id(r))),...fields(last.get(id(r))),...fields(saved.get(id(r))),...fields(r),r.zoneCount,r.styleCount])
    const p=r.projection
    if(p)projections.push([prefix,id(r),p.lists-p.mismatches,p.scales-p.scaleErrors,p.first?.[0]??'–',
      p.first?p.first[1]+1:'–',p.first?.[2].join(' ')??'–',p.first?.[3].join(' ')??'–'])
  }
}
assert.equal(pairs.length,2144)
assert.equal(controls.length,192)
assert.equal(projections.length,576)
if(prior.length===pairs.length)total('Zwei Menschen vor Folgekontakt-Korrektur',prior)
if(beforeProjection.length===pairs.length)total('Zwei Menschen vor DSP-Projektion',beforeProjection)
total('Zwei Menschen ohne neue Kontrolle',pairs)
total('Zwei Menschen einschließlich gp-view',pairs.concat(controls))
const ranges=[0,22,30,42,43,44,45,50,60,70,79].map(t=>{
  const through=predicate=>pairs.filter(predicate).length
  return [t,through(r=>Object.values(r.issues).every(([frame])=>frame>t)),
    through(r=>Object.values(r.cpu).every(([frame])=>frame>t)),
    through(r=>!r.places||r.places[0]>t)]
})
const cols=['Feld','Spieler Ø / Max','Erster Fehler Spieler','KI Ø / Max','Erster Fehler KI','Rangfehler','Erster Rangfehler']
const report=[
  '# Grand Prix · Start bis Schritt 79',
  'Classic und Horizons mit den von der Konsole eingelesenen Tasten. Keine Spiegelungen in dieser Auswertung. Fahrer, Gegner und Platzierungen werden unabhängig gezählt. Ein Start zählt nur bei Übereinstimmung über alle Messpunkte der jeweiligen Spalte.',
  'Positionsfehler in Kartenpixeln als Mittel und Maximum über alle jeweiligen Karts und Fahrabschnitte. Unter 10⁻⁸ steht 0. Der erste Fehler umfasst auch andere geprüfte Werte wie Kraft und Richtung. Die Platzierung wird pro Kart und Schritt gezählt. Zusätzliche Bildintervalle ohne Fortschritt des Rennzählers stehen unter Wiederholungen.',
  table(['Serie','Starts','Feld korrekt','Spieler exakt','KI exakt','Rang exakt','Spieler Ø / Max','KI Ø / Max'],summary),
  'Jede Serie hat ihren eigenen Vorherstand. launch prüft die tatsächliche Lobby vor der Rivalensortierung, gp-check den Stand vor der Richtungsprüfung und gp-validation den Stand vor der Korrektur des letzten Schubschritts. gp-pair und gp-duel vergleichen den Stand vor der Umstellung der KI-Abfragen. Für gp-holdout und gp-control wurde der frühere Stand lokal rekonstruiert und anhand der beiden gesicherten Reihen geprüft. Die Reihe gp-control wurde anschließend zur Untersuchung der Folgekontakte genutzt. gp-cross und gp-follow vergleichen den Stand unmittelbar vor der Folgekontakt-Korrektur mit dem aktuellen Stand. Die vor der Projektionsänderung gesicherten Messreihen enden auf -projection-before. Für die zusätzliche Kontrolle gp-view wurde der gesicherte frühere Simulationscode separat ausgeführt. Die aktuelle Reihe verwendet den regulären Host. Bei abweichendem Feld gelten die KI-Werte pro Startplatz, die Fahrer können sich unterscheiden. Fehlende historische Daten sind mit k. A. gekennzeichnet.',
  '## Übereinstimmung bis zum angegebenen Schritt',
  'Je Spalte zählen die von Beginn an fehlerfreien Fahrten der 2.144 bisherigen Starts mit zwei menschlichen Fahrern. Der erste abweichende Wert schließt die Fahrt in dieser Spalte für alle späteren Schritte aus.',
  table(['Schritt','Beide Spieler','Alle sechs KI-Karts','Alle acht Plätze'],ranges),
  '## Vergleich der beiden Sprite-Listen',
  'Pro Fahrt sind höchstens 160 Listen und 1.264 einzelne Maßstäbe richtig. Die Reihenfolge verwendet die Maßstäbe des vorangehenden Schritts. Die erste abweichende Liste steht mit Rennschritt und Ansicht daneben. Der Vergleich läuft nach einem Positionsfehler weiter.',
  table(['Serie','Kennung','Listen richtig','Maßstäbe richtig','Erster Fehler Liste','Ansicht','ROM','Spiel'],projections),
  '## Einzelmessungen',
  'Kennung je Fahrt aus Paket, 0 für 50 cc oder 1 für 100 cc, Fahrerplatz ab 0 und Eingabefolge. Bei Paaren steht vor dem Namen der Folge der zweite Fahrerplatz.',
  table(['Serie','Kennung','Wiederholungen',...cols.map(c=>c+' vorher'),...cols.map(c=>c+' vor Folgekontakt-Korrektur'),...cols.map(c=>c+' vor DSP-Projektion'),...cols.map(c=>c+' aktuell'),'Sektorfehler','KI-Stufenfehler'],detail)
].join('\n\n')
writeFileSync(dir+'gp-report.md',report+'\n')
console.log(report.split('## Vergleich der beiden')[0])
