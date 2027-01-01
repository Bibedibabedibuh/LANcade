import {arenas,arenaFlags,happenings,powers,preset} from './arena.js'
import {collectible,arenaPreview} from './renderer.js'
import {speedFeedback} from './feedback.js'
import {displayName} from './names.js'

const $=id=>document.getElementById(id)
const english=document.documentElement.lang==='en'
const causes=english?{
  edge:'Outer wall',obstacle:'Obstacle',self:'Own cable',cable:'Other cable',headOn:'Head-on',collision:'Collision'
}:{
  edge:'Außenwand',obstacle:'Hindernis',self:'Eigenes Kabel',cable:'Fremdes Kabel',headOn:'Gegenverkehr',collision:'Kollision'
}
export const atBuzzer=english?'No cable at the buzzer':'Bei Abpfiff ohne Kabel'
export function shieldText(protection){
  if(protection==='firewall')return english?'Firewall used up':'Firewall verbraucht'
  if(protection==='spawn')return english?'Respawn protection':'Startschutz aktiv'
  return english?'Collision blocked':'Kollision abgefangen'
}
export function crashText(crash,atEnd){
  const reason=causes[crash.reason]??causes.collision
  if(crash.carry===0)return reason+(english?' · Eliminated':' · Ausgeschieden')
  const next=atEnd?atBuzzer:english?'Respawn with '+crash.carry+' segments':'Neustart mit '+crash.carry+' Gliedern'
  return reason+' · '+next
}
export function crashSummary(crash,atEnd){
  const note=element('p',(english?'Your last crash at ':'Dein letzter Crash bei ')+crash.before+
    (english?' segments · ':' Gliedern · ')+crashText(crash,atEnd))
  note.className='lastCrash'
  note.translate=false
  return note
}
function element(tag,text=''){
  const node=document.createElement(tag)
  node.textContent=text
  return node
}
function icon(key){
  const canvas=element('canvas')
  canvas.width=canvas.height=44
  const g=canvas.getContext('2d')
  g.translate(22,22)
  collectible(g,key)
  return canvas
}
export function setupArena(send){
  // The shared room menu reads this snapshot when it mounts. Migrate
  // obsolete radio values before that happens, keeping explicit switches.
  try{
    const key='lancade.round.cableclash',saved=JSON.parse(localStorage.getItem(key))
    const map=preset(saved?.arena)
    if(map&&map.arena!==saved.arena)localStorage.setItem(key,JSON.stringify({...map,...saved,arena:map.arena}))
  }catch{}
  if(document.documentElement.lang==='en'){
    $('mode').parentNode.firstChild.nodeValue='Win condition'
    $('wrapHelp').textContent='Only double arrows let you cross to the opposite edge.'
    $('tunnelsHelp').textContent='Three wormhole pairs link matching colors. Head-on traffic crashes both cables.'
  }
  for(const [key,[name]] of Object.entries(arenas)){
    const label=element('label'),input=element('input')
    input.type='radio';input.name='arena';input.value=key
    input.onchange=()=>{
      if(!input.checked)return
      // Restore compares the switches synchronously, before the server replies.
      const map=preset(key)
      for(const flag of arenaFlags)$(flag).checked=map[flag]
      send({type:'config',arena:key})
    }
    label.append(input,arenaPreview(key),element('span',name))
    $('mapChoices').append(label)
  }
  for(const [key,[name,color,description]] of Object.entries(powers)){
    const row=element('span'),title=element('strong',name)
    title.style.color=color
    row.append(icon(key),title,element('span',description))
    $('powerHelp').querySelector('div').append(row)
  }
  for(const [key,[name,description]] of Object.entries(happenings)){
    const row=element('span')
    if(key==='overload')row.id='overloadHelp'
    row.append(element('strong',name),element('span',description))
    $('eventHelp').querySelector('div').append(row)
  }
}
export function configure(options,host){
  for(const input of $('maps').querySelectorAll('input')){
    input.disabled=!host
    input.checked=input.value===options.arena
  }
  $('powerHelp').hidden=!options.powers
  $('eventHelp').hidden=!options.events
  const lms=options.mode==='lms'
  $('overloadHelp').hidden=lms
  $('returnShield').hidden=lms&&options.lives===1
  if(lms&&options.lives===1){
    $('returnInfo').textContent=english?'One life. No respawn.':'Ein Leben. Kein Wiedereinstieg.'
    return
  }
  $('returnInfo').textContent=english?
    (options.retain?'Keep 25%, rounded down, at least 4 segments (32 → 8).':'Restart with 4 segments (32 → 4).')+
    (lms?' You only respawn with lives left.':' Your length is zero while waiting, even at the buzzer.'):
    (options.retain?'Du behältst 25 %, abgerundet, mindestens 4 Glieder (32 → 8).':'Du startest mit 4 Gliedern neu (32 → 4).')+
    (lms?' Du kehrst nur mit übrigen Leben zurück.':' Während du wartest, zählt deine Länge als 0, auch beim Abpfiff.')
}

