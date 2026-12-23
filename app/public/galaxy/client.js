import {roomMenu} from '../room-menu.js'
import {rosterBots} from '../bot-controls.js'
import {defaults as ruleDefaults,levels,ships,pilotColor,difficulties,modes,catchup,ai,W,sabotageTarget,levelNumber,canLaunch} from './rules.js'
import {ceremony,bonus,statistics} from '../ceremony.js'
import {achievements,achievementPoints,scoreAt} from './results.js'
import {bitmap,sprite,terrain,prepareBoss} from './art.js'
import {render,drawBorders,clock,rankLayout,rankAt,drawRanks,interpolateBots,animateGhosts} from './render.js'
import {sound} from './sound.js'
import {showRace} from './rank-plot.js'
import {pickupIcon} from './pickups.js'

const el=id=>document.getElementById(id),party=parent.PARTY
for(const icon of el('help').querySelectorAll('[data-pickup]')){
  icon.prepend(pickupIcon(icon.dataset.pickup))
}
const canvas=el('game'),output=canvas.getContext('2d')
const ctx=bitmap(canvas.width,canvas.height)
const hud=el('hud').getContext('2d'),controls=el('controls')
const borders=[el('ahead').getContext('2d'),el('behind').getContext('2d')]
let arrowMotion={},arrowsMoving=false
let ghostMotion={},ghostsFading=false
let rankCells=[]
let botFrame,receivedAt,frameSpan
function displayedRows(now){
  return interpolateBots(botFrame,state.rows,Math.max(0,(now-receivedAt)/frameSpan))
}
let shortcuts=null
const actions={up:'Oben',down:'Unten',left:'Links',right:'Rechts',fire:'Feuer',special:'Spezial',nova:'Nova',upgrade:'Upgrade',target:'Ziel',sabotage:'Sabotage'}
let padLayout
function refreshPad(){
  padLayout=Object.entries(party.keys.padLayout('galaxy'))
  el('padGuide').textContent=padLayout.map(([id])=>actions[id]+' '+party.keys.padLabel('galaxy',id)).join(' · ')
}
refreshPad()
function refreshKeys(){
  const open=controls.getAttribute('aria-expanded')==='true'
  shortcuts=open?Object.entries(actions).map(([k,name])=>[name,party.keys.label('galaxy',k).replace('⌫','Backspace')]):null
  el('keyList').hidden=!open
  el('keyList').textContent=shortcuts?.map(pair=>pair.join(' ')).join(' · ')||''
  dirty=true
}
controls.onclick=()=>{
  controls.setAttribute('aria-expanded',String(!shortcuts))
  refreshKeys()
  canvas.focus({preventScroll:true})
}
function fitGame(){
  // Sharp bilinear: replicate whole pixels first, then let the browser
  // interpolate just the remaining fraction. Keep the HUD at device resolution.
  const filtered=enabled('bilinear')
  const scale=filtered?Math.min(4,Math.max(1,Math.round(hud.canvas.width/ctx.canvas.width))):1
  canvas.style.imageRendering=filtered?'auto':'pixelated'
  if(canvas.width!==ctx.canvas.width*scale){
    canvas.width=ctx.canvas.width*scale
    canvas.height=ctx.canvas.height*scale
  }
  output.imageSmoothingEnabled=false
  dirty=true
}
function fitHud(){
  const {width,height}=canvas.getBoundingClientRect()
  if(!width||!height)return
  hud.canvas.width=Math.round(width*devicePixelRatio)
  hud.canvas.height=Math.round(height*devicePixelRatio)
  fitGame()
  for(const {canvas} of borders){
    // At least six physical columns per condensed 5-pixel glyph.
    canvas.width=Math.max(960,hud.canvas.width)
    canvas.height=Math.round(canvas.width*36/640)
  }
}
new ResizeObserver(fitHud).observe(canvas)
window.addEventListener('resize',fitHud)
let state,ws,target,previous='',padTarget=false,dirty=false,manualTarget=false
let targetRoll
const send=(type,data={})=>{if(ws?.readyState===1)ws.send(JSON.stringify({type,...data}))}
function node(tag,text,parent){
  const n=document.createElement(tag)
  n.textContent=text
  parent.append(n)
  return n
}
const formatPoints=new Intl.NumberFormat('de-DE').format
const goals=achievements.map(()=>node('p','',el('goals')))
let lastBonusInfo
function bonusInfo(){
  if(!state)return
  const {phase,settings:s,time}=state
  const preview=phase==='lobby'
  const endless=preview&&s.mode==='endless'
  const unit=achievementPoints(preview?(endless?0:s.minutes*60):time)
  const prefix=preview?(endless?'Endless · Startwert':'Bei '+s.minutes+' min'):phase==='running'?'Aktuell':'Rundenende'
  const solo=state.rows.length===1
  const text=prefix+' · '+formatPoints(unit)+(solo?' Punkte für den ersten Titel':' Punkte pro Titel · bis zu '+formatPoints(unit*3)+' Punkte')
  if(text===lastBonusInfo)return
  lastBonusInfo=text
  el('bonusDetails').textContent=text
  if(preview)el('bonusPreview').textContent=endless?'Achievements · ab 500 Punkten pro Titel · 250 Punkte pro Minute':'Achievements · '+text
  goals.forEach((line,i)=>{
    const a=achievements[i]
    line.textContent=a.name+' · '+a.goal+' (+'+formatPoints(unit)+')'
  })
}
function tip(control,text){
  control.dataset.tip=text
  control.setAttribute('aria-description',text)
}
const shipTips=[
  'Die Viper startet mit Doppelplasma und feuert auf Stufe 5 aus vier pulsierenden Kanonen. Ihr Spezialangriff feuert neun Raketen in einem breiten Fächer.',
  'Die Phantom baut ihre zwei durchschlagenden Laser zu drei Hochenergiestrahlen aus. Beim Impulssprung schnellt sie nach vorn und feuert drei Laserstrahlen.',
  'Die gepanzerte Titan erweitert ihr Streufeuer von drei auf neun Geschosse. Ihre Breitseite trifft mit neun schweren Geschossen auch seitlich versetzte Ziele.'
]
const lootTip='Bei Rückstand geben Kapseln und Reparaturen zusätzlich eine Nova und 250 Punkte. Kapseln reparieren dann auch dein Schiff. Grüne Bonusgegner bringen beim Abschuss eine Waffenstufe.'
const rankTip='Bots und automatische Zielwahl greifen häufiger die vorderen Plätze an. Du kannst dein Ziel weiterhin selbst wählen.'
function setupTips(s,solo){
  const [sector,boss]=levels[s.stage]
  return {
    mode:'Legt das Ziel der Runde fest. '+modes[s.mode][1]+(s.mode==='team'?' Beide Teams brauchen mindestens einen Piloten.':
      solo&&s.mode==='sabotage'?' Solo gibt es keine Sabotageziele.':''),
    stage:'Alle starten in „'+sector+'“. Der Endboss heißt '+boss+'. Nach Sektor 10 folgt wieder Sektor 1.',
    minutes:s.mode==='endless'?'In Endless läuft die Runde, bis der Host sie beendet.':
      'Die Uhr startet nach dem Countdown und läuft auch während des Wiedereinstiegs weiter. Der Host kann die Runde früher beenden.',
    respawn:'So lange pausiert deine Strecke nach einem Abschuss. Du verlierst rund 35 % deiner Ausbaustufen, auf Bullet Hell 50 %. Nach dem Wiedereinstieg hast du acht Sekunden für die Bergung.',
    difficulty:'Höhere Stufen erhöhen Feuerrate und Schusstempo der Gegner im Level. Die Stärke der Bots wählst du separat.',
    catchup:solo?'Erst mit mehreren Piloten wirksam. Du kannst bessere Beute bei Rückstand, bevorzugte Sabotage gegen die Spitze oder beides wählen.':
      ['Keine zusätzliche Beute bei Rückstand und keine bevorzugte Zielwahl nach Rang.',lootTip,rankTip,
        'Bei Rückstand bekommst du bessere Beute und grüne Bonusgegner für Waffen-Upgrades. '+rankTip][s.catchup]
  }
}
function select(parent,title,choices,value,fn,disabled,description){
  const sel=node('select','',parent)
  sel.setAttribute('aria-label',title)
  tip(sel,description)
  for(const [key,name] of choices)sel.add(new Option(name,key,false,key==value))
  sel.disabled=disabled
  sel.onchange=()=>fn(sel.value)
}
const list=a=>a.map((name,i)=>[i,name])
const numbered=(n,unit)=>Array.from({length:n},(_,i)=>[i+1,(i+1)+' '+unit])
const menu=roomMenu({
  side:el('pilots').parentNode,game:[el('settings'),el('objective'),el('bonusPreview')],
  rules:[el('flightRules')],players:[el('bot'),el('count').parentNode,el('pilots')],
  footer:[el('hint')],defaults:ruleDefaults,
  help:['Wähle einen Jäger. Jeder hat eine eigene Spezialwaffe. Sammle Extras, weiche dem Beschuss aus und besiege die Bosse.',
    'Das Flughandbuch unter Hilfe erklärt Waffen und Wertung. Im Teammodus müssen beide Teams besetzt sein.'],
  apply(values,now){
    for(const key of Object.keys(ruleDefaults))if(values[key]!==now[key])send('config',{key,value:values[key]})
  }
})
function hangar(){
  const {rows,host,id,settings:s}=state
  terrain(s.stage)
  prepareBoss(s.stage)
  const p=rows.find(a=>a.id===id),team=s.mode==='team'
  el('fighterName').textContent=p?ships[p.ship].name+' · '+ships[p.ship].skill:''
  el('fighterInfo').textContent=p?shipTips[p.ship]:''
  el('ships').replaceChildren()
  ships.forEach((a,i)=>{
    const btn=node('button','',el('ships')),c=node('canvas','',btn)
    tip(btn,shipTips[i]+' Die Spezialwaffe lädt 4,5 Sekunden nach. Slot 2 verstärkt die Hauptwaffe.')
    c.width=c.height=48
    sprite(c.getContext('2d'),'player',24,26,i,1,0,pilotColor(p))
    node('b',a.name,btn);node('small',a.info,btn);node('small',a.skill,btn)
    node('strong',a.hp+' EP  ·  '+a.speed+' km/h',btn)
    btn.setAttribute('aria-pressed',String(i===p?.ship))
    btn.disabled=!p
    btn.onclick=()=>send('ship',{value:i})
  })
  el('settings').replaceChildren()
  el('flightRules').replaceChildren()
  const solo=rows.length===1,tips=setupTips(s,solo)
  for(const [key,title,values] of [
    ['mode','Modus',Object.entries(modes).map(([k,a])=>[k,a[0]])],
    ['stage','Startsektor',list(levels.map(([name],i)=>(i+1)+' · '+name))],
    ['minutes','Spielzeit',s.mode==='endless'?[[s.minutes,'Unbegrenzt']]:numbered(60,'min')],
    ['respawn','Neustart nach',numbered(15,'s')],
    ['difficulty','Gegner',list(difficulties)],['catchup','Aufholhilfe',list(catchup)]
  ]){
    const l=node('label',title,el(['respawn','catchup'].includes(key)?'flightRules':'settings'))
    l.dataset.tip=tips[key]
    select(l,title,values,s[key],v=>send('config',{key,value:key==='mode'?v:+v}),!host||key==='minutes'&&s.mode==='endless',tips[key])
  }
  el('objective').textContent=modes[s.mode][1]
  el('pilots').replaceChildren()
  el('count').textContent=rows.length+' / 12'
  for(const a of rows){
    const line=node('div','',el('pilots'))
    line.className='person'
    node('i','',line).style.background=pilotColor(a)
    const name=node('b',a.name+(a===p?' · Du':''),line)
    name.style.color=pilotColor(a)
    party.portrait(name,a.id)
    const update=type=>v=>send(type,{id:a.id,value:+v})
    if(team)select(line,'Team '+a.name,list(['Blau','Rot']),a.team,update('team'),!host,'Blau gegen Rot. Alle Punkte eines Teams zählen zusammen.')
    if(a.bot>=0){
      select(line,'Schiff '+a.name,list(ships.map(a=>a.name)),a.ship,update('ship'),!host,shipTips[a.ship])
      select(line,'Stufe '+a.name,list(ai),a.bot,update('ai'),!host,'Je stärker der Bot, desto schneller reagiert er und desto genauer zielt er. Das gilt nur für diesen Piloten.')
      if(host){
        const btn=node('button','×',line)
        btn.setAttribute('aria-label',a.name+' entfernen')
        btn.onclick=()=>send('remove',{id:a.id})
      }
    }else node('small',ships[a.ship].name,line)
  }
  rosterBots(el('bot'),{host,players:rows,isBot:p=>p.bot>=0,
    remove:id=>send('remove',{id}),fill:()=>send('bot',{fill:true})})
  el('start').hidden=!host
  el('start').disabled=!canLaunch(rows,s.mode)
  el('hint').textContent=!p?'Alle Plätze belegt. Du schaust zu.':!host?'Warte auf den Host':
    el('start').disabled?'Besetze beide Teams mit Spielern oder Bots.':solo?'Du kannst allein starten oder weitere Piloten hinzufügen.':'Alle Piloten starten gleichzeitig.'
  menu(host,s,rows.length+'/12',el('start').disabled?el('hint').textContent:'')
  tip(el('start'),el('start').disabled?el('hint').textContent:solo?'Starte einen Soloflug ohne Bots.':'Der Countdown startet für alle Piloten gleichzeitig.')
}
const podium=ceremony('Galaxy Brawl')
const tools=el('guide').parentNode
podium.extra.append(el('race'))
function results(){
  const {rows,host,session,settings:{mode},report}=state
  const unit={team:'Team',survival:'Meter',boss:'Bosse'}[mode]||'Punkte'
  podium.actions.prepend(el('guide'))
  podium.update({count:rows.length,host,session,timing:report,awards:report.awards.map(a=>({...a,id:a.slot})),
    canAdvance:host||rows.some(p=>p.id===state.id),send,meta:modes[mode][0],identity:'Pilot',
    again:host&&(()=>send('lobby')),columns:[mode==='team'?'Pilot':'Basis','Bonus',unit],
    rank:paid=>scoreAt(rows,mode,report.awards,paid).map(p=>({...p,own:p.id===state.id,partyId:p.id,id:p.slot,
      detail:'Level '+levelNumber(p.stage)+' · '+levels[p.stage][0]+' · '+ships[p.ship].name,
      hint:mode==='team'?(p.team?'Rot':'Blau'):'LV '+levelNumber(p.stage)+' · '+p.kills+' Abschüsse',
      icon:()=>{
        const ship=document.createElement('canvas')
        ship.width=ship.height=48
        sprite(ship.getContext('2d'),'player',24,25,p.ship,1,0,pilotColor(p))
        return ship
      },
      values:[mode==='team'?p.score:p.base,bonus(p.bonus),p.value]})),
    summary:leaders=>rows.length===1?{label:'Soloflug'}:mode==='team'&&leaders.length<rows.length?
      {label:'Siegerteam',name:'Team '+(leaders[0].team?'Rot':'Blau'),info:leaders.map(p=>p.name).join(' · ')}:null,
    stats:(box,ranked)=>{
      const table=statistics(['Platz','Pilot','LV','Basis','Bonus','Punkte','Abschüsse','Tode','Längster Flug'],
        ranked.map(p=>({slot:p.slot,values:[p.rank,p.name,levelNumber(p.stage),p.base,bonus(p.bonus),p.score,p.kills,p.deaths,clock(p.best)]})))
      table.id='table'
      box.append(table)
    },
    onStep:({done,award,from})=>{
      el('race').hidden=!done||rows.length===1
      if(!el('race').hidden)showRace(state)
      sound.reveal(done,!!award,rows.length-from)
    }
  })
}
function candidates(){
  const me=state.rows.find(a=>a.id===state.id)
  return state.rows.filter(a=>a!==me&&!a.dead&&!a.lock&&(state.settings.mode!=='team'||a.team!==me?.team))
}
function nextTarget(){
  manualTarget=true
  const rows=candidates()
  target=rows[(rows.findIndex(a=>a.id===target)+1)%rows.length]?.id
  dirty=true
}
function mobileRanking(){
  if(state.rows.length===1||!matchMedia('(pointer:coarse) and (orientation:portrait)').matches)return
  const list=el('targets'),valid=candidates()
  if(!list.children.length){
    for(const a of [...state.rows].sort((a,b)=>a.slot-b.slot)){
      const b=node('button','',list)
      b.onclick=()=>{manualTarget=true;target=a.id;input();dirty=true}
      node('b','',b);node('span','',b)
    }
  }
  for(const a of state.rows){
    const b=list.children[a.slot]
    b.disabled=!valid.includes(a)
    b.setAttribute('aria-pressed',String(target===a.id))
    b.firstChild.textContent=a.value
    const wait=a.lock>0?a.lock+'s':a.lock?'aktiv':a.dead?'KO':''
    const caption=a.rank+'  '+(wait?'['+wait+'] ':'')+'LV'+levelNumber(a.stage)+' '+a.name
    if(b.lastChild.textContent!==caption){
      b.lastChild.textContent=caption
      party.portrait(b.lastChild,a.id)
    }
    b.style.borderLeft='3px solid '+pilotColor(a)
    b.lastChild.style.color=pilotColor(a)
  }
}
function update(next){
  const changed=next.phase!==state?.phase
  if(next.phase==='running'){
    const now=performance.now()
    botFrame=changed||now-receivedAt>180?null:displayedRows(now)
    frameSpan=botFrame?Math.max(16,Math.min(67,(next.time-state.time)*1000)):33
    receivedAt=now
  }
  if(changed||next.world?.attack<state?.world?.attack)targetRoll=Math.random()
  state=next
  const play=state.phase==='running'
  el('stop').hidden=!play||!state.host
  el('stop').disabled=!play||!(state.time>0)
  if(state.phase==='lobby'||el('help').open)bonusInfo()
  el('status').hidden=true
  if(changed){
    document.body.classList.toggle('flying',play)
    el('hangar').hidden=state.phase!=='lobby'
    el('battle').hidden=!play
    podium.stop()
    tools.insertBefore(el('guide'),el('stop'))
    el('help').close()
    reset()
    if(play){
      // The launch button can also be mapped to a weapon in the flight profile.
      // Wait for release before consuming any inputs held over the transition.
      pollPad(false)
      el('battle').classList.toggle('solo',state.rows.length===1)
      arrowMotion={}
      arrowsMoving=false
      ghostMotion={}
      ghostsFading=false
      rankCells=[]
      fitHud()
      el('targets').replaceChildren()
      manualTarget=false
      target=candidates()[0]?.id
      canvas.focus()
    }
  }
  if(play){
    prepareBoss(state.world.stage)
    terrain((state.world.stage+1)%levels.length)
    const available=candidates()
    if(!available.some(a=>a.id===target)){
      manualTarget=false
      target=available[0]?.id
    }
    if(!manualTarget&&(state.settings.catchup&2))target=sabotageTarget(available,targetRoll)?.id
    dirty=true
  }
  else if(state.phase==='lobby')hangar()
  else{
    results()
  }
  sound.update(state)
}
function connect(){
  if(!parent.PARTY)return location.replace('/?spiel=galaxy')
  const sock=ws=parent.PARTY.gameSocket(window)
  sock.onmessage=e=>update(JSON.parse(e.data))
  sock.onclose=e=>{
    el('status').hidden=false
    el('status').textContent='Verbindung getrennt'
    if(![4001,4002,4004].includes(e.code))setTimeout(connect,900)
  }
}
el('start').onclick=()=>send('start')
el('bot').onclick=()=>send('bot')
el('stop').onclick=()=>{if(confirm('Runde jetzt beenden und Ergebnis werten?'))send('stop')}
el('guide').onclick=()=>{
  bonusInfo()
  const guide=el('hangarGuide')
  guide.hidden=state?.phase!=='lobby'
  if(!guide.hidden){
    const list=guide.querySelector('dl')
    list.replaceChildren()
    for(const control of document.querySelectorAll('#ships button,#settings select,#bot,#bonusPreview')){
      node('dt',control.getAttribute('aria-label')||control.querySelector('b,strong')?.textContent||control.textContent,list)
      node('dd',control.dataset.tip,list)
    }
  }
  el('bindings').textContent=Object.entries({fire:'Feuer',special:'Spezial',nova:'Nova',upgrade:'Upgrade',target:'Ziel',sabotage:'Sabotage'})
    .map(([k,v])=>v+' '+party.keys.label('galaxy',k)).join('  ·  ')
  el('help').showModal()
}
const enabled=id=>el(id).getAttribute('aria-pressed')==='true'
const switches=['audio','crt','bilinear','shake']
const preferences=()=>Object.fromEntries(switches.map(k=>[k,enabled(k)]))
const defaults=preferences()
let preferenceKey
function applySwitch(k,on){
  el(k).setAttribute('aria-pressed',String(on))
  if(k==='bilinear')fitGame()
  if(k==='crt')el('screen').classList.toggle('lines',on)
  if(k==='audio')sound.toggle(on)
}
function restorePreferences(){
  const profile=party?.preferenceProfile
  const key=profile?'lancade.galaxy.v1.'+profile:null
  if(key===preferenceKey)return
  preferenceKey=key
  let saved
  if(key)try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  for(const k of switches){
    const on=typeof saved?.[k]==='boolean'?saved[k]:defaults[k]
    if(enabled(k)!==on)applySwitch(k,on)
  }
}
restorePreferences()
for(const k of switches)el(k).onclick=()=>{
  applySwitch(k,!enabled(k))
  if(k==='audio'&&enabled(k))sound.unlock()
  if(preferenceKey)try{localStorage.setItem(preferenceKey,JSON.stringify(preferences()))}catch{}
}
const sources=new Map()
function input(){
  if(state?.phase!=='running')return
  const keys=[...new Set([...sources.values()].flat())]
  const text=JSON.stringify([keys,target])
  if(previous===text)return
  previous=text
  send('input',{keys,target})
}
function reset(){previous='';sources.clear();input()}
function bind(code,down){
  const action=party.keys.action('galaxy',code)
  if(!action)return false
  if(down&&!sources.has(code)&&action==='target')nextTarget()
  if(down)sources.set(code,[action])
  else sources.delete(code)
  input()
  return true
}
function active(){return !party.watching&&state?.phase==='running'&&!el('help').open}
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
  if(e.target===controls&&['Space','Enter'].includes(e.code))return
  if(active()&&!e.altKey&&!e.metaKey&&bind(e.code,type==='keydown'))e.preventDefault()
})
window.addEventListener('blur',reset)
window.addEventListener('lancade-keys',()=>{restorePreferences();reset();refreshKeys();refreshPad()})
window.addEventListener('pointerdown',sound.unlock)
window.addEventListener('keydown',sound.unlock)
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
  const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*640/b.width,y=(e.clientY-b.top)*360/b.height
  if(x>=W){
    const slot=rankAt(rankCells,x,y)
    const a=state.rows.find(row=>row.slot===slot)
    if(candidates().includes(a)){manualTarget=true;target=a.id;input();dirty=true}
  }
}
canvas.onmousedown=e=>{
  const b=canvas.getBoundingClientRect()
  if(e.clientX-b.left<W/640*b.width)bind('Mouse'+e.button,true)
}
window.addEventListener('mouseup',e=>bind('Mouse'+e.button,false))
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{
    b.setPointerCapture(e.pointerId)
    if(b.dataset.key==='target')nextTarget()
    sources.set(e.pointerId,[b.dataset.key]);input()
  }
  b.onlostpointercapture=e=>{sources.delete(e.pointerId);input()}
}
const stick=el('stick')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
function axes(x,y){
  return [x<-.25&&'left',x>.25&&'right',y<-.25&&'up',y>.25&&'down'].filter(Boolean)
}
stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId))return
  const b=stick.getBoundingClientRect()
  const x=(e.clientX-b.left)/b.width*2-1,y=(e.clientY-b.top)/b.height*2-1
  const scale=27/Math.max(1,Math.hypot(x,y))
  stick.firstChild.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
  sources.set('stick',axes(x,y));input()
}
stick.onlostpointercapture=()=>{stick.firstChild.style.transform='';sources.delete('stick');input()}
const blockedPad=new Set()
function pollPad(accept=true){
  let pad
  try{pad=navigator.getGamepads?.().find(p=>p&&p.connected!==false)}catch{/* Access may be blocked on LAN origins. */}
  if(!pad){
    blockedPad.clear()
    padTarget=false
    if(sources.delete('pad'))input()
    return
  }
  const enabled=accept&&active()&&document.hasFocus()&&!parent.document.querySelector('dialog[open]')
  const keys=[]
  for(const [id,codes] of padLayout){
    const pressed=codes.some(code=>code<32?pad.buttons[code]?.pressed:
      pad.axes[(code-32)>>1]*(code%2?1:-1)>(['left','right','up','down'].includes(id)?.25:.55))
    if(!pressed)blockedPad.delete(id)
    else if(!enabled)blockedPad.add(id)
    else if(!blockedPad.has(id))keys.push(id)
  }
  const targeting=keys.includes('target')
  if(targeting&&!padTarget)nextTarget()
  padTarget=targeting
  if(keys.length){sources.set('pad',keys);input()}
  else if(sources.delete('pad'))input()
}
function frame(now){
  if(state?.phase==='running'){
    pollPad()
    const rows=displayedRows(now),display=rows===state.rows?state:{...state,rows}
    const own=rows.find(p=>p.slot===state.world.slot)
    const visible=botFrame&&rows.some(p=>p.bot>=0&&ghostMotion.pilots?.has(p.slot))
    const sliding=rankCells.some(cell=>cell.moving)
    if(dirty||sliding)rankCells=rankLayout(display,shortcuts,now,rankCells)
    if(dirty||visible||ghostsFading){
      ghostsFading=animateGhosts(ghostMotion,rows,own,now)
      render(ctx,display,target,enabled('shake'),hud,shortcuts,ghostMotion,rankCells)
      output.drawImage(ctx.canvas,0,0,canvas.width,canvas.height)
    }else if(sliding&&state.freeze===undefined)drawRanks(hud,display,target,shortcuts,rankCells)
    if(dirty)mobileRanking()
    if(rows.length>1&&(dirty||arrowsMoving||botFrame||ghostsFading))arrowsMoving=drawBorders(borders,display,arrowMotion,now,ghostMotion)
    if(rows===state.rows)botFrame=null
    dirty=false
  }
  requestAnimationFrame(frame)
}
connect()
requestAnimationFrame(frame)
