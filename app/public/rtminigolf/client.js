import {rosterBots,botLevelValue} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {courses,tours,HZ,clamp,onMat} from './courses.js'
import {deg} from './flight.js'
import {draw,courseCard,paintCard,colors,mouse,orient} from './view.js'
import {sound,unlock} from './sound.js'
import {directions,HeldControls} from './controls.js'
import {bestCards,personalBest,tieReason} from './scorecard.js'

const $=id=>document.getElementById(id),party=parent.PARTY,keys=party.keys
const report=gameReport('Minigolf Mayhem')
const keyboard=new HeldControls(adjust),padKeys=new HeldControls(adjust)
let down=new Set(),locked=true,stick=null,stickBlocked=true
function resetPad(){
  padKeys.reset();locked=true;stick=null;stickBlocked=true
}
function resetInput(){
  keyboard.reset();resetPad();drag=null
}
function advanceInput(now){
  if(!canAim()||open())return resetInput()
  keyboard.advance(now)
  if(!padKeys.advance(now))return resetPad()
  while(stick&&stick.next<now){
    nudge(stick.x*6,stick.y*6)
    stick.next+=32
  }
}
const open=()=>document.querySelector('dialog[open]')||parent.document.querySelector('dialog[open]')
let socket,id,watch=false,state,hero,seq=0,pending,follow=null,aim,layout,noticeTimer,previous,received=0,lastEvent=0
let history=[],replay=0,stopping=false,previousClock,scoreKey
let syncing=true,ignoreThrough=0,pausedAt=0,readyUntil=0,acceptedUntil=0
let tee,drag=null,dirty=false,lastPlace=0
let endTimer,finishAt=0
const effects=new Map()
const timed=()=>state.scoring==='time'
const tr=(de,en)=>document.documentElement.lang==='en'?en:de
const metric=()=>timed()?'Gesamtzeit':'Schläge'
const rules=()=> (timed()?'Die kürzeste Gesamtzeit gewinnt.':'Die wenigsten Schläge gewinnen.')+
  ' Bei Gleichstand zählen mehr geschaffte Löcher, dann der kürzere Restweg und zuletzt '+(timed()?'weniger Schläge.':'die kürzere Zeit.')+
  ' Bei Aufgabe, Zeitablauf oder zehn erfolglosen Schlägen zählen elf Schläge und das volle Zeitlimit.'
