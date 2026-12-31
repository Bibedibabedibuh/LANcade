import {finishCard} from './finish-card.js'
import {broadcast,intermission} from './broadcast.js'
import {tracks} from './tracks.js'
import {refill} from './nitro.js'
import {colorBytes} from './paint.js'
import {raceFeedback} from './feedback.js'
import {raceAudio} from './audio.js'
import {trackMap} from './minimap.js'
import {raceScene} from './scene.js'
import {botControls,botSeat} from '../bot-controls.js'
import {ceremony,statistics} from '../ceremony.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const t=(de,en)=>document.documentElement.lang==='en'?en:de
const cars=['Cooper','Porsche','Jeep',t('Polizei','Police'),'Mustang',t('Schulbus','School bus'),'Van','VW','Truck','Dodge','NASCAR']
// Same solo start on Gold Rush ’88, no boost. 36 simulation steps ≈ 1 second.
// Columns: km/h after 36 steps, milliseconds to 60 km/h, body mass in kg.
const specs=[[114,392,500],[122,504,570],[107,420,750],[130,532,570],[120,476,600],
  [114,364,1000],[122,448,1000],[127,448,500],[119,336,1000],[128,476,600],[140,336,500]]
function renderCar(){
  const image=$('vehicle'),canvas=$('paintedCar')
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const rgb=colorBytes(image.dataset.color)
  ctx.clearRect(0,0,480,260)
  ctx.drawImage(image,0,0,480,260,0,0,480,260)
  const base=ctx.getImageData(0,0,480,260)
  if(rgb&&image.naturalHeight===520){
    ctx.clearRect(0,0,480,260)
    ctx.drawImage(image,0,260,480,260,0,0,480,260)
    const mask=ctx.getImageData(0,0,480,260).data
    for(let i=0;i<mask.length;i+=4){
      if(!mask[i+3])continue
      const blend=mask[i+3]/255
      for(let j=0;j<3;j++){
        base.data[i+j]=base.data[i+j]*(1-blend)+blend*(mask[i]*rgb[j]/255+mask[i+1])
      }
    }
    ctx.putImageData(base,0,0)
  }
  canvas.ariaLabel=image.alt
  canvas.dataset.color=image.dataset.color
}
$('vehicle').onload=renderCar
function showCar(model){
  const image=$('vehicle'),color=mine()?.profileColor||''
  if(image.dataset.model===String(model)){
    if(image.dataset.color!==color){
      image.dataset.color=color
      if(image.complete&&image.naturalWidth)renderCar()
    }
    return
  }
  image.dataset.color=color
  image.alt=cars[model]
  image.dataset.model=model
  image.src='/funtracks/car/'+model
  const [speed,ms,kg]=specs[model]
  const seconds=(ms/1000).toLocaleString(document.documentElement.lang,{minimumFractionDigits:2,maximumFractionDigits:2})
  const rows=[[t('Nach 1 s','After 1 s'),speed+' km/h',speed/140],
    ['0–60 km/h',seconds+' s',336/ms],[t('Gewicht','Weight'),kg+' kg',kg/1000]]
  $('specs').title=t('Einzelstart auf Gold Rush ’88 ohne Turbo. Längere Balken zeigen mehr Tempo, schnellere Beschleunigung und höheres Gewicht.',
    'Solo start on Gold Rush ’88 without boost. Longer bars mean higher speed, faster acceleration and greater weight.')
  $('specs').replaceChildren(...rows.map(([label,value,level])=>{
    const row=node('div',''),bar=node('i','')
    bar.style.setProperty('--level',level*100+'%')
    row.append(node('dt',label),node('dd',value),bar)
    return row
  }))
}
const podium=ceremony('Turbo Rally')
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
const time=ms=>new Date(Math.max(0,ms)).toISOString().slice(14,23)
let state,id,watch,ws,retry,stopped=false,preview=-1
const owner=()=>!watch&&state?.hostId===id
const mine=()=>!watch&&state?.players.find(p=>p.id===id)
const live=()=>state?.phase==='running'||state?.phase==='countdown'
const driving=()=>live()&&mine()&&!mine().dnf&&!mine().outAt&&!mine().finish
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify({round:state?.round,...m}))}
const bot=action=>send({type:'bot',action})
tracks.forEach((v,i)=>$('track').add(new Option(v,i)))
cars.forEach((v,i)=>$('car').add(new Option(v,i)))
const sprintRule=t('Die schnellste vollständige Runde gewinnt. Fahre bis zum Ablauf der Zeit. Bei gleicher Bestzeit teilt ihr euch den Platz.',
  'Your fastest complete lap counts. Keep driving until time runs out. Equal best times share a place.')
