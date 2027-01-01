// Run with node tests/vectorfall-music.cjs [runtime/LANcade.exe].
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process')
const exe=process.argv[2]
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
async function check(){
  const url=await address
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<button></button>'}))
    await page.goto(url)
    const tracks=await page.evaluate(async()=>{
      const {sectors}=await import('/vectorfall/rules.js')
      return ['Lobby',...sectors].map((s,i)=>'/vectorfall/music/0'+i+'-'+s.replaceAll(' ','')+'.ogg')
    })
    assert.equal(tracks.length,9)
    for(const id of ['count',0,21]){
      const response=await page.request.get(new URL('/vectorfall/disc/'+id,url).href)
      assert.equal(response.status(),404,'obsolete disc endpoint '+id)
    }
    const dir='app/public/vectorfall/effects'
    for(const file of fs.readdirSync(dir)){
      const r=await page.request.get(new URL('/vectorfall/effects/'+file,url).href)
      assert.equal(r.status(),200,file)
      assert.ok((await r.body()).equals(fs.readFileSync(path.join(dir,file))),file)
    }
    for(const file of tracks){
      const r=await page.request.get(new URL(file,url).href)
      assert.equal(r.headers()['content-type'],'audio/ogg')
      assert.ok((await r.body()).equals(fs.readFileSync(path.join('app/public',file))),file)
    }
    await page.evaluate(async tracks=>{
      const {audio}=await import('/vectorfall/audio.js')
      const {roomMusic}=await import('/room-music.js')
      const {course}=await import('/vectorfall/rules.js')
      const {lobby}=await import('/vectorfall/music.js')
      const wait=ms=>new Promise(r=>setTimeout(r,ms))
      const check=(ok,msg)=>{if(!ok)throw Error(msg)}
      const decks=[],hits=[],sources=new Map()
      const load=window.fetch,create=URL.createObjectURL,connect=AudioNode.prototype.connect
      const files=new WeakMap()
      window.fetch=async(file,opts)=>{
        if(String(file).includes('/vectorfall/effects/'))return load(file,opts)
        hits.push(file)
        const response=await load(file,opts)
        const blob=await response.blob()
        files.set(blob,file)
        return {ok:response.ok,blob:async()=>blob}
      }
      URL.createObjectURL=blob=>{
        const url=create(blob)
        sources.set(url,files.get(blob))
        return url
      }
      AudioNode.prototype.connect=function(node,...rest){
        if(this instanceof MediaElementAudioSourceNode)decks.push({a:this.mediaElement,g:node.gain})
        return connect.call(this,node,...rest)
      }
      const live=()=>decks.filter(d=>!d.a.paused)
      async function expect(file){
        for(let i=0;i<100;i++){
          const playing=live()
          if(!file&&!playing.length)return
          if(file&&playing.length===1&&sources.get(playing[0].a.src)===file&&playing[0].g.value>.25){
            check(playing[0].a.loop,'loop disabled')
            return playing[0]
          }
          await wait(35)
        }
        throw Error('Expected '+file+' found '+live().map(d=>sources.get(d.a.src)))
      }
      window.LANcadeAudio={effects:true,music:true}
      const button=document.querySelector('button'),room=roomMusic('vectorfall',button,t=>t)
      const sound=audio()
      room.show(true);sound.set(false,lobby)
      const menu=await expect(tracks[0])
      button.click();await expect(null)
      const position=menu.a.currentTime
      button.click();await expect(tracks[0])
      check(menu.a.currentTime>position,'lobby restarted')
      const track=course(117,{mode:'standard',sector:0,tempo:100,protect:15,events:true})
      sound.set(true,track(0).sector);room.show(false)
      for(let i=0;i<8;i++){
        const id=track(i*4).sector
        sound.sector(id)
        for(let j=0;j<100&&live().length!==2;j++)await wait(15)
        await wait(400)
        const power=live().reduce((s,d)=>s+d.g.value**2,0)
        check(live().length===2&&power>.065&&power<.14,'fade power '+power)
        const d=await expect(tracks[i+1])
        check(await sound.ready(),'engine, effects or ambience not ready for '+id)
        d.a.currentTime=d.a.duration-.14
        await wait(500)
        check(d.a.currentTime<1&&!d.a.paused,'loop '+id)
        sound.sector(id)
      }
      check(hits.join()===tracks.join(),'unexpected fetch '+hits)
      sound.toggle();await expect(null)
      sound.toggle();await expect(tracks[8])
      LANcadeAudio.music=false;dispatchEvent(new Event('lancadeaudiochange'));await expect(null)
      LANcadeAudio.music=true;dispatchEvent(new Event('lancadeaudiochange'));await expect(tracks[8])
      sound.sector(1);await wait(300);sound.sector(0);await wait(40);sound.sector(4)
      await expect(tracks[5])
      sound.set(false)
      const awards=sound.createScore()
      awards.play();await expect(tracks[0])
      awards.stop();await expect(null)
      sound.set(true,6);await expect(tracks[7])
      check(await sound.ready(),'rematch ambience')
      const {profiles}=await import('/vectorfall/engine-audio.js')
      const {ships}=await import('/vectorfall/rules.js')
      check(profiles.length===ships.length&&new Set(profiles.map(String)).size===ships.length,'ship profiles')
      const started=new Set(),proto=AudioBufferSourceNode.prototype
      const {start,stop}=proto
      proto.start=function(...args){started.add(this);return start.apply(this,args)}
      proto.stop=function(...args){started.delete(this);return stop.apply(this,args)}
      try{
        sound.speed(560,1,0,0,100)
        const layers=[...started].filter(n=>n.loop)
        check(layers.length===4&&layers.every(n=>n.buffer.numberOfChannels===1),'engine loops')
        // Queued pulses must survive both the modulation throttle and a skipped neutral frame.
        const change=(steer,to)=>sound.speed(560,0,steer,0,100,-90,0,0,null,0,0,to)
        const hits=()=>[...started].filter(n=>!n.loop).length
        change(.5,0);change(.9,0);change(.4,0)
        check(hits()===1,'one magnetic pulse per lane')
        change(.55,1);change(-.6,0)
        check(hits()===3,'queued move and reversal')
        change(0,0);change(0,0)
        check(hits()===4,'one soft lock at rest')
        for(let i=0;i<30;i++)sound.effect('rail')
        sound.approach({k:7,closed:[0]},74,0)
        for(let i=0;i<20;i++)sound.effect('pickup')
        const cues=[...started].filter(n=>!n.loop)
        check(cues.length===10&&cues.some(n=>n.priority===3),'voice priority')
        check(cues.every(n=>n.buffer===cues[0].buffer&&n.buffer.sampleRate===24000),'shared bank')
      }finally{proto.start=start;proto.stop=stop}
      room.dispose();sound.close()
      check(decks.length===2&&decks.every(d=>d.a.paused&&!d.a.getAttribute('src')),'cleanup')
    },tracks)
    assert.deepEqual(errors,[])
    console.log('VECTOR FALL: music, effects, 8 sector transitions, mute, awards, rematch, engine profiles, voice budget and cleanup OK')
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill())
