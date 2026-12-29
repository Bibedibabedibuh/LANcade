// Rebuild the private comparison page from the per-driver measurements.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tracks} from '../../app/public/funtracks/tracks.js'
const dir=new URL('../../out/funtracks/',import.meta.url)
const version=JSON.parse(readFileSync(new URL('../../app/package.json',import.meta.url))).version
const detail=[
  'Nadelwald, Felswände und Holzbrücken',
  'Sandstein, Kakteen und Staubpisten',
  'Lagunen, Palmen und Brandung',
  'Dschungel, Steinsäulen und Pfade',
  'Schneehänge, Tannen und Eisrillen',
  'Basalt, Wiesenpfade und Küstenstraßen',
  'Neonfassaden, Drahtzäune und Gehwegplatten',
  'Alpenpass mit Holzviadukt, Sprungrampe, Steinschlag und Bergbahn'
]
const format=n=>n.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})
const cards=[],rows=[]
for(const [id,title] of tracks.entries()){
  for(const prefix of ['ignition-','retro-'])assert(existsSync(new URL('previews/'+prefix+id+'.jpg',dir)))
  const counts=[]
  for(const n of [6,12]){
    const file='retro-standard-'+id+'-'+n
    const {samples,summary:s}=JSON.parse(readFileSync(new URL(file+'.json',dir)))
    assert.equal(s.track,id)
    assert.equal(s.count,n)
    assert.equal(samples.length,n)
    assert.equal(s.graphicsSet,'retro')
    assert.equal(s.switches,'cascades,objectBlur')
    assert.equal(new Set(samples.map(x=>x.seat)).size,n)
    assert(s.retextured>=(id===7?12:22)&&s.replaced>1000)
    assert(samples.every(x=>x.graphicsSet==='retro'&&x.renderer==='webgpu'&&x.seconds>=11.9&&x.fps>0))
    assert.equal(s.fps,Math.round(samples.reduce((sum,x)=>sum+x.fps,0)*10/n)/10)
    assert(readFileSync(new URL(file+'.log',dir),'utf8').includes('PASS '+n+' independent drivers'))
    assert(existsSync(new URL(file+'.png',dir)))
    counts.push(format(s.fps))
    rows.push(`<tr><th><a href="${file}.png">${title}</a></th><td>${new Date(s.measuredAt).toLocaleString("de-DE")}</td><td><a href="${file}.json">${n}</a></td><td>${format(s.fps)}</td><td>${format(s.minFPS)}</td><td>${format(s.p95ms)}</td><td>${format(Math.max(...samples.map(x=>x.worstMs)))}</td><td>${format(s.ticksPerSec)}</td><td>${format(s.kBps)}</td><td>${s.replaced.toLocaleString('de-DE')}</td></tr>`)
  }
  cards.push(`<button data-track="${id}" aria-pressed="${id===0}"><img src="previews/retro-${id}.jpg" alt=""><b>${title}</b><small>Retro Mix · ${counts[0]} / ${counts[1]} FPS</small></button>`)
}
writeFileSync(new URL('Turbo-Rally.html',dir),`<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Turbo Rally · Retro Mix und Ignition im Vergleich</title>
<link rel="stylesheet" href="../../app/public/dagebaem/fonts.css">
<style>
*{box-sizing:border-box}body{margin:auto;padding:28px 20px 60px;max-width:1160px;background:#0b1120;color:#f5f8ff;font:500 17px/1.45 Barlow,system-ui,sans-serif}
header{display:flex;align-items:end;justify-content:space-between;margin-bottom:20px;gap:12px;flex-wrap:wrap}
h1,h2{font:800 40px/1.05 'Barlow Condensed',sans-serif;text-transform:uppercase;margin:0}h1{font-size:clamp(54px,8vw,95px);font-style:italic;letter-spacing:-.02em}em,a,small{color:#77fada}aside{font-weight:bold;letter-spacing:.1em;color:#95a6c4}main{display:grid;grid-template-columns:1fr 30%;gap:20px}
section{min-width:0}figure{position:relative;margin:0 0 10px;overflow:hidden;border-radius:12px;--split:32%}
img{display:block;width:100%;height:auto}figure img+img{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
figure:after{content:'';position:absolute;top:0;bottom:0;left:var(--split);background:white;width:2px}
fieldset{display:flex;gap:8px;align-items:center;margin:0 0 16px;padding:0;border:0;min-width:0}
select{max-width:39%;background:#172a43;color:#f5f8ff;border:1px solid #476184;padding:6px;border-radius:6px;font:inherit;font-weight:bold}input{flex:1;min-width:0;width:0;accent-color:#77fada}
@media(max-width:480px){fieldset{flex-wrap:wrap;justify-content:space-between}select{max-width:48%}input{order:3;flex:0 0 100%}}
nav{display:grid;gap:7px;align-content:start}button{cursor:pointer;display:grid;grid-template-columns:31% 1fr;gap:0 12px;align-items:center;padding:6px;border-radius:9px;text-align:left;background:#18253d;color:inherit;border:1px solid #293953;font:inherit}
button img{grid-row:span 2;border-radius:5px}button:hover,button[aria-pressed=true]{border-color:#77fada;background:#153b43}button b{align-self:end}button small{align-self:start;font-variant-numeric:tabular-nums}
p{color:#c3d1ed;margin:8px 0 16px}article{margin-top:30px}div{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:8px 10px;border-bottom:1px solid #243952}th:first-child{text-align:left}thead,tbody tr:nth-child(4n+1),tbody tr:nth-child(4n+2){background:#152238}a{text-underline-offset:3px}
@media(max-width:820px){main{grid-template-columns:1fr}nav{grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}}
</style>
<header><h1>Turbo <em>Rally</em></h1><aside>LANCADE ${version} &nbsp; / &nbsp; WEBGPU &nbsp; / &nbsp; AUTO</aside></header>
<main><section><figure><img id="new" src="previews/retro-0.jpg" alt="Retro Mix"><img id="old" src="previews/ignition-0.jpg" alt="Ignition"></figure>
<fieldset aria-label="Grafikvergleich">
<select aria-label="Links"><option value="ignition-">Ignition</option><option value="retro-">Retro Mix</option></select>
<input aria-label="Trennlinie verschieben" type="range" min="0" max="100" value="32">
<select aria-label="Rechts"><option value="ignition-">Ignition</option><option selected value="retro-">Retro Mix</option></select>
</fieldset>
<h2 id="track"></h2><p id="details"></p><p><strong>Retro Mix</strong> verbindet die Streckenfarben aus Ignition mit neuen Oberflächen und dezenteren 3D-Details. Verschiebe die Trennlinie, um die Standardgrafik mit Ignition zu vergleichen.</p></section><nav aria-label="Strecken">${cards.join('')}</nav></main>
<article><h2>Retro Mix · Mehrspielertest</h2><p>Die beiden FPS-Werte auf jeder Streckenkarte gelten für 6 und 12 Fahrer. Alle Profile starteten mit den Standardeinstellungen. Über den Streckennamen öffnest du das Startbild, über die Fahrerzahl die Einzelmessungen.</p>
<div><table><thead><tr><th>Strecke</th><th>Messzeit</th><th>Fahrer</th><th>Ø FPS</th><th>Min. FPS</th><th>p95 ms</th><th>Max. ms</th><th>Ticks/s</th><th>kB/s</th><th>Dreiecke</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p>Jeweils zwölf Sekunden mit Gas, Turbo, Lenkung und Bremsen. Alle Chrome-Clients verwendeten die Standardkamera mit Schattenkaskaden und Objektbewegungsunschärfe. Die lokale Windows-Version und alle Profile teilten sich einen PC und eine GPU. Der Test zählt übergebene Bilder einschließlich Zwischenbildern. Die Monitorausgabe sowie Last und Latenz eines echten LANs wurden nicht gemessen.</p>
<p>Min. FPS ist der Mittelwert des langsamsten Clients. p95 ist das Mittel der 95. Perzentile der Bildabstände. Max. zeigt den längsten einzelnen Bildabstand im Lauf. Die Datenrate umfasst Bewegungspakete je Client. Die letzte Spalte zählt die Quelldreiecke mit bearbeiteten Streckentexturen beim Start. Die Messläufe enden durch Aufgabe mit gemeinsamer Siegerehrung. Separate Simulationstests fahren bis ins Ziel.</p></article>
<script>
const detail=${JSON.stringify(detail)},buttons=document.querySelectorAll('button')
const sets=[...document.querySelectorAll('select')]
const views=['#old','#new'].map(s=>document.querySelector(s))
function compare(id){
  sets.forEach((s,i)=>{
    views[i].src='previews/'+s.value+id+'.jpg'
    views[i].alt=s.selectedOptions[0].text
    s.dataset.previous=s.value
  })
}
sets.forEach((s,i)=>s.onchange=()=>{
  if(sets[1-i].value===s.value)sets[1-i].value=s.dataset.previous
  compare(document.querySelector('button[aria-pressed=true]').dataset.track)
})
for(const b of buttons)b.onclick=()=>{
  const id=b.dataset.track
  for(const other of buttons)other.ariaPressed=String(other===b)
  document.querySelector('#track').textContent=b.querySelector('b').textContent
  document.querySelector('#details').textContent=detail[id]
  compare(id)
}
buttons[0].click()
document.querySelector('input').oninput=e=>document.querySelector('figure').style.setProperty('--split',e.target.value+'%')
</script></html>`)
