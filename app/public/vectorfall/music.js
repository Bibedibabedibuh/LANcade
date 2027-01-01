// Index by the same sector IDs as rules.js, including the pilot on camera.
export const lobby=-1
export const songs=['01-Metroplex','02-Foundry','03-Meltdown','04-PolarRift',
  '05-TidalLock','06-SolarSpine','07-OrbitalRelay','08-CanopyRun']
export const musicPath=id=>'/vectorfall/music/'+(id===lobby?'00-Lobby':songs[id])+'.ogg'

// Keep at most two compressed tracks. Blob URLs allow local seeks at the loop
// boundary even on hosts that serve only whole files (no HTTP Range support).
export function soundtrack(ctx,output,fallback){
  const decks=[]
  let selected=null,failed=null,closed=false,pending
  function deck(){
    const audio=new Audio(),gain=ctx.createGain()
    audio.loop=true
    gain.gain.value=0
    const node=ctx.createMediaElementSource(audio)
    node.connect(gain);gain.connect(output)
    const d={audio,gain:gain.gain,node,id:null}
    decks.push(d)
    return d
  }
  function clear(d){
    clearTimeout(d.timer)
    d.request?.abort()
    d.request=null
    d.audio.onerror=null
    d.audio.pause()
    if(d.url){
      d.audio.removeAttribute('src');d.audio.load()
      URL.revokeObjectURL(d.url);d.url=null
    }
    d.id=null
    d.gain.cancelScheduledValues(ctx.currentTime)
    d.gain.setValueAtTime(0,ctx.currentTime)
  }
  function fade(d,to,seconds){
    clearTimeout(d.timer)
    const now=ctx.currentTime,g=d.gain,from=g.value
    g.cancelScheduledValues(now)
    g.setValueAtTime(from,now)
    // Interpolate power, so two unrelated grooves do not sag at midpoint.
    for(let i=1;i<=16;i++){
      const u=i/16
      g.linearRampToValueAtTime(Math.sqrt((1-u)*from*from+u*to*to),now+seconds*u)
    }
    if(!to)d.timer=setTimeout(()=>{
      if(d.id!==selected)d.audio.pause()
    },seconds*1000+40)
  }
  function error(d){
    const id=d.id
    clear(d)
    if(id!==selected||closed)return
    failed=id
    for(const other of decks)if(other.id!=null)fade(other,0,.24)
    fallback.play()
  }
  async function start(d,id){
    clearTimeout(d.timer)
    const request=d.request=new AbortController()
    d.id=id
    const timeout=setTimeout(()=>{if(d.request===request)error(d)},10000)
    try{
      if(!d.url){
        const response=await fetch(musicPath(id),{signal:request.signal})
        if(!response.ok)throw Error('Music HTTP '+response.status)
        const bytes=await response.blob()
        if(request!==d.request)return
        d.url=URL.createObjectURL(bytes)
        d.audio.onerror=()=>{if(d.request===request)error(d)}
        d.audio.src=d.url
      }
      await d.audio.play()
      if(request!==d.request||selected!==id)return
      d.audio.onerror=()=>error(d)
      d.request=null
      const seconds=decks.some(o=>o!==d&&!o.audio.paused)?1.25:.32
      for(const other of decks)if(other!==d&&other.id!=null)fade(other,0,seconds)
      fade(d,id===lobby?.28:.36,seconds)
    }catch{
      if(d.request===request)error(d)
    }finally{clearTimeout(timeout)}
  }
  function select(id,release=.08){
    if(closed||selected===id)return
    clearTimeout(pending)
    selected=id
    if(failed!=null){fallback.stop();failed=null}
    for(const d of decks)if(d.request)clear(d)
    if(id==null){
      for(const d of decks)if(d.id!=null)fade(d,0,release)
      return
    }
    let d=decks.find(o=>o.id===id)
    if(!d){
      d=decks.find(o=>o.id==null||o.audio.paused)
      if(!d&&decks.length<2)d=deck()
      if(!d){
        // A third camera target interrupted a blend. Free the quieter deck
        // without cutting it at a nonzero sample or losing the other track.
        const [quiet,keep]=decks[0].gain.value<decks[1].gain.value?decks:[decks[1],decks[0]]
        fade(quiet,0,.1)
        fade(keep,keep.id===lobby?.28:.36,.1)
        pending=setTimeout(()=>{clear(quiet);start(quiet,id)},125)
        return
      }
      clear(d)
    }
    start(d,id)
  }
  return {select,close(){
    closed=true
    clearTimeout(pending)
    fallback.stop()
    for(const d of decks){clear(d);d.node.disconnect()}
  }}
}
