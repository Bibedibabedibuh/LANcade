import {rosterBots} from '../bot-controls.js'
import {maps,levels,colors,ranked,charge,clamp,steer,weapons,available,inventory} from './rules.js'
import {painter,hazards,muzzlePower} from './paint.js'
import {camera} from './camera.js'
import {audio} from './audio.js'
import {icons,specials} from './icons.js'
import {gameReport,statistics} from '../ceremony.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const element=(tag,str)=>{const el=document.createElement(tag);el.textContent=str;return el}
const display=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
const podium=gameReport('Tank Tantrum'),art=painter($('field'))
const prefs={music:true,sound:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,say:true,mobile:matchMedia('(pointer:coarse)').matches}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('kessel.v1')))}catch{}
const sound=audio(prefs),cam=camera($('mapNav'))
$('home').onclick=cam.home
$('fit').onclick=cam.fit
function save(){
  for(const key in prefs)if($(key))$(key).checked=prefs[key]
  $('audio').textContent=prefs.sound||prefs.music?'♫ Ton':'♫ Aus'
  try{localStorage.setItem('kessel.v1',JSON.stringify(prefs))}catch{}
  $('play').classList.toggle('touch',prefs.mobile&&!watch)
  $('touch').hidden=!prefs.mobile||watch
}
let ws,state,id,watch=false,follow=0,received=0,seq=0,stopped=false,retry,noticeTimer,fresh=true
let lastEvent=0,mark,phrase='',until=0,lastDanger=-100,frame=0,lastSent=0
const own=()=>state?.players.find(p=>p.id===id)
const focus=()=>watch?state.players[follow]||state.players[0]:own()
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
function notice(str,ms=0){
  clearTimeout(noticeTimer);$('notice').hidden=!str;display('notice',str)
  if(ms)noticeTimer=setTimeout(()=>notice(''),ms)
}
save()
for(const key of Object.keys(prefs))$(key).onchange=()=>{prefs[key]=$(key).checked;save()}
$('audio').onclick=()=>{prefs.music=prefs.sound=!(prefs.sound||prefs.music);save()}
$('options').onclick=$('settings').onclick=()=>{reset();$('prefs').showModal()}
$('keys').onclick=$('bind').onclick=()=>{$('prefs').close();party.openKeys()}
$('help').onclick=$('read').onclick=()=>{
  const key=k=>party.keys.label('rohrkrepierer',k)
  display('controls',key('left')+' und '+key('right')+' fahren. Mit Maus oder '+key('aimL')+' und '+key('aimR')+' zielen. '+key('fire')+' hält die Ladung bis zum Loslassen. Kurz tippen wiederholt die Stärke. '+key('more')+' und '+key('less')+' für Feinkorrekturen. '+key('shield')+' aktiviert den Schild. '+key('prev')+' und '+key('next')+' wechseln die Waffe. '+key('w4')+' wechselt zwischen den Superwaffen. Das Mausrad zoomt. '+key('tanks')+' zeigt alle Panzer, ein zweiter Druck kehrt zurück. '+key('fit')+' zeigt die ganze Karte, '+key('home')+' stellt die automatische Kamera wieder her.')
  $('guide').showModal()
}
for(const name of ['pointerdown','keydown'])window.addEventListener(name,sound.unlock)
const start=()=>send({type:'start',round:state.round})
const bot=(action,id,level=Number($('level').value))=>send({type:'bot',action,id,level})
$('start').onclick=start
$('add').onclick=()=>bot('add')
$('clear').onclick=()=>bot('clear')
$('fill').onclick=()=>bot('fill')
function choices(node,value){
  levels.forEach((name,i)=>node.add(new Option(name,i)))
  node.value=value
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
    const row=element('div',''),name=element('strong',p.name+(p.bot!=null?' · Bot':p.online?'':' · offline'))
    row.className='person'+(p.id===id?' me':'')
    const mark=element('em',String(i+1))
    mark.style.background=p.profileColor||colors[i]
    party.portrait(name,p.id)
    row.append(mark,name)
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
  for(const k of ['map','duration','wind']){
    $(k).disabled=!host
    $(k).value=state.settings[k]
    $(k).onchange=()=>send({type:'settings',[k]:Number($(k).value)})
  }
  $('region').textContent=maps[state.settings.map]
  document.body.style.backgroundImage='url('+state.settings.map+'.png)'
  document.querySelector('.preview img').src=state.settings.map?state.settings.map+'.png':'/rohrArt.webp'
}

