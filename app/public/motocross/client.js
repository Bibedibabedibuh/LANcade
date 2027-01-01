import {botLevels as levels} from '../bot-levels.js'
import {botControls,botLevelValue} from '../bot-controls.js'
import {ceremony,statistics} from '../ceremony.js'
import {LENGTH,score,compare,modes,designs,multiplier,snowballs,iceFields,springs,ramps,section,gust,sweepDuration,startMark,startWindow,
  water,target,crevasses} from './physics.js'
import {createScene,riderColor} from './scene.js'
import {bikeAudio} from './audio.js'
import {boostStarted,nitroHint,interpolateRider,landingZoneText,tunnelSpeed,tunnelLimit} from './feedback.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
const node=(tag,value='')=>{const el=document.createElement(tag);el.textContent=value;return el}
const scene=createScene($('race')),audio=bikeAudio($('audio')),podium=ceremony('Mini Motocross')
const actions={gas:'Gas',brake:'Bremse',back:'Zurücklehnen',forward:'Vorlehnen',nitro:'Nitro'}
const goals={
  classic:'Wer zuerst im Ziel ist, gewinnt. Nutze Tricks für Nitro und schnellere Landungen.',
  freestyle:'Sammle in 90 Sekunden die meisten Punkte. Nach dem Ziel geht es direkt weiter. Titel zählen mit.',
  elimination:'Erreicht die Spitze eine markierte Flagge, scheidet der Letzte aus. Bei Gleichstand bleiben beide im Rennen.',
  sudden:'Erreiche 10 m in 6 Sekunden. Der erste Sturz beendet deine Fahrt. Gewinne im Ziel oder bleib als Letzter auf dem Bike.'
}
for(const option of $('raceMode').options)option.dataset.tip=goals[option.value]
function previewRace(){
  const view=$('racePreview')
  if(view&&state?.phase==='lobby')scene.previewRace(view,party.playerColor(party.id),document.documentElement.lang==='en'?'You':'Du')
}
window.addEventListener('lancadepersonalchange',previewRace)
let replay=[],photoEnd=0
let sweep
const disasters={
  alpine:['Lawine','Avalanche','Von der Lawine erfasst','Caught in the avalanche'],
  forest:['Erdrutsch','Landslide','Im Erdrutsch verschüttet','Buried in the landslide'],
  desert:['Sandsturm','Sandstorm','Vom Sandsturm verschluckt','Lost in the sandstorm'],
  canyon:['Felssturz','Rockslide','Von Felsen verschüttet','Buried in the rockslide'],
  city:['Stadteinsturz','City collapse','Unter Trümmern begraben','Buried under rubble']
}
const disasterLabel=(end=false)=>disasters[state.design][(end?2:0)+(document.documentElement.lang==='en'?1:0)]
const format=s=>s==null?'–':s.toFixed(2).replace('.',document.documentElement.lang==='en'?'.':',')+' s'
let ws,id,state,previous,received=0,stopped=false,watch=false,retry,noticeTimer,follow,signalUntil=0
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const host=()=>!watch&&state?.hostId===id
const mine=()=>state?.players.find(p=>p.id===id)
const racing=()=>state?.phase==='countdown'||state?.phase==='running'
const viewing=()=>watch||!mine()||mine().finish!=null||mine().dnf||mine().out!=null
const focus=()=>state.players.find(p=>p.id===follow)||mine()||state.players[0]
const sorted=()=>state.players.slice().sort((a,b)=>a.rank-b.rank)
function notice(msg,delay=0){
  clearTimeout(noticeTimer)
  text($('notice'),msg)
  $('notice').hidden=!msg
  if(delay)noticeTimer=setTimeout(()=>notice(''),delay)
}

