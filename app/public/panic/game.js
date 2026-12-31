import {rosterBots,botLevelValue} from '../bot-controls.js'
import {draw,levels,LOSS_MS} from './render.js'
import {scenery} from './sky.js'
import {createReport} from './report.js'
import {sprites} from './art.js'
import {createMusic} from './music.js'
import {createGamepad} from './gamepad.js'
import {Practice,canPractice} from './practice.js'
import {SwapFeedback,rescueAtClock,popSounds} from './feedback.js'
import {drawFlights,rivalryNews} from './rivalry.js'
import {MAX_START,riseMs,difficulties,cursorStep,CURSOR_DELAY,CURSOR_REPEAT,FAST_FORWARD,STEP,FINAL_RAMP_MS,handicaps,GRACE} from './rules.js'

const $=id=>document.getElementById(id)
const party=parent.PARTY
let host=party.host
const modes=[...$('modes').children]
const titles=Object.fromEntries(modes.map(b=>[b.dataset.mode,b.textContent]))
const matchRule='Tausche zwei Steine nebeneinander, um mindestens drei gleiche Symbole waagerecht oder senkrecht abzuräumen.'
const modeGuides={
  endless:`Halte den oberen Rand frei, während der Stapel immer schneller steigt. ${matchRule} Mit einer Kette oder mindestens vier Steinen auf einmal stoppst du den Anstieg kurz.`,
  time:`Sammle in zwei Minuten möglichst viele Punkte. ${matchRule} Bilden nachrutschende Steine eine neue Reihe, startet eine Kette und du erhältst mehr Punkte.`,
  royale:`Überlebe länger als deine Gegner. ${matchRule} Vierer und Ketten schicken Störblöcke, drei Blitze schicken Metall. Die Pfeile zeigen, wer dich angreift und wen du angreifst. Scheidet dein Ziel aus, übernimmst du dessen Ziel.`,
  training:`Übe ohne Zeitdruck. ${matchRule} Plane den Tausch so, dass beim Nachrutschen eine weitere Reihe entsteht. So löst du eine Kette aus. Der Stapel steigt nur, wenn du ihn anhebst.`
}
let state,you,ws,received=0,main,others=[],drag,noticeTimer
let sound=true,audio,music,lastScore=0,lastCount=0
const losses=new Map(),reducedMotion=globalThis.LANcadeMotion
let showResultsAt=0
let rivalTimer,practice,practiceAt=0
const departing=new Map()
const boards=new Map()
const swaps=new SwapFeedback()
function unlock(){
  if(!sound||!window.AudioContext)return
  audio??=new AudioContext()
  music??=createMusic(audio)
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function note(freq,delay=0,duration=.11,volume=.14,end){
  if(!sound||audio?.state!=='running')return
  const t=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain()
  osc.type='triangle';osc.frequency.value=freq
  if(end){
    osc.frequency.setValueAtTime(freq,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration*.65)
  }
  gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
  osc.connect(gain);if(globalThis.LANcadeAudio?.effects!==false)gain.connect(audio.destination);osc.start(t);osc.stop(t+duration)
}
// Schedule only the next beat, so a pause or a new round cannot leave a
// long sequence playing. Concurrent groups each have their own note index.
const played=new Map()
window.addEventListener('pointerdown',unlock)
window.addEventListener('keydown',unlock)
for(const b of document.querySelectorAll('.sound'))b.onclick=()=>{
  sound=!sound;unlock()
  if(!sound)music?.(null)
  for(const button of document.querySelectorAll('.sound'))button.textContent=sound?'Ton an':'Ton aus'
  note(660)
}
function notice(text){
  clearTimeout(noticeTimer)
  $('notice').textContent=text;$('notice').hidden=false
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2400)
}
function send(type,data={}){
  if(ws.readyState===1)ws.send(JSON.stringify({type,...data}))
}
function trackLosses(msg,now){
  const live=state?.phase==='running'&&msg.round===state.round
  if(msg.round!==state?.round||msg.phase==='waiting')losses.clear()
  // A player behind at the buzzer can still win on awards.
  const high=msg.phase==='finished'&&msg.mode==='time'&&!msg.awards.length?
    Math.max(...msg.players.filter(p=>!p.quit).map(p=>p.score)):null
  for(const p of msg.players){
    const beaten=high!==null&&p.score<high
    if(p.quit||(!p.out&&!beaten)||losses.has(p.id))continue
    // Joining a running game should show previously eliminated boards empty.
    losses.set(p.id,live&&!reducedMotion.matches?now:-Infinity)
    if(live&&p.id===you)[330,220,110].forEach((f,i)=>note(f,i*.105,.25))
  }
}
function showResults(){
  showResultsAt=0
  $('preview').close()
  $('play').hidden=true
  $('results').hidden=false
  report.update(state,you,received)
}
function connect(){
  if(!parent.PARTY)return location.replace('/?spiel=panic')
  let first=true
  ws=parent.PARTY.gameSocket(window)
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data)
    if(msg.you){you=msg.you;return}
    if(msg.type==='swapResult'){
      if(msg.round===state?.round&&!practice&&swaps.result(msg,performance.now()))note(286,0,.08,.07)
      return
    }
    if(msg.hint!==undefined)return notice(msg.hint<0?'Kein direkter Treffer. Hebe eine Reihe an.':'Tausche das markierte Paar!')
    const changed=msg.phase!==state?.phase||msg.round!==state?.round
    received=performance.now()
    const live=!changed&&!first&&msg.phase==='running'
    const news=first?[]:rivalryNews(state,msg,you)
    first=false
    if(changed&&msg.phase!=='finished'){
      $('rivalNotice').hidden=true
      $('flights').replaceChildren()
      for(const canvas of departing.values())canvas.remove()
      departing.clear()
    }
    if(news.length){
      clearTimeout(rivalTimer)
      $('rivalNotice').textContent=news.join('\n')
      $('rivalNotice').hidden=false
      rivalTimer=setTimeout(()=>$('rivalNotice').hidden=true,2400)
    }
    trackLosses(msg,received)
    const wasPracticing=!!practice
    state=msg
    if(practice&&(changed||!canPractice(state,you)))setPractice(null)
    if(changed||state.paused){
      pendingMoves=[]
      swaps.reset()
    }
    if(changed)$('rescue').hidden=true
    if(changed){
      report.stop()
      showResultsAt=0
      $('preview').close()
      $('menu').hidden=state.phase!=='waiting'
      $('play').hidden=state.phase!=='running'
      $('results').hidden=state.phase!=='finished'
      $('cancel').close()
      $('notice').hidden=true
      drag=null;releaseControls()
      if(state.phase==='running')setup()
      if(state.phase==='finished'){
        // The server has already settled the round. Only defer its presentation.
        const end=Math.max(...losses.values())+LOSS_MS
        if(end>received&&!wasPracticing){
          showResultsAt=end
          main=state.players.find(p=>p.id===main.id)
          $('play').hidden=false
          $('results').hidden=true
          $('play').querySelector('.controls').hidden=true
          $('pause').hidden=$('reset').hidden=$('fast').hidden=true
          $('practice').hidden=true
          $('banner').hidden=true
          $('score').textContent=main.score.toLocaleString('de-DE')
          if(state.mode==='time'&&state.elapsed>=120000)$('clock').textContent='0:00'
        }else showResults()
      }
    }
    if(state.phase==='waiting')menu()
    else if(state.phase==='running')update(live)
    else if(!changed&&!showResultsAt)report.update(state,you,received)
  }
  ws.onclose=e=>{
    releaseControls()
    swaps.reset()
    if(practice)setPractice(null)
    $('practice').hidden=true
    pendingMoves=[]
    music?.(null)
    if(e.code===4002)return notice('Das Spiel ist in einem anderen Tab geöffnet.')
    if(e.code===4001||e.code===4004)return
    notice('Verbindung wird wiederhergestellt …')
    setTimeout(connect,900)
  }
}
for(const [i,level] of difficulties.entries())$('gameLevel').add(new Option(level.name,i))
$('gameLevel').disabled=!host
$('gameLevel').onchange=()=>send('gameLevel',{level:+$('gameLevel').value})
for(const [i,title] of levels.entries())$('difficulty').add(new Option(title,i))
for(let level=1;level<=MAX_START;level++)$('speed').add(new Option('Stufe '+level,level))
$('speed').disabled=!host
$('speed').onchange=()=>send('speed',{level:+$('speed').value})
$('difficulty').value='1'
const bot=(action,id,level=+$('difficulty').value)=>send('bot',{action,id,level})
$('addBot').onclick=()=>bot('add')
$('fillBots').onclick=()=>bot('fill')
$('clearBots').onclick=()=>bot('clear')
$('fast').onclick=()=>send('fast')
const icons=sprites.slice(1).map(sprite=>sprite.toDataURL())
const report=createReport({host:()=>host,send,icons,titles,note})
window.addEventListener('partyreadychange',()=>{
  if(host===party.host)return
  host=party.host
  $('gameLevel').disabled=$('speed').disabled=!host
  if(state?.phase==='waiting')menu()
  else if(state?.phase==='finished'&&!showResultsAt)report.update(state,you,received)
})
const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n)+' %'
$('balanceToggle').onclick=()=>{
  const body=$('balanceBody')
  body.hidden=!body.hidden
  $('balanceToggle').setAttribute('aria-expanded',String(!body.hidden))
}
$('balanceReset').onclick=()=>send('handicap',{reset:true,percent:0})
function showHandicap(row,player){
  if(!player.handicap||!['time','royale'].includes(state.mode)||state.players.length<2)return
  const badge=document.createElement('small')
  badge.textContent=signed(player.handicap)
  badge.setAttribute('aria-label','Handicap '+badge.textContent)
  row.append(badge)
}
function balanceMenu(){
  const {players,mode}=state
  $('balance').hidden=mode!=='royale'&&!(mode==='time'&&players.length>1)
  if($('balance').hidden)return
  const adjusted=players.filter(p=>p.handicap)
  const summary=adjusted.map(p=>p.name+' '+signed(p.handicap)).join(' · ')
  $('balanceSummary').textContent=summary||'Alle normal'
  $('balanceReset').hidden=!host
  $('balanceReset').disabled=!adjusted.length
  const list=$('balanceList')
  // Preserve focus on the control while the game confirms the new value.
  players.forEach((p,i)=>{
    let row=list.children[i]
    if(!row){
      row=document.createElement('label')
      const select=document.createElement('select')
      for(const h of handicaps)select.add(new Option(h.name+' · '+signed(h.percent),h.percent))
      select.disabled=!host
      row.append(document.createElement('span'),select)
      list.append(row)
    }
    const select=row.lastElementChild
    select.disabled=!host
    row.firstElementChild.textContent=p.name
    select.setAttribute('aria-label','Handicap '+p.name)
    select.value=p.handicap
    select.onchange=()=>send('handicap',{id:p.id,percent:+select.value})
  })
  while(list.childElementCount>players.length)list.lastElementChild.remove()
}
function botMenu(){
  const bots=state.players.filter(p=>p.cpuLevel!==undefined)
  $('cpu').hidden=!['time','royale'].includes(state.mode)||(!host&&!bots.length)
  $('botTools').hidden=!host
  $('clearBots').hidden=!host||!bots.length
  rosterBots($('addBot'),{host,players:state.players,isBot:p=>p.cpuLevel!==undefined,
    clearButton:$('clearBots'),remove:id=>bot('remove',id),fill:$('fillBots')})
  const list=$('botList')
  list.replaceChildren(...bots.map(p=>{
    const row=document.createElement('div')
    const name=document.createElement('span')
    name.className='bot-name'
    name.textContent=p.name
    row.append(name)
    showHandicap(row,p)
    if(host){
      const select=$('difficulty').cloneNode(true)
      select.removeAttribute('id')
      select.setAttribute('aria-label','Stufe '+p.name)
      select.value=p.cpuLevel
      select.onchange=()=>bot('level',p.id,+select.value)
      const remove=document.createElement('button')
      remove.textContent='×';remove.setAttribute('aria-label',p.name+' entfernen')
      remove.onclick=()=>bot('remove',p.id)
      row.append(select,remove)
    }else row.append(botLevelValue(levels[p.cpuLevel]))
    return row
  }))
}
function menu(){
  const {mode,players,spectators,session}=state
  const battle=mode==='royale'
  $('speedRow').hidden=$('paceTitle').hidden=$('pace').hidden=mode==='training'
  $('gameLevel').value=state.gameLevel
  const d=difficulties[state.gameLevel]
  const english=document.documentElement.lang==='en'
  const grace=GRACE/1000
  $('levelInfo').textContent=d.colors+(english?' colors':' Farben')+(mode==='training'?'':' · '+grace+(english?' s to recover':' s Rettung'))
  $('speed').value=state.startLevel
  const pace=(riseMs(state.startLevel,mode)/1000).toFixed(2)
  $('pace').textContent=english?pace+' s per row':pace.replace('.',',')+' s pro Reihe'
  const guide=$('modeGuide')
  const help=modeGuides[mode]+(players.length>=3&&['time','royale'].includes(mode)?
    ' Nach deinem Aus kannst du zuschauen oder ohne Wertung Ketten üben.':'')
  if(guide.textContent!==help)guide.textContent=help
  botMenu()
  balanceMenu()
  for(const b of modes){
    b.hidden=session&&['training','endless'].includes(b.dataset.mode)
    b.disabled=!host
    b.setAttribute('aria-pressed',mode===b.dataset.mode)
  }
  $('count').textContent=players.length+' / '+(['endless','training'].includes(mode)?1:12)
  $('names').replaceChildren(...players.filter(p=>p.cpuLevel===undefined).map(p=>{
    const item=document.createElement('span'),icon=new Image()
    icon.className='lc-fallback'
    icon.src=icons[p.avatar%5]
    if(p.id===you)item.className='own'
    const name=document.createElement('b')
    name.append(icon,p.name+(p.id===you?' · du':''))
    party.portrait(name,p.id)
    item.append(name)
    showHandicap(item,p)
    return item
  }))
  const watching=!players.some(p=>p.id===you)
  $('watch').textContent=watching?'Du schaust zu.':spectators?spectators+' schauen zu.':''
  $('start').hidden=!host
  const duel=battle&&players.length===1,extra=session&&spectators>0
  $('start').disabled=extra
  $('start').textContent=mode==='training'?'Training starten':'Runde starten'
  $('start').onclick=duel?()=>send('duel',{level:+$('difficulty').value}):()=>send('start')
  $('waiting').textContent=!host?'Warte auf den Host':extra?'Wähle einen Modus für alle.':duel?'Beim Start kommt ein Bot dazu.':''
}
for(const btn of modes)btn.onclick=()=>{note(473);send('mode',{mode:btn.dataset.mode})}
$('stop').onclick=()=>send('reset')
$('pause').onclick=()=>send('pause')
$('reset').onclick=()=>{releaseControls();$('cancel').showModal()}
$('trainingResult').onclick=()=>send('trainingResult')
$('resume').onclick=()=>$('cancel').close()
$('hint').onclick=()=>send('hint')
const raise=$('raise')
raise.onpointerdown=e=>{
  if(e.button!==0)return
  raise.setPointerCapture(e.pointerId)
  beginRaise(e.pointerId)
}
raise.onpointerup=e=>endRaise(e.pointerId)
raise.onpointercancel=raise.onlostpointercapture=e=>endRaise(e.pointerId,true)
raise.onclick=e=>{if(e.detail===0)input('raise')}
$('swap').onclick=()=>input('swap')

