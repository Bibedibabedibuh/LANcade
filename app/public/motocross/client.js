import {botControls} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {LENGTH,score} from './physics.js'
import {createScene,riderColor} from './scene.js'
import {bikeAudio} from './audio.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
const node=(tag,value='')=>{const el=document.createElement(tag);el.textContent=value;return el}
const scene=createScene($('race')),audio=bikeAudio($('audio')),podium=gameReport('Mini Motocross')
const levels=['Leicht','Mittel','Schwer']
const actions={gas:'Gas',brake:'Bremse',back:'Zurücklehnen',forward:'Vorlehnen'}
const format=s=>s==null?'–':s.toFixed(2).replace('.',document.documentElement.lang==='en'?'.':',')+' s'
let ws,id,state,previous,received=0,stopped=false,watch=false,retry,noticeTimer,follow,signalUntil=0
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const host=()=>!watch&&state?.hostId===id
const mine=()=>state?.players.find(p=>p.id===id)
const racing=()=>state?.phase==='countdown'||state?.phase==='running'
const viewing=()=>watch||!mine()||mine().finish!=null||mine().dnf
const focus=()=>state.players.find(p=>p.id===follow)||mine()||state.players[0]
const sorted=()=>state.players.slice().sort((a,b)=>a.rank-b.rank)
function notice(msg,delay=0){
  clearTimeout(noticeTimer)
  text($('notice'),msg)
  $('notice').hidden=!msg
  if(delay)noticeTimer=setTimeout(()=>notice(''),delay)
}

function ready(){
  if(state?.phase!=='lobby')return
  $('start').hidden=!host()
  $('start').disabled=!host()||!party.ready?.all||ws?.readyState!==1
  text($('waiting'),watch?'Du schaust zu':!party.ready?.all?'Warte, bis alle bereit sind.':host()?'':'Warte auf den Host')
}
function bindings(){
  $('controls').replaceChildren(...Object.entries(actions).map(([k,label])=>{
    const item=node('span')
    item.append(node('kbd',party.keys.label('motocross',k)),' ',node('span',label))
    item.title=party.keys.padLabel('motocross',k)
    return item
  }))
}
$('bindings').onclick=()=>party.openKeys()
$('start').onclick=()=>{
  if(host()&&!$('start').disabled&&state.phase==='lobby')send({type:'start',round:state.round})
}
window.addEventListener('partyreadychange',ready)
function changeBot(action,botId,level=Number($('level').value)){
  if(host()&&state.phase==='lobby')send({type:'bot',round:state.round,action,id:botId,level})
}
function menu(){
  const {players}=state
  text($('count'),players.length+' / 12')
  $('roster').replaceChildren(...players.map(p=>{
    const row=node('div'),name=node('span',p.name)
    row.className='seat'+(p.id===id?' me':'')
    name.translate=false
    row.append(name)
    if(p.bot==null)party.portrait(name,p.id)
    if(p.bot!=null&&host()){
      const level=$('level').cloneNode(true)
      level.removeAttribute('id')
      level.setAttribute('aria-label','Bot-Stärke für '+p.name)
      level.value=String(p.bot)
      level.onchange=()=>changeBot('level',p.id,Number(level.value))
      row.append(level)
    }else if(!p.online||p.id===id||p.bot!=null){
      row.append(node('small',!p.online?'Offline':p.id===id?'Du':levels[p.bot]))
    }
    return row
  }))
  const count=players.filter(p=>p.bot!=null).length
  $('bots').hidden=!host()
  botControls($('botBar'),{host:host(),count,limit:12-players.length+count,onChange:changeBot})
  const src=host()&&party.qr()
  $('invite').hidden=!src
  if(src&&$('qr').getAttribute('src')!==src)$('qr').src=src
  bindings()
  ready()
}
function report(){
  const rows=sorted().map(p=>({...p,own:p.id===id,hint:p.dnf?'Nicht im Ziel':levels[p.bot],
    values:[format(p.finish),p.tricks,format(p.time)],detail:p.dnf?'Nicht im Ziel':format(p.time)}))
  podium.present({rows,send,report:state.report,host:host(),session:state.session,canAdvance:!watch&&!mine()?.dnf,
    columns:['Fahrzeit','Trickpunkte','Gesamtzeit'],meta:'Alpenpass',description:'Pro 100 Trickpunkte zählt eine Sekunde weniger.',
    again:host()&&(()=>send({type:'rematch',round:state.round})),againLabel:'Startplätze',
    back:()=>party.back(),backLabel:'Zur Lobby',
    stats:box=>box.append(statistics(['#','Name','Fahrzeit','Saltos','Stürze','Trickpunkte','Gesamtzeit'],
      rows.map(p=>({values:[p.rank,p.name,format(p.finish),p.flips,p.crashes,p.tricks,format(p.time)]}))))})
}

