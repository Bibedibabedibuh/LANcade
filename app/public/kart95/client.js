import {aimItem,blinkItem} from './item-input.js'
import {cupScreen} from './cup-results.js'
import {canPick,voteScreen} from './course-vote.js'
import {selectableCourse,selectableCup,cupBoardMs,victoryMs,seriesDefaults,seriesMax} from './track.js'
import {celebratePodium} from './festivities.js'
import {roomMenu} from '../room-menu.js'
import {botControls,botSeat} from '../bot-controls.js'
import {weatherNames,climates,paintWeather} from './weather.js'
import {raceHud,statusStrip} from './hud.js'
import {englishHud} from './hud-language.js'
import {raceExtras,battleRequirement} from './track.js'
import {startSignal} from './guide.js'
import {threats,closestDuel,liveDriver} from './race-feedback.js'
import {defenseKeyName,driftMarker,kartNames,rankLayout} from './action-feedback.js'
import {spectatorCamera,victoryCamera} from './spectator-camera.js'
import {raceTimeline,finishDrive} from './prediction.js'
import {networkMeter,networkLines} from './network-info.js'
import {speedCamera} from './camera.js'
import {gameReport,statistics} from '../ceremony.js'
import {selections,portrait} from './selection.js'
import {clockText as time,displayTime,clockLimit,raceTime,allItems,deluxeItems,itemEnabled,toggleItem,classicItems,classicOrder,stolenIcon,course,tracks,cupFor,courseInCup,lanCupOrder,setExpansions,packs,items,colors,angle,LEFT,RIGHT,GAS,BRAKE,FIRE,BACK,REVERSE,DRIFT} from './track.js'
import {mapView,view,preloadArt,itemSprite,artImage} from './view.js'
import {icon,itemBadge,loadItemSheet,loadInventoryArt} from './icons.js'
loadInventoryArt()
import {kartAudio} from './audio.js'
const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const podium=gameReport('Super Kart ’95')
const graphics=$('graphics')
try{
  const saved=localStorage.getItem('kart95.graphics')
  if(['classic','enhanced','deluxe','ultra'].includes(saved))graphics.value=saved
}catch{}
graphics.onchange=()=>{try{localStorage.setItem('kart95.graphics',graphics.value)}catch{}}
const flags={left:LEFT,right:RIGHT,gas:GAS,brake:BRAKE,reverse:REVERSE,forward:256,down:512,drift:DRIFT,fire:FIRE,back:BACK}
const keys=new Set()
let usingPad=false,heldPadKey='',itemKeys
let ws,id,state,road,draw,previous,stopped=false,seq=0,lastKeys=0,lastSent=0
let manual=false,cutAt=0,opponent,watchList,intermission,follow,zoom=.5,zoomTarget=.5,gamepad=new Set(),bindings,noticeTimer,mask=classicItems
let audio,motor,volume,muted=false,beat=-1
const soundtrack=kartAudio()
let record,trace=[],saved=false
const send=msg=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
const mine=()=>state?.players.find(p=>p.id===id)
let feedbackFloor=-Infinity
const spectator=()=>!mine()||mine().eliminated||mine().dnf||mine().finish!=null||mine().duelAge!=null
const gpFinish=p=>p?.winAge<180||p?.rollAge<105||p?.gpAge!=null&&p.gpAge<240
const profile=()=>spectator()?'kart95Watch':'kart95'
const playing=()=>state?.phase==='running'&&!state.next
const net=networkMeter(),netInfo=$('networkInfo')
const netHelp=netInfo.title
function networkLanguage(){
  const en=englishHud()
  netInfo.title=en?'Response measures the time from sending an input to its confirmation. P95 covers 95% of the last 60 confirmed inputs. Superseded inputs were confirmed with a newer one. The send queue is local to this device.':netHelp+' P95 zeigt die Zeit, in der 95 % der letzten 60 Eingaben bestätigt wurden.'
}
networkLanguage()
addEventListener('lancadelanguage',networkLanguage)
let synced=false,nextNetDraw=0
const showNet=new URLSearchParams(location.search).get('net')==='1'
function netFrame(now){
  if(!showNet||!playing()||!synced)return
  const role=spectator()?'watch':state.tick<0?'start':'driver'
  net.frame(mine()?.seq,now,role)
}
function paintNetwork(now){
  if(!showNet||now<nextNetDraw)return
  nextNetDraw=now+32
  const sample=net.sample(now,ws?.bufferedAmount??0)
  netInfo.classList.toggle('delayed',['Verzögert','Keine Daten','Sendestau','Getrennt'].includes(sample.status))
  text(netInfo,networkLines(sample,state.hostId===id,englishHud()))
}
function tone(freq,duration=.11,level=.045,type='square',channel='effects'){
  if(globalThis.LANcadeAudio?.[channel]===false)return
  if(!audio||muted)return
  const o=audio.createOscillator(),v=audio.createGain()
  o.type=type;o.frequency.value=freq
  o.connect(v).connect(audio.destination)
  v.gain.setValueAtTime(level,audio.currentTime);v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration)
  o.start();o.stop(audio.currentTime+duration)
}
function unlock(){
  if(!audio&&window.AudioContext){
    audio=new AudioContext();volume=audio.createGain();motor=audio.createOscillator()
    soundtrack.unlock(audio)
    motor.type='triangle';volume.gain.value=0;motor.connect(volume).connect(audio.destination);motor.start()
  }
  if(audio?.state==='suspended')audio.resume().catch(()=>{})
}
window.addEventListener('lancaderoommusic',({detail})=>{if(detail)unlock()})
function music(p){
  if(!audio||muted)return
  if(soundtrack.active){volume.gain.value=0;return}
  motor.frequency.value=55+p.v*3.1+(p.drift?32:0)
  volume.gain.value=globalThis.LANcadeAudio?.effects===false?0:.036
  const n=Math.floor(state.tick/8)
  if(beat!==n&&n>=0){
    beat=n
    const base=[55,65,73,49][Math.floor(n/8)%4]
    tone(base*(n%2?2:1),.18,.023,'triangle','music')
    if(n%4===0)tone(47,.09,.04,'sine','music')
    if(n%4===2||p.lap===state.settings.laps-1)tone(base*[4,6,8,9,8,6,5,4][n%8],.08,.009,'square','music')
  }
}
$('sound').onclick=$('setupSound').onclick=()=>{
  unlock();muted=!muted;soundtrack.mute(muted)
  for(const key of ['sound','setupSound'])$(key).textContent=muted?'Ton aus':'Ton an'
  if(volume)volume.gain.value=0
}
function notice(msg){
  clearTimeout(noticeTimer);$('notice').textContent=msg
  if(msg)noticeTimer=setTimeout(()=>notice(''),3000)
}
function text(el,value){if(el.textContent!==value)el.textContent=value}
function loadKeys(){
  bindings={kart95:party.keys.padLayout('kart95'),kart95Watch:party.keys.padLayout('kart95Watch')}
  const labels=(action,pad)=> (pad?party.keys.padLabel('kart95',action):party.keys.label('kart95',action))
    .split(' / ').map(defenseKeyName)
  itemKeys={keyboard:new Map(),pad:new Map()}
  for(const action of ['fire','back']){
    const keyboard=labels(action,false),pad=labels(action,true)
    party.keys.codes('kart95',action).forEach((code,i)=>itemKeys.keyboard.set(code,keyboard[i]))
    bindings.kart95[action].forEach((code,i)=>itemKeys.pad.set(code,pad[i]))
  }
  const key=k=>party.keys.label('kart95',k).split(' / ')[0]
  $('controls').textContent=key('gas')+' Gas · '+key('brake')+' Bremse · '+key('reverse')+' Rückwärts · '+key('left')+' / '+key('right')+' Lenken · '+key('drift')+' Sprung und Drift · '+key('fire')+' Item · '+key('forward')+' / '+key('down')+' Wurfrichtung · '+key('back')+' Rückwurf · '+key('camera')+' Kamera · Mausrad Zoom'
}
function defenseKey(){
  // For release, show the physical control, even when W/S changed the
  // transmitted throw direction or the second binding was used.
  for(const code of keys)if(itemKeys.keyboard.has(code))return itemKeys.keyboard.get(code)
  return heldPadKey||(usingPad?itemKeys.pad:itemKeys.keyboard).values().next().value
}
addEventListener('lancade-keys',loadKeys)
const option=(key,value)=>send({type:'option',key,value})
const tips=['','Kurzer Temposchub.','Halten schützt hinten. Loslassen wirft vorwärts, Rückwurf legt ab.','Prallt von der Bande ab. Rückwurf legt ab. Halten schützt hinten.','Drei umlaufende Bananen. Vorwerfen oder ablegen.','Drei Schüsse mit Bandenabprall.','Verfolgt das nächste Kart. Rückwärts fliegt er geradeaus.','Drei einzeln abrufbare Schübe.','Versperrt allen vor dir kurz die Sicht. Ein Schub hilft.','Zehn Feuerbälle in sieben Sekunden.','Explodiert nach kurzer Zeit oder bei Kontakt.','Sechs Sekunden lang wiederholt Gas geben.','Verfolgt Platz eins. Mit der Hupe abwehren.','Übernimmt kurz das Steuer und rammt Gegner.','Bis zu drei Würfe mit Rückflug.','Räumt Karts und Geschosse in der Nähe weg.','Ablegen und den nächsten Fahrer fünf Sekunden schrumpfen.',
  'Halten schützt hinten. Loslassen zielt auf das nächste Kart. Zerbricht an Wänden.',
  'Hoch über Hindernisse und Lücken springen.','Vorübergehend schneller und unverwundbar.',
  'Zwei Münzen. Bis zur zehnten Münze steigt dein Höchsttempo.','Lässt ungeschützte Rivalen schleudern und schrumpfen.',
  'Stiehlt ein Item und macht dich vorübergehend unsichtbar. Karts können dich weiterhin rammen.',
  'Wachse für 7 Sekunden, werde schneller und drücke Gegner bei Kontakt platt.',
  'Lege ein falsches Fragezeichenfeld hinter dir ab. Wer darüberfährt, schleudert.',
  'Nach drei Impulsen schleudern Gegner vor dir. Im richtigen Moment springen schützt.',
  '8 Sekunden schneller. Gib die Wolke durch Rammen weiter, bevor sie dich schrumpft.']
