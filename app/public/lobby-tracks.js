'use strict'
;(()=>{
  // Positions in the edited 44.1 kHz master. Play the pickup only once.
  // Leave the encoder guard after loopEnd out of the audible signal.
  const songs=[
    ['hangar','Hangar','Raptor · Call of the Shadows',105399,6349944],
    ['megalopolis','Dancing Megalopolis','SimCity 2000',91287,2612660],
    ['settlers','In-Game BGM','The Settlers',485982,16146465],
    ['into-town','Into Town','Diablo',106281,12687129],
    ['keen','Br’er Tar Ain’t Gonna Get Me!','Commander Keen 6',100548,3077926],
    ['blake','Menu','Blake Stone',64386,6092801],
    ['headquarters','Outside Headquarters','Sam & Max · Hit the Road',76734,4310327],
    ['plains','Wandering the Plains','Super Mario World',105840,703836],
    ['romero','Waiting for Romero to Play','Doom II · Re-Engineered',171549,6945309],
    ['tavern','Tavern','World of Warcraft · Jason Hayes',3661,2984997]
  ]
  // Limit concurrent decodes when switching quickly through the selector.
  let decoding=Promise.resolve()
  function player(ctx,id,start,end,done,mix){
    let voice,volume,request,offset=0,at=0
    const status=state=>window.dispatchEvent(new CustomEvent('lobbytrack',{detail:{id,state}}))
    async function play(){
      if(voice||request)return
      const token=request=new AbortController()
      status('loading')
      try{
        const res=await fetch('/party-music/'+id+(mix?'-jazz':'')+'.ogg',{signal:token.signal})
        if(!res.ok)throw Error('HTTP '+res.status)
        const bytes=await res.arrayBuffer()
        const job=decoding.then(()=>request===token?ctx.decodeAudioData(bytes):null)
        decoding=job.then(()=>{},()=>{})
        const buffer=await job
        if(request!==token)return
        if(!buffer||buffer.duration<end)throw Error('Incomplete loop')
        voice=ctx.createBufferSource()
        voice.buffer=buffer
        voice.loop=!done
        voice.loopStart=start
        voice.loopEnd=end
        volume=ctx.createGain()
        voice.connect(volume).connect(ctx.destination)
        at=ctx.currentTime
        volume.gain.setValueAtTime(0,at)
        // The mixes measure -22 LUFS, the procedural jazz about -34 LUFS.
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
        status('error')
        done?.()
      }
    }
    function stop(){
      if(!request)return
      request.abort()
      request=null
      status('idle')
      if(!voice)return
      const now=ctx.currentTime
      offset+=now-at
      if(offset>=end)offset=done?end-.01:start+(offset-start)%(end-start)
      const fade=volume
      fade.gain.cancelScheduledValues(now)
      fade.gain.setTargetAtTime(0,now,.018)
      voice.onended=()=>fade.disconnect()
      voice.stop(now+.12)
      voice=volume=null
    }
    return {play,stop}
  }
  window.lobbyTracks=Object.fromEntries(songs.map(([id,title,game,a,b])=>{
    const seconds=Math.round((b-a)/44100)
    const description=game+' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' ↻'
    return [id,{title,description,create:(ctx,done,mix)=>player(ctx,id,a/44100,b/44100,done,mix)}]
  }))
})()
