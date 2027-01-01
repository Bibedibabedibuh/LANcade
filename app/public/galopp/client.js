import {rosterBots,botLevelValue} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
const podium=gameReport('Galopp Blitz')
import { Track, replayFence } from './track.js'
import { replay, silkColor } from './sprites.js'
import { RaceMusic } from './music.js'
import { raceCommentary } from './commentary.js'
import {showPhoto} from './photo.js'
import {personas,personaLabel} from './personas.js'
import {courses,getCourse,restoredCourse} from './courses.js'
import {registerRoomSettings} from '../room-settings.js'
import {clearsJump,jumpGrade,jumpPosition,jumpStops} from './jump.js'
import {distanceAfter,pace,timeToFence} from './pace.js'
import {ruleMs,samePlace,beatCue} from './timing.js'
import {timingStats} from './practice.js'
import {samplePad,sampleBetweenFrames} from './pad.js'
import {jumpTraining} from './training.js'

const $=id=>document.getElementById(id)
const en=document.documentElement.lang==='en'
const timing=timingStats($('timingStats'),en,send)
const timingEnabled=$('timingEnabled')
if(en)$('timingOption').lastElementChild.textContent='Show beat offset and ping'
timingEnabled.onchange=()=>{
  timing.reset()
  if(timingEnabled.checked&&practice!==null)timing.tap(performance.now(),null)
}
const trainer=jumpTraining(en)
const jumpBinding=()=>$('jumpKey').textContent
$('trainJump').onclick=()=>{
  if(!live||state?.phase!=='lobby')return
  if(practice!==null)stopPractice()
  trainer.open(state,state.players.find(p=>p.id===id)??state.players[0],jumpBinding())
}
function placeTraining(){
  const listen=$('listen')
  if(listen.nextElementSibling!==$('trainingTools'))listen.after($('trainingTools'))
}
window.addEventListener('lancadepersonalchange',placeTraining)
const party=window.parent.PARTY
if(!party)location.replace('/')
const track=new Track($('track'))
const commentary=raceCommentary()
const actions=['left','crop','jump','right','turbo']
const sideButtons=['left','right']
const time=ms=>(ms/1000).toFixed(2).replace('.',',')+' s'
const text=(el,value)=>{ if(el.textContent!==value)el.textContent=value }
const visible=(el,show)=>{ if(el.hidden===show)el.hidden=!show }
const age=(now,at)=>at==null?Infinity:now-at
const order=(a,b)=>Number(a.dnf)-Number(b.dnf)||b.distance-a.distance||
  (a.finishAt??Infinity)-(b.finishAt??Infinity)||a.lane-b.lane
