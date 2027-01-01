import {roomScore} from './room-score.js'
import {roomThemes} from './room-themes.js'

// These games already mix a dedicated musical finale.
const nativeMusic=new Set(['castle','galaxy','jetoni','kart95','vectorfall'])
const nativeEnding=new Set(['aimgott','hoehenrausch','jetpackjumble','kart95','motocross','rohrkrepierer'])

export function ceremonyAudio(){
  const game=document.body.dataset.ui
  const theme=nativeMusic.has(game)?null:roomThemes[game]??roomThemes.rtminigolf
  let context,bus,score,createScore,active=false,finishTimer,expired=false,stage

  function localSound(){
    return !document.querySelector('button:is(#audio,#sound)[aria-pressed="false"], #audioOn:not(:checked)')
  }
  function musicAllowed(){
    if(!active||expired||document.hidden||!localSound()||window.LANcadeAudio?.music===false)return false
    try{return localStorage.getItem('lancade.roomMusic.'+game)!=='0'}catch{return true}
  }
  function sync(){
    if(!theme&&!createScore)return
    if(!musicAllowed()){score?.stop();return}
    if(!context&&window.AudioContext){
      context=new AudioContext()
      bus=context.createGain()
      bus.gain.value=.36
      bus.connect(context.destination)
      score=createScore?createScore(context,bus):roomScore(context,theme,bus)
      context.onstatechange=()=>{if(context?.state==='running'&&musicAllowed())score.play()}
    }
    if(context?.state==='running')score.play()
    else if(context?.state==='suspended')context.resume().catch(()=>{})
  }
  function show(phase,customScore){
    if(active&&stage===phase)return
    createScore=customScore
    active=true
    stage=phase
    sync()
    if(bus)bus.gain.setTargetAtTime(phase==='award'?.43:.36,context.currentTime,.18)
    if(phase==='final')finishTimer=setTimeout(()=>{expired=true;sync()},10000)
  }
  function effect(phase,custom){
    if(custom||document.hidden||!localSound()||window.LANcadeAudio?.effects===false||
      phase==='final'&&nativeEnding.has(game))return
    parent.BrawlAudio?.play(phase==='place'?'push':phase==='award'?'jump':'beer')
  }
  function stop(){
    active=expired=false
    clearTimeout(finishTimer)
    score?.stop()
    if(context){
      const old=context
      old.onstatechange=null
      setTimeout(()=>old.close().catch(()=>{}),100)
      context=bus=score=null
    }
  }
  document.addEventListener('visibilitychange',sync)
  window.addEventListener('pointerdown',sync,{passive:true})
  window.addEventListener('keydown',sync)
  parent.addEventListener('lancadeaudiochange',sync)
  window.addEventListener('pagehide',()=>{
    stop()
    parent.removeEventListener('lancadeaudiochange',sync)
  })
  return {show,effect,stop}
}
