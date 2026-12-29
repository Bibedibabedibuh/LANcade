// The release includes the Raptor tracks and effects. Keep the synth as a fallback.
const hangar=4
const stages=[5,6,7,8,9,10,11,12,2,14]
const effects=[1,2,3,4,5,6,8,9,11,12,13,14,18]
export const localFiles=[
  ...[...stages,3,hangar,13,15].map(i=>'mus'+i+'.ogg'),
  ...effects.map(i=>'fx'+i+'.wav')
]

export function trackFor(phase,stage,boss,final){
  if(phase==='lobby')return hangar
  if(phase==='finished')return 15
  if(phase!=='running'||!stages[stage])return null
  if(final||boss===2)return 13
  if(boss===1)return 3
  return stages[stage]
}

export function localPlayer(ctx,musicBus,effectsBus){
  const samples=new Map(),songs=new Map(),last=new Map()
  let current,active,failed=false,voices=0
  async function load(name){
    const response=await fetch('/galaxy/raptor-local/'+name)
    if(!response.ok)throw Error('Missing local audio '+name)
    return ctx.decodeAudioData(await response.arrayBuffer())
  }
  for(const id of effects){
    load('fx'+id+'.wav').then(buffer=>samples.set(id,buffer)).catch(()=>{})
  }
  function stop(){
    if(!active)return
    const now=ctx.currentTime,{source,gain}=active
    gain.cancelScheduledValues(now)
    if(current===hangar){
      gain.setValueAtTime(0,now)
      source.stop(now)
    }else{
      gain.setTargetAtTime(0,now,.04)
      source.stop(now+.2)
    }
    active=null
  }
  function cue(id){
    if(current===id)return
    stop()
    current=id
    failed=false
    if(id==null)return
    // Keep only the two most recent decodes, so a boss can return to
    // its stage theme without retaining an entire soundtrack in RAM.
    const pending=songs.get(id)??load('mus'+id+'.ogg')
    songs.delete(id)
    songs.set(id,pending)
    if(songs.size>2)songs.delete(songs.keys().next().value)
    pending.then(buffer=>{
      if(current!==id||active)return
      const source=ctx.createBufferSource(),node=ctx.createGain(),now=ctx.currentTime
      source.buffer=buffer
      source.loop=id!==15
      node.gain.setValueAtTime(0,now)
      node.gain.linearRampToValueAtTime(.42,now+.16)
      source.connect(node).connect(musicBus)
      source.start(now)
      active={source,gain:node.gain}
    }).catch(()=>{
      if(songs.get(id)===pending)songs.delete(id)
      if(current===id&&!active)failed=true
    })
  }
  function play(id,level,rate=1,delay=0){
    const buffer=samples.get(id)
    if(!buffer)return false
    const now=ctx.currentTime
    // One volley may destroy many enemies in the same network frame.
    if(voices>=16||!delay&&now-(last.get(id)??-1)<.055)return true
    if(!delay)last.set(id,now)
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=buffer
    source.playbackRate.value=rate
    const start=now+delay,end=start+buffer.duration/rate
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(level,start+.002)
    gain.gain.setValueAtTime(level,end-.016)
    gain.gain.linearRampToValueAtTime(0,end)
    source.connect(gain).connect(effectsBus)
    source.onended=()=>voices--
    voices++
    source.start(start)
    return true
  }
  function event(f){
    switch(f.type){
      case 'boom':
        if(f.hull==='core'){
          if(!play(2,.29))return false
          play(4,.18,1.15,.29)
          play(1,.22,.93,.57)
          play(8,.24,.8,.83)
          return true
        }
        return f.size>=24?play(1,.24):play(8,.17,1.18)
      case 'ground':return play(4,.2)
      case 'hit':return play(9,.23)
      case 'nova':return play(6,.28)
      case 'seekers':return play(13,.25)
      case 'special':return play([12,14,11][f.ship],.23,.8)
      case 'up':return f.pickup==='teleport'?play(5,.25):play(3,.13)
      default:return false
    }
  }
  return {cue,event,get fallback(){return failed},
    shot(weapon,powered){return play([18,14,11][weapon],powered?.115:.085,powered?1.06:1.28)}}
}