const markerMap=new Map()
const jumpCue=$('jumpCue')
const guardCue=$('guardCue')
let duelFence=null,parriedSide=null,skippedImpact=null,jumpGain=''
jumpStops.forEach((value,i)=>jumpCue.style.setProperty('--stop'+i,value))
const compactRanks=matchMedia('(max-width:900px),(max-height:540px)')
const rankRows=new Map()
let standings=[]
const buttons=Object.fromEntries(actions.map(id=>[id,$(id).querySelector('small')]))
const impactCanvas=$('impact').querySelector('canvas'), impactLabel=$('impact').querySelector('strong')
let id, state, received, socket, stopping=false, retry=0, retryTimer
let watching=false, focusId, noticeTimer, nextBeat, lastSignal, live=false
let watchList=[]
let automatic=false,switchAt=0,prediction,reactAfter=0
const fanButtons=Array.from(document.querySelectorAll('[data-fan]'))
const reactions={cheer:'👏',boo:'👎',laugh:'😂'}
let sound=true,origin=null,practice=null,practiceTimer,practiceBeat=-1
let localStroke=null
const music=new RaceMusic()
const offset=$('musicOffset')
if(en)$('offsetLabel').textContent='Music timing'
function adjustMusic(){
  music.offset=Number(offset.value)
  const direction=music.offset<0?(en?'earlier':'früher'):(en?'later':'später')
  $('offsetValue').textContent=music.offset?Math.abs(music.offset)+' ms '+direction:'0 ms'
  offset.setAttribute('aria-valuetext',$('offsetValue').textContent)
}
try{offset.value=localStorage.getItem('galopp.musicOffset')||'0'}catch{}
adjustMusic()
offset.oninput=adjustMusic
offset.onchange=()=>{
  try{localStorage.setItem('galopp.musicOffset',offset.value)}catch{}
}
const lamps=Array.from({length:10},()=>document.querySelector('.beats').appendChild(document.createElement('i')))
try { sound=localStorage.getItem('galopp.mute')!=='1' } catch {}
music.enabled=sound
$('audio').setAttribute('aria-pressed',String(sound))
const soundOn=()=>music.unlock()
const tone=(...args)=>music.effect(...args)
function audio(on){
  sound=on
  music.mute(!on)
  $('audio').setAttribute('aria-pressed',String(sound))
  try { localStorage.setItem('galopp.mute',sound?'0':'1') } catch {}
}
$('audio').onclick=()=>{
  audio(!sound)
  if(!sound&&practice!==null)stopPractice()
  $('audio').blur()
}
window.addEventListener('keydown',soundOn)
window.addEventListener('pointerdown',soundOn)
function stopPractice(){
  clearTimeout(practiceTimer)
  practice=null
  practiceBeat=-1
  music.stop()
  $('listen').setAttribute('aria-pressed','false')
  $('listen').classList.remove('tick')
  text($('listen').firstElementChild,'♫ Takt proben')
  music.intensity=0
  if(state)text($('listen').lastElementChild,60000/state.interval+' BPM')
}
function verdict(ms){
  return Math.abs(ms)<=state.divine?'Göttlich!':Math.abs(ms)<=state.perfect?'Perfekt!':Math.abs(ms)<=state.window?'Im Takt!':ms<0?'Zu früh!':'Zu spät!'
}
function phraseAt(beats,index){
  let first=index, last=index
  while(first>0&&beats[first]-beats[first-1]===state.interval)first--
  while(last+1<beats.length&&beats[last+1]-beats[last]===state.interval)last++
  return {first,count:last-first+1,index:index-first}
}
function rehearse(){
  if(!live||state?.phase!=='lobby')return
  const now=performance.now()
  if(practice===null){
    audio(true)
    practice=now+120
    timing.reset()
    if(timingEnabled.checked)timing.tap(now,null)
    music.sync(practice,state.interval,0,true,state.beats)
    $('listen').setAttribute('aria-pressed','true')
    text($('listen').firstElementChild,'♫ Im Takt drücken')
    practiceTimer=setTimeout(stopPractice,state.beats.at(-1)+650)
    return
  }
  const slot=Math.round((now-practice)/state.interval)*state.interval
  const i=state.beats.indexOf(slot), ms=ruleMs(now-practice-slot)
  const hit=i>=0&&Math.abs(ms)<=state.window
  if(hit&&practiceBeat===i)return
  if(hit)practiceBeat=i
  if(timingEnabled.checked)timing.tap(now,slot<=0?now-practice-state.beats[0]:ms,i<0&&slot>0)
  music.stroke(!hit?'miss':Math.abs(ms)<=state.perfect?'perfect':'hit',Math.max(0,slot),
    i<0?0:phraseAt(state.beats,i).index)
  text($('listen').lastElementChild,i<0?(slot<=0?'Zu früh!':'Pause!'):verdict(ms))
}
$('listen').onpointerdown=e=>{if(e.button===0)rehearse()}
$('listen').onclick=e=>{if(e.detail===0)rehearse()}
function notice(message,duration=0){
  clearTimeout(noticeTimer)
  $('notice').textContent=message
  $('notice').hidden=!message
  if(duration)noticeTimer=setTimeout(()=>notice(''),duration)
}
function send(data){
  if(socket?.readyState===WebSocket.OPEN&&live)socket.send(JSON.stringify(data))
}
function act(action){
  const button=$(action)
  if(!live||state?.phase!=='race'||watchList.length||watching||$('actions').hidden||button.disabled)return
  const {startAt}=state
  if(sideButtons.includes(action)){
    const warning=state.players.find(p=>p.id===id)?.incoming
    send(warning?{type:'parry',side:action,warning:warning.at,startAt}:{type:'attack',side:action,startAt})
  }else{
    send({type:action==='crop'?'hit':action,startAt})
    if(action==='crop'){
      const rider=state.players.find(p=>p.id===id)
      localStroke={time:performance.now(),hit:rider.lastHitAt,miss:rider.missAt,attack:rider.attackAt}
      if(music.ctx?.state==='running')music.tap()
    }
  }
  button.classList.add('pressed')
  setTimeout(()=>button.classList.remove('pressed'),90)
}
const padDefaults={
  galopp:{crop:[0],jump:[1,12],left:[4,14],right:[5,15],turbo:[2]},
  galoppMenu:{crop:[0],jump:[1],left:[4,14],right:[5,15],start:[9],addBot:[3],padTest:[8],training:[2]},
  galoppWatch:{left:[4,14],right:[5,15],ranks:[3],up:[12,34],down:[13,35],auto:[9],pick:[8],cheer:[0],boo:[1],laugh:[2]},
  galoppReport:{crop:[0],jump:[1,12],details:[2],start:[9]}
}
const defaultLabels={crop:'A',jump:'B',left:'LB',right:'RB',start:'Start',details:'X',addBot:'Y',ranks:'Y',up:'Kreuz ↑',down:'Kreuz ↓',turbo:'X',padTest:'Back',training:'X'}
const padLayouts={}
let padIndex=null,held=null,usingPad=false,previousLayout
let stopSampling,padSince=null,padCount=0
const padDialog=$('padDialog')
if(en){
  text($('padTest'),'Test gamepad')
  text($('padTitle'),'Test gamepad')
  text($('padReset'),'Reset count')
  text($('padClose'),'Back')
}
function padStatus(){
  const message=padIndex===null?(en?'Connect a gamepad and press a button.':'Gamepad verbinden und eine Taste drücken.'):
    padCount>=10?(en?'Ten presses detected.':'Zehn Tastendrücke erkannt.'):
    (en?'Release after each tap. Duration is approximate.':'Nach jedem Druck loslassen. Die Dauer ist ein Näherungswert.')
  text($('padStatus'),message)
  text($('padCount'),padCount+' / 10')
}
function resetPadTest(){
  padSince=null
  padCount=0
  text($('padTime'),'–')
  padStatus()
}
$('padTest').onclick=()=>{
  if(!live||state?.phase!=='lobby')return
  if(practice!==null)stopPractice()
  resetPadTest()
  padDialog.showModal()
}
$('padReset').onclick=resetPadTest
$('padClose').onclick=()=>padDialog.close()
padDialog.onclose=()=>{padSince=null;held=null}
function loadBindings(){
  for(const [profile,defaults] of Object.entries(padDefaults)){
    padLayouts[profile]=Object.entries({...defaults,...party?.keys?.padLayout?.(profile)})
  }
  held=null
  keys()
}
function showPad(active){
  if(usingPad===active)return
  usingPad=active
  document.body.classList.toggle('gamepad',active)
  keys()
}
function keys(){
  const padLabel=(profile,key)=>party?.keys?.padLabel?.(profile,key)||defaultLabels[key]
  const primary=(profile,key)=>padLabel(profile,key).split(' / ')[0]
  const menu=key=>primary('galoppMenu',key)
  const race=key=>primary('galopp',key)
  for(const key of actions){
    const label=party?.keys?.label('galopp',key)||({left:'A',right:'D',crop:'Leertaste',jump:'W'})[key]
    const hint=usingPad?race(key):label.split(' / ')[0]
    text($(key).querySelector('kbd'),hint)
    $(key).setAttribute('aria-description',label+' · Gamepad '+padLabel('galopp',key))
    if($(key+'Key'))text($(key+'Key'),hint)
  }
  for(const side of sideButtons){
    const button=$('watch').querySelector('[data-side="'+side+'"]')
    const keyboard=party?.keys?.label('galoppWatch',side)||(side==='left'?'A / ←':'D / →')
    const gamepad=padLabel('galoppWatch',side)
    text(button.querySelector('kbd'),(usingPad?gamepad:keyboard).split(' / ')[0])
    button.title=keyboard+' · Gamepad '+gamepad
  }
  const watchKey=key=>usingPad?primary('galoppWatch',key):
    party?.keys?.label('galoppWatch',key)?.split(' / ')[0]||({ranks:'R',up:'↑',down:'↓'})[key]
  text($('toggleStandings').querySelector('kbd'),watchKey('ranks'))
  for(const button of fanButtons){
    const key=button.dataset.fan
    const hint=watchKey(key)||key
    button.dataset.key=hint
    button.title=(button.getAttribute('aria-label')||button.textContent)+' · '+hint
  }
  $('toggleStandings').title='Rangliste · '+watchKey('ranks')+' · Reiter wählen mit '+watchKey('up')+' / '+watchKey('down')
  $('start').dataset.pad=menu('start')
  $('listen').firstElementChild.dataset.pad=menu('crop')
  $('padTest').dataset.pad=menu('padTest')
  $('trainJump').dataset.pad=menu('training')
  $('trainClose').dataset.pad=race('crop')
  $('padClose').dataset.pad=race('jump')
  text($('padInstruction'),en?'Tap '+race('crop')+' ten times as briefly as possible.':
    'Drücke '+race('crop')+' zehnmal möglichst kurz.')
  $('botHint').translate=false
  text($('botHint'),menu('left')+'/'+menu('right')+(en?' · Difficulty   ':' · Stärke   ')+menu('addBot')+(en?' · Add   ':' · Hinzufügen   ')+menu('jump')+(en?' · Remove last bot':' · Letzten Bot entfernen'))
  text($('padHint'),race('crop')+' für Gerte, '+race('jump')+' für Sprung, '+race('left')+'/'+race('right')+
    ' für Seitenhiebe. Taktprobe mit '+menu('crop')+'.')
  for(const [button,key] of Object.entries({nextAward:'crop',skipReport:'crop',reportBack:'jump',details:'details',again:'start'})){
    $(button).dataset.pad=primary('galoppReport',key)
  }
  $('statistics').querySelector('button').dataset.pad=primary('galoppReport','jump')
}
function padPress(action){
  soundOn()
  if(state.phase==='lobby'){
    if(action==='padTest')return $('padTest').click()
    if(action==='training')return $('trainJump').click()
    if(action==='crop')rehearse()
    if(state.hostId!==id)return
    if(action==='start')$('start').click()
    if(action==='addBot')$('addBot').click()
    if(action==='left'||action==='right'){
      const select=$('botLevel')
      select.selectedIndex=(select.selectedIndex+(action==='left'?-1:1)+select.length)%select.length
    }
    if(action==='jump'&&state.players.at(-1)?.botLevel!=null)
      send({type:'bot',action:'remove',id:state.players.at(-1).id})
  }else if(watchList.length){
    watchAction(action)
  }else if(state.phase==='race'){
    if(actions.includes(action))act(action)
  }else if(state.phase==='finished'&&!podium.root.hidden){
    if($('statistics').open){
      if(action==='jump'||action==='details')$('statistics').close()
      return
    }
    // The ceremony owns the host, session and timing restrictions.
    const choices={crop:['nextAward','skipReport'],jump:['reportBack'],details:['details'],start:['again']}
    choices[action]?.map($).find(button=>!button.hidden&&!button.disabled)?.click()
  }
}
// Sample even during countdown and dialogs so that a held button never
// becomes a new stroke when play resumes or a binding changes.
function pollPad(){
  if(!state||document.hidden||stopping||!document.hasFocus()){
    held=null
    padSince=null
    stopSampling?.()
    stopSampling=null
    return
  }
  let pads
  try{pads=navigator.getGamepads?.()}catch{}
  const pad=pads?.[padIndex]?.connected?pads[padIndex]:pads?.find(p=>p&&p.connected!==false)
  if(!pad){
    if(padIndex!==null)showPad(false)
    padIndex=null
    stopSampling?.()
    stopSampling=null
    padSince=null
    if(padDialog.open)padStatus()
    return
  }
  stopSampling??=sampleBetweenFrames(pollPad)
  const layout=padDialog.open||trainer.dialog.open?padLayouts.galopp:state.phase==='lobby'?padLayouts.galoppMenu:
    state.phase==='finished'?padLayouts.galoppReport:watchList.length?padLayouts.galoppWatch:padLayouts.galopp
  const previous=padIndex===pad.index&&layout===previousLayout?held:null
  previousLayout=layout
  held=samplePad(pad,layout,previous)
  if(padIndex!==pad.index)showPad(true)
  padIndex=pad.index
  if(!previous||!live||parent.document.querySelector('dialog[open]')){
    padSince=null
    if(padDialog.open)padStatus()
    return
  }
  if(trainer.dialog.open){
    if(held.has('crop')&&!previous.has('crop'))return trainer.dialog.close()
    if(held.has('jump')&&!previous.has('jump')){
      showPad(true)
      trainer.press()
    }
    return
  }
  if(padDialog.open){
    if(held.has('jump')&&!previous.has('jump'))return padDialog.close()
    if(held.has('crop')&&!previous.has('crop')&&padCount<10){
      padSince=performance.now()
      text($('padTime'),en?'Pressed':'Gedrückt')
    }else if(!held.has('crop')&&padSince!==null){
      text($('padTime'),'≈ '+Math.round(performance.now()-padSince)+' ms')
      padSince=null
      padCount++
      padStatus()
    }
    return
  }
  const statsOpen=$('statistics').open
  for(const action of held){
    if(previous.has(action))continue
    if(statsOpen!==$('statistics').open||document.querySelector('dialog[open]:not(#statistics)'))continue
    showPad(true)
    padPress(action)
  }
}
loadBindings()
window.addEventListener('blur',()=>{held=null})
window.addEventListener('lancade-keys',loadBindings)
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||(event.ctrlKey&&!event.code.startsWith('Control'))||event.metaKey||event.altKey)return
  if(parent.document.querySelector('dialog[open]'))return
  if(trainer.dialog.open&&party.keys.action('galopp',event.code)==='jump'){
    event.preventDefault()
    showPad(false)
    if(!event.repeat)trainer.press()
    return
  }
  if(document.querySelector('dialog[open]'))return
  if(watchList.length){
    const action=party.keys.action('galoppWatch',event.code)
    if(!action)return
    event.preventDefault()
    showPad(false)
    if(!event.repeat)watchAction(action)
    return
  }
  const key=party?.keys?.action('galopp',event.code)
  if(actions.includes(key))showPad(false)
  if(!document.body.classList.contains('playing')){
    if(event.target.name==='course')return
    if(state?.phase==='lobby'&&event.target!==timingEnabled&&key==='crop'&&(practice!==null||event.target===$('listen'))){
      event.preventDefault()
      if(!event.repeat)rehearse()
    }
    return
  }
  if(!actions.includes(key))return
  event.preventDefault()
  if(!event.repeat)act(key)
})
for(const button of $('watch').querySelectorAll('button')){
  button.onclick=()=>watchAction(button.dataset.side||button.dataset.fan)
}
$('toggleStandings').onclick=()=>watchAction('ranks')
compactRanks.addEventListener('change',()=>showRanks(!compactRanks.matches))
for(const key of actions){
  const button=$(key)
  button.addEventListener('pointerdown',event=>{
    if(event.button!==0)return
    event.preventDefault()
    act(key)
  })
  button.addEventListener('click',event=>{if(event.detail===0)act(key)})
  button.addEventListener('contextmenu',event=>event.preventDefault())
}
$('start').onclick=()=>send({type:'start'})
registerRoomSettings('galopp',{
  defaults:()=>({}),read:()=>({}),
  // The shared menu calls the adapter before selecting the saved radio.
  apply(values){if(values.course)values.course=restoredCourse(values.course)}
})
const courseInputs=courses.map(course=>{
  const card=document.createElement('label')
  const input=document.createElement('input')
  input.type='radio'
  input.name='course'
  input.value=course.id
  input.setAttribute('aria-description',course.tips[Number(en)])
  input.onchange=()=>send({type:'course',id:course.id})
  const image=new Image()
  image.alt=course.landscape[Number(en)]
  image.decoding='async'
  image.onerror=()=>{image.hidden=true}
  image.src=new URL('./neon/'+course.scene+'.png',import.meta.url)
  const title=document.createElement('strong')
  title.textContent=course.names[Number(en)]
  const stats=document.createElement('span')
  stats.textContent=course.length+' m · '+60000/course.interval+' BPM'
  card.dataset.tip=course.tips[Number(en)]
  card.append(input,image,title,stats)
  $('courseCards').append(card)
  return input
})
function showCourse(host){
  $('course').disabled=!host||!live
  for(const input of courseInputs)input.checked=input.value===state.course
  const bpm=60000/state.interval+' BPM'
  if(practice===null)text($('listen').lastElementChild,bpm)
  if($('courseMap').dataset.course===state.course)return
  $('courseMap').dataset.course=state.course
  text($('event'),state.hurdles.length+(en?' hurdles':' Hürden'))
  $('courseMap').replaceChildren(...state.hurdles.map(m=>{
    const rail=document.createElement('i')
    rail.style.left=m/state.trackLength*100+'%'
    return rail
  }))
  text($('courseHint'),getCourse(state.course).tips[Number(en)])
}
$('addBot').onclick=()=>send({type:'bot',action:'add',level:Number($('botLevel').value)})
const difficulty=level=>$('botLevel').options[level]?.text
function botControls(row,p){
  const select=$('botLevel').cloneNode(true)
  select.removeAttribute('id')
  select.setAttribute('aria-label','Stärke von '+p.name)
  select.value=String(p.botLevel)
  select.onchange=()=>send({type:'bot',action:'level',id:p.id,level:Number(select.value)})
  const remove=document.createElement('button')
  remove.textContent='×'
  remove.setAttribute('aria-label',p.name+' entfernen')
  remove.onclick=()=>send({type:'bot',action:'remove',id:p.id})
  const style=document.createElement('select')
  style.dataset.style=''
  style.setAttribute('aria-label',(en?'Riding style of ':'Reitstil von ')+p.name)
  for(const [key] of personas)style.add(new Option(personaLabel(key,document.documentElement.lang==='en'),key))
  style.value=p.style
  style.onchange=()=>send({type:'bot',action:'style',id:p.id,style:style.value})
  row.append(select,style,remove)
}