$('formatRule').textContent=sprintRule
document.querySelector('label[for=sprintMinutes]').textContent=t('Fahrzeit','Time limit')
$('raceMode').options[0].text=t('Einzelrennen','Solo race')
$('teamMode').options[0].text=t('Jeder für sich','Free for all')
$('teamMode').options[1].text=t('2er-Teams','Pairs')
$('raceMode').options[1].text=t('Cup · Alle 8 Strecken','Cup · All 8 tracks')
$('daylight').options[3].text=t('Tag → Nacht','Day → Night')
$('tvToggle').title=t('Zuschauer-TV ein- oder ausblenden','Toggle spectator TV')
$('tvToggle').onclick=()=>{
  const button=$('tvToggle')
  button.ariaPressed=String(button.ariaPressed!=='true')
  hud()
}
$('boostMode').title=t('Expanded halbiert die automatische Aufladung. Flaschen bringen bis zu '+refill+' Prozentpunkte. Bei vollem Tank oder aktivem Turbo füllen sie die blaue Reserve.',
  'Expanded halves automatic recharge. Bottles add up to '+refill+' percentage points. With a full tank or active turbo, they fill the blue reserve.')
for(const type of ['raceMode','teamMode','boostMode','lapCount','sprintMinutes']){
  $(type).onchange=()=>send({type,value:type==='lapCount'||type==='sprintMinutes'?+$(type).value:$(type).value})
}
$('daylight').onchange=()=>send({type:'daylight',value:$('daylight').value})
for(const type of ['track','obstacles','weather','mirror']){
  $(type).onchange=()=>send({type,value:type==='track'?+$(type).value:$(type).checked})
}
$('car').onchange=()=>send({type:'car',model:+$('car').value})
$('clearBots').onclick=()=>bot('clear')
$('start').onclick=()=>send({type:'start'})
$('retire').onclick=()=>{if(driving()&&confirm(state.raceMode==='cup'?t('Nur diese Cup-Strecke aufgeben?','Retire from this leg only?'):t('Rennen aufgeben?','Retire from this race?')))send({type:'retire'})}
$('position').onclick=()=>{$('board').hidden=!$('board').hidden}

