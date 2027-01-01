import {machine} from '../app/public/jumpprix/machine.js'
import {readFileSync as file,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {position,gains,merge} from '../app/games/jumpprix/world.mjs'
const {PNG}=createRequire(import.meta.url)('pngjs')
const hash=data=>createHash('sha256').update(data).digest()
const root='out/jumpprix/',base=root+'Phase-1/Pruefung/',dir=root+'wasm/'
const rom=file(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const mod=await WebAssembly.compile(file(dir+'world.wasm'))
const script=new Map(file('tests/jumpprix-phase1/input.txt','utf8').trim().split(/\r?\n/).map(line=>{
  const [f,k]=line.split(" ")
  return [+f,k==='-'?0:k.split("+").reduce((m,key)=>m|(1<<"B Y SELECT START UP DOWN LEFT RIGHT A X L R".split(" ").indexOf(key)),0)]
}))
// Fork identical states for every costume. Compare the CPU's entire WRAM
// and PCM, and fingerprint just the sprite region (never the HUD).
const trials=[
  [1990,121,154],[2100,169,170],[2380,24,172],[2380,24,172,1],
  [2380,24,172,2],[2380,24,172,3,2],[2380,24,172,1,32],
  [2600,116,130],[3501,96,124],
  ...[2,3,4,5,6,7].map(phase=>[2600,114,124,2,0,phase])
]
const total=19
const sheet=new PNG({width:total*100,height:trials.length*100})
function costumes(game,t){
  for(const [row,[at,x,y,power,keys,phase]] of trials.entries()){
    if(at!==t)continue
    const frames=new Set(),snapshot=game.memory()
    let baseline
    for(let skin=0;skin<total;skin++){
      const g=machine(mod,{snapshot})
      g.costume(skin)
      if(power)g.ram()[25]=power
      // Test-only air state. The original guest advances one phase before drawing.
      if(phase){
        const r=g.ram()
        r[0x1407]=phase;r[0x1408]=1;r[0x7d]=3
      }
      const digest=createHash('sha256')
      // Wait until the projectile clears the hand before comparing the throw.
      for(let i=0;i<(keys===2?6:3);i++){
        const samples=g.step(keys??0)
        digest.update(g.ram()).update(g.audio(samples))
      }
      const state=digest.digest('hex')
      if(!skin)baseline=state
      assert.equal(state,baseline,'WRAM or audio changed '+[t,skin])
      const r=g.read(Buffer.alloc(189))
      assert.equal(position(r).action,g.action())
      if(phase&&skin)assert.equal(g.action(),64+phase)
      if(skin)assert.ok(g.action(),'missing player '+[t,skin])
      const pixels=g.video(),area=[]
      for(let j=0;j<100;j++)for(let i=0;i<100;i++){
        const c=pixels[(y-25+(j>>1))*256+Math.max(0,x-25)+(i>>1)]
        sheet.data.writeUInt32BE((c<<8|255)>>>0,4*((row*100+j)*sheet.width+100*skin+i))
        area.push(c)
      }
      frames.add(hash(new Uint32Array(area)).toString('hex'))
    }
    assert.equal(frames.size,total,'duplicate costumes '+[t,power,keys])
  }
}
const frames={401:'Titel',3501:'Yoshi',5601:'Ziel',6201:'Karte',6851:'Island-3'}
const counts={},map=Buffer.alloc(115),report=[]
let game=machine(mod,{rom,hash}),mask=0,before,snap,pcm=0
for(let t=1;t<=6901;t++){
  mask=script.get(t)??mask
  const n=game.step(mask)
  if(game.audio(n).some(Boolean))pcm++
  const r=game.read(Buffer.alloc(188))
  if(t===1990){
    assert.equal(r[0],14)
    snap=game.memory().slice()
    game=machine(mod,{snapshot:snap})
  }
  if(t>1990){
    merge(map,r)
    for(const [k,v] of Object.entries(gains(before,r)))if(v)counts[k]=(counts[k]||0)+v
    before=r
  }
  costumes(game,t)
  if(!frames[t])continue
  const label=frames[t],pixels=game.video(),p=new PNG({width:256,height:224})
  const result={label,t,scene:position(r).scene,x:position(r).x,y:position(r).y,riding:!!r[23]}
  for(let i=0;i<pixels.length;i++)p.data.writeUInt32BE((pixels[i]<<8|255)>>>0,i*4)
  writeFileSync(dir+'WASM-'+label+'.png',PNG.sync.write(p))
  for(const name of ['SNES','Recomp']){
    const ref=PNG.sync.read(file(base+name+'-'+label+'.png')).data
    let diff=0
    for(let i=0;i<ref.length;i+=4)if(((p.data.readUInt32LE(i)^ref.readUInt32LE(i))&0xf8f8f8)!==0)diff++
    result[name]=diff
  }
  console.log(result)
  report.push(result)
}
// Match every opaque pixel of the new renderer against the race and
// echo sheets. Sample both map directions, both sizes, fire and all six
// cape poses. Full cells have a one-pixel vertical offset in flight.
for(const id of [2,3,4,5,7,9,10,11,12,13,14,15,16,17,18]){
  const yBody=id>=12?13:14
  const compare=[
    [0,'walkers',1,id,16,17,17,false],
    [1,'walkers',3,id,16,17,17,true],
    [2,'native',0,id*2,32,8,13,true],
    [3,'native',0,id*2+1,32,8,yBody,true],
    [5,'fire',21,id,32,8,yBody,true],
    ...[0,1,2,3,4,5].map(f=>[9+f,'flight',f,id,48,1,id===4||id===10?5:4,true])
  ]
  for(const [row,name,col,line,size,x,y,flip] of compare){
    const src=PNG.sync.read(file('app/public/jumpprix/'+name+'.png'))
    let seen=0
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const expected=src.data.readUInt32BE(4*((size*line+j)*src.width+size*col+i))
      if(!(expected&255))continue
      const u=id*100+2*(x+(flip?size-1-i:i)),v=row*100+2*(y+j)
      const actual=sheet.data.readUInt32BE(4*(v*sheet.width+u))
      assert.equal((expected^actual)&0xf8f8f800,0,'Color/pose mismatch '+[id,name,row,i,j])
      seen++
    }
    assert.ok(seen>90)
  }
}
writeFileSync(dir+'cast.png',PNG.sync.write(sheet))
console.log('PASS',trials.length*total,'costume renders with identical WRAM and sound')
console.log(counts,pcm)
writeFileSync(dir+'comparison.json',JSON.stringify({report,counts,pcm},null,2))
assert.equal(game.ram()[0x13bf],39)
assert.equal(game.ram()[0x100],20)
assert.ok(report.every(f=>f.Recomp===0),'native release mismatch')
assert.ok(counts.yoshi&&counts.exit&&pcm>3000)
const guest=machine(mod,{snapshot:snap})
for(let t=0;t<380;t++){
  if(!t)assert.ok(guest.share(map))
  guest.step(t>=130&&t<190?128:t>=230&&t<290?16:0)
}
const other=guest.read(Buffer.alloc(179))
assert.deepEqual([position(other).x,position(other).y,other[20],other[21]],[152,104,0,4])
// A local, self-contained view of the measured frames. No cartridge data.
const png=(dir,name)=>'data:image/png;base64,'+file(dir+name+'.png').toString('base64')
const shots=report.map(r=>({...r,snes:png(base,'SNES-'+r.label),recomp:png(base,'Recomp-'+r.label),wasm:png(dir,'WASM-'+r.label)}))
writeFileSync(dir+'Vergleich.html',`<!doctype html><html lang="de"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jump Prix · Bildvergleich</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:clamp(16px,4vw,48px);background:#0d1528;color:#eef4ff;font:16px/1.5 system-ui;max-width:1220px}
header{color:#71efcf;font-weight:800;text-transform:uppercase;letter-spacing:.1em}h1{font-size:clamp(24px,4vw,42px);margin:8px 0}
p{color:#c3d1e8;margin:6px 0 20px}button,select{font:inherit;border:1px solid #53688c;border-radius:8px;padding:8px 14px;color:inherit;background:#18294a;cursor:pointer}
nav,.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:16px}button[aria-pressed=true]{color:#10213a;background:#67e7cb;border-color:transparent;font-weight:bold}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(345px,100%),1fr));gap:22px;margin-bottom:20px}
figure{margin:0}img{width:100%;image-rendering:pixelated;display:block}figcaption{padding:9px 0;font-weight:700}
output{color:#ffdc76;font-weight:700;font-variant-numeric:tabular-nums}small{color:#adc0de}
</style>
<header>LANcade · Jump Prix</header><h1>Der neue Renderer im Bildvergleich</h1>
<p>5 Stichproben aus demselben Lauf mit 6.901 Bildern. Wähle eine Szene und die Vergleichsversion.</p>
<nav id="list"></nav>
<div class="bar"><label for="ref">Referenz</label><select id="ref"><option value="recomp">Windows-Recompilation</option><option value="snes">SNES-Original.exe (Snes9x)</option></select></div>
<main><figure><figcaption id="caption"></figcaption><img id="left" alt="Referenzbild"></figure>
<figure><figcaption>Jump Prix · WebAssembly</figcaption><img id="right" alt="WebAssembly-Bild"></figure></main>
<output id="result"></output><p id="note"></p>
<small>256 × 224 Pixel · 15-Bit-SNES-Farben · Messung bei gleicher Bildnummer. Unterschiedliches Timing kann auch bei gleichen Sprites viele Pixel verändern. Die HTML-Datei bleibt lokal.</small>
<script>
const shots=${JSON.stringify(shots)}, el=id=>document.getElementById(id)
let index=1
function render(){
 const s=shots[index],ref=el('ref'),diff=ref.value==='snes'?s.SNES:s.Recomp
 el('left').src=s[ref.value];el('right').src=s.wasm
 el('caption').textContent=ref.selectedOptions[0].text
 el('result').textContent='Bild '+s.t.toLocaleString('de-DE')+' · '+diff.toLocaleString('de-DE')+' von 57.344 Pixeln weichen ab'
 el('note').textContent=ref.value==='recomp'?'Alle fünf Stichproben stimmen mit der Windows-Recompilation überein.':[
 'Schon in der Demo laufen die Zeitachsen auseinander.',
 'Beide Versionen haben Yoshi erreicht.',
 'In der Recompilation bleibt Mario auf Yoshi. In Snes9x geht er zu Fuß durch das Ziel.',
 'Beide Versionen öffnen den Weg zu Yoshi’s Island 3.',
 'Die Abweichung beim Reiten wirkt sich auch im nächsten Level aus.'][index]
 Array.from(el('list').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
}
shots.forEach((s,i)=>{const b=document.createElement('button');b.textContent=s.label;b.onclick=()=>{index=i;render()};el('list').append(b)})
el('ref').onchange=render;render()
</script></html>`)
