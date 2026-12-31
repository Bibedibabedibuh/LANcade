import {botLevels as levels} from '../bot-levels.js'
import {rosterBots,botLevelValue} from '../bot-controls.js'
import {HZ,tower,score,names,bad,distance,goal,marks,zone,altitude,activeAid,command,ranked,fly,bounce,courseCode,decodeCourse,FINAL,DOCK,timeRate,crownGap,
  powerAction,POWER_COOLDOWN} from './rules.js'
import {painter,color,symbols,courseMap} from './paint.js'
import {musicBox} from './audio.js'
import {newPickups,pickupPanel} from './pickups.js'
import {gameReport,statistics} from '../ceremony.js'
import {scoreMenu,scoreRule,resultExplanation} from './scoring.js'
import {springFeedback,recentContact} from './feedback.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const display=(el,str)=>{if(el.textContent!==str)el.textContent=str}
const element=(tag,str)=>{const el=document.createElement(tag);el.textContent=str;return el}
const label=k=>party.keys.label('hoehenrausch',k)
const padLabel=k=>party.keys.padLabel('hoehenrausch',k)
function controlGuide(){
  const en=document.documentElement.lang==='en'
  const keys=k=>[label(k),padLabel(k)].filter(Boolean).map(s=>en?window.lancadeText(s):s).join(' · ')
  const line=(id,title,body)=>$(id).replaceChildren(element('b',title),' · '+body)
  line('steerGuide',(en?'Left ':'Links ')+keys('left')+'  |  '+(en?'Right ':'Rechts ')+keys('right'),en
    ?'Cross an edge to appear on the other side. The arrow shows your projected landing. Fall 4 m below your highest safe ledge to return to it.'
    :'Am Rand kommst du gegenüber heraus. Der Pfeil zeigt deine Landung. Fällst du 4 m unter deinen höchsten sicheren Tritt, kehrst du dorthin zurück.')
  line('jumpGuide',(en?'Double jump · ':'Doppelsprung · ')+keys('jump'),en
    ?'You bounce 2.5 m. The spring charges in 2.4 s. Jump another 2.5 m once per flight, even while falling. Mushrooms and boosters give 5 m, the raised side of a mushroom gives 6 m.'
    :'Normal springst du 2,5 m. Die Feder lädt in 2,4 Sekunden. Springe einmal pro Flug weitere 2,5 m, auch im Fallen. Pilze und Boostplatten geben 5 m, die hochgewippte Pilzseite 6 m.')
  line('actionGuide',(en?'Action · ':'Aktion · ')+keys('action'),en
    ?'Aim with the dots and fire the cannon 10 m up. Outside the cannon, use a jetpack for up to 8 m or a pocket portal to reach the highest visible solid platform. Both share a '+POWER_COOLDOWN/HZ+' s cooldown.'
    :'Ziele mit den Punkten und feuere die Kanone 10 m hoch. Ohne Kanone nutzt du ein Jetpack für bis zu 8 m oder ein Taschenportal zur höchsten sichtbaren festen Plattform. Beide teilen sich eine Sperrzeit von '+POWER_COOLDOWN/HZ+' Sekunden.')
}
controlGuide()
// Use the same centimetre precision as the authoritative personal best.
const meters=(m,d=1)=>{
  const cm=Math.round(m*100)
  const value=d===1?Math.round(cm/10)/10:cm/100
  return value.toFixed(d).replace('.',',')+' m'
}
const seconds=t=>t==null?'–':(t/HZ).toFixed(2).replace('.',',')+' s'
const time=p=>seconds(p.finish)
const podium=gameReport('POGO RUSH'),sound=musicBox()
const board=document.querySelector('.board')
const spring=springFeedback()
const art=painter($('tower'),p=>{
  if(p.id===id&&!watching())sound.cue('ready')
})
const demo=painter($('sample'))
const pickups=pickupPanel($('pickups'),$('legend'))
const options={music:true,contrast:false,large:false,opacity:95,audio:true,landing:true}
try{Object.assign(options,JSON.parse(localStorage.getItem('hoehenrausch.v1')))}catch{}
Object.defineProperty(options,'reduced',{get:()=>LANcadeMotion.matches,enumerable:true})
function prefs(){
  sound.set(options.audio,options.music)
  $('audio').setAttribute('aria-pressed',String(options.audio))
  $('audio').textContent=options.audio?'♫ Ton':'♫ Aus'
  try{localStorage.setItem('hoehenrausch.v1',JSON.stringify(options))}catch{}
}
for(const key of ['music','large','contrast','opacity','landing']){
  const prop=key==='opacity'?'value':'checked'
  $(key)[prop]=options[key]
  $(key).oninput=()=>{options[key]=$(key)[prop];prefs()}
}
prefs()
$('audio').onclick=()=>{options.audio=!options.audio;prefs();sound.unlock()}
$('options').onclick=()=>$('settings').showModal()
$('keys').onclick=()=>{$('settings').close();party.openKeys()}
$('help').onclick=()=>$('guide').showModal()
$('feedbackGuide').textContent=document.documentElement.lang==='en'
  ?'A glint at the tip confirms your press. A gold arc around the spring means it is still charging. Gold light below the tip means land first. Twin side lights mean wait until you slow down. A red cross means the jump is blocked. Orange sparks show incoming hits, turquoise sparks show your own hits.'
  :'Ein Lichtreflex am Pogofuß bestätigt den Tastendruck. Ein goldener Bogen um die Feder zeigt, dass sie noch lädt. Ein goldener Lichtfleck unter dem Pogo bedeutet, dass du erst landen musst. Bei zwei seitlichen Lichtern warte, bis dein Aufstieg langsamer wird. Ein rotes Kreuz zeigt eine Sperre. Orange Funken markieren erhaltene Treffer, türkise deine eigenen.'
