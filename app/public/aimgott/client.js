import { RangeView, lockMouse } from './range-view.js'
import { practiceField } from './practice.js'
import { Soundtrack } from './audio.js'
import { weapon, cooldown, targetAt } from './geometry.js'

const $ = id=>document.getElementById(id)
const party=window.parent.PARTY
if(!party)location.replace('/')
const range=new RangeView($('range'))
const practice=practiceField($('testField'),range)
let music=new Soundtrack(), muted=false
let state,id,socket,stopping=false,connected=false,attempts=0,retry,noticeTimer
let received=0,missUntil=0,lastCount,messageUntil=0,previousList='',direct=false
let paintedTarget=null,paintedAt=0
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
const key=name=>'lancade.aimgott.'+name+'.'+(party?.name||'').toLowerCase()
function save(name,value){try{localStorage.setItem(key(name),value)}catch{}}
function read(name){try{return localStorage.getItem(key(name))}catch{return null}}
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
document.addEventListener('visibilitychange',()=>music.play(active(state)&&connected&&!document.hidden))
function updateKeys(){
  const label=k=>party?.keys.label('aimgott',k)||'–'
  $('moveKeys').textContent=['up','left','down','right'].map(k=>label(k).split(' / ')[0]).join(' · ')
  $('shootKey').textContent=label('shoot')
  $('zoomKey').textContent=label('zoom')
  $('trigger').textContent=' / '+label('shoot')+' · Esc für Maus'
  range.down.clear()
}
updateKeys()
window.addEventListener('lancade-keys',updateKeys)
function send(data){
  if(connected&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
}
for(const button of sides)button.onclick=()=>{
  const side=button.dataset.side
  save('side',side)
  send({type:'side',side})
}
function speed(value,editing=false){
  if(!Number.isFinite(value))value=range.sensitivity
  range.sensitivity=Math.round(10*Math.max(.1,Math.min(10,value)))/10
  $('speed').value=range.sensitivity
  if(!editing)$('value').value=range.sensitivity.toFixed(1)
  save('sensitivity',range.sensitivity)
  practice.reset()
}
speed(Number(read('sensitivity'))||2.5)
$('speed').oninput=e=>speed(e.target.valueAsNumber)
$('value').oninput=e=>{if(e.target.validity.valid)speed(e.target.valueAsNumber,true)}
$('value').onchange=$('value').onblur=e=>speed(e.target.valueAsNumber)

// Losing pointer lock (Esc, tab switch, reconnect) must never open settings.
// Only the explicit button can bring the saved slider into the bottom bar.
function tune(open){
  const slider=$('settings')
  if(open===$('mouseTools').contains(slider))return
  if(open)$('tune').before(slider)
  else $('practice').before(slider)
  $('tune').setAttribute('aria-expanded',String(open))
  $('tune').textContent=open?'Fertig':'Maus'
}
$('tune').onclick=()=>tune($('tune').getAttribute('aria-expanded')!=='true')
function settings(){
  const playing=active(state)
  const mouse=playing&&self()&&!range.locked&&!range.mobile&&!direct&&!range.keyboard
  tune(false)
  $('mouseTools').hidden=!mouse
  $('audio').hidden=range.locked
  $('zoom').hidden=!playing||state.stage!==3||!self()||range.locked
}
let capturing=false
async function capture(){
  if(range.locked||range.mobile||direct||capturing)return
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
  range.down.clear();range.shooting=false
  if(range.locked)document.exitPointerLock()
}
document.addEventListener('pointerlockchange',()=>{
  range.keyboard=false
  range.down.clear();range.shooting=false
  if(!range.locked)range.yaw=range.pitch=0
  settings()
})
document.addEventListener('mousemove',e=>{if(active(state))range.mouse(e)})
window.addEventListener('blur',()=>{
  range.down.clear();range.shooting=false;swipe=null
  tune(false)
})
$('start').onclick=e=>{
  if(e.pointerType!=='touch')capture()
  send({type:'start'})
  $('start').blur()
}
$('back').onclick=()=>party.back()
$('resume').onclick=capture
function zoom(){
  if(!active(state)||!self()||state.stage!==3||state.nextStageAt)return
  range.cycle()
  if(range.zoom&&range.mobile)feedback('Wischen zum Zielen · Tippen zum Schießen','',1200)
}
$('zoom').onclick=zoom
function shoot(event){
  if(!connected||state?.phase!=='running'||state.nextStageAt)return
  const p=self(),now=estimate(),t=performance.now()
  if(!p||t<range.nextShot||now<Math.max(missUntil,p.cooldownUntil))return
  const point=range.point(t,event)
  if(!point)return
  range.nextShot=t+cooldown(state.stage,p.side)
  range.fire(t,gun())
  music.effect('shoot',gun())
  // Match a moving plate to the actual frame the player saw. Never transfer
  // a click to a different target received between two animation frames.
  send({type:'shoot',roundId:state.roundId,targetId:paintedTarget?.id??null,
    aimAt:paintedTarget?.motion?paintedAt:undefined,...point})
}
let swipe
$('range').addEventListener('pointerdown',e=>{
  if(!e.isPrimary||!active(state)||!self())return
  e.preventDefault()
  if(e.pointerType==='mouse'&&!range.locked&&!direct){capture();return}
  if(e.button===2){zoom();return}
  if(e.button!==0)return
  if(!range.locked)range.keyboard=false
  if(!range.locked&&range.zoom){
    swipe={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}
    range.canvas.setPointerCapture(e.pointerId)
    return
  }
  range.shooting=range.locked&&state.stage===2
  shoot(e)
})
window.addEventListener('pointermove',e=>{
  if(!swipe||e.pointerId!==swipe.id)return
  const dx=swipe.x-e.clientX,dy=swipe.y-e.clientY
  if(!swipe.moved&&Math.hypot(dx,dy)<5)return
  swipe={x:e.clientX,y:e.clientY,id:e.pointerId,moved:true}
  const a=2/Math.min(range.w,range.h)
  range.rotate(dx*a,dy*a)
})
window.addEventListener('pointerup',e=>{
  if(swipe?.id===e.pointerId){
    if(!swipe.moved&&range.zoom)shoot(e)
    swipe=null
  }
  range.shooting=false
})
window.addEventListener('pointercancel',()=>{range.shooting=false;swipe=null})
$('range').addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
  if(!active(state)||!self()||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==='INPUT')return
  if(e.code==='Escape'){
    range.keyboard=false;range.shooting=false;range.down.clear();settings()
    return
  }
  const action=party.keys.action('aimgott',e.code)
  if(!action)return
  e.preventDefault()
  if(e.repeat)return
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
function feedback(message,kind='',ms=1600){
  setText($('feedback'),message)
  $('feedback').className=kind
  messageUntil=performance.now()+ms
}
function panel(){
  const done=state.phase==='finished', host=id===state.hostId
  const players=state.players, viewer=!self()
  $('loadout').hidden=done&&state.session
  for(const button of sides)button.setAttribute('aria-pressed',String((self()?.side??read('side')??'ct')===button.dataset.side))
  $('players').classList.toggle('results',done)
  $('players').replaceChildren()
  $('rules').hidden=done
  $('recap').hidden=!done
  $('mission').textContent=done?'Schießstand · Auswertung':'Reflex-Shooter · 1–12 Spieler'
  $('heading').textContent=done?'Ergebnis':'Am Schießstand'
  $('seats').textContent=done?'Kills':players.length+' / 12'
  const place=p=>state.places.findIndex(group=>group.includes(p.id))+1
  const sorted=done?players.slice().sort((a,b)=>(place(a)||99)-(place(b)||99)):players
  for(const p of sorted){
    const mine=p.id===id
    const li=document.createElement('li')
    li.className='line'+(mine?' mine':'')+(!p.online||p.dnf?' offline':'')+(place(p)===1?' winner':'')
    const add=(tag,str,name='')=>{
      const el=document.createElement(tag);el.className=name;el.textContent=str
      li.append(el);return el
    }
    if(done)add('span',p.dnf?'–':place(p)+'.','place')
    add('small',p.side.toUpperCase()).style.color=p.side==='ct'?'#9ddaff':'#ffc257'
    add('span',p.name,'name')
    if(mine)add('em','DU')
    if(done){
      add('small',p.dnf?'Aufgegeben':best(p.bestMs))
      add('b',p.score)
    }else if(!p.online)add('small','Offline')
    $('players').append(li)
  }
  $('audience').hidden=!state.spectators
  $('audience').textContent=(viewer?'Du schaust zu. ':'')+state.spectators+' Zuschauer'
  if(done){
    const fastest=players.filter(p=>p.bestMs!=null&&!p.dnf).sort((a,b)=>a.bestMs-b.bestMs)[0]
    $('recap').textContent=fastest?'Schnellster Treffer von '+fastest.name+' in '+best(fastest.bestMs)+'.':'Keine Treffer.'
  }
  $('start').hidden=!host||done&&state.session
  $('start').disabled=!connected
  $('start').textContent=done?'Revanche starten':'Spiel starten'
  $('wait').hidden=!$('start').hidden
  $('wait').textContent=done&&state.session?'Gleich geht’s zur Sessionwertung …':viewer?'Du schaust zu.':'Der Host startet das Spiel.'
  $('back').hidden=state.session
}

function standings(){
  const valid=state.players.filter(p=>!p.dnf)
  const sorted=valid.slice().sort((a,b)=>b.kills-a.kills||b.score-a.score)
  const shown=sorted.slice(0,4)
  if(self()&&!shown.includes(self()))shown[3]=self()
  const key=shown.map(p=>[p.id,p.name,p.kills,p.score,p.side].join('/')).join(',')
  if(previousList===key)return
  previousList=key
  $('standings').replaceChildren()
  for(const p of shown){
    const row=document.createElement('div')
    row.className=p.side+(p.id===id?' me':'')
    const name=document.createElement('span')
    name.textContent=(p.id===id?'DU':p.name)+' · '+p.side.toUpperCase()
    const points=document.createElement('b')
    points.textContent=p.kills+'/3'
    row.append(name,points)
    $('standings').append(row)
  }
}
function snapshot(next){
  const prev=state
  state=next
  received=performance.now()
  if(active(state)&&(state.roundId!==prev?.roundId||state.leg!==prev?.leg)){
    practice.stop()
    paintedTarget=null
    missUntil=0;lastCount=null
    swipe=null
    const keepKeyboard=range.keyboard&&prev?.roundId===state.roundId
    range.reset()
    range.keyboard=keepKeyboard
    setText($('zoom'),'Zoom')
    feedback(state.leg===1?'':roundLabel(state.leg),'hit',650)
  }
  if(state.phase!==prev?.phase||state.leg!==prev?.leg){
    document.body.classList.toggle('playing',active(state))
    $('poster').hidden=$('panel').hidden=active(state)
    $('gameplay').hidden=!active(state)
    if(!active(state))release()
    settings()
    music.play(active(state)&&!document.hidden)
    if(state.phase==='running'&&prev?.phase==='countdown'){
      music.effect('go');feedback('Los!', 'hit',500)
    }
    if(state.phase==='finished')music.effect('finish')
    window.scrollTo(0,0)
  }
  if(!active(state)){panel();return}
  if(state.target&&state.target.id!==prev?.target?.id){
    if(estimate()>=missUntil)feedback('')
    music.effect('appear')
  }else if(prev?.target&&state.number!==prev.number)feedback('Zeit vorbei', 'miss',640)
  const hit=state.lastHit
  if(hit&&prev?.lastHit?.id!==hit.id&&state.now-hit.at<800){
    const mine=id===hit.playerId
    const name=state.players.find(p=>p.id===hit.playerId)?.name
    if(mine)range.lastHit=performance.now()
    music.effect(mine?'hit':'rival')
    feedback((mine?'Treffer!':name+' trifft!')+'  +1  ·  '+best(hit.ms),mine?'hit':'',1200)
  }
  const p=self(), valid=state.players.filter(q=>!q.dnf)
  setText($('metres'),state.target?state.target.depth+' m':'')
  $('change').hidden=!state.nextStageAt
  if(state.nextStageAt&&state.nextStageAt!==prev?.nextStageAt){
    const winner=state.players.find(q=>q.id===state.winners[state.leg-1])
    const result=winner?winner.name+' gewinnt Runde '+state.leg:'Runde '+state.leg+' vorbei'
    const nextRound=document.createElement('small')
    nextRound.textContent=state.leg<6?roundLabel(state.leg+1):'Zur Auswertung'
    $('change').replaceChildren(result,nextRound)
  }
  setText($('number'),state.leg)
  setText($('mode'),mode(state.leg))
  $('mode').classList.toggle('moving',state.leg%2===0)
  setText($('scoreLabel'),p?'Kills':'Spitze')
  setText($('score'),p?.kills??Math.max(0,...valid.map(q=>q.kills)))
  setText($('rank'),p?valid.filter(q=>q.score>p.score).length+1:'–')
  setText($('field'),'/'+valid.length)
  setText($('best'),p?p.score+' gesamt · '+best(p.bestMs):'')
  setText($('zoomHint'),state.stage===3?' · Rechtsklick oder '+$('zoomKey').textContent+' Zoom':'')
  $('hints').hidden=!p
  standings()
}

function render(t){
  requestAnimationFrame(render)
  if(document.hidden||!active(state)||!connected)return
  const p=self(),now=estimate(),countdown=state.phase==='countdown'
  const lock=Math.max(p?.cooldownUntil??0,missUntil)-now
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
  $('weapon').classList.toggle('miss',lock>0)
  setText($('status'),!p?'Zuschauer':titles[gun()]+(lock>0&&state.stage===3?' · Laden':''))
  paintedTarget=targetAt(state.target,now)
  paintedAt=now
  const frame=paintedTarget===state.target?state:{...state,target:paintedTarget}
  range.draw(frame,gun(),t,lock>0,id,!p)
  if(range.shooting&&range.firstPerson&&state.stage===2)shoot()
}
requestAnimationFrame(render)
function connect(){
  if(!party||stopping)return
  const ws=socket=new WebSocket('ws://'+location.host+'/socket/aimgott')
  const timer=setTimeout(()=>ws.close(),7500)
  ws.onmessage=({data})=>{
    if(ws!==socket||stopping)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){
      clearTimeout(timer)
      connected=true;attempts=0;id=msg.id;notice('')
      const side=read('side')
      if(side==='t'||side==='ct')send({type:'side',side})
    }else if(msg.type==='state'){
      snapshot(msg.state)
      if(active(state))music.play(!document.hidden)
    }else if(msg.type==='miss'){
      missUntil=msg.until
      feedback('Daneben!', 'miss', 450)
      music.effect('miss')
    }else if(msg.type==='error')notice(msg.message,2500)
  }
  ws.onclose=({code})=>{
    clearTimeout(timer)
    if(ws!==socket||stopping)return
    connected=false;release()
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
