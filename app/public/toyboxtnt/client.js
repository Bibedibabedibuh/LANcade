import {rosterBots,botLevelValue} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {levels,animals,finale,directionOf,DX,DY,timeLabel,ghostStatus,RATE,modes,teams,botsOnly,FAST_FORWARD} from './rules.js'
import {items,useMode,pickupStat} from './items.js'
import {placement,plantLabels,englishPlantLabels,availableBombs,localPickup,pickupLabel,inputDelay,INPUT_WAIT_MS} from './feedback.js'
import {icon,cardsReady} from './icons.js'
import {sampleGate,setupGateDemo} from './wood.js'
import {renderer,face,ready,drawPreview} from './board.js'
import {animalsReady} from './animals.js'
import {audio,unlock,denied} from './audio.js'
import {itemGuide,scoreTable,liveRanks} from './panels.js'

const $=id=>document.getElementById(id),game='toyboxtnt',party=parent.PARTY
if(!party)location.replace('/')
const show=gameReport('Toybox TNT'),board=renderer($('board'))
let state,ws,received=0,id,seq=0,stopped=false,noticeTimer,retry
const motion=globalThis.LANcadeMotion
const prefs={gore:true,fx:!motion.matches,sound:true}
motion.addEventListener('change',()=>{prefs.fx=!motion.matches})
const actions=['up','right','down','left'],keys=new Map()
let padDir=-1,lastDir=-1,held=new Set(),layout
const own=()=>state?.players.find(p=>p.id===id)
const host=()=>state?.hostId===id
const active=()=>state?.phase==='play'&&!party.watching&&(own()?.alive||own()?.ghost)
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
function note(text,delay=0){
  clearTimeout(noticeTimer)
  $('notice').textContent=text;$('notice').hidden=!text
  if(delay)noticeTimer=setTimeout(()=>note(''),delay)
}
$('showBlood').onchange=()=>$('gore').click()
function updatePref(k){
  if(k==='gore')$('showBlood').checked=prefs.gore
  $(k).textContent=(k==='sound'?'Ton ':'Blut ')+(prefs[k]?'an':'aus')
  $(k).setAttribute('aria-pressed',String(prefs[k]))
}
for(const k of Object.keys(prefs)){
  const name=game+'.'+k
  try{
    const saved=localStorage.getItem(name)
    if(saved!=null)prefs[k]=saved==='true'
  }catch{}
  if(k==='fx')continue
  updatePref(k)
  $(k).onclick=()=>{
    prefs[k]=!prefs[k];updatePref(k)
    try{localStorage.setItem(name,prefs[k])}catch{}
  }
}
function addLevels(el){
  levels.forEach((v,i)=>el.add(new Option(v,String(i))))
  el.value='1'
}
addLevels($('difficulty'))
$('add').onclick=() => send({type:'add',level:+$('difficulty').value})
$('fill').onclick=() => send({type:'fill',level:+$('difficulty').value})
$('switches').onchange=()=>send({type:'switches',enabled:$('switches').checked})
const descriptions={
  classic:'Wer zuletzt übrig bleibt, gewinnt. Ausgeschiedene schauen bis zum nächsten Durchgang zu.',
  revenge:'Ab drei Plätzen wirfst du nach dem Ausscheiden Geisterbomben. Ein Treffer kann dich einmal zurückholen, wenn ein sicherer Platz frei ist.',
  team:'Rot gegen Blau. Dein Team gewinnt gemeinsam, wenn nur noch eure Farbe lebt. Eigene Bomben bleiben gefährlich, die deiner Mitspieler im Team nicht.',
  hot:'Gib die Bombe durch Berührung weiter. Du läufst mit ihr 15 % schneller. Nach der Übergabe gilt eine Sekunde Sperre. Nach neun Sekunden scheidet der Träger aus. Auch im letzten Duell entscheidet nur die Lunte. Der Rand bleibt offen.'
}
for(const [key,name] of Object.entries(modes)){
  const option=new Option(name,key)
  option.dataset.tip=descriptions[key]
  $('mode').add(option)
}
$('mode').onchange=()=>send({type:'mode',mode:$('mode').value})
$('start').onclick=()=>send({type:'start',revision:state.teamRevision})
$('help').onclick=()=>$('rules').showModal()
$('guide').onclick=$('lookup').onclick=()=>$('catalog').showModal()
await cardsReady
const updateGuide=itemGuide($('itemRows')),updateScores=scoreTable($('scoreRows'))
$('allItems').onclick=()=>{reset();$('catalog').showModal()}
for(const [id,[name,desc]] of Object.entries(items)){
  const row=document.createElement('div'),label=document.createElement('div'),title=document.createElement('b')
  title.textContent=name;label.append(title,desc)
  row.append(icon(id),label);$('tiles').append(row)
}
$('options').onclick=()=>{
  reset();$('toggles').append($('gore'),$('sound'));$('preferences').showModal()
}
$('preferences').onclose=()=>$('prefs').append($('gore'),$('sound'))
function controls(){
  const name=key=>party.keys.label(game,key)
  if(state?.mode==='hot'){$('controls').textContent='Nur laufen und ausweichen. Die Lunte läuft beim Wechsel weiter.';return}
  $('controls').textContent=name('up')+' · '+name('left')+' · '+name('down')+' · '+name('right')+' zum Laufen, auch diagonal. '+name('bomb')+' legt eine Bombe. '+name('use')+' aktiviert ein Extra.'
}
const picker=$('characters')
const english=document.documentElement.lang==='en'
if(english){
  $('inputHint').textContent='The yellow signal icon by the clock means your input is still awaiting confirmation.'
  $('stockHint').textContent='The first number beside the bomb shows how many you can place. On small screens it turns gold briefly when a bomb becomes available.'
}
for(const [level,name] of levels.entries()){
  const button=document.createElement('button')
  button.type='button';button.textContent=name
  button.onclick=()=>send({type:'balance',level,revision:state.teamRevision})
  $('balanceBots').append(button)
}
$('friendly').onclick=()=>send({type:'friendly',enabled:!state.friendly,revision:state.teamRevision})
function teamPlan(n){
  $('teamPlan').hidden=state.mode!=='team'
  if($('teamPlan').hidden)return false
  $('teamBars').replaceChildren(...teams.map((name,i)=>{
    const side=state.players.filter(p=>p.team===i)
    const people=side.filter(p=>p.level==null).length
    const line=document.createElement('div'),label=document.createElement('b')
    label.textContent=(i?'B · ':'A · ')+name+' ('+side.length+')'
    line.className='team'+i
    const parts=[people+(people===1?' Mensch':' Menschen')]
    levels.forEach((v,l)=>{
      const count=side.filter(p=>p.level===l).length
      if(count)parts.push(count+' × '+v)
    })
    line.append(label,parts.join(' · '))
    return line
  }))
  const odd=n%2===1,full=state.players.length>=12
  $('teamActions').hidden=!host()||!odd
  $('balanceTitle').hidden=$('balanceBots').hidden=full
  $('friendly').hidden=state.session||n<3
  $('friendly').ariaPressed=String(state.friendly)
  $('friendly').textContent=state.friendly?'Ohne Wertung bestätigt · Widerrufen':'Ungleiche Teams ohne Wertung bestätigen'
  $('teamHint').textContent=state.friendly?'Freundschaftsspiel · Ohne Wertung für LANdash und Cup':
    !odd?'Beide Teams sind gleich groß.':(full?'Warte auf den reservierten Platz.':'Blau braucht noch eine Person oder einen Bot.')+
    (state.session?' In der Session sind gleich große Teams erforderlich.':'')
  return odd&&!state.friendly
}
picker.ariaLabel=english?'Choose your character':'Spielfigur wählen'
picker.translate=false
function publishLook(){
  const mine=own(),look=globalThis.lcPersonal
  if(state?.phase!=='lobby'||!mine||party.watching||!look)return
  const {bomb,blast}=look
  send({type:'look',avatar:mine.avatar,bomb,blast})
}
addEventListener('lancadepersonalchange',publishLook)
function createCharacters(){
  animals.forEach((name,avatar)=>{
    const button=document.createElement('button')
    button.type='button'
    button.dataset.avatar=avatar
    button.append(face(avatar),name)
    button.onclick=()=>send({type:'figure',avatar})
    picker.append(button)
  })
}
function showCharacters(){
  const mine=own()
  picker.hidden=!mine||party.watching
  if(picker.hidden)return
  const preview=document.querySelector('canvas.personal-preview')
  if(preview&&preview.dataset.avatar!==String(mine.avatar))drawPreview(preview,globalThis.lcPersonal,mine.avatar)
  for(const button of picker.children){
    const avatar=Number(button.dataset.avatar)
    const owner=state.players.find(p=>p.avatar===avatar&&p.level==null)
    button.disabled=!!owner&&owner.id!==id
    if(button.ariaPressed!==String(avatar===mine.avatar))button.ariaPressed=String(avatar===mine.avatar)
    button.title=button.disabled?(english?'Taken by ':'Belegt von ')+owner.name:animals[avatar]
    button.ariaLabel=animals[avatar]+(button.disabled?' · '+button.title:'')
  }
}
function lobby(){
  showCharacters()
  const n=state.players.length
  $('count').textContent=n+' / 12'
  $('botSetup').hidden=!host()
  rosterBots($('add'),{host:host(),players:state.players,isBot:p=>p.level!=null,
    clear:()=>send({type:'clearBots'}),remove:id=>send({type:'remove',id}),fill:$('fill')})
  $('switches').disabled=!host()
  $('switches').checked=state.switches
  $('mode').disabled=!host()
  $('mode').value=state.mode
  $('modeInfo').textContent=descriptions[state.mode]
  $('modeRules').textContent=descriptions[state.mode]
  $('bombRules').hidden=state.mode==='hot'
  $('revengeRules').hidden=state.mode!=='revenge'
  $('soloRules').hidden=state.mode==='team'
  $('finalRules').hidden=state.mode==='hot'
  $('guide').hidden=state.mode==='hot'
  $('switches').parentElement.hidden=state.mode==='hot'
  $('start').hidden=!host()
  const online=state.players.filter(p=>p.online).length
  const blocked=teamPlan(online)
  $('gateDemo').hidden=state.mode==='hot'||!state.switches
  $('switchHint').hidden=$('gateDemo').hidden
  $('start').disabled=online<2||blocked
  $('wait').textContent=host()?blocked?'Teams an der Werkbank prüfen.':online<2?'Lade jemanden ein oder füge einen Bot hinzu.':'':party.watching?'Du schaust zu.':'Warte auf den Host'
  $('players').replaceChildren()
  for(const p of state.players){
    const row=document.createElement('div'),b=document.createElement('b')
    row.className='line'+(id===p.id?' mine':'')
    const name=p.name+(id===p.id?' (du)':'')+(p.online?'':' · offline')
    b.textContent=name;b.title=animals[p.avatar]
    if(p.level==null)party.portrait(b,p.id)
    row.append(face(p.avatar),b)
    if(p.team!=null){
      const badge=document.createElement('span')
      badge.className='teamBadge team'+p.team
      badge.textContent=teams[p.team];row.append(badge)
    }
    if(p.level!=null&&host()){
      const sel=document.createElement('select'),del=document.createElement('button')
      addLevels(sel);sel.value=String(p.level);sel.setAttribute('aria-label','Stärke '+name)
      sel.onchange=()=>send({type:'level',id:p.id,level:+sel.value})
      del.textContent='×';del.setAttribute('aria-label',name+' entfernen')
      del.onclick=()=>send({type:'remove',id:p.id})
      row.append(sel,del)
    }else if(p.level!=null)row.append(botLevelValue(levels[p.level]))
    $('players').append(row)
  }
  controls()
}
function results(){
  const rows=state.players.map(p=>({...p,own:p.id===id,hint:[teams[p.team],p.dnf?'Aufgegeben':levels[p.level]].filter(Boolean).join(' · '),
    values:[p.wins,p.sum,p.kills],amount:p.wins,detail:'Plätze '+p.rounds.map(v=>v??'–').join(' · ')+'   /   '+p.kills+' Treffer',
    icon:()=>face(p.avatar)})).sort((a,b)=>(a.rank??99)-(b.rank??99))
  show.present({rows,report:state.report,host:host(),session:state.session,canAdvance:!party.watching,send,
    columns:['Siege','Summe','Treffer'],unit:'Siege',meta:state.friendly?'Freundschaftsspiel · Ohne Wertung':'3 Durchgänge',
    again:host()&&(()=>send({type:'start',seed:state.seed})),againLabel:state.friendly?'Teams prüfen':'Revanche',
    back:host()?()=>send({type:'lobby'}):()=>party.back(),backLabel:host()?'Werkbank':'Zur Lobby',
    description:state.mode==='team'?descriptions.team:'Alleinsiege vor niedriger Rangsumme. Titel und Treffer verändern keinen Platz.',
    stats:box=>box.append(statistics(['Platz','Name','I','II','III','Siege','Summe','Bomben','Treffer','Selbst','Kette ≥3','Weiche','Knapp','Lasterpunkte'],
      rows.map(p=>({values:[p.rank,p.name,...p.rounds,p.wins,p.sum,p.laid,p.kills,p.self,p.chain,p.redirect,p.close,p.vicePoints]}))))})
}
function rankings(){
  const title=document.createElement('h2')
  title.textContent='Rangliste'
  const head=document.createElement('div')
  for(const name of ['Spieler','Siege','Rangsumme']){
    const col=document.createElement('small');col.textContent=name;head.append(col)
  }
  $('rankings').replaceChildren(title,head)
  for(const {p,rank} of liveRanks(state.players)){
    const row=document.createElement('div'),name=document.createElement('span')
    const wins=document.createElement('b'),sum=document.createElement('b')
    name.translate=false
    name.textContent=rank+' · '+p.name+(p.alive?'':p.ghost?' ◇':' ×')
    wins.textContent=p.wins;sum.textContent=p.sum
    row.classList.toggle('mine',p.id===id)
    row.classList.toggle('out',!p.alive)
    if(p.team!=null)row.classList.add('team'+p.team)
    row.append(face(p.avatar),name,wins,sum)
    $('rankings').append(row)
  }
}
function toggle(){if(!$('play').hidden){$('rankings').hidden=!$('rankings').hidden;if(!$('rankings').hidden)rankings()}}
$('list').onclick=$('rankings').onclick=toggle
let shownGear='',avatar
const attempt=placement(),delay=inputDelay(),lag=$('inputLag')
lag.title=english?'Waiting for input confirmation':'Eingabe noch nicht bestätigt'
lag.setAttribute('aria-label',lag.title)
const compact=matchMedia('(max-width:980px), (max-height:500px)')
let previousFree,refillTimer
function resetFeedback(){
  delay.clear()
  lag.hidden=true
  previousFree=undefined
  clearTimeout(refillTimer)
  $('supply').classList.remove('refill')
}
function supply(s,p){
  const free=availableBombs(s,p)
  if(previousFree===free&&$('bombLimit').textContent==='/'+p.cap)return
  $('freeBombs').textContent=free
  $('bombLimit').textContent='/'+p.cap
  $('supply').classList.toggle('empty',free===0)
  $('supply').title=english?free+' of '+p.cap+' bombs available':free+' von '+p.cap+' Bomben verfügbar'
  clearTimeout(refillTimer)
  const refill=compact.matches&&previousFree!=null&&free>previousFree&&s.phase==='play'
  $('supply').classList.toggle('refill',refill)
  if(refill)refillTimer=setTimeout(()=>$('supply').classList.remove('refill'),480)
  previousFree=free
}
let plantTimer,plantMark,gainTimer,accentTimer,accent
function clearPlant(){
  clearTimeout(plantTimer)
  attempt.clear()
  plantMark=null
  $('plantStatus').hidden=true
  delete $('supply').dataset.plant
}
function plantCue(result,text){
  plantMark=result
  $('supply').dataset.plant=result
  $('plantStatus').hidden=!text
  $('plantStatus').textContent=text
}
function waitForPlant(){
  clearPlant()
  attempt.begin(state,own(),seq)
  plantCue('pending','')
  plantTimer=setTimeout(()=>{
    plantCue('pending',english?'Waiting …':'Warte …')
    plantTimer=setTimeout(clearPlant,1000)
  },INPUT_WAIT_MS)
}
function plantResult(m){
  if(!attempt.accept(m))return
  delay.acknowledge(m.seq)
  clearTimeout(plantTimer)
  const ok=m.result==='placed'
  plantCue(ok?'placed':'denied',(english?englishPlantLabels:plantLabels)[m.result])
  if(!ok&&prefs.sound)denied()
  plantTimer=setTimeout(clearPlant,ok?240:650)
}
function clearGain(){
  clearTimeout(gainTimer);clearTimeout(accentTimer)
  accent?.classList.remove('gainAccent')
  $('gain').hidden=$('pickupBadge').hidden=true
}
function showGain(e){
  clearGain()
  const label=pickupLabel(e,english)+(e.others?' · +'+e.others:'')
  $('pickupBadge').replaceChildren(icon(e.item))
  $('gain').textContent=label
  const name=items[e.item][0]
  $('gain').title=(english?parent.LANcadeEnglish?.[name]??name:name)+' · '+label
  $('gain').hidden=$('pickupBadge').hidden=false
  if(prefs.fx)$('pickupBadge').firstChild.animate([
    {transform:'translateY(12%) scale(.9)'},{transform:'none',offset:.17},{transform:'none'}
  ],{duration:420,easing:'ease-out'})
  const counter={cap:'capacity',range:'power',fast:'speed'}[pickupStat[e.item]]
  accent=counter?$(counter).parentElement:$('pickupBadge')
  accent.classList.add('gainAccent')
  accentTimer=setTimeout(()=>accent.classList.remove('gainAccent'),420)
  gainTimer=setTimeout(clearGain,1050)
}
function gearList(s,p){
  if(!p?.alive)return []
  const gear=['roll','kick','glove','remote','magnet','decoy','pierce','bombPass','wallPass','heart'].filter(id=>p[id])
  if(p.shield>s.t&&s.t>=0)gear.push('suit')
  if(p.curse)gear.push('skull')
  for(let i=0;i<p.lives;i++)gear.push('life')
  return gear
}
function showdown(s){
  const finalists=s.players.filter(p=>p.alive)
  $('showdown').hidden=!s.showdown||s.phase!=='play'||finalists.length!==2
  if($('showdown').hidden)return
  for(const [i,p] of finalists.entries()){
    const box=$(i?'contenderB':'contenderA')
    const gear=gearList(s,p)
    const key=JSON.stringify([s.mode,p.avatar,p.name,p.cap,p.range,p.fast,p.carrying,...gear])
    if(box.dataset.key===key)continue
    box.dataset.key=key
    const name=document.createElement('b'),extras=document.createElement('span')
    name.translate=false;name.textContent=p.name;name.title=p.name
    for(const [id,n] of [['bomb',p.cap],['power',p.range],['speed',p.fast]])extras.append(icon(id),String(n))
    extras.append(...gear.map(icon))
    box.replaceChildren(face(p.avatar),name,extras)
  }
}
function equipment(s,p){
  const mode=active()&&useMode(s,p)
  $('use').hidden=!mode
  if(mode){
    const label=(party.keys.label(game,'use')+' · ')+
      (english?{stop:'Stop',remote:'Detonate',glove:'Punch'}:{stop:'Stopp',remote:'Zünden',glove:'Schlag'})[mode]
    if($('use').textContent!==label)$('use').replaceChildren(icon(mode==='stop'?'kick':mode),label)
  }
  if(avatar!==p?.avatar||!$('portrait').childElementCount){
    avatar=p?.avatar
    $('portrait').replaceChildren(face(p?.avatar??1))
  }
  const nick=p?.name||'Tribüne'
  if($('nickname').textContent!==nick){
    $('nickname').textContent=nick
    $('nickname').title=nick
    $('nickname').classList.toggle('long',nick.length>12)
  }
  const gear=gearList(s,p)
  if(!$('itemPanel').hidden)updateGuide(p,gear)
  $('player').classList.toggle('team0',p?.team===0)
  $('player').classList.toggle('team1',p?.team===1)
  if(shownGear!==gear.join('/')){
    shownGear=gear.join('/')
    $('gear').replaceChildren(...gear.map(icon))
  }
}
const fastButton=$('fast'),fastSpeed=$('fastSpeed')
fastSpeed.textContent=FAST_FORWARD+'×'
function offerSpeed(s){
  fastSpeed.hidden=!s.fast
  fastButton.hidden=party.watching||!host()||!botsOnly(s)
  if(fastButton.hidden)return
  const key=party.keys.label(game,'use')
  const title=s.fast?(english?'Normal speed':'Normaltempo'):(english?'Fast-forward bots':'Bots vorspulen')
  const speed=(s.fast?1:FAST_FORWARD)+'×'
  const hint=title+' · '+speed+' ('+key+')'
  if(fastButton.title===hint)return
  fastButton.title=hint
  fastButton.setAttribute('aria-label',hint)
  fastButton.setAttribute('aria-pressed',String(!!s.fast))
  fastButton.querySelector('kbd').textContent=key
  fastButton.querySelector('b').textContent=speed
  fastButton.querySelector('span').textContent=title
}
fastButton.onclick=()=>{
  if(!party.watching&&host()&&botsOnly(state))
    send({type:'fast',seed:state.seed,round:state.round,enabled:!state.fast})
}
function hud(){
  const s=state,p=own(),now=Math.max(0,s.phase==='pause'?s.end-180:s.t)
  const countAlive=s.players.filter(v=>v.alive).length
  const left=s.hot?Math.max(0,Math.ceil((s.hot.at-now)/RATE)+9*(countAlive-2)):Math.ceil((finale(s)+600-now)/RATE)
  $('clock').textContent=timeLabel(left)
  $('clock').classList.toggle('final',left<=10)
  $('round').textContent=s.round+'/3'
  $('alive').textContent=countAlive+'/'+s.players.length
  equipment(s,p)
  offerSpeed(s)
  if(!$('scorePanel').hidden)updateScores(s,id)
  showdown(s)
  const playing=p?.alive&&!party.watching
  const ghost=p?.ghost&&!party.watching
  $('friendlyStatus').hidden=!s.friendly
  $('ghostStatus').hidden=!ghost
  $('portrait').classList.toggle('spectral',!!ghost)
  if(ghost){
    const status=ghostStatus(s,p)
    const role=english?(status==='Finale'?'Throws closed':p.returned?'Throws only':'Can return'):
      (status==='Finale'?'Wurfzeit vorbei':p.returned?'Nur noch werfen':'Rückkehr möglich')
    $('ghostHeart').hidden=status==='Finale'
    $('ghostHeart').classList.toggle('spent',p.returned)
    if($('returnStatus').textContent!==role)$('returnStatus').textContent=role
    const throwLabel=english&&status==='Kein Ziel'?'No target':status
    if($('throwStatus').textContent!==throwLabel)$('throwStatus').textContent=throwLabel
  }
  $('potato').hidden=!s.hot
  if(s.hot){
    const carrier=s.players[s.hot.owner],done=s.phase==='pause'
    $('carrier').textContent=done?'Runde vorbei':carrier.name
    $('fuseTime').textContent=done?'':(Math.ceil(Math.max(0,s.hot.at-now)/6)/10).toFixed(1).replace('.',',')+' s'
    $('potato').classList.toggle('mine',carrier===p)
  }
  $('stock').hidden=!playing||!!s.hot
  $('place').hidden=!!playing||!!ghost||!!s.hot
  if(playing){
    if(!s.hot)supply(s,p)
    $('power').textContent=p.range
    $('speed').textContent=p.fast
  }else $('place').textContent=!p||party.watching?'Zuschauen':p.dnf?'Aufgegeben':s.mode==='team'&&s.phase==='play'?'Zuschauen':'Platz '+p.place
  const msg=$('message'),pause=s.phase==='pause',count=s.t<0
  msg.hidden=!count&&(!pause||s.end-s.t>118)
  if(count||pause){
    const winners=s.players.filter(v=>v.place===1)
    const title=count?'Gleich knallt’s!':s.mode==='team'?(winners.length===s.players.length?'Unentschieden':winners[0].team?'Team Blau gewinnt!':'Team Rot gewinnt!'):winners.length>2?winners.length+' teilen Platz 1':winners.map(v=>v.name).join(' & ')||'Runde vorbei'
    const sub=document.createElement('small')
    sub.textContent=count?(p?p.name+'  ·  ':'')+Math.ceil(-s.t/60):(s.round===3?'Siegerehrung':'Nächster Durchgang')+' in '+Math.ceil((s.end-s.t)/60)
    if(pause&&s.hot?.victim!=null){
      const pass=document.createElement('small')
      pass.textContent=s.hot.from==null?'Letzte Lunte ohne Übergabe':
        'Letzte Übergabe · '+s.players[s.hot.from].name+' → '+s.players[s.hot.victim].name
      msg.replaceChildren(title,pass,sub)
    }else if(pause&&s.players.some(v=>v.returned)){
      const back=document.createElement('small'),names=s.players.filter(v=>v.returned).map(v=>v.name)
      back.textContent='Zurück im Spiel · '+(names.length>2?names.length+' Geister':names.join(' & '))
      msg.replaceChildren(title,back,sub)
    }else msg.replaceChildren(title,sub)
    msg.classList.toggle('winner',pause)
  }
  if(!$('rankings').hidden&&s.t%10<3)rankings()
}
function size(){
  if(!state||$('play').hidden)return
  const use=$('use'),anchor=innerWidth>650?$('list'):$('message')
  if(use.parentNode!==anchor.parentNode)anchor.before(use)
  const side=board.resize(state)
  $('field').style.setProperty('--side',side+'px')
  $('itemPanel').hidden=!side||state.mode==='hot'
  $('scorePanel').hidden=!side
  if(side){
    updateScores(state,id)
    updateGuide(own(),gearList(state,own()))
  }
}
new ResizeObserver(size).observe($('field'))
let shake
function hitFeedback(s,was){
  const p=own()
  if(!prefs.fx||party.watching||!p||was?.seed!==s.seed||was?.round!==s.round||$('play').hidden){
    shake?.cancel()
    shake=null
    return
  }
  // A last hit can arrive in the first pause snapshot. Ignore repeated events
  // and the historical events sent when reconnecting.
  if(!s.events.some(e=>e.kind==='hit'&&e.slot===p.slot&&e.t>was.t))return
  const strength=Math.min(9,$('board').clientWidth/s.w*.19)*(p.alive ? .6 : 1)
  const offsets=[[0,0],[-1,.5],[.86,-.72],[-.65,-.31],[.6,.56],[-.41,.2],[.29,-.34],[-.18,.12],[.1,0],[0,0]]
  shake?.cancel()
  shake=$('frame').animate(offsets.map(([x,y])=>({
    transform:'translate('+x*strength+'px,'+y*strength+'px)'
  })),{duration:p.alive?235:320,easing:'ease-out'})
}
function snapshot(s){
  const was=state
  state=s;received=performance.now()
  const changed=was?.phase!==s.phase||was?.round!==s.round||was?.seed!==s.seed
  const p=own()
  const gain=party.watching?undefined:localPickup(s,was,p)
  if(prefs.sound)audio(s,was,gain)
  const previous=was?.players.find(v=>v.id===id)
  if(changed||p?.alive!==previous?.alive||p?.slot!==previous?.slot||!!p?.ghost!==!!previous?.ghost){
    resetFeedback();clearPlant();clearGain()
  }else if(p)delay.acknowledge(p.seq)
  if(gain)showGain(gain)
  $('menu').hidden=s.phase!=='lobby'
  $('play').hidden=!['play','pause'].includes(s.phase)
  hitFeedback(s,was)
  if(!changed&&!party.watching&&s.phase==='play'){
    const now=own(),before=was.players.find(p=>p.id===id)
    if(now?.ghost&&!before?.ghost)note(now.returned?'Geist · nur noch werfen':'↔ Rand · ↕ Weite · '+party.keys.label(game,'bomb')+' wirft',2600)
    if(now?.alive&&before?.ghost)note('Wieder da!',1300)
  }
  if(changed){
    note('')
    $('modeRules').textContent=descriptions[s.mode]
    $('showdown').hidden=true
    for(const d of [$('catalog'),$('rules'),$('preferences')])d.close()
    $('rankings').hidden=true
    if(s.phase!=='finished')show.stop()
    size()
    if(s.phase==='play')command(false,true)
  }
  if(active()&&!changed&&was&&Math.floor(s.t/12)!==Math.floor(was.t/12)&&
    (direction()!==-1||own().dir!==-1))command(false,true)
  if(s.phase==='lobby')lobby()
  else if(s.phase==='finished')results()
  else hud()
}

