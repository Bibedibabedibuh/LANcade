import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

// Summarise recorded runs. Never infer a pass from absence of a log.
const root='out/kart95-snes/'
const read=name=>readFileSync(name,'utf8')
const json=name=>JSON.parse(read(root+name+'.json'))
const comparison=name=>json(name+'-comparison')
const packs=['classic','horizons']
const targets=[...read('docs/Super-Kart-95-SNES-Prompt.md').matchAll(/^\| ([^|]+) \| (\d+ %) \|/gm)]
assert.equal(targets.length,10)
const ids=new Set([...read('docs/Super-Kart-95-Rennpruefung.md').matchAll(/^- \[.\] \*\*(\w\d\d)\*\*/gm)].map(m=>m[1]))
assert.equal(ids.size,92)
const covered=new Set()
const report=['# Super Kart ’95 – Messstand der ersten Abnahme','',
  'Die Tabelle trennt neue Kontrollfahrten (K), bekannte Regressionen (R) und Funktionstests der Erweiterungen (E). Die Brüche zeigen bestandene Fälle der genannten Reihe. Ein Fall zählt nur dann, wenn alle zugehörigen Messgrößen stimmen. Ein Fehler in einem Schritt genügt zum Durchfallen. Die Gesamtfreigabe bleibt für alle zehn Bereiche offen. Die [92 Prüfpunkte](Super-Kart-95-Rennpruefung.md) reichen über die hier ausgewerteten Stichproben hinaus.','',
  '| Bereich | Ziel | Messreihe | Classic | Horizons | Unter anderem noch offen |',
  '|---|---:|---|---:|---:|---|']