const mixer=raceAudio()
const finish=finishCard(t,time)
const scene=raceScene($('race'),$('labels'),e=>{
  console.error('Turbo Rally GPU',e)
  $('notice').hidden=false
  $('notice').textContent=t('Grafik nicht verfügbar. WebGPU oder WebGL 2 erforderlich.','Graphics unavailable. WebGPU or WebGL 2 required.')
},finish.capture,trackMap($('minimap')))
function ready(){
  if(state?.phase==='finished'){
    $('again').disabled=!party.ready?.all||!owner()||ws?.readyState!==1
    return
  }
  if(state?.phase!=='lobby')return
  $('start').hidden=!owner()
  $('start').disabled=!owner()||!party.ready?.all||ws?.readyState!==1
  $('waiting').textContent=watch?'Du schaust zu':!party.ready?.all?'Warte, bis alle bereit sind.':owner()?'':'Warte auf den Host'
}
addEventListener('partyreadychange',ready)
function previewWeather(track,enabled){
  const c=$('previewWeather')
  c.hidden=!enabled
  if(!enabled||c.dataset.track===String(track))return
  c.dataset.track=track
  const ctx=c.getContext('2d'),sand=track===1,snow=track===4
  ctx.clearRect(0,0,c.width,c.height)
  ctx.fillStyle=sand?'#e69b4a66':snow?'#dceaff40':'#254a6e52'
  ctx.fillRect(0,0,640,400)
  let seed=73
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
  for(let i=0;i<320;i++){
    const x=random()*640,y=random()*400,r=.6+random()*2.2
    ctx.beginPath()
    if(snow){
      ctx.fillStyle='#fffd';ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    }else{
      ctx.strokeStyle=sand?'#ffe9b770':'#cef1ff9c'
      ctx.lineWidth=r*.59
      ctx.moveTo(x,y);ctx.lineTo(x+(sand?14:-2)*r,y+(sand?1:9)*r);ctx.stroke()
    }
  }
}
function menu(){
  const {players,track,obstacles}=state
  const pairs=state.teamMode==='pairs'
  $('raceMode').value=state.raceMode
  $('boostMode').value=state.boostMode
  $('teamMode').value=state.teamMode
  $('lapCount').value=state.lapCount
  for(const key of ['raceMode','teamMode','boostMode','lapCount','track','obstacles','daylight','mirror','weather'])$(key).disabled=!owner()
  const sprint=state.raceMode==='sprint'
  const option=$('raceMode').querySelector('[value=sprint]')
  option.hidden=option.disabled=!!state.session
  if(sprint)$('lapCount').disabled=$('teamMode').disabled=true
  $('sprintMinutes').value=state.sprintMinutes
  $('sprintMinutes').disabled=!owner()||!sprint
  $('formatRule').hidden=!sprint
  for(const [key,hidden] of [['lapCount',sprint],['sprintMinutes',!sprint],['track',state.raceMode==='cup']]){
    $(key).hidden=hidden
    document.querySelector('label[for='+key+']').hidden=hidden
  }
  $('track').value=track
  $('obstacles').checked=obstacles
  $('daylight').value=state.daylight
  $('mirror').checked=state.mirror
  $('weather').checked=state.weather
  previewWeather(track,state.weather)
  $('preview').style.transform=state.mirror?'scaleX(-1)':''
  $('preview').style.filter=state.daylight==='night'&&track!==6?'brightness(.56) saturate(.8)':['day','cycle'].includes(state.daylight)&&track===6?'brightness(1.6)':''
  $('car').disabled=!mine()
  $('car').value=mine()?.model??0
  showCar(+$('car').value)
  const source=(window.lcPersonal?.graphicsSet===1?'ignition/':'retro/')+track
  if(preview!==source){
    preview=source
    $('trackName').textContent=tracks[track]
    $('preview').src='/funtracks/'+source
  }
  $('count').textContent=players.length+' / 12'
  const count=players.filter(p=>p.bot!=null).length
  const humans=players.length-count,min=pairs?Math.max(4-humans,humans%2):state.raceMode==='last'?Math.max(0,2-humans):0
  $('roster').replaceChildren(...players.map(p=>{
    const row=node('div',''),name=node('span',p.name)
    name.translate=false
    row.className='seat'+(p.id===id?' me':'')
    row.append(name)
    if(p.bot==null){
      row.dataset.roomPlayer=p.id
      party.portrait(name,p.id)
    }
    const vehicle=!p.online?'Offline':p.bot!=null?'':cars[p.model]
    if(pairs){
      const team='Team '+p.team
      row.title=vehicle
      const partner=players.find(q=>q!==p&&q.team===p.team)
      if(owner()){
        const choose=node('select','')
        choose.className='team'
        choose.ariaLabel=t('Partner von ','Partner of ')+p.name
        for(const q of players)if(q!==p)choose.add(new Option('T'+q.team+' · '+q.name,q.id))
        choose.value=partner.id
        choose.title=team+' · '+p.name+' + '+partner.name
        choose.onchange=()=>send({type:'partner',id:p.id,partner:choose.value})
        row.append(choose)
      }else row.append(node('small',team))
    }else if(p.bot==null)row.append(node('small',vehicle))
    if(p.bot!=null)botSeat(row,{host:owner(),name:p.name,level:p.bot,removeDisabled:count<=min,
      change:level=>send({type:'bot',action:'level',id:p.id,level}),
      remove:()=>send({type:'bot',action:'remove',id:p.id})})
    return row
  }))
  $('botControls').hidden=!owner()
  botControls($('botBar'),{host:owner(),count,min,limit:12-humans,onChange:bot,clearButton:$('clearBots')})
  for(const [key,sign] of [['add','+'],['remove','−']]){
    const button=$('botBar').querySelector('[data-bot-action='+key+']')
    const text=sign+(pairs?' 2 Bots':' Bot')
    if(button.textContent!==text)button.textContent=text
    button.ariaLabel=button.dataset.tip=pairs?text:key==='add'?t('Bot hinzufügen','Add bot'):t('Letzten Bot entfernen','Remove last bot')
  }
  ready()
}
let manual=null,cameraList=''
const racing=p=>p&&!p.outAt&&!p.dnf&&!p.finish&&p.online!==false
function focus(){
  if(driving())return mine()
  const drivers=state.players
  return [drivers[manual],drivers[state.camera]].find(racing)??drivers.find(racing)??drivers[0]
}
function director(){
  $('director').hidden=driving()
  if(driving())return
  const active=state.players.filter(racing)
  if(!active.some(p=>p.slot===manual))manual=null
  const key=JSON.stringify(active.map(p=>[p.slot,p.name,p.team,window.lcPersonal?.names]))
  if(cameraList===key)return
  cameraList=key
  $('follow').replaceChildren(new Option(t('Automatisch','Automatic'),'auto'),...active.map(p=>
    new Option('#'+(p.slot+1)+(p.team?' · T'+p.team:'')+(window.lcPersonal?.names===false?'':' · '+p.name),p.slot)))
  $('follow').value=manual??'auto'
}
$('director').firstElementChild.textContent=t('Kamera','Camera')
$('follow').onchange=()=>{
  manual=$('follow').value==='auto'?null:+$('follow').value
  $('follow').blur()
  hud();sound()
}
const feedback=raceFeedback($,t)
function telemetry(poses,slot,blast,players,time){
  feedback.motion(poses,slot,!!driving())
  mixer.telemetry(poses,slot,blast,players,time)
}
function hud(){
  if(!live())return
  director()
  const p=focus(),prefs=window.lcPersonal??{}
  broadcast(state,p,mine(),!!driving())
  const starting=state.phase==='countdown'
  $('lights').hidden=!starting&&state.elapsed>900
  $('lights').classList.toggle('go',!starting)
  $('lights').textContent=starting?Math.max(1,Math.ceil((5600-state.preroll)/1000)):t('LOS!','GO!')
  $('draft').hidden=!p.draft||!!p.turbo||starting
  $('draft').firstElementChild.textContent=t('Windschatten','Slipstream')
  $('draft').style.setProperty('--wake',(p.draft??0)+'%')
  feedback.status(state,p,!!driving())
  $('driver').textContent=(p.team?'T'+p.team+' · ':'')+(prefs.names===false?'#'+(p.slot+1)+' '+cars[p.model]:p.name)
  const sprint=state.raceMode==='sprint'
  $('position').textContent=(p.rank||'–')+' / '+state.players.length+' · '+t('Runde ','Lap ')+(sprint?p.laps+1:Math.min(p.laps+1,state.lapCount)+'/'+state.lapCount)
  $('speed').hidden=prefs.speed===false
  $('speed').textContent=p.speed+' km/h'
  $('clock').textContent=time(Math.ceil((state.end-state.elapsed)/1000)*1000).slice(0,5)
  $('retire').hidden=!driving()
  $('board').replaceChildren(...state.players.slice().sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||(a.rank??99)-(b.rank??99)).map(p=>{
    const row=node('div',''),name=node('span',(p.team?'T'+p.team+' · ':'')+(prefs.names===false?'#'+(p.slot+1)+' '+cars[p.model]:p.name))
    name.translate=false
    if(p.id===id)row.className='me'
    if(p.id===mine()?.rival){row.className='rival';name.prepend('⚑ ')}
    row.append(node('b',!p.rank||p.dnf?'–':p.rank+'.'),name,node('b',p.dnf?'DNF':p.outAt?'OUT':sprint?(p.bestLap?time(p.bestLap):'–'):p.finish?time(p.finish):p.laps+' / '+state.lapCount))
    return row
  }))
}
addEventListener('lancadepersonalchange',()=>state?.phase==='lobby'?menu():hud())
const titles={
  bestLap:['Lap lightning','Fastest lap'],gain:['Comeback','Most places gained since lap one'],
  peak:['Lead foot','Highest speed'],gap:['Clockwork','Smallest difference between laps two and three']
}
function challenges(){
  podium.extra.replaceChildren()
  if(state.photo)finish.show(state,$('medals').parentElement)
  const self=mine()
  if(!self||state.session)return
  const offers=state.players.filter(p=>p.id!==id&&p.online&&p.bot==null&&(!self.team||p.team!==self.team))
  const opponent=state.players.find(p=>p.id===self.rival)
  if(opponent){
    const place=p=>['cup','sprint'].includes(state.raceMode)?p.rank:p.place
    const result=self.dnf&&opponent.dnf?t('beide ausgefallen','both retired'):place(self)===place(opponent)?t('Unentschieden','Draw'):
      !self.dnf&&(opponent.dnf||place(self)<place(opponent))?t('gewonnen','won'):t('verloren','lost')
    podium.extra.append(node('b',t('Duell gegen ','Duel with ')+opponent.name+' · '+result))
  }
  if(!offers.length)return
  const label=node('label',t('Duell bei Revanche','Rematch duel'))
  const select=node('select','')
  select.id='challenge'
  select.add(new Option(t('Kein Duell','No duel'),''))
  for(const p of offers)select.add(new Option((p.challenge===id?'⚑ ':'')+p.name,p.id))
  select.value=self.challenge??''
  select.onchange=()=>send({type:'challenge',id:select.value||null})
  const target=offers.find(p=>p.id===self.challenge)
  const incoming=offers.filter(p=>p.challenge===id)
  const status=target?.challenge===id?t('Duell bestätigt','Duel confirmed'):
    incoming.length?t('Anfrage von ','Challenge from ')+incoming.map(p=>p.name).join(', '):
    target?t('Warte auf Zusage','Awaiting reply'):t('Wählt euch gegenseitig aus.','Pick each other to accept.')
  label.append(select,node('span',status))
  podium.extra.append(label)
}
function report(){
  const {players,boards,report:timing,session}=state
  const pairs=state.teamMode==='pairs'
  const cup=state.raceMode==='cup',last=state.raceMode==='last'
  const sprint=state.raceMode==='sprint'
  const best=t('Bestzeit','Best lap')
  const awards=timing.awards.map(a=>{
    const [name,goal]=titles[a.key]
    return {...a,name:t(a.name,name),goal:t(a.goal,goal)}
  })
  const rank=paid=>boards[paid].map(score=>{
    const p=players[score.slot],stamp=p.dnf?'DNF':sprint?time(p.bestLap):cup?p.cupFinishes+'/'+tracks.length:time(last?p.survival:p.finish)
    const detail=(pairs?'Team '+p.team+' · ':'')+cars[p.model]+' · '+stamp
    return {...p,...score,own:p.id===id,detail,hint:pairs?'Team '+p.team:cars[p.model],
      values:sprint?[p.splits?.length??0,stamp]:last?[stamp,score.total??'–']:[stamp,'+'+score.bonus,score.total??'–']}
  }).sort((a,b)=>(a.rank??99)-(b.rank??99)||(a.team??0)-(b.team??0)||(a.place??99)-(b.place??99))
  const points=t('Punkte','Points')
  const description=state.lapCount===1?t('Drei Punkte pro Platz. Die schnellste Runde bringt zwei Zusatzpunkte, das höchste Tempo einen. Nur eindeutige Bestwerte unter mindestens zwei menschlichen Zielankünften zählen.',
    'Three points per place. Fastest lap earns two extra points, top speed one. Only unique records among at least two human finishers count.'):t('Drei Punkte für den letzten Platz, drei mehr für jeden besseren Platz. Bei Aufgabe gibt es keine Punkte. Schnellste Runde und Aufholjagd geben je zwei Punkte, Höchsttempo und Konstanz je einen. Nur eindeutige Bestwerte unter mindestens zwei menschlichen Zielankünften zählen.',
    'Three points per place, starting at the back. Fastest lap and comeback earn two points each, speed and consistency one each. Only unique records among at least two human finishers count.')
  podium.update({count:players.length,timing,rank,awards,host:owner(),session,canAdvance:!!mine()&&!mine().dnf,
    send:(type,data)=>send({type,...data}),
    columns:sprint?[t('Runden','Laps'),best]:last?[t('Im Rennen','Time alive'),points]:[cup?t('Im Ziel','Finished'):t('Zeit','Time'),cup?t('Finalbonus','Final bonus'):'Bonus',pairs?'Team':points],unit:sprint?best:pairs?t('Teampunkte','Team points'):points,
    meta:(sprint?'Sprints · '+state.sprintMinutes+' min · ':'')+(cup?t('Cup · 8 Strecken','Cup · 8 tracks'):last?'Last Car Driving · '+tracks[state.track]:tracks[state.track])+(pairs?t(' · 2er-Teams',' · Pairs'):''),
    description:sprint?sprintRule:cup?t('Alle acht Rennen zählen inklusive Boni. Bei Gleichstand entscheiden Streckensiege, danach Zielankünfte. Die Titelanzeige zeigt das Finale.',
      'All eight races count, including bonuses. Ties use race wins, then finishes. Awards shown are from the final race.'):
      last&&pairs?t('Das letzte Team im Rennen oder das Team des ersten Zielankömmlings gewinnt. Das bestplatzierte Auto bestimmt Teamrang und Punkte. Aufgabe zählt als DNF.',
      'Last team left or first across the line wins. The best car determines team rank and points. Retiring counts as DNF.'):
      last?t('Wer zuletzt übrig bleibt oder zuerst das Ziel erreicht, gewinnt. Ausscheiden zählt als Platzierung. Aufgabe bringt keine Punkte.',
      'Last car left or first across the line wins. Eliminated cars keep a place. Retirements score nothing.'):description+(pairs?t(' Vollständige Teams vor Einzelankünften. Bei Punktgleichstand zählt der bessere letzte Zieleinlauf im Team.',' Complete teams lead single finishers. Ties favor the better last finish in the team.'):t(' Bei Punktgleichstand zählt die Zielzeit.',' Ties are settled by finish time.')),
    summary:leaders=>{
      if(!leaders.length)return {label:t('Kein Sieger','No winner'),name:t('Niemand im Ziel','No finishers')}
      if(pairs)return {label:t('Teamsieg','Team victory'),name:[...new Set(leaders.map(p=>'Team '+p.team))].join(' & '),
        info:leaders.map(p=>p.name).join(' & ')}
    },
    stats:(box,rows)=>sprint?box.append(statistics([t('Platz','Rank'),t('Name','Driver'),t('Runden','Laps'),
      t('Beste Runde','Best lap no.'),t('Letzte Runde','Last lap'),best],
      rows.map(p=>({values:[p.rank??'–',p.name,p.splits?.length??0,p.bestNumber??'–',p.lastLap?time(p.lastLap):'–',
        p.dnf?'DNF':time(p.bestLap)]})))):
      cup?box.append(statistics([t('Platz','Rank'),t('Name','Driver'),
      ...(pairs?['Team']:[]),...players[0].history.map((_,i)=>tracks[(state.track-state.stage+i+tracks.length)%tracks.length]),points],
      rows.map(p=>({values:[p.rank??'–',p.name,...(pairs?[p.team]:[]),...p.history.map(leg=>leg.place?leg.points:'DNF'),p.total??'–']})))):
      last?box.append(statistics([t('Platz','Rank'),t('Name','Driver'),...(pairs?['Team']:[]),t('Im Rennen','Time alive'),'km/h',points],
      rows.map(p=>({values:[p.rank??'–',p.name,...(pairs?[p.team]:[]),p.dnf?'DNF':time(p.survival),p.peak??0,p.total??'–']})))):
      box.append(statistics([t('Platz','Rank'),t('Name','Driver'),...(pairs?['Team']:[]),t('Fahrzeug','Car'),t('Ziel','Finish'),
      t('Runden','Laps'),t('Bestzeit','Best lap'),'km/h',t('Basis','Base'),'Bonus',points,...(pairs?['Σ']:[])],
      rows.map(p=>({values:[p.rank??'–',p.name,...(pairs?[p.team]:[]),cars[p.model],p.dnf?'DNF':'#'+p.place+' · '+time(p.finish),
        p.laps,p.bestLap?time(p.bestLap):'–',p.peak??0,p.base,p.bonus,p.points,...(pairs?[p.total??'–']:[])]})))),
    again:owner()&&(()=>send({type:'rematch'})),againLabel:t('Revanche','Rematch'),
    back:owner()?()=>send({type:'lobby'}):()=>party.back(),backLabel:owner()?t('Aufstellung','Starting grid'):t('Zur Lobby','Back to lobby')})
  challenges()
  ready()
}

