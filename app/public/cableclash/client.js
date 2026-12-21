import {Renderer,colors,symbols} from './renderer.js'
import {Sound} from './audio.js'
import {gameReport,statistics} from '../ceremony.js'

const $=id=>document.getElementById(id)
const party=parent.PARTY,game='cableclash',keys=party.keys
const podium=gameReport('Cable Clash'),renderer=new Renderer($('grid')),sound=new Sound()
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
const start=()=>send({type:'start',serial:state.round})
const active=()=>state?.phase==='running'
function setupControls(){
  text('controls',['up','left','down','right'].map(d=>keys.label(game,d)).join(' · '))
  text('binding',keys.label(game,'drop')+' / '+keys.padLabel(game,'drop'))
  text('key',keys.label(game,'drop'))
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
for(const el of $('settings').querySelectorAll('select'))el.onchange=()=>send({type:'config',duration:+$('duration').value,speed:+$('speed').value,drop:$('allow').value==='1'})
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
  text('period',state.scorePeriod/1000)
  show('botSetup',host)
  show('start',host)
  show('shedHelp',settings.drop)
  $('start').disabled=n<2
  $('fill').disabled=$('add').disabled=players.length===12
  $('duration').value=settings.duration
  $('speed').value=settings.speed
  $('allow').value=+settings.drop
  for(const el of $('settings').querySelectorAll('select'))el.disabled=!host
  text('note',watch?'Du schaust zu.':!host?'Warte auf den Host …':n<2?'Füge eine KI hinzu oder warte auf einen Gast.':
    !state.session&&players.filter(p=>p.online&&p.botLevel==null).length===1?'Training mit KI · Nur lokale Wertung':'Alle Kabel bereit.')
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
let lastScores
function table(){
  const players=state.players.slice().sort(byRank)
  const list=$('scoreRows'),expanded=$('table')
  const signature=JSON.stringify([id,state.round,players.map(p=>[p.id,p.name,p.rank,p.points,p.dnf])])
  if(signature!==lastScores){
    lastScores=signature
    list.style.setProperty('--rows',Math.ceil(players.length/2))
    list.replaceChildren(...players.map(p=>{
      const row=create('li','','row'+(id===p.id?' mine':''))
      row.dataset.slot=p.slot
      row.dataset.place=p.dnf?'':p.rank
      const name=nameOf(p)
      name.title=p.name
      const length=create('span','','cableLength')
      length.append(create('small','Länge'),create('span','','segments'))
      row.append(create('span',p.dnf?'–':p.rank,'position'),marker(p),name,
        length,create('span',p.dnf?'DNF':p.points,'score'))
      return row
    }))
    expanded.replaceChildren(...Array.from(list.children,row=>row.cloneNode(true)))
  }
  // Growth and shedding can change the length without affecting rank or points.
  players.forEach((p,i)=>{
    const value=p.dnf?'–':String(p.body.length)
    const cell=list.children[i].querySelector('.segments')
    if(cell.textContent===value)return
    cell.textContent=value
    expanded.children[i].querySelector('.segments').textContent=value
  })
}
function results(){
  const rows=state.players.slice().sort(byRank).map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':levels[p.botLevel],
    detail:p.cuts+(p.cuts===1?' Schnitt':' Schnitte')+' · '+p.crashes+(p.crashes===1?' Crash':' Crashes')+' · Rekordlänge '+p.record,values:[p.cuts,p.crashes,p.points]}))
  podium.present({rows,report:state.report,host,session:state.session,canAdvance:!!me&&!me.dnf,send,
    columns:['Schnitte','Crashes','Punkte'],meta:state.training?'KI-Training':state.options.duration+' Sekunden',
    again:host&&start,back:host?()=>send({type:'lobby'}):()=>party.back(),backLabel:host?'Zum Switch':'Zur Lobby',
    description:'Alle '+state.scorePeriod/1000+' s zählt je ein Punkt pro vier Glieder mit aktivem Chip. Jeder Schnitt bringt drei Punkte. Bei Gleichstand entscheiden weniger Crashes und dann die höchste Länge.',
    stats:box=>box.append(statistics(['Platz','Name','Futter','Rekord','Länge-Pkt.','Schnitte','Abwürfe','Lücken','Crashes','Am Stück','Gesamt'],
      rows.map(p=>({values:[p.rank||'–',p.name,p.eaten,p.record,p.lengthPoints,p.cuts,p.drops,p.gaps,p.crashes,format(p.longest),p.points]})))),
    onStep:({done})=>{if(done)sound.play('win')}
  })
}
function note(message,ms=850){
  text('message',message)
  until=performance.now()+ms
}
function directionHint(){
  const arrows=turns.map(d=>['→','↓','←','↑'][d]).join(' ')
  text('pace',arrows||(1000/state.interval).toFixed(1).replace('.',',')+' / s')
}
function update(s){
  const last=state,old=me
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
    show('drop',!!me&&s.options.drop)
    show('touchDrop',!!me&&s.options.drop)
    $('grid').style.aspectRatio=s.w+'/'+s.h
    document.activeElement?.blur()
  }
  renderer.set(s,id,reduced)
  text('place',me?(me.rank||'–')+' / '+s.players.length:'Live')
  text('points',me?.points??Math.max(...s.players.map(p=>p.points)))
  if(fresh||!me?.body.length)turns=[]
  else if(turnTick<s.tick)turns.splice(0,s.tick-turnTick)
  turnTick=s.tick
  directionHint()
  if(!fresh&&last.countdown>0&&!s.countdown)sound.play('start')
  if(me){
    const length=me.body.length
    text('length',length)
    $('meter').value=length
    text('eligible',me.fed?'✓ +'+Math.floor(length/4):'◇ Chip fehlt')
    const wait=seconds(me.cool-s.time)
    const cost=me.warn?'!':wait?wait+' s':length<7?'ab 7':'−3'
    text('cost',cost)
    text('touchDrop',cost+'\n✂')
    $('drop').disabled=$('touchDrop').disabled=!!wait||length<7||me.warn
    if(old?.cool>last?.time&&!wait)sound.play('ready')
    if(fresh||s.tick!==last.tick||s.nextScore!==last.nextScore)for(const e of s.events){
      if(e.slot!==me.slot)continue
      sound.play(e.kind)
      if(e.kind==='self')note('Netzwerkkabel wurde entfernt.',1050)
      if(e.kind==='cut')note('Weg abgeschnitten!  +3')
      if(e.kind==='score')note(e.amount?'Längenwertung  +'+e.amount:'Wertung · Kein aktiver Chip')
    }
    const head=me.body[0],x=head%s.w,y=Math.floor(head/s.w)
    const target=head+[1,s.w,-1,-s.w][me.dir]
    const hazard=length&&([x===s.w-1,y===s.h-1,x===0,y===0][me.dir]||
      s.players.some(p=>p.body.slice(0,-1).includes(target)))
    $('lengthBox').classList.toggle('danger',!!hazard)
    if(hazard&&!fresh&&s.tick!==last.tick)sound.play('danger')
    if(!fresh&&s.interval!==last.interval)note('Tempo erhöht!')
    if(!fresh&&Math.floor(s.time/30000)!==Math.floor((s.time+3000)/30000)&&
      Math.floor(last.time/30000)===Math.floor((last.time+3000)/30000)&&s.end-s.time>3000)note('Gleich schneller!',1300)
    if(!fresh&&s.time<state.end&&s.end-s.time<=15000&&last.end-last.time>15000)note('Noch 15 Sekunden!')
  }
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
  if(dir<0&&a!=='drop')return
  if(dir>=0&&turns.length<2&&(turns.at(-1)??me.dir)%2!==dir%2){
    turns.push(dir)
    directionHint()
  }
  send({type:dir<0?'drop':'turn',dir,seq:++seq,tick:state.tick,round:state.round})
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
for(const el of document.querySelectorAll('[data-dir],#touchDrop,#drop')){
  el.onpointerdown=e=>{e.preventDefault();action(dirs[el.dataset.dir]??'drop')}
  el.onclick=e=>{if(e.detail===0)action(dirs[el.dataset.dir]??'drop')}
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
  text('time',format(left))
  $('time').classList.toggle('late',left<=15000)
  text('pulse',seconds(state.nextScore-state.time-(state.countdown?0:delta))+' s')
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
      turnTick=m.tick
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
