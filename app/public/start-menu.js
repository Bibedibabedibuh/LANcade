import {mountRoom,rooms} from './room-layout.js'
import {roomMenuFor} from './room-menu.js'
// A room owns its settings, connections and game state. This adapter only
// arranges the existing controls and observes the room's own setup boundary.
const {body}=document
const id=body.dataset.ui
const info=parent.PARTY.gameInfo(id)
const find=selector=>document.querySelector(selector)
const definition=rooms[id]
const pane=find(definition.pane??'#setup')
if(definition.goal)body.dataset.goal=definition.goal
const wall=document.createElement('div')
wall.className='lc-wall'
wall.hidden=true
const art=new Image()
art.alt=''
art.src=info.wallpaper
const identity=document.createElement('div')
identity.className='lc-identity'
const label=info.title.toUpperCase()
const words=id==='brickstorm'?['BRICK','STORM']:id==='tauziehen'?['GIB IHM','TAUZIEHEN']:label.split(' – ')[0].split(' ')
identity.innerHTML=`<div class="lc-genre"></div><h1><span></span><strong></strong></h1>
  <div class="lc-capacity"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1M16 5a3.5 3.5 0 0 1 0 6.5M18 14a5 5 0 0 1 4 5v1"/></svg><span></span></div>`
identity.querySelector('.lc-genre').textContent=info.genre
identity.querySelector('h1').ariaLabel=label
identity.querySelector('h1').translate=false
identity.querySelector('h1 span').textContent=words[0]+(words.length>1&&id!=='brickstorm'?' ':'')
identity.querySelector('h1 strong').textContent=words.slice(1).join(' ')
identity.querySelector('.lc-capacity span').textContent=info.range+' Spieler'
if(body.dataset.goal){
  const goal=document.createElement('p')
  goal.className='room-goal'
  goal.textContent=body.dataset.goal
  identity.append(goal)
}
wall.append(art)
const rail=document.createElement('div')
rail.className='room-rail'
rail.hidden=true
rail.append(identity)
body.prepend(wall,rail)
pane.classList.add('lc-config')

let mounted,menuDock
// The result overlay can open or close independently of the setup pane.
function placeReady(){
  const result=find('.lc-show:not([hidden]) .lc-result-ready')
  parent.PARTY.placeReady(window,result??menuDock)
}
window.addEventListener('lancadeceremony',placeReady)
function sync(){
  const show=definition.visible?!!find(definition.visible):!pane.hidden
  if(!definition.custom){
    if(mounted&&!mounted.dock.isConnected){
      if(!show)mounted.setVisible(false)
      mounted.dispose()
      mounted=null
    }
    const setup=show&&(!definition.dynamic||!!find('#waiting,#lobby'))
    if(setup&&!mounted)mounted=mountRoom(pane,id)
  }
  const menu=mounted??roomMenuFor(pane)
  menu?.setVisible(show,rail)
  rail.toggleAttribute('hidden',!show||!menu)
  if(show)pane.querySelectorAll('.lc-start').forEach(parent.PARTY.syncStart)
  menuDock=show?menu?.dock:null
  placeReady()
  if(show===body.classList.contains('lc-pre'))return
  wall.hidden=!show
  body.classList.toggle('lc-pre',show)
  window.frameElement?.classList.toggle('room-open',show)
  if(show)pane.scrollTop=0
}
const observer=new MutationObserver(sync)
const watch=(selector,attribute)=>observer.observe(find(selector),{attributes:true,attributeFilter:[attribute]})
if(definition.dynamic){
  watch('#overlay','hidden')
  observer.observe(find(definition.dynamic),{childList:true,attributes:true,attributeFilter:['class']})
}else if(definition.visible?.startsWith('body'))watch('body','class')
else if(definition.visible)watch(definition.visible.split(':')[0],'hidden')
else watch(definition.pane??'#setup','hidden')
if(definition.custom)window.addEventListener('lancaderoommenu',sync)
sync()
