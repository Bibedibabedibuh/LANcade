// Run with local Chrome and Playwright. CLI: [series|duel|full|bots|secrets|audio|objects|bonus|fire] [runtime/LANcade.exe]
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
  if(mode==='objects'){
    const result=await host.evaluate(async()=>{
      const {art,atlasHeight,frameAt}=await import('/jumpprix/objects.js')
      const {inventory}=await import('/jumpprix/draw.js')
      const img=new Image()
      img.src='/jumpprix/objects.png'
      await img.decode()
      if(img.height!==atlasHeight)throw Error('Incorrect atlas height')
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true})
      canvas.width=img.width;canvas.height=img.height
      c.drawImage(img,0,0)
      let count=0
      for(const [name,a] of Object.entries(art)){
        const frames=new Set()
        for(let i=0;i<a.count;i++){
          const idx=frameAt(a,a.ticks*i)
          const data=c.getImageData(idx*a.w,a.y,a.w,a.h).data
          const pixels=new Uint32Array(data.buffer)
          if(!pixels.some(n=>n>>>24)||pixels.includes(0xffff00ff))throw Error('Missing frame or visible key: '+name)
          frames.add(pixels.join())
          count++
        }
        if(a.count>1&&frames.size<2)throw Error('Static strip: '+name)
      }
      canvas.width=canvas.height=32
      const icon=(id,t,fx)=>{
        inventory(canvas,id,t,fx)
        return canvas.toDataURL()
      }
      const icons=new Set()
      for(let i=1;i<=5;i++){
        const still=icon(i,0,false)
        if(icon(i,78,false)!==still)throw Error('FX bypassed')
        if(i!==4&&![5,12,78].some(t=>icon(i,t,true)!==still))throw Error('Static item '+i)
        icons.add(still)
      }
      for(const id of [6,'green','red','buzzy','galoomba']){
        const still=icon(id,0,false)
        if(!c.getImageData(0,0,32,32).data.some(v=>v))throw Error('Missing icon '+id)
        if(still!==icon(id,48,true))throw Error('Moving held item '+id)
        icons.add(still)
      }
      const poses=new Image()
      poses.src='/jumpprix/native.png'
      await poses.decode()
      const {characters}=await import('/jumpprix/characters.js')
      const rows=characters.length*2
      if(poses.width!==21*32||poses.height!==rows*32)throw Error('Incorrect player atlas size')
      const palettes=new Set()
      const riders=new Set()
      const frames=Array.from({length:rows},()=>new Set())
      for(let row=0;row<rows;row++)for(let pose=0;pose<21;pose++){
        c.clearRect(0,0,32,32)
        c.drawImage(poses,pose*32,row*32,32,32,0,0,32,32)
        const pixels=c.getImageData(0,0,32,32).data
        let min=32,max=0,left=32,right=0
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]){
          const y=i>>7,x=(i>>2)&31
          left=Math.min(left,x);right=Math.max(right,x)
          min=Math.min(min,y);max=Math.max(max,y)
        }
        if(max<min||row%2===0&&max-min>23||row%2===1&&max-min<24)
          throw Error('Wrong pose size '+row+'/'+pose)
        if(!pose){
          if(max!==31||max-min+1!==(row%2?28:20)||right-left+1>18)
            throw Error('Wrong standing proportions '+row)
          palettes.add(canvas.toDataURL())
        }
        const key=canvas.toDataURL()
        if(pose>=18){
          if(frames[row].has(key)||riders.has(key))throw Error('Reused rider '+row+'/'+pose)
          if(left<1||right>=31||max<27||max>31)throw Error('Rider outside saddle '+row+'/'+pose)
          riders.add(key)
        }
        frames[row].add(key)
        count++
      }
      const foes=new Image()
      foes.src='/jumpprix/foes.png'
      await foes.decode()
      canvas.width=foes.width;canvas.height=foes.height
      c.drawImage(foes,0,0)
      for(const [row,total] of [11,11,4+4+6,13,9,9,9,16,8,9].entries()){
        const states=new Set()
        for(let i=0;i<total;i++){
          const rgba=c.getImageData(i*48,row*40,48,40).data
          const pixels=new Uint32Array(rgba.buffer)
          if(!pixels.some(n=>n>>>24))throw Error('Empty ROM sprite '+row+'/'+i)
          states.add(pixels.join())
          count++
        }
        if(states.size<total/2)throw Error('Missing enemy poses '+row)
      }
      const items=new Image()
      items.src='/jumpprix/items.png'
      await items.decode()
      canvas.width=items.width;canvas.height=items.height
      c.drawImage(items,0,0)
      for(let i=0;i<63;i++){
        const pixels=new Uint32Array(c.getImageData(i%16*32,(i>>4)*32,32,32).data.buffer)
        if(!pixels.some(n=>n>>>24))throw Error('Missing item or rider '+i)
        count++
      }
      const suits=new Image()
      suits.src='/jumpprix/fire.png'
      await suits.decode()
      if(suits.width!==23*32||suits.height!==characters.length*32)throw Error('Incorrect fire poses')
      canvas.width=canvas.height=32
      const throws=new Set()
      for(let row=0;row<characters.length;row++)for(let col=0;col<23;col++){
        c.clearRect(0,0,32,32)
        c.drawImage(suits,col*32,row*32,32,32,0,0,32,32)
        if(!c.getImageData(0,0,32,32).data.some(v=>v))throw Error('Missing fire pose '+row+'/'+col)
        const key=canvas.toDataURL()
        if(!col&&palettes.has(key))throw Error('Missing fire palette '+row)
        if(col>=21) throws.add(key)
        count++
      }
      if(throws.size!==characters.length*2)throw Error('Duplicate throw')
      const flight=new Image()
      flight.src='/jumpprix/flight.png'
      await flight.decode()
      canvas.width=canvas.height=48
      const posesInFlight=new Set()
      if(flight.width!==6*48||flight.height!==characters.length*48)throw Error('Incorrect cape atlas size')
      for(let i=0;i<characters.length*6;i++){
        c.clearRect(0,0,48,48)
        c.drawImage(flight,i%6*48,Math.floor(i/6)*48,48,48,0,0,48,48)
        const data=c.getImageData(0,0,48,48).data
        let yellow=0,body=0
        for(let j=0;j<data.length;j+=4){
          if(!data[j+3])continue
          if(data[j]===255&&data[j+1]===255&&data[j+2]===0)yellow++
          if(j>=48*30*4)body++
        }
        if(yellow<30||body<40)throw Error('Missing cape or body '+i)
        posesInFlight.add(canvas.toDataURL());count++
      }
      if(posesInFlight.size!==characters.length*6)throw Error('Duplicate cape poses')
      canvas.width=canvas.height=32
      for(const id of [6,7,8,9,'key','switch','mount']){
        inventory(canvas,id,0,true,true)
        if(!c.getImageData(0,0,32,32).data.some(v=>v))throw Error('Missing classic icon '+id)
      }
      if(frames.some(row=>row.size<14))throw Error('Missing distinct player actions')
      if(palettes.size!==rows)throw Error('Player rows are identical')
      return {icons:icons.size,count}
    })
    assert.equal(result.icons,9) // Held green shell also serves as the inventory icon.
    assert.deepEqual(errors,[])
    console.log(result.count,'Animationsbilder und',result.icons,'Inventarsymbole geprüft')
    return
  }
  if(mode==='audio'){
    const clips=new Set()
    host.on('response',res=>{
      if(!res.url().includes('/jumpprix/audio/')||!res.url().endsWith('.ogg'))return
      if(res.status()!==200||res.headers()['content-type']!=='audio/ogg')errors.push(res.url())
      clips.add(res.url())
    })
    await host.mouse.click(1,1)
    const result=await host.evaluate(async()=>{
      const sleep=ms=>new Promise(r=>setTimeout(r,ms))
      const wait=async check=>{
        for(let i=0;i<200;i++){if(check())return;await sleep(25)}
        throw Error('Audio timeout '+check+' '+JSON.stringify({decoded,starts}))
      }
      const decoded=[],starts=[]
      let meter
      class Probe extends AudioContext{
        constructor(opt){
          super(opt)
          meter=this.createAnalyser()
          meter.fftSize=4096
        }
        createGain(){
          const gain=super.createGain()
          if(!this.output){this.output=gain;gain.connect(meter)}
          return gain
        }
        async decodeAudioData(data){
          const buf=await super.decodeAudioData(data)
          decoded.push(buf.getChannelData(0).some(v=>Math.abs(v)>.001))
          return buf
        }
        createBufferSource(){
          const src=super.createBufferSource(),start=src.start.bind(src)
          src.start=(...args)=>{
            starts.push([src.loop,src.loopStart,src.buffer.duration])
            start(...args)
          }
          return src
        }
      }
      window.AudioContext=Probe
      const {sounds,audio,unlock,finish,stop}=await import('/jumpprix/audio.js')
      const s={round:1,t:-180,switches:{},rolls:[]},p={id:1,x:0,split:[]}
      const audible=()=>{
        const samples=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(samples)
        return samples.some(v=>Math.abs(v)>.001)
      }
      unlock()
      await wait(()=>decoded.length===29)
      sounds(s,p)
      s.t=1;p.jumpAt=1
      sounds(s,p)
      await wait(()=>starts.length===4&&audible())
      audio(false)
      await sleep(420)
      if(audible())throw Error('Mute failed')
      audio(true)
      for(const x of [150,240,300,390,450]){
        const before=starts.length
        s.t+=90;p.x=x;sounds(s,p)
        await wait(()=>starts.length>before)
      }
      finish()
      await wait(()=>starts.length===10)
      stop()
      Object.assign(s,{round:2,track:'island2',t:-120,mounts:[]})
      p.x=0;sounds(s,p)
      await wait(()=>decoded.length===38)
      s.t=2;sounds(s,p)
      await wait(()=>starts.filter(a=>a[0]).length===8)
      p.riding=true;p.mounted=++s.t;sounds(s,p)
      s.pStart=++s.t;s.pUntil=s.t+704;sounds(s,p)
      s.t=s.pUntil;p.riding=false;sounds(s,p)
      stop()
      return {decoded,starts}
    })
    assert.deepEqual(errors,[])
    assert.equal(clips.size,37)
    assert.equal(result.decoded.length,38)
    assert.ok(result.decoded.every(Boolean))
    assert.equal(result.starts.filter(([loop,start,len])=>loop&&start>0&&start<len).length,8)
    const loops=result.starts.filter(a=>a[0])
    assert.deepEqual(loops.at(-1),loops.at(-2))
    assert.ok(result.starts.some(([loop,,duration])=>!loop&&duration>11&&duration<13))
    assert.equal(result.starts.at(-1)[0],false)
    console.log('37 Tondateien, 8 Schleifen, Yoshi-Musik, P-Schalter, Zielmusik, Audioausgabe und Stummschaltung geprüft')
    return
  }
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
    if(['duel','full','secrets','bonus','fire'].includes(mode)){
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
  const count=['duel','secrets','bonus','fire'].includes(mode)?2:12
  await until(()=>s.players.length===count)
  assert.equal(new Set(s.players.map(p=>p.skin)).size,count)
  assert.equal(await h.locator('#cast button').count(),12)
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
  if(mode==='fire'){
    await h.locator('#track').selectOption('island2')
    await h.locator('#skin').selectOption({index:2})
    await until(()=>s.track==='island2'&&s.players.find(p=>p.id===id).skin===2)
  }
  if(mode==='bonus'){
    await h.locator('#skin').selectOption({index:3})
    await until(()=>s.players.find(p=>p.id===id).skin===3)
  }
  if(mode==='duel'){
    await h.locator('#cast button[title="Kamek"]').click()
    await until(()=>s.players.find(p=>p.id===id).skin===11)
    const remote=guest.frameLocator('iframe')
    assert.ok(await remote.locator('#track').isDisabled())
    for(const track of ['grove','wharf',process.env.JP_TRACK||'forge']){
      await h.locator('#track').selectOption(track)
      await until(()=>s.track===track)
      await remote.locator('#track option[value="'+track+'"]:checked').waitFor({state:'attached'})
    }
    await remote.locator('#skin option:nth-child(12):disabled').waitFor({state:'attached'})
    await h.locator('#skin').selectOption({index:2})
    await until(()=>s.players.find(p=>p.id===id).skin===2)
    await remote.locator('#skin').selectOption({index:11})
    await until(()=>s.players.find(p=>p.id!==id).skin===11)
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
  if(mode==='fire'){
    const kb=host.keyboard
    const walkTo=async(key,position)=>{
      await kb.down('ShiftLeft');await kb.down(key)
      await until(()=>key==='KeyD'?player().x>=position:player().x<=position)
      await kb.up(key);await kb.up('ShiftLeft')
      await until(()=>!player().v)
    }
    await walkTo('KeyD',7.51)
    await kb.down('Space');await until(()=>player().bonk)
    await kb.up('Space');await until(()=>player().floor>=0)
    await walkTo('KeyA',6.44)
    await until(()=>s.drops.some(r=>r.item===9&&s.t-r.at>=63))
    await snap(host,'blume')
    await kb.down('Space');await until(()=>player().y>1.17);await kb.up('Space')
    await kb.down('Space');await until(()=>player().y>2.42);await kb.down('KeyD')
    await until(()=>player().flower)
    await kb.up('Space');await kb.up('KeyD')
    await h.locator('#itemName',{hasText:'Feuerblume'}).waitFor()
    await until(()=>s.t-player().ignite>34)
    await kb.press('KeyE');await until(()=>s.fireballs.length===1)
    await kb.press('KeyE');await until(()=>s.fireballs.length===2)
    await snap(host,'wurf')
    assert.ok(s.fireballs.every(r=>r.owner===player().slot))
    await until(()=>!s.fireballs.length)
    assert.deepEqual(errors,[])
    return
  }
  await host.keyboard.down('KeyD')
  if(mode==='duel'){
    await host.keyboard.down('ShiftLeft')
    await until(()=>player().input.walk&&player().x>.8)
    assert.ok(player().v*6<=21)
    await host.keyboard.up('ShiftLeft')
    await until(()=>!player().input.walk)
  }
  if(mode==='bonus'){
    await until(()=>player().x>=6.1)
    await host.keyboard.up('KeyD')
    await until(()=>player().v===0)
    assert.ok(Math.abs(player().x-8)<.4,'Position am Block '+player().x)
    await host.keyboard.down('Space')
    await until(()=>s.drops.length===1)
    await host.keyboard.up('Space')
    assert.equal(s.opened[0],player().bonk)
    await until(()=>s.t-player().bonk>=14)
    await snap(host,'pilz')
    await host.keyboard.down('KeyD')
    await until(()=>player().big)
    await host.keyboard.up('KeyD')
    assert.equal(s.drops.length,0)
    await h.locator('#itemName',{hasText:'Superpilz'}).waitFor()
    await snap(host,'gross')
    assert.deepEqual(errors,[])
    return
  }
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
  if(mode==='duel'&&s.actors){
    const island=s.track==='island2'
    await until(()=>player().x>=(island?16:19))
    const actor=s.actors.find(a=>a?.kind===(island?'koopa':'super'))
    assert.ok(actor&&Number.isFinite(actor.pose))
    await until(()=>s.actors[actor.id]?.age>actor.age+6)
    assert.notEqual(s.actors[actor.id].x,actor.x)
    await snap(host,s.track+'-gegner')
    if(island){
      assert.ok(s.props.some(r=>r.kind==='switch'))
      assert.deepEqual(s.mounts,[])
    }else{
      assert.ok(s.props.some(r=>r.kind==='key')&&s.props.some(r=>r.kind==='hole'))
      await until(()=>s.drops.some(r=>r.item===6))
      await snap(host,'pilz')
      await until(()=>s.shots.some(r=>r.ball))
      await until(()=>s.shots.filter(r=>!r.ball).length===4)
      await snap(host,'lotus')
    }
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
    const rail=[3,18,24].includes(i)
    const launch={8:2.55,14:4.15,22:4.65}[i]
    const walls=i===4||!!launch
    let jump=i===1?key(2.6,4):walls?key(launch||4,(launch||4)+1.3)&&p.y===0:
      [15,21].includes(i)?key(6,7)||key(13,15)&&p.y>1||key(15.7,17):
      i===11?key(4.3,5.8)||key(10,12)||key(16,17):
      i===6?key(4.2,5.4)||key(8,12.8)||key(16.2,17.4)||key(21,22):
      [12,16].includes(i)?key(6.7,7.9)||key(11.5,12.8)&&p.y>=2||key(17.9,19.1):
      rail?(key(.3,1.9)||key(11.45,12)||key(7,8)&&p.y<1):[5,17].includes(i)?key(1,2)||key(10,11)||key(19.8,21):
      [9,20].includes(i)?key(7.7,9)||key(20,21):[7,13,23].includes(i)?key(14,15):
      i===25?key(9.2,10)||key(20.3,21):key(15.7,17)||key(6,7)
    if([9,20].includes(i)&&x>17&&x<18&&p.floor>=0)jump=true
    if(p.blocked)jump=true
    if(jump&&p.floor>=0&&!down){await host.keyboard.down('Space');down=true;jumpUntil=s.t+25}
    if(down&&s.t>=jumpUntil){await host.keyboard.up('Space');down=false}
    const double=p.air&&(i===1&&p.vy<=2.5&&!p.doubleAt||i===8&&!p.chain&&p.vy<=2.3||
      i===14&&p.chain==='RL'&&p.vy<=3||i===22&&p.chain==='R'&&s.t-p.wallAt>=12)
    const kick=walls&&p.wall&&p.wallUntil>=s.t&&!visited.has(i+'wall'+p.wall)
    const rescue=([9,20].includes(i)&&x>18||[12,16].includes(i)&&x>18&&x<22.4||i===5&&x>20&&x<23.5)&&p.air&&p.vy<0&&p.y<.85&&p.floor<0
    if(double&&!visited.has(i+'air')||kick||rescue){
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
