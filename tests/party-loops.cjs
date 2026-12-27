// Exercise the real packaged music files and loop points in Chrome.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const errors=[]
let browser
async function run(){
  const url=await ready
  browser=await chromium.launch({channel:'chrome',headless:true})
  const host=await browser.newPage({hasTouch:true,viewport:{width:1366,height:768}})
  host.on('pageerror',e=>errors.push(e.message))
  host.setDefaultTimeout(15000)
  await require('./room-audio.cjs').instrument(host)
  await host.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start
    window.loops=[]
    window.played=[]
    window.addEventListener('lobbytrack',({detail})=>{
      if(detail.state==='playing'&&document.querySelector('#partyTrack').value==='shuffle')played.push(detail.id)
    })
    AudioBufferSourceNode.prototype.start=function(at,offset,...args){
      if(this.loop&&this.loopEnd>10){
        const {buffer,loopStart,loopEnd,context}=this
        const n=Math.round(loopStart*buffer.sampleRate),m=Math.round(loopEnd*buffer.sampleRate)
        const channel=buffer.getChannelData(0)
        const jump=Math.abs(channel[n]-channel[m-1])
        const mix=document.querySelector('#jazzMix').getAttribute('aria-pressed')==='true'
        loops.push({id:document.querySelector('#partyTrack').value,mix,loopStart,loopEnd,
          offset,duration:buffer.duration,jump,at,context})
        // Seek close to the boundary to observe both sides without a six-minute wait.
        return start.call(this,at,loopEnd-.45)
      }
      if(!this.loop&&this.loopEnd>10&&!window.normalSpeed){
        if(Math.abs(offset+args[0]-this.loopEnd)>.001)throw Error('wrong shuffle duration')
        return start.call(this,at,offset,.3)
      }
      return start.call(this,at,offset,...args)
    }
  })
  await host.goto(url)
  await host.waitForSelector('#home:visible .enter:enabled')
  await host.click('#partyAudio')
  const ids=await host.locator('#partyTrack option').evaluateAll(nodes=>nodes.map(el=>el.value))
  assert.equal(ids.shift(),'jazz')
  assert.equal(ids.shift(),'shuffle')
  assert.equal(ids.length,10)
  assert(!await host.isVisible('#jazzMix'))
  for(const mix of [false,true])for(const id of ids){
    if(mix&&id===ids[0])await host.click('#jazzMix')
    await host.selectOption('#partyTrack',id)
    await host.waitForFunction(({id,mix})=>loops.at(-1)?.id===id&&loops.at(-1).mix===mix,{id,mix})
    const result=await host.evaluate(async()=>{
      const {context,at,...data}=loops.at(-1)
      const samples=[[],[]]
      while(context.currentTime-at<.85){
        const t=context.currentTime-at
        if(t>.18)samples[Number(t>=.45)].push(roomSignal())
        await new Promise(resolve=>setTimeout(resolve,15))
      }
      return {...data,audible:samples.every(list=>list.some(Boolean))}
    })
    console.log(id,mix?'jazz':'standard',Math.round(result.loopEnd-result.loopStart),result.jump.toFixed(5))
    assert(result.loopStart>0&&result.loopEnd<result.duration&&result.jump<.025&&result.audible,JSON.stringify(result))
  }
  if(process.env.LC_INSPECT)await host.locator('#audioSettings').screenshot({path:'shots/lobby-tracks.png'})
  await host.click('#lobbyMusic')
  await host.waitForTimeout(500)
  assert(!await host.evaluate(()=>roomSignal()))
  await host.selectOption('#partyTrack','settlers')
  await host.click('#lobbyMusic')
  await host.selectOption('#partyTrack','hangar')
  await host.waitForFunction(()=>loops.at(-1)?.id==='hangar'&&roomSignal())
  await host.reload()
  await host.click('#partyAudio')
  assert.equal(await host.inputValue('#partyTrack'),'hangar')
  assert.equal(await host.getAttribute('#jazzMix','aria-pressed'),'true')
  await host.waitForFunction(()=>loops.at(-1)?.id==='hangar'&&roomSignal())
  await host.click('#audioSettings .x')
  await host.click('[data-game=kickring] .enter')
  await host.waitForSelector('#game iframe')
  await host.waitForSelector('#roomLoad',{state:'hidden'})
  await host.waitForTimeout(400)
  assert(!await host.evaluate(()=>roomSignal()))
  await host.click('#back')
  await host.waitForFunction(()=>loops.length>1&&loops.at(-1).offset>0&&roomSignal())
  await host.click('#partyAudio')
  // Keep the first full-length Jazz Lounge in the extended runtime check.
  await host.evaluate(full=>{
    const make=window.createLobbyJazz
    window.createLobbyJazz=(ctx,done)=>{
      const jazz=make(ctx,done)
      if(done&&!full)setTimeout(()=>{jazz.stop();done()},320)
      full=false
      return jazz
    }
  },!!process.env.LC_FULL_JAZZ)
  await host.selectOption('#partyTrack','shuffle')
  await host.waitForFunction(()=>played.length>=22,null,{timeout:process.env.LC_FULL_JAZZ?150000:45000})
  const list=await host.evaluate(()=>played.slice(0,22))
  const expected=['jazz',...ids].sort()
  for(const pos of [0,11])assert.deepEqual(list.slice(pos,pos+11).sort(),expected)
  assert.notEqual(list[10],list[11])
  await host.click('#lobbyMusic')
  await host.reload()
  await host.click('#partyAudio')
  assert.equal(await host.inputValue('#partyTrack'),'shuffle')
  assert.equal(await host.getAttribute('#jazzMix','aria-pressed'),'true')
  await host.evaluate(()=>{window.normalSpeed=true})
  await host.click('#lobbyMusic')
  await host.waitForFunction(()=>played.length===1&&roomSignal())
  const first=await host.evaluate(()=>BrawlAudio.current)
  assert.equal(await host.textContent('#trackDescription'),await host.evaluate(()=>BrawlAudio.tracks[BrawlAudio.current].title))
  if(process.env.LC_INSPECT)await host.locator('#audioSettings').screenshot({path:'shots/lobby-shuffle.png'})
  await host.click('#lobbyMusic')
  await host.waitForTimeout(500)
  assert(!await host.evaluate(()=>roomSignal()))
  await host.click('#lobbyMusic')
  await host.waitForFunction(()=>roomSignal())
  assert.equal(await host.evaluate(()=>BrawlAudio.current),first)
  assert.deepEqual(errors,[])
  console.log('PASS 20 loops, mute, quick switch, persistence, room pause and resume, two shuffle cycles')
}
run().catch(e=>{console.error(e.message,JSON.stringify(errors));process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
