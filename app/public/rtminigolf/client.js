import {rosterBots} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {courses,tours,HZ,clamp,onMat} from './courses.js'
import {deg} from './flight.js'
import {draw,courseCard,paintCard,colors,mouse,orient} from './view.js'
import {sound,unlock} from './sound.js'

const $=id=>document.getElementById(id),party=parent.PARTY,keys=party.keys
const report=gameReport('Minigolf Mayhem'),held=new Set()
const open=()=>document.querySelector('dialog[open]')||parent.document.querySelector('dialog[open]')
let socket,id,watch=false,state,hero,seq=0,pending,follow=null,aim,layout,noticeTimer,previous,received=0,lastEvent=0
let history=[],replay=0,stopping=false,previousClock,scoreKey
let tee,drag=null,dirty=false,lastPlace=0
let endTimer,finishAt=0
const effects=new Map()
const timed=()=>state.scoring==='time'
const metric=()=>timed()?'Gesamtzeit':'Schläge'
const rules=()=> (timed()?'Die kürzeste Gesamtzeit gewinnt.':'Die wenigsten Schläge gewinnen.')+
  ' Bei Gleichstand zählen mehr geschaffte Löcher, dann der kürzere Restweg und zuletzt '+(timed()?'weniger Schläge.':'die kürzere Zeit.')+
  ' Bei Aufgabe, Zeitablauf oder zehn erfolglosen Schlägen zählen elf Schläge und das volle Zeitlimit.'
