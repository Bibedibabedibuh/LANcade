import {roomGuide} from './room-guide.js'
import {roomOptions} from './room-options.js'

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
wall.append(art,identity)
body.prepend(wall)
pane.classList.add('lc-config')

// Group controls once. Keeping the original nodes preserves listeners, focus,
// gamepad bindings and live roster updates, including after a rematch.
function column(parent,selectors,heading){
  const block=document.createElement('div')
  block.className='lc-group'
  if(heading){
    const h=document.createElement('h2')
    h.className='lc-heading'
    h.textContent=heading
    block.append(h)
  }
  block.append(...parent.querySelectorAll(selectors))
  const footer=parent.querySelector(':scope > footer,:scope > .lc-start')
  parent.insertBefore(block,footer)
}
if(id==='aimgott'){
  column(pane,':scope > .row,#maps,#modes,#players,#botControls,#audience,#loadout')
  column(pane,'#settings,#padSettings,#practice,#rules','Steuerung')
}
if(['galopp','jumpprix'].includes(id)){
  const section=pane.querySelector('section')
  column(section,'#rules,details','So spielst du')
}
if(['toyboxtnt','triggerfriends'].includes(id)){
  const aside=pane.querySelector('aside')
  column(aside,'.bar,#botSetup,#players')
  column(aside,'#settings,#controls,#warning,#prefs','Spieloptionen')
}
// Keep native start/bot controls in place, including the game's listeners,
// input validation and disabled states. The gear exposes the full setup.
const party=parent.PARTY
const lang=document.documentElement.lang
const en=lang==='en'
const guide=document.createElement('div')
guide.className='lc-guide'
guide.translate=false
const copy=roomGuide(id,lang)
const icons={
  play:'<path d="M8 6h8c3 0 4 3 5 8s-2 6-4 4l-2-2H9l-2 2c-2 2-5 1-4-4S5 6 8 6Z"/><path d="M6 11h4m-2-2v4m6-1h.1m2.8-2h.1"/>',
  goal:'<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="M11 13 21 3m-4 4V3m0 4h4"/>'
}
for(const key of ['play','goal']){
  const section=document.createElement('div')
  section.className='lc-'+key
  section.innerHTML='<h2><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg></h2><p></p>'
  section.firstChild.append(key==='play'?(en?'How to play':'So spielst du'):(en?'Goal':'Ziel'))
  section.lastChild.textContent=copy[key]
  guide.append(section)
}
const lineup=document.createElement('div')
lineup.className='lc-lineup'
lineup.translate=false
lineup.setAttribute('role','list')
lineup.setAttribute('aria-label',en?'Players':'Spieler')
const options=roomOptions(pane,id,lang,source=>{
  party.openRoomOptions(window)
  source?.scrollIntoView({block:'center'})
  source?.focus({preventScroll:true})
})
pane.prepend(guide,lineup)
let lastLineup
function renderSeats(){
  const players=party.ready?.players||[]
  const marker=JSON.stringify(players)
  if(marker===lastLineup)return
  lastLineup=marker
  lineup.hidden=!players.length
  lineup.replaceChildren(...players.map(p=>{
    const item=document.createElement('div')
    item.setAttribute('role','listitem')
    item.className='lc-seat'
    item.dataset.ready=String(p.ready)
    const name=document.createElement('b')
    name.textContent=p.name
    party.portrait(name,p.id)
    item.append(name)
    if(p.id===party.id){
      const you=document.createElement('small')
      you.textContent=en?'You':'Du'
      item.append(you)
    }
    const status=document.createElement('span')
    status.textContent=p.ready?'✓':'…'
    const label=p.ready?(en?'Ready':'Bereit'):(en?'Waiting':'Wartet')
    status.setAttribute('aria-label',label)
    item.title=p.name+' · '+label
    item.append(status)
    return item
  }))
}
let expanded=false
function toggleOptions(){
  expanded=!expanded
  body.classList.toggle('lc-compact',!expanded)
  options?.active(!expanded)
  pane.scrollTop=0
  return expanded
}
// Jetoni rebuilds its dialog and start button when leaving training.
// Never collapse a join prompt or other modal into the setup screen.
function markRows(){
  const selectors=['.lc-bots','.lc-start','.lc-guide','.lc-lineup']
  if(id==='aimgott')selectors.push('#settings','#practice','#padSettings')
  for(const node of pane.querySelectorAll(selectors.join(','))){
    node.classList.add('lc-row-item')
    if(node.classList.contains('lc-start'))party.syncStart(node)
    for(let p=node.parentElement;p&&p!==pane;p=p.parentElement)p.classList.add('lc-row-parent')
  }
}
let inSetup=false
function sync(){
  const show=visible?!!find(visible):!pane.hidden
  const setup=show&&(id!=='jetoni'||!!find('#waiting,#lobby'))
  // Keep the options open when returning from a nested Jetoni confirmation.
  if(!setup&&(id!=='jetoni'||find('#overlay').hidden))expanded=false
  if(setup!==inSetup){
    inSetup=setup
    body.classList.toggle('lc-compact',setup&&!expanded)
    body.classList.toggle('lc-guest',setup&&!party.host)
    options?.active(setup&&!expanded)
    party.setupOptions(window,setup?toggleOptions:null,expanded)
    if(setup){markRows();renderSeats()}
  }
  if(show===body.classList.contains('lc-pre'))return
  wall.hidden=!show
  body.classList.toggle('lc-pre',show)
  if(show)pane.scrollTop=0
}
const observer=new MutationObserver(records=>{
  const rebuild=inSetup&&records.some(r=>r.type==='childList')
  sync()
  if(inSetup&&rebuild)markRows()
})
const watch=(el,attribute)=>observer.observe(el,{attributes:true,attributeFilter:[attribute]})
if(id==='jetoni'){
  watch(find('#overlay'),'hidden')
  observer.observe(find('#body'),{childList:true,attributes:true,attributeFilter:['class']})
}else if(id==='kickring')watch(find('#lobby'),'hidden')
else if(visible)watch(body,'class')
else watch(pane,'hidden')
window.addEventListener('partyreadychange',renderSeats)
document.addEventListener('lancadebots',markRows)
sync()
