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
function sync(){
  const show=visible?!!find(visible):!pane.hidden
  if(show===body.classList.contains('lc-pre'))return
  wall.hidden=!show
  body.classList.toggle('lc-pre',show)
  if(show)pane.scrollTop=0
}
const observer=new MutationObserver(sync)
const watch=(el,attribute)=>observer.observe(el,{attributes:true,attributeFilter:[attribute]})
if(id==='jetoni'){
  watch(find('#overlay'),'hidden')
  watch(find('#body'),'class')
}else if(id==='kickring')watch(find('#lobby'),'hidden')
else if(visible)watch(body,'class')
else watch(pane,'hidden')
sync()
