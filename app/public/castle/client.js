import {roomMenu} from '../room-menu.js'
import {bosses,traits,rescue,prizes,legacies,choices as heroChoices,milestones,available,slotLevels,capacity,freeSlot} from './advancement.js'
import {previewStrip} from './forecast.js'
import {rosterBots} from '../bot-controls.js'
import {reinforcements,bossName} from './reinforcements.js'
import {defaults,canTarget,settings,botLevels,heroes,heroColor,mana,attributes,aimed,buildings,tech,upgradeLock,mineIncome,unlocked,upgrade,goods,curses,nextXP,enemyLabel,waveLeader,distance,blocked,equipment,equipped,inventoryItem,relicStart,activeSkills,passives,hotkeys,maxLevel,talentLock,spellCapacity,spellSource,raidBoss,finalWave,counters,waveFor,bossPath,roles,mapTitle} from './rules.js'
import {inside,waveTicks,upgradeSeconds,upgradeBenefits,skillValue,canShop,heroAttack,attackInterval,attackRange,recovery,defense,healthRegen,manaRegen,aura,supportPower,researchSeconds} from './rules.js'
import {Field,heroName,preview,ready} from './field.js'
import {art,playerTile,setPortraitTheme} from './art.js'
import {maxPitch} from './perspective.js'
import {entries,choices,assignments,heroFaces,goodsSymbol} from './symbol-catalog.js'
import {mountEditor} from './symbol-editor.js'
import {libraryIcon,skillSymbol,equipmentSymbols,researchSymbols,relicSymbols,
 mercenarySymbol,curseSymbols,counterSymbols,commandSymbols,auraSymbols,resourceSymbols} from './symbols.js'
