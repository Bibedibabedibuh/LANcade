import {mountRoom,rooms} from './room-layout.js'
// A room owns its settings, connections and game state. This adapter only
// arranges the existing controls and observes the room's own setup boundary.
const {body}=document
const id=body.dataset.ui
const info=parent.PARTY.gameInfo(id)
const find=selector=>document.querySelector(selector)
const layouts={
  aimgott:['#panel'], galopp:['#panel'], jumpprix:['#panel','body:not(.playing)'],
  brickstorm:['#menu'], panic:['#menu'], cableclash:['#menu'],
  toyboxtnt:['#menu'], triggerfriends:['#menu'],
  galaxy:['#hangar'], kickring:['main','#lobby:not([hidden])'],
  dagebaem:['main','body:not(.in-match)'], thronewars:['main','body.setup'],
  jetoni:['.modal','#overlay:not([hidden]) #body.lc-setup']
}
const [selector,visible]=layouts[id]||['#setup']
const pane=find(selector)
if(rooms[id]){
  const style=document.createElement('link')
  style.rel='stylesheet'
  style.href='/room-menu.css'
  document.head.append(style)
  body.dataset.goal=rooms[id].goal
}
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
wall.append(art,identity)
body.prepend(wall)
pane.classList.add('lc-config')

let mounted
function sync(){
  const show=visible?!!find(visible):!pane.hidden
  if(rooms[id]){
    if(id==='jetoni'&&mounted&&!mounted.root.querySelector('.room-tabs')){
      mounted.dispose()
      mounted=null
    }
    const setup=show&&(id!=='jetoni'||!!find('#waiting,#lobby'))
    if(setup&&!mounted)mounted=mountRoom(pane,id,info)
    if(!show&&mounted)mounted.menu.reset()
  }
  if(show)pane.querySelectorAll('.lc-start').forEach(parent.PARTY.syncStart)
  parent.PARTY.placeReady(window,show?pane.querySelector('.room-dock'):null)
  if(show===body.classList.contains('lc-pre'))return
  wall.hidden=!show
  body.classList.toggle('lc-pre',show)
  if(show)pane.scrollTop=0
}
const observer=new MutationObserver(sync)
const watch=(el,attribute)=>observer.observe(el,{attributes:true,attributeFilter:[attribute]})
if(id==='jetoni'){
  watch(find('#overlay'),'hidden')
  observer.observe(find('#body'),{childList:true,attributes:true,attributeFilter:['class']})
}else if(id==='kickring')watch(find('#lobby'),'hidden')
else if(visible)watch(body,'class')
else watch(pane,'hidden')
sync()
