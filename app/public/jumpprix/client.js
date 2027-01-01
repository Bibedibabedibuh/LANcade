import {botLevels as levels} from '../bot-levels.js'
import {profile,reduced} from './remaster.js'
import {badge} from './badges.js'
import {weather,daylight} from './climate.js'
import {rosterBots,botLevelValue} from '../bot-controls.js'
import {characters} from './characters.js'
import {zones} from './zones.js'
import {gameReport,statistics} from '../ceremony.js'
import {adventure} from './adventure.js'
import {goals,place} from './goals.js'
import {explainFinish} from './target.js'
import {awards,areaFor} from './territories.js'
const party=parent.PARTY, $=id=>document.getElementById(id),game='jumpprix'
const podium=gameReport('Jump Prix'),keys=party?.keys
let socket,stopped=false,id,state,mode,layout={},padBefore=new Set(),music=true
const me=()=>state?.players.find(p=>p.id===id)
const send=m=>{if(socket?.readyState===1)socket.send(JSON.stringify(m))}
function enableAudio(){snes.wake()}
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
function node(tag,label,cls){
  const n=document.createElement(tag);if(cls)n.className=cls
  if(label!=null)n.textContent=label
  return n
}
function preferences(){
  $('audio').setAttribute('aria-pressed',music)
  try{localStorage.setItem(game+'.options',JSON.stringify({music}))}catch{}
}
try{
  const opt=JSON.parse(localStorage.getItem(game+'.options'))
  music=opt?.music??music
}catch{}
const snes=adventure(send,keys,music)
preferences()
$('audio').onclick=()=>{music=!music;snes.setSound(music);preferences()}
for(const ev of ['pointerdown','keydown'])addEventListener(ev,enableAudio)
function bindings(){
  if(!keys)return
  $('rules').replaceChildren()
  const en=document.documentElement.lang==='en'
  const t=(de,english)=>en?english:de
  const rules=$('rules')
  const scoring=$('territoryScoring'),events=$('worldEvents')
  scoring.replaceChildren()
  events.replaceChildren()
  let target=rules
  rules.translate=false
  function line(label,description){
    const p=node('p')
    p.append(node('b',label+'  '),description)
    target.append(p)
  }
  if(state?.zone&&state.zone!=='all')line(t('Spielgebiet','Area'),areaFor(state.zone,state.mode==='missions'?1:state.areaCount).selected.map(k=>zones[k].name).join(' · '))
  if(state?.mode==='missions'){
    line(t('Weltkarte','World map'),t('Folge den offenen Wegen. Normale und geheime Ausgänge schalten Wege für alle frei.','Follow open paths. Regular and secret exits open routes for everyone.'))
    line('Level',t('Die anderen laufen als durchsichtige Figuren mit. Gegner und Items gehören dir.','Others appear as ghosts. Enemies and items are yours alone.'))
  }else{
    line(t('Weltkarte','World map'),t('Alle Level sind offen. Der Farbring zeigt den Besitzer. Jeder Ausgang zählt und Power-ups bleiben erhalten.','All levels are open. The coloured ring shows ownership. Any exit counts and you keep power-ups.'))
    target=scoring
    line(t('Zeitvorteil','Time credit'),t('Beim Angriff erhältst du pro voller Besitzminute eine Sekunde, auf hinteren Plätzen bis zu drei weitere. Ein Besitzerwechsel setzt den Vorteil zurück.','Attackers gain one second per full minute of ownership and up to three more near the back of the standings. Ownership changes reset this advantage.'))
    line(t('Gleichstand','Ties'),t('Bei gleicher Leistung zählt die Zeit nach Abzug, dann die reine Laufzeit. Bei völligem Gleichstand bleibt der Besitz unverändert.','Equal results are decided by adjusted time, then raw time. An exact tie leaves ownership unchanged.'))
    if(state?.mode!=='speed')line(t('Sammelzeit','Collection window'),t('Münzen, Drachenmünzen, Punkte, Kombos und Items zählen in den ersten 180 Sekunden. Danach kannst du den Lauf noch abschließen.','Coins, dragon coins, points, combos and items count for the first 180 seconds. You can still finish afterwards.'))
    target=events
    line('Final Rush',t('In den letzten zwei Minuten bringen drei markierte Gebiete bei der Eroberung je 30 Zusatzpunkte. Die Prognose nimmt unveränderten Besitz an.','In the final two minutes, three marked territories award 30 extra points per capture. The forecast assumes ownership stays the same.'))
    if(state?.events){
      line(t('Weltereignisse','World events'),t('Alle drei Minuten erhalten markierte Gebiete bis zu 90 Sekunden lang einen Eroberungsbonus.','Every three minutes, marked areas offer a capture bonus for up to 90 seconds.'))
      line(t('Goldrausch','Gold rush')+' · +20',t('Übernimm das markierte Level.','Take the marked level.'))
      line(t('Königsjagd','King hunt')+' · +20',t('Nimm dem zu Beginn Führenden ein markiertes Gebiet ab.','Take a marked territory from the initial leader.'))
      line(t('Belagerung','Siege')+' · +25',t('Erobere ein Schloss oder eine Festung.','Capture a castle or fortress.'))
      line(t('Geisterstunde','Witching hour')+' · +25',t('Erobere ein Geisterhaus.','Capture a ghost house.'))
      line(t('Grenzkrieg','Border war')+' · +15',t('Erobere ein Level in der markierten Region.','Capture a level in the marked region.'))
      line(t('Sternenregen','Star shower')+' · +20',t('Übernimm eines der drei markierten Level, ohne klein zu werden oder Yoshi zu verlieren.','Take one of the three marked levels without shrinking or losing Yoshi.'))
    }
  }
  for(const suffix of ['World','Menu','Watch','Report'])layout[game+suffix]=keys.padLayout(game+suffix)
}
bindings()
addEventListener('lancade-keys',bindings)
function portrait(index){
  const pic=node('span',null,'head')
  pic.style.backgroundPositionY=(-index*32)+'px'
  pic.title=characters[index]
  return pic
}
const choose=skin=>send({type:'skin',skin})
$('skin').replaceChildren(...characters.map(name=>node('option',name)))
$('skin').onchange=()=>choose($('skin').selectedIndex)
$('zone').replaceChildren(...Object.entries(zones).map(([id,z])=>new Option(z.name,id)))
$('zone').onchange=()=>send({type:'zone',zone:$('zone').value})
$('minutes').replaceChildren(...Array.from({length:88},(_,i)=>new Option((i+3)+' min',String(i+3))))
$('areaCount').replaceChildren(...Array.from({length:8},(_,i)=>new Option(i?(i+1)+' Zonen':'1 Zone',String(i+1))))
for(const key of ['contest','minutes','events','areaCount'])$(key).onchange=()=>send({type:'domination',mode:$('contest').value,minutes:+$('minutes').value,events:$('events').value==='on',count:+$('areaCount').value})
for(const [field,choices] of Object.entries({weather,daylight})){
  $(field).replaceChildren(...Object.entries(choices).map(([id,label])=>new Option(label,id)))
  $(field).onchange=()=>send({type:'climate',field,value:$(field).value})
}
$('targetCount').replaceChildren(...Array.from({length:99},(_,i)=>new Option(String(i+1),String(i+1))))
$('targetCount').onchange=()=>send({type:'goals',total:+$('targetCount').value})
const gallery=node('details'),summary=node('summary'),current=node('span')
gallery.className='personal-gallery'
summary.append(current,node('span',document.documentElement.lang==='en'?'Change character':'Figur wechseln'))
$('cast').before(gallery)
gallery.append(summary,$('cast'))
const cast=characters.map((name,i)=>{
  const button=node('button')
  button.append(portrait(i),node('span',name))
  button.onclick=()=>{choose(i);gallery.open=false}
  $('cast').append(button)
  return button
})
function setup(){
  const self=me()
  $('skin').parentNode.hidden=!self
  $('skin').selectedIndex=self?.skin??0
  if(self&&current.dataset.skin!==String(self.skin)){
    current.dataset.skin=self.skin
    current.replaceChildren(portrait(self.skin),node('b',characters[self.skin]))
  }
  cast.forEach((button,i)=>{
    const owner=state.reserved.find(p=>p.skin===i&&p.id!==id)
    const label=characters[i]+(owner?' · '+owner.name:'')
    button.disabled=$('skin').options[i].disabled=!!owner
    button.title=label
    button.setAttribute('aria-label',label)
    button.setAttribute('aria-pressed',self?.skin===i)
  })
  const boss=id===state.hostId
  $('zone').value=state.zone
  $('targetCount').value=state.total
  $('minutes').value=state.minutes
  $('areaCount').value=state.areaCount
  $('contest').value=state.mode
  $('events').value=state.events?'on':'off'
  for(const field of ['weather','daylight']){
    $(field).value=state[field]
    $(field).disabled=!boss
  }
  $('distance').textContent=$('contest').selectedOptions[0].text
  for(const key of ['contest','minutes','events','targetCount','zone','areaCount']){
    $(key).disabled=!boss
    const hide=key==='targetCount'?state.mode!=='missions':key==='areaCount'?state.mode==='missions'||state.zone==='all':['minutes','events'].includes(key)&&state.mode==='missions'
    $(key).hidden=hide
    document.querySelector('label[for="'+key+'"]').hidden=hide
  }
  $('trackDetail').textContent=state.worldAvailable?
    'Alle Mitspieler erhalten Spielcode und ROM-Daten. Nur mit vertrauten Gästen spielen.':
    'Für die gemeinsame Welt braucht der Host die US-ROM und das WebAssembly-Modul.'
  bindings()
  $('seats').textContent=state.players.length+' / 12'
  $('bots').hidden=!boss
  $('start').hidden=!boss
  rosterBots($('add'),{host:boss,players:state.players,isBot:p=>p.level!=null,
    clear:()=>send({type:'bot',action:'clear'}),remove:id=>send({type:'bot',action:'remove',id}),fill:$('fill')})
  $('start').disabled=!state.worldAvailable||!state.players.length
  $('waiting').textContent=!boss?(me()?'Warte auf den Host':'Du schaust zu'):!state.worldAvailable?'Spielressourcen fehlen beim Host.':''
  $('players').replaceChildren(...state.players.map(p=>{
    const row=node('div',null,'player'),pic=portrait(p.skin),name=node('b',p.name+(p.id===id?' · Du':''))
    party.portrait(name,p.id);row.append(pic,name)
    if(p.level!=null&&boss){
      const select=$('level').cloneNode(true),remove=node('button','×')
      select.removeAttribute('id');select.selectedIndex=p.level;select.setAttribute('aria-label','Stärke '+p.name)
      remove.setAttribute('aria-label',p.name+' entfernen')
      select.onchange=()=>send({type:'bot',action:'level',id:p.id,level:select.selectedIndex})
      remove.onclick=()=>send({type:'bot',action:'remove',id:p.id})
      row.append(select,remove)
    }else if(p.level!=null)row.append(botLevelValue(levels[p.level]))
    else row.append(node('small',p.id===state.hostId?'Host':'Gast'))
    return row
  }))
}
for(const action of ['add','fill'])$(action).onclick=()=>send({type:'bot',action,level:$('level').selectedIndex})
$('start').onclick=()=>{enableAudio();send({type:'start'})}
function results(){
  const host=state.hostId===id,session=state.session,report=state.report
  if(state.match?.domination){
    const rows=[...state.players].sort((a,b)=>a.rank-b.rank).map(p=>({...p,own:p.id===id,
      detail:p.points+' Punkte · '+p.held+(p.held===1?' Gebiet':' Gebiete'),values:[p.captures,p.extra,p.points]}))
    podium.extra.replaceChildren()
    return podium.present({host,session,rows,report,send,canAdvance:!!me(),columns:['Eroberungen','Bonus','Punkte'],
      meta:'World Domination · '+state.match.ids.length+' Level · '+state.minutes+' min',
      stats:box=>{
        const table=statistics(['Spieler','Auszeichnungen','Bonus','Punkte'],rows.map(p=>({values:[p.name,p.awards.map(k=>awards[k]).join(', ')||'–',p.extra,p.points]})))
        if(profile()!=='original')rows.forEach((p,i)=>{
          if(!p.awards.length)return
          const icon=badge('score')
          if(!reduced())icon.classList.add('award-star')
          table.tBodies[0].rows[i].cells[1].prepend(icon)
        })
        box.append(table)
        const finishes=rows.filter(p=>p.lastFinish?.t===state.match.end)
        if(finishes.length)box.append(statistics(['Letzter Spieltick','Ergebnis'],finishes.map(p=>{
          const r=p.lastFinish,info=explainFinish(state.match.sites[r.id].rule,r)
          return {values:[p.name+' · '+place({scene:'level',level:r.id}),info.headline+' · '+info.reason+' · '+info.detail]}
        })))
      },
      again:host&&(()=>send({type:'start'})),againLabel:'Revanche',
      back:host?()=>send({type:'lobby'}):()=>party.back(),
      description:'Gebietspunkte und Eroberungen zählen zusammen. Pro Auszeichnung gibt es fünf zusätzliche Punkte.'})
  }
  if(state.match){
    const rows=[...state.players].sort((a,b)=>a.rank-b.rank).map(p=>({...p,own:p.id===id,
      detail:p.points+(p.points===1?' Punkt':' Punkte'),values:[p.points]}))
    podium.extra.replaceChildren()
    return podium.present({host,session,rows,report,send,canAdvance:!!me(),columns:['Punkte'],
      meta:zones[state.zone].name+' · '+state.match.total+(state.match.total===1?' Ziel':' Ziele'),
      stats:box=>box.append(statistics(['Nr.','Ziel','Punkt für'],state.match.history.map((entry,i)=>({
        values:[i+1,goals[entry.goal].title,entry.winners.map(uid=>state.players.find(p=>p.id===uid)?.name).join(' & ')]
      })))),
      again:host&&(()=>send({type:'start'})),againLabel:'Revanche',
      back:host?()=>send({type:'lobby'}):()=>party.back(),
      description:'Für jedes zuerst erreichte Ziel gibt es einen Punkt. Bei gleicher Punktzahl teilen sich Spieler den Platz.'})
  }
}
function snapshot(s){
  const changed=state?.phase!==s.phase||state.round!==s.round
  state=s
  if(changed){
    for(const cls of ['playing','cooperative'])document.body.classList.toggle(cls,s.phase==='world')
    if(s.phase!=='world')snes.close()
    if(s.phase!=='finished')podium.stop()
  }
  if(s.phase==='world')return snes.update(s,id)
  if(s.phase==='lobby')return setup()
  if(s.phase==='finished')results()
}
function phase(){return game+(state?.phase==='lobby'?'Menu':'Report')}
function action(a){
  if(!a||!state)return
  if(phase()===game+'Menu'){
    if(a==='start'||a==='add')return $(a).click()
    if(a==='back')return party.back()
    const buttons=[...$('panel').querySelectorAll('button:enabled,select:enabled,summary')].filter(e=>e.offsetWidth)
    const i=buttons.indexOf(document.activeElement)
    if(a==='confirm')return buttons[i]?.click()
    if((a==='left'||a==='right')&&buttons[i]?.tagName==='SELECT'){
      const select=buttons[i],n=select.options.length
      let index=select.selectedIndex
      do{index=(index+(a==='left'?n-1:1))%n}while(index!==select.selectedIndex&&select.options[index].disabled)
      if(index===select.selectedIndex)return
      select.selectedIndex=index
      return select.dispatchEvent(new Event('change'))
    }
    const step=['previous','up','left'].includes(a)?-1:1
    buttons[(i+step+buttons.length)%buttons.length]?.focus()
    return
  }
  if($('statistics').open){if(['back','stats','next'].includes(a))$('statistics').close();return}
  const choice={next:'nextAward',stats:'details',back:'reportBack',again:'again',skip:'skipReport',end:'finishReport'}[a]
  if(choice&&!$(choice).hidden)$(choice).click()
}
function clear(){padBefore.clear();snes.clear()}
addEventListener('blur',clear)
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!state||e.defaultPrevented)return
  if(state.phase==='world')return snes.key(e,true)
  const a=keys.action(phase(),e.code)
  if(a){e.preventDefault();if(!e.repeat)action(a)}
})
addEventListener('keyup',e=>{if(state?.phase==='world')snes.key(e,false)})
function pad(){
  if(!state||!document.hasFocus()||parent.document.querySelector('dialog[open]'))return
  let device
  try{device=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{return}
  const group=phase(),down=new Set()
  const pressed=n=>n<32?device.buttons[n]?.pressed:(device.axes[Math.floor((n-32)/2)]||0)*(n%2?1:-1)>.45
  if(device)for(const [a,codes] of Object.entries(layout[group]||{}))if(codes.some(pressed)){
    down.add(a)
    if(mode===group&&!padBefore.has(a)){snes.wake();action(a)}
  }
  padBefore=down;mode=group
}
function frame(now){
  if(state?.phase==='world'){snes.poll(layout.jumpprixWorld,layout.jumpprixWatch);snes.tick(now)}
  else pad()
  requestAnimationFrame(frame)
}
function connect(){
  if(stopped)return
  const ws=socket=party.gameSocket(window)
  ws.binaryType='arraybuffer'
  ws.onmessage=e=>{
    if(socket!==ws)return
    if(typeof e.data!=='string')return snes.frame(e.data)
    const m=JSON.parse(e.data)
    if(m.type==='welcome'){id=m.watch?null:m.id;$('notice').hidden=true;if(m.watch)send({type:'viewerFormat',raw:snes.raw})}
    if(m.type==='view')snes.view(m.id)
    if(m.type==='state'){
      if(m.timings)m.state.timings=m.timings
      snapshot(m.state)
    }
  }
  ws.onclose=e=>{
    if(stopped||socket!==ws)return
    clear();snes.close();$('notice').hidden=false
    if(e.code===4001&&e.reason==='SNES'){text($('notice'),'SNES angehalten. Tritt über die Lobby erneut bei.');return}
    if(e.code>=4001&&e.code<=4004){text($('notice'),'Spiel geschlossen oder in anderem Tab aktiv.');return}
    text($('notice'),'Verbindung unterbrochen · Neuer Versuch …')
    setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;snes.close();socket?.close()})
if(party){connect();requestAnimationFrame(frame)}else location.replace('/')

parent.PARTY?.tv?.(window,()=>state,(p,cut)=>{if(cut)send({type:'view',id:p.id})})