let rival,announced,flash='',until=0,lastBeep=0
export function competition(s,last,me,fresh,sound){
  if(fresh){announced=null;until=lastBeep=0;flash='';$('effects').replaceChildren();delete $('effects').dataset.keys}
  if(s.options.mode==='lms'){
    const alive=s.players.filter(p=>!p.dnf&&p.lives>0).length
    const message=(me?.lives===0?(english?'Out · ':'Ausgeschieden · '):'')+alive+(english?' left':' im Spiel')
    $('chase').classList.toggle('close',alive===2)
    if($('chase').textContent!==message)$('chase').textContent=message
    return
  }
  const ranked=s.players.filter(p=>!p.dnf).sort((a,b)=>a.rank-b.rank)
  rival=me&&(ranked.find(p=>p.id!==me.id&&p.rank===me.rank)??
    ranked.filter(p=>p.points>me.points).at(-1)??ranked.find(p=>p.id!==me.id))
  const previous=last?.players.find(p=>p.id===me?.id)
  const leader=ranked[0]
  if(announced&&(leader?.id!==announced||ranked[1]?.rank===1)){
    until=0
    announced=null
  }
  if(!fresh&&s.time>3000&&s.time>=until&&leader){
    const was=last.players.find(p=>p.id===leader.id)
    const overtaken=me&&previous&&ranked.find(p=>p.rank>me.rank&&last.players.find(q=>q.id===p.id)?.rank<previous.rank)
    if(was?.rank>1&&ranked[1]?.rank!==1){
      announced=leader.id
      flash=displayName(leader)+' übernimmt die Führung!'
      until=s.time+1700
      sound.play('lead')
    }else if(overtaken){
      announced=null
      flash=displayName(overtaken)+' überholt! ↑ '+me.rank
      until=s.time+1200
      sound.play('pass')
    }
  }
  const gap=rival?me.points-rival.points:0
  $('chase').classList.toggle('close',!!rival&&Math.abs(gap)<=3)
  const message=s.time<until?flash:rival?
    (gap===0?'Gleichauf mit ':gap<0?(-gap)+' P. bis ':'+'+gap+' P. vor ')+displayName(rival):''
  if($('chase').textContent!==message)$('chase').textContent=message
  return rival?.id
}
export function showTurns(queue,rejected){
  const root=$('turns'),labels=[]
  const status=english?['Pending','Accepted','Rejected']:['Vorgemerkt','Angenommen','Abgelehnt']
  for(const [i,node] of Array.from(root.children).entries()){
    const turn=queue[i]??(i===queue.length?rejected:null)
    node.hidden=!turn
    if(!turn)continue
    const kind=turn===rejected?2:turn.confirmed?1:0
    node.dataset.state=['pending','accepted','rejected'][kind]
    node.style.setProperty('--angle',turn.dir*90+'deg')
    labels.push(status[kind]+' '+['→','↓','←','↑'][turn.dir])
  }
  root.hidden=!labels.length
  root.setAttribute('aria-label',labels.join(', '))
}
export function showSpeed(events,slot){
  const hints=speedFeedback(events,slot,english)
  if(!hints.length)return false
  const node=$('speedNote')
  node.replaceChildren(...hints.map(value=>element('b',value)))
  if(hints.length===1){
    const lag=events.some(e=>e.slot===slot&&e.power==='lag')
    node.prepend(element('strong',lag?(english?'Network lag':'Netzwerk-Lag'):'Overclock'))
  }
  node.hidden=false
  return true
}
const powerHints=english?{
  safe:'Blocks crashes',firewall:'Blocks 1 crash',magnet:'Pulls in segments',ghost:'Pass through other cables',
  lag:'You move 30% slower',clock:'You move 25% faster',boostOthersUntil:'Others move 25% faster'
}:{
  safe:'Schützt vor Crashs',firewall:'Fängt 1 Crash ab',magnet:'Zieht nahe Glieder an',ghost:'Fahre durch fremde Kabel',
  lag:'Du fährst 30\u00a0% langsamer',clock:'Du fährst 25\u00a0% schneller',boostOthersUntil:'Andere fahren 25\u00a0% schneller'
}
const powerKeys=Object.keys(powerHints)
function updatePowers(p,time){
  const root=$('effects')
  const active=p?.body.length?powerKeys.filter(k=>k==='firewall'?p.firewall:p[k]>time):[]
  const keys=active.join()
  if(root.dataset.keys!==keys){
    root.dataset.keys=keys
    root.replaceChildren(...active.map(key=>{
      const kind=key==='boostOthersUntil'?'clock':key
      const [name,color]=powers[kind]??[english?'Shield':'Schutz','#62ffda']
      const row=element('span')
      row.style.color=color
      const label=english&&kind==='lag'?'Network lag':name
      row.append(icon(kind==='safe'?'firewall':kind),element('em',label),element('small',powerHints[key]),element('b'))
      return row
    }))
  }
  active.forEach((key,i)=>{
    const text=key==='firewall'?'×1':Math.ceil((p[key]-time)/1000)+'s'
    const node=root.children[i].lastChild
    if(node.textContent!==text)node.textContent=text
  })
}
export function showClock(s,me,time,sound,reduced){
  const left=(s.end??Infinity)-time,seconds=Math.ceil(left/1000)
  const dial=$('finalDial')
  if(dial.hidden!==(left>15000))dial.hidden=left>15000
  if(left<=15000){
    const value=String(Math.max(0,seconds))
    if($('dialValue').textContent!==value){
      $('dialTitle').textContent=english?'FINAL':'FINALE'
      $('dialValue').textContent=value
      $('finalArc').setAttribute('stroke-dashoffset',15-Number(value))
    }
  }
  $('game').classList.toggle('final',left<=15000)
  $('game').classList.toggle('reduced',reduced)
  $('game').classList.toggle('last',left<=5000)
  if(seconds>0&&seconds<=5&&lastBeep!==seconds){
    sound.play(seconds===1?'last':'beep')
    lastBeep=seconds
  }
  const event=s.active??s.upcoming
  $('eventBox').hidden=!event
  document.querySelector('.badge').hidden=!!event
  if(event){
    const [name,line]=happenings[event.kind]
    const remaining=Math.max(0,Math.ceil(((s.active?event.until:event.start)-time)/1000))
    const title=name+(s.active?' · ':' in ')+remaining+' s'
    if($('eventName').textContent!==title)$('eventName').textContent=title
    if($('eventText').textContent!==line)$('eventText').textContent=line
  }
  updatePowers(me,time)
}