for(const event of ['pointerdown','keydown'])window.addEventListener(event,sound.unlock)
let ws,state,id,watch,follow,pads,received,seq=0,stopped=false,retry,noticeTimer,lastRank='',lastFrame=0
let pending=[],dir=0,lastSent=0,keys=new Set(),pad=new Set(),usingPad=false
function notice(str,ms=0){
  clearTimeout(noticeTimer);$('notice').hidden=!str;display($('notice'),str)
  if(ms)noticeTimer=setTimeout(()=>notice(''),ms)
}
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
function applyCourse(){
  const code=$('course').value.trim().toUpperCase()
  if(code&&decodeCourse(code)==null){
    notice('Gib einen gültigen siebenstelligen Turmcode ein oder wähle Zufall.',3000)
    return false
  }
  notice('')
  if(code!==state.course)send({type:'course',code,round:state.round})
  return true
}
$('course').onchange=applyCourse
$('randomize').onclick=()=>{$('course').value='';applyCourse()}
function start(){
  if(state.phase==='lobby'&&!state.session&&!applyCourse())return
  send({type:'start',round:state.round,same:state.phase==='finished'&&repeat.checked})
}
const repeat=element('input','')
repeat.type='checkbox'
const rematch=element('label','')
rematch.id='rematch'
rematch.append(repeat,'Diesen Turm wiederholen')
$('reportBack').before(rematch)
// Keep the comparison within reach even if the standings scroll behind the action bar.
podium.actions.prepend(podium.extra)
$('details').addEventListener('click',()=>{
  sound.cue('details')
  $('statTable').scrollTo(0,0)
})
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
for(const key of ['seconds','contact','powers','hazards','assist','timeRate']){
  $(key).onchange=()=>send({type:'settings',round:state.round,key,value:Number($(key).value)})
}
function menu(){
  const host=state.hostId===id,all=state.players,n=all.filter(p=>p.online).length
  for(const [key,value] of Object.entries(state.settings)){
    $(key).disabled=!host
    $(key).value=value
  }
  scoreMenu(state.settings,host)
  display($('distance'),state.settings.seconds<120?'Kurzrunde bis zum Zeitlimit':'Andocken ab '+goal(state.settings)+' m')
  $('courseRow').hidden=state.session
  $('course').disabled=!host
  $('randomize').disabled=!host
  if(!host||document.activeElement!==$('course'))
    $('course').value=state.course
  $('count').textContent=all.length+' / 12'
  $('bots').hidden=$('start').hidden=!host
  rosterBots($('add'),{host,players:all,isBot:p=>p.bot!=null,
    clearButton:$('clear'),remove:id=>bot('remove',id),fill:$('fill')})
  $('clear').disabled=!all.some(p=>p.bot!=null)
  $('start').disabled=n<2
  $('waiting').textContent=!host?'Warte auf den Host':n<2?'Lade jemanden ein oder füge einen Bot hinzu.':''
  const rows=all.map((p,i)=>{
    const row=element('div',''),name=element('strong',p.name+(p.online?'':' · offline'))
    row.className='person'+(p.id===id?' me':'')
    const mark=element('em',symbols[i])
    mark.style.color=color(p)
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
      }else row.append(botLevelValue(levels[p.bot]))
    }else if(p.id===state.hostId)row.append(element('small','Host'))
    return row
  })
  $('roster').replaceChildren(...rows)
  $('bind').replaceChildren(...['left','right','jump','action'].map(k=>element('kbd',label(k))))
}
function report(){
  const MARKS=marks(state.settings)
  const host=id===state.hostId
  const rows=ranked(state.players).map(p=>({...p,own:p.id===id,
    hint:p.dnf?'Aufgegeben':levels[p.bot],detail:meters(p.best/100,2)+' · '+p.uranium+' Uran · '+p.falls+' Stürze',
    values:[p.uranium,meters(p.best/100,2),score(p)]}))
  const personal=!watch&&resultExplanation(rows,id,state.settings)
  const docking=state.settings.seconds>=120
  const rate=timeRate(state.settings)
  const dockColumn=value=>docking?[value]:[]
  if(personal)personal.button.onclick=()=>$('details').click()
  podium.present({host,rows,session:state.session,report:state.report,canAdvance:!watch,send,
    columns:['Uran','Höhe','Punkte'],meta:'Turm '+courseCode(state.seed)+(rate?' · '+rate+' Pkt./s':''),
    description:scoreRule(state.settings),
    again:host&&start,againLabel:'Revanche',back:host?()=>send({type:'lobby',round:state.round}):()=>party.back(),
    onStep:({done})=>{
      rematch.hidden=!done||!host||state.session
      podium.extra.replaceChildren()
      if(done&&personal)podium.extra.append(personal.button)
    },
    backLabel:host?'Startplätze':'Zur Lobby',
    stats:box=>{
      if(personal)box.append(personal.report)
      box.append(statistics(['#','Name','Höhe',...dockColumn('Zeit'),...(rate?['Zeitbonus']:[]),'Punkte','Uran','Superuran','Flow','Flow-Sprünge'],
      rows.map(p=>({values:[p.rank||'–',p.name,p.values[1],...dockColumn(time(p)),...(rate?[p.timeBonus??0]:[]),score(p),p.uranium,p.superOre,p.peakFlow,p.flowJumps]}))),
      statistics(['Name','Sprünge','Stürze','Boosts','Aufwind','Kopfsprünge','Rettung','Schubser','Kanonenabschüsse','Aufgeholte Plätze'],
      rows.map(p=>({values:[p.name,p.jumps,p.falls,p.boosts,p.drafts,p.heads,p.rescues,p.shoves,p.shots,state.comebacks[p.slot]]}))),
      element('h3','Zwischenzeiten · Turm '+courseCode(state.seed)),
      statistics(['Name',...MARKS.map(m=>m+' m'),...dockColumn('Andocken')],rows.map(p=>({
        values:[p.name,...MARKS.map((_,i)=>seconds(p.splits[i])),...dockColumn(time(p))]}))))
    }})
}
const own=()=>state?.players.find(p=>p.id===id)
const watching=()=>watch||own()?.finish!=null||own()?.dnf||state?.phase==='running'&&!own()
const focus=()=>state.players.find(p=>p.id===follow)||own()||state.players[0]
function cycle(d){
  const list=ranked(state.players).filter(p=>!p.dnf&&p.finish==null)
  if(!list.length)return
  const i=list.findIndex(p=>p.id===follow)
  follow=list[i<0?(d>0?0:list.length-1):(i+d+list.length)%list.length].id
  lastRank=''
  hud()
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
const compactView=matchMedia('(max-aspect-ratio:5/4),(max-height:540px)')
compactView.onchange=()=>board.classList.remove('open')
$('compact').onclick=()=>board.classList.toggle('open')
let lastFanfare=-Infinity,lastLeader
function takeoff(players){
  const crew=players.filter(p=>!p.dnf)
  if(!crew.length)return
  const fuel=crew.reduce((sum,p)=>sum+p.uranium,0)
  const ship=$('liftOff'),late=crew.filter(p=>p.finish==null)
  // Hold the final world frame over the results until takeoff has faded in.
  const scene=$('tower'),still=ship.querySelector('canvas')
  still.width=scene.width;still.height=scene.height
  still.getContext('2d').drawImage(scene,0,0)
  ship.classList.toggle('docked',focus()?.finish!=null)
  display($('fuel'),fuel+' Uran')
  $('beam').replaceChildren(...late.map((p,i)=>{
    const img=new Image()
    img.src='art/rider'+p.slot+'.webp'
    img.alt=''
    img.style.setProperty('--dx',(i-(late.length-1)/2)*Math.min(16,80/late.length)+'vw')
    img.style.setProperty('--delay',i*18+'ms')
    return img
  }))
  ship.style.setProperty('--burn',Math.min(3,.5+fuel/crew.length/8))
  ship.hidden=false
  ship.onanimationend=e=>{
    if(e.target!==ship)return
    ship.hidden=true
    still.width=still.height=0
  }
}
function receive(next){
  const old=state,changed=old?.phase!==next.phase||old?.round!==next.round
  state=next
  received=performance.now()
  if(changed){
    pickups.clear()
    spring.reset()
    art.clearPickups()
    clearInput()
    pending=[];seq=0;lastRank='';lastFrame=null
    repeat.checked=false
    rematch.hidden=true
    board.classList.remove('open')
    $('setup').hidden=next.phase!=='lobby'
    $('play').hidden=next.phase!=='running'
    document.querySelector('header').hidden=next.phase==='finished'
    if(next.phase!=='finished'){podium.stop();$('liftOff').hidden=true}
    if(next.phase==='running'){
      lastLeader=options.leader=undefined
      lastFanfare=-Infinity
      notice('')
      $('statistics').close()
      follow=own()?.id
      $('guide').close();$('settings').close()
    }
  }
  if(next.phase==='lobby')return menu()
  if(next.phase==='finished'){
    $('settings').close()
    if(changed){
      sound.cue('end')
      if(old?.phase==='running'&&!options.reduced)takeoff(next.players)
    }
    return report()
  }
  if(changed||old.settings.target!==next.settings.target){
    const s=next.settings
    if(changed||goal(old.settings)!==goal(s))pads=tower(next.seed,s)
    $('climb').max=s.target??distance(s)
    display($('target'),s.seconds<120?'Sprint':goal(s)+(s.target?' m':'+ m'))
    if(!changed)notice('Andocken bei '+s.target+' m',2200)
  }
  for(const a of next.changes)Object.assign(pads[a.id],a)
  const me=own(),was=old?.players.find(p=>p.id===id)
  seq=Math.max(seq,me?.seq??0)
  // An authoritative correction may arrive on a tick we already predicted.
  if(me&&(me.bump!==was?.bump||pending.some(m=>m.seq<=me.seq&&m.key==='jump')))lastFrame=null
  pending=pending.filter(m=>m.seq>(me?.seq??0)&&next.tick-m.tick<20)
  if(!changed){
    if(me&&was){
      if(me.finish!=null&&was.finish==null)sound.cue('dock')
      else if(me.jumps>was.jumps){
        if(me.type==='double')sound.cue('double')
        else if(me.flowJumps>was.flowJumps)sound.cue('flow')
        else if(me.drafts>was.drafts)sound.cue('draft')
        else if(me.boosts>was.boosts)sound.cue('boost')
        else if(me.rescues>was.rescues||was.reset)sound.cue('save')
        else sound.cue(pads[me.last]?.kind==='crack'?'crack':'hop')
      }else if(me.bump!==was.bump&&recentContact(me,next.tick)&&me.impact.hit)sound.cue('contact')
    }
    if(me&&was&&was.online&&next.tick-old.tick<=HZ){
      const found=newPickups(was.taken,me.taken,pads)
      if(found.length){
        pickups.announce(found,options.reduced)
        art.collect(found,next.tick)
        if(found.some(a=>a.gems))sound.cue(found.some(a=>a.superOre)?'rare':'gem')
        for(const a of found)if(a.item)sound.cue(bad(a)?'warn':'pickup')
      }
    }
    if(next.tick<0&&Math.ceil(-old.tick/HZ)!==Math.ceil(-next.tick/HZ))sound.cue('count')
    if(next.tick>=0&&old.tick<0)sound.cue('go')
    if(old.tick<next.end-FINAL&&next.tick>=next.end-FINAL)sound.cue('last')
    if(next.end-next.tick<=5*HZ&&Math.ceil((next.end-old.tick)/HZ)!==Math.ceil((next.end-next.tick)/HZ))sound.cue('count')
  }
  if(watching()&&(!follow||focus().dnf||next.tick-(focus().finish??Infinity)>=60||changed))cycle(1)
  $('watch').hidden=!watching()
  hud()
}
const powerButton=$('powerButton')
powerButton.onclick=()=>act('action')
function powerHud(p,t,key){
  const left=p.powerReady!=null?p.powerReady-t:0
  const cooling=left>0
  const released=p.powerReady!=null&&!cooling&&left>-.8*HZ
  powerButton.hidden=watching()||(!p.stock&&!cooling&&!released)
  if(powerButton.hidden)return
  const en=document.documentElement.lang==='en'
  const item=p.stock||(cooling?p.usedPower:null)
  const icon=$('powerIcon')
  icon.hidden=!item
  if(item&&icon.dataset.item!==item){
    icon.dataset.item=item
    icon.src='art/'+item+'.webp'
  }
  const name=item?names[item]:en?'Slot free':'Slot frei'
  const hint=cooling?Math.ceil(left/HZ)+' s':item?key:'✓'
  powerButton.disabled=!powerAction(p,pads,t,state.settings)
  powerButton.classList.toggle('released',released&&(!item||!powerButton.disabled))
  powerButton.classList.toggle('still',options.reduced)
  display($('powerName'),en?window.lancadeText(name):name)
  display($('powerHint'),en?window.lancadeText(hint):hint)
}
function hud(){
  const q=focus(),list=ranked(state.players)
  const t=state.tick
  const leader=t>0&&list[0].rank===1&&list[1]?.rank!==1?list[0].id:undefined
  if(leader!=null&&leader!==lastLeader){
    if(lastLeader!=null&&t-lastFanfare>HZ*2){
      sound.cue('crown')
      lastFanfare=t
    }
    lastLeader=leader
  }
  options.leader=leader
  const rank=list.find(p=>p.id===q.id).rank||'–'
  const secs=Math.max(0,Math.ceil((state.end-Math.max(0,state.tick))/HZ))
  const clock=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')
  const MARKS=marks(state.settings)
  $('courseMap').setAttribute('aria-label',list.map(p=>p.name+' '+meters(p.y)).join(', '))
  display($('time'),clock)
  display($('position'),rank+' / '+list.length)
  display($('follow'),q.name+(q.finish!=null?' · Ziel':''))
  const me=own()
  $('arrival').hidden=me?.finish==null
  if(me?.finish!=null)display($('arrival'),'Du im Ziel · '+time(me)+(me.timeBonus?' · +'+me.timeBonus+' Pkt.':''))
  display($('zone'),zone(altitude(q.y,state.settings)))
  display($('height'),meters(q.y))
  display($('best'),meters(q.best/100))
  display($('gap'),String(q.uranium))
  display($('compactStats'),rank+'/'+list.length+'  ·  '+meters(q.y)+'  ·  '+q.uranium+' Uran  ·  '+score(q)+'  ·  '+clock)
  const deficit=leader&&!watching()?crownGap(me,list[0],state.settings):0
  const gapText=deficit?'−'+deficit+(document.documentElement.lang==='en'?' pts':' Pkt.'):''
  display($('chase'),gapText)
  display($('compactChase'),gapText)
  $('climb').value=q.best/100
  const final=state.end-t<=FINAL
  $('play').classList.toggle('finale',final)
  display($('countdown'),final?'Finale · '+secs+' s':'')
  $('countdown').classList.toggle('urgent',secs<=3)
  const surge=q.type==='flow'&&t-q.launch<70
  display($('flowCount'),surge?'Flow-Sprung!':q.flow+' / 20')
  $('flowMeter').value=surge?20:q.flow
  $('flow').classList.toggle('lit',surge||q.flow>=15)
  const button=usingPad?padLabel('action'):label('action')
  powerHud(q,t,button)
  display($('fire'),q.cannon?button+' · Feuer!':'')
  $('wind').hidden=!q.assist
  if(q.assist){
    const percent=Math.round((activeAid(q,t).rate-1)*100)
    display($('wind'),q.type==='draft'&&t-q.launch<38?'⇈ Aufwind!':'⇈ Feder +'+percent+' %')
  }
  const effects=[]
  if(watching()&&q.stock&&!q.cannon)effects.push(names[q.stock])
  for(const key of ['turbo','magnet'])if(q[key]>t)effects.push(names[key]+' '+Math.ceil((q[key]-t)/HZ)+' s')
  if(q.net)effects.push(names.net)
  if(q.triple)effects.push(names.triple+' ×'+q.triple)
  display($('item'),effects.join(' · '))
  display($('status'),q.until>t?(q.bad==='swap'?'⇄ ':'')+names[q.bad]:'')
  $('effects').hidden=!(q.cannon||q.assist||effects.length||q.until>t)
  const i=q.splits.length-1,split=q.splits[i]
  $('split').hidden=i<0||t-split>120||q.finish!=null
  if(!$('split').hidden){
    const first=Math.min(...list.map(p=>p.splits[i]??Infinity))
    display($('split'),MARKS[i]+' m   ·   '+seconds(split)+'   ·   '+(first===split?'Bestzeit':'+'+seconds(split-first)))
  }
  const msg=t<0?Math.ceil(-t/HZ):t<36?'LOS!':q.reset?'Zurück zur Plattform':q.finish!=null&&t-q.finish>=DOCK?'Angedockt!':''
  $('banner').hidden=!msg
  if(msg)display($('banner'),String(msg))
  const sig=JSON.stringify(list.map(p=>[p.id,p.rank,p.name,p.finish,p.dnf,p.online,color(p)]))+follow+leader
  if(sig!==lastRank){
    lastRank=sig
    $('ranking').replaceChildren(...list.map(p=>{
      const row=element('div',''),sym=element('em',symbols[p.slot])
      sym.style.color=color(p)
      row.className='rank'+(p.id===q.id?' me':'')
      if(p.id===leader)row.classList.add('leader')
      row.append(element('i',p.rank||'–'),sym,element('b',p.id===id?'Du':p.name),element('small',''))
      if(watching()&&!p.dnf&&p.finish==null){
        row.classList.add('selectable')
        row.onclick=()=>{follow=p.id;board.classList.remove('open');hud()}
      }
      return row
    }))
  }
  list.forEach((p,i)=>display($('ranking').children[i].lastChild,p.dnf?'Aus':!p.online?'Offline':(p.finish!=null?'✓ ':'')+score(p)))
}
function phase(){
  return 'hoehenrausch'+(state?.phase==='lobby'?'Menu':state?.phase==='finished'?'Report':watching()?'Watch':'')
}
function act(key){
  if(!state)return
  if(state.phase==='running'&&!watching()&&(key==='jump'||key==='action'))return move(true,key)
  if(key==='ranks')return $('compact').click()
  if(watching()&&state.phase==='running')return cycle(key==='left'?-1:1)
  if($('statistics').open){
    if(key==='back'||key==='stats')$('statistics').close()
    return
  }
  const id={start:'start',add:'add',next:'nextAward',again:'again',stats:'details',back:'reportBack',skip:'skipReport',end:'finishReport'}[key]
  if(id&&$(id).getClientRects().length)$(id).click()
}
function move(force=false,key){
  if(state?.phase!=='running'||watching()||ws?.readyState!==1)return
  const down=k=>party.keys.codes('hoehenrausch',k).some(code=>keys.has(code))||pad.has(k)
  const n=Number(down('right'))-Number(down('left'))
  if(!force&&dir===n)return
  dir=n
  const msg={type:'move',key,dir,round:state.round,tick:state.tick,seq:++seq}
  send(msg);lastSent=performance.now()
  if(key==='jump')spring.press(msg.seq,lastSent)
  pending.push(msg)
  if(pending.length>32)pending.shift()
}
function clearInput(){
  keys.clear();pad.clear()
  move()
  dir=0
}
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')||$('settings').open||$('guide').open
window.addEventListener('keydown',e=>{
  if(blocked()||e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return
  const key=party.keys.action(phase(),e.code)
  if(!key)return
  e.preventDefault()
  if(!e.repeat){usingPad=false;keys.add(e.code);act(key);move()}
})
window.addEventListener('keyup',e=>{keys.delete(e.code);move()})
window.addEventListener('blur',clearInput)
window.addEventListener('blur',spring.reset)
window.addEventListener('lancade-keys',()=>{clearInput();controlGuide();if(state?.phase==='lobby')menu()})
function gamepad(){
  if(!state||blocked()||!document.hasFocus()){
    if(keys.size||pad.size)clearInput()
    return
  }
  let gp
  try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!gp&&!pad.size)return
  const next=new Set()
  for(const [key,codes] of Object.entries(party.keys.padLayout(phase()))){
    if(gp&&codes.some(code=>code<32?gp.buttons[code]?.pressed:gp.axes[(code-32)>>1]*(code%2?1:-1)>(pad.has(key)?.35:.55))){
      next.add(key)
      if(!pad.has(key)){
        usingPad=true
        if(!phase().endsWith('Menu')||key==='add')act(key)
      }
    }
  }
  pad=next;move()
}
// Replay only unacknowledged steering. Remote machines extrapolate at most
// one snapshot. Shared platform changes and all ranking stay server-side.
function draw(now){
  requestAnimationFrame(draw)
  gamepad()
  if(!state||document.hidden)return
  if(state.phase==='lobby')return demo.sample(now,options.reduced)
  if(state.phase!=='running')return
  if(now-lastSent>200&&(dir||own()?.dir))move(true)
  const steps=Math.min(6,Math.max(0,Math.floor((now-received)*HZ/1000)))
  if(lastFrame===state.tick+steps&&!pending.length)return
  lastFrame=state.tick+steps
  const players=state.players.map(src=>{
    const p={...src,taken:[...src.taken],splits:[...src.splits]}
    if(p.id===id&&pending.length){
      p.dir=dir
      for(const m of pending)if(m.key)command(p,pads,state.tick,state.settings,m.key)
    }
    for(let n=1;n<=steps;n++){
      const t=state.tick+n,hit=fly(p,pads,t,state.settings)
      if(hit)bounce(p,hit.a,t,hit.gap)
    }
    return p
  })
  const q=players.find(p=>p.id===follow)??players[0]
  options.follow=watching()
  const feedback=!options.follow&&q.id===id?spring.sample(now,q,lastFrame):null
  art.draw(state,pads,players,q,lastFrame,options,feedback)
  courseMap($('courseMap'),state.settings,players,q)
  if(state.tick>=0)sound.play(state.end-state.tick<=FINAL,q.flow)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(ws!==socket||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=!!m.watch;notice('');clearInput();pending=[];spring.reset()}
    if(m.type==='jumpResult'&&state?.phase==='running'&&m.round===state.round&&!watching()){
      const input=pending.find(a=>a.seq===m.seq&&a.key==='jump')
      if(!input)return
      spring.answer(m,performance.now())
      // Keep steering while withdrawing only a rejected jump prediction.
      if(m.status!=='double')input.key=undefined
      lastFrame=null
    }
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

parent.PARTY?.tv?.(window,()=>state,p=>{follow=p.id})
