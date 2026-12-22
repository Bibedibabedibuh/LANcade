const {chromium}=require('playwright'),assert=require('node:assert/strict')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=require('child_process').spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
;(async()=>{
 const url=await new Promise((ok,fail)=>{
 const timer=setTimeout(()=>fail(Error('server')),18000)
 server.stdout.on('data',d=>{const s=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];if(s){clearTimeout(timer);ok(s)}})
 })
 browser=await chromium.launch({channel:'chrome',headless:true})
 const tab=await browser.newPage()
 await tab.addInitScript(()=>{
 const original=HTMLMediaElement.prototype.play
 HTMLMediaElement.prototype.play=function(...args){
  if(this.src.includes('/castle/music/'))window.castleMusic=this
  return original.apply(this,args)
 }
 })
 await tab.goto(url)
 await tab.click('[data-game=castle] .enter')
 const a=tab.frameLocator('iframe'),world=a.locator('#roster button').first()
 await world.click()
 await tab.waitForFunction(()=>window.frames[0].castleMusic?.currentTime>.08,null,{timeout:6000})
 assert.match(await world.evaluate(()=>window.castleMusic.currentSrc),/\/music\/intro\.ogg$/)
 await a.locator('#setupSound').click()
 assert.equal(await world.evaluate(()=>window.castleMusic.paused),true)
 await a.locator('#setupSound').click()
 await tab.waitForFunction(()=>!window.frames[0].castleMusic.paused)
 const result=await world.evaluate(async()=>{
  const {sampleNames}=await import('./samples.js'),{tracks}=await import('./music.js')
  const ctx=new OfflineAudioContext(2,44100,22050)
  let seconds=0
  for(const [ids,dir,ext] of [[sampleNames,'audio','wav'],[Object.values(tracks).flat(),'music','ogg']]){
   for(const id of ids){
    const r=await fetch('./'+dir+'/'+id+'.'+ext)
    if(!r.ok||r.headers.get('Content-Type')!=='audio/'+ext)throw Error(id+' '+r.status+' '+r.headers.get('Content-Type'))
    const buffer=await ctx.decodeAudioData(await r.arrayBuffer())
    if(!buffer.getChannelData(0).some(v=>Math.abs(v)>.01))throw Error('Stumm: '+id)
    if(dir==='music')seconds+=buffer.duration
   }
  }
  return {effects:sampleNames.length,music:Object.values(tracks).flat().length,seconds}
 })
 assert.ok(result.seconds>0)
 console.log('Castle Carnage Audio OK',result)
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