import {racePortraits,portraitStyle} from './portraits.js'
function raceName(p){
  const name=racePortraits[p.portrait-1]?.split('|')
  return name?.[document.documentElement.lang==='en'?1:0]||name?.[0]||p.name
}
function badge(el,p){
  if(p.portrait)portraitStyle(el,p.portrait-1)
  else el.style.backgroundImage=''
}
let sentPortrait
function publishPortrait(){
  const index=globalThis.lcPersonal?.star
  if(!live||index==null||state?.phase!=='lobby'||sentPortrait===index||watching)return
  sentPortrait=index
  send({type:'portrait',index})
}
window.addEventListener('lancadepersonalchange',publishPortrait)
const raceBadge=document.createElement('div')
raceBadge.className='race-badge'
raceBadge.append(document.createElement('i'),document.createElement('span'))
$('position').prepend(raceBadge)
function panel(){
  publishPortrait()
  const host=state.hostId===id
  const riders=state.players.slice()
  if(state.phase==='finished'){
    const rows=riders.sort(order).map(p=>({...p,rank:p.place,own:id===p.id,hint:difficulty(p.botLevel),
      detail:p.perfects+' perfekt · Beste Serie '+p.bestCombo+' · '+p.cleared+' / '+state.hurdles.length+' Hürden',
      values:[p.perfects,p.cleared,p.finishAt!=null?time(p.finishAt-state.startAt):'DNF']}))
    podium.present({rows,report:state.report,host,session:state.session,canAdvance:!watching,send,
      columns:['Perfekt','Hürden','Zeit'],meta:prediction?
        (state.winners.includes(prediction)?(en?'Correct pick!':'Richtig getippt!'):(en?'Pick · ':'Tipp · '))+riders.find(p=>p.id===prediction)?.name:
        state.trackLength+' m',again:host&&(()=>send({type:'start'})),
      back:host?()=>send({type:'lobby'}):()=>party.back(),
      stats:box=>box.append(statistics(['Platz','Name','Perfekt','Göttlich','Serie','Hürden','Paraden','Zeit'],rows.map(p=>({
        values:[p.rank||'–',p.name,p.perfects,p.divines,p.bestCombo,p.cleared,p.defended,p.values[2]]})))),
      onCue:({done})=>{if(done)(state.winners.includes(id)?[440,550,660,880,1100]:[660,550,440]).forEach((v,i)=>tone(v,.28,.085,v,i*.11))}
    })
    return
  }
  $('heading').textContent='Startboxen'
  placeTraining()
  $('seats').textContent=riders.length+' / 12'
  $('botSetup').hidden=!host
  rosterBots($('addBot'),{host,players:riders,isBot:p=>p.botLevel!=null,disabled:!live,
    clear:()=>send({type:'bot',action:'clear'}),remove:id=>send({type:'bot',action:'remove',id}),fill:()=>send({type:'bot',action:'fill',level:Number($('botLevel').value)})})
  showCourse(host)
  $('riders').replaceChildren()
  for(const p of riders){
    const row=document.createElement('li')
    row.dataset.roomPlayer=p.id
    row.style.setProperty('--silk',silkColor(p))
    row.classList.toggle('self',id===p.id)
    row.classList.toggle('win',state.winners.includes(p.id))
    const bib=document.createElement('b'),name=document.createElement('span'),more=document.createElement('small')
    bib.textContent=String(p.lane+1).padStart(2,'0')
    name.textContent=p.name+(id===p.id?' (du)':'')
    if(p.portrait){
      bib.textContent=''
      bib.className='race-portrait'
      badge(bib,p)
      name.textContent=p.name+' · '+raceName(p)
      name.title=name.textContent
    }
    row.append(bib,name)
    if(p.botLevel!=null){
      row.classList.add('bot')
      if(host)botControls(row,p)
      else{
        row.append(botLevelValue(difficulty(p.botLevel)))
        more.textContent=personaLabel(p.persona,document.documentElement.lang==='en')
        row.append(more)
      }
    }else{
      more.textContent=!p.online?'Offline':p.id===state.hostId?'Host':'Verbunden'
      party.portrait(name,p.id)
      row.append(more)
    }
    $('riders').append(row)
  }
  $('audience').hidden=!state.spectators
  $('audience').textContent=state.spectators+' am Zuschauen'
  $('start').disabled=!host||!live
  $('start').hidden=!host
  $('ready').hidden=host
  $('ready').textContent=watching?'Du schaust zu.':'Warte auf den Host'
}

