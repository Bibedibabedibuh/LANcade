import {rosterBots} from '../bot-controls.js'
import {displayTick,preview} from './motion.js'
import {course,ranked,missions,cm} from './rules.js'
import {draw as paint,color} from './paint.js'
import {musicBox} from './audio.js'
import {gameReport,statistics} from '../ceremony.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const display=(el,str)=>{if(el.textContent!==str)el.textContent=str}
const element=(tag,str)=>{const el=document.createElement(tag);el.textContent=str;return el}
const levels=['Leicht','Mittel','Schwer']
const meters=(m,d=1)=>m.toFixed(d).replace('.',',')+' m'
const podium=gameReport('Jetpack Jumble'),sound=musicBox()
const board=document.querySelector('.board')
const symbols=['●','▲','✦','■','◆','✚','⬟','○','»','✖','▼','=']
const options={music:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,contrast:false,large:false,opacity:95,audio:true}
const optionKey='jetpackjumble.v1'
try{
  const legacy=localStorage.getItem('duesenchaos.v1')
  Object.assign(options,JSON.parse(localStorage.getItem(optionKey)??legacy))
  if(legacy!==null){
    localStorage.setItem(optionKey,JSON.stringify(options))
    localStorage.removeItem('duesenchaos.v1')
  }
}catch{}
function prefs(){
  sound.set(options.audio,options.music)
  $('audio').setAttribute('aria-pressed',String(options.audio))
  $('audio').textContent=options.audio?'♫ Ton':'♫ Aus'
  try{localStorage.setItem(optionKey,JSON.stringify(options))}catch{}
}
for(const key of ['music','reduced','large','contrast','opacity']){
  const prop=key==='opacity'?'value':'checked'
  $(key)[prop]=options[key]
  $(key).oninput=()=>{options[key]=$(key)[prop];prefs()}
}
prefs()
$('audio').onclick=()=>{options.audio=!options.audio;prefs();sound.unlock()}
$('options').onclick=()=>$('settings').showModal()
$('keys').onclick=()=>{$('settings').close();party.openKeys()}
$('help').onclick=()=>$('guide').showModal()
for(const event of ['pointerdown','keydown'])window.addEventListener(event,sound.unlock)
let ws,state,id,watch,follow,pads,received,seq=0,stopped=false,retry,noticeTimer,lastRank='',lastFrame=null,painted=0
let pending=[],dir=false,lastSent=0,keys=new Set(),pad=new Set(),fingers=new Map()
function notice(str,ms=0){
  clearTimeout(noticeTimer);$('notice').hidden=!str;display($('notice'),str)
  if(ms)noticeTimer=setTimeout(()=>notice(''),ms)
}
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const start=()=>send({type:'start',round:state.round,same:$('repeat').checked})
const bot=(action,id,level=Number($('level').value))=>send({type:'bot',action,id,level})
$('start').onclick=start
$('add').onclick=()=>bot('add')
$('clear').onclick=()=>bot('clear')
$('fill').onclick=()=>bot('fill')
function choices(node,value){
  levels.forEach((name,i)=>node.add(new Option(name,i)))
  node.value=value
}
function pilotIcon(p){
  const icon=element('span','')
  icon.className='pilot'
  icon.style.backgroundPosition=(-32*(p.avatar%4))+'px '+(-32*Math.floor(p.avatar%12/4))+'px'
  return icon
}
choices($('level'),1)
function menu(){
  const host=state.hostId===id,all=state.players,n=all.filter(p=>p.online).length
  $('count').textContent=all.length+' / 12'
  $('bots').hidden=$('start').hidden=!host
  rosterBots($('add'),{host,players:all,isBot:p=>p.bot!=null,
    remove:id=>bot('remove',id),fill:$('fill')})
  $('clear').disabled=!all.some(p=>p.bot!=null)
  $('start').disabled=n<2
  $('waiting').textContent=!host?'Warte auf den Host':n<2?'Lade jemanden ein oder füge einen Bot hinzu.':''
  const rows=all.map((p,i)=>{
    const row=element('div',''),name=element('strong',p.name+(p.online?'':' · offline'))
    row.className='person'+(p.id===id?' me':'')
    const mark=element('em',symbols[i])
    mark.style.color=color(p)
    party.portrait(name,p.id)
    row.append(pilotIcon(p),mark,name)
    if(p.bot!=null){
      if(host){
        const select=element('select',''),remove=element('button','×')
        choices(select,p.bot)
        select.dataset.bot=p.id
        select.setAttribute('aria-label',p.name+' Stufe')
        select.onchange=()=>bot('level',p.id,Number(select.value))
        remove.setAttribute('aria-label',p.name+' entfernen')
        remove.onclick=()=>bot('remove',p.id)
        row.append(select,remove)
      }else row.append(element('small',levels[p.bot]))
    }else if(p.id===state.hostId)row.append(element('small','Host'))
    return row
  })
  $('roster').replaceChildren(...rows)
  $('bind').replaceChildren(element('kbd',party.keys.label('jetpackjumble','thrust')),element('kbd',party.keys.padLabel('jetpackjumble','thrust')))
}
function report(){
  const host=id===state.hostId
  const rows=ranked(state.players).map(p=>({...p,own:p.id===id,
    hint:p.dnf?'Aufgegeben':levels[p.bot],detail:meters(cm(p)/100,2)+' · '+p.coins+' Münzen · '+p.hits+' Unfälle',
    values:[p.coins,p.hits,meters(cm(p)/100,2)]}))
  podium.present({host,rows,session:state.session,report:state.report,canAdvance:!watch,send,
    columns:['Münzen','Unfälle','Distanz'],meta:'120 Sekunden',
    description:'Die Strecke bei Ablauf entscheidet. Titel und Aufgaben geben keine Punkte.',
    again:host&&start,againLabel:'Revanche',back:host?()=>send({type:'lobby',round:state.round}):()=>party.back(),
    backLabel:host?'Startplätze':'Zur Lobby',
    stats:box=>box.append(statistics(['#','Name','Distanz','Münzen','Unfälle','Schub','Spuren','Fahrzeuge','Schrott','Bestserie',...state.jobs.map(i=>missions[i][0])],
      rows.map(p=>({values:[p.rank||'–',p.name,p.values[2],p.coins,p.hits,p.boosts,p.drafts,p.rides,p.broken,p.best+' m',
        ...state.jobs.map((_,i)=>p.stamp&(1<<i)?'✓':'–')]}))))})
}
const own=()=>state?.players.find(p=>p.id===id)
const watching=()=>watch||own()?.dnf||state?.phase==='running'&&!own()
const focus=()=>state.players.find(p=>p.id===follow)||own()||state.players[0]
function cycle(d){
  const list=ranked(state.players).filter(p=>!p.dnf)
  if(!list.length)return
  const i=list.findIndex(p=>p.id===follow)
  follow=list[i<0?(d>0?0:list.length-1):(i+d+list.length)%list.length].id
  lastRank=''
  hud()
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
function showDetails(open){
  board.classList.toggle('open',open)
  $('compact').setAttribute('aria-expanded',String(open))
}
$('compact').onclick=()=>showDetails(!board.classList.contains('open'))
$('closeRanks').onclick=()=>showDetails(false)
function receive(next){
  const old=state,changed=old?.phase!==next.phase||old?.round!==next.round
  state=next
  received=performance.now()
  if(changed){
    clearInput()
    pending=[];seq=0;lastRank='';lastFrame=null
    showDetails(false)
    document.body.classList.toggle('running',next.phase==='running')
    $('setup').hidden=next.phase!=='lobby'
    $('play').hidden=next.phase!=='running'
    document.querySelector('header').hidden=next.phase==='finished'
    if(next.phase!=='finished')podium.stop()
    if(next.phase==='running'){
      pads=course(next.seed)
      follow=own()?.id??state.players[0].id
      $('guide').close();$('settings').close()
    }
  }
  if(next.phase==='lobby')return menu()
  if(next.phase==='finished'){
    $('settings').close()
    if(changed)sound.cue('end')
    return report()
  }
  const me=own()
  seq=Math.max(seq,me?.seq??0)
  pending=pending.filter(m=>m.seq>(me?.seq??0)&&next.tick-m.tick<20)
  const q=focus()
  if(q.dnf)cycle(1)
  if(!changed){
    const was=old.players.find(p=>p.id===q.id)
    if(was)sound.events(was,q,next.tick,old.tick,pads)
  }
  $('watch').hidden=!watching()
  $('touch').hidden=!!watching()
  hud()
}
function hud(){
  const q=focus(),list=ranked(state.players)
  display($('follow'),q.name)
  display($('jobs'),state.jobs.map((job,i)=>((q.stamp&(1<<i))?'✓ ':'○ ')+missions[job][0]).join('\n'))
  const sig=JSON.stringify(list.map(p=>[p.id,p.rank,p.name,p.dnf,p.online,color(p)]))+follow
  if(sig!==lastRank){
    lastRank=sig
    $('ranking').replaceChildren(...list.map(p=>{
      const row=element('div',''),name=element('b',p.id===id?'Du':p.name)
      if(p.id!==id)name.translate=false
      name.title=p.name
      row.style.setProperty('--pilot',color(p))
      row.className='rank'+(p.id===q.id?' me':'')+(p.rank===1?' leader':'')+(p.dnf?' out':'')
      const gap=element('small',p.dnf?'Aufgegeben':!p.online?'Offline':p.rank===1?'Spitze':'')
      row.append(element('i',p.rank||'–'),pilotIcon(p),name,element('strong',''),element('span',''),gap)
      if(watching()&&!p.dnf){
        row.classList.add('selectable')
        row.onclick=()=>{follow=p.id;showDetails(false);hud()}
      }
      return row
    }))
  }
  // Compare the active field on a shared scale, excluding retired racers.
  const lead=cm(list[0]),spread=Math.max(2000,lead-cm(list.findLast(p=>!p.dnf)??list[0]))
  list.forEach((p,i)=>{
    const row=$('ranking').children[i],gap=lead-cm(p)
    display(row.querySelector('strong'),meters(cm(p)/100))
    if(p.dnf)return
    if(p.online&&p.rank!==1)display(row.lastChild,'−'+meters(gap/100))
    row.style.setProperty('--extent',(100-95*gap/spread).toFixed(1)+'%')
  })
}
function phase(){
  return 'jetpackjumble'+(state?.phase==='lobby'?'Menu':state?.phase==='finished'?'Report':watching()?'Watch':'')
}
function act(key){
  if(!state)return
  if(key==='ranks')return $('compact').click()
  if(watching()&&state.phase==='running')return cycle(key==='left'?-1:1)
  if(key==='back'&&$('statistics').open)return $('statistics').close()
  const id={start:'start',add:'add',next:'nextAward',again:'again',stats:'details',back:'reportBack',skip:'skipReport',end:'finishReport'}[key]
  if(id&&$(id).getClientRects().length)$(id).click()
}
function move(force=false){
  if(state?.phase!=='running'||watching()||ws?.readyState!==1)return
  const down=k=>party.keys.codes('jetpackjumble',k).some(code=>keys.has(code))||pad.has(k)||[...fingers.values()].includes(k)
  const n=down('thrust')
  if(!force&&dir===n)return
  dir=n
  const msg={type:'move',down:dir,round:state.round,tick:state.tick,seq:++seq}
  send(msg);lastSent=performance.now()
  pending.push(msg)
  if(pending.length>32)pending.shift()
}
function clearInput(){
  keys.clear();fingers.clear();pad.clear()
  move()
  dir=false
}
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')||$('settings').open||$('guide').open
window.addEventListener('keydown',e=>{
  if(blocked()||e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return
  const key=party.keys.action(phase(),e.code)
  if(!key)return
  e.preventDefault()
  if(!e.repeat){keys.add(e.code);act(key);move()}
})
window.addEventListener('keyup',e=>{keys.delete(e.code);move()})
window.addEventListener('blur',clearInput)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearInput();sound.quiet()}
})
window.addEventListener('lancade-keys',()=>{clearInput();if(state?.phase==='lobby')menu()})
const surface=$('surface')
surface.onpointerdown=e=>{
  if(e.button!==0||watching()||e.target.closest('.board.open'))return
  surface.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,'thrust')
  move()
}
surface.onlostpointercapture=surface.onpointercancel=surface.onpointerup=e=>{fingers.delete(e.pointerId);move()}
function gamepad(){
  if(!state||blocked()||!document.hasFocus()){
    if(keys.size||pad.size||fingers.size)clearInput()
    return
  }
  let gp
  try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!gp&&!pad.size)return
  const next=new Set()
  for(const [key,codes] of Object.entries(party.keys.padLayout(phase()))){
    if(gp&&codes.some(code=>code<32?gp.buttons[code]?.pressed:gp.axes[(code-32)>>1]*(code%2?1:-1)>(pad.has(key) ? .35 : .55))){
      next.add(key)
      if(!pad.has(key)&&(!phase().endsWith('Menu')||key==='add'))act(key)
    }
  }
  pad=next;move()
}
// Short local prediction only. Contacts, pickups and rank stay on the host.
function draw(now){
  requestAnimationFrame(draw)
  gamepad()
  if(state?.phase!=='running'||document.hidden)return
  if(now-lastSent>200&&(dir||own()?.down))move(true)
  const frame=displayTick(state.tick,received,now,lastFrame,painted)
  if(lastFrame===frame&&!pending.length)return
  lastFrame=frame
  painted=now
  const players=state.players.map(src=>preview(src,state.tick,frame,src.id===id&&pending.length?dir:src.down))
  const q=players.find(p=>p.id===follow)??players[0]
  paint($('race'),pads,players,q,lastFrame,{...options,follow:watching()})
  sound.play(Math.floor(lastFrame),q)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(ws!==socket||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=!!m.watch;notice('');clearInput();pending=[]}
    if(m.type==='error')notice(m.message,3000)
    if(m.type==='state')receive(m.state)
  }
  socket.onclose=({code})=>{
    if(stopped||ws!==socket)return
    sound.quiet()
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();sound.close()})
requestAnimationFrame(draw)
connect()