function ready(){
  if(state?.phase!=='lobby')return
  const alone=state.mode==='elimination'&&state.players.filter(p=>p.online).length<2
  $('start').hidden=!host()
  $('start').disabled=alone||!host()||!party.ready?.all||ws?.readyState!==1
  text($('waiting'),watch?'Du schaust zu':alone?'Elimination braucht mindestens zwei Fahrer.':!party.ready?.all?'Warte, bis alle bereit sind.':host()?'':'Warte auf den Host')
}
let padActive=false
function boostBinding(gamepad){
  padActive=gamepad
  const label=gamepad?party.keys.padLabel('motocross','nitro'):party.keys.label('motocross','nitro')
  text($('boostKey'),gamepad?label:label.split(' / ')[0])
}
function bindings(){
  boostBinding(padActive)
  $('controls').replaceChildren(...Object.entries(actions).map(([k,label])=>{
    const item=node('span')
    item.append(node('kbd',party.keys.label('motocross',k)),' ',node('span',label))
    item.title=party.keys.padLabel('motocross',k)
    return item
  }))
}
$('bindings').onclick=()=>party.openKeys()
for(const [id,title] of Object.entries(designs))$('trackDesign').add(new Option(title,id))
$('trackDesign').add(new Option('Zufällig','random'))
$('trackDesign').onchange=()=>{
  if(host())send({type:'design',design:$('trackDesign').value,round:state.round})
}
$('pursuit').onchange=()=>{
  if(host())send({type:'pursuit',pursuit:$('pursuit').value,round:state.round})
}
$('raceMode').onchange=()=>{
  if(host()&&state.phase==='lobby'){
    const mode=$('raceMode').value
    // Presets apply mode and pursuit synchronously, before the next snapshot.
    $('pursuit').value=state.pursuitByMode[mode]
    text($('objective'),goals[mode])
    send({type:'mode',mode,round:state.round})
  }
}
$('start').onclick=()=>{
  if(host()&&!$('start').disabled&&state.phase==='lobby')send({type:'start',round:state.round})
}
window.addEventListener('partyreadychange',ready)
function changeBot(action,botId,level=Number($('level').value)){
  if(host()&&state.phase==='lobby')send({type:'bot',round:state.round,action,id:botId,level})
}
function menu(){
  const {players}=state
  $('raceMode').disabled=!host()
  $('pursuit').disabled=!host()
  $('pursuit').value=state.pursuit
  $('trackDesign').disabled=!host()
  $('trackDesign').value=state.design
  $('raceMode').value=state.mode
  text($('objective'),goals[state.mode])
  text($('count'),players.length+' / 12')
  $('roster').replaceChildren(...players.map(p=>{
    const row=node('div'),name=node('span',p.name)
    row.className='seat'+(p.id===id?' me':'')
    name.translate=false
    row.append(name)
    if(p.bot==null)party.portrait(name,p.id)
    if(p.bot!=null&&host()){
      const level=$('level').cloneNode(true)
      level.removeAttribute('id')
      level.setAttribute('aria-label','Bot-Stärke für '+p.name)
      level.value=String(p.bot)
      level.onchange=()=>changeBot('level',p.id,Number(level.value))
      const remove=node('button','×')
      remove.type='button'
      remove.onclick=()=>changeBot('remove',p.id)
      row.append(level,remove)
    }else if(p.bot!=null)row.append(botLevelValue(levels[p.bot]))
    else if(!p.online||p.id===id){
      row.append(node('small',!p.online?'Offline':'Du'))
    }
    return row
  }))
  const count=players.filter(p=>p.bot!=null).length
  $('bots').hidden=!host()
  botControls($('botBar'),{host:host(),count,limit:12-players.length+count,onChange:changeBot})
  bindings()
  ready()
}
const gapLabel=()=>document.documentElement.lang==='en'?'Glacier gap':'Gletscherspalte'
const crashTips={
  get crevasse(){return [gapLabel(),document.documentElement.lang==='en'?'More speed or air boost':'Mehr Anlauf oder Luftboost']},
  ceiling:['Tunneldecke getroffen','Vor der Rampe abbremsen'],
  obstacle:['Hindernis getroffen','△ Mehr Anlauf nehmen'],
  spin:['Drehung zu schnell','↻ Früher loslassen'],
  angle:['Landewinkel zu steil','∠ Parallel zum Hang landen']
}
const tipsEnabled=()=>globalThis.lcPersonal?.crashTips!==false
let crashNotice=null
function crashSignal(p,label){
  const tip=p.id===id&&tipsEnabled()&&p.crashOccurrence<=2&&crashTips[p.crashCause]
  signal(tip?label+' · '+tip[1]:label,tip?1350:1100,true)
  if(p.out==null)crashNotice={id:p.id,until:signalUntil,advice:tip?.[1]}
}
function outcome(p){
  if(p.swept)return disasterLabel()+' · '+Math.floor(p.furthest)+' m'
  if(p.noStart)return 'Nicht gestartet'
  if(p.dnf)return 'Nicht im Ziel'
  if(p.out!=null)return 'KO · '+format(p.elapsed)
  return p.survived?'Überlebt':format(p.finish??p.elapsed)
}
function report(){
  const {players,mode,report:timing}=state
  const free=mode==='freestyle'
  function rank(paid){
    const earned=timing.awards.slice(0,paid)
    const rows=players.map(p=>({...p,bonus:earned.filter(a=>a.id===p.id).reduce((s,a)=>s+a.points,0)}))
    rows.sort((a,b)=>compare(a,b,mode))
    return rows.map((p,i)=>{
      p.rank=p.dnf?null:i&&compare(p,rows[i-1],mode)===0?rows[i-1].rank:i+1
      return {...p,own:p.id===id,hint:(p.dnf||p.swept)&&free?outcome(p):levels[p.bot],
        values:free?[p.tricks,p.bonus,score(p)]:[score(p),p.bonus,outcome(p)],
        detail:free?score(p)+' ★':outcome(p)}
    })
  }
  podium.update({count:players.length,rank,timing,round:timing.round,awards:timing.awards,
    send:(type,data)=>send({type,...data}),host:host(),session:state.session,canAdvance:host()||!watch&&!mine()?.dnf,
    columns:free?['Trickpunkte','Bonus','Punkte']:['Punkte','davon Bonus','Fahrzeit'],meta:modes[mode],
    description:goals[mode]+' Jeder eindeutige Titel bringt 50 Bonuspunkte.',
    summary:()=>players.length===1&&players[0].swept?{label:'Game Over',name:disasterLabel(true),info:outcome(players[0])}:players.every(p=>p.dnf)?{label:'Runde beendet',name:'Kein Sieger',
      info:players.every(p=>p.noStart)?'Niemand hat die Startmarke erreicht.':'Nicht im Ziel'}:null,
    again:host()&&(()=>send({type:'rematch',round:state.round})),againToLobby:true,
    back:()=>party.back(),
    stats:(box,rows)=>{
      if(state.tip&&tipsEnabled()){
        const {cause,count,ramp}=state.tip
        const [reason,advice]=crashTips[cause]
        box.append(node('p',['Dein häufigster Fehler',count+' × '+reason,'Schanze '+ramp,advice].join(' · ')))
      }
      box.append(statistics(['#','Name','Fahrzeit','Saltos','Stürze','Trickpunkte','Bonus','Punkte','Perfekt','Weite','Flugzeit'],
        rows.map(p=>({values:[p.rank??'–',p.name,outcome(p),p.flips,p.crashes,p.tricks,p.bonus,score(p),p.perfect,p.longest.toFixed(1)+' m',format(p.airtime)]}))))
    }})
}

