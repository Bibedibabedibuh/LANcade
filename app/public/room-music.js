import {roomScore} from './room-score.js'
import {roomThemes} from './room-themes.js'

// Native scores keep their own instruments and timing. null hands playback
// back to the game, false silences just the lobby score (never the FX bus).
export const nativeRoomMusic=new Set(['chaosconquer','aimgott','brickstorm','bugbusters','castle','galaxy','jetoni','funtracks','kart95','panic','vectorfall'])
export function roomMusic(id,button,t){
  const key='lancade.roomMusic.'+id
  let enabled=true,visible=false,context,score
  try{enabled=localStorage.getItem(key)!=='0'}catch{}
  const practice=id==='galopp'&&document.getElementById('listen')
  const allowed=globalThis.LANcadeAudio?.music!==false
  const active=()=>allowed&&visible&&enabled&&!document.hidden&&practice?.ariaPressed!=='true'
  function sync(){
    if(nativeRoomMusic.has(id)){
      window.lancadeRoomMusic=visible?active():null
      window.dispatchEvent(new CustomEvent('lancaderoommusic',{detail:window.lancadeRoomMusic}))
    }else if(active()&&window.AudioContext){
      if(!context){
        context=new AudioContext()
        score=roomScore(context,roomThemes[id])
        context.onstatechange=()=>{if(context.state==='running'&&active())score.play()}
      }
      if(context.state==='running')score.play()
      else if(context.state==='suspended')context.resume().catch(()=>{})
    }else score?.stop()
  }
  function render(){
    button.disabled=!allowed
    button.ariaPressed=String(enabled&&allowed)
    button.classList.toggle('room-muted',!enabled||!allowed)
    button.title=button.ariaLabel=!allowed?t('Musik in der Party-Lobby deaktiviert','Music disabled in the party lobby'):enabled?t('Lobbymusik ausschalten','Turn lobby music off'):t('Lobbymusik einschalten','Turn lobby music on')
  }
  button.onclick=()=>{
    enabled=!enabled
    try{localStorage.setItem(key,enabled?'1':'0')}catch{}
    render()
    sync()
  }
  const retry=()=>{if(context?.state==='suspended'&&active())sync()}
  const observer=new MutationObserver(sync)
  function show(on){
    if(visible===on)return
    visible=on
    if(on){
      render()
      if(practice)observer.observe(practice,{attributes:true,attributeFilter:['aria-pressed']})
      document.addEventListener('visibilitychange',sync)
      window.addEventListener('keydown',retry)
      window.addEventListener('pointerdown',retry)
    }else{
      observer.disconnect()
      document.removeEventListener('visibilitychange',sync)
      window.removeEventListener('keydown',retry)
      window.removeEventListener('pointerdown',retry)
    }
    sync()
  }
  return {show,dispose(){
    show(false)
    if(context){context.onstatechange=null;context.close().catch(()=>{})}
  }}
}
