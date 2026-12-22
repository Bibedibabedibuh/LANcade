// The engine follows wheel speed. No samples or network are needed.
export function bikeAudio(button){
  let ctx,volume,motor,gain,enabled=localStorage.getItem('motocross.sound')!=='off'
  function sync(){
    button.setAttribute('aria-pressed',String(enabled))
    if(volume)volume.gain.setTargetAtTime(enabled ? .23 : 0,ctx.currentTime,.015)
  }
  function unlock(){
    if(!enabled||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      volume=ctx.createGain()
      volume.connect(ctx.destination)
      const low=ctx.createBiquadFilter()
      low.frequency.value=270
      motor=ctx.createOscillator()
      motor.type='sawtooth'
      gain=ctx.createGain()
      gain.gain.value=0
      motor.connect(low).connect(gain).connect(volume)
      motor.start()
      sync()
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function tone(hz,end,offset,duration,type='sine'){
    if(!ctx||!enabled)return
    const osc=ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime+offset
    osc.type=type
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(.42,t+.009)
    env.gain.exponentialRampToValueAtTime(.001,t+duration)
    osc.connect(env).connect(volume)
    osc.start(t)
    osc.stop(t+duration)
  }
  function cue(key){
    if(key==='crash')tone(140,32,0,.42,'sawtooth')
    if(key==='trick'||key==='finish'){
      const notes=key==='finish'?[392,494,587,784,988]:[587,784,988]
      notes.forEach((f,i)=>tone(f,f,i*.08,.24,'triangle'))
    }
    if(key==='go')tone(880,880,0,.42)
    if(key==='count')tone(440,440,0,.19)
    if(key==='jump')tone(80,230,0,.22,'triangle')
    if(key==='land')tone(105,45,0,.13,'triangle')
  }
  function engine(p,gas){
    if(!ctx)return
    const active=p&&!p.crash&&!p.dnf&&p.finish==null&&!document.hidden
    gain.gain.setTargetAtTime(active?(gas ? .28 : .12):0,ctx.currentTime,.045)
    if(active)motor.frequency.setTargetAtTime(37+Math.abs(p.vx)*2.5+(gas?16:0)+(p.grounded?0:24),ctx.currentTime,.07)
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