function combined(set){return directionOf(Number(set.has('right'))-set.has('left'),Number(set.has('down'))-set.has('up'))}
function direction(){return padDir>=0?padDir:combined(new Set(keys.values()))}
function command(bomb=false,force=false,use=false){
  if(use&&!fastButton.hidden){fastButton.click();return}
  if(!active()||ws?.readyState!==1)return
  const dir=direction()
  if(!force&&!bomb&&!use&&dir===lastDir)return
  lastDir=dir
  send({type:'input',tick:state.t,round:state.round,seed:state.seed,seq:++seq,dir,bomb,use})
  if(state.t>=0)delay.sent(seq,performance.now())
  if(bomb&&own().alive&&state.t>=0&&!state.hot)waitForPlant()
}
function reset(){
  keys.clear();held.clear();padDir=-1;command(false,true)
}
function modal(){return document.querySelector('dialog[open]')||parent.document.querySelector('dialog[open]')}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||modal()||$('play').hidden)return
  const key=party.keys.action(game,e.code)
  if(!key)return
  e.preventDefault()
  if(e.repeat)return
  unlock()
  if(key==='ranks')toggle()
  else if(key==='bomb')command(true)
  else if(key==='use')command(false,false,true)
  else if(actions.includes(key)){keys.set(e.code,key);command()}
})
addEventListener('keyup',e=>{if(keys.delete(e.code))command()})
addEventListener('blur',reset)
addEventListener('lancade-keys',()=>{reset();controls();layout=null})
addEventListener('pointerdown',unlock)
$('use').onclick=()=>command(false,false,true)
function menuAction(key){
  const dialog=$('catalog').open?$('catalog'):document.querySelector('dialog[open]')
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
  if(pad&&document.hasFocus()&&!parent.document.querySelector('dialog[open]')){
    for(const [key,codes] of Object.entries(layout.bind)){
      if(!codes.some(i=>i<32?pad.buttons[i]?.pressed:(pad.axes[Math.floor((i-32)/2)]||0)*(i%2?1:-1)>.55))continue
      now.add(key)
      if(!held.has(key)){
        unlock()
        if(profile!==game)menuAction(key)
        else if(!modal()){
          if(key==='bomb')command(true)
          if(key==='use')command(false,false,true)
          if(key==='ranks')toggle()
        }
      }
    }
  }
  held=now
  const dir=profile===game&&!modal()?combined(now):-1
  if(dir!==padDir){padDir=dir;command()}
}
function frame(now){
  if(state){
    poll()
    if(!$('play').hidden){
      const hideLag=!delay.waiting(now)
      if(lag.hidden!==hideLag)lag.hidden=hideLag
      const ahead=Math.max(0,now-received)*RATE/1000*(state.fast?FAST_FORWARD:1)
      board.draw(state,id,Math.min(5,ahead),prefs,direction(),plantMark)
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
    if(m.type==='plantResult')plantResult(m)
    if(m.type==='error')note(m.message,2500)
  }
  socket.onclose=({code})=>{
    if(stopped||socket!==ws)return
    resetFeedback();clearPlant();clearGain()
    reset();$('start').disabled=true
    if(code>=4001&&code<=4004){note(code===4002?'In einem anderen Tab aktiv.':'Spiel geschlossen.');return}
    note('Verbindung unterbrochen · Verbinde erneut …')
    retry=setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close()})
await Promise.all([ready,animalsReady])
createCharacters()
$('sample').append(sampleGate())
setupGateDemo($('gateDemo'),$('gatePath'),motion,english)
const ghostHeart=icon('heart')
ghostHeart.removeAttribute('title')
$('ghostHeart').append(ghostHeart)
connect()
requestAnimationFrame(frame)

parent.PARTY?.tv?.(window,()=>({...state,detail:p=>{
  const rim=state.revenge?1:0
  return {canvas:$('board'),x:(p.x+rim)/(state.w+2*rim),y:(p.y+rim)/(state.h+2*rim),fraction:.46,title:p.name}
}}))