const host=()=>state?.hostId===id&&!watch
const send=obj=>{if(socket?.readyState===1)socket.send(JSON.stringify(obj))}
const active=()=>hero&&!hero.done&&!hero.dnf
const live=()=>active()&&['countdown','playing'].includes(state.phase)
const canAim=()=>live()&&!syncing&&socket?.readyState===1&&!hero.rolling&&!hero.reset&&!pending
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
  const pad=k=>keys.padLabel('rtminigolf',k)
  $('placeInfo').textContent=tr(
    'Vor dem ersten Schlag kannst du den Ball auf der hellen Matte anklicken und ziehen. Halte '+label('place')+' oder am Gamepad '+pad('place')+' und nutze die Richtungen. Gleichfarbige Röhren gehören zusammen.',
    'Before the first shot, click or drag on the light mat. Hold '+label('place')+' or '+pad('place')+' on the gamepad and use the directions. Matching pipe colours go together.')
  $('placeInfo').textContent+=tr(
    ' Im Einzeltraining warnen goldene Doppelwinkel, kurz bevor sich ein Durchgang schließt, eine Falltür öffnet oder eine Brücke dreht.',
    ' In solo practice, gold chevrons warn you just before a passage closes, a trapdoor opens or a bridge turns.')
  $('mouseInfo').textContent=tr(
    'Bewege die Maus zum Zielen. Ein Linksklick außerhalb des Abschlags schlägt sofort. Mit dem Mausrad dosierst du fein, mit Rechtsklick oder Esc brichst du ab. Am Gamepad zielst du mit dem Stick und schlägst mit '+pad('shot')+'. Im Hochformat zeigt ⊟ die ganze Bahn.',
    'Move the mouse to aim. Left-click outside the tee to shoot immediately. Fine-tune with the wheel, cancel with right-click or Esc. Aim with the stick and shoot with '+pad('shot')+'. In portrait, ⊟ shows the whole hole.')
  $('controls').textContent=tr(
    'Drehen mit '+label('left')+' und '+label('right')+', Stärke mit '+label('up')+' und '+label('down')+'. Für Feinschritte '+label('fine')+' halten. Schlag mit '+label('shot')+', Rangliste mit '+label('ranks')+'.',
    'Aim with '+label('left')+' and '+label('right')+', adjust power with '+label('up')+' and '+label('down')+'. Hold '+label('fine')+' for fine control. Shoot with '+label('shot')+', standings with '+label('ranks')+'.')
  resetInput()
}
settings()
addEventListener('lancade-keys',settings)
const prefPrefix='rtminigolf.'+party.preferenceProfile+'.'
const handKey=prefPrefix+'teeHand.'
let input=matchMedia('(pointer:coarse)').matches?'touch':'mouse'
const seen=new Set(['touch','mouse','keys','pad'].filter(type=>localStorage.getItem(handKey+type)==='1'))
$('showHand').checked=localStorage.getItem(handKey+'enabled')!=='false'
$('handLabel').textContent=tr('Hand beim ersten Abschlag je Eingabeart','Show hand at first tee per input type')
$('showHand').onchange=()=>{
  localStorage.setItem(handKey+'enabled',$('showHand').checked)
  if($('showHand').checked){
    seen.clear()
    for(const type of ['touch','mouse','keys','pad'])localStorage.removeItem(handKey+type)
  }
}
function used(type){
  input=type
  if(!canPlace()||seen.has(type)||!$('showHand').checked)return
  seen.add(type)
  localStorage.setItem(handKey+type,'1')
}
function pennant(){
  const flag=node('span','⚑','golfBest')
  flag.setAttribute('role','img')
  flag.setAttribute('aria-label',tr('Bahnbestwert','Hole best'))
  return flag
}
for(const legend of [$('golfLegend'),$('helpLegend')]){
  for(const [icon,text] of [['●● 2',tr('2 weitere Bälle','2 more balls')],['+2',tr('2 Stufen höher','2 levels up')],[null,tr('Bahnbestwert','Hole best')]]){
    const item=node('span')
    item.append(icon?node('b',icon,icon==='+2'?'golfHeight':''):pennant(),text)
    legend.append(item)
  }
}
$('audioOn').checked=localStorage.getItem(prefPrefix+'audioOn')!=='false'
$('audioOn').onchange=()=>localStorage.setItem(prefPrefix+'audioOn',$('audioOn').checked)
$('guide').onclick=$('options').onclick=()=>{
  $('giveup').hidden=!active()||state.phase!=='playing'
  $('holeTip').textContent=courses[state.hole]?.tip??tours[state.tour].intro
  $('help').showModal()
}
function penalty(){
  const limit=state.seconds+' s',count=tr('11 Schläge','11 strokes')
  return (timed()?[limit,count]:[count,limit]).join(' · ')
}
$('giveup').onclick=()=>{
  $('giveupTitle').textContent=tr('Bahn aufgeben?','Give up this hole?')
  $('penalty').replaceChildren(node('strong',penalty()),node('br'),
    tr('Diese Werte ersetzen dein Ergebnis auf dieser Bahn. Die Uhr läuft weiter.',
       'These values replace your score on this hole. The clock keeps running.'))
  $('help').close()
  $('confirm').showModal()
}
$('yes').onclick=()=>{if(active())send(command('giveup'))}
$('bindings').onclick=()=>party.openKeys()
$('invite').onclick=()=>party.invite()
$('start').onclick=()=>send({type:'start',round:state.round})
$('seconds').onchange=()=>send({type:'time',seconds:+$('seconds').value})
for(const [button,action] of [['addBot','add'],['fillBots','fill']]){
  $(button).onclick=()=>send({type:'bot',action,level:$('level').selectedIndex})
}
const group=node('optgroup')
group.label='Themenkurse'
tours.forEach((t,i)=>group.append(new Option(t.name+' · '+t.holes.length+' Löcher',i)))
$('tour').append(group)
document.querySelectorAll('[data-world]').forEach(b=>{
  const index=Number(b.dataset.world),tour=tours[index]
  b.replaceChildren(tour.name,node('small',tour.holes.length+(document.documentElement.lang==='en'?' holes':' Löcher')))
  b.onclick=()=>send({type:'tour',tour:index})
})
$('tour').onchange=()=>send({type:'tour',tour:+$('tour').value})
$('contacts').onchange=()=>send({type:'contacts',enabled:$('contacts').checked})
$('scoreMode').onchange=()=>send({type:'scoring',scoring:$('scoreMode').value})
$('speed').onclick=()=>send({type:'speed',speed:state.speed===8?1:8,hole:state.hole,round:state.round})
$('continueHole').onclick=()=>{
  if(host()&&state.phase==='break')send({type:'nextHole',hole:state.hole,round:state.round})
}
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
  $('coast').style.setProperty('--scene','url(site'+courses[tour.holes[0]].scene+'.webp)')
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
    clear:()=>send({type:'bot',action:'clear'}),remove:id=>send({type:'bot',action:'remove',id}),fill:$('fillBots')})
  $('count').textContent=all.length+' / 12'
  const solo=tour.solo&&!state.session&&all.filter(p=>p.online).length===1
  $('start').disabled=!solo&&all.filter(p=>p.online).length<2
  $('start').textContent=solo?'Training starten':'Runde starten'
  $('waiting').textContent=watch?'Du schaust zu.':!host()?'Warte auf den Host':
    solo?'Einzeltraining · Du kannst auch Gäste oder Bots hinzufügen.':$('start').disabled?'Lade jemanden ein oder füge einen Bot hinzu.':
    !state.session&&all.filter(p=>p.online&&p.level==null).length===1?'Training gegen Bots · Ergebnis bleibt lokal.':''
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
    }else if(p.level!=null)row.append(botLevelValue($('level').options[p.level].text))
    else row.append(node('span',!p.online?'Offline':p.id===state.hostId?'Host':p.id===id?'Du':'Gast'))
    return row
  }))
}
function showCards(box,tour,rows){
  const holes=tour.holes.map(index=>courses[index])
  const bests=holes.map((_,i)=>bestCards(rows,i,timed()))
  const value=c=>timed()?seconds(c.ticks):c.shots
  const table=statistics(['Name',...holes.map((_,i)=>String(i+1)),'Restweg','Schläge','Zeit','Bande','Hilfe','Wasser','Endspurt'],rows.map(p=>({slot:p.slot,
    values:[p.name,...holes.map((_,i)=>{
      const card=p.cards[i]
      return card?(card.holed?'':'× ')+value(card):'–'
    }),metres(p.rest),p.total,seconds(p.elapsed),p.banked,p.assists,p.splashes,p.ice]})))
  const body=table.tBodies[0]
  rows.forEach((p,r)=>bests.forEach((ids,i)=>{
    if(ids.has(p.id))body.rows[r].cells[i+1].prepend(pennant())
  }))
  const best=personalBest(hero,bests,holes,timed())
  if(best){
    const i=best.index,card=hero.cards[i]
    const title=best.win?tr('Dein erster Bahnbestwert','Your first hole best'):
      timed()?tr('Deine schnellste Bahn','Your fastest hole'):tr('Dein bestes Ergebnis zu Par','Your best score relative to par')
    const detail=timed()?seconds(card.ticks):tr(strokes(card.shots),card.shots+(card.shots===1?' stroke':' strokes'))+' · Par '+holes[i].par
    const jump=node('button',title+' · '+(i+1)+' · '+holes[i].name+' · '+detail)
    jump.id='myBest'
    jump.onclick=()=>{
      const cell=body.rows[rows.findIndex(p=>p.id===hero.id)].cells[i+1]
      cell.tabIndex=-1
      cell.focus({preventScroll:true})
      cell.scrollIntoView({block:'nearest',inline:'center'})
    }
    box.append(jump)
  }
  box.append(table)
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
    stats:box=>showCards(box,tour,rows)
  })
}
function explanation(p,other){
  const key=tieReason(p,other,timed())
  if(!key)return ''
  if(key==='shared')return tr('Gleicher Rang mit ','Tied with ')+other.name+'.'
  const [first,second]=p.rank<other.rank?[p,other]:[other,p]
  const why={
    holes:tr('mehr eingelochte Bälle','more holes completed'),
    rest:tr('kürzerer Restweg','shorter remaining distance'),
    shots:tr('weniger Schläge','fewer strokes'),
    time:tr('kürzere Gesamtzeit','shorter total time')
  }[key]
  return first.name+tr(' vor ',' ahead of ')+second.name+' · '+why+'.'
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
  const winners=mid&&bestCards(rows,state.index,timed())
  if(mid){
    $('bestLegend').hidden=!winners.size
    $('bestLegend').replaceChildren(pennant(),tr('Bahnbestwert · ohne Zusatzpunkte','Hole best · no bonus points'))
    $('rankNote').hidden=true
  }
  box.replaceChildren(...rows.map((p,i)=>{
    const row=node(mid?'div':'button')
    if(mid&&p.id===id)row.classList.add('ownScore')
    row.append(node('b',p.rank?p.rank+'.':'–'),badge(p.slot),name(p),node('small',summary(p)))
    if(mid&&!p.dnf){
      const info=[]
      if(winners.has(p.id))row.lastElementChild.prepend(pennant())
      if(!p.cards[state.index]?.holed)info.push(tr('× Nicht eingelocht. Gewertet werden ','× Unfinished hole. Score applied ')+penalty()+'.')
      for(const other of [rows[i-1],rows[i+1]]){
        const reason=explanation(p,other)
        if(reason)info.push(reason)
      }
      if(info.length){
        const detail=node('button','ⓘ','rankInfo')
        detail.setAttribute('aria-label',p.name+' · '+info.join(' '))
        detail.setAttribute('aria-controls','rankNote')
        detail.onclick=()=>{
          const note=$('rankNote'),text=info.join(' ')
          note.hidden=!note.hidden&&note.textContent===text
          note.textContent=text
          if(!note.hidden)note.scrollIntoView({block:'nearest'})
        }
        row.lastElementChild.append(detail)
      }
    }else if(!mid){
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
  if((e.type==='cup'||e.type==='water')&&!LANcadeMotion.matches){
    const duration=e.type==='cup'?390:360
    effects.set(e.slot,{...e,start:received,duration})
    finishAt=Math.max(finishAt,received+duration)
  }
  const own=e.slot===hero?.slot
  if(own&&e.type==='shot'){
    // A bump also increments version. Only a counted, server-issued shot confirms.
    if(!pending||pending.round!==state.round||pending.hole!==state.hole||
       hero.version<=pending.version||hero.shots<=pending.shots)return
    pending=null
    acceptedUntil=received+156
  }
  if(own&&e.type==='ready')readyUntil=received+(LANcadeMotion.matches?650:150)
  if(e.type==='gate'&&!state.contacts&&e.slot!==(follow??hero?.slot))return
  sound(e.type==='bumper'?'bank':e.type,own||(!hero&&follow===e.slot)||e.type==='gate')
  if(e.type==='blade'&&own){
    const c=courses[state.hole]
    notice(c.sails||c.mills?.length?tr('Vom Flügel erwischt!','Hit by a blade!'):
      c.parts?.some(o=>o.k==='m')?tr('Vom Schieber getroffen!','Hit by a slider!'):
      c.parts?.some(o=>o.k==='p')?tr('Vom Pendel getroffen!','Hit by a pendulum!'):
      tr('Vom Dreharm getroffen!','Hit by a rotating arm!'),950)
  }
  if(e.type==='clap')notice(state.players[e.slot].name+' applaudiert!')
  if(e.type==='water'&&state.waters===3)notice('Der Platzwart holt schon den Kescher …')
  else if(e.type==='water'&&own)notice('Ab ins Wasser! Zurück ans Ufer.')
  if(e.type==='fall'&&own)notice('Durch die Falltür! Zurück zum Abschlag.',1200)
  if(e.type==='bump'&&own)notice('Angestoßen! Neu bestätigen.')
  if(e.type==='cup'&&own)notice(e.other!=null?'Danke für die Schützenhilfe, '+state.players[e.other].name+'!':'Eingelocht!')
  if(e.type==='cup'&&e.other===hero?.slot)notice('Teamwork? Du hast '+state.players[e.slot].name+' eingelocht!')
  if(e.type==='miss'&&own&&hero.shots===10)notice('Der Platzwart holt den größeren Eimer …')
}
const rankList=$('midRanks')
function rankHints(){
  const box=rankList.getBoundingClientRect(),rows=Array.from(rankList.children)
  const above=rankList.scrollTop>1?rows.filter(r=>r.getBoundingClientRect().top<box.top-1).length:0
  const below=rankList.scrollHeight-rankList.scrollTop-rankList.clientHeight>1?
    rows.filter(r=>r.getBoundingClientRect().bottom>box.bottom+1).length:0
  rankList.tabIndex=above||below?0:-1
  rankList.setAttribute('aria-label',tr('Zwischenstand','Standings'))
  for(const [button,n,up] of [[$('ranksUp'),above,true],[$('ranksDown'),below,false]]){
    if(!n&&document.activeElement===button)rankList.focus({preventScroll:true})
    button.hidden=!n
    if(!n)continue
    button.textContent=up?'↑ '+n:n+' ↓'
    button.title=up?tr('Weitere Plätze oben','More places above'):tr('Weitere Plätze unten','More places below')
    button.setAttribute('aria-label',button.title+' ('+n+')')
  }
}
for(const [id,direction] of [['ranksUp',-1],['ranksDown',1]]){
  $(id).onclick=()=>{
    const row=rankList.firstElementChild.offsetHeight
    rankList.scrollTop+=direction*Math.max(row,rankList.clientHeight-row)
    rankHints()
  }
}
rankList.addEventListener('scroll',rankHints)
new ResizeObserver(rankHints).observe(rankList)
function revealScore(){
  $('interlude').hidden=false
  const ranks=$('midRanks'),own=ranks.querySelector('.ownScore')
  ranks.scrollTop=own?own.getBoundingClientRect().top-ranks.getBoundingClientRect().top+ranks.scrollTop-ranks.clientHeight/2:0
  rankHints()
}
function receive(s){
  const fresh=!state||s.round!==state.round||s.hole!==state.hole
  const changed=fresh||s.phase!==state.phase
  previous=fresh?null:state
  state=s;received=performance.now()
  hero=watch?null:s.players.find(p=>p.id===id)
  if(fresh)ignoreThrough=0
  if(syncing){
    syncing=false
    ignoreThrough=s.events?.at(-1)?.n??0
    previous=null
  }
  if(ignoreThrough&&s.events)s.events=s.events.filter(e=>e.n>ignoreThrough)
  const lobby=s.phase==='lobby',finished=s.phase==='finished'
  if(!lobby&&$('detail').open)$('detail').close()
  $('setup').hidden=!lobby
  $('play').hidden=lobby||finished
  if(changed){
    pausedAt=s.phase==='break'||finished?received:0
    clearTimeout(endTimer);endTimer=null
    if(fresh){
      effects.clear();finishAt=readyUntil=acceptedUntil=0
      clearTimeout(noticeTimer);$('toast').hidden=true
    }
    for(const d of document.querySelectorAll('dialog[open]'))d.close()
    if(!finished)report.stop()
    if(s.phase==='break')replay=0
    resetInput();pending=null;scoreKey=null
    if(fresh){
      const course=courses[s.hole]
      overview(!!course?.mat)
      tee=null;dirty=false;drag=null
      lastEvent=0;previousClock=null;follow=null;replay=0;history=[]
      aim={angle:course?.angle??0,power:course?.power??68}
      $('play').classList.toggle('scenic',!!course)
      $('play').dataset.theme=course?.theme??''
      if(!lobby)$('play').style.setProperty('--land','url(site'+course.scene+'.webp)')
    }
  }
  if(changed||lobby)$('help').querySelector('h2').textContent=tours[s.tour].name+' · Kontakte '+(s.contacts?'an':'aus')
  if(lobby)return setup()
  if(changed)$('scoreRules').textContent=rules()
  for(const e of s.events)onEvent(e)
  if(pending&&pending.version!==hero?.version)pending=null
  if(!canAim()){resetInput();readyUntil=0}
  const shots=String(hero?.shots??0)
  if($('shots').textContent!==shots)$('shots').textContent=shots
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
    $('interlude').querySelector('h2').textContent=pause?'Zwischenstand':courses[s.hole].name+' · '+Math.ceil(-s.tick/HZ)
    $('continueHole').hidden=!pause||!host()
    if(pause&&received<finishAt)endTimer??=setTimeout(revealScore,finishAt-received)
    $('awaitHost').hidden=!pause||host()
    $('interlude').querySelector('p').textContent=pause?
      tr('Bahn '+(s.index+1)+' · '+(timed()?'Zeit':'Schläge')+' und Gesamtstand',
         'Hole '+(s.index+1)+' · '+(timed()?'Time':'Strokes')+' and total'):courses[s.hole].tip
    $('midRanks').hidden=!pause
    if(pause){
      scores(true)
      if(changed&&received>=finishAt)revealScore()
      else rankHints()
    }
    if(!pause)$('bestLegend').hidden=$('rankNote').hidden=true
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
  if($('board').open)scores()
}
function connect(){
  if(stopping)return
  socket=party.gameSocket(window)
  const ws=socket
  ws.onmessage=({data})=>{
    if(socket!==ws)return
    const msg=JSON.parse(data)
    if(msg.type==='welcome'){
      id=msg.id;watch=!!msg.watching;pending=null;tee=null;dirty=false;resetInput()
      syncing=true;effects.clear();finishAt=readyUntil=acceptedUntil=0
      $('toast').hidden=true
    }
    if(msg.type==='state')receive(msg.state)
    if(msg.type==='error')notice(msg.message)
    if(msg.type==='reject'&&pending&&pending.seq===msg.seq){
      pending=null;notice(tr('Neu zielen','Aim again'),900)
    }
  }
  ws.onclose=({code})=>{
    if(socket!==ws||stopping)return
    syncing=true;resetInput();pending=null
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
function hit(now){
  advanceInput(now)
  if(!canAim()||drag!=null||state.phase!=='playing'||open()||socket.readyState!==1)return
  const cmd=command('shot')
  pending={...cmd,sent:performance.now(),shots:hero.shots}
  readyUntil=acceptedUntil=0
  resetInput()
  send(cmd)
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
function action(k,now){
  if(k==='ranks')return $('liveRanks').click()
  if(k==='options')return $('options').click()
  if(!active()&&['left','right'].includes(k))return cycle(k==='left'?-1:1)
  if(k==='shot')hit(now)
  if(k==='cancel')abort()
}
addEventListener('keydown',e=>{
  if(!state||$('play').hidden||open()||e.altKey||e.ctrlKey||e.metaKey)return
  if(rankList.contains(e.target)&&/^(Arrow|Page|Home|End|Space)/.test(e.code))return
  if(!live()&&document.activeElement?.matches('button')&&['Space','Enter'].includes(e.code))return
  const k=e.code==='Escape'?'cancel':keys.action('rtminigolf',e.code)
  if(!k)return
  e.preventDefault()
  if(e.repeat)return
  used('keys')
  if(canAim())keyboard.press(k,e.timeStamp)
  action(k,e.timeStamp)
})
addEventListener('keyup',e=>{
  if(!canAim()||open())return resetInput()
  keyboard.release(keys.action('rtminigolf',e.code),e.timeStamp)
})
addEventListener('blur',resetInput)
document.addEventListener('visibilitychange',resetInput)
document.addEventListener('beforetoggle',e=>{if(e.newState==='open')resetInput()},true)
for(const event of ['pointerdown','keydown'])addEventListener(event,unlock,{capture:true})
function vector(x,y,span){
  if(Math.hypot(x,y)<.01||!canAim())return
  aim={angle:(Math.atan2(y,x)-orient())/deg,power:clamp(Math.round(Math.hypot(x,y)/span*100),3,100)}
}
function pointer(e){
  advanceInput(e.timeStamp)
  if(drag===e.pointerId){
    const p=mouse(e.clientX,e.clientY)
    if(p)setTee(p.x,p.y)
    return
  }
  if(e.pointerType==='touch'||!canAim()||keyboard.keys.has('fine')||open())return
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
  advanceInput(e.timeStamp)
  used(e.pointerType==='touch'?'touch':'mouse')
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
  if(e.button===0)hit(e.timeStamp)
}
$('course').oncontextmenu=e=>e.preventDefault()
$('course').onwheel=e=>{e.preventDefault();advanceInput(e.timeStamp);used('mouse');adjust(e.deltaY<0?'up':'down',true)}
function poll(now){
  if(!navigator.getGamepads||!live()||!document.hasFocus()||open())return resetPad()
  let pad
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')}catch{return resetPad()}
  if(!pad)return resetPad()
  if(locked)input='pad'
  const value=n=>n<32?Number(pad.buttons[n]?.pressed||false):(pad.axes[(n-32)>>1]||0)*(n%2?1:-1)
  const current=new Set(),analog={}
  for(const [k,codes] of Object.entries(layout)){
    if(codes.some(n=>n<32&&value(n)>.5))current.add(k)
    analog[k]=Math.max(0,...codes.filter(n=>n>=32).map(value))
    if(!directions.includes(k)&&analog[k]>.6)current.add(k)
  }
  const x=analog.right-analog.left,y=analog.down-analog.up
  if(Math.hypot(x,y)<=.16)stickBlocked=false
  if(!locked){
    for(const k of down)if(!current.has(k))padKeys.release(k,now)
    for(const k of ['fine','place'])if(current.has(k))padKeys.press(k,now)
    if(!stickBlocked&&Math.hypot(x,y)>.16&&!current.has('fine')){
      used('pad')
      if(current.has('place')&&canPlace()){
        if(!stick)nudge(x*6,y*6)
        stick={x,y,next:stick?.next??now+32}
      }else {stick=null;vector(x,y,1)}
    }else stick=null
    for(const k of directions)if(current.has(k)&&!down.has(k))padKeys.press(k,now)
    for(const k of current)if(!down.has(k)){
      used('pad')
      unlock();action(k,now)
      if(locked)return
    }
  }
  locked=false;down=current
}
function render(now){
  requestAnimationFrame(render)
  if(!state||$('play').hidden)return
  advanceInput(now)
  if(canAim())poll(now)
  let frame=state
  if(replay){
    const index=Math.floor((now-replay)/75)
    if(index<history.length)frame=history[index]
    else{replay=0;watchHud()}
  }else if(previous&&state.phase==='playing'){
    const f=clamp((now-received)/40,0,1)
    frame={...state,tick:previous.tick+(state.tick-previous.tick)*f,players:state.players.map((p,i)=>{
      const a=previous.players[i]
      if(a?.tilt!=null&&p.tilt!=null)p={...p,tilt:a.tilt+(p.tilt-a.tilt)*f}
      if(!a||p.reset||a.reset||p.done||!p.rolling||!!a.transit!==!!p.transit)return p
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
  const hand=canPlace()&&$('showHand').checked&&!seen.has(input)
  const signal=replay||!live()?'':pending?'pending':now<acceptedUntil?'accepted':now<readyUntil&&canAim()?'ready':''
  if($('shots').dataset.signal!==signal)$('shots').dataset.signal=signal
  const extraTicks=pausedAt&&!replay?Math.max(0,now-pausedAt)*HZ/1000:0
  draw(frame,marker,replay?null:follow,canAim()?aim:null,LANcadeMotion.matches,now,$('overview').getAttribute('aria-pressed')==='true',replay?[]:effects.values(),hand,signal,extraTicks)
  const percent=Math.round(aim.power)+' %'
  if($('percent').textContent!==percent){
    $('percent').textContent=percent;$('bar').firstElementChild.style.width=Math.round(aim.power)+'%'
  }
  const status=replay?'Zeitlupe':!live()?'':pending?(now-pending.sent>=180?tr('Gesendet','Sent'):''):
    hero.reset?(courses[state.hole].plan===20?'Falltür · Rücksetzung':'Wasser · Rücksetzung'):hero.shield>state.tick&&state.tick>=0?'Zielschutz aktiv':''
  if($('callout').textContent!==status){$('callout').hidden=!status;$('callout').textContent=status}
}
addEventListener('pagehide',()=>{stopping=true;socket?.close()})
connect()
requestAnimationFrame(render)

parent.PARTY?.tv?.(window,()=>({...state,players:state?.players.map(p=>({
  ...p,rank:state.ranking?.find(q=>q.id===p.id)?.rank
}))}),p=>{if(follow!==p.slot){follow=p.slot;replay=0;watchHud()}})
