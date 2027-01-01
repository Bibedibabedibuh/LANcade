import {drawScene} from './scene.js'
import {dressBots,miniature} from './figures.js'
import {botControls,botSeat} from '../bot-controls.js'
import {gameReport} from '../ceremony.js'

const party=window.parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
const teamName=side=>side==='left'?'Team Blau':'Team Orange'
const tint=side=>side==='left'?'blue':'orange'
const podium=gameReport('Gib ihm Tauziehen')
const canvas=$('canyon')
const preview=document.createElement('canvas')
preview.id='lineup'
preview.setAttribute('aria-label',canvas.getAttribute('aria-label'))
function mountPreview(){
  const facts=document.querySelector('.host-facts')
  if(facts&&!preview.isConnected)facts.after(preview)
}
window.addEventListener('lancaderoommenu',mountPreview)
mountPreview()
let ws,state,id,watch,stopped=false,seq=0,frame,retry,noticeTimer,reportTimer,flashTimer,goTimer
let showing=false,digit=null,pressed=new Set(),gamepadActive=false
const host=()=>id===state.hostId&&!watch
const me=()=>state.players.find(p=>p.id===id&&!p.bot)
const watching=()=>watch||!me()||me().dnf
const send=msg=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')

// Entirely local percussion and a short, rising call for the winning team.
let audio,master,audible=true
try{audible=localStorage.getItem('tauziehen.sound')!=='off'}catch{}
function unlock(){
  if(!audible||!window.AudioContext||document.hidden)return
  if(!audio){
    audio=new AudioContext()
    master=audio.createGain()
    master.gain.value=.36
    if(globalThis.LANcadeAudio?.effects!==false)master.connect(audio.destination)
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function tone(hz,to,duration,volume,delay=0,wave='triangle'){
  if(!audible||!audio||audio.state!=='running'||document.hidden)return
  const at=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain()
  osc.type=wave
  osc.frequency.setValueAtTime(hz,at)
  osc.frequency.exponentialRampToValueAtTime(to,at+duration)
  gain.gain.setValueAtTime(.0001,at)
  gain.gain.exponentialRampToValueAtTime(volume,at+.006)
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
  osc.connect(gain).connect(master)
  osc.start(at)
  osc.stop(at+duration+.01)
}
function soundButton(){
  $('sound').setAttribute('aria-pressed',String(audible))
  if(master)master.gain.value=audible?.36:0
}
soundButton()
$('sound').onclick=()=>{
  audible=!audible
  try{localStorage.setItem('tauziehen.sound',audible?'on':'off')}catch{}
  soundButton()
  unlock()
  tone(440,660,.13,.42)
}
for(const name of ['keydown','pointerdown'])window.addEventListener(name,unlock,true)
function cueEnd(){
  const lost=!watching()&&state.winner&&me().team!==state.winner
  if(lost)tone(760,85,.84,.30,.15,'sine')
  const notes=lost?[392,330,294,196]:[392,494,587,784]
  notes.forEach((hz,i)=>tone(hz,hz,i===3?.48:.23,.44,.08+i*.13))
}

function notice(message,duration=0){
  clearTimeout(noticeTimer)
  $('notice').hidden=!message
  text($('notice'),message)
  if(duration)noticeTimer=setTimeout(()=>notice(''),duration)
}
function bindings(){
  for(const el of document.querySelectorAll('.keyboard'))text(el,party.keys.label('tauziehen','pull'))
  for(const el of document.querySelectorAll('.pad'))text(el,party.keys.padLabel('tauziehen','pull'))
}
$('bindings').onclick=()=>party.openKeys()
$('start').onclick=()=>{
  if(state?.phase==='lobby'&&host()&&party.ready?.all&&!$('start').disabled)send({type:'start',round:state.round})
}
function seat(p){
  const row=document.createElement('div')
  row.className='seat'
  if(!p){
    row.classList.add('empty')
    row.textContent='Noch frei'
    return row
  }
  const name=document.createElement('strong')
  name.translate=false
  name.textContent=p.name
  if(!p.bot)party.portrait(name,p.id)
  name.prepend(miniature(p))
  name.classList.toggle('animal',!!p.figure||p.bot)
  row.append(name)
  const team=document.createElement('small')
  team.textContent=$(p.team).previousElementSibling.textContent
  row.append(team)
  if(p.bot)name.classList.add('room-bot-name')
  if(!p.online||p.id===id||p.bot){
    const tag=document.createElement('small')
    tag.textContent=!p.online?'Offline':p.balance?'AUTO':p.bot?'BOT':'Du'
    row.append(tag)
  }
  if(p.bot&&!p.balance)botSeat(row,{host:host(),name:p.name,level:p.botLevel,
    change:level=>send({type:'bot',action:'level',id:p.id,level,round:state.round}),
    remove:()=>send({type:'bot',action:'remove',id:p.id,round:state.round})})
  row.classList.toggle('me',p.id===id)
  row.classList.toggle('offline',!p.online)
  return row
}
function readiness(){
  if(state?.phase!=='lobby')return
  const needsBot=state.players.filter(p=>p.online&&!p.balance).length<2
  text($('count'),state.players.length+' / 12')
  $('start').hidden=!host()
  $('start').disabled=!host()||needsBot||!party.ready?.all||ws?.readyState!==1
  text($('waiting'),watching()?'Du schaust zu':needsBot?'Lade jemanden ein oder füge einen Bot hinzu.':
    !party.ready?.all?'Warte, bis alle bereit sind.':host()?'':'Warte auf den Start …')
}
window.addEventListener('partyreadychange',readiness)
let sentFigure
function publishFigure(){
  const index=globalThis.lcPersonal?.avatar
  if(state?.phase!=='lobby'||watching()||index==null||ws?.readyState!==1)return
  if(index===(sentFigure??me().figure??0))return
  sentFigure=index
  send({type:'portrait',index,round:state.round})
}
window.addEventListener('lancadepersonalchange',publishFigure)
function menu(){
  publishFigure()
  for(const side of ['left','right']){
    const team=state.players.filter(p=>p.team===side)
    $(side).replaceChildren(...(team.length?team.map(seat):[seat()]))
  }
  $('bot').hidden=!state.players.some(p=>p.balance)
  const bots=state.players.filter(p=>p.bot&&!p.balance).length
  botControls($('botControls'),{
    host:host(),count:bots,limit:12-state.players.filter(p=>!p.bot).length,
    onChange(action){
      if(state?.phase==='lobby'&&host())send({type:'bot',action,round:state.round})
    }
  })
  bindings()
  readiness()
}

function callout(label,color=''){
  const el=$('call')
  el.hidden=!label
  text(el,label)
  el.className=color
  if(label){
    void el.offsetWidth
    el.classList.add('pop')
  }
}
function hud(){
  for(const [side,node] of [['left','scoreLeft'],['right','scoreRight']])text($(node),state.totals[side])
  $('track').firstElementChild.style.left=(50+50*state.pull)+'%'
  const spectator=!!watching()
  $('spectator').hidden=!spectator
  $('pull').hidden=$('yourTeam').hidden=spectator
  const options=globalThis.lcPersonal
  $('personal').hidden=spectator||!(options?.pulls||options?.stats)
  $('pull').disabled=spectator||state.phase!=='running'||state.paused||state.countdown>0||ws?.readyState!==1
  if(!spectator){
    text($('yourTeam'),teamName(me().team))
    $('yourTeam').className=tint(me().team)
    text($('hits'),me().hits)
    $('hits').hidden=$('personal').firstElementChild.hidden=options?.pulls===false
    pullInfo.hidden=!options?.stats
    // Server play time excludes both the countdown and all reconnect pauses.
    if(options?.stats)text(pullInfo,(1000*me().hits/Math.max(1000,state.elapsed)).toFixed(1)+'/s')
  }
  $('pause').hidden=!state.paused
  if(state.paused)text($('seconds'),Math.ceil(state.reconnect/1000)+' s')
  if(state.phase!=='running'||state.paused)return
  const count=Math.ceil(state.countdown/1000)
  if(digit===count)return
  clearTimeout(goTimer)
  if(count){
    callout(String(count))
    tone(392,392,.16,.5)
  }else if(digit){
    callout('Los!')
    tone(784,880,.33,.6)
    goTimer=setTimeout(()=>callout(''),470)
  }
  digit=count
}
function report(received){
  if(stopped||state?.phase!=='finished'||!state.report)return
  const rows=state.players.map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':'',
    detail:teamName(p.team),amount:state.totals[p.team],values:[p.team==='left'?'Blau':'Orange',
      p.replacement?p.hits+' + '+p.replacement.hits+' BOT':p.hits]
  })).sort((a,b)=>(a.rank??3)-(b.rank??3)||b.hits-a.hits)
  const timing={...state.report,elapsed:state.report.elapsed+performance.now()-received}
  showing=true
  podium.root.dataset.winner=state.winner||'draw'
  podium.present({host:host(),rows,session:state.session,report:timing,canAdvance:!watching(),send,
    onStep(){
      for(const row of podium.root.querySelectorAll('#ranks [data-result-id]')){
        const p=rows.find(p=>p.id===row.dataset.resultId)
        if(!p)continue
        row.dataset.team=p.team
        const label=row.querySelector('.lc-name')
        label.classList.toggle('animal',!!p.figure||p.bot)
        label.prepend(miniature(p))
      }
    },
    columns:['Team','Züge'],unit:'Teamzüge',meta:state.forfeit?'Aufgabe':'Teamduell',
    description:'Das ganze Siegerteam teilt sich Platz eins. Der Ehrentitel gibt keine Punkte.',
    summary:()=>({name:state.winner?teamName(state.winner):'Unentschieden',label:state.forfeit?'Aufgabe':'Endstand',
      info:state.totals.left+' – '+state.totals.right}),
    again:host()?()=>send({type:'lobby',round:state.round}):null,againToLobby:true,
    back:()=>party.back()})
}
const pullInfo=document.createElement('small')
$('personal').append(pullInfo)
function receive(next){
  const now=performance.now(),changed=state?.phase!==next.phase||state.round!==next.round
  const previousHits=state&&me()?.hits
  dressBots(next.players)
  state=next
  if(changed){
    clearTimeout(reportTimer)
    clearTimeout(goTimer)
    clearInput()
    if(state.phase==='lobby'){
      seq=0
      sentFigure=undefined
    }
    digit=null
    showing=false
    podium.stop()
    notice('')
    callout('')
    const live=state.phase!=='lobby'
    $('setup').hidden=$('brand').hidden=live
    $('play').hidden=$('score').hidden=!live
    document.body.classList.toggle('live',live)
    if(live)bindings()
    resize()
  }
  if(state.phase==='lobby')return menu()
  hud()
  if(!changed&&me()?.hits>previousHits){
    // Only the server can confirm a pull. The button reacts immediately.
    tone(182,67,.12,.58)
    tone(me().hits%2?587:494,294,.08,.23,.012)
  }
  if(state.phase==='finished'){
    if(changed){
      cueEnd()
      callout(state.winner?(state.winner==='left'?'Blau gewinnt!':'Orange gewinnt!'):'Unentschieden',
        state.winner?tint(state.winner):'')
    }
    // The ceremony's clock starts on the host. Show the fall without adding
    // any time to a session, including after reconnects and late spectators.
    const intro=1350+Math.max(0,state.players.length/2-1)*200
    const wait=intro-(state.report?.elapsed??0)
    clearTimeout(reportTimer)
    if(wait>0&&!showing)reportTimer=setTimeout(()=>report(now),wait)
    else report(now)
  }
}

