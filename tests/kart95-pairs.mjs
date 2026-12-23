// Run build/kart95-snes.py --signal, --clock, --finish, --duel, --photo (with and without --stripe), --gp-pair, --gp-cross, --gp-pictures, --gp-coast, --star, --lightning, --crush, --boo, --feather, --traps, --projectiles, --camera, --ice, --panels, --contacts, --empty, --shell (Classic) and --pictures for both packs first.
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {png} from '../build/kart95-import.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,clockText,displayTime,tracks,drivers,driverClass,FIRE,BACK,GAS,BRAKE,LEFT,RIGHT,DRIFT,classicItems,items} from '../app/public/kart95/track.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {makeRace,step,cupLineup} from '../app/games/kart95/race.mjs'
import {rescueSprites} from '../app/public/kart95/rescue.js'

const {chromium}=createRequire(import.meta.url)('playwright')
const folder='out/kart95-snes/pairs/'
const input={A:FIRE,Q:BACK,U:0,D:0,B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const html=['<!doctype html><html lang="de"><meta charset="utf-8"><title>Super Kart ’95 · Bildvergleich</title>',
  '<style>body{margin:2em auto;max-width:1180px;padding:0 20px;background:#0b1120;color:#e8f4ff;font:16px/1.5 system-ui}a{color:#7edaff;margin-right:2em}h2{margin-top:3em}img{width:100%;image-rendering:pixelated}figure{margin:1em 0 2em}</style>',
  '<h1>Super Kart ’95 · Bildvergleich</h1><p>Links ist das obere SNES-Fahrfenster zu sehen. Rechts steht die neue Standardansicht ohne Browser-HUD. Beide Bilder zeigen denselben Eingabeschritt im Zeitfahren, im Zweierduell oder beim Grand Prix. Bei den Itemfeldern steht das aktuelle Roulette-Symbol über der Fahransicht.</p><nav>']
const sections=[],summary=[],hudChecks=[]
const boltHud=process.argv.includes('--bolt-hud')
const rankHud=process.argv.includes('--rank-hud')
const contactHud=rankHud||process.argv.includes('--contact-hud')
const hudTag=rankHud?'rank-hud':'contact-hud'
const matchHud=boltHud||contactHud||process.argv.includes('--match-hud')
const rescueOnly=process.argv.includes('--rescue')
const hoistOnly=process.argv.includes('--gp-hoist')
const lineChecks=[]
function longestLine(rows){
  let best=0,end=-1,run=0,last=-2
  for(const y of rows){
    run=y===last+1?run+1:1
    last=y
    if(run>best){best=run;end=y}
  }
  return {best,end}
}
const hudOnly=matchHud||process.argv.includes('--hud-only')
function reference(file,port=0){
  const raw=readFileSync(folder+file+'.raw')
  assert.equal(raw.readUInt32LE(0),256)
  assert.equal(raw.readUInt32LE(4),224)
  // Keep the entire upper viewport, excluding the map on the lower half.
  return png(256,112,(x,y)=>{
    const v=raw.readUInt16LE(8+((y+port*112)*256+x)*2)
    return ((v>>11)<<19)|((v>>5&63)<<10)|((v&31)<<3)
  })
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const id of ['classic','horizons']){
    if(hoistOnly&&id!=='classic')continue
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
      if(/^\/(view|track|rules|icons|physics|rescue|guide|camera|hud)\.js$/.test(path))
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
    let gp,cases
    if(hoistOnly){
      gp=JSON.parse(readFileSync(folder+'../gp-load-BR1-finish.json'))
      assert.equal(gp.ticks.length,14)
      const drivers=gp.drivers.map(n=>[0,3,2,5,1,7,4,6].indexOf(n))
      cases=[{type:'gp-hoist',index:3,label:'Plattfahren über Lava',seats:drivers.slice(0,1),
        cc:0,seed:gp.seed,inputs:gp.pads.map(k=>[1,k]),
        shots:gp.ticks.map(frame=>({frame,ref:gp.frames[frame].slice(17,19),
          cpu:gp.frames[frame][22].map(([x,y])=>[x/256,y/256])}))}]
    }else if(rescueOnly){
      const capture=JSON.parse(readFileSync(folder+'../release-pictures-'+id+'.json'))
      assert.equal(capture.crc,'0x'+pack.version)
      cases=capture.runs.map(({index,keys,ticks,frames,driver})=>{
        assert.equal(driver,0)
        assert.equal(ticks.length,16)
        return {index,type:'rescue-'+index,label:'Lakitu',inputs:keys.map(k=>[1,k]),
          shots:ticks.map(frame=>{
            assert.equal(frames[frame][0],337+frame)
            return {frame,ref:frames[frame].slice(3,5)}
          })}
      })
    }else{
    cases=JSON.parse(readFileSync(folder+id+'.json'))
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
      shots:(boltHud?Array.from({length:72},(_,i)=>i):[0,2,8,16,32,63,64,69,70,1024,1060,1087,1088,1090,1100,1115,1118]).map(age=>({age,frame:bolt.keys.length+age,ref:still.frames[age][0]}))})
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
    const coast=JSON.parse(readFileSync(folder+'../gp-coast-'+id+'.json'))
    assert.equal(coast.runs.filter(q=>q.shots.length).length,3)
    for(const run of coast.runs.filter(q=>q.shots.length)){
      const {driver,cc,initial,frames,pads,shots}=run
      cases.push({type:'gp-coast-'+driver,index:0,seats:[driver],cc,seed:initial[5],start_clock:coast.first,
        label:'Grand Prix · Ausrollen · Platz '+frames.at(-1)[10],
        inputs:[[-coast.first,'B'],...pads.map(k=>[1,k])],
        shots:shots.map(frame=>({frame,ref:frames[frame].slice(17,19),
          cpu:frames[frame][22].map(([x,y])=>[x/256,y/256])}))})
    }
    gp=JSON.parse(readFileSync(folder+'../gp-pictures-'+id+'.json'))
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
    cases.push({index:1,inputs:[[170,'B'],[10,'Y']],initial:both.initial,start_clock:projectiles.clock,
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
    }
    if(contactHud){
      cases.length=0
      const {runs}=JSON.parse(readFileSync(folder+'../'+hudTag+'-'+id+'.json'))
      for(const {grid_clock,phase,profiles,keys,seed,slot,ticks,frames,name} of runs){
        const pair=4*profiles[0]+profiles[1]
        cases.push({type:hudTag+'-'+name+'-'+pair,index:0,start_clock:grid_clock,phase,profiles,
          inputs:keys.map(pair=>[1,pair.join('/')]),initial:[seed,slot],
          shots:ticks.map(frame=>({frame,ref:frames[frame-1][0],both:frames[frame-1]}))})
      }
    }
    for(const {index,inputs,shots,start_clock,initial,profiles,phase,type,label,seats,seed,cc=1} of cases){
      if(boltHud&&type!=='lightning')continue
      const cup=!!seats
      const compareHud=rescueOnly||(matchHud?!!initial&&!cup&&!tracks[index].arena:cup||type==='clock'||type==='signal'||type==='panels')
      if(hudOnly&&!compareHud)continue
      const timed=seed!=null||type==='crush'||type==='lightning'||type==='clock'||type==='finish'||type?.startsWith('duel-')||type?.startsWith('photo-')||type?.startsWith('stripe-')
      const mode=cup?'cup':tracks[index].arena?'arena':initial?'race':'trial',enabled=initial||cup?classicItems:0
      const roster=cup?seats.concat([0,1,2,3,4,5,6,7].filter(i=>!seats.includes(i))).map((driver,id)=>({id,driver,name:drivers[driver],profile:driverClass[driver],online:true,bot:id>=seats.length?1:null})):
        (initial?[0,1]:[0]).map(id=>({id,name:profiles?'P'+(id+1):id?'Luigi':'Mario',driver:id*4+(profiles?.[id]||0),online:true,profile:profiles?.[id]||0}))
      const field=hoistOnly?gp.drivers.map((rom,id)=>{
        const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
        return {id,driver,name:drivers[driver],profile:driverClass[driver],online:true,
          bot:id?1:null,gridRank:gp.grid[id],cpuPriority:gp.priority[id]/2}
      }):cupLineup(roster,mode)
      const r=makeRace(field,
        {mode,cc,laps:5,track:index,enabled,driftTurbo:false})
      if(initial){
        r.itemRandom.seed=initial[0]
        r.panelPhase=initial[1]
        r.coinPhase=phase??0
        if(mode==='arena')r.starPhase=initial[3]
      }
      if(seed!=null)r.itemRandom.seed=seed
      if(hoistOnly)while(r.tick< -1){
        const buttons=gp.countdown[122+r.tick]??''
        step(r,new Map([[0,{keys:[...buttons].reduce((v,k)=>v|input[k],0)}]]))
      }
      else if(cup)while(r.tick<(start_clock??gp.first)-1)step(r,new Map())
      else if(timed||rescueOnly)while(r.tick< -1)step(r,new Map())
      else if(type!=='signal'){
        r.tick=0
        if(mode==='race'&&start_clock!=null)waitOnGrid(r,start_clock)
        else r.players[0].guideClock=start_clock
        alignTrialStart(r,start_clock)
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
        await Promise.all([a.ground,a.background,a.hudArt,a.crushArt,a.turns,a.starArt,a.drivers,a.sprites,a.lakitu,a.lightArt,a.blockArt,a.matchArt,a.projectileArt,a.fishArt,a.lavaArt,a.warningArt,a.finishArt,a.victoryArt,a.wheelArt,a.timeFont,a.duelFont,a.panelArt,a.stolenArt,a.coinArt].filter(Boolean).map(u=>artImage(u).decode()))
        window.withHud=async(state)=>{
          const {raceHud}=await import('./hud.js')
          const focus=state.players[state.port??0],hud=document.createElement('canvas')
          const display=document.querySelector('canvas'),c=display.getContext('2d')
          const layers={...state,settings:{enabled,mode}}
          const img=document.querySelector('img')
          const compare=document.createElement('canvas')
          compare.width=hud.width=256;compare.height=hud.height=112
          const a=compare.getContext('2d')
          a.drawImage(img,0,0)
          const rank=document.createElement('canvas')
          if(!raceHud(hud,road,layers,focus,focus.hudItem,false,rank))throw Error('Missing race HUD')
          const base=hud.getContext('2d')
          const alpha=base.getImageData(0,0,256,112).data
          base.globalCompositeOperation='lighter'
          base.drawImage(rank,0,0)
          base.globalCompositeOperation='source-over'
          const rgba=base.getImageData(0,0,256,112).data
          const raw=a.getImageData(0,0,256,112).data
          const stats={coinsValue:focus.hudCoins,shown:focus.hudItem,rank:focus.rank,age:focus.duelAge,stamp:state.signalTick,
            hudRank:focus.hudRank,large:focus.rankLarge,hold:focus.rankHold,diffs:{}}
          for(const [name,x0,y0,x1,y1] of [['time',176,7,240,23],['slot',144,4,176,23],['coins',190,92,222,100],['standing',8,39,30,106]]){
            let seen=0,errors=0
            for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
              const i=4*(y*256+x)
              if(alpha[i+3]!==255)continue
              seen++
              if([0,1,2].some(k=>Math.abs(raw[i+k]-rgba[i+k])>8)){
                errors++
                const key=name+' '+raw.slice(i,i+3).join(',')+' vs '+rgba.slice(i,i+3).join(',')
                stats.diffs[key]=(stats.diffs[key]||0)+1
              }
            }
            stats[name]=[seen,errors]
          }
          hud.width=240;hud.height=135
          raceHud(hud,road,layers,focus,focus.hudItem,false,rank)
          c.imageSmoothingEnabled=false
          c.drawImage(hud,0,0,display.width,display.height)
          c.globalCompositeOperation='lighter'
          c.drawImage(rank,0,0,display.width,display.height)
          c.globalCompositeOperation='source-over'
          return stats
        }
        window.show=async(state,src)=>{
          for(const [i,cell] of state.broken.entries())road.breakBlock(cell,state.blockStages[i])
          const ref=document.querySelector('img')
          ref.src=src
          await ref.decode()
          document.querySelector('#label').textContent='SNES · '+road.name+' · Frame '+state.tick
          if(state.clock)document.querySelector('header b:last-child').textContent='Super Kart ’95 · '+state.clock
          else document.querySelector('header b:last-child').textContent='Super Kart ’95 · '+(mode==='race'?state.item:'16∶9')
          draw(state,state.players[0],.5,state.tick*1000/60)
        }
      },{pack,index,mode,enabled})
      for(const [count,buttons] of inputs){
        const ports=buttons.split('/').map(s=>[...s].reduce((v,k)=>v|input[k],0))
        for(let i=0;i<count;i++){
          step(r,new Map(r.players.filter(p=>!p.bot).map(p=>[p.id,{keys:ports[p.id]??ports[0]}])))
          if(hoistOnly&&gp.line_pixels[r.tick]){
            const {best,end}=longestLine(gp.line_pixels[r.tick])
            const {top}=rescueSprites(r.players[0],1)
            // Exclude the clipped top border and isolated white track pixels.
            if(best>=8)assert.equal(top+31,end,'fishing line row '+r.tick)
            lineChecks.push({tick:r.tick,top,best,end})
          }
          const shot=shots.find(s=>s.frame===r.tick)
          if(!shot)continue
          if(contactHud)for(const [i,p] of r.players.entries()){
            assert.equal(p.coins,shot.both[i][8],key+' coins '+r.tick)
            assert.ok(Math.hypot(p.x/.4+512-shot.both[i][0],p.y/.4+512-shot.both[i][1])<1e-8)
          }
          const stem=(boltHud?id+'-bolt-hud':key)+'-'+(shot.age??r.tick)
          const p=r.players[0]
          const delta=Math.hypot(p.x/.4+512-(shot.ref[0]>=32768?shot.ref[0]-65536:shot.ref[0]),
            p.y/.4+512-(shot.ref[1]>=32768?shot.ref[1]-65536:shot.ref[1]))
          // Earlier time trials wait on the line before the first input.
          // Their frame 1 is not launch +1. Match the absolute OBJ clock.
          const signalTick=cup||type==='signal'||timed||rescueOnly?r.tick:start_clock==null?104:start_clock-337+r.tick
          await page.evaluate(args=>window.show(...args),[{tick:r.tick,signalTick,clock:timed?clockText(displayTime(r.tick,p.duelClock??p.duelTime??p.finish)):null,players:r.players,objects:r.objects,swimmers:r.swimmers,
            item:label?label+' · '+p.coins+' Münzen':type==='shell'?'Schwarze Kugel · '+p.coins+' Münzen':type==='empty'?'Münzen · '+r.players.map(p=>p.coins).join(' / '):profiles?'Kartkontakt · schwer / leicht':items[p.hudItem]||'Kein Item',available:r.pickups.map(o=>o.wait?0:1).join(''),broken:r.road.broken,blockStages:r.road.blockStages},'data:image/png;base64,'+reference(stem).toString('base64')])
          if(!matchHud)await page.screenshot({path:folder+stem+'.png'})
          const cpu=cup?' · Größte KI-Abweichung '+Math.max(...shot.cpu.map(([x,y],i)=>{
            const kart=r.players[i+seats.length]
            return Math.hypot(kart.x/.4+512-x,kart.y/.4+512-y)
          })).toFixed(4)+' Kartenpixel':''
          const split=type==='clock'&&p.last===r.tick*166/10?' · Runde '+p.lap+' in '+clockText(p.splits.at(-1))+' · Gesamt '+clockText(p.last):''
          sections.push('<figure><img loading="lazy" src="'+stem+'.png" alt="'+title+' · Frame '+r.tick+'"><figcaption>Frame '+r.tick+' · Positionsabweichung '+delta.toFixed(4)+' Kartenpixel'+cpu+split+'</figcaption></figure>')
          summary.push({stem,delta})
          if(compareHud){
            const stats=await page.evaluate(s=>window.withHud(s),{tick:r.tick,signalTick,players:r.players})
            hudChecks.push({stem,...stats})
            if(matchHud&&/-(?:empty-257|duel-0-0-32|duel-0-1-32|feather-5|boo-0-3|contact-110|lightning-32)$/.test(stem)){
              await page.screenshot({path:folder+stem+'-match-hud.png'})
            }
            if(matchHud){
              const lower=await page.evaluate(async({state,src})=>{
                const ref=document.querySelector('img')
                ref.src=src
                await ref.decode()
                return window.withHud(state)
              },{state:{tick:r.tick,signalTick,players:r.players,port:1},src:'data:image/png;base64,'+reference(stem,1).toString('base64')})
              hudChecks.push({stem:stem+'-p2',...lower})
            }
            if(!matchHud)await page.screenshot({path:folder+stem+'-hud.png'})
            sections.push('<a href="'+stem+'-hud.png">Mit Renn-HUD · Frame '+r.tick+'</a>')
          }
        }
      }
    }
    if(rescueOnly||hoistOnly){
      assert.deepEqual(errors,[])
      await page.close()
      continue
    }
    // LAN-only layouts do not count as ROM comparisons. Exercise the
    // same renderer across all seats and both control layouts.
    const extra=await page.evaluate(async()=>{
      const {raceHud}=await import('./hud.js')
      const {course}=await import('./track.js')
      const {artImage}=await import('./view.js')
      const road=course(0,false,'cup')
      await artImage(road.art.hudArt).decode()
      const hud=document.createElement('canvas'),layer=document.createElement('canvas')
      const state={players:[],settings:{enabled:0x3fffff,mode:'cup'},tick:250}
      const get=(canvas,x,y,w,h)=>canvas.getContext('2d').getImageData(x,y,w,h).data
      const patterns=[]
      for(const compact of [false,true])for(const rankLarge of [false,true]){
        hud.width=compact?224:320
        hud.height=compact?158:180
        const bottom=hud.height-(compact?38:0)
        const seen=new Set()
        for(let rank=1;rank<=12;rank++){
          const focus={rank,rankLarge,coins:99}
          if(!raceHud(hud,road,state,focus,0,compact,layer))throw Error('Missing LAN HUD')
          const pixels=get(rank<=8?layer:hud,hud.width-64,bottom-72,64,rank<=8?64:52)
          if(!pixels.some(v=>v))throw Error('Empty rank '+rank)
          seen.add(pixels.join(','))
          if(rank>8&&get(layer,0,0,hud.width,hud.height).some(v=>v))throw Error('Stale rank overlay')
          if(compact&&get(hud,0,bottom,hud.width,38).some(v=>v))throw Error('Touch area covered')
        }
        patterns.push(seen.size)
      }
      const icons=new Set()
      for(let item=4;item<=16;item++){
        raceHud(hud,road,state,{rank:12},item,true,layer)
        icons.add(get(hud,hud.width-106,5,20,20).join(','))
      }
      return [...patterns,icons.size]
    })
    assert.deepEqual(extra,[12,12,12,12,13],id)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
