// Build an offline viewer from saved replays, without a web server or remote assets.
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../out/vectorfall/shadows')
const labels={
  before:'Ausgangsbild',s01:'01 · Schatten',s02:'02 · Sektoren',s07:'07 · Materialien',
  s06:'06 · Farbe',s08:'08 · Oberflächen',s11:'11 · Leuchtflächen',s13:'13 · Effekte',
  s05:'05 · Vertiefungen',s03:'03 · Düsenglühen',s04:'04 · Dunst',s09:'09 · Profile',
  s10:'10 · Lack',s14:'14 · Geschwindigkeitsgefühl',after:'Endstand',
  'pcf-1024':'PCF 1024','soft-1024':'PCF Soft 1024','pcf-2048':'PCF 2048','soft-2048':'PCF Soft 2048',
  clear:'Ohne Dunst',linear:'Linear',reinhard:'Reinhard',aces:'ACES Filmic',agx:'AgX'
}
const data={}
for(const [id,title] of Object.entries(labels)){
  const file=path.join(root,id+'.json')
  if(!fs.existsSync(file))continue
  const {runs,shots,steady}=JSON.parse(fs.readFileSync(file))
  for(const name in shots){
    if(!fs.existsSync(path.join(root,id,name+'.png')))throw Error('Missing '+id+'/'+name)
  }
  data[id]={title,runs,shots,steady:steady.at(-1)}
}
const page=`<!DOCTYPE html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VECTOR FALL · Bildvergleich</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:24px clamp(14px,4vw,48px) 48px;max-width:1390px;background:#10151d;color:#eef1ed;font:16px/1.5 system-ui}
header,.row,nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between;border-top:5px solid #f5ce21}
h1{font:italic 950 clamp(28px,5vw,56px)/1 Arial;letter-spacing:-.05em;margin:20px 0}h1 i{color:#f5ce21}header span,small{font:600 13px monospace;letter-spacing:.06em;color:#aab8ca}
button,select{cursor:pointer;background:#202b39;border:1px solid #475866;border-radius:4px;padding:8px 12px;color:inherit;font:inherit}
button:hover,select:hover{border-color:#f5ce21}button.active{background:#f5ce21;color:#131820;border-color:#f5ce21}
nav{gap:6px;margin-bottom:12px}nav button{font-size:14px}.row{justify-content:space-between;margin:10px 0}a{color:#83d9ec}
#stage{aspect-ratio:16/9;position:relative;overflow:hidden;background:#080b0f;--split:50%;max-height:68vh;margin:auto}
#stage img{position:absolute;width:100%;height:100%;object-fit:fill}#leftImg{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#stage:after{content:'';position:absolute;left:var(--split);background:white;top:0;bottom:0;width:2px;box-shadow:0 0 5px #000;pointer-events:none}
#stage input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}
#stage b{position:absolute;top:12px;left:12px;background:#111b;padding:4px 10px;font-size:14px;pointer-events:none}
#stage b+b{left:auto;right:12px}#slider{width:100%;accent-color:#f5ce21}p{color:#b6c2d0;max-width:95ch}
table{width:100%;border-collapse:collapse;font:14px/1.5 monospace;text-align:right}th,td{border-bottom:1px solid #354354;padding:7px;white-space:nowrap}td:first-child,th:first-child{text-align:left;color:#ffdc54}
section{overflow:auto}h2{font-size:20px;margin-top:24px}.row select{max-width:100%}
</style>
<header><h1>VECTOR <i>FALL</i></h1><span>RENDERTEST &nbsp; / &nbsp; THREE.JS R160 &nbsp; / &nbsp; SEED 31415</span></header>
<nav id="presets"></nav>
<div class="row"><label>Links <select id="left"></select></label><label>Rechts <select id="right"></select></label><label>Szene <select id="scene"></select></label></div>
<div id="stage"><img id="rightImg" alt="Vergleichsbild rechts"><img id="leftImg" alt="Vergleichsbild links">
<b id="a"></b><b id="b"></b><input type="range" aria-label="Trennlinie verschieben" id="drag"></div>
<input type="range" aria-label="Bildanteil links" id="slider">
<div class="row"><a id="openA" target="_blank">Linkes Original</a><small id="meta"></small><a id="openB" target="_blank">Rechtes Original</a></div>
<p>Die Trennlinie lässt sich im Bild ziehen. Beide Seiten zeigen denselben Tick mit derselben Kamera. Der Szenenwähler bietet nur gemeinsame Aufnahmen an. Für die Prüfungen 12 und 15 blieb der vorherige Bildstand erhalten.</p>
<h2>Messfahrten auf Windows</h2><section><table><thead><tr><th>Stand</th><th>Fahrt</th><th>FPS</th><th>p50 ms</th><th>p95 ms</th><th>CPU p95 ms</th><th>Aufrufe</th><th>Dreiecke</th><th>Maximum</th></tr></thead><tbody id="metrics"></tbody></table></section>
<p id="memory"></p><p>RTX 4080 · Chrome · ANGLE D3D11 · WebGL 2 · DPR 1. Vergleich nach 36 Aufwärmbildern. Die Aufrufe und Dreiecke stammen aus dem ersten Messbild, das Maximum aus der ganzen Fahrt. Die CPU-Zeit misst den JavaScript-Aufruf ohne GPU-Wartezeit. Kompakt lief im isolierten Test ohne die 30-FPS-Begrenzung des Spiels.</p>
<p><a href="after.json">Messdaten mit Sichtprüfung</a> · <a href="before.json">Ausgangsmessung</a> · <a href="../grid.png">Zwölf Fahrer</a> · <a href="../grid-spectator.png">Zuschauer</a> · <a href="../gliders.png">Alle Gleiter</a> · <a href="../ceremony.png">Siegerehrung</a></p>
<script>
const data=${JSON.stringify(data)}
const el=id=>document.getElementById(id)
const left=el('left'),right=el('right'),scene=el('scene')
for(const [id,v] of Object.entries(data))for(const box of [left,right])box.add(new Option(v.title,id))
const names={M1:'M1 · Metroplex',M2:'M2 · Tunnel',F1:'F1 · Foundry',D1:'D1 · Meltdown',S1:'S1 · 720 km/h',N1:'N1 · Ghosts',R1:'R1 · Ausfall',garage:'Fahrzeugvorschau',ignition:'Lift-Impuls',hit:'Schildtreffer',contact:'Kontakt',debris:'Unfall',attack:'Drohne','M1-low':'Compression','M1-lift':'Magnetic Lift','N1-low':'N1 · Kompakt',quiet:'Reduzierte Bewegung'}
function split(x){el('stage').style.setProperty('--split',x+'%');el('drag').value=el('slider').value=x}
function show(){
  const key=scene.value,A=data[left.value],B=data[right.value],s=A.shots[key]
  el('leftImg').src=el('openA').href=left.value+'/'+key+'.png'
  el('rightImg').src=el('openB').href=right.value+'/'+key+'.png'
  el('a').textContent=A.title;el('b').textContent=B.title
  el('meta').textContent=s.w+' × '+s.h+' · Tick '+s.t+' · '+s.stats[0]+' → '+B.shots[key].stats[0]+' Aufrufe'
  el('metrics').innerHTML=[A,B].map(v=>v.runs.map(r=>'<tr>'+[v.title,r.id,r.fps,r.p50,r.p95,r.cpu95,r.calls,r.triangles,r.maxTriangles].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')).join('')
  el('memory').textContent='Geometrien / Texturen / Programme nach dem Aufwärmen  ·  '+A.steady.join(' / ')+'  →  '+B.steady.join(' / ')
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.shot===key&&left.value==='before'&&right.value==='after'))
}
function pair(key){
  scene.replaceChildren()
  for(const id in data[left.value].shots)if(data[right.value].shots[id])scene.add(new Option(names[id]||id,id))
  if([...scene.options].some(o=>o.value===key))scene.value=key
  show()
}
for(const id of ['M1','M2','F1','D1','S1','N1','garage','hit','debris']){
  const b=document.createElement('button');b.textContent=names[id];b.dataset.shot=id
  b.onclick=()=>{left.value='before';right.value='after';pair(id);split(50)};el('presets').append(b)
}
left.onchange=right.onchange=()=>pair(scene.value);scene.onchange=show
el('drag').oninput=el('slider').oninput=e=>split(e.target.value)
left.value='before';right.value='after';pair('F1');split(50)
</script></html>`
fs.writeFileSync(path.join(root,'Vergleich.html'),page)