const keys=new Set(),touch=new Map()
let pad=new Set(),lastInput='',lastSend=0
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')
function mode(){
  return 'motocross'+(state?.phase==='lobby'?'Menu':state?.phase==='finished'?'Report':viewing()?'Watch':'')
}
function drive(force=false){
  if(!racing()||viewing())return
  const input={}
  for(const key of Object.keys(actions)){
    input[key]=pad.has(key)||[...touch.values()].includes(key)||party.keys.codes('motocross',key).some(c=>keys.has(c))
  }
  const code=JSON.stringify(input),now=performance.now()
  if(!force&&code===lastInput&&(now-lastSend<190||!Object.values(input).some(Boolean)))return
  lastInput=code
  lastSend=now
  for(const button of $('touch').children)button.classList.toggle('active',input[button.dataset.drive])
  send({type:'input',round:state.round,...input})
}
function clear(){
  pad.clear()
  keys.clear()
  touch.clear()
  lastInput=''
  drive(true)
}
function board(open){
  $('board').hidden=!open
  $('liveRanks').setAttribute('aria-expanded',String(open))
  if(open)ranking()
}
function cycle(delta){
  const all=state.players.filter(p=>!p.dnf)
  if(!all.length)return
  const index=all.findIndex(p=>p.id===focus().id)
  follow=all[(index+delta+all.length)%all.length].id
  scene.reset()
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
$('liveRanks').onclick=()=>board($('board').hidden)
$('close').onclick=()=>board(false)
function press(action){
  if(action==='ranks')return $('liveRanks').click()
  if(action==='add')return $('botBar').querySelector('[data-bot-action=add]')?.click()
  if(action==='left'||action==='right')return cycle(action==='left'?-1:1)
  if(action==='back'&&$('statistics')?.open)return $('statistics').close()
  const button=$(({start:'start',next:'nextAward',again:'again',back:'reportBack',stats:'details',skip:'skipReport',end:'finishReport'})[action])
  if(button?.getClientRects().length)button.click()
}
for(const button of $('touch').children){
  button.onpointerdown=e=>{
    e.preventDefault()
    if(!racing()||viewing())return
    button.setPointerCapture(e.pointerId)
    touch.set(e.pointerId,button.dataset.drive)
    drive()
  }
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>{
    if(touch.delete(e.pointerId))drive()
  }
}
window.addEventListener('keydown',e=>{
  if(!state||blocked()||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,input'))return
  const action=party.keys.action(mode(),e.code)
  if(!action)return
  e.preventDefault()
  if(e.repeat)return
  if(racing()&&!viewing()&&Object.hasOwn(actions,action)){keys.add(e.code);drive()}
  else press(action)
})
window.addEventListener('keyup',e=>{if(keys.delete(e.code))drive()})
window.addEventListener('blur',clear)
window.addEventListener('lancade-keys',()=>{clear();bindings()})
window.addEventListener('keydown',audio.unlock)
window.addEventListener('pointerdown',audio.unlock)
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();audio.engine(null)}})
function poll(){
  if(!state||blocked()||!document.hasFocus()){
    if(pad.size||keys.size||touch.size)clear()
    return
  }
  let gp
  try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(gp||pad.size){
    const held=new Set(),context=mode()
    for(const [key,codes] of Object.entries(party.keys.padLayout(context))){
      if(gp&&codes.some(c=>c<32?gp.buttons[c]?.pressed:gp.axes[(c-32)>>1]*(c%2?1:-1)>(pad.has(key) ? .35 : .55))){
        held.add(key)
        if(!pad.has(key)&&(!context.endsWith('Menu')||key==='add')&&!(context==='motocross'&&Object.hasOwn(actions,key)))press(key)
      }
    }
    pad=held
  }
  drive()
}