function pull(){
  if(state?.phase!=='running'||$('pull').disabled||blocked()||watching())return
  send({type:'tap',round:state.round,seq:++seq,epoch:state.epoch??0})
  const button=$('pull')
  button.classList.add('pressed')
  clearTimeout(flashTimer)
  flashTimer=setTimeout(()=>button.classList.remove('pressed'),62)
}
for(const node of [canvas,$('pull')]){
  node.addEventListener('pointerdown',event=>{
    if(event.button!==0||state?.phase!=='running')return
    event.preventDefault()
    pull()
  })
}
$('pull').onclick=e=>{if(!e.detail)pull()}
function phase(){
  return 'tauziehen'+(state?.phase==='lobby'?'Menu':state?.phase==='finished'?'Report':'')
}
function action(key){
  if(!state)return
  if($('statistics').open){
    if(key==='back')$('statistics').close()
    return
  }
  if(key==='pull')return pull()
  const button={start:'start',next:'nextAward',again:'again',stats:'details',back:'reportBack',skip:'skipReport',end:'finishReport'}[key]
  if(button&&$(button).getClientRects().length)$(button).click()
}
window.addEventListener('keydown',e=>{
  if(!state||e.ctrlKey||e.altKey||e.metaKey||blocked())return
  const key=party.keys.action(phase(),e.code)
  if(!key)return
  e.preventDefault()
  if(!e.repeat)action(key)
})
function clearInput(){
  clearTimeout(flashTimer)
  $('pull').classList.remove('pressed')
  pressed.clear()
  gamepadActive=false
}
window.addEventListener('blur',clearInput)
window.addEventListener('lancade-keys',()=>{clearInput();bindings()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearInput();audio?.suspend().catch(()=>{})}
  else if(audio)unlock()
})
function gamepad(){
  // The parent handles the setup menu and its dialog navigation.
  if(!state||state.phase==='lobby'||blocked()||!document.hasFocus()){
    gamepadActive=false
    return
  }
  let pad
  try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!pad){pressed.clear();gamepadActive=true;return}
  const next=new Set()
  for(const [key,codes] of Object.entries(party.keys.padLayout(phase()))){
    const down=codes.some(code=>code<32?pad.buttons[code]?.pressed:
      pad.axes[(code-32)>>1]*(code%2?1:-1)>(pressed.has(key)?.35:.55))
    if(!down)continue
    next.add(key)
    if(gamepadActive&&!pressed.has(key))action(key)
  }
  gamepadActive=true
  pressed=next
}
function fit(surface){
  const ratio=Math.min(window.devicePixelRatio||1,2)
  const width=Math.round(surface.clientWidth*ratio),height=Math.round(surface.clientHeight*ratio)
  if(width&&height&&(surface.width!==width||surface.height!==height)){
    surface.width=width
    surface.height=height
  }
}
function resize(){fit(canvas);fit(preview)}
const observer=new ResizeObserver(resize)
observer.observe(canvas)
observer.observe(preview)
let lastPreview=0
function paint(now){
  frame=requestAnimationFrame(paint)
  if(!state||document.hidden)return
  gamepad()
  if(state.phase==='lobby'){
    if(now-lastPreview>80&&preview.clientWidth){
      lastPreview=now
      drawScene(preview,state,id,now,party.playerPortrait)
    }
  }else if(!showing)drawScene(canvas,state,id,now,party.playerPortrait)
}
function connect(){
  if(!party||stopped)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(stopped||socket!==ws)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){
      id=msg.id
      watch=!!msg.watch
      sentFigure=undefined
      seq=Math.max(0,msg.lastSeq??0)
      clearInput()
      notice('')
    }
    if(msg.type==='state')receive(msg.state)
    if(msg.type==='error')notice(msg.message,3000)
  }
  socket.onclose=({code})=>{
    if(stopped||socket!==ws)return
    clearInput()
    $('pull').disabled=$('start').disabled=true
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{
  stopped=true
  clearInput()
  for(const timer of [retry,reportTimer,noticeTimer,goTimer])clearTimeout(timer)
  cancelAnimationFrame(frame)
  observer.disconnect()
  podium.stop()
  ws?.close()
  audio?.close()
})
frame=requestAnimationFrame(paint)
connect()

parent.PARTY?.tv?.(window,()=>({...state,detail:p=>({
  canvas,x:p.team==='left'?.24:.76,y:.6,fraction:.48,title:teamName(p.team)
})}))
