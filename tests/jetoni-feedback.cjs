// Eight profiles on loopback. Optional first argument: path to LANcade.exe.
const {start,player,card,errors,source,out}=require('./jetoni-browser.cjs')
const readyAll=require('./ready-all.cjs')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')

async function tightBudget(p){
  await p.page.setViewportSize({width:844,height:390})
  const result=await p.f.evaluate(()=>{
    // Keep real inputs and DOM updates, withhold only outbound commands.
    const send=socket.send,cash=me().cash,sent=[]
    socket.send=data=>sent.push(JSON.parse(data).cmd)
    const buy=()=>document.querySelector('[data-send="'+S.me+'"]')
    try{
      me().cash=2
      $('pocketShop').click()
      $('mobileGoods').querySelector('[data-product="coffee"]').click()
      const focus=document.activeElement.tagName
      const overlap=$('board').getBoundingClientRect().right>$('body').parentElement.getBoundingClientRect().left
      drop()
      const hint=$('shopHint').textContent
      buy().click()
      const first=sent.splice(0)
      clearRequests()
      me().cash=3
      syncShop(S)
      buy().click();drop();drop()
      const second=sent.splice(0),label=$('dropText').textContent
      closeDialog()
      const back=document.activeElement.id
      clearRequests()
      me().cash=1
      drop();drop()
      return {focus,overlap,hint,first,second,label,back,last:sent}
    }finally{
      socket.send=send;me().cash=cash;clearRequests();closeDialog();syncShop(S)
    }
  })
  assert.deepEqual(result,{focus:'H2',overlap:false,hint:'1 vorgemerkt · 1 verfügbar',first:['drop'],
    second:['buy','drop'],label:'Warten …',back:'pocketShop',last:['drop']})
  await p.page.setViewportSize({width:390,height:844})
}

async function portraitShop(p){
  const h=p.frame
  await h.locator('#pocketShop').tap()
  await h.locator('#mobileGoods .goods').first().waitFor()
  for(const [width,height] of [[320,568],[360,640],[390,844],[768,1024]]){
    await p.page.setViewportSize({width,height})
    for(const choice of [false,true]){
      if(choice)await h.locator('#mobileGoods [data-product=coffee]').tap()
      const state=await p.f.evaluate(()=>{
        const box=id=>$(id).getBoundingClientRect()
        const top=box('overlay').top
        const visible=['board','cash','drop','tray','shopLane'].every(id=>{
          const r=box(id)
          return r.width>0&&r.top>=0&&r.bottom<=top&&r.left>=0&&r.right<=innerWidth
        })
        const goods=[...document.querySelectorAll('#mobileGoods .goods')]
        return {visible,inert:$('app').inert,lane:box('shopLane').bottom<=box('board').top,
          fits:goods.every(b=>b.getBoundingClientRect().bottom<=innerHeight&&b.scrollWidth<=b.clientWidth+1)}
      })
      assert.deepEqual(state,{visible:true,inert:false,lane:true,fits:true},width+'px '+choice)
      if(choice)await h.locator('#backToShop').tap()
    }
  }
  await p.page.setViewportSize({width:390,height:844})
  await h.locator('#mobileGoods [data-product=coffee]').tap()
  await h.locator('#tray').tap()
  await p.wait(d=>d.holdUntil>d.clock,'steer while choosing a recipient')
  await h.locator('#drop').tap()
  await p.wait(d=>d.occupied>0,'throw with portrait shop open')
  await h.locator('[data-send="7"]').scrollIntoViewIfNeeded()
  await h.locator('#close').tap()
  assert(await h.locator('#overlay').isHidden())
  await p.wait(d=>d.occupied===0,'portrait flight landed')
}

async function burst(host){
  // Hold back delivery to the real client. The engine still sees every command.
  const states=await host.f.evaluate(()=>{
    const ws=socket,receive=ws.onmessage
    ws.onmessage=e=>setTimeout(()=>receive(e),180)
    const result=[]
    for(let i=0;i<4;i++){
      document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}))
      result.push([pendingDrops(),document.querySelectorAll('.pending').length,$('drop').disabled,$('dropText').textContent])
    }
    return result
  })
  assert.deepEqual(states,[[1,1,false,'Einwerfen'],[2,2,false,'Einwerfen'],[3,3,true,'Warten …'],[3,3,true,'Warten …']])
  await host.f.waitForFunction(()=>pendingDrops()===0&&$('dropText').textContent==='Raster voll',null,{timeout:8500})
  assert.equal(host.drops.length,3)
  assert.equal(host.d.players[0].cash,host.d.startCash-3)
  await host.f.waitForFunction(()=>!S.occupied&&!$('drop').disabled)
  // Drop the transport before the next response. Reconnection must not replay it.
  const sent=[]
  host.page.on('websocket',ws=>{
    if(ws.url().endsWith('/socket/jetoni'))ws.on('framesent',({payload})=>sent.push(JSON.parse(payload).cmd))
  })
  await host.f.evaluate(()=>{drop();socket.close()})
  await host.wait(()=>host.connections===2,'reconnect')
  await host.f.waitForFunction(()=>socket.readyState===WebSocket.OPEN&&$('connect').hidden&&pendingDrops()===0&&!S.occupied)
  assert.equal(await host.frame.locator('#slots .pending').count(),0)
  assert(!sent.includes('drop'))
}

