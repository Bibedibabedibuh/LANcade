import {gameReport,statistics} from '../ceremony.js'
import {arenas,levels,animals,weapons,widthFor,LIMIT,GOAL,clamp} from './rules.js'
import {icon} from './wood.js'
import {preview,renderer,face,ready,rack} from './board.js'
import {sound,unlock} from './sound.js'

const $=id=>document.getElementById(id),game='triggerfriends',party=parent.PARTY
if(!party)location.replace('/')
const show=gameReport('Trigger Tails'),board=renderer($('board'))
let state,ws,id,seq=0,stopped=false,noticeTimer,retry,layout
const own=()=>state?.players.find(p=>p.id===id)
const host=()=>state?.hostId===id
const active=()=>state?.phase==='play'&&!party.watching&&own()?.alive
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const prefs={gore:matchMedia('(prefers-reduced-motion: reduce)').matches?1:2,sound:55}
for(const k of Object.keys(prefs)){
  try{
    const v=localStorage.getItem('htf.'+k)
    if(v!==null&&Number.isInteger(+v))prefs[k]=clamp(+v,0,k==='gore'?2:100)
  }catch{}
  $(k).value=prefs[k]
  $(k).oninput=()=>{
    prefs[k]=+$(k).value
    try{localStorage.setItem('htf.'+k,$(k).value)}catch{}
  }
}
function note(text,delay=0){
  clearTimeout(noticeTimer)
  $('notice').textContent=text;$('notice').hidden=!text
  if(delay)noticeTimer=setTimeout(()=>note(''),delay)
}
function addLevels(el){
  levels.forEach((v,i)=>el.add(new Option(v,String(i))))
  el.value='1'
}
addLevels($('difficulty'))
$('add').onclick=() => send({type:'add',level:+$('difficulty').value})
$('fill').onclick=() => send({type:'fill',level:+$('difficulty').value})

$('start').onclick=()=>send({type:'start'})
$('help').onclick=()=>{$('rules').showModal()}
$('options').onclick=()=>{reset();$('inside').append($('toggles'));$('preferences').showModal()}
$('preferences').onclose=()=>$('prefs').append($('toggles'))
arenas.forEach(([name],i)=>$('arenaChoice').add(new Option(name,String(i))))
$('arenaChoice').onchange=()=>send({type:'arena',arena:+$('arenaChoice').value})
function guide(){
  for(const [k,w] of weapons.entries()){
    const line=document.createElement('p'),title=document.createElement('b')
    title.textContent=w.name+' · '+w.type+' · '+w.damage+' Schaden · '+w.mag+' + '+(isFinite(w.stock)?w.stock:'∞')
    line.append(icon(k),title,document.createElement('br'),w.hint)
    $('arsenal').append(line)
  }
}
function controls(){
  const key=k=>party.keys.label(game,k)
  $('controls').textContent='Laufen mit '+['up','left','down','right'].map(key).join(' · ')+'. Zielen mit Maus, Pfeilen oder rechtem Stick. Feuer mit '+key('fire')+'.'
  $('bindings').textContent='Kombi '+key('combo')+' kurz zum Wechseln, mit Laufrichtung zum Rutschen. Wechsel '+key('swap')+', Rutschen '+key('slide')+', Nachladen '+key('reload')+', Ziel fixieren '+key('lock')+'. Am Handy rechts ziehen zum Feuern, zum Nachladen auf die Munition tippen. F2 ändert die Belegung.'
}
function lobby(){
  const n=state.players.length
  $('count').textContent=n+' / 12'
  $('botSetup').hidden=!host()
  $('add').disabled=$('fill').disabled=n===12
  const w=widthFor(n)
  const [name,hint]=arenas[state.arena]
  $('arenaChoice').value=String(state.arena)
  $('arenaChoice').disabled=!host()
  $('route').textContent=hint
  $('district').textContent=name.toUpperCase()+'   /   2–12 SPIELER'
  $('arena').textContent=w+' × '+w/2+' Felder'
  const canvas=$('preview'),key=w+'-'+state.arena
  if(canvas.dataset.map!==key){
    preview(canvas,n,state.arena);canvas.dataset.map=key
  }
  $('start').hidden=!host()
  $('start').disabled=state.players.filter(p=>p.online).length<2
  $('wait').textContent=host()?$('start').disabled?'Füge eine KI hinzu oder warte auf einen Gast.':'':party.watching?'Du schaust zu.':'Der Host startet die Partie.'
  $('players').replaceChildren()
  for(const p of state.players){
    const row=document.createElement('div'),b=document.createElement('b')
    row.className='line'+(id===p.id?' mine':'')
    const name=p.name+(id===p.id?' (du)':'')+(p.online?'':' · offline')
    b.textContent=name;b.title=animals[p.avatar]
    if(p.level==null)party.portrait(b,p.id)
    row.append(face(p.avatar),b)
    if(p.level!=null&&host()){
      const sel=document.createElement('select'),del=document.createElement('button')
      addLevels(sel);sel.value=String(p.level);sel.setAttribute('aria-label','Stärke '+name)
      sel.onchange=()=>send({type:'level',id:p.id,level:+sel.value})
      del.textContent='×';del.setAttribute('aria-label',name+' entfernen')
      del.onclick=()=>send({type:'remove',id:p.id})
      row.append(sel,del)
    }else if(p.level!=null)row.append(levels[p.level])
    $('players').append(row)
  }
  controls()
}