tips.push('Durchschlägt Karts und Items bis zur Wand oder zum Abgrund.',
  'Schwebe in gerader Linie über Hindernisse. Während des Flugs kannst du nicht lenken.',
  'Schlage mit dem Schweif nach Karts und wehre Geschosse ab.',
  'Wirf das Ei nach vorn oder lege es als Rutschfalle ab.',
  'Ein springender Feuerball, der von Wänden abprallt.',
  'Zwei Bananen zum Ablegen oder Werfen.','Zwei grüne Panzer.','Zwei zielsuchende rote Panzer.','Zwei einzelne Turboschübe.')
const quickTips={2:'Sofort vorwärts werfen oder mit Rück nach hinten ablegen.',
  3:'Sofort schießen oder mit Rück ablegen. Abpraller können dich treffen.',
  17:'Folgt dem Streckenverlauf und zerbricht an Wänden.'}
let inventorySource
function inventoryArt(road){
  const url=road.art.sprites
  if(!url||url===inventorySource)return
  inventorySource=url
  const sheet=artImage(url)
  const paint=()=>{
    if(inventorySource!==url)return
    for(const k of classicOrder){
      const tile=document.createElement('canvas')
      tile.width=tile.height=20
      itemSprite(tile.getContext('2d'),road,k,2,3,16)
      $('tiles').children[k-1].firstChild.replaceWith(tile)
    }
  }
  if(sheet.naturalWidth)paint()
  else sheet.addEventListener('load',paint,{once:true})
}
const itemLabelsEn=['','Mushroom','Banana','Green shell','Triple bananas','Triple green shells','Triple red shells','Triple mushrooms','Blooper','Fire flower','Bob-omb','Golden mushroom','Spiny shell','Bullet Bill','Boomerang flower','Super horn','Mini mushroom','Red shell','Feather','Star','Coin','Lightning','Boo','Mega mushroom','Fake item tile','POW block','Thunder cloud','Yellow shell','P-balloon','Super leaf','Yoshi egg','Fireball','Double bananas','Double green shells','Double red shells','Double mushrooms']
const itemTipsEn=['','Brief speed boost.','Hold for rear protection. Release to throw forward or drop behind.',
  'Bounces off walls. Drop behind or hold for rear protection.','Three orbiting bananas to throw or drop.',
  'Three bouncing shots.','Homes in on the next kart. Travels straight backwards when fired in reverse.',
  'Three separate boosts.','Briefly blocks the view ahead of you. Boost to clear it.','Ten fireballs in seven seconds.',
  'Explodes after a short delay or on contact.','Use repeatedly for six seconds.','Targets the leader. Counter with a horn.',
  'Takes over briefly and rams opponents.','Up to three returning throws.','Clears nearby karts and projectiles.',
  'Drop to shrink the next driver for five seconds.','Hold to guard your rear. Release to home in. Breaks against walls.',
  'Jump over obstacles and gaps.','Temporary speed and invulnerability.','Gain two coins. The first ten raise top speed.',
  'Unprotected rivals spin out and shrink.','Steal an item and turn invisible. Other karts can still ram you.',
  'Grow for seven seconds, speed up and flatten opponents on contact.','Drop a fake box behind you to make opponents spin.',
  'After three pulses, karts ahead spin out. Jump at the right moment to avoid it.',
  'Eight seconds of speed. Ram someone to pass the cloud before it shrinks you.',
  'Pierces karts and items until hitting a wall or a gap.','Float straight over obstacles. You cannot steer in flight.',
  'Swipe other karts and deflect projectiles.','Throw ahead or drop as a trap.','A bouncing fireball that ricochets off walls.',
  'Two bananas to drop or throw.','Two green shells.','Two homing red shells.','Two separate boosts.']
const classicTipsEn={2:'Throw ahead or hold back to drop behind.',3:'Fire or hold back to drop. Ricochets can hit you.',17:'Follows the track and breaks against walls.'}
const catalog=$('itemGuide')
const entries=items.slice(1).map((name,i)=>{
  const row=document.createElement('div'),image=document.createElement('canvas'),title=document.createElement('strong'),effect=document.createElement('span')
  image.width=image.height=20
  image.setAttribute('aria-hidden','true')
  image.getContext('2d').drawImage(icon(i+1),0,0)
  title.textContent=englishHud()?itemLabelsEn[i+1]:name
  row.append(image,title,effect)
  catalog.append(row)
  return {row,effect}
})
function showItems(){
  let count=0
  for(const [i,b] of [...$('tiles').children].entries()){
    const on=itemEnabled(mask,i+1)
    b.title=mask===classicItems&&quickTips[i+1]||tips[i+1]
    const {row,effect}=entries[i]
    row.hidden=!on
    const hint=englishHud()?(mask===classicItems&&classicTipsEn[i+1]||itemTipsEn[i+1]):b.title
    if(effect.textContent!==hint)effect.textContent=hint
    if(on)count++
    b.setAttribute('aria-pressed',String(on))
  }
  catalog.hidden=!count
  $('active').textContent=count+' / '+(items.length-1)
  $('items').textContent='Items · '+count+' / '+(items.length-1)
}
function selectItems(bits){
  if(id!==state.hostId||state.phase!=='lobby')return
  mask=bits;showItems();option('enabled',bits)
}
for(let k=1;k<items.length;k++){
  const b=document.createElement('button')
  b.append(icon(k),items[k]);b.title=tips[k]
  b.onfocus=b.onpointerenter=()=>text($('help'),b.title)
  b.onclick=()=>selectItems(toggleItem(mask,k))
  $('tiles').append(b)
}
$('items').onclick=()=>$('inventory').showModal()
$('done').onclick=()=>$('inventory').close()
$('all').onclick=()=>selectItems(allItems)
$('classicItems').onclick=()=>selectItems(classicItems)
$('deluxeItems').onclick=()=>selectItems(deluxeItems)
$('none').onclick=()=>selectItems(0)
$('balloons').onchange=e=>option('balloons',e.target.value==='true')
$('world').onchange=e=>option('pack',e.target.value)
$('field').onchange=e=>option('extendedDrivers',e.target.value==='extended')
$('preset').onchange=e=>option('preset',e.target.value)
const weatherOptions=list=>list.map(key=>new Option(weatherNames[key],key))
$('weather').replaceChildren(...weatherOptions(Object.keys(weatherNames).filter(k=>k!=='inherit')))
$('weather').onchange=e=>option('weather',e.target.value)
$('localSky').onchange=e=>option('localSky',{track:Number($('skyTrack').value),sky:e.target.value})
let pickAfterRace=false,skyCourse
function weatherMenu(){
  const s=state.settings,select=$('skyTrack'),local=$('localSky')
  if(!select.options.length||skyCourse!==s.track){
    select.replaceChildren(...tracks.flatMap((t,i)=>{
      if(!selectableCourse(i))return []
      const duplicate=tracks.some((other,j)=>selectableCourse(j)&&other!==t&&other.name===t.name)
      const pack=packs.find(p=>p.id===cupFor(i).pack)
      return new Option(t.name+(duplicate||t.arena?' · '+pack.name:''),i)
    }))
    select.value=skyCourse=s.track
  }
  const i=Number(select.value),course=tracks[i]
  if(local.dataset.course!==course?.key){
    local.replaceChildren(...weatherOptions(['inherit',...climates(course)]))
    local.dataset.course=course?.key
  }
  local.value=s.skies?.[i]??'inherit'
  $('weather').value=s.weather||'clear'
  local.disabled=$('weather').disabled=id!==state.hostId
}
$('skyTrack').onchange=weatherMenu
// Speed visuals follow the local graphics preference. Leave the legacy network flag at its default.
const switches=Object.keys(raceExtras).filter(key=>key!=='speedFx')
const extraRules=document.createElement('div')
extraRules.className='extraRules'
$('driftTurbo').parentNode.after(extraRules)
extraRules.append(...switches.map(k=>$(k).parentNode))
const {updateSelections,installGuests,chooseNextCourse}=selections(send)
$('seriesCount').replaceChildren(...Array.from({length:seriesMax-1},(_,i)=>new Option(i+2,i+2)))
for(const key of Object.keys(seriesDefaults)){
  $(key).onchange=e=>option(key,key==='seriesCount'?Number(e.target.value):e.target.value)
}
for(const key of ['mode','format','compactKnockout','cc','laps','mirror','coinLine','driftTurbo',...switches]){
  $(key).onchange=e=>option(key,e.target.type==='checkbox'?e.target.checked:key==='mode'?e.target.value:Number(e.target.value))
}
for(const action of ['add','remove','fill','clear']){
  $(action).onclick=()=>send({type:'bot',action})
}

