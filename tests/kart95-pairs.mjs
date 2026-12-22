// Run build/kart95-snes.py --signal, --clock, --finish, --duel, --photo (with and without --stripe), --gp-pair, --gp-cross, --gp-pictures, --star, --lightning, --crush, --boo, --feather, --traps, --projectiles, --camera, --ice, --panels, --contacts, --empty, --shell (Classic) and --pictures for both packs first.
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {png} from '../build/kart95-import.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,clockText,displayTime,tracks,drivers,driverClass,FIRE,BACK,GAS,BRAKE,LEFT,RIGHT,DRIFT,classicItems,items} from '../app/public/kart95/track.js'
import {makeRace,step,cupLineup} from '../app/games/kart95/race.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const folder='out/kart95-snes/pairs/'
const input={A:FIRE,Q:BACK,U:0,D:0,B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const html=['<!doctype html><html lang="de"><meta charset="utf-8"><title>Super Kart ’95 · Bildvergleich</title>',
  '<style>body{margin:2em auto;max-width:1180px;padding:0 20px;background:#0b1120;color:#e8f4ff;font:16px/1.5 system-ui}a{color:#7edaff;margin-right:2em}h2{margin-top:3em}img{width:100%;image-rendering:pixelated}figure{margin:1em 0 2em}</style>',
  '<h1>Super Kart ’95 · Bildvergleich</h1><p>Links ist das obere SNES-Fahrfenster zu sehen. Rechts steht die neue Standardansicht ohne Browser-HUD. Beide Bilder zeigen denselben Eingabeschritt im Zeitfahren, im Zweierduell oder beim Grand Prix. Bei den Itemfeldern steht das aktuelle Roulette-Symbol über der Fahransicht.</p><nav>']
const sections=[],summary=[]
function reference(file){
  const raw=readFileSync(folder+file+'.raw')
  assert.equal(raw.readUInt32LE(0),256)
  assert.equal(raw.readUInt32LE(4),224)
  // Keep the entire upper viewport, excluding the map on the lower half.
  return png(256,112,(x,y)=>{
    const v=raw.readUInt16LE(8+(y*256+x)*2)
    return ((v>>11)<<19)|((v>>5&63)<<10)|((v&31)<<3)
  })
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const id of ['classic','horizons']){
    const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+id+'.kart95'
    const {pack,images}=parsePack(readFileSync(file,'utf8'))
    setExpansions([pack])
    const page=await browser.newPage({viewport:{width:1180,height:348}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err))
    await page.route('**/*',route=>{
      const path=new URL(route.request().url()).pathname
      const asset=images.get(path)
      if(asset)return route.fulfill({contentType:asset.type,body:asset.data})
      if(/^\/(view|track|rules|icons|physics|rescue|guide|camera)\.js$/.test(path))
        return route.fulfill({contentType:'text/javascript',body:readFileSync('app/public/kart95'+path)})
      if(path!=='/')return route.abort()
      return route.fulfill({contentType:'text/html',body:`<!DOCTYPE html><meta charset="utf-8"><style>
        body{margin:0;background:#111b30;color:white;padding:16px;font:16px system-ui}
        header,main{display:grid;grid-template-columns:576px 552px;gap:20px;align-items:center}
        header{height:34px;color:#90d9ff}main{height:270px}canvas,img{image-rendering:pixelated}
        img{width:100%}canvas{width:480px;height:270px;justify-self:center}
        </style><header><b id="label"></b><b>Super Kart ’95 · 16∶9</b></header>
        <main><img><canvas></canvas></main>`})
    })
    await page.goto('http://kart95.test/')
    const cases=JSON.parse(readFileSync(folder+id+'.json'))
    const signal=JSON.parse(readFileSync(folder+'../signal-'+id+'.json'))
    const idle=signal.runs.find(r=>r.mode==='trial'&&r.throttle==='idle')
    cases.push({type:'signal',index:0,label:'Startampel',inputs:[[idle.frames.length,'']],
      shots:signal.ticks.map(frame=>({frame,ref:idle.frames.find(row=>row[0]===frame).slice(8,10)}))})
    const crush=JSON.parse(readFileSync(folder+'../crush-'+id+'.json'))
    const held=crush.cases.find(a=>a.name==='held')
    cases.push({type:'crush',index:0,profiles:[0,0],initial:crush.initial,phase:crush.initial[2],
      label:'Blitz · Überfahren und Aufrichten',
      inputs:crush.keys.concat(held.keys).map(k=>[1,k.join('/')]),
      shots:held.ticks.map(age=>({age,frame:crush.keys.length+held.end+age,ref:held.frames[held.end+age][0]}))})
    const bolt=JSON.parse(readFileSync(folder+'../lightning-'+id+'.json'))
    const still=bolt.cases.find(a=>a.name==='still')
    cases.push({type:'lightning',index:0,profiles:[0,0],initial:bolt.initial,phase:bolt.initial[2],
      label:'Blitz · Schrumpfen und Erholung',
      inputs:bolt.keys.concat(still.keys).map(k=>[1,k.join('/')]),
      shots:[0,2,8,16,32,63,64,69,70,1024,1060,1087,1088,1090,1100,1115,1118].map(age=>({age,frame:bolt.keys.length+age,ref:still.frames[age][0]}))})
    const matches=JSON.parse(readFileSync(folder+'../duel-'+id+'.json')).runs
    for(const {name,profiles,keys,initial,frames,end,ticks} of matches.filter(r=>r.ticks.length)){
      cases.push({type:'duel-'+name,index:0,profiles,initial,phase:initial[2],
        label:'Zweierduell · '+(frames[end][0][13]===1?'Sieg':'Niederlage'),
        inputs:[...keys.map(k=>[1,k.join('/')]),[336,'BRr/BLr']],
        shots:ticks.map(age=>({age,frame:end+age,ref:frames[end+age][0]}))})
    }
    for(const series of ['photo','stripe']){
      const contact=series==='stripe'
      const names=contact?['one-contact0','both-contact-1']:['v0','y1']
      const ages=contact?[0,1,6,36]:[12,32,96,336]
      const photos=JSON.parse(readFileSync(folder+'../'+series+'-'+id+'.json')).groups
      for(const [port,{cases:finishes,profiles,keys,initial}] of photos.entries()){
        for(const {name,input,frames} of finishes.filter(c=>names.includes(c.name))){
          const end=keys.length+input.length-1
          const first=frames[input.length-1][0][13]===1
          cases.push({type:series+'-'+port+'-'+name,index:0,profiles,initial,phase:initial[2],
            label:contact?'Kartkontakt · '+(name==='one-contact0'?'im Zielschritt':'einen Schritt vor dem Ziel'):'Fotofinish · '+(first?'gleiche Position und gleiches Tempo':'Platz 1 für P2, SNES feiert P1'),
            inputs:[...keys.concat(input).map(k=>[1,k.join('/')]),[336,'BLr/BRr']],
            shots:ages.map(age=>({age,frame:end+age,ref:frames[input.length-1+age][0]}))})
        }
      }
    }
    const ending=JSON.parse(readFileSync(folder+'../finish-'+id+'.json')).runs[0]
    cases.push({type:'finish',index:0,label:'Zeitfahren · Zielflagge und Ergebnis',
      inputs:[...ending.keys.map(key=>[1,key]),[336,'']],
      shots:ending.ticks.map(age=>({age,frame:ending.keys.length-1+age,ref:ending.frames[age][3]}))})
    const clock=JSON.parse(readFileSync(folder+'../clock-'+id+'.json')).runs.find(row=>row.name==='five'&&!row.driver)
    cases.push({type:'clock',index:0,label:'Zeitfahren · Runden und Ziel',
      inputs:clock.keys.map(key=>[1,key]),shots:clock.ticks.map(frame=>({frame,ref:clock.frames[frame].slice(3,5)}))})
    const gp=JSON.parse(readFileSync(folder+'../gp-pictures-'+id+'.json'))
    assert.equal(gp.runs.length,2)
    for(const {ticks,...start} of gp.runs){
      const turn=start.name==='2-right'
      const main=JSON.parse(readFileSync(folder+'../gp-'+(turn?'cross':'pair')+'-'+id+'.json'))
      const {views,...recorded}=main.runs.find(a=>a.name===start.name&&a.driver===start.driver&&a.cc===start.cc)
      assert.deepEqual(start,recorded)
      const seats=[start.driver,Number(start.name[0])]
      cases.push({type:turn?'gp-turn':'gp',index:0,seats,cc:start.cc,label:turn?'Grand Prix · Folgekontakt':'Grand Prix · Doppelstart',
        inputs:start.pads.map(k=>[1,k.join('/')]),shots:ticks.map(frame=>({frame,ref:start.frames[frame-gp.first][0],cpu:start.rivals[frame]}))})
    }
    const camera=JSON.parse(readFileSync(folder+'../camera-'+id+'.json'))
    for(const {index,inputs,clock,ticks,frames} of camera.runs)if(ticks.length){
      cases.push({type:'camera',index,inputs,start_clock:clock,shots:ticks.map(frame=>({frame,ref:frames[frame-1].slice(9,13)}))})
    }
    const ice=JSON.parse(readFileSync(folder+'../ice-'+id+'.json'))
    for(const {index,inputs,clock,ticks,frames} of ice.runs)if(ticks.length){
      cases.push({type:'ice',index,inputs,start_clock:clock,shots:ticks.map(frame=>({frame,ref:frames[frame-1]}))})
    }
    const star=JSON.parse(readFileSync(folder+'../star-'+id+'.json'))
    for(const {name,button,pads,ticks,frames} of star.runs)if(ticks.length){
      cases.push({type:'star-'+name,index:star.index,label:'Stern · '+name,initial:star.initial,
        phase:star.initial[2],inputs:pads.map(k=>[1,k+'/']),
        shots:ticks.map(age=>({age,frame:button+age-1,ref:frames[button+age-2][0]}))})
    }
    const boo=JSON.parse(readFileSync(folder+'../boo-'+id+'.json'))
    for(const {owner,button,keys,initial,ticks,frames} of boo.runs)if(ticks.length){
      cases.push({type:'boo-'+owner,index:boo.index,start_clock:boo.clock,label:'Buu Huu · P'+(owner+1),initial,phase:boo.phase,
        inputs:keys.map(pair=>[1,pair.join('/')]),
        shots:ticks.map(age=>({age,frame:button+age,ref:frames[button+age-1][2]}))})
    }
    const feather=JSON.parse(readFileSync(folder+'../feather-'+id+'.json'))
    for(const {name,button,keys,initial,ticks,frames} of feather.runs)if(ticks.length){
      cases.push({type:name,index:feather.index,start_clock:feather.clock,label:'Feder',initial,phase:feather.phase,
        inputs:keys.map(k=>[1,k+'/']),
        shots:ticks.map(age=>({age,frame:button+age-1,ref:frames[button+age-2]}))})
    }
    const traps=JSON.parse(readFileSync(folder+'../traps-'+id+'.json'))
    for(const {name,button,keys,initial,wait,ticks,frames} of traps.runs)if(ticks.length){
      const label=name.startsWith('banana')?'Bananentreffer':'Abgelegter Grünpanzer'
      cases.push({type:name,index:1,label,initial,start_clock:traps.clock,phase:traps.phase,
        inputs:keys.map(([a,b],i)=>[1,a+'/'+(i+1===button?b.replace('A','Q'):b)]),
        shots:ticks.map(age=>({age,frame:button+wait+age,ref:frames[button+wait+age-1][0]}))})
    }
    const projectiles=JSON.parse(readFileSync(folder+'../projectiles-'+id+'.json'))
    for(const {name,button,keys,initial,back,ticks,frames} of projectiles.runs)if(ticks.length){
      const label=name.startsWith('green')?'Grüner Panzer':name.startsWith('red')?'Roter Panzer':back?'Banane ablegen':'Banane werfen'
      cases.push({type:name,index:1,label,initial,start_clock:projectiles.clock,inputs:keys.map((k,i)=>[1,(back&&i+1>=button?k.replace('A','Q'):k)+'/']),
        shots:ticks.map(age=>({age,frame:button+age-1,ref:frames[button+age-2]}))})
    }
    const panels=JSON.parse(readFileSync(folder+'../panels-'+id+'.json'))
    const both=panels.runs.find(a=>a.name==='both')
    cases.push({index:1,inputs:[[170,'B'],[10,'Y']],initial:both.initial,
      shots:panels.ticks.map(frame=>({frame,ref:both.frames[frame-1][4]}))})
    for(const type of ['contact','empty']){
      const file=type==='contact'?'contacts':'empty'
      const contacts=JSON.parse(readFileSync(folder+'../'+file+'-'+id+'.json'))
      const duel=contacts.runs.find(a=>a.ticks.length)
      cases.push({type,index:0,start_clock:duel.grid_clock,phase:duel.phase,profiles:duel.profiles,inputs:duel.keys.map(pair=>[1,pair.join('/')]),
        initial:[duel.seed,duel.slot],shots:duel.ticks.map(frame=>({frame,ref:duel.frames[frame-1][0]}))})
    }
    if(id==='classic'){
      const shells=JSON.parse(readFileSync(folder+'../shell-classic.json'))
      const {delay,frames,ticks}=shells.runs.find(a=>a.ticks.length)
      cases.push({type:'shell',start_clock:shells.clock,index:3,profiles:[0,0],inputs:[[delay,'/'],[frames.length-delay,'B/']],
        phase:shells.phase,initial:[0,shells.slot],shots:ticks.map(frame=>({frame,ref:frames[frame-1]}))})
    }
    for(const {index,inputs,shots,start_clock,initial,profiles,phase,type,label,seats,cc=1} of cases){
      const cup=!!seats
      const timed=type==='crush'||type==='lightning'||type==='clock'||type==='finish'||type?.startsWith('duel-')||type?.startsWith('photo-')||type?.startsWith('stripe-')
      const mode=cup?'cup':tracks[index].arena?'arena':initial?'race':'trial',enabled=initial||cup?classicItems:0
      const roster=cup?seats.concat([0,1,2,3,4,5,6,7].filter(i=>!seats.includes(i))).map((driver,id)=>({id,driver,name:drivers[driver],profile:driverClass[driver],online:true,bot:id>=2?1:null})):
        (initial?[0,1]:[0]).map(id=>({id,name:profiles?'P'+(id+1):id?'Luigi':'Mario',driver:id*4+(profiles?.[id]||0),online:true,profile:profiles?.[id]||0}))
      const r=makeRace(cupLineup(roster,mode),
        {mode,cc,laps:5,track:index,enabled,driftTurbo:false})
      if(initial){
        r.itemRandom.seed=initial[0]
        r.panelPhase=initial[1]
        r.coinPhase=phase??0
        if(mode==='arena')r.starPhase=initial[3]
      }
      if(cup)while(r.tick<gp.first-1)step(r,new Map())
      else if(timed)while(r.tick< -1)step(r,new Map())
      else if(type!=='signal'){
        r.tick=0
        if(mode==='race'&&start_clock!=null)waitOnGrid(r,start_clock)
        else r.players[0].guideClock=start_clock
      }
      const title=pack.name+(label?' · '+label+' · ':type==='camera'?' · Kamera und Drift · ':type==='ice'?' · Blockbruch · ':type==='shell'?' · Schwarze Kugel · ':type==='empty'?' · Letzte Münze · ':profiles?' · Kartkontakt · ':' · ')+tracks[index].name+' · Frames '+shots[0].frame+'–'+shots.at(-1).frame
      const key=id+'-'+(type??index)
      const anchor=key+'-'+shots[0].frame
      html.push('<a href="#'+anchor+'">'+title+'</a>')
      sections.push('<h2 id="'+anchor+'">'+title+'</h2>')
      await page.evaluate(async({pack,index,mode,enabled})=>{
        const {course,setExpansions}=await import('./track.js')
        const {view,artImage}=await import('./view.js')
        setExpansions([pack])
        const road=course(index,false,mode)
        const draw=view(document.querySelector('canvas'),road,enabled)
        const a=road.art
        await Promise.all([a.ground,a.background,a.crushArt,a.turns,a.starArt,a.drivers,a.sprites,a.lakitu,a.lightArt,a.blockArt,a.matchArt,a.projectileArt,a.fishArt,a.lavaArt,a.warningArt,a.finishArt,a.victoryArt,a.wheelArt,a.timeFont,a.duelFont,a.panelArt,a.stolenArt,a.coinArt].filter(Boolean).map(u=>artImage(u).decode()))
        window.show=async(state,src)=>{
          for(const [i,cell] of state.broken.entries())road.breakBlock(cell,state.blockStages[i])
          const ref=document.querySelector('img')
          ref.src=src
          await ref.decode()
          document.querySelector('#label').textContent='SNES · '+road.name+' · Frame '+state.tick
          if(state.clock)document.querySelector('header b:last-child').textContent='Super Kart ’95 · '+state.clock
          else if(mode==='race')document.querySelector('header b:last-child').textContent='Super Kart ’95 · '+state.item
          draw(state,state.players[0],.5,state.tick*1000/60)
        }
      },{pack,index,mode,enabled})
      for(const [count,buttons] of inputs){
        const ports=buttons.split('/').map(s=>[...s].reduce((v,k)=>v|input[k],0))
        for(let i=0;i<count;i++){
          step(r,new Map(r.players.filter(p=>!p.bot).map(p=>[p.id,{keys:ports[p.id]??ports[0]}])))
          const shot=shots.find(s=>s.frame===r.tick)
          if(!shot)continue
          const stem=key+'-'+(shot.age??r.tick)
          const p=r.players[0]
          const delta=Math.hypot(p.x/.4+512-(shot.ref[0]>=32768?shot.ref[0]-65536:shot.ref[0]),
            p.y/.4+512-(shot.ref[1]>=32768?shot.ref[1]-65536:shot.ref[1]))
          // Earlier time trials wait on the line before the first input.
          // Their frame 1 is not launch +1. Match the absolute OBJ clock.
          const signalTick=cup||type==='signal'||timed?r.tick:start_clock==null?104:start_clock-337+r.tick
          await page.evaluate(args=>window.show(...args),[{tick:r.tick,signalTick,clock:timed?clockText(displayTime(r.tick,p.duelTime??p.finish)):null,players:r.players,objects:r.objects,swimmers:r.swimmers,
            item:label?label+' · '+p.coins+' Münzen':type==='shell'?'Schwarze Kugel · '+p.coins+' Münzen':type==='empty'?'Münzen · '+r.players.map(p=>p.coins).join(' / '):profiles?'Kartkontakt · schwer / leicht':items[p.hudItem]||'Kein Item',available:r.pickups.map(o=>o.wait?0:1).join(''),broken:r.road.broken,blockStages:r.road.blockStages},'data:image/png;base64,'+reference(stem).toString('base64')])
          await page.screenshot({path:folder+stem+'.png'})
          const cpu=cup?' · Größte KI-Abweichung '+Math.max(...shot.cpu.map(([x,y],i)=>{
            const kart=r.players[i+2]
            return Math.hypot(kart.x/.4+512-x,kart.y/.4+512-y)
          })).toFixed(4)+' Kartenpixel':''
          const split=type==='clock'&&p.last===r.tick*166/10?' · Runde '+p.lap+' in '+clockText(p.splits.at(-1))+' · Gesamt '+clockText(p.last):''
          sections.push('<figure><img loading="lazy" src="'+stem+'.png" alt="'+title+' · Frame '+r.tick+'"><figcaption>Frame '+r.tick+' · Positionsabweichung '+delta.toFixed(4)+' Kartenpixel'+cpu+split+'</figcaption></figure>')
          summary.push({stem,delta})
        }
      }
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
assert.equal(summary.length,563)
assert.ok(summary.every(row=>row.delta<1e-8),JSON.stringify(summary.filter(row=>row.delta>=1e-8)))
writeFileSync(folder+'index.html',[...html,'</nav>',...sections,'</html>'].join('\n'))
console.log(summary.length,'pairs, maximum planar deviation',Math.max(...summary.map(row=>row.delta)))
