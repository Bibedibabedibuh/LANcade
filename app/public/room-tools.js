// Keep the native audio handlers, preferences and gamepad shortcuts. The
// original locations are needed again when a round replaces the lobby.
const audioSelector={
  brickstorm:'#menu .sound',castle:'#setupSound',dagebaem:'#mixBtn',
  kart95:'#setupSound',panic:'#menu .sound',thronewars:'#sound',
  rtminigolf:'#audioOn',triggerfriends:'#sound'
}

export function roomTools({id,party,t,make,tabs,personal,localTools}){
  const toolbar=make('div','room-player-tools')
  const keys=make('button','room-player-keys')
  keys.setAttribute('aria-label',t('Tastenbelegung','Key bindings'))
  keys.title=keys.ariaLabel+' (F2)'
  keys.onclick=()=>party.openKeys()
  toolbar.append(keys)
  tabs.append(toolbar)
  const moves=[]
  function move(control,container){
    const anchor=document.createComment('')
    control.before(anchor)
    moves.push({control,container,anchor})
  }
  for(const control of localTools)move(control,personal)
  if(id==='dagebaem')move(document.querySelector('.arena-panel'),personal)
  const detailButton={galaxy:'#guide',kickring:'#help'}[id]
  if(detailButton)move(document.querySelector(detailButton),document.querySelector('.room-help-section'))
  const sound=document.querySelector(audioSelector[id]??'button#audio,button#sound')
  const label=t('Musik und Effekte','Music and effects')
  let audio=sound,popup
  if(id==='triggerfriends'||id==='jetoni'){
    audio=make('button','')
    popup=make('div','room-audio-panel')
    popup.popover='auto'
    popup.append(make('strong','',label))
    audio.popoverTargetElement=popup
    toolbar.append(audio,popup)
    if(id==='triggerfriends')move(sound.closest('label'),popup)
    else for(const button of [document.getElementById('music'),sound]){
      const row=make('div','',button.ariaLabel)
      popup.append(row)
      move(button,row)
    }
  }else if(id==='rtminigolf'){
    audio=make('button','')
    audio.onclick=()=>sound.click()
    toolbar.append(audio)
  }else move(sound,toolbar)
  const oldLabel=audio.ariaLabel,oldTitle=audio.title
  const sync=()=>{
    if(id==='rtminigolf'&&audio.ariaPressed!==String(sound.checked))audio.ariaPressed=String(sound.checked)
    const muted=audio.getAttribute('aria-pressed')==='false'||/^(Ton aus|Sound off|♫ (Aus|Off))$/i.test(audio.textContent.trim())
    audio.classList.toggle('room-muted',muted)
  }
  const observer=new MutationObserver(sync)
  function show(visible){
    for(const {control,container,anchor} of moves){
      if(visible&&control.matches('.arena-panel'))personal.querySelector('.section-heading').after(control)
      else if(visible)container.append(control)
      else anchor.after(control)
    }
    audio.classList.toggle('room-sound',visible)
    audio.ariaLabel=visible?label:oldLabel
    audio.title=visible?label:oldTitle
    if(visible){
      sync()
      sound.addEventListener('change',sync)
      observer.observe(audio,{attributes:true,attributeFilter:['aria-pressed'],childList:true,subtree:true})
    }else{
      observer.disconnect()
      sound.removeEventListener('change',sync)
      if(popup?.matches(':popover-open'))popup.hidePopover()
    }
  }
  return {show,dispose(){
    show(false)
    for(const {anchor} of moves)anchor.remove()
  }}
}
