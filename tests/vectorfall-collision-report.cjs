// Run after the two fixture captures and vectorfall-audio.cjs --collisions.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const momentum=process.argv.includes('--momentum')
const dir=path.resolve(momentum?'out/vectorfall/momentum':'out/vectorfall/collisions')
const report=dir+'/Vergleich.html'
const sides=['before','after']
const json=(name)=>JSON.parse(fs.readFileSync(dir+'/'+name+'.json'))
const list=json('after/fixtures')
const ids=momentum?[0,3,4,8,22,27,31]:list.map((_,i)=>i)
const rows=ids.map(i=>list[i])
const material={steel:'Stahl',alloy:'Aluminium',carbon:'Carbon',glass:'Glas',concrete:'Beton',circuit:'Elektronik',hydraulic:'Hydraulik',plasma:'Plasma'}
const zones={wing:'Flügel',visor:'Cockpit',nose:'Bug',tail:'Heck',keel:'Kiel',engine:'Triebwerk'}
const outcome={near:'Knapp vorbei',fatal:'Totalschaden',shield:'Schildbruch',heavy:'Schwerer Treffer',graze:'Streiftreffer'}
const names=['Betonblock','Doppelblock','Gesperrte Spur','Container','Wartungsdrohne','Quertransport','Bodenbarriere','Lücke','Bodenlaser','Brücke','Querträger','Rohrleitung','Schranke','Presse','Drehbalken','Wechselgatter','Plattenbruch','Iris']
const notes={
 traffic:'Der entgegenkommende Gleiter überschlägt sich. Die abgerissenen Teile behalten die Lackierung des gegnerischen Modells.',
 convoy:'Der Anhänger bricht auseinander. Zugmaschine und Ladung bewegen sich getrennt weiter.',
 drone:'Die Lüfter lösen sich aus der Drohne. Kurze Lichtbögen und elektrische Impulse begleiten den Treffer.',
 cargo:'Die Hülle des Containers kippt zur Seite. Türen und Fracht lösen sich getrennt.',
 collapse:'Die Kamera folgt dem Gleiter in die abgesackte Spur. Die Explosion setzt beim Aufprall in der Tiefe ein.',
 rotor:'Der Balken bricht an der Achse. Beide Hälften drehen sich mit unterschiedlichem Schwung weiter.',
 wave:'Die Druckwelle zieht als breite Lichtfront über den Boden. Elektrische Entladungen laufen am Rumpf entlang.',
 girder:'Der Stahlträger bricht in Segmente. Der Gleiter nickt unter dem Schlag von oben.',
 block:'Der Betonblock zerbricht. Einzelne Stücke prallen auf dem Deck ab und rutschen aus.',
 slide:'Die seitliche Sperre zerlegt sich in Verkleidung und Rahmen.',
 jump:'Die Barriere trifft den Kiel. Die Nase schnellt hoch und der Gleiter federt zurück.',
 laser:'Die beiden Enden des Laserstrahls ziehen sich zu den Rändern zurück.',
 shutter:'Die obere Verkleidung bricht auf. Aus den Seiten dringt Dampf.',
 pipe:'Die Rohrleitung reißt auf. Ein kurzes Zischen folgt auf den harten Schlag.',
 gate:'Die Schranke klappt auseinander. Die Hydraulik löst sich aus der Aufhängung.',
 press:'Die Kolben trennen sich von der Presse. Dampf entweicht aus den offenen Leitungen.',
 switch:'Die beweglichen Flächen drehen sich beim Auseinanderbrechen weiter.',
 iris:'Die Blende teilt sich. Die Fragmente rotieren aus dem Fahrweg.',
 graze:'Der Treffer streift den Flügel. Der Gleiter rollt kurz zur Gegenseite und bleibt steuerbar.',
 near:'Ein kurzer Luftzug markiert die enge Passage. Der Gleiter bleibt unbeschädigt.',
 protected:'Der Startschutz verhindert bleibenden Schaden. Der Schild bleibt erhalten.',
 repair:'Der Bug verformt sich. Mit der erneuten Schildaktivierung kehrt die ursprüngliche Form zurück.'
}
function write(){
 const clips=rows.map(({title,gate,poses,mode,sector},id)=>{
   const p=poses[32],c=p.contact
   const name=gate.hazard?title:(mode?title:names[gate.k])
   const media=sides.map(d=>{
     const src=dir+'/'+d+'/'+id
     // Sound design did not change for the momentum pass.
     const enc=ext=>fs.readFileSync((momentum&&ext==='wav'?
       path.resolve('out/vectorfall/collisions/after',String(ids[id])):src)+'.'+ext).toString('base64')
     return ['data:video/webm;base64,'+enc('webm'),'data:audio/wav;base64,'+enc('wav')]
   })
   const note=c?notes[mode||c.type]:'Die Schlucht behält ihre eigene Absturzsequenz. Diese Kontrollaufnahme zeigt den Übergang von der Kante bis zur Explosion.'
   assert.ok(note,name)
   return {name,sector:['Metroplex','Foundry','Meltdown'][sector],at:c?30:21,
     material:c&&c.level!=='near'?material[c.material]+(c.high?' + Glas':''):'',
     zone:c&&c.level!=='near'&&mode!=='protected'?zones[c.zone]+(c.zone==='wing'?(c.side>0?' rechts':' links'):''):'',
     outcome:mode==='protected'?'Startschutz':c?outcome[c.level]:'Absturz',note,media}
 })
 const stats=['desktop','mobile'].map((key,i)=>[i?'Mobil · 800 × 450':'Windows · 1280 × 720',...sides.map(d=>json(d+'/'+key))])
 let html=fs.readFileSync(__dirname+'/vectorfall-collision-report.html','utf8')
 if(momentum)html=html.replaceAll('Kollisionslabor','Auslauf nach Totalschaden').replace('37 Szenen','7 Szenen')
   .replace('Der Ton enthält Triebwerk und Treffer ohne Musik und HUD-Signale.', 'Das Tempo beim Aufprall beträgt 560 km/h. Achte auf die Bodenmarkierungen, die abgerissenen Flügel und die Triebwerke. Der Ton ist auf beiden Seiten gleich.')
 fs.writeFileSync(report,html.replace('/*STATS*/',()=>JSON.stringify(stats)).replace('/*CLIPS*/',()=>JSON.stringify(clips)))
 console.log(report,Math.round(fs.statSync(report).size/1048576)+' MiB')
}
async function verify(){
 const {chromium}=require('playwright')
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
   const p=await browser.newPage({viewport:{width:1440,height:940}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message.slice(0,200)))
   await p.goto(pathToFileURL(report).href)
   await p.waitForFunction(()=>loaded&&playing&&base.currentTime>.13)
   await p.click('[data-source="2"]')
   await p.waitForFunction(()=>!audio.paused&&audio.currentTime>.12)
   await p.click('#hit')
   await p.click('#step')
   await p.waitForFunction(()=>!playing&&base.currentTime>.52)
   const result=await p.evaluate(async()=>{
     const snapshots=[]
     const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
     canvas.width=80;canvas.height=45
     function digest(v){
       ctx.drawImage(v,0,0,80,45)
       const pixels=ctx.getImageData(0,0,80,45).data
       return pixels.reduce((acc,x)=>(acc*31+x)>>>0,0)
     }
     async function ready(){
       for(let i=0;i<200;i++){
         if(items.every(v=>v.readyState>=2&&!v.seeking&&Math.abs(v.duration-1.6)<.04))return
         await new Promise(resolve=>setTimeout(resolve,10))
       }
       throw Error('Decoder '+index)
     }
     for(let i=0;i<clips.length;i++){
       await show(i,false)
       seek(.17);await ready()
       const past=videos.map(digest)
       source=1;sound();seek(.77);await ready()
       const now=videos.map(digest)
       if(now.some((v,j)=>v===past[j]))throw Error('Standbild '+i)
       source=2;sound();await ready()
       snapshots.push(now[0]!==now[1])
     }
     await show(0,false)
     seek(.74);await ready()
     return snapshots
   })
   console.log('Checked',result.length,'pairs with stereo, changed at 770ms',result.filter(Boolean).length)
   assert.ok(result.filter(Boolean).length>=(momentum?7:32))
   await p.screenshot({path:dir+'/Vorschau.jpg',quality:92})
   await p.setViewportSize({width:390,height:850})
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
   await p.click('#all')
   await p.waitForFunction(()=>index===1&&loaded&&playing)
   assert.deepEqual(errors,[])
   console.log('Report passed')
 }finally{await browser.close()}
}
write()
if(process.argv.includes('--verify'))verify().catch(e=>{console.error(e);process.exitCode=1})