// Follow a lane locally. Each rider has a different rhythm chart, even
// though the race clock is shared. Never send camera input to the server.
function follow(focus,reset=false){
  if(raceBadge.dataset.index!==String(focus.portrait||0)){
    raceBadge.dataset.index=focus.portrait||0
    badge(raceBadge.firstChild,focus)
    raceBadge.firstChild.hidden=!focus.portrait
  }
  text(raceBadge.lastChild,raceName(focus))
  if(focusId!==focus.id){
    markerMap.get(focusId)?.classList.remove('you')
    rankRows.get(focusId)?.setAttribute('aria-pressed','false')
    focusId=focus.id
    markerMap.get(focusId)?.classList.add('you')
    $('route').style.setProperty('--position',focus.distance/state.trackLength*100+'%')
    rankRows.get(focusId)?.setAttribute('aria-pressed','true')
    nextBeat=0
  }
  state.beats=focus.groups.flatMap(([at,n])=>Array.from({length:n},(_,i)=>at+i*state.interval))
  const distance=focus.distance
  music.stage=distance>=state.trackLength-150?4:distance>=state.trackLength*.6875?3:
    distance>=state.trackLength*.4375?2:distance>=state.trackLength*.1875?1:0
  music.intensity=focus.turboUntil>state.now?3:focus.perfectRun>=8?2:focus.perfectRun>=4?1:0
  music.sync(origin,state.interval,music.stage===4?2:music.stage>=2?1:0,reset,state.beats)
}
function nextRider(side){
  const lane=state.players.find(p=>p.id===focusId)?.lane??-1
  return side==='left'
    ?watchList.findLast(p=>p.lane<lane)??watchList.at(-1)
    :watchList.find(p=>p.lane>lane)??watchList[0]
}
function showRanks(open){
  $('liveRanks').hidden=!open
  $('toggleStandings').setAttribute('aria-expanded',String(open))
  if(open)rankRows.get(focusId)?.scrollIntoView({block:'nearest'})
}
function setDirector(on){
  automatic=on
  switchAt=0
  fanButtons[0].setAttribute('aria-pressed',String(on))
}
function director(){
  if(!automatic||state.now<switchAt||state.phase!=='race')return
  // Hold a shot for several seconds. Prefer a pending clash or a rider
  // actually closing the distance on an opponent.
  const action=watchList.find(p=>p.incoming||age(state.now,p.crashAt)<300)
  let best=Infinity,choice
  for(const a of watchList)for(const b of watchList){
    const gap=b.distance-a.distance
    if(gap>0&&gap<12&&a.speed>b.speed){
      const eta=gap/(a.speed-b.speed)
      if(eta<best&&eta<3){best=eta;choice=a}
    }
  }
  if(action||choice){
    switchAt=state.now+3200
    return action||choice
  }
}
function watchAction(action){
  if(!watchList.length||!live)return
  if(action==='ranks')return showRanks($('liveRanks').hidden)
  if(action==='auto')return setDirector(!automatic)
  if(action==='pick'){
    if(!fanButtons[1].disabled)prediction=focusId
    return
  }
  if(Object.hasOwn(reactions,action)){
    if(state.now>=reactAfter&&watchList.some(p=>p.id===focusId)){
      send({type:'react',kind:action,id:focusId})
      reactAfter=state.now+1800
    }
    return
  }
  setDirector(false)
  let rider
  if(sideButtons.includes(action))rider=nextRider(action)
  else if(action==='up'||action==='down'){
    const active=standings.filter(p=>!p.dnf&&p.finishAt==null)
    const at=active.findIndex(p=>p.id===focusId)
    const next=action==='up'?(at<=0?active.length-1:at-1):(at+1)%active.length
    rider=active[next]
    if($('liveRanks').hidden)showRanks(true)
  }
  if(rider&&rider.id!==focusId)follow(rider)
  if(!$('liveRanks').hidden)rankRows.get(focusId)?.scrollIntoView({block:'nearest'})
}
function rankingButton(riderId){
  const button=document.createElement('button')
  button.innerHTML='<b></b><i aria-hidden="true"></i><span></span><small></small>'
  // Keep the rider identity through overtakes between pointer down and click.
  button.onpointerdown=e=>button.setPointerCapture(e.pointerId)
  button.onclick=()=>{
    const rider=watchList.find(p=>p.id===riderId)
    if(!live||!rider)return
    setDirector(false)
    follow(rider)
    if(compactRanks.matches)showRanks(false)
  }
  rankRows.set(riderId,button)
  return button
}
function updateRanks(){
  // Use server distances for both displays. Equal distances share a place,
  // and a photo finish uses the same one-millisecond groups as race.mjs.
  standings=state.players.slice().sort(order)
  const list=$('liveRanks')
  let first=0
  for(const [index,p] of standings.entries()){
    const leader=standings[first]
    if(p.distance!==leader.distance||p.finishAt!=null&&!samePlace(p.finishAt,leader.finishAt))first=index
    p.liveRank=first+1
    if(!watchList.length)continue
    const button=rankRows.get(p.id)??rankingButton(p.id)
    const [rank,silk,name,metric]=button.children
    text(rank,p.dnf?'–':String(p.liveRank))
    if(silk.style.getPropertyValue('--silk')!==silkColor(p))silk.style.setProperty('--silk',silkColor(p))
    if(name.textContent!==raceName(p)){
      badge(silk,p)
      text(name,raceName(p))
      button.title=p.name+' · Bahn '+(p.lane+1)
    }
    text(metric,p.dnf?'Aus':p.finishAt!=null?'✓ '+time(p.finishAt-state.startAt):Math.floor(p.distance)+' m')
    const disabled=p.dnf||p.finishAt!=null
    if(button.disabled!==disabled)button.disabled=disabled
    if(!button.hasAttribute('aria-pressed'))button.setAttribute('aria-pressed',String(p.id===focusId))
    const current=list.children[index]
    if(button!==current){
      if(button.isConnected&&list.moveBefore)list.moveBefore(button,current??null)
      else list.insertBefore(button,current??null)
    }
  }
}