import {shrineTile} from './landmarks.js'
import {portalsClosed} from './overview.js'
import {score as musicPlayer} from './music.js'
import {castleAudio} from './audio.js'
import {quarry,quarrySeconds,buildingFunds,buildingCurrency,repairAmount,repairCost,repairCooldown,courtyardOnly,repairKit,expansionCooldown,spellCooldown,curseCooldown,counterCooldown,respawnTime} from './rules.js'
import {pick,resolve,context,cursors,same,boxHitsHero,healthColor} from './selection.js'
import {spriteRow} from './motion.js'
import {castRange,buildSite,range,mapFor,castleStages,completedWaves,buildingLock,researchLock,skillLevels,skillOrder,skillGain,serviceStatus} from './rules.js'
import {report,stopReport} from './report.js'
import {liveStandings} from './results.js'
import {enemyRange,petReach} from './units.js'
import {groundHeight} from './enfos.js'
const $=s=>document.getElementById(s)
const bindings=parent.PARTY?.keys
const keyName=code=>(bindings?.label('castle',code)||code.replace(/^Key|^Digit/,'')).split(' / ')[0].replaceAll('&','&amp;').replaceAll('<','&lt;')
let ws,room,state,h,t,field,mode,selected,panel='',toastTimer,drag=false
let sound,audio,muted=false
const play=id=>audio?.play(id)
let music,phase='setup'
function soundtrack(next){
 if(phase===next)return
 phase=next
 music?.change(next)
}
function toggleSound(){
 muted=!muted
 audio?.mute(muted)
 music?.mute(muted)
 $('setupSound').textContent=muted?'Ton aus':'Ton an'
}
$('setupSound').onclick=toggleSound
function acknowledge(action){
 if(!muted&&!room.watch&&!state.winners&&t.hp&&!h.dead&&ownSelected())audio?.say(h.k,action)
}
const send=(type,data={})=>{
 if(ws.readyState!==1||type!=='view'&&(room?.watch||state?.view!=null&&!['pause','resume'].includes(type)))return
 if(type==='attack'){
  const target=t.mobs.find(a=>a.id===data.i)
  if(target&&!canTarget(h,target))return toast('Nahkämpfer können Flieger nicht direkt angreifen')
 }
 ws.send(JSON.stringify({type,...data}))
 if(type==='build')play('thunk')
 if(['move','attack','patrol','follow'].includes(type)){
  field.markOrder(type,data)
  acknowledge(type==='attack'||data.attack?'attack':'move')
 }
}
function toast(msg){
 clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=msg
 toastTimer=setTimeout(()=>$('toast').hidden=true,2800)
}
const battlePause=$('battlePause')
battlePause.oncancel=e=>e.preventDefault()
$('resumeBattle').onclick=()=>send('resume')
function syncPause(name){
 if(!name){battlePause.close();return}
 close()
 drag=false
 field.keys.clear()
 cancelBox()
 $('pauseInfo').textContent=name+' hat pausiert. Alle Mitspieler können die Partie fortsetzen.'
 $('resumeBattle').hidden=!!room.watch
 if(!battlePause.open)battlePause.showModal()
}
function unlock(){
 if(!sound){
  sound=new AudioContext()
  audio=castleAudio(sound)
  audio.mute(muted)
  music=musicPlayer()
  music.mute(muted)
  music.change(phase)
 }else music.resume()
 if(sound.state==='suspended')sound.resume()
}
document.addEventListener('pointerdown',unlock)
document.addEventListener('keydown',unlock)
const position=(k,n,rows)=>k%n*100/(n-1)+'% '+Math.floor(k/n)*100/(rows-1)+'%'
const picture=(cls,pos)=>'<i class="'+cls+'" aria-hidden="true" style="background-position:'+pos+'"></i>'
const icons=new WeakMap()
// Native portrait atlas, in class order. Avoid the intermediate square faces.
function devicePixel(){
 document.documentElement.style.setProperty('--pixel',1/window.devicePixelRatio+'px')
}
devicePixel()
window.addEventListener('resize',devicePixel)
function portrait(k,cls='face',owner=h){
 if(cls!=='tower')return '<i class="face" aria-hidden="true">'+symbol(heroFaces[k],'nativeFace')+'</i>'
 const theme=field?.theme??0
 const tint=owner&&heroColor(owner)
 return structureIcon(playerTile(art.structures,k*128,theme*256,128,128,/^#[a-f0-9]{6}$/i.test(tint)?tint:'#98b9d1'))
}
function structureIcon(tile){
 if(!icons.has(tile))icons.set(tile,tile.toDataURL())
 return '<i class="tower" aria-hidden="true" style="background-image:url('+icons.get(tile)+');background-size:100%"></i>'
}
const opts=(list,value,numeric=false,format=v=>v)=>list.map((v,i)=>'<option value="'+(numeric?v:i)+'" '+((numeric?v:i)===value?'selected':'')+'>'+format(v)+'</option>').join('')
const button=(key,text,tip='',off=false,cls='')=>'<button data-cmd="'+key+'" class="'+cls+'" data-tip="'+tip+'" '+(off?'disabled':'')+'>'+text+'</button>'
function symbol(slot,cls='ability'){
 return libraryIcon(assignments.current(slot),cls)
}
const icon=(hero,i,rank)=>symbol(skillSymbol(hero,i,rank),hero>=6?'ability legend':'ability')
function itemIcon(i){
 if(i>=relicStart)return symbol(relicSymbols[i-relicStart])
 if(i>=goods.length)return symbol(equipmentSymbols[i-goods.length])
 return symbol(goodsSymbol(i))
}
let swapFrom=null
// Advance the sector from server time, so pauses and guest views stay in sync.
function clockFace(image,key,remaining){
 if(!remaining)return image
 return image.replace('</i>','<b class="sector" data-clock="'+key+'"></b></i>')
}
function syncClocks(){
 for(const face of $('match').querySelectorAll('[data-clock]')){
  const k=face.dataset.clock
  const [left,total]=k==='castle'?[t.expansionCD,expansionCooldown]:k==='spell'?[t.spellCD,spellCooldown]:
   k==='counter'?[h.counter,counterCooldown]:k==='curse'?[h.sabotage,curseCooldown]:
   k==='respawn'?[h.dead,respawnTime(h)]:[h.cd[k],recovery(h,+k)]
  face.style.setProperty('--remaining',Math.min(1,(left||0)/total)*360+'deg')
 }
}
const actionLabel=(id,text,col,casting=false)=>(
 col==null?symbol(commandSymbols[id]):clockFace(icon(id,col,h.skills[col]),col,casting&&h.cd[col])
)+'<span>'+text.replace(/^([A-Z]) · /,'<em>$1</em> ')+'</span>'
// A new snapshot can arrive between pointerdown and click. Keep the same
// controls (and keyboard focus) while values, ranks and availability change.
function updateProgressPanel(el,markup){
 const template=document.createElement('template')
 template.innerHTML=markup
 const content=template.content
 const existing=[...el.querySelectorAll('button[data-cmd]')]
 const next=[...content.querySelectorAll('button[data-cmd]')]
 if(existing.length!==next.length||existing.some((b,i)=>b.dataset.cmd!==next[i].dataset.cmd))return false
 for(const [i,b] of existing.entries()){
  const fresh=next[i]
  b.disabled=fresh.disabled
  b.dataset.tip=fresh.dataset.tip
  if(b.innerHTML!==fresh.innerHTML)b.innerHTML=fresh.innerHTML
 }
 for(const selector of ['h2','.pointCount','.heroStats','.heightInfo','.skillList','.studyStatus','.milestones']){
  const current=el.querySelector(selector),fresh=content.querySelector(selector)
  if(current&&fresh&&current.innerHTML!==fresh.innerHTML)current.innerHTML=fresh.innerHTML
 }
 return true
}
function html(id,value){
 const el=$(id)
 if(el.last!==value){
  const scroll=el.scrollTop
  let markup=value
  if(['identity','actions','bag','panel','status','guide'].includes(id)){
   markup=markup.replace(/(<em>|>)(F1|Tab|[QWFREBAHSMPGUV1-6])(?=<\/em>| · )/g,(_,prefix,key)=>
     prefix+keyName(key.length>1?key:(/\d/.test(key)?'Digit':'Key')+key))
    .replace('Leertaste zentriert',keyName('Space')+' zentriert')
    .replace('Pfeile, mittlere',['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].map(keyName).join(' / ')+', mittlere')
    .replace('>Q W F R<','>'+['KeyQ','KeyW','KeyF','KeyR'].map(keyName).join(' ')+'<')
    .replace('>1–6<','>'+[1,2,3,4,5,6].map(i=>keyName('Digit'+i)).join(' ')+'<')
  }
  const stable=panel==='hero'||(panel==='service'&&markup.includes('class="studyStatus"')&&el.querySelector('.studyStatus'))
  if(id!=='panel'||!stable||!updateProgressPanel(el,markup))el.innerHTML=markup
  el.last=value;el.scrollTop=scroll
 }
}
function battlefieldSetting([key,[label,list,,tip]]){
 const {host,config}=room
 const endless=key==='finale'&&config.waves===0
 if(endless)tip='Die letzte Burg spielt weiter, bis auch sie fällt. Es gibt keinen Endgegner.'
 return `<label data-tip="${tip}" ${host&&!endless?'':'tabindex="0"'}>
  ${label} <span class="helpMark" aria-hidden="true">?</span>
  <select data-key="${key}" ${host&&!endless?'data-tip="'+tip+'"':'disabled'}>
   ${endless?'<option>Bis zur letzten Burg</option>':opts(list,config[key],typeof list[0]==='number',v=>key==='layout'?mapTitle(v):key==='waves'&&v===0?'Endlos':v)}
  </select>
 </label>`
}
function playerText(name){
 return name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function lineupSlot(a){
 const {id,host,config}=room
 const tip='Leicht baut einfache Türme und nutzt die erste Fähigkeit. Mittel verteidigt das Tor, baut Spezialtürme und nutzt Flüche. Schwer stimmt Forschung und Versorgung ab, verteilt Attribute nach Klasse und setzt Tränke und Zauber gezielt ein.'
 const level=a.bot?`<select aria-label="Bot-Stärke für ${playerText(a.name)}" data-bot="${a.id}" data-tip="${tip}" ${host?'':'disabled'}>${opts(botLevels,a.botLevel)}</select>`:''
 const team=config.mode===2?`<select aria-label="Team" data-team="${a.id}" ${host?'':'disabled'}>${opts(Array.from({length:12},(_,i)=>'Team '+(i+1)),a.team-1)}</select>`:''
 return `<div class="slot">${portrait(a.k)}
  <b style="color:${heroColor(a)}">${playerText(a.name)}${a.id===id?' · Du':''}</b>
  <select aria-label="Held" data-hero="${a.id}" ${a.id===id||a.bot&&host?'':'disabled'}>${opts(heroes.map(v=>v[0]),a.k)}</select>
  ${level}${team}${host&&a.bot?button('remove '+a.id,'×','Bot entfernen'):''}</div>`
}
const menu=roomMenu({
 side:document.querySelector('#hall .options'),
 game:[$('settings')],rules:[$('advancedSettings')],players:[$('add'),$('lineup')],
 defaults,
 help:['Wähle einen Helden und baue Türme entlang der Wege. Nutze Gold für den Ausbau und Erfahrung für neue Fähigkeiten.',
 'Im Koop gewinnt ihr gemeinsam. Im Wettkampf zählt die letzte Burg oder die gewählte Endwertung. Teams legst du unter Spieler fest.'],
 apply(values,now){
  for(const key of Object.keys(defaults))if(values[key]!==now[key]||key==='land'&&values.layout!==now.layout)send('set',{key,value:values[key]})
 }
})
const basic=new Set(['mode','layout','land','difficulty','waves','wait'])
function setup(){
 if(!room)return
 const {config:c,seats,host,id}=room, me=seats.find(s=>s.id===id)
 if(!me){$('start').disabled=true;$('add').hidden=true;return}
 const profile=parent.document.getElementById('gameProfile')
 const nick=$('nickProfile'),placeholder=host&&!parent.PARTY?.linked&&me.name==='Host'
 nick.hidden=room.watch||!profile
 nick.textContent=placeholder?'Nickname festlegen':me.name
 nick.title=placeholder?'LANcade-Profil öffnen':me.name+' · Profil öffnen'
 nick.onclick=()=>{
  profile.click()
  if(placeholder)parent.document.getElementById('nick')?.select()
 }
 $('roster').inert=!!room.watch
 const k=me.k,[name,role,hp,dmg,,skills,tips]=heroes[k]
 html('roster',heroes.map(([n,r],i)=>button('choose '+i,portrait(i)+'<b>'+n+'</b>',r,false,i===k?'on':'')).join(''))
 html('identity','<div class="spread"><h3>'+name+' · '+role+'</h3><span>'+hp+' Leben · '+dmg+' Angriff</span></div><div class="spells">'+activeSkills.map(i=>'<span data-tip="'+tips[i]+'">'+icon(k,i)+'<em>'+hotkeys[i]+'</em> '+skills[i]+'</span>').join('')+'</div><div style="margin-top:.55em"><small>Passiv · '+passives.map(i=>'<span data-tip="'+tips[i]+'">'+icon(k,i)+skills[i]+'</span>').join(' &nbsp; / &nbsp; ')+'</small></div>')
 html('guide','<h3>Dein Auftrag</h3><p>'+['Schützt eure gemeinsame Burg vor allen Wellen.','Verteidige deine Burg länger als deine Rivalen.','Verteidigt eure Burg und schwächt andere Teams mit Flüchen.'][c.mode]+'</p><small>Held per Klick, Auswahlrechteck oder F1 wählen. Hero Respawn nach 30 s plus Heldenstufe. Fähigkeiten ab Stufe 2, 4, 6, 9, 12 und 15. Nach Welle 1 das Schloss ausbauen.</small>')
 for(const [i,choice] of [...$('roster').children].entries())choice.setAttribute('aria-pressed',String(i===k))
 rosterBots($('add'),{host,players:seats,isBot:p=>p.bot,
   remove:id=>send('remove',{id}),fill:()=>send('bot',{fill:true})})
 const needsTeam=c.mode&&new Set(seats.map(p=>c.mode===1?p.slot:p.team)).size<2
 menu(host,c,seats.length+'/12',needsTeam?(seats.length<2?'Füge unter „Spieler“ einen Bot hinzu oder wähle eine gemeinsame Burg.':'Teile die Spieler auf zwei Teams auf.'):'')
 $('start').disabled=!host||!!needsTeam
 const fields=Object.entries(settings)
 html('advancedSettings','<div class="grid">'+fields.filter(([k])=>!basic.has(k)).map(battlefieldSetting).join('')+'</div>')
 html('settings','<div class="grid"><button id="enlarge" aria-haspopup="dialog" aria-label="'+mapTitle(c.layout)+' vergrößern" data-tip="Karte vergrößern"><canvas id="preview" width="416" height="896"></canvas></button>'+fields.filter(([k])=>basic.has(k)).map(battlefieldSetting).join('')+'</div>')
 preview($('preview'),c)
 $('enlarge').onclick=()=>{
  $('tool').hidden=true
  showMap(c)
  $('mapPreview').showModal()
 }
 if($('mapPreview').open)showMap(c)
 html('lineup','<div class="slots">'+seats.map(lineupSlot).join('')+'</div><p style="margin-top:.8em"><small>'+['Alle Helden verteidigen dieselbe Burg.','Jeder verteidigt eine eigene Burg.','Der Host teilt die Teams ein. Jedes Team hat eine Burg.'][c.mode]+'</small></p>')
 $('lineup').querySelectorAll('.slot > b').forEach((el,i)=>parent.PARTY.portrait(el,seats[i].id))
}
function showMap(c){
 const map=mapFor(c.layout,c.land),large=$('largeMap'),scale=Math.min(1100/map.W,920/map.H)
 $('mapName').textContent=mapTitle(c.layout)
 large.width=Math.round(map.W*scale);large.height=Math.round(map.H*scale)
 preview(large,c)
}
const editor=$('symbolEditor')
$('editSymbols').onclick=()=>{
 if(!$('symbolHost').shadowRoot){
  const root=$('symbolHost').attachShadow({mode:'open'})
  mountEditor(root,entries,choices,assignments,setup,()=>editor.close())
  const css=document.createElement('link')
  css.rel='stylesheet'
  css.href=new URL('./symbol-editor.css',import.meta.url)
  root.prepend(css)
 }
 editor.showModal()
}
editor.onclose=()=>{
 for(const dialog of $('symbolHost').shadowRoot?.querySelectorAll('dialog[open]')??[])dialog.close()
}
$('closeMap').onclick=()=>$('mapPreview').close()
$('add').onclick=()=>send('bot')
$('start').onclick=()=>send('start')
$('settings').onchange=$('advancedSettings').onchange=$('lineup').onchange=e=>{
 const {key,hero,team,bot}=e.target.dataset,v=+e.target.value
 if(bot)send('botLevel',{id:bot,level:v})
 if(key)send('set',{key,value:v})
 if(hero)send('choose',{id:hero,k:v})
 if(team)send('team',{id:team,team:v+1})
}
const decision=$('decision')
const battleEnd=$('battleEnd')
function showBattleEnd(){
 const won=state.winners.includes(t.id)
 battleEnd.dataset.result=room.watch?'watch':won?'won':'lost'
 battleEnd.querySelector('strong').textContent=room.watch?'Schlacht beendet':won?'Sieg':'Niederlage'
 battleEnd.querySelector('small').textContent='Welle '+state.wave+' · '+t.kills+' Abschüsse · '+(t.hp?t.hp+' Burg-LP':'Burg gefallen')
 // Keep the ruins visible until the camera arrives. The server's
 // five-second result timer continues independently.
 battleEnd.hidden=!!(!t.hp&&field.travel)
}
let decisionRound
decision.oncancel=e=>e.preventDefault()
decision.onclose=()=>{if(decisionRound&&!decision.open)decision.showModal()}
function hideDecision(){
 decisionRound=null
 decision.close()
 $('match').inert=false
}
function chooseReport(round){
 battleEnd.hidden=true
 decisionRound=round
 $('outcome').textContent=room.config.waves===0?'Letzte Burg gefallen':room.watch?'Schlacht beendet':t.hp?'Burg gehalten':'Burg gefallen'
 $('decisionNote').textContent=room.host?'Beim Verwerfen kehrt ihr ohne Wertung zur Heldenwahl zurück.':'Die Spielleitung entscheidet über die Auswertung.'
 $('decisionActions').hidden=!room.host
 for(const type of ['showReport','discard'])$(type).onclick=()=>send(type,{round})
 if(!decision.open)decision.showModal()
}
function connect(){
 if(!parent.PARTY)return location.replace('/?spiel=castle')
 ws=parent.PARTY.gameSocket(window)
 ws.onclose=e=>{
  audio?.stop()
  soundtrack('')
  if([4001,4002,4003,4004].includes(e.code)){toast(e.reason);return}
  toast('Verbindung unterbrochen …');setTimeout(connect,1100)
 }
 ws.onmessage=e=>{
  const m=JSON.parse(e.data)
  if(m.type==='decision')return chooseReport(m.round)
  if(m.type==='error'){play('error');return toast(m.message)}
  if(m.type==='report'){
   battleEnd.hidden=true
   syncPause(null)
   hideDecision()
   if(phase==='alliance'||phase==='horde'){
    audio?.stop()
    soundtrack('')
   }
   close()
   return report(m,room,h.slot,send,play,soundtrack)
  }
  if(m.type==='room'){
   if(room?.config.land!==m.config.land)setPortraitTheme(m.config.land)
   room=m
   const waiting=m.phase==='setup'
   if(!waiting){$('mapPreview').close();editor.close()}
   $('setup').hidden=!waiting;$('match').hidden=waiting
   if(waiting){
    battleEnd.hidden=true
    syncPause(null)
    hideDecision()
    if(phase!=='setup')audio?.stop()
    soundtrack('setup')
    stopReport()
    if(field){
     field.dispose()
     for(const id of ['top','actions','status','bag','liveRank','forecast','bossCards','decisions'])html(id,'')
     $('hint').textContent=$('notice').textContent=''
     $('world').getContext('2d').reset()
     $('mini').getContext('2d').reset()
    }
    field=state=h=t=selected=mode=null;panel='';$('result').hidden=$('panel').hidden=true
    setup()
   }
  }
  if(m.type==='state'){
   const switching=m.view!==state?.view
   if(switching){
    close()
    field?.dispose()
    field=selected=null
    drag=false
    $('tool').hidden=true
   }
   if(!field){
    field=new Field($('world'),$('mini'),room.config)
    field.pitch=preferredPitch
   }
   if(!switching&&t&&m.team.castle>t.castle)toast(castleStages[m.team.castle-1].name+' fertig · Neue Baupläne verfügbar')
   const hero=m.team.heroes.find(a=>a.id===(m.view??room.id))
   if(!switching&&h&&hero?.level>h.level){
    const learned=skillOrder.filter(i=>!h.skills[i]&&hero.skills[i]).map(i=>heroes[hero.k][5][i])
    if(capacity(hero)>capacity(h))learned.push('Inventarplatz '+capacity(hero))
    for(const [level,title] of milestones)if(level>h.level&&level<=hero.level)learned.push(title)
    if(learned.length)toast('Freigeschaltet · '+learned.join(' · '))
   }
   if(!switching&&hero&&h){
    const relic=hero.bag.find(k=>k>=relicStart&&!h.bag.includes(k))
    if(relic!=null)toast('Reliquie erhalten · '+inventoryItem(relic)[0])
   }
   const pickup=m.team.fx.find(f=>f.type==='pickup'&&f.actor===hero?.id)
   if(pickup)toast(pickup.gold?'Aufgesammelt · +'+pickup.gold+' Gold':pickup.item===repairKit?'Burg repariert · +'+pickup.amount+' LP':'Aufgesammelt · '+goods[pickup.item][0])
   const previous=state
   const returned=!switching&&h?.dead&&hero&&!hero.dead&&!room.watch&&m.view==null
   state=m;t=m.team;h=hero
   const other=hero&&(room.watch||hero.id!==room.id)
   const view=$('view')
   view.toggleAttribute('data-watching',!!other)
   if(hero)view.style.setProperty('--view-color',heroColor(hero))
   else view.style.removeProperty('--view-color')
   if(!h)return
   if(switching){
    field.center(h)
    if(!previous&&!m.winners&&t.hp&&m.tick<15&&!room.watch)field.intro(h)
    if(!m.winners)selected={kind:'heroes',id:h.id}
   }
   for(const id of ['status','actions','bag'])$(id).inert=!!room.watch||m.view!=null||!t.hp
   soundtrack([2,3,5].includes(room.config.land)?'horde':'alliance')
   field.update(m)
   if(returned&&t.hp&&!m.winners)field.focus(h)
   if(!switching&&m.team.hp===0&&previous?.team.hp&&!m.winners){
    close();cancelBox();drag=false;field.keys.clear()
   }
   if(m.pausedBy||battlePause.open)syncPause(m.pausedBy)
   audio?.frame(previous,m,h,field,room.watch||m.view!=null)
   hud()
   if(m.winners){
    if(!decision.open&&!previous?.winners&&room.phase!=='finished')showBattleEnd()
    close()
    cancelBox()
    field.keys.clear()
    drag=false
    $('match').inert=true
    $('notice').textContent=room.config.waves===0?'Letzte Burg gefallen':room.watch?'Schlacht beendet':t.hp?'Burg gehalten':'Burg gefallen'
    $('hint').textContent=''
   }
  }
 }
}
const bar=(n,max,color,text)=>'<div class="bar" style="background:linear-gradient(to right,'+color+' '+Math.round(n/max*100)+'%,#0b0c12 0)">'+text+'</div>'
const ownSelected=()=>same(selected,'heroes',h?.id)
const selectedBuilding=()=>selected?.kind==='buildings'?resolve(selected,t,field.map):null
const heroButton=()=>button('hero',portrait(h.k)+'<span>F1 · Held</span>','Held auswählen · erneut drücken zum Zentrieren',false,'recall')
const focusIcon=image=>button('focus',image+'<span class="srOnly">Auswahl zentrieren</span>','Ansicht auf die Auswahl zentrieren',false,'focusIcon')
const patrolButton=()=>button('patrol','P · Patrouille','Zwischen deiner Position und dem Ziel patrouillieren',!!h.dead,h.patrol||mode?.type==='patrol'?'on':'')
const keep=i=>picture('tower stronghold'+(i===4&&portalsClosed(state,room.config)?' closed':''),position(i+5*(field?.theme??0),5,4))
function progress(remaining,seconds){
 const fraction=1-remaining*room.config.speed/(seconds*100)
 return bar(fraction,1,'#976020','Ausbau'+' · '+Math.floor(fraction*100)+' % · '+Math.ceil(remaining)+' s')
}
function repairButton(){
 if(t.castle<3||!t.hp)return ''
 const amount=repairAmount(t,room.config)
 const label=t.repairCD?'Reparatur · '+Math.ceil(t.repairCD)+' s':amount?'+'+amount+' LP · '+repairCost+' Stein':'Burg unbeschädigt'
 return button('repair',actionLabel('build',label),'Burg reparieren · bis zu 5 % Burgleben · alle '+repairCooldown+' s',!!h.dead||!!t.repairCD||!amount||t.stone<repairCost)
}
function stoneTip(){
 const pit=t.buildings.find(o=>o.k===quarry&&!o.time)
 return 'Stein für das Team · '+t.stoneProgress+'/3 Abschüsse · +10 je Boss'+(pit?' · Steinbruch +1 alle '+quarrySeconds(pit.level)+' s':'')
}
function expandButton(){
 const next=castleStages[t.castle]
 if(!next)return ''
 const wait=completedWaves(state)<next.wave
 const seconds=Math.ceil(next.seconds*100/room.config.speed)
 const text=t.expansion?'Ausbau · '+Math.ceil(t.expansion)+' s':(wait?'Nach Welle '+next.wave:next.name)+' · '+next.cost+' Stein'
 const missing=Math.max(0,next.cost-t.stone)
 const tip=t.expansionCD?'Ausbau in '+Math.ceil(t.expansionCD)+' s':t.expansion?'Bereits bezahlt':next.name+' · '+seconds+' s · '+next.cost+' Stein'+(missing?' · Es fehlen '+missing+' Stein':'')+(h.dead?' · Held gefallen':'')
 const img=clockFace(symbol(commandSymbols.upgrade),'castle',t.expansionCD)
 return button('expand '+(t.castle+1),img+'<span><em>U</em> '+(t.expansionCD?'Ausbau gesperrt':text)+'</span>',tip,!!t.expansion||!!t.expansionCD||wait||!!h.dead||!!missing,'expandAction')
}
function passiveAuras(a){
 if(a.dead)return ''
 const effects=[]
 for(const k of [9,10,11,12]){
  const level=aura(t,a,k)
  if(level)effects.push([buildings[k][0]+' · +'+supportPower(k,level)+[' LP/s',' % Schutz',' % Angriff',' MP/s'][k-9],symbol(auraSymbols[k])])
 }
 const shrine=field.map.shrine
 if(shrine&&distance(a,shrine)<=shrine.radius)effects.push(['Heilungsschrein · +'+fmt(shrine.rate*100)+' % LP/s',symbol(auraSymbols.shrine)])
 return effects.map(([tip,img])=>'<span data-tip="'+tip+'">'+img+'</span>').join('')
}
function heroPortrait(a){
 const badges=passives.filter(i=>a.skills[i]).map(i=>{
  const tip='Passiv · '+heroes[a.k][5][i]+' · Rang '+a.skills[i]+' · '+skillValue(a,i)
  return '<span data-tip="'+tip+'" aria-label="'+tip+'">'+icon(a.k,i,a.skills[i])+'<b>'+a.skills[i]+'</b></span>'
 })
 return '<section class="heroPortrait">'+focusIcon(a===h?clockFace(portrait(a.k),'respawn',a.dead):portrait(a.k))+'<div class="buffs">'+badges.join('')+'</div></section>'
}
function inspect(c,a){
 const kind=selected?.kind
 let image='',name='',description='',stats='',detail='',actions='',benefits=''
 if(kind==='castle'){
  image=t.castle?keep(t.castle-1):symbol(resourceSymbols.ruin)
  name=t.castle?castleStages[t.castle-1].name+' · Stufe '+t.castle:'Ruine · Vorposten errichten'
  stats=bar(t.hp,c.base,healthColor(t.hp,c.base),t.hp+' / '+c.base)
  if(t.expansion)stats+=progress(t.expansion,castleStages[t.castle].seconds)
  description=settings.gate[1][c.gate]+' · '+t.breaches+' Durchbrüche'
  const next=castleStages[t.castle]
  detail=next?'Nächste Stufe · '+next.plans.filter(k=>k!==8||room.config.fog).map(k=>buildings[k][0]).join(', '):'Voll ausgebaut · '+t.kills+' Abschüsse'
  actions=button('open castle',actionLabel('plan','Ausbauplan'))+expandButton()+repairButton()
  if(!t.hp){
   name='Schloss zerstört';image=symbol(resourceSymbols.ruin);actions='';detail=t.kills+' Abschüsse'
   stats=bar(0,c.base,'#952b18','0 / '+c.base)
  }
 }else if(kind==='shrine'){
  image=structureIcon(shrineTile(field.theme));name='Heilungsschrein'
  description='Passive Heilung · Radius '+a.radius
  stats='<p>+'+fmt(a.rate*100)+' % der maximalen LP pro Sekunde</p>'
  detail='Heilt alle lebenden Helden im grünen Kreis. Kostenlos und ohne Aktivierung.'
  actions=button('visitShrine','Zum Schrein laufen',detail,!!h.dead)
 }else if(kind==='portal'){
  const wave=state.wave+(state.pause?1:0),boss=raidBoss(wave,c)&&bossPath(wave,c,field.map.paths.length)===selected.id
  image=keep(4);name='Gegnerportal '+(selected.id+1)
  const closed=portalsClosed(state,c)
  description=closed?'Portal geschlossen':'Welle '+wave+' · '+waveFor(wave)[0]+(boss?' · '+waveLeader(wave):'')
  stats='<p>'+t.mobs.filter(m=>m.path===selected.id&&!m.hidden).length+' sichtbare Gegner auf diesem Weg</p>'
  detail=closed?'Kein weiterer Nachschub':waveFor(wave)[1]
 }else if(kind==='mobs'||kind==='pets'){
  const enemy=kind==='mobs',row=spriteRow(a,enemy?1:2)
  const model=enemy&&reinforcements[a.skin]
  image=model?'<i class="tower unit" aria-hidden="true" style="background-image:url(art/packs/'+model.id+'.png);background-size:500% auto;background-position:75% 0"></i>':picture('tower unit',position(row,8,4))
  name=enemy?bosses[a.crown]?.[0]??enemyLabel(a):a.royal?'Königsgarde':a.k===0?'Söldner':a.k===7?'Skelett':'Wächter'
  description=enemy?[bossName(a)&&model.name,roles[a.role][0],a.trait,a.resist?'Resistenz gegen '+a.resist:''].filter(Boolean).join(' · '):(a.k===0?'Angeworben von ':'Beschworen von ')+playerText(t.heroes.find(o=>o.id===a.owner).name)
  stats=a.max?bar(a.hp,a.max,enemy?'#ba4033':healthColor(a.hp,a.max),a.hp+' / '+a.max):'<p>Noch '+Math.ceil(a.life)+' s</p>'
  detail=a.hunt?'Bonusjagd · Entkommene Gegner richten keinen Schaden an':enemy?'Angriff '+a.dmg+' · Reichweite '+(a.crown===2?410:enemyRange(a))+' · '+roles[a.role][1]+(a.boss?' · Folgezauber innerhalb von 2 s verursachen 55 % Schaden':''):(a.life?'Noch '+Math.ceil(a.life)+' s · ':'')+'Reichweite '+petReach+(a.royal?' · Verteidigt die Burg.':' · Bewacht den Helden im Umkreis von 185.')
 }else if(kind==='heroes'){
  image=portrait(a.k);name=playerText(a.name)
  description=passiveAuras(a)+heroes[a.k][0]+' · Stufe '+a.level
  stats=bar(a.hp,a.max,healthColor(a.hp,a.max),a.hp+' / '+a.max)+bar(a.mp,a.cap,'#225cb2',a.mp+' / '+a.cap)
  detail=a.dead?'Gefallen · Hero Respawn in '+Math.ceil(a.dead)+' s':'Verbündeter · Angriff '+a.damage+' · Reichweite '+attackRange(a,t)
 }else if(kind==='buildings'){
  image=portrait(a.k,'tower',t.heroes.find(o=>o.id===a.owner));name=buildings[a.k][0]
  description=playerText(t.heroes.find(o=>o.id===a.owner).name)+' · Stufe '+a.level
  stats='<p>'+buildings[a.k][2]+'</p>'
  const busy=a.time||a.study
  detail=busy?'Noch '+Math.ceil(a.time||a.study.time)+' s':range(a,t)?'Reichweite '+Math.round(range(a,t)):'Einsatzbereit'
  if(a.k===16){
   if(!busy)stats=bar(a.mana,spellCapacity,'#225cb2',a.mana+' / '+spellCapacity+' Mana')
   actions=button('open curse','Zaubern','',!!busy)
  }else if(a.k===15)actions=button('open service',actionLabel('shop','Shop'),'Beim Händler einkaufen',!!busy)
  else if(a.k===13||a.k===14){
   const available=tech.filter((_,i)=>a.k===(i<6?13:14)&&!researchLock(t,h,i,a)).length
   const info=a.k===13?'Schaltet Türme und Ausbaustufen frei. Verbessert Schaden, Reichweite und Feuerrate.':'Erhöht Kraft, Vitalität und Geist aller Helden.'
   actions=button('open service','Forschung'+(!a.time&&available?' · '+available:''),info,!!a.time,!a.time&&available?'primary':'')
   if(!a.time)detail=a.study?tech[a.study.i][0]+' · noch '+Math.ceil(a.study.time)+' s'+(a.queue?.length?' · '+a.queue.length+' warten':''):info
  }else if((a.k===9||a.k===12)&&!busy){
   stats='<p>Passiv · +'+supportPower(a.k,a.level)+(a.k===9?' LP/s':' MP/s')+'</p>'
   detail=(a.k===9?'Heilt':'Spendet Mana für')+' alle Helden im Radius '+Math.round(range(a,t))+'. Nur die stärkste Aura wirkt.'
  }
  if(a.time&&a.level>1)stats+=progress(a.time,upgradeSeconds)
  if(a.owner===h.id||a.k===quarry){
   if(a.k<13||a.k===quarry){
    const max=a.level>=(a.k===quarry?3:5),price=upgrade(a),building=a.time&&a.level>1
    const base=building?{...a,level:a.level-1}:a
    const lines=max&&!building?[]:upgradeBenefits(base,t,c)
    const lock=upgradeLock(t,a)||(h.dead?'Held gefallen':buildingFunds(t,h,a.k)<price?'Zu wenig '+buildingCurrency(a.k):'')
    if(a.k===quarry){
     if(!busy){
      const seconds=quarrySeconds(a.level)
      stats='<p>+1 Stein alle '+seconds+' s · Team</p>'+bar(a.work||0,300,'#40778d','Nächster Stein in '+Math.ceil(seconds*(1-(a.work||0)/300))+' s')
      detail='Gemeinsame Förderung · auch bei gefallenem Helden'
     }
    }
    if(a.k===7){
     const rate=mineIncome(a,c).toLocaleString('de-DE')
     stats='<p>'+(t.goldCurse?'Goldfluch · 0 Gold/s · '+Math.ceil(t.goldCurse)+' s':busy?'Förderung pausiert':rate+' Gold/s · '+(h.dead?'Pausiert':'Aktiv'))+'</p>'
     if(building)stats+=progress(a.time,upgradeSeconds)
     detail=busy?detail:lock||'Eine Mine pro Held'
    }
    const heading=building?'Ausbau auf Stufe '+a.level:max?'Voll ausgebaut':'Stufe '+(a.level+1)+' · '+Math.ceil(upgradeSeconds*100/c.speed)+' s'
    benefits='<div class="upgradeInfo"><strong>'+heading+'</strong>'+lines.map(v=>'<span>'+v+'</span>').join('')+'</div>'
    if(!busy&&!max&&lock&&a.k!==7)detail+=' · '+lock
    actions+=button('upgrade',actionLabel('upgrade',max?'Maximum':'U · Ausbau · '+price+' '+buildingCurrency(a.k)),[heading,...lines,lock].filter(Boolean).join(' · '),!!busy||!!lock)
   }
   if(a.owner===h.id)actions+=button('sell',actionLabel('sell','V · Gebäude verkaufen · '+Math.floor(a.paid/2)+' '+buildingCurrency(a.k)),'Gebäude verkaufen · 50 % zurück',!!busy)
  }
 }
 html('status',a?'<div class="row">'+(kind==='heroes'?heroPortrait(a):focusIcon(image))+'<div><h3>'+name+'</h3><small>'+description+'</small>'+stats+'</div></div>':heroButton())
 html('actions',a?'<div class="row">'+heroButton()+actions+'</div>':'<h3>Einheit auswählen</h3><p>Helden anklicken, mit gedrückter linker Maustaste einrahmen oder '+keyName('F1')+' drücken.</p>')
 html('bag','<h3>'+(benefits?'Gebäude':a?'Informationen':'Schlachtfeld')+'</h3><p>'+(detail||'Wähle die Burg, ein Portal oder eine Einheit für Details.')+'</p>'+benefits)
}
function waveClock(c){
 if(state.pause)return '<span>Start · '+Math.ceil(state.pause)+' s</span>'
 const seconds=state.waveLeft
 const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
 const count=c.waves===0?'Endlos · Welle '+state.wave:state.finalBoss?'Endgegner':state.wave>c.waves?'Endlos +'+(state.wave-c.waves):(raidBoss(state.wave,c)?'Boss':waveFor(state.wave)[4]?'Bonus':'Welle')+' '+state.wave+' / '+c.waves
 const label=seconds?'Restzeit der aktuellen Welle':'Portale geschlossen · Verbliebene Gegner besiegen'
 return '<span class="waveClock" data-tip="'+label+'">'+count+' <b id="waveTimer" class="'+(seconds<=10?'urgent':'')+'" style="--left:'+(seconds*1000/waveTicks)+'%">'+(seconds?time:'Restkampf')+'</b></span>'
}
function skillsWithBonuses(){
 const tips=heroes[h.k][6].slice()
 if(h.paths[0]!=null)tips[0]+=' · '+heroChoices(h)[0][h.paths[0]].join(' · ')
 if(h.level>=75)tips[2]+=' · '+legacies[h.k]
 return tips
}
function hud(){
 const c=room.config,skills=heroes[h.k][5],tips=skillsWithBonuses()
 const focus=resolve(selected,t,field.map)
 if(selected&&!focus){selected=null;close()}
 $('hud').dataset.selection=ownSelected()?'hero':selected?.kind??'none'
 const pending=h.dead?0:Math.max(Math.ceil(h.points/3),h.talents)
 const readyToExpand=t.hp&&!h.dead&&!t.expansionCD&&castleStages[t.castle]?.wave<=completedWaves(state)&&!t.expansion&&t.stone>=castleStages[t.castle].cost
 html('top','<div class="economy">'+button('open castle',clockFace(symbol(t.castle?resourceSymbols.castle:resourceSymbols.ruin,'resource'),'castle',t.expansionCD)+(t.hp?(t.castle||'Ruine')+' · '+t.hp+(readyToExpand?' ↑':t.expansion?' ⚒':''):'Burg gefallen'),'Schlossstufe und Burgleben · Ausbauplan öffnen',!t.hp,(readyToExpand?'primary':'')+(field.alerts.has(null)?' alarm':''))+ '<span data-tip="Persönliches Gold für Türme, Forschung, Ausrüstung und Gegenstände">'+symbol(resourceSymbols.gold,'resource')+'Gold <b>'+h.gold+'</b></span><span class="stone" data-tip="'+stoneTip()+'">'+symbol(resourceSymbols.stone,'resource')+'Stein <b>'+t.stone+'</b></span><span data-tip="Lebenskristalle im Team">'+symbol(resourceSymbols.crystal,'resource')+'<span class="crystalLabel">Kristalle </span><b>'+t.crystals+'</b></span></div><div class="waveGroup">'+waveClock(c)+'<span>'+symbol(resourceSymbols.horde,'resource')+'Horde <b>'+t.horde+'</b></span></div><nav>'+
 (c.mode?button('open curse','Spellbringer'+(spellSource(t)?' · '+spellSource(t).mana:'')):'')+button('open score','Tab · Bilanz')+button('open help','?','Steuerung & Hilfe')+button('sound',muted?'Ton aus':'Ton an')+
 (!room.watch&&!state.winners?button('pause','Pause','Für alle pausieren · Jeder Mitspieler kann fortsetzen'):'')+(room.host?button('open reset','Ende'):'')+'</nav>')
 if(!ownSelected())inspect(c,focus)
 else{
  html('status','<div class="row">'+heroPortrait(h)+'<div>'+
  '<h3 style="color:'+heroColor(h)+'">'+passiveAuras(h)+heroes[h.k][0]+' · '+h.level+'</h3>'+bar(h.hp,h.max,healthColor(h.hp,h.max),h.hp+' / '+h.max)+bar(h.mp,h.cap,'#225cb2',h.mp+' / '+h.cap)+(h.level===maxLevel?bar(1,1,'#87571b','Maximalstufe'):bar(h.xp,nextXP(h),'#87571b',h.xp+' / '+nextXP(h)+' EP'))+'</div></div>')
  const spells='<div class="row casts">'+activeSkills.map(i=>{
   const s=skills[i],locked=!h.skills[i],info=locked?'Stufe '+skillLevels[i]:mana[i]+' MP'
   return button('cast '+i,actionLabel(h.k,'<em>'+hotkeys[i]+'</em> '+info,i,true),s+' · '+tips[i]+' · '+mana[i]+' Mana · '+recovery(h,i).toLocaleString('de-DE')+' s · '+(locked?info:'Rang '+h.skills[i]),locked||!!h.dead||!!h.cd[i]||h.mp<mana[i],(locked?'locked ':'')+(i===2?'ultimate':''))
  }).join('')+'</div>'
  const build=button('open build',actionLabel('build','B · Bauen'),!t.castle?'Zuerst die Ruine zum Vorposten ausbauen':'Dein Held läuft die Bauplätze der Reihe nach an.',!!h.dead)
  const level=button('open hero',actionLabel('level','E · Aufstieg')+(pending?'<b class="levelBadge">'+pending+'</b>':''),'Attribute und Talente · '+pending+' offene Aufstiege')
  const move=button('move',actionLabel('move','M · Bewegen'),'Zum Ziel laufen, ohne unterwegs anzugreifen',!!h.dead,mode?.type==='move'?'on':'')
  const stop=button('stop',actionLabel('stop','S · Stopp'),'Aufträge abbrechen und wieder selbstständig kämpfen',!!h.dead)
  const attack=button('attack',actionLabel('attack','A · Angriff'),'Einen Gegner angreifen oder kämpfend vorrücken',!!h.dead,mode?.type==='attack'?'on':'')
  const hold=button('hold',actionLabel('hold','H · Halten'),'Position halten und Gegner in Reichweite angreifen',!!h.dead,h.hold?'on':'')
  html('actions','<div class="row">'+move+stop+attack+'</div><div class="row">'+build+hold+level+'</div>'+spells)
  html('bag','<div class="spread">'+patrolButton()+button('open gear','Inventar · '+h.bag.filter(i=>i!==null).length+'/'+capacity(h),'Waffen, Rüstungen und Artefakte')+'</div><div class="items">'+h.bag.map((k,i)=>i>=capacity(h)?button('item '+i,'<em>'+(i+1)+'</em> St. '+slotLevels[i],'Ab Stufe '+slotLevels[i],true,'bagLock'):button('item '+i,'<em>'+(i+1)+'</em> '+(k===null?'':itemIcon(k)+'<span class="srOnly">'+inventoryItem(k)[0]+'</span>'),k===null?'Beim Händler einkaufen':inventoryItem(k)[0]+' · '+inventoryItem(k)[2],k===null)).join('')+'</div>')
 }
 if(mode?.type==='build'&&serviceStatus(t,mode.i,h)){
  toast(buildings[mode.i][0]+' · '+serviceStatus(t,mode.i,h))
  close()
 }
 if(mode&&(h.dead||!t.hp||mode.type==='build'&&buildingFunds(t,h,mode.i)<buildings[mode.i][1]))close()
 if(mode?.type==='build'){
  const [name,price]=buildings[mode.i]
  const action=courtyardOnly(mode.i)?'Burghof · grünes Feld im Goldkreis wählen':mode.repeat?'Mehrfachbau · '+Math.floor(h.gold/price)+' bezahlbar':'Bauplatz mit Linksklick wählen'
  $('hint').textContent=name+' · '+price+' '+buildingCurrency(mode.i)+' · '+action+' · Esc oder Rechtsklick beendet'
 }else{
  $('hint').textContent=h.constructing&&!mode&&t.hp?'Bau läuft · '+Math.ceil(t.buildings.find(b=>b.id===h.constructing).time)+' s · '+h.orders.length+' weitere Aufträge':h.site&&!mode&&t.hp?'Unterwegs · '+buildings[h.site.k][0]+' · '+(h.orders.length+1)+' geplant · '+keyName('KeyS')+' bricht ab':mode?(mode.type==='cast'?skills[mode.i]+' · Ziel':mode.type==='move'?'Laufziel':mode.type==='patrol'?'Patrouillenziel':'Angriffsziel')+' mit Linksklick wählen · Esc bricht ab':h.channel?h.channel.approach?'Unterwegs zur Wiederbelebung':'Wiederbelebung · '+Math.ceil(h.channel.time)+' s':h.dead?'Gefallen · Rückkehr in '+Math.ceil(h.dead)+' s · kein Gold und keine EP':!t.hp?'Burg gefallen · Tab für die Bilanz':h.orders.length?h.orders.length+' weitere Aufträge · '+keyName('KeyS')+' bricht ab':state.tick<95?'Klick, Auswahlrechteck oder '+keyName('F1')+' · ? für Hilfe':''
 }
 if(!mode&&ownSelected()&&!h.dead&&t.hp){
  const leader=h.follow!=null&&t.heroes.find(a=>a.id===h.follow)
  const order=h.patrol?'Patrouille':leader?'Begleitschutz für '+leader.name:h.castOrder!=null?'Unterwegs · '+skills[h.castOrder]:h.hold?'Position halten':''
  if(order)$('hint').textContent=order+' · '+keyName('KeyS')+' beendet den Befehl'
 }
 if(t.hp&&!t.castle&&!h.dead&&!mode&&!panel&&!h.channel&&!h.orders.length&&!(ownSelected()&&(h.patrol||h.follow!=null||h.castOrder!=null||h.hold)))$('hint').textContent=t.expansion?'Vorposten im Bau · '+Math.ceil(t.expansion)+' s':(readyToExpand?'Vorposten bereit · '+keyName('KeyB')+' drücken und ausbauen':'Ruine · Noch '+Math.max(0,castleStages[0].cost-t.stone)+' Stein · '+t.stoneProgress+'/3 Abschüsse')
 if(!t.hp&&!state.winners)$('hint').textContent='Burg gefallen · Über die Rangliste oder „Weiter“ zuschauen'
 if(state.view!=null||room.watch)$('hint').textContent='Zuschauen · '+h.name+' · '+keyName('Space')+' zentrieren'+(room.watch?'':' · '+keyName('F1')+' eigene Ansicht')
 const w=state.wave+(state.pause?1:0),[name,tip,,,hunt]=state.finalBoss?finalWave:waveFor(w)
 const lane=bossPath(w,c,field.map.paths.length)
 const direction=field.map.directions[lane]
 const intro=state.finalBoss?name:(hunt?'Bonusjagd':'Welle')+' '+w+' · '+name+(raidBoss(w,c)?' · '+waveLeader(w)+' aus '+direction:hunt?' · '+tip:'')
 const effects=curses.filter(a=>t[a[3]]).map(a=>a[0]+' '+Math.ceil(t[a[3]])+' s')
 if(t.protection)effects.push('Fluchschutz '+Math.ceil(t.protection)+' s')
 if(t.shield||t.warcry)effects.push(rescue[t.rescue][0]+' '+Math.ceil(t.shield||t.warcry)+' s')
 if(t.ward)effects.push('Runenschutz '+Math.ceil(t.ward)+' s')
 if(h.beat)effects.push('Kriegstrommel '+Math.ceil(h.beat)+' s')
 html('forecast',previewStrip(state,c))
 if(hunt)effects.unshift((t.huntKills[w]??0)+' erlegt')
 $('notice').textContent=state.pause?intro+' · '+tip:[intro,...effects].filter(Boolean).join(' · ')
 showRank()
 if(panel)showPanel()
 syncClocks()
}
function rankPlayer(slot,name){
 const seat=room.seats.find(p=>p.slot===slot)??{slot,name}
 return {slot,name:heroName(seat),color:heroColor(seat),mine:!room.watch&&seat.id===room.id}
}
function bossHud(){
 const cards=(t.bosses||[]).map(a=>{
  const leader=bossName(a)
  const face=libraryIcon([114,9,11,15][a.crown]??1,'ability')
  const [name,skill,tip]=bosses[a.crown]||[leader||'Boss',...traits[a.trait]]
  const extra=leader&&leader!==name?leader+' · ':''
  const hp=Math.ceil(100*a.hp/a.max)
  const trait=traits[a.trait]
  return '<article><header>'+face+'<section><strong>'+name+'</strong><small>'+extra+a.trait+(a.meals?' · '+a.meals+' verschlungen':'')+'</small><meter min="0" max="'+a.max+'" value="'+a.hp+'" aria-label="Bossleben"></meter></section><b>'+hp+' %</b></header>'+
   '<p>'+skill+' '+(a.crown!=null?trait?.[0]||'':'')+'</p><em>'+tip+'</em></article>'
 }).join('')
 html('bossCards',cards)
 const players=state.scores.flatMap(a=>a.hp?a.players.map(p=>p[3]):[])
 const mine=room.seats.find(s=>s.id===room.id)
 const out=state.scores.some(a=>!a.hp&&a.players.some(p=>p[3]===mine?.slot))
 const watch=room.watch||out||state.view!=null||!t.hp
 let buttons=''
 if(watch){
  const next=players[(players.indexOf(h.slot)+1)%players.length]
  buttons='<small>Beobachter · '+playerText(heroName(h))+' · '+t.horde+' Gegner</small>'+
   button('look hero','Held')+button('look castle','Burg')+button('look battle','Gefecht')+
   (next!=null&&next!==h.slot?button('view '+next,'Weiter ›'):'')
 }else{
  if(t.hp>0&&t.hp<=room.config.base*.2&&t.rescue==null)buttons+=button('open rescue','Letzte Verteidigung','Einmal pro Burg',false,'critical')
  if(h.chests.length)buttons+=button('open prize','Bossbeute · '+h.chests.length,'Persönliche Belohnung auswählen',!!h.dead)
  if(available(h)>=0)buttons+=button('open path','Heldenwahl · Stufe '+[5,10,30][available(h)],'Eine von drei Verbesserungen wählen',!!h.dead)
 }
 html('decisions',state.winners?'':buttons)
}
function choicePanel(){
 const stage=available(h),chest=h.chests[0]
 if(panel==='prize'&&chest==null||panel==='path'&&stage<0||panel==='rescue'&&(t.rescue!=null||t.hp>room.config.base*.2))return close()
 const [title,tip,options,icons,token]=panel==='rescue'?
  ['Letzte Verteidigung','Einmal pro Burg. Die erste Wahl im Team zählt.',rescue,[mercenarySymbol,155,108,110],0]:
  panel==='prize'?['Bossbeute','Wähle eine persönliche Belohnung. Kein Inventarplatz nötig.',prizes,[equipmentSymbols[0],equipmentSymbols[6],resourceSymbols.gold],chest]:
  [stage===0?'Q · '+heroes[h.k][5][0]:stage===1?'Heldensegen':'Legendäre Verstärkung','Wähle eine Verbesserung für den Rest dieser Partie.',heroChoices(h)[stage],stage===0?[0,1,2].map(i=>skillSymbol(h.k,i)):[1083,152,100],stage]
 const optionsHtml=options.map(([name,detail],i)=>button(panel+' '+i+' '+token,symbol(icons[i])+'<strong>'+name+'</strong><small>'+detail+'</small>',detail,panel!=='rescue'&&!!h.dead)).join('')
 html('panel','<div class="spread"><h2>'+title+'</h2>'+button('close','×')+'</div><p>'+tip+'</p><div class="rewardChoices '+panel+'">'+optionsHtml+'</div>')
}
function progressPath(){
 const list=milestones.map(([level,title,tip])=>{
  const stage=[5,10,30].indexOf(level),pick=h.paths[stage]
  if(level===75)tip=legacies[h.k]
  if(level===15)title=heroes[h.k][5][2]
  if(pick!=null)[title,tip]=heroChoices(h)[stage][pick]
  return '<li class="'+(level<=h.level?'learned':'')+'"><b>'+level+'</b> '+title+' · '+tip+'</li>'
 }).join('')
 return (available(h)>=0?button('open path','Verbesserung wählen','',!!h.dead,'primary'):'')+
  '<details class="milestones"><summary>Meilensteine · '+heroes[h.k][0]+'</summary><ul>'+list+'</ul><small>Bossbeute · '+h.prizes.map((n,i)=>prizes[i][0]+' × '+n).join(' · ')+'</small></details>'
}
function showRank(){
 bossHud()
 const scores=liveStandings(state.scores),coop=!room.config.mode
 const mine=room.seats.find(s=>s.id===room.id)?.slot
 const eye=(name,slot)=>`<button class="viewPlayer" data-cmd="view ${slot}" aria-label="Ansicht von ${playerText(name)}" title="Ansicht von ${playerText(name)}" aria-pressed="${slot===h.slot}"><svg aria-hidden="true" viewBox="0 0 16 12"><path fill="currentColor" fill-rule="evenodd" d="M0 5h2V3h2V2h2V1h4v1h2v1h2v2h2v2h-2v2h-2v1h-2v1H6v-1H4V9H2V7H0zM5 4v4h1v1h4V8h1V4h-1V3H6v1zM7 5h2v2H7z"/></svg></button>`
 const rows=scores.flatMap(s=>s.players.map(([name,,,slot,kills,rank])=>({
  ...rankPlayer(slot,name),rank:coop?rank:s.rank,kills:coop?kills:s.kills,hp:s.hp,team:s.id
 })))
 const health=hp=>`<b style="--hp:${100*hp/room.config.base}%;--bar:${healthColor(hp,room.config.base)}">${hp.toLocaleString('de-DE')}</b>`
 const castle=coop?`<div><i></i><span>Burg ${t.id}</span>${health(t.hp)}<strong>${t.kills}</strong></div>`:''
 const detail=rows.map(p=>`<div class="${p.mine?'mine':''}">${eye(p.name,p.slot)}<span style="color:${p.color}">${p.rank}. ${room.config.mode===2?'B'+p.team+' · ':''}${playerText(p.name)}</span>${coop?'':health(p.hp)}<strong>${p.kills}</strong></div>`).join('')
 const back=state.view!=null?button('view '+mine,'↩ '+(room.watch?'Startansicht':'Eigene Ansicht · '+keyName('F1'))):''
 html('liveRank','<header><i></i><span>Rang</span><span>Burg-LP</span><span>Abschüsse</span></header>'+castle+detail+back)
}
function showScore(){
 // Keep the close button and scrolling viewport in place as the battle advances.
 html('panel',`<div class="spread"><h2 id="scoreTitle">Schlachtbilanz</h2>
  ${button('close','Schließen','',false,'lc-action')}</div>
  <div id="scoreScroll" tabindex="0"><table id="scoreTable" aria-labelledby="scoreTitle"></table></div>`)
 html('scoreTable',`<thead><tr>${['Rang · Burg','Burg-LP','Abschüsse','Durchbrüche','Spieler','Stufe','Tode'].map(label=>'<th scope="col">'+label+'</th>').join('')}</tr></thead>`+liveStandings(state.scores).map(s=>{
  const span='rowspan="'+s.players.length+'"'
  const hp=Math.max(0,Math.min(100,s.hp/room.config.base*100))
  const castle=`<th ${span} scope="rowgroup">${room.config.mode?s.rank+'. ':''}<span>Burg ${s.id}</span></th>
   <td ${span} class="scoreHp" data-label="Burg-LP">${s.hp.toLocaleString('de-DE')}<i style="width:${hp}%"></i></td>
   <td ${span} data-label="Abschüsse">${s.kills}</td>
   <td ${span} data-label="Durchbrüche">${s.breaches}</td>`
  return '<tbody>'+s.players.map(([name,level,deaths,slot,kills,rank],i)=>{
   const player=rankPlayer(slot,name)
   return `<tr>${i?'':castle}
    <th scope="row" class="scorePlayer${player.mine?' mine':''}"><span style="--player:${player.color}">${room.config.mode?'':rank+'. '}${playerText(player.name)}</span>${player.mine&&player.name!=='Du'?'<small>Du</small>':''}${s.players.length>1?'<div>'+kills+' Abschüsse</div>':''}</th>
    <td data-label="Stufe">${level}</td><td data-label="Tode">${deaths}</td></tr>`
  }).join('')+'</tbody>'
 }).join(''))
}
function shopHint(shop){
 if(canShop(h,shop))return ''
 return h.dead?'<p>Zum Einkaufen musst du am Leben sein.</p>':'<p>Zum Einkaufen muss dein Held beim Händler stehen.</p>'+button('visit','Zum Händler laufen')
}
const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1})
function heroStats(){
 const shrine=field.map.shrine
 const regen=shrine&&distance(h,shrine)<=shrine.radius?h.max*shrine.rate:0
 const values=[
  ['Angriff',fmt(heroAttack(h,t))],['Angriffsabstand',fmt(attackInterval(h)/(t.warcry?1.5:1))+' s'],['Reichweite',Math.round(attackRange(h,t))],
  ['Leben',h.hp+' / '+h.max],['Regeneration',fmt(h.dead?0:healthRegen(h)+supportPower(9,aura(t,h,9))+regen)+' LP/s'],['Schadensreduktion',h.guard?'Immun':fmt(defense(h,t)*100)+' %'],
  ['Mana',h.mp+' / '+h.cap],['Manaregeneration',fmt(manaRegen(h,t))+' MP/s'],['Zauberkraft',Math.round(h.spell*100)+' %']
 ]
 return '<div class="heroStats">'+values.map(([key,value])=>'<div><small>'+key+'</small><b>'+value+'</b></div>').join('')+'</div>'
}
function showPanel(){
 $('panel').hidden=false
 if($('panel').classList.contains('scorePanel')!==(panel==='score'))$('panel').className=panel==='score'?'scorePanel':'frame'
 if(panel==='score')return showScore()
 if(['rescue','prize','path'].includes(panel))return choicePanel()
 const b=selectedBuilding()
 const skills=heroes[h.k][5],tips=skillsWithBonuses()
 let title,body
 if(panel==='castle'){
  title='Schlossausbau · '+t.stone+' Stein im Team'
  body=expandButton()+repairButton()+(t.expansion?progress(t.expansion,castleStages[t.castle].seconds):'')+'<p>'+(t.castle?'Ausbau von überall möglich.':'Ruine · Der Vorposten schaltet die ersten Türme frei.')+' 1 Stein je 3 reguläre Abschüsse, 10 je Boss. Alle Helden teilen den Vorrat. 30 s Pause nach jedem Ausbau. Ab Festung ist die Reparatur für 20 Stein möglich.</p>'+castleStages.map(({name,wave,seconds,cost,plans},i)=>{
   if(!room.config.mode)plans=plans.filter(k=>k!==16)
   if(!room.config.fog)plans=plans.filter(k=>k!==8)
   const stage=i+1
   const info=stage<t.castle?'Fertig':stage===t.castle?'Aktuell':stage===t.castle+1&&t.expansion?'Bezahlt · im Ausbau':(wave?'Nach Welle '+wave+' · ':'')+cost+' Stein · '+Math.ceil(seconds*100/room.config.speed)+' s'
   return '<div class="stage'+(stage===t.castle?' current':'')+'">'+keep(i)+'<div class="spread"><h3>'+stage+' · '+name+'</h3><em>'+info+'</em></div><div class="row">'+plans.map(k=>portrait(k,'tower')).join('')+'</div><small>'+plans.map(k=>buildings[k][0]).join(' · ')+'</small></div>'
  }).join('')+'<p>Gift und Blitz benötigen zusätzlich Mechanik, der Magierturm benötigt Runenkunde.</p>'
 }else if(panel==='build'){
  title='Schloss '+t.castle+' · '+h.gold+' Gold · '+t.stone+' Stein'
  body='<div class="catalog">'+buildings.map(([name,price,tip],i)=>{
   const lock=serviceStatus(t,i,h)||buildingLock(t,i)
   const rule=i>=13?' · Einmal pro Team im Burghof · maximal 5 Felder vom Schloss':i===7?' · Eine Mine pro Held im Burghof':i>7?' · Abstand 170':''
   return button('build '+i,portrait(i,'tower')+name+'<em>'+(lock||price+' '+buildingCurrency(i))+'</em>',tip+rule+' · '+price+' '+buildingCurrency(i),buildingFunds(t,h,i)<price||!!lock)
  }).join('')+'</div><small><em>Shift + Klick</em> für mehrere Türme. Gold gehört deinem Helden. Stein teilt ihr für Schloss und gemeinsame Gebäude im Burghof.</small>'
 }else if(panel==='hero'){
  title=heroes[h.k][0]+' · Stufe '+h.level+' / '+maxLevel
  body='<p class="pointCount">Attributpunkte · '+h.points+' · Fähigkeitspunkte · '+h.talents+(h.dead?' <span class="fallen">Erst nach Wiederbelebung</span>':'')+'</p><div class="row">'+attributes.map((a,i)=>{
   const current=h.attr[i]+(t.tech[i+6]?4:0)
   const tip=['+4 Angriff','+30 Leben','+12 Mana · +6 % Zauberkraft'][i]
   return button('attr '+i,a+' '+current+' → '+(current+1)+'<small>'+tip+'</small>',tip+(i===2?' · Geist steigert die Manaregeneration um bis zu 1,5 MP/s':''),!!h.dead||!h.points)
  }).join('')+'</div>'
  body+='<p><small>Shift + Klick verteilt bis zu 10 Attributpunkte.</small></p><div class="choices talents">'+skillOrder.map(i=>{
   const lock=talentLock(h,i),rank=h.skills[i],max=lock==='Maximum'
   const kind=hotkeys[i]?'Aktiv · '+keyName('Key'+hotkeys[i]):'Passiv'
   const label=rank?'Rang '+rank:'Ab Stufe '+skillLevels[i]
   const now=skillValue(h,i),next=max?'':skillValue(h,i,rank+1)
   const preview='Jetzt · '+now+(max?' · Maximum':' → Rang '+(rank+1)+' · '+next)
   const note=lock&&!max&&rank?' · ab '+lock:''
   return button('talent '+i,'<span class="skillTitle">'+actionLabel(h.k,skills[i],i)+'</span><small class="skillKind">'+kind+' · '+label+note+'</small><small>'+now+'</small>'+(max?'<small>Maximum</small>':'<small class="improved">→ '+next+'</small>'),
    tips[i]+' · '+preview+(max||!rank?'':' · '+skillGain(h.k,i)),!!h.dead||!!lock||!h.talents)
  }).join('')+'</div>'
  body+=progressPath()+heroStats()
  if(field.map.relief)body+='<p class="heightInfo">Höhenstufe '+groundHeight(field.map,h)+'</p>'
  body+='<div class="skillList">'+skillOrder.map(i=>'<p class="skillInfo">'+icon(h.k,i,h.skills[i])+'<em>'+(hotkeys[i]||'Passiv')+' · '+skills[i]+' · '+(h.skills[i]?'Rang '+h.skills[i]:'Ab Stufe '+skillLevels[i])+'</em><small>'+tips[i]+'</small>'+(hotkeys[i]?'<small class="cost">'+mana[i]+' Mana · '+recovery(h,i).toLocaleString('de-DE')+' s Abklingzeit</small>':'')+'</p>').join('')+'</div>'
 }else if(panel==='gear'){
  const shop=t.buildings.find(o=>o.k===15),planned=serviceStatus(t,15)==='Geplant'
  title='Inventar · '+h.gold+' Gold'
  body=shop?shop.time?'<p>Händler bereit in '+Math.ceil(shop.time)+' s</p>':'<small>Plätze ab Stufe 1, 4, 8, 13, 19 und 26. Ausrüstung wirkt automatisch, jedes Ausrüstungsteil einmal. Verkauf zum halben Preis.</small>':planned?'<p>Der Händler ist geplant. Der Held ist unterwegs.</p>':'<p>Ein Händler versorgt dein Team mit Ausrüstung für die ganze Partie.</p>'+button('build 15',buildingLock(t,15)?'Händler ab Schloss 2':'Händler bauen · '+buildings[15][1]+' Stein','',!!h.dead||t.stone<buildings[15][1]||!unlocked(t,15))
  if(shop&&!shop.time)body=shopHint(shop)+body
  const ready=canShop(h,shop)
  body+='<p>'+(swapFrom==null?'Zum Verschieben einen Gegenstand wählen':'Neuen Platz für Position '+(swapFrom+1)+' wählen')+'</p><div class="choices">'+h.bag.map((k,i)=>{
   if(i>=capacity(h))return button('swap '+i,'Platz '+(i+1)+' · Ab Stufe '+slotLevels[i],'',true)
   const item=k===null?null:inventoryItem(k)
   const select=button('swap '+i,(item?itemIcon(k):'')+'<span>'+(i+1)+' · '+(item?.[0]??'Leer')+'</span>',item?.[2]??'',!item&&swapFrom==null,swapFrom===i?'on':'')
   return '<div class="slotItem">'+select+(item&&ready?button('trade '+i,'Verkauf · '+Math.floor(item[1]/2),'Gegenstand zum halben Preis verkaufen'):'')+'</div>'
  }).join('')+'</div><p>Ausrüstung</p><div class="choices">'+equipment.map(([name,price,tip],i)=>{
   const worn=equipped(h,i)
   return button('equip '+i,itemIcon(goods.length+i)+'<span>'+name+'<em> · '+(worn?'Angelegt':price)+'</em><small>'+tip.replace(' · ','<br>')+'</small></span>',tip,!ready||worn||h.gold<price||freeSlot(h)<0,worn?'on':'')
  }).join('')+'</div>'
 }else if(panel==='service'&&b&&b.k>=13&&b.k<=15){
  title=buildings[b.k][0]
  if(b.time)body='<p>Im Bau · noch '+Math.ceil(b.time)+' s</p>'
  else if(b.k===15){
   body=shopHint(b)+button('open gear','Waffen, Rüstungen & Artefakte')+'<p>Verbrauchsgüter</p><div class="grid">'+goods.map(([name,price,tip],i)=>
    button('buy '+i,itemIcon(i)+name+' · <em>'+price+'</em><small>'+tip+'</small>',tip,h.gold<price||!canShop(h,b)||freeSlot(h)<0)
   ).join('')+'</div>'
  }else{
   const study=b.study,queue=b.queue??[],speed=room.config.speed
   body='<div class="studyStatus"><p>Forschung für das gesamte Team · '+h.gold+' Gold</p>'
   if(b.k===13)body+='<small>Aufträge werden beim Einreihen bezahlt und nacheinander erforscht.</small>'
   if(study){
    const duration=researchSeconds(study.i)*100/speed
    body+=bar(duration-study.time,duration,'#a17021',tech[study.i][0]+' · noch '+Math.ceil(study.time)+' s')
    if(queue.length)body+='<div class="studyQueue">'+queue.map(({i,time},n)=>'<span>'+symbol(researchSymbols[i])+(n+1)+'. '+tech[i][0]+' · '+Math.ceil(time)+' s</span>').join('')+'</div>'
   }
   body+='</div><div class="grid research">'+tech.map(([name,price,tip],i)=>{
    if(b.k!==(i<6?13:14))return ''
    const lock=researchLock(t,h,i,b)
    const status=lock||(study?'Einreihen':'Erforschen')+' · '+Math.ceil(researchSeconds(i)*100/speed)+' s'
    return button('research '+i,symbol(researchSymbols[i])+name+' · '+price+' Gold<small>'+tip+'</small><small class="condition">'+status+'</small>',tip+' · '+status,!!lock)
   }).join('')+'</div>'
  }
 }else if(panel==='curse'){
  const source=spellSource(t),mp=source?.mana??0,lock=serviceStatus(t,16)||buildingLock(t,16)
  title='Spellbringer'+(source?' · '+mp+' / '+spellCapacity+' Mana':'')
  const locked=!source||!!state.pause||!!h.dead||!!t.spellCD
  const magicIcon=(id,key,seconds)=>clockFace(symbol(id),seconds>=t.spellCD?key:'spell',Math.max(seconds,t.spellCD||0))
  body=source?'<p>Mana für das gesamte Team · +2 pro Sekunde</p>':'<p>Errichtet den Spellbringer im Burghof, um Flüche und Gegenzauber zu wirken.</p>'+button('build 16',lock||'Spellbringer bauen · '+buildings[16][1]+' Stein','',!!lock||!!h.dead||t.stone<buildings[16][1])
  if(t.spellCD)body+='<p class="spellWait">Spellbringer · Noch '+Math.ceil(t.spellCD)+' s für das ganze Team</p>'
  body+='<p>Eigene Burg · Gegenzauber '+(h.counter||t.spellCD?Math.ceil(Math.max(h.counter,t.spellCD))+' s':'bereit')+'</p><div class="grid">'+counters.map(([s,c,tip],i)=>button('counter '+i,magicIcon(counterSymbols[i],'counter',h.counter)+'<span>'+s+' · '+c+' Mana<small>'+tip+'</small></span>',tip,locked||!!h.counter||mp<c||(i?!!t.ward:!curses.some(a=>t[a[3]])))).join('')+'</div>'
  body+='<p>Langflüche wirken 30 s und schützen das Ziel ab Beginn 90 s vor weiteren Flüchen. Sonst 12 s, Portal nach 4 s. Gebäude 8 s · Flüche 30 s · Gegenzauber 25 s.</p>'
  body+=state.scores.filter(a=>a.id!==t.id&&a.hp).map(a=>'<p><em>Burg '+a.id+'</em> · '+a.players.map(p=>playerText(p[0])).join(', ')+(a.ward||a.protection?' · Geschützt '+Math.ceil(Math.max(a.ward,a.protection))+' s':'')+'</p><div class="grid">'+curses.map(([s,c,tip,key],i)=>button('curse '+i+' '+a.id,magicIcon(curseSymbols[i],'curse',h.sabotage)+'<span>'+s+' · '+(a[key]?Math.ceil(a[key])+' s':c+' Mana')+'<small>'+tip+'</small></span>',tip,locked||!!a.ward||!!a.protection||!!a[key]||!!h.sabotage||mp<c)).join('')+'</div>').join('')
 }else if(panel==='reset'){title='Schlacht beenden?';body='<p>Den bisherigen Stand mit Auszeichnungen auswerten oder ohne Wertung zur Heldenwahl zurückkehren?</p><div class="row">'+button('finish','Jetzt auswerten','',false,'primary')+button('reset','Partie verwerfen')+'</div>'}
 else if(panel==='help'){
  title='Verteidige die Burg'
  body='<p><em>Gold</em> gehört dir und bezahlt Türme, Minen, Forschung, Ausrüstung und Gegenstände. <em>Stein</em> gehört der Burg. Drei reguläre Abschüsse bringen einen Stein, ein Boss zehn. Beschwörungen, Kopien und Bonusjagden zählen nicht. Mit vier Stein errichtet ihr den Vorposten. Ab Schloss 2 fördert ein Steinbruch im Burghof zusätzlich Stein. Stein bezahlt alle Schlossstufen, Reparaturen, Steinbruch, Schmiede, Akademie, Händler und Spellbringer. Überlebe alle Wellen oder verteidige die letzte Burg. Bei mehreren stehenden Burgen entscheiden Burgleben plus Auszeichnungen. Im Koop erhält jeder Held eine eigene Platzierung. Bei Gleichstand teilen sich die Teams den Sieg.</p><p><em>Linksklick</em> wählt Helden, Gegner, Gebäude und Portale. Ziehe mit der linken Maustaste ein Rechteck um deinen Helden. F1 wählt ihn, erneut F1 zentriert ihn. Das Schloss oben öffnet den Ausbauplan. Die Fähigkeiten schalten sich von Heldenstufe 2 bis 15 frei. Rechtsklick mit ausgewähltem Helden bewegt, greift an und belebt am Leichnam in 10 s mit einem Bosskristall wieder. Helden greifen automatisch an.</p><p><em>M</em> bewegen · <em>P</em> patrouillieren. Rechtsklick auf einen lebenden Mitspieler gibt Begleitschutz. Ein Klick auf das Porträt zentriert die Auswahl. Alt + Linksklick auf Karte oder Minikarte markiert eine Stelle fünf Sekunden für dein Team. <em>G</em> zeigt die letzte Angriffsmeldung oder Teammarkierung. Zauber mit Ziel lassen den Helden zuerst in Reichweite laufen.</p><p><em>B</em> bauen · <em>E</em> Attribute und Fähigkeiten · <em>Q W F R</em> zaubern · <em>1–6</em> Gegenstand · <em>F1</em> Held wählen</p><p><em>A</em> vorrücken und angreifen · <em>S</em> stoppen · <em>H</em> halten · <em>Esc</em> abbrechen · <em>Tab</em> Bilanz</p><p>Leertaste zentriert den Helden. Pfeile, mittlere Maustaste oder Ziehen auf der Minikarte verschieben die Sicht. Rechtsklick auf die Minikarte schickt deinen Helden dorthin. Das Mausrad zoomt. Bewege die Maus an den Fensterrand, um zu scrollen. F2 → Maus ändert Tempo und Mausbindung.</p><p>Bei Neubauten bleibt dein Held bis zur Fertigstellung am Bauplatz. Ausbauen und Forschen geht von überall. Stopp oder ein neuer Lauf- oder Angriffsbefehl bricht den Bau ab und erstattet offene Aufträge. Halte Umschalt beim Bauen, Laufen oder Angreifen, um Aufträge in dieser Reihenfolge anzuhängen. Türme greifen automatisch das nächste sichtbare Ziel an, das sie treffen können. Schmiede, Akademie und Händler dienen dem Team. Untote widerstehen Eis, Dämonen Feuer.</p>'
 }else return close()
 if(panel==='help'){
  body=(field.noDepth?'<p>Die 3D-Ansicht braucht WebGL 2. Die Kamera bleibt in der Draufsicht.</p>':
   '<label class="row"><strong>Kameraneigung</strong><input id="cameraPitch" type="range" min="0" max="'+maxPitch+'" step="1" style="flex:1;min-width:3em;accent-color:#e8bc66"><output id="tiltDegrees" for="cameraPitch"></output>'+button('flat','Draufsicht')+'</label><small>Umschalt + Mausrad kippt die Kamera. Mausrad allein zoomt.</small>')+body
  body='<p><em>Kriegsnebel · '+settings.fog[1][room.config.fog]+'</em> · '+(room.config.fog?'Nur die aktuelle Sicht eurer Einheiten und Gebäude zählt.':'Die ganze Karte und alle Einheiten sind sichtbar.')+'</p>'+body
  if(room.config.waves===0)body+='<p><em>Endlos</em> · Alle Burgen spielen bis zu ihrem Fall. Die letzte Burg spielt weiter. Es zählt die Überlebenszeit. Heldentode erlauben weiterhin einen Respawn.</p>'
  else body+='<p><em>Endphase · '+settings.finale[1][room.config.finale]+'</em> · '+['Verbliebene Gegner besiegen und die Burgen werten.','Nach der letzten Gruppe kommt ein Belagerungsfürst.','Nach der letzten Welle steigt der Gegnerdruck bis zum Fall der Burg oder dem Sieg über die anderen Teams.'][room.config.finale]+'</p>'
  body+='<p><em>'+mapTitle(room.config.layout)+' · '+settings.gate[1][room.config.gate]+'</em><br>'+settings.gate[3]+'</p>'
  if(field.map.guide)body+='<p>'+field.map.guide+' Klicke auf die Minikarte, um den Blick zu versetzen.</p>'
  body+='<p>Verlasse rote Feuerkreise oder unterbrich den Magier. Besiege Heiler und Beschwörer zuerst. Die Bossroute wechselt bei jedem Boss. Neben dem Lebenskristall kann Beute fallen. Laufe mit einem freien Inventarplatz innerhalb von 90 Sekunden darüber. Treffen mehrere Schadenszauber innerhalb von zwei Sekunden, erleidet der Boss ab dem zweiten Treffer nur 55 % Zauberschaden. Große Fernzauber verteilen ihren Schaden ab sechs Zielen. Nahkampftreffer geben drei Mana zurück.</p><p>Jeder Aufstieg bis Stufe 100 gibt drei Attributpunkte und einen frei verteilbaren Fähigkeitspunkt. Nur lebende Helden teilen Gold und EP. Hero Respawn nach 30 Sekunden plus Heldenstufe. Im Inventar öffnest du die Ausrüstung. Schmiede, Händler und Akademie baut ihr je einmal im Burghof, bis zu fünf Felder vom Schloss. Dort ist auch Platz für eine Goldmine pro Held. Mit <em>U</em> baut ihr die Auswahl aus, mit <em>V</em> verkauft ihr das gewählte Gebäude. Aufgesammeltes Werkzeug repariert bis zu 10 % der Burg.</p>'
  if(room.config.mode)body+='<p>Am Spellbringer schützt du deine Burg mit Runenschutz. Läuterung entfernt aktive Flüche und schließt offene Höllenpforten.</p>'
 }
 html('panel','<div class="spread"><h2>'+title+'</h2>'+button('close','×')+'</div>'+body)
 if(panel==='help')syncPitch()
 syncClocks()
}
function close(){swapFrom=null;mode=null;panel='';$('panel').hidden=true;$('tool').hidden=true;if(field)field.tip=null}
function open(name){const was=panel;close();if(name!==was){panel=name;showPanel()}}
function act(cmd,shift=false){
 cancelBox()
 const [key,arg,extra]=cmd.split(' '),i=+arg
 if(key==='choose')return send(key,{id:room.id,k:i})
 if(key==='remove')return send(key,{id:arg})
 if(!h)return
 if(key==='pause')return send('pause')
 if(key==='look'){
  const battle=t.mobs.find(a=>a.boss)??t.mobs.reduce((m,a)=>!m||distance(a,field.map.end)<distance(m,field.map.end)?a:m,null)
  field.focus(arg==='hero'?h:arg==='battle'&&battle?battle:field.map.end)
  return
 }
 if(key==='flat')return tilt(0)
 if(key==='view'||key==='hero'&&state.view!=null){
  const slot=key==='view'?i:room.seats.find(s=>s.id===room.id).slot
  if(slot===h.slot)field.center(h)
  else send('view',{slot})
  return
 }
 if(!t.hp&&state.view==null&&!room.watch&&!['close','sound','home','finish'].includes(key)&&!(key==='open'&&['score','help','reset'].includes(arg)))return
 if((state.view!=null||room.watch)&&!['close','sound','home'].includes(key)&&!(key==='open'&&['score','help'].includes(arg)))return
 if(['rescue','prize','path'].includes(key)){
  send(key,{i,b:+extra});close();return
 }
 if(key==='event'){
  if(field.eventPoint)field.center(field.eventPoint)
  else toast('Noch keine Meldung')
  return
 }
 if(key==='focus'){
  const target=resolve(selected,t,field.map)
  if(target)field.center(target)
  return
 }
 if(!ownSelected()&&key==='build'&&panel==='curse'&&i===16)selected={kind:'heroes',id:h.id}
 if(!ownSelected()&&(['item','cast','patrol','move','hold','stop','attack','build','attr','talent'].includes(key)||key==='open'&&['hero','build'].includes(arg)))return
 if(key==='open')return open(arg==='build'&&!t.castle?'castle':arg)
 if(key==='repair')return send('repair')
 if(key==='expand')return send('expand',{i})
 if(key==='item'&&h.bag[i]>=goods.length)return open('gear')
 if(key==='cast'&&!h.skills[i])return toast('Ab Heldenstufe '+skillLevels[i])
 if(key==='build'&&!unlocked(t,i))return toast('Benötigt '+buildingLock(t,i))
 if(key==='build'&&serviceStatus(t,i,h))return toast(buildings[i][0]+' · '+serviceStatus(t,i,h))
 if(key==='sound')toggleSound()
 if(key==='close'||key==='hero'||key==='reset'||key==='home')close()
 if(key==='reset'||key==='finish')send(key)
 if(key==='hero'){
  if(ownSelected())field.center(h)
  selected={kind:'heroes',id:h.id}
  acknowledge('select')
 }
 if(key==='home')field.center(h)
 if(key==='visitShrine'){
  const dest=field.map.shrine
  if(dest&&!h.dead)send('move',{x:dest.x,y:dest.y})
  return
 }
 if(key==='visit'){
  const shop=t.buildings.find(o=>o.k===15)
  if(shop&&!h.dead)send('move',{x:shop.x,y:shop.y})
  return
 }
 if(key==='swap'){
  if(swapFrom==null)swapFrom=i
  else{
   if(swapFrom!==i)send('swap',{i:swapFrom,to:i})
   swapFrom=null
  }
  showPanel()
  return
 }
 if(key==='equip'||key==='trade')send(key,{i,b:t.buildings.find(o=>o.k===15)?.id})
 if(['attr','talent','counter','item','buy','research','curse','sell','upgrade'].includes(key))send(key,{i,bulk:shift,b:selectedBuilding()?.id,team:+extra})
 if(key==='sell'){selected=null;close()}
 if(['hold','stop','patrol','move','attack','build','cast'].includes(key)){
  close()
  if(key==='hold'||key==='stop')send('stop',{hold:key==='hold'})
  else if(key==='cast'&&!aimed(h.k,i))send('cast',{i})
  else mode={type:key,i,repeat:key==='build'&&i<13&&i!==7&&shift}
  if(key==='build'&&courtyardOnly(i))field.center(field.map.end)
 }
 hud()
}
document.onclick=e=>{
 const b=e.target.closest('button[data-cmd]')
 if(e.target.closest('button:not(#setupSound):not([data-cmd="sound"])'))play('button')
 if(b&&!b.disabled){$('tool').hidden=true;act(b.dataset.cmd,e.shiftKey)}
}
function tooltip(e,msg){
 const el=$('tool')
 el.hidden=!msg
 if(!msg)return
 el.textContent=msg
 el.style.left=Math.max(2,Math.min(innerWidth-el.offsetWidth-5,e.clientX+13))+'px'
 el.style.top=Math.max(3,Math.min(innerHeight-el.offsetHeight-6,e.clientY-el.offsetHeight-14))+'px'
}
function hover(){
 const e=field.cursor
 if(!e)return
 const p=field.position(e)
 field.pointer=p
 const target=pick(t,field.map,p,field.poses,field.depth)
 let action=context(target,ownSelected()&&!h.dead,t,field.map),msg=''
 if(field.box?.active||!mode&&same(target,'heroes',h.id))action='select'
 else if(!inside(p,field.map))action='blocked'
 else if(mode?.type==='build'){
  msg=blocked(field.map,t,p,mode.i,h)
  action=msg?'blocked':'build'
 }else if(mode){
  action=mode.type
  if(action==='cast'&&distance(h,p)>castRange(h))msg='Der Held läuft zuerst in Zauberreichweite'
 }
 else if(t.drops?.some(d=>distance(d,p)<24)){
  const drop=t.drops.find(d=>distance(d,p)<24)
  msg=(drop.gold?'Goldschatz · +'+drop.gold+' Gold':drop.item===repairKit?'Werkzeug · repariert bis zu 10 % Burgleben':goods[drop.item][0])+' · '+Math.ceil((drop.until-state.tick)/10)+' s · '+(drop.item===repairKit&&t.hp>=room.config.base?'Burg unbeschädigt':drop.gold||drop.item===repairKit||freeSlot(h)>=0?'Zum Aufsammeln hinlaufen':'Inventar voll')
 }
 else if(target?.kind==='shrine')msg='Heilungsschrein · +'+fmt(field.map.shrine.rate*100)+' % Leben pro Sekunde'
 else if(target?.kind==='mobs'){
  const a=resolve(target,t,field.map)
  msg=[enemyLabel(a),a.hp+' / '+a.max,bossName(a)?reinforcements[a.skin].name:roles[a.role][0],action==='attack'?'Rechtsklick zum Angriff':'Linksklick für Details'].join(' · ')
 }else if(action==='revive'){
  msg=!t.crystals?'Ein Lebenskristall wird benötigt':distance(h,resolve(target,t,field.map))>85?'Rechtsklick zum Heranlaufen und Wiederbeleben':'Rechtsklick zum Wiederbeleben · 1 Lebenskristall'
 }
 else if(action==='follow')msg='Rechtsklick für Begleitschutz'
 else if(action==='service')msg='Rechtsklick zum Öffnen'
 if(field.map.relief&&target&&!mode){
  const pos=resolve(target,t,field.map)
  if(pos)msg=[msg,'Höhenstufe '+groundHeight(field.map,pos)].filter(Boolean).join(' · ')
 }
 if(field.canvas.dataset.cursor!==action){
  field.canvas.dataset.cursor=action
  field.canvas.style.cursor=cursors[action]
 }
 if(field.tip!==msg||field.tipX!==e.clientX||field.tipY!==e.clientY){
  tooltip(e,msg)
  field.tip=msg;field.tipX=e.clientX;field.tipY=e.clientY
 }
}
function cancelBox(){
 if(field)field.box=null
}
function updateBox(e){
 const box=field.box
 if(!box)return
 if(Math.hypot(e.clientX-box.x,e.clientY-box.y)>=5)box.active=true
 box.end=field.position(e)
}
$('world').onpointerdown=e=>{
 if(field){field.travel=null;field.vx=field.vy=0}
 if(e.button===0&&h&&!mode)e.currentTarget.setPointerCapture(e.pointerId)
}
$('world').onlostpointercapture=cancelBox
$('world').onpointercancel=cancelBox
$('world').onmousemove=e=>{
 if(!field||!h)return
 if(drag){
  const before=field.position({clientX:e.clientX-e.movementX,clientY:e.clientY-e.movementY})
  const after=field.position(e)
  field.x+=before.x-after.x;field.y+=before.y-after.y
 }
 field.cursor={clientX:e.clientX,clientY:e.clientY}
 updateBox(e)
 hover()
}
$('world').onmouseleave=()=>{
 if(field)field.cursor=field.pointer=field.tip=null
 $('tool').hidden=true
}
$('world').oncontextmenu=e=>e.preventDefault()
$('world').onmousedown=e=>{
 if(!h)return
 if(e.button===1){cancelBox();drag=true;e.preventDefault();return}
 if(state.view!=null||room.watch||!t.hp)return
 if(field.box){cancelBox();return}
 const p=field.position(e),target=pick(t,field.map,p,field.poses,field.depth)
 if(!inside(p,field.map)){
  if(e.button===2&&mode){close();hud()}
  return
 }
 if(e.altKey&&e.button===0){send('ping',p);return}
 if(e.button===2){
  if(mode&&!(mode.type==='build'&&e.shiftKey)){close();hud();return}
  if(!ownSelected()||h.dead||same(target,'heroes',h.id))return
  const command=context(target,true,t,field.map)
  close()
  if(['attack','revive','follow'].includes(command))send(command,{i:target.id,append:command!=='revive'&&e.shiftKey})
  else if(command==='service'){selected=target;const shop=selectedBuilding();open(shop?.k===16?'curse':'service');if(shop?.k===15&&!shop.time&&!canShop(h,shop))act('visit')}
  else send('move',{...p,append:e.shiftKey})
 }else if(mode){
  if(mode.type==='build'){
   const error=blocked(field.map,t,p,mode.i,h)
   if(error){play('error');toast(error);return}
   $('toast').hidden=true
  }
  if(mode.type==='move'||mode.type==='patrol')send(mode.type,{...p,append:e.shiftKey})
  else if(mode.type==='attack'){
   if(target?.kind==='mobs')send('attack',{i:target.id,append:e.shiftKey})
   else send('move',{...p,attack:true,append:e.shiftKey})
  }else send(mode.type,{i:mode.i,...(mode.type==='build'?{...buildSite(p),append:mode.repeat||e.shiftKey}:{...p,append:e.shiftKey})})
  if(mode.type!=='build'||courtyardOnly(mode.i)||!(mode.repeat||e.shiftKey))close()
 }else if(e.button===0&&!drag){
  close()
  field.box={origin:p,end:p,x:e.clientX,y:e.clientY,target,clicks:e.detail,active:false}
 }
 hud()
}
window.onmouseup=e=>{
 if(e.button===1)drag=false
 if(e.button!==0||!field?.box||!h)return
 updateBox(e)
 const box=field.box
 cancelBox()
 if(box.active){
  selected=boxHitsHero(h,field.poses,box,field.depth)?{kind:'heroes',id:h.id}:null
 }else{
  if(!box.target)return hud()
  selected=box.target
  const focus=resolve(selected,t,field.map)
  if(focus&&box.clicks!==2&&!room.watch&&['buildings','castle'].includes(selected.kind))audio?.select(selected.kind,focus.k)
  if(box.clicks===2&&focus)field.center(focus)
 }
 if(box.active||box.clicks!==2)acknowledge('select')
 hud()
}
let preferredPitch=matchMedia('(prefers-reduced-motion: reduce)').matches?0:10
try{
 const saved=localStorage.getItem('castle.pitch')
 if(saved!=null&&Number.isFinite(+saved))preferredPitch=Math.max(0,Math.min(maxPitch,Math.round(+saved)))
}catch{}
function syncPitch(){
 const slider=$('cameraPitch')
 if(slider){
  slider.value=field.targetPitch??field.pitch
  $('tiltDegrees').textContent=slider.value+'°'
 }
}
function tilt(value){
 if(field.noDepth)return toast('3D-Ansicht benötigt WebGL 2')
 preferredPitch=Math.max(0,Math.min(maxPitch,Math.round(value)))
 field.targetPitch=preferredPitch
 syncPitch()
 if(field.noDepth)return toast('3D-Ansicht benötigt WebGL 2')
 try{localStorage.setItem('castle.pitch',String(preferredPitch))}catch{}
 if(!panel)toast(preferredPitch?'Kameraneigung · '+preferredPitch+'°':'Draufsicht')
}
$('panel').addEventListener('input',e=>{
 if(e.target.id==='cameraPitch')tilt(+e.target.value)
})
$('world').onwheel=e=>{
 e.preventDefault()
 if(!field)return
 field.travel=null
 field.camera()
 const p=field.position(e)
 const delta=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?field.canvas.clientHeight:1)
 if(e.shiftKey){
  // Chrome sends Shift + wheel on the horizontal axis on Windows.
  const steps=e.deltaY||e.deltaX
  if(steps)tilt((field.targetPitch??field.pitch)-Math.sign(steps)*Math.max(1,Math.min(5,Math.round(Math.abs(steps)/40))))
  return
 }
 field.zoom=Math.min(1.98,Math.max(1,field.zoom*Math.exp(-delta*.0011)))
 field.camera()
 const q=field.position(e);field.x+=p.x-q.x;field.y+=p.y-q.y
 field.camera()
 field.pointer=field.position(e)
}
const mini=$('mini')
function miniPoint(e){
 const box=mini.getBoundingClientRect()
 const fraction=(offset,size)=>Math.max(0,Math.min(1,offset/size))
 return {x:fraction(e.clientX-box.left,box.width)*field.map.W,y:fraction(e.clientY-box.top,box.height)*field.map.H}
}
mini.oncontextmenu=e=>e.preventDefault()
mini.onpointerdown=e=>{
 if(!field||!h||e.button!==0&&e.button!==2)return
 if((state.view!=null||room.watch||!t.hp)&&(e.button!==0||e.altKey))return
 const p=miniPoint(e)
 if(e.button===0&&e.altKey){send('ping',p);return}
 if(e.button===2&&mode){close();hud();return}
 if(e.button===2||['attack','move','patrol','cast'].includes(mode?.type)){
  const type=mode?.type==='patrol'?'patrol':mode?.type==='cast'?'cast':'move'
  if(ownSelected()&&!h.dead)send(type,{...p,i:mode?.i,attack:mode?.type==='attack',append:e.shiftKey})
  close();hud()
 }else{
  mini.setPointerCapture(e.pointerId)
  field.center(p)
 }
}
mini.onpointermove=e=>{
 if(field&&mini.hasPointerCapture(e.pointerId)&&(e.buttons&1))field.center(miniPoint(e))
}
for(const id of ['actions','status','bag','panel']){
 $(id).oncontextmenu=e=>{
  e.preventDefault()
  if(h&&(mode||panel)){close();hud()}
 }
}
const keys={KeyG:'event',KeyP:'patrol',KeyM:'move',KeyB:'open build',KeyE:'open hero',KeyQ:'cast 0',KeyW:'cast 1',KeyF:'cast 5',KeyR:'cast 2',KeyA:'attack',KeyH:'hold',KeyS:'stop',Space:'home',Escape:'close',F1:'hero',Tab:'open score'}
window.onkeydown=e=>{
 if(battlePause.open)return
 if(field&&e.code==='Escape'){field.vx=field.vy=0;field.travel=null}
 if(e.target.id==='cameraPitch'&&e.code.startsWith('Arrow'))return
 if(!h||state.winners||(e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey)return
 const code=bindings&&e.code!=='Escape'?bindings.action('castle',e.code):e.code
 if(code?.startsWith('Arrow')){field.keys.add(code);e.preventDefault();return}
 if(code==='KeyU'||code==='KeyV'){
  if(e.repeat||panel&&panel!=='castle')return
  const root=panel?$('panel'):$('actions')
  const target=root.querySelector(code==='KeyU'?'[data-cmd="upgrade"],[data-cmd^="expand "]':'[data-cmd="sell"]')
  if(target&&!target.disabled){e.preventDefault();act(target.dataset.cmd)}
  return
 }
 const cmd=keys[code]||(/^Digit[1-6]$/.test(code)?'item '+(+code.at(-1)-1):'')
 if(cmd){e.preventDefault();if(!e.repeat)act(cmd)}
}
window.onkeyup=e=>field?.keys.delete(bindings?.action('castle',e.code)??e.code)
window.onblur=()=>{if(field){field.keys.clear();field.vx=field.vy=0}drag=false;cancelBox()}
window.addEventListener('lancade-keys',()=>{
 field?.keys.clear()
 for(const id of ['identity','actions','bag','panel','status','guide'])$(id).last=null
 if(room&&!h)setup()
})
function frame(now){
 if(field&&h&&$('result').hidden&&(!state.pausedBy||!field.last)){
  const pan=drag||mini.matches(':active')||panel||state.winners?false:parent.PARTY?.mouse?.velocity()||null
  if(field.cursor&&!state.winners)hover()
  if(pan)$('tool').hidden=true
  field.draw(h,mode,selected,now,pan)
  if(state.winners&&battleEnd.hidden&&!field.travel&&!decision.open&&room.phase!=='finished')showBattleEnd()
 }
 requestAnimationFrame(frame)
}
await ready
connect();requestAnimationFrame(frame)
