export function musicBox(){
  let ac,master,enabled=true,melody=true,next=0,i=0
  function unlock(){
    if(!enabled||!window.AudioContext)return
    if(!ac){
      ac=new AudioContext()
      master=ac.createGain()
      master.gain.value=.45
      master.connect(ac.destination)
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{})
  }
  function note(f,delay,length,volume,wave='sine'){
    if(!ac||!enabled)return
    const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+delay
    osc.type=wave;osc.frequency.value=f
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.exponentialRampToValueAtTime(volume,t+.007)
    gain.gain.exponentialRampToValueAtTime(.0001,t+length)
    osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+length+.01)
  }
  function cue(id){
    if(globalThis.LANcadeAudio?.effects===false)return
    if(id==='contact'){
      note(175,0,.065,.083,'triangle')
      return
    }
    if(id==='details'||id==='dock'){
      note(720,0,.045,.055,'triangle')
      if(id==='dock')note(360,.035,.075,.09,'triangle')
      return
    }
    if(id==='ready'){
      // One quiet ping with a short, glassy overtone. Leave the music running.
      note(1040,0,.17,.095)
      note(2100,0,.075,.016)
      return
    }
    const phrase={double:[660,1047,1568],draft:[494,740,988],gem:[880,1320],pickup:[659,988,1318],warn:[392,294],
      crown:[523,784,1047],flow:[440,554,659,880,1108],rare:[659,988,1318,1568]}[id]
    if(phrase&&ac&&enabled){
      next=ac.currentTime+.38+.07*phrase.length
      phrase.forEach((f,j)=>{note(f,j*.07,.54,.29);note(f*2.01,j*.07,.21,.066)})
      return
    }
    const tones={hop:[440,660],boost:[390,780,1170],crack:[147,82],save:[220,330,440],
      end:[523,660,784,1047,1319],count:[440],go:[880],last:[880,880,1175]}
    tones[id]?.forEach((f,j)=>note(f,j*.085,id==='hop'?.1:.29,.21,id==='crack'?'sawtooth':'triangle'))
  }
  const score=[12,19,21,24,16,19,9,16,19,24,28,21,5,12,17,19,24,26,7,14,19,23,26,19]
  function play(last,flow){
    if(globalThis.LANcadeAudio?.music===false)return
    if(!ac||!enabled||!melody||ac.currentTime<next)return
    const n=score[i%score.length],f=220*2**(n/12)
    note(f,0,.62,.088);note(f*2.01,0,.25,.021)
    if(i%6===0)note(f/4,0,.97,.15,'triangle')
    if(flow>=15||last)note(f*1.5,.075,.22,.059,'triangle')
    if(last&&i%2===0)note(98,0,.15,.23,'triangle')
    i++;next=ac.currentTime+(last?.145:flow>=15?.176:.207)
  }
  return {unlock,play,cue,close:()=>ac?.close(),set(on,song){
    enabled=on;melody=song
    if(master)master.gain.value=on?.45:0
  }}
}
