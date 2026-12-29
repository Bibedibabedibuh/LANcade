import {roomMusic} from './room-music.js'
import {roomRating} from './room-rating.js'

// Keep the native audio handlers, preferences and gamepad shortcuts. The
// original locations are needed again when a round replaces the lobby.
const audioSelector={
  brickstorm:'#menu .sound',castle:'#setupSound',dagebaem:'#mixBtn',
  kart95:'#setupSound',panic:'#menu .sound',thronewars:'#sound',
  rtminigolf:'#audioOn',triggerfriends:'#sound'
}

export function roomTools({id,party,t,make,tabs,personal,main,localTools}){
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

  if(id==='dagebaem')move(document.querySelector('.arena-panel'),personal)
  const map={
    kickring:['.arena','Spielfeld','Pitch'],
    thronewars:['#field','Aufstellung','Deployment'],
    rohrkrepierer:['.preview','Schauplatz','Battlefield']
  }[id]
  if(map){
    const box=make('section','room-map')
    box.append(make('h3','host-title',t(map[1],map[2])))
    main.append(box)
    move(document.querySelector(map[0]),box)
  }
  const stored=make('div','room-native-audio')
  const detailButton={galaxy:'#guide',kickring:'#help'}[id]
  if(detailButton){
    const link=make('button','room-manual',id==='galaxy'?t('Spielhandbuch öffnen','Open game manual'):t('Steuerung und Regeln im Detail','Controls and rules in detail'))
    const original=document.querySelector(detailButton)
    link.onclick=()=>original.click()
    document.querySelector('.room-help-links').append(link)
    move(original,stored)
  }
  const sound=document.querySelector(audioSelector[id]??'button#audio,button#sound')
  // Keep the game's controls and shortcuts intact for the actual round.
  stored.hidden=true
  for(const control of localTools)move(control,stored)
  const audio=make('button','room-sound')
  toolbar.append(audio,stored)
  const rating=roomRating(tabs,party,make,t)
  const music=roomMusic(id,audio,t)
  if(id==='triggerfriends')move(sound.closest('label'),stored)
  else if(id!=='rtminigolf')move(sound,stored)
  if(id==='jetoni')move(document.getElementById('music'),stored)
  if(id==='brickstorm')move(document.getElementById('musicSelection'),personal)
  function show(visible){
    for(const {control,container,anchor} of moves){
      if(visible&&control.matches('.arena-panel'))personal.prepend(control)
      else if(visible)container.insertBefore(control,container.querySelector(':scope > .personal-controls'))
      else anchor.after(control)
    }
    music.show(visible)
    if(visible)rating.refresh()
  }
  return {show,dispose(){
    show(false)
    music.dispose()
    rating.dispose()
    for(const {anchor} of moves)anchor.remove()
  }}
}