let padActive=false,padLayout,menuLayout,watchLayout
function keys(){
  padLayout=party.keys.padLayout('panic')
  menuLayout=party.keys.padLayout('panicMenu')
  watchLayout=party.keys.padLayout('panicWatch')
  if(!watchLayout.preview)watchLayout=padLayout
  const padName=action=>party.keys.padLabel('panic',action)
  for(const action of ['swap','raise']){
    $(action).querySelector('small').textContent=padActive?padName(action):party.keys.label('panic',action)
  }
  if(state?.phase==='running'&&watching())watchHint()
}
function watching(){return main.id!==you||main.out}
function watchHint(){
  const label=id=>party.keys.padLabel('panicWatch',id)
  $('practice').textContent=practice?'Zuschauen':'Üben'
  if(padActive&&!$('practice').hidden&&watchLayout.practice){
    $('practice').textContent+=' · '+(practice?party.keys.padLabel('panic','back'):label('practice'))
  }
  if(practice){
    $('rule').textContent=padActive?party.keys.padLabel('panic','hint')+' Aufgabe · '+party.keys.padLabel('panic','back')+' Zuschauen':
      'Die Runde läuft weiter. Mit Esc kehrst du zur Liveansicht zurück.'
    return
  }
  const hints=['Du schaust zu.']
  if(padActive&&watchLayout.preview){
    if(others.length>1)hints.push(label('left')+' / '+label('right')+' Feld wählen')
    if(others.length)hints.push(label('preview')+' vergrößern')
    if(!$('fast').hidden)hints.push(label('fast')+' Bot-Tempo')
  }
  $('rule').textContent=hints.join(' · ')
}
window.addEventListener('lancade-keys',()=>{keys();releaseControls()})
keys()
$('preview').onclick=()=>$('preview').close()
$('preview').onclose=()=>{
  if(state.phase==='running'&&watching()&&!practice){
    const selected=others.find(o=>o.id===$('preview').dataset.id&&!o.c.hidden)
    if(!selected||padActive){
      (selected??others.find(o=>!o.c.hidden))?.c.focus({preventScroll:true})
      return
    }
  }
  document.activeElement?.blur()
}
function setup(subject=you){
  played.clear()
  hudValues.clear()
  main=state.players.find(p=>p.id===subject)||state.players[0]
  lastScore=main.score;lastCount=0
  others=state.players.filter(p=>p!==main).map(p=>{
    const c=document.createElement('canvas')
    c.className='other';c.setAttribute('aria-label',p.name+' vergrößern')
    c.tabIndex=0;c.setAttribute('role','button')
    c.onclick=()=>{
      $('preview').dataset.id=p.id
      $('preview').showModal()
      releaseControls()
    }
    c.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();c.click()}
    }
    return {id:p.id,c}
  })
  // Keep the seat visible even when incoming blocks take over the name rail.
  $('rivals').replaceChildren(...others.map(({id,c})=>{
    if(state.mode!=='royale'||others.length<2)return c
    const seat=document.createElement('div')
    seat.className='seat'
    seat.dataset.seat='#'+(state.players.findIndex(p=>p.id===id)+1)
    seat.append(c)
    return seat
  }))
  boards.clear()
  boards.set(main.id,field)
  for(const {id,c} of others)boards.set(id,c)
  $('rivals').hidden=!others.length
  $('rivals').style.setProperty('--cols',others.length<=1?1:others.length<=4?2:others.length<=9?3:4)
  $('play').className=others.length===1?'multi duel':others.length?'multi':''
  $('mode').textContent=titles[state.mode]
  $('direction').textContent=main.id===you?'→ du →':'→ '+main.name+' →'
  for(const id of ['attacker','target']){
    delete $(id).dataset.player
    $(id).classList.remove('changed')
  }
  $('clockLabel').textContent=state.mode==='time'?'Restzeit':'Zeit'
  $('trainingResult').hidden=!host||state.mode!=='training'
  $('hint').hidden=state.mode!=='training'
  $('reset').hidden=!host||state.session
  $('pause').hidden=!host||state.players.filter(p=>p.cpuLevel===undefined).length>1
  $('reset').textContent=state.mode==='training'?'Zurück':'Abbruch'
  $('rule').textContent=main.id!==you?'Du schaust zu.':
    state.mode==='training'?'Kein Zeitdruck. „Tipp“ markiert einen Tausch. Mit „Anheben“ holst du neue Steine.':
    state.mode==='royale'?'Blitze zählen zur Kombo und schicken ab drei zusätzlich Metall. Ein Treffer daneben öffnet bei allen verbundenen Blöcken desselben Materials die unterste Schicht.':
    state.mode==='time'?'Sammle in zwei Minuten möglichst viele Punkte. Vierer und Ketten stoppen den Anstieg. Die Uhr läuft weiter.':
    'Vierer und Ketten stoppen den Anstieg. Am oberen Rand bleiben dir '+(main.grace/1000).toLocaleString('de-DE')+' s für die Rettung.'
}
// Compare the source strings. The shared translator may already have
// replaced the visible text between two 20 ms snapshots.
const hudValues=new Map()
function hudText(id,value){
  const text=String(value)
  if(hudValues.get(id)===text)return
  hudValues.set(id,text)
  $(id).textContent=text
}
function setHidden(el,hidden){
  if(el.hidden!==hidden)el.hidden=hidden
}
function updateTargets(live){
  const {players}=state
  const finale=$('play').classList.contains('finale')
  const left=finale&&main.out?players.find(p=>!p.out):main
  const target=left?.target&&players.find(p=>p.id===left.target)
  const attacker=finale?left:players.find(p=>p.target===main.id)
  setHidden($('links'),!target)
  if(target&&attacker){
    for(const [id,p] of [['target',target],['attacker',attacker]]){
      const el=$(id)
      if(el.dataset.player!==p.id){
        if(live&&!finale&&el.dataset.player){
          el.classList.add('changed')
          clearTimeout(el.highlight)
          el.highlight=setTimeout(()=>el.classList.remove('changed'),1600)
        }else el.classList.remove('changed')
        el.dataset.player=p.id
        el.previousElementSibling.dataset.seat='#'+(players.indexOf(p)+1)
        hudText(id,p.name)
        el.title=p.name
      }
    }
  }
  if(finale)hudText('mode',state.elapsed-state.duelAt>=FINAL_RAMP_MS?'Finale · Tempo ↑':'Finale')
  for(const {id,c} of others){
    const role=finale?(id===target?.id?'rival':'finalist'):id===target?.id?'target':id===attacker?.id?'attacker':''
    if(c.dataset.role!==role)c.dataset.role=role
  }
  setHidden($('fast'),!host||!players.every(p=>p.out||p.cpuLevel!==undefined))
  setHidden($('practice'),!canPractice(state,you))
  hudText('fast',state.fast?'Normales Tempo':'Bot-Finale vorspulen · '+FAST_FORWARD+'×')
}
function enterFinale(announce){
  const live=state.players.filter(p=>!p.out)
  if(live.length!==2)return
  const refocus=$('preview').open||document.activeElement?.classList.contains('other')
  $('preview').close()
  $('play').classList.add('finale')
  $('rivals').replaceChildren(...others.map(o=>o.c))
  $('attacker').classList.remove('changed')
  $('target').classList.remove('changed')
  $('play').classList.toggle('fromRing',!watching()&&state.players.length>2)
  $('play').classList.toggle('finalWatch',main.out&&!practice)
  $('direction').textContent='VS'
  if(announce){
    $('play').classList.add('announce')
    note(784,0,.24,.1)
    for(const [id,time] of losses){
      if(received-time>=LOSS_MS)continue
      const c=document.createElement('canvas')
      c.className='departure'
      c.setAttribute('aria-hidden','true')
      c.style.setProperty('--slot',departing.size)
      departing.set(id,c)
      boards.set(id,c)
      $('play').append(c)
    }
  }
  for(const {id,c} of others)c.hidden=!live.some(p=>p.id===id)
  if(refocus&&!practice)others.find(o=>!o.c.hidden)?.c.focus({preventScroll:true})
  $('rivals').scrollTop=0
  if(watching())watchHint()
  else $('rule').textContent='Nach einer Minute steigt das Tempo im Finale alle drei Sekunden um eine zusätzliche Stufe.'
}
function update(live){
  const prior=main
  main=state.players.find(p=>p.id===main.id)
  const {elapsed,paused,mode}=state
  if(paused||main.out&&!practice)releaseControls()
  if(main.out&&!prior.out)swaps.reset()
  pendingMoves=pendingMoves.filter(m=>m.seq>main.cursorSeq)
  const fastHidden=$('fast').hidden
  if(state.duelAt!=null&&!$('play').classList.contains('finale'))enterFinale(live)
  updateTargets(live)
  if(watching()&&(prior.out!==main.out||fastHidden!==$('fast').hidden||prior===main))watchHint()
  const seconds=mode==='time'?Math.ceil((120000-Math.max(0,elapsed))/1000):Math.floor(Math.max(0,elapsed)/1000)
  hudText('clock',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
  hudText('score',main.score.toLocaleString('de-DE'))
  hudText('level',main.level+(main.handicap?' · '+signed(main.handicap):''))
  hudText('chain','×'+main.best)
  hudText('pause',paused?'Weiter':'Pause')
  if($('pause').disabled!==(elapsed<0))$('pause').disabled=elapsed<0
  setHidden($('play').querySelector('.controls'),watching())
  const count=Math.max(0,Math.ceil(-elapsed/1000))
  setHidden($('banner'),!paused&&!count)
  hudText('banner',paused?'Pause':count)
  if(count!==lastCount){note(count?392:784,0,.26);lastCount=count}
  if(main.incoming>prior.incoming){note(208);note(156,.1)}
  if(main.score!==lastScore){
    if(mode==='training')$('notice').hidden=true
    if(main.shock){note(1120,.03,.17);note(1568,.11,.24)}
    lastScore=main.score
  }
}
const field=$('field')
function setPractice(next){
  releaseControls()
  swaps.reset()
  pendingMoves=[]
  practice=next
  played.clear()
  practiceAt=performance.now()
  $('play').classList.toggle('practicing',!!practice)
  $('play').classList.toggle('finalWatch',!practice&&main.out&&$('play').classList.contains('finale'))
  $('task').hidden=!practice
  field.setAttribute('aria-label',practice?'Übung · ohne Wertung':'Spielfeld')
  if(state.phase==='running')watchHint()
}
$('practice').onclick=()=>{
  if(canPractice(state,you)&&ws.readyState===1)setPractice(practice?null:new Practice())
}
$('retry').onclick=()=>{
  if(practice)setPractice(new Practice(practice.index+Number(practice.done&&practice.solved)))
}
function drawPractice(now,playing){
  const {board}=practice
  if(playing&&!$('preview').open&&!$('cancel').open){
    practice.advance(Math.max(0,now-practiceAt))
    popSounds(played,board.motions,practice.carry,note,board.impact)
  }
  practiceAt=now
  const success=practice.done&&practice.solved
  hudText('goal',practice.done?(success?'Kette geschafft!':'Keine Züge mehr'):'Schaffe eine Zweierkette')
  hudText('taskHelp',success?'Der zweite Treffer kam durch das Nachrutschen.':
    'Räume drei Steine ab, damit beim Nachrutschen ein zweiter Treffer entsteht.')
  hudText('retry',(success?'Nächste Aufgabe':'Neu starten')+(padActive?' · '+party.keys.padLabel('panic','hint'):''))
  draw(field,practice.view(),practice.elapsed,practice.carry,true,null,swaps.current(now,board,practice.elapsed))
}
function input(action,pos){
  if(practice){
    if(state.paused||$('cancel').open||$('preview').open||!practice.left||practice.solved)return
    if(action!=='swap')return practice.input(action,pos)
    const swapId=swaps.request(pos??practice.board,performance.now())
    practice.input(action,pos,(status,index)=>{
      if(swaps.result({swapId,status,index,rowSeq:practice.board.rowSeq,at:practice.elapsed},performance.now()))note(286,0,.08,.04)
    })
    return
  }
  if(state?.phase!=='running'||main.id!==you||main.out||state.paused||state.elapsed<0||$('cancel').open)return
  if(directions.includes(action)){
    pos={seq:++seq}
    pendingMoves.push({seq,action})
  }else if(pos?.x!==undefined)pendingMoves=[]
  if(action==='swap'){
    if(ws.readyState!==1)return
    const swapId=swaps.request(pos??predicted(),performance.now())
    send('input',{action,...pos,swapId,round:state.round})
  }else send('input',{action,...pos,round:state.round})
}
let repeat,seq=0,pendingMoves=[]
const directions=['left','right','up','down'],held=new Map(),lifts=new Set()
function predicted(){
  return pendingMoves.length?{...main,...pendingMoves.reduce((p,m)=>cursorStep(p,m.action),main)}:main
}
function beginRaise(key){
  if(!lifts.size)input('raise',{held:true})
  lifts.add(key)
}
function endRaise(key,cancel=false){
  if(lifts.delete(key)&&!lifts.size)send('input',{action:'raiseEnd',held:!cancel,round:state.round})
}
function releaseControls(){
  clearTimeout(repeat);held.clear();drag=null
  for(const key of lifts)endRaise(key,true)
}
function move(delay){
  clearTimeout(repeat)
  const action=[...held.values()].at(-1)
  if(!action)return
  input(action)
  repeat=setTimeout(()=>move(CURSOR_REPEAT),delay)
}
window.addEventListener('blur',releaseControls)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){releaseControls();music?.(null)}
})
window.addEventListener('keyup',e=>{
  endRaise(e.code)
  const current=[...held.keys()].at(-1)
  if(held.delete(e.code)&&current===e.code)move(CURSOR_REPEAT)
})
window.addEventListener('keydown',e=>{
  if(padActive){padActive=false;keys()}
  if(state?.phase!=='running'||e.metaKey||e.altKey||$('cancel').open||$('preview').open)return
  if(practice&&e.code==='Escape'){
    e.preventDefault();setPractice(null);return
  }
  if(e.ctrlKey&&e.code!=='ControlLeft'&&e.code!=='ControlRight')return
  const action=party.keys.action('panic',e.code)
  if(!action)return
  e.preventDefault()
  if(e.repeat||state.paused||state.elapsed<0||watching()&&!practice)return
  if(action==='raise'&&!practice)beginRaise(e.code)
  else if(directions.includes(action)){
    held.set(e.code,action);move(CURSOR_DELAY)
  }else input(action)
})
field.onpointerdown=e=>{
  if(drag||e.button!==0||watching()&&!practice)return
  const r=field.getBoundingClientRect(),tile=r.width/6.2
  const x=Math.floor((e.clientX-r.left)/tile-.1),y=Math.floor((e.clientY-r.top)/tile-.7+(practice?.board??main).rise)
  if(x<0||x>=6||y<0||y>=12)return
  field.setPointerCapture(e.pointerId)
  drag={x,y,id:e.pointerId,start:e.clientX,tile,rowSeq:(practice?.board??main).rowSeq}
}
field.onpointercancel=()=>drag=null
field.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const {x,y,start,tile,rowSeq}=drag,dx=e.clientX-start
  const cursor=practice?.board??main
  const currentY=rowSeq===undefined?y:y-(cursor.rowSeq-rowSeq)
  drag=null
  if(Math.abs(dx)>tile*.23)input('swap',{x:x-(dx<0?1:0),y,rowSeq})
  else if(cursor.y===currentY&&(cursor.x===x||cursor.x+1===x))input('swap',{x:cursor.x,y,rowSeq})
  else input('select',{x:Math.min(4,x),y,rowSeq})
}
function padMenu(action,root){
  if(root.id==='statistics'){
    const table=$('statTable')
    if(directions.includes(action)){
      const step=action==='left'||action==='up'?-90:90
      if(action==='left'||action==='right')table.scrollLeft+=step
      else table.scrollTop+=step
    }else if(['a','b','back'].includes(action))root.close()
    return
  }
  if(root.open&&(action==='b'||action==='back'))return root.close()
  if(root.id==='menu'&&action==='start'&&host)return $('start').click()
  if(root.id==='results'&&action==='x')return $('details').click()
  const items=[...root.querySelectorAll('button:enabled,select:enabled')].filter(el=>el.getClientRects().length)
  if(!items.length)return
  const focus=items.includes(document.activeElement)?document.activeElement:null
  const current=focus||items.find(el=>el.matches('[aria-pressed=true],#nextAward,#again,#resume'))||items[0]
  if(action==='a'||action==='start'){
    if(current.tagName==='BUTTON')current.click()
    return
  }
  if(!directions.includes(action))return
  const step=action==='left'||action==='up'?-1:1
  if(focus?.tagName==='SELECT'&&(action==='left'||action==='right')){
    focus.selectedIndex=Math.max(0,Math.min(focus.options.length-1,focus.selectedIndex+step))
    focus.dispatchEvent(new Event('change',{bubbles:true}))
    return
  }
  const item=focus?items[(items.indexOf(focus)+step+items.length)%items.length]:current
  item.focus()
}
function padWatch(action){
  const visible=others.filter(o=>!o.c.hidden)
  if(!visible.length)return
  const i=visible.findIndex(o=>o.c===document.activeElement)
  if(action==='preview')return visible[Math.max(0,i)].c.click()
  if(action==='left'||action==='right'){
    const next=action==='left'?Math.max(0,i)-1:i+1
    visible[(next+visible.length)%visible.length].c.focus()
  }
}
const gamepad=createGamepad({
  connected(on){
    document.body.classList.toggle('pad-connected',on)
    if(!on){padActive=false;keys()}
  },
  release(action,cancel){
    if(action==='raise')endRaise('pad',cancel)
  },
  press(action){
    if(!padActive){padActive=true;keys()}
    const modal=document.querySelector('dialog[open]')
    if(modal)return padMenu(action,modal)
    if(state.phase==='waiting')return padMenu(action,$('menu'))
    if(state.phase==='finished')return padMenu(action,$('results'))
    if(action==='pause'&&!$('pause').hidden)return $('pause').click()
    if(practice){
      if(action==='back')return setPractice(null)
      if(action==='hint')return $('retry').click()
      return input(action)
    }
    if(action==='practice'&&!$('practice').hidden)return $('practice').click()
    if(action==='back'&&!$('reset').hidden)return $('reset').click()
    if(action==='fast'&&!$('fast').hidden)return $('fast').click()
    if(watching())return padWatch(action)
    if(state.paused)return
    if(directions.includes(action))input(action)
    if(action==='swap')input('swap')
    if(action==='raise')beginRaise('pad')
    if(action==='hint'&&state.mode==='training')$('hint').click()
  }
})
function pollPad(now){
  let pads
  try{pads=navigator.getGamepads?.()}catch{/* Some browsers block gamepads on LAN origins. */}
  let mode=''
  if(pads?.length&&state&&ws.readyState===1&&!document.hidden&&document.hasFocus()&&!showResultsAt&&!parent.document.querySelector('dialog[open]')){
    const dialog=document.querySelector('dialog[open]')
    if(dialog)mode=dialog.id
    else if(state.phase!=='running')mode=state.phase
    else if(state.elapsed>=0)mode=practice?'practice':watching()?'watch':state.paused?'paused':'play'
  }
  gamepad(now,pads,mode,mode==='watch'?watchLayout:['play','paused','practice'].includes(mode)?padLayout:menuLayout)
}
let lastPreview=0
function frame(now){
  pollPad(now)
  const playing=state?.phase==='running'&&!state.paused&&state.elapsed>=0&&ws.readyState===1
  const finalists=state?.phase==='running'&&state.duelAt!=null?state.players.filter(p=>!p.out):[]
  const finale=finalists.length===2
  const focus=main?.out?finalists[0]:main
  music?.(playing&&focus&&sound&&!document.hidden&&audio.state==='running'?focus:null,finale)
  if(showResultsAt&&now>=showResultsAt)showResults()
  if(state?.phase==='running'||showResultsAt){
    const age=state.paused?0:Math.min(state.fast?STEP:80,Math.max(0,now-received))*(state.fast?FAST_FORWARD:1)
    const clock=state.elapsed+age
    if(playing&&!showResultsAt&&!practice&&!main.out)popSounds(played,main.motions,age,note,main.impact)
    const loss=p=>losses.has(p.id)?Math.max(0,now-losses.get(p.id)):null
    const local=predicted()
    const rescue=practice||showResultsAt||watching()?'':rescueAtClock(local,age)
    setHidden($('rescue'),!rescue)
    if(rescue)hudText('rescue',rescue)
    if(practice)drawPractice(now,playing)
    else draw(field,local,clock,age,true,loss(main),swaps.current(now,local,state.elapsed))
    function opponent(canvas,id){
      const p=state.players.find(p=>p.id===id)
      draw(canvas,p,clock,age,false,loss(p))
    }
    for(const [id,c] of departing){
      if(now-losses.get(id)<LOSS_MS)opponent(c,id)
      else{c.remove();departing.delete(id)}
    }
    if(state.duelAt!=null||others.length===1||now-lastPreview>=65){
      for(const {id,c} of others)if(!c.hidden)opponent(c,id)
      lastPreview=now
    }
    if(state.mode==='royale')drawFlights($('flights'),state.players,boards,focus?.id??main.id,age,
      reducedMotion.matches||state.fast||!!showResultsAt)
    if($('preview').open)opponent($('preview').firstElementChild,$('preview').dataset.id)
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize',()=>scenery($('sky')))
scenery($('sky'))
connect()
requestAnimationFrame(frame)

parent.PARTY?.tv?.(window,()=>state,p=>{
  if(state.phase==='running'&&main?.id!==p.id&&state.duelAt==null){setup(p.id);update(false)}
})