function snapshot(next){
  const change=!state||state.phase!==next.phase||state.startAt!==next.startAt
  const before=state
  received=performance.now()
  state=next
  music.neon=state.course==='rails'
  if(before?.course!==state.course)track.selectCourse?.(state.course)
  if(before?.startAt!==state.startAt){
    localStroke=null
    duelFence=parriedSide=skippedImpact=null
    jumpGain=''
    prediction=null
    reactAfter=0
    setDirector(false)
  }
  const player=state.players.find(p=>p.id===id&&!p.dnf)
  const playing=state.phase==='countdown'||state.phase==='race'
  if(state.phase!=='lobby'||before?.course!==state.course){
    if(padDialog.open)padDialog.close()
    if(trainer.dialog.open)trainer.dialog.close()
    if(practice!==null)stopPractice()
    if(before?.phase==='lobby')timing.reset()
  }
  watching=!player
  const wasWatching=watchList.length>0
  watchList=playing&&(watching||player.finishAt!=null)
    ?state.players.filter(p=>!p.dnf&&p.finishAt==null):[]
  // Estimate gate time in the local performance clock. Prefer prompt packets,
  // slowly absorb clock skew, and keep the music and the rendered track together.
  if(playing){
    const estimate=received+state.startAt-state.now
    const reset=origin===null||before?.startAt!==state.startAt
    if(reset||Math.abs(estimate-origin)>350)origin=estimate
    else origin+=Math.min(.06,(estimate-origin)*.15)
    // Keep the rider's own finish celebration unless they switch sooner.
    const celebrating=player?.finishAt!=null&&focusId===id&&age(state.now,player.finishAt)<2300
    const focus=watchList.length&&!celebrating
      ?director()??watchList.find(p=>p.id===focusId)??nextRider('right'):player
    follow(focus??state.players[0],reset)
  }else{
    focusId=player?.id??state.players[0]?.id
    if(origin!==null){
      origin=null
      music.stop()
    }
  }
  if(change){
    showPhoto(state,tone,id)
    document.body.classList.toggle('playing',playing)
    $('banner').hidden=state.phase!=='lobby'
    $('panel').hidden=state.phase!=='lobby'
    $('hud').hidden=!playing
    lastSignal=null
    nextBeat=0
    markerMap.clear()
    $('markers').replaceChildren()
    for(const p of state.players){
      const dot=document.createElement('i')
      dot.style.setProperty('--silk',silkColor(p))
      dot.className=p.id===focusId?'you':''
      markerMap.set(p.id,dot)
      $('markers').append(dot)
    }
    podium.stop()
    track.resize()
  }
  if(wasWatching!==!!watchList.length){
    $('standings').hidden=!watchList.length
    rankRows.clear()
    $('liveRanks').replaceChildren()
  }
  if(playing){
    // The mini-map uses authoritative positions, not extrapolated frames.
    for(const p of state.players){
      const dot=markerMap.get(p.id)
      const pct=p.distance/state.trackLength*100+'%'
      if(dot){
        const color=silkColor(p)
        if(dot.style.getPropertyValue('--silk')!==color)dot.style.setProperty('--silk',color)
        dot.style.left=pct
        if(dot.hidden!==p.dnf)dot.hidden=p.dnf
      }
      if(focusId===p.id)$('route').style.setProperty('--position',pct)
    }
    updateRanks()
    const line=commentary(state,player,en)
    text($('commentary'),line)
    visible($('commentary'),!!line)
  }else panel()
  if(!wasWatching&&watchList.length)showRanks(!compactRanks.matches)
  if(!player||!playing||watchList.length)return
  const previous=before?.players.find(p=>p.id===id)
  if(previous&&player.lastHitAt!==previous.lastHitAt&&age(state.now,player.lastHitAt)<180){
    const grade=player.bonusAt===player.lastHitAt?'bonus':Math.abs(player.offset)<=state.perfect?'perfect':'hit'
    music.stroke(grade,state.beats[player.lastBeat],phraseAt(state.beats,player.lastBeat).index,undefined,false)
  }
  if(previous&&player.missAt!==previous.missAt&&age(state.now,player.missAt)<180)
    music.stroke('miss',Math.max(0,player.missAt-state.startAt))
  if(player.jumpAt!=null&&player.jumpAt!==previous?.jumpAt&&age(state.now,player.jumpAt)<180)tone(350,.22,.07,1080)
  if(player.clearAt!=null&&player.clearAt!==previous?.clearAt){
    // Use the actual meter delta (cap and wind included), never guess across a hit or boost.
    const gain=previous&&player.hitCount===previous.hitCount&&player.turboUntil===previous.turboUntil
      ?Math.floor(player.energy)-Math.floor(previous.energy):0
    jumpGain=gain>0?' +'+gain:''
    if(age(state.now,player.clearAt)<180)tone(1568,.22,.07)
  }
  if(previous&&player.turboUntil>previous.turboUntil)tone(170,.42,.09,1220)
  if(player.incoming&&player.incoming.at!==previous?.incoming?.at)tone(680,.18,.07,270)
  if(player.parryAt!=null&&player.parryAt!==previous?.parryAt){
    parriedSide=previous?.incoming?.side
    tone(890,.21,.08,1820)
  }
  const signal=player.kickAt??-1
  if(signal>=0&&signal!==player.missAt&&signal!==lastSignal&&lastSignal!=null&&age(state.now,signal)<200){
    tone(220,.35,.12,80)
    tone(105,.22,.11,58,.12)
  }
  lastSignal=signal
}

