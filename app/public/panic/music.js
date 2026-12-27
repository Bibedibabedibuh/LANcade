// An original eight-bar phrase. Keep the pulse across changes of harmony.
const phrases=[
  {bpm:116,bass:[45,41,48,43,45,41,43,40],lead:[12,19,24,null,22,19,16,null,19,null,14,16,12,null,7,9]},
  {bpm:156,bass:[45,45,41,40,45,46,41,40],lead:[12,19,15,19,12,19,22,19,12,19,15,19,24,22,19,15]},
  {bpm:144,bass:[45,43,41,40,38,41,43,40],lead:[19,19,24,null,27,26,24,19,17,19,22,24,19,null,12,17]}
]
const climb=[19,24,26,31,34,36,38,43]
export function dangerMusic(board,previous){
  if(board.danger)return true
  // Ignore barriers in flight. One extra row of headroom prevents flutter.
  const falling=new Set(board.motions.filter(m=>m.kind==='drop'||m.kind==='fall').flatMap(m=>m.indices))
  return [...board.cells.slice(0,previous?18:12)].some((id,i)=>id!=='0'&&!falling.has(i))
}
export function createMusic(ctx){
  const voice=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  const data=voice.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const a=2*Math.PI*220*i/data.length
    data[i]=.72*Math.sin(a)+.21*Math.sin(2*a)+.07*Math.sin(3*a)
  }
  const hat=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.08),ctx.sampleRate)
  const noise=hat.getChannelData(0)
  let prev=0
  for(let i=0;i<noise.length;i++){
    const sample=Math.random()-.5
    noise[i]=sample-prev;prev=sample
  }
  let bus=null,next=0,step=0,urgent=false,pulse=0,rescueId
  function play(midi,time,duration,volume,sample=voice){
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.buffer=sample;src.loop=sample===voice
    src.playbackRate.value=2**((midi-57)/12)
    gain.gain.setValueAtTime(0,time)
    gain.gain.linearRampToValueAtTime(volume,time+.009)
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration)
    src.connect(gain);gain.connect(bus)
    src.start(time);src.stop(time+duration)
  }
  return function update(board,finale=false){
    const now=ctx.currentTime
    if(!board){
      if(bus)bus.gain.setTargetAtTime(0,now,.012)
      bus=null;next=0;step=0;urgent=false;pulse=0
      return
    }
    if(!bus){
      bus=ctx.createGain();if(globalThis.LANcadeAudio?.music!==false)bus.connect(ctx.destination)
      next=now+.02
    }
    urgent=dangerMusic(board,urgent)
    const {bpm,bass,lead}=phrases[finale?2:Number(urgent)]
    const beat=30/(bpm+(finale&&urgent?20:0))
    if(!board.danger)pulse=0
    else if(now>=pulse){
      play(35,now,.14,.145)
      play(32,now+.103,.115,.095)
      pulse=now+.52-.18*board.danger/board.grace
    }
    if(board.rescue&&board.rescue.id!==rescueId){
      const root=bass[Math.floor(step/8)]
      play(root+12,now,.38,.07)
      play(root+19,now+.055,.32,.065)
      play(root+24,now+.11,.39,.065)
      if(board.rescue.close)play(root+31,now+.165,.4,.05)
    }
    rescueId=board.rescue?.id
    if(next<now)next=now+.01
    while(next<now+.09){
      const root=bass[Math.floor(step/8)%8],melody=lead[step%16]
      if(step%2===0)play(root+(step%8===6?7:0),next,beat*1.7,.095)
      if(melody!==null)play(root+melody,next,beat*1.23,.051)
      if(step%4===2||urgent&&step%2)play(root+31,next,beat*.42,.023)
      if(board.level>=12||urgent||finale)play(57,next,.065,step%2 ? .052 : .026,hat)
      if(board.level>=35||finale)play(root-12,next,beat*.55,step%4===0 ? .092 : .035)
      if(board.chain>=3){
        const index=Math.min(6,board.chain-3)+step%2
        play(root+climb[index],next,beat*.9,.035)
      }
      next+=beat;step=(step+1)%64
    }
  }
}
