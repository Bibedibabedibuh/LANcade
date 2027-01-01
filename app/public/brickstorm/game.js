import {botLevels as levels} from '../bot-levels.js'
import {registerRoomSettings} from '../room-settings.js'
import {rosterBots} from '../bot-controls.js'
import {chaosOptions,availableEvents} from './chaos-options.js'
import {eventDisplay} from './chaos-vfx.js'
import {logo,piece} from './art.js'
import {powers,selfPowers,enabledPowers,MAX_HANDICAP,COUNTER_MS,FLIGHT_MS,FAST_SPEED,events,FEVER_GOAL,FEVER_MS,OUTRO_MS,CHANCE_MS,RISE_INTERVAL,FINAL_MS,LOSS_MS} from './pieces.js'
import {queue,draw} from './render.js'
import {drawFinish,LAUNCH_MS,overdrive} from './phase-vfx.js'
import {prepareWeather} from './weather.js'
import {watchPad,menuAction} from './gamepad.js'
import {play,tone,intensity,powerSound,coreSound,countdown,fanfare} from './music.js'
import {arenaPicker,showArena} from './arenas.js'
import {ranking} from './rank.js'
import {titles} from './standings.js'
import {$,node,playerName,label} from './ui.js'
import {watch,resetWatch} from './watch.js'
import {report,stopReport} from './report.js'
import {collectLight,clearFlights,prepareDuel,cancelViewChange,fadeIn} from './effects.js'
import {attackSignals,clearAttack,showAttack} from './attacks.js'
import {localDiagnostics} from './latency.js'

const icons={Müll:'▤',Störreihen:'▲',Frost:'❄',Turbo:'»',Tausch:'⇄',Spiegel:'↔',Brocken:'▣',Mutation:'✦',Virus:'✹',Nebel:'≋',Meteoritenschauer:'☄',Stromausfall:'ϟ',
  Bombe:'✸',Schild:'⬡',Reinigung:'⇤',Magnet:'⇣',Schwerkraft:'▼',Zeitlupe:'◷',Lückenbüßer:'▦',Bumerang:'↩',Laser:'╫',Dynamit:'✷',Jackpot:'★',Zeitmaschine:'↶',Rettungsanker:'⚓'}
const effectsShort={
  Bombe:'Radius 3 sprengen',Müll:'Störreihen senden',Tausch:'Stapel tauschen',Schild:'12 s Schutz',
  Turbo:'Ziel schneller',Frost:'Ziel einfrieren',Spiegel:'Links ↔ rechts',Nebel:'Sicht stören',
  Reinigung:'Alles nach links',Brocken:'Großer Stein',Magnet:'Lücken schließen',Schwerkraft:'10 s Nachfall',
  Zeitlupe:'Tempo halbieren',Lückenbüßer:'Löcher füllen',Stromausfall:'Vorschau aus',Bumerang:'Angriff zurück',
  Mutation:'3 Sonderformen',Laser:'Spalte löschen',Dynamit:'3 Reihen weg',Virus:'5 Störblöcke',
  Jackpot:'Plätze füllen',Zeitmaschine:'5 s zurück',Meteoritenschauer:'Alle angreifen',Rettungsanker:'Überlauf retten'}
const party=parent.PARTY
let host=party.host
window.addEventListener('partyreadychange',()=>{
  if(host===party.host)return
  host=party.host
  if(state?.phase==='waiting')menu()
  else if(state?.report&&!$('results').hidden)report(state,you,host,send)
})
const goals={last:'Last Man Standing',team:'Team Battle',score:'Score Attack'}
const rules={classic:'Klassisch',battle:'Battle',storm:'Power-ups'}
const teamName=['Blau','Rot']
const hints={classic:'Alle bauen für sich. Das Tempo steigt mit Zeit und Reihen.',
  battle:'Mehrere Reihen auf einmal schicken Störreihen zum Ziel.',
  storm:'Räume magische Kerne ✦ ab und sammle Extras für Angriff und Abwehr.'}
const objectives={last:'Bleib als Letzter im Spiel. Bei Zeitablauf entscheiden die Punkte.',
  score:'Hol die meisten Punkte. Ein volles Feld beendet deinen Versuch.',
  team:'Das letzte Team gewinnt. Bei Zeitablauf zählen Überlebende, dann Punkte.'}
