import {botControls} from '../bot-controls.js'
import {raceHud} from './hud.js'
import {battleRequirement} from './track.js'
import {startSignal} from './guide.js'
import {raceTimeline} from './prediction.js'
import {gameReport,statistics} from '../ceremony.js'
import {selections,portrait} from './selection.js'
import {clockText as time,displayTime,clockLimit,raceTime,allItems,classicItems,classicOrder,stolenIcon,course,tracks,turboColors,turboLabels,cupFor,courseInCup,lanCupOrder,setExpansions,packs,items,colors,angle,LEFT,RIGHT,GAS,BRAKE,FIRE,BACK,DRIFT} from './track.js'
import {mapView,view,preloadArt,itemSprite} from './view.js'
import {icon,itemBadge,loadItemSheet} from './icons.js'
import {kartAudio} from './audio.js'
const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const podium=gameReport('Super Kart ’95')
const flags={left:LEFT,right:RIGHT,gas:GAS,brake:BRAKE,drift:DRIFT,fire:FIRE,back:BACK}
const keys=new Set(),touch=new Map()
let ws,id,state,road,draw,previous,stopped=false,seq=0,lastKeys=0,lastSent=0
let follow,zoom=.5,zoomTarget=.5,gamepad=new Set(),bindings,noticeTimer,mask=classicItems
let audio,motor,volume,muted=false,beat=-1
const soundtrack=kartAudio()
let record,trace=[],saved=false
const send=msg=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
const mine=()=>state?.players.find(p=>p.id===id)
const spectator=()=>!mine()||mine().dnf||mine().finish!=null||mine().duelAge!=null
const gpFinish=p=>p?.gpAge!=null&&(p.gpAge<240||!!p.gpDecision)
const profile=()=>spectator()&&!mine()?.gpDecision?'kart95Watch':'kart95'
const playing=()=>state?.phase==='running'&&!state.next
function tone(freq,duration=.11,level=.045,type='square'){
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
function music(p){
  if(!audio||muted)return
  if(soundtrack.active){volume.gain.value=0;return}
  motor.frequency.value=55+p.v*3.1+(p.drift?32:0)
  volume.gain.value=.036
  const n=Math.floor(state.tick/8)
  if(beat!==n&&n>=0){
    beat=n
    const base=[55,65,73,49][Math.floor(n/8)%4]
    tone(base*(n%2?2:1),.18,.023,'triangle')
    if(n%4===0)tone(47,.09,.04,'sine')
    if(n%4===2||p.lap===state.settings.laps-1)tone(base*[4,6,8,9,8,6,5,4][n%8],.08,.009)
  }
}
$('sound').onclick=$('setupSound').onclick=()=>{
  unlock();muted=!muted;soundtrack.mute(muted)
  for(const key of ['sound','setupSound'])$(key).textContent=muted?'Ton aus':'Ton an'
  if(volume)volume.gain.value=0
}
$('automatic').checked=matchMedia('(pointer:coarse)').matches
function notice(msg){
  clearTimeout(noticeTimer);$('notice').textContent=msg
  if(msg)noticeTimer=setTimeout(()=>notice(''),3000)
}
function text(el,value){if(el.textContent!==value)el.textContent=value}
function loadKeys(){
  bindings={kart95:party.keys.padLayout('kart95'),kart95Watch:party.keys.padLayout('kart95Watch')}
  const key=k=>party.keys.label('kart95',k).split(' / ')[0]
  $('controls').textContent=key('gas')+' Gas · '+key('brake')+' Bremse · '+key('left')+' / '+key('right')+' Lenken · '+key('drift')+' Sprung und Drift · '+key('fire')+' Item · '+key('back')+' Rückwurf · '+key('camera')+' Kamera · Mausrad Zoom'
}
addEventListener('lancade-keys',loadKeys)
const option=(key,value)=>send({type:'option',key,value})
const tips=['','Kurzer Temposchub.','Halten schützt hinten. Loslassen wirft vorwärts, Rückwurf legt ab.','Prallt von der Bande ab. Rückwurf legt ab. Halten schützt hinten.','Drei umlaufende Bananen. Vorwerfen oder ablegen.','Drei Schüsse mit Bandenabprall.','Verfolgt das nächste Kart. Rückwärts fliegt er geradeaus.','Drei einzeln abrufbare Schübe.','Versperrt allen vor dir kurz die Sicht. Ein Schub hilft.','Zehn Feuerbälle in sieben Sekunden.','Explodiert nach kurzer Zeit oder bei Kontakt.','Sechs Sekunden lang wiederholt Gas geben.','Verfolgt Platz eins. Mit der Hupe abwehren.','Übernimmt kurz das Steuer und rammt Gegner.','Bis zu drei Würfe mit Rückflug.','Räumt Karts und Geschosse in der Nähe weg.','Ablegen und den nächsten Fahrer fünf Sekunden schrumpfen.',
  'Halten schützt hinten. Loslassen zielt auf das nächste Kart. Zerbricht an Wänden.',
  'Hoch über Hindernisse und Lücken springen.','Vorübergehend schneller und unverwundbar.',
  'Zwei Münzen. Bis zur zehnten Münze steigt dein Höchsttempo.','Lässt ungeschützte Rivalen schleudern und schrumpfen.',
  'Stiehlt ein Item und macht dich vorübergehend unsichtbar. Karts können dich weiterhin rammen.']
const quickTips={2:'Sofort vorwärts werfen oder mit Rück nach hinten ablegen.',
  3:'Sofort schießen oder mit Rück ablegen. Abpraller können dich treffen.',
  17:'Zielt sofort auf den Gegner. Zerbricht an der Wand.'}
function showItems(){
  let count=0
  for(const [i,b] of [...$('tiles').children].entries()){
    const on=!!(mask&(1<<i))
    b.title=mask===classicItems&&quickTips[i+1]||tips[i+1]
    if(on)count++
    b.setAttribute('aria-pressed',String(on))
  }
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
  b.onclick=()=>selectItems(mask^(1<<(k-1)))
  $('tiles').append(b)
}
$('items').onclick=()=>$('inventory').showModal()
$('done').onclick=()=>$('inventory').close()
$('all').onclick=()=>selectItems(allItems)
$('classicItems').onclick=()=>selectItems(classicItems)
$('none').onclick=()=>selectItems(0)
$('balloons').onchange=e=>option('balloons',e.target.value==='true')
const {updateSelections,installGuests}=selections(send)
for(const key of ['mode','cc','laps','mirror']){
  $(key).onchange=e=>option(key,key==='mirror'?e.target.checked:key==='mode'?e.target.value:Number(e.target.value))
}
for(const action of ['add','remove','fill','clear','level']){
  $(action)[action==='level'?'onchange':'onclick']=()=>send({type:'bot',action,level:Number($('level').value)})
}

$('start').onclick=()=>send({type:'start'})
function setup(){
  const {settings:s,players}=state,boss=id===state.hostId,trial=s.mode==='trial'
  const bot=players.filter(p=>p.bot!=null).length
  for(const key of ['mode','cc','laps','mirror']){
    const el=$(key)
    el.disabled=!boss||key==='mode'&&state.session
    if(key==='mirror')el.checked=s.mirror
    else el.value=s[key]
  }
  $('mode').options[3].hidden=state.session||!tracks.some(t=>t.arena)
  $('laps').hidden=s.mode==='arena'
  $('balloons').hidden=s.mode!=='arena'
  $('balloons').value=String(!!s.balloons)
  $('balloons').disabled=!boss
  const requirement=battleRequirement(s,players.filter(p=>p.online).length)
  $('mode').options[2].disabled=players.length-bot>1
  updateSelections(s,mine(),boss,players)
  $('start').hidden=!boss;$('start').disabled=!boss||!!requirement
  $('waiting').hidden=boss;$('botControls').hidden=!boss||trial
  botControls($('botBar'),{host:boss&&!trial,count:bot,limit:state.max-players.length+bot,
    addButton:$('add'),removeButton:$('remove'),fillButton:$('fill')})
  $('clear').disabled=!bot
  $('count').textContent=players.length+' / '+state.max
  $('players').replaceChildren()
  players.forEach((p,i)=>{
    const row=document.createElement('div'),num=document.createElement('b'),name=document.createElement('span')
    num.textContent=i+1;num.style.background=colors[i]
    name.textContent=p.name+(p.bot!=null?' · '+['L','M','S'][p.bot]:p.id===id?' · Du':'')
    name.translate=false;row.append(num,name);$('players').append(row)
  })
  mask=s.enabled;showItems()
  $('items').disabled=trial
  for(const el of [...$('tiles').children,$('all'),$('classicItems'),$('none')])el.disabled=!boss
  const preview=course(s.track,s.mirror,s.mode)
  preloadArt(preview.art)
  mapView($('preview').getContext('2d'),preview)
  const balloons=preview.arena&&s.balloons
  $('distance').textContent=balloons?'3 Ballons':preview.arena?'90 Sekunden':Math.round(preview.length)+' m'
  $('course').textContent=preview.name
  $('variant').textContent=(packs.length>0?packs.find(p=>p.id===cupFor(s.track).pack).name+' · ':'')+(s.mirror?'Mirror':'Normal')
  $('summary').textContent=balloons?requirement||'Jeder Treffer kostet einen Ballon. Das letzte Kart mit Ballons gewinnt.':preview.arena?'90 Sekunden · Jeder Treffer zählt. Sammle Items und triff die anderen Karts.':trial?'Solo mit persönlichem Ghost · ohne Items und Punkte':s.mode==='cup'?
    cupFor(s.track).tracks.map(t=>t.name).join(' → '):'Münzen erhöhen dein Tempo. Halte die Sprungtaste in der Kurve zum Driften.'
}
function cycle(dir){
  if(!spectator()||!playing()||gpFinish(mine()))return
  const list=state.players.filter(p=>!p.dnf&&p.finish==null)
  follow=list[(Math.max(0,list.findIndex(p=>p.id===follow))+dir+list.length)%list.length]?.id
}
function setZoom(value){
  zoomTarget=Math.max(0,Math.min(1,value))
  $('camera').textContent=zoomTarget===0?'Nah':zoomTarget===.5?'SNES':zoomTarget===1?'Weit':Math.round(100-zoomTarget*50)+' %'
}
setZoom(.5)
$('camera').onclick=()=>setZoom(zoomTarget>.5?0:zoomTarget===.5?1:.5)
$('camera').title='Mausrad zum Zoomen · Klick für Nah / SNES / Weit'
$('race').addEventListener('wheel',e=>{
  if(!playing()||e.ctrlKey||!e.deltaY)return
  e.preventDefault()
  const delta=e.deltaMode?Math.sign(e.deltaY):Math.max(-1,Math.min(1,e.deltaY/100))
  setZoom(Math.round((zoomTarget+delta*.1)*1000)/1000)
},{passive:false})
$('prev').onclick=()=>cycle(-1);$('next').onclick=()=>cycle(1)
function confirmRankOut(){
  if(playing()&&mine()?.gpDecision?.ready)send({type:'confirmRankOut',round:state.round})
}
$('rankOutConfirm').onclick=confirmRankOut
function press(action){
  if(action==='gas'&&mine()?.gpDecision?.ready)return confirmRankOut()
  if(action==='camera')$('camera').click()
  if(action==='left')cycle(-1)
  if(action==='right')cycle(1)
}
addEventListener('keydown',e=>{
  unlock()
  if(!playing())return
  if(e.code==='Enter'&&mine()?.gpDecision?.ready){
    e.preventDefault()
    if(!e.repeat)confirmRankOut()
    return
  }
  const key=party.keys.action(profile(),e.code)
  if(!key)return
  e.preventDefault()
  if(!e.repeat){keys.add(e.code);press(key);transmit()}
})
addEventListener('keyup',e=>{keys.delete(e.code);transmit()})
addEventListener('pointerdown',unlock)
addEventListener('blur',()=>{keys.clear();touch.clear();gamepad.clear();transmit(true)})
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.key);transmit()}
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{touch.delete(e.pointerId);transmit()}
}
function poll(){
  let pad
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected)}catch{}
  const now=new Set()
  if(pad&&document.hasFocus()){
    for(const [action,codes] of Object.entries(bindings[profile()])){
      if(!codes.some(n=>n<32?pad.buttons[n]?.pressed:pad.axes[(n-32)>>1]*(n%2?1:-1)>.38))continue
      now.add(action);if(!gamepad.has(action)){unlock();press(action)}
    }
  }
  gamepad=now
}
function transmit(stop=false){
  if(!playing()||spectator())return
  // Auto-throttle gives a normal start. Manual gas still works throughout
  // the countdown, including the original rev window.
  let bits=$('automatic').checked&&state.tick>=-60?GAS:0
  for(const key of keys)bits|=flags[party.keys.action('kart95',key)]
  for(const action of [...gamepad,...touch.values()])bits|=flags[action]
  if(stop||!document.hasFocus())bits=0
  const now=performance.now()
  if(lastKeys===bits&&now-lastSent<120)return
  lastKeys=bits;lastSent=now
  send({type:'input',keys:bits,seq:++seq,round:state.round})
}
function recordKey(){
  const {track,mirror,laps,cc}=state.settings
  // Keep old traces in storage. Their interpolated 60 Hz times use a different clock.
  return ['kart95.v3',mine()?.name,tracks[track].key,+mirror,laps,cc,mine()?.profile].join('.')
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
function report(){
  const boss=id===state.hostId,cup=state.settings.mode==='cup'
  const rows=state.players.slice().sort((a,b)=>(a.rank||99)-(b.rank||99)).map(p=>({...p,own:p.id===id,
    detail:p.dnf?'DNF':road.arena?p.hits+' Treffer':p.best?'Beste Runde '+time(p.best):p.lap+' Runden',
    values:[p.hits,p.balloons??p.coins,p.dnf?'DNF':cup?p.points:road.arena?p.rank:p.finish?time(p.finish):p.duelAge!=null?'2. Platz':'Limit']}))
  podium.present({rows,report:state.report,host:boss,session:state.session,canAdvance:!party.watching,send,
    columns:['Treffer',road.arena&&state.settings.balloons?'Ballons':'Münzen',cup?'Punkte':road.arena?'Platz':'Zeit'],meta:cup?cupFor(state.settings.track).name+(state.attempts===0?' · Ausgeschieden':''):road.name+(state.settings.mirror?' · Mirror':'')+(saved?' · Neuer Rekord':''),
    back:boss?()=>send({type:'lobby'}):()=>party.back(),backLabel:boss?'Startaufstellung':'Zur Lobby',
    stats:box=>{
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
function snapshot(s){
  const fresh=!state||s.round!==state.round
  const old=mine()
  previous=fresh?null:state;state=s;timeline.accept(s,performance.now())
  $('setup').hidden=s.phase!=='lobby';$('race').hidden=s.phase==='lobby'
  if(volume&&(!playing()||fresh))volume.gain.value=0
  const rider=mine()
  const out=s.players.find(p=>p.gpDecision)
  $('rankOut').hidden=!playing()||!out||out.gpAge<264
  if(!$('rankOut').hidden){
    const {start,ready}=out.gpDecision
    text($('rankOutTitle'),start===1?'Ausgeschieden':'Nicht qualifiziert')
    const count=start-1
    text($('rankOutCount'),out.rank+'. Platz · '+(count?count+(count===1?' weiterer Versuch':' weitere Versuche'):'Keine Versuche mehr'))
    $('rankOutConfirm').hidden=!ready||rider!==out
    text($('rankOutConfirm'),(count?'Erneut starten':'Zur Wertung')+' · Enter / Gas')
  }
  const heard=rider&&!rider.dnf&&(rider.finish==null||gpFinish(rider)||old?.finish==null||!playing())?rider:
    s.players.find(p=>p.id===follow&&!p.dnf)||s.players.find(p=>p.rank===1)||s.players[0]
  soundtrack.update(s,heard)
  if(s.phase==='lobby'){
    if(previous?.phase==='finished')podium.stop()
    setup();return
  }
  for(const dialog of document.querySelectorAll('dialog[open]:not(#statistics)'))dialog.close()
  if(fresh||!road){
    keys.clear();touch.clear();gamepad.clear();lastKeys=0;lastSent=0
    road=course(s.settings.track,s.settings.mirror,s.settings.mode)
    draw=view($('screen'),road,s.settings.enabled)
    trace=[];record=null;saved=false;beat=-1;follow=null
    if(s.settings.mode==='trial')try{record=JSON.parse(localStorage.getItem(recordKey()))}catch{}
    window.focus()
  }
  for(const [i,index] of (s.broken||[]).entries())road.breakBlock(index,s.blockStages?.[i])
  road.syncPanels?.(s.available,s.settings.enabled)
  ghostSample()
  if(s.phase==='finished'){report();return}
  $('between').hidden=!s.next
  if(s.next){
    const nextTrack=tracks[courseInCup(s.settings.track,s.retry?0:1)]
    preloadArt(nextTrack)
    if(s.retry){
      $('between').textContent=nextTrack.name+'\nNicht qualifiziert\n'+s.attempts+(s.attempts===1?' Versuch übrig':' Versuche übrig')+'\nErneuter Start'
      return
    }
    const cup=cupFor(s.settings.track)
    const leaders=s.attempts==null?s.players.slice().sort(lanCupOrder(s.cup)):
      s.cup.map(row=>s.players.find(p=>p.id===row.id))
    $('between').textContent=cup.name+' · '+(s.heat+1)+' / '+cup.tracks.length+'\n'+
      leaders.map(p=>p.name+'   '+p.points+(p.dnf?' · DNF':'')).join('\n')+
      (leaders.some(p=>p.gpBonus)?'\n+1 Bonusversuch · '+s.attempts+' Versuche übrig':'')+
      '\nWeiter auf '+nextTrack.name
    return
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
const compactControls=matchMedia('(pointer:coarse),(max-width:740px)')
let lastDraw
function render(now){
  requestAnimationFrame(render)
  if(!playing())return
  poll();transmit()
  const watch=spectator()
  const {players,signalTick}=timeline.sample(now,road,watch?null:id,lastKeys)
  const own=players.find(p=>p.id===id)
  const spectating=watch&&own?.duelAge==null&&!gpFinish(own)
  const focus=spectating?(players.find(p=>p.id===follow&&!p.dnf&&p.finish==null)||
    players.filter(p=>!p.dnf&&p.finish==null).sort((a,b)=>a.rank-b.rank)[0]||players[0]):own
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
  draw({...state,players,signalTick},focus,zoom,now,ghost)
  mapView($('map').getContext('2d'),road,players,focus)
  music(focus)
  $('watch').hidden=!watch||gpFinish(focus)||focus.finishAge!=null||focus.duelAge!=null;$('touch').hidden=watch
  text($('follow'),focus.name)
  const s=state.settings,tick=state.tick
  text($('rank'),(focus.rank||'–')+' / '+players.length)
  const battleTime=focus.balloons!=null?focus.balloons+(focus.balloons===1?' Ballon':' Ballons'):Math.ceil(Math.max(0,state.end-Math.max(0,tick))/60)+' s'
  text($('timing'),road.arena?focus.hits+' Treffer · '+battleTime:'Runde '+Math.min(focus.lap+1,s.laps)+' / '+s.laps+'\n'+time(displayTime(signalTick,focus.duelClock??focus.duelTime??focus.finish,focus.hudPort))+(record?'\nBest '+time(record.time):''))
  const slot=$('power').getContext('2d')
  slot.clearRect(0,0,20,20)
  let shown=focus.item
  if(focus.hudItem!=null)shown=focus.hudItem
  else if(focus.shown)shown=focus.flash&8?0:focus.shown
  else if(focus.roll){
    const pool=items.map((_,i)=>i).filter(i=>i&&s.enabled&(1<<(i-1)))
    shown=pool[Math.floor(tick/4)%pool.length]
  }
  if(shown===stolenIcon||classicOrder.includes(shown))itemSprite(slot,road,shown,0,0,20)
  else if(shown)slot.drawImage(itemBadge(shown)||icon(shown),0,0)
  $('slot').hidden=focus.duelAge!=null||s.mode==='trial'||!s.enabled
  const seconds=Math.max(0,Math.ceil((focus.expiry-signalTick)/60))
  text($('ammo'),focus.expiry&&focus.item===9?'×'+focus.ammo+'\u00a0·\u00a0'+seconds+'s':
    focus.expiry&&focus.item===11?seconds+'s':focus.ammo>1?'×'+focus.ammo:'')
  const hud=$('raceHud'),race=$('race')
  const compact=compactControls.matches
  const factor=Math.max(1,Math.floor(Math.min(race.clientWidth/224,race.clientHeight/(compact?158:112))))
  const width=Math.max(224,Math.floor(race.clientWidth/factor)),height=Math.max(compact?158:112,Math.floor(race.clientHeight/factor))
  if(hud.width!==width||hud.height!==height){
    hud.width=width;hud.height=height
    race.style.setProperty('--hud-px',100/width+'vw')
  }
  const native=raceHud(hud,road,{players,signalTick,settings:s},focus,shown,compact,$('rankFx'))
  race.classList.toggle('rom-hud',native)
  race.classList.toggle('leaders',native&&s.mode==='cup'&&players.some(p=>p.finish!=null))
  if(native){
    text($('speed'),Math.round(focus.v*3.6)+' km/h · Runde '+Math.min(focus.lap+1,s.laps)+' / '+s.laps+(record?' · Best '+time(record.time):''))
  }else{
    portrait($('badge'),focus.driver,focus.skin)
    text($('speed'),Math.round(focus.v*3.6)+' km/h · ◉ '+focus.coins)
  }
  const warning=state.objects.some(o=>o.kind===12&&o.lock===focus.n)
  const wrongWay=road.bearing?focus.wrong:!road.arena&&Math.abs(angle(focus.dir-road.at(focus.s).dir))>2.25
  const remaining=state.end==null?Infinity:Math.ceil((state.end-tick)/60)
  const countdown=road.art.lightArt?'':tick<0?String(Math.ceil(-tick/60)):tick<44?'LOS!':''
  text($('lights'),intro?['Startampel','Rot','Zweimal Rot','Grün'][intro.stage]:'')
  text($('signal'),countdown||(focus.rescue&&!focus.fall?'Bergung':warning?'Achtung!':''))
  if(gpFinish(focus)){
    text($('signal'),'')
    $('info').style.color=''
    text($('info'),'Ziel · '+focus.rank+'. Platz')
    return
  }
  if(focus.duelAge!=null){
    text($('signal'),'')
    $('info').style.color=''
    text($('info'),road.art.duelFont?'':focus.rank===1?'Gewonnen!':'2. Platz')
    return
  }
  const turbo=focus.spark||focus.turboLevel
  const notice=focus.finishAge!=null?(saved?'Neuer Rekord':'Ziel'):tick<0?road.name+(s.mirror?' · Mirror':''):wrongWay?'Falsche Richtung':remaining<=20?'Noch '+remaining+' s':focus.star?'Stern · '+Math.ceil(focus.star/60)+' s':focus.ghost?'Buu Huu · '+Math.ceil(focus.ghost/60)+' s':focus.mini?'Mini · '+Math.ceil(focus.mini/60)+' s':focus.rocket?'Autopilot':''
  $('info').style.color=!notice&&turbo?turboColors[turbo]:''
  text($('info'),notice||(turbo?turboLabels[turbo]:focus.item?items[focus.item]:focus.drift?'Drift':''))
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
        notice('Classic oder Horizons fehlt. Bitte beim Host in kart95-packs installieren und LANcade neu starten.')
        clearTimeout(noticeTimer)
        return
      }
      // Lobby changes, reconnects and results can share the same race tick.
      if(msg.state.revision<=revision)return
      revision=msg.state.revision
      snapshot(msg.state)
    }
    if(msg.type==='error')notice(msg.message)
  }
  ws.onclose=e=>{
    if(stopped||current!==ws)return
    if(volume)volume.gain.value=0
    soundtrack.update(null)
    if(e.code>=4001&&e.code<=4004){stopped=true;notice('Raum geschlossen');return}
    notice('Verbindung unterbrochen …');setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;soundtrack.reset();ws?.close();audio?.close()})
if(party){loadKeys();connect();requestAnimationFrame(render)}