let enabled=true
function sound(){
  const audio=window.LANcadeAudio,active=enabled&&!document.hidden&&ws?.readyState===1
  const score=active&&audio?.music!==false&&(live()||state?.phase==='lobby'&&window.lancadeRoomMusic)
  mixer.update(score?state.track:-1,active&&live()&&audio?.effects!==false?focus():null,state?.track,state?.round,state?.mirror,!!driving())
}
addEventListener('keydown',sound)
$('audio').onclick=()=>{enabled=!enabled;$('audio').ariaPressed=String(enabled);sound()}
addEventListener('lancaderoommusic',sound)
addEventListener('pointerdown',sound)
const bits={left:1,right:2,gas:4,brake:8,turbo:64,rear:128}
const held=new Set()
let pad=new Set(),last=-1,sent=0
const context=()=>live()?'funtracks':state?.phase==='lobby'?'funtracksMenu':'funtracksReport'
function press(action){
  if($('photoZoom').open){
    if(action==='back')$('photoZoom').close()
    return
  }
  if(state?.phase==='finished'){
    if(action==='back'&&$('statistics').open)return $('statistics').close()
    const button=$(({stats:'details',back:'reportBack',again:'again',skip:'skipReport',end:'finishReport',next:'nextAward'})[action])
    if(button?.getClientRects().length)button.click()
    return
  }
  if(action==='ranks'&&live())$('position').click()
  if(state?.phase!=='lobby'||!owner())return
  if(action==='start')$('start').click()
  if(action==='add')bot('add')
}
function drive(){
  if(!driving())return
  let mask=0
  for(const [key,bit] of Object.entries(bits)){
    if(pad.has(key)||party.keys.codes('funtracks',key).some(code=>held.has(code)))mask|=bit
  }
  const now=performance.now()
  if(last===mask&&now-sent<160)return
  const seq=(mask&64)&&(last<0||!(last&64))?feedback.press():undefined
  send({type:'input',mask,seq})
  last=mask
  sent=now
}
function clear(){
  held.clear()
  pad.clear()
  last=-1
  drive()
}
function down(e,code){
  if(!state||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,select,textarea'))return
  const action=party.keys.action(context(),code)
  if(!action)return
  e.preventDefault()
  if(!held.has(code))press(action)
  held.add(code)
  drive()
}
addEventListener('keydown',e=>down(e,e.code))
addEventListener('keyup',e=>{if(held.delete(e.code))drive()})
const cameras=[t('Draufsicht','Top down'),t('Übersicht','High chase'),t('Standard','Default'),
  t('Verfolger','Chase'),t('Tiefer Verfolger','Low chase'),t('Fahrerperspektive','First person')]
let wheel=0,wheelAt=0,hideView
$('view').addEventListener('wheel',e=>{
  if(!live()||!e.deltaY||e.ctrlKey||e.metaKey||!$('board').hidden)return
  e.preventDefault()
  const now=performance.now()
  if(now-wheelAt>180||wheel*e.deltaY<0)wheel=0
  wheelAt=now
  wheel+=e.deltaY
  if(!e.deltaMode&&Math.abs(wheel)<36)return
  const level=scene.changeView(-Math.sign(wheel))
  wheel=0
  const name=$('cameraName')
  name.textContent=cameras[level]
  name.hidden=false
  clearTimeout(hideView)
  hideView=setTimeout(()=>{name.hidden=true},1100)
},{passive:false})
$('race').onmousedown=e=>down(e,'Mouse'+e.button)
$('race').oncontextmenu=e=>e.preventDefault()
addEventListener('mouseup',e=>{if(held.delete('Mouse'+e.button))drive()})
addEventListener('blur',clear)
document.addEventListener('visibilitychange',()=>{clear();sound()})
function poll(){
  if(stopped)return
  requestAnimationFrame(poll)
  if(!state||document.hidden)return
  const gp=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.mapping==='standard')
  if(gp||pad.size){
    const next=new Set()
    for(const [action,codes] of Object.entries(party.keys.padLayout(context()))){
      if(gp&&codes.some(c=>c<32?gp.buttons[c]?.pressed:gp.axes[(c-32)>>1]*(c%2?1:-1)>.5)){
        next.add(action)
        if(!pad.has(action)&&(state.phase!=='lobby'||action==='add'))press(action)
      }
    }
    pad=next
  }
  drive()
}
function receive(next){
  const changed=state?.phase!==next.phase
  if(state?.round!==next.round){scene.reset();manual=null;cameraList=''}
  if(state?.phase==='interval'&&next.phase==='countdown')scene.reset()
  state=next
  $('setup').hidden=next.phase!=='lobby'
  $('play').hidden=!live()
  $('interval').hidden=!next.interval
  if(changed&&!live()){
    feedback.reset()
    if(!next.photo)scene.reset()
    clear()
    $('board').hidden=true
  }
  if(changed&&!next.photo)finish.clear()
  if(next.phase==='finished')report()
  else{
    if(changed)podium.stop()
    if(live())hud()
    else if(next.interval){
      intermission(state,id,titles)
      if(state.photo)finish.show(state,$('legAwards').parentElement)
    }
    else menu()
  }
  sound()
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.binaryType='arraybuffer'
  socket.onmessage=({data})=>{
    if(socket!==ws||stopped)return
    if(typeof data!=='string'){
      if(live())scene.packet(data,state,focus().slot,telemetry)
      else if(state?.photo)scene.packet(data,state,state.photo.slots[0])
      return
    }
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=m.watch;$('notice').hidden=true;clear()}
    if(m.type==='state')receive(m.state)
    if(m.type==='turboReply'&&m.round===state?.round&&driving())feedback.reply(m)
    if(m.type==='error'){$('notice').hidden=false;$('notice').textContent=m.message}
  }
  socket.onclose=({code})=>{
    if(socket!==ws||stopped)return
    feedback.reset();clear();ready()
    mixer.update(-1,null)
    if(code>=4001&&code<=4004)return
    $('notice').hidden=false
    $('notice').textContent=t('Verbindung wird wiederhergestellt …','Reconnecting …')
    retry=setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{
  stopped=true
  scene.close()
  clearTimeout(retry)
  podium.stop()
  ws?.close()
  mixer.close()
})
connect()
poll()

parent.PARTY?.tv?.(window,()=>({...state,subject:state?.players&&focus()}))