const controls=comparison('acceptance-v1')
assert.equal(controls.length,640)
for(const pack of packs){
  const plan=read(root+'acceptance-v1-input-'+pack+'.json')
  assert.equal(createHash('sha256').update(plan).digest('hex'),'1a11cbece4e4a014925f660f0dde6a328257b951fc8ef4d84bf3b6b1f4bcf829')
  const runs=JSON.parse(plan)
  const key=r=>JSON.stringify([r.index,r.driver,r.keys])
  assert.equal(new Set(runs.map(key)).size,160)
  for(const old of ['maneuvers-v1','terrain-check','terrain-holdout','stripe-check','hop-wall-v1','hop-wall-check-v1']){
    const used=new Set(json(old+'-input-'+pack).map(key))
    assert.ok(!runs.some(r=>used.has(key(r))))
  }
  for(const mirror of [false,true])for(const name of ['brake','steer','jump','drift']){
    const group=controls.filter(r=>r.pack===pack&&r.mirror===mirror&&r.name===name)
    assert.equal(group.length,40)
    assert.equal(new Set(group.map(r=>r.index)).size,20)
    assert.equal(new Set(group.map(r=>r.driver)).size,8)
    for(const r of group){
      assert.equal(Object.keys(r.metrics).length,14)
      assert.ok(Object.values(r.metrics).every(m=>Number.isFinite(m.mean)&&Number.isFinite(m.max)))
    }
  }
}
function series(area,ref,label,rows,expected,pass,open){
  for(const id of ref.split(' ')){assert.ok(ids.has(id),id);covered.add(id)}
  const counts=packs.map((pack,i)=>{
    const part=rows.filter(r=>r.pack===pack)
    assert.equal(part.length,Array.isArray(expected)?expected[i]:expected,label+' '+pack)
    return part.filter(pass).length+' / '+part.length
  })
  const [,title,target]=targets[area]
  report.push('| '+[title,target,label,...counts,open].join(' | ')+' |')
}
const good=r=>r.first===null&&Object.values(r.metrics).every(m=>m.first===null&&m.max<=1e-8)
const select=(...names)=>controls.filter(r=>!r.mirror&&names.includes(r.name))
const clean=r=>Object.keys(r.issues).length===0
const events=r=>JSON.stringify(r.rom)===JSON.stringify(r.events)
series(0,'S05','K · Bremsen und erneutes Gasgeben',select('brake'),40,good,'Andere Klassen und Münzstände in der Kontrolle')
series(1,'F01 F02 F07','K · Richtungswechsel und Drift',select('steer','drift'),80,good,'Lange Drifts auf wechselndem Untergrund')
series(2,'F05 F06','K · Zwei Sprungeingaben pro Fahrt',select('jump'),40,good,'Sprung unter Kartkontakt')
series(3,'K02 K03','R · Kartkontakt mit Spiegelung',comparison('contacts'),232,r=>clean(r)&&events(r),'Mehrfachstöße und Randblöcke')
series(4,'V01','R · Kameraposition und Projektion mit Spiegelung',comparison('camera'),[74,62],r=>clean(r)&&r.peak<1e-8,'HUD-Masken und vollständige Übergänge')
const exactHud=row=>['time','slot','coins'].every(k=>row[k][0]>0&&row[k][1]===0)
for(const tag of ['contact-hud','rank-hud']){
  const rank=tag==='rank-hud',groups=[]
  const records=json('pairs/'+tag)
  const views=new Map(records.map(row=>[row.stem,row]))
  assert.equal(views.size,records.length)
  for(const pack of packs)for(const run of json(tag+'-'+pack).runs){
    const pair=4*run.profiles[0]+run.profiles[1]
    const starts=rank?run.swaps:[[run.ticks[0]-1]]
    for(const [start,place] of starts){
      const frames=[]
      for(let t=1;t<=(rank?15:5);t++)for(const port of [0,1]){
        const key=[pack,tag,run.name,pair,start+t].join('-')+(port?'-p2':'')
        const row=views.get(key)
        assert.ok(row,key)
        views.delete(key)
        if(rank){
          assert.equal(row.hudRank,port?3-place:place,key)
          assert.equal(row.large,t<=11,key)
        }
        frames.push(row)
      }
      groups.push({pack,frames})
    }
  }
  assert.equal(views.size,0)
  series(4,'V04 V06 V07',rank?'R · 15 Schritte nach Rangwechsel in beiden Ansichten':'R · Fünf Schritte um den Münzverlust in beiden Ansichten',groups,rank?14:32,g=>g.frames.every(exactHud),'Nur deckende Pixel von Uhr, Itemfenster und Münzzähler')
}
const duels=json('pairs/match-hud')
const bolt=json('pairs/bolt-hud')
const byStem=new Map(bolt.map(row=>[row.stem,row]))
assert.equal(byStem.size,288)
const sequences=[]
for(const pack of packs){
  for(const port of ['','-p2']){
    const frames=Array.from({length:72},(_,t)=>byStem.get(pack+'-bolt-hud-'+t+port))
    assert.ok(frames.every((r,i)=>r&&r.stamp===frames[0].stamp+i))
    sequences.push({pack,frames})
  }
}
series(4,'V04 V06 V07','R · Blitz im Duell, 72 Schritte pro Ansicht',sequences,2,r=>r.frames.every(exactHud),'Nur deckende Pixel von Uhr, Itemfenster und Münzzähler')
assert.equal(new Set(duels.map(r=>r.stem)).size,602)
series(4,'V04 V06','R · Duellbilder mit Uhr, Itemfenster und Münzzähler',duels.map(r=>({...r,pack:r.stem.split('-')[0]})),[306,296],exactHud,'Fotofinish und Kontakt, enthält einzelne Blitzbilder')
series(5,'I01 I02 I04 I05 I06','R · Itemfelder und Flugbahnen',[...comparison('panels'),...comparison('projectile')],62,r=>clean(r)&&(r.rom?events(r):r.missing===0&&r.unexpected===0),'Kombinierte Treffer und Abwehr im Mehrspielerfeld')
series(6,'R06','R · GP-Feld mit Bremsen und Gegenlenken einschließlich Spiegelung',comparison('gp-route-holdout'),32,r=>r.motion.length===8&&r.motion.every(v=>v.first===null&&v.route===null),'Langstrecken und KI-Angriffe')
const starts=[]
for(let cup=0;cup<4;cup++)for(const tag of ['','-control','-reserve']){
  const rows=json('gp-slalom'+tag+(cup?'-cup'+cup:'')+'-results')
  assert.equal(rows.length,128)
  assert.equal(new Set(rows.map(r=>r.key)).size,128)
  starts.push(...rows)
}
series(6,'R01 R04 R06','R · Kurze GP-Starts, alle vier Cups',starts,768,r=>!Object.keys(r.first).length,'Weitere Rennphasen und lange Verfolgungen')
series(7,'W05 W08','R · Lava und Bergung',comparison('lava'),5,r=>events(r)&&!r.missed.length&&!r.visualErrors.length&&Math.max(r.speed,r.vertical,r.max,r.heading)<1e-8,'Wasser, Leere und Rückkehr nach Folgekontakten')
series(8,'R02 R05','R · Zeitfahrziel mit Spiegelung',comparison('finish-check'),16,r=>r.first===null&&clean(r)&&r.delta===0,'GP-Zwischenrang, Battle und Punktgleichheit')
series(8,'R04','R · Zwischenränge derselben GP-Starts',starts,768,r=>r.first.rank==null,'Zieleinlauf und volle GP-Rennen getrennt prüfen')
for(const [tag,label,delays,duration] of [
  ['control','R · Dritter Cup mit geänderten Driftzeiten',[67,86],254],
  ['holdout','K · Dritter Cup mit neuen Lenkfolgen',[64,80],257]
]){
  const stem='gp-display-'+tag+'-cup2'
  const original=json(stem+'-results')
  for(const extra of ['','-mirror','-sampled']){
    const rows=json(stem+extra+'-results')
    assert.equal(rows.length,128)
    assert.equal(new Set(rows.map(r=>r.key)).size,128)
    assert.deepEqual(rows.map(r=>r.key),original.map(r=>r.key))
    for(const row of rows){
      const delay=Number(row.key.split('-').at(-1))
      assert.ok(delays.includes(delay))
      assert.equal(row.frames,delay+duration)
      assert.equal(row.cup,2)
    }
  }
  series(6,'R01 R04 R06',label,original,64,r=>!Object.keys(r.first).length,'50 und 150 cc, nur Rennbeginn')
  series(8,'R04',label+' · Zwischenränge',original,64,r=>r.first.rank==null,'Die gleichen Fahrten wie im KI-Vergleich')
}
const laps=json('gp-laps-report')
assert.equal(laps.length,40)
const freeLaps=laps.filter(r=>r.mode==='inputs'||r.mode==='inputsMirror')
for(const pack of packs)for(const mode of ['inputs','inputsMirror']){
  const races=freeLaps.filter(r=>r.pack===pack&&r.mode===mode)
  assert.deepEqual(races.map(r=>r.heat),[0,1,2,3,4])
  for(const r of races){
    assert.equal(r.steps*8,r.checks)
    assert.ok(r.field&&r.steps>0)
  }
}
series(8,'R02 R04 R06','R · Erster Cup, fünf Rennen in beiden Richtungen',freeLaps,10,
  r=>r.times&&!r.first&&!r.mismatches&&!Object.keys(r.field).length,
  '50 cc, Positionen, KI-Steuerung und Ränge bis zum Ziel des Spielers')
