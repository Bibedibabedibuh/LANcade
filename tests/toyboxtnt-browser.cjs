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
async function openGuide(h){
  await h.getByRole('button',{name:'Hilfe',exact:true}).click()
  await h.locator('[data-topic=options]>summary').click()
  await h.locator('[data-chapter=items]>summary').click()
}
async function checkRendering(h){
  const sample=h.locator('canvas.personal-preview')
  await h.locator('canvas.personal-preview[data-avatar]').waitFor({state:'attached'})
  const pixels=()=>sample.evaluate(el=>el.toDataURL())
  let last=await pixels()
  for(const [key,value] of [['bomb','1'],['blast','1'],['blast','2'],['bomb','2'],['mark',null]]){
    const control=h.locator('[data-personal='+key+']')
    if(value)await control.selectOption(value)
    else await control.evaluate(el=>el.click())
    const updated=await pixels()
    assert(updated!==last,'Unchanged preview for '+key+' '+value)
    last=updated
  }
  await h.locator('#characters button[data-avatar="1"]').click()
  await h.locator('canvas.personal-preview[data-avatar="1"]').waitFor({state:'attached'})
  assert((await pixels())!==last,'Stale character in preview')
  const preview=await h.locator('#board').evaluate(async el=>{
    const {renderer,ready}=await import('./board.js')
    await ready
    const root=document.createElement('div')
    document.body.append(root)
    const field=document.createElement('div'),canvas=document.createElement('canvas')
    root.attachShadow({mode:'open'}).append(field)
    field.id='field';field.style.cssText='position:fixed;left:-2000px;width:916px;height:516px'
    field.append(canvas)
    const board=renderer(canvas),ctx=canvas.getContext('2d')
    const s={w:9,h:5,grid:'.'.repeat(45),phase:'play',seed:42,round:1,t:100,events:[],
      gates:{},items:{},bombs:[],fire:[],players:[{id:'other',alive:false}],throws:[]}
    const draw=()=>board.draw(s,'local',0,{fx:false,gore:false},-1)
    const pixel=(x,y)=>ctx.getImageData(x*canvas.width/9,y*canvas.height/5,1,1).data.slice(0,3).join()
    const check=(ok,msg)=>{if(!ok)throw Error(msg)}
    const proto=CanvasRenderingContext2D.prototype,original=proto.drawImage
    let tiles=0
    proto.drawImage=function(source,...args){
      if(source.src?.endsWith('/tiles.webp'))tiles++
      return original.call(this,source,...args)
    }
    try{
      board.resize(s);draw()
      const bare=pixel(4.5,2.5),initial=tiles
      check(initial>0,'Missing floor')
      for(const obj of ['+','#','E','X','.']){
        s.grid='.'.repeat(22)+obj+'.'.repeat(22);draw()
        check((pixel(4.5,2.5)===bare)===(obj==='.'),'Stale cell '+obj)
        check(tiles===initial,'Repainted tile atlas on a grid change')
      }
      s.revenge=true;board.resize(s);draw()
      check(canvas.width*7===canvas.height*11&&tiles>initial,'Revenge rim not rebuilt')
      s.revenge=false;board.resize(s);draw()
      check(pixel(4.5,2.5)===bare,'Wrong floor after resize')
      const b={k:22,owner:0,at:143}
      s.bombs=[b];draw()
      const edge=pixel(5.02,2.5)
      b.at=142;draw()
      const lit=pixel(5.02,2.5)
      check(lit!==edge,'Missing warning at 42 ticks')
      b.remote=true;draw()
      check(pixel(5.02,2.5)===edge,'Remote bomb has a false warning')
      b.remote=false;b.disguise='power';b.at=143;draw()
      check(pixel(5.02,2.5)===edge,'Early warning on disguised bomb')
      s.gates[22]={d:1,until:150};draw()
      const disguised=canvas.toDataURL()
      s.bombs=[];s.items[22]='power';draw()
      check(disguised===canvas.toDataURL(),'Gate marker reveals a decoy')
      s.players.push({id:'local',slot:1,x:3,y:2,alive:true,online:true,avatar:0,facing:4,dir:-1,kick:true,roll:true})
      const aim=()=>board.draw(s,'local',0,{fx:false,gore:false},1)
      aim()
      const realCard=canvas.toDataURL()
      s.items={};s.bombs=[b];aim()
      check(realCard===canvas.toDataURL(),'Roller route reveals a decoy')
      s.players.pop()
      s.items={};s.gates={};s.bombs=[b]
      b.at=142;draw()
      check(pixel(5.02,2.5)===lit,'Decoy did not reveal its warning')
      // The client may extrapolate 5 ticks, then receive a snapshot only
      // 3 ticks ahead. A confirmed live flame must not blink off and on.
      s.bombs=[];s.fire=[22];s.events=[{kind:'blast',k:22,t:86,paths:[]}]
      board.draw(s,'local',5,{fx:false,gore:false},-1)
      check(pixel(4.5,2.5)!==bare,'Flame gone during prediction before confirmed expiry')
      s.t=103;draw()
      check(pixel(4.5,2.5)!==bare,'Missing last tick of fire')
      s.t=104;s.fire=[];draw()
      check(pixel(4.5,2.5)===bare,'Flame remained after expiry')
      s.t=100;s.events=[]
      s.bombs=[{k:20,owner:0,at:143},{k:22,owner:0,at:130},{k:24,owner:0,at:110}]
      draw()
      return canvas.toDataURL()
    }finally{proto.drawImage=original;root.remove()}
  })
  fs.writeFileSync(path.join(shots,'Bombenwarnung.png'),Buffer.from(preview.split(',')[1],'base64'))
}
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
  if(process.env.TOYBOXTNT_LOOKS){
    await host.click(enter)
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    const change=async(f,bomb,blast)=>{
      await f.locator('[data-personal=bomb]').selectOption(String(bomb))
      await f.locator('[data-personal=blast]').selectOption(String(blast))
    }
    const figure=async i=>{
      await h.locator('#characters button[data-avatar="'+i+'"]').click()
      await h.locator('canvas.personal-preview[data-avatar="'+i+'"]').waitFor({state:'attached'})
    }
    const chosen=async f=>f.locator('body').evaluate(()=>[window.lcPersonal.bomb,window.lcPersonal.blast])
    await figure(6)
    await change(h,1,1)
    await g.locator('#characters button[data-avatar="4"]').click()
    await g.locator('canvas.personal-preview[data-avatar="4"]').waitFor({state:'attached'})
    await change(g,2,2)
    const loaded=()=>state.players[0].bombStyle===1&&state.players[0].blastStyle===1&&
      state.players[1].bombStyle===2&&state.players[1].blastStyle===2
    await wait(loaded)
    await figure(7)
    assert.deepEqual(await chosen(h),[0,0])
    await change(h,2,1)
    await figure(6)
    assert.deepEqual(await chosen(h),[1,1])
    await figure(7)
    assert.deepEqual(await chosen(h),[2,1])
    await h.locator('.personal-reset').click()
    assert.deepEqual(await chosen(h),[0,0])
    await figure(6)
    assert.deepEqual(await chosen(h),[1,1])
    assert.deepEqual(await chosen(g),[2,2])
    await wait(loaded)
    await guest.reload()
    await g.locator('canvas.personal-preview[data-avatar="4"]').waitFor({state:'attached'})
    assert.deepEqual(await chosen(g),[2,2])
    await wait(loaded)
    await h.locator('#mode').selectOption('classic')
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.phase==='play'&&state.t>=0)
    assert(loaded())
    await Promise.all([h.locator('#board').press('Space'),g.locator('#board').press('Space')])
    await wait(()=>state.bombs.length===2)
    // Draw the same instant without moving characters obscuring their bombs.
    async function sample(f,s,swap=false){
      return f.locator('#board').evaluate(async(el,{s,swap})=>{
        const {renderer,ready}=await import('./board.js')
        await ready
        const root=document.createElement('div')
        document.body.append(root)
        const field=document.createElement('div'),c=document.createElement('canvas')
        root.attachShadow({mode:'open'}).append(field)
        field.id='field';field.style.cssText='width:990px;height:630px'
        field.append(c)
        try{
          for(const p of s.players)p.alive=false
          if(swap)for(const p of s.players){
            p.bombStyle=3-p.bombStyle;p.blastStyle=3-p.blastStyle
          }
          const r=renderer(c)
          r.resize(s);r.draw(s,'watch',0,{fx:false,gore:false},-1)
          return c.toDataURL()
        }finally{root.remove()}
      },{s,swap})
    }
    const compare=async(s,name)=>{
      const picture=await sample(h,s)
      assert(picture===await sample(g,s),name+' depends on viewer')
      assert(picture!==await sample(h,s,true),name+' ignores owner')
      fs.writeFileSync(path.join(shots,name+'.png'),Buffer.from(picture.split(',')[1],'base64'))
    }
    await compare(state,'Bombendesigns')
    await wait(()=>state.events.filter(e=>e.kind==='blast').length===2)
    assert.deepEqual(state.events.filter(e=>e.kind==='blast').map(e=>e.owner).sort(),[0,1])
    await compare(state,'Explosionsfarben')
    assert.deepEqual(errors,[])
    console.log('PASS per-character selection, reset, host/guest matching bombs and blasts, swapped ownership')
    return
  }
  if(process.env.TOYBOXTNT_FAST){
    await host.click(enter)
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    await h.locator('#mode').selectOption('classic')
    await h.locator('#fill').click()
    await wait(()=>state.players.length===12)
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.t>=1)
    const button=h.locator('#fast')
    assert(await button.isHidden())
    await h.locator('#board').press('Space')
    await wait(()=>!state.players[0].alive)
    assert(state.players[1].alive)
    assert(await button.isHidden())
    await g.locator('#board').press('Space')
    await button.waitFor()
    assert(await g.locator('#fast').isHidden())
    assert(!state.fast)
    await snap(host,'Bots-Vorspulen')
    await button.click()
    await g.locator('#fastSpeed').waitFor()
    assert.equal(await g.locator('#fastSpeed').textContent(),'8×')
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    await snap(host,'Bots-8x')
    await host.keyboard.press('KeyE')
    await g.locator('#fastSpeed').waitFor({state:'hidden'})
    await wait(()=>!state.fast)
    for(const [width,height] of [[390,844],[568,320],[844,390],[1280,720]]){
      await host.setViewportSize({width,height})
      assert(await button.evaluate(b=>b.scrollWidth<=b.clientWidth+1&&
        b.getBoundingClientRect().right<=document.querySelector('#list').getBoundingClientRect().left))
      if(width===844)await snap(host,'Bots-Handheld')
    }
    await button.click()
    await wait(()=>state.fast)
    await wait(()=>state.phase==='pause',26000)
    assert(!state.fast)
    await button.waitFor({state:'hidden'})
    await wait(()=>state.round===2)
    assert(!state.fast)
    assert(await button.isHidden())
    assert.deepEqual(errors,[])
    console.log('PASS host-only 8x, guest indicator, normal speed, handheld, pause and next round')
    return
  }
  if(process.env.TOYBOXTNT_HUD){
    // Hold actual incoming frames in FIFO order on the host only.
    await host.addInitScript(()=>{
      window.WebSocket=class extends WebSocket{
        constructor(...args){
          super(...args)
          if(!this.url.endsWith('/socket/toyboxtnt'))return
          const queue=[]
          this.addEventListener('message',e=>{
            if(window.hold){queue.push(e.data);e.stopImmediatePropagation()}
          })
          window.release=()=>{
            window.hold=false
            for(const data of queue.splice(0))this.dispatchEvent(new MessageEvent('message',{data}))
          }
        }
      }
    })
    await host.click(enter)
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    await h.locator('#mode').selectOption('classic')
    await readyAll(browser)
    await h.locator('#start').click()
    await host.bringToFront()
    const board=h.locator('#board'),supply=h.locator('#supply'),lag=h.locator('#inputLag')
    await board.click()
    await wait(()=>state.t>=1)
    for(const [width,height] of [[390,844],[568,320],[844,390],[1280,720],[844,390]]){
      await host.setViewportSize({width,height})
      const box=await supply.evaluate(el=>{
        const free=document.getElementById('freeBombs'),limit=document.getElementById('bombLimit')
        return {fits:el.scrollWidth<=el.clientWidth+1,bigger:free.offsetHeight>limit.offsetHeight}
      })
      assert(box.fits,'stock overflow at '+width)
      if(width<=980)assert(box.bigger,'free count must stand out at '+width)
    }
    const value=h.locator('#capacity')
    assert.equal(await value.textContent(),'1/1')
    const clock=await h.locator('#clock').boundingBox()
    assert(await lag.isHidden())
    await board.evaluate(()=>window.hold=true)
    // A movement press and release should warn even without a placement.
    await host.keyboard.press('ArrowUp')
    await lag.waitFor()
    assert(await g.locator('#inputLag').isHidden())
    assert.deepEqual(await h.locator('#clock').boundingBox(),clock)
    for(const [width,height] of [[568,320],[390,844],[844,390]]){
      await host.setViewportSize({width,height})
      const badge=await lag.boundingBox(),time=await h.locator('#clock').boundingBox()
      assert(badge&&badge.x>=0&&badge.x+badge.width<=time.x,'signal covers clock at '+width)
    }
    await board.evaluate(()=>window.release())
    await lag.waitFor({state:'hidden'})
    await board.evaluate(()=>window.hold=true)
    await host.keyboard.press('Space')
    await h.locator('#plantStatus').filter({hasText:'Warte'}).waitFor()
    await lag.waitFor()
    assert.equal(await value.textContent(),'1/1','pending is not a confirmed bomb')
    await snap(host,'Handheld-Warten')
    await board.evaluate(()=>window.release())
    await lag.waitFor({state:'hidden'})
    await h.locator('#supply.empty').waitFor()
    assert.equal(await value.textContent(),'0/1')
    await snap(host,'Handheld-Leer')
    const left=state.players[0].x<state.w/2
    await host.keyboard.down('ArrowUp')
    await wait(()=>state.players[0].y<=2.15)
    await host.keyboard.up('ArrowUp')
    const side=left?'ArrowLeft':'ArrowRight'
    await host.keyboard.down(side)
    await wait(()=>left?state.players[0].x<=1.2:state.players[0].x>=8.8)
    await host.keyboard.up(side)
    await h.locator('#supply.refill').waitFor()
    assert.equal(await value.textContent(),'1/1')
    await snap(host,'Handheld-Bereit')
    await h.locator('#supply.refill').waitFor({state:'hidden'})
    assert(await lag.isHidden())
    assert(await g.locator('#supply.refill').isHidden())
    assert.deepEqual(errors,[])
    console.log('PASS handheld stock, private input delay, FIFO recovery, spent and restored bomb')
    return
  }
  if(process.env.TOYBOXTNT_RENDER){
    await host.click(enter)
    await h.locator('#players .line').first().waitFor({state:'attached'})
    await checkRendering(h)
    assert.deepEqual(errors,[])
    console.log('PASS personal preview, floor cache, board resize, fuse warning, remote and decoy')
    return
  }
  if(process.env.TOYBOXTNT_TEAMS){
    await host.click(enter)
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    const other=await joinGuest(local,1)
    await wait(()=>state.players.length===3)
    await h.locator('#mode').selectOption('team')
    await h.locator('#teamActions').waitFor()
    await g.locator('#teamBars').waitFor()
    assert.equal(await g.locator('#teamActions').isVisible(),false)
    assert.equal(await h.locator('#start').isDisabled(),true)
    assert.match(await g.locator('#teamBars').innerText(),/Rot \(2\)/)
    await h.locator('#friendly').click()
    await g.locator('#teamHint').filter({hasText:'Ohne Wertung'}).waitFor()
    await snap(host,'Team-Werkbank')
    if(process.env.TOYBOXTNT_FRIENDLY){
      await readyAll.socketPlayers(host,'toyboxtnt',[other])
      await readyAll(browser)
      await h.locator('#start').click()
      await g.locator('#friendlyStatus').waitFor()
      assert(state.friendly&&state.players.length===3)
      assert.deepEqual(errors,[])
      console.log('PASS host and guests start an explicitly unranked match')
      return
    }
    await h.locator('#balanceBots button').nth(2).click()
    await wait(()=>state.players.length===4&&!state.friendly)
    await g.locator('#teamBars').filter({hasText:'Schwer'}).waitFor()
    assert.deepEqual(state.players.map(p=>p.team),[0,1,0,1])
    await h.locator('#switches').uncheck()
    await h.locator('#gateDemo').waitFor({state:'hidden'})
    await h.locator('#switches').check()
    for(const direction of ['Norden → Osten','Osten → Süden','Süden → Westen','Westen → Norden']){
      await h.locator('#gateDemo').click()
      assert.equal(await h.locator('#gatePath').textContent(),direction)
    }
    await host.waitForTimeout(700)
    await snap(host,'Team-Ausgleich')
    await readyAll.socketPlayers(host,'toyboxtnt',[other])
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.phase==='play')
    assert.deepEqual(state.players.map(p=>p.team),[0,1,0,1])
    assert.deepEqual(errors,[])
    console.log('PASS team preview, friendly consent, explicit bot, switch demo, host and guest')
    return
  }
  if(process.env.TOYBOXTNT_FEEDBACK){
    // Compare the actual waveform for the last of eight players with their own isolated pickup.
    const sound=await host.evaluate(async()=>{
      const {localPickup}=await import('/toyboxtnt/feedback.js')
      const events=Array.from({length:8},(_,slot)=>({kind:'take',slot,t:1,item:slot===7?'life':'speed'}))
      const render=async(list,n)=>{
        const {audio,unlock}=await import('/toyboxtnt/audio.js?mix='+n)
        const offline=new OfflineAudioContext(1,22050,44100)
        Object.defineProperty(offline,'state',{value:'running'})
        const real=window.AudioContext
        window.AudioContext=class{constructor(){return offline}}
        try{
          unlock()
          const s={phase:'play',t:1,events:list,bombs:[]},prev={...s,t:0}
          audio(s,prev,localPickup(s,prev,{slot:7,alive:true}))
          audio(s,s)
          return (await offline.startRendering()).getChannelData(0)
        }finally{window.AudioContext=real}
      }
      const own=await render([events[7]],1),mix=await render(events,2),other=await render([events[0]],3)
      const peak=signal=>signal.reduce((max,v)=>Math.max(max,Math.abs(v)),0)
      return {signal:peak(own),mixDiff:peak(mix.map((v,i)=>v-own[i])),otherDiff:peak(mix.map((v,i)=>v-other[i]))}
    })
    assert(sound.signal>.01&&sound.mixDiff<.00001&&sound.otherDiff>.01,JSON.stringify(sound))
    await host.click(enter)
    guest=await page(local+'?spiel=toyboxtnt','Mira')
    const g=frame(guest)
    await g.locator('#players .line').nth(1).waitFor({state:'attached'})
    const others=await Promise.all(Array.from({length:6},(_,i)=>joinGuest(local,i+1)))
    await wait(()=>state.players.length===8)
    await h.locator('#mode').selectOption('classic')
    await readyAll.socketPlayers(host,'toyboxtnt',others)
    await readyAll(browser)
    await h.locator('#start').click()
    await wait(()=>state.t>=1)
    await host.bringToFront()
    await h.locator('#board').click()
    const {x,y}=state.players[0],dy=y===2?1:-1
    const status=h.locator('#plantStatus')
    await host.keyboard.press('Space')
    await status.filter({hasText:'Gelegt'}).waitFor()
    await snap(host,'Eigene-Bombe')
    await host.keyboard.press('Space')
    await status.filter({hasText:'Belegt'}).waitFor()
    assert.equal(await g.locator('#plantStatus').isVisible(),false)
    assert(others.every(p=>!p.plantResult))
    await snap(host,'Feld-belegt')
    // The guaranteed crate is two cells outwards. Take the bend to avoid the blast.
    const move=async(axis,sign,target)=>{
      const key='Arrow'+(axis==='x'?(sign>0?'Right':'Left'):(sign>0?'Down':'Up'))
      await host.keyboard.down(key)
      await wait(()=>sign*(state.players[0][axis]-target)>=-.12)
      await host.keyboard.up(key)
    }
    await move('x',1,x+1)
    await host.keyboard.press('Space')
    await status.filter({hasText:'Vorrat leer'}).waitFor()
    await move('y',dy,y+dy)
    await wait(()=>!state.bombs.length&&!state.fire.length)
    assert(state.players[0].alive)
    await move('x',-1,x)
    await move('y',-dy,y-2*dy)
    await h.locator('#gain').filter({hasText:'Bomben 1 → 2'}).waitFor()
    assert.equal(await g.locator('#gain').isVisible(),false)
    await snap(host,'Doppellunte')
    await h.locator('#gain').waitFor({state:'hidden'})
    assert.equal(await h.locator('#capacity').textContent(),'2/2')
    for(const [width,height] of [[844,390],[390,844],[521,310],[568,320]]){
      await host.setViewportSize({width,height})
      const overflow=await h.locator('#hud').evaluate(async hud=>{
        const {pickupLabel,plantLabels}=await import('./feedback.js')
        const {items}=await import('./items.js')
        const {icon}=await import('./icons.js')
        const el=id=>hud.querySelector('#'+id)
        const gain=el('gain'),badge=el('pickupBadge'),word=el('plantStatus')
        gain.hidden=badge.hidden=word.hidden=false
        badge.replaceChildren(icon('speed'))
        const bad=[]
        for(const item of Object.keys(items)){
          gain.textContent=pickupLabel({item,before:1,after:2,curse:'slow'})
          if(gain.scrollWidth>gain.clientWidth+1)bad.push(gain.textContent)
        }
        for(const label of Object.values(plantLabels)){
          word.textContent=label
          if(word.scrollWidth>word.clientWidth+1)bad.push(label)
        }
        gain.hidden=badge.hidden=word.hidden=true
        return bad
      })
      assert.deepEqual(overflow,[],width+'px '+overflow.join(', '))
    }
    assert.deepEqual(errors,[])
    console.log('PASS private placement, occupied cell, empty stock and guaranteed upgrade with eight players')
    return
  }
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
      await wait(()=>state.players.filter(p=>p.alive).length===2)
      await wait(()=>state.t>=26*60)
      assert.equal(state.showdown,null)
      assert(!state.grid.includes('X'))
      await snap(host,'Luntenduell')
      await wait(()=>state.phase==='pause')
      assert.equal(state.players.filter(p=>p.alive).length,1)
      assert.equal(state.end,30*60)
      await h.locator('#message').filter({hasText:'Letzte Lunte ohne Übergabe'}).waitFor()
    }else{
      await g.locator('#board').press('Space')
      await wait(()=>state.bombs.length===2)
      await snap(host,'Fuses-'+mode)
      await h.locator('#showdown').waitFor()
      await snap(host,'Showdown-'+mode)
      assert.equal(await h.locator('#scoreRows .out').count(),2)
      if(mode==='revenge'){
        await h.locator('#ghostStatus').waitFor()
        assert.equal(await h.locator('#returnStatus').textContent(),'Rückkehr möglich')
        await h.locator('#ghostHeart').waitFor()
        await wait(()=>state.t>=state.players[0].ghost.ready)
        const rail=state.players[0].ghost.rail
        await host.keyboard.down('ArrowRight')
        await wait(()=>state.players[0].ghost.rail!==rail)
        await host.keyboard.up('ArrowRight')
        await host.keyboard.press('Space')
        await wait(()=>state.throws.length===1)
        assert.match(await h.locator('#throwStatus').textContent(),/\d s/)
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
    await openGuide(h)
    assert.equal(await h.locator('#tiles canvas').count(),26)
    assert.match(await h.locator('#tiles').innerText(),/Kickender Schuh/i)
    await snap(host,'Extras')
    await h.locator('[data-chapter=items]>summary').click()
    await h.locator('[data-chapter=bombs]>summary').click()
    assert.match(await h.locator('[data-chapter=bombs]').textContent(),/Erst mit dem Kickenden Schuh/)
    await snap(host,'Weichen')
    await h.locator('[data-topic=options]>summary').click()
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
    await h.locator('#catalog button:visible').click()
    await h.locator('#list').click()
    await snap(host,'Holz-Rangliste')
    await h.locator('#list').click()
    await guest.setViewportSize({width:375,height:740})
    await g.locator('#nickname').filter({hasText:'Mira'}).waitFor()
    await frame(watcher).locator('#nickname').filter({hasText:'Tribüne'}).waitFor()
    await guest.waitForTimeout(140);await snap(guest,'Holz-Hochformat')
    const toggle=await guest.locator('#chatToggle').boundingBox()
    const arena=await g.locator('#board').boundingBox()
    assert(toggle&&toggle.y>=arena.y+arena.height&&toggle.y+toggle.height<=740,'Chat covers the portrait arena')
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
    await openGuide(h)
    await snap(host,'Extras')
    await h.locator('[data-topic=options]>summary').click()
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
