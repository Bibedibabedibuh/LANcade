// Optional fixture test. Run after galaxy-audio-import.py, with an optional EXE.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
async function run(){
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('LANcade server timeout')),15000)
    server.on('error',reject)
    server.stderr.on('data',d=>console.error(String(d)))
    server.stdout.on('data',d=>{
      const base=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(base){clearTimeout(timer);resolve(base)}
    })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage()
  await page.goto(url)
  // Check that the real server enables the local pack before exercising
  // the Web Audio graph independently from the game clock.
  const advertised=await page.evaluate(async()=>{
    const channel=name=>new WebSocket(location.origin.replace('http','ws')+'/socket/'+name)
    const party=channel('party')
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('No Galaxy Brawl lobby frame')),8000)
      let joined=false
      party.onmessage=({data})=>{
        const m=JSON.parse(data)
        if(m.type==='me'&&!joined){
          joined=true
          party.send(JSON.stringify({type:'open',game:'galaxy'}))
        }else if(m.type==='enter'){
          const game=channel('galaxy')
          game.onmessage=({data})=>{
            clearTimeout(timer)
            resolve(JSON.parse(data).localAudio)
            game.close()
            party.close()
          }
        }
      }
    })
  })
  assert.equal(advertised,true,'local audio fixture is missing or incomplete')
  const result=await page.evaluate(async()=>{
    const {sound}=await import('/galaxy/sound.js')
    const {trackFor,localFiles}=await import('/galaxy/local-audio.js')
    const ctx=new OfflineAudioContext(2,32000*4,32000)
    const seen=new Set(),starts=[],gains=[],hangarStops=[]
    let now=0,music
    // Use real browser decoding and rendering, with no speaker output.
    const originalFetch=window.fetch
    window.fetch=async input=>{
      const response=await originalFetch(input)
      const bytes=await response.arrayBuffer()
      return {ok:response.ok,arrayBuffer:()=>Object.assign(bytes,{file:input.split('/').pop()})}
    }
    window.AudioContext=class{
      get state(){return 'running'}
      get currentTime(){return now}
      get destination(){return ctx.destination}
      createGain(){const gain=ctx.createGain();gains.push(gain);return gain}
      async decodeAudioData(bytes){
        const file=bytes.file
        const buffer=await ctx.decodeAudioData(bytes)
        const pcm=buffer.getChannelData(0)
        if(!pcm.some(v=>Math.abs(v)>.02)||!pcm.every(Number.isFinite))throw Error(file)
        buffer.file=file
        seen.add(file)
        return buffer
      }
      createBufferSource(){
        const source=ctx.createBufferSource(),start=source.start.bind(source),stop=source.stop.bind(source)
        source.start=at=>{starts.push([source.buffer.file,source.loop]);start(at)}
        source.stop=at=>{
          if(source.buffer.file==='mus4.ogg')hangarStops.push(at-now)
          stop(at)
        }
        return source
      }
      createOscillator(){return ctx.createOscillator()}
    }
    window.setInterval=f=>{music=f}
    const state={phase:'lobby',localAudio:true,time:0,settings:{minutes:1,mode:'score'}}
    const update=()=>sound.update(state)
    const wait=async ready=>{
      for(let i=0;i<500;i++){
        if(ready())return
        await new Promise(resolve=>setTimeout(resolve,10))
      }
      throw Error('Missing audio: '+localFiles.filter(name=>!seen.has(name)))
    }
    sound.unlock()
    music()
    sound.update({phase:'connecting',localAudio:true})
    music()
    if(starts.length||seen.size)throw Error('Music before lobby')
    update()
    await wait(()=>seen.size===14&&starts.length)
    music()
    sound.toggle(false)
    const muted=gains[0].gain.value
    const w=state.world={stage:0,boss:0,shots:[],fx:[],weapon:0}
    state.phase='running'
    update()
    const whileMuted=starts.length
    sound.toggle(true)
    const volume=gains[0].gain.value
    const tracks=[]
    for(let i=0;i<10;i++){
      w.stage=i
      now+=.2
      update()
      const name='mus'+trackFor('running',i,0,false)+'.ogg'
      await wait(()=>starts.at(-1)?.[0]===name)
      tracks.push(name)
    }
    for(const boss of [1,2]){
      w.boss=boss;now+=.2;update()
      await wait(()=>starts.at(-1)?.[0]==='mus'+trackFor('running',9,boss,false)+'.ogg')
    }
    w.shots=[[1,0,180,120]]
    w.fx=[{id:2,type:'ground'},{id:3,type:'boom',hull:'core'},{id:4,type:'seekers'}]
    update()
    const count=starts.length
    update()
    const duplicates=starts.length-count
    state.phase='finished';state.world=null;now+=.3;update()
    await wait(()=>starts.at(-1)?.[0]==='mus15.ogg')
    state.phase='running';now+=.1;update()
    await new Promise(resolve=>setTimeout(resolve,80))
    if(starts.filter(([file])=>file==='mus4.ogg').length!==1)throw Error('Hangar without lobby')
    state.phase='lobby';now+=.1;update()
    await wait(()=>starts.at(-1)?.[0]==='mus4.ogg')
    sound.update({phase:'disconnected'})
    const output=await ctx.startRendering()
    let peak=0
    for(const v of output.getChannelData(0))peak=Math.max(peak,Math.abs(v))
    return {decoded:seen.size,tracks:new Set(tracks).size,muted,volume,whileMuted,duplicates,starts,peak,hangarStops}
  })
  assert.equal(result.decoded,27)
  assert.equal(result.tracks,10)
  assert.equal(result.muted,0)
  assert.equal(result.whileMuted,1)
  assert.ok(result.volume>0)
  assert.equal(result.duplicates,0)
  assert.ok(result.peak>.03&&result.peak<1)
  assert.deepEqual(result.starts.at(-2),['mus15.ogg',false])
  assert.deepEqual(result.starts.at(-1),['mus4.ogg',true])
  assert.deepEqual(result.hangarStops,[0,0])
  assert.ok(result.starts.filter(([file])=>file.endsWith('.wav')).length>=7)
  console.log('PASS 14 Vorbis cues, 13 PCM effects, 10 stages, mute, no repeated volleys. Peak',result.peak)
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{
  await browser?.close()
  server.kill()
})