$('start').onclick=()=>send({type:'start'})
const kartDefaults={...Object.fromEntries(switches.map(key=>[key,raceExtras[key]])),format:0,mode:'race',compactKnockout:false,...seriesDefaults,track:0,extendedDrivers:true,preset:'custom',cc:1,laps:3,
  enabled:classicItems,mirror:false,coinLine:false,driftTurbo:true,balloons:false,weather:'clear'}
$('driver').closest('section').classList.add('room-choice')
const kartMenu=roomMenu({
  root:$('setup'),start:$('start'),guide:[catalog],
  side:$('mode').closest('section'),
  game:[$('mode').parentNode,$('format').parentNode,$('compactKnockout').parentNode,$('seriesCount').parentNode,$('seriesPick').parentNode,$('seriesPack').parentNode,
    $('world').parentNode,$('track'),$('preview').parentNode,$('summary'),$('cc').parentNode,$('weather').parentNode,
    $('field').parentNode,$('fieldHint')],
  rules:[$('preset').parentNode,$('mirror').parentNode,$('coinLine').parentNode,$('driftTurbo').parentNode,extraRules,$('skyTrack').parentNode,$('items')],
  players:[$('botControls'),$('count').parentNode,$('players'),$('clear')],
  settings:{defaults:()=>kartDefaults,apply(values,now){
    for(const key of Object.keys(kartDefaults)){
      if(state.session&&['mode','format','compactKnockout'].includes(key)||values.preset!=='custom'&&['cc','laps','enabled','mirror','coinLine','driftTurbo','balloons',...switches].includes(key))continue
      const value=typeof values[key]===typeof kartDefaults[key]?values[key]:kartDefaults[key]
      if(value!==now[key]||key==='track'||values.preset!==now.preset)option(key,value)
    }
    for(const track of new Set([...Object.keys(now.skies||{}),...Object.keys(values.skies||{})])){
      option('localSky',{track:+track,sky:values.skies?.[track]||'inherit'})
    }
  }}
})
$('skyTrack').parentNode.dataset.tip='Wetter und Tageszeit für diese Strecke. Die Liste zeigt nur freigegebene Kombinationen.'
$('weather').parentNode.dataset.tip='Gilt für alle Strecken. Gesperrte Effekte entfallen auf der jeweiligen Strecke.'
$('cc').parentNode.dataset.tip='Klasse und Rundenzahl oder Wertung der Arena.'
$('preset').parentNode.dataset.tip='Ein Regelpaket stellt Klasse, Runden, Turbo und Items gemeinsam ein.'
function setup(){
  const {settings:s,players}=state,boss=id===state.hostId,trial=s.mode==='trial'
  weatherMenu()
  const bot=players.filter(p=>p.bot!=null).length
  const field=$('field'),world=$('world')
  const pack=cupFor(s.track).pack
  field.disabled=!boss||field.options[1].hidden
  field.options[0].disabled=players.length-bot>8
  field.value=s.extendedDrivers?'extended':'original'
  $('fieldHint').textContent=field.options[0].disabled?'Für Original dürfen höchstens acht Menschen im Raum sein.':
    s.extendedDrivers?'„Original“ ersetzt Gastfahrer und Varianten durch Stammfahrer und begrenzt das Feld auf acht Karts.':
    'Die acht Stammfahrer stehen jeweils einmal zur Verfügung.'
  $('preset').disabled=!boss
  $('preset').value=s.preset
  for(const opt of world.options)opt.disabled=!packs.find(p=>p.id===opt.value).cups.some(c=>selectableCup(c)&&!!c.arena===(s.mode==='arena'))
  world.value=pack
  world.disabled=!boss||world.options.length<2
  for(const key of ['mode','format','compactKnockout','cc','laps','mirror','coinLine','driftTurbo',...switches]){
    const el=$(key)
    el.disabled=!boss||key==='mode'&&state.session
    if(el.type==='checkbox')el.checked=s[key]
    else el.value=s[key]??0
  }
  $('mode').querySelector('[value=arena]').hidden=state.session||!tracks.some(t=>t.arena)
  const series=s.mode==='series',random=series&&s.seriesPick==='random'
  for(const key of Object.keys(seriesDefaults)){
    const el=$(key)
    el.value=s[key]??seriesDefaults[key]
    el.disabled=!boss
    el.parentNode.hidden=!series||key==='seriesPack'&&!random
  }
  world.parentNode.hidden=$('track').hidden=$('preview').parentNode.hidden=series&&s.seriesPick!=='host'
  $('coinLine').parentNode.hidden=trial||s.mode==='arena'
  $('format').parentNode.hidden=s.mode!=='race'||state.session
  $('compactKnockout').parentNode.hidden=$('format').parentNode.hidden||s.format!==1
  for(const key of switches)$(key).parentNode.hidden=trial&&key!=='driftSounds'||s.mode==='arena'&&['gapItems','bonusAwards'].includes(key)
  $('laps').hidden=s.mode==='arena'||s.mode==='race'&&s.format===1
  $('balloons').hidden=s.mode!=='arena'
  $('balloons').value=String(!!s.balloons)
  $('balloons').disabled=!boss
  const starters=players.filter(p=>p.online).length
  const requirement=battleRequirement(s,starters)
  $('mode').querySelector('[value=trial]').disabled=players.length-bot>1
  updateSelections(s,mine(),boss,players)
  $('start').hidden=!boss;$('start').disabled=!boss||!!requirement
  kartMenu.update(boss,{coinLine:false,format:0,compactKnockout:false,...Object.fromEntries(switches.map(k=>[k,false])),...s},players.length+'/'+state.max,requirement)
  $('botControls').hidden=!boss||trial
  botControls($('botBar'),{host:boss&&!trial,count:bot,limit:state.max-players.length+bot,
    clearButton:$('clear'),addButton:$('add'),removeButton:$('remove'),fillButton:$('fill')})
  $('clear').hidden=!boss||trial
  $('clear').disabled=!bot
  $('count').textContent=players.length+' / '+state.max
  $('players').replaceChildren()
  players.forEach((p,i)=>{
    const row=document.createElement('div'),num=document.createElement('b'),name=document.createElement('span')
    if(p.bot==null)row.dataset.roomPlayer=p.id
    num.textContent=i+1;num.style.background=p.team?['','#ff635c','#53caff','#7af356'][p.team]:colors[i]
    name.textContent=p.name+(p.id===id?' · Du':'')
    name.translate=false;row.append(num,name);$('players').append(row)
    if(p.team)row.append(Object.assign(document.createElement('small'),{textContent:'Team '+p.team}))
    if(p.bot!=null)botSeat(row,{host:boss&&!trial,name:p.name,level:p.bot,
      change:level=>send({type:'bot',action:'level',id:p.id,level}),
      remove:()=>send({type:'bot',action:'remove',id:p.id})})
  })
  mask=s.enabled;showItems()
  $('items').disabled=trial
  for(const el of [...$('tiles').children,$('all'),$('classicItems'),$('deluxeItems'),$('none')])el.disabled=!boss
  const preview=course(s.track,s.mirror,s.mode)
  preloadArt(preview.art)
  inventoryArt(preview)
  mapView($('preview').getContext('2d'),preview)
  const balloons=preview.arena&&s.balloons
  $('distance').textContent=balloons?'3 Ballons':preview.arena?'90 Sekunden':Math.round(preview.length)+' m'
  $('course').textContent=preview.name
  $('variant').textContent=packs.find(p=>p.id===pack).name+' · '+(s.mirror?'Mirror':'Normal')
  $('summary').textContent=series?s.seriesCount+' Rennen · '+(s.laps===1?'1 Runde':s.laps+' Runden')+' pro Rennen · Gesamtwertung nach Punkten. '+
    (random?'Jede Strecke kommt einmal dran, bevor sich die Auswahl wiederholt.':s.seriesPick==='vote'?
      'Vor jedem Rennen bleiben 30 Sekunden. Jeder Vorschlag ist ein Los. „Bin offen“ zählt als Antwort ohne Los.':
      'Der Host wählt nach jedem Rennen die nächste Strecke.'):
    s.mode==='race'&&s.format?(requirement||(s.format===1?
    s.compactKnockout&&starters>=8?
      'Nach 20 Sekunden und dann alle 15 Sekunden scheiden die letzten zwei Karts aus. Ab fünf verbleibenden Karts trifft es nur noch das letzte.':
      (s.compactKnockout?'Unter acht Startern gilt die normale Regel. ':'')+'Nach 20 Sekunden scheidet das letzte Kart aus, danach alle 15 Sekunden. Wer übrig bleibt, gewinnt.':
    s.format+' Teams · Reihum zugeteilt. Platzierungs- und Bonuspunkte zählen gemeinsam. Kein Eigenbeschuss oder Itemtausch.')):balloons?requirement||'Jeder Treffer kostet einen Ballon. Das letzte Kart mit Ballons gewinnt.':preview.arena?'90 Sekunden · Jeder Treffer zählt. Sammle Items und triff die anderen Karts.':trial?'Solo mit persönlichem Ghost · ohne Items und Punkte':s.mode==='cup'?
    cupFor(s.track).tracks.map(t=>t.name).join(' → '):'Münzen erhöhen dein Tempo. Halte die Sprungtaste in der Kurve zum Driften.'
}
function cycle(dir){
  if(!spectator()||!playing()||gpFinish(mine()))return
  const list=state.players.filter(liveDriver)
  manual=true
  follow=list[(Math.max(0,list.findIndex(p=>p.id===follow))+dir+list.length)%list.length]?.id
}
$('follow').onchange=()=>{
  const driver=state.players.find(p=>p.n===Number($('follow').value)&&liveDriver(p))
  if(driver){manual=true;follow=driver.id}
  $('follow').blur()
}
$('autoDuel').onclick=()=>{manual=false;cutAt=0;director.reset()}
const director=spectatorCamera()
const reducedMotion=globalThis.LANcadeMotion
let tvEnabled=!reducedMotion.matches
function setTV(enabled){
  tvEnabled=enabled
  director.reset()
  $('tvCamera').setAttribute('aria-pressed',String(enabled))
}
setTV(tvEnabled)
reducedMotion.addEventListener('change',()=>setTV(!reducedMotion.matches))
$('tvCamera').onclick=()=>setTV(!tvEnabled)
function watchDriver(players,now,cinema,tick){
  const active=players.filter(liveDriver)
  const current=active.find(p=>p.id===follow)
  if(current&&manual)return current
  manual=false
  if(state.cut&&active.length){
    const safe=state.cut.active-state.cut.count
    const firstOut=active.find(p=>p.rank===safe+1)
    const lastSafe=active.find(p=>p.rank===safe)
    // Keep the camera on the same pair when the two exchange positions.
    const target=firstOut&&current===lastSafe?lastSafe:firstOut||lastSafe||active[0]
    opponent=(target===firstOut?lastSafe:firstOut)?.id
    return target
  }
  if(current&&(cinema?!director.due(tick):now<cutAt)&&(!opponent||active.some(p=>p.id===opponent)))return current
  if(!state.settings.preset||road.arena)return current||active.sort((a,b)=>a.rank-b.rank)[0]||players[0]
  const {driver,rival}=closestDuel(active)
  opponent=rival?.id
  cutAt=now+3600
  return driver||players[0]
}
function updateWatch(players,focus){
  const list=players.filter(liveDriver)
  const marker=JSON.stringify(list.map(p=>[p.n,p.name]))
  if(marker!==watchList){
    watchList=marker
    $('follow').replaceChildren(...list.map(p=>new Option(p.name,p.n)))
  }
  $('follow').value=focus.n
  $('autoDuel').setAttribute('aria-pressed',String(!manual))
  const rival=!manual&&list.find(p=>p.id===opponent)
  const seconds=state.end==null?'':' · max. '+Math.max(0,Math.ceil((state.end-state.tick)/60))+' s'
  text($('watchTime'),(mine()?.eliminated?'Ausgeschieden · ':'')+(rival?'vs. '+rival.name:'Zuschauen')+seconds)
}
const skipBots=$('skipBots')
function updateSkip(rider){
  const pending=state.botFinish==='running'
  skipBots.hidden=!playing()||!state.botFinish||party.watching||!rider?.online||rider.bot!=null||
    rider.dnf||rider.retired||rider.finish==null&&!rider.eliminated
  if(skipBots.hidden)return
  skipBots.disabled=pending
  const en=englishHud()
  const key=usingPad?party.keys.padLabel('kart95Watch','skipBots'):party.keys.label('kart95Watch','skipBots')
  text(skipBots,pending?(en?'Finishing race…':'Rennen wird gewertet…'):
    (en?'Skip rest of race':'Rest überspringen')+(key?' · '+key:''))
}
function skipRemaining(){
  if(playing()&&synced&&!skipBots.hidden&&!skipBots.disabled&&state.botFinish==='available')
    send({type:'skipBots',round:state.round})
}
skipBots.onclick=skipRemaining
function setZoom(value){
  if(!$('tvCamera').hidden)setTV(false)
  zoomTarget=Math.max(0,Math.min(1,value))
  $('camera').textContent=zoomTarget===0?'Nah':zoomTarget===.5?'SNES':zoomTarget===1?'Weit':Math.round(100-zoomTarget*50)+' %'
}
setZoom(.5)
window.addEventListener('lancadepersonalchange',()=>{
  const p=globalThis.lcPersonal
  setZoom([.5,1,0][p.view])
  $('map').style.scale=String([1,.78,1.2][p.map])
  $('map').style.transformOrigin='center bottom'
})
const speedLabel=v=>globalThis.lcPersonal?.speed?Math.round(v*2.23694)+' mph':Math.round(v*3.6)+' km/h'
$('camera').onclick=()=>setZoom(zoomTarget>.5?0:zoomTarget===.5?1:.5)
$('camera').title='Mausrad zum Zoomen · Klick für Nah / SNES / Weit'
$('race').addEventListener('wheel',e=>{
  if(!playing()||e.ctrlKey||!e.deltaY)return
  e.preventDefault()
  const delta=e.deltaMode?Math.sign(e.deltaY):Math.max(-1,Math.min(1,e.deltaY/100))
  setZoom(Math.round((zoomTarget+delta*.1)*1000)/1000)
},{passive:false})
$('prev').onclick=()=>cycle(-1);$('next').onclick=()=>cycle(1)
function press(action){
  if(action==='skipBots')return skipRemaining()
  if(action==='camera')$('camera').click()
  if(action==='left')cycle(-1)
  if(action==='right')cycle(1)
}
addEventListener('keydown',e=>{
  unlock()
  if(!playing())return
  const key=party.keys.action(profile(),e.code)
  if(!key)return
  if(key==='skipBots'&&(skipBots.hidden||e.target.closest?.('button,select,input')))return
  e.preventDefault()
  if(!e.repeat){usingPad=false;keys.add(e.code);press(key);transmit()}
})
addEventListener('keyup',e=>{keys.delete(e.code);transmit()})
addEventListener('pointerdown',unlock)
addEventListener('blur',()=>{keys.clear();gamepad.clear();transmit(true)})
function poll(){
  let pad
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected)}catch{}
  const now=new Set()
  heldPadKey=''
  if(!pad)usingPad=false
  if(pad&&document.hasFocus()){
    for(const [action,codes] of Object.entries(bindings[profile()])){
      const code=codes.find(n=>n<32?pad.buttons[n]?.pressed:pad.axes[(n-32)>>1]*(n%2?1:-1)>.38)
      if(code==null)continue
      if(action==='fire'||action==='back')heldPadKey=itemKeys.pad.get(code)
      now.add(action);if(!gamepad.has(action)){usingPad=true;unlock();press(action)}
    }
  }
  gamepad=now
}
function transmit(stop=false){
  if(!synced||ws?.readyState!==1||!playing()||spectator())return
  // Auto-throttle gives a normal start. Manual gas still works throughout
  // the countdown, including the original rev window.
  let bits=$('automatic').checked&&state.tick>=-60?GAS:0
  for(const key of keys)bits|=flags[party.keys.action('kart95',key)]
  for(const action of gamepad)bits|=flags[action]
  if(bits&REVERSE)bits&=~GAS
  const rider=mine()
  bits=aimItem(bits,rider?.item,lastKeys,rider?.trailing)
  if(stop||!document.hasFocus())bits=0
  const now=performance.now()
  if(lastKeys===bits&&now-lastSent<120)return
  lastKeys=bits;lastSent=now
  send({type:'input',keys:bits,seq:++seq,round:state.round})
  if(showNet)net.sent(seq,now)
}
function recordKey(){
  const {track,mirror,laps,cc}=state.settings
  // Keep old traces in storage. Their interpolated 60 Hz times use a different clock.
  const prefix='kart95.v4'
  return [state.settings.driftTurbo===false?prefix+'.classicDrift':prefix,mine()?.name,tracks[track].key,+mirror,laps,cc,mine()?.profile].join('.')
}
function ghostSample(){
  if(state.settings.mode!=='trial'||!mine()||state.tick<0)return
  const p=mine()
  // An untimed practice run can continue indefinitely. Do not retain
  // unbounded samples or save a saturated clock as a personal record.
  if((p.finish??raceTime(state.tick))>=clockLimit)return
  if(p.finish==null)trace.push([state.tick,+p.x.toFixed(2),+p.y.toFixed(2),+p.dir.toFixed(3)])
  else if(!saved&&(!record||record.time>p.finish)&&trace.length&&trace[0][0]<10){
    saved=true
    try{localStorage.setItem(recordKey(),JSON.stringify({time:p.finish,trace}))}catch{}
  }
}
let pending
const mirrorRace=document.createElement('button')
mirrorRace.className='lc-action'
mirrorRace.id='mirrorRace'
mirrorRace.hidden=true
$('again').before(mirrorRace)
function checkRematch(){
  if(!pending)return
  const ready=party.ready,seat=ready?.players.find(p=>p.id===id)
  if(state.phase!=='finished'||state.round!==pending.round||ready?.key!==pending.key||!seat||pending.confirmed&&!seat.ready){
    pending=null
  }else if(ready.all){
    send({type:'rematch',round:pending.round,mirror:pending.mirror})
    pending=null
  }else if(seat.ready)pending.confirmed=true
  $('again').textContent=pending?'Abbrechen · warte auf Fahrer':'Revanche'
  mirrorRace.disabled=!!pending
}
function rematch(mirror){
  if(pending){
    pending=null
    $('again').textContent='Revanche'
    mirrorRace.disabled=false
    return
  }
  const ready=party.ready
  if(!ready||state.session||party.watching||state.phase!=='finished')return
  pending={round:state.round,key:ready.key,mirror}
  party.confirmReady()
  checkRematch()
}
addEventListener('partyreadychange',checkRematch)
mirrorRace.onclick=()=>rematch(true)
function finishPhoto(rows){
  podium.extra.replaceChildren()
  const finishers=rows.filter(p=>!p.dnf&&p.finish!=null)
  let pair,delta=Infinity
  for(let i=1;i<finishers.length;i++){
    const a=finishers[i-1],b=finishers[i],gap=Math.abs(b.finish-a.finish)
    if(gap<=100&&gap<delta){pair=[a,b];delta=gap}
  }
  if(!pair)return
  const strip=document.createElement('div')
  strip.className='finishPhoto'
  for(const p of pair){
    const pic=document.createElement('canvas')
    pic.width=pic.height=40
    portrait(pic,p.driver,p.skin,0)
    strip.append(pic,p.name)
  }
  strip.append(delta?' · Abstand '+(delta/1000).toFixed(3).replace('.',',')+' s':' · Zeitgleich')
  podium.extra.append(strip)
}
function report(){
  if(!victory&&state.report&&startReel(state))showWinnerBackdrop()
  const boss=id===state.hostId,cup=state.settings.mode==='cup',series=state.settings.mode==='series'
  const teams=state.teams?.map(t=>'Team '+t.team+' · '+t.points+' P.').join('   /   ')
  const rows=state.players.map(p=>({...p,own:p.id===id,finishRank:p.rank,rank:p.dnf?null:p.teamRank??p.rank,
    detail:p.dnf?'DNF':p.team?'Team '+p.team+' · '+p.points+' P.':p.survived?'Letztes Kart im Rennen':p.eliminated?'Aus nach '+(p.eliminated/60)+' s':road.arena?p.hits+' Treffer':p.best?'Beste Runde '+time(p.best):p.lap+' Runden',
    values:[p.hits,p.balloons??p.coins,p.dnf?'DNF':p.points!=null?p.points:road.arena?p.rank:state.cutAt?(p.eliminated||p.survived)/60+' s':p.finish?time(p.finish):p.duelAge!=null?'2. Platz':'Limit']}))
    .sort((a,b)=>(a.rank??99)-(b.rank??99)||(a.finishRank??99)-(b.finishRank??99))
  const base=new Map(state.baseResult?.map(p=>[p.id,p]))
  function rank(paid){
    if(!base.size)return rows
    return rows.map(p=>{
      const original=base.get(p.id)
      return {...p,rank:paid?p.rank:original.teamRank??original.rank,points:paid?p.points:original.points,
        detail:p.team?'Team '+p.team:p.detail,
        values:[original.points,paid&&!p.dnf?'+'+(p.bonus||0):'–',p.dnf?'DNF':paid?p.points:original.points]}
    }).sort((a,b)=>(a.rank??99)-(b.rank??99))
  }
  const repeat=boss&&!state.session&&!party.watching&&state.settings.mode==='race'
  mirrorRace.hidden=!repeat||$('again').hidden
  mirrorRace.textContent=state.settings.mirror?'Normal':'Mirror'
  if(state.settings.mode!=='race')podium.extra.replaceChildren()
  podium.present({rows,rank,report:state.report,host:boss,session:state.session,canAdvance:!party.watching,send,
    summary:teams?()=>({label:'Teamsieg',name:'Team '+state.teams[0].team,info:teams}):null,
    columns:base.size?['Basis','Bonus','Punkte']:['Treffer',road.arena&&state.settings.balloons?'Ballons':'Münzen',rows.some(p=>p.points!=null)?'Punkte':road.arena?'Platz':state.cutAt?'Dauer':'Zeit'],
    meta:series?'Rennserie · '+(state.heat+1)+' Rennen':state.cutAt?'Last Kart Driving':cup?cupFor(state.settings.track).name:road.name+(state.settings.mirror?' · Mirror':'')+(saved?' · Neuer Rekord':''),
    again:repeat?()=>rematch(false):null,againLabel:pending?'Abbrechen · warte auf Fahrer':'Revanche',
    onStep:({done})=>{
      if(done&&!victory&&startReel(state))showWinnerBackdrop()
      if(done&&['deluxe','ultra'].includes(graphics.value)&&!reducedMotion.matches)celebratePodium(podium.root,state.round)
      if(!done)podium.extra.replaceChildren()
      mirrorRace.hidden=!done||!repeat
      if(done&&state.settings.mode==='race')finishPhoto(rows)
    },
    back:boss?()=>{pickAfterRace=repeat;send({type:'lobby'})}:()=>party.back(),
    stats:box=>{
      if(state.teams)box.append(statistics(['Team','Karts','Punkte'],state.teams.map(t=>({values:[t.team,rows.filter(p=>p.team===t.team).map(p=>p.name).join(', '),t.points]}))))
      if(rows.some(p=>p.bonus))box.append(statistics(['Name','Bonus','Punkte'],rows.map(p=>({values:[p.name,'+'+(p.bonus||0),p.points]}))))
      box.append(statistics(['Platz','Name','Runden','Beste Runde','Treffer'],rows.map(p=>({values:[p.rank||'–',p.name,p.lap,p.best?time(p.best):'–',p.hits]}))))
      if(!road.arena&&rows.some(p=>p.splits?.length)){
        const laps=Array.from({length:state.settings.laps},(_,i)=>i)
        box.append(statistics(['Name',...laps.map(i=>'Runde '+(i+1)),'Gesamt'],rows.map(p=>({
          values:[p.name,...laps.map(i=>p.splits[i]==null?'–':i>=(p.timedLaps??Infinity)?'Limit':time(p.splits[i])),p.finish==null?'–':time(p.finish)]
        }))))
      }
    }})
}
const timeline=raceTimeline()
const dissolveMs=800
function ease(x){
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}
let reel,victory
function showWinnerBackdrop(){
  if(board)hideBoard()
  victory=reel
  victory.still=null
  clearReel()
  $('race').classList.add('winnerBackdrop')
  podium.root.classList.add('kartResults')
  drawWinner(victory,victoryMs,1,performance.now())
}
function clearReel(){
  reel=null
  $('race').classList.remove('reel')
  $('finishReel').style.removeProperty('opacity')
  $('finishReel').hidden=true
}
function startReel(s){
  const team=s.teams?.[0]
  const winner=s.players.find(p=>!p.dnf&&p.rank===(team?.best??1))
  if(!winner)return false
  if(reel)return true
  const series=s.settings.mode==='series'
  const label=team?'Teamsieg':s.cutAt?'Last Kart Driving':series?'Seriensieg':s.settings.mode==='cup'?'Cupsieg':road.arena?'Arena-Sieg':s.settings.mode==='trial'?'Zeitfahren':'Zieleinlauf'
  text($('reelTitle'),label)
  text($('reelWinner'),team?'Team '+team.team:winner.name)
  const score=team?team.points+' Punkte':series||s.settings.mode==='cup'?winner.points+' Punkte':
    road.arena?winner.hits+' Treffer':s.cutAt?'Letztes Kart im Rennen':winner.finish!=null?time(winner.finish):'1. Platz'
  text($('reelResult'),(series?(s.heat+1)+' Rennen':s.settings.mode==='cup'?cupFor(s.settings.track).name:road.name)+' · '+score)
  const {id,n,name,driver,skin,profile,dir,x,y}=winner
  const kart={id,n,name,driver,skin,profile,dir,x,y,v:0,rank:1,online:true,finishTick:s.tick}
  // Keep the last metres of a live finish. For cups the board itself
  // is the outgoing image, never the race view hidden underneath it.
  const own=mine()
  const coast=!s.cupBoard&&own?.rollAge<60&&!reducedMotion.matches?
    Math.min(800,(60-own.rollAge)*1000/60):0
  reel={end:performance.now()-s.report.elapsed,kart,winner,own,coast}
  if(!board)$('between').hidden=true
  $('race').classList.add('reel')
  return true
}
function coastToFinish(elapsed,now){
  const players=state.players.map(start=>{
    if(start.rollAge==null)return start
    const kart={...start}
    finishDrive(kart,road,start,start.rollAge+elapsed*.06)
    return kart
  })
  const focus=players.find(k=>k.id===reel.own.id)
  draw({...state,players,objects:[],graphics:graphics.value,reduced:reducedMotion.matches,
    renderTick:state.tick+elapsed*.06},focus,zoom,now)
}
function renderReel(now){
  const left=reel.end-now,elapsed=victoryMs-left
  if(left<=0){
    showWinnerBackdrop()
    state.report.elapsed=-left
    soundtrack.update(state,mine()||state.players[0])
    report()
    podium.root.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-out'})
    return
  }
  if(elapsed<reel.coast)return coastToFinish(elapsed,now)
  const age=elapsed-reel.coast
  const mix=ease(age/dissolveMs)
  const screen=$('screen')
  if(board){
    $('between').style.opacity=1-mix
    if(mix===1)hideBoard()
  }else if(!state.cupBoard&&lastDraw&&mix<1&&!reel.still){
    // Capture once, before the victory camera replaces the player's
    // or spectator's last frame. A late join has no prior view to blend.
    const still=reel.still=document.createElement('canvas')
    still.width=screen.width;still.height=screen.height
    still.getContext('2d').drawImage(screen,0,0)
  }
  drawWinner(reel,elapsed,Math.max(0,(age-350)/(victoryMs-reel.coast-350)),now)
  if(reel.still){
    const ctx=screen.getContext('2d')
    ctx.save()
    ctx.resetTransform()
    ctx.globalAlpha=1-mix
    ctx.drawImage(reel.still,0,0,screen.width,screen.height)
    ctx.restore()
    if(mix===1)reel.still=null
  }
  $('finishReel').hidden=false
  $('finishReel').style.opacity=ease((age-480)/460)*ease(left/400)
}
function drawWinner(scene,elapsed,t,now){
  const {kart,winner}=scene
  scene.last=now
  if(state.cutAt){
    finishDrive(kart,road,winner,Math.max(0,elapsed)*.036)
  }else if(!road.arena&&winner.finish!=null){
    finishDrive(kart,road,winner,(winner.rollAge??0)+elapsed*.06)
  }
  kart.winAge=reducedMotion.matches?88:Math.floor(120*t)
  const shot=victoryCamera(kart,t,reducedMotion.matches)
  draw({...state,players:[kart],objects:[],available:'',looseCoins:[],looseItems:[],line:null,labels:false,
    graphics:graphics.value,reduced:reducedMotion.matches,shot,renderTick:state.tick+elapsed*.06},kart,.5,now)
}