function results(){
  const rows=state.players.map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':levels[p.level],
    values:[p.score,p.kills,p.deaths],amount:p.score,detail:p.kills+' Abschüsse · '+p.deaths+' Tode',
    icon:()=>face(p.avatar)})).sort((a,b)=>(a.rank??99)-(b.rank??99))
  show.present({rows,report:state.report,host:host(),session:state.session,canAdvance:!party.watching,send,
    columns:['Punkte','Abschüsse','Tode'],unit:'Punkte',meta:arenas[state.arena][0],
    again:host()&&(()=>send({type:'start',seed:state.seed})),againLabel:'Revanche',
    back:host()?()=>send({type:'lobby'}):()=>party.back(),backLabel:host()?'Werkbank':'Zur Lobby',
    description:'Abschüsse minus Selbsttreffer mit Todesfolge. Bei Gleichstand gewinnen weniger Tode.',
    stats:box=>box.append(statistics(['Platz','Name','Punkte','Abschüsse','Tode','Selbst','Abpraller','Schaden','Rutschen'],
      rows.map(p=>({values:[p.rank,p.name,p.score,p.kills,p.deaths,p.self,p.ricochets,p.damage,p.slides]}))))})
}
function rankings(){
  $('rankings').replaceChildren('Punkte · Tode')
  for(const p of [...state.players].sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||b.score-a.score||a.deaths-b.deaths)){
    const row=document.createElement('div'),name=document.createElement('span')
    name.textContent=p.name
    row.append(face(p.avatar),name,p.dnf?'Aufgegeben':p.score+' · '+p.deaths)
    $('rankings').append(row)
  }
}
function toggle(){if(!$('play').hidden){$('rankings').hidden=!$('rankings').hidden;if(!$('rankings').hidden)rankings()}}
$('list').onclick=$('rankings').onclick=toggle
let rackKey
function setText(id,value){
  const el=$(id)
  if(el.textContent!==value)el.textContent=value
}
function hud(){
  const s=state,p=own(),left=Math.ceil((LIMIT-Math.max(s.t,0))/60)
  setText('clock',[Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':'))
  $('clock').classList.toggle('final',left<=10)
  setText('health',p?'♥ '+(p.hp||0)+'  ·  '+p.score+' P.':'Zuschauen')
  const leader=s.players.filter(v=>!v.dnf).sort((a,b)=>b.kills-a.kills)[0]
  setText('leader',leader?leader.name.slice(0,12)+' · '+leader.kills+'/'+GOAL:'')
  const [k,n,r]=p?.bag?.[p.index]||[]
  $('rack').hidden=!p?.alive
  if(p?.alive){
    const key=p.index+':'+p.bag.map(g=>g[0]).join()
    if(key!==rackKey){rack($('rack'),p);rackKey=key}
  }
  setText('load',p?.alive?weapons[k].name+' · '+weapons[k].type+'  '+(p.loading>s.t?'↻ '+((p.loading-s.t)/60).toFixed(1)+' s':n+' / '+(r<0?'∞':r)):arenas[s.arena][0])
  const msg=$('message')
  msg.hidden=s.t>=0&&(!p||p.alive)
  if(!msg.hidden)msg.textContent=s.t<0?(p?animals[p.avatar]+' · ':'')+Math.ceil(-s.t/60):'Zurück in '+Math.max(0,(p.revive-s.t)/60).toFixed(1)+' s'
  if(!$('rankings').hidden&&s.t%10===0)rankings()
}
function size(){
  if(!state||$('play').hidden)return
  document.body.classList.toggle('touch',!party.watching&&!!own()&&(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches))
  board.resize()
}
new ResizeObserver(size).observe($('field'))
let firstPlay=true
function snapshot(s){
  const was=state
  state=s
  const changed=was?.phase!==s.phase||was?.seed!==s.seed
  if(changed){
    $('menu').hidden=s.phase!=='lobby'
    $('play').hidden=s.phase!=='play'
    for(const d of [$('rules'),$('preferences')])d.close()
    $('rankings').hidden=true
    if(s.phase!=='finished')show.stop()
    size()
    if(s.phase==='play'){
      $('board').setAttribute('aria-label',arenas[s.arena][0])
      angle=own()?.a||0;locked=false;reset()
      if(firstPlay&&party.watching&&was?.phase!=='lobby'){
        $('board').style.visibility='hidden'
        $('preferences').addEventListener('close',()=>{$('board').style.visibility=''},{once:true})
        $('options').click()
      }
      firstPlay=false
    }
  }
  if(s.phase==='lobby')lobby()
  else if(s.phase==='finished')results()
  else{
    hud()
    if(!was?.players.find(v=>v.id===id)?.alive&&active())angle=own().a
    board.accept(s,id,prefs,sound)
  }
}