function defensePhase(warning,now){
  if(warning.tried)return 'early'
  const left=ruleMs(warning.at-now)
  return left>350?'wait':left>140?'parry':'counter'
}
const defenseLabels=en?{wait:'Watch!',parry:'Parry!',counter:'Counter!',early:'Too early!'}:
  {wait:'Achtung!',parry:'Parade!',counter:'Konter!',early:'Zu früh!'}
const jumpLabels=en?{risk:'Close! +6%',perfect:'Perfect!',safe:'Cleared!'}:
  {risk:'Knapp! +6%',perfect:'Perfekt!',safe:'Geschafft!'}

function controls(focus,now,hot,group){
  const playing=!watchList.length&&!watching&&focus.finishAt==null&&!focus.dnf
  visible($('actions'),playing)
  visible($('watch'),!playing)
  if(!playing){
    jumpCue.hidden=true
    const own=state.players.find(p=>p.id===id)
    const pick=fanButtons[1]
    pick.disabled=!!prediction||focus.finishAt!=null||standings[0].distance>=state.trackLength/2
    const chosen=prediction===focusId
    if(pick.getAttribute('aria-pressed')!==String(chosen))pick.setAttribute('aria-pressed',String(chosen))
    text(pick,prediction?'★ '+(state.players.find(p=>p.id===prediction).lane+1):en?'Pick':'Tipp')
    for(const button of fanButtons.slice(2))button.disabled=state.now<reactAfter||focus.finishAt!=null
    const seconds=Math.max(0,Math.ceil((state.endAt-now)/1000))
    visible($('watchTime'),own?.finishAt!=null)
    if(own?.finishAt!=null)text($('watchTime'),'Im Ziel · '+time(own.finishAt-state.startAt)+' · Noch max. '+seconds+' s')
    text($('watchTitle'),(focus.id===id?'Im Ziel':'Zuschauen')+' · Bahn '+(focus.lane+1))
    text($('watchName'),focus.name)
    $('watch').style.setProperty('--silk',silkColor(focus))
    const locked=!live||watchList.length<2&&focus.finishAt==null
    $('watchLeft').disabled=$('watchRight').disabled=locked
    return
  }
  const stun=age(now,focus.stunAt)<800,kick=age(now,focus.kickAt)<600
  const blocked=state.phase!=='race'||stun||kick||!live
  const turbo=$('turbo'),remaining=focus.turboUntil-now
  turbo.disabled=blocked||focus.energy<100||remaining>0
  turbo.classList.toggle('draft',!!focus.wind)
  const charge=remaining>0?remaining/40:focus.energy
  turbo.style.setProperty('--charge',Math.floor(charge)+'%')
  turbo.classList.toggle('boost',remaining>0)
  text(buttons.turbo,remaining>0?(en?'Boost · ':'Turbo · ')+(remaining/1000).toFixed(1)+' s':focus.energy>=100?(en?'Boost ready':'Turbo bereit'):
    Math.floor(focus.energy)+' %'+(focus.wind?(en?' · Draft +':' · Wind +')+focus.wind+'%':''))
  const crop=$('crop')
  crop.disabled=blocked
  crop.classList.toggle('now',hot&&!blocked)
  crop.classList.toggle('bad',kick||stun)
  crop.classList.toggle('rest',group.rest&&!kick&&!stun)
  const struck=age(now,focus.lastHitAt)<270
  text(buttons.crop,stun?'Aus dem Takt':kick?'Austritt!':struck?'+'+(focus.bonusAt===focus.lastHitAt?2:1)+' Tempo':
    group.done?'Ausreiten':group.rest?'Pause':(group.index+1)+' / '+group.count)
  const obstacle=state.hurdles[focus.nextHurdle], jump=$('jump')
  const toFence=obstacle-focus.distance, ms=timeToFence(focus,now,obstacle)
  const available=!blocked&&age(now,focus.jumpAt)>=state.jump.cooldown
  const takeOff=available&&clearsJump(ms)
  const cleared=age(now,focus.clearAt)<1100
  const crash=age(now,focus.crashAt)<800
  jump.disabled=!available
  jump.classList.toggle('now',takeOff)
  jump.classList.toggle('near',ms<1900)
  const approaching=available&&(takeOff||group.rest&&ms<1650&&ms>=state.jump.late)
  text(buttons.jump,cleared?jumpLabels[focus.jumpGrade]:crash?(en?'Missed!':'Gerissen!'):age(now,focus.jumpAt)<state.jump.duration?(en?'Airborne':'In der Luft'):
    takeOff?(en?'Jump!':'Spring!'):obstacle!=null?Math.max(0,Math.ceil(toFence))+' m':focus.cleared+' / '+state.hurdles.length)
  visible(jumpCue,approaching)
  if(approaching){
    const grade=takeOff&&jumpGrade(ms)
    text($('jumpBinding'),takeOff?$('jumpKey').textContent:'')
    text($('jumpLabel'),takeOff?(en?' · Jump!':' · Spring!'):(en?'Hurdle · ':'Hürde · ')+Math.ceil(toFence)+' m')
    if(takeOff)jumpCue.style.setProperty('--pin',jumpPosition(ms))
    jumpCue.classList.toggle('sweet',grade==='perfect')
    jumpCue.classList.toggle('risk',grade==='risk')
    jumpCue.classList.toggle('now',takeOff)
  }
  for(const side of sideButtons){
    const target=state.players.find(p=>p.id===focus[side+'Id'])
    const protectedNow=target&&(target.incoming||Math.max(target.turboUntil,target.shieldUntil)>now)
    const defend=focus.incoming?.side===side
    const phase=defend&&defensePhase(focus.incoming,now)
    $(side).classList.toggle('warn',defend)
    $(side).classList.toggle('opponent',!!target)
    $(side).classList.toggle('parry',phase==='parry'||phase==='counter')
    $(side).disabled=blocked||(focus.incoming?!defend||focus.incoming.tried:
      !focus.strikes||age(now,focus.attackAt)<900||!target||!!protectedNow)
    text(buttons[side],defend?defenseLabels[phase]:
      !focus.strikes?'Verbraucht':!target?'–':protectedNow?'Geschützt':focus.strikes+'× '+target.name)
  }
}

