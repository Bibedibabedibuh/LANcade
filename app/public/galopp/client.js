import { Track } from './track.js'
import { replay, silks } from './sprites.js'
import { RaceMusic } from './music.js'

const $=id=>document.getElementById(id)
const party=window.parent.PARTY
if(!party)location.replace('/')
const track=new Track($('track'))
const actions=['left','crop','jump','right']
const sideButtons=['left','right']
const time=ms=>(ms/1000).toFixed(2).replace('.',',')+' s'
const text=(el,value)=>{ if(el.textContent!==value)el.textContent=value }
const visible=(el,show)=>{ if(el.hidden===show)el.hidden=!show }
const age=(now,at)=>at==null?Infinity:now-at
const order=(a,b)=>Number(a.dnf)-Number(b.dnf)||b.distance-a.distance||
  (a.finishAt??Infinity)-(b.finishAt??Infinity)||a.lane-b.lane
const markerMap=new Map()
const buttons=Object.fromEntries(actions.map(id=>[id,$(id).querySelector('small')]))
const impactCanvas=$('impact').querySelector('canvas'), impactLabel=$('impact').querySelector('strong')
let id, state, received, socket, stopping=false, retry=0, retryTimer
let watching=false, focusId, noticeTimer, nextBeat, lastSignal, live=false
let sound=true,origin=null,practice=null,practiceTimer,practiceBeat=-1
const music=new RaceMusic()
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
  text($('listen').lastElementChild,'120 BPM')
}
function verdict(ms){
  return Math.abs(ms)<=state.perfect?'Perfekt!':Math.abs(ms)<=state.window?'Im Takt!':ms<0?'Zu früh!':'Zu spät!'
}
function phraseAt(beats,index){
  let first=index, last=index
  while(first>0&&beats[first]-beats[first-1]===state.interval)first--
  while(last+1<beats.length&&beats[last+1]-beats[last]===state.interval)last++
  return {first,count:last-first+1,index:index-first}
}
function rehearse(){
  if(state?.phase!=='lobby')return
  const now=performance.now()
  if(practice===null){
    audio(true)
    practice=now+120
    music.sync(practice,state.interval,0,true,state.beats)
    $('listen').setAttribute('aria-pressed','true')
    text($('listen').firstElementChild,'♫ Im Takt tippen')
    practiceTimer=setTimeout(stopPractice,state.beats.at(-1)+650)
    return
  }
  const slot=Math.round((now-practice)/state.interval)*state.interval
  const i=state.beats.indexOf(slot), ms=now-practice-slot
  const hit=i>=0&&Math.abs(ms)<=state.window
  if(hit&&practiceBeat===i)return
  if(hit)practiceBeat=i
  music.stroke(!hit?'miss':Math.abs(ms)<=state.perfect?'perfect':'hit',Math.max(0,slot),
    i<0?0:phraseAt(state.beats,i).index)
  text($('listen').lastElementChild,i<0?(slot<=0?'Zu früh!':'Pause!'):verdict(ms))
}
$('listen').onclick=rehearse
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
  if(!live||state?.phase!=='race'||watching||button.disabled)return
  send(action==='crop'?{type:'hit'}:action==='jump'?{type:'jump'}:{type:'attack',side:action})
  button.classList.add('pressed')
  setTimeout(()=>button.classList.remove('pressed'),90)
}
function keys(){
  for(const key of actions){
    const label=party?.keys?.label('galopp',key)||({left:'A',right:'D',crop:'Leertaste',jump:'W'})[key]
    $(key).querySelector('kbd').textContent=label.split(' / ')[0]
    $(key).title=label
    if($(key+'Key'))text($(key+'Key'),label.split(' / ')[0])
  }
}
keys()
window.addEventListener('lancade-keys',keys)
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey)return
  const key=party?.keys?.action('galopp',event.code)
  if(!document.body.classList.contains('playing')){
    if(state?.phase==='lobby'&&key==='crop'&&(practice!==null||event.target===$('listen'))){
      event.preventDefault()
      if(!event.repeat)rehearse()
    }
    return
  }
  if(!actions.includes(key))return
  event.preventDefault()
  if(!event.repeat)act(key)
})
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
$('reset').onclick=()=>send({type:'lobby'})
$('back').onclick=()=>party.back()

