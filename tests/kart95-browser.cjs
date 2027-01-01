const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const {setTimeout:wait}=require('node:timers/promises')
const ready=require('./ready-all.cjs')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const packs=process.env.KART_FIXTURES==='1'
const standings=process.env.KART_STANDINGS==='1'
const attack=process.env.KART_ATTACK==='1'
const inkTest=process.env.KART_INK==='1'
async function checkInk(frame){
  const {installPacks}=await import('../app/games/kart95/packs.mjs')
  const {finishAttack}=await import('./kart95-finish-attack.mjs')
  installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
  await frame.waitForFunction(()=>window.reportLobby&&window.viewerId!=null)
  let round=0
  for(const track of [0,24])for(const mirror of [false,true]){
    const [packet]=finishAttack(track,mirror,1)
    const s=packet.state
    s.objects=[]
    s.round=++round
    s.revision=100000+round*10
    const focus=s.players[1]
    Object.assign(focus,{ink:240,item:9,expiry:s.tick+600,ammo:9})
    await frame.evaluate(packet=>{
      window.inject=m=>window.reportSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(m)}))
      const s=packet.state
      Object.assign(window.reportLobby.state,{round:s.round-1,revision:s.revision-1})
      window.inject(window.reportLobby)
      s.players[1].id=s.hostId=window.viewerId
      window.inject(packet)
      window.inkPacket=packet
      window.splat=()=>{
        const el=document.querySelector('#screen')
        return el.getContext('2d').getImageData(Math.round(.23*el.width),Math.round(80*el.height/270),1,1).data.slice(0,3)
      }
    },packet)
    await frame.waitForFunction(()=>document.querySelector('#ammo').textContent.replace(/\s/g,'')==='×9·10s'&&
      document.querySelector('#screen').height>=540&&window.splat().every(v=>v<60))
    await frame.page().screenshot({path:'shots/kart95-ink-'+track+'-'+Number(mirror)+'.png'})
    await frame.evaluate(()=>{
      const s=window.inkPacket.state
      s.players[0].ink=220
      Object.assign(s.players[1],{ink:0,ammo:1})
      s.revision++;s.tick+=550
      window.inject(window.inkPacket)
    })
    await frame.waitForFunction(()=>document.querySelector('#ammo').textContent.replace(/\s/g,'')==='×1·1s'&&window.splat().some(v=>v>=60))
  }
  console.log('PASS ink visibility and Fire Flower countdown')
}
async function checkAttack(frame){
  const {installPacks}=await import('../app/games/kart95/packs.mjs')
  const {finishAttack}=await import('./kart95-finish-attack.mjs')
  installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
  await frame.waitForFunction(()=>window.reportLobby&&window.viewerId!=null)
  let revision=100000,round=1
  for(const track of [0,24])for(const mirror of [false,true])for(const seat of [0,1,2]){
    const packets=finishAttack(track,mirror,1)
    for(const [i,packet] of packets.entries()){
      packet.state.revision=++revision
      packet.state.round=round
      await frame.evaluate(({packet,seat,i})=>{
        const deliver=m=>window.reportSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(m)}))
        const s=packet.state
        if(!i){
          Object.assign(window.reportLobby.state,{round:s.round-1,revision:s.revision-1})
          deliver(window.reportLobby)
        }
        s.players[seat].id=s.hostId=window.viewerId
        deliver(packet)
      },{packet,seat,i})
      // Finished seat 1 watches the next active leader (seat 2).
      const expected=(i===0&&seat===1)||(i===2&&seat!==0)
      await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      await frame.waitForFunction(expected=>{
        const signal=document.querySelector('#signal')
        return !document.querySelector('#race').hidden&&signal.textContent===(expected?'Achtung!':'')
      },expected)
      if(expected){
        const signal=frame.locator('#signal')
        assert.ok(await signal.isVisible())
        const box=await signal.boundingBox()
        assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=1280&&box.y+box.height<=800)
        await frame.page().screenshot({path:'shots/kart95-attack-'+track+'-'+Number(mirror)+'-'+seat+'-'+i+'.png'})
      }
    }
    round++;revision++
  }
  console.log('PASS spiny warning, Classic and Horizons, normal and mirror')
}
function recordLobby(){
  window.WebSocket=class extends WebSocket{
    constructor(...args){
      super(...args)
      if(new URL(this.url).pathname!=='/socket/kart95')return
      window.reportSocket=this
      this.addEventListener('message',e=>{
        if(!e.isTrusted)return
        const m=JSON.parse(e.data)
        if(m.type==='welcome')window.viewerId=m.id
        if(m.state?.phase==='lobby')window.reportLobby=m
      })
    }
  }
}
async function checkStandings(frame,watching){
  await frame.waitForFunction(()=>window.reportLobby)
  assert.equal(await frame.evaluate(()=>parent.PARTY.watching),watching)
  const fmt=ms=>ms==null?'–':new Date(Math.floor(ms)).toISOString().slice(15,22)
  let revision=100000
  for(const track of [0,24,3,29,31])for(const mirror of [0,1]){
    const packet=JSON.parse(require('node:fs').readFileSync('out/kart95-snes/standings-'+track+'-'+mirror+'.json'))
    const rows=packet.state.players.slice().sort((a,b)=>a.rank-b.rank)
    await frame.evaluate(({packet,revision,watching})=>{
      function deliver(m){
        window.reportSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(m)}))
      }
      window.reportLobby.state.revision=revision
      // Real returns to the grid keep the previous heat's round number.
      window.reportLobby.state.round=window.lastReportRound??0
      deliver(window.reportLobby)
      const s=packet.state
      s.round=window.lastReportRound=window.reportLobby.state.round+1
      s.revision=revision+1
      if(!watching){
        s.players.find(p=>p.id===s.hostId).id=window.viewerId
        s.hostId=window.viewerId
      }
      deliver(packet)
    },{packet,revision,watching})
    revision+=2
    const lines=frame.locator('#ranks .rankLine:not(.rankHead)')
    await lines.first().waitFor({state:'visible'})
    assert.deepEqual(await lines.evaluateAll(nodes=>nodes.map(n=>[...n.children].map(c=>c.textContent))),
      rows.map(p=>[String(p.rank),p.name,String(p.hits),String(p.coins),p.finish==null?'Limit':fmt(p.finish)]))
    assert.deepEqual(await frame.locator('#ranks .first .lc-name').allTextContents(),[rows[0].name])
    assert.deepEqual(await frame.locator('#ranks .own .lc-name').allTextContents(),watching?[]:['Player 0'])
    if(track===29&&!mirror)await frame.locator('#results').screenshot({path:'out/kart95-snes/ranks-'+watching+'.png'})
    await frame.click('#details')
    const tables=await frame.locator('#statistics table').evaluateAll(nodes=>nodes.map(t=>
      [...t.tBodies[0].rows].map(r=>[...r.cells].map(c=>c.textContent))))
    assert.deepEqual(tables[0],rows.map(p=>[String(p.rank),p.name,String(p.lap),p.best?fmt(p.best):'–',String(p.hits)]))
    assert.deepEqual(tables[1],rows.map(p=>{
      let total=0
      const laps=Array.from({length:5},(_,i)=>{
        const ms=p.splits[i]
        if(ms==null)return '–'
        total+=ms
        return total>=599990?'Limit':fmt(ms)
      })
      return [p.name,...laps,fmt(p.finish)]
    }))
    await frame.click('#statistics form button')
  }
  console.log('PASS 10 result packets, watcher',watching)
}
const world=process.env.KART_WORLD,arena=process.env.KART_ARENA==='1'
const fish=process.env.KART_FISH==='1'&&!arena
const projectile=process.env.KART_PROJECTILE==='1'&&!fish&&!arena
const feather=process.env.KART_FEATHER==='1'&&!fish&&!arena
const star=process.env.KART_STAR==='1'&&arena
const panels=star||feather||projectile||process.env.KART_PANELS==='1'&&!fish&&!arena
const contact=process.env.KART_CONTACT==='1'&&!fish&&!panels&&!arena
const duel=process.env.KART_DUEL==='1'&&contact
const decisions=[new Map(),new Map()]
const gp=process.env.KART_GP==='1'&&contact
const sync=(contact||star)&&process.env.KART_SYNC==='1'
const rescue=sync&&contact&&!gp&&process.env.KART_SYNC_LIFT==='1'
const scenario=rescue?'rescue':gp?'start':star?'star':'contact'
const wire=[new Map(),new Map()]
async function traceCorrections(page,stall=false){
  if(stall)await page.addInitScript(scenario=>{
    // Simulate head-of-line blocking without changing WebSocket ordering.
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        if(!this.url.endsWith('/socket/kart95'))return
        const queue=[]
        const stalls=window.stalls=[]
        this.addEventListener('message',e=>{
          if(!e.isTrusted)return
          const s=JSON.parse(e.data).state
          if(!s||s.phase!=='running'||stalls.length>=(scenario==='rescue'?3:1))return
          if(!queue.length){
            const guest=s.players[1]
            const trigger=scenario==='rescue'?[s.broken.length,guest.fall?.abyss,
              guest.rescue>0&&guest.rescue<=9][stalls.length]:scenario==='start'?s.tick>=18:scenario==='star'?
              s.players[0].hits===1&&s.players[1].shellSpin:s.players.every(p=>p.coinLoss>0)
            if(!trigger)return
            window.stallTick=s.tick
          }
          e.stopImmediatePropagation()
          queue.push(e.data)
          if(s.tick>=window.stallTick+15){
            stalls.push({start:window.stallTick,end:s.tick,count:queue.length})
            const send=data=>this.dispatchEvent(new MessageEvent('message',{data}))
            for(const data of queue){send(data);send(data)}
            send(queue[0])
            queue.length=0
          }
        })
      }
    }
  },scenario)
  if(rescue)await page.route('**/kart95/view.js',async route=>{
    const response=await route.fetch()
    const source=await response.text()
    const line='c.drawImage(lakitu,30,4,1,1,tip,start,width,y+size-start)'
    await route.fulfill({response,body:source.replace(line,line+`
      if(p===focus&&hoist&&!hidden&&y>=0&&y+size<c.canvas.height&&left>=0&&left+size<c.canvas.width){
        window.liftDraws=(window.liftDraws||0)+1
      }`)})
  })
  // Observe the actual closure used by render(), including the previous
  // interpolation endpoint. Do not start a second prediction timeline.
  await page.route('**/kart95/prediction.js',async route=>{
    const response=await route.fetch()
    const source=await response.text()
    const probe=`
      if(current.tick>=0&&current.tick<=${gp?80:2000}){
        const log=window.corrections??=new Map()
        const row=log.get(current.revision)??{samples:0,advanced:0}
        row.samples++
        if(frames>=1)row.advanced++
        row.max=Math.max(row.max||0,frames)
        if(JSON.stringify(road.broken)!==JSON.stringify(current.broken)||
           JSON.stringify(road.blockStages)!==JSON.stringify(current.blockStages))row.badBlocks=true
        if(road.art.blockTypes)for(const [i,index] of current.broken.entries()){
          const point=road.world(index%128+.5,(index>>7)+.5)
          if(road.surface(point.x,point.y)!==road.art.blockTypes[current.blockStages[i]-1])row.badBlocks=true
        }
        for(const endpoint of [current,previous]){
          if(!endpoint)continue
          const value=JSON.stringify(endpoint)
          const key=endpoint===current?'current':'previous'
          if(row[key]&&row[key]!==value)row.changed=true
          row[key]=value
        }
        log.set(current.revision,row)
      }
    `
    const acceptProbe=`
      if(state.phase==='running'&&state.tick>=0){
        (window.applied??=[]).push(state.revision)
      }
    `
    await route.fulfill({response,body:source
      .replace('function accept(state,now){','function accept(state,now){'+acceptProbe)
      .replace('return {players,signalTick:',probe+'return {players,signalTick:')})
  })
}
async function checkCorrections(clients){
  const seen=[]
  for(const [i,client] of clients.entries()){
    const rows=await client.evaluate(()=>Array.from(window.corrections||[]))
    const applied=await client.evaluate(()=>window.applied)
    assert.ok(applied.every((r,j)=>!j||r>applied[j-1]),'duplicate or stale correction applied')
    assert.ok(rows.length>=10,'too few rendered revisions: '+rows.length)
    if(i){
      const stalls=await client.evaluate(()=>window.stalls)
      assert.equal(stalls.length,rescue?3:1,JSON.stringify(stalls))
      for(const {start,end,count} of stalls){
        const delayed=[...wire[i].values()].filter(s=>s.tick>=start&&s.tick<=end)
        assert.ok(count>=3)
        assert.equal(delayed.length,count)
        for(const s of delayed)assert.ok(applied.includes(s.revision))
        assert.ok(rows.some(([,row])=>row.max===6&&JSON.parse(row.current).tick<start&&JSON.parse(row.current).tick>=start-9))
        assert.ok(rows.some(([,row])=>row.max<6&&JSON.parse(row.current).tick>=end&&JSON.parse(row.current).tick<end+18))
        console.log('PASS delayed and duplicate packets',scenario,start,end,count)
      }
    }
    let advanced=0
    for(const [revision,row] of rows){
      assert.ok(!row.changed)
      assert.ok(!row.badBlocks,'block mismatch at revision '+revision)
      assert.ok(row.max<=6)
      advanced+=row.advanced
      assert.equal(JSON.parse(row.current).revision,revision)
      for(const value of [row.current,row.previous]){
        const endpoint=JSON.parse(value)
        assert.deepEqual(endpoint,wire[i].get(endpoint.revision))
      }
    }
    assert.ok(advanced>0,'no predicted step rendered')
    seen.push(new Set(rows.map(([revision])=>revision)))
  }
  const shared=[...seen[0]].filter(n=>seen[1].has(n))
  assert.ok(shared.length>=8)
  for(const n of shared)assert.deepEqual(wire[0].get(n),wire[1].get(n))
  console.log('PASS confirmed browser states',world,shared.length,'paired revisions')
}
const gpClass=gp&&process.env.KART_FAST==='1'?2:1
const bothBoost=gp&&process.env.KART_BOTH_BOOST==='1'
const launch=process.env.KART_LAUNCH==='1'&&contact&&!gp
const starts=[new Map(),new Map()]
let countdown
const observed=[new Map(),new Map()]
const placed=[new Map(),new Map()]
function watchPanel(page,i){
  page.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/kart95'))ws.on('framereceived',({payload})=>{
      const {state:s}=JSON.parse(payload)
      if(sync&&s?.phase==='running'&&s.tick<=(gp?80:2000))wire[i].set(s.revision,s)
      if(bothBoost&&!i&&s?.phase==='running'&&s.tick<0)countdown={tick:s.tick,at:performance.now()}
      if(duel&&s?.players[0]?.duelAge!=null)decisions[i].set(s.tick,s.players.map(
        ({rank,duelAge,duelTime,finish,winnerDriver,x,y,camera})=>({rank,duelAge,duelTime,finish,winnerDriver,x,y,camera})))
      if(contact&&s?.phase==='running'&&s.tick<=80)starts[i].set(s.tick,s.players.map(
        ({revs,startReady,overrev,boost,v,force,x,y,driver,rank,gridRank,zone,dx,dy,coins})=>
          ({revs,startReady,overrev,boost,v,force,x,y,driver,rank,gridRank,zone,dx,dy,coins})))
      if(s?.tick>0){
        if(feather){
          const {x,y,v,dir,air,feather,hopZ,hopV,faceOffset,featherView,camera}=s.players[0]
          placed[i].set(s.tick,{x,y,v,dir,air,feather,hopZ,hopV,faceOffset,featherView,camera})
        }
        if(star)placed[i].set(s.tick,s.players.map(({x,y,v,dir,dx,dy,star,starPalette,starView,shellSpin,hits})=>
          ({x,y,v,dir,dx,dy,star,starPalette,starView,shellSpin,hits})))
        if(projectile)placed[i].set(s.tick,s.objects.filter(o=>o.projectile))
        if(contact)placed[i].set(s.tick,s.objects.filter(o=>o.placed).map(({kind,slot,x,y,vx,vy})=>({kind,slot,x,y,vx,vy})))
        const {roll,shown,flash,item,hudItem}=s.players[0]
        observed[i].set(s.tick,contact?s.players.map(({x,y,dx,dy,bump,coins,coinLoss,coinStart,coinLeft,camera})=>
          ({x,y,dx,dy,bump,coins,coinLoss,coinStart,coinLeft,camera})):{available:s.available,roll,shown,flash,item,hudItem})
      }
    })
  })
}
const guest=process.env.KART_DRIVER
if(packs){
  const {writeFixtures}=require('./kart95-fixture.mjs')
  process.env.LANCADE_KART95_PACKS=path.resolve('out/kart95-test-'+process.pid)
  writeFixtures(process.env.LANCADE_KART95_PACKS)
}
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:path.resolve(__dirname,'..'),windowsHide:true})
let browser,log='',state
const errors=[]
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>errors.push(String(d)))
server.on('error',e=>errors.push(e.message))
async function until(fn){
  for(let i=0;i<500;i++){
    assert.deepEqual(errors,[])
    if(fn())return fn()
    await wait(25)
  }
  throw Error('Timeout '+fn+' '+log.slice(-300))
}
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0])
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({viewport:{width:1280,height:800}})
  if(standings||attack||inkTest||process.env.KART_FEEDBACK==='1'||process.env.KART_TRANSITIONS==='1'||process.env.KART_SERIES==='1'||process.env.KART_FIELD_BOOST==='1')await host.addInitScript(recordLobby)
  if(sync)await traceCorrections(host)
  const monitorAudio=()=>{
    window.audioLog=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      const sample=this.buffer.getChannelData(0)
      const audible=sample.some(v=>Math.abs(v)>.001)
      window.audioLog.push({duration:this.buffer.duration,loop:this.loop,end:this.loopEnd,offset:args[1]||0,audible})
      return start.apply(this,args)
    }
  }
  if(world||process.env.KART_CIRCUIT==='1')await host.addInitScript(monitorAudio)
  if(gp)await host.addInitScript(()=>{
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        if(!this.url.endsWith('/socket/kart95'))return
        window.kartSocket=this
        this.addEventListener('message',e=>{
          const m=JSON.parse(e.data)
          if(m.type!=='state'||!e.isTrusted)return
          if(m.state.phase==='lobby')window.waitingRoom=e.data
          window.lastRevision=m.state.revision
        })
      }
    }
  })
  if(panels||contact)watchPanel(host,0)
  host.setDefaultTimeout(6000)
  host.on('pageerror',err=>errors.push(err.stack))
  const firstSchool=new Map(),secondSchool=new Map()
  host.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/kart95'))ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.type==='state')state=msg.state
      if(fish&&state?.tick>0&&state.swimmers&&firstSchool.size<30)firstSchool.set(state.tick,state.swimmers)
    })
  })
  const shot=async n=>host.screenshot({path:'shots/kart95-'+(guest?guest+'-':'')+(packs?'fixture-':world?world+(arena?'-arena-':'-'):'')+n+'.png'})
  await host.goto(url)
  await host.click('#profile')
  await host.fill('#nick','Mika')
  await host.click('#saveName')
  const card=host.locator('[data-game=kart95].card')
  assert.match(await card.locator('h3').textContent(),/SUPER KART ’95/)
  await host.waitForFunction(()=>document.querySelector('#kart95Art').getContext('2d').getImageData(480,240,1,1).data[3])
  await card.screenshot({path:'shots/kart95-card.png'})
  await host.click('[data-game=kart95] .enter')
  await until(()=>state)
  const frame=host.frames()[1]
  if(process.env.KART_FIELD_BOOST==='1'){
    const guest=await browser.newPage({viewport:{width:1280,height:800}})
    guest.on('pageerror',err=>errors.push(err.stack))
    await guest.addInitScript(recordLobby)
    await guest.goto(url.replace('127.0.0.1','localhost'))
    await guest.fill('#nick','Alex')
    await guest.click('#saveName')
    await guest.click('[data-game=kart95] .enter')
    await until(()=>state.players.length===2)
    await frame.click('[data-bot-action=add]')
    await until(()=>state.players.length===3)
    await frame.locator('select.room-skill').first().selectOption('2')
    await until(()=>state.players.some(p=>p.bot===2))
    const other=guest.frames()[1]
    await other.waitForFunction(()=>window.reportLobby)
    await other.evaluate(()=>{
      const ws=window.reportSocket
      ws.addEventListener('message',e=>{
        const {state:s}=JSON.parse(e.data)
        if(s?.tick>=-95&&s.tick<10)ws.send(JSON.stringify({type:'input',round:s.round,seq:100000+s.tick,keys:4}))
      })
    })
    await frame.evaluate(()=>{
      window.reportSocket.addEventListener('message',e=>{
        const {state:s}=JSON.parse(e.data)
        if(s?.tick>=0&&s.players.filter(p=>p.boost>0).length===2)window.boostGrid??=s
      })
    })
    await ready(browser)
    await frame.click('#start')
    await until(()=>state.tick>=10)
    const launch=await frame.evaluate(()=>window.boostGrid)
    assert.ok(launch?.settings.speedFx)
    assert.ok(launch.players.some(p=>p.bot===2&&p.boost>0))
    assert.ok(launch.players.some(p=>p.bot==null&&p.id!==launch.hostId&&p.boost>0))
    // Replay the actual opening snapshot at fixed positions to inspect both
    // remote karts without depending on grid occlusion or screenshot timing.
    const counts=await frame.evaluate(async s=>{
      const {view}=await import('./view.js')
      const {course}=await import('./track.js')
      const el=document.createElement('canvas')
      el.style.cssText='width:960px;height:540px;position:fixed;inset:0;z-index:5000'
      el.id='boostGrid'
      document.body.append(el)
      const draw=view(el,course(s.settings.track,false,'race'),s.settings.enabled)
      const ctx=el.getContext('2d'),rect=ctx.fillRect.bind(ctx)
      const focus=s.players.find(p=>p.id===s.hostId)
      const counts=[[0,0,0],[0,0,0]]
      // Capture the road pass before any kart, flame or spark is drawn.
      const blit=ctx.drawImage.bind(ctx)
      let road
      ctx.drawImage=(img,...args)=>{
        blit(img,...args)
        if(img instanceof HTMLCanvasElement&&img.width===el.width&&args[0]===0&&
           (img.height===el.height||img.height+args[1]===el.height)){
          road=ctx.getImageData(0,0,el.width,el.height).data
        }
      }
      ctx.fillRect=(...args)=>{
        // Gold flames and sparks share a palette. Only the spark has a 3x2 centre.
        if(ctx.fillStyle==='#ffcd08'){
          const spark=args[2]===3&&args[3]===2
          counts[ctx.getTransform().e<el.width/2?0:1][spark?1:0]++
        }
        return rect(...args)
      }
      for(const p of s.players){
        const x=171.2+(p===focus?0:p.bot==null?-8:8),y=p===focus?85:76
        Object.assign(p,{x,y,viewX:x,viewY:y,camera:null,dir:-Math.PI/2})
      }
      const replay=(tick,speedFx)=>draw({...s,tick,settings:{...s.settings,sky:'night',speedFx},graphics:'deluxe',labels:false},focus,.5,tick*1000/60)
      replay(394,false)
      const dark=road
      replay(400,true)
      replay(406,true)
      for(let i=0;i<road.length;i+=4){
        const r=road[i]-dark[i],g=road[i+1]-dark[i+1],b=road[i+2]-dark[i+2]
        if(r>20&&r>g&&g>12&&Math.abs(b)<5)counts[(i/4)%el.width<el.width/2?0:1][2]++
      }
      return counts
    },launch)
    await frame.locator('#boostGrid').screenshot({path:'shots/kart95-boost-grid.png'})
    assert.ok(counts.every(([flames,sparks,lit])=>flames>0&&sparks>0&&lit>50),JSON.stringify(counts))
    assert.deepEqual(errors,[])
    console.log('PASS AI and guest boost flames, sparks and night lighting on host',counts)
    return
  }
  if(process.env.KART_SERIES==='1'){
    const {installPacks}=await import('../app/games/kart95/packs.mjs')
    const {course}=await import('../app/public/kart95/track.js')
    const {botKeys}=await import('../app/games/kart95/race.mjs')
    installPacks('app/kart95-packs',new Map())
    await frame.selectOption('#mode','series')
    await frame.selectOption('#seriesCount','2')
    await frame.selectOption('#seriesPick','random')
    await frame.selectOption('#seriesPack','super-circuit')
    await until(()=>state.settings.seriesPack==='super-circuit')
    assert.ok(await frame.isHidden('#track'))
    await shot('series-random')
    const voting=process.env.KART_VOTE==='1'
    const pick=voting?'vote':'host'
    await frame.selectOption('#seriesPick',pick)
    await frame.selectOption('#laps','1')
    await until(()=>state.settings.seriesPick===pick&&state.settings.laps===1)
    let other
    if(voting){
      const player=await browser.newPage({viewport:{width:1280,height:800}})
      player.on('pageerror',err=>errors.push(err.stack))
      await player.goto(url.replace('127.0.0.1','localhost'))
      await player.fill('#nick','Alex')
      await player.click('#saveName')
      await player.click('[data-game=kart95] .enter')
      await until(()=>state.players.length===2)
      other=player.frames()[1]
      await other.waitForSelector('#seriesPick')
      assert.ok(await other.isDisabled('#seriesPick'))
    }
    await shot('series-'+pick)
    await ready(browser)
    if(voting)assert.ok(await frame.isHidden('#track'))
    await frame.click('#start')
    if(voting){
      await until(()=>state.ballot?.raceNumber===1)
      for(const client of [frame,other]){
        await client.waitForSelector('#courses[open]')
        assert.match(await client.innerText('#pickCup'),/Rennen 1 \/ 2/i)
        await client.selectOption('#pack','classic')
        await client.locator('#stages button').first().click()
        await client.click('#confirmTrack')
      }
      await until(()=>state.nextTrack===0)
      assert.deepEqual(state.ballot.entries.map(e=>e.track),[0,0])
      for(const client of [frame,other])await client.waitForSelector('.voteTicket.won')
      await shot('series-first-draw')
      await until(()=>!state.next&&state.tick<0)
      assert.equal(state.settings.track,0)
      assert.equal(state.heat,0)
      assert.equal(await frame.innerText('#seriesProgress'),'Rennen 1/2')
    }
    await until(()=>state.phase==='running'&&state.tick>=0)
    const road=course(state.settings.track)
    let seq=100000
    const limit=Date.now()+180000
    while(!state.next&&Date.now()<limit){
      assert.deepEqual(errors,[])
      const keys=botKeys({...state.players[0],bot:1},{road,tick:state.tick,settings:state.settings})
      await frame.evaluate(cmd=>window.reportSocket.send(JSON.stringify(cmd)),{type:'input',round:state.round,keys,seq:++seq})
      await wait(35)
    }
    assert.ok(state.next)
    await until(()=>voting?state.ballot:state.pickTrack)
    await frame.waitForSelector('#courses[open]')
    await shot('series-picker-'+pick)
    await frame.click('#courses [data-cmd=close]')
    await frame.click('#nextCourse')
    await frame.selectOption('#pack','super-circuit')
    await frame.locator('#stages button').first().click()
    if(voting){
      await other.waitForSelector('#courses[open]')
      await other.selectOption('#pack','horizons')
      await other.locator('#stages button').first().click()
    }
    await frame.click('#confirmTrack')
    if(voting){
      await until(()=>state.ballot.entries[0].track===48)
      await frame.waitForSelector('.voteTicket.waiting')
      assert.equal(await other.inputValue('#pack'),'horizons')
      await other.click('#confirmTrack')
      await until(()=>state.nextTrack!=null)
      assert.deepEqual(state.ballot.entries.map(e=>e.track),[48,24])
      await frame.waitForSelector('.voteTicket.won')
      await other.waitForSelector('.voteTicket.won')
      await shot('series-draw')
      assert.equal(await frame.innerText('.voteTicket.won b'),await other.innerText('.voteTicket.won b'))
    }
    const target=voting?state.nextTrack:48
    await until(()=>state.heat===1&&!state.next)
    assert.equal(state.settings.track,target)
    assert.equal(state.settings.mode,'series')
    assert.equal(await frame.innerText('#seriesProgress'),'Rennen 2/2')
    assert.deepEqual(errors,[])
    console.log('PASS race series across packs',pick)
    return
  }
  if(process.env.KART_GARAGE==='1'){
    const {drivers}=await import('../app/public/kart95/drivers.js')
    const count=drivers.filter(Boolean).length
    await frame.waitForFunction(n=>document.querySelector('#grid').childElementCount===n,count)
    assert.equal(await frame.locator('#garage,#confirmDriver,button#driver').count(),0)
    for(const [width,height] of [[1440,900],[390,844],[920,600]]){
      await host.setViewportSize({width,height})
      await wait(220)
      const grid=frame.locator('.room-choice #grid')
      assert.equal(await grid.locator('button').count(),count)
      assert.ok(await grid.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.children].every(b=>{
        const c=b.firstChild
        return b.scrollHeight<=b.clientHeight+1&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)
      })))
      await grid.locator('button').last().click()
      await until(()=>state.players[0].driver===drivers.length-1)
      await grid.locator('[data-driver="25"]').click()
      await frame.click('#skins [data-skin=helmet]')
      await until(()=>state.players[0].skin==='helmet')
      await frame.locator('#driver').scrollIntoViewIfNeeded()
      await shot('drivers-'+width)
    }
    await host.setViewportSize({width:1440,height:900})
    await frame.selectOption('#field','original')
    await frame.waitForFunction(()=>document.querySelector('#grid').childElementCount===8)
    assert.ok(await frame.isHidden('#skins'))
    await frame.selectOption('#field','extended')
    await frame.waitForFunction(n=>document.querySelector('#grid').childElementCount===n,count)
    const second=await browser.newPage({viewport:{width:1280,height:800}})
    await second.goto(url.replace('127.0.0.1','localhost'))
    await second.fill('#nick','Alex')
    await second.click('#saveName')
    await second.click('[data-game=kart95] .enter')
    await until(()=>state.players.length===2)
    const other=second.frames()[1]
    await other.click('#grid [data-driver="21"]')
    await other.click('#skins [data-skin=ken]')
    await until(()=>state.players[1].skin==='ken')
    await frame.waitForSelector('#grid [data-driver="21"]:disabled')
    assert.match(await frame.getAttribute('#grid [data-driver="21"]','title'),/Alex/)
    await other.click('#grid [data-driver="42"]')
    await frame.waitForSelector('#grid [data-driver="21"]:enabled')
    await frame.click('#grid [data-driver="21"]')
    await until(()=>state.players[0].driver===21)
    await other.waitForSelector('#grid [data-driver="21"]:disabled')
    console.log('PASS inline drivers',count,'variants, original field, host and guest')
    assert.deepEqual(errors,[])
    return
  }
  if(process.env.KART_LOOSE_COINS==='1'){
    const {installPacks}=await import('../app/games/kart95/packs.mjs')
    const {makeRace}=await import('../app/games/kart95/race.mjs')
    const {spillCoins}=await import('../app/games/kart95/loose-coins.mjs')
    const {raceFrame}=await import('../app/games/kart95/frame.mjs')
    installPacks('app/kart95-packs',new Map())
    for(const track of [0,24]){
      const r=makeRace([0,1].map(id=>({id,driver:id,profile:0,online:true})),
        {track,mode:'race',preset:'custom',enabled:0,cc:1,laps:3})
      const [p]=r.players
      p.coins=4
      r.tick=100
      spillCoins(r,p)
      const seen=await frame.evaluate(async({state,track})=>{
        const {course}=await import('./track.js')
        const {view,artImage}=await import('./view.js')
        const road=course(track,false,'race'),art=road.art
        const el=document.createElement('canvas')
        el.style.cssText='width:820px;height:460px;position:fixed;inset:0;z-index:5000'
        el.id='looseTest'
        document.querySelector('#looseTest')?.remove()
        document.body.append(el)
        const draw=view(el,road,0)
        await Promise.all(['ground','background','sprites','pipeArt','obstacleArt','panelArt','coinArt','blockArt'].filter(k=>art[k]).map(k=>artImage(art[k]).decode()))
        const ctx=el.getContext('2d'),paint=ctx.drawImage.bind(ctx)
        const counts=[]
        ctx.drawImage=(img,...args)=>{
          if(img===artImage(art.coinArt))counts[counts.length-1]++
          return paint(img,...args)
        }
        const {x,y,dir}=state.players[0]
        const focus={x,y:y+15,dir,scatterAge:42,scatterCount:4,scatterStart:0}
        for(const tick of [115,145,146]){
          counts.push(0)
          draw({...state,players:[],available:'',tick,looseCoins:tick===145?[]:state.looseCoins},focus,.5,tick*1000/60)
        }
        return counts
      },{state:raceFrame(r),track})
      assert.deepEqual(seen,[4,0,4])
      await frame.locator('#looseTest').screenshot({path:'shots/kart95-loose-'+track+'.png'})
    }
    assert.deepEqual(errors,[])
    console.log('PASS dropped coin sprites on Classic and Horizons')
    return
  }
  if(process.env.KART_OBSTACLES==='1'){
    await require('./kart95-obstacle-sweep.cjs')(frame)
    assert.deepEqual(errors,[])
    return
  }
  if(process.env.KART_PIPES==='1'){
    const result=await frame.evaluate(async()=>{
      const {course,tracks}=await import('./track.js')
      const {view,artImage}=await import('./view.js')
      const grid=document.createElement('div')
      grid.id='pipeTest'
      grid.style.cssText='display:flex;position:fixed;left:0;top:0;z-index:5000'
      document.body.append(grid)
      const sizes=[]
      for(const index of [0,1,24,3,7,8,13,15,19,27,29,33,39,40,43]){
        const road=course(index,false,'race'),art=road.art
        const el=document.createElement('canvas')
        el.style.cssText='width:360px;height:340px'
        grid.append(el)
        const draw=view(el,road,0)
        await Promise.all(['ground','background','sprites','pipeArt','obstacleArt','panelArt','coinArt','blockArt'].filter(k=>art[k]).map(k=>artImage(art[k]).decode()))
        // View an anchor outside the driver's current four-object sector.
        const o=road.obstacles[0],driver={x:o.x,y:o.y,dir:-Math.PI/2,pipeSector:1,objectGroup:4}
        if(road.pipes)road.pipes[1]=[]
        road.groupObjects=()=>[]
        const ctx=el.getContext('2d'),paint=ctx.drawImage.bind(ctx)
        const seen=new Set()
        ctx.drawImage=(img,...args)=>{
          if(img===artImage(art.obstacleArt||art.pipeArt))seen.add(img.naturalWidth)
          if(img===artImage(art.sprites)&&args[0]===144)seen.add(args[2])
          return paint(img,...args)
        }
        road.obstacles=[o]
        const state={tick:300,players:[],available:'',objects:[]}
        for(const y of [125,1]){
          seen.clear()
          driver.y=o.y+y
          draw(state,driver,.5,5000)
          sizes.push([...seen])
        }
      }
      return sizes
    })
    assert.deepEqual(result,Array.from({length:30},()=>[32]))
    await frame.locator('#pipeTest').screenshot({path:'shots/kart95-pipes.png'})
    assert.deepEqual(errors,[])
    console.log('PASS near and distant pipes in both packs')
    return
  }
  if(process.env.KART_FORMAT==='1'){
    await frame.selectOption('#format','3')
    await until(()=>state.settings.format===3)
    assert.ok(await frame.isDisabled('#start'))
    await frame.locator('.room-tab').nth(1).click()
    const boxes=await frame.evaluate(()=>['mirror','coinLine','driftTurbo'].map(id=>{
      const {width,height,right}=document.getElementById(id).getBoundingClientRect()
      return [width,height,right]
    }))
    assert.deepEqual(boxes[1],boxes[0])
    assert.deepEqual(boxes[1],boxes[2])
    assert.ok(boxes[1][0]>=24&&boxes[1][1]>=24)
    await frame.click('label:has(#coinLine) span')
    await until(()=>state.settings.coinLine)
    await frame.check('#doubleItems')
    await until(()=>state.settings.doubleItems)
    await shot('rules')
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.click('#fill')
    await until(()=>state.players.length===12)
    assert.deepEqual(state.players.map(p=>p.team),[1,2,3,1,2,3,1,2,3,1,2,3])
    await frame.locator('.room-tab').nth(0).click()
    await frame.selectOption('#format','1')
    await until(()=>state.settings.format===1)
    assert.ok(await frame.isHidden('#laps'))
    await shot('last-kart')
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.cutAt===1200)
    await frame.waitForFunction(()=>document.querySelector('#speed').textContent.includes('Karts'),null,{timeout:10000})
    await shot('grid')
    await host.waitForTimeout(7400)
    assert.ok(state.tick>0)
    await shot('knockout')
    await frame.waitForFunction(()=>document.querySelector('#speed').textContent.includes('11 Karts'),null,{timeout:26000})
    assert.equal(state.players.filter(p=>p.eliminated).length,1)
    assert.equal(state.cutAt,2100)
    assert.equal(new Set(state.players.map(p=>p.rank)).size,12)
    await shot('elimination')
    assert.deepEqual(errors,[])
    console.log('PASS team assignment, reserve switch, 12-driver elimination grid, HUD and launch')
    return
  }
  if(process.env.KART_TRANSITIONS==='1'){
    const {installPacks}=await import('../app/games/kart95/packs.mjs')
    const {makeRace}=await import('../app/games/kart95/race.mjs')
    const {raceFrame}=await import('../app/games/kart95/frame.mjs')
    const {victoryMs,tracks}=await import('../app/public/kart95/track.js')
    installPacks('app/kart95-packs',new Map())
    await frame.waitForFunction(()=>window.reportLobby&&window.viewerId!=null)
    const me=await frame.evaluate(()=>window.viewerId)
    let revision=100000,round=0
    for(const [mode,format,label] of [['race',0,'Zieleinlauf'],['race',2,'Teamsieg'],['race',3,'Teamsieg'],
      ['race',1,'Last Kart Driving'],['cup',0,'Cupsieg'],['series',0,'Seriensieg'],['trial',0,'Zeitfahren'],['arena',0,'Arena-Sieg']]){
      const arena=mode==='arena',trial=mode==='trial',board=mode==='cup'||mode==='series'
      const settings={mode,format,track:arena?tracks.findIndex(t=>t.arena):0,cc:1,laps:1,enabled:0,preset:'custom',seriesCount:2}
      const seats=Array.from({length:trial?1:4},(_,i)=>({id:i?'kart'+i:me,name:'Kart'+i,driver:i,profile:0,online:true}))
      const race=makeRace(seats,settings)
      race.tick=600
      const s={...raceFrame(race),round:++round,settings,phase:'running',hostId:me,heat:1}
      const send=()=>frame.evaluate(state=>window.reportSocket.dispatchEvent(new MessageEvent('message',
        {data:JSON.stringify({type:'state',state})})),{...s,revision:++revision})
      await send()
      await frame.waitForSelector('#screen[data-camera=drive]')
      await wait(120)
      s.phase='finished'
      for(const [i,p] of s.players.entries()){
        p.rank=i+1;p.points=15-i
        if(!arena&&format!==1)p.finish=10000+i*100
      }
      if(format>=2)s.teams=[{team:1,best:1,points:24}]
      if(format===1)s.players[0].survived=s.tick
      if(mode==='race'&&!format)s.players[0].rollAge=0
      if(board)s.cupBoard=s.players.map(p=>({id:p.id,points:0,place:p.rank}))
      s.report={round,elapsed:-victoryMs-(board?950:0),step:0,unlock:0,awards:[]}
      await send()
      if(board){
        await frame.waitForSelector('#between.cupScreen canvas')
        await frame.waitForFunction(()=>{
          const opacity=document.querySelector('#between').style.opacity
          return Number(opacity)>0&&Number(opacity)<1
        })
      }
      await frame.waitForFunction(()=>{
        const opacity=document.querySelector('#finishReel').style.opacity
        return Number(opacity)>0&&Number(opacity)<1
      })
      await frame.waitForSelector('#screen[data-camera=victory]')
      assert.equal(await frame.innerText('#reelTitle').then(t=>t.toLowerCase()),label.toLowerCase())
      await frame.waitForSelector('#race.winnerBackdrop')
      assert.ok(await frame.isHidden('#between'))
      assert.ok(await frame.isHidden('#finishReel'))
      assert.ok(await frame.isVisible('.lc-show.kartResults'))
      assert.deepEqual(errors,[])
      console.log('PASS closing shot and podium',mode,format)
    }
    return
  }
  if(process.env.KART_FEEDBACK==='1'){
    const {installPacks}=await import('../app/games/kart95/packs.mjs')
    const {finishAttack}=await import('./kart95-finish-attack.mjs')
    installPacks('app/kart95-packs',new Map())
    await frame.waitForFunction(()=>window.reportLobby&&window.viewerId!=null)
    const [packet]=finishAttack(0,false,40)
    const s=packet.state
    s.settings.preset='custom'
    s.revision=100000
    s.players[1].item=15
    s.objects.push({...s.objects[0],x:s.players[1].x+3,y:s.players[1].y+28,kind:17,lock:0,target:2,vx:0,vy:-1800})
    const update=async()=>{
      s.revision++
      await frame.evaluate(m=>{
        m.state.players[1].id=m.state.hostId=window.viewerId
        if(m.state.next)m.state.cup=m.state.players.map(p=>({id:p.id,points:0,wins:0,last:p.n}))
        window.reportSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(m)}))
      },packet)
    }
    await update()
    await frame.waitForFunction(()=>{
      const c=document.querySelector('#raceHud')
      const pixels=c.getContext('2d').getImageData(0,75,c.width,1).data
      const color=x=>Array.from(pixels.slice(x*4,x*4+3)).join()
      return color(c.width/2-94)==='255,87,65'&&color(c.width/2+2)==='80,204,255'
    })
    await shot('warnings')
    Object.assign(s.settings,{doubleItems:true,speedFx:true})
    Object.assign(s.players[1],{reserve:1,wake:54,team:1})
    await update()
    await frame.waitForFunction(()=>{
      const c=document.querySelector('#raceHud'),ctx=c.getContext('2d')
      return ctx.getImageData(c.width/2-67,4,32,19).data.some((v,i)=>i%4===0&&v>150)
    })
    await shot('reserve')
    Object.assign(s.players[1],{coinChanged:s.tick,coinDelta:-3,gained:2,swapAt:s.tick,itemReady:s.tick,
      horn:18,drift:true,spark:1,charge:510,star:120,reserveReady:s.tick})
    await update()
    await host.waitForTimeout(180)
    await shot('effects')
    Object.assign(s.players[1],{horn:0,drift:false,spark:0,star:0})
    s.objects=[]
    Object.assign(s.players[1],{winAge:180,finishTick:s.tick-180,finish:15000})
    s.players[0].s=90;s.players[2].s=42;s.players[3].s=43
    await update()
    await frame.waitForFunction(()=>document.querySelector('#follow').value==='3')
    assert.match(await frame.textContent('#watchTime'),/Kart3.*max\./)
    await frame.waitForSelector('#screen[data-camera=front]')
    await shot('tv-front')
    await frame.click('#tvCamera')
    await frame.waitForSelector('#screen[data-camera=drive]')
    await frame.click('#tvCamera')
    await frame.waitForSelector('#screen[data-camera=front]')
    await frame.selectOption('#follow','1')
    await frame.waitForSelector('#screen[data-camera=side]')
    await shot('duel-view')
    assert.equal(await frame.inputValue('#follow'),'1')
    await frame.click('#autoDuel')
    await frame.waitForFunction(()=>document.querySelector('#follow').value==='3')
    s.settings.mode='cup';s.next=true;s.nextMs=6500;s.attempts=null;s.cup=[]
    await update()
    await frame.waitForSelector('#heatTimer')
    assert.match(await frame.textContent('#heatTimer'),/Start in [67] s/)
    s.settings.mode='race';s.next=false;s.phase='finished'
    s.report={round:1,elapsed:-3200,step:0,unlock:0,awards:[]}
    for(const p of s.players)p.finish=15000+p.rank*500
    s.players.find(p=>p.rank===2).finish=15533
    await update()
    await frame.waitForSelector('#screen[data-camera=victory]')
    await host.waitForTimeout(1380)
    await shot('finish-reel')
    assert.ok(await frame.isVisible('#finishReel'))
    await frame.waitForSelector('#skipReport')
    assert.ok(await frame.isHidden('#finishReel'))
    s.report.elapsed=90000
    await update()
    await frame.waitForSelector('.finishPhoto')
    await frame.waitForSelector('#kartFestivities')
    const overlay=await frame.waitForSelector('.lc-show.kartResults')
    assert.equal(await overlay.evaluate(el=>getComputedStyle(el,'::before').opacity),'0.75')
    const winner=frame.locator('#race.winnerBackdrop #screen')
    const first=await winner.evaluate(el=>el.toDataURL())
    await host.waitForTimeout(800)
    assert.notEqual(await winner.evaluate(el=>el.toDataURL()),first)
    await shot('festivities')
    assert.match(await frame.textContent('.finishPhoto'),/0,033 s/)
    assert.equal(await frame.locator('.finishPhoto canvas').count(),2)
    assert.deepEqual(errors,[])
    console.log('PASS dual threat HUD, spectator camera, driver selection, cup countdown and finish photo')
    return
  }
  if(process.env.KART_REMATCH==='1'){
    await frame.selectOption('#laps','1')
    await frame.selectOption('#cc','3')
    await frame.locator('.room-tab').nth(1).click()
    await frame.check('#coinLine')
    await until(()=>state.settings.coinLine&&state.settings.cc===3&&state.settings.laps===1)
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.click('#add')
    await until(()=>state.players.length>=2)
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.line)
    const {round,settings,players}=state
    await frame.waitForSelector('#skipReport',{timeout:175000})
    await frame.click('#skipReport')
    if(state.report.awards.length)await frame.click('#finishReport')
    await frame.waitForSelector('#again')
    await shot('rematch')
    await frame.click('#again')
    await until(()=>state.phase==='running'&&state.round>round)
    assert.deepEqual(state.settings,settings)
    assert.deepEqual(state.players.map(p=>p.driver),players.map(p=>p.driver))
    assert.ok(await frame.isHidden('#results'))
    assert.deepEqual(errors,[])
    console.log('PASS coin line and one-click rematch with real readiness')
    return
  }
  if(process.env.KART_CIRCUIT==='1'){
    const panel=await frame.evaluate(async()=>{
      const {course,allItems,pickups}=await import('./track.js')
      const {view,artImage}=await import('./view.js')
      const el=document.createElement('canvas')
      el.style.cssText='position:fixed;width:960px;height:540px;visibility:hidden'
      document.body.append(el)
      let sample
      for(const index of [48,68,88])for(const mirror of [false,true]){
        const road=course(index,mirror),art=road.art,draw=view(el,road,allItems)
        await Promise.all(['ground','background','turns','drivers','sprites','coinArt','propArt','panelArt','pipeArt'].filter(key=>art[key]).map(key=>artImage(art[key]).decode()))
        const item=pickups(road,allItems)[0]
        const pos=index===48?{x:item.x+25,y:item.y+(mirror?17:-17),dir:(mirror?-1:1)*Math.PI*.75}:
          {x:item.x,y:item.y+(mirror?-20:20),dir:mirror?Math.PI/2:-Math.PI/2}
        const p={...pos,n:1,driver:0,turn:0,online:true}
        const capture=available=>{
          draw({players:[p],available,objects:[],tick:200,signalTick:100},p,.5,0)
          return el.toDataURL()
        }
        capture('111')
        const on=capture('111'),off=capture('000'),again=capture('111')
        if(on===off||on!==again)throw Error('Floor panel state '+index+' '+mirror+' sizes='+[on.length,off.length,again.length])
        sample??=on
      }
      el.remove()
      return sample
    })
    require('node:fs').writeFileSync('shots/kart95-circuit-panel.png',Buffer.from(panel.split(',')[1],'base64'))
    await frame.selectOption('#world','super-circuit')
    await until(()=>state.settings.track===48)
    await frame.click('#track')
    for(const [pack,count,size] of [['classic',4,16],['horizons',4,16],['super-circuit',10,32]]){
      await frame.selectOption('#pack',pack)
      await frame.waitForFunction(({count,size})=>{
        const faces=[...document.querySelectorAll('#cupList button canvas')]
        return faces.length===count&&faces.every(c=>c.width===size&&c.height===size&&
          c.getContext('2d').getImageData(0,0,size,size).data.some((v,i)=>i%4===3&&v))&&
          new Set(faces.map(c=>c.toDataURL())).size===count
      },{count,size})
      assert.ok(await frame.locator('#cupList canvas').evaluateAll(faces=>faces.every(c=>{
        const row=c.parentElement.getBoundingClientRect(),icon=c.getBoundingClientRect()
        return icon.top>=row.top&&icon.bottom<=row.bottom
      })))
      await frame.locator('#cupList').screenshot({path:'shots/kart95-cups-'+pack+'.png'})
    }
    assert.equal(await frame.locator('#cupList button').count(),10)
    await frame.locator('#cupList button').nth(9).click()
    assert.equal(await frame.locator('#stages button').count(),4)
    await frame.locator('#cupList button').first().click()
    await frame.waitForTimeout(300)
    await shot('circuit')
    await frame.evaluate(()=>document.querySelector('#courses').close())
    await frame.locator('.room-tab').nth(1).click()
    await frame.click('#items')
    assert.equal(await frame.locator('#tiles button').count(),26)
    await frame.click('#none')
    await until(()=>!state.settings.enabled)
    for(let i=22;i<26;i++)await frame.locator('#tiles button').nth(i).click()
    await until(()=>state.settings.enabled===15*2**22)
    await shot('new-items')
    await frame.click('#done')
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.click('#fill')
    await until(()=>state.players.length===12)
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>=-120)
    await shot('circuit-grid')
    await until(()=>state.tick>0)
    await host.keyboard.down('ShiftLeft')
    await until(()=>state.players[0].v>10)
    await shot('circuit-race')
    await until(()=>state.tick>=100)
    const end=await frame.evaluate(async()=>{
      const {packs}=await import('./track.js')
      return packs.find(p=>p.id==='super-circuit').audio['gba-25'].loopEnd
    })
    await frame.waitForFunction(end=>window.audioLog.some(e=>e.audible&&e.loop&&Math.abs(e.end-end)<.001),end)
    await host.keyboard.up('ShiftLeft')
    assert.deepEqual(errors,[])
    console.log('PASS Super Circuit, 10 cups, four extra items and 12 karts')
    return
  }
  if(process.env.KART_DRIFT==='1'&&!world&&!packs){
    // Use the wide opening on Choco Island 1. Random bot contacts and
    // the outer wall of Mario Circuit can interrupt the third tier.
    await frame.click('#track')
    await frame.locator('#cupList button').nth(1).click()
    await frame.locator('#stages button').first().click()
    await frame.click('#confirmTrack')
    await until(()=>state.settings.track===5)
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>=0)
    await host.keyboard.down('ShiftLeft')
    await until(()=>state.players[0].v>=15)
    await host.keyboard.down('Space')
    await host.keyboard.down('a')
    for(const level of [1,2,3]){
      await until(()=>state.players[0].spark===level)
      await shot('drift-'+level)
    }
    await host.keyboard.up('Space')
    await until(()=>state.players[0].turboLevel===3)
    const release=state.tick
    assert.ok(!state.players[0].drift&&!state.players[0].spark)
    await until(()=>state.tick>=release+15)
    const p=state.players[0]
    assert.ok(!p.drift&&!p.spark&&!p.slide&&!p.lean&&!p.skid&&p.turbo>0)
    assert.equal(p.heading,p.dir)
    assert.ok(p.rack<0)
    await shot('drift-release')
    await host.keyboard.up('a')
    await host.keyboard.up('ShiftLeft')
    assert.deepEqual(errors,[])
    console.log('PASS three drift tiers and release with throttle and steering held')
    return
  }
  if(process.env.KART_GRAPHICS==='1'){
    assert.equal(await frame.inputValue('#graphics'),'deluxe')
    for(const profile of ['classic','enhanced','deluxe','ultra']){
      await frame.selectOption('#graphics',profile)
      assert.equal(await frame.evaluate(()=>localStorage.getItem('kart95.graphics')),profile)
      assert.equal(state.settings.graphics,undefined)
    }
    await shot('graphics')
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.click('#fill')
    await until(()=>state.players.length===12)
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>=-300)
    await frame.waitForSelector('#screen[data-camera=grid]')
    await shot('flyover')
    await until(()=>state.tick>=-147)
    await frame.waitForSelector('#screen[data-camera=drive]')
    await shot('startlamps')
    await until(()=>state.tick>0)
    await host.keyboard.down('ShiftLeft')
    await until(()=>state.tick>=107)
    await shot('ultra')
    await host.keyboard.up('ShiftLeft')
    assert.deepEqual(errors,[])
    console.log('PASS graphics, countdown and driving',await frame.getAttribute('#screen','data-renderer'))
    return
  }
  if(process.env.KART_WEATHER==='1'){
    await frame.locator('.room-tab').nth(1).click()
    await frame.click('#items')
    await frame.waitForFunction(()=>[...document.querySelectorAll('#tiles canvas')].every(c=>c.clientWidth%c.width===0))
    await shot('item-grid')
    await frame.click('#done')
    await frame.locator('.room-tab').nth(0).click()
    await frame.selectOption('#laps','8')
    await until(()=>state.settings.laps===8)
    await frame.selectOption('#weather','progressive')
    await until(()=>state.settings.weather==='progressive')
    await frame.locator('#room-page-0 .host-fold summary').click()
    for(const [index,choices] of [
      [21,['clear','dusk','night','random','progressive']],
      [41,['clear','rain','random']],[45,['clear']],[89,['clear','random']]
    ]){
      await frame.selectOption('#skyTrack',String(index))
      assert.deepEqual(await frame.locator('#localSky option').evaluateAll(a=>a.map(o=>o.value)),['inherit',...choices])
    }
    for(const [index,sky] of [[12,'snow'],[25,'sand'],[2,'clear'],[19,'clear'],[0,'rain-dusk'],[0,'rain']]){
      await frame.selectOption('#skyTrack',String(index))
      if(index===2||index===19)assert.deepEqual(await frame.locator('#localSky option').evaluateAll(a=>a.map(o=>o.value)),['inherit','clear'])
      await frame.selectOption('#localSky',sky)
      await until(()=>state.settings.skies?.[index]===sky)
    }
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.click('#fill')
    await until(()=>state.players.length===12)
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>12)
    assert.equal(state.settings.sky,'rain')
    assert.deepEqual(state.players.map(p=>p.rank).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10,11,12])
    await frame.waitForFunction(()=>!document.querySelector('#skyFx').hidden&&document.querySelector('#race').classList.contains('rom-hud'))
    await shot('rain')
    const checks=await frame.evaluate(async snapshot=>{
      const {paintWeather}=await import('./weather.js')
      const {course}=await import('./track.js')
      const {raceHud}=await import('./hud.js')
      const {artImage,view}=await import('./view.js')
      const {icon}=await import('./icons.js')
      const {explosionFrame}=await import('./race-art.js')
      const el=document.createElement('canvas'),layer=document.createElement('canvas')
      el.width=960;el.height=540
      el.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;visibility:hidden'
      document.body.append(el)
      const road=course(0,false),art=road.art
      const draw=view(el,road,0)
      await Promise.all(['ground','background','turns','sprites','coinArt','hudArt','projectileArt','panelArt'].map(k=>artImage(art[k]).decode()))
      await Promise.all(['victoryArt','finishArt'].map(k=>artImage(art[k]).decode()))
      const winner={...snapshot.players[0],driver:0,skin:null,rank:1,finish:4000,finishTick:240,winAge:0}
      const victory=age=>{
        winner.winAge=age
        draw({...snapshot,players:[winner],objects:[],available:'',tick:240+age,signalTick:240+age},winner,.5,5100)
        return el.getContext('2d').getImageData(365,320,230,177).data.join()
      }
      if(new Set([0,32,70,86].map(victory)).size!==4)throw Error('Missing orbit or victory sprite')
      const podium=el.cloneNode()
      podium.id='victoryTest'
      podium.style.visibility='visible';podium.style.zIndex='10000'
      podium.getContext('2d').drawImage(el,0,0)
      document.body.append(podium)
      const night={...snapshot,available:'',settings:{...snapshot.settings,sky:'night'},tick:340,signalTick:340}
      const driver=night.players[0]
      driver.camera=undefined
      const capture=()=>{
        draw(night,driver,.5,5100)
        return el.getContext('2d').getImageData(300,170,360,235).data.join()
      }
      const lit=capture()
      driver.dir+=Math.PI/2
      if(capture()===lit)throw Error('Headlights do not follow the driver')
      driver.dir-=Math.PI/2
      Object.assign(driver,{coinPickup:337,blooperLaunch:322,kartHit:334,hitSide:1})
      if(capture()===lit)throw Error('Missing race feedback')
      paintWeather(el,layer,night,340,road,driver)
      el.getContext('2d').drawImage(layer,0,0,el.width,el.height)
      el.id='nightTest'
      el.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:9999;filter:'+el.style.filter
      const preview=el.cloneNode()
      el.removeAttribute('id')
      preview.getContext('2d').drawImage(el,0,0)
      document.body.append(preview)
      el.style.visibility='hidden'
      const unique=new Set()
      for(const [sky,index] of [['sand',25],['snow',12],['night',0],['rain',0],['dusk',0],['rain-dusk',0],['rain-night',0]]){
        const scene={...night,settings:{...night.settings,sky}}
        draw(scene,driver,.5,5100)
        paintWeather(el,layer,scene,321,course(index,false))
        unique.add(el.toDataURL()+layer.toDataURL())
      }
      paintWeather(el,layer,{settings:{sky:'clear'}},321,road)
      if(!layer.hidden||el.style.filter)throw Error('Weather did not reset')
      const hud=document.createElement('canvas')
      hud.width=512;hud.height=280
      const p=snapshot.players[0]
      let boxes=0
      for(const item of [4,5,6,7]){
        const icons=new Set()
        for(const ammo of [1,2,3]){
          Object.assign(p,{item,ammo})
          raceHud(hud,road,{...snapshot,signalTick:111},p,item)
          icons.add(hud.getContext('2d').getImageData(224,8,64,40).data.join())
        }
        boxes+=icons.size
      }
      const focus={x:0,y:0,turn:0,dir:0,online:true,driver:0,profile:0}
      const render={tick:300,players:[],available:'',objects:[]}
      function sample(objects){
        draw({...render,objects},focus,.5,5000)
        return el.getContext('2d').getImageData(436,268,88,140).data.join()
      }
      let shells=0
      for(const kind of [3,5,6,17])shells+=new Set([2,6,10].map(age=>sample([{projectile:kind===3||kind===17,age,kind,x:10,y:0}]))).size
      function kartVisible(){
        draw(render,focus,.5,5000)
        const c=el.getContext('2d')
        const before=c.getImageData(390,412,180,90).data
        draw({...render,players:[focus]},focus,.5,5000)
        return c.getImageData(390,412,180,90).data.reduce((n,v,i)=>n+(v!==before[i]),0)
      }
      road.surface=()=>64
      const visible=kartVisible()
      road.surface=x=>x<0&&x> -3.2?128:64
      const covered=kartVisible()
      const spiny=icon(12,false).getContext('2d').getImageData(0,0,20,20).data
      const outline=new Uint32Array(spiny.buffer).filter(x=>x===0xff000000).length
      const blasts=new Set(Array.from({length:8},(_,i)=>explosionFrame(24-i*3).toDataURL()))
      el.remove()
      return [unique.size,boxes,shells,visible>0&&covered<visible/3,outline>10,blasts.size]
    },state)
    await frame.locator('#victoryTest').screenshot({path:'shots/kart95-victory.png'})
    await frame.locator('#victoryTest').evaluate(el=>el.remove())
    await frame.locator('#nightTest').screenshot({path:'shots/kart95-night-light.png'})
    assert.deepEqual(checks,[7,12,12,true,true,8])
    assert.deepEqual(errors,[])
    console.log('PASS 8 laps, course-specific weather and twelve-driver HUD')
    return
  }
  if(process.env.KART_3D==='1'){
    await frame.selectOption('#mode','trial')
    await until(()=>state.settings.mode==='trial')
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>=0)
    const display=await frame.evaluate(()=>{
      const el=document.querySelector('#screen')
      return [el.dataset.renderer,el.width,el.height]
    })
    assert.equal(display[0],'webgl2')
    assert.ok(display[2]>=540)
    await host.keyboard.down('w')
    const start=state.tick
    await until(()=>state.tick>=start+15)
    assert.equal(state.players[0].v,0)
    await host.keyboard.up('w')
    await host.keyboard.down('r')
    await until(()=>state.players[0].reverseSpeed>=96)
    await host.keyboard.up('r')
    await host.keyboard.down('ShiftLeft')
    await until(()=>state.players[0].v>14)
    await shot('gpu')
    await host.keyboard.up('ShiftLeft')
    assert.deepEqual(errors,[])
    console.log('PASS 3D, aim, reverse and throttle',display)
    return
  }
  if(process.env.KART_MODULES==='1'){
    await frame.selectOption('#world',{label:'Horizons'})
    await until(()=>state.settings.track===24)
    await frame.locator('.room-tab').nth(1).click()
    await frame.selectOption('#preset',{label:'Erweitert · 200 cc'})
    await until(()=>state.settings.preset==='extended')
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.selectOption('#field',{label:'Original · bis 8'})
    await until(()=>state.max===8)
    assert.equal(await frame.locator('#grid button').count(),8)
    assert.ok(await frame.isHidden('#skins'))
    await frame.selectOption('#field','extended')
    await frame.waitForFunction(()=>document.querySelectorAll('#grid button').length===47)
    await frame.locator('.room-tab').nth(1).click()
    await frame.selectOption('#preset','snes')
    await until(()=>state.settings.preset==='snes')
    await frame.waitForFunction(()=>document.querySelector('#items').textContent.includes('9 / 35'))
    assert.equal(await frame.inputValue('#laps'),'5')
    assert.equal(await frame.inputValue('#world'),'horizons')
    assert.equal(await frame.isChecked('#driftTurbo'),false)
    await frame.check('#mirror')
    await until(()=>state.settings.preset==='custom'&&state.settings.mirror)
    await frame.locator('.room-tab').nth(0).click()
    await frame.selectOption('#mode','arena')
    await until(()=>state.settings.track===44)
    await frame.selectOption('#world','classic')
    await until(()=>state.settings.track===20)
    await frame.waitForFunction(()=>document.querySelector('#balloons').value==='true')
    await shot('modules')
    assert.deepEqual(errors,[])
    console.log('PASS room options, packs, roster and gameplay presets')
    return
  }
  if(inkTest){
    await checkInk(frame)
    assert.deepEqual(errors,[])
    return
  }
  if(process.env.KART_ORBIT==='1'){
    const result=await frame.evaluate(async()=>{
      const {course,allItems}=await import('./track.js')
      const {view,artImage}=await import('./view.js')
      const el=document.createElement('canvas')
      el.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;visibility:hidden'
      document.body.append(el)
      const c=el.getContext('2d',{alpha:false}),drawImage=c.drawImage.bind(c)
      const marks=[]
      c.drawImage=(...args)=>{
        drawImage(...args)
        if(args.slice(-4).join(',')==='-1,-1,2,2'){
          const m=c.getTransform()
          marks.push([m.e,m.f,args[1]].join(','))
        }
      }
      let checks=0
      for(const track of [0,24])for(const mirror of [false,true]){
        const road=course(track,mirror,'race'),draw=view(el,road,allItems),art=road.art
        await Promise.all([art.ground,art.background,art.turns,art.drivers,art.sprites].map(url=>artImage(url).decode()))
        for(const item of [4,5,6,7]){
          function render(orbitSlots,orbitTick=100){
            marks.length=0
            const p={...road.at(20),s:20,n:1,driver:0,turn:0,online:true,item,orbitSlots,ammo:orbitSlots.length,orbitTick}
            draw({players:[p],available:'',objects:[],tick:99,signalTick:100},p,0,0)
            return marks.slice()
          }
          const full=render([0,1,2])
          if(new Set(full).size!==3)throw Error('missing orbit sprites '+JSON.stringify(full))
          const singles=[0,1,2].map(slot=>render([slot])[0])
          if(new Set(singles).size!==3||singles.some(mark=>!full.includes(mark)))throw Error('wrong single slot')
          for(const slots of [[0,1],[0,2],[1,2],[0],[1],[2]]){
            const left=render(slots)
            if(left.length!==slots.length||slots.some(i=>!left.includes(singles[i])))throw Error('orbit jump')
            checks++
          }
          if(render([0,1,2],101).join()===full.join())throw Error('orbit stuck between packets')
        }
      }
      el.remove()
      return checks
    })
    assert.equal(result,96)
    assert.deepEqual(errors,[])
    console.log('PASS rendered orbit positions',result)
    return
  }
  if(process.env.KART_ROCKET==='1'){
    const {replays}=await import('./kart95-rocket-network.mjs')
    const result=await frame.evaluate(async traces=>{
      const {raceTimeline}=await import('./prediction.js')
      const {course}=await import('./track.js')
      let checks=0,max=0
      for(const {settings,keys,packets,positions} of traces){
        const road=course(settings.track,settings.mirror,settings.mode)
        const base=packets[0].tick
        const original=JSON.stringify(packets)
        for(const hz of [30,60,144]){
          const timeline=raceTimeline()
          const queue=[[0,0],[90,1],[95,1],[100,2],[150,3],[300,4]]
          for(let i=0;i<=hz*.4;i++){
            const now=i*1000/hz
            while(queue.length&&queue[0][0]<=now){
              const [at,n]=queue.shift()
              timeline.accept(packets[n],at)
            }
            const {players:[p],signalTick}=timeline.sample(now,road,0,keys)
            // The late update cannot rewind time. The 150 ms outage
            // freezes motion after six speculative steps until t=300.
            const t=now<90?now*.06:now<100?5.4:now<300?Math.min(15,now*.06):15+(now-300)*.06
            const n=Math.floor(t+1e-8),f=t-n
            const [x,y,rocket]=positions[n],next=positions[n+1]||positions[n]
            if(signalTick!==base+n||p.rocket!==rocket)throw Error('rocket timer '+settings.track+' '+signalTick)
            max=Math.max(max,Math.hypot(p.x-x-(next[0]-x)*f,p.y-y-(next[1]-y)*f))
            checks++
          }
          if(JSON.stringify(packets)!==original)throw Error('wire state modified')
        }
      }
      return {checks,max}
    },replays)
    console.log('Rocket browser replay',result)
    assert.ok(result.checks>0&&result.max<.001)
    assert.deepEqual(errors,[])
    return
  }
  if(attack){
    await checkAttack(frame)
    assert.deepEqual(errors,[])
    return
  }
  if(standings){
    const watch=await browser.newPage({viewport:{width:1280,height:800}})
    watch.on('pageerror',err=>errors.push(err.stack))
    watch.setDefaultTimeout(6000)
    await watch.addInitScript(recordLobby)
    await watch.goto(url.replace('127.0.0.1','localhost'))
    await watch.fill('#nick','Alex')
    await watch.click('#saveName')
    await watch.click('[data-game=kart95] .watch')
    await checkStandings(frame,false)
    await checkStandings(watch.frames()[1],true)
    assert.deepEqual(errors,[])
    return
  }
  function watchFish(page,cache){
    page.on('websocket',ws=>{
      if(ws.url().endsWith('/socket/kart95'))ws.on('framereceived',({payload})=>{
        const {state:s}=JSON.parse(payload)
        if(s?.tick>0&&s.swimmers&&cache.size<30)cache.set(s.tick,s.swimmers)
      })
    })
  }
  if(world==='classic'){
    // Look outwards from Rainbow Road's northern edge. Everything beyond
    // that edge must be empty, even when zoomed out or turning.
    const result=await frame.evaluate(async()=>{
      const {tracks,course}=await import('./track.js')
      const {view,artImage}=await import('./view.js')
      const level=tracks.findIndex(t=>t.name==='Rainbow Road')
      const el=document.createElement('canvas')
      el.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;visibility:hidden'
      document.body.append(el)
      const road=course(level),draw=view(el,road,0)
      await Promise.all([road.art.ground,road.art.background,road.art.turns,road.art.panelArt,road.art.sprites,road.art.coinArt].filter(Boolean).map(url=>artImage(url).decode()))
      const state={players:[],available:'',objects:[],tick:1}
      const focus={x:120,y:-204,dir:-Math.PI/2,driver:0,turn:0,online:true}
      const c=el.getContext('2d')
      const counts=[]
      for(const zoom of [0,.5,1]){
        draw(state,focus,zoom,0)
        const data=c.getImageData(0,220,el.width,72)
        counts.push(new Set(new Uint32Array(data.data.buffer)).size)
      }
      state.players=[focus]
      const samples=[]
      for(let i=0;i<8;i++){
        focus.dir+=.001
        focus.turn+=.1
        draw(state,focus,0,0)
        samples.push(c.getImageData(510,262,60,34).data.join())
      }
      el.remove()
      return [counts,new Set(samples).size]
    })
    assert.deepEqual(result,[[1,1,1],1])
  }
  if(process.env.KART_LIGHTNING==='1'){
    const sprites=await frame.evaluate(async index=>{
      const {course}=await import('./track.js')
      const {artImage}=await import('./view.js')
      const sheet=artImage(course(index,false,'race').art.crushArt)
      await sheet.decode()
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
      canvas.width=32;canvas.height=128
      ctx.drawImage(sheet,0,0)
      const bytes=ctx.getImageData(0,0,32,128).data
      const sizes=Array(8).fill(0),driver=[]
      for(let j=0;j<bytes.length;j+=4){
        if(!bytes[j+3])continue
        sizes[j>>11]++
        if(j<2048)driver.push([j>>2&31,j>>7,(bytes[j]>>3)<<11|(bytes[j+1]>>3)<<6|bytes[j+2]>>3])
      }
      return {sizes,driver}
    },world==='classic'?0:24)
    assert.ok(sprites.sizes.every(n=>n>0))
    assert.equal(sprites.driver.length,98)
    for(const [tick,x0,y0] of [[31,112,86],[43,112,85],[78,96,72],[146,122,84]]){
      const raw=require('node:fs').readFileSync('out/kart95-snes/pairs/'+world+'-crush-'+tick+'.raw')
      for(const [x,y,value] of sprites.driver){
        const row=y0+y+(tick===78&&x>=16?1:0)
        assert.equal(value,raw.readUInt16LE(8+2*(row*256+x+x0))&0xffdf,world+' pose '+tick+' '+x+','+y)
      }
    }
    console.log('PASS crush art',world,sprites.sizes)
    // Exercise the prediction path delivered by the built executable.
    // The effect arrives in a host snapshot. The client must continue
    // both the spin and the 28-step growth without further corrections.
    const ref=JSON.parse(require('node:fs').readFileSync('out/kart95-snes/lightning-'+world+'.json'))
    const records=ref.cases.find(c=>c.name==='still').frames.map(frame=>frame[0])
    const check=await frame.evaluate(async({index,k})=>{
      const {drive,course,lightningSize}=await import('./track.js')
      const {turnUnit}=await import('./physics.js')
      const road=course(index,false,'race'),dir=k[3]*turnUnit-Math.PI/2
      const p={driver:0,profile:0,x:(k[0]-512)*.4,y:(k[1]-512)*.4,
        v:0,dx:0,dy:0,force:k[12],dir,heading:dir,rack:0,held:0,online:true,
        coins:k[8],air:0,mini:1088,lightning:true,shockPending:true,shellLoss:true,
        spin:1,driftTurbo:false,side:0,s:0}
      return Array.from({length:1125},()=>{
        drive(p,0,road,1)
        return [p.mini,p.coins,p.lean,p.force,p.shellWait||0,lightningSize(p.lightningView||0)]
      })
    },{index:world==='classic'?0:24,k:ref.frames.at(-1)[0]})
    for(const [t,row] of check.entries()){
      const k=records[t],size=t<3?0:records[t-3][31]&0x7fc0
      assert.deepEqual(row,[k[26],k[8],k[27],k[12],k[32],size===64 ? .75 : size===128 ? .625 : 1])
    }
    console.log('PASS lightning prediction',world,check.length)
  }
  if(process.env.KART_BOO==='1'){
    // Use the packaged renderer and decoded track images. Compare the
    // stolen icon with the recorded 16 x 14 upper SNES item window.
    const result=await frame.evaluate(async index=>{
      const {course,stolenIcon,classicItems}=await import('./track.js')
      const {artImage,itemSprite,mapView,view}=await import('./view.js')
      const road=course(index,false,'race'),art=road.art
      const el=document.createElement('canvas')
      el.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;visibility:hidden'
      document.body.append(el)
      const draw=view(el,road,classicItems)
      await Promise.all([art.ground,art.background,art.turns,art.drivers,art.sprites,art.lakitu,art.blockArt,art.panelArt,art.matchArt,art.projectileArt,art.fishArt,art.warningArt,art.lavaArt,art.coinArt,art.stolenArt].filter(Boolean).map(url=>artImage(url).decode()))
      const icon=document.createElement('canvas'),c=icon.getContext('2d')
      icon.width=16;icon.height=14
      c.fillStyle='#000';c.fillRect(0,0,16,14)
      itemSprite(c,road,stolenIcon,0,0,16)
      const raw=c.getImageData(0,0,16,14).data,words=[]
      for(let i=0;i<raw.length;i+=4)words.push((raw[i]>>3)<<11|(raw[i+1]>>2)<<5|(raw[i+2]>>3))
      const q=road.world(art.start[0]/8,art.start[1]/8)
      const focus={...q,n:1,driver:0,dir:-Math.PI/2,turn:0,online:true}
      const other={...focus,n:2,driver:4,x:focus.x-6,y:focus.y-2,name:'P2'}
      const snap=(show,ghost)=>{
        const players=show?[focus,{...other,ghost}]:[focus]
        draw({players,available:'',objects:[],tick:1},focus,.5,0)
        mapView(c,road,players,focus)
        return [el.toDataURL(),icon.toDataURL()]
      }
      icon.width=350;icon.height=270
      const empty=snap(false,0),hidden=snap(true,1022),fade=snap(true,126),visible=snap(true,0)
      el.remove()
      return {words,road:hidden[0]===empty[0]&&fade[0]!==empty[0]&&visible[0]!==fade[0],
        map:hidden[1]===empty[1]&&visible[1]!==empty[1]&&fade[1]===visible[1]}
    },world==='classic'?1:25)
    const raw=require('node:fs').readFileSync('out/kart95-snes/pairs/'+world+'-boo-1-3.raw')
    const expected=Array.from({length:224},(_,j)=>raw.readUInt16LE(8+2*((7+(j>>4))*256+152+(j&15))))
    assert.deepEqual(result.words,expected)
    assert.ok(result.road&&result.map,'Boo visibility on road and map')
    console.log('PASS Boo icon and both visibility phases',world)
  }
  if(process.env.KART_CAMERA==='1'){
    // Render the same five full ticks at 60 and 120 samples/s. Compare
    // raw pixels at the common timestamps, including after a half-step.
    const timings=await frame.evaluate(async()=>{
      const {tracks,course,drive,GAS,LEFT,RIGHT,DRIFT}=await import('./track.js')
      const {view,artImage}=await import('./view.js')
      const {interpolateCamera}=await import('./camera.js')
      const el=document.createElement('canvas'),result=[]
      el.style.cssText='position:fixed;left:0;top:0;visibility:hidden'
      document.body.append(el)
      // Isolate readback so Chrome does not change rendering backends
      // between runs in response to repeated getImageData on the game.
      const copy=document.createElement('canvas'),c=copy.getContext('2d',{alpha:false,willReadFrequently:true})
  
      for(const mirror of [false,true]){
        const road=course(0,mirror,'trial'),draw=view(el,road,0)
        const art=road.art
        await Promise.all([art.ground,art.background,art.turns,art.drivers,art.sprites,art.lakitu,art.blockArt,art.panelArt,art.matchArt,art.projectileArt,art.fishArt,art.warningArt,art.lavaArt,art.coinArt].filter(Boolean).map(url=>artImage(url).decode()))
        const p={...road.world(art.start[0]/8,art.start[1]/8),profile:0,driver:0,dir:(mirror?1:-1)*Math.PI/2,
          v:0,coins:0,online:true,air:0,spin:0,s:0,side:0,driftTurbo:false,mirror}
        p.heading=p.dir
        const states=[]
        for(let i=1;i<=116;i++){
          drive(p,GAS|(i<=94?0:(mirror?RIGHT:LEFT)|DRIFT),road,1)
          if(i>=112)states.push({...p})
        }
        for(const [w,h] of [[800,600],[1280,720],[1920,1080],[2520,1080]])for(const zoom of [0,.5,1]){
          el.style.width=w+'px';el.style.height=h+'px'
          function paint(p,tick){
            draw({players:[p],tick,available:'',objects:[]},p,zoom,tick*1000/60)
            if(copy.width!==el.width||copy.height!==el.height){copy.width=el.width;copy.height=el.height}
            c.drawImage(el,0,0)
            return new Uint32Array(c.getImageData(0,0,el.width,el.height).data.buffer)
          }
          function equal(a,b){return a.length===b.length&&a.every((n,i)=>n===b[i])}
          const frames=states.map((p,i)=>paint(p,i+112))
          let common=0,between=0,first
          for(const [i,p] of states.entries()){
            if(i){
              const prev=states[i-1]
              const half=paint({...prev,camera:interpolateCamera(prev.camera,p.camera,.5)},111.5+i)
              if(!equal(half,frames[i-1])&&!equal(half,frames[i]))between++
            }
            const replay=paint(p,112+i)
            if(equal(replay,frames[i]))common++
            else if(!first){
              const j=replay.findIndex((v,k)=>v!==frames[i][k])
              first=[j%el.width,Math.floor(j/el.width),replay[j],frames[i][j],replay.filter((v,k)=>v!==frames[i][k]).length]
            }
          }
          result.push([w,h,zoom,mirror,el.width,el.height,common,between,first])
        }
      }
      el.remove()
      return result
    })
    for(const row of timings){
      const [w,h,zoom,mirror,width,height,common,between]=row
      const density=Math.min(4,Math.max(2,Math.ceil(h/270)))
      assert.equal(width,Math.round(270*w/h)*density)
      assert.equal(height,270*density)
      assert.equal(common,5,JSON.stringify(row))
      assert.equal(between,4,JSON.stringify(row))
    }
    assert.equal(timings.length,24)
    console.log('PASS camera 60/120 Hz sample sequences',timings.length)
  }
  if(process.env.KART_MAP_SYNC==='1'){
    const counts=await frame.evaluate(async()=>{
      const {tracks,course}=await import('./track.js')
      const {mapView,artImage}=await import('./view.js')
      const ctx=(w,h)=>{
        const c=document.createElement('canvas')
        c.width=w;c.height=h
        const g=c.getContext('2d',{willReadFrequently:true})
        g.imageSmoothingEnabled=false
        return g
      }
      const c=ctx(350,270)
      const counts={blocks:0,panels:0,rejoined:0}
      for(const [index,t] of tracks.entries()){
        if(!t.blockArt&&!t.panelArt)continue
        await Promise.all([t.ground,t.blockArt,t.panelArt].filter(Boolean).map(url=>artImage(url).decode()))
        for(const mirror of [false,true]){
          const road=course(index,mirror)
          const clear=(x,y)=>Math.hypot((x-64)*3.2-road.nodes[0].x,(y-64)*3.2*(mirror?-1:1)-road.nodes[0].y)>17
          // The layout stays legible when blocks break or a panel is spent.
          const render=shown=>{
            mapView(c,shown)
            return new Uint32Array(c.getImageData(0,0,350,270).data.buffer)
          }
          const base=render(road),ink=base.filter(n=>n>>>24)
          if(ink.length<500||ink.length>67000||new Set(ink.filter(n=>n>>>24===255)).size>500)
            throw Error('Invalid schematic '+t.name+' '+ink.length)
          function check(col,row,size,src,sx,sy,label,shown=road){
            if(render(shown).some((n,i)=>base[i]!==n))throw Error([index,t.name,mirror,label,col,row].join(' '))
          }
          if(t.blockArt){
            let found=false
            for(let i=0;i<16384;i++){
              const x=i%128,y=i>>7,p=road.world(x+.5,y+.5)
              if(![130,132].includes(road.surface(p.x,p.y))||!clear(x,y))continue
              for(const stage of [1,2,3,4]){
                road.breakBlock(i,stage)
                check(x,y,8,t.blockArt,(stage-1)*8,0,'stage '+stage)
                if(road.surface(p.x,p.y)!==t.blockTypes[stage-1])throw Error('wrong material')
              }
              const rejoined=course(index,mirror)
              rejoined.breakBlock(i,4)
              rejoined.breakBlock(i,2)
              check(x,y,8,t.blockArt,24,0,'rejoined',rejoined)
              if(rejoined.surface(p.x,p.y)!==t.blockTypes[3])throw Error('rejoined material')
              const next=course(index,mirror)
              check(x,y,8,t.ground,x*8,y*8,'fresh race',next)
              counts.rejoined++
              found=true;counts.blocks++;break
            }
            if(!found)throw Error('missing block '+t.name)
          }
          const panels=t.drops.filter(d=>d[2]),n=panels.findIndex(([x,y])=>clear(x,y))
          if(t.panelArt&&n>=0){
            const [x,y]=panels[n],bits=Array(t.drops.length).fill(1)
            bits[n]=0
            road.syncPanels(bits.join(''),true)
            check(x-1,y-1,16,t.panelArt,t.panelStyles[n]*16,0,'used')
            bits[n]=1
            road.syncPanels(bits.join(''),true)
            check(x-1,y-1,16,t.ground,(x-1)*8,(y-1)*8,'restored')
            counts.panels++
          }
        }
      }
      return counts
    })
    assert.equal(counts.blocks,22)
    assert.equal(counts.rejoined,22)
    assert.equal(counts.panels,96)
    console.log('PASS minimap',counts)
    if(process.env.KART_RESCUE!=='1')return
  }
  if(process.env.KART_RESCUE==='1'){
    const levels=await frame.evaluate(async()=>{
      const {tracks,course}=await import('./track.js')
      const {view,artImage}=await import('./view.js')
      const el=document.createElement('canvas')
      el.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;visibility:hidden'
      document.body.append(el)
      const checked=[]
      for(const [index,t] of tracks.entries()){
        if(!t.blockArt)continue
        await Promise.all([t.blockArt,t.ground,t.background,t.panelArt,t.sprites,t.coinArt].filter(Boolean).map(url=>artImage(url).decode()))
        for(const mirror of [false,true]){
          const road=course(index,mirror),draw=view(el,road,0)
          let i=0,point
          for(;i<16384;i++){
            point=road.world(i%128+.5,(i>>7)+.5)
            if(road.surface(point.x,point.y)>=130)break
          }
          if(i===16384)throw Error('No breakable tile in '+t.name)
          const state={players:[],available:'',objects:[],tick:1}
          // Sample from the unobstructed side of the block. Raised
          // walls otherwise hide the tile on Battle 3 and Rice Terrace 2.
          const inner=[1,2].some(n=>road.surface(point.x-3.2*n,point.y)===128)
          const focus={x:point.x+(inner?4:-4),y:point.y,dir:inner?Math.PI:0,turn:0,online:true}
          const c=el.getContext('2d')
          const samples=[]
          // Bridge cubes now fall continuously between the server's
          // 8-field tile updates. Sample the descent before it leaves view.
          for(const age of t.objectType===1?[-1,3,6,9,24]:[-1,0,8,16,24]){
            if(age>=0)road.breakBlock(i,1+(age>>3),100)
            state.tick=100+age
            draw(state,focus,.5,0)
            samples.push(c.getImageData(380,312,200,228).data.join())
          }
          if(new Set(samples).size<4||samples[0]===samples[4])throw Error('Block display '+t.name+' '+mirror+' '+new Set(samples).size)
          checked.push([t.name,mirror])
        }
      }
      el.remove()
      return checked
    })
    assert.equal(levels.length,22)
    console.log('PASS rendered breakable tiles',levels.length)

    await frame.selectOption('#mode','trial')
    await until(()=>state.settings.mode==='trial')
    await frame.click('#track')
    await frame.locator('#stages button').nth(2).click()
    await frame.click('#confirmTrack')
    await until(()=>state.settings.track===2)
    await frame.check('#automatic')
    await ready(host)
    await frame.click('#start')
    const kart=()=>state.players[0]
    await until(()=>kart().fall&&kart().rescue<245)
    await shot('fall')
    // The original abyss hoist starts above the viewport. The cloud
    // crosses the top of the visible frame in the last 34 steps.
    await until(()=>kart().rescue<29)
    await shot('lakitu')
    await until(()=>kart().rescue<12)
    await shot('lower')
    await until(()=>!kart().rescue&&kart().v>1)
    const romGrid=await frame.evaluate(async()=>!!(await import('./track.js')).tracks[2].start)
    if(romGrid){
      assert.deepEqual(state.broken,[504,503])
      assert.deepEqual(state.blockStages,[4,4])
    }
    else assert.equal(state.broken.length,1)
    assert.ok(kart().shield)
    console.log('PASS Ghost Valley fall and recovery')
    return
  }
  if(world&&process.env.KART_AUDIO_CHECK==='1'){
    const checked=await frame.evaluate(async id=>{
      const {packs}=await import('./track.js')
      const clips={...packs.find(p=>p.id===id).audio,fireball:{url:"./fire-flower.ogg"},horn:{url:"./super-horn.wav"}}
      const ctx=new OfflineAudioContext(2,1,32000)
      for(const [name,clip] of Object.entries(clips)){
        const res=await fetch(clip.url)
        const b=await ctx.decodeAudioData(await res.arrayBuffer())
        if(!b.getChannelData(0).some(v=>Math.abs(v)>.001)||clip.loopEnd>b.duration)
          throw Error('Invalid audio '+id+'/'+name)
      }
      return Object.keys(clips).length
    },world)
    assert.equal(checked,world==='super-circuit'?98:62)
    console.log('Decoded',world,checked)
    if(process.env.KART_AUDIO_ONLY==='1')return
  }
  async function driveLap(mode){
    const {parsePack}=await import('../app/games/kart95/packs.mjs')
    const {setExpansions,course,LEFT,RIGHT,GAS,BRAKE}=await import('../app/public/kart95/track.js')
    const {botKeys}=await import('../app/games/kart95/race.mjs')
    const source=path.join(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',world+'.kart95')
    setExpansions([parsePack(require('node:fs').readFileSync(source,'utf8')).pack])
    const road=course(0,false,mode)
    let last=-1,mask=0
    const kart=()=>state.players[0]
    const press=async keys=>{
      for(const [key,flag] of [['w',GAS],['s',BRAKE],['a',LEFT],['d',RIGHT]]){
        if((mask^keys)&flag)await host.keyboard[keys&flag?'down':'up'](key)
      }
      mask=keys
    }
    const timeout=Date.now()+65000
    while(kart().finish==null&&Date.now()<timeout){
      if(state.tick!==last){
        const p=kart()
        await press(botKeys({...p,bot:2,n:2},{road,tick:state.tick,settings:state.settings}))
        last=state.tick
      }
      await wait(6)
    }
    assert.ok(kart().finish,'finish line not reached '+JSON.stringify(kart()))
    const time=kart().finish
    await press(GAS|RIGHT)
    return {kart,time,press}
  }
  if(world&&process.env.KART_RUNOUT==='1'){
    // One real time trial. Steer from received snapshots through the
    // browser's normal keyboard input, including a held key after the line.
    const {clockText}=await import('../app/public/kart95/track.js')
    await frame.selectOption('#mode','trial')
    await until(()=>state.settings.mode==='trial')
    await frame.selectOption('#cc','1')
    await frame.selectOption('#laps','1')
    await frame.click('#track')
    await frame.selectOption('#pack',world)
    await frame.locator('#stages button').first().click()
    await frame.click('#confirmTrack')
    await until(()=>state.settings.track===(world==='classic'?0:24)&&state.settings.laps===1)
    await frame.uncheck('#automatic')
    await ready(host)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>=-2)
    const {kart,time,press}=await driveLap('trial')
    await until(()=>kart().finishAge>=90)
    await shot('finish-flag')
    await until(()=>kart().finishAge>=330)
    await shot('finish-table')
    const played=await frame.evaluate(()=>window.audioLog.filter(e=>e.audible&&!e.loop).map(e=>e.duration))
    const duration=world==='classic'?4.405:3.793
    assert.equal(played.filter(d=>Math.abs(d-duration)<.02).length,1,JSON.stringify(played))
    assert.equal(state.phase,'running')
    assert.equal(await frame.locator('#watch').isVisible(),false)
    await press(0)
    await until(()=>state.phase==='finished')
    assert.equal(kart().finishAge,390)
    assert.equal(kart().finish,time)
    assert.equal(clockText(kart().splits[0]),clockText(time))
    await frame.click('#skipReport')
    if(state.report.awards.length)await frame.click('#finishReport')
    await frame.click('#details')
    assert.equal(await frame.locator('#statistics table:last-child tbody td:last-child').textContent(),clockText(time))
    await frame.click('#statistics form button')
    await frame.click('#reportBack')
    await until(()=>state.phase==='lobby')
    assert.deepEqual(errors,[])
    console.log('PASS time trial, flag, splits, final time, lobby',world,clockText(time))
    return
  }
  const mario=frame.locator('#grid [data-driver="0"] canvas')
  const pose=()=>mario.evaluate(c=>c.toDataURL())
  await frame.waitForFunction(()=>document.querySelector('#grid canvas').getContext('2d').getImageData(0,0,44,40).data.some(v=>v))
  await wait(350)
  const front=await pose()
  await frame.locator('#grid [data-driver="1"]').focus()
  await wait(350)
  if(!packs)assert.notEqual(await pose(),front)
  await frame.locator('#grid [data-driver="0"]').click()
  await wait(350)
  assert.equal(await pose(),front)
  if(packs)assert.equal(await frame.locator('#grid > button').count(),8)
  await frame.locator('#grid button').nth(7).click()
  assert.ok(await frame.locator('#grid').evaluate(grid=>grid.scrollWidth<=grid.clientWidth+1))
  await shot('drivers')
  await until(()=>state.players[0].driver===7)
  await frame.selectOption('#cc','3')
  await frame.selectOption('#mode','cup')
  await frame.locator('.room-tab').nth(1).click()
  await frame.check('#mirror')
  await frame.locator('.room-tab').nth(0).click()
  await frame.click('#track')
  await frame.locator('#cupList button').nth(1).click()
  await shot('cups')
  await frame.click('#confirmTrack')
  await until(()=>state.settings.track===5&&state.settings.cc===3)
  await frame.selectOption('#mode',arena?'arena':'race')
  await until(()=>state.settings.mode===(arena?'arena':'race'))
  await frame.click('#track')
  assert.deepEqual(await frame.locator('#pack option').allTextContents(),
    packs?['Classic','Horizons']:['Classic','Horizons','Super Circuit','Deluxe'])
  if(world){
    await frame.selectOption('#pack',world)
    assert.equal(await frame.locator('#stages button').count(),arena?4:5)
    if(fish)await frame.locator('#cupList button').nth(2).click()
    if(rescue&&world==='horizons')await frame.locator('#cupList button').nth(2).click()
    await frame.locator('#stages button').nth(rescue?(world==='classic'?2:4):panels||fish&&world==='horizons'?1:0).click()
    await wait(300)
    await shot('packs')
  }else if(packs){
    await frame.selectOption('#pack','classic')
    assert.equal(await frame.locator('#cupList button').count(),4)
    await frame.selectOption('#pack','horizons')
    await frame.locator('#cupList button').last().click()
    assert.equal(await frame.locator('#stages button').count(),5)
    await frame.locator('#stages button').last().click()
    await shot('packs')
  }else await frame.locator('#cupList button').first().click()
  await frame.click('#confirmTrack')
  await until(()=>state.settings.track===(rescue?(world==='classic'?2:38):world?(world==='classic'?0:24)+(star?21:panels?1:arena?20:fish?world==='classic'?10:11:0):packs?39:0))
  if(arena&&process.env.KART_BALLOONS==='1'){
    await frame.selectOption('#balloons','true')
    await until(()=>state.settings.balloons)
    await frame.waitForFunction(()=>document.querySelector('#start').disabled)
    await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
    await frame.click('#fill')
    await until(()=>state.players.length===12)
    await ready(browser)
    await frame.click('#start')
    await until(()=>state.phase==='running'&&state.tick>=0)
    assert.equal(state.end,null)
    assert.ok(state.players.every(p=>p.balloons===3))
    await frame.waitForFunction(()=>document.querySelector('#timing').textContent.includes('3 Ballons'))
    await shot('balloons-'+world)
    assert.deepEqual(errors,[])
    console.log('PASS balloon arena',world,state.players.length)
    return
  }
  if(guest){
    await frame.locator('#grid > button[data-driver="21"]').waitFor()
    const catalog=guest==='catalog'||guest==='baby'
    if(catalog)await frame.locator('#grid > button[data-driver="42"]').waitFor()
    assert.ok([14,47].includes(await frame.locator('#grid > button').count()))
    const sprites=await frame.evaluate(async()=>{
      const {drawGuest}=await import('./view.js')
      const c=document.createElement('canvas').getContext('2d')
      const seen=new Set()
      for(let row=0;row<7;row++)for(let turn=0;turn<20;turn++){
        c.clearRect(0,0,32,32)
        drawGuest(c,16+Math.min(row,5),row===6?'ken':undefined,turn,0,0,32)
        const colors=new Uint32Array(c.getImageData(0,0,32,32).data.buffer)
        if(colors.filter(n=>n!==0).length<120)throw Error('Missing kart '+row+' / '+turn)
        if(row===1&&colors.filter(n=>n===0xff000000).length<20)throw Error('Kirby outline '+turn)
        if(turn===10)seen.add(c.canvas.toDataURL())
      }
      return seen.size
    })
    assert.equal(sprites,7)
    for(const [j,label] of ['Bomberman','Kirby','M. Bison','Blanka','Chun-Li','Ryu'].entries()){
      await frame.locator('#grid [data-driver="'+(16+j)+'"]').click()
      await frame.waitForFunction(name=>document.querySelector('#driverName').textContent===name,label)
    }
    await frame.click('[data-skin=ken]')
    await frame.waitForFunction(name=>document.querySelector('#driverName').textContent===name,'Ken')
    await until(()=>state.players[0].skin==='ken')
    await frame.waitForFunction(name=>document.querySelector('#driverName').textContent===name,'Ken')
    await shot('ken')
    if(guest==='ken'){
      await host.setViewportSize({width:390,height:844})
      await wait(250)
      await shot('mobile')
      assert.ok(await frame.locator('#driver').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      await host.setViewportSize({width:1280,height:800})
    }
    await frame.locator('[data-skin=""]').click()
    await frame.waitForFunction(name=>document.querySelector('#driverName').textContent===name,'Ryu')
    await frame.click('#skins [data-skin=ken]')
    await until(()=>state.players[0].skin==='ken')
    if(guest==='kirby')await frame.locator('#grid [data-driver="17"]').click()
    if(catalog){
      const count=await frame.evaluate(async()=>{
        const {catalogRows}=await import('./track.js')
        const {drawGuest}=await import('./view.js')
        const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
        const fronts=new Set()
        for(const [id,skin,code] of catalogRows)for(let f=0;f<20;f++){
          c.clearRect(0,0,40,40)
          drawGuest(c,id,skin,f,4,8,32)
          const pixels=new Uint32Array(c.getImageData(0,0,40,40).data.buffer)
          if(pixels.filter(v=>v).length<120||pixels[0]||!pixels.slice(-120).some(v=>v))throw Error(code+' / '+f)
          if(f===10)fronts.add(c.canvas.toDataURL())
        }
        return fronts.size
      })
      assert.equal(count,39)
      for(const driver of [8,9,10,11,12,13,15]){
        await frame.click('#grid [data-driver="'+driver+'"]')
        assert.equal(await frame.isHidden('#skins'),true)
      }
      for(const [id,skin,label] of [[0,'fire','Feuer-Mario'],[0,'hammer','Hammer-Mario'],[0,'metal','Metallmario'],
        [4,'fire','Feuer-Luigi'],[3,'aqua','Aqua-Koopa'],[3,'wings','Parakoopa'],[5,'red','Yoshi · Rot'],[5,'blue','Yoshi · Blau'],
        [5,'yellow','Yoshi · Gelb'],[41,'','Baby Luigi'],[42,'','Baby Mario'],[25,'','Samus · Blau'],
        [25,'red','Samus · Rot'],[25,'helmet','Samus · Helm']]){
        await frame.click('#grid [data-driver="'+id+'"]')
        if(skin)await frame.click('#skins [data-skin="'+skin+'"]')
        await frame.waitForFunction(name=>document.querySelector('#driverName').textContent===name,label)
        if(skin==='yellow')await shot('yoshi')
      }
      await host.setViewportSize({width:390,height:844})
      await wait(250)
      await shot('mobile')
      assert.ok(await frame.locator('#driver').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      await host.setViewportSize({width:1280,height:800})
      if(guest==='baby')await frame.click('#grid [data-driver="42"]')
    }
    await shot('guest')
    const [driver,skin]=({catalog:[25,'helmet'],baby:[42],kirby:[17]})[guest]||[21,'ken']
    await until(()=>state.players[0].driver===driver)
    assert.equal(state.players[0].skin,skin)
  }else if(world){
    await wait(350)
    await shot('drivers')
  }
  if(world){
    const second=await browser.newPage({viewport:{width:1280,height:800}})
    if(sync)await traceCorrections(second,true)
    if(star||contact)await second.addInitScript(monitorAudio)
    if(panels||contact)watchPanel(second,1)
    if(fish)watchFish(second,secondSchool)
    second.setDefaultTimeout(6000)
    second.on('pageerror',err=>errors.push(err.stack))
    await second.goto(url.replace('127.0.0.1','localhost'))
    await second.fill('#nick','Alex')
    await second.click('#saveName')
    await second.click('[data-game=kart95] .enter')
    await until(()=>state.players.length===2)
    const other=second.frames()[1]
    if(panels||contact){
      await other.click('#grid [data-driver="4"]')
      await until(()=>state.players[1].driver===4)
      await frame.click('#grid [data-driver="0"]')
      assert.equal(await frame.locator('#model').count(),0)
      assert.ok(await other.isDisabled('#driftTurbo'))
      assert.ok(await frame.isChecked('#driftTurbo'))
      await frame.locator('.room-tab').nth(1).click()
      await frame.uncheck('#driftTurbo')
      await until(()=>state.settings.driftTurbo===false)
      await other.waitForSelector('#driftTurbo:not(:checked)',{state:'attached'})
      await frame.check('#driftTurbo')
      await until(()=>state.settings.driftTurbo===true)
      await frame.locator('.room-tab').nth(0).click()
      await frame.selectOption('#cc',String(gpClass))
      await frame.check('#automatic')
      if(projectile||feather||star){
        await frame.locator('.room-tab').nth(1).click()
        await frame.click('#items')
        await frame.click('#none')
        await until(()=>state.settings.enabled===0)
        const slot=star?18:feather?17:2
        await frame.locator('#tiles button').nth(slot).click()
        await until(()=>state.settings.enabled===(1<<slot))
        await frame.click('#done')
      }
      if(contact){
        await other.check('#automatic')
        await frame.locator('.room-tab').nth(1).click()
        await frame.uncheck('#mirror')
        await until(()=>!state.settings.mirror)
      }
      if(duel){
        await frame.locator('.room-tab').nth(0).click()
        await frame.selectOption('#laps','1')
        await frame.uncheck('#automatic')
        await other.uncheck('#automatic')
        await until(()=>state.settings.laps===1)
      }
      await until(()=>state.players[0].driver===0&&state.settings.cc===gpClass)
      if(gp){
        await frame.locator('.room-tab').nth(0).click()
        await frame.selectOption('#mode','cup')
        await until(()=>state.settings.mode==='cup')
        await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
        for(let i=3;i<=8;i++){
          await frame.click('#add')
          await until(()=>state.players.length===i)
        }
        assert.deepEqual(state.players.map(p=>p.driver),[0,4,7,6,1,3,2,5])
        assert.equal(state.settings.track,world==='classic'?0:24)
      }
      await ready(browser)
      await host.bringToFront()
      await frame.click('#start')
      if(duel){
        const {clockText}=await import('../app/public/kart95/track.js')
        await until(()=>state.phase==='running'&&state.tick>=-2)
        const {kart,time,press}=await driveLap('race')
        await until(()=>kart().duelAge>=95)
        await shot('duel-win')
        await second.screenshot({path:'shots/kart95-'+world+'-duel-loss.png'})
        await press(0)
        for(const [i,client] of [frame,other].entries()){
          assert.equal(await client.locator('#watch').isVisible(),false)
          assert.equal(await client.locator('#slot').isVisible(),false)
          assert.equal(await client.locator('#rank').textContent(),(i+1)+' / 2')
          const frozen=(Math.round(time*10/166)+1)*166/10
          assert.equal(state.players[i].duelClock,frozen)
          assert.ok((await client.locator('#timing').textContent()).includes(clockText(frozen)))
        }
        await until(()=>state.phase==='finished')
        assert.deepEqual(state.players.map(p=>[p.rank,p.duelAge,p.duelTime,p.finish]),[[1,390,time,time],[2,390,time,null]])
        for(const client of [frame,other]){
          const played=await client.evaluate(()=>window.audioLog.filter(e=>e.audible&&!e.loop).map(e=>e.duration))
          assert.equal(played.filter(d=>Math.abs(d-10.842)<.02).length,1,JSON.stringify(played))
        }
        const shared=[...decisions[0].keys()].filter(t=>decisions[1].has(t))
        assert.ok(shared.length>30)
        for(const t of shared)assert.deepEqual(decisions[0].get(t),decisions[1].get(t))
        await frame.click('#skipReport')
        if(state.report.awards.length)await frame.click('#finishReport')
        await frame.click('#details')
        assert.deepEqual(await frame.locator('#statistics table:last-child tbody td:last-child').allTextContents(),[clockText(time),'–'])
        await frame.click('#statistics form button')
        await frame.click('#reportBack')
        await until(()=>state.phase==='lobby')
        assert.deepEqual(errors,[])
        console.log('PASS two-client finish',world,clockText(time),shared.length,'paired snapshots and audio')
        return
      }
      if(contact){
        if(launch){
          await until(()=>state.phase==='running')
          await host.keyboard.down('ShiftLeft')
        }
        if(gp){
          await until(()=>state.phase==='running'&&state.tick>=-215)
          assert.equal(await frame.locator('#lights').textContent(),'Startampel')
          assert.equal(await frame.locator('#signal').textContent(),'')
          await shot('signal')
        }
        if(bothBoost){
          // Aim inside the -128..-121 window. A 49 ms broadcast followed
          // by a polling delay can otherwise miss either end of it.
          await until(()=>countdown?.tick>=-148)
          const target=countdown.at+(-126-countdown.tick)*1000/60
          await wait(Math.max(0,target-performance.now()))
          await Promise.all([host.keyboard.down('ShiftLeft'),second.keyboard.down('ShiftLeft')])
        }
        await until(()=>state.phase==='running'&&state.tick>=86)
        if(rescue){
          await until(()=>state.broken.length>0)
          await until(()=>state.players.every(p=>p.fall?.abyss))
          await until(()=>state.players[1].rescue<150)
          assert.deepEqual([...state.broken].sort((a,b)=>a-b),world==='classic'?[503,504,505,506]:[4,5,6,7])
          assert.deepEqual(state.blockStages,[4,4,4,4])
          await until(()=>state.players[1].rescue<=16)
          for(const client of [frame,other])assert.ok(await client.evaluate(()=>window.liftDraws>0),'visible Lakitu and line')
          await second.screenshot({path:'shots/kart95-'+world+'-sync-lift.png'})
          await until(()=>state.players.every(p=>!p.rescue&&p.v>1))
          const release=state.tick
          await until(()=>state.tick>=release+24)
          assert.ok(state.players.every(p=>p.shield>0&&!p.rescue))
          await checkCorrections([frame,other])
          assert.deepEqual(errors,[])
          console.log('PASS synchronized blocks, fall and release',world,release)
          return
        }
        if(sync&&gp)await checkCorrections([frame,other])
        for(const client of [frame,other]){
          const played=await client.evaluate(()=>window.audioLog.filter(e=>e.audible&&!e.loop).map(e=>e.duration))
          const duration=gp?6.835:3.294
          assert.equal(played.filter(d=>Math.abs(d-duration)<.02).length,1,JSON.stringify(played))
        }
        const shared=[...starts[0].keys()].filter(t=>starts[1].has(t))
        for(const t of shared)assert.deepEqual(starts[0].get(t),starts[1].get(t))
        const during=shared.filter(t=>t>=0&&t<37)
        assert.ok(during.length>=3&&shared.some(t=>t< -60))
        if(bothBoost){
          await Promise.all([host.keyboard.up('ShiftLeft'),second.keyboard.up('ShiftLeft')])
          const revs=shared.filter(t=>t<0&&t>=-140).map(t=>[t,...starts[0].get(t).slice(0,2).map(p=>p.revs)])
          const first=revs.find(([t,a,b])=>a>256||b>256)
          console.log('GP throttle',world,first,revs.at(-1))
          assert.ok(during.some(t=>starts[0].get(t).slice(0,2).every(p=>p.boost>0)),JSON.stringify(revs))
          assert.ok(shared.some(t=>t>=24&&t<30&&starts[0].get(t).slice(0,2).every(p=>p.coins===4)))
        }else assert.ok(during.every(t=>starts[0].get(t).every(p=>!p.boost)))
        if(gp){
          const data=JSON.parse(require('node:fs').readFileSync('out/kart95-snes/gp-pair-'+(gpClass===2?'fast-':'')+world+'.json','utf8'))
          const run=data.runs.find(r=>r.driver===0&&r.cc===gpClass&&r.name===(bothBoost?'4-both':'4-zero'))
          const samples=shared.filter(t=>t>=0&&t<80)
          assert.ok(samples.length>=10&&samples.some(t=>t>70))
          let max=0
          for(const t of samples){
            const field=starts[0].get(t)
            assert.deepEqual(field.map(p=>p.driver),[0,4,7,6,1,3,2,5])
            assert.deepEqual(field.map(p=>p.gridRank),[8,7,6,5,4,3,2,1])
            assert.deepEqual(field.map(p=>p.rank),run.rank[t].map(v=>v[0]))
            for(const [i,[x,y]] of [...run.frames[t-data.first],...run.rivals[t]].entries()){
              const p=field[i],e=Math.hypot(p.x/.4+512-x,p.y/.4+512-y)
              // Broadcast rounds each world coordinate to 0.0001.
              // Recover the 1/256 map-pixel grid from the wire value.
              const map=v=>Math.round((v/.4+512)*256)/256
              assert.deepEqual([map(p.x),map(p.y)],[x,y],JSON.stringify({t,i,e}))
              if(i<2){
                const record=run.frames[t-data.first][i]
                assert.equal(p.coins,record[15])
                assert.equal(p.boost,record[13]===16?record[14]:0)
                assert.ok(Math.abs(p.v-record[2]*26/912)<.000051)
              }
              max=Math.max(max,e)
            }
          }
          assert.ok(max<=Math.SQRT2*.00005/.4+1e-8)
          for(const client of [frame,other]){
            const hud=await client.evaluate(()=>{
              const race=document.querySelector('#race')
              const canvas=document.querySelector('#raceHud'),rank=document.querySelector('#rankFx')
              const ink=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v).length
              return [race.classList.contains('rom-hud'),ink(canvas),ink(rank),getComputedStyle(rank).mixBlendMode]
            })
            assert.ok(hud[0]&&hud[1]>900&&hud[2]>35&&hud[3]==='plus-lighter',JSON.stringify(hud))
          }
          await shot((bothBoost?'gp-boost':'gp')+(gpClass===2?'-150':''))
          const rejected=await frame.evaluate(()=>{
            const old=JSON.parse(window.waitingRoom)
            if(!(old.state.revision<window.lastRevision))return false
            for(const revision of [old.state.revision,window.lastRevision]){
              old.state.revision=revision
              window.kartSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(old)}))
              if(document.querySelector('#race').hidden)return false
            }
            return true
          })
          assert.ok(rejected,'stale or duplicate snapshot replaced the race')
          // Feed a local solo rank-out snapshot. Intercept confirmation
          // so this UI check never changes the running two-player race.
          const prompt=await frame.evaluate(s=>{
            const socket=window.kartSocket,send=socket.send,events=[]
            socket.send=raw=>events.push(JSON.parse(raw))
            const p=s.players.find(q=>q.id===s.hostId)
            p.finish=12345;p.gpAge=500;p.gpOut=true
            p.gpDecision={start:3,remaining:3,ready:false}
            s.revision=window.lastRevision+100
            const show=()=>socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'state',state:s})}))
            const button=document.querySelector('#rankOutConfirm')
            show()
            const early=button.hidden
            p.gpDecision.ready=true
            s.revision++;show()
            const visible=button.getBoundingClientRect().width>0
            window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',repeat:true}))
            window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter'}))
            button.click()
            socket.send=send
            return {early,visible,events,label:button.textContent}
          },state)
          assert.ok(prompt.early&&prompt.visible&&prompt.label.includes('Erneut starten'))
          assert.deepEqual(prompt.events,Array.from({length:2},()=>({type:'confirmRankOut',round:state.round})))
          // Feed a controlled tie to the actual intermission UI after
          // the live driving comparison. Never send it to the server.
          const standings=await frame.evaluate(s=>{
            s.next=true
            s.attempts=null
            s.retry=false
            s.revision=window.lastRevision+1000
            const points=[43,30,30,30,36,24,17,0]
            const last=[null,4,3,7,1,2,5,6]
            s.cup=s.players.map((p,i)=>{
              p.name='Seat'+i
              p.points=points[i]
              p.dnf=i===0
              p.rank=last[i]
              return {id:p.id,points:p.points,last:last[i],wins:Number(i===3)}
            })
            function show(){
              window.kartSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'state',state:s})}))
              const box=document.querySelector('#between')
              if(box.hidden)return []
              return box.textContent.split('\n').filter(line=>line.startsWith('Seat'))
            }
            const lan=show()
            s.revision++
            s.attempts=3
            s.cup.reverse()
            return [lan,show()]
          },state)
          assert.deepEqual(standings[0],['Seat4   36','Seat3   30','Seat2   30','Seat1   30',
            'Seat5   24','Seat6   17','Seat7   0','Seat0   43 · DNF'])
          assert.deepEqual(standings[1].map(line=>line.slice(0,5)),[7,6,5,4,3,2,1,0].map(i=>'Seat'+i))
          assert.deepEqual(errors,[])
          console.log('PASS synchronized GP field',world,gpClass,shared.length,'ROM samples',samples.length,'max deviation',max)
          return
        }
        if(launch){
          await host.keyboard.up('ShiftLeft')
          assert.ok(shared.some(t=>t<0&&starts[0].get(t)[0].overrev))
          assert.ok(during.every(t=>{
            const [a,b]=starts[0].get(t)
            return a.overrev&&a.force===.75&&!b.overrev&&(t===0||b.v>a.v)
          }))
          assert.ok(shared.some(t=>t>38&&!starts[0].get(t)[0].overrev))
          assert.deepEqual(errors,[])
          console.log('PASS synchronized early and automatic starts',world,shared.length)
          return
        }
        assert.ok(during.every(t=>starts[0].get(t).every(p=>!p.overrev)))
        await Promise.all([host.keyboard.down('d'),second.keyboard.down('a')])
        await until(()=>state.players.every(p=>p.coinLoss>0))
        await Promise.all([host.keyboard.up('d'),second.keyboard.up('a')])
        await until(()=>state.players[0].coinLoss<39)
        await shot('collision')
        await until(()=>state.players.every(p=>!p.coinLoss))
        if(sync)await checkCorrections([frame,other])
        const common=[...observed[0].keys()].filter(t=>observed[1].has(t))
        for(const tick of common)assert.deepEqual(observed[0].get(tick),observed[1].get(tick))
        const frames=common.map(t=>observed[0].get(t))
        for(const tick of common)assert.deepEqual(placed[0].get(tick),placed[1].get(tick))
        const objects=common.map(t=>placed[0].get(t))
        assert.ok(objects.every(os=>os.length===(world==='classic'?1:2)&&os.every(o=>o.kind===3)))
        assert.ok(new Set(objects.map(os=>os[0].x+','+os[0].y)).size>10)
        assert.ok(frames.every(ps=>ps.every(p=>p.camera?.length>=4&&p.camera.every(Number.isFinite))))
        assert.ok(frames.some(ps=>ps.every(p=>p.bump>0)))
        assert.ok(frames.some(ps=>ps.every(p=>p.coins===2&&p.coinLoss>0)))
        assert.ok(frames.some(ps=>ps.every(p=>p.coins===2&&!p.coinLoss)))
        assert.deepEqual(errors,[])
        console.log('PASS synchronized contact, coin arc and recovery',world,common.length)
        return
      }
      if(star){
        await until(()=>state.phase==='running'&&state.players[0].item===19)
        await host.keyboard.press('e')
        await until(()=>state.players[0].star>0)
        await shot('star')
        await until(()=>state.players[0].hits===1&&state.players[1].shellSpin)
        await until(()=>state.tick-state.starMusic?.tick>=85)
        // The listener who did not pick up the star unmutes midway.
        await other.click('#sound')
        assert.equal(await other.textContent('#sound'),'Ton aus')
        await other.click('#sound')
        assert.equal(await other.textContent('#sound'),'Ton an')
        await until(()=>!state.players[0].star)
        if(sync)await checkCorrections([frame,other])
        await until(()=>[...placed[0].keys()].some(t=>placed[0].get(t)[0].star===0&&placed[1].has(t)))
        const common=[...placed[0].keys()].filter(t=>placed[1].has(t)&&placed[0].get(t)[0].star!=null)
        for(const t of common)assert.deepEqual(placed[0].get(t),placed[1].get(t))
        const frames=common.map(t=>placed[0].get(t))
        assert.ok(frames.some(([a,b])=>a.star&&a.hits===1&&b.shellSpin))
        assert.ok(frames.some(([a,b])=>!a.star&&a.hits===1&&!b.shellSpin))
        assert.equal(new Set(frames.filter(([p])=>p.star).map(([p])=>p.starPalette)).size,8)
        assert.deepEqual(errors,[])
        for(const view of [frame,other]){
          const changes=await view.evaluate(async id=>{
            const {packs}=await import('./track.js')
            const {arena,star}=packs.find(p=>p.id===id).audio
            return window.audioLog.filter(c=>c.loop&&c.audible&&[arena.loopEnd,star.loopEnd].includes(c.end))
              .map(c=>[c.end===arena.loopEnd?'arena':'star',c.offset])
          },world)
          console.log('Music',world,JSON.stringify(changes))
          assert.deepEqual(changes.map(c=>c[0]),view===frame?['arena','star','arena']:['arena','star','star','arena'])
          assert.ok(changes[1][1]<.3)
          if(view===other)assert.ok(changes[2][1]>=1.2)
          assert.ok(changes.at(-1)[1]<.3)
        }
        console.log('PASS synchronized star, ram, spin and expiry',world,common.length)
        return
      }
      if(feather){
        await until(()=>state.phase==='running'&&state.players[0].item===18)
        await host.keyboard.press('e')
        await until(()=>state.players[0].hopZ>3000)
        await shot('feather')
        await until(()=>!state.players[0].air&&!state.players[0].featherView)
        const common=[...placed[0].keys()].filter(t=>placed[1].has(t)&&placed[0].get(t).feather!=null)
        const frames=common.map(t=>placed[0].get(t))
        for(const t of common)assert.deepEqual(placed[0].get(t),placed[1].get(t))
        assert.ok(frames.some(f=>f.hopV>0&&f.air===f.feather))
        assert.ok(frames.some(f=>f.hopZ>3900&&f.featherView?.[0]>50&&f.faceOffset))
        assert.ok(frames.some(f=>f.hopV<0&&f.air===f.feather))
        assert.ok(frames.some(f=>!f.air&&!f.hopZ&&!f.hopV))
        assert.deepEqual(errors,[])
        console.log('PASS synchronized feather and landing',world,common.length)
        return
      }
      if(projectile){
        await until(()=>state.phase==='running'&&state.players[0].item===3)
        await host.keyboard.down('e')
        await until(()=>state.players[0].trailing)
        await host.keyboard.up('e')
        await until(()=>state.objects.some(o=>o.projectile&&o.age>=8))
        await shot('projectile')
        const common=()=>[...placed[0].keys()].filter(t=>placed[0].get(t).length&&placed[1].has(t))
        await until(()=>common().length>=5)
        for(const tick of common())assert.deepEqual(placed[0].get(tick),placed[1].get(tick))
        const shots=common().map(t=>placed[0].get(t)[0])
        assert.ok(shots.every(o=>o.kind===3&&o.owner===1&&Number.isFinite(o.viewY)))
        assert.ok(new Set(shots.map(o=>o.py)).size>=4)
        assert.deepEqual(errors,[])
        console.log('PASS synchronized green shell',world,common().length)
        return
      }
      await until(()=>state.phase==='running'&&state.players[0].pending)
      await shot('roulette')
      await until(()=>state.players[0].item)
      await shot('panel')
      await until(()=>[...observed[0].keys()].some(t=>observed[1].has(t)&&observed[0].get(t).item))
      const common=[...observed[0].keys()].filter(t=>observed[1].has(t))
      const samples=common.map(t=>observed[0].get(t))
      for(const tick of common)assert.deepEqual(observed[0].get(tick),observed[1].get(tick))
      assert.ok(samples.some(a=>a.roll>0&&a.shown&&a.hudItem))
      assert.ok(samples.some(a=>a.flash>0&&a.shown))
      assert.ok(samples.some(a=>a.item&&a.item===a.hudItem&&a.available.includes('0')))
      assert.ok(await frame.locator('#power').evaluate(el=>el.getContext('2d').getImageData(0,0,20,20).data.some(v=>v)))
      assert.deepEqual(errors,[])
      console.log('PASS synchronized panel, roulette, flash and ready item',world,common.length)
      return
    }
    const yoshi='#grid [data-driver="5"]'
    await other.click(yoshi)
    await frame.waitForSelector(yoshi+':disabled')
    assert.equal(await frame.isDisabled(yoshi),true)
    assert.match(await frame.getAttribute(yoshi,'title'),/Alex/)
    await shot('taken')
    await other.click('#grid [data-driver="1"]')
    await frame.waitForSelector(yoshi+':enabled')
    assert.equal(await frame.isDisabled(yoshi),false)
  }
  await frame.locator('#room-page-2').scrollIntoViewIfNeeded()
  await frame.click('#fill')
  await until(()=>state.players.length===state.max)
  assert.equal(state.max,packs?8:12)
  assert.equal(new Set(state.players.map(p=>p.driver)).size,state.max)
  await frame.locator('.room-tab').nth(1).click()
  await frame.check('#mirror')
  await until(()=>state.settings.mirror)
  await frame.locator('.room-tab').nth(0).click()
  if(!arena)await frame.selectOption('#laps','1')
  await frame.locator('.room-tab').nth(1).click()
  await frame.click('#items')
  if(guest){
    await frame.locator('#itemCredit').waitFor()
    await shot('smw')
  }
  const snes=state.settings.enabled
  assert.equal(await frame.textContent('#active'),'9 / 26')
  await frame.click('#all')
  await until(()=>state.settings.enabled===2**35-1)
  await frame.click('#classicItems')
  await until(()=>state.settings.enabled===snes)
  await frame.click('#none')
  await until(()=>state.settings.enabled===0)
  await frame.locator('#tiles button').nth(6).click()
  await until(()=>state.settings.enabled===64)
  await shot('items')
  await frame.click('#done')
  await ready(browser)
  await shot('setup')
  await frame.click('#start')
  await until(()=>state.phase==='running')
  await shot('start')
  await host.keyboard.down('ShiftLeft')
  await until(()=>state.players[0].v>14)
  if(fish){
    await until(()=>[...firstSchool.keys()].filter(k=>secondSchool.has(k)).length>=2)
    const shared=[...firstSchool.keys()].filter(k=>secondSchool.has(k))
    for(const k of shared)assert.deepEqual(firstSchool.get(k),secondSchool.get(k))
    assert.notDeepEqual(firstSchool.get(shared[0]),firstSchool.get(shared.at(-1)))
    assert.ok(Object.values(state.swimmers).every(group=>group.length===4))
    console.log('PASS synchronized fish',world,shared.length)
  }
  await shot('race')
  if(world){
    const {clips,menu,theme}=await frame.evaluate(async index=>{
      const {packs,tracks,cupFor}=await import('./track.js')
      const bank=packs.find(pack=>pack.id===cupFor(index).pack).audio
      return {clips:window.audioLog,menu:bank.menu.loopEnd,theme:bank[tracks[index].music].loopEnd}
    },state.settings.track)
    assert.ok(clips.some(c=>c.loop&&c.end===menu&&c.audible),'menu audio')
    assert.ok(clips.some(c=>c.loop&&c.end===theme&&c.audible),'track audio')
    assert.ok(clips.some(c=>c.loop&&c.duration<2&&c.audible),'engine audio')
    assert.ok(clips.some(c=>!c.loop&&c.audible),'sound effect')
    assert.ok(clips.every(c=>c.end<=c.duration))
    console.log('Audio',world,clips.map(c=>c.duration.toFixed(2)).join(','))
    await frame.click('#sound')
    assert.equal(await frame.textContent('#sound'),'Ton aus')
    await frame.click('#sound')
  }
  if(packs){
    const color=await frame.locator('#screen').evaluate(el=>Array.from(el.getContext('2d').getImageData(7,220,1,1).data))
    assert.deepEqual(color,[93,125,133,255])
  }
  const wheel=deltaY=>frame.locator('#screen').dispatchEvent('wheel',{deltaY})
  assert.equal(await frame.textContent('#camera'),'SNES')
  for(let i=0;i<6;i++)await wheel(-100)
  assert.equal(await frame.textContent('#camera'),'Nah')
  await wheel(100)
  assert.equal(await frame.textContent('#camera'),'95 %')
  for(let i=0;i<11;i++)await wheel(100)
  assert.equal(await frame.textContent('#camera'),'Weit')
  await wait(400)
  await shot('zoom')
  await host.keyboard.press('c')
  await until(()=>frame&&!errors.length)
  assert.equal(await frame.textContent('#camera'),'Nah')
  await host.keyboard.down('Space')
  await host.keyboard.down('a')
  await until(()=>state.players[0].drift&&state.players[0].turn<-.3)
  if(process.env.KART_DRIFT==='1'){
    for(const level of [1,2,3]){
      await until(()=>state.players[0].spark===level)
      await shot('drift-'+level)
    }
  }
  await host.keyboard.up('a');await host.keyboard.up('Space')
  if(process.env.KART_DRIFT==='1'){
    await until(()=>state.players[0].turboLevel===3&&state.players[0].turbo>0)
    console.log('Ultra Mini-Turbo',state.players[0].turbo)
  }
  await shot('turn')
  await host.keyboard.up('ShiftLeft')
  if(process.env.KART_FINISH){
    for(let i=0;i<95&&state.phase!=='finished';i++)await wait(1000)
    assert.equal(state.phase,'finished')
    await frame.click('#skipReport')
    if(state.report.awards.length)await frame.click('#finishReport')
    if(!arena){
      await frame.click('#details')
      const tables=frame.locator('#statistics table')
      assert.equal(await tables.count(),2)
      const splits=await tables.last().locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>c.textContent)))
      const time=ms=>ms==null?'–':Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(Math.floor(ms/10)%100).padStart(2,'0')
      const expected=state.players.slice().sort((a,b)=>(a.rank||99)-(b.rank||99)).map(p=>[
        p.name,...Array.from({length:state.settings.laps},(_,i)=>time(p.splits[i])),time(p.finish)])
      assert.ok(state.players.some(p=>p.finish>0))
      assert.deepEqual(splits,expected)
      console.log('Rundenzeiten',splits.length,'Karts',state.players.filter(p=>p.finish>0).length,'im Ziel')
      await tables.last().evaluate(table=>table.scrollIntoView({block:'end'}))
      await shot('splits')
      await frame.click('#statistics form button')
    }
    await frame.click('#reportBack')
    await until(()=>state.phase==='lobby')
  }
  assert.deepEqual(errors,[])
  console.log('PASS Kart95',exe||'source',state.phase)
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
