// Only use installed local voices. No network service is required for a round.
const phrases={
  perfect:['Perfekt abgeräumt!','Perfect clear!'],
  counter:['Konter!','Counter attack!'],
  unstoppable:['Unaufhaltsam!','Unstoppable!'],
  revenge:['Revanche!','Revenge!'],
  sudden:['Jetzt zählt es!','Sudden death!'],
  duel:['Finales Duell!','Final duel!'],
  storm:['Brickstorm!','Brickstorm!']
}
const $=id=>document.getElementById(id)
const synth=window.speechSynthesis
export function announcer(settings,save){
  const picker=$('speaker'),volume=$('voiceVolume'),status=$('speechStatus')
  picker.value=settings.speaker
  volume.value=settings.voiceVolume
  let voice,utterance
  function stop(){
    if(utterance)synth?.cancel()
    utterance=null
  }
  function refresh(){
    voice=synth?.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(picker.value))
    status.hidden=!picker.value||!!voice
    status.textContent='Keine lokale Stimme für diese Sprache verfügbar. Prüfe die installierten Systemstimmen.'
    $('testVoice').disabled=!voice||!picker.value||!+volume.value||settings.mute
    volume.nextElementSibling.textContent=volume.value+' %'
    if(settings.mute||!+volume.value)stop()
  }
  function speak(key){
    if(!voice||!picker.value||settings.mute||!+volume.value)return
    if(utterance&&!['sudden','duel','storm'].includes(key))return
    stop()
    const u=new SpeechSynthesisUtterance(phrases[key][picker.value==='en'?1:0])
    u.voice=voice;u.lang=voice.lang
    u.rate=1.13;u.pitch=.64;u.volume=+volume.value/100
    utterance=u
    u.onend=u.onerror=()=>{if(utterance===u)utterance=null}
    synth.speak(u)
  }
  picker.onchange=()=>{stop();settings.speaker=picker.value;save();refresh();speak('storm')}
  volume.oninput=()=>{settings.voiceVolume=+volume.value;save();refresh()}
  $('testVoice').onclick=()=>speak('storm')
  synth?.addEventListener('voiceschanged',refresh)
  window.addEventListener('pagehide',stop)
  refresh()
  return {speak,refresh,stop}
}