// Keep the scale fixed when a side warning and a jump compete for the same cue.
function fenceFeedback(focus,now,victim){
  const warning=focus.incoming
  const parried=age(now,focus.parryAt)<650
  const counter=parried&&focus.counterAt===focus.parryAt
  const playing=!$('actions').hidden
  const near=timeToFence(focus,now,state.hurdles[focus.nextHurdle])<1650
  if(playing&&near&&(warning||parried||victim||age(now,focus.stunAt)<800))
    duelFence=focus.nextHurdle

  const landed=victim&&age(now,victim.stunAt)<650
  const side=warning?.side||(parried&&parriedSide)||(landed&&(victim.lane<focus.lane?'left':'right'))
  visible(guardCue,!jumpCue.hidden&&!!side)
  if(!guardCue.hidden){
    const phase=warning?defensePhase(warning,now):'done'
    guardCue.classList.toggle('right',side==='right')
    if(guardCue.dataset.phase!==phase)guardCue.dataset.phase=phase
    text(guardCue.querySelector('kbd span'),warning?$(side).querySelector('kbd').textContent:'✓')
    text(guardCue.querySelector('strong'),warning?defenseLabels[phase]:
      counter?(en?'Countered':'Gekontert'):parried?(en?'Parried':'Pariert'):(en?'Hit!':'Treffer!'))
  }
  if(!playing||duelFence==null||warning)return ''
  if(duelFence===focus.nextHurdle-1&&age(now,focus.clearAt)<420){
    return jumpLabels[focus.jumpGrade]+(focus.jumpGrade==='risk'?'':jumpGain)
  }
  if(duelFence===focus.nextHurdle&&parried&&parriedSide){
    const direction=parriedSide==='left'?(en?'Left':'Links'):(en?'Right':'Rechts')
    return direction+(counter?(en?' countered':' gekontert'):(en?' parried':' pariert'))
  }
  return ''
}