if(hoistOnly){
  assert.equal(summary.length,14)
  assert.equal(hudChecks.length,14)
  for(const row of hudChecks)for(const part of ['slot','coins','time']){
    assert.ok(row[part][0]>0,row.stem+' '+part)
    assert.equal(row[part][1],0,row.stem+' '+part)
  }
  assert.equal(lineChecks.length,160)
  const {PNG}=createRequire(import.meta.url)('pngjs')
  for(const {stem} of summary){
    const tick=Number(stem.split('-').at(-1))
    const raw=readFileSync(folder+stem+'.raw')
    const white=Array.from({length:112},(_,y)=>y).filter(y=>
      [0xffff,0xd7ff].includes(raw.readUInt16LE(8+(y*256+127)*2)))
    const row=lineChecks.find(q=>q.tick===tick)??{tick,...longestLine(white)}
    if(!lineChecks.includes(row))lineChecks.push(row)
    const {width,data}=PNG.sync.read(readFileSync(folder+stem+'.png'))
    assert.equal(width,1180)
    // Measure the white cord on the actual 480 x 270 browser canvas.
    const pixels=[]
    for(let y=0;y<270;y++){
      const i=4*((50+y)*width+648+237)
      if(Math.min(data[i],data[i+1],data[i+2])>=210)pixels.push(y)
    }
    const line=longestLine(pixels)
    row.browser=line
    if(row.best<8)assert.ok(line.best<16,stem)
    else{
      assert.ok(line.best>=16,stem)
      const error=(line.end+1)*112/270-(row.end+1)
      assert.ok(Math.abs(error)<=1,stem+' line displacement '+error)
    }
  }
  assert.ok(summary.every(row=>row.delta<1e-8))
  writeFileSync(folder+'gp-hoist.json',JSON.stringify({summary,hudChecks,lineChecks},null,2))
  writeFileSync(folder+'gp-hoist.html',[...html,'</nav>',...sections,'</html>'].join('\n'))
  console.log(summary.length,'GP hoist pairs')
}else if(rescueOnly){
  assert.equal(summary.length,64)
  assert.ok(summary.every(row=>row.delta<1e-8),JSON.stringify(summary.filter(row=>row.delta>=1e-8)))
  writeFileSync(folder+'rescue.json',JSON.stringify({summary,hudChecks},null,2))
  writeFileSync(folder+'rescue.html',[...html,'</nav>',...sections,'</html>'].join('\n'))
  console.log(summary.length,'rescue pairs')
}else if(contactHud){
  writeFileSync(folder+hudTag+'.json',JSON.stringify(hudChecks,null,2))
  const bad=hudChecks.filter(s=>['coins','time','slot'].some(k=>!s[k][0]||s[k][1]))
  console.log(hudTag,hudChecks.length-bad.length,'/',hudChecks.length)
  assert.equal(new Set(hudChecks.map(s=>s.stem)).size,rankHud?840:640)
  if(rankHud)for(let i=0;i<hudChecks.length;i+=30){
    const block=hudChecks.slice(i,i+30)
    for(const [j,row] of block.entries()){
      assert.equal(row.large,j<22,row.stem)
      assert.equal(row.hudRank,row.rank,row.stem)
    }
  }
  assert.equal(bad.length,0,JSON.stringify(bad.slice(0,2)))
}else if(boltHud){
  writeFileSync(folder+'bolt-hud.json',JSON.stringify(hudChecks,null,2))
  assert.equal(new Set(hudChecks.map(s=>s.stem)).size,288)
  assert.ok(summary.every(row=>row.delta<1e-8))
  for(const name of ['coins','time','slot']){
    const bad=hudChecks.filter(s=>!s[name][0]||s[name][1])
    console.log(name,hudChecks.length-bad.length,'/',hudChecks.length)
    assert.equal(bad.length,0,JSON.stringify(bad.slice(0,2)))
  }
}else if(matchHud){
  writeFileSync(folder+'match-hud.json',JSON.stringify(hudChecks,null,2))
  for(const name of ['time','slot','coins']){
    const bad=hudChecks.filter(s=>s[name][1])
    console.log(name,hudChecks.length-bad.length,'/',hudChecks.length)
    assert.ok(hudChecks.every(s=>s[name][0]>0),name)
    if(name!=='coins')assert.equal(bad.length,0,JSON.stringify(bad.slice(0,2)))
    else{
      // Keep outstanding colour effects visible. Any loss outside those
      // groups or a higher mismatch count must fail the regression test.
      assert.ok(bad.every(s=>/-photo-\d-y1-|^classic-stripe-1-both-contact-1-1(-p2)?$|^horizons-stripe-\d-both-contact-1-(6|36)(-p2)?$/.test(s.stem)))
      assert.ok(bad.filter(s=>s.stem.startsWith('classic')).length<=18)
      assert.ok(bad.filter(s=>s.stem.startsWith('horizons')).length<=24)
    }
  }
  assert.equal(new Set(hudChecks.map(s=>s.stem)).size,602)
  assert.ok(summary.every(row=>row.delta<1e-8))
}else{
writeFileSync(folder+'hud.json',JSON.stringify(hudChecks,null,2))
assert.equal(hudChecks.length,108)
for(const [part,count] of Object.entries({time:108,slot:108,standing:30,coins:58})){
  const samples=hudChecks.filter(r=>r[part][0])
  assert.equal(samples.length,count,part)
  const bad=samples.filter(r=>r[part][1])
  // A repeated video field can delay the displayed clock in these three
  // two-player captures. Allow improvements, but no new loss of accuracy.
  const delayed=['horizons-gp-turn-42','horizons-gp-turn-45','horizons-gp-44']
  assert.ok(bad.every(r=>part==='time'&&delayed.includes(r.stem)),JSON.stringify(bad))
  const errors=bad.reduce((n,r)=>n+r[part][1],0)
  assert.ok(errors<=173)
  console.log('HUD',part,samples.length-bad.length,'/',count,'matches,',errors,'different opaque pixels')
}
if(!hudOnly)assert.equal(summary.length,593)
assert.ok(summary.every(row=>row.delta<1e-8),JSON.stringify(summary.filter(row=>row.delta>=1e-8)))
if(!hudOnly)writeFileSync(folder+'index.html',[...html,'</nav>',...sections,'</html>'].join('\n'))
console.log(summary.length,'pairs, maximum planar deviation',Math.max(...summary.map(row=>row.delta)))
}