function ranking(){
  $('rows').replaceChildren(...sorted().map(p=>{
    const row=node('div'),name=node('span',p.name)
    row.className='line'
    name.translate=false
    row.style.color=riderColor(p.id,focus().id)
    row.append(node('b',p.rank+'.'),name,node('b',p.tricks+' ★'),node('span',p.dnf?'–':p.finish==null?Math.floor(p.x)+' m':format(p.time)))
    return row
  }))
}
function signal(value,duration=950,crash=false){
  const el=$('signal')
  text(el,value)
  signalUntil=performance.now()+duration
  el.classList.toggle('crash',crash)
  el.hidden=!value
}
function hud(old){
  const p=focus(),was=old?.players.find(x=>x.id===p.id)
  $('watch').hidden=!viewing()
  $('touch').hidden=viewing()
  text($('focus'),p.name)
  $('focus').translate=false
  text($('position'),p.rank+' / '+state.players.length)
  text($('time'),format(p.finish??p.elapsed))
  text($('total'),format(Math.max(0,score(p))))
  text($('points'),p.tricks)
  text($('speed').firstElementChild,Math.round(Math.hypot(p.vx,p.vy)*3.6))
  $('distance').style.width=100*p.x/LENGTH+'%'
  for(const [i,dot] of [...$('dots').children].entries()){
    const r=state.players[i]
    if(!r)continue
    dot.style.left=100*r.x/LENGTH+'%'
    dot.style.background=riderColor(r.id,p.id)
    dot.style.zIndex=r.id===p.id?1:0
  }
  $('remaining').hidden=state.remaining>25
  if(state.remaining<=25)text($('remaining'),Math.ceil(state.remaining)+' s')
  if(!$('board').hidden)ranking()
  audio.engine(state.phase==='running'?p:null,keys.size||touch.size||pad.size)
  if(state.phase==='countdown'){
    const n=Math.ceil(state.countdown)
    if(n!==Math.ceil(old?.countdown)){signal(String(n),1100);audio.cue('count')}
  }else if(old?.phase==='countdown'){
    signal('Los!',700)
    audio.cue('go')
  }else if(was){
    if(was.grounded&&!p.grounded)audio.cue('jump')
    if(!was.grounded&&p.grounded&&!p.crash)audio.cue('land')
    if(p.event===was.event)return
    audio.cue(p.feedback)
    if(p.feedback==='trick')signal((p.combo<0?'Frontflip':'Backflip')+' ×'+Math.abs(p.combo)+'  +'+100*Math.abs(p.combo)+' ★')
    if(p.feedback==='crash')signal('Sturz!',1100,true)
    if(p.feedback==='finish')signal('Ziel! · '+format(p.time),2400)
  }
}
function receive(next){
  const old=state
  state=next
  const changed=old?.phase!==next.phase||old.round!==next.round
  if(changed){
    const launch=old?.phase==='countdown'&&next.phase==='running'
    if(!launch){clear();board(false);signal('');scene.reset();follow=mine()?.id}
    if(!racing())audio.engine(null)
    $('setup').hidden=state.phase!=='lobby'
    $('play').hidden=!racing()
    document.querySelector('header').hidden=next.phase==='finished'
    if(next.phase!=='finished')podium.stop()
    if(racing())$('dots').replaceChildren(...next.players.map(()=>node('i')))
  }
  if(next.phase==='lobby')return menu()
  if(next.phase==='finished')return report()
  previous=changed?null:old
  received=performance.now()
  hud(old)
}
// Interpolate two server snapshots. Never interpolate a crash across a checkpoint.
function draw(now){
  if(stopped)return
  poll()
  if(racing()){
    const fraction=Math.min(1,Math.max(0,(now-received)/40))
    const riders=state.players.map((p,i)=>{
      const last=previous?.players[i]
      if(!last||last.id!==p.id||p.x<last.x||p.x-last.x>4||fraction===1)return p
      const value=k=>last[k]+fraction*(p[k]-last[k])
      const angle=p.angle-last.angle
      return {...p,x:value('x'),y:value('y'),angle:last.angle+fraction*Math.atan2(Math.sin(angle),Math.cos(angle))}
    })
    scene.draw(riders,focus().id,now)
    if(now>signalUntil)$('signal').hidden=true
  }
  requestAnimationFrame(draw)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(socket!==ws||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=m.watch;notice('');clear()}
    if(m.type==='state')receive(m.state)
    if(m.type==='error')notice(m.message,3000)
  }
  socket.onclose=({code})=>{
    if(stopped||socket!==ws)return
    clear();audio.engine(null);ready()
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{
  stopped=true
  clearTimeout(retry)
  clearTimeout(noticeTimer)
  podium.stop()
  ws?.close()
  audio.close()
})
connect()
requestAnimationFrame(draw)