const host=()=>state?.hostId===id&&!watch
const send=obj=>{if(socket?.readyState===1)socket.send(JSON.stringify(obj))}
const active=()=>hero&&!hero.done&&!hero.dnf
const live=()=>active()&&['countdown','playing'].includes(state.phase)
const canAim=()=>live()&&!hero.rolling&&!hero.reset&&!pending
const canPlace=()=>canAim()&&!hero.shots&&courses[state.hole].mat
const seconds=t=>(t/HZ).toFixed(3).replace('.',',')+' s'
const strokes=n=>n+(n===1?' Schlag':' Schläge')
const metres=n=>(n/100).toFixed(2).replace('.',',')+' m'
const time=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
function node(tag,text,cls){
  const n=document.createElement(tag)
  if(text!=null)n.textContent=text
  if(cls)n.className=cls
  return n
}
function notice(text,ms=1600){
  clearTimeout(noticeTimer)
  $('toast').hidden=false
  $('toast').textContent=text
  noticeTimer=setTimeout(()=>$('toast').hidden=true,ms)
}
function badge(i){
  const b=node('span',i+1,'num')
  b.style.background=colors[i]
  return b
}
function name(p){
  const n=node('strong',p.name)
  party.portrait(n,p.id)
  return n
}
function settings(){
  layout=keys.padLayout('rtminigolf')
  const label=k=>keys.label('rtminigolf',k)
  $('keyShot').textContent=label('shot')
  $('keyPlace').textContent=label('place')
  $('placeInfo').textContent='Auf allen Bahnen mit Abschlagmatte kannst du vor dem ersten Schlag auf die helle Matte klicken oder den Ball ziehen. Halte '+label('place')+' oder am Gamepad die Platzierungstaste und nutze die Richtungen. Farbige Schächte tragen auf beiden Seiten denselben Buchstaben.'
  $('controls').textContent='Drehen mit '+label('left')+' und '+label('right')+', Stärke mit '+label('up')+' und '+label('down')+'. Für Feinschritte '+label('fine')+' halten. Schlag mit '+label('shot')+', Rangliste mit '+label('ranks')+'.'
  held.clear()
}
settings()
addEventListener('lancade-keys',settings)
const prefPrefix='rtminigolf.'+party.preferenceProfile+'.'
const savedMotion=localStorage.getItem(prefPrefix+'reduce')
const reduced=savedMotion==null?matchMedia('(prefers-reduced-motion: reduce)').matches:savedMotion==='true'
$('audioOn').checked=localStorage.getItem(prefPrefix+'audioOn')!=='false'
$('audioOn').onchange=()=>localStorage.setItem(prefPrefix+'audioOn',$('audioOn').checked)
$('guide').onclick=$('options').onclick=()=>{
  $('giveup').hidden=!active()||state.phase!=='playing'
  $('holeTip').textContent=courses[state.hole]?.tip??tours[state.tour].intro
  $('help').showModal()
}
$('giveup').onclick=()=>{$('help').close();$('confirm').showModal()}
$('yes').onclick=()=>{if(active())send(command('giveup'))}
$('bindings').onclick=()=>party.openKeys()
$('invite').onclick=()=>party.invite()
$('start').onclick=()=>send({type:'start',round:state.round})
$('seconds').onchange=()=>send({type:'time',seconds:+$('seconds').value})
for(const [button,action] of [['addBot','add'],['fillBots','fill']]){
  $(button).onclick=()=>send({type:'bot',action,level:$('level').selectedIndex})
}
for(const modern of [true,false]){
  const group=node('optgroup')
  group.label=modern?'Themenkurse':'Originalkurse und Classic'
  tours.forEach((t,i)=>{
    if((i>=12)===modern)group.append(new Option(t.name+' · '+(t.holes.length===1?'1 Loch':t.holes.length+' Löcher'),i))
  })
  $('tour').append(group)
}
document.querySelectorAll('[data-world]').forEach(b=>b.onclick=()=>send({type:'tour',tour:Number(b.dataset.world)}))
$('tour').onchange=()=>send({type:'tour',tour:+$('tour').value})
$('contacts').onchange=()=>send({type:'contacts',enabled:$('contacts').checked})
$('scoreMode').onchange=()=>send({type:'scoring',scoring:$('scoreMode').value})
$('speed').onclick=()=>send({type:'speed',speed:state.speed===8?1:8,hole:state.hole,round:state.round})
let selected=0
function inspect(index){
  const {holes}=tours[state.tour]
  selected=(index+holes.length)%holes.length
  const hole=holes[selected],c=courses[hole],dialog=$('detail')
  dialog.querySelector('h2').textContent=c.name+(c.par?' · Par '+c.par:'')
  dialog.querySelector('p').textContent=c.parts?c.tip+' '+c.miss:c.tip
  dialog.querySelector('strong').textContent=(selected+1)+' / '+holes.length
  paintCard(dialog.querySelector('canvas'),hole)
  if(!dialog.open)dialog.showModal()
}
$('backHole').onclick=()=>inspect(selected-1)
$('nextHole').onclick=()=>inspect(selected+1)
function setup(){
  const tour=tours[state.tour]
  $('tour').value=state.tour
  $('contacts').checked=state.contacts
  $('mode').textContent=state.contacts?'an':'aus'
  $('scoreMode').value=state.scoring
  const goal=timed()?'Loche mit der kürzesten Gesamtzeit ein.':'Loche mit möglichst wenigen Schlägen ein.'
  for(const node of document.querySelectorAll('.room-goal,.room-help-goal'))node.textContent=goal
  $('scoreMode').disabled=$('contacts').disabled=$('tour').disabled=!host()
  $('scoreRules').textContent=rules()
  $('coast').style.setProperty('--scene',tour.cover!=null?'url(site'+courses[tour.holes[0]].scene+'.webp)':'url('+tour.art+(['harbor','dust'].includes(tour.art)?'.png':'.webp')+')')
  for(const b of document.querySelectorAll('[data-world]')){
    b.disabled=!host()
    b.setAttribute('aria-pressed',String(Number(b.dataset.world)===state.tour))
  }
  document.querySelector('.stamp').textContent=tour.name
  document.querySelector('.postcard p,.room-help #tourIntro').textContent=tour.intro
  if($('stages').dataset.tour!==String(state.tour)){
    $('detail').close()
    $('stages').dataset.tour=state.tour
    $('stages').scrollTop=0
    $('stages').replaceChildren(...tour.holes.map((h,i)=>{
      const row=node('figure'),caption=node('figcaption')
      caption.append(node('b',String(i+1).padStart(2,'0')),node('span',courses[h].name))
      row.append(courseCard(h),caption)
      row.tabIndex=0
      row.setAttribute('role','button')
      row.setAttribute('aria-label',courses[h].name+' · Vorschau')
      row.onclick=()=>inspect(i)
      row.onkeydown=e=>{
        if(e.key==='Enter'||e.code==='Space'){e.preventDefault();inspect(i)}
      }
      return row
    }))
  }
  const all=state.players
  $('botTools').hidden=$('seconds').disabled=$('start').hidden=!host()
  $('seconds').value=state.seconds
  rosterBots($('addBot'),{host:host(),players:all,isBot:p=>p.level!=null,
    remove:id=>send({type:'bot',action:'remove',id}),fill:$('fillBots')})
  $('count').textContent=all.length+' / 12'
  const solo=tour.solo&&!state.session&&all.filter(p=>p.online).length===1
  $('start').disabled=!solo&&all.filter(p=>p.online).length<2
  $('start').textContent=solo?'Training starten':'Runde starten'
  $('waiting').textContent=watch?'Du schaust zu.':!host()?'Warte auf den Host':
    solo?'Einzeltraining · Du kannst auch Gäste oder Bots hinzufügen.':$('start').disabled?'Lade jemanden ein oder füge einen Bot hinzu.':
    !state.session&&all.filter(p=>p.online&&p.level==null).length===1?'Training gegen Bots · Ergebnis bleibt lokal.':'Alle starten gemeinsam. Jede Kugel spielt im eigenen Tempo.'
  $('roster').replaceChildren(...all.map((p,i)=>{
    const row=node('div',null,'who'+(p.id===id?' me':''))
    row.append(badge(i),name(p))
    if(p.level!=null&&host()){
      const sel=$('level').cloneNode(true)
      sel.removeAttribute('id');sel.dataset.bot=p.id
      sel.setAttribute('aria-label',p.name+' Stärke')
      sel.selectedIndex=p.level
      sel.onchange=()=>send({type:'bot',action:'level',id:p.id,level:sel.selectedIndex})
      const remove=node('button','×')
      remove.setAttribute('aria-label',p.name+' entfernen')
      remove.onclick=()=>send({type:'bot',action:'remove',id:p.id})
      row.append(sel,remove)
    }else row.append(node('span',!p.online?'Offline':p.level!=null?$('level').options[p.level].text:p.id===state.hostId?'Host':p.id===id?'Du':'Gast'))
    return row
  }))
}
function present(){
  const tour=tours[state.tour]
  const rows=state.ranking.map(({id:pid,rank})=>{
    const p=state.players.find(q=>q.id===pid)
    return {...p,rank,own:p.id===id,values:[p.holes+'/'+tour.holes.length,...(timed()?[p.total,seconds(p.elapsed)]:[seconds(p.elapsed),p.total])],hint:p.dnf?'Ausgeschieden':p.rest?'Restweg '+metres(p.rest):p.level!=null?'Bot':null,
      detail:p.dnf?'Ausgeschieden':p.holes+' von '+tour.holes.length+' eingelocht · '+(timed()?seconds(p.elapsed):strokes(p.total))}
  })
  report.present({report:state.report,rows,columns:['Löcher',timed()?'Schläge':'Zeit',metric()],host:host(),session:state.session,canAdvance:!!hero&&!hero.dnf,
    meta:tour.name+' · '+metric(),send,again:host()?()=>send({type:'start',round:state.round}):null,againLabel:'Revanche',
    back:host()?()=>send({type:'lobby',round:state.round}):null,backLabel:'Zum Abschlag',
    description:rules(),
    stats:box=>box.append(statistics(['Name',...tour.holes.map((_,i)=>String(i+1)),'Restweg','Schläge','Zeit','Bande','Hilfe','Wasser','Endspurt'],rows.map(p=>({slot:p.slot,
      values:[p.name,...tour.holes.map((_,i)=>{
        const card=p.cards[i]
        return card?(card.holed?'':'× ')+(timed()?seconds(card.ticks):card.shots):'–'
      }),metres(p.rest),p.total,seconds(p.elapsed),p.banked,p.assists,p.splashes,p.ice]}))))
  })
}
function scores(mid=false){
  const box=$(mid?'midRanks':'scores')
  const rows=state.ranking.map(({id,rank})=>({...state.players.find(p=>p.id===id),rank}))
  const key=JSON.stringify(rows.map(p=>[p.id,p.rank,p.total,p.shots,p.done,p.dnf,p.online,p.name]))
  function summary(p){
    if(p.dnf)return 'Ausgeschieden'
    const card=p.cards[state.index],ticks=card?.ticks??Math.max(0,state.tick)
    const subtotal=timed()?seconds(ticks):strokes(card?.shots??p.shots)
    const sum=timed()?seconds(p.elapsed+(card?0:ticks)):p.total+(card?0:p.shots)
    return (!p.online?'Offline · ':'')+(card?(card.holed?'✓ ':'× '):'')+subtotal+' · Σ '+sum
  }
  if(!mid&&key===scoreKey){
    // Leave focused buttons in place as the round clock advances.
    if(timed())rows.forEach((p,i)=>{
      if(!p.done)box.children[i].lastElementChild.textContent=summary(p)
    })
    return
  }
  if(!mid)scoreKey=key
  box.replaceChildren(...rows.map(p=>{
    const row=node(mid?'div':'button')
    row.append(node('b',p.rank?p.rank+'.':'–'),badge(p.slot),name(p),node('small',summary(p)))
    if(!mid){
      row.onclick=()=>{if(!active()&&!p.done){follow=p.slot;replay=0;watchHud()}$('board').close()}
    }
    return row
  }))
}
$('liveRanks').onclick=()=>{scores();$('board').showModal()}
function overview(active){
  $('overview').setAttribute('aria-pressed',String(active))
  $('overview').setAttribute('aria-label',active?'Zur eigenen Kugel':'Ganze Bahn zeigen')
  $('overview').textContent=active?'⊞':'⊟'
}
$('overview').onclick=()=>overview($('overview').getAttribute('aria-pressed')!=='true')
function watchHud(){
  $('speed').hidden=!state.canSpeed||!host()
  $('speed').setAttribute('aria-pressed',String(state.speed===8))
  $('speed').textContent=state.speed===8?'Tempo 1×':'Bots 8×'
  $('follow').textContent=follow==null?'Übersicht':'#'+(follow+1)+' · '+state.players[follow].name
  $('clap').hidden=!hero||hero.dnf
  $('replay').hidden=!hero?.holed||history.length<2
  $('replay').textContent=replay?'Live':'Zeitlupe'
}
function cycle(dir){
  const alive=state.players.filter(p=>!p.done&&!p.dnf)
  if(!alive.length)return
  const i=alive.findIndex(p=>p.slot===follow)
  follow=alive[i<0?(dir===1?0:alive.length-1):(i+dir+alive.length)%alive.length].slot
  replay=0;watchHud()
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
$('follow').onclick=()=>{if(follow==null)cycle(1);else{follow=null;watchHud()}}
$('clap').onclick=()=>send({type:'clap'})
$('replay').onclick=()=>{replay=replay?0:performance.now();watchHud()}
function onEvent(e){
  if(e.n<=lastEvent)return
  lastEvent=e.n
  if((e.type==='cup'||e.type==='water')&&!reduced){
    const duration=e.type==='cup'?390:360
    effects.set(e.slot,{...e,start:received,duration})
    finishAt=Math.max(finishAt,received+duration)
  }
  const own=e.slot===hero?.slot
  if(e.type==='gate'&&!state.contacts&&e.slot!==(follow??hero?.slot))return
  sound(e.type,own||e.type==='gate')
  if(e.type==='blade'&&own)notice('Vom Flügel erwischt!',950)
  if(e.type==='clap')notice(state.players[e.slot].name+' applaudiert!')
  if(e.type==='water'&&state.waters===3)notice('Der Platzwart holt schon den Kescher …')
  else if(e.type==='water'&&own)notice('Ab ins Wasser! Zurück ans Ufer.')
  if(e.type==='bump'&&own)notice('Angestoßen! Neu bestätigen.')
  if(e.type==='cup'&&own)notice(e.other!=null?'Danke für die Schützenhilfe, '+state.players[e.other].name+'!':'Eingelocht!')
  if(e.type==='cup'&&e.other===hero?.slot)notice('Teamwork? Du hast '+state.players[e.slot].name+' eingelocht!')
  if(e.type==='miss'&&own&&hero.shots===10)notice('Der Platzwart holt den größeren Eimer …')
}
function receive(s){
  const fresh=!state||s.round!==state.round||s.hole!==state.hole
  const changed=fresh||s.phase!==state.phase
  previous=fresh?null:state
  state=s;received=performance.now()
  hero=watch?null:s.players.find(p=>p.id===id)
  const lobby=s.phase==='lobby',finished=s.phase==='finished'
  if(!lobby&&$('detail').open)$('detail').close()
  $('setup').hidden=!lobby
  $('play').hidden=lobby||finished
  if(changed){
    clearTimeout(endTimer);endTimer=null
    if(fresh){effects.clear();finishAt=0}
    for(const d of document.querySelectorAll('dialog[open]'))d.close()
    if(!finished)report.stop()
    if(s.phase==='break')replay=0
    held.clear();pending=null;scoreKey=null
    if(fresh){
      const course=courses[s.hole]
      overview(!!course?.mat)
      tee=null;dirty=false;drag=null
      lastEvent=0;previousClock=null;follow=null;replay=0;history=[]
      aim={angle:course?.angle??0,power:course?.power??68}
      $('play').classList.toggle('last',s.hole===2)
      $('play').classList.toggle('scenic',course?.art==='dust'||course?.scene!=null)
      $('play').dataset.theme=course?.scene!=null?course.theme:''
      $('play').classList.toggle('harbor',!!course?.channels&&course.scene==null)
      if(!lobby)$('play').style.setProperty('--land',course.scene!=null?'url(site'+course.scene+'.webp)':course.art?'url('+course.art+'.png)':'url('+(s.hole<3?s.hole:'sea'+course.theme)+'.webp)')
    }
  }
  if(changed||lobby)$('help').querySelector('h2').textContent=tours[s.tour].name+' · Kontakte '+(s.contacts?'an':'aus')
  if(lobby)return setup()
  if(changed)$('scoreRules').textContent=rules()
  for(const e of s.events)onEvent(e)
  if(finished){
    if(finishAt>received){
      $('play').hidden=false
      $('bottom').hidden=$('watchBar').hidden=true
      replay=0
      endTimer??=setTimeout(()=>{$('play').hidden=true;present()},finishAt-received)
    }else{
      clearTimeout(endTimer);present()
    }
    return
  }
  if(pending&&pending.version!==hero?.version)pending=null
  if(hero?.shots){tee=null;dirty=false;drag=null}
  $('placeHint').hidden=!canPlace()
  if(hero&&!previous?.players[hero.slot]?.done){
    if(previous?.players[hero.slot]?.shots!==hero.shots)history=[]
    history.push(s)
    if(history.length>125)history.shift()
  }
  const pause=s.phase==='break',countdown=s.phase==='countdown'
  $('interlude').hidden=!pause&&!countdown||pause&&received<finishAt
  $('interlude').classList.toggle('intro',countdown)
  if(pause||countdown){
    const t=Math.ceil((pause?s.resume-s.tick:-s.tick)/HZ)
    $('interlude').querySelector('h2').textContent=pause?'Weiter in '+t:courses[s.hole].name+' · '+t
    $('interlude').querySelector('p').textContent=pause?'Bahn '+(s.index+1)+' abgeschlossen · '+metric()+' und Gesamtstand':courses[s.hole].tip
    if(pause&&changed)scores(true)
    $('midRanks').hidden=!pause
  }
  const left=Math.max(0,Math.ceil(s.seconds-s.tick/HZ)),clock=countdown?Math.ceil(-s.tick/HZ):left
  if(previousClock!==clock&&!pause&&(countdown||left<=5||left===s.seconds))sound(countdown||left<=5?'countdown':'go')
  previousClock=clock
  $('title').textContent=courses[s.hole].name
  $('number').textContent='Bahn '+(s.index+1)+' / '+tours[s.tour].holes.length+(courses[s.hole].par?' · Par '+courses[s.hole].par:'')
  $('clock').textContent=(s.speed===8?'8× ':'')+time(Math.min(s.seconds,left))
  $('clock').classList.toggle('urgent',left<=5)
  $('bottom').hidden=!live()
  $('watchBar').hidden=live()||pause||countdown
  if(!$('watchBar').hidden){
    if(follow!=null&&s.players[follow].done)follow=null
    watchHud()
  }
  $('shots').textContent=hero?.shots??0
  if($('board').open)scores()
}
function connect(){
  if(stopping)return
  socket=party.gameSocket(window)
  const ws=socket
  ws.onmessage=({data})=>{
    if(socket!==ws)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){id=msg.id;watch=!!msg.watching;pending=null;tee=null;dirty=false;drag=null;$('toast').hidden=true}
    if(msg.type==='state')receive(msg.state)
    if(msg.type==='error')notice(msg.message)
    if(msg.type==='reject'&&pending?.seq===msg.seq){pending=null;notice('Bitte neu zielen.')}
  }
  ws.onclose=({code})=>{
    if(socket!==ws||stopping)return
    $('start').disabled=true
    if(code>=4001&&code<=4004)return
    notice('Verbindung wird wiederhergestellt …',4000)
    setTimeout(connect,650)
  }
}
function command(type){
  return {type,round:state.round,hole:state.hole,seq:++seq,version:hero.version,
    tee:hero.shots?undefined:tee??undefined,
    angle:Math.round(aim.angle*4)/4,power:Math.round(aim.power)}
}
function hit(){
  if(!canAim()||drag!=null||state.phase!=='playing'||open()||socket.readyState!==1)return
  pending=command('shot')
  send(pending)
}
function abort(){
  if(!canAim())return
  aim={angle:courses[state.hole].angle,power:courses[state.hole].power??68}
  notice('Schlag abgebrochen',650)
}
function setTee(x,y){
  const m=canPlace()
  if(!m)return
  tee={x:clamp(Math.round(x),m.x,m.x+m.w),y:clamp(Math.round(y),m.y,m.y+m.h)}
  dirty=true
}
function nudge(x,y){
  const p=tee??hero,a=orient()
  setTee(p.x+x*Math.cos(a)+y*Math.sin(a),p.y+y*Math.cos(a)-x*Math.sin(a))
}
function adjust(key,fine,placing=false){
  if(!canAim())return
  if(placing&&canPlace()){
    const step=fine?1:6
    return nudge(key==='left'?-step:key==='right'?step:0,key==='up'?-step:key==='down'?step:0)
  }
  const turn=fine?.25:2
  aim.angle=(aim.angle+(key==='left'?-turn:key==='right'?turn:0))%360
  aim.power=clamp(aim.power+(key==='up'?1:key==='down'?-1:0)*(fine?1:2),3,100)
}
function action(k){
  if(k==='ranks')return $('liveRanks').click()
  if(k==='options')return $('options').click()
  if(!active()&&['left','right'].includes(k))return cycle(k==='left'?-1:1)
  if(k==='shot')hit()
  if(k==='cancel')abort()
}
let repeat=0
addEventListener('keydown',e=>{
  if(!state||$('play').hidden||open()||e.altKey||e.ctrlKey||e.metaKey)return
  if(!live()&&document.activeElement?.matches('button')&&['Space','Enter'].includes(e.code))return
  const k=e.code==='Escape'?'cancel':keys.action('rtminigolf',e.code)
  if(!k)return
  e.preventDefault()
  if(e.repeat)return
  held.add(k)
  action(k)
  if(['left','right','up','down'].includes(k)){adjust(k,held.has('fine'),held.has('place'));repeat=performance.now()+240}
})
addEventListener('keyup',e=>held.delete(keys.action('rtminigolf',e.code)))
addEventListener('blur',()=>held.clear())
for(const event of ['pointerdown','keydown'])addEventListener(event,unlock,{capture:true})
function vector(x,y,span){
  if(Math.hypot(x,y)<.01||!canAim())return
  aim={angle:(Math.atan2(y,x)-orient())/deg,power:clamp(Math.round(Math.hypot(x,y)/span*100),3,100)}
}
function pointer(e){
  if(drag===e.pointerId){
    const p=mouse(e.clientX,e.clientY)
    if(p)setTee(p.x,p.y)
    return
  }
  if(e.pointerType==='touch'||!canAim()||held.has('fine')||open())return
  const p=mouse(e.clientX,e.clientY)
  if(!p||canPlace()&&overTee(p))return
  const from=tee??hero
  aim={angle:Math.atan2(p.y-from.y,p.x-from.x)/deg,power:clamp(Math.round(Math.hypot(p.x-from.x,p.y-from.y)/5.3),3,100)}
}
function overTee(p){
  const c=courses[state.hole],m=c.mat
  return onMat(c,p)||Math.hypot(p.x-clamp(p.x,m.x,m.x+m.w),p.y-clamp(p.y,m.y,m.y+m.h))<=16
}
$('course').onpointermove=pointer
$('course').onlostpointercapture=e=>{if(drag===e.pointerId)drag=null}
$('course').onpointerdown=e=>{
  if(canPlace()&&e.button===0){
    const p=mouse(e.clientX,e.clientY)
    if(p&&overTee(p)){
      drag=e.pointerId
      $('course').setPointerCapture(drag)
      setTee(p.x,p.y)
      return
    }
  }
  if(e.pointerType==='touch')return
  if(e.button===2)abort()
  if(e.button===0)hit()
}
$('course').oncontextmenu=e=>e.preventDefault()
$('course').onwheel=e=>{e.preventDefault();adjust(e.deltaY<0?'up':'down',true)}
let down=new Set(),locked=true
function poll(now){
  if(!navigator.getGamepads||!live()||!document.hasFocus()||open()){locked=true;return}
  let pad
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')}catch{return}
  if(!pad){locked=true;return}
  const value=n=>n<32?Number(pad.buttons[n]?.pressed||false):(pad.axes[(n-32)>>1]||0)*(n%2?1:-1)
  const current=new Set(),analog={}
  for(const [k,codes] of Object.entries(layout)){
    if(codes.some(n=>n<32&&value(n)>.5))current.add(k)
    analog[k]=Math.max(0,...codes.filter(n=>n>=32).map(value))
    if(!['left','right','up','down'].includes(k)&&analog[k]>.6)current.add(k)
  }
  if(!locked){
    const x=analog.right-analog.left,y=analog.down-analog.up
    if(Math.hypot(x,y)>.16&&!current.has('fine')){
      if(current.has('place')&&canPlace()){
        if(now>=repeat){nudge(x*6,y*6);repeat=now+32}
      }else vector(x,y,1)
    }
    for(const k of current)if(!down.has(k)){
      unlock();action(k)
      if(['left','right','up','down'].includes(k)){adjust(k,current.has('fine'),current.has('place'));repeat=now+240}
    }
  }
  locked=false;down=current
}
function render(now){
  requestAnimationFrame(render)
  if(!state||$('play').hidden)return
  poll(now)
  if(now>=repeat&&!open()){
    const pressed=locked?held:new Set([...held,...down])
    for(const k of ['up','down','left','right'])if(pressed.has(k))adjust(k,pressed.has('fine'),pressed.has('place'))
    repeat=now+32
  }
  let frame=state
  if(replay){
    const index=Math.floor((now-replay)/75)
    if(index<history.length)frame=history[index]
    else{replay=0;watchHud()}
  }else if(previous&&state.phase==='playing'){
    const f=clamp((now-received)/40,0,1)
    frame={...state,tick:previous.tick+(state.tick-previous.tick)*f,players:state.players.map((p,i)=>{
      const a=previous.players[i]
      if(!a||p.reset||a.reset||p.done||!p.rolling)return p
      return {...p,x:a.x+(p.x-a.x)*f,y:a.y+(p.y-a.y)*f,z:a.z+(p.z-a.z)*f}
    })}
  }
  if(tee&&live()&&!hero.shots){
    if(dirty&&now-lastPlace>=40&&!pending){
      send(command('place'));lastPlace=now;dirty=false
    }
    frame={...frame,players:frame.players.map(p=>p.slot===hero.slot?{...p,...tee}:p)}
  }
  for(const [slot,e] of effects)if(now-e.start>=e.duration)effects.delete(slot)
  const marker=hero&&(replay||live()||effects.has(hero.slot))?frame.players[hero.slot]:null
  draw(frame,marker,replay?null:follow,canAim()?aim:null,reduced,now,$('overview').getAttribute('aria-pressed')==='true',replay?[]:effects.values())
  const percent=Math.round(aim.power)+' %'
  if($('percent').textContent!==percent){
    $('percent').textContent=percent;$('bar').firstElementChild.style.width=Math.round(aim.power)+'%'
  }
  const status=replay?'Zeitlupe':!live()?'':hero.reset?'Wasser · Rücksetzung':hero.shield>state.tick&&state.tick>=0?'Zielschutz aktiv':''
  if($('callout').textContent!==status){$('callout').hidden=!status;$('callout').textContent=status}
}
addEventListener('pagehide',()=>{stopping=true;socket?.close()})
connect()
requestAnimationFrame(render)