const keys=new Set()
let pad=new Set(),lastInput='',lastSend=0
let controls={},pressUntil=0,hintUntil=0
function tankStatus(p){
  if(p.boost)return 'NITRO!'
  if(p.turbo)return 'TURBO'
  if(p.draft>=.45)return 'Windschatten'
  if(p.wheelie)return 'Wheelie'
  if(p.near&&!p.grounded)return p.nitro>=100?(document.documentElement.lang==='en'?'Tank full':'Tank voll'):'+12 Nitro'
  return p.nitro>=30?'Bereit':'30 / Boost'
}
function showControls(p,now){
  const local=p.id===id&&!viewing()&&!p.crash
  if(!local||p.boost&&p.grounded)hintUntil=0
  const gas=local&&controls.gas&&!controls.brake
  $('play').classList.toggle('accelerating',!!gas)
  $('boostKey').classList.toggle('pressed',local&&now<pressUntil)
  const hint=now<hintUntil?nitroHint(p,controls.brake,document.documentElement.lang==='en'):''
  $('charging').classList.toggle('blocked',!!hint)
  text($('charging'),hint||tankStatus(p))
  return gas
}
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')
function mode(){
  return 'motocross'+(state?.phase==='lobby'?'Menu':state?.phase==='finished'?'Report':viewing()?'Watch':'')
}
function drive(force=false){
  if(!racing()||viewing())return
  const input={}
  for(const key of Object.keys(actions)){
    input[key]=pad.has(key)||party.keys.codes('motocross',key).some(c=>keys.has(c))
  }
  const code=JSON.stringify(input),now=performance.now()
  if(!force&&code===lastInput&&(now-lastSend<190||!Object.values(input).some(Boolean)))return
  if(input.nitro&&!controls.nitro&&!mine().crash){
    pressUntil=now+120
    hintUntil=now+450
  }
  // Braking after releasing nitro is a separate action.
  if(!input.nitro&&input.brake!==controls.brake)hintUntil=0
  controls=input
  if(code!==lastInput)showControls(mine(),now)
  lastInput=code
  lastSend=now
  send({type:'input',round:state.round,...input})
}
function clear(){
  pad.clear()
  keys.clear()
  controls={}
  pressUntil=hintUntil=0
  lastInput=''
  drive(true)
}
function board(open){
  $('board').hidden=!open
  $('liveRanks').setAttribute('aria-expanded',String(open))
  if(open)ranking()
}
function cycle(delta){
  const all=state.players.filter(p=>!p.dnf&&p.out==null&&p.finish==null)
  if(!all.length)return
  const index=all.findIndex(p=>p.id===focus().id)
  follow=all[(index+delta+all.length)%all.length].id
  signal('')
  scene.reset()
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
$('liveRanks').onclick=()=>board($('board').hidden)
$('close').onclick=()=>board(false)
function press(action){
  if(action==='ranks')return $('liveRanks').click()
  if(action==='add')return $('botBar').querySelector('[data-bot-action=add]')?.click()
  if(action==='left'||action==='right')return cycle(action==='left'?-1:1)
  if(action==='back'&&$('statistics')?.open)return $('statistics').close()
  const button=$(({start:'start',next:'nextAward',again:'again',back:'reportBack',stats:'details',skip:'skipReport',end:'finishReport'})[action])
  if(button?.getClientRects().length)button.click()
}
window.addEventListener('keydown',e=>{
  if(!state||blocked()||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,input'))return
  const action=party.keys.action(mode(),e.code)
  if(!action)return
  e.preventDefault()
  if(e.repeat)return
  if(racing()&&!viewing()&&Object.hasOwn(actions,action)){
    if(padActive)boostBinding(false)
    keys.add(e.code)
    drive()
  }
  else press(action)
})
window.addEventListener('keyup',e=>{if(keys.delete(e.code))drive()})
window.addEventListener('blur',clear)
window.addEventListener('lancade-keys',()=>{clear();bindings()})
window.addEventListener('keydown',audio.unlock)
window.addEventListener('pointerdown',audio.unlock)
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();audio.engine(null)}})
function poll(){
  if(!state||blocked()||!document.hasFocus()){
    if(pad.size||keys.size)clear()
    return
  }
  let gp
  try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!gp&&padActive)boostBinding(false)
  if(gp||pad.size){
    const held=new Set(),context=mode()
    for(const [key,codes] of Object.entries(party.keys.padLayout(context))){
      if(gp&&codes.some(c=>c<32?gp.buttons[c]?.pressed:gp.axes[(c-32)>>1]*(c%2?1:-1)>(pad.has(key) ? .35 : .55))){
        held.add(key)
        if(pad.has(key))continue
        if(context==='motocross'&&Object.hasOwn(actions,key)){boostBinding(true);audio.unlock()}
        else if(!context.endsWith('Menu')||key==='add')press(key)
      }
    }
    pad=held
  }
  drive()
}

