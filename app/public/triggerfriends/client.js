import {rosterBots,botLevelValue} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {aim,pointerTarget,moveTarget,cameraWheel,cameraStep,cameraPitch,wheelSlot} from './camera.js'
import {mouseDirection} from './aim.js'
import {modes,teams,colors,elapsed,startProblem,standings,modeRules,livesOptions,waveDurations,zombieStrengths,zombieCounts,survivalRules} from './modes.js'
import {compare,arenas,levels,weapons,playerDamage,RATE,durations,goals,clamp} from './rules.js'
import {icon} from './field.js'
import {options,operation,missions,equipment,available,calls,shotPattern,rifle,utilities,shopOpen} from './operations.js'
import {assignment,starterOffers,repeatOrder} from './first-order.js'
import {tacticalRenderer,tacticalPreview} from './squad.js'
import {preview,renderer,face,ready,rack} from './board.js'
import {botLines} from './bot-lines.js'
import {sound,unlock,startSounds,stopSounds,volume} from './sound.js'

const $=id=>document.getElementById(id),game='triggerfriends',party=parent.PARTY
if(!party)location.replace('/')
const show=gameReport('Trigger Squad'),classic=renderer($('board')),squad=tacticalRenderer($('board'))
let board=classic
const tactical=()=>state?.mode>=3
const maps=()=>tactical()?missions(state.mode):arenas
const mapName=()=>maps()[state.arena][0]
let state,ws,id,seq=0,stopped=false,noticeTimer,retry,layout
const own=()=>state?.players.find(p=>p.id===id)
const host=()=>state?.hostId===id
const active=()=>state?.phase==='play'&&!party.watching&&own()?.alive
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const motion=mouseDirection()
const camera={scale:1,pitch:cameraPitch(),targetPitch:cameraPitch()}
const reduced=globalThis.LANcadeMotion
const prefs={mouseAim:1,sensitivity:100,gore:1,sound:55,missionHelp:1}
for(const k of Object.keys(prefs)){
  try{
    const v=localStorage.getItem('htf.'+k)
    if(v!==null&&Number.isInteger(+v))prefs[k]=k==='sensitivity'?clamp(+v,25,200):clamp(+v,0,k==='mouseAim'||k==='missionHelp'?1:k==='gore'?2:100)
  }catch{}
  $(k).value=prefs[k]
  $(k).oninput=()=>{
    prefs[k]=+$(k).value
    if(k==='sound')volume(prefs.sound)
    if(k==='mouseAim'){releaseMouse();controls()}
    if(k==='missionHelp')briefing()
    if(k==='sensitivity')$('gain').textContent=prefs.sensitivity+' %'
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
for(const [key,[,values]] of Object.entries(options)){
  const el=$(key)
  for(const n of values)el.add(new Option(!n?'Aus':key==='winTarget'?n:key==='switchAt'?'Nach Runde '+n:n+' s',String(n)))
  el.onchange=()=>send({type:key,value:+el.value})
}
const rifleCard=['Vorrücken','Kurze Feuerstöße','Streut im Dauerfeuer']
const cards={
  2:['Flanke','Präzise im Laufen','Ab 6 Feldern schwächer'],
  3:['Tür stürmen','Breiter Schrotfächer','Langsamer Folgeschuss'],
  4:rifleCard,14:rifleCard,
  5:['Distanz','Nach kurzem Halt präzise','Lange Schusspause'],
  19:['Deckungsfeuer','Stabil im Dauerfeuer','Träge beim Laufen'],
  6:['Schutz','100 Rüstung inkl. Helm'],7:['Entschärfen','Halbe Entschärfungszeit'],
  9:['Rauch','8 s Sichtschutz'],10:['Blitz','Kurzzeitig blenden'],21:['Brand','3 s Weg versperren']
}
function caption(title,body){
  const el=document.createElement('span'),strong=document.createElement('strong')
  strong.textContent=title
  el.append(strong,body)
  return el
}
// Both footprints show the first shot on the same angular scale.
function spreadDiagram(w){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.className='pattern';canvas.width=280;canvas.height=70
  for(const moving of [false,true]){
    const {spread}=shotPattern({a:0,moving},w)
    const x=moving?150:8,h=Math.tan(spread)*112
    c.fillStyle=moving?'#f8b461':'#b8d7c3'
    c.beginPath();c.moveTo(x,29);c.lineTo(x+112,29-h);c.lineTo(x+112,29+h);c.fill()
    c.font='18px Arial';c.textAlign='center';c.fillText(moving?'Laufen':'Stand',x+56,69)
  }
  canvas.setAttribute('aria-label','Streuung im Stand und im Laufen')
  return canvas
}
for(const [title,items] of [['Hauptwaffen',[2,3,4,14,5,19]],['Granaten · 1 Platz',utilities],['Ausrüstung',[6,7]]]){
  const group=document.createElement('section'),heading=document.createElement('h3')
  heading.textContent=title;group.append(heading)
  for(const k of items){
    const w=equipment[k],btn=document.createElement('button')
    const [role,good,bad]=cards[k]
    btn.dataset.order='buy'+k
    const amount=document.createElement('b');amount.textContent='$'+w.price
    btn.append(icon(k,true),caption(w.name,w.mag?role:good),amount)
    if(w.mag){
      const text=document.createElement('small')
      text.append(good,document.createElement('br'),bad)
      btn.append(spreadDiagram(w),text)
    }
    group.append(btn)
  }
  $('shopItems').append(group)
}
const offers=$('shopItems').querySelectorAll('button')
const detail=document.createElement('div')
detail.id='shopDetail'
$('shop').append(detail)
let offer,replaceButton
function clearReplacement(){
  if(replaceButton)replaceButton.removeAttribute('data-confirm')
  replaceButton=null
}
function equipped(p,k){
  return equipment[k].mag?p.guns[1]?.k===k:k===6?p.armor>=100:k===7?p.kit:p.utility.includes(k)
}
function inspectOffer(button){
  if(!button||button.hidden)return
  if(button!==replaceButton)clearReplacement()
  const p=own(),k=Number(button.dataset.order.slice(3)),w=equipment[k]
  const owned=equipped(p,k)
  const left=p.cash-w.price
  const name=document.createElement('strong'),stats=document.createElement('span'),cost=document.createElement('b')
  name.textContent=w.name
  const trade=utilities.includes(k)&&p.utility.length&&!owned
  stats.textContent=trade?equipment[p.utility[0]].name+' ersetzen · '+(button===replaceButton?'Zum Bestätigen erneut wählen':'Keine Erstattung'):
    w.mag?w.mag+' Schuss · '+(w.reload/RATE).toFixed(1).replace('.',',')+' s Nachladen · '+shotPattern({a:0},w).range+' Felder'+(!owned&&p.guns[1]?' · Ersetzt '+equipment[p.guns[1].k].name:''):cards[k][1]
  cost.textContent=owned?'Ausgerüstet':left<0?'Fehlen $'+(-left):'Rest $'+left
  cost.className=left<0&&!owned?'short':''
  detail.replaceChildren(icon(k,true),name,stats,cost)
  offer=button
}
for(const btn of offers){
  btn.addEventListener('pointerenter',()=>inspectOffer(btn))
  btn.addEventListener('focus',()=>inspectOffer(btn))
}
function shopping(on){
  clearReplacement()
  $('shop').hidden=!on
  if(on){releaseMouse();reset();$('shop').scrollTop=0}
}
function briefing(){
  const p=own(),show=tactical()&&p&&!party.watching
  $('assistLabel').hidden=!show
  $('briefing').hidden=!show||!prefs.missionHelp
  if(!show)return
  const keys=party.keys
  // Right mouse is reserved for zoom in tactical modes.
  const keyboard=keys.label(game,'combo').split(' / ').filter((_,i)=>keys.codes(game,'combo')[i]!=='Mouse2')
  prefs.useKey=[...keyboard,keys.padLabel(game,'combo')].filter(Boolean).join(' / ')||'F2 · Taste belegen'
  prefs.bindings={}
  for(const action of ['map','ranks','slot0','slot1','slot2','throw']){
    prefs.bindings[action]=keys.label(game,action).split(' / ')[0]||keys.padLabel(game,action)||'–'
  }
  prefs.shopKey=keys.label(game,'shop')
  $('leaveShop').textContent=(prefs.shopKey?prefs.shopKey+' · ':'')+'Schließen'
  if(state.phase==='lobby'){
    const role=p.team?'T':'CT'
    const en=document.documentElement.lang==='en'
    const key=prefs.useKey
    const order=state.mode===4
      ?p.team?'Guard both hostages and block the route to EVAC.':'Hold '+key+' near the hostages and escort both to the green EVAC circle at spawn.'
      :p.team?'Take the bomb to A or B. Hold '+key+' to plant or cover the carrier.':'Guard A and B. Hold '+key+' at the bomb to defuse it.'
    $('briefing').translate=false
    setText('briefing',role+'   /   '+(en?order:assignment(state,p,key)))
  }else if(shopOpen(state,p))showPackages(state,p)
}
function showPackages(s,p){
  $('starter').hidden=false
  $('shopOrder').hidden=!prefs.missionHelp
  const list=$('packages')
  list.replaceChildren()
  $('shopOrder').textContent=assignment(s,p,prefs.useKey)
  const quick=$('shop').querySelector('[data-order=quick]'),again=$('shop').querySelector('[data-order=rebuy]')
  const packages=starterOffers(s,p),repeat=repeatOrder(s,p)
  quick.disabled=!packages.length
  quick.textContent=packages.length?'Schnellkauf · $'+packages[0].price:'Schnellkauf'
  quick.title=packages[0]?.name||''
  again.disabled=!repeat
  again.textContent=repeat?'Wiederkauf · $'+repeat.price:'Wiederkauf'
  again.title=repeat?repeat.items.map(k=>equipment[k].name).join(' + '):'Kein passender letzter Kauf'
  if(p.starter){
    list.textContent='✓ Ausgerüstet · Du kannst weiter einzeln einkaufen.'
    return
  }
  for(const {name,items,price,action} of packages){
    const button=document.createElement('button'),cost=document.createElement('b')
    button.dataset.order=action
    cost.textContent='$'+price+' · Rest $'+(p.cash-price)
    button.append(icon(items[0],true),caption(name,items.map(k=>equipment[k].name).join(' + ')),cost)
    button.title=items.map(k=>cards[k][1]).join(' · ')
    button.setAttribute('aria-label',items.map(k=>equipment[k].name).join(' und ')+' für $'+price+' kaufen')
    list.append(button)
  }
  if(!list.children.length)list.textContent='Kein weiterer Kaufvorschlag'
}
$('shop').onclick=e=>{
  const order=e.target.closest('button')?.dataset.order
  if(order){
    if(e.detail>1&&e.target.closest('button')!==replaceButton)return
    const button=e.target.closest('button'),k=+order.slice(3),p=own()
    if(button.disabled)return
    if(utilities.includes(k)&&p.utility.length){
      if(button!==replaceButton){
        clearReplacement();replaceButton=button
        button.dataset.confirm='Ersetzen?'
        inspectOffer(button)
        return
      }
      command('replace:'+state.round+':'+p.utility[0]+':'+k,true)
    }else command(order,true)
    clearReplacement()
  }
  else if(e.target.id==='leaveShop')shopping(false)
  canvas.focus()
}
function squadHud(s,was){
  const p=own()
  if(s.stage!=='live'||!p?.alive)throwing=false
  if(s.stage==='buy'&&was?.round!==s.round){releaseMouse();reset();angle=p?.a||0}
  if(!shopOpen(s,p))shopping(false)
  else{
    const before=was?.players.find(q=>q.id===id),live=s.stage==='live'
    if(was?.round!==s.round||was.seed!==s.seed||was.stage!==s.stage)shopping(!live)
    const deadline=live?p.buyUntil:s.until
    setText('wallet',(p.role?'T':'CT')+'   $'+p.cash+'   ·   '+Math.ceil((deadline-s.t)/RATE)+' s')
    const update=was?.round!==s.round||was.seed!==s.seed||was.stage!==s.stage||before?.cash!==p.cash||
      before?.buyUntil!==p.buyUntil||before?.guns?.[1]?.k!==p.guns[1]?.k||before?.utility?.[0]!==p.utility[0]||before?.armor!==p.armor
    if(update){clearReplacement();showPackages(s,p)}
    $('teamKits').textContent=p.teamKits==null?'':'Kits im Team · '+p.teamKits
    for(const btn of offers){
      const k=+btn.dataset.order.slice(3)
      btn.hidden=k===7&&(s.mode!==3||p.role===1)||(k===4||k===14)&&k!==rifle(p.role)
      btn.disabled=!available(s,p,k,true)
      btn.querySelector('b').classList.toggle('short',p.cash<equipment[k].price&&!equipped(p,k))
    }
    if(update||!offer)inspectOffer(offer&&!offer.hidden?offer:[...offers].find(btn=>!btn.disabled)||offers[0])
  }
  canvas.style.cursor=p?.alive&&s.stage==='live'?'none':'auto'
  if(!$('rankings').hidden&&s.t%10===0)rankings()
  signals(s,p)
}
$('layout').onchange=()=>send({type:'layout',layout:+$('layout').value})
$('arenaChoice').onchange=()=>send({type:'arena',arena:+$('arenaChoice').value})
const clockText=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
$('balance').onclick=()=>send({type:'balance'})
$('friendlyFire').onchange=()=>send({type:'friendlyFire',value:+$('friendlyFire').checked})
$('teams').onchange=()=>send({type:'teams',value:+$('teams').value})
for(const [field,values,format] of [['mode',modes.keys(),n=>modes[n]],['lives',livesOptions,String],['duration',durations,clockText],['goal',goals,String],
  ['waveDuration',waveDurations,n=>n+' s'],['strength',zombieStrengths,n=>n+' %'],['zombieCount',zombieCounts,String]]){
  const el=$(field)
  for(const n of values)el.add(new Option(format(n),String(n)))
  el.onchange=()=>send({type:field,value:+el.value})
}
function limits(){
  const n=state.players.filter(p=>p.online).length
  const auto=modeRules(n)
  const target=modeRules(n,{teams:state.teams,duration:state.duration}).target
  const survival=survivalRules(n)
  $('waveDuration').options[0].text='Auto · '+survival.waveSeconds+' s'
  $('strength').options[0].text='Auto · '+survival.zombiePower+' %'
  $('zombieCount').options[0].text='Auto · '+survival.firstWave+' in Welle 1'
  $('survivalOptions').hidden=state.mode!==2
  $('roundOptions').hidden=state.mode!==0
  $('lives').parentElement.hidden=state.mode!==1
  $('teams').parentElement.hidden=state.mode>=2
  $('fireRule').hidden=!state.teamPlay&&state.mode!==2
  $('missionOptions').hidden=!tactical()
  $('arcadeGuide').hidden=tactical();$('tacticalGuide').hidden=!tactical()
  for(const k of Object.keys(options)){
    $(k).value=state[k];$(k).disabled=!host()
    $(k).parentElement.hidden=state.mode===4&&['plantTime','defuseTime','fuse'].includes(k)
  }
  $('balance').hidden=!host()||!state.teamPlay
  $('duration').options[0].text='Auto · '+clockText(auto.seconds)
  $('goal').options[0].text='Auto · '+target
  for(const k of ['duration','goal','mode','teams','friendlyFire','lives','waveDuration','strength','zombieCount']){
    if(k==='friendlyFire')$(k).checked=!!state[k]
    else $(k).value=String(state[k])
    $(k).disabled=!host()
  }
  const grouping=state.teamPlay?'Team Blau gegen Team Orange. ':'Jeder gegen jeden. '
  const objective=state.mode===2?'Ihr habt je ein Leben. '+(state.growHorde?
    'Jede Welle bringt mehr und stärkere Zombies.':'Alle '+state.waveSeconds+' Sekunden kommt eine neue Welle mit '+state.firstWave+(state.firstWave===1?' Zombie.':' Zombies.')):
    grouping+(state.mode===1?'Wer zuletzt übrig bleibt, gewinnt. Kein Zeitlimit.':
    'Die meisten Punkte gewinnen. '+(state.target?'Rundenende nach '+state.target+' Abschüssen pro '+(state.teamPlay?'Team.':'Spieler.'):'Es zählt nur die Zeit.'))
  const rule=state.teamPlay||state.mode===2?fireText(state):''
  const en=document.documentElement.lang==='en'
  $('objective').translate=false
  const group=state.teamPlay?'Blue vs Orange. ':'Free for all. '
  const detail=state.mode===2?(state.growHorde?'Each wave brings more and stronger zombies.':'Every '+state.waveSeconds+' seconds a new wave arrives. Zombies per wave · '+state.firstWave)
    :group+(state.mode===1?'No time limit. Lives per player · '+state.lives:state.target?'Kill target per '+(state.teamPlay?'team':'player')+' · '+state.target:'Play until time runs out.')
  $('objective').textContent=en?detail+(rule?friendlyFireHelp(state):''):objective+rule
  $('limitsText').translate=false
  $('limitsText').textContent=en?$('objective').textContent+' '+(state.mode===0?
    'Time limit '+clockText(state.seconds)+'. Kills earn one point, self-kills cost one. Fewer deaths break ties.':
    state.mode===1?'After your last life, you spectate.':
    'One life each. Strength changes zombie health, bite damage and speed. Survivors remain. Fixed waves keep the same size. Auto starts from the player and bot count and adds 20% of that starting value per wave, rounded to whole zombies. At most 120 spawn per wave and 54 can be active at once.'):
    objective+rule+' '+(state.mode===0?
    'Spielzeit '+clockText(state.seconds)+' Min. Ein Abschuss bringt einen Punkt, ein tödlicher Selbsttreffer kostet einen. Bei Gleichstand zählen weniger Tode.':
    state.mode===1?'Jeder startet mit '+state.lives+' Leben. Nach dem letzten Leben schaust du zu.':
    'Die Zombie-Stärke bestimmt Lebenspunkte, Bissschaden und Tempo. Überlebende Zombies bleiben. Eine feste Anzahl gilt für jede Welle. Auto zählt Spieler und Bots beim Start und erhöht die Anzahl je Welle um 20 % des Startwerts, gerundet auf ganze Zombies. Die Obergrenze liegt bei 120 neuen Zombies pro Welle und 54 gleichzeitig aktiven Gegnern.')
}
function friendlyFireHelp(s){
  return s.friendlyFire?' Friendly fire is on. Team kills earn no points.':' Friendly fire is off. Allies are protected.'
}
function fireText(s){
  return s.friendlyFire?' Friendly Fire an. Teamtreffer verursachen Schaden. Teamabschüsse bringen keine Punkte.':' Friendly Fire aus. Verbündete sind geschützt.'
}
function missionText(){
  const s=state
  const mission=s.mode===3?'T platziert die Bombe bei A oder B. CT verteidigt und entschärft.':'CT bringt beide Geiseln zu EVAC. T verteidigt bis zum Ablauf der Zeit.'
  $('objective').translate=false
  $('objective').textContent=document.documentElement.lang==='en'?
    (s.mode===3?'T plants at A or B. CT defends and defuses.':'CT escorts both hostages to EVAC. T defends until timeout.')+' Rounds needed · '+s.winTarget+friendlyFireHelp(s):
    mission+' '+s.winTarget+' Rundensiege zum Sieg.'+fireText(s)
  $('limitsText').translate=false
  $('tacticalGuide').translate=false
  if(document.documentElement.lang==='en'){
    $('limitsText').textContent=$('objective').textContent+' One life per round. Eliminate all enemies to win.'+
      (s.mode===3?' An active bomb must still be defused.':'')+' A red splash confirms a hit on a visible enemy.'
    $('tacticalGuide').textContent='Start with a pistol and knife. Buy individual items or a pack. Quick buy takes the first pack. Vest and helmet share 100 armour. Hold throw to preview and release to throw. You have one grenade slot. Survivors keep their gear. Switching sides resets cash to $800. Hold interact at the objective without moving or firing. '+
      (s.mode===3?'Plant in '+s.plantTime+' s. Defuse in '+s.defuseTime+' s or '+s.defuseTime/2+' s with a kit. A close call means at most one second to spare. Too late means time expires at or before completion. Walk over a dropped bomb to pick it up.':
        'Escort the hostages into the green circle at CT spawn. If their escort dies, they wait in place.')+
      ' Doors open automatically. You can shoot through windows. Smoke blocks vision. Running increases spread.'
    return
  }
  $('limitsText').textContent=mission+' Ein Leben pro Runde. Sind alle Gegner ausgeschaltet, gewinnt dein Team. '+(s.mode===3?'Eine aktive Bombe muss trotzdem entschärft werden.':'')+fireText(s)+' Ein blutroter Spritzer am Zielpunkt bestätigt deinen Treffer an einem sichtbaren Gegner.'
  $('tacticalGuide').textContent='Du startest mit Pistole und Messer. Wähle ein Paket oder kaufe einzeln. Der Schnellkauf nimmt das erste Paket. Weste und Helm teilen 100 Rüstung. Halte die Wurftaste für die Vorschau und lasse sie zum Werfen los. Du hast einen Granatenplatz. Überlebende behalten ihre Ausrüstung. Ein Seitenwechsel setzt das Startgeld auf $800 zurück. Halte die Interaktionstaste am Ziel, bleib stehen und schieße nicht. '+(s.mode===3?'Platzieren dauert '+s.plantTime+' s. Zum Entschärfen brauchst du '+s.defuseTime+' s, mit Kit '+s.defuseTime/2+' s. Bei „KNAPP“ bleibt höchstens eine Sekunde Reserve. Bei „ZU SPÄT“ endet die Zeit vor oder genau mit deiner Aktion. Laufe über eine verlorene Bombe, um sie aufzunehmen.':'Eskortiere die Geiseln bis zum grünen Kreis am CT-Start. Nach dem Tod der Begleitung warten sie am Ort.')+' Türen öffnen automatisch. Fenster lassen sich zerschießen. Rauch versperrt die Sicht. Beim Laufen streuen Schüsse stärker.'
}
function guide(){
  $('arsenal').replaceChildren()
  for(const [k,w] of weapons.entries()){
    const line=document.createElement('p'),title=document.createElement('b')
    title.textContent=w.name+' · '+w.type+' · '+(state.mode===2?w.damage:playerDamage(w.damage))+' Schaden · '+w.mag+' + '+(isFinite(w.stock)?w.stock:'∞')
    line.append(icon(k),title,document.createElement('br'),w.hint)
    $('arsenal').append(line)
  }
}
function controls(){
  briefing()
  const key=k=>party.keys.label(game,k)
  const en=document.documentElement.lang==='en'
  $('bindings').translate=false
  $('speedLabel').hidden=!prefs.mouseAim
  $('gain').textContent=prefs.sensitivity+' %'
  $('controls').textContent='Laufen mit '+['up','left','down','right'].map(key).join(' · ')+'. Zielen per '+(prefs.mouseAim?'freiem Fadenkreuz':'Mausbewegung')+', Pfeiltasten oder rechtem Stick. Feuer mit '+key('fire')+'.'
  if(tactical()){
    const actions=[['shop','Kaufen'],['bomb','Primärwaffe ablegen'],['swap','Wechsel'],['slot0','Pistole'],
      ['slot1','Primärwaffe'],['slot2','Messer'],['throw','Granate halten zum Zielen, loslassen zum Werfen'],
      ['reload','Nachladen'],['quiet','Schleichen'],['crouch','Ducken'],['ranks','Wertung'],['map','Karte']]
    const labels=['Buy','Drop primary','Switch','Pistol','Primary','Knife','Hold grenade to aim, release to throw','Reload','Sneak','Crouch','Scores','Map']
    $('bindings').textContent=en?[prefs.useKey+' Interact',...actions.map(([id],i)=>key(id)+' '+labels[i]),
      key('slide')+' also sneaks','Right click for sights'].join(' · '):[prefs.useKey+' Interaktion',...actions.map(([id,label])=>key(id)+' '+label),
      key('slide')+' ebenfalls schleichen','Rechtsklick Visier'].join(' · ')
    $('controls').textContent+=' '+prefs.useKey+' halten für Missionsaktionen. '+key('shop')+' öffnet den Shop, auch in den ersten 10 Sekunden in der eigenen Startzone. '+key('map')+' öffnet die Karte.'
    return
  }
  $('bindings').textContent=en?'Tap '+key('combo')+' to switch or use it while moving to slide. Switch '+key('swap')+', slide '+key('slide')+', reload '+key('reload')+', lock target '+key('lock')+'. Sneak '+key('quiet')+', throw grenade '+key('bomb')+', select '+['slot0','slot1','slot2'].map(key).join(' / ')+'. F2 changes bindings.':'Kombi '+key('combo')+' kurz zum Wechseln, mit Laufrichtung zum Rutschen. Wechsel '+key('swap')+', Rutschen '+key('slide')+', Nachladen '+key('reload')+', Ziel fixieren '+key('lock')+'. Schleichen '+key('quiet')+', Granate werfen '+key('bomb')+', Direktwahl '+['slot0','slot1','slot2'].map(key).join(' / ')+'. F2 ändert die Belegung.'
}
function lobby(){
  // Keep the usual support bots in co-op. Existing seats keep the host's choice.
  if($('difficulty').dataset.mode!==String(state.mode)){
    $('difficulty').value=state.mode===2?'1':'0'
    $('difficulty').dataset.mode=state.mode
  }
  const n=state.players.length
  limits()
  $('count').textContent=n+' / 12'
  $('botSetup').hidden=!host()
  rosterBots($('add'),{host:host(),players:state.players,isBot:p=>p.level!=null,
    clear:()=>send({type:'clearBots'}),remove:id=>send({type:'remove',id}),fill:$('fill')})
  const map=operation(state.mode,state.arena,n)
  const w=map.W
  const [name,hint]=maps()[state.arena]
  if($('arenaChoice').dataset.mode!==String(state.mode)){
    $('arenaChoice').replaceChildren(...maps().map(([name],i)=>new Option(name,String(i))))
    $('arenaChoice').dataset.mode=state.mode
  }
  $('layout').hidden=tactical()
  if(tactical())missionText()
  $('arenaChoice').value=String(state.arena)
  $('arenaChoice').disabled=!host()
  $('layout').value=String(state.layout||0);$('layout').disabled=!host()
  $('route').textContent=hint
  $('district').textContent=name.toUpperCase()+'   /   '+(state.mode===2?'1':'2')+'–12 SPIELER'
  $('arena').textContent=w+' × '+map.H+' Felder'
  const canvas=$('preview'),key=state.mode+'-'+w+'-'+state.arena+'-'+state.layout
  if(canvas.dataset.map!==key){
    if(tactical())tacticalPreview(canvas,state.mode,state.arena,n)
    else preview(canvas,n,state.arena,state.layout)
    canvas.dataset.map=key
  }
  $('start').hidden=!host()
  const problem=startProblem(state)
  $('start').disabled=!!problem
  $('wait').textContent=host()?problem:party.watching?'Du schaust zu.':'Warte auf den Host'
  const scroll=$('players').scrollTop
  $('players').replaceChildren()
  for(const p of state.players){
    const row=document.createElement('div'),b=document.createElement('b')
    row.className='line'+(id===p.id?' mine':'')
    const name=p.name+(id===p.id?' (du)':'')+(p.online?'':' · offline')
    b.textContent=name;b.title=calls[p.avatar]
    if(p.level==null)party.portrait(b,p.id)
    row.append(face(p.avatar,p.role??p.team),b)
    if(state.teamPlay){
      const team=document.createElement('select')
      team.className='team';team.setAttribute('aria-label','Team '+name)
      const labels=tactical()?['CT','T']:teams
      labels.forEach((v,i)=>team.add(new Option(v,String(i))))
      team.value=p.team;team.style.color=colors[p.team];team.disabled=!host()
      team.onchange=()=>send({type:'team',id:p.id,value:+team.value})
      row.append(team)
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
  $('players').scrollTop=scroll
  controls()
}

function results(){
  const coop=state.mode===2,last=state.mode===1,team=state.teamPlay
  const sides=standings(state)
  const unit=tactical()?'Runden':coop?'Sekunden':last?'Leben':'Punkte'
  const total=p=>sides.find(side=>side.team===p.team)
  const rows=state.players.map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':team?'Team '+teams[p.team]:levels[p.level],
    values:coop?[Math.floor((p.outAt??state.t)/RATE),p.kills,p.damage]:[last?p.lives:p.score,p.kills,p.deaths],
    amount:tactical()?p.score:coop?Math.floor(state.t/RATE):last?(team?total(p)?.lives:p.lives):(team?total(p)?.score:p.score),
    detail:coop?elapsed(p.outAt??state.t)+' überlebt · '+p.kills+' Zombies':p.kills+' Abschüsse · '+p.deaths+' Tode',
    icon:()=>face(p.avatar,p.role??p.team)})).sort((a,b)=>(a.rank??99)-(b.rank??99))
  const series=state.wins?'Seriensiege · '+state.players
    .map((p,i)=>({name:p.name,wins:state.wins[i],own:p.id===id}))
    .filter(p=>p.wins||p.own).sort((a,b)=>b.wins-a.wins)
    .map(p=>p.name+' '+p.wins).join('  /  '):''
  show.present({rows,report:state.report,host:host(),session:state.session,canAdvance:!party.watching,send,
    columns:coop?['Sekunden','Zombies','Schaden']:[unit,'Abschüsse','Tode'],unit,meta:modes[state.mode]+' · '+mapName()+(coop?' · '+state.waveSeconds+' s · '+state.zombiePower+' % · '+(state.growHorde?'ab ':'')+state.firstWave+(state.firstWave===1?' Zombie':' Zombies'):''),
    again:host()&&(()=>send({type:'start',seed:state.seed})),againLabel:'Revanche',
    back:host()?()=>send({type:'lobby'}):()=>party.back(),
    summary:()=>tactical()?{label:'Match',name:state.verdict,info:state.reason}:coop?{name:'Welle '+state.wave,label:'Gemeinsam überlebt',info:state.verdict}:
      team?{label:'Teamwertung',name:state.verdict.split(' · ')[0],info:sides.map(v=>teams[v.team]+' '+(last?v.lives:v.score)).join(' · ')}:{info:state.verdict},
    description:tactical()?'Rundensiege zählen für das gesamte Team.':coop?'Die Zeit des letzten Überlebenden zählt für alle.':last?'Wer zuletzt ausscheidet, steht weiter oben.':(team?'Es zählt die Summe im Team. ':'')+'Abschüsse minus tödliche Selbsttreffer. Bei Gleichstand gewinnen weniger Tode.',
    onStep:({done})=>{
      const extra=show.extra
      extra.hidden=!done||!series
      if(!extra.hidden){
        const lines=[...(state.recap||[]),series]
        extra.replaceChildren(...lines.map(line=>{
          const el=document.createElement('div')
          el.textContent=line
          return el
        }))
      }
    },
    stats:box=>{
      for(const line of [state.verdict,...(state.recap||[]),series].filter(Boolean)){
        const p=document.createElement('p');p.textContent=line;box.append(p)
      }
      if(tactical()){
        box.append(statistics(['Platz','Name','Runden','Abschüsse','Tode','Missionen','Schaden'],rows.map(p=>({values:[p.rank,p.name,p.score,p.kills,p.deaths,p.missions,p.damage]}))))
        return
      }
      box.append(statistics(['Platz','Name','Punkte','Abschüsse','Tode','Selbst','Abpraller','Schaden','Rutschen'],
      rows.map(p=>({values:[p.rank,p.name,p.score,p.kills,p.deaths,p.self,p.ricochets,p.damage,p.slides]}))))}})
}
function squadRankings(){
  const list=$('rankings')
  list.replaceChildren()
  function row(tag,...cells){
    const line=document.createElement(tag)
    for(const value of cells){
      const cell=document.createElement('span')
      cell.textContent=value;line.append(cell)
    }
    list.append(line)
    return line
  }
  row('header',mapName()+'   /   Runde '+state.round,'Status','Ziele','Kills','Tode')
  for(const role of [0,1]){
    const roster=state.players.filter(q=>q.role===role).sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths)
    if(!roster.length)continue
    const heading=row('strong',role?'Terroristen':'Counter-Terroristen',state.score[roster[0].team]+' R.')
    heading.style.color=role?'#ffae79':'#9ed0ff'
    for(const p of roster){
      const line=row('div',p.name,p.dnf?'Aus':p.alive?'Aktiv':'Tot',p.missions,p.kills,p.deaths)
      line.classList.toggle('out',!p.alive)
      line.classList.toggle('local',p.id===id)
    }
  }
}
function rankings(){
  if(tactical())return squadRankings()
  $('rankings').replaceChildren(state.mode===2?'Zombies · Zeit':state.mode===1?'Leben · Abschüsse':'Punkte · Tode')
  const active=standings(state).flatMap(side=>side.members.sort(compare))
  for(const p of [...active,...state.players.filter(p=>p.dnf)]){
    const row=document.createElement('div'),name=document.createElement('span')
    name.textContent=(state.teamPlay?teams[p.team]+' · ':'')+p.name
    if(state.teamPlay)name.style.color=colors[p.team]
    row.append(face(p.avatar,p.role??p.team),name,p.dnf?'Aufgegeben':state.mode===2?p.kills+' · '+elapsed(p.outAt??state.t):
      state.mode===1?p.lives+' · '+p.kills:p.score+' · '+p.deaths)
    $('rankings').append(row)
  }
}
function toggle(){if(!$('play').hidden){$('rankings').hidden=!$('rankings').hidden;if(!$('rankings').hidden)rankings()}}
$('list').onclick=$('rankings').onclick=toggle
let rackKey,lastTop,lastNoise=0,lastPickup=0
let soundTimer
function signals(s,p){
  for(const [key,,type,pan,band,wall] of s.cues||[]){
    if(key<=lastNoise)continue
    lastNoise=key
    if(prefs.sound||!band)continue
    const name=({step:'Schritte',shot:'Schuss',door:'Tür',slide:'Rutschen',burst:'Explosion',break:'Splitter',load:'Nachladen',snap:'Falle',close:'Tür',glass:'Glas',throw:'Granate',plant:'Platzieren',disarm:'Entschärfen',explosion:'Explosion',hit:'Treffer',stab:'Treffer',helmet:'Helm',armor:'Rüstung',out:'Abschuss'})[type]||'Geräusch'
    const el=$('signal')
    el.textContent=(pan<0?'◀ ':pan>0?'▶ ':'◆ ')+name+(wall?' · gedämpft':band===1?' · nah':' · fern')
    el.hidden=false;clearTimeout(soundTimer);soundTimer=setTimeout(()=>el.hidden=true,620)
  }
  const k=p?.bag?.[p.newGun]?.[0]
  if(k!==lastPickup){lastPickup=k
    $('pickup').hidden=!k
    if(k)$('pickup').textContent=weapons[k].name+' ziehen · '+party.keys.label(game,'swap')
  }
  if(!p?.alive||prefs.sound)$('signal').hidden=true
}
function setText(id,value){
  const el=$(id)
  if(el.textContent!==value)el.textContent=value
}
function hud(){
  const s=state,p=own(),left=Math.ceil(s.seconds-Math.max(s.t,0)/RATE)
  setText('clock',s.mode?elapsed(s.t):clockText(left))
  $('clock').classList.toggle('final',!s.mode&&left<=20)
  const life=s.mode===1?p?.lives+' Leben':s.mode===2?p?.kills+' Zombies':p?.score+' P.'
  const watching=s.players.find(v=>v.id===s.watching)
  setText('health',p?.outAt!=null?'Ausgeschieden':p?(s.teamPlay?teams[p.team]+' · ':'')+'♥ '+(p.hp||0)+' · '+life+(s.friendlyFire?' · FF AN':''):'Zuschauen')
  $('health').style.color=s.teamPlay&&p?colors[p.team]:''
  if(s.mode===2){
    const alive=s.players.filter(v=>v.lives&&!v.dnf).length
    const remaining=s.waveSeconds-Math.floor(Math.max(0,s.t)/RATE)%s.waveSeconds
    setText('leader','Welle '+s.wave+' · noch '+remaining+' s\n'+alive+'/'+s.players.length+' aktiv · '+s.players.reduce((n,v)=>n+v.kills,0)+' Zombies')
    if(s.wave!==lastTop&&s.wave>1)note('Welle '+s.wave+' · '+s.waveSize+(s.waveSize===1?' neuer Zombie':' neue Zombies'),1400)
    lastTop=s.wave
  }else if(s.teamPlay){
    const sides=standings(s).sort((a,b)=>a.team-b.team)
    const line=sides.map(side=>teams[side.team]+' '+(s.mode?side.lives:side.score)).join('  ·  ')
    setText('leader',line+'\n'+(s.mode?'Verbleibende Leben':s.target?'Abschüsse '+sides.map(v=>v.kills).join(' : ')+' / '+s.target:'Teampunkte'))
  }else if(s.mode===1){
    setText('leader','Last Tail Standing\n'+s.players.filter(v=>v.lives&&!v.dnf).length+' im Spiel')
  }else deathmatchHud(s,p,left)
  signals(s,p)
  const [k,n,r]=p?.bag?.[p.index]||[]
  $('rack').hidden=!p?.alive
  if(p?.alive){
    const key=p.index+':'+p.bag.map(g=>g[0]).join()
    if(key!==rackKey){rack($('rack'),p);rackKey=key}
  }
  setText('load',p?.alive?weapons[k].name+' · '+weapons[k].type+'  '+(p.loading>s.t?'↻ '+((p.loading-s.t)/60).toFixed(1)+' s':n+' / '+(r<0?'∞':r)):watching?'Du folgst '+watching.name:mapName())
  const msg=$('message')
  msg.hidden=s.t>=0&&(!p||p.alive||p.outAt!=null)
  if(!msg.hidden)msg.textContent=s.t<0?(p?calls[p.avatar]+' · ':'')+Math.ceil(-s.t/60):'Zurück in '+Math.max(0,(p.revive-s.t)/60).toFixed(1)+' s'
  if(!msg.hidden&&!p?.alive&&p?.cause){
    const w=weapons[p.cause.k]
    msg.textContent=(p.cause.self?'Selbsttreffer · ':p.cause.friendly?'Teamtreffer · ':'')+w.name+(p.cause.bounce?' · Abpraller':'')+'\n'+w.hint+'\n'+msg.textContent
  }
  if(!$('rankings').hidden&&s.t%10===0)rankings()
}
function deathmatchHud(s,p,left){
  const ranked=s.players.filter(v=>!v.dnf).sort(compare),leader=ranked[0]
  const top=ranked.filter(v=>compare(v,leader)===0)
  const title=top.length>1?'Gleichstand':leader?.name.slice(0,14)
  const topKey=top.map(v=>v.id).join(',')
  if(lastTop&&topKey!==lastTop&&s.t>0)note(top.length>1?'Gleichstand an der Spitze':title+' führt',1100)
  lastTop=topKey
  const gap=left<=20&&p&&leader?(top.includes(p)?' · Platz 1':leader.score===p.score?' · Punktgleich':' · '+(leader.score-p.score)+' P. zurück'):''
  const kills=Math.max(0,...ranked.map(v=>v.kills))
  setText('leader',leader?title+' · '+leader.score+' P.'+gap+'\n'+(s.target?'Abschusslimit '+kills+'/'+s.target:'Ohne Abschusslimit'):'')
}
function size(){
  if(!state||$('play').hidden)return
  board.resize()
}
new ResizeObserver(size).observe($('field'))
// The server repeats a short subtitle across snapshots. Play it only once.
let lastBotCall
function teamRadio(s){
  const line=s.botCall
  const el=$('botCall')
  el.hidden=!line
  if(!line||line.at===lastBotCall)return
  lastBotCall=line.at
  const bot=s.players.find(p=>p.id===line.id)
  if(!bot||!botLines[line.key]){el.hidden=true;return}
  el.textContent='◉  '+bot.name+'  ·  '+botLines[line.key][1]
  if(s.t-line.at<25)sound('bot',line.key,{sound:prefs.sound,voiceIndex:bot.avatar})
}
let firstPlay=true
function snapshot(s){
  const was=state
  state=s
  if(!was||was.mode!==s.mode)guide()
  if(was?.phase==='play'&&(s.phase!=='play'||(board===squad)!==tactical()))board.release()
  board=tactical()?squad:classic
  $('play').classList.toggle('mission',tactical())
  const changed=was?.phase!==s.phase||was?.seed!==s.seed
  if(changed){
    if(s.phase==='play')briefing()
    if(s.phase!=='play'){stopSounds();releaseMouse();shopping(false)}
    else startSounds(mapName(),prefs)
    $('message').hidden=true
    lastBotCall=null;$('botCall').hidden=true
    $('menu').hidden=s.phase!=='lobby'
    $('play').hidden=s.phase!=='play'
    for(const d of [$('rules'),$('preferences')])d.close()
    $('rankings').hidden=true
    if(s.phase!=='finished')show.stop()
    size()
    if(s.phase==='play'){
      $('board').style.cursor=own()?'none':'auto'
      $('board').setAttribute('aria-label',mapName())
      lastTop=null;lastNoise=0;lastPickup=0;$('pickup').hidden=$('signal').hidden=true;note('')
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
    if(own()?.outAt!=null){
      canvas.style.cursor='auto'
    }
    if(own()?.outAt!=null&&was?.players.find(v=>v.id===id)?.alive){
      releaseMouse();reset()
      note(own().cause?.bite?'Von Zombies erwischt':'Ausgeschieden',1500)
    }
    if(tactical())squadHud(s,was)
    else hud()
    if(!was?.players.find(v=>v.id===id)?.alive&&active()){angle=own().a;motion.reset()}
    // Resend held controls on the first live snapshot. Buy-phase input expires
    // at this boundary, and unchanged controls would otherwise wait up to 135 ms.
    if(tactical()&&s.stage==='live'&&was?.stage==='buy'&&!modal())command('',true)
    board.accept(s,id,prefs,sound)
    teamRadio(s)
  }
}

const keys=new Map()
let throwing=false,angle=0,locked=false,cursor=null,held=new Set(),axes={},combo=false,last='',sent=0
function modal(){return document.querySelector('dialog[open]')||parent.document.querySelector('dialog[open]')}
function value(key){
  if(tactical()&&state.stage==='live'&&!$('shop').hidden)return 0
  return Math.max(axes[key]||0,[...keys.values()].includes(key)?1:0)
}
function command(action='',force=false){
  if(!active()||!ws)return
  let x=value('right')-value('left'),y=value('down')-value('up')
  const ax=value('aimR')-value('aimL'),ay=value('aimD')-value('aimU')
  if(!locked){
    if(ax||ay){angle=Math.atan2(ay,ax);cursor=null}
    else if(cursor)angle=aim(cursor,angle)
  }
  if(!tactical()&&combo&&(x||y)){action='slide';combo=false}
  const fire=!!value('fire'),quiet=!!value('quiet')||tactical()&&!!value('slide')
  const use=!!(value('use')||value('combo')),zoom=!!(value('zoom')||value('lock')),crouch=!!value('crouch')
  const a=Math.round(angle*1000)/1000,now=performance.now(),next=[x,y,a,fire,quiet,use,zoom,crouch].join()
  if(!force&&!action&&(now-sent<12||next===last&&now-sent<135))return
  last=next;sent=now
  const throwRange=action==='throw'?grenadeDistance():undefined
  send({type:'input',throwRange,tick:state.t,seed:state.seed,seq:++seq,x,y,a,fire,quiet,use,zoom,crouch,action,cameraScale:camera.scale,pitch:camera.targetPitch})
}
function grenadeDistance(){
  if(!cursor)return 7.5
  const width=squad.width()*(own().zoom?.71:1)/camera.scale
  return width*Math.hypot(cursor.x-.5,(cursor.y-.5)/2)
}
function reset(){
  throwing=false
  keys.clear();held.clear();axes={};combo=false;cursor=null;motion.reset()
  command('',true)
}
function press(key){
  unlock()
  if(key==='ranks')return toggle()
  if(tactical()){
    if(key==='shop'&&shopOpen(state,own()))return shopping($('shop').hidden)
    if(state.stage==='live'&&!$('shop').hidden&&key!=='quick')return
    if(key==='throw'){
      throwing=state.stage==='live'&&!!own()?.utility?.length
      return
    }
    if(key==='bomb')key='drop'
    if(key==='quick'&&shopOpen(state,own())){
      if(!$('shop').hidden)$('shop').querySelector('[data-order=quick]').click()
      return
    }
    command(['swap','reload','slot0','slot1','slot2','drop','quick'].includes(key)?key:'',true)
    return
  }
  if(key==='lock'){locked=!locked;motion.reset()}
  if(key==='combo')combo=true
  command(['swap','slide','reload','bomb','slot0','slot1','slot2'].includes(key)?key:'',true)
}
function release(key){
  if(key==='throw'&&throwing){
    throwing=false
    if(!modal()&&tactical()&&state.stage==='live')command('throw',true)
    return
  }
  if(key==='combo'&&combo){combo=false;command('swap')}
  else command('',true)
}
function down(code,e){
  if(modal()||$('play').hidden)return
  const missionKeys={Mouse2:'zoom'}
  const key=tactical()&&missionKeys[code]||party.keys.action(game,code)
  if(!key)return
  if(tactical()&&state.stage==='live'&&!$('shop').hidden&&key!=='shop'&&key!=='quick')return
  e.preventDefault()
  if(keys.has(code)||e.repeat)return
  keys.set(code,key);press(key)
}
function up(code){
  const key=keys.get(code)
  if(keys.delete(code))release(key)
}
addEventListener('keydown',e=>{if(!e.metaKey&&(!e.ctrlKey||tactical())&&!e.altKey)down(e.code,e)})
addEventListener('keyup',e=>up(e.code))
addEventListener('blur',()=>{releaseMouse();reset()})
addEventListener('lancade-keys',()=>{reset();controls();layout=null})
addEventListener('pointerdown',unlock)
function releaseMouse(){
  motion.reset();cursor=null
  if(document.pointerLockElement===$('board'))document.exitPointerLock()
}
document.addEventListener('pointerlockchange',()=>{
  motion.reset()
  if(!document.pointerLockElement){
    for(const code of [...keys.keys()])if(code.startsWith('Mouse'))up(code)
  }else if(state?.phase!=='play'||modal())releaseMouse()
})
function mouse(e){
  if(e.pointerType==='touch'||modal()||!active()||locked)return
  if(prefs.mouseAim){
    const rect=canvas.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    if(document.pointerLockElement===canvas){
      if(!e.movementX&&!e.movementY)return
      cursor=moveTarget(cursor||board.fallback(angle),rect,e.movementX,e.movementY,prefs.sensitivity/100)
    }else cursor=pointerTarget(rect,e.clientX,e.clientY)
    return
  }
  const a=motion.move(e.movementX,e.movementY,e.timeStamp)
  if(a!=null){angle=a;cursor=null}
}
const canvas=$('board')
canvas.addEventListener('wheel',e=>{
  if(modal()||$('play').hidden||!$('shop').hidden||e.metaKey)return
  e.preventDefault()
  if(!e.shiftKey&&!e.ctrlKey){
    if(!active()||tactical()&&state.stage!=='live')return
    const slot=wheelSlot(own(),e.deltaY)
    if(slot)command(slot,true)
    return
  }
  cameraWheel(camera,e,canvas.clientHeight)
  note(e.shiftKey?'Kameraneigung · '+Math.round(camera.targetPitch)+'°':'Kamera · '+Math.round(camera.scale*100)+' %',850)
  command('',true)
},{passive:false})
// Pointer Lock delivers mousemove even in browsers that suppress pointermove.
canvas.onpointermove=e=>{if(!document.pointerLockElement)mouse(e)}
canvas.onmousemove=e=>{if(document.pointerLockElement===canvas)mouse(e)}
canvas.onpointerdown=e=>{
  if(e.pointerType==='touch'||modal())return
  if(prefs.mouseAim)mouse(e)
  if(!document.pointerLockElement){
    canvas.setPointerCapture(e.pointerId)
    if(active()&&e.button===0&&canvas.requestPointerLock){
      try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
    }
  }
  down('Mouse'+e.button,e)
}
addEventListener('keydown',e=>{if(e.key==='Escape')releaseMouse()})
addEventListener('pointerup',e=>{if(e.pointerType!=='touch')up('Mouse'+e.button)})
$('board').onpointercancel=reset
$('board').oncontextmenu=e=>e.preventDefault()
$('ammo').onpointerdown=e=>{e.preventDefault();command('reload')}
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

function shopFocus(key){
  const sections=[$('packages'),...$('shopItems').children,$('shop').firstElementChild]
  const rows=sections.map(el=>[...el.querySelectorAll('button:enabled:not([hidden])')]).filter(v=>v.length)
  const row=Math.max(0,rows.findIndex(items=>items.includes(document.activeElement)))
  const col=Math.max(0,rows[row].indexOf(document.activeElement))
  const dy=key==='up'?-1:key==='down'?1:0
  const dx=key==='left'?-1:key==='right'?1:0
  const next=rows[(row+dy+rows.length)%rows.length]
  next[dy?Math.min(col,next.length-1):(col+dx+next.length)%next.length].focus()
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
      else if(!$('shop').hidden&&['left','right','up','down'].includes(key))shopFocus(key)
      else if(key==='quick'&&!$('shop').hidden&&document.activeElement?.matches('#shop button:enabled')){
        document.activeElement.click()
      }
      else if(key==='bomb'&&!$('shop').hidden)shopping(false)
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
      cameraStep(camera,now,reduced.matches)
      prefs.cameraScale=camera.scale
      prefs.tilt=camera.pitch*Math.PI/180
      const view=tvTarget!=null?{...state,watching:tvTarget}:state
      const next=board.prepare(view,id,now,camera.scale)
      if(modal()){if(!paused){releaseMouse();reset()}paused=true}
      else {paused=false;command()}
      prefs.throwing=throwing
      board.draw(view,id,next,prefs,angle,locked,cursor,!!value('map'))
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
    stopSounds();releaseMouse();reset();$('start').disabled=true
    if(code>=4001&&code<=4004){note(code===4002?'In einem anderen Tab aktiv.':'Spiel geschlossen.');return}
    note('Verbindung unterbrochen · Verbinde erneut …')
    retry=setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopSounds();releaseMouse();stopped=true;clearTimeout(retry);ws?.close()})
await ready
controls()
connect()
requestAnimationFrame(frame)

let tvTarget
parent.PARTY?.tv?.(window,()=>state,p=>{tvTarget=p.id})