const otherHeats=['','-mirror'].flatMap(suffix=>json('gp-road-cups'+suffix))
series(8,'R02 R04','R · Weitere Rennen in Cup zwei und drei mit Mirror',otherHeats,[20,18],
  r=>r.max===0&&r.times&&r.line&&r.result&&!Object.keys(r.first).length,'Einschließlich Wiederholungen, Startzustand pro Lauf')
const special=['','-mirror'].flatMap(suffix=>json('gp-road-special'+suffix))
series(6,'R06','R · Special Cup 100 cc, KI-Position und Steuerung mit Mirror',special,8,
  r=>!r.first.cpu&&!r.first.control,'Vier Versuche auf der ersten Strecke pro Paket, einschließlich Folgefehlern')
series(8,'R02 R04','R · Special Cup 100 cc, Runden, Zeiten und Ränge mit Mirror',special,8,
  r=>!r.first.rank&&!r.first.crossing&&r.times&&r.line&&r.result,'Freie Simulation ab Start, weitere Strecken offen')
const gpServer=read('out/k95-gp-complete.tap')
const verified=read('out/k95-gp-verified-clock.tap')
for(const output of [gpServer,verified]){
  assert.match(output,/^# pass 12$/m)
  assert.match(output,/^# fail 0$/m)
}
const fullCup=packs.map(pack=>({pack,pass:[gpServer,verified].every((log,i)=>
  log.split(/\r?\n/).some(line=>line.startsWith('ok ')&&line.endsWith(' - Server GP complete '+pack+(i?' with clock verification':''))))}))
series(8,'R08','R · Erster Cup durch den Spielserver mit Endwertung',fullCup,1,r=>r.pass,
  'Ein Solocup je Paket, sieben KI-Fahrer, kontrollierte Serverzeit')
const ranking=json('gp-ranking-results')
const traceKeys=rows=>rows.map(r=>[r.cup,r.key,r.frames].join('/')).sort()
assert.deepEqual(traceKeys(ranking),traceKeys(starts))
series(8,'R04','R · Zwischenränge bei vorgegebenen ROM-Positionen',ranking,768,r=>r.first===null&&r.errors===0,'Isolierte Prüfung ohne KI-Bewegung und Zieleinlauf')
const scoring=read('out/k95-scoring.tap')
assert.match(scoring,/^# tests 113$/m)
assert.match(scoring,/^# skipped 0$/m)
const scores=new Map([...scoring.matchAll(/^(not ok|ok) \d+ - ([^\r\n]+)$/gm)].map(([,status,name])=>[name,status==='ok']))
assert.equal(scores.size,113)
const arenaChecks=[],lanTies=[],soloTies=[]
for(const [i,pack] of packs.entries()){
  const record=key=>{
    assert.ok(scores.has(key),key)
    return {pack,pass:scores.get(key)}
  }
  for(let track=20+24*i;track<=23+24*i;track++)for(const variant of ['Normal','Mirror']){
    const checks=['full clock','LAN grid','simultaneous items','protected targets','last step, self-hit and ties']
    const rows=checks.map(name=>record('Arena '+name+' '+track+' '+variant))
    arenaChecks.push({pack,pass:rows.every(r=>r.pass)})
  }
  for(let n=2;n<=12;n++)lanTies.push(record(pack+' LAN tie '+n))
  for(let place=1;place<=(i?7:4);place++)soloTies.push(record(pack+' solo tie and retry place '+place))
}
series(8,'R08','R · Solo-Cup mit Wiederholung und Punktgleichheit',soloTies,[4,7],r=>r.pass,'Konstruierte Zwischenstände ohne ROM-Fahrt')
series(8,'R08','E · LAN-Cup mit Punktgleichheit',lanTies,11,r=>r.pass,'Rechentest je Feldgröße, keine vollständigen Rennen')
series(8,'R10','E · LAN-Arena mit Zeitlimit und Trefferwertung',arenaChecks,8,r=>r.pass,'Separate Regel ohne Ballons')
const balloonRuns=comparison('balloons')
assert.equal(balloonRuns.length,94)
const lifeChecks=read('out/k95-balloons.tap')
assert.match(lifeChecks,/^# tests 49$/m)
assert.match(lifeChecks,/^# pass 49$/m)
const lifeGroups=[]
for(const [i,pack] of packs.entries()){
  const hits=balloonRuns.filter(r=>r.pack===pack&&r.hit)
  assert.equal(hits.length,12)
  for(let track=20+24*i;track<=23+24*i;track++)for(const variant of ['Normal','Mirror']){
    const pass=['Last balloon and shield','Simultaneous self hits','Twelve seats, elimination ties and retirement'].every(label=>
      lifeChecks.split(/\r?\n/).some(line=>line.startsWith('ok ')&&line.endsWith(' - '+label+' '+track+' '+variant)))
    lifeGroups.push({pack,pass})
  }
}
series(8,'R10','R · Erster Ballonverlust mit Stern, einschließlich Mirror',balloonRuns.filter(r=>r.hit),12,clean,'Sechs Trefferfahrten je Paket, jeweils nur erster Verlust')
const finishes=comparison('balloon-finish')
assert.equal(finishes.length,28)
for(const pack of packs)for(const mirror of [false,true]){
  const group=finishes.filter(r=>r.pack===pack&&r.mirror===mirror)
  assert.equal(group.filter(r=>r.end).length,3)
  assert.equal(new Set(group.map(r=>r.index)).size,pack==='classic'?3:11)
}
series(8,'R10','R · Ballonverluste bis zum Ende und knappe Vorbeifahrten mit Mirror',finishes,[6,22],r=>clean(r)&&JSON.stringify(r.losses)===JSON.stringify(r.rom),'Nur Stern im Zweierfeld, acht zusätzliche Vorbeifahrten in Horizons. Endanimation offen')
series(8,'R10','E · Letzter Ballon, Gleichstand und Aufgabe',lifeGroups,8,r=>r.pass,'Gezielt gesetzte Treffer, keine ROM-Endsequenz')
const log=read('out/k95-runtime-field.log')
assert.match(log,/pass 2\b/)
assert.match(log,/fail 0\b/)
const lan=log.split(/\r?\n/).filter(l=>l.includes('{"track":')).map(l=>JSON.parse(l.slice(l.indexOf('{'))))
for(const row of lan){assert.ok([0,24].includes(row.track));row.pack=packs[row.track/24]}
series(9,'N01 N02 N03 N04','E · Zwölf lokale Verbindungen und Zuschauer',lan,1,r=>r.finished===12&&r.shared>100&&r.resumed.join()==='countdown,star,finish','Mehrere physische Geräte und weitere Unterbrechungen')
report.push('','## Neue ROM-Kontrolle bei 100 cc','',
  'Die Eingabefolgen wurden vor der Aufnahme festgelegt. Pro Paket und Strecke fahren zwei Originalfahrer je vier kurze Manöver im Zeitfahren ohne Items und Zusatzschub. Alle acht Originalfahrer kommen pro Paket vor. Keine Eingabefolge mit demselben Kurs und Fahrer wiederholt sich aus den sechs verglichenen früheren Manöverreihen. Verwendet man einen Fall später zur Abstimmung, ist er als Regression zu führen.','',
  'Gemessen werden Position, Tempo, Kraft, beide Geschwindigkeitskomponenten, Karosserie- und Bewegungswinkel, Lenkung, Schlupf, Neigung, Höhe, Vertikalgeschwindigkeit, Linienübertritte und Runde. Die Rechentoleranz von 1e-8 liegt unterhalb des kleinsten erfassten Festkommaschritts. Die Spiegelprüfung verwendet dieselbe ROM-Spur mit angepassten Vorzeichen und zählt nicht als zweite unabhängige Fahrt.','',
  '| Paket | Fahrtrichtung | Bestanden | Schritte | Mittlerer Ortsfehler in Kartenpixeln | Maximum |',
  '|---|---|---:|---:|---:|---:|')
for(const pack of packs)for(const mirror of [false,true]){
  const rows=controls.filter(r=>r.pack===pack&&r.mirror===mirror)
  const steps=rows.reduce((s,r)=>s+r.steps,0)
  const mean=rows.reduce((s,r)=>s+r.metrics.xy.mean*r.steps,0)/steps
  report.push('| '+[pack,mirror?'Mirror':'Normal',rows.filter(good).length+' / '+rows.length,steps,mean.toExponential(3),Math.max(...rows.map(r=>r.metrics.xy.max)).toExponential(3)].join(' | ')+' |')
}
report.push('','## Koopa Beach 1 bei 150 cc','',
  'Die freie Simulation zählt für die Abnahme. Die letzte Spalte verwendet ausschließlich zur Diagnose die Unterbrechungen der SNES-KI-Schleife. Das Spiel übernimmt keine Zeitpunkte aus den Messfahrten.','',
  '| Serie | Frei, alle Messgrößen | Frei, Zwischenränge | Diagnose, alle Messgrößen |',
  '|---|---:|---:|---:|')
for(const [tag,label,driver] of [['irq','Peach · Fehlersuche',1],['check','Yoshi · Kontrollfahrt',5]]){
  const stem='gp-force-'+tag+'-cup2'
  const rows=json(stem+'-results')
  const keys=['L','R'].flatMap(side=>Array.from({length:32},(_,i)=>['classic',2,driver,side,56+i].join('-')))
  assert.deepEqual(rows.map(r=>r.key),keys)
  const samples=json(stem+'-classic-irq')
  assert.equal(samples.length,5184)
  const indices=new Set(samples.map(([side,delay,t])=>[side,delay,t].join('/')))
  for(const row of rows){
    const [,,,side,delay]=row.key.split('-')
    assert.equal(row.frames,Number(delay)+253)
    for(let t=2;t<row.frames;t+=4)assert.ok(indices.delete([side,delay,t].join('/')))
  }
  assert.equal(indices.size,0)
  const count=group=>group.filter(r=>!Object.keys(r.first).length).length
  for(const extra of ['','-sampled','-mirror']){
    const free=json(stem+extra+'-results'),replay=json(stem+extra+'-replay-results')
    for(const group of [free,replay]){
      assert.deepEqual(traceKeys(group),traceKeys(rows))
      assert.deepEqual(group.map(r=>r.events),rows.map(r=>r.events))
    }
    if(!extra)report.push('| '+label+' | '+count(free)+' / 64 | '+free.filter(r=>!r.first.rank).length+' / 64 | '+count(replay)+' / 64 |')
    else report.push('| ↳ '+(extra==='-mirror'?'Mirror':'Eingaben aus dem Konsolenregister')+' | '+count(free)+' / 64 | '+free.filter(r=>!r.first.rank).length+' / 64 | '+count(replay)+' / 64 |')
  }
}
report.push('','Die Varianten verwenden dieselben Aufzeichnungen. Sie zählen nicht als zusätzliche Fahrten. [Messverfahren und Reproduktion](Super-Kart-95-Streckenvergleich.md#unterbrechung-der-ki-schleife).')
report.push('','## Abweichungen und Grenzen','')
for(const r of starts.filter(r=>Object.keys(r.first).length))report.push('- GP-Start '+r.key+' im Cup mit Index '+r.cup+' hat erste Fehler bei '+Object.entries(r.first).map(([k,v])=>({cpu:'KI-Position',rank:'Zwischenrang',motion:'Fahrbewegung',coins:'Münzen'}[k]||k)+' in Schritt '+(Array.isArray(v)?v[0]:v)).join(' und ')+'.')
report.push('- `node tests/kart95-gp-ranking.mjs` prüft dieselben Starts nur anhand der ROM-Koordinaten. Bei '+ranking.reduce((s,r)=>s+r.frames*8,0)+' Einzelrängen mit '+ranking.reduce((s,r)=>s+r.changes,0)+' Rangwechseln einzelner Karts gab es '+ranking.reduce((s,r)=>s+r.errors,0)+' Abweichungen. Die integrierte Prüfung bleibt separat gewertet.')
for(const r of lan)report.push('- '+r.pack+' hatte '+r.shared+' gemeinsam bestätigte Zustände mit zwölf Spielern und einem Zuschauer. Die Zeitpunkte der Zustellung dürfen voneinander abweichen.')
report.push('','Die Reihen berühren '+covered.size+' der 92 Prüf-IDs. Keine ID wird allein dadurch geschlossen. Für folgende IDs enthält diese Auswertung keine eigene Reihe, auch wenn im Rennprotokoll Teilnachweise vorliegen.','',[...ids].filter(k=>!covered.has(k)).join(', ')+'.','',
  '## Reproduktion','',
  'Je Paket `build/kart95-snes.py` mit `--star --balloons` ausführen, anschließend `node tests/kart95-star.mjs --balloons`. Die Ausgabe von `node --test --test-reporter=tap tests/kart95-balloons.test.mjs` als UTF-8 in `out/k95-balloons.tap` sichern.','',
  'Die Ausgabe von `node --test --test-reporter=tap tests/kart95-scoring.test.mjs` als UTF-8 in `out/k95-scoring.tap` sichern. In jeder Arena müssen Uhr, Startaufstellung, gleichzeitige Treffer, Schutz und Schlusswertung gemeinsam bestehen.','',
  'Die beiden Kontaktserien benötigen die vorhandenen ROM-Kontaktfahrten. Je Paket `build/kart95-snes.py` mit `--contacts --contact-hud` und `--contacts --rank-hud` ausführen. Anschließend `node tests/kart95-pairs.mjs` jeweils mit `--contact-hud` und `--rank-hud` starten. Ein Fehler in einer Ansicht lässt das ganze Manöver durchfallen. Die Rangmaske wird nur an der Überlagerung mit dem Zähler geprüft.','',
  'Für die Blitzfolge je Paket `build/kart95-snes.py` mit `--lightning --bolt-hud` aufrufen. Die Bildvergleiche `node tests/kart95-pairs.mjs --bolt-hud` und `node tests/kart95-pairs.mjs --match-hud` benötigen die ROM-Aufnahmen und die Browserumgebung. Die Reihen überschneiden sich und werden getrennt ausgewiesen.','',
  'Die Eingaben erzeugt `node tests/kart95-maneuvers.mjs --acceptance-v1 --plan`. Anschließend `build/kart95-snes.py` mit der USA-ROM und `--acceptance-v1` einmal ohne und einmal mit `--patch` und dem Horizons-Patch ausführen. Die Aufnahmen bleiben lokal. `node tests/kart95-maneuvers.mjs --acceptance-v1` vergleicht beide Pakete. [Einzelwerte](../out/kart95-snes/acceptance-v1-comparison.json) enthalten Mittelwert, Maximum und ersten Fehler je Messgröße. Die neue Serie wurde ohne vorherige Korrektur aufgenommen.','',
  'Die übrigen Reihen werden über die Skripte kart95-contacts, kart95-camera, kart95-panels, kart95-projectiles, kart95-gp-route mit --holdout, kart95-lava und kart95-finish mit --check in tests erzeugt. Für kart95-gp-slalom alle vier Cup-Indizes jeweils ohne Zusatz, mit --control und mit --reserve verwenden. Die Ausgabe von `node --test tests/kart95-runtime-field.mjs` als UTF-8 in `out/k95-runtime-field.log` sichern. `node tests/kart95-evidence.mjs` wertet die gespeicherten Ergebnisse aus und führt die Messfahrten selbst nicht erneut aus.','')
writeFileSync('docs/Super-Kart-95-Abnahme.md',report.join('\n'))