function report(){
  const host=state.hostId===id&&!watch
  const rows=ranked(state.players).map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':levels[p.bot],
    detail:p.kills+' Abschüsse · '+p.assists+' Vorlagen · '+p.self+' Selbstunfälle',values:[p.kills,p.assists,p.score]}))
  podium.present({host,rows,session:state.session,report:state.report,canAdvance:!watch,send,
    columns:['Abschüsse','Vorlagen','Punkte'],meta:maps[state.settings.map]+' · Freies Feuer',
    description:'3 Punkte je Abschuss, 1 je Vorlage, −1 je Selbstunfall. Titel sind punktfrei.',
    again:host&&start,againLabel:'Revanche',back:host?()=>send({type:'lobby'}):()=>party.back(),
    backLabel:host?'Besatzung':'Zur Lobby',
    stats:box=>box.append(statistics(['#','Name','Schüsse','Abschüsse','Vorlagen','Verluste','Unfälle','Gestein','Luft','Distanz','Punkte'],
      rows.map(p=>({values:[p.rank||'–',p.name,p.shots,p.kills,p.assists,p.losses,p.self,p.earth,p.airHits,p.long,p.score]}))))})
}
function cycle(d){
  cam.home()
  follow=(follow+state.players.length+d)%state.players.length
  mark=null
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
$('score').onclick=()=>$('ranking').hidden=!$('ranking').hidden
$('ranking').onclick=()=>$('ranking').hidden=true
function receive(next){
  const old=state,changed=fresh||old?.phase!==next.phase||old?.round!==next.round
  if(next.phase==='running'&&!next.columns){
    if(changed||!old?.columns||next.base!==old.rev)return
    next.columns=old.columns
    for(const [index,slice] of next.changes)next.columns[index]=slice
  }
  state=next;received=performance.now();fresh=false
  if(changed){
    cam.home();reset(false);seq=0;lastEvent=0;mark=null;follow=0;phrase='';lastDanger=-100
    $('setup').hidden=next.phase!=='lobby'
    $('play').hidden=next.phase!=='running'
    document.querySelector('header').hidden=next.phase!=='lobby'
    $('ranking').hidden=true
    if(next.phase!=='finished')podium.stop()
    if(next.phase!=='lobby'){$('guide').close();$('prefs').close()}
    if(next.phase==='running'){
      const p=focus()
      if(p){angle=p.angle;power=p.power;weapon=p.weapon}
      $('watch').hidden=!watch
      save()
    }
  }
  if(next.phase==='lobby')return menu()
  if(next.phase==='finished'){if(changed)sound.cue('end');return report()}
  const me=focus()
  if(!me)return
  seq=Math.max(seq,me.seq)
  if(!watch){
    if(weapon>=4&&!available(me,weapon))weapon=0
    if(!holding&&me.seq>=seq&&!adjust&&!held('more')&&!held('less'))power=me.power
    if(me.dead){pressed.clear();holding=false}
  }
  if(!changed&&old.tick<0&&next.tick>=0)sound.cue('go')
  if(!changed&&old.players[me.slot]?.cd[weapon]>old.tick&&me.cd[weapon]<=state.tick)sound.cue('ready')
  for(const e of next.events){
    if(e.id<=lastEvent)continue
    lastEvent=e.id
    if(e.t<next.tick-9)continue
    const self=e.i===me.slot
    if(e.type!=='hit'||self)sound.cue(e.type,clamp((e.x-me.x)/550,-1,1),e.w)
    if((e.type==='impact'||e.type==='signal'||e.type==='deploy')&&self)mark=e
    if(e.type==='spawn'&&self){cam.respawn();mark=null}
    if(e.type==='loot'&&self){
      phrase=(e.queued?'In Reserve · ':'Nachschub · ')+weapons[e.w].name
      until=next.tick+165
    }
    if(e.type==='ko'&&(self||e.by===me.slot)){
      phrase=e.by===e.i?'Tank Tantrum!':self?'Treffer von '+next.players[e.by].name:'Abschuss · '+next.players[e.i].name
      until=next.tick+110
    }else if(prefs.say&&self&&until<=next.tick&&(e.type==='shield'||e.type==='impact'&&Math.abs(e.x-me.x)<60)){
      phrase=e.type==='shield'?'„Hier ist zu!“':'„War Absicht.“'
      until=next.tick+72
    }
  }
  if(!$('ranking').hidden)$('ranking').replaceChildren(...ranked(next.players).map(p=>{
    const row=element('div','');row.className='line';row.style.color=p.color
    row.append(element('span',(p.rank||'–')+'.  '+p.name+'  ·  #'+(p.slot+1)),element('b',p.score))
    return row
  }))
}

const pressed=new Map()
let pad=new Set(),angle=52,power=68,weapon=0,holding=false,since=0,adjust=false
const context=()=>'rohrkrepierer'+(state?.phase!=='running'?'Menu':watch?'Watch':'')
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')||document.querySelector('dialog[open]')
const held=k=>[...pressed.values()].includes(k)||pad.has(k)
const dir=()=>Number(held('right'))-Number(held('left'))
function transmit(action){
  if(watch||state?.phase!=='running'||!own()||own().dead)return
  send({type:'input',round:state.round,tick:state.tick,seq:++seq,dir:dir(),angle,weapon,action,power,adjust})
  adjust=false;lastSent=performance.now()
}
function reset(notify=true){
  pressed.clear();pad.clear();holding=false
  if(notify)transmit('cancel')
}
function action(k,down){
  if(!state||!k)return
  if(state.phase!=='running'){
    if(!down)return
    const node=$(({start:state.phase==='lobby'?'start':'nextAward',add:'add',again:'again',stats:'details'})[k])
    if(node?.getClientRects().length)node.click()
    return
  }
  if(down&&k==='fit')return cam.fit()
  if(k==='tanks'){if(down)cam.tanks();return}
  if(down&&k==='home')return cam.home()
  if(k==='ranks'&&down)return $('score').click()
  if(watch){if(down&&['left','right'].includes(k))cycle(k==='left'?-1:1);return}
  if(!own()||own().dead)return
  if(k==='fire'){
    if(down&&state.tick<0)return
    if(down&&!holding){holding=true;since=Math.max(0,state.tick);sound.cue('load');transmit('down')}
    if(!down&&holding){
      holding=false
      power=charge({since,power},state.tick)
      transmit('up')
    }
    return
  }
  if(down){
    const extras=[...new Set(inventory(own()))]
    const slots=[0,1,2,3,...extras]
    if(k==='prev'||k==='next')weapon=slots[(slots.indexOf(weapon)+slots.length+(k==='prev'?-1:1))%slots.length]
    if(/^w[0-3]$/.test(k))weapon=Number(k[1])
    if(k==='w4'&&extras.length)weapon=extras[(extras.indexOf(weapon)+1)%extras.length]
    if(k==='shield')return transmit(k)
  }
  transmit()
}
function press(code,k){
  if(!k||pressed.has(code))return
  pressed.set(code,k);action(k,true)
}
function release(code){
  const k=pressed.get(code)
  pressed.delete(code)
  if(k&&!held(k))action(k,false)
}
window.addEventListener('keydown',e=>{
  if(blocked()||e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return
  const k=party.keys.action(context(),e.code)
  if(k){e.preventDefault();if(!e.repeat)press(e.code,k)}
})
window.addEventListener('keyup',e=>release(e.code))
window.addEventListener('blur',()=>reset())
window.addEventListener('lancade-keys',()=>reset())
const field=$('field')
function point(e){
  if(!own()||watch)return
  const r=field.getBoundingClientRect(),p=own()
  const v=cam.view
  angle=heading(v.x+(e.clientX-r.left)*v.w/r.width-p.x,p.y-state.L*.39-v.y-(e.clientY-r.top)*v.h/r.height)
}
function heading(x,y){
  let a=Math.atan2(y,x)*180/Math.PI
  if(a< -90)a+=360
  return clamp(a,-12,192)
}
field.oncontextmenu=e=>e.preventDefault()
let drag
field.onpointermove=e=>{
  if(drag?.id===e.pointerId)cam.pan(drag.x+(drag.start-e.clientX)*drag.w/field.clientWidth)
  else if(e.pointerType==='mouse')point(e)
}
field.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
field.onpointerdown=e=>{
  if(blocked())return
  const code='Mouse'+e.button,k=party.keys.action(context(),code)
  if(e.pointerType==='mouse'&&k==='tanks'){
    e.preventDefault();cam.tanks();return
  }
  field.setPointerCapture(e.pointerId)
  if(e.pointerType!=='mouse'||e.shiftKey||watch){
    drag={id:e.pointerId,x:cam.view.x+cam.view.w/2,start:e.clientX,w:cam.view.w}
    return
  }
  point(e)
  press(code,k)
}
window.addEventListener('mouseup',e=>release('Mouse'+e.button))
field.onwheel=e=>{
  if(blocked()||e.ctrlKey)return
  e.preventDefault()
  const unit=e.deltaMode===1?32:e.deltaMode===2?field.clientHeight:1
  if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))cam.scroll((e.deltaX||e.deltaY)*unit)
  else cam.zoom(e.deltaY*unit)
}
for(const [i,svg] of icons.entries()){
  const b=element('button','')
  b.innerHTML=svg+'<small></small><span class="cool" hidden></span>'
  b.title=weapons[i].name;b.setAttribute('aria-label',b.title)
  b.onclick=()=>action('w'+i,true)
  $('arsenal').append(b)
}
for(const key of ['shield','drive','aim']){
  const node=$(key)
  let finger,x,y
  function move(e){
    if(e.pointerId!==finger)return
    const rect=node.getBoundingClientRect()
    if(key==='drive'){
      const k=e.clientX<rect.left+rect.width/2?'left':'right'
      if(pressed.get(key)!==k){release(key);press(key,k)}
    }
    if(key==='aim'&&Math.hypot(e.clientX-x,e.clientY-y)>6){
      const a=heading(e.clientX-x,y-e.clientY)
      angle=Math.abs(a-angle)<3?angle*.7+a*.3:a
      if(performance.now()-lastSent>32)transmit()
    }
  }
  node.onpointerdown=e=>{
    if(finger!=null)return
    finger=e.pointerId;x=e.clientX;y=e.clientY;node.setPointerCapture(finger)
    if(key!=='drive')press(key,key==='aim'?'fire':key)
    move(e)
  }
  node.onpointermove=move
  node.onpointerup=node.onpointercancel=node.onlostpointercapture=e=>{
    if(e.pointerId!==finger)return
    finger=null
    if(e.type==='pointercancel')reset()
    else release(key)
  }
}
function gamepad(){
  let gp
  try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!gp&&!pad.size)return
  const next=new Set(),values={}
  for(const [k,codes] of Object.entries(party.keys.padLayout(context()))){
    const value=Math.max(0,...codes.map(n=>n<32?Number(!!gp?.buttons[n]?.pressed):(gp?.axes[(n-32)>>1]||0)*(n%2?1:-1)))
    values[k]=value
    if(value>.38)next.add(k)
  }
  const old=pad;pad=next
  for(const key of next)if(!old.has(key)&&(state.phase==='running'||key==='add'))action(key,true)
  for(const key of old)if(!next.has(key)&&!held(key))action(key,false)
  if(!watch&&state.phase==='running'){
    const x=values.aimR-values.aimL,y=values.aimU-values.aimD
    if(Math.hypot(x,y)>.38)angle=heading(x,y)
  }
}
function meter(id,n){$(id).style.setProperty('--pct',clamp(n,0,100)+'%')}
function reserveBar(p){
  const bar=$('reserve'),stock=inventory(p)
  const key=stock.join(',')+'|'+p.weapon+'|'+watch
  if(bar.dataset.stock===key)return
  bar.dataset.stock=key
  bar.hidden=!stock.length
  const buttons=[]
  for(const w of new Set(stock)){
    const count=stock.filter(n=>n===w).length
    const b=element('button','')
    b.innerHTML='<svg viewBox="0 0 60 46" aria-hidden="true">'+specials[w]+'</svg>'
    b.append(element('span',weapons[w].name),element('b','×'+count))
    b.dataset.id=w
    b.title=weapons[w].name
    b.disabled=watch
    b.setAttribute('aria-pressed',String(w===p.weapon))
    b.onclick=()=>{
      if(watch||!own()||own().dead||!available(own(),w))return
      weapon=w;transmit()
    }
    buttons.push(b)
  }
  bar.replaceChildren(...buttons)
  const selected=buttons.find(b=>Number(b.dataset.id)===p.weapon)
  if(selected)bar.scrollLeft=selected.offsetLeft-(bar.clientWidth-selected.offsetWidth)/2
}
function hud(p,t,pow){
  const sec=Math.max(0,Math.ceil((state.end-Math.max(t,0))/60))
  display('time',Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'))
  const wind=n=>(n<0?'← ':n>0?'→ ':'')+Math.abs(n)+' m/s'
  display('weather',wind(state.wind))
  display('forecast',state.change-t<=120?' › '+wind(state.nextWind):'')
  display('life','♥ '+p.hp)
  meter('hp',p.hp);meter('energy',p.energy)
  display('score','★ '+p.score+'  ·  #'+p.rank)
  display('angle',Math.round(p.angle)+'°')
  $('needle').style.transform='rotate('+(-p.angle)+'deg)'
  meter('pressure',pow);display('power',pow+' %')
  reserveBar(p)
  for(const [i,b] of [...$('arsenal').children].entries()){
    const w=i===4?(p.weapon>=4?p.weapon:p.special):i
    if(i===4&&b.dataset.weapon!==String(w)){
      b.dataset.weapon=String(w)
      b.querySelector('svg').innerHTML=specials[w]??specials.null
      b.disabled=w==null
      b.title=w==null?'Fallschirmpaket einsammeln':weapons[w].name+' · Superwaffe wechseln'
      b.setAttribute('aria-label',b.title)
    }
    b.classList.toggle('chosen',p.weapon===w)
    const remaining=w==null?0:Math.max(0,p.cd[w]-Math.max(t,0),p.lock-t)
    const cool=b.lastElementChild
    cool.hidden=!remaining||i===3&&p.foam>0&&p.lock<=t
    if(!cool.hidden)cool.textContent=(remaining/60).toFixed(1).replace('.',',')
    b.querySelector('small').textContent=i===3?p.foam+'/2':i+1
  }
  display('caption',weapons[p.weapon].name+'  ·  '+(t>=0&&p.shield>t?'Schild aktiv':Math.floor(p.energy)+' Energie'))
  display('last',mark&&t-mark.t<600?'✕  '+Math.round(mark.angle)+'°  ·  '+mark.power+' %':'')
  display('follow',p.name)
  $('shield').disabled=p.energy<60||p.shield>Math.max(0,t)
  display('feedback',watch?'':t<until?phrase:prefs.mobile&&p.weapon>=4?weapons[p.weapon].name:holding&&p.cd[p.weapon]>t&&(p.weapon!==3||!p.foam)?'Lädt nach …':'')
  const msg=t<0?Math.ceil(-t/60):t<26?'FEUER!':p.dead?'Wiedereinstieg · '+Math.ceil((p.dead-t)/60):''
  $('banner').hidden=!msg
  if(msg)display('banner',String(msg))
}
function draw(now){
  requestAnimationFrame(draw)
  const dt=Math.min(.06,(now-frame)/1000);frame=now
  if(!state)return
  if(blocked()){
    if(pressed.size||pad.size||holding)reset()
  }else if(document.hasFocus())gamepad()
  if(document.hidden||state.phase!=='running'||!focus())return
  if(!watch&&!blocked()){
    const rotate=Number([...pressed.values()].includes('aimL'))-Number([...pressed.values()].includes('aimR'))
    if(rotate)angle=clamp(angle+rotate*dt*52,-12,192)
    const change=Number(held('more'))-Number(held('less'))
    if(change){power=clamp(power+change*dt*23,10,100);adjust=true}
    if(now-lastSent>48&&(rotate||change||Math.abs(angle-own().angle)>.12)||now-lastSent>150&&(holding||dir()))transmit()
  }
  const steps=clamp((now-received)*.06,0,4),t=state.tick+steps
  const g={...state,players:state.players.map(src=>{
    const p={...src}
    if(src===focus()&&!watch){
      p.dir=dir();p.weapon=weapon;p.power=power;p.since=holding?since:null
      p.angle+=clamp(angle-p.angle,-2.5*steps,2.5*steps)
    }
    if(!p.dead&&t>=0)for(let i=1;i<=steps;i++)steer(state,p)
    p.fired=state.events.findLast(e=>e.i===p.slot&&e.type==='fire')?.t
    return p
  }),shots:state.shots.map(b=>({...b,x:b.x+b.vx*steps/60,y:b.y+b.vy*steps/60}))}
  const p=g.players[focus().slot]
  p.rank=1+g.players.filter(q=>!q.dnf&&q.score>p.score).length
  const alerts=hazards(g,p)
  if(alerts.length&&t-lastDanger>38){sound.cue('danger');lastDanger=t}
  cam.update(g,p,mark,t,dt,prefs.reduced)
  art(g,p,t,{...prefs,watch},alerts,mark,cam.view)
  const scope=$('scope'),pow=Math.round(charge(p,t))
  if(scope.offsetWidth){
    const v=cam.view,k=field.width/v.w
    const x=clamp(p.x-v.x-190,0,v.w-380),y=clamp(p.y-v.y-103,0,v.h-152)
    scope.getContext('2d').drawImage(field,x*k,y*k,380*k,152*k,0,0,800,320)
    muzzlePower(scope,{x:v.x+x,y:v.y+y,w:380,h:152},p,g.L,pow)
  }else muzzlePower(field,cam.view,p,g.L,pow)
  hud(p,t,pow)
  if(t>0)sound.play(state.settings.map)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(ws!==socket||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=!!m.watch;notice('');reset(false);fresh=true}
    if(m.type==='error')notice(m.message,3000)
    if(m.type==='state')receive(m.state)
  }
  socket.onclose=({code})=>{
    if(stopped||ws!==socket)return
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();sound.close()})
requestAnimationFrame(draw)
connect()