let padHints=false,padLayout,padMenu,padWatch
const padLabel=a=>(party.keys.padLabel?.('brickstorm',a)||'').replaceAll('Kreuz ','')
const keys=a=>padHints?padLabel(a):party.keys.label('brickstorm',a)
function updateAimHint(){
  const key=a=>keys(a).split(' / ')[0]
  $('aim').textContent='Laser · '+key('left')+' / '+key('right')+' · '+key('drop')+' feuern · '+(padHints?key('ccw'):'Esc')+' zurück'
}
function showHints(gamepad){
  if(padHints===gamepad)return
  padHints=gamepad
  document.body.classList.toggle('pad-mode',gamepad)
  for(const key of document.querySelectorAll('[data-key] kbd'))key.textContent=keys(key.parentElement.dataset.key)
  updateAimHint()
}
let state,you,ws,focusId,main,others=[],outroFrame,inputSeq=0
let watching=false,laser,column=-1,calloutTimer,watchAt,wasSudden=false
const portrait=matchMedia('(max-width:700px) and (orientation:portrait)')
let finale=false,eventKey='',lastCount,hasPowers=false
const diagnostics=localDiagnostics($)
const inputTime=()=>diagnostics.active?performance.now():0
function send(type,data={},start){
  if(ws.readyState!==1)return
  if(type==='input'){
    data={...data,gameNo:state.gameNo,round:state.round,seq:++inputSeq}
    if(diagnostics.active){
      data.d=1
      diagnostics.sent(data.seq,start)
    }
  }
  ws.send(JSON.stringify({type,...data}))
}
function endScreen(){
  $('roundFinish').hidden=true
  $('play').hidden=true
  $('results').hidden=false
  report(state,you,host,send)
}
const scorePrompt=$('scorePrompt')
const english=document.documentElement.lang==='en'
function answerScore(finish){
  if(state?.scoreChoice?.id!==you||!scorePrompt.open)return
  send('scoreChoice',{finish,gameNo:state.gameNo,round:state.round})
}
$('finishScore').onclick=()=>answerScore(true)
$('continueScore').onclick=()=>answerScore(false)
scorePrompt.oncancel=e=>{e.preventDefault();answerScore(false)}
function showScoreChoice(){
  const choice=state.scoreChoice
  if(!choice||choice.id!==you){
    if(scorePrompt.open)scorePrompt.close()
    return
  }
  const left=seconds(choice.ms)
  label($('scoreQuestion'),english
    ?choice.win?'Victory! End the round?':'You lead! End the round?'
    :choice.win?'Sieg! Runde beenden?':'Du führst! Runde beenden?')
  label($('scoreHint'),english
    ?choice.win?'You win this round if you stop now, including award bonuses.':'You lead on points. Award bonuses could still change the result.'
    :choice.win?'Du liegst auch mit allen Boni auf Platz 1.':'Du führst nach Punkten. Die Auszeichnungen können die Platzierung noch ändern.')
  label($('scoreTimeout'),(english?'Play resumes in ':'Automatisch weiterspielen in ')+left+' s')
  if(scorePrompt.open)return
  stop()
  aimLaser(null)
  $('finishScore').textContent=english?'Yes, end the round':'Ja, Runde beenden'
  $('continueScore').textContent=english?'Keep playing for a high score':'Für den Highscore weiterspielen'
  scorePrompt.showModal()
}
function setLoss(p,elapsed){
  if(!p.out)return
  // The outgoing duel board fades out within 420 ms. Keep the survivor's
  // movement and the spectator hand-off independent of the effect.
  p.lossMs=finale&&!watching&&p.id!==focusId?420:LOSS_MS
  p.loss=Math.min(1,Math.max(0,elapsed-p.eliminated)/p.lossMs)
}
function finishAnimation(){
  const overlay=$('roundFinish'),start=performance.now()-OUTRO_MS-state.report.elapsed
  if(overlay.hidden){
    if(!$('play').hidden)settleDuel()
    overlay.hidden=false
    const age=OUTRO_MS+state.report.elapsed
    if(english){
      overlay.querySelector('b').textContent='Round over'
      overlay.querySelector('span').textContent='Standings'
    }
    fanfare(true,age)
  }
  function frame(){
    const elapsed=performance.now()-start
    if(elapsed>=OUTRO_MS){
      state.report.elapsed=elapsed-OUTRO_MS
      return endScreen()
    }
    drawFinish(overlay,elapsed,!globalThis.LANcadeMotion.matches,overdrive())
    if(!$('play').hidden){
      for(const p of state.players)setLoss(p,state.elapsed+elapsed)
      if(watching){
        for(const field of $('pair').querySelectorAll('canvas'))draw(field,player(field.dataset.id))
      }else{
        draw($('field'),player(focusId),true)
        for(const {id,c} of others)draw(c,player(id))
      }
    }
    outroFrame=requestAnimationFrame(frame)
  }
  frame()
}
function connect(){
  if(!parent.PARTY)return location.replace('/?spiel=brickstorm')
  ws=parent.PARTY.gameSocket(window)
  ws.onmessage=e=>{
    const received=inputTime()
    const msg=JSON.parse(e.data)
    $('error').hidden=true
    if(msg.you){you=msg.you;state=null;scorePrompt.close();diagnostics.reset();return}
    if(msg.gameNo!==state?.gameNo||msg.round!==state?.round)diagnostics.reset()
    const changed=msg.phase!==state?.phase||msg.round!==state?.round
    const ending=msg.report?.elapsed<0
    const keepField=ending&&state?.phase==='running'
    cancelAnimationFrame(outroFrame)
    state=msg
    showArena(msg.options.arena)
    if(changed){
      stop()
      stopReport()
      clearFlights()
      clearAttack()
      aimLaser(null)
      $('audio').close()
      $('guide').close();$('cancel').close()
      $('menu').hidden=state.phase!=='waiting'
      $('roundFinish').hidden=true
      $('play').hidden=state.phase!=='running'&&!keepField
      $('results').hidden=true
      clearTimeout(calloutTimer)
      $('callout').hidden=true
      play(state.phase==='running')
      if(state.phase==='running')setup()
    }
    showScoreChoice()
    if(state.phase==='waiting')menu()
    else if(state.phase==='running')update()
    else if(ending)finishAnimation()
    else endScreen()
    if(diagnostics.active)diagnostics.updated(msg.d,received,msg.phase==='running'&&controllable())
  }
  ws.onclose=e=>{
    if([4001,4004].includes(e.code))return
    cancelAnimationFrame(outroFrame)
    stop();stopReport();play(false)
    $('error').hidden=false
    $('error').textContent=e.code===4002?'Dieses Spiel läuft in einem anderen Tab.':'Verbindung wird wiederhergestellt …'
    if(e.code!==4002)setTimeout(connect,900)
  }
}
arenaPicker(value=>send('set',{key:'arena',value}))
for(const c of document.querySelectorAll('.logo'))logo(c)
for(const b of document.querySelectorAll('.help'))b.onclick=()=>{stop();$('guide').showModal();diagnostics.details()}
$('close').onclick=()=>$('guide').close()
for(const [,name,description] of titles){
  const line=node('p')
  line.append(node('b',name+' · '),description)
  $('titleList').append(line)
}
for(const [name,text] of Object.entries(events)){
  const p=node('p')
  p.append(node('b',name+' · '),text);$('eventList').append(p)
}
for(const {name,key,hint,explanation} of chaosOptions){
  const entry=node('label'),input=node('input')
  input.type='checkbox'
  input.id=key
  input.dataset.roomCheckbox=''
  entry.dataset.tip=document.documentElement.lang==='en'?explanation:hint
  entry.append(input,name)
  $('chaosChecks').append(entry)
}
const powerChecks=Object.entries(powers).map(([name,text])=>{
  const entry=node('label'),icon=node('i',icons[name]),info=node('span'),input=node('input')
  icon.setAttribute('aria-hidden','true')
  entry.classList.toggle('attack',!selfPowers.includes(name))
  info.append(node('b',name),node('small',text))
  entry.append(icon,info)
  const copy=entry.cloneNode(true)
  info.querySelector('small').remove()
  entry.dataset.tip=text
  $('items').append(copy)
  input.type='checkbox'
  input.id='power'+name
  input.setAttribute('aria-label',name)
  input.onchange=()=>send('set',{key:'power:'+name,value:input.checked})
  entry.append(input)
  $('powerChoices').append(entry)
  return {input,copy,name}
})
registerRoomSettings('brickstorm',{
  defaults:()=>({arena:0,disabledPowers:[]}),
  read:()=>({arena:state?.options.arena,disabledPowers:state?.options.disabledPowers}),
  apply(values){
    const current=state?.options
    if(!current)return
    if(Number.isInteger(values.arena)&&values.arena!==current.arena)send('set',{key:'arena',value:values.arena})
    if(!Array.isArray(values.disabledPowers))return
    for(const name of Object.keys(powers)){
      const disabled=values.disabledPowers.includes(name)
      if(disabled!==current.disabledPowers.includes(name))send('set',{key:'power:'+name,value:!disabled})
    }
  }
})
function powerSettings(o,editable){
  const pool=enabledPowers(o)
  $('powerRules').hidden=o.rules!=='storm'
  label($('powerCount'),pool.length+' / '+powerChecks.length)
  $('noPowers').hidden=pool.length>0
  for(const {input,copy,name} of powerChecks){
    input.disabled=!editable
    input.checked=pool.includes(name)
    copy.classList.toggle('off',!input.checked)
  }
  return pool.length>0
}
// The same explanations are available by hover and keyboard.
for(const entry of document.querySelectorAll('#setup .choices button, #settings label, #options label[data-tip]')){
  const control=entry.control||entry
  control.dataset.tip=entry.dataset.tip
  control.setAttribute('aria-description',entry.dataset.tip)
}
$('difficulty').replaceChildren(...levels.map((text,i)=>new Option(text,i)))
$('difficulty').value=1
$('add').onclick=()=>send('bot',{level:+$('difficulty').value})
$('fill').onclick=()=>send('bot',{fill:true,level:+$('difficulty').value})
$('invite').onclick=()=>party.invite()
$('start').onclick=()=>send('start')
$('stop').onclick=()=>send('reset')
$('abort').onclick=()=>{stop();$('cancel').showModal()}
$('resume').onclick=()=>$('cancel').close()
$('fast').onclick=()=>send('fast')
for(const key of ['rules','goal'])for(const b of $(key).children){
  b.disabled=!host
  b.onclick=()=>send('set',{key,value:b.value})
}
const selectors={speed:[1,2,3,4,5,6,7,8,9,10],minutes:[1,2,3,5,10,15],strength:[1,2,3],wins:[1,2,3,4,5]}
for(const [key,values] of Object.entries(selectors)){
  for(const n of values)$(key).add(new Option(n+(key==='minutes'?' min':key==='strength'?' ×':''),n))
  $(key).disabled=!host
  $(key).onchange=()=>send('set',{key,value:+$(key).value})
}
const checks=Array.from(document.querySelectorAll('#options > label input,#chaosChecks input'),input=>[input.name||input.id,input])
for(const [key,input] of checks){
  input.disabled=!host
  input.onchange=()=>send('set',{key,value:input.checked})
}
function menu(){
  const {options:o,players,session}=state
  for(const card of $('scenes').children)card.disabled=!host
  for(const key of ['rules','goal'])for(const b of $(key).children){
    b.disabled=!host
    b.setAttribute('aria-pressed',b.value===o[key])
  }
  $('description').textContent=hints[o.rules]
  for(const key of Object.keys(selectors)){
    $(key).disabled=!host
    $(key).value=o[key]
  }
  $('strength').disabled=!host||o.rules==='classic'
  $('chaosSettings').hidden=!o.chaos
  const available=availableEvents(powerSettings(o,host)?o.rules:'battle')
  for(const [key,input] of checks){
    const allowed=!input.closest('#chaosChecks')||available.some(event=>event.key===key)
    input.disabled=!host||!allowed
    input.checked=allowed&&o[key]
  }
  const selected=available.filter(({key})=>o[key]).length
  label($('chaosCount'),selected+' / '+available.length)
  $('chaosEmpty').hidden=selected>0
  $('sudden').disabled=!host||o.goal==='score'
  $('sudden').checked=o.sudden&&o.goal!=='score'
  $('objective').textContent=o.sudden&&o.goal!=='score'?'Nach Zeitablauf steigt der Boden, bis nur '+(o.goal==='team'?'ein Team':'eine Person')+' übrig ist.':objectives[o.goal]
  $('count').textContent=players.length+' / 12'
  $('bots').hidden=!host
  $('join').hidden=!host||session
  rosterBots($('add'),{host,players,isBot:p=>p.cpu!==undefined,
    clear:()=>send('clearBots'),remove:id=>send('remove',{id}),fill:$('fill')})
  const list=$('roster')
  const focused=padHints&&list.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null
  list.replaceChildren(...players.map((p,i)=>{
    const row=node('div'),icon=node('canvas')
    row.className='player'
    icon.width=72;icon.height=56
    piece(icon.getContext('2d'),[3,2,5,6,4,7,1][i%7],36,28,17)
    const name=node('span',p.name+(you===p.id?' · du':''))
    if(you===p.id)name.className='mine'
    party.portrait(name,p.id)
    row.append(icon,name)
    if(o.goal==='team'){
      const team=node('select')
      team.append(...teamName.map((t,i)=>new Option(t,i)))
      team.setAttribute('aria-label','Team von '+p.name)
      team.dataset.tip='Blau spielt gegen Rot. Jedes Team braucht mindestens einen Spieler oder Bot.'
      team.value=team.dataset.team=p.team
      team.disabled=!host
      team.onchange=()=>send('team',{id:p.id,team:+team.value})
      row.append(team)
    }
    if(p.cpu!==undefined){
      // Handheld WebViews must not depend on the expandable seat controls.
      if(navigator.userAgent.includes('LANcadeHandheld/1'))row.dataset.roomInline=''
      const select=$('difficulty').cloneNode(true)
      select.removeAttribute('id');select.value=p.cpu
      select.dataset.tip='Ändert die Stärke dieses Bots. Höhere Stufen reagieren schneller und machen weniger Fehler.'
      select.setAttribute('aria-label','Stufe '+p.name)
      select.disabled=!host
      select.onchange=()=>send('bot',{id:p.id,level:+select.value})
      row.append(select)
      if(host){
        const remove=node('button','×')
        remove.setAttribute('aria-label',p.name+' entfernen')
        remove.onclick=()=>send('remove',{id:p.id})
        row.append(remove)
      }
    }
    const handicap=node('select')
    handicap.className='handicap'
    handicap.setAttribute('aria-label','Handicap von '+p.name)
    handicap.setAttribute('aria-describedby','handicapInfo')
    for(let n=0;n<=MAX_HANDICAP;n++)handicap.add(new Option(String(n),n))
    handicap.value=p.handicap
    handicap.disabled=!host
    handicap.dataset.tip='Bei 0 startet '+p.name+' mit leerem Feld. Jede Stufe fügt unten eine Reihe mit einer Lücke hinzu.'
    handicap.onchange=()=>send('handicap',{id:p.id,value:+handicap.value})
    row.append(handicap)
    return row
  }))
  if(focused)list.querySelector('[aria-label="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true})
  const short=players.length<2,missing=o.goal==='team'&&new Set(players.map(p=>p.team)).size<2
  $('start').hidden=!host
  $('start').disabled=short||missing
  $('waiting').textContent=!players.some(p=>p.id===you)?'Du schaust zu.':!host?'Warte auf den Host':
    short?'Lade jemanden ein oder füge einen Bot hinzu.':missing?'Beide Teams brauchen Mitspieler.':''
}
const player=id=>state.players.find(p=>p.id===id)
const controllable=()=>main?.id===you&&!main.out
function setup(){
  lastCount=undefined
  hasPowers=powerSettings(state.options,false)&&state.options.rules==='storm'
  if(hasPowers)prepareWeather()
  $('fever').hidden=!state.options.fever
  eventKey=''
  main=player(you)||state.players[0]
  watching=!player(you)||!!main.out
  wasSudden=false;watchAt=null;resetWatch()
  $('callout').hidden=true
  focusId=main.id
  document.activeElement?.blur()
  $('mode').textContent=rules[state.options.rules]+' · '+goals[state.options.goal]
  $('round').textContent='Runde '+state.round
  $('abort').hidden=!host||state.session
  layout()
}
function isFinal(){
  return !!state.finalists?.includes(focusId)
}
function settleDuel(){
  // Keep the same canvases for both a continuing Score Attack and an
  // immediate round outro. The opponent's grid can finish its loss effect.
  const solo=finale&&!watching&&!player(focusId).out&&player(others[0].id).out
  $('arena').classList.toggle('solo',solo)
  $('east').inert=solo
  return solo
}
function layout(){
  cancelViewChange()
  finale=isFinal()
  $('arena').classList.toggle('finale',finale)
  const list=state.players.filter(p=>p.id!==focusId&&(!finale||state.finalists.includes(p.id)))
  $('target').querySelector('b').replaceChildren()
  $('target').querySelector('b').removeAttribute('title')
  others=list.map(p=>{
    const b=node('button'),c=node('canvas'),name=node('span'),score=node('span')
    c.width=finale?360:120;c.height=2*c.width
    c.dataset.id=p.id
    b.className='rival'
    name.className='player-name'
    b.append(name,c,score)
    b.onclick=e=>{
      if(controllable())input('target',p.id,e.timeStamp)
      else{focusId=p.id;main=player(p.id);layout();update()}
    }
    return {id:p.id,b,c,name,score}
  })
  for(const [i,key] of ['east','west'].entries()){
    const side=others.filter((_,k)=>k%2===i),el=$(key)
    const cols=side.length<3?1:2
    el.style.setProperty('--cols',cols)
    el.style.setProperty('--rows',Math.max(1,Math.ceil(side.length/cols)))
    el.style.setProperty('--n',Math.max(1,side.length))
    el.replaceChildren(...side.map(o=>o.b))
  }
}

const seconds=ms=>Math.ceil(ms/1000)
function remaining(ms){
  const tenths=Math.ceil(ms/100)
  return Math.floor(tenths/10)+(document.documentElement.lang==='en'?'.':',')+tenths%10+' s'
}
function showEvents(){
  const e=state.chaos
  $('eventBar').hidden=state.nextEvent==null
  if(state.nextEvent==null)return
  const key=e?e.name+(e.warning?'soon':e.result?'done':'active'):''
  if(key&&key!==eventKey){
    tone(e.warning?69:81)
    tone(e.warning?76:88,.1,.25)
  }
  eventKey=key
  eventDisplay($('eventBar'),$('eventIcon'),e)
  $('eventBar').classList.toggle('warning',!!e?.warning)
  $('eventBar').classList.toggle('active',!!e&&!e.warning)
  label($('eventName'),e?.name||'Chaosmodus')
  const progress=e?.name==='Blitzduell'&&!e.warning&&!watching?' · '+Math.min(4,main.duelLines||0)+'/4':''
  label($('eventInfo'),!e?'Nächstes Ereignis':e.result?e.result+' +1.000':events[e.name]+progress)
  label($('eventTime'),e?.result?'':(!e||e.warning?'in ':'')+seconds(e?.ms??state.nextEvent)+' s')
}
function update(){
  const {options:o,elapsed,players}=state,prior=main
  attackSignals(state)
  main=player(focusId)
  const target=player(main.target),team=o.goal==='team',me=controllable()
  const active=players.filter(p=>!p.out)
  const duel=active.length===2&&!!state.finalists
  for(const p of players){
    setLoss(p,elapsed)
    p.chaos=state.chaos
    p.opening=elapsed<LAUNCH_MS?elapsed:null
    p.showCount=watching||p.id===focusId
    p.finalTime=duel&&state.finalists.includes(p.id)?elapsed:null
    p.riseIn=state.sudden?state.riseIn:null
  }
  if(prior.id===you&&!prior.out&&main.out){stop();aimLaser(null);watchAt=performance.now()+1050}
  const enterWatch=watchAt&&performance.now()>=watchAt
  if(enterWatch){watching=true;watchAt=null}
  if(state.sudden&&!wasSudden){announce('SUDDEN DEATH');wasSudden=true;tone(43,0,.7,.06,'square')}
  const t=seconds(o.minutes*60000-Math.max(0,elapsed)),count=Math.max(0,seconds(-elapsed))
  if(lastCount!==count&&(count||lastCount>0))countdown(count)
  if(lastCount>0&&!count&&!watching&&elapsed<LAUNCH_MS)announce(english?'GO!':'LOS!','launch')
  lastCount=count
  label($('timer'),state.sudden?'▲ '+seconds(state.riseIn)+' s':Math.floor(t/60)+':'+String(t%60).padStart(2,'0'))
  $('timer').classList.toggle('sudden',state.sudden)
  if(state.sudden)$('timer').style.setProperty('--until-rise',state.riseIn/RISE_INTERVAL)
  label($('round'),watching?'Live':(main.id!==you?'Zuschauen':'Runde '+state.round)+(team?' · '+teamName[main.team]:''))
  const enterDuel=!finale&&isFinal()&&!watching&&active.length===2
    ?prepareDuel(portrait.matches,player):null
  if(isFinal()!==finale)layout()
  const solo=settleDuel()
  $('round').classList.toggle('crowned',duel)
  if(duel){
    const remaining=state.finalIn
    const timed=remaining!=null&&remaining<=o.minutes*60000-elapsed
    $('round').style.setProperty('--until-final',timed?remaining/FINAL_MS:1)
    label($('round'),'Finale'+(timed?' · '+seconds(remaining)+' s':''))
  }
  if(state.scoreChoice)label($('round'),(english?'Decision · ':'Entscheidung · ')+seconds(state.scoreChoice.ms)+' s')
  showEvents()
  const height=p=>{
    const i=atob(p.grid).search(/[^\x00]/)
    return i<0?0:20-Math.floor(i/10)
  }
  const decisive=duel&&active.some(p=>{
    const threat=p.warning||p.incoming
    return threat&&threat.ms<=460&&(p.critical||height(p)+(threat.rows||0)>=19||threat.item==='Tausch')
  })
  intensity(watching?Math.max(0,...active.map(height)):height(main),
    watching?Math.max(0,...active.map(p=>p.combo)):main.combo,decisive,!watching&&!!main.fever)
  ranking(state,focusId,watching)
  // Use the rank button's slot for Live until the spectator view takes
  // over. A new navigation row would move the well during the fracture.
  if(watchAt)$('showRanks').hidden=true
  $('watch').hidden=me
  $('watch').classList.toggle('handoff',!!watchAt)
  label($('watch'),watching?'Einzelansicht':'Live')
  $('arena').hidden=watching
  $('spectator').hidden=!watching
  $('feedback').hidden=watching
  $('belt').hidden=watching||!hasPowers
  playerName($('focusName'),main)
  $('focusName').hidden=finale||main.id===you&&!main.handicap
  if(finale)playerName($('finalName'),main)
  $('fast').hidden=!!watchAt||!host||players.some(p=>!p.out&&p.cpu===undefined)
  label($('fast'),state.fast?'Normaltempo':'Bots vorspulen · '+FAST_SPEED+'×')
  $('fast').setAttribute('aria-pressed',state.fast)
  $('timer').dataset.speed=state.fast?' · '+FAST_SPEED+'×':''
  const incoming=main.warning||main.incoming
  if(watching){
    clearAttack()
    watch(state,focus)
    if(enterWatch)fadeIn($('spectator'))
    return
  }
  $('counter').hidden=!incoming||main.out
  const sentResult=showAttack(state,main,prior,me)
  if(laser&&(main.inventory[+laser.at(-1)-1]!=='Laser'||main.effects.Frost))aimLaser(null)
  if(incoming){
    const {item,ms,rows,from}=incoming
    const name=player(from)?.name||'–'
    const text=icons[item]+' '+item+(rows?' ×'+rows:'')+' · '+remaining(ms)+' · '+name
    $('counter').classList.toggle('extra',!!main.warning)
    label($('counter').firstElementChild,(rows?'Konter · ':'')+text)
    $('counter').lastElementChild.style.width=(100*ms/(rows?COUNTER_MS:FLIGHT_MS))+'%'
  }
  if(main.activation&&main.activation.n!==prior.activation?.n){
    const count=main.activation.n-(prior.activation?.n||0)
    const played=main.activation.recent||[main.activation.item]
    played.slice(-count).forEach((item,i)=>powerSound(item,i*.1))
  }
  $('center').classList.toggle('hot',!!main.fever)
  $('fever').classList.toggle('hot',!!main.fever)
  label($('fever').firstElementChild,main.fever?'2× · '+seconds(main.fever)+' s':'Fever '+main.heat+'/'+FEVER_GOAL)
  $('fever').lastElementChild.style.width=100*(main.fever?main.fever/FEVER_MS:main.heat/FEVER_GOAL)+'%'
  if(main.fever&&!prior.fever){
    for(const [i,n] of [64,71,76,83].entries())tone(n,.08*i,.32,.065,'square')
  }
  $('chance').hidden=!main.chance
  if(main.chance){
    if(!prior.chance){tone(60);tone(60,.18)}
    const {rows,ms}=main.chance
    $('chance').style.setProperty('--chance-left',ms/CHANCE_MS)
    label($('chance').lastElementChild,rows+(rows===1?' Reihe':' Reihen')+' · '+remaining(ms))
  }
  $('banner').hidden=!count&&!main.out
  $('banner').classList.toggle('counting',!!count)
  $('banner').classList.toggle('eliminated',!!main.out)
  label($('banner'),count||(main.out?'Ausgeschieden':''))
  const found=main.pickup?.items
  const released=main.pickup&&main.pickup.n!==prior.pickup?.n
  const notice=found?(!found.length?'Inventar voll':'✦ + '+(found.length===1?found[0]:found.length+' Extras')):
    sentResult||main.message||(main.flash?'+'+main.flash.total+(main.flash.total===1?' Reihe':' Reihen'):'')
  $('notice').hidden=!notice
  $('notice').classList.toggle('pickup',!!found)
  label($('notice'),notice)
  $('coreHint').hidden=!hasPowers||main.blackout
  if(hasPowers)label($('coreHint'),main.core>=0?'Magischer Kern · Reihe abräumen':
    main.untilCore===1?'Kern im nächsten Stein':'Kern in '+main.untilCore+' Steinen')
  for(const k of ['score','lines','level','combo'])label($(k),main[k].toLocaleString('de-DE'))
  $('combo').classList.toggle('linked',main.combo>1)
  $('combo').classList.toggle('surge',main.combo>=4)
  $('counter').classList.toggle('partial',!!(main.anim.counter&&main.partialCounter&&incoming?.rows))
  $('hold').disabled=!me||main.held
  if(!solo)$('target').hidden=!target
  if(target){
    const cooldown=seconds(target.effects.Schutz||0)
    label($('target').firstElementChild,main.manual?'Fixiert':'Auto-Ziel')
    playerName($('target').querySelector('b'),target)
    label($('cooldown'),cooldown?cooldown+' s':'')
  }
  const effects=Object.entries(main.effects).filter(([k])=>!incoming||k!=='Schutz').map(([k,ms])=>k+' '+seconds(ms)+'s')
  if(main.reflect)effects.push('Bumerang')
  if(main.anchor)effects.push('Rettungsanker')
  if($('effects').dataset.key!==effects.join()){
    $('effects').dataset.key=effects.join()
    $('effects').replaceChildren(...effects.map(s=>node('span',s)))
  }
  $('slots').classList.toggle('jackpot',!!main.anim.jackpot)
  if(o.rules==='storm')main.inventory.forEach((v,i)=>{
    const b=$('slots').children[i]
    b.disabled=!me||!v
    const buff=!!v&&selfPowers.includes(v)
    b.classList.toggle('attack',!!v&&!buff)
    b.classList.toggle('buff',buff)
    const earned=main.pickup?.slots.indexOf(i)
    b.classList.toggle('charged',earned>=0&&found[earned]===v)
    b.title=powers[v]||'Platz frei'
    const key=keys(b.dataset.key).split(' / ')[0]
    if(b.dataset.content!==key+':'+v){
      b.dataset.content=key+':'+v
      b.replaceChildren(node('kbd',key),node('b',v||'—'),node('small',v?effectsShort[v]:'Platz frei'))
    }
  })
  if(released){
    coreSound(found.length>0)
    collectLight(main.pickup,$('field'),$('slots'))
  }
  if(main.lines>prior.lines){
    if(!released){tone(76);tone(83,.06);tone(88,.12,.25)}
    if(main.flash?.perfect)announce('PERFECT CLEAR! +'+main.flash.bonus,'perfect')
    else if(main.combo>1)announce('COMBO ×'+main.combo,main.combo>=4?'surge':'linked')
    else if(main.flash?.total>=4)announce('STORM ×'+main.flash.total)
    else if(main.flash?.waves>1)announce('KETTE ×'+main.flash.waves)
  }
  else if(!released&&main.score>prior.score+1)tone(47)
  if(main.anim.rewind&&!prior.anim.rewind)announce('ZEITSPRUNG!')
  if(main.anim.rescue&&!prior.anim.rescue)announce('GERETTET!')
  if(main.countered>prior.countered&&!main.flash?.perfect){
    announce('KONTER −'+(main.countered-prior.countered),main.partialCounter?'partial':'counter')
  }
  if(main.fever&&!prior.fever&&!main.flash?.perfect)announce('FEVER ×2')
  if(main.anim.comeback&&!prior.anim.comeback){
    announce('COMEBACK · −2 REIHEN','recovered')
    tone(76);tone(81,.1);tone(88,.2,.4)
  }
  draw($('field'),main,true,column)
  label($('previewLabel'),main.blackout?'Stromausfall':'Vorschau')
  $('preview').classList.toggle('blackout',main.blackout)
  queue($('next'),main.next,main.untilCore,main.nextCore,finale&&portrait.matches,main)
  queue($('hold').querySelector('canvas'),[main.hold],1,main.holdCore)
  for(const {id,b,c,name,score} of others){
    const p=player(id),enemy=!team||p.team!==main.team,chosen=id===main.target
    if(solo&&p.loss===1)continue
    const usable=!me||enemy&&!p.out&&o.rules!=='classic'
    b.classList.toggle('target',chosen)
    b.classList.toggle('enemy',usable)
    b.classList.toggle('out',!!p.out)
    b.disabled=!usable
    playerName(name,p,chosen?'▶ ':p.target===you?'! ':'')
    b.title=name.title+(chosen&&main.manual?' · Automatik aktivieren':usable&&me?' · Ziel wählen':'')
    if(team)name.dataset.team=p.team
    label(score,p.out?'Aus':finale?p.score.toLocaleString('de-DE')+(p.fever?' · 2×':''):p.effects.Schutz?'◷ '+seconds(p.effects.Schutz)+'s':p.score)
    draw(c,p)
  }
  enterDuel?.()
}
function focus(id){
  watchAt=null;focusId=id;main=player(id)
  watching=false
  layout()
  update()
}
function cycleField(step){
  const live=state.players.filter(p=>!p.out)
  if(!live.length)return
  const at=live.findIndex(p=>p.id===focusId)
  const index=at<0?(step>0?0:live.length-1):(at+step+live.length)%live.length
  focus(live[index].id)
}
$('watch').onclick=()=>{
  watchAt=null
  if(watching)focus(state.finalists&&player(focusId)?.out?state.finalists.find(id=>!player(id).out)||focusId:focusId)
  else{watching=true;resetWatch();update()}
}
function aimLaser(action){
  stop()
  laser=action
  column=action?4:-1
  $('aim').hidden=!action
  $('field').classList.toggle('aiming',!!action)
  if(state?.phase==='running'&&main&&!watching)draw($('field'),main,true,column)
}
function shoot(x,start){
  if(laser&&x>=0&&x<10)send('input',{action:laser,column:x},start)
  aimLaser(null)
}
$('field').onpointerdown=e=>{
  if(!laser||!controllable())return
  const rect=$('field').getBoundingClientRect()
  shoot(Math.floor((e.clientX-rect.left)*10/rect.width),e.timeStamp)
}
function announce(text,kind=''){
  clearTimeout(calloutTimer)
  $('callout').dataset.kind=kind
  label($('callout'),text)
  $('callout').hidden=false
  if(overdrive()&&!globalThis.LANcadeMotion?.matches)animateCallout()
  calloutTimer=setTimeout(()=>$('callout').hidden=true,1050)
}
function animateCallout(){
  $('callout').getAnimations().forEach(a=>a.cancel())
  $('callout').animate([{transform:'scale(.85)',filter:'brightness(1.7)'},{transform:'scale(1)',filter:'brightness(1)'}],{duration:240})
}
function input(action,id,start=inputTime()){
  if(state?.phase!=='running'||!controllable()||state.elapsed<0||document.querySelector('dialog[open]'))return
  if(laser){
    if(action==='drop'||action===laser)return shoot(column,start)
    if(action==='ccw')return aimLaser(null)
    if(action==='left'||action==='right'){
      column=(column+(action==='left'?9:1))%10
      draw($('field'),main,true,column)
      tone(65+column,0,.06,.035)
    }
    return
  }
  if(action.startsWith('slot')&&main.inventory[+action.at(-1)-1]==='Laser'){
    if(!main.effects.Frost)aimLaser(action)
    return
  }
  send('input',{action,id},start)
}
const held=new Map()
function stop(code){
  if(code===undefined){for(const k of held.keys())stop(k);return}
  clearTimeout(held.get(code));held.delete(code)
}
function press(action,code,start=inputTime()){
  stop(code);input(action,undefined,start)
  if(!['left','right','down'].includes(action))return
  function move(){input(action);held.set(code,setTimeout(move,action==='down'?38:58))}
  held.set(code,setTimeout(move,action==='down'?60:165))
}
window.addEventListener('keydown',e=>{
  if(state?.phase!=='running'||e.metaKey||(e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||document.querySelector('dialog[open]'))return
  const action=party.keys.action('brickstorm',e.code)
  if(laser&&e.code==='Escape'){e.preventDefault();return aimLaser(null)}
  if(laser&&!action&&['Enter','NumpadEnter'].includes(e.code)){
    e.preventDefault()
    if(!e.repeat)shoot(column,e.timeStamp)
    return
  }
  if(!action)return
  e.preventDefault()
  if(!e.repeat)press(action,e.code,e.timeStamp)
})
window.addEventListener('keyup',e=>stop(e.code))
window.addEventListener('blur',()=>stop())
function bindings(){
  stop()
  padLayout=party.keys.padLayout?.('brickstorm')
  padMenu=party.keys.padLayout?.('brickstormMenu')
  padWatch=party.keys.padLayout?.('brickstormWatch')
  if(padMenu&&padWatch){
    const menu=id=>party.keys.padLabel('brickstormMenu',id)
    const watch=id=>party.keys.padLabel('brickstormWatch',id)
    $('padNavigation').textContent=document.documentElement.lang==='en'?
      'Move between fields with '+[menu('previous'),menu('down'),menu('slot1'),menu('slot2')].join(', ')+'. Change values with '+menu('left')+' or '+menu('right')+'. Confirm with '+menu('up')+', close with '+menu('ccw')+', start with '+menu('start')+'.':
      'Feld wechseln mit '+[menu('previous'),menu('down'),menu('slot1'),menu('slot2')].join(', ')+
      '. Wert ändern mit '+menu('left')+' oder '+menu('right')+'. Bestätigen mit '+menu('up')+', schließen mit '+menu('ccw')+
      ', starten mit '+menu('start')+'.'
    $('padSpectator').textContent='Mit '+watch('left')+' und '+watch('right')+' wechselst du zwischen aktiven Spielfeldern. '+
      watch('up')+' wechselt zwischen Einzelansicht und Live-Rangliste. '+watch('start')+' öffnet die Regeln. '+
      'Spielen nur noch Bots, schaltet der Host mit '+watch('hold')+' den Bot-Vorlauf um.'
  }
  updateAimHint()
  if(padLayout){
    const labels={left:'Links',right:'Rechts',down:'Schneller fallen',up:'Rechts drehen',ccw:'Links drehen',
      drop:'Drop',hold:'Hold',target:'Ziel wechseln',slot1:'Extra 1',slot2:'Extra 2',slot3:'Extra 3',ranks:'Rangliste',start:'Regeln'}
    const guide=$('padGuide')
    guide.replaceChildren()
    for(const [id,title] of Object.entries(labels)){
      guide.append(node('dt',title),node('dd',padLabel(id)))
    }
  }
  const binding=id=>party.keys.label('brickstorm',id)
  $('keyGuide').textContent='Extras · '+['slot1','slot2','slot3'].map(binding).join(' · ')+
    ' · Ziel wechseln · '+binding('target')+' · Laser · '+binding('left')+' / '+binding('right')+' · '+binding('drop')+' feuern · Esc zurück'
  for(const b of document.querySelectorAll('[data-key]')){
    const action=b.dataset.key,key=b.querySelector('kbd')
    if(key&&!action.startsWith('slot'))key.textContent=keys(action)
    b.onpointerdown=e=>{
      if(e.button)return
      b.setPointerCapture(e.pointerId)
      press(action,e.pointerId,e.timeStamp)
    }
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>stop(e.pointerId)
    b.onclick=e=>{if(!e.detail)input(action,undefined,e.timeStamp)}
  }
}
function padSurface(){
  if(!state||ws.readyState!==1||parent.document.getElementById('keySettings')?.open)return null
  const dialog=document.querySelector('dialog[open]')
  if(dialog)return dialog
  if(!$('menu').hidden)return $('menu')
  if(!$('results').hidden)return $('results')
  return state.phase==='running'&&state.elapsed>=0?$('play'):null
}
watchPad(
  padSurface,
  (action,panel)=>{
    const start=inputTime()
    showHints(true)
    if(panel===scorePrompt&&action==='ccw')return answerScore(false)
    if(panel.id!=='play')return menuAction(panel,action)
    if(action==='start')return document.querySelector('nav .help').click()
    if(!controllable()){
      if(action==='left'||action==='right')return cycleField(action==='left'?-1:1)
      if(action==='up'&&!$('watch').hidden)$('watch').click()
      if(action==='hold'&&!$('fast').hidden)$('fast').click()
      return
    }
    if(action==='ranks')return $('showRanks').click()
    if(laser&&action==='ccw')return aimLaser(null)
    press(action,'pad:'+action,start)
  },
  action=>stop('pad:'+action),
  ()=>showHints(false),
  panel=>panel.id!=='play'?padMenu:controllable()?padLayout:padWatch
)
window.addEventListener('pointerdown',()=>showHints(false))
window.addEventListener('keydown',()=>showHints(false))
window.addEventListener('lancade-keys',bindings)
bindings()
connect()

parent.PARTY?.tv?.(window,()=>({...state,detail:(p,rival)=>{
  const other=rival&&others.find(q=>q.id===rival.id)
  if(other)return {canvas:other.c,title:rival.name}
}}),p=>{if(state.phase==='running'&&(watching||focusId!==p.id))focus(p.id)})