async function redirects(host){
  // Deterministic collision. Feed the actual message handler one success and
  // two refusals while two other coins reserve places on this board.
  const state=await host.f.evaluate(()=>{
    const ws=socket,send=ws.send,ids=[],tones=[],sound=tone
    // Start the replay with all three slots free, independent of the last
    // live flight and reconnect snapshots still being delivered by the engine.
    ws.onmessage({data:JSON.stringify({...S,occupied:0,flights:[],events:[],ack:0,error:''})})
    ws.send=data=>ids.push(JSON.parse(data).idRequest)
    tone=f=>tones.push(f)
    drop();drop();drop();drop()
    const flights=[0,1,1].map((src,i)=>({src,dst:0,id:101+i,start:S.clock,path:[],hit:-1}))
    const packet={...S,occupied:3,flights,events:[{type:'drop',seq:seen+1,a:0,b:2}]}
    for(const [i,ack] of ids.entries()){
      ws.onmessage({data:JSON.stringify({...packet,ack,error:i?'Dein Fallraster ist voll.':''})})
    }
    const result=[ids.length,pendingDrops(),tones,$('dropText').textContent,$('dropPeer').textContent,
      document.querySelectorAll('#slots .incoming').length,document.querySelectorAll('#slots .lit').length]
    ws.send=send;tone=sound
    return result
  })
  assert.deepEqual(state,[3,0,[600,950],'Raster voll','Test2',2,3])
}

async function jackpot(p){
  // Replay the same rare jackpot twice with an unrelated simultaneous payout.
  // No random jackpot hunting or production test hooks required.
  return p.f.evaluate(()=>{
    const ws=socket,receive=ws.onmessage
    ws.onmessage=()=>{}
    active=[]
    const players=S.players.map(a=>a.id===5?{...a,name:'Maximilian-Langname'}:a)
    const events=[{type:'win',seq:seen+1,a:S.me,n:3},{type:'jack',seq:seen+2,a:5,n:31}]
    const flights=[{id:555,src:5,dst:1,path:[],hit:-1,start:S.clock}]
    const showFlight=S.me===1||S.me===5
    const packet={...S,players,events,flights:showFlight?flights:[],occupied:+showFlight,error:'',catchEvery:3,catchNext:2}
    const replay=()=>receive({data:JSON.stringify(packet)})
    const sound=tone,tones=[]
    tone=f=>tones.push(f)
    replay()
    const firstTimer=jackTimer
    replay()
    tone=sound
    const notice=$('jackNotice'),win=$('jackWin'),boardBox=$('board').getBoundingClientRect()
    const shown=win.hidden?notice:win,box=shown.getBoundingClientRect()
    return {winner:!win.hidden,notice:!notice.hidden,name:$('jackName').textContent,amount:$('jackAmount').textContent,
      own:win.textContent,once:firstTimer===jackTimer,fanfares:tones.filter(f=>f===2093).length,
      lit:panelFx.jack>=0,values:active.map(a=>a.type),banner:$('banner').hidden,
      fits:shown.scrollWidth<=shown.clientWidth+1&&box.width>0&&$('catchBonus').clientHeight>0&&
        (win.hidden?box.bottom<=boardBox.top+boardBox.height*.094:box.top>boardBox.bottom),
      incoming:!!document.querySelector('#slots .incoming'),outgoing:!!document.querySelector('#slots .outgoing')}
  })
}

async function main(){
  const exe=process.argv[2]&&path.resolve(process.argv[2])
  const server=spawn(exe||process.execPath,exe?['--test']:[source,'--test'],{cwd:path.dirname(exe||source),windowsHide:true})
  let browser
  try{
    const url=await start(server),seats=[]
    browser=await chromium.launch({channel:'chrome',headless:true})
    for(let i=0;i<8;i++){
      const mobile=i===1||i===5
      const p=await player(browser,i?url.replace('127.0.0.1','localhost'):url,'Test'+(i+1),mobile?390:1440,mobile?844:900,mobile)
      if(i===1)await p.page.emulateMedia({reducedMotion:'reduce'})
      if(mobile)await p.page.locator(card+' .enter').tap()
      else await p.page.click(card+' .enter')
      await p.wait(d=>d.mode==='lobby'&&d.me===i,'joining')
      p.f=p.page.frames().find(f=>f.url().includes('/jetoni/'))
      seats.push(p)
    }
    await readyAll(browser)
    await seats[0].frame.locator('#start').click()
    await Promise.all(seats.map(p=>p.wait(d=>d.mode==='run','started')))
    await tightBudget(seats[1])
    await burst(seats[0])
    await redirects(seats[0])
    await portraitShop(seats[1])
    const states=await Promise.all(seats.map(jackpot))
    await Promise.all([1,5].map(i=>seats[i].page.screenshot({path:path.join(out,'jetoni-jack-'+(i===5?'own':'other')+'.png')})))
    for(const [i,s] of states.entries()){
      assert.equal(s.winner,i===5)
      assert.equal(s.notice,i!==5)
      assert.equal(s.lit,i===5)
      assert.equal(s.fanfares,+(i===5))
      assert.equal(s.incoming,i===1)
      assert.equal(s.outgoing,i===5)
      assert(s.once&&s.banner&&s.fits,JSON.stringify(s))
      assert.deepEqual(s.values,['win'])
      if(i===5)assert.equal(s.own,'Jackpot +31')
      else{
        assert.equal(s.name,'Maximilian-Langname')
        assert.equal(s.amount,'· Jackpot 31')
      }
    }
    await Promise.all(seats.map(p=>p.f.waitForFunction(()=>$('jackNotice').hidden&&$('jackWin').hidden)))
    assert.deepEqual(errors,[])
    console.log('PASS Jetoni feedback: burst, reconnect, redirects, one jackpot winner and seven notices')
  }finally{server.kill();await browser?.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
