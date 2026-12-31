// Offline comparison. Run vectorfall-shadows.cjs --dusk before after first.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'../out/vectorfall/dusk')
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name+'.json')))
const before=read('before'),after=read('after')
assert.deepEqual(before.combo,after.combo)
assert.deepEqual(before.steady,after.steady)
const sectors=[
  ['Metroplex',528,'Betontrassen im späten Tageslicht','M1'],
  ['Foundry',93,'Stahlhallen im Licht der Öfen','F1'],
  ['Meltdown',290,'Nachtbetrieb mit roten Notleuchten','D1']
]
const shots=[93,139,208,290,389,528,594,752,1474,20250]
const cards=sectors.map(([name,t,description,id],i)=>{
  for(const tick of shots){
    const key=name+'-'+tick
    for(const dir of ['before','after'])assert.ok(fs.existsSync(path.join(root,dir,key+'.png')))
    const {stats,...meta}=after.shots[key],{stats:old,...ref}=before.shots[key]
    assert.deepEqual(meta,ref)
  }
  return `<article data-sector="${name}">
  <header><span>0${i+1}</span><h2>${name}</h2><small>${description}</small>
  <select aria-label="Ansicht in ${name}">${shots.map(v=>'<option '+(v===t?'selected':'')+' value="'+v+'">Tick '+v+(v===20250?' · 720 km/h':'')+'</option>').join('')}</select></header>
  <div class="pair">${['before','after'].map((dir,k)=>`<a href="${dir}/${name}-${t}.png" target="_blank"><img alt="${name} ${k?'nachher':'vorher'}" src="${dir}/${name}-${t}.png"><b>${k?'Nachher':'Vorher'}</b></a>`).join('')}</div>
  <input type="range" min="0" max="100" aria-label="Trennlinie ${name}" value="50">
  </article>`
}).join('')
const fmt=n=>n.toLocaleString('de-DE')
const rows=after.runs.map((r,i)=>{
  const old=before.runs[i]
  return '<tr><td>'+(['Metroplex','Foundry','Meltdown','720 km/h','3 Ghosts','Kompakt'][i])+'</td>'+
  ['fps','p50','p95','cpu95','calls','triangles'].map(k=>'<td>'+fmt(old[k])+' → '+fmt(r[k])+'</td>').join('')+'</tr>'
}).join('')
const file=path.join(root,'Vergleich.html')
fs.writeFileSync(file,`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VECTOR FALL · Die drei Sektoren</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1392px;background:#0d131c;color:#f1f1e8;font:16px/1.5 system-ui;padding:20px clamp(12px,3vw,44px)}
h1,h2{font-style:italic;font-weight:950;letter-spacing:-.04em;margin:0}h1{font-size:clamp(28px,5vw,58px)}h2{font-size:22px}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:8px 0}
i,span{color:#f5ce21}span{font:bold 14px monospace}small,p{color:#aebdcd}p{margin:4px 0 16px}
select,button{background:#1b2635;border:1px solid #45566d;border-radius:4px;color:#e3e9ee;padding:7px 10px;font:inherit;cursor:pointer;margin-left:auto}
button:hover,select:hover{border-color:#f5ce21}article{margin-bottom:20px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:4px;position:relative}
a{color:#96daeb;position:relative}img{width:100%;aspect-ratio:16/9;display:block}
b{position:absolute;top:8px;left:8px;background:#070a10ca;color:white;text-transform:uppercase;letter-spacing:.08em;padding:3px 8px;font-size:12px}
a+a b{left:auto;right:8px;color:#f5ce21}
input{display:none;width:100%;accent-color:#f5ce21}
.slide .pair{display:block}.slide a{display:block}.slide a:first-child{position:absolute;inset:0;z-index:1;clip-path:inset(0 calc(100% - var(--cut,50%)) 0 0)}
.slide .pair:after{content:'';position:absolute;top:0;bottom:0;left:var(--cut,50%);width:2px;background:#fff;z-index:2;pointer-events:none}
.slide input{display:block}section{overflow:auto}table{width:100%;font:14px/1.6 monospace;white-space:nowrap;border-collapse:collapse}
th,td{text-align:right;border-bottom:1px solid #293849;padding:8px}th:first-child,td:first-child{text-align:left;color:#f5ce21}
@media(max-width:680px){.pair{grid-template-columns:1fr}small{display:none}header{gap:7px}select{font-size:13px}}
</style>
<header><h1>VECTOR <i>FALL</i></h1><button id="mode">Mit Schieberegler vergleichen</button></header>
<p>Seed 31415 · Identische Kamera und Fahrsituation · 1280 × 720 · Klick ins Bild öffnet das Original.</p>
<main>${cards}</main>
<h2>Windows · Vorher → Nachher</h2>
<section><table><thead><tr><th>Messfahrt</th><th>FPS</th><th>p50 ms</th><th>p95 ms</th><th>CPU p95 ms</th><th>Aufrufe</th><th>Dreiecke</th></tr></thead><tbody>${rows}</tbody></table></section>
<p>Chrome mit RTX 4080 und Direct3D 11. Die Werte stammen aus bewegten Fahrten nach 36 Aufwärmbildern. Die Geometriezahlen zeigen das erste Messbild der jeweiligen Fahrt. Kompakt lief zum Vergleich bei 640 × 360 ohne die 30-FPS-Begrenzung des Spiels.</p>
<p><a href="before.json">Ausgangsmessung</a> · <a href="after.json">Endmessung</a> · <a href="visibility.json">Sichtprüfung</a></p>
<script>
const mode=document.getElementById('mode')
mode.onclick=()=>{mode.textContent=document.body.classList.toggle('slide')?'Nebeneinander vergleichen':'Mit Schieberegler vergleichen'}
for(const row of document.querySelectorAll('article')){
 const pick=row.querySelector('select')
 pick.onchange=()=>row.querySelectorAll('a').forEach((a,i)=>{
   a.href=a.querySelector('img').src=(i?'after':'before')+'/'+row.dataset.sector+'-'+pick.value+'.png'
 })
 row.querySelector('input').oninput=e=>row.style.setProperty('--cut',e.target.value+'%')
}
</script></html>`)
async function verify(){
  const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true})
  try{
    const p=await browser.newPage({viewport:{width:1296,height:900}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(pathToFileURL(file).href)
    const images=()=>p.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())))
    await images()
    await p.locator('main').screenshot({path:path.join(root,'Sektoren.png')})
    await p.click('#mode')
    for(const choice of await p.locator('select').all())await choice.selectOption('20250')
    await images()
    await p.locator('input').first().press('Home')
    assert.equal(await p.locator('article').first().evaluate(e=>e.style.getPropertyValue('--cut')),'0%')
    assert.deepEqual(errors,[])
    console.log('30 pairs, three sectors, slider and originals OK')
  }finally{await browser.close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1})

