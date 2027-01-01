'use strict'
;(()=>{
  const songs=[
    ['night-flight-cadence','Night Flight Cadence','Synthwave',120],
    ['mall-afterglow','Mall Afterglow','Vaporwave',120],
    ['sunset-vector','Sunset Vector','Synthwave',120],
    ['midnight-asphalt','Midnight Asphalt','Synthwave',117],
    ['arcade-horizon','Arcade Horizon','Synthwave',119],
    ['midnight-pursuit','Midnight Pursuit','Synthwave',119],
    ['mall-after-hours','Mall After Hours','Vaporwave',120],
    ['sunlit-return','Sunlit Return','Synthwave',119],
    ['midnight-cadence-synthwave','Midnight Cadence','Synthwave',119],
    ['midnight-marina','Midnight Marina','Vaporwave',119],
    ['midnight-cadence-vaporwave','Midnight Cadence','Vaporwave',116]
  ]
  // Limit concurrent decodes when switching quickly through the selector.
  let decoding=Promise.resolve()
  function player(ctx,id,done){
    let voice,volume,request,offset=0,at=0
    const status=state=>window.dispatchEvent(new CustomEvent('lobbytrack',{detail:{id,state}}))
    async function play(){
      if(voice||request)return
      const token=request=new AbortController()
      status('loading')
      try{
        const res=await fetch('/party-music/'+id+'.ogg',{signal:token.signal})
        if(!res.ok)throw Error('HTTP '+res.status)
        const bytes=await res.arrayBuffer()
        const job=decoding.then(()=>request===token?ctx.decodeAudioData(bytes):null)
        decoding=job.then(()=>{},()=>{})
        const buffer=await job
        if(request!==token)return
        const end=buffer.duration
        voice=ctx.createBufferSource()
        voice.buffer=buffer
        voice.loop=!done
        voice.loopStart=0
        voice.loopEnd=end
        volume=ctx.createGain()
        voice.connect(volume).connect(ctx.destination)
        at=ctx.currentTime
        volume.gain.setValueAtTime(0,at)
        const remaining=end-offset
        const rise=Math.min(offset ? .16 : .045,remaining/3)
        volume.gain.linearRampToValueAtTime(.26,at+rise)
        if(done){
          volume.gain.setValueAtTime(.26,at+remaining-Math.min(.7,remaining/2))
          volume.gain.linearRampToValueAtTime(0,at+remaining)
          voice.onended=()=>{
            if(request!==token)return
            volume.disconnect()
            done()
          }
          voice.start(at,offset,remaining)
        }else voice.start(at,offset)
        status('playing')
      }catch(error){
        if(request!==token)return
        console.warn('Lobby music',id,error)
        request=null
        status('error')
        done?.(true)
      }
    }
    function stop(){
      if(!request)return
      request.abort()
      request=null
      status('idle')
      if(!voice)return
      const now=ctx.currentTime
      const end=voice.buffer.duration
      offset+=now-at
      if(offset>=end)offset=done?end-.01:offset%end
      const fade=volume
      fade.gain.cancelScheduledValues(now)
      fade.gain.setTargetAtTime(0,now,.018)
      voice.onended=()=>fade.disconnect()
      voice.stop(now+.12)
      voice=volume=null
    }
    return {play,stop}
  }
  window.lobbyTracks=Object.fromEntries(songs.map(([id,title,genre,seconds])=>{
    const description=genre+' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' ↻'
    return [id,{title,genre,description,create:(ctx,done)=>player(ctx,id,done)}]
  }))
})()