function panel(){
  const host=state.hostId===id, finished=state.phase==='finished'
  const riders=state.players.slice()
  if(finished)riders.sort(order)
  $('heading').textContent=finished?'Zieleinlauf':'Startboxen'
  $('seats').textContent=finished?'Zeit':riders.length+' / 12'
  $('event').textContent=state.trackLength+' m · '+(finished?'Ergebnis':'Rhythmusrennen')
  $('riders').replaceChildren()
  for(const p of riders){
    const row=document.createElement('li')
    row.style.setProperty('--silk',silks[p.avatar][0])
    row.classList.toggle('self',id===p.id)
    row.classList.toggle('win',state.winners.includes(p.id))
    const bib=document.createElement('b'),name=document.createElement('span'),more=document.createElement('small')
    bib.textContent=finished?(p.place?p.place+'.':'–'):String(p.lane+1).padStart(2,'0')
    name.textContent=p.name+(id===p.id?' (du)':'')
    more.textContent=finished?(p.finishAt!=null?time(p.finishAt-state.startAt):'Nicht im Ziel')
      :!p.online?'Offline':p.id===state.hostId?'Host':'Bereit'
    row.append(bib,name,more)
    $('riders').append(row)
  }
  $('audience').hidden=!state.spectators
  $('audience').textContent=state.spectators+' am Zuschauen'
  $('rules').hidden=finished
  $('listen').hidden=finished
  const self=riders.find(r=>r.id===id)
  $('recap').hidden=!finished||!self
  if(finished&&self){
    text($('recap'),self.perfects+' perfekt · Beste Serie '+self.bestCombo+' · '+self.cleared+' / '+state.hurdles.length+' Hürden')
  }
  $('start').disabled=!host||!live
  $('start').hidden=!host||(finished&&state.session)
  $('start').textContent=finished?'Revanche':'Rennen starten'
  $('reset').hidden=!host||!finished||state.session
  $('back').hidden=!finished
  $('ready').hidden=host||finished
  $('ready').textContent=watching?'Du schaust zu.':'Bereit · Warten auf den Host'
  if(finished&&id===focusId){
    const top=state.winners.includes(id)
    $('event').textContent=top?'Zielsieg · '+state.trackLength+' m':'Ergebnis · '+state.trackLength+' m'
  }
}

