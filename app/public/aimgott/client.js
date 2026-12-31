import {registerRoomSettings} from '../room-settings.js'
import {rosterBots,botLevelValue} from '../bot-controls.js'
import { gameReport, statistics } from '../ceremony.js'
import { RangeView, lockMouse } from './range-view.js'
import { practiceField } from './practice.js'
import { Soundtrack } from './audio.js'
import { maps, mapChoices } from './maps.js'
import { MODES, ITEMS, ATTACKS, teamScores, effect, sizeOf, contains } from './perks.js'
import { modeControls, announceUnlock, effectTimers, playerName } from './perk-view.js'
import { weapon, cooldown, targetAt } from './geometry.js'
import { createGamepad, defaultPadSensitivity, padDefaults } from './gamepad.js'

const $ = id=>document.getElementById(id)
const podium=gameReport('Aim Gott')
const party=window.parent.PARTY
if(!party)location.replace('/')
const range=new RangeView($('range'))
const practice=practiceField($('testField'),range)
let readPad
$('padConnect').hidden=!navigator.getGamepads
let music=new Soundtrack(), muted=false
let state,id,socket,stopping=false,connected=false,attempts=0,retry,noticeTimer
let received=0,missUntil=0,lastCount,messageUntil=0,previousList='',direct=false
let paintedTarget=null,paintedExtra=null,paintedAt=0
let attempt=0,pendingShot,privateUntil=0
const shotReplyTimeout=1500 // Allow for the return trip, including during automatic fire.
let cursor,lastAim,aimSentAt=-Infinity
let pan
const handheld=navigator.userAgent.includes('LANcadeHandheld/1')
const active=s=>s?.phase==='countdown'||s?.phase==='running'
const self=()=>state?.players.find(p=>p.id===id&&!p.dnf)
const estimate=()=>state.now+Math.min(125,performance.now()-received)
const setText=(node,str)=>{if(node.textContent!==String(str))node.textContent=str}
const best=ms=>ms==null?'–':ms+' ms'
const gun=()=>weapon(state.stage,self()?.side)
const titles={pistol:'Pistole',ak:'Kalaschnikow',m4:'M4',awp:'AWP'}
const mode=leg=>leg%2?'Statisch':'Bewegt'
const roundLabel=leg=>titles[weapon(Math.ceil(leg/2),self()?.side)]+' · '+mode(leg)
const sides=document.querySelectorAll('[data-side]')
const modes=modeControls(send)
const mapButtons=Object.entries(mapChoices).map(([key,title])=>{
  const button=document.createElement('button')
  button.dataset.map=key
  button.textContent=title
  button.style.setProperty('--scene',key==='random'?'url(./random.svg)':'url(./'+key+'.jpg)')
  if(key==='random')button.title=$('randomInfo').textContent
  button.disabled=true
  button.onclick=()=>send({type:'map',map:key})
  $('mapChoices').append(button)
  return button
})
const localName=(party?.name||'').toLowerCase()
const key=(name,profile=localName)=>'lancade.aimgott.'+name+'.'+profile
function save(name,value,profile){try{localStorage.setItem(key(name,profile),value)}catch{}}
function read(name,profile){try{return localStorage.getItem(key(name,profile))}catch{return null}}
function notice(value,delay){
  clearTimeout(noticeTimer)
  setText($('notice'),value)
  if(delay)noticeTimer=setTimeout(()=>notice(''),delay)
}