const keys=new Map(),sticks={move:[0,0],aim:[0,0]}
let angle=0,locked=false,cursor=null,mode='keys',held=new Set(),axes={},combo=false,touchFire=false,last='',sent=0
function modal(){return document.querySelector('dialog[open]')||parent.document.querySelector('dialog[open]')}
function value(key){return Math.max(axes[key]||0,[...keys.values()].includes(key)?1:0)}
function command(action='',force=false){
  if(!active()||!ws)return
  let x=sticks.move[0]||value('right')-value('left'),y=sticks.move[1]||value('down')-value('up')
  const ax=sticks.aim[0]||value('aimR')-value('aimL'),ay=sticks.aim[1]||value('aimD')-value('aimU')
  if(!locked){
    if(ax||ay){angle=Math.atan2(ay,ax);mode=sticks.aim[0]||sticks.aim[1]||Object.keys(axes).some(k=>k.startsWith('aim'))?'aim':'keys'}
    else if(mode==='mouse'&&cursor){
      angle=board.mouseAngle(cursor,own())
    }else if(mode==='keys'&&(x||y))angle=Math.atan2(y,x)
  }
  if(combo&&(x||y)){action='slide';combo=false}
  const fire=!!(value('fire')||touchFire)
  const a=Math.round(angle*1000)/1000,now=performance.now(),next=[x,y,a,fire].join()
  if(!force&&!action&&(now-sent<12||next===last&&now-sent<135))return
  last=next;sent=now
  send({type:'input',tick:state.t,seed:state.seed,seq:++seq,x,y,a,fire,action})
}
function reset(){
  keys.clear();held.clear();axes={};combo=false;touchFire=false
  for(const name of ['move','aim']){
    sticks[name]=[0,0];$(name).firstElementChild.style.transform=''
  }
  command('',true)
}
function press(key){
  unlock()
  if(key==='ranks')return toggle()
  if(key==='lock')locked=!locked
  if(key==='combo')combo=true
  if(key.startsWith('aim'))mode='keys'
  command(['swap','slide','reload'].includes(key)?key:'',true)
}
function release(key){
  if(key==='combo'&&combo){combo=false;command('swap')}
  else command('',true)
}
function down(code,e){
  if(modal()||$('play').hidden)return
  const key=party.keys.action(game,code)
  if(!key)return
  e.preventDefault()
  if(keys.has(code)||e.repeat)return
  keys.set(code,key);press(key)
}
function up(code){
  const key=keys.get(code)
  if(keys.delete(code))release(key)
}
addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)down(e.code,e)})
addEventListener('keyup',e=>up(e.code))
addEventListener('blur',reset)
addEventListener('lancade-keys',()=>{reset();controls();layout=null})
addEventListener('pointerdown',unlock)
function mouse(e){
  if(e.pointerType==='touch'||modal())return
  cursor={x:e.clientX,y:e.clientY};mode='mouse'
}
$('board').onpointermove=mouse
$('board').onpointerdown=e=>{
  if(e.pointerType==='touch')return
  mouse(e);$('board').setPointerCapture(e.pointerId);down('Mouse'+e.button,e)
}
addEventListener('pointerup',e=>{if(e.pointerType!=='touch')up('Mouse'+e.button)})
$('board').onpointercancel=reset
$('board').oncontextmenu=e=>e.preventDefault()
for(const [id,key] of [['slide','slide'],['swap','swap'],['ammo','reload']]){
  $(id).onpointerdown=e=>{e.preventDefault();command(key)}
}
for(const name of ['move','aim']){
  const pad=$(name)
  function point(e){
    if(!pad.hasPointerCapture(e.pointerId))return
    const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1
    const len=Math.hypot(x,y),n=Math.max(1,len)
    sticks[name]=len<.15?[0,0]:[x/n,y/n]
    if(name==='aim'){touchFire=len>(touchFire?.4:.55);mode='aim'}
    pad.firstElementChild.style.transform='translate('+x/n*60+'%,'+y/n*60+'%)'
    command()
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);point(e)}
  pad.onpointermove=point
  pad.onlostpointercapture=()=>{
    pad.firstElementChild.style.transform=''
    sticks[name]=[0,0]
    if(name==='aim')touchFire=false
    command('',true)
  }
}
function menuAction(key){
  const dialog=document.querySelector('dialog[open]')
  if(dialog){if(['back','confirm','stats'].includes(key))dialog.close();return}
  if(state.phase==='finished'){
    const map={start:['again'],back:['reportBack'],confirm:['skipReport','nextAward'],stats:['details'],next:['finishReport']}
    map[key]?.map($).find(b=>!b.hidden&&!b.disabled)?.click()
    return
  }
  if(key==='add')$('add').click()
  else if(key==='start')$('start').click()
  else if(key==='back')party.back()
  else{
    const list=[...$('menu').querySelectorAll('button,select,input')].filter(v=>v.offsetWidth&&!v.disabled)
    const el=document.activeElement,idx=list.indexOf(el)
    if(key==='confirm'&&idx>=0)el.click()
    else if(el.tagName==='SELECT'&&['left','right'].includes(key)){
      el.selectedIndex=(el.selectedIndex+(key==='right'?1:-1)+el.length)%el.length
      el.dispatchEvent(new Event('change'))
    }else list[(idx+(['up','previous','left'].includes(key)?-1:1)+list.length)%list.length]?.focus()
  }
}