function snapshot(next){
  const change=!state||state.phase!==next.phase||state.startAt!==next.startAt
  const before=state
  received=performance.now()
  state=next
  const player=state.players.find(p=>p.id===id&&!p.dnf)
  const playing=state.phase==='countdown'||state.phase==='race'
  if(practice!==null&&state.phase!=='lobby')stopPractice()
  watching=!player
  const oldFocus=focusId
  if(player)focusId=id
  else if(!state.players.some(p=>p.id===focusId&&!p.dnf)){
    focusId=state.players.find(p=>!p.dnf)?.id??state.players[0]?.id
  }
  if(oldFocus!==focusId)nextBeat=0
  // Estimate gate time in the local performance clock. Prefer prompt packets,
  // slowly absorb clock skew, and keep the music and the rendered track together.
  if(playing){
    const estimate=received+state.startAt-state.now
    const reset=origin===null||before?.startAt!==state.startAt
    if(reset||Math.abs(estimate-origin)>350)origin=estimate
    else origin+=Math.min(.06,(estimate-origin)*.15)
    const focus=state.players.find(p=>p.id===focusId)??state.players[0]
    state.beats=focus.groups.flatMap(([at,n])=>Array.from({length:n},(_,i)=>at+i*state.interval))
    const distance=focus.distance
    music.sync(origin,state.interval,distance>=state.trackLength-200?2:distance>=state.trackLength/2?1:0,reset,state.beats)
  }else if(origin!==null){
    origin=null
    music.stop()
  }
  if(change){
    document.body.classList.toggle('playing',playing)
    $('banner').hidden=state.phase!=='lobby'
    $('panel').hidden=playing
    $('hud').hidden=!playing
    $('stage').querySelector('.roomInvite')?.classList.toggle('gone',state.phase!=='lobby')
    lastSignal=null
    nextBeat=0
    markerMap.clear()
    $('markers').replaceChildren()
    for(const p of state.players){
      const dot=document.createElement('i')
      dot.style.setProperty('--silk',silks[p.avatar][0])
      dot.className=p.id===focusId?'you':''
      markerMap.set(p.id,dot)
      $('markers').append(dot)
    }
    if(state.phase==='finished'&&before?.phase==='race'){
      const tune=state.winners.includes(id)?[440,550,660,880,1100]:[660,550,440]
      tune.forEach((v,i)=>tone(v,.28,.085,v,i*.11))
    }
    track.resize()
  }
  if(!playing)panel()
  if(!player||!playing)return
  const previous=before?.players.find(p=>p.id===id)
  if(previous&&player.lastHitAt!==previous.lastHitAt&&age(state.now,player.lastHitAt)<180){
    const grade=player.bonusAt===player.lastHitAt?'bonus':Math.abs(player.offset)<=state.perfect?'perfect':'hit'
    music.stroke(grade,state.beats[player.lastBeat],phraseAt(state.beats,player.lastBeat).index)
  }
  if(previous&&player.missAt!==previous.missAt&&age(state.now,player.missAt)<180)
    music.stroke('miss',Math.max(0,player.missAt-state.startAt))
  if(player.jumpAt!=null&&player.jumpAt!==previous?.jumpAt&&age(state.now,player.jumpAt)<180)tone(350,.22,.07,1080)
  if(player.clearAt!=null&&player.clearAt!==previous?.clearAt&&age(state.now,player.clearAt)<180)tone(1568,.22,.07)
  const signal=player.kickAt??-1
  if(signal>=0&&signal!==player.missAt&&signal!==lastSignal&&lastSignal!=null&&age(state.now,signal)<200){
    tone(220,.35,.12,80)
    tone(105,.22,.11,58,.12)
  }
  lastSignal=signal
}

function controls(focus,now,hot,group){
  const playing=!watching&&focus.finishAt==null&&!focus.dnf
  visible($('actions'),playing)
  visible($('watch'),!playing)
  if(!playing){
    $('jumpCue').hidden=true
    const seconds=Math.max(0,Math.ceil((state.endAt-now)/1000))
    text($('watch'),watching?'Zuschauen · '+focus.name:
      'Im Ziel · '+time(focus.finishAt-state.startAt)+' · Noch max. '+seconds+' s')
    return
  }
  const stun=age(now,focus.stunAt)<800,kick=age(now,focus.kickAt)<600
  const blocked=state.phase!=='race'||stun||kick||!live
  const crop=$('crop')
  crop.disabled=blocked
  crop.classList.toggle('now',hot&&!blocked)
  crop.classList.toggle('bad',kick||stun)
  crop.classList.toggle('rest',group.rest&&!kick&&!stun)
  const struck=age(now,focus.lastHitAt)<270
  text(buttons.crop,stun?'Aus dem Takt':kick?'Austritt!':struck?'+'+(focus.bonusAt===focus.lastHitAt?2:1)+' Tempo':
    group.done?'Ausreiten':group.rest?'Pause':(group.index+1)+' / '+group.count)
  const obstacle=state.hurdles[focus.nextHurdle], jump=$('jump')
  const toFence=obstacle-focus.distance, ms=1000*toFence/Math.max(1,focus.speed)
  const available=!blocked&&age(now,focus.jumpAt)>=state.jump.cooldown
  const takeOff=available&&ms>=state.jump.late&&ms<=state.jump.early
  const cleared=age(now,focus.clearAt)<1100
  const crash=age(now,focus.crashAt)<800
  jump.disabled=!available
  jump.classList.toggle('now',takeOff)
  jump.classList.toggle('near',ms<1900)
  const approaching=ms<1650&&ms>state.jump.late&&available&&(takeOff||group.rest)
  text(buttons.jump,cleared?'Geschafft!':crash?'Gerissen!':age(now,focus.jumpAt)<state.jump.duration?'In der Luft':
    takeOff?'Spring!':toFence<80?'In '+Math.ceil(toFence)+' m':focus.distance<state.trackLength/2?'Ab '+state.trackLength/2+' m':focus.cleared+' / '+state.hurdles.length)
  visible($('jumpCue'),approaching)
  text($('jumpCue'),takeOff?'↑ Spring!':'Hürde · '+Math.ceil(toFence)+' m')
  $('jumpCue').classList.toggle('now',takeOff)
  for(const side of sideButtons){
    const target=state.players.find(p=>p.id===focus[side+'Id'])
    const protectedNow=target&&age(now,target.stunAt)<2000
    $(side).disabled=blocked||focus.attackUsed||!target||protectedNow
    text(buttons[side],focus.attackUsed?'Verbraucht':!target?'–':protectedNow?'Geschützt':'1× '+target.name)
  }
}