let board
function showBoard(s,leaders,footer,end){
  const box=$('between'),screen=document.createElement('canvas')
  box.hidden=false
  box.classList.add('cupScreen')
  box.replaceChildren(screen)
  screen.textContent='\n'+leaders.map(p=>p.name+'   '+p.points+(p.dnf?' · DNF':'')).join('\n')+'\n'+footer
  board={end,draw:cupScreen(screen,s,leaders,id,footer,reducedMotion.matches)}
  board.draw(cupBoardMs-Math.max(0,end-performance.now()))
  if(s.pickTrack&&s.hostId===id&&!party.watching){
    const pick=document.createElement('button')
    pick.id='nextCourse'
    pick.textContent='Strecke für Rennen '+(s.heat+2)+' wählen'
    pick.onclick=()=>chooseNextCourse(s)
    box.append(pick)
    if((!previous?.pickTrack||previous.hostId!==id)&&!$('courses').open)pick.click()
  }
}
function hideBoard(){
  board=null
  $('between').style.removeProperty('opacity')
  $('between').classList.remove('cupScreen','courseVote')
  $('between').hidden=true
}
function snapshot(s,joining=false){
  const fresh=!state||s.round!==state.round
  if(joining||fresh||s.phase!=='running'||s.next){
    feedbackFloor=s.tick??-Infinity
  }
  if(victory&&(fresh||s.phase!=='finished')){
    victory=null
    $('race').classList.remove('winnerBackdrop')
    podium.root.classList.remove('kartResults')
  }
  const continuingReel=reel&&!fresh&&s.phase==='finished'&&s.report?.elapsed<0
  if(board&&!continuingReel)hideBoard()
  if(reel&&!continuingReel)clearReel()
  const old=mine()
  const received=performance.now()
  previous=fresh?null:state;state=s;timeline.accept(s,received)
  if(joining||fresh||!playing()){
    net.reset();nextNetDraw=0
    // A reloaded client may inherit an already acknowledged sequence.
    // Do not mistake the previous socket's last ack for our first send.
    if(joining)seq=Math.max(seq,mine()?.seq??0)
  }
  synced=true
  netInfo.hidden=!showNet||!playing()
  netFrame(received)
  $('setup').hidden=s.phase!=='lobby';$('race').hidden=s.phase==='lobby'
  $('seriesProgress').hidden=s.settings.mode!=='series'
  if(s.settings.mode==='series')text($('seriesProgress'),'Rennen '+(s.ballot?.raceNumber??s.heat+1)+'/'+s.settings.seriesCount)
  if(volume&&(!playing()||fresh))volume.gain.value=0
  const rider=mine()
  updateSkip(rider)
  if(!playing())$('watch').hidden=true
  const heard=rider&&!rider.eliminated&&!rider.dnf&&(rider.finish==null||gpFinish(rider)||old?.finish==null||!playing())?rider:
    s.players.find(p=>p.id===follow&&!p.dnf&&!p.eliminated)||s.players.find(p=>p.rank===1)||s.players[0]
  soundtrack.update(s,heard,rider??null)
  if(s.phase!=='finished'&&!podium.root.hidden){pending=null;podium.stop()}
  if(s.phase==='lobby'){
    setup()
    if(pickAfterRace&&s.hostId===id&&s.settings.mode==='race')$('track').click()
    pickAfterRace=false
    return
  }
  for(const dialog of document.querySelectorAll('dialog[open]:not(#statistics,#reportAwards)')){
    if(dialog.id==='courses'&&(s.pickTrack&&s.hostId===id||canPick(s,id)))continue
    dialog.close()
  }
  if(s.ballot){
    intermission=performance.now()+s.nextMs
    if(tracks[s.nextTrack])preloadArt(tracks[s.nextTrack])
    if(canPick(s,id)&&!previous?.ballot&&!$('courses').open)chooseNextCourse(s)
    $('between').hidden=false
    board={end:intermission,draw:voteScreen($('between'),s,id,intermission,chooseNextCourse,reducedMotion.matches)}
    return board.draw()
  }
  if(fresh||!road){
    keys.clear();gamepad.clear();lastKeys=0;lastSent=0
    road=course(s.settings.track,s.settings.mirror,s.settings.mode)
    draw=view($('screen'),road,s.settings.enabled)
    director.reset();speedView.reset();lastDraw=null;trace=[];record=null;saved=false;beat=-1;follow=null;manual=false;cutAt=0;lastPulse=-Infinity
    if(s.settings.mode==='trial')try{record=JSON.parse(localStorage.getItem(recordKey()))}catch{}
    window.focus()
  }
  for(const [i,index] of (s.broken||[]).entries())road.breakBlock(index,s.blockStages?.[i],s.blockTimes?.[i])
  road.updateDeluxe?.(s.tick-1,s.dxStage,s.sun)
  road.syncPanels?.(s.available,s.settings.enabled)
  ghostSample()
  if(s.phase==='finished'){
    if(s.report?.elapsed<0&&startReel(s)){
      if(s.cupBoard&&!board&&s.report.elapsed< -victoryMs){
        const leaders=s.players.slice().sort((a,b)=>(a.rank||99)-(b.rank||99))
        showBoard(s,leaders,'Siegerehrung',reel.end-victoryMs)
      }
      return
    }
    report();return
  }
  $('between').hidden=!s.next
  if(s.next){
    intermission=performance.now()+s.nextMs
    const nextTrack=tracks[s.settings.mode==='series'?s.nextTrack:courseInCup(s.settings.track,1)]
    if(nextTrack)preloadArt(nextTrack)
    const cup=cupFor(s.settings.track)
    const leaders=s.players.slice().sort(lanCupOrder(s.cup))
    if(s.cupBoard){
      const footer=nextTrack?'Weiter · '+nextTrack.name:s.settings.seriesPick==='vote'?'Weiter zur Spielerwahl':
        s.hostId===id?'Nächste Strecke wählen':'Host wählt die nächste Strecke'
      return showBoard(s,leaders,footer,intermission)
    }
    $('between').textContent=cup.name+' · '+(s.heat+1)+' / '+cup.tracks.length+'\n'+
      leaders.map(p=>p.name+'   '+p.points+(p.bonus?' (+'+p.bonus+' · '+s.awards.filter(a=>a.id===p.id).map(a=>a.name).join(', ')+')':'')+(p.dnf?' · DNF':'')).join('\n')+
      '\nWeiter auf '+nextTrack.name
    return
  }
  if(rider?.parryTick>feedbackFloor&&old&&rider.parryTick!==old.parryTick&&s.tick-rider.parryTick<10){
    tone(1175,.18,.05);tone(1760,.28,.05,'triangle')
  }
  if(old&&mine()){
    const p=mine()
    if(!p.deluxeItems&&p.pow&&Math.ceil(p.pow/30)!==Math.ceil((old.pow||0)/30))tone(175+60*(3-Math.ceil(p.pow/30)),.14,.055,'square')
    if(p.cloud&&Math.ceil(p.cloud/60)!==Math.ceil((old.cloud||0)/60))tone(p.cloud<=120?930:620,.09,.04)
    if(p.mega&&!old.mega)tone(155,.32,.08,'triangle')
  }
  if(soundtrack.active)return
  if(old&&mine()){
    const p=mine()
    if(p.coins>old.coins)tone(1318,.14)
    if(p.item!==old.item)tone(p.item?988:440)
    if(p.spark>old.spark)tone(480+220*p.spark,.095)
    if(p.turbo>old.turbo)tone(330+p.turboLevel*110,.26,.055,'triangle')
    if(p.spin>old.spin)tone(84,.4,.06,'sawtooth')
    if(p.lap>old.lap)tone(784,.6)
  }
  if(road.art.lightArt){
    for(const t of [-144,-72,0])if(previous?.tick<t&&s.tick>=t)tone(t?440:880,t ? .28 : .9)
  }else if(s.tick<30&&Math.ceil(s.tick/60)!==Math.ceil(previous?.tick/60))tone(s.tick>=0?880:440,.28)
}
const compactControls=matchMedia('(max-width:740px)')
const speedView=speedCamera()
let lastDraw,lastPulse=-Infinity
function render(now){
  requestAnimationFrame(render)
  if(board){
    if(now<board.end||state.next)return board.draw(Math.min(cupBoardMs,now-board.end+cupBoardMs))
    if(!reel)hideBoard()
  }
  if(reel)return renderReel(now)
  if(victory){
    if(!reducedMotion.matches&&!document.hidden&&now-victory.last>=1000/30)
      drawWinner(victory,victoryMs+now-victory.end,1,now)
    return
  }
  if(state?.next){
    let timer=$('heatTimer')
    if(!timer){
      timer=document.createElement('b');timer.id='heatTimer'
      $('between').prepend(timer)
    }
    text(timer,'Nächster Start in '+Math.max(0,Math.ceil((intermission-now)/1000))+' s')
  }
  if(!playing())return
  poll();transmit()
  if(showNet)paintNetwork(performance.now())
  const watch=spectator()
  const {players,objects,renderTick,signalTick}=timeline.sample(now,road,watch?null:id,lastKeys)
  const own=players.find(p=>p.id===id)
  const spectating=watch&&own?.duelAge==null&&!gpFinish(own)
  const showTV=spectating&&!road.arena&&state.settings.mode!=='trial'&&renderTick>=0
  $('tvCamera').hidden=!showTV
  const cinema=showTV&&tvEnabled
  const focus=spectating?watchDriver(players,now,cinema,renderTick):own
  const screen=$('screen')
  const sceneWidth=Math.min(720,Math.max(164,Math.round(270*screen.clientWidth/Math.max(1,screen.clientHeight))))
  const shot=cinema&&liveDriver(focus)?director.sample(focus,road,renderTick,sceneWidth):null
  if(!shot)director.reset()
  follow=focus.id
  let ghost
  if(focus.finishAge==null&&Array.isArray(record?.trace)&&record.trace.length){
    const sample=record.trace.find(v=>v[0]>=state.tick)
    if(sample)ghost={...focus,x:sample[1],y:sample[2],dir:sample[3],n:2}
  }
  const elapsedTicks=lastDraw==null?1:Math.max(0,Math.min(6,(now-lastDraw)*.06))
  lastDraw=now
  zoom+=(1-.76**elapsedTicks)*(zoomTarget-zoom)
  if(Math.abs(zoomTarget-zoom)<.001)zoom=zoomTarget

  const intro=road.art.lightArt&&startSignal(signalTick)
  $('race').classList.toggle('trial-result',focus.finishAge>=244)
  $('race').classList.toggle('starting',!!road.art.lightArt&&signalTick<=103)
  const pullback=speedView.sample(focus,graphics.value,state.settings.speedFx&&!reducedMotion.matches&&!shot,elapsedTicks)
  const hud=$('raceHud'),race=$('race')
  const compact=compactControls.matches
  // One HUD texel covers an integer number of display pixels, including
  // on a monitor with Windows scaling. Keep the centre on the grid.
  const dpr=window.devicePixelRatio||1
  const factor=Math.max(1,Math.floor(Math.min(race.clientWidth/448,race.clientHeight/(compact?316:224))*dpr))
  const width=2*Math.max(224,Math.floor(race.clientWidth*dpr/(2*factor)))
  const height=Math.max(compact?316:224,Math.floor(race.clientHeight*dpr/factor))
  const display=Math.min(factor/dpr,race.clientWidth/width,race.clientHeight/height)
  for(const layer of [hud,$('rankFx')]){
    layer.style.width=width*display+'px'
    layer.style.height=height*display+'px'
  }
  if(hud.width!==width||hud.height!==height){
    hud.width=width;hud.height=height
    race.style.setProperty('--hud-px',200/width+'vw')
  }
  const names=kartNames(players)
  const rankBoard=rankLayout(names,width,height,compact,display)
  // The world uses a 270-line projection, the HUD its own integer zoom.
  // Suppress a plate if the standings would cover its identifying number.
  const boardBounds=state.settings.preset&&state.settings.mode!=='trial'&&!(focus.finishAge>=244)&&{
    left:(rankBoard.x-4)*display*sceneWidth/screen.clientWidth,
    top:rankBoard.y*display*270/screen.clientHeight,
    bottom:(rankBoard.y+rankBoard.height)*display*270/screen.clientHeight
  }
  const yaw=draw({...state,players,names,boardBounds,objects,renderTick,signalTick,shot,compact,graphics:graphics.value,reduced:reducedMotion.matches},focus,Math.min(1,zoom+pullback),now,ghost)
  paintWeather($('screen'),$('skyFx'),state,renderTick,road,shot?{v:shot.name==='trackside'?0:focus.v*Math.cos(shot.yaw-focus.dir)}:focus,
    graphics.value==='ultra'&&!reducedMotion.matches?shot?.yaw??focus.dir:undefined)
  mapView($('map').getContext('2d'),road,players,focus,graphics.value!=='classic')
  music(focus)
  const watchControls=watch&&!gpFinish(focus)&&focus.finishAge==null&&focus.duelAge==null&&state.botFinish!=='running'
  $('watch').hidden=!watchControls&&skipBots.hidden
  $('watch').classList.toggle('skipOnly',!watchControls)
  if(watchControls)updateWatch(players,focus)
  const s=state.settings,tick=state.tick
  text($('rank'),(focus.rank||'–')+' / '+players.length)
  const battleTime=focus.balloons!=null?focus.balloons+(focus.balloons===1?' Ballon':' Ballons'):Math.ceil(Math.max(0,state.end-Math.max(0,tick))/60)+' s'
  text($('timing'),state.cutAt?'Last Kart Driving':road.arena?focus.hits+' Treffer · '+battleTime:'Runde '+Math.min(focus.lap+1,s.laps)+' / '+s.laps+'\n'+time(displayTime(focus.hudClockTick??signalTick,focus.duelClock??focus.duelTime??focus.finish,focus.hudPort))+(record?'\nBest '+time(record.time):''))
  const slot=$('power').getContext('2d')
  slot.clearRect(0,0,20,20)
  let shown=focus.item
  if(focus.hudItem!=null&&!(s.doubleItems&&(tick-focus.promoted<15||focus.roll&&focus.cycle==null)))shown=focus.hudItem
  else if(focus.shown)shown=focus.flash&8?0:focus.shown
  else if(focus.roll){
    const pool=items.map((_,i)=>i).filter(i=>i&&itemEnabled(s.enabled,i))
    shown=pool[Math.floor(tick/4)%pool.length]
  }
  slot.globalAlpha=blinkItem(signalTick,focus.rouletteAt,reducedMotion.matches)?.25:1
  if(shown===stolenIcon||classicOrder.includes(shown))itemSprite(slot,road,shown,0,0,20)
  else if(shown)slot.drawImage(itemBadge(shown)||icon(shown),0,0)
  slot.globalAlpha=1
  $('slot').hidden=focus.duelAge!=null||s.mode==='trial'||!s.enabled
  const seconds=Math.max(0,Math.ceil((focus.expiry-signalTick)/60))
  text($('ammo'),focus.expiry&&focus.item===9?'×'+focus.ammo+'\u00a0·\u00a0'+seconds+'s':
    focus.expiry&&focus.item===11?seconds+'s':focus.ammo>1?'×'+focus.ammo:'')
  const confirmed=state.players.find(p=>p.id===focus.id)
  const alerts=threats(state.objects,confirmed,road,yaw)
  const alert=alerts[0]
  if(!alert)lastPulse=-Infinity
  else if(!watch&&tick-lastPulse>=5+alert.eta*.25){
    lastPulse=tick
    tone((alert.blue?600:820)+(50-alert.eta)*12,.12,.055,'triangle')
  }
  // The spectator controls can wrap on small screens. Reserve their
  // measured height in HUD pixels for countdown and finish messages.
  const watchBottom=$('watch').hidden?0:Math.ceil(($('watch').getBoundingClientRect().bottom-hud.getBoundingClientRect().top)/display)
  const hudState={players,names,rankBoard,own,graphics:graphics.value,reduced:reducedMotion.matches,watchBottom,display,cutAt:state.cutAt,
    cut:state.cut,signalTick,settings:s,battleTime,alerts,line:state.line,spectating,feedbackFloor,confirmed,
    keys:spectating?focus.held:lastKeys,defenseKey:alert&&!watch?defenseKey():undefined}
  const native=raceHud(hud,road,hudState,focus,shown,compact,$('rankFx'))
  race.classList.toggle('rom-hud',native)
  race.classList.toggle('leaders',native&&s.mode==='cup'&&players.some(p=>p.finish!=null))
  if(native){
    if(road.arena)text($('speed'),speedLabel(focus.v)+' · '+battleTime)
    else text($('speed'),(focus.reverseSpeed?'R ':'')+speedLabel(focus.v)+' · '+(state.cutAt?'Noch '+players.filter(liveDriver).length+' Karts':'Runde '+Math.min(focus.lap+1,s.laps)+' / '+s.laps)+(record?' · Best '+time(record.time):''))
  }else{
    portrait($('badge'),focus.driver,focus.skin)
    text($('speed'),(focus.reverseSpeed?'R ':'')+speedLabel(focus.v)+' · ◉ '+focus.coins)
  }
  const warning=(!s.preset||!native)&&alert
  const wrongWay=road.bearing?focus.wrong:!road.arena&&Math.abs(angle(focus.dir-road.at(focus.s).dir))>2.25
  const remaining=state.end==null?Infinity:Math.ceil((state.end-tick)/60)
  const countdown=road.art.lightArt?'':tick<0?String(Math.ceil(-tick/60)):tick<44?'LOS!':''
  text($('lights'),intro?['Startampel','Rot','Zweimal Rot','Grün'][intro.stage]:'')
  text($('signal'),countdown||(focus.rescue&&!focus.fall?'Bergung':warning?'Achtung!':''))
  const showStrip=()=>{
    const info=compact&&alert&&!spectating?'':$('info').textContent
    if(native)statusStrip(hud,$('speed').textContent,info,$('info').style.color,compact,driftMarker(hudState,focus))
  }
  if(gpFinish(focus)){
    text($('signal'),'')
    $('info').style.color=''
    text($('info'),'Ziel · '+focus.rank+'. Platz')
    showStrip()
    return
  }
  if(focus.duelAge!=null){
    text($('signal'),'')
    $('info').style.color=''
    text($('info'),road.art.duelFont?'':focus.rank===1?'Gewonnen!':'2. Platz')
    showStrip()
    return
  }
  const turbo=focus.spark||focus.turboLevel
  const notice=focus.finishAge!=null?(saved?'Neuer Rekord':'Ziel'):tick<0?road.name+(s.mirror?' · Mirror':''):wrongWay?'Falsche Richtung':remaining<=20?'Noch '+remaining+' s':focus.star?'Stern · '+Math.ceil(focus.star/60)+' s':focus.ghost?'Buu Huu · '+Math.ceil(focus.ghost/60)+' s':focus.mini?'Mini · '+Math.ceil(focus.mini/60)+' s':focus.rocket?'Autopilot':''
  text($('info'),notice||(turbo?'':focus.item?items[focus.item]:focus.drift?'Drift':''))
  showStrip()
}
function connect(){
  if(stopped||!party)return
  const current=ws=party.gameSocket(window)
  if(!current)return
  let revision=0
  ws.onmessage=e=>{
    if(current!==ws)return
    const msg=JSON.parse(e.data)
    if(msg.type==='welcome'){
      setExpansions(msg.packs||[]);id=msg.id;notice('')
      $('world').replaceChildren(...packs.map(p=>new Option(p.name,p.id)))
      $('seriesPack').replaceChildren(new Option('Alle Pakete','all'),
        ...packs.filter(p=>p.cups.some(c=>selectableCup(c)&&!c.arena)).map(p=>new Option(p.name,p.id)))
      $('field').options[1].hidden=!msg.catalogSheet&&!msg.guestSheet
      installGuests(msg.guestSheet,msg.catalogSheet)
      loadItemSheet(msg.itemSheet,()=>{
        for(const [i,b] of [...$('tiles').children].entries()){
          const badge=itemBadge(i+1)
          if(badge)b.firstChild.replaceWith(badge)
        }
        $('itemCredit').hidden=false
      })
    }
    if(msg.type==='state'){
      if(!packs.length){
        $('setup').hidden=true
        notice('Kein Streckenset gefunden. Bitte beim Host in kart95-packs installieren und LANcade neu starten.')
        clearTimeout(noticeTimer)
        return
      }
      // Lobby changes, reconnects and results can share the same race tick.
      if(msg.state.revision<=revision)return
      const joining=revision===0
      revision=msg.state.revision
      snapshot(msg.state,joining)
    }
    if(msg.type==='error')notice(msg.message)
  }
  ws.onclose=e=>{
    if(stopped||current!==ws)return
    synced=false;net.reset();nextNetDraw=0
    if(volume)volume.gain.value=0
    soundtrack.update(null)
    if(e.code>=4001&&e.code<=4004){stopped=true;notice('Raum geschlossen');return}
    notice('Verbindung unterbrochen …');setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;soundtrack.reset();ws?.close();audio?.close()})
if(party){loadKeys();connect();requestAnimationFrame(render)}

parent.PARTY?.tv?.(window,()=>({...state,duelId:state?.players&&closestDuel(state.players).driver?.id}),p=>{
  manual=true;follow=p.id
})