function pulse(el,frames,duration){
  if(!globalThis.LANcadeMotion?.matches)el.animate(frames,{duration,easing:'ease-out'})
}
// Retain the three visible rows across snapshots so overtakes slide into place.
function nearby(focusId){
  const box=$('nearby')
  const active=sorted().filter(r=>!r.dnf&&r.out==null)
  box.hidden=active.length<6||globalThis.lcPersonal?.names===false
  if(box.hidden)return
  const start=Math.max(0,Math.min(active.length-3,active.findIndex(r=>r.id===focusId)-1))
  const group=active.slice(start,start+3)
  for(const row of [...box.children])if(!group.some(r=>r.id===row.dataset.id))row.remove()
  group.forEach((r,i)=>{
    let row=[...box.children].find(el=>el.dataset.id===r.id)
    if(!row){
      row=node('div')
      row.dataset.id=r.id
      row.append(node('b'),node('span'))
      box.append(row)
    }
    row.style.transform='translateY('+i*100+'%)'
    row.style.setProperty('--team',riderColor(r.id,focusId))
    row.classList.toggle('focus',r.id===focusId)
    text(row.firstChild,r.rank)
    text(row.lastChild,r.name)
  })
}
function ranking(){
  $('rows').replaceChildren(...sorted().map(p=>{
    const row=node('div'),name=node('span',p.name)
    row.className='line'
    name.translate=false
    row.style.color=riderColor(p.id,focus().id)
    row.append(node('b',p.dnf?'–':p.rank+'.'),name,node('b',p.tricks+' ★'),node('span',p.dnf?outcome(p):p.out!=null?'KO':p.finish==null?Math.floor(p.x+p.lap*LENGTH)+' m':format(p.finish)))
    return row
  }))
}
function signal(value,duration=950,crash=false){
  crashNotice=null
  $('recoveryTip').hidden=true
  const el=$('signal')
  text(el,value)
  signalUntil=performance.now()+duration
  el.classList.toggle('crash',crash)
  el.hidden=!value
  if(value)pulse(el,[{scale:'.84',opacity:.25},{scale:'1.06',offset:.55},{scale:'1',opacity:1}],220)
}
function warning(p,tunnelApproach){
  if(state.mode==='sudden'&&p.id===id&&!p.started&&!p.dnf&&state.elapsed>=startWindow-3)
    return 'Startmarke · '+Math.ceil(startMark-p.x)+' m · '+Math.ceil(startWindow-state.elapsed)+' s'
  const i=section(p.x),lip=ramps[i].end
  const ahead=x=>x-p.x>0&&x-p.x<31
  if(p.grounded&&p.x>water.start-12&&p.x<water.end)return 'Wasser · Wheelie!'
  if(i===2&&p.x<lip)return 'Doppelschanze · Nitro!'
  if(tunnelApproach)return 'Felstunnel · Max. '+tunnelLimit+' km/h'
  if(state.design==='alpine'&&crevasses.some(g=>ahead(g.lip)||p.x>=g.lip&&p.x<g.end))return gapLabel()+'!'
  if(i===8&&p.x<target.end&&!p.precision)return 'Grün landen · +20 Nitro'
  if(p.snowTime>.35&&p.snowTime<1.15)return 'Bruchgefahr!'
  if(snowballs.some(ahead))return state.design==='alpine'?'Schneeball · Wheelie!':'Felsbrocken · Wheelie!'
  if(iceFields.some(x=>x-13<p.x&&p.x<x+16))return state.design==='alpine'?'Glatteis':'Rutschgefahr!'
  if(ahead(lip)&&springs.includes(lip))return 'Sprungfeder'
  if(Math.abs(gust(p.x,p.elapsed))>1.5&&p.x<lip+35)return gust(p.x,p.elapsed)>0?'Wind →':'Wind ←'
  if(state.cut)return 'Elimination · '+state.cut+' m'
  if(p.x>LENGTH-290)return 'Finale'
  return ''
}
function pursuitHud(p){
  const marker=$('front'),alert=$('danger')
  const front=state.front==null?null:state.front-p.lap*LENGTH
  const distance=front==null?Infinity:p.x-front
  marker.hidden=front==null||front<0&&p.lap>0&&distance>100
  if(!marker.hidden)marker.style.left=Math.max(0,100*front/LENGTH)+'%'
  alert.hidden=distance>50
  if(!alert.hidden){
    text(alert.firstChild,disasterLabel())
    text(alert.lastChild,Math.ceil(Math.max(0,distance))+' m')
    alert.className=distance<=10?'critical':distance<=25?'close':''
  }
  audio.disaster(state.pursuit!=='off'?state.design:null,distance)
}
function hud(old){
  if(viewing()&&(focus().dnf||focus().out!=null||focus().finish!=null)){
    const next=sorted().find(p=>!p.dnf&&p.out==null&&p.finish==null)
    if(next)follow=next.id
  }
  const p=focus(),was=old?.players.find(x=>x.id===p.id)
  pursuitHud(p)
  const now=performance.now()
  if(crashNotice){
    if(crashNotice.id!==p.id||now>=crashNotice.until)signal('')
    else if(!p.crash)$('signal').hidden=true
  }
  const advice=!p.crash&&tipsEnabled()&&crashNotice?.advice
  $('recoveryTip').hidden=!advice
  if(advice)text($('recoveryTip'),advice)
  $('watch').hidden=!viewing()
  text($('focus'),p.name)
  $('focus').translate=false
  text($('position'),p.rank)
  text($('fieldSize'),'/ '+state.players.length)
  nearby(p.id)
  if(was&&p.id===lastFocus&&state.phase==='running'){
    if(p.rank!==was.rank)pulse($('position'),[{filter:'brightness(2)'},{filter:'none'}],280)
    if(p.tricks>was.tricks)pulse($('points'),[{scale:'1.3',color:'#54ffce'},{scale:'1'}],320)
    if(p.perfect>was.perfect)pulse($('speed'),[{scale:'1.12',color:'#54ffce'},{scale:'1'}],260)
    if(boostStarted(p,was))pulse($('telemetry'),[{filter:'brightness(1.9)'},{filter:'none'}],270)
  }
  const free=state.mode==='freestyle'
  text($('clockLabel'),free?'Restzeit':'Fahrzeit')
  text($('time'),free?Math.ceil(state.remaining)+' s':format(p.finish??p.elapsed))
  text($('total'),'×'+multiplier(p.streak).toFixed(1))
  text($('format'),modes[state.mode])
  const {kmh,approach,brake}=tunnelSpeed(p)
  text($('warning'),warning(p,approach))
  text($('fuel'),Math.floor(p.nitro))
  $('tank').firstElementChild.style.width=p.nitro+'%'
  $('telemetry').classList.toggle('ready',p.nitro>=30)
  $('telemetry').classList.toggle('firing',p.boost>0)
  const gas=showControls(p,now)
  text($('points'),p.tricks)
  $('pending').hidden=!free||!p.pending
  if(free&&p.pending)text($('pending'),'+'+p.pending+' ☆')
  const warn=state.phase==='running'&&!viewing()&&brake
  $('brakeCue').hidden=!warn
  if(warn)text($('brakeAction'),document.documentElement.lang==='en'?'Brake':'Bremsen')
  const rounded=Math.round(kmh)
  text($('speed').firstElementChild,warn&&rounded===tunnelLimit?'>'+tunnelLimit:rounded)
  $('distance').style.width=100*p.x/LENGTH+'%'
  for(const [i,dot] of [...$('dots').children].entries()){
    const r=state.players[i]
    dot.hidden=!r||r.dnf||r.out!=null
    if(dot.hidden)continue
    dot.style.left=100*r.x/LENGTH+'%'
    dot.style.background=riderColor(r.id,p.id)
    dot.style.zIndex=r.id===p.id?1:0
  }
  $('remaining').hidden=free||state.remaining>25
  if(state.remaining<=25)text($('remaining'),Math.ceil(state.remaining)+' s')
  if(!$('board').hidden)ranking()
  audio.engine(state.phase==='running'?p:null,gas)
  if(state.phase==='countdown'){
    const n=Math.ceil(state.countdown)
    if(n!==Math.ceil(old?.countdown)){signal(String(n),1100);audio.cue('count')}
  }else if(old?.phase==='countdown'){
    signal('Los!',700)
    audio.cue('go')
  }else if(was){
    if(state.mode==='sudden'&&mine()?.noStart&&!old.players.find(r=>r.id===id)?.noStart){
      signal('Nicht gestartet',1600,true)
      return
    }
    if(state.mode==='sudden'&&p.id===id&&!p.started&&old.elapsed<startWindow-3&&state.elapsed>=startWindow-3)
      audio.cue('startWarning')
    const dropped=state.players.filter(r=>r.out!=null).length-old.players.filter(r=>r.out!=null).length
    if(dropped>0)signal(state.players.filter(r=>!r.dnf&&r.out==null).length+' im Rennen',1100)
    if(mine()?.out!=null&&old.players.find(r=>r.id===id)?.out==null){
      if(state.mode==='sudden')crashSignal(mine(),'Ausgeschieden')
      else signal('Ausgeschieden',1500,true)
      audio.cue('crash')
      return
    }
    if(mine()?.finish!=null&&old.players.find(r=>r.id===id)?.finish==null){
      signal('Ziel! · '+format(mine().finish),2400)
      audio.cue('finish')
      return
    }
    if(boostStarted(p,was)&&p.id===lastFocus)audio.cue('boost')
    const banked=p.banked-was.banked
    if(free&&banked>0&&p.feedback!=='trick'){
      audio.cue('bank')
      signal('Wheelie +'+banked+' ★',700)
    }
    if(was.grounded&&!p.grounded)audio.cue('jump')
    if(p.event===was.event)return
    if(p.feedback!=='land'&&p.feedback!=='trick')audio.cue(p.feedback)
    if(p.feedback==='trick'||p.feedback==='land'){
      if(p.feedback==='trick')audio.cue('trick')
      audio.cue(p.landing==='perfect'?'perfect':'land')
      if(p.landing==='perfect')audio.cue('turbo')
      const mixed=p.rotations.length>1
      const moves=p.rotations.map(n=>(n<0?'Frontflip':'Backflip')+
        (mixed&&Math.abs(n)===1?'':' ×'+Math.abs(n)))
      const grade=p.closeCall?'Haarscharf!':{perfect:'Perfect!',good:'',rough:'Unsicher',wobble:'Wacklig!'}[p.landing]
      const gain=p.gain+banked
      const zone=landingZoneText(p,document.documentElement.lang==='en')
      if(moves.length||grade||zone)signal([zone,grade,moves.join(' → '),gain?'+'+gain+'\u00a0★':''].filter(Boolean).join('  '),mixed?1450:950)
    }
    if(p.feedback==='wheelie')signal(free?'Wheelie +25 ☆':'Wheelie +25 ★',600)
    if(p.feedback==='snow')signal(state.design==='alpine'?'Schneeball!':'Felsbrocken!',650,true)
    if(p.feedback==='break')signal('Eingebrochen!',650,true)
    if(p.feedback==='lap')signal('Runde '+(p.lap+1))
    if(p.feedback==='crash')crashSignal(p,['ceiling','crevasse'].includes(p.crashCause)?crashTips[p.crashCause][0]:'Sturz!')
    if(p.feedback==='finish')signal('Ziel! · '+format(p.finish),2400)
  }
}
let lastFocus
function beginSweep(rider,duration){
  sweep={rider,end:performance.now()+duration}
  signal('')
  board(false)
  $('watch').hidden=$('danger').hidden=true
  $('play').hidden=false
  $('swept').hidden=false
  text($('swept').firstElementChild,rider.id===id?'Game Over':rider.name)
  text($('swept').lastElementChild,disasterLabel(true))
  audio.engine(null)
  audio.disaster(state.design,0,true)
}
function endSweep(){
  sweep=null
  $('swept').hidden=true
  audio.disaster()
}
function receive(next){
  const old=state
  const watched=old&&racing()?focus()?.id:null
  state=next
  if(old?.design!==next.design)scene.setDesign(next.design,$('landscape'))
  if(old?.design!==next.design||old?.phase!==next.phase)previewRace()
  if(next.phase==='running'&&next.mode!=='freestyle'&&next.players.some(p=>p.x>LENGTH-15)){
    const first=Math.min(...next.players.map(p=>p.finish??Infinity))
    if(next.elapsed-first<.24){
      replay.push(next.players)
      if(replay.length>22)replay.shift()
    }
  }
  const changed=old?.phase!==next.phase||old.round!==next.round
  if(changed){
    if(next.phase==='lobby'||old?.round!==next.round)endSweep()
    const launch=old?.phase==='countdown'&&next.phase==='running'
    if(!launch){clear();board(false);signal('');scene.reset();follow=mine()?.id}
    if(!racing())audio.engine(null)
    $('setup').hidden=state.phase!=='lobby'
    if(next.phase==='lobby'){replay=[];photoEnd=0}
    if(next.photo&&next.report.elapsed<0&&replay.length>1){
      photoEnd=performance.now()-next.report.elapsed
      if(replay.at(-1).filter(p=>p.finish!=null).length<2)replay.push(next.players)
      signal('Foto-Finish',1800)
      $('watch').hidden=true
    }
    $('play').hidden=!racing()&&!photoEnd
    document.querySelector('header').hidden=next.phase==='finished'
    if(next.phase!=='finished')podium.stop()
    if(racing())$('dots').replaceChildren(...next.players.map(()=>node('i')))
  }
  if(next.phase==='lobby')return menu()
  const swept=next.players.find(p=>p.id===watched&&p.swept&&!old?.players.find(r=>r.id===p.id)?.swept)
  if(next.phase==='finished'&&!photoEnd&&next.report.elapsed<0){
    const last=next.players.find(p=>p.swept&&Math.abs(p.elapsed-next.elapsed)<.001)
    if(last&&!sweep)beginSweep(swept||last,-next.report.elapsed)
    if(sweep){$('play').hidden=false;return}
  }
  if(next.phase==='running'&&swept)beginSweep(swept,sweepDuration)
  if(sweep&&next.phase==='running')return
  if(sweep)endSweep()
  if(next.phase==='finished'){if(!photoEnd)report();return}
  previous=changed?null:old
  received=performance.now()
  hud(old)
  lastFocus=focus().id
}
// Interpolate two server snapshots. Never interpolate a crash across a checkpoint.
function draw(now){
  if(stopped)return
  poll()
  if(sweep){
    const {rider,end}=sweep
    if(now<end){
      const age=1-(end-now)/sweepDuration
      scene.draw([rider],rider.id,now,rider.elapsed,null,false,false,false,{design:state.design,distance:0,age})
      requestAnimationFrame(draw)
      return
    }
    endSweep()
    if(state.phase==='finished'){
      $('play').hidden=true
      state.report.elapsed=0
      report()
    }
    else if(racing()){previous=null;hud();lastFocus=focus().id}
  }
  if(photoEnd){
    if(now>=photoEnd){
      photoEnd=0
      $('play').hidden=true
      state.report.elapsed=0
      report()
    }else{
      const f=Math.max(0,1-(photoEnd-now)/1800)*(replay.length-1)
      const frame=replay[Math.floor(f)],next=replay[Math.ceil(f)]
      const riders=frame.map((p,i)=>({...p,x:p.x+(next[i].x-p.x)*(f%1),y:p.y+(next[i].y-p.y)*(f%1)}))
      scene.draw(riders,sorted()[0].id,now,undefined,undefined,true)
    }
  }
  if(racing()){
    // Let local key feedback expire even if a snapshot arrives late.
    if(pressUntil&&now>=pressUntil){
      pressUntil=0
      $('boostKey').classList.remove('pressed')
    }
    if(hintUntil&&now>=hintUntil){
      hintUntil=0
      showControls(focus(),now)
    }
    const fraction=Math.min(1,Math.max(0,(now-received)/40))
    const riders=state.players.map((p,i)=>interpolateRider(previous?.players[i],p,fraction))
    const p=focus(),front=state.front==null?null:previous?.front==null?state.front:previous.front+(state.front-previous.front)*fraction
    const threat=front==null?null:{design:state.design,distance:p.x+p.lap*LENGTH-front}
    scene.draw(riders.filter(r=>!r.dnf&&r.out==null&&r.lap===p.lap),p.id,now,state.elapsed,state.cut,false,state.mode==='sudden',!viewing(),threat)
    if(now>signalUntil)$('signal').hidden=true
  }
  requestAnimationFrame(draw)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(socket!==ws||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=m.watch;lastFocus=undefined;notice('');clear()}
    if(m.type==='state')receive(m.state)
    if(m.type==='error')notice(m.message,3000)
  }
  socket.onclose=({code})=>{
    if(stopped||socket!==ws)return
    clear();audio.engine(null);ready()
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{
  stopped=true
  clearTimeout(retry)
  clearTimeout(noticeTimer)
  podium.stop()
  ws?.close()
  audio.close()
})
connect()
requestAnimationFrame(draw)

parent.PARTY?.tv?.(window,()=>state,p=>{follow=p.id})