function overlay(focus,now,hot){
  // Compare only server positions. The camera may have moved back a few
  // centimetres since the latest snapshot when the horse bucks.
  const rider=state.players.find(p=>p.id===focus.id)
  const ahead=state.players.filter(p=>p!==rider&&!p.dnf&&(p.distance>rider.distance||
    (p.finishAt!=null&&rider.finishAt!=null&&p.finishAt<=rider.finishAt-1))).length
  text($('rank'),String(ahead+1))
  text($('field'),' / '+state.players.length)
  text($('speed'),String(Math.round(Math.max(0,focus.speed)*3.6)))
  text($('level'),'Stufe '+focus.level)
  text($('metres'),Math.floor(focus.distance)+' / '+state.trackLength+' m')
  for(const p of state.players){
    const dot=markerMap.get(p.id)
    const pct=p.distance/state.trackLength*100+'%'
    if(dot){ dot.style.left=pct; dot.hidden=p.dnf }
    if(focus.id===p.id)$('route').style.setProperty('--position',pct)
  }
  const countdown=state.phase==='countdown'
  const elapsed=now-state.startAt
  const count=countdown?Math.max(1,Math.ceil(-elapsed/1000)):0
  visible($('count'),countdown||elapsed<370)
  text($('count'),countdown?String(count):'Los!')
  const beats=state.beats
  // Keep the last lamp visible for the impact before showing the next run.
  const showLast=nextBeat>0&&elapsed-beats[nextBeat-1]<310
  const slot=showLast?nextBeat-1:nextBeat
  const group=phraseAt(beats,slot)
  group.done=slot===beats.length
  group.rest=group.done||slot>0&&group.index===0&&beats[slot]-elapsed>410
  for(let i=0;i<lamps.length;i++){
    const n=group.first+i
    visible(lamps[i],!group.done&&i<group.count)
    lamps[i].classList.toggle('lit',n<=focus.lastBeat&&n>focus.lastBeat-focus.combo)
    lamps[i].classList.toggle('beat',n===nextBeat&&hot)
  }
  text($('phrase'),group.done?'Zielgerade':group.rest?'Pause':group.count===10?'Finale':group.count+'er')
  text($('chain'),group.rest&&!group.done?'Dann '+group.count+'×':focus.combo?'Serie ×'+focus.combo:'120 BPM')
  $('pulse').classList.toggle('fire',focus.combo>=8||group.count===10)
  $('pulse').classList.toggle('rest',group.rest)
  controls(focus,now,hot,group)
  const cue=$('cue'),kick=age(now,focus.kickAt)<600,stun=age(now,focus.stunAt)<800
  const hit=age(now,focus.lastHitAt)<285
  const extra=age(now,focus.bonusAt)<390
  const message=stun?'Getroffen!':kick?focus.crashAt===focus.kickAt?'Hürde gerissen!':focus.restMiss?'Pause verpasst!':verdict(focus.offset):
    extra?'Serie! +2':hit?verdict(focus.offset):''
  visible(cue,!!message&&elapsed>370&&focus.finishAt==null&&$('jumpCue').hidden)
  text(cue,message)
  cue.classList.toggle('bad',stun||kick)
  cue.classList.toggle('ready',!kick&&!stun&&(extra||hit&&Math.abs(focus.offset)<=state.perfect))

  // Both involved screens get the same side-view action cut-in.
  const victim=state.players.find(q=>q.attackedBy===focus.id&&age(now,q.stunAt)<980)
  const target=age(now,focus.stunAt)<980?focus:victim
  const attacker=target&&state.players.find(p=>p.id===target.attackedBy)
  visible($('impact'),!!attacker)
  if(attacker){
    const side=attacker.attackSide
    $('impact').classList.toggle('flip',side==='right')
    text(impactLabel,side==='right'?attacker.name+' → '+target.name:target.name+' ← '+attacker.name)
    replay(impactCanvas,attacker,target,age(now,target.stunAt))
  }
}
let lastDraw=0
function render(t){
  requestAnimationFrame(render)
  if(!state||document.hidden||!state.players.length)return
  const active=state.phase==='race'||state.phase==='countdown'
  if(practice!==null){
    const delta=t-practice
    const slot=Math.round(delta/state.interval)*state.interval
    const i=state.beats.indexOf(slot)
    const label=i<0?(slot<=0?'♫ Bereit':'♫ Pause'):'♫ '+(phraseAt(state.beats,i).index+1)+' / '+phraseAt(state.beats,i).count
    text($('listen').firstElementChild,label)
    $('listen').classList.toggle('tick',i>=0&&Math.abs(delta-slot)<=state.window)
  }
  if(!active&&t-lastDraw<50)return
  lastDraw=t
  // Predict only the fraction between snapshots. A connection outage must
  // never create a second, local race or invent a finish.
  const dt=Math.max(0,Math.min(active?105:Infinity,active?t-origin+state.startAt-state.now:t-received))
  const now=state.now+dt, elapsed=state.startAt==null?-3000:now-state.startAt
  const frame={...state,players:state.players.map(p=>({...p,
    distance:Math.max(0,Math.min(state.trackLength,p.distance+p.speed*dt/1000))}))}
  const focus=frame.players.find(p=>p.id===focusId)??frame.players[0]
  while(nextBeat<state.beats.length&&elapsed>state.beats[nextBeat]+state.window)nextBeat++
  const hot=focus.lastBeat<nextBeat&&Math.abs(elapsed-state.beats[nextBeat])<=state.window
  track.draw(frame,focus,now,nextBeat,hot)
  if(active)overlay(focus,now,hot)
}
requestAnimationFrame(render)

function connect(){
  if(!party||stopping)return
  clearTimeout(retryTimer)
  const ws=socket=new WebSocket('ws://'+location.host+'/socket/galopp')
  const timeout=setTimeout(()=>ws.close(),7500)
  ws.onmessage=({data})=>{
    if(socket!==ws||stopping)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){
      clearTimeout(timeout)
      id=msg.id
      live=true
      retry=0
      notice('')
    }else if(msg.type==='state')snapshot(msg.state)
    else if(msg.type==='error')notice(msg.message,2300)
  }
  ws.onclose=({code})=>{
    clearTimeout(timeout)
    if(socket!==ws||stopping)return
    live=false
    $('start').disabled=true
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
  stopPractice()
  music.close()
  stopping=true
  clearTimeout(retryTimer)
  socket?.close()
})
window.addEventListener('pageshow',({persisted})=>{ if(persisted){stopping=false;connect()} })
connect()
