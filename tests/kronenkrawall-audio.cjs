const assert=require('node:assert/strict')

// Tap the game's existing Web Audio output in the test page. This never
// touches the host's sound settings and doesn't require a microphone.
exports.observe=async page=>page.addInitScript(()=>{
 if(!location.pathname.includes('/kronenkrawall'))return
 const trace=window.clanAudioTrace={sounds:[],players:[],peak:0}
 const media=AudioContext.prototype.createMediaElementSource
 AudioContext.prototype.createMediaElementSource=function(player){
  trace.players.push(player)
  return media.call(this,player)
 }
 const compressor=AudioContext.prototype.createDynamicsCompressor
 AudioContext.prototype.createDynamicsCompressor=function(){
  const node=compressor.call(this),analyser=this.createAnalyser()
  node.connect(analyser)
  const data=new Float32Array(analyser.fftSize)
  setInterval(()=>{
   analyser.getFloatTimeDomainData(data)
   for(const v of data)trace.peak=Math.max(trace.peak,Math.abs(v))
  },40)
  return node
 }
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  trace.sounds.push(this.buffer?.duration)
  return start.apply(this,args)
 }
})

exports.check=async(f,page)=>{
 const trace=()=>f.locator('#realm').evaluate(()=>{
  const t=window.clanAudioTrace
  return {sounds:t.sounds.length,peak:t.peak,music:t.players.some(m=>!m.paused&&m.currentTime>0)}
 })
 const playing=await trace()
 assert.ok(playing.sounds>=5&&playing.peak>.001&&playing.music,JSON.stringify(playing))
 await f.locator('#music').click()
 await page.waitForTimeout(140)
 assert.ok(!(await trace()).music)
 assert.equal(await f.locator('#mute').getAttribute('aria-pressed'),'true')
 await f.locator('#mute').click()
 const muted=await trace()
 await f.locator('#music').click()
 await page.waitForTimeout(180)
 const silent=await trace()
 assert.equal(silent.sounds,muted.sounds)
 assert.equal(silent.music,false)
 await f.locator('#mute').click()
 await page.waitForTimeout(350)
 const resumed=await trace()
 assert.ok(resumed.music&&resumed.sounds>muted.sounds)
 console.log('PASS live mix, music and master mute, resume',resumed)
}

exports.catalog=async f=>{
 const totals=await f.locator('#realm').evaluate(async()=>{
  const {samples,tracks}=await import('./audio-data.js')
  const files=[...new Set(Object.values(samples).flat().map(r=>r[0]))]
  const ctx=new OfflineAudioContext(1,1,24000)
  for(let i=0;i<files.length;i+=8){
   await Promise.all(files.slice(i,i+8).map(async name=>{
    const response=await fetch('./audio/'+name+'.ogg')
    if(!response.ok)throw Error('Missing '+name)
    const b=await ctx.decodeAudioData(await response.arrayBuffer())
    if(!b.getChannelData(0).some(v=>Math.abs(v)>.001))throw Error('Empty '+name)
   }))
  }
  for(const name of Object.values(tracks).flat()){
   const m=new Audio()
   await new Promise((ok,fail)=>{
    m.oncanplay=ok;m.onerror=()=>fail(Error(name));m.src='./audio/'+name+'.ogg'
   })
   m.removeAttribute('src');m.load()
  }
  return {effects:files.length,music:Object.values(tracks).flat().length}
 })
 assert.deepEqual(totals,{effects:109,music:4})
 console.log('PASS decoded game audio',totals)
}
