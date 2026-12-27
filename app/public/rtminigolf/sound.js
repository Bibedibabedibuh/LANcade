const tones={
  blocked:[130,82],clear:[420,610],light:[520,810,1220],load:[242,186],unload:[240,362],
  ring:[955,1440],glass:[1780,2430,1290,760],
  jump:[310,465,698],land:[196,105],tunnel:[220,165,110],exit:[220,330],blade:[155,88],pass:[530,795],
  shot:[390,174],bank:[740,550],click:[980,1220],bump:[290,190],ready:[740,990],
  gate:[280,530,880],cup:[660,880,1320],rim:[420,330,450,210],water:[330,155,90],
  countdown:[480],go:[650,980],clap:[724,660,730],miss:[240,190]
}
let ctx,last=0
export function unlock(){
  if(!window.AudioContext)return
  ctx??=new AudioContext()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function sound(type,own=true){
  if(!ctx||ctx.state!=='running'||!document.querySelector('#audioOn').checked||!tones[type])return
  const t=ctx.currentTime
  if(!own&&(t-last<.12||type==='ready'))return
  if(!own)last=t
  const len=type==='cup'?.105:type==='rim'?.036:.06
  tones[type].forEach((hz,i)=>{
    const at=t+i*len,osc=ctx.createOscillator(),gain=ctx.createGain()
    osc.type=['shot','click','bank','rim','gate'].includes(type)?'triangle':'sine'
    osc.frequency.value=hz
    gain.gain.setValueAtTime(.0001,at)
    gain.gain.exponentialRampToValueAtTime(own?.105:.024,at+.005)
    gain.gain.exponentialRampToValueAtTime(.0001,at+len*1.6)
    if(globalThis.LANcadeAudio?.effects!==false)osc.connect(gain).connect(ctx.destination);osc.start(at);osc.stop(at+len*1.7)
  })
}
