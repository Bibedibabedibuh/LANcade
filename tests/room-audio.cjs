// Measure output in the game iframe, without recording or changing system audio.
const assert=require('node:assert/strict')
exports.instrument=async page=>page.addInitScript(()=>{
  const meters=[],players=new Set()
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(node,...args){
    if(node===this.context.destination){
      const analyser=this.context.createAnalyser()
      connect.call(this,analyser)
      meters.push(analyser)
    }
    return connect.call(this,node,...args)
  }
  const play=HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play=function(){
    players.add(this)
    return play.call(this)
  }
  const samples=new Float32Array(2048)
  window.roomSignal=()=>{
    if([...players].some(p=>!p.paused&&!p.muted&&p.volume>0&&p.currentTime>0))return true
    return meters.some(m=>{
      m.getFloatTimeDomainData(samples)
      return samples.some(v=>Math.abs(v)>.001)
    })
  }
})
exports.check=async (frame,id,toggle)=>{
  assert.equal(await frame.evaluate(()=>typeof window.lobbyTracks),'undefined',id+' must not load party music')
  const signal=()=>frame.waitForFunction(()=>window.roomSignal(),null,{timeout:5000})
  await signal()
  if(id==='brickstorm'||id==='bugbusters'||id==='panic'){
    const tracks=id==='panic'?['froggy-s-stage','gargantua-blargg-s-stage','lakitu-s-stage','lunge-fish-s-stage','poochie-s-stage','raphael-the-raven','yoshi-s-stage']:
      id==='brickstorm'?['10','11','12']:['chill','fever']
    if(id==='panic')assert.equal(await frame.locator('#track option').count(),8)
    for(const value of tracks){
      await frame.selectOption('#track',value)
      await frame.waitForFunction(val=>document.querySelector('#nowPlaying').textContent===document.querySelector('#track').selectedOptions[0].textContent&&document.querySelector('#track').value===val,value)
      await frame.waitForTimeout(500)
      await signal()
    }
  }
  await toggle.click()
  // Let the button effect and the last scheduled notes finish.
  await frame.waitForTimeout(950)
  const silent=await frame.evaluate(async()=>{
    for(let i=0;i<10;i++){
      if(window.roomSignal())return false
      await new Promise(resolve=>setTimeout(resolve,35))
    }
    return true
  })
  assert(silent,id+' music still audible')
  if(id==='bugbusters'){
    await frame.evaluate(async()=>(await import('/bugbusters/audio.js')).fx('finish'))
    await signal()
    await frame.waitForTimeout(1000)
  }
  if(id==='brickstorm'){
    await frame.evaluate(async()=>(await import('/brickstorm/music.js')).tone(70,0,.4))
    await signal()
  }
  await toggle.click()
  await frame.waitForTimeout(500)
  await signal()
}
