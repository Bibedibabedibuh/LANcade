// The engine follows wheel speed. No samples or network are needed.
export function bikeAudio(button){
  let ctx,volume,motor,gain,crowd,enabled=localStorage.getItem('motocross.sound')!=='off'
  function sync(){
    button.setAttribute('aria-pressed',String(enabled))
    if(volume)volume.gain.setTargetAtTime(enabled ? .23 : 0,ctx.currentTime,.015)
  }
  function unlock(){
    if(!enabled||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      volume=ctx.createGain()
      if(globalThis.LANcadeAudio?.effects!==false)volume.connect(ctx.destination)
      const low=ctx.createBiquadFilter()
      low.frequency.value=270
      motor=ctx.createOscillator()
      motor.type='sawtooth'
      gain=ctx.createGain()
      gain.gain.value=0
      motor.connect(low).connect(gain).connect(volume)
      motor.start()
      // Short overlapping bursts of filtered noise for the grandstand.
      const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const samples=noise.getChannelData(0)
      for(let i=0;i<samples.length;i++){
        const t=i/samples.length
        samples[i]=(Math.random()*2-1)*(.48+.25*Math.sin(t*19)+.2*Math.sin(t*127))
      }
      const cheers=ctx.createBufferSource(),band=ctx.createBiquadFilter()
      cheers.buffer=noise
      cheers.loop=true
      band.type='bandpass'
      band.frequency.value=820
      crowd=ctx.createGain()
      crowd.gain.value=0
      cheers.connect(band).connect(crowd).connect(volume)
      cheers.start()
      sync()
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function tone(hz,end,offset,duration,type='sine',db=0){
    if(!ctx||!enabled)return
    const osc=ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime+offset
    osc.type=type
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(.42*10**(db/20),t+.009)
    env.gain.exponentialRampToValueAtTime(.001,t+duration)
    osc.connect(env).connect(volume)
    osc.start(t)
    osc.stop(t+duration)
  }
  function cue(key){
    if(key==='crash')tone(140,32,0,.42,'sawtooth',-6)
    if(key==='trick'||key==='finish'){
      const notes=key==='finish'?[392,494,587,784,988]:[587,784,988]
      notes.forEach((f,i)=>tone(f,f,i*.08,.24,'triangle'))
    }
    if(key==='go')tone(880,880,0,.42)
    if(key==='count')tone(440,440,0,.19)
    if(key==='startWarning')tone(540,370,0,.16,'triangle')
    if(key==='bank')tone(780,1080,0,.1,'triangle')
    if(key==='jump')tone(80,230,0,.22,'triangle')
    if(key==='land')tone(105,45,0,.13,'triangle',-4)
    if(key==='perfect'){tone(175,38,0,.27,'triangle',-4);tone(430,1450,.04,.22,'sine',-4)}
    if(key==='boost')tone(120,670,0,.48,'sawtooth',-4)
    if(key==='break'||key==='snow')tone(310,44,0,.22,'square')
  }
  function engine(p,gas){
    if(!ctx)return
    const active=p&&!p.crash&&!p.dnf&&p.finish==null&&p.out==null&&!document.hidden
    const finale=active?Math.min(1,Math.max(0,(p.x-970)/210)):0
    crowd.gain.setTargetAtTime(finale*.85,ctx.currentTime,.12)
    gain.gain.setTargetAtTime(active?(gas ? .28 : .12):0,ctx.currentTime,.045)
    if(active)motor.frequency.setTargetAtTime(37+Math.abs(p.vx)*2.5+(gas?16:0)+(p.grounded?0:24)+finale*14+(p.boost?35:0),ctx.currentTime,.07)
  }
  sync()
  button.onclick=()=>{
    enabled=!enabled
    localStorage.setItem('motocross.sound',enabled?'on':'off')
    unlock()
    sync()
  }
  return {unlock,cue,engine,close:()=>ctx?.close()}
}