muted=read('mute')==='1'
const unlock=()=>music.unlock()
function volume(){
  music.mute(muted)
  $('audio').setAttribute('aria-pressed',String(!muted))
}
volume()
$('audio').onclick=()=>{
  muted=!muted
  volume()
  if(!muted)music.effect('appear')
  save('mute',muted?'1':'0')
}
window.addEventListener('pointerdown',unlock,{capture:true})
window.addEventListener('keydown',unlock,{capture:true})
function syncMusic(){
  const play=connected&&!document.hidden&&(state?.phase==='lobby'?window.lancadeRoomMusic!==false:active(state))
  if(play&&!muted&&!music.ctx)unlock()
  music.play(play)
}
window.addEventListener('lancaderoommusic',syncMusic)
document.addEventListener('visibilitychange',syncMusic)
function updatePadKeys(){
  const keys=party?.keys
  const layouts={}
  for(const [id,defaults] of Object.entries(padDefaults)){
    layouts[id]={...defaults,...keys?.padLayout?.(id)}
  }
  // Reset the trigger and repeats when bindings change under held buttons.
  readPad=createGamepad(layouts)
  const fallback=['A','B','X','Y','LB','RB','LT','RT','Zurück','Start','L3','R3','↑','↓','←','→']
  const label=(id,action)=>keys?.padLabel?.(id,action)||
    layouts[id][action].map(code=>fallback[code]||'Taste '+(code+1)).join(' / ')
  const menu=k=>label('aimgottMenu',k),play=k=>label('aimgott',k)
  const directions=(id,actions)=>{
    if(actions.every(k=>layouts[id][k].join()===padDefaults[id][k].join()))return 'Linker oder rechter Stick'
    return actions.map((k,i)=>['←','→','↑','↓'][i]+' '+label(id,k)).join(' · ')
  }
  const aim=directions('aimgott',['left','right','up','down'])
  const test=directions('aimgottMenu',['aimLeft','aimRight','aimUp','aimDown'])
  $('padPlayHelp').textContent='Zielen · '+aim+' · Schuss '+play('shoot')+' · AWP-Zoom '+play('zoom')
  $('padTestHelp').hidden=aim===test
  $('padTestHelp').textContent='Testfeld · '+test
  $('padSide').textContent=menu('left')+' / '+menu('right')+' Seite'
  $('padHost').textContent=' · '+menu('up')+' / '+menu('down')+' Bot-Stärke · '+menu('addBot')+' Bot hinzufügen · '+
    menu('removeBot')+' letzten Bot entfernen · '+menu('teams')+' Teammodus · '+menu('start')+' Runde starten'
  $('padMenuAdjust').textContent='− '+menu('slower')+' · '+menu('faster')+' +'
  $('mapHint').dataset.button=menu('map')
  $('modeHint').dataset.button=menu('mode')
  modes.rules.setPad(menu)
  if(state?.phase==='lobby')mapHint()
  $('padShoot').textContent=play('shoot')
  $('padZoom').textContent=' · '+play('zoom')+' Zoom'
  $('padAdjust').textContent=play('slower')+' / '+play('faster')
  practice.setPadHint(menu('shoot'))
  for(const action of Object.keys(padDefaults.aimgottReport)){
    $(action).dataset.pad=label('aimgottReport',action)
  }
  $('skipReport').dataset.pad=$('nextAward').dataset.pad
  $('statistics').querySelector('button').dataset.pad=$('reportBack').dataset.pad
}
function updateKeys(){
  const label=k=>party?.keys.label('aimgott',k)||'–'
  $('moveKeys').textContent=['up','left','down','right'].map(k=>label(k).split(' / ')[0]).join(' · ')
  $('shootKey').textContent=label('shoot')
  $('zoomKey').textContent=label('zoom')
  $('trigger').textContent=' / '+label('shoot')+' · Esc für Maus'
  range.down.clear();range.shooting=false;pan=null
  updatePadKeys()
}
updateKeys()
window.addEventListener('lancade-keys',updateKeys)
function send(data){
  if(connected&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
}
registerRoomSettings('aimgott',{
  defaults:()=>({mapChoices:'yard',modeChoices:'classic',teams:false}),
  read:()=>state&&({mapChoices:state.map,
    modeChoices:state.mode,teams:state.teams,...(state.custom&&{custom:state.custom})}),
  apply(values){
    const map=Number.isInteger(values.mapChoices)?mapButtons[values.mapChoices]?.dataset.map:values.mapChoices
    const mode=Number.isInteger(values.modeChoices)?Object.keys(MODES)[values.modeChoices]:values.modeChoices
    if(Object.hasOwn(mapChoices,map))send({type:'map',map})
    if(mode==='custom'&&values.custom)send({type:'custom',...values.custom,activate:true})
    else if(Object.hasOwn(MODES,mode)&&mode!=='custom')send({type:'mode',mode})
    if(typeof values.teams==='boolean')send({type:'teams',teams:values.teams})
  }
})
function shareAim(t){
  if(t-aimSentAt<60||socket.bufferedAmount>16384||!document.hasFocus())return
  const point=range.firstPerson?range.centerAim:cursor&&range.point(t,cursor)
  if(!point)return
  const x=Math.round(point.x*10000)/10000,y=Math.round(point.y*10000)/10000
  if(lastAim?.x===x&&lastAim.y===y&&t-aimSentAt<350)return
  send({type:'aim',roundId:state.roundId,leg:state.leg,x,y})
  lastAim={x,y}
  aimSentAt=t
}
$('teams').onchange=()=>send({type:'teams',teams:$('teams').checked})
for(const button of sides)button.onclick=()=>{
  const side=button.dataset.side
  save('side',side)
  send({type:'side',side})
}
function mapHint(){
  const hint=$('mapHint')
  hint.textContent=id!==state.hostId||$('padSetup').hidden?'':hint.dataset.button+' · Karte wechseln'
  $('modeHint').textContent=id!==state.hostId||$('padSetup').hidden?'':$('modeHint').dataset.button+' · Modus wechseln'
}
$('addBot').onclick=()=>send({type:'bot',level:Number($('botLevel').value)})
function bindSpeed(key,slider,number,initial){
  const pad=key==='padSensitivity'
  const profile=party?.preferenceProfile??localName
  function set(value,editing=false,notify=true){
    if(!Number.isFinite(value))value=range[key]??initial
    range[key]=Math.round(10*Math.max(.1,Math.min(10,value)))/10
    const changed=slider.valueAsNumber!==range[key]
    slider.value=range[key]
    if(!editing)number.value=range[key].toFixed(1)
    if(pad)setText($('padLive'),range[key].toFixed(1).replace('.',','))
    save(key,range[key],profile)
    // Number fields and pad shortcuts also change the slider tracked by the profile.
    if(notify&&changed)slider.dispatchEvent(new Event('change',{bubbles:true}))
    practice.reset(pad)
  }
  // Import the old display-name setting once, then follow the LANcade profile.
  set(Number(read(key,profile)??read(key))||initial,false,false)
  slider.oninput=()=>set(slider.valueAsNumber)
  number.oninput=()=>{if(number.validity.valid)set(number.valueAsNumber,true)}
  number.onchange=number.onblur=()=>set(number.valueAsNumber)
  return set
}
const padSpeed=bindSpeed('padSensitivity',$('padSpeed'),$('padValue'),defaultPadSensitivity)
bindSpeed('sensitivity',$('speed'),$('value'),range.sensitivity)

// Losing pointer lock (Esc, tab switch, reconnect) must never open settings.
// Only the explicit button can bring the saved slider into the bottom bar.
function tune(open){
  const slider=$('settings')
  if(open===$('mouseTools').contains(slider))return
  if(open)$('tune').before(slider)
  else $('padSettings').before(slider)
  $('tune').setAttribute('aria-expanded',String(open))
  $('tune').textContent=open?'Fertig':'Maus'
}
$('tune').onclick=()=>tune($('tune').getAttribute('aria-expanded')!=='true')
function settings(){
  const playing=active(state)
  const touch=playing&&self()&&!range.firstPerson&&handheld
  const mouse=playing&&self()&&!range.firstPerson&&!direct&&!handheld
  $('touchHint').hidden=!touch
  if(touch){
    const english=document.documentElement.lang==='en'
    $('touchHint').textContent=state.stage===3
      ?(english?'Swipe in zoom · Tap to shoot':'Im Zoom wischen · Tippen zum Schießen')
      :(english?'Tap to shoot':'Tippen zum Schießen')
  }
  tune(false)
  $('mouseTools').hidden=!mouse
  $('audio').hidden=range.locked
  $('zoom').hidden=!playing||state.stage!==3||!self()||range.locked||range.gamepad
  $('hints').hidden=!self()||range.gamepad
  $('padHints').hidden=!playing||!self()||!range.gamepad
  $('padZoom').hidden=state?.stage!==3
}
function padAim(enabled){
  if(range.gamepad===enabled)return
  pan=null
  range.gamepad=enabled
  if(enabled){
    range.keyboard=false
    range.shooting=false
  }else if(!range.firstPerson&&!range.zoom)range.yaw=range.pitch=0
  settings()
}
let capturing=false
async function capture(){
  if(range.locked||direct||capturing||handheld)return
  tune(false)
  capturing=true
  try{
    await lockMouse(range.canvas)
  }catch(error){
    if(error.name==='NotAllowedError'||error.name==='SecurityError'&&!document.hasFocus()){
      notice('Klick noch einmal ins Bild, um die Maus zu fangen.',1200)
      return
    }
    direct=true
    settings()
    notice('Mausblick nicht verfügbar. Klick direkt auf die Scheibe.',2500)
  }finally{capturing=false}
}
function release(){
  pan=null
  range.down.clear();range.shooting=false
  if(range.locked)document.exitPointerLock()
}
document.addEventListener('pointerlockchange',()=>{
  pan=null
  cursor=null
  range.keyboard=false
  range.down.clear();range.shooting=false
  if(!range.locked)range.yaw=range.pitch=0
  settings()
})
document.addEventListener('mousemove',e=>{
  if(!active(state))return
  if(range.locked&&(e.movementX||e.movementY))padAim(false)
  range.mouse(e)
})
window.addEventListener('blur',()=>{
  pan=null
  cursor=null
  readPad(null,null)
  range.down.clear();range.shooting=false
  tune(false)
})
$('start').onclick=e=>{
  // A timed start has no user gesture. Wait for the first click to lock.
  if(navigator.userActivation?.isActive!==false)capture()
  send({type:'start'})
  $('start').blur()
}
$('resume').onclick=capture
function zoom(){
  if(!active(state)||!self()||state.stage!==3||state.nextStageAt)return
  pan=null
  range.cycle()
}
$('zoom').onclick=zoom
function shotWait(p,now,t){
  // The prediction and the server deadline live on different clocks.
  return Math.max(0,range.nextShot-t,Math.max(missUntil,p.cooldownUntil)-now)
}
function weaponStatus(p,wait){
  const gauge=$('chamber')
  const activeShot=p&&state.phase==='running'&&!state.nextStageAt
  if(gauge.hidden!==!activeShot)gauge.hidden=!activeShot
  const loading=activeShot&&wait>0
  $('weapon').classList.toggle('loading',!!loading)
  setText($('status'),!p?'Zuschauer':titles[gun()]+(loading&&state.stage===3?' · Laden':''))
  const seconds=loading&&state.stage===3?Math.ceil(wait/100)/10:0
  setText($('reloadTime'),seconds?seconds.toFixed(1).replace('.',document.documentElement.lang==='en'?'.':',')+' s':'')
  if(!activeShot)return
  const percent=loading?Math.max(0,Math.floor(100*(1-wait/cooldown(state.stage,p.side)))):100
  if(gauge.getAttribute('aria-valuenow')!==String(percent)){
    gauge.setAttribute('aria-valuenow',percent)
    gauge.style.setProperty('--ready',percent+'%')
  }
}
function shoot(event,tap){
  if(!connected||state?.phase!=='running'||state.nextStageAt)return
  const p=self(),now=estimate(),t=performance.now()
  if(!p||shotWait(p,now,t)>0)return
  let point=range.point(t,event)
  if(!point)return
  const extra=contains(paintedExtra,point,sizeOf(paintedExtra,p,now))
  const target=extra?paintedExtra:paintedTarget
  if(tap&&target?.id!==tap.targetId)return
  if(!extra&&!range.firstPerson&&effect(p,'magnet',now)&&contains(target,point,1.55)){
    point={x:point.x+(target.x-point.x)*.36,y:point.y+(target.y-point.y)*.36}
  }
  range.nextShot=t+cooldown(state.stage,p.side)
  range.fire(t,gun())
  music.effect('shoot',gun())
  clearPrivateShot()
  pendingShot={attempt:++attempt,targetId:target?.id??null,at:t}
  weaponStatus(p,range.nextShot-t)
  // Match a moving plate to the actual frame the player saw. Never transfer
  // a click to a different target received between two animation frames.
  send({type:'shoot',roundId:state.roundId,leg:state.leg,targetId:pendingShot.targetId,attempt,
    aimAt:target?.motion?paintedAt:undefined,...point})
}
function movePan(e){
  if(!pan||pan.id!==e.pointerId)return
  const dx=e.clientX-pan.x,dy=e.clientY-pan.y
  if(!pan.dragged&&Math.hypot(dx,dy)<6)return
  pan.dragged=true
  range.pan(dx,dy)
  pan.x=e.clientX;pan.y=e.clientY
}
$('range').addEventListener('pointermove',e=>{
  if(pan){movePan(e);return}
  if(e.isPrimary&&!range.firstPerson)cursor={clientX:e.clientX,clientY:e.clientY}
})
$('range').addEventListener('pointerleave',()=>{cursor=null})
$('range').addEventListener('pointerdown',e=>{
  if(!e.isPrimary||!active(state)||!self())return
  e.preventDefault()
  padAim(false)
  if(e.pointerType==='mouse'&&!range.locked&&!direct&&!handheld){capture();return}
  if(e.button===2){zoom();return}
  if(e.button!==0)return
  if(!range.locked&&range.keyboard){
    range.keyboard=false
    range.down.clear()
    settings()
  }
  range.shooting=range.locked&&state.stage===2
  if(range.zoom&&!range.locked){
    // Only release can distinguish tapping from dragging the scope.
    cursor=null
    const point=range.point(performance.now(),e)
    const extra=point&&contains(paintedExtra,point,sizeOf(paintedExtra))
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,targetId:(extra?paintedExtra:paintedTarget)?.id}
    if(e.isTrusted)range.canvas.setPointerCapture(e.pointerId)
    return
  }
  shoot(e)
})
window.addEventListener('pointerup',e=>{
  range.shooting=false
  if(!pan||pan.id!==e.pointerId)return
  movePan(e)
  const tap=pan
  pan=null
  if(!tap.dragged)shoot(e,tap)
})
window.addEventListener('pointercancel',()=>{pan=null;range.shooting=false})
$('range').addEventListener('lostpointercapture',()=>{pan=null})
window.addEventListener('resize',()=>{pan=null})
$('range').addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
  if(!active(state)||!self()||e.defaultPrevented||e.metaKey||e.altKey||(e.ctrlKey&&!e.code.startsWith('Control'))||e.target.tagName==='INPUT')return
  if(e.code==='Escape'){
    pan=null
    padAim(false)
    range.keyboard=false;range.shooting=false;range.down.clear();settings()
    return
  }
  const action=party.keys.action('aimgott',e.code)
  if(!action)return
  e.preventDefault()
  if(e.repeat)return
  pan=null
  padAim(false)
  if(action==='zoom'){zoom();return}
  range.keyboard=true
  settings()
  if(action==='shoot'){
    range.shooting=state.stage===2
    shoot()
  } else range.down.add(action)
})
window.addEventListener('keyup',e=>{
  const action=party.keys.action('aimgott',e.code)
  range.down.delete(action)
  if(action==='shoot')range.shooting=false
})
function feedback(message,kind='',ms=1600,source){
  if(source)$('feedback').replaceChildren(playerName(source),' · '+message)
  else setText($('feedback'),message)
  $('feedback').className=kind
  messageUntil=performance.now()+ms
}
function clearPrivateShot(){
  privateUntil=0
  pendingShot=null
  $('lateShot').replaceChildren()
}
function privateShot(msg){
  const t=performance.now(),p=self()
  if(!pendingShot||state.phase!=='running'||!p||t-pendingShot.at>shotReplyTimeout||
     (msg.attempt!==undefined&&msg.attempt!==pendingShot.attempt))return
  const box=$('lateShot')
  const miss=msg.type==='miss'
  if(miss){
    box.textContent='Daneben!'
  }else{
    if(msg.roundId!==state.roundId||msg.leg!==state.leg||!pendingShot.targetId||
       msg.targetId!==pendingShot.targetId)return
    const winner=state.players.find(q=>q.id===msg.winnerId)
    if(msg.winnerId!==null&&!winner)return
    if(winner)box.replaceChildren('Schon getroffen',' · ',playerName(winner))
    else box.textContent='Ziel abgelaufen'
    // Release only this prediction. A confirmed cooldown still takes precedence.
    range.nextShot=0
    weaponStatus(p,shotWait(p,estimate(),t))
  }
  pendingShot=null
  box.classList.toggle('miss',miss)
  box.style.opacity=1
  privateUntil=t+(miss?450:1000)
}
function shotStatistics(rows,byId,unit){
  const players=[...rows.map(r=>byId.get(r.id)),...state.players.filter(p=>p.dnf)]
  const labels=['Name','Trefferquote','Pistole','Gewehr','AWP','Beste Serie','Bestzeit','Ø Reaktion','Fehlschüsse','Totenkopf','Sabotagen','Rundensiege',unit]
  const samples=players.map(p=>p.marks?[{hits:p.marks.hits,shots:p.shots},...p.marks.weapons]:[])
  const percent=({hits,shots})=>shots?(100*hits/shots).toLocaleString(document.documentElement.lang,{maximumFractionDigits:1})+' %':'–'
  const table=statistics(labels,players.map((p,i)=>{
    const m=p.marks
    const average=m?.timedHits?Math.round(m.totalMs/m.timedHits):null
    return {values:[p.name,...(m?samples[i].map(percent):['–','–','–','–']),m?.longest,best(p.bestMs),best(average),
      p.misses,m?.skulls,m?.sabotages,rows[i]?.values[0]??'–',p.score]}
  }))
  table.className='aimStats'
  const detail=(cell,text)=>{
    const sub=document.createElement('small')
    sub.textContent=text
    cell.append(sub)
  }
  players.forEach((p,i)=>{
    const row=table.tBodies[0].rows[i],cells=row.cells
    if(p.id===id)row.classList.add('own')
    cells[0].setAttribute('translate','no')
    const name=document.createElement('bdi')
    name.textContent=p.name
    cells[0].replaceChildren(name)
    detail(cells[0],(p.dnf?'DNF':'#'+rows[i].rank)+' · '+p.side.toUpperCase())
    samples[i].forEach(({hits,shots},j)=>{
      const gun=j===2?(p.side==='ct'?'M4':'AK')+' · ':''
      detail(cells[j+1],gun+hits+'/'+shots)
    })
    // Keep headers next to their values when the table wraps on a phone.
    for(let j=1;j<cells.length;j++){
      const label=document.createElement('span')
      label.textContent=labels[j]
      label.setAttribute('aria-hidden','true')
      cells[j].prepend(label)
    }
  })
  return table
}
function results(){
  const host=id===state.hostId
  const unit=state.mode==='classic'?'Treffer':'Punkte'
  const byId=new Map(state.players.map(p=>[p.id,p]))
  const teams=state.teams&&teamScores(state.players)
  const rows=state.places.flatMap((group,index)=>group.map(key=>{
    const p=byId.get(key)
    const wins=state.winners.filter(winner=>winner===(teams?p.side:key)).length
    return {id:key,name:p.name,hint:teams?p.side.toUpperCase():undefined,rank:index+1,own:key===id,detail:p.side.toUpperCase()+' · '+wins+' von 6 Runden gewonnen',
      amount:teams?teams.find(team=>team.id===p.side).score:p.score,
      values:[wins,best(p.bestMs),p.score]}
  }))
  podium.present({report:state.report,rows,host,session:state.session,canAdvance:host||!!self(),send,
    columns:['Siege','Bestzeit',unit],meta:MODES[state.mode].name+(teams?' · CT gegen T':'')+' · 6 Runden',
    finalUnit:teams?'Teampunkte':unit,
    summary:teams?(leaders=>{
      const sides=new Set(leaders.map(row=>byId.get(row.id).side))
      return {label:sides.size===1?'Teamsieg':'Unentschieden',name:sides.size===1?'Team '+byId.get(leaders[0].id).side.toUpperCase():'CT und T',
        info:teams.map(team=>team.name+' · '+team.score).join('   /   ')}
    }):undefined,again:host&&$('start').onclick,
    back:host&&(()=>send({type:'lobby'})),backLabel:'Zum Schießstand',
    description:teams?'Die Teamwertung zählt alle Punkte aus sechs Runden. Die Tabelle zeigt den Beitrag jedes Spielers.':'Alle '+unit+' aus sechs Runden zählen. Bei Gleichstand wird der Platz geteilt. Ehrentitel geben keine Zusatzpunkte.',
    stats:box=>{
      box.append(shotStatistics(rows,byId,unit))
      if(state.lateCounts){
        const note=document.createElement('p')
        note.append('Deine ungewerteten Versuche',' · ','Schon getroffen',' '+state.lateCounts.claimed+' · ',
          'Ziel abgelaufen',' '+state.lateCounts.expired)
        box.append(note)
      }
    }})
}
function panel(){
  const players=state.players, viewer=!self(), host=id===state.hostId
  modes.show(state.mode,host,state.custom)
  $('teams').checked=state.teams
  $('teams').disabled=!host
  const missingSide=state.teams&&new Set(players.filter(p=>p.online).map(p=>p.side)).size<2
  $('teamWarning').hidden=!missingSide
  for(const button of mapButtons){
    button.disabled=!host
    button.setAttribute('aria-pressed',String(button.dataset.map===state.map))
  }
  $('randomInfo').hidden=state.map!=='random'
  mapHint()
  $('padHost').hidden=!host
  $('botControls').hidden=!host
  $('botLevel').disabled=players.length>=12
  rosterBots($('addBot'),{host,players,isBot:p=>p.botLevel!=null,
    clear:()=>send({type:'clearBots'}),remove:id=>send({type:'remove',id}),fill:()=>send({type:'bot',fill:true,level:Number($('botLevel').value)})})
  for(const button of sides)button.setAttribute('aria-pressed',String((self()?.side??read('side')??'ct')===button.dataset.side))
  $('players').replaceChildren()
  $('seats').textContent=players.length+' / 12'
  for(const p of players){
    const mine=p.id===id
    const li=document.createElement('li')
    li.className='line'+(mine?' mine':'')+(!p.online||p.dnf?' offline':'')
    const add=(tag,str,name='')=>{
      const el=document.createElement(tag);el.className=name;el.textContent=str
      li.append(el);return el
    }
    add('small',p.side.toUpperCase()).style.color=p.side==='ct'?'#9ddaff':'#ffc257'
    party.portrait(add('span',p.name,'name'),p.id)
    if(p.botLevel!=null){
      li.classList.add('bot')
      if(host){
        const level=$('botLevel').cloneNode(true)
        level.removeAttribute('id')
        level.disabled=false
        level.setAttribute('aria-label','Schwierigkeit für '+p.name)
        level.value=p.botLevel
        level.onchange=()=>send({type:'bot',id:p.id,level:Number(level.value)})
        li.append(level)
        const remove=add('button','×','removeBot')
        remove.setAttribute('aria-label',p.name+' entfernen')
        remove.onclick=()=>send({type:'remove',id:p.id})
      }else li.append(botLevelValue($('botLevel').options[p.botLevel].text))
    }
    if(mine)add('em','DU')
    if(!p.online)add('small','Offline')
    $('players').append(li)
  }
  $('audience').hidden=!state.spectators
  $('audience').textContent=(viewer?'Du schaust zu. ':'')+state.spectators+' Zuschauer'
  $('start').hidden=id!==state.hostId
  $('start').disabled=!connected||missingSide
  $('wait').hidden=!$('start').hidden
  $('wait').textContent=viewer?'Du schaust zu.':'Warte auf den Host'
}

