const tones={
  blocked:[130,82],clear:[420,610],light:[520,810,1220],load:[242,186],unload:[240,362],
  ring:[955,1440],glass:[1780,2430,1290,760],
  jump:[310,465,698],land:[196,105],tunnel:[220,165,110],exit:[220,330],blade:[155,88],pass:[530,795],
  shot:[390,174],bank:[740,550],click:[980,1220],bump:[290,190],ready:[740,990],
  gate:[280,530,880],cup:[660,880,1320],rim:[420,330,450,210],water:[330,155,90],
  countdown:[480],go:[650,980],clap:[724,660,730],miss:[240,190]
}
let ctx,last=-Infinity
const playing=[]
const levels={ready:-9,bank:-6,rim:-3,water:-4}
export function unlock(){
  if(!window.AudioContext)return
  ctx??=new AudioContext()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function sound(type,own=true){
  if(!ctx||ctx.state!=='running'||!document.querySelector('#audioOn').checked||globalThis.LANcadeAudio?.effects===false||!tones[type])return
  const t=ctx.currentTime
  if(!own&&(t-last<.12||type==='ready'))return
  for(let i=playing.length-1;i>=0;i--)if(playing[i].end<=t)playing.splice(i,1)
  const priority=type==='clap'?0:!own?1:['shot','bump','cup','water'].includes(type)?3:2
  if(playing.length>=2){
    const index=playing[0].priority<=playing[1].priority?0:1
    if(priority<=1||playing[index].priority>priority)return
    playing.splice(index,1)[0].bus.disconnect()
  }
  if(!own)last=t
  const len=type==='cup'?.105:type==='rim'?.036:.06
  const bus=ctx.createGain()
  bus.gain.value=10**((own?levels[type]??0:-13)/20)
  bus.connect(ctx.destination)
  playing.push({priority,bus,end:t+len*(tones[type].length+.7)})
  tones[type].forEach((hz,i)=>{
    const at=t+i*len,osc=ctx.createOscillator(),gain=ctx.createGain()
    osc.type=['shot','click','bank','rim','gate'].includes(type)?'triangle':'sine'
    osc.frequency.value=hz
    gain.gain.setValueAtTime(.0001,at)
    gain.gain.exponentialRampToValueAtTime(.105,at+.005)
    gain.gain.exponentialRampToValueAtTime(.0001,at+len*1.6)
    osc.connect(gain).connect(bus);osc.start(at);osc.stop(at+len*1.7)
  })
}
