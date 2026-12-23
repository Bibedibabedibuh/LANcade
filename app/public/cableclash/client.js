import {rosterBots} from '../bot-controls.js'
import {Renderer,colors,symbols,collectible} from './renderer.js'
import {Sound} from './audio.js'
import {setupArena,configure,competition,showClock} from './hud.js'
import {arenaFlags,extras,move,adjacent,powers,phased} from './arena.js'
import {gameReport,statistics} from '../ceremony.js'

const $=id=>document.getElementById(id)
const party=parent.PARTY,game='cableclash',keys=party.keys
const podium=gameReport('Cable Clash'),renderer=new Renderer($('grid')),sound=new Sound()
const rules={
  length:['Endlänge','Das längste Kabel bei Ablauf der Zeit gewinnt.'],
  collected:['Gesammelt','Wer in der ganzen Runde die meisten Glieder sammelt, gewinnt.'],
  combined:['3 × Länge + Gesammelt','Gesammelte Glieder plus dreifache Endlänge. Die größte Summe gewinnt.']
}
document.querySelectorAll('.loot canvas').forEach((canvas,i)=>{
  const g=canvas.getContext('2d')
  g.translate(22,22)
  collectible(g,i+1)
})
const levels=['Leicht','Mittel','Schwer'],dirs=['right','down','left','up']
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
const byRank=(a,b)=>(a.rank??99)-(b.rank??99)
let ws,state,me,id,host,watch,seq=0,stopped=false,retry,stamp=0,until=0,held=false
let turns=[],turnTick=0
let padLayout,previous=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
setupArena(send)
const start=()=>send({type:'start',serial:state.round})
const active=()=>state?.phase==='running'
function setupControls(){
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
  const el=create('span',symbols[p.slot],'marker')
  el.style.background=colors[p.slot]
  return el
}
function nameOf(p){
  const el=create('b',p.name+(p.id===id?' · Du':''))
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
    remove:id=>send({type:'remove',id}),fill:$('fill')})
  $('duration').value=settings.duration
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
  text('note',watch?'Du schaust zu.':!host?'Warte auf den Host':n<2?'Lade jemanden ein oder füge einen Bot hinzu.':
    !state.session&&players.filter(p=>p.online&&p.botLevel==null).length===1?'Training mit Bots · Nur lokale Wertung':'Alle Kabel bereit.')
  const scroll=$('players').scrollTop
  $('players').replaceChildren(...players.map(p=>{
    const row=create('div','','line'+(id===p.id?' mine':''))
    row.append(marker(p),nameOf(p))
    if(p.botLevel!=null&&host){
      const select=create('select','')
      options(select,p.botLevel)
      select.setAttribute('aria-label','Stärke von '+p.name)
      select.onchange=()=>send({type:'level',id:p.id,level:+select.value})
      const remove=create('button','×')
      remove.setAttribute('aria-label',p.name+' entfernen')
      remove.onclick=()=>send({type:'remove',id:p.id})
      row.append(select,remove)
    }else row.append(create('small',p.botLevel!=null?levels[p.botLevel]:!p.online?'Offline':p.id===state.hostId?'Host':'Bereit'))
    return row
  }))
  $('players').scrollTop=scroll
}
let lastScores,rivalId
function table(){
  const players=state.players.slice().sort(byRank)
  const list=$('scoreRows'),expanded=$('table')
  const signature=JSON.stringify([id,rivalId,state.round,players.map(p=>[p.id,p.name,p.rank,p.points,p.length,p.dnf])])
  if(signature!==lastScores){
    lastScores=signature
    list.style.setProperty('--rows',Math.ceil(players.length/2))
    list.replaceChildren(...players.map(p=>{
      const row=create('li','','row'+(id===p.id?' mine':rivalId===p.id?' rival':''))
      row.dataset.slot=p.slot
      row.dataset.place=p.dnf?'':p.rank
      const name=nameOf(p)
      name.title=p.name
      const length=create('span','','cableLength')
      length.append(create('small','Länge'),create('span',p.dnf?'–':p.length,'segments'))
      row.append(create('span',p.dnf?'–':p.rank,'position'),marker(p),name,
        length,create('span',p.dnf?'DNF':p.points,'score'))
      return row
    }))
    expanded.replaceChildren(...Array.from(list.children,row=>row.cloneNode(true)))
  }
}
function results(){
  const [goal,description]=rules[state.options.mode]
  const rows=state.players.slice().sort(byRank).map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':levels[p.botLevel],
    detail:goal,values:[p.length,p.collected,p.points]}))
  podium.present({rows,report:state.report,host,session:state.session,canAdvance:!!me&&!me.dnf,send,
    columns:['Endlänge','Gesammelt','Punkte'],meta:goal,
    again:host&&start,back:host?()=>send({type:'lobby'}):()=>party.back(),backLabel:host?'Zum Switch':'Zur Lobby',
    description,
    stats:box=>box.append(statistics(['Platz','Name','Endlänge','Gesammelt','Rekord','Crashes','Am Stück','Objekte','Verursacht','Selbst','Tunnel','Lücken','Aufgeholt','Punkte'],
      rows.map(p=>({values:[p.rank||'–',p.name,p.length,p.collected,p.record,p.crashes,format(p.longest),p.pickups,p.kills,p.selfHits,p.tunnels,p.gaps,p.comeback,p.points]})))),
    onStep:({done})=>{if(done)sound.play('win')}
  })
}
function note(message,ms=850){
  text('message',message)
  until=performance.now()+ms
}
function directionHint(){
  const arrows=turns.map(d=>['→','↓','←','↑'][d]).join(' ')
  text('pace',arrows||(1000/(me?.interval??state.interval)).toFixed(1).replace('.',',')+' / s')
}
function update(s){
  const last=state
  state=s
  stamp=performance.now()
  host=id===s.hostId
  me=s.players.find(p=>p.id===id)
  const fresh=s.round!==last?.round||last?.phase!==s.phase
  seq=Math.max(seq,me?.ack??0)
  show('menu',s.phase==='lobby')
  show('game',active())
  show('tools',s.phase!=='finished')
  if(s.phase==='finished')return results()
  if(!podium.root.hidden)podium.stop()
  if(!active())return menu()
  if(fresh){
    until=0
    show('table',false)
    show('touch',!!me)
    show('lengthBox',!!me)
    show('collectedBox',!!me)
    text('goal',rules[s.options.mode][0])
    $('game').dataset.mode=s.options.mode
    $('grid').style.aspectRatio=s.w+'/'+s.h
    document.activeElement?.blur()
  }
  renderer.set(s,id,reduced)
  text('place',me?(me.rank||'–')+' / '+s.players.length:'Live')
  text('points',me?.points??Math.max(...s.players.map(p=>p.points)))
  if(fresh||!me?.body.length)turns=[]
  else if(turnTick<me.steps)turns.splice(0,me.steps-turnTick)
  turnTick=me?.steps??0
  directionHint()
  if(!fresh&&last.countdown>0&&!s.countdown)sound.play('start')
  if(me){
    const length=me.body.length
    text('length',me.length)
    text('collected',me.collected)
    if(fresh||s.tick!==last.tick)for(const e of s.events){
      if(e.slot!==me.slot){
        if(e.power==='clock'){sound.play('power');note('Overclock · +25 %')}
        continue
      }
      if(e.power)note(powers[e.power][0])
      if(e.kind==='shield')note('Kollision abgefangen!')
      sound.play(e.kind)
      if(e.kind==='self')note('Netzwerkkabel wurde entfernt.',1050)
    }
    const target=move(s,me.body[0],me.dir)
    const entry=adjacent(s,me.body[0],me.dir,s.options.wrap)
    const hazard=length&&(target<0||s.players.some(p=>(p===me||!phased(p,s.time)&&!phased(me,s.time))&&p.body.some((c,i)=>
      (c===target||c===entry)&&i<p.length-1)))
    $('lengthBox').classList.toggle('danger',!!hazard)
    if(hazard&&!fresh&&me.steps!==last.players.find(p=>p.id===id)?.steps)sound.play('danger')
    if(!fresh&&s.interval<last.interval&&s.active?.kind!=='drive')note('Tempo erhöht!')
    if(!fresh&&s.time<state.end&&s.end-s.time<=15000&&last.end-last.time>15000)note('Noch 15 Sekunden!')
  }
  if(s.upcoming&&last?.upcoming?.start!==s.upcoming.start)sound.play('event')
  rivalId=competition(s,last,me,fresh,sound)
  table()
}
function action(a){
  if(!active())return
  if(a==='ranks'){
    show('table',$('table').hidden)
    return
  }
  if(!me?.body.length||watch)return
  const dir=dirs.indexOf(a)
  if(dir<0)return
  if(turns.length<2&&(turns.at(-1)??me.dir)%2!==dir%2){
    turns.push(dir)
    directionHint()
  }
  send({type:'turn',dir,seq:++seq,tick:state.tick,steps:me.steps,round:state.round})
}
function keyboard(e){
  if(!active()||e.altKey||e.ctrlKey||e.metaKey)return
  const a=keys.action(game,e.code)
  if(!a)return
  e.preventDefault()
  if(e.repeat)return
  if(a==='ranks'){
    held=e.type==='keydown'
    show('table',held)
  }else if(e.type==='keydown')action(a)
}
addEventListener('keydown',keyboard)
addEventListener('keyup',keyboard)
addEventListener('blur',()=>{if(held)show('table',false);held=false})
addEventListener('mousedown',e=>{
  if(active()&&!e.target.closest('button'))action(keys.action(game,'Mouse'+e.button))
})
$('game').oncontextmenu=e=>e.preventDefault()
$('rank').onclick=()=>action('ranks')
$('table').onclick=()=>show('table',false)
for(const el of document.querySelectorAll('[data-dir]')){
  el.onpointerdown=e=>{e.preventDefault();action(dirs[el.dataset.dir])}
  el.onclick=e=>{if(e.detail===0)action(dirs[el.dataset.dir])}
}
let gesture
$('grid').onpointerdown=e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return
  $('grid').setPointerCapture(e.pointerId)
  gesture=e
}
$('grid').onpointermove=e=>{
  if(gesture?.pointerId!==e.pointerId)return
  const x=e.clientX-gesture.clientX,y=e.clientY-gesture.clientY
  if(Math.max(Math.abs(x),Math.abs(y))<17)return
  action(Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up')
  gesture=e
}
$('grid').onlostpointercapture=()=>gesture=null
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
  $('fx').setAttribute('aria-pressed',String(!reduced))
  $('sound').setAttribute('aria-pressed',String(sound.enabled))
}
$('fx').onclick=()=>{reduced=!reduced;renderer.reduced=reduced;buttons()}
$('sound').onclick=()=>{sound.enabled=!sound.enabled;sound.unlock();buttons()}
buttons()
function frame(now){
  requestAnimationFrame(frame)
  if(!active())return
  poll()
  const delta=Math.max(0,now-stamp)
  const left=state.end-state.time-(state.countdown?0:delta)
  showClock(state,me,left,sound,reduced)
  text('time',format(left))
  $('time').classList.toggle('late',left<=15000)
  show('countdown',state.countdown>0)
  if(state.countdown)text('countdown',Math.max(1,seconds(state.countdown-delta)))
  else sound.music(state.end-left,state.end)
  const down=me&&!me.body.length&&!me.dnf
  if(down&&now>=until){
    const wait=seconds(me.back-state.time-delta)
    text('message',wait?'Wiedereinstieg in '+wait+' s':'Suche freie Bahn …')
  }
  show('message',down||now<until)
  renderer.draw(now)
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
    else if(m.type==='ack'&&active()&&m.round===state.round&&m.seq===seq){
      turns=m.queue
      turnTick=m.steps
      directionHint()
    }
    else if(m.type==='error'){text('notice',m.message);show('notice',true);setTimeout(()=>show('notice',false),2000)}
  }
  current.onclose=({code})=>{
    if(stopped||ws!==current)return
    const terminal=code>=4001&&code<=4004
    text('notice',terminal?'Spielraum verlassen':'Verbindung unterbrochen · Verbinde …')
    show('notice',true)
    if(!terminal)retry=setTimeout(connect,500)
  }
}
addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();sound.ctx?.close()})
connect()