function overlay(focus,now,{elapsed,hot,approach}){
  const reaction=state.reaction
  const fan=age(now,reaction?.at)<1550&&state.players.find(p=>p.id===reaction.id)
  visible($('reaction'),!!fan)
  if(fan)text($('reaction'),reactions[reaction.kind]+'  '+fan.name)
  const finale=focus.distance>=state.trackLength-150&&focus.finishAt==null
  visible($('sprint'),finale)
  if(finale){
    const distance=state.players[focus.lane].distance
    const rival=state.players.filter(q=>!q.dnf&&q.id!==focus.id&&q.finishAt==null)
      .sort((a,b)=>Math.abs(a.distance-distance)-Math.abs(b.distance-distance))[0]
    const gap=rival?Math.round((rival.distance-distance)*10)/10:0
    text($('sprintLabel'),(en?'Final sprint':'Endspurt')+(rival?' · ':'!'))
    text($('sprintName'),rival?.name??'')
    text($('sprintGap'),rival?' '+(gap>0?'+':'')+gap.toFixed(1)+' m':'')
  }
  text($('rank'),String(focus.liveRank))
  text($('field'),' / '+state.players.length)
  text($('speed'),String(Math.round(Math.max(0,focus.speed)*3.6)))
  text($('level'),'Stufe '+focus.level)
  const boost=focus.turboUntil-now
  const charge=Math.floor(boost>0?boost/40:focus.energy)
  text($('chargeValue'),boost>0?(boost/1000).toFixed(1)+' s':charge+' %')
  $('chargeValue').closest('.pace').style.setProperty('--charge',charge+'%')
  const metres=watchList.length?state.players[focus.lane].distance:focus.distance
  text($('metres'),Math.floor(metres)+' / '+state.trackLength+' m')
  const count=Math.ceil(-elapsed/state.interval)
  visible($('count'),elapsed<state.interval*.4)
  text($('count'),count>4?(en?'Ready':'Bereit'):count>0?String(count):en?'Go!':'Los!')
  $('count').classList.toggle('prepare',count>4)
  const beats=state.beats
  // Keep the last lamp visible for the impact before showing the next run.
  const showLast=nextBeat>0&&elapsed-beats[nextBeat-1]<state.interval*.36
  const slot=showLast?nextBeat-1:nextBeat
  const group=phraseAt(beats,slot)
  group.done=slot===beats.length
  group.rest=group.done||slot>0&&group.index===0&&beats[slot]-elapsed>state.interval
  for(let i=0;i<lamps.length;i++){
    const n=group.first+i
    visible(lamps[i],!group.done&&i<group.count)
    lamps[i].classList.toggle('lit',n<=focus.lastBeat&&n>focus.lastBeat-focus.combo)
    lamps[i].classList.toggle('beat',n===nextBeat&&hot)
  }
  text($('phrase'),group.done?(en?'Home stretch':'Zielgerade'):group.rest?(en?'Rest':'Pause'):60000/state.interval+' BPM')
  text($('chain'),group.rest&&!group.done?(en?'Next ':'Dann ')+group.count+'×':focus.combo?(en?'Streak ×':'Serie ×')+focus.combo:group.done?'':group.count===10?'Finale':group.count+'×')
  $('pulse').style.visibility=globalThis.lcPersonal?.pulse===false?'hidden':''
  $('pulse').classList.toggle('fire',focus.combo>=8||group.count===10)
  $('pulse').classList.toggle('rest',group.rest)
  $('pulse').style.setProperty('--approach',approach)
  controls(focus,now,hot,group)
  const cue=$('cue'),kick=age(now,focus.kickAt)<600,stun=age(now,focus.stunAt)<800
  const hit=age(now,focus.lastHitAt)<285
  const extra=age(now,focus.bonusAt)<390
  const warning=focus.incoming
  const replayMs=watchList.length?1650:980
  const victim=state.players.find(q=>q.attackedBy===focus.id&&age(now,q.stunAt)<replayMs)
  const result=fenceFeedback(focus,now,victim)
  const message=warning?(warning.side==='left'?'◀ ':'▶ ')+defenseLabels[defensePhase(warning,now)]:
    result&&!kick&&!stun?result:
    age(now,focus.parryAt)<650?focus.parryAt===focus.counterAt?'Nicht mit mir!':'Pariert!':
    stun?'Getroffen!':kick?focus.crashAt===focus.kickAt?'Hürde gerissen!':focus.restMiss?'Pause verpasst!':verdict(focus.offset):
    extra?'Serie! +2':hit&&focus.lastBeat===0&&Math.abs(focus.offset)<=state.perfect?'Raketenstart!':hit?verdict(focus.offset):''
  visible(cue,!!message&&elapsed>370&&focus.finishAt==null&&$('jumpCue').hidden)
  text(cue,message)
  cue.classList.toggle('fence-result',!!result&&!kick&&!stun)
  cue.classList.toggle('bad',stun||kick||warning?.at-now>350)
  cue.classList.toggle('ready',!kick&&!stun&&(extra||hit&&Math.abs(focus.offset)<=state.perfect))

  // Once superseded, never resume a cut-in halfway through the jump.
  const target=age(now,focus.stunAt)<replayMs?focus:victim||
    (watchList.length&&state.players.find(q=>age(now,q.stunAt)<replayMs))
  if(target&&!watchList.length&&(!jumpCue.hidden||duelFence===focus.nextHurdle))
    skippedImpact=target.stunAt
  const attacker=target&&(watchList.length||target.stunAt!==skippedImpact)&&state.players.find(p=>p.id===target.attackedBy)
  const crash=watchList.length&&state.players.find(q=>age(now,q.crashAt)<replayMs)
  visible($('impact'),!!attacker||!!crash)
  if(attacker){
    const side=target.lane<attacker.lane?'left':'right'
    $('impact').classList.toggle('flip',side==='right')
    text(impactLabel,side==='right'?attacker.name+' → '+target.name:target.name+' ← '+attacker.name)
    const source={...attacker,attackSide:side},ms=age(now,target.stunAt)*980/replayMs
    if(track.replay)track.replay(impactCanvas,target,ms,source)
    else replay(impactCanvas,source,target,ms)
  }else if(crash){
    text(impactLabel,crash.name+' · '+(en?'Replay':'Zeitlupe'))
    const progress=age(now,crash.crashAt)/replayMs
    if(track.replay)track.replay(impactCanvas,crash,progress*980)
    else replayFence(impactCanvas,crash,progress)
  }
}
let lastDraw=0,lastFrame=0,frameMs=1000/60
function render(t){
  requestAnimationFrame(render)
  if(!state||document.hidden||!state.players.length)return
  pollPad()
  if(trainer.dialog.open){
    trainer.draw(t,jumpBinding())
    return
  }
  const active=state.phase==='race'||state.phase==='countdown'
  // rAF supplies the previous refresh timestamp. Aim at the upcoming
  // presentation, without letting a dropped frame advance the beat clock.
  const span=t-lastFrame
  lastFrame=t
  if(span>=4&&span<=35)frameMs+=(span-frameMs)*.15
  const display=performance.now()+Math.min(12,frameMs/2)
  if(practice!==null){
    const delta=display-practice
    const slot=Math.round(delta/state.interval)*state.interval
    const i=state.beats.indexOf(slot)
    const label=i<0?(slot<=0?'♫ Bereit':'♫ Pause'):'♫ '+(phraseAt(state.beats,i).index+1)+' / '+phraseAt(state.beats,i).count
    text($('listen').firstElementChild,label)
    $('listen').classList.toggle('tick',i>=0&&beatCue(delta,slot,state.interval).hot)
  }
  if(!active&&t-lastDraw<50)return
  lastDraw=t
  // Predict only the fraction between snapshots. A connection outage must
  // never create a second, local race or invent a finish.
  const elapsed=active?display-origin:state.startAt==null?-3000:state.now-state.startAt
  const dt=Math.max(0,Math.min(active?105:Infinity,active?elapsed+state.startAt-state.now:t-received))
  const now=state.now+dt
  const frame={...state,players:state.players.map(p=>state.phase!=='race'?{...p}:{...p,
    speed:pace(p,now),distance:Math.min(state.trackLength,distanceAfter(p,state.now,dt))})}
  const focus=frame.players.find(p=>p.id===focusId)??frame.players[0]
  if(active){
    // The leading hoof plants at 1/3 of the stride. Only the followed horse
    // uses the beat clock. Other lanes retain their individual cadences.
    focus.stride=((Math.max(0,elapsed)%state.interval)/state.interval+1/3)%1
    if(focus.id===id&&localStroke&&display-localStroke.time<600&&focus.attackAt===localStroke.attack){
      focus.swingAge=display-localStroke.time
      focus.pending=focus.lastHitAt===localStroke.hit&&focus.missAt===localStroke.miss
    }
  }
  while(nextBeat<state.beats.length&&elapsed>state.beats[nextBeat]+state.window)nextBeat++
  const cue=beatCue(elapsed,state.beats[nextBeat],state.interval)
  track.draw(frame,focus,now,nextBeat,cue.hot,cue)
  if(active)overlay(focus,now,cue)
}
requestAnimationFrame(render)

function connect(){
  if(!party||stopping)return
  clearTimeout(retryTimer)
  const ws=socket=party.gameSocket(window)
  const timeout=setTimeout(()=>ws.close(),7500)
  ws.onmessage=({data})=>{
    if(socket!==ws||stopping)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){
      clearTimeout(timeout)
      id=msg.id
      sentPortrait=undefined
      live=true
      retry=0
      notice('')
    }else if(msg.type==='state')snapshot(msg.state)
    else if(msg.type==='rehearsed')timing.confirm(msg,performance.now())
    else if(msg.type==='error')notice(msg.message,2300)
  }
  ws.onclose=({code})=>{
    clearTimeout(timeout)
    if(socket!==ws||stopping)return
    live=false
    if(padDialog.open)padDialog.close()
    if(trainer.dialog.open)trainer.dialog.close()
    if(practice!==null)stopPractice()
    timing.reset()
    $('start').disabled=true
    $('course').disabled=true
    if(code>=4001&&code<=4004){
      stopping=true
      notice(code===4002?'Das Rennen ist in einem anderen Tab aktiv.':'Rennen geschlossen. Zurück zur Party-Lobby.')
    }else{
      notice('Verbindung unterbrochen · Neuer Versuch …')
      retryTimer=setTimeout(connect,Math.min(3000,350*2**Math.min(4,retry++)))
    }
  }
}
window.addEventListener('pagehide',()=>{
  stopSampling?.()
  stopSampling=null
  timing.reset()
  stopPractice()
  music.close()
  stopping=true
  clearTimeout(retryTimer)
  socket?.close()
})
window.addEventListener('pageshow',({persisted})=>{ if(persisted){stopping=false;connect()} })
connect()

parent.PARTY?.tv?.(window,()=>state,(p,cut)=>{if(cut&&watchList.includes(p))follow(p)})
