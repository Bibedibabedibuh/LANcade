const patterns={beep:[880],last:[1320,1760],power:[520,782,1046],shield:[320,640],lead:[523,659,784],pass:[622,830],event:[440,660,440],
  eat:[740,1110],gap:[1160],crash:[190,80,42],self:[240,160,80,39],
  return:[330,660],danger:[277,277],start:[880],win:[330,494,660,831,988]}
export class Sound{
  enabled=true
  beat=-1
  unlock(){
    if(!this.enabled||!window.AudioContext)return
    this.ctx??=new AudioContext()
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  tone(hz,len,volume,delay=0,wave='sine'){
    const ctx=this.ctx
    if(!this.enabled||ctx?.state!=='running')return
    const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+delay
    osc.type=wave
    osc.frequency.value=hz
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.exponentialRampToValueAtTime(volume,t+.008)
    gain.gain.exponentialRampToValueAtTime(.0001,t+len)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t+len)
  }
  play(name){
    if(globalThis.LANcadeAudio?.effects===false)return
    patterns[name]?.forEach((hz,i)=>this.tone(hz,.14,.065,i*.065,name==='crash'||name==='self'?'square':'sine'))
  }
  music(time,end){
    if(globalThis.LANcadeAudio?.music===false)return
    const late=end-time<=15000
    const b=Math.floor(time/(late?166:220))
    if(b===this.beat)return
    this.beat=b
    if(b%2===0)this.tone([110,110,164.81,146.83,87.31,98,130.81,98][(b>>1)%8],.24,.043,0,'triangle')
    if(b%4===0)this.tone(65,.14,.06)
    if(time>=30000||late)this.tone([440,659,784,523,659,494,392,330][b%8],.125,.017)
    if(late&&b%2)this.tone(1860,.035,.01,0,'triangle')
  }
}