function standings(valid){
  const sorted=valid.slice().sort((a,b)=>b.kills-a.kills||b.score-a.score)
  const shown=sorted.slice(0,4)
  if(!state.teams&&self()&&!shown.includes(self()))shown[3]=self()
  const key=state.teams+':'+self()?.side+':'+state.goal+':'+shown.map(p=>[p.id,p.name,p.kills,p.score,p.side,p.ink].join('/')).join(',')
  if(previousList===key)return
  previousList=key
  $('standings').replaceChildren()
  for(const p of shown){
    const row=document.createElement('div')
    row.className=p.side+(p.id===(state.teams?self()?.side:id)?' me':'')
    row.style.borderLeftColor=p.ink??(p.id==='ct'?'#9ddaff':'#ffc257')
    const name=document.createElement('span')
    name.textContent=state.teams?p.name+' · '+p.score+' gesamt':p.name+' · '+p.side.toUpperCase()
    if(!state.teams)party.portrait(name,p.id)
    const points=document.createElement('b')
    points.textContent=p.kills+'/'+state.goal
    row.append(name,points)
    $('standings').append(row)
  }
}
function snapshot(next,firstState){
  const prev=state
  state=next
  // Counts include misses and bot fire. The local trigger already played its shot.
  if(!firstState&&!document.hidden&&state.phase==='running'&&prev?.roundId===state.roundId&&prev.leg===state.leg){
    for(const p of state.players){
      if(p.id===id)continue
      const old=prev.players.find(q=>q.id===p.id)
      if(old&&p.shots>old.shots){
        // Two automatic shots can fall inside one 100 ms network update.
        music.effect('remoteShot',weapon(state.stage,p.side))
        if(p.shots-old.shots===2)music.effect('remoteShot',weapon(state.stage,p.side),cooldown(state.stage,p.side)/1000)
      }
    }
  }
  for(const p of state.players)p.ink=party.playerInk?.(p.color)??p.color
  if(state.map!==prev?.map)$('viewport').dataset.scene=state.map
  received=performance.now()
  if(active(state)&&(state.roundId!==prev?.roundId||state.leg!==prev?.leg)){
    pan=null
    practice.stop()
    paintedTarget=paintedExtra=null
    lastAim=null;aimSentAt=-Infinity
    missUntil=0;lastCount=null
    const keepKeyboard=range.keyboard&&prev?.roundId===state.roundId
    const keepPad=range.gamepad
    range.reset()
    range.keyboard=keepKeyboard
    range.gamepad=keepPad
    setText($('zoom'),'Zoom')
    if(state.phase==='countdown')feedback(maps[state.map],'hit',state.startAt-state.now)
    else feedback(state.leg===1?'':roundLabel(state.leg),'hit',650)
  }
  if(state.phase!==prev?.phase||state.leg!==prev?.leg||state.roundId!==prev?.roundId){
    clearPrivateShot()
    if(state.phase!=='lobby')modes.rules.close()
    document.body.classList.toggle('playing',active(state))
    // Keep readiness in the parent during the ceremony, above the modal result.
    $('poster').hidden=$('panel').hidden=state.phase!=='lobby'
    $('gameplay').hidden=!active(state)
    if(!active(state)){release();range.gamepad=false}
    settings()
    if(state.phase==='running'&&prev?.phase==='countdown'){
      music.effect('go');feedback('Los!', 'hit',500)
    }
    if(state.phase==='finished')music.effect('finish')
    window.scrollTo(0,0)
  }
  if(state.phase==='finished')return results()
  if(prev?.phase==='finished')podium.stop()
  if(!active(state)){panel();return}
  if(state.target&&state.target.id!==prev?.target?.id){
    feedback('')
    music.effect('appear')
  }else if(prev?.target&&state.number!==prev.number)feedback('Zeit vorbei', 'miss',640)
  const hit=state.lastHit
  if(hit&&prev?.lastHit?.id!==hit.id&&state.now-hit.at<800){
    range.impacts.push(hit)
    const mine=id===hit.playerId
    const shooter=state.players.find(p=>p.id===hit.playerId)
    const name=shooter?.name
    if(mine)range.lastHit=performance.now()
    music.effect(mine?'hit':'rival')
    if(hit.item){
      const points=hit.points?' '+(hit.points>0?'+':'')+hit.points:''
      const result=ITEMS[hit.kind].name+points+(hit.self?' · Pech!':'')
      if(ATTACKS.includes(hit.kind))feedback(result,hit.self?'miss':'',1250,shooter)
      else feedback((mine?'Du':name)+' · '+result,hit.points<0?'miss':'hit',1250)
    }else feedback((mine?'Treffer!':name+' trifft!')+'  +1  ·  '+best(hit.ms),mine?'hit':'',1200)
  }
  const p=self(), valid=state.teams?teamScores(state.players):state.players.filter(q=>!q.dnf)
  const tally=state.teams?valid.find(team=>team.id===p?.side):p
  setText($('metres'),state.target?state.target.depth+' m':'')
  if(state.nextStageAt&&state.nextStageAt!==prev?.nextStageAt){
    const winner=valid.find(q=>q.id===state.winners[state.leg-1])
    const result=winner?winner.name+' gewinnt Runde '+state.leg:'Runde '+state.leg+' vorbei'
    const nextRound=document.createElement('small')
    nextRound.textContent=state.leg<6?roundLabel(state.leg+1):'Zur Auswertung'
    if(state.nextMap)nextRound.textContent=maps[state.nextMap]+' · '+nextRound.textContent
    $('change').replaceChildren(result,nextRound)
    if(state.unlock)announceUnlock($('change'),state.unlock,state.mode,state.custom)
  }
  setText($('number'),state.leg)
  setText($('mode'),mode(state.leg))
  $('mode').classList.toggle('moving',state.leg%2===0)
  setText($('scoreLabel'),p?state.teams?'Team '+p.side.toUpperCase():(state.mode==='classic'?'Kills':'Punkte'):'Spitze')
  setText($('goal'),'/'+state.goal)
  setText($('score'),tally?.kills??Math.max(0,...valid.map(q=>q.kills)))
  setText($('rank'),tally?valid.filter(q=>q.score>tally.score).length+1:'–')
  setText($('field'),'/'+valid.length)
  setText($('best'),p?p.score+' gesamt · '+best(p.bestMs):'')
  setText($('zoomHint'),state.stage===3?' · Rechtsklick oder '+$('zoomKey').textContent+' Zoom':'')
  $('hints').hidden=!p||range.gamepad
  standings(valid)
}

