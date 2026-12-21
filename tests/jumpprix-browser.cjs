// Run with local Chrome and Playwright. CLI: [series|duel|full|bots|secrets] [runtime/LANcade.exe]
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),shots=path.join(root,'out/jumpprix')
fs.mkdirSync(shots,{recursive:true})
const [mode='series',exe]=process.argv.slice(2)
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{cwd:root,windowsHide:true})
const errors=[]
let browser,host,log='',s,id,guest
server.stdout.on('data',d=>log+=d)
server.stderr.on('data',d=>console.log('server',String(d)))
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function until(test,ms=12000){
  const end=Date.now()+ms
  do{
    if(errors.length)throw Error(errors.join('\n'))
    const res=test();if(res)return res
    await sleep(45)
  }while(Date.now()<end)
  throw Error('Timeout '+test+' '+log)
}
const snap=(p,name)=>p.screenshot({path:path.join(shots,mode+'-'+name+'.png')})
async function run(){
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0])
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=async(n=0)=>{
    const p=await browser.newPage(n===1?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1366,height:820}})
    p.on('pageerror',err=>errors.push(err.stack))
    p.setDefaultTimeout(11000)
    if(!n)await p.addInitScript(()=>{
      window.pad=[]
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{index:0,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:window.pad.includes(i)}))}]})
    })
    if(!n)p.on('websocket',ws=>{
      if(!ws.url().endsWith('/socket/jumpprix'))return
      ws.on('framereceived',({payload})=>{
        const m=JSON.parse(payload)
        if(m.type==='welcome')id=m.id
        if(m.type==='state')s=m.state
      })
    })
    const invite=n===1&&mode==='duel'?'?spiel=jumpprix':''
    await p.goto(n?url.replace('127.0.0.1','localhost')+invite:url)
    if(n){await p.fill('#nick','Gast '+n);await p.click('#saveName')}
    return p
  }
  host=await page()
  const card='[data-game=jumpprix] .enter',h=host.frameLocator('iframe')
  await host.locator(card+':enabled').waitFor()
  assert.equal(await host.locator('[data-game=jumpprix] h3').textContent(),'JUMP PRIX')
  assert.equal(await host.locator('[data-bind=jumpprix]').textContent(),'Jump Prix')
  if(mode==='duel'){
    await host.locator('article[data-game=jumpprix]').screenshot({path:path.join(shots,'jump-prix.png')})
    assert.equal((await host.request.get(url+'jumpprixArt.webp')).status(),200)
    const bindings=await host.evaluate(()=>{
      localStorage.setItem('jumpprix.options',JSON.stringify({music:false,fx:false}))
      const key='lancade.keys.v1.racer'
      localStorage.setItem(key,JSON.stringify({
        bindings:{jumpprixMenu:{start:['KeyP',null],add:['KeyB',null]}},
        padBindings:{jumpprix:{jump:['Pad7',null]},jumpprixWatch:{left:['Pad5',null]},
          jumpprixReport:{next:['Pad8',null]}}
      }))
      const keys=PARTY.keys
      keys.profile('Racer')
      const check=[keys.action('jumpprixMenu','KeyP'),keys.padLayout('jumpprix').jump,
        keys.padLayout('jumpprixWatch').left,keys.padLayout('jumpprixReport').next]
      keys.profile('Host')
      return check
    })
    assert.deepEqual(bindings,['start',[7],[5],[8]])
  }
  if(mode==='series'){
    guest=await page(1)
    await host.getByText('2 online').waitFor()
    await host.click('#seriesMode')
    await host.click(card);await host.click(card)
    await host.click('#publishPlan')
    await host.click('[data-priority="0"]')
    await guest.click('[data-priority="1"]')
    await host.click('#seriesStart')
    await until(()=>s?.players.length===2)
  }else{
    await host.click(card)
    await until(()=>s?.players.length===1)
    if(['duel','full','secrets'].includes(mode)){
      for(let i=1;i<=(mode==='full'?11:1);i++){
        const p=await page(i)
        if(i===1)guest=p
        if(mode==='duel')await p.waitForURL(/spiel=jumpprix/)
        else await p.click(card)
        await until(()=>s.players.length===i+1)
      }
    }
  }
  if(mode==='series'||mode==='bots')await h.locator('#fill').click()
  const count=['duel','secrets'].includes(mode)?2:12
  await until(()=>s.players.length===count)
  assert.equal(await host.locator('#playing').textContent(),'Jump Prix')
  assert.equal(await h.locator('title').textContent(),'Jump Prix · LANcade')
  assert.equal(await h.locator('#cover strong').textContent(),'JUMP PRIX')
  assert.equal(await h.locator('.lc-kicker').textContent(),'Jump Prix')
  let spectator
  if(mode==='duel'){
    assert.ok(host.frames().some(f=>f.url().endsWith('/jumpprix/')))
    assert.equal(await h.locator('#audio').getAttribute('aria-pressed'),'false')
    assert.equal(await h.locator('#fx').getAttribute('aria-pressed'),'false')
    await host.keyboard.press('F2')
    await host.locator('#keySettings[open]').waitFor()
    await host.keyboard.press('Escape')
    spectator=await page(3)
    await spectator.click('[data-game=jumpprix] .watch')
  }
  await sleep(400)
  await snap(host,'start')
  await readyAll(browser)
  await h.locator('#start').click()
  await until(()=>s.phase==='race')
  if(mode==='full'){
    for(const context of browser.contexts()){
      const page=context.pages()[0]
      if(page!==host&&page!==guest)await page.keyboard.down('KeyD')
    }
    await until(()=>s.players.slice(2).every(p=>p.input.dir===1))
  }
  if(guest){
    const g=guest.frameLocator('iframe')
    await g.locator('[data-act=jump]').tap()
    await snap(guest,'handy')
  }
  const player=()=>s.players.find(p=>p.id===id)
  await host.keyboard.down('KeyD')
  await until(()=>player().x>2)
  await host.keyboard.down('Space');await until(()=>player().y>.4)
  await host.keyboard.up('Space')
  await host.keyboard.press('Tab');await h.locator('#liveRanks').waitFor()
  await host.keyboard.press('Tab')
  await snap(host,'lauf')
  console.log('Start, Lauf, Sprung, Ränge',s.players.length,'davon KI',s.players.filter(p=>p.level!=null).length)
  if(guest){
    const g=guest.frameLocator('iframe')
    await g.locator('[data-act=right]').tap()
    await until(()=>s.players[1].x>0)
    await guest.reload()
    await g.locator('#hud').waitFor()
    await until(()=>s.players[1].online)
    await snap(guest,'wieder')
  }
  if(mode==='duel'||mode==='full'){
    assert.equal(s.players.length,count)
    assert.ok(s.players.every(p=>p.level==null))
    await host.keyboard.up('KeyD')
    if(spectator){
      const w=spectator.frameLocator('iframe')
      await w.locator('#watch').waitFor()
      const before=await w.locator('#watcher').textContent()
      await w.locator('#next').click()
      await sleep(180)
      assert.notEqual(await w.locator('#watcher').textContent(),before)
      const f=host.frames().find(v=>v.url().includes('/jumpprix/'))
      await f.evaluate(()=>window.pad=[14])
      await until(()=>player().input.dir===-1)
      await f.evaluate(()=>window.pad=[])
      await until(()=>player().input.dir===0)
    }
    assert.deepEqual(errors,[])
    return
  }
  const visited=new Set()
  let jumpUntil=0,down=false
  while(s.phase==='race'){
    const p=player(),x=p.x%30,i=Math.floor(p.x/30)
    const key=(a,b)=>x>=a&&x<b
    const rail=[3,6,10,12,16,18,24].includes(i)
    const launch={8:2.55,14:4.15,22:4.65}[i]
    const walls=i===4||!!launch
    let jump=i===1?key(2.6,4):walls?key(launch||4,(launch||4)+1.3)&&p.y===0:
      i===11?key(4.3,5.8)||key(10,12)||key(16,17):
      rail?(key(.3,1.9)||key(11.45,12)||key(7,8)&&p.y<1):[5,17].includes(i)?key(1,2)||key(10,11)||key(19.8,21):
      [9,20].includes(i)?key(7.7,9)||key(20,21):[7,13,23].includes(i)?key(14,15):
      i===25?key(9.2,10)||key(20.3,21):key(16.1,17)||key(6,7)
    if(jump&&p.floor>=0&&!down){await host.keyboard.down('Space');down=true;jumpUntil=s.t+25}
    if(down&&s.t>=jumpUntil){await host.keyboard.up('Space');down=false}
    const double=p.air&&(i===1&&p.vy<=2.5&&!p.doubleAt||i===8&&!p.chain&&p.vy<=2.3||
      i===14&&p.chain==='RL'&&p.vy<=3||i===22&&p.chain==='R'&&s.t-p.wallAt>=12)
    const kick=walls&&p.wall&&p.wallUntil>=s.t&&!visited.has(i+'wall'+p.wall)
    if(double&&!visited.has(i+'air')||kick){
      visited.add(kick?i+'wall'+p.wall:i+'air')
      if(down)await host.keyboard.up('Space')
      await host.keyboard.down('Space');down=true;jumpUntil=s.t+(kick||i===22?8:17)
    }
    if(launch&&p.openPath===i&&p.floor>=0&&!visited.has('secret'+i)){
      visited.add('secret'+i);console.log('Geheimweg',p.secretName,p.secrets)
      await snap(host,'geheim-'+i)
    }
    if(i===8&&key(.3,1.4)&&!visited.has('trail')){
      visited.add('trail');await snap(host,'spur')
    }
    if(mode==='secrets'&&p.x>686){
      assert.equal(p.secrets,3)
      assert.deepEqual(errors,[])
      return
    }
    if(i===1&&s.t-p.doubleAt>=9&&!visited.has('double')){
      visited.add('double');await snap(host,'doppelsprung')
    }
    if(walls&&p.lastWall===1&&s.t-p.wallAt>=4&&!visited.has('wall')){
      visited.add('wall');await snap(host,'wandsprung')
    }
    if(walls&&p.y===4.85&&p.floor>=0&&!visited.has('express')){
      visited.add('express');await snap(host,'express')
    }
    if(mode!=='secrets'&&p.item&&s.t%10<3&&!walls)await host.keyboard.press('KeyE')
    if(!visited.has(i)&&key(3,5)&&[3,7,10,16,25].includes(i)){
      visited.add(i);await snap(host,'abschnitt-'+i)
    }
    if(!visited.has('rail')&&i===3&&key(8,10)){
      visited.add('rail');await snap(host,'schiene')
    }
    if(!visited.has('ziel')&&p.x>770&&p.x<779){
      visited.add('ziel');await snap(host,'ziel')
    }
    await sleep(30)
  }
  await host.keyboard.up('KeyD')
  assert.notEqual(mode,'secrets','Letzten Geheimweg nicht erreicht')
  assert.ok(visited.has('double')&&visited.has('wall')&&visited.has('express'))
  console.log('Ziel',s.players.map(p=>[p.rank,Math.round(p.x),p.falls]))
  await h.locator('.lc-show').waitFor()
  await h.locator('.lc-show:not([data-stage="0"])').waitFor({timeout:20000})
  await h.locator('#details').click()
  await snap(host,'statistik')
  await h.locator('#statistics button').click()
  while(await h.locator('#nextAward').isVisible()){await h.locator('#nextAward').click();await sleep(150)}
  await snap(host,'ende')
  if(mode==='series'){
    await host.locator('#seriesStart').waitFor({timeout:14000})
    await snap(host,'session')
    await host.click('#seriesStart')
    await h.locator('#start:enabled').waitFor()
    assert.equal(s.players.length,2)
  }else{
    await readyAll(browser)
    await h.locator('#again').click()
    await until(()=>s.phase==='race'&&s.round===2)
    assert.equal(s.players.length,12)
  }
  assert.deepEqual(errors,[])
}
run().then(()=>console.log('PASS',mode)).catch(async e=>{
  console.error(e,errors,log,s?.phase,s?.t)
  if(host)await snap(host,'error').catch(()=>{})
  if(guest)await snap(guest,'error-gast').catch(()=>{})
  process.exitCode=1
}).finally(async()=>{await browser?.close();server.kill()})
