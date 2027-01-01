import {botLevels as levels} from '../bot-levels.js'
import {rosterBots,botLevelValue} from '../bot-controls.js'
import {Renderer,colors,symbols,collectible} from './renderer.js'
import {Sound} from './audio.js'
import {setupArena,configure,competition,showClock,showTurns,showSpeed,atBuzzer,crashText,crashSummary,shieldText} from './hud.js'
import {TurnFeedback} from './feedback.js'
import {localTools} from './local-tools.js'
import {nameBadges,displayName} from './names.js'
import {preferences} from './preferences.js'
import {arenaFlags,extras,move,adjacent,powers,phased,closingMs} from './arena.js'
import {gameReport,statistics} from '../ceremony.js'

const $=id=>document.getElementById(id)
const party=parent.PARTY,game='cableclash',keys=party.keys
const handheld=navigator.userAgent.includes('LANcadeHandheld/1')
const podium=gameReport('Cable Clash'),renderer=new Renderer($('grid')),sound=new Sound()
const rules={
  length:['Endlänge','Das längste Kabel bei Ablauf der Zeit gewinnt.'],
  collected:['Gesammelt','Wer in der ganzen Runde die meisten Glieder sammelt, gewinnt.'],
  combined:['3 × Länge + Gesammelt','Gesammelte Glieder plus dreifache Endlänge. Die größte Summe gewinnt.'],
  lms:['Last Cable Working','Das letzte Kabel mit mindestens einem Leben gewinnt.']
}
for(const option of $('mode').options)option.dataset.tip=rules[option.value][1]
document.querySelectorAll('.loot canvas').forEach((canvas,i)=>{
  const g=canvas.getContext('2d')
  g.translate(22,22)
  collectible(g,i+1)
})
const dirs=['right','down','left','up']
const create=(tag,text,cls)=>{
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  return el
}
const show=(id,value)=>$(id).hidden=!value
function text(id,v){if($(id).textContent!==String(v))$(id).textContent=v}
const seconds=ms=>Math.max(0,Math.ceil(ms/1000))
const format=ms=>[Math.floor(seconds(ms)/60),seconds(ms)%60].map(n=>String(n).padStart(2,'0')).join(':')
const elapsedClock=ms=>format(Math.floor(ms/1000)*1000)
const survivalTime=ms=>elapsedClock(ms)+(document.documentElement.lang==='en'?'.':',')+String(Math.floor(ms%1000/10)).padStart(2,'0')
const byRank=(a,b)=>(a.rank??99)-(b.rank??99)
let ws,state,me,id,host,watch,seq=0,stopped=false,retry,stamp=0,until=0,held=false
const turns=new TurnFeedback()
let speedUntil=0
let padLayout,previous=new Set()
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
setupArena(send)
renderer.reduced=LANcadeMotion.matches
LANcadeMotion.addEventListener('change',()=>{renderer.reduced=LANcadeMotion.matches})
const looks=preferences(party,send,renderer)
const local=localTools(renderer),{timing}=local,identify=nameBadges()
const start=()=>send({type:'start',serial:state.round})
const active=()=>state?.phase==='running'
function setupControls(){
  text('turnHelp',document.documentElement.lang==='en'?'▷ Queued · ▶ Accepted · ✕ Rejected':'▷ Vorgemerkt · ▶ Angenommen · ✕ Abgelehnt')
  text('controls',['up','left','down','right'].map(d=>keys.label(game,d)).join(' · '))
  $('rank').title='Rangliste · '+keys.label(game,'ranks')
  padLayout=Object.entries(keys.padLayout(game))
}
setupControls()
addEventListener('lancade-keys',setupControls)
function options(node,value){
  levels.forEach((v,i)=>node.add(new Option(v,String(i))))
  node.value=String(value)
}
options($('level'),1)
$('start').onclick=start
for(const type of ['add','fill'])$(type).onclick=()=>send({type,level:+$('level').value})
for(const el of $('settings').querySelectorAll('select'))el.onchange=()=>send({type:'config',[el.id]:el.id==='mode'?el.value:+el.value})
for(const key of [...arenaFlags,...extras])$(key).onchange=()=>send({type:'config',[key]:$(key).checked})
function marker(p){
  const el=create('span',p.badge??symbols[p.slot],'marker')
  el.style.background=colors[p.slot]
  return el
}
function nameOf(p){
  const own=p.id===id
  const el=create('b',own&&p.badge?(document.documentElement.lang==='en'?'You · ':'Du · ')+p.name:p.name+(own?' · Du':''))
  el.title=displayName(p)
  party.portrait(el,p.id)
  return el
}
function menu(){
  const {players,options:settings}=state
  const n=players.filter(p=>p.online).length
  text('count',players.length+' / 12')
  text('rule',rules[settings.mode][1])
  show('botSetup',host)
  show('start',host)
  $('start').disabled=n<2
  rosterBots($('add'),{host,players,isBot:p=>p.botLevel!=null,
    clear:()=>send({type:'clearBots'}),remove:id=>send({type:'remove',id}),fill:$('fill')})
  $('duration').value=settings.duration
  $('lives').value=settings.lives
  $('lives').parentElement.hidden=settings.mode!=='lms'
  $('duration').parentElement.hidden=settings.mode==='lms'
  $('retain').parentElement.hidden=settings.mode==='lms'&&settings.lives===1
  $('speed').value=settings.speed
  $('mode').value=settings.mode
  configure(settings,host)
  show('arenaHelp',arenaFlags.some(key=>settings[key]))
  for(const key of [...arenaFlags,...extras]){
    $(key).checked=settings[key]
    $(key).disabled=!host
    if(arenaFlags.includes(key))show(key+'Help',settings[key])
  }
  for(const el of $('settings').querySelectorAll('select'))el.disabled=!host
  text('note',watch?'Du schaust zu.':!host?'Warte auf den Host':n>=2&&!state.session&&players.filter(p=>p.online&&p.botLevel==null).length===1?'Training mit Bots · Nur lokale Wertung':'')
  const scroll=$('players').scrollTop
  $('players').replaceChildren(...players.map(p=>{
    const row=create('div','','line'+(id===p.id?' mine':''))
    row.append(marker(p),nameOf(p))
    if(p.botLevel!=null&&host){
      // The handheld can edit the only seat setting directly in the row.
      if(handheld)row.dataset.roomInline=''
      const select=create('select','')
      options(select,p.botLevel)
      select.setAttribute('aria-label','Stärke von '+p.name)
      select.onchange=()=>send({type:'level',id:p.id,level:+select.value})
      const remove=create('button','×')
      remove.setAttribute('aria-label',p.name+' entfernen')
      remove.onclick=()=>send({type:'remove',id:p.id})
      row.append(select,remove)
    }else if(p.botLevel!=null)row.append(botLevelValue(levels[p.botLevel]))
    else row.append(create('small',!p.online?'Offline':p.id===state.hostId?'Host':'Verbunden'))
    return row
  }))
  $('players').scrollTop=scroll
}
let lastScores,rivalId
function table(){
  const players=state.players.slice().sort(byRank)
  const list=$('scoreRows'),expanded=$('table')
  const signature=JSON.stringify([id,rivalId,state.round,players.map(p=>[p.id,p.name,p.slot,p.badge,p.rank,p.points,p.length,p.dnf])])
  if(signature!==lastScores){
    lastScores=signature
    const rows=Math.ceil(players.length/2)
    list.style.setProperty('--rows',rows)
    list.replaceChildren(...players.map((p,i)=>{
      const row=create('li','','row'+(id===p.id?' mine':rivalId===p.id?' rival':''))
      if(i===rows-1)row.classList.add('columnEnd')
      row.dataset.slot=p.slot
      row.classList.toggle('out',p.lives===0)
      row.dataset.place=p.dnf?'':p.rank
      const name=nameOf(p)
      const length=create('span','','cableLength')
      length.append(create('small','Länge'),create('span',p.dnf?'–':p.length,'segments'))
      row.append(create('span',p.dnf?'–':p.rank,'position'),marker(p),name,
        length,create('span',p.dnf?'DNF':p.points,'score'))
      return row
    }))
    expanded.replaceChildren(...Array.from(list.children,row=>row.cloneNode(true)))
  }
}
let closingUntil=0
function closeRound(s){
  // The presentation clock also covers late joins and reconnects.
  const deadline=stamp-s.report.elapsed
  if(closingUntil)closingUntil=Math.min(closingUntil,deadline)
  else{
    closingUntil=deadline
    const english=document.documentElement.lang==='en'
    const lms=s.options.mode==='lms'
    text('endTitle',lms?(english?'Round over!':'Runde vorbei!'):english?"Time’s up!":'Zeit um!')
    text('endStats',lms?survivalTime(s.time)+(me&&!me.dnf?' · '+(english?'Lives ':'Leben ')+me.lives:''):me&&!me.dnf
      ?(english?'Length ':'Länge ')+me.length+(english?' · Collected ':' · Gesammelt ')+me.collected
      :s.players.length+(english?' cables':' Kabel')+' · '+format(s.end))
    $('closing').style.setProperty('--elapsed',-(closingMs+s.report.elapsed)+'ms')
    $('game').classList.toggle('reduced',LANcadeMotion.matches)
    $('game').classList.remove('final','last')
    $('grid').style.aspectRatio=s.w+'/'+s.h
    for(const key of ['countdown','table','crash','message','speedNote','finalDial'])show(key,false)
    text('time',lms?elapsedClock(s.time):'00:00')
    held=false
    show('closing',true)
  }
  text('place',me?(me.rank||'–')+' / '+s.players.length:'Live')
  text('points',me?.points??Math.max(...s.players.map(p=>p.points)))
  renderer.set(s,id,LANcadeMotion.matches)
  renderer.effects=[]
  renderer.draw(Math.max(...s.players.map(p=>renderer.motions[p.slot].current.end)))
  table()
}
function results(report=state.report){
  closingUntil=0
  show('closing',false)
  show('game',false)
  const [goal,description]=rules[state.options.mode]
  const lms=state.options.mode==='lms',unit=lms?'Leben':'Punkte'
  const waiting=!lms&&me&&!me.dnf&&!me.body.length
  const rows=state.players.slice().sort(byRank).map(p=>{
    const survived=lms&&!p.dnf?survivalTime(p.lives===0?p.crashAt:state.time):undefined
    return {...p,own:p.id===id,amount:survived,
      hint:p.dnf?'Aufgegeben':p.lives===0?'Ausgeschieden':p===me&&waiting?atBuzzer:levels[p.botLevel],
      detail:goal,values:[lms?survived:p.length,p.collected,lms&&p.dnf?'–':p.points]}
  })
  podium.present({rows,report,host,session:state.session,canAdvance:!!me&&!me.dnf,send,
    columns:[lms?'Überlebt':'Endlänge','Gesammelt',unit],finalUnit:lms?'Überlebt':unit,meta:goal,
    again:host&&start,back:host?()=>send({type:'lobby'}):()=>party.back(),
    description,
    stats:box=>{
      if(timing.samples.length){
        const open=create('button',$('openTiming').textContent)
        open.onclick=$('openTiming').onclick
        box.append(open)
      }
      if(me&&!me.dnf&&state.lastCrash)box.append(crashSummary(state.lastCrash,waiting))
      box.append(statistics(['Platz','Name','Endlänge','Gesammelt','Rekord','Crashes','Am Stück','Objekte','Verursacht','Selbst','Tunnel','Lücken','Aufgeholt',unit],
        rows.map(p=>({values:[p.rank||'–',displayName(p),p.length,p.collected,p.record,p.crashes,format(p.longest),p.pickups,p.kills,p.selfHits,p.tunnels,p.gaps,p.comeback,p.points]}))))
    },
    onCue:({done})=>{if(done)sound.play('win')}
  })
}
function note(message,ms=850){
  text('message',message)
  until=performance.now()+ms
}
function directionHint(){
  const queue=turns.preview()
  showTurns(queue,turns.rejected)
  renderer.turn=queue[0]
  renderer.dirty=true
}
function update(s){
  const last=state
  state=s
  stamp=performance.now()
  identify(s.players)
  host=id===s.hostId
  me=s.players.find(p=>p.id===id)
  const fresh=s.round!==last?.round||last?.phase!==s.phase
  if(fresh){
    closingUntil=0
    show('closing',false)
    show('finalDial',false)
    if(local.practice.open)local.practice.close()
    if(local.log.open)local.log.close()
  }
  if(fresh||!me?.body?.length){
    timing.interrupt()
    turns.clear()
    directionHint()
    speedUntil=0
    show('speedNote',false)
  }
  seq=Math.max(seq,me?.ack??0)
  show('menu',s.phase==='lobby')
  looks.update(me,s.phase==='lobby')
  const closing=s.phase==='finished'&&s.report?.elapsed<0
  $('game').classList.toggle('ending',closing)
  show('game',active()||closing)
  show('tools',s.phase!=='finished')
  if(fresh&&(active()||closing)){
    const unit=s.options.mode==='lms'?'Leben':'Punkte'
    text('scoreLabel',unit)
    text('scoreColumn',unit)
  }
  if(closing)return closeRound(s)
  if(s.phase==='finished')return results()
  if(!podium.root.hidden)podium.stop()
  if(!active())return menu()
  if(fresh){
    until=0
    show('table',false)
    show('lengthBox',!!me)
    show('collectedBox',!!me)
    text('goal',rules[s.options.mode][0])
    $('game').dataset.mode=s.options.mode
    $('grid').style.aspectRatio=s.w+'/'+s.h
    document.activeElement?.blur()
  }
  renderer.set(s,id,LANcadeMotion.matches)
  text('place',me?(me.rank||'–')+' / '+s.players.length:'Live')
  text('points',me?.points??Math.max(...s.players.map(p=>p.points)))
  text('pace',(1000/(me?.interval??state.interval)).toFixed(1).replace('.',',')+' / s')
  if(me?.body.length){
    const shield=s.events.some(e=>e.slot===me.slot&&e.kind==='shield')&&s.tick!==last?.tick
    if(timing.pending.size)timing.sync(me,shield,stamp)
    turns.sync(me,shield)
    if(s.ownQueue)turns.confirmed=s.ownQueue.slice()
    directionHint()
  }
  if(!fresh&&last.countdown>0&&!s.countdown)sound.play('start')
  if(me){
    const length=me.body.length
    let shield
    text('length',me.length)
    text('collected',me.collected)
    if(fresh||s.tick!==last.tick){
      if(length&&showSpeed(s.events,me.slot)){
        speedUntil=stamp+850
        sound.play('power')
      }
      for(const e of s.events){
        if(e.slot!==me.slot||e.power==='clock'||e.power==='lag')continue
        if(e.power)note(powers[e.power][0])
        if(e.kind==='shield')shield=shieldText(e.protection)
        sound.play(e.kind)
      }
    }
    const target=move(s,me.body[0],me.dir)
    const entry=adjacent(s,me.body[0],me.dir,s.options.wrap)
    const hazard=length&&(target<0||s.players.some(p=>(p===me||!phased(p,s.time)&&!phased(me,s.time))&&p.body.some((c,i)=>
      (c===target||c===entry)&&i<p.length-1)))
    $('lengthBox').classList.toggle('danger',!!hazard)
    if(hazard&&!fresh&&me.steps!==last.players.find(p=>p.id===id)?.steps)sound.play('danger')
    if(length&&!fresh&&s.interval<last.interval&&s.active?.kind!=='drive')note('Tempo erhöht!')
    if(shield)note(shield)
  }
  const down=me&&!me.body.length&&!me.dnf&&me.lives!==0
  if(me?.lives===0&&last?.players.find(p=>p.id===id)?.lives>0)note('Ausgeschieden',1600)
  show('crash',down)
  if(down){
    until=0
    // Keep the preview of the new starting lane unobstructed.
    $('crash').classList.toggle('below',me.spawn?.body.some(c=>c<s.w*s.h/4)??false)
    text('crashText',(me.badge?me.badge+' · ':'')+crashText(s.lastCrash??me,s.end!=null&&me.back>s.end))
  }
  if(s.upcoming&&last?.upcoming?.start!==s.upcoming.start)sound.play('event')
  rivalId=competition(s,last,me,fresh,sound)
  table()
}
function action(a){
  if(local.practice.open)return local.steer(dirs.indexOf(a))
  if(!active()||local.log.open)return
  if(a==='ranks'){
    show('table',$('table').hidden)
    return
  }
  if(!me?.body.length||watch||ws?.readyState!==1)return
  const dir=dirs.indexOf(a)
  if(dir<0)return
  seq++
  if(timing.enabled)timing.press(seq,dir,performance.now(),state.countdown>0)
  turns.predict(seq,dir)
  directionHint()
  send({type:'turn',dir,seq,tick:state.tick,steps:me.steps,round:state.round})
}
function keyboard(e){
  if(!active()&&!local.practice.open||local.log.open||e.altKey||e.ctrlKey||e.metaKey)return
  const a=keys.action(game,e.code)
  if(!a)return
  if(local.practice.open&&(a==='ranks'||e.target.tagName==='SELECT'))return
  e.preventDefault()
  if(e.repeat)return
  if(a==='ranks'){
    held=e.type==='keydown'
    show('table',held)
  }else if(e.type==='keydown')action(a)
}
addEventListener('keydown',keyboard)
addEventListener('keyup',keyboard)
document.addEventListener('visibilitychange',()=>{timing.lastFrame=null})
addEventListener('blur',()=>{if(held)show('table',false);held=false})
addEventListener('mousedown',e=>{
  if((active()||local.practice.open)&&!e.target.closest('button,select'))action(keys.action(game,'Mouse'+e.button))
})
$('game').oncontextmenu=e=>e.preventDefault()
$('rank').onclick=()=>action('ranks')
$('table').onclick=()=>show('table',false)
let drag
$('grid').onpointerdown=e=>{
  if(e.pointerType!=='mouse'||e.button!==0)return
  $('grid').setPointerCapture(e.pointerId)
  drag=e
}
$('grid').onpointermove=e=>{
  if(drag?.pointerId!==e.pointerId)return
  const x=e.clientX-drag.clientX,y=e.clientY-drag.clientY
  if(Math.max(Math.abs(x),Math.abs(y))<17)return
  action(Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up')
  drag=e
}
$('grid').onlostpointercapture=()=>drag=null
function poll(){
  if(!navigator.getGamepads||!document.hasFocus())return
  let pad
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')}catch{return}
  const pressed=new Set()
  if(pad)for(const [a,codes] of padLayout){
    if(codes.some(i=>i<32?pad.buttons[i]?.pressed:pad.axes[(i-32)>>1]*(i%2?1:-1)>(previous.has(a)?.35:.58))){
      pressed.add(a)
      if(!previous.has(a))action(a)
    }
  }
  previous=pressed
}
for(const type of ['pointerdown','keydown'])addEventListener(type,()=>sound.unlock(),true)
function buttons(){
  $('sound').setAttribute('aria-pressed',String(sound.enabled))
}
$('sound').onclick=()=>{sound.enabled=!sound.enabled;sound.unlock();buttons()}
buttons()
function frame(now){
  requestAnimationFrame(frame)
  if(closingUntil){
    if(now>=closingUntil)results({...state.report,elapsed:now-closingUntil})
    return
  }
  if(local.practice.open){poll();local.frame(now);return}
  if(!active())return
  if(timing.enabled&&!state.countdown&&!document.hidden)timing.frame(performance.now())
  poll()
  const delta=Math.max(0,now-stamp)
  const elapsed=state.time+(state.countdown?0:delta)
  const left=(state.end??Infinity)-elapsed
  showClock(state,me,elapsed,sound,LANcadeMotion.matches)
  text('time',state.end==null?elapsedClock(elapsed):format(left))
  $('time').classList.toggle('late',left<=15000)
  show('countdown',state.countdown>0)
  if(state.countdown)text('countdown',Math.max(1,seconds(state.countdown-delta)))
  else sound.music(elapsed,state.end??Infinity)
  if(!$('crash').hidden){
    const wait=seconds(me.back-state.time-delta)
    text('returnTime',state.end!=null&&me.back>state.end?'':wait?wait+' s':'…')
  }
  show('message',now<until)
  if(speedUntil&&now>=speedUntil){speedUntil=0;show('speedNote',false)}
  if(turns.rejected&&now>=turns.rejected.until){turns.rejected=null;directionHint()}
  const drawn=renderer.draw(now)
  if(timing.pending.size&&drawn!=null)timing.drawn(drawn,performance.now())
}
requestAnimationFrame(frame)
function connect(){
  if(stopped)return
  const current=ws=party.gameSocket(window)
  current.onmessage=({data})=>{
    if(current!==ws)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){
      id=m.id
      watch=m.watch||party.watching
      show('notice',false)
    }else if(m.type==='state')update(m.state)
    else if(m.type==='ack'&&active()&&m.round===state.round){
      if(timing.pending.size)timing.ack(m,performance.now())
      if(turns.acknowledge(m,performance.now()))directionHint()
    }
    else if(m.type==='error'){text('notice',m.message);show('notice',true);setTimeout(()=>show('notice',false),2000)}
  }
  current.onclose=({code})=>{
    if(stopped||ws!==current)return
    timing.interrupt()
    turns.clear()
    directionHint()
    speedUntil=0
    show('speedNote',false)
    const terminal=code>=4001&&code<=4004
    text('notice',terminal?'Spielraum verlassen':'Verbindung unterbrochen · Verbinde …')
    show('notice',true)
    if(!terminal)retry=setTimeout(connect,500)
  }
}
addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();sound.ctx?.close()})
connect()

parent.PARTY?.tv?.(window,()=>({...state,detail:p=>{
  const head=p.body[0]
  return {canvas:$('grid'),x:(head%state.w+.5)/state.w,y:(Math.floor(head/state.w)+.5)/state.h,fraction:.4,title:p.name}
}}))