function controller(t){
  const focused=connected&&state&&!document.hidden&&document.hasFocus()&&!parent.document.querySelector('dialog[open]')
  const mode=!focused?'blocked':state.phase==='lobby'?'lobby':
    state.phase==='finished'?'report':
    self()&&state.phase==='running'&&!state.nextStageAt?'play':null
  let pads
  try{pads=navigator.getGamepads?.()}catch{/* Some browsers block the API in frames. */}
  const pad=readPad(pads,mode,range.padSensitivity,t)
  if($('padSetup').hidden!==!pad){
    document.body.classList.toggle('padConnected',!!pad)
    $('padSetup').hidden=!pad
    if(state?.phase==='lobby'){
      mapHint()
      modes.show(state.mode,connected&&id===state.hostId,state.custom)
    }
    $('padSettings').hidden=!pad
    $('inputHelp').hidden=!!pad
    practice.reset(!!pad)
    if(!pad)padAim(false)
  }
  if(!focused||!pad)return
  const {hit}=pad
  if(mode==='lobby'&&modes.rules.controller(hit))return
  if(pad.adjust)padSpeed(range.padSensitivity+pad.adjust/10)
  if(mode==='lobby'){
    practice.stick(pad,t)
    if(hit('left')||hit('right'))sides[hit('right')?1:0].click()
    if(id!==state.hostId)return
    if(hit('teams'))$('teams').click()
    if(hit('mode'))modes.next(state.mode)
    if(hit('map')){
      const current=mapButtons.findIndex(button=>button.dataset.map===state.map)
      mapButtons[(current+1)%mapButtons.length].click()
    }
    const level=$('botLevel')
    if(!level.disabled&&(hit('up')||hit('down'))){
      level.selectedIndex=(level.selectedIndex+(hit('up')?-1:1)+level.length)%level.length
    }
    if(hit('addBot'))$('addBot').click()
    if(hit('removeBot'))$('players').querySelector('.bot:last-child .removeBot')?.click()
    if(hit('start'))startWithPad()
  }else if(mode==='report'&&!podium.root.hidden){
    if($('statistics').open){
      if(hit('reportBack')||hit('details'))$('statistics').close()
      return
    }
    if(hit('nextAward'))podium.root.querySelector('#skipReport:not([hidden]), #nextAward:not([hidden])')?.click()
    if(hit('details')&&!$('details').hidden)$('details').click()
    if(hit('reportBack')&&!$('reportBack').hidden)$('reportBack').click()
    if(hit('again')&&!$('again').hidden)startWithPad()
  }else if(self()&&active(state)&&!state.nextStageAt){
    if(pad.x||pad.y||pad.fire||pad.zoom||pad.adjust)padAim(true)
    if(mode==='play'&&pad.zoom)zoom()
    if(range.gamepad)return pad
  }
}
function startWithPad(){
  if(state.phase==='lobby'&&$('start').disabled)return
  unlock()
  padAim(true)
  if(state.phase==='lobby')$('start').dispatchEvent(new Event('lancaderoundrequest'))
  send({type:'start'})
}
function render(t){
  requestAnimationFrame(render)
  const pad=controller(t)
  if(document.hidden||!active(state)||!connected)return
  const p=self(),now=estimate(),countdown=state.phase==='countdown'
  // Give the winning hit a moment at the centre before showing the round result.
  $('change').hidden=!state.nextStageAt||now-state.lastHit?.at<520
  const lock=p?shotWait(p,now,performance.now()):0
  if(privateUntil){
    const box=$('lateShot'),fade=box.classList.contains('miss')?90:150
    if(t>=privateUntil)clearPrivateShot()
    else if(privateUntil-t<fade&&!globalThis.LANcadeMotion?.matches)box.style.opacity=(privateUntil-t)/fade
  }
  if(t>messageUntil)setText($('feedback'),'')
  const s=Math.ceil(Math.max(0,state.endAt-Math.max(now,state.startAt))/1000)
  setText($('clock'),Math.floor(s/60)+':'+String(s%60).padStart(2,'0'))
  $('count').hidden=!countdown
  if(countdown){
    const count=Math.max(1,Math.ceil((state.startAt-now)/1000))
    if(lastCount!==count){
      lastCount=count
      music.effect('count')
      setText($('count'),count)
    }
  }
  weaponStatus(p,lock)
  paintedTarget=targetAt(state.target,now)
  paintedExtra=state.extra?.until>now?targetAt(state.extra,now):null
  paintedAt=now
  const frame={...state,target:paintedTarget,extra:paintedExtra,now}
  const shooter=tvTarget!=null&&state.players.find(q=>q.id===tvTarget)
  if(shooter){
    const aim=shooter.aim??paintedTarget
    if(aim){
      range.yaw=Math.atan(2*(aim.x-.5))
      range.pitch=Math.atan(1.125*(aim.y-.5)*Math.cos(range.yaw))
    }
    range.draw(frame,weapon(state.stage,shooter.side),t,false,shooter.id,false,null)
  }else range.draw(frame,gun(),t,lock>0,id,!p,pad)
  effectTimers(p,frame,range.targetPoint)
  if(p&&!countdown&&!state.nextStageAt)shareAim(t)
  if(pad?.fire||state.stage===2&&range.firstPerson&&(range.shooting||pad?.automatic))shoot()
}
requestAnimationFrame(render)
function connect(){
  if(!party||stopping)return
  const ws=socket=party.gameSocket(window)
  let firstState=true
  const timer=setTimeout(()=>ws.close(),7500)
  ws.onmessage=({data})=>{
    if(ws!==socket||stopping)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){
      clearTimeout(timer)
      connected=true;attempts=0;id=msg.id;notice('')
      const side=read('side')
      if(!msg.teams&&(side==='t'||side==='ct'))send({type:'side',side})
    }else if(msg.type==='state'){
      snapshot(msg.state,firstState)
      firstState=false
      syncMusic()
    }else if(msg.type==='lateShot'){
      privateShot(msg)
    }else if(msg.type==='miss'){
      missUntil=msg.until
      privateShot(msg)
      music.effect('miss')
    }else if(msg.type==='error')notice(msg.message,2500)
  }
  ws.onclose=({code})=>{
    clearTimeout(timer)
    if(ws!==socket||stopping)return
    connected=false;release();clearPrivateShot()
    if(state?.phase==='lobby')modes.show(state.mode,false,state.custom)
    $('start').disabled=true
    music.play(false)
    if(code>=4001&&code<=4004){
      stopping=true
      notice(code===4002?'Du spielst in einem anderen Tab.':'Schießstand geschlossen.')
    }else{
      notice('Verbindung weg. Verbinde erneut …')
      retry=setTimeout(connect,Math.min(3000,350*2**attempts++))
    }
  }
}
window.addEventListener('pagehide',()=>{
  stopping=true;release()
  clearTimeout(retry)
  socket?.close()
  music.close()
})
window.addEventListener('pageshow',({persisted})=>{
  if(persisted){
    music=new Soundtrack()
    volume();stopping=false;connect()
  }
})
connect()

let tvTarget
parent.PARTY?.tv?.(window,()=>state,p=>{tvTarget=p.id;range.tv=true})
