import { Track } from './track.js'
import { replay, silks } from './sprites.js'

const $=id=>document.getElementById(id)
const party=window.parent.PARTY
if(!party)location.replace('/')
const track=new Track($('track'))
const actions=['left','crop','right']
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
let watching=false, focusId, noticeTimer, nextBeat, lastSignal, lastBeat, lastCount, live=false
let ctx, sound=true
try { sound=localStorage.getItem('galopp.mute')!=='1' } catch {}
$('audio').setAttribute('aria-pressed',String(sound))
function soundOn(){
  if(!sound)return
  try{
    ctx??=new (window.AudioContext||window.webkitAudioContext)()
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  } catch {}
}
function tone(hz,duration=.08,volume=.04,to=hz,delay=0){
  if(!sound||ctx?.state!=='running')return
  const osc=ctx.createOscillator(), envelope=ctx.createGain(), start=ctx.currentTime+delay
  osc.type='triangle'
  osc.frequency.setValueAtTime(hz,start)
  osc.frequency.exponentialRampToValueAtTime(to,start+duration)
  envelope.gain.setValueAtTime(.0001,start)
  envelope.gain.exponentialRampToValueAtTime(volume,start+.007)
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration)
  osc.connect(envelope).connect(ctx.destination)
  osc.start(start)
  osc.stop(start+duration+.01)
}
$('audio').onclick=()=>{
  sound=!sound
  $('audio').setAttribute('aria-pressed',String(sound))
  try { localStorage.setItem('galopp.mute',sound?'0':'1') } catch {}
  soundOn()
  tone(800)
  $('audio').blur()
}
window.addEventListener('keydown',soundOn,{once:true})
window.addEventListener('pointerdown',soundOn,{once:true})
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
  send(action==='crop'?{type:'hit'}:{type:'attack',side:action})
  button.classList.add('pressed')
  setTimeout(()=>button.classList.remove('pressed'),90)
}
function keys(){
  for(const key of actions){
    const label=party?.keys?.label('galopp',key)||({left:'A',right:'D',crop:'Leertaste'})[key]
    $(key).querySelector('kbd').textContent=label.split(' / ')[0]
    $(key).title=label
  }
}
keys()
window.addEventListener('lancade-keys',keys)
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||!document.body.classList.contains('playing'))return
  const key=party?.keys?.action('galopp',event.code)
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
  $('event').textContent=state.trackLength+' m · '+(finished?'Ergebnis':'Sprintrennen')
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
  watching=!player
  if(player)focusId=id
  else if(!state.players.some(p=>p.id===focusId&&!p.dnf)){
    focusId=state.players.find(p=>!p.dnf)?.id??state.players[0]?.id
  }
  if(change){
    document.body.classList.toggle('playing',playing)
    $('banner').hidden=state.phase!=='lobby'
    $('panel').hidden=playing
    $('hud').hidden=!playing
    $('stage').querySelector('.roomInvite')?.classList.toggle('gone',state.phase!=='lobby')
    lastSignal=lastCount=lastBeat=null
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
    if(state.phase==='race')tone(950,.35,.08)
    if(state.phase==='finished'&&before?.phase==='race'){
      const tune=state.winners.includes(id)?[440,550,660,880,1100]:[660,550,440]
      tune.forEach((v,i)=>tone(v,.28,.085,v,i*.11))
    }
    track.resize()
  }
  if(!playing)panel()
  if(!player||!playing)return
  if(player.lastHitAt!=null&&player.lastHitAt!==before?.players.find(p=>p.id===id)?.lastHitAt){
    tone(740,.12,.08,1250)
    tone(1450,.13,.05,1590,.045)
  }
  const signal=player.kickAt??-1
  if(signal!==lastSignal&&lastSignal!=null&&age(state.now,signal)<200){
    tone(220,.35,.12,80)
    tone(105,.22,.11,58,.12)
  }
  lastSignal=signal
}

function controls(focus,now,hot){
  const playing=!watching&&focus.finishAt==null&&!focus.dnf
  visible($('actions'),playing)
  visible($('watch'),!playing)
  if(!playing){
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
  const launch=nextBeat<5&&focus.lastBeat<4
  text(buttons.crop,stun?'Aus dem Takt':kick?'Austritt!':hot?'Jetzt!':launch?
    'Starttakt '+(nextBeat+1)+' / 5':focus.hitCount+' Treffer')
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
  if(countdown&&count!==lastCount){ tone(420,.18,.07); lastCount=count }
  if(!countdown&&hot&&lastBeat!==nextBeat){ tone(510,.095,.05); lastBeat=nextBeat }
  const cue=$('cue'),kick=age(now,focus.kickAt)<600,stun=age(now,focus.stunAt)<800
  const hit=age(now,focus.lastHitAt)<350
  const message=stun?'Getroffen!':kick?'Daneben!':hit?'Tempo +1':hot?'Jetzt!':''
  visible(cue,!!message&&elapsed>370&&focus.finishAt==null)
  text(cue,message)
  cue.classList.toggle('bad',stun||kick)
  cue.classList.toggle('ready',hot&&!hit)
  controls(focus,now,hot)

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
  if(!active&&t-lastDraw<50)return
  lastDraw=t
  // Predict only the fraction between snapshots. A connection outage must
  // never create a second, local race or invent a finish.
  const dt=Math.max(0,Math.min(active?105:Infinity,t-received))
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
  stopping=true
  clearTimeout(retryTimer)
  socket?.close()
})
window.addEventListener('pageshow',({persisted})=>{ if(persisted){stopping=false;connect()} })
connect()