function poll(){
  let pad
  try{pad=navigator.getGamepads?.().find(v=>v?.connected!==false&&v)}catch{}
  const profile=$('play').hidden?game+'Menu':game
  if(layout?.profile!==profile){layout={profile,bind:party.keys.padLayout(profile)};held.clear()}
  const now=new Set()
  axes={}
  if(pad&&document.hasFocus()&&!parent.document.querySelector('dialog[open]')){
    for(const [key,codes] of Object.entries(layout.bind)){
      const v=Math.max(0,...codes.map(i=>i<32?Number(!!pad.buttons[i]?.pressed):(pad.axes[Math.floor((i-32)/2)]||0)*(i%2?1:-1)))
      if(v<.18)continue
      if(profile===game&&!modal())axes[key]=Math.min(1,v)
      if(v>.55)now.add(key)
    }
    for(const key of now)if(!held.has(key)){
      if(profile!==game||modal())menuAction(key)
      else press(key)
    }
  }
  if(profile===game)for(const key of held)if(!now.has(key))release(key)
  held=now
}
let paused=false
function frame(now){
  if(state){
    poll()
    if(!$('play').hidden){
      const next=board.prepare(state,id,now)
      if(modal()){if(!paused)reset();paused=true}
      else {paused=false;command()}
      board.draw(state,id,next,prefs,angle,locked)
    }
  }
  requestAnimationFrame(frame)
}
function connect(){
  if(!party||stopped)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(socket!==ws)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;note('');state=null}
    if(m.type==='state')snapshot(m.state)
    if(m.type==='error')note(m.message,2500)
  }
  socket.onclose=({code})=>{
    if(stopped||socket!==ws)return
    reset();$('start').disabled=true
    if(code>=4001&&code<=4004){note(code===4002?'In einem anderen Tab aktiv.':'Spiel geschlossen.');return}
    note('Verbindung unterbrochen · Verbinde erneut …')
    retry=setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close()})
await ready
guide()
controls()
connect()
requestAnimationFrame(frame)
