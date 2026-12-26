// Headless Chrome against the actual game server. No accelerated clock.
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const WebSocket=require('../app/node_modules/ws')
const extraSockets=[]
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'shots','toybox-tnt')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
const errors=[]
let browser,host,guest,state
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),exe?60000:15000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const frame=p=>p.frameLocator('iframe')
const snap=(p,name)=>p.screenshot({path:path.join(shots,name+'.png')})
async function checkPanels(h,g,n){
  await h.locator('#itemPanel').waitFor()
  await h.locator('#scoreRows .scoreRow').nth(n-1).waitFor()
  assert.equal(await h.locator('#itemRows canvas').count(),26)
  assert.deepEqual(await h.locator('#itemRows .vices span').allTextContents(),['100','200','300','400','500','600'])
  assert.equal(await h.locator('#itemRows .vices b').textContent(),'Lasterpunkte')
  assert.equal(await h.locator('#scoreRows .scoreRow').count(),n)
  assert.equal(await h.locator('#scoreRows .mine').count(),1)
  assert.equal(await g.locator('.sidePanel:visible').count(),0)
  for(const id of ['#itemRows','#scoreRows']){
    const sizes=await h.locator(id).evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight])
    assert(sizes[0]>=sizes[1]&&sizes[2]+1>=sizes[3],id+' overflow '+sizes)
  }
}
const wait=async(test,limit=12000)=>{
  const until=Date.now()+limit
  while(!test()){
    if(errors.length||Date.now()>until)throw Error('timeout '+test+' '+state?.phase+' '+state?.t+' '+errors.join(','))
    await new Promise(resolve=>setTimeout(resolve,25))
  }
}
async function page(url,name){
  const p=await browser.newPage(name?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1550,height:940}})
  p.setDefaultTimeout(9000)
  p.on('pageerror',e=>errors.push(e.stack))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  if(!name)p.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/toyboxtnt'))ws.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.state)state=msg.state
    })
  })
  await p.goto(url)
  if(name){await p.fill('#nick',name);await p.click('#saveName');await p.locator('#who').waitFor({state:'hidden'})}
  return p
}
async function joinGuest(local,index){
  const origin=new URL(local).origin
  const page=await fetch(origin)
  await page.text()
  const Cookie=page.headers.get('set-cookie').split(';')[0]
  function channel(game){
    const ws=new WebSocket(origin.replace('http','ws')+'/socket/'+game,{origin,headers:{Cookie}})
    extraSockets.push(ws)
    ws.on('error',e=>errors.push(e.message))
    ws.on('message',raw=>{
      const m=JSON.parse(raw)
      ws[m.type]=m
      if(m.type==='error')errors.push(m.message)
    })
    ws.cmd=m=>ws.send(JSON.stringify(m))
    return ws
  }
  const party=channel('party'),name='Holz'+index
  await wait(()=>party.me)
  party.cmd({type:'name',name})
  await wait(()=>party.me.name===name)
  party.cmd({type:'open',game:'toyboxtnt'})
  await wait(()=>party.enter)
  assert.equal(party.enter.game,'toyboxtnt')
  const game=channel('toyboxtnt')
  await wait(()=>game.state)
  game.party=party
  return game
}
async function test(){
  const url=await ready,local=url.replace('127.0.0.1','localhost')
  fs.mkdirSync(shots,{recursive:true})
  browser=await chromium.launch({channel:'chrome',headless:true})
  host=await page(url)
  const enter='[data-game=toyboxtnt] .enter',h=frame(host)
  const card=host.locator('[data-game=toyboxtnt].card')
  assert.equal(await card.locator('h3').textContent(),'TOYBOX TNT')
  assert.equal(await host.locator('[data-bind=toyboxtnt]').textContent(),'Toybox TNT')
  assert.equal(await card.locator('.end').getAttribute('aria-label'),'Toybox TNT schließen')
  assert.equal(await card.locator('#toyboxtntArt').count(),1)
  if(process.env.TOYBOXTNT_MODE){
    const mode=process.env.TOYBOXTNT_MODE
    await host.click(enter)
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    const others=await Promise.all([joinGuest(local,1),joinGuest(local,2)])
    await wait(()=>state.players.length===4)
    assert.equal(await g.locator('#mode').isDisabled(),true)
    assert.equal(await h.locator('#mode option').count(),4)
    await h.locator('#mode').selectOption({index:['classic','revenge','team','hot'].indexOf(mode)})
    await wait(()=>state.mode===mode)
    await snap(host,'Lobby-'+mode)
    await host.setViewportSize({width:1920,height:1080})
    await readyAll.socketPlayers(host,'toyboxtnt',others)
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.t>=0)
    await host.bringToFront()
    await h.locator('#board').click()
    await host.keyboard.press('Space')
    if(mode==='hot'){
      assert.equal(await h.locator('#itemPanel').isVisible(),false)
      assert.equal(await h.locator('#scoreRows .scoreRow').count(),4)
      await wait(()=>state.t>=40)
      assert(!state.bombs.length&&state.players.filter(p=>p.carrying).length===1)
      await snap(host,'Hot-Potato')
      await wait(()=>state.players.filter(p=>p.alive).length===3)
      assert.equal(state.players.filter(p=>p.carrying).length,1)
    }else{
      await g.locator('#board').press('Space')
      await wait(()=>state.bombs.length===2)
      await snap(host,'Fuses-'+mode)
      await h.locator('#showdown').waitFor()
      await snap(host,'Showdown-'+mode)
      assert.equal(await h.locator('#scoreRows .out').count(),2)
      if(mode==='revenge'){
        await h.locator('#ghostStatus').waitFor()
        await wait(()=>state.t>=state.players[0].ghost.ready)
        const rail=state.players[0].ghost.rail
        await host.keyboard.down('ArrowRight')
        await wait(()=>state.players[0].ghost.rail!==rail)
        await host.keyboard.up('ArrowRight')
        await host.keyboard.press('Space')
        await wait(()=>state.throws.length===1)
        await snap(host,'Geisterwurf')
        await snap(guest,'Geisterwurf-Handy')
        await wait(()=>!state.throws.length)
        await wait(()=>state.grid.includes('X'))
        await snap(host,'Showdown-Rand')
      }else assert(!state.players.some(p=>p.ghost))
    }
    assert.deepEqual(errors,[])
    console.log('PASS mode',mode)
    return
  }
  if(process.env.TOYBOXTNT_VIEWS){
    const sound=await host.evaluate(async()=>{
      const {audio,unlock}=await import('/toyboxtnt/audio.js')
      const offline=new OfflineAudioContext(1,44100*4,44100)
      // Schedule the whole mix before starting the offline audio clock.
      Object.defineProperty(offline,'state',{value:'running'})
      const real=window.AudioContext
      window.AudioContext=class{constructor(){return offline}}
      try{
        unlock()
        const s={phase:'play',players:Array.from({length:12},(_,avatar)=>({avatar})),events:[],bombs:[],t:60,showdown:{start:60}}
        for(const [slot,kind] of ['take','plant','throw','blast','pass','comeback','cheer'].entries()){
          s.events=[{kind,slot,t:s.t,k:3,item:'life'}]
          audio(s,{...s,t:s.t-1})
        }
        const data=(await offline.startRendering()).getChannelData(0)
        return data.every(Number.isFinite)&&data.some(n=>Math.abs(n)>.01)
      }finally{window.AudioContext=real}
    })
    assert(sound,'Web Audio should render an audible signal')
    const preview=await host.evaluate(async()=>{
      const {animal8:animal,animals8Ready}=await import('/triggerfriends/animals-eight.js')
      await animals8Ready
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
      canvas.width=1120;canvas.height=1670
      ctx.fillStyle='#192e31';ctx.fillRect(0,0,1120,1670)
      for(let i=0;i<12;i++){
        const x=10,y=i*138+10
        ctx.fillStyle='#345053';ctx.beginPath();ctx.roundRect(x,y,1100,130,18);ctx.fill()
        const views=new Set()
        for(const [j,h] of [4,3,2,1,0,7,6,5].entries()){
          animal(ctx,i,x+69+j*136,y+65,130,h)
          views.add(ctx.getImageData(x+14+j*136,y+10,110,110).data.join(','))
        }
        if(views.size!==8)throw Error('Missing direction for animal '+i)
      }
      return canvas.toDataURL()
    })
    fs.writeFileSync(path.join(shots,'Blickrichtungen.png'),Buffer.from(preview.split(',')[1],'base64'))
    assert.deepEqual(errors,[])
    console.log('PASS 12 animals x 8 directions')
    return
  }
  if(process.env.TOYBOXTNT_FULL){
    await host.waitForSelector('#profile')
    const bindings=await host.evaluate(()=>{
      const keys=PARTY.keys
      const data={bindings:{toyboxtnt:{up:['KeyI',null],left:['KeyA',null],down:['KeyS',null],right:['KeyD',null],
        bomb:['KeyP',null],use:['KeyE',null],ranks:['Tab',null]}},padBindings:{toyboxtnt:{bomb:['Pad7',null]},toyboxtntMenu:{add:['Pad8',null]}}}
      const local='lancade.keys.v1.testguest',linked='lancade.keys.dashboard.testid'
      localStorage.setItem(local,JSON.stringify(data));keys.profile('TestGuest')
      const bomb=keys.action('toyboxtnt','KeyP'),button=keys.padLayout('toyboxtnt').bomb
      data.bindings.toyboxtnt.bomb=['KeyU',null]
      localStorage.setItem(linked,JSON.stringify(data));keys.profile('TestGuest','testid')
      const menu=keys.padLayout('toyboxtntMenu').add,preferred=keys.action('toyboxtnt','KeyU')
      keys.profile('Host')
      localStorage.setItem('toyboxtnt.sound','false')
      localStorage.setItem('toyboxtnt.gore','true')
      return {bomb,button,menu,preferred}
    })
    assert.deepEqual(bindings,{bomb:'bomb',button:[7],menu:[8],preferred:'bomb'})
    await card.scrollIntoViewIfNeeded()
    await card.screenshot({path:path.join(shots,'Spielkarte.png')})
    await host.click(enter)
    await h.locator('#mode').waitFor()
    assert.equal(await h.locator('#sound').getAttribute('aria-pressed'),'false')
    assert.equal(await h.locator('#gore').getAttribute('aria-pressed'),'true')
    assert.equal(await host.evaluate(()=>localStorage.getItem('toyboxtnt.sound')),'false')
    assert.equal(await host.locator('#playing').textContent(),'Toybox TNT')
    assert.equal(await h.locator('#cover h1').textContent(),'Toybox TNT')
    assert.equal(await h.locator('title').textContent(),'Toybox TNT · LANcade')
    await snap(host,'Werkbank')
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    assert.equal(new URL(guest.url()).searchParams.get('spiel'),'toyboxtnt')
    assert.equal(await guest.locator('#game iframe').getAttribute('src'),'/toyboxtnt/')
    const others=await Promise.all(Array.from({length:10},(_,i)=>joinGuest(local,i+1)))
    await wait(()=>state.players.length===12)
    const watcher=await page(local,'Gast')
    await watcher.click(enter)
    await frame(watcher).locator('#wait').filter({hasText:'Du schaust zu'}).waitFor({state:'attached'})
    await host.bringToFront()
    await h.getByRole('button',{name:'Regeln',exact:true}).click()
    await h.locator('#guide').click()
    assert.equal(await h.locator('#tiles canvas').count(),26)
    assert.match(await h.locator('#tiles').innerText(),/Kickender Schuh/i)
    await snap(host,'Extras')
    await h.locator('#catalog button').click()
    await h.locator('#help').click()
    assert.match(await h.locator('#rules').textContent(),/Erst mit dem Kickenden Schuh/)
    await snap(host,'Weichen')
    await h.locator('#rules button').click()
    await host.keyboard.press('F2')
    await host.click('[data-action="bomb"] [data-slot="0"]')
    await host.keyboard.press('KeyJ')
    await host.click('#keyDone')
    await host.setViewportSize({width:2560,height:1300})
    const source=await (await host.locator('iframe').elementHandle()).contentFrame()
    await source.evaluate(()=>{
      window.padInput=[]
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{connected:true,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:window.padInput.includes(i)}))}]})
    })
    await readyAll.socketPlayers(host,'toyboxtnt',others)
    await readyAll(browser)
    await h.locator('#start').click()
    await h.locator('#clock').filter({hasText:'02:10'}).waitFor()
    await snap(host,'Holz-Countdown')
    await checkPanels(h,g,12)
    await h.locator('#allItems').click()
    assert.deepEqual(await h.locator('#tiles>div').filter({hasText:'Lasterpunkte'}).locator('b').allTextContents(),
      ['Sargnagel','Hopfenkoma','Friedhofsgras','Leberkiller','Sargkonfetti','Letzter Pieks'])
    await h.locator('#catalog').screenshot({path:path.join(shots,'Lasterpunkte.png')})
    await h.locator('#catalog button').click()
    await h.locator('#list').click()
    await snap(host,'Holz-Rangliste')
    await h.locator('#list').click()
    await guest.setViewportSize({width:375,height:740})
    await g.locator('#nickname').filter({hasText:'Mira'}).waitFor()
    await frame(watcher).locator('#nickname').filter({hasText:'Tribüne'}).waitFor()
    await guest.waitForTimeout(140);await snap(guest,'Holz-Hochformat')
    await guest.setViewportSize({width:844,height:390})
    await wait(()=>state.phase==='play'&&state.t>=0)
    assert.equal(state.players.filter(p=>p.level!=null).length,0)
    await snap(host,'Dichte')
    const chat=await host.locator('#chatToggle').boundingBox(),scores=await h.locator('#scorePanel').boundingBox()
    if(chat)assert(scores.x+scores.width<chat.x)
    await host.keyboard.press('j')
    await wait(()=>state.bombs.length===1)
    await g.locator('#board').press('Space')
    for(const ws of others)ws.cmd({type:'input',seq:1,tick:state.t,round:1,seed:state.seed,dir:-1,bomb:true})
    await wait(()=>others.every(ws=>ws.state.state.bombs.length===12))
    assert.equal(new Set(others.map(ws=>ws.welcome.id)).size,10)
    await snap(guest,'Handy-12');await snap(host,'LAN-12');await snap(watcher,'Zuschauer')
    await wait(()=>state.phase==='pause')
    await host.waitForTimeout(550)
    await snap(host,'LAN-Treffer')
    await snap(guest,'Handy-Treffer')
    await wait(()=>state.round===2)
    await host.bringToFront()
    await h.locator('#board').click()
    await source.evaluate(()=>window.padInput=[0,14])
    await wait(()=>state.bombs.length===1&&state.players[0].dir===3)
    await source.evaluate(()=>window.padInput=[12,14])
    await wait(()=>state.players[0].dir===7)
    await source.evaluate(()=>window.padInput=[])
    await wait(()=>state.players[0].dir===-1)
    assert.equal(state.players[0].heading,3)
    await host.keyboard.down('ArrowUp')
    await wait(()=>state.players[0].heading===0)
    await host.keyboard.up('ArrowUp')
    await wait(()=>state.players[0].dir===-1)
    assert.equal(state.players[0].heading,0)
    await snap(host,'Ruecken')
    await host.keyboard.down('ArrowDown');await host.keyboard.down('ArrowRight')
    await wait(()=>state.players[0].dir===5)
    await host.keyboard.up('ArrowRight');await host.keyboard.up('ArrowDown')
    await wait(()=>state.players[0].dir===-1)
    await h.locator('#options').click()
    await snap(host,'Holz-Optionen')
    await h.locator('#gore').click()
    assert.equal(await h.locator('#gore').getAttribute('aria-pressed'),'false')
    await h.locator('#preferences form button').click()
    console.log('PASS 12 independent LAN seats, spectator, mobile, F2 remap, simulated pad, local blood toggle')
  }else if(process.env.TOYBOXTNT_SOLO||process.env.TOYBOXTNT_ART){
    await host.click(enter);await h.locator('#fill').click()
    await wait(()=>state?.players.length===12)
    await snap(host,'Werkbank')
    await h.getByRole('button',{name:'Regeln',exact:true}).click()
    await h.locator('#guide').click()
    await snap(host,'Extras')
    await h.locator('#catalog button').click()
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.t>=0)
    await host.keyboard.press('Space')
    await host.keyboard.down('ArrowLeft');await host.waitForTimeout(216);await host.keyboard.up('ArrowLeft')
    await host.keyboard.down('ArrowUp');await host.waitForTimeout(229);await host.keyboard.up('ArrowUp')
    await wait(()=>state.t>65)
    assert(state.players[0].laid===1)
    await snap(host,'Zwoelf')
    await wait(()=>state.events.some(e=>e.kind==='blast'))
    await snap(host,'Kette')
    await host.waitForTimeout(600)
    await snap(host,'Funde')
    if(process.env.TOYBOXTNT_ART){
      await wait(()=>state.phase==='play'&&Object.keys(state.items).some(k=>!state.fire.includes(+k)))
      await snap(host,'Holzkarten')
      await host.setViewportSize({width:844,height:390})
      await host.waitForTimeout(120)
      await snap(host,'Holzkarten-Klein')
      assert.deepEqual(errors,[])
      console.log('PASS visible power-ups after blast on large and small screens')
      return
    }
    await wait(()=>state.events.some(e=>e.kind==='out'),140000)
    await host.waitForTimeout(455);await snap(host,'Treffer')
    await wait(()=>state.phase==='finished',425000)
    assert(state.players.every(p=>p.rounds.length===3))
    await h.locator('#skipReport').click()
    if(state.report.awards.length)await h.locator('#finishReport').click()
    await h.locator('#again').waitFor()
    await host.waitForTimeout(600);await snap(host,'Endstand')
    await h.locator('#details').click();await snap(host,'Statistik')
    await h.locator('#statistics button').click()
    await readyAll(browser)
    await h.locator('#again').click();await wait(()=>state.phase==='play')
    console.log('PASS 1+11, movement, blast, full match, results, stats, rematch')
  }else{
    guest=await page(local,'Mira')
    const g=frame(guest)
    await host.click('#seriesMode')
    await host.click(enter);await host.click('[data-game=galopp] .enter')
    await host.click('#publishPlan')
    await host.locator('#series .gameName').filter({hasText:'Toybox TNT'}).first().waitFor()
    assert.equal(await host.locator('[data-priority="0"] .miniCover').getAttribute('src'),'/toyboxtntArt.webp')
    await host.click('[data-priority="0"]');await guest.click('[data-priority="0"]')
    await host.click('#seriesStart')
    await h.locator('#players .line').nth(1).waitFor({state:'attached'})
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    await snap(host,'Duell-Werkbank')
    await host.setViewportSize({width:2560,height:1300})
    await readyAll(browser)
    await h.locator('#start').click()
    await g.locator('#board').waitFor()
    await h.locator('#clock').filter({hasText:'01:40'}).waitFor()
    await checkPanels(h,g,2)
    assert.equal(await h.locator('#nickname').textContent(),state.players.find(p=>p.id===state.hostId).name)
    assert.equal(await g.locator('#nickname').textContent(),'Mira')
    const field=h.locator('#frame')
    await field.evaluate(el=>{
      const animate=el.animate.bind(el)
      el.shakes=0
      el.animate=(...args)=>{el.shakes++;return animate(...args)}
    })
    for(let i=1;i<=3;i++){
      await wait(()=>state.round===i&&state.t>=0&&state.phase==='play')
      if(i===3){
        await h.locator('#options').click()
        assert.equal(await h.locator('#fx').count(),0)
        await host.emulateMedia({reducedMotion:'reduce'})
        await h.locator('#preferences form button').click()
      }
      if(i===2){
        assert.deepEqual(await h.locator('#scoreRows strong').allTextContents(),['1','2'])
        await snap(host,'Extras-und-Rangliste')
        await g.locator('#board').press('Space')
      }
      else await host.keyboard.press('Space')
      await wait(()=>state.bombs.length===1)
      if(i===1){
        await snap(host,'Duell');await snap(guest,'Handy')
        await guest.reload();await g.locator('#board').waitFor()
      }
      await wait(()=>state.phase==='pause')
      if(i===1){
        await h.locator('#scoreRows .scoreRow').first().filter({hasText:'Mira'}).waitFor()
        assert.deepEqual(await h.locator('#scoreRows strong').allTextContents(),['1','2'])
        await snap(host,'Explosion')
      }
      if(i===2){
        await host.waitForTimeout(420)
        assert.deepEqual(await h.locator('#scoreRows strong').allTextContents(),['1','1'])
        await snap(host,'Duell-Treffer')
      }
      if(i===3){await host.waitForTimeout(880);await snap(host,'Duell-Spuren')}
      await host.waitForTimeout(150)
      assert.equal(await field.evaluate(el=>el.shakes),1,'Only the first hit should shake the host view, round '+i)
    }
    await wait(()=>state.phase==='finished')
    await h.locator('#results').waitFor()
    assert.equal(await h.locator('#results .lc-kicker').first().textContent(),'Toybox TNT')
    await wait(()=>state.report!=null)
    while(await host.locator('#seriesStart').isHidden()){
      if(await h.locator('#nextAward').isVisible()&&await h.locator('#nextAward').isEnabled())await h.locator('#nextAward').click()
      if(Date.now()>deadline)throw Error('session timeout')
      await host.waitForTimeout(100)
    }
    const scores=await host.locator('#series .totalScore').allTextContents()
    assert.equal(scores.length,2);assert.equal(scores[0],'10')
    await host.click('#seriesStart')
    await h.locator('#riders li').nth(1).waitFor({state:'attached'})
    await h.locator('#riders li').nth(1).waitFor()
    console.log('PASS host, guest, mouse, reconnect, three rounds, session, priorities, next game',scores)
  }
  assert.deepEqual(errors,[])
}
const deadline=Date.now()+(exe?125000:80000)
test().catch(async e=>{
  console.error(e,errors)
  if(host)await snap(host,'Fehler').catch(()=>{})
  if(guest)await snap(guest,'FehlerGast').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{for(const ws of extraSockets)ws.terminate();await browser?.close();server.kill()})
