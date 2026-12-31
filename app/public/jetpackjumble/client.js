import {botLevels as levels} from '../bot-levels.js'
import {rosterBots,botLevelValue} from '../bot-controls.js'
import {displayTick,preview} from './motion.js'
import {course,ranked,achievements,cm,modes,END,finishMs,rides,arcLength,arcEnergy} from './rules.js'
import {draw as paint,color} from './paint.js'
import {musicBox} from './audio.js'
import {RaceGap,RocketFeedback,mainDuel,lessonText,distance} from './guidance.js'
import {gameReport,statistics} from '../ceremony.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const display=(el,str)=>{if(el.textContent!==str)el.textContent=str}
const element=(tag,str)=>{const el=document.createElement(tag);el.textContent=str;return el}
const meters=(m,d=1)=>m.toFixed(d).replace('.',english()?'.':',')+' m'
const podium=gameReport('Jetpack Jumble'),sound=musicBox()
const board=document.querySelector('.board')
const symbols=['●','▲','✦','■','◆','✚','⬟','○','»','✖','▼','=']
const english=()=>document.documentElement.lang==='en'
const options={music:true,contrast:false,large:false,opacity:95,audio:true,nearby:true}
const optionKey='jetpackjumble.v1'
try{
  const legacy=localStorage.getItem('duesenchaos.v1')
  Object.assign(options,JSON.parse(localStorage.getItem(optionKey)??legacy))
  if(legacy!==null){
    localStorage.setItem(optionKey,JSON.stringify(options))
    localStorage.removeItem('duesenchaos.v1')
  }
}catch{}
Object.defineProperty(options,'reduced',{get:()=>LANcadeMotion.matches,enumerable:true})
function prefs(){
  sound.set(options.audio,options.music)
  $('audio').setAttribute('aria-pressed',String(options.audio))
  $('audio').textContent=options.audio?'♫ Ton':'♫ Aus'
  try{localStorage.setItem(optionKey,JSON.stringify(options))}catch{}
}
for(const key of ['music','large','contrast','opacity','nearby']){
  const prop=key==='opacity'?'value':'checked'
  $(key)[prop]=options[key]
  $(key).oninput=()=>{options[key]=$(key)[prop];prefs()}
}
prefs()
$('audio').onclick=()=>{options.audio=!options.audio;prefs();sound.unlock()}
$('options').onclick=()=>$('settings').showModal()
$('keys').onclick=()=>{$('settings').close();party.openKeys()}
$('help').onclick=()=>{helpText();$('guide').showModal()}
$('guide').addEventListener('close',()=>{if(state?.phase==='lobby')$('help').focus()})
function helpText(){
  const en=english()
  const key=party.keys.label('jetpackjumble','thrust').split(' / ').map(s=>window.lancadeText?.(s)??s).join(' / ')
  const pad=party.keys.padLabel('jetpackjumble','thrust')
  $('thrustHelp').textContent=en?
    `Hold ${key}, the left mouse button or ${pad} on your controller. Release to land. You run automatically on the ground.`:
    `Halte ${key}, die linke Maustaste oder ${pad} am Controller gedrückt. Lass los, um zu landen. Am Boden läufst du automatisch.`
  $('vehicleHelp').textContent=en?
    'Vehicles last 15 seconds or until impact. Hold to jump higher in the buggy. Charge the spring box and release to jump. Hold again to slam down. Tap for a wingbeat on the ray and hold to glide. Tap to reverse gravity on the board. Tap to teleport to the moving sight. Dive deep and release to launch the skimmer. The dragon rises automatically, dives on hold and burns nearby bars.':
    'Fahrzeuge halten 15 Sekunden oder bis zum Treffer. Blitzkarren – für hohe Sprünge halten. Federbox – spannen, loslassen, zum Stampfen erneut halten. Luftrochen – tippen für Flügelschlag, halten zum Gleiten. Taktbrett – tippen zum Umdrehen. Phasenspringer – zum Fadenkreuz tippen. Tauchgleiter – tief tauchen und für hohe Sprünge loslassen. Dampfdrache – steigt selbst, sinkt beim Halten und verbrennt nahe Barrieren.'
  $('dangerHelp').textContent=en?
    'Dashed beams are charging. Follow the open lanes. A yellow missile sight tracks you until it turns red. Dodge after lock. A bent line marks a rebound.':
    'Gestrichelte Laser laden auf. Folge der freien Spur. Bei gelbem Raketenvisier die Höhe halten und erst bei Rot ausweichen. Ein Knick markiert den Abpraller.'
  $('gapLabel').textContent=en?'Gap to next place from hall 2':'Ab Halle 2 Abstand zum nächsten Platz'
  $('arcHelp').textContent=en?
    `Gold arcs · Follow the sparkles from ring to ring. Collect all ${arcLength} coins for ${arcEnergy} % adrenaline. Magnets help. Coin Rush still counts each coin once towards the arc.`:
    `Goldbögen · Folge den Sternen von Ring zu Ring. Alle ${arcLength} Münzen bringen dir ${arcEnergy} % Adrenalin. Magnete helfen dabei. Auch bei Coin Rush zählt jede Münze für den Bogen nur einmal.`
  $('gapHelp').textContent=en?
    'From hall 2, P7 −3.4 m means 3.4 m behind seventh place. A plus shows your lead. Turn this off in Options to track first place. The trail portrait shows whose slipstream you use.':
    'Ab Halle 2 bedeutet P7 −3,4 m, dass dir 3,4 m auf Platz sieben fehlen. Ein Plus zeigt deinen Vorsprung. Schalte die Option aus, um wieder den Abstand zur Spitze zu sehen.'
  $('exampleTitle').textContent=en?'Control example':'Steuerungsbeispiel'
  $('example').textContent=en?
    'In the spring box, hold to charge. While the rocket tracks you, wait for CHANGE HEIGHT, then release on the ground to jump.':
    'Halte in der Federbox die Schubtaste zum Spannen. Warte bei der Zielerfassung auf „Höhe wechseln!“. Lass dann am Boden los, um zu springen.'
}
window.addEventListener('lancadelanguage',helpText)
helpText()
for(const event of ['pointerdown','keydown'])window.addEventListener(event,sound.unlock)
let ws,state,id,watch,follow,pads,received,seq=0,stopped=false,retry,noticeTimer,lastRank='',lastFrame=null,painted=0
let pending=[],dir=false,lastSent=0,keys=new Set(),pad=new Set(),mouseButtons=new Map()
let gap=new RaceGap(),gapLabel,standings
let rockets=new RocketFeedback(),stale=false
function notice(str,ms=0){
  clearTimeout(noticeTimer);$('notice').hidden=!str;display($('notice'),str)
  if(ms)noticeTimer=setTimeout(()=>notice(''),ms)
}
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const start=()=>send({type:'start',round:state.round,same:$('repeat').checked})
$('mode').onchange=()=>send({type:'mode',mode:$('mode').value})
const bot=(action,id,level=Number($('level').value))=>send({type:'bot',action,id,level})
$('repeat').onchange=()=>send({type:'repeat',value:$('repeat').checked})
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
    clearButton:$('clear'),remove:id=>bot('remove',id),fill:$('fill')})
  $('clear').disabled=!all.some(p=>p.bot!=null)
  $('start').disabled=!n
  $('mode').disabled=!host
  $('mode').value=state.mode
  if(!host)$('repeat').checked=state.repeat
  $('modeHint').textContent=state.mode==='party'?'Fünf Items, vier Ereignisse und Aufholchancen.':'Gleiche Chancen ohne Party-Items und Aufholhilfen.'
  $('waiting').textContent=!host?'Warte auf den Host':n===1?'Solo · 120 Sekunden auf Distanz':''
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
      }else row.append(botLevelValue(levels[p.bot]))
    }else if(p.id===state.hostId)row.append(element('small','Host'))
    return row
  })
  $('roster').replaceChildren(...rows)
  $('bind').replaceChildren(element('kbd',party.keys.label('jetpackjumble','thrust')),element('kbd',party.keys.padLabel('jetpackjumble','thrust')))
}
function finishText(list){
  if(list.length===1)return 'Solo · '+meters(cm(list[0])/100,2)
  if(list.length<2)return ''
  const delta=cm(list[0])-cm(list[1])
  return delta===0?'Gleichstand!':delta<=100?'Fotofinish · '+delta+' cm Vorsprung':meters(delta/100,2)+' Vorsprung'
}
function flightStats(box,rows,duel){
  const en=english(),p=rows.find(q=>q.own&&!q.dnf)
  if(p?.rideBest?.some(Boolean)){
    const trips=p.rideBest.flatMap((best,i)=>best?[rides[i+1]+' '+meters(best/100,2)]:[])
    const line=element('p',(en?'Your longest rides this race':'Deine längsten Fahrten dieser Runde')+' · '+trips.join(' · '))
    line.translate=false
    box.append(line)
  }
  if(duel){
    const text=en?'Most frequent slipstream duel':'Häufigstes Windduell'
    const line=element('p',text+' · '+duel.name+' · '+(en?
      'You passed '+duel.won+'×, were passed '+duel.lost+'×':
      'Du hast '+duel.won+'× überholt und wurdest '+duel.lost+'× überholt'))
    line.translate=false
    box.append(line)
  }
  if(p?.lesson){
    const tip=element('p',(en?'First opportunity':'Erste Chance')+' · '+lessonText(p.lesson,en))
    tip.translate=false
    box.append(tip)
  }
  box.append(statistics(['#','Name','Distanz','Münzen','Unfälle','Schub','Spuren',en?'Wind passes':'Windpässe','Fahrzeuge','Schrott','Unfallfrei','Knapp','Kombo','Items',en?'Gold arcs':'Goldbögen',...achievements.map(a=>a[0])],
    rows.map(p=>({values:[p.rank||'–',p.name,p.values[2],p.coins,p.hits,p.boosts,p.drafts,p.passes,p.rides,p.broken,p.best+' m',
      p.near,p.maxCombo,p.used||0,p.arcs??0,...achievements.map(([,goal,key,min])=>!p.dnf&&p[key]>=min?'✓':'–')]}))))
}
function report(elapsed=0){
  const host=id===state.hostId
  const me=own(),duel=me&&!me.dnf&&mainDuel(me,state.players)
  const hint=duel?(english()?'Slipstream duel · ':'Windduell · ')+duel.name:''
  const rows=ranked(state.players).map(p=>({...p,own:p.id===id,
    hint:p.dnf?'Aufgegeben':p.id===id?hint:levels[p.bot],detail:meters(cm(p)/100,2)+' · '+p.coins+' Münzen · '+p.hits+' Unfälle',
    values:[p.coins,p.hits,meters(cm(p)/100,2)]}))
  const timing={...state.report,elapsed:state.report.elapsed+elapsed}
  podium.present({host,rows,session:state.session,report:timing,canAdvance:!watch,send,
    columns:['Münzen','Unfälle','Distanz'],meta:modes[state.mode]+' · 120 Sekunden',
    description:'Die Distanz entscheidet. Achievements geben keine Punkte.',
    summary:()=>({label:rows.length===1?'Solo':'Zieleinlauf',info:finishText(rows.filter(p=>!p.dnf))}),
    again:host&&start,againLabel:'Revanche',back:host?()=>send({type:'lobby',round:state.round}):()=>party.back(),
    backLabel:host?'Startplätze':'Zur Lobby',
    stats:box=>flightStats(box,rows,duel)})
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
// Replay only local copies of the final snapshots. The host already settled
// the distance and reserved the same lead-in for session and normal reports.
let replay=[],endFrame
function finish(){
  const list=ranked(state.players).filter(p=>!p.dnf)
  const leaders=list.filter(p=>p.rank===1).map(p=>p.name).join(' & ')
  const until=received-state.report.elapsed
  const photo=list.length>1&&cm(list[0])-cm(list[1])<=100
  const show=time=>{
    if(state.phase!=='finished')return
    if(time>=until){
      $('play').hidden=true
      document.body.classList.remove('running')
      return report(performance.now()-received)
    }
    const u=Math.max(0,Math.min(1,1-(until-time)/finishMs))
    const tick=options.reduced?END:END-30+30*Math.min(1,u*2)
    const snap=replay.findLast(s=>s.tick<=tick)??state
    const players=snap.players.map(p=>preview(p,snap.tick,Math.max(snap.tick,Math.min(snap.tick+4,tick)),p.down,pads.hazards))
    const lead=players.find(p=>p.id===list[0]?.id)??players[0]
    paint($('race'),pads,players,lead,tick,{...options,follow:true,
      finish:{leaders,photo,info:finishText(list),line:list[0]?.x??lead.x,u}})
    endFrame=requestAnimationFrame(show)
  }
  endFrame=requestAnimationFrame(show)
}
function receive(next,rocket){
  const old=state,changed=old?.phase!==next.phase||old?.round!==next.round
  state=next
  received=performance.now()
  if(changed){
    cancelAnimationFrame(endFrame)
    clearInput()
    pending=[];seq=0;lastRank='';lastFrame=null
    showDetails(false)
    document.body.classList.toggle('running',next.phase==='running')
    $('setup').hidden=next.phase!=='lobby'
    $('play').hidden=next.phase!=='running'
    document.querySelector('header').hidden=next.phase==='finished'
    if(next.phase!=='finished')podium.stop()
    if(next.phase==='running'){
      gap=new RaceGap()
      rockets=new RocketFeedback()
      pads=course(next.seed,next.mode)
      replay=[]
      follow=own()?.id??state.players[0].id
      $('guide').close();$('settings').close()
    }
  }
  if(next.phase==='lobby')return menu()
  if(next.phase==='finished'){
    $('settings').close()
    if(changed)sound.cue('end')
    if(next.report.elapsed<0){
      if(changed&&old?.phase==='running'){
        document.body.classList.add('running')
        $('play').hidden=false
        replay.push(next)
        hud()
        return finish()
      }
      if(!changed&&!$('play').hidden)return
    }
    cancelAnimationFrame(endFrame)
    $('play').hidden=true
    document.body.classList.remove('running')
    return report()
  }
  if(next.tick>=END-40)replay.push(next)
  const me=own()
  rockets.receive(next,watching()?null:me,rocket)
  seq=Math.max(seq,me?.seq??0)
  pending=pending.filter(m=>m.seq>(me?.seq??0)&&next.tick-m.tick<20)
  const q=focus()
  if(q.dnf)cycle(1)
  if(!changed){
    const was=old.players.find(p=>p.id===q.id)
    if(was)sound.events(was,q,next.tick,old.tick,pads)
  }
  $('watch').hidden=!watching()
  hud()
}
function hud(){
  const q=focus(),list=ranked(state.players)
  standings=list
  gapLabel=gap.update(list,q.id,state.tick,options.nearby,english())
  display($('follow'),q.name)
  display($('jobs'),modes[state.mode]+' · Achievements\n'+achievements.filter(([,goal,key])=>key!=='passes'||list.length>1).map(([,goal,key,min])=>
    (key==='clean'?(q.clean?'○ ':'– '):q[key]>=min?'✓ ':'○ ')+goal).join('\n'))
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
    // Keep distinct places distinguishable even when the compact board hides gaps.
    const close=[list[i-1],list[i+1]].some(o=>o&&!o.dnf&&Math.abs(cm(o)-cm(p))<10)
    display(row.querySelector('strong'),meters(cm(p)/100,close?2:1))
    if(p.dnf)return
    if(p.online&&p.rank!==1)display(row.lastChild,'−'+distance(gap,english()))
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
  const down=k=>party.keys.codes('jetpackjumble',k).some(code=>keys.has(code))||pad.has(k)||[...mouseButtons.values()].includes(k)
  const n=down('thrust')
  if(!force&&dir===n)return
  dir=n
  const msg={type:'move',down:dir,round:state.round,tick:state.tick,seq:++seq}
  send(msg);lastSent=performance.now()
  pending.push(msg)
  if(pending.length>32)pending.shift()
}
function clearInput(){
  keys.clear();mouseButtons.clear();pad.clear()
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
window.addEventListener('lancade-keys',()=>{clearInput();helpText();if(state?.phase==='lobby')menu()})
const surface=$('surface')
surface.onpointerdown=e=>{
  if(e.button!==0||watching()||e.target.closest('.board.open'))return
  surface.setPointerCapture(e.pointerId)
  mouseButtons.set(e.pointerId,'thrust')
  move()
}
surface.onlostpointercapture=surface.onpointercancel=surface.onpointerup=e=>{mouseButtons.delete(e.pointerId);move()}
function gamepad(){
  if(!state||blocked()||!document.hasFocus()){
    if(keys.size||pad.size||mouseButtons.size)clearInput()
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
  const interrupted=ws?.readyState!==1||now-received>250
  if(lastFrame===frame&&!pending.length&&interrupted===stale)return
  stale=interrupted
  if(stale)rockets.current=null
  lastFrame=frame
  painted=now
  const players=state.players.map(src=>preview(src,state.tick,frame,src.id===id&&pending.length?dir:src.down,pads.hazards))
  const q=players.find(p=>p.id===follow)??players[0]
  const followView=watching(),en=english()
  const rocket=!followView&&!stale&&rockets.badge(frame,en)
  paint($('race'),pads,players,q,lastFrame,{...options,follow:followView,standings,gapLabel,en,tick:state.tick,
    localThrust:!stale&&dir&&q.down,stale,rocket})
  if(stale)sound.quiet()
  else sound.play(Math.floor(lastFrame),q)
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
    if(m.type==='state')receive(m.state,m.rocket)
  }
  socket.onclose=({code})=>{
    if(stopped||ws!==socket)return
    rockets.current=null
    clearInput();pending=[]
    sound.quiet()
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();sound.close()})
requestAnimationFrame(draw)
connect()

parent.PARTY?.tv?.(window,()=>state,p=>{follow=p.id})
