import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const root=new URL('../out/Kart95-Core/',import.meta.url)
mkdirSync(root,{recursive:true})
const pack=JSON.parse(readFileSync(new URL('../app/kart95-packs/classic.kart95',import.meta.url)))
const tracks=pack.cups.flatMap(c=>c.tracks.map(t=>({...t,cup:c.name})))
const images={}
for(const t of tracks)for(const k of ['background','ground','turns','sprites','coinArt','projectileArt','lakitu','warningArt','finishArt','timeFont','hudArt']){
  if(t[k])images[t[k]]=pack.images[t[k]]
}
const rows=[
  ['Fahrer','CAR.CGX · CAR.OBJ · CAR-TEST.OBJ','Fahrzeugbilder, Objektanordnung und Testdaten'],
  ['Rettung und Strecke','JUGEM · POLE · DOKAN','Lakitu, Pfosten und Röhren mit Objekt- und Farbdaten je nach Gruppe'],
  ['Anzeigen','SLOT · MOJI · OBJ-MOJI-ENG · HATA · MARK','Itemanzeige, Zeichen, englische Schrift und Markierungen'],
  ['Menüs und Ziel','SELECT · TITLE · END-MOJI','Auswahl, Titel und Abschlussbeschriftung'],
  ['Streckendaten','B1–6 · C1–4 · D1–3 · G1–3 · H1–3 · K1–3 · S1–2 · W1–2 · STAR','Kacheln, Karten und Paletten. Die Kürzel erlauben keine sichere Zuordnung zu jeder veröffentlichten Strecke.']
]
const html=`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Super Kart ’95 · CAR und Classic</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:32px 4vw 60px;max-width:1320px;background:#0b1120;color:#e3eaf7;font:16px/1.5 system-ui}
small,h2{color:#60e5ce;font-weight:750;letter-spacing:.07em}h1{font-size:clamp(29px,4vw,48px);margin:8px 0;letter-spacing:-.04em}h2{font-size:18px;margin:32px 0 12px}
a{color:#95d8ff}p{color:#b6c8dd;max-width:910px;margin:8px 0 18px}
details,figure{background:#151f32;border:1px solid #2c3c57;border-radius:12px;padding:14px 18px;margin:0;min-width:0}summary{cursor:pointer;color:#ffe488;font-weight:700}
.row{display:grid;grid-template-columns:18% 38% auto;gap:12px;padding:12px 0;border-top:1px solid #33425b;font-size:14px}
code{color:#79ebd7}header,nav{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
select,button{padding:10px 14px;border:1px solid #456080;border-radius:8px;background:#192944;color:#fff;font:inherit;cursor:pointer}select{max-width:65vw}
main{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px}figure{display:flex;flex-direction:column;justify-content:space-between;gap:14px}figcaption{display:flex;justify-content:space-between;gap:8px;font-weight:bold}span{font-size:14px;color:#a6bad3;font-weight:400}
img{image-rendering:pixelated;max-width:100%;margin:auto;display:block}.wide{grid-column:1/-1}.wide img{width:100%}.map{grid-row:span 4} @media(max-width:780px){main,.row{grid-template-columns:100%}.row{gap:4px}body{padding:16px}nav{gap:5px}}
</style>
<small>SUPER KART ’95 &nbsp; / &nbsp; GRAFIKARCHIV</small>
<h1>CAR und Classic</h1>
<p>Das CAR-Verzeichnis ist öffentlich dokumentiert. Die einzelnen Arbeitsdateien liegen hier nicht vor. Die Vorschau zeigt die zugehörigen Motive aus deinem Classic-Pack. Sie belegt keine Übereinstimmung mit früheren Entwürfen.</p>
<details open><summary>Dokumentierte Dateigruppen im CAR-Verzeichnis</summary>
<p><a href="https://www.retroreversing.com/super-mario-kart-2d-art-workspace">RetroReversing · Super Mario Kart 2D Art Workspace</a> &nbsp; / &nbsp; home/sugiyama/CAR</p>
${rows.map(([name,files,text])=>'<div class="row"><b>'+name+'</b><code>'+files+'</code><div>'+text+'</div></div>').join('')}
<p>CGX enthält Grafikdaten, COL die Farben, SCR die Anordnung der Kacheln und OBJ die Anordnung der Sprites. BAK kennzeichnet Sicherungskopien.</p></details>
<header><h2>Vorschau aus Classic</h2><nav><button aria-label="Zurück">←</button><select aria-label="Strecke"></select><button aria-label="Weiter">→</button></nav></header>
<main></main><script>
const tracks=${JSON.stringify(tracks.map(t=>Object.fromEntries(Object.entries(t).filter(([k,v])=>k==='cup'||k==='name'||typeof v==='string'&&images[v]))).map((t,i)=>({...t,num:i+1}))).replaceAll('<','\\u003c')}
const imgs=${JSON.stringify(images)}
const select=document.querySelector('select'),grid=document.querySelector('main')
for(const t of tracks)select.add(new Option(t.num+' / 24  ·  '+t.cup+'  ·  '+t.name))
function show(){
  grid.replaceChildren()
  const t=tracks[select.selectedIndex]
  for(const [key,title,scale,cls] of [['background','Horizont',1,'wide'],['ground','Streckenboden',1,'map'],['sprites','Streckenobjekte',3],['coinArt','Münzen',6],['lakitu','Lakitu',4],['projectileArt','Geschosse und Fallen',3],['turns','Fahransichten',1,'wide'],['warningArt','Warnsignale',4],['finishArt','Ziel',3],['hudArt','Rennanzeige',1],['timeFont','Zeit und Schrift',1]]){
    if(!imgs[t[key]])continue
    const f=document.createElement('figure'),caption=document.createElement('figcaption'),dim=document.createElement('span'),im=new Image()
    f.className=cls||'';caption.textContent=title;caption.append(dim);im.alt=title+' · '+t.name
    im.onload=()=>{dim.textContent=im.naturalWidth+' × '+im.naturalHeight;im.width=im.naturalWidth*scale}
    im.src='data:image/png;base64,'+imgs[t[key]];f.append(caption,im);grid.append(f)
  }
}
select.onchange=show
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{select.selectedIndex=(select.selectedIndex+(i?1:-1)+tracks.length)%tracks.length;show()})
show()
</script></html>`
writeFileSync(new URL('CAR-Uebersicht.html',root),html)
console.log(tracks.length,'courses,',Object.keys(images).length,'images')
