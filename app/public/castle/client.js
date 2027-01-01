import {Orders,OrderTiming,rescueProgress,rescueOutcome} from './order-feedback.js'
import {BattlePad} from './gamepad.js'
import {qualityControl} from './quality.js'
import {lastFlag,flagGoal} from './rules.js'
import {teamControls} from './team.js'
import {saleLock} from './labyrinth.js'
import {spellGrowth,champions,championCost,championCooldown,invaders,tempos,landingError,airWave,guardSeconds,invisibleWave} from './rules.js'
import {rankCap,rankLimit} from './hero-kit.js'
import {artifactTile} from './artifact-art.js'
import {artifacts,titans,titanHint,masteries,project,hall,attackGroups,highMagicWave,highMagic,magicLock} from './endgame.js'
import {rescueThreshold,keepFactor,phaseFor,phases,stoneQuota,paceFor,stagesFor} from './pacing.js'
import {roomMenu} from '../room-menu.js'
import {pathLevels,bosses,commands as generals,traits,rescue,prizes,choices as heroChoices,milestones,available,slotLevels,capacity,freeSlot} from './advancement.js'
import {previewStrip} from './forecast.js'
import {rosterBots} from '../bot-controls.js'
import {reinforcements,bossName} from './reinforcements.js'
import {pickupRadius,defaults,airDamage,settings,botLevels,heroes,heroColor,mana,attributes,aimed,buildings,tech,upgradeLock,mineIncome,unlocked,upgrade,goods,curses,nextXP,combatXpTicks,enemyLabel,waveLeader,distance,blocked,equipment,equipped,inventoryItem,relicStart,activeSkills,passives,hotkeys,maxLevel,spellCapacity,spellSource,raidBoss,finalWave,counters,waveFor,bossPath,roles,mapTitle} from './rules.js'
import {inside,waveTicks,upgradeSeconds,upgradeBenefits,skillValue,armory,apothecary,stores,isStore,vendorFor,canShop,heroAttack,attackInterval,attackRange,recovery,defense,healthRegen,manaRegen,aura,supportPower,researchSeconds} from './rules.js'
import {Field,heroName,ready} from './field.js'
import {art,playerTile,setPortraitTheme} from './art.js'
import {maxPitch,readPitch,savePitch,wheelPitch} from './perspective.js'
import {heroFaces,goodsSymbol,libraryIcon,skillSymbol,equipmentSymbols,researchSymbols,relicSymbols,
 mercenarySymbol,curseSymbols,counterSymbols,commandSymbols,auraSymbols,resourceSymbols} from './symbols.js'
import {shrineTile} from './landmarks.js'
import {portalsClosed,routePreview} from './overview.js'
import {score as musicPlayer,battleMusic} from './music.js'
import {thunderCue} from './weather.js'
import {castleAudio} from './audio.js'
import {quarry,quarrySeconds,buildingCost,researchCost,buildingFunds,buildingCurrency,repairAmount,repairCost,repairCooldown,courtyardOnly,repairKit,spellCooldown,curseCooldown,counterCooldown,respawnTime} from './rules.js'
import {pick,resolve,context,cursors,same,boxHitsHero,healthColor} from './selection.js'
import {spriteRow} from './motion.js'
import {castRange,buildSite,range,mapFor,castleStages,completedWaves,buildingLock,researchLock,skillLevels,skillOrder,attacks,canChange,pathSkill,masteryLevel,serviceStatus} from './rules.js'
import {report,stopReport} from './report.js'
import {liveStandings} from './results.js'
import {enemyRange,petReach} from './units.js'
import {groundHeight} from './enfos.js'
const $=s=>document.getElementById(s)
const bindings=parent.PARTY?.keys
const pad=new BattlePad(bindings,$('padCursor'))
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
let raid=null,homeCamera=null
function endRaid(){
 const slot=room.seats.find(s=>s.id===room.id)?.slot
 raid=null;close()
 if(slot!=null)send('view',{slot})
}
const warning=document.createElement('div')
warning.id='waveAlert';warning.hidden=true;warning.setAttribute('role','status')
$('match').append(warning)
let warningTimer
function waveNotice(wave,previous){
 if(!wave||wave===previous)return
 const air=airWave(wave),hidden=invisibleWave(wave)
 if(!air&&!hidden)return
 for(let w=1;w<wave;w++)if(air?airWave(w):invisibleWave(w))return
 warning.textContent=air?'Vorsicht, fliegende Einheiten · Flugabwehr errichten!':'Vorsicht, unsichtbare Einheiten · Wachauge als Entdeckungsturm bauen!'
 warning.hidden=false;clearTimeout(warningTimer)
 warningTimer=setTimeout(()=>warning.hidden=true,5500)
}
const paceMenu=document.createElement('div')
paceMenu.id='paceMenu';paceMenu.className='frame';paceMenu.hidden=true
$('match').append(paceMenu)
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#paceMenu,[data-cmd="tempo"]'))paceMenu.hidden=true
})
// DOM overlays sit above the canvas. Read their bounds only on layout changes.
const labelPanels=['battleInfo','hint','outpost','titanBar','toast'].map($)
let labelObstacles=[]
const labelResize=new ResizeObserver(()=>{
 const canvas=$('world').getBoundingClientRect()
 labelObstacles=labelPanels.map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
  .map(r=>({left:Math.floor(r.left-canvas.left),top:Math.floor(r.top-canvas.top),w:Math.ceil(r.width),h:Math.ceil(r.height)}))
})
for(const el of [$('world'),...labelPanels])labelResize.observe(el)
const orders=new Orders(),timing=new OrderTiming()
document.addEventListener('visibilitychange',()=>{timing.active=null})
function afterFrame(done){
 requestAnimationFrame(()=>{if(!document.hidden)done(performance.now())})
}
const notice=document.createElement('div')
notice.id='orderNotice'
notice.setAttribute('role','status')
notice.hidden=true
$('view').append(notice)
let noticeTimer,seal
function clearFeedback(){
 orders.reset()
 timing.active=null
 notice.hidden=true
 seal=null
 clearTimeout(noticeTimer)
 if(field)field.marker=null
}
function showFeedback(text,success,skill){
 clearTimeout(noticeTimer)
 seal={success,skill,animate:success&&skill==null&&!field.reduced.matches}
 notice.textContent=(success?'✓ ':'× ')+text
 notice.classList.toggle('success',success)
 notice.hidden=false
 noticeTimer=setTimeout(()=>{
  seal=null;notice.hidden=true
  if(field&&state&&!state.winners)hud()
 },success?900:1100)
}
function receiveOrder(m){
 const result=orders.receive(m)
 if(!result||!field||state.view!=null||room.watch||m.round!=null&&m.round!==state.round)return
 const {failed,type,voice,message,data,status}=result
 if(result.current){
  timing.receive(m,performance.now())
  field.confirmOrder(result)
 }
 if(voice)acknowledge(voice)
 if(type==='build'&&!failed)play('thunk')
 if(failed){
  audio?.play('error',.14,undefined,undefined,0,.15)
  if(type==='build'&&mode?.type==='build'&&mode.i===data.i)rememberBuildError(message)
  else if(type==='cast')showFeedback(message,false,data.i)
  else if(type==='build'||type==='stop'||!result.current||!field.marker?.point)toast(message)
 }else if(status==='cast')showFeedback(heroes[h.k][5][data.i]+' gewirkt',true,data.i)
 if(type==='cast'&&(failed||status==='cast'))hud()
}
const send=(type,data={},input)=>{
 if(ws.readyState!==1||type!=='view'&&(room?.watch||state?.view!=null&&!['pause','resume','tempo','champion'].includes(type)))return
 const seq=orders.begin(type,data)
 if(seq)field.markOrder(type,data,seq,h)
 const trace=seq&&timing.enabled&&timing.begin(seq,type,input,performance.now())
 ws.send(JSON.stringify({type,...data,...(seq?{seq,round:state.round,trace:trace||undefined}:{})}))
}
function toast(msg){
 clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=msg
 toastTimer=setTimeout(()=>$('toast').hidden=true,2800)
}
const teamUI=teamControls(send,()=>audio,()=>{
 if(!h||!t.hp||t.castle||t.expansion||h.dead||room.watch||state.view!=null)return
 close()
 selected={kind:'castle',id:0}
 field.focus(field.map.end)
 hud()
 $('actions').querySelector('.expandAction')?.focus({preventScroll:true})
})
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
  music.mute(muted||window.lancadeRoomMusic===false)
  music.change(phase)
 }else music.resume()
 if(sound.state==='suspended')sound.resume()
}
window.addEventListener('lancaderoommusic',({detail})=>{
    if(detail&&window.AudioContext)unlock()
    music?.mute(muted||detail===false)
  })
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
 return libraryIcon(slot,cls)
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
  const [left,total]=k==='castle'?[t.expansionCD,paceFor(t).breakTime]:k==='spell'?[t.spellCD,spellCooldown]:
   k==='counter'?[h.counter,counterCooldown]:k==='curse'?[h.sabotage,curseCooldown]:
   k==='respawn'?[h.dead,respawnTime(h)]:[h.cd[k],recovery(h,+k)]
  face.style.setProperty('--remaining',Math.min(1,(left||0)/total)*360+'deg')
 }
}
function actionLabel(id,text,col,casting=false){
 const image=col==null?symbol(commandSymbols[id]):clockFace(icon(id,col,h.skills[col]),col,casting&&h.cd[col])
 if(pad.inUse){
  const cmd=col==null?({build:'build',stop:'stop',level:'level',move:'order',attack:'order'})[id]:['first','second','ultimate'][col]
  const key=cmd?'<em class="padKey">'+pad.label(cmd).replace('Kreuz ','')+'</em> ':''
  return image+'<span>'+key+text.replace(/^([A-Z] · |<em>[QWR]<\/em> )/,'')+'</span>'
 }
 return image+'<span>'+text.replace(/^([A-Z]) · /,'<em>$1</em> ')+'</span>'
}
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
 if(!!el.querySelector('.fallen')!==!!content.querySelector('.fallen'))return false
 if(panel==='curse'){
  const lines=content.querySelectorAll('p')
  if(lines.length!==el.querySelectorAll('p').length)return false
  el.querySelectorAll('p').forEach((line,i)=>{if(line.innerHTML!==lines[i].innerHTML)line.innerHTML=lines[i].innerHTML})
 }
 for(const selector of ['h2','.heroKit','.training>p','.statsPanel>small','.heroStats','.heightInfo','.upcoming','.studyStatus','.milestones:not(.statsPanel)']){
  const nodes=content.querySelectorAll(selector)
  el.querySelectorAll(selector).forEach((current,i)=>{
   if(nodes[i]&&current.innerHTML!==nodes[i].innerHTML)current.innerHTML=nodes[i].innerHTML
  })
 }
 return true
}
// Resource and clock updates can arrive between pointerdown and click.
// Keep top-bar buttons mounted while the available commands are unchanged.
function updateTop(el,markup){
 const template=document.createElement('template')
 template.innerHTML=markup
 const content=template.content
 const buttons=[...el.querySelectorAll('button')]
 const next=content.querySelectorAll('button')
 if(!buttons.length||buttons.length!==next.length||buttons.some((b,i)=>b.dataset.cmd!==next[i].dataset.cmd))return false
 buttons.forEach((b,i)=>{
  const fresh=next[i]
  if(b.isEqualNode(fresh))return
  b.disabled=fresh.disabled
  b.className=fresh.className
  if(fresh.hasAttribute('data-tip'))b.dataset.tip=fresh.dataset.tip
  else delete b.dataset.tip
  if(b.innerHTML!==fresh.innerHTML)b.replaceChildren(...fresh.childNodes)
 })
 for(const selector of ['.economy > span','.waveGroup']){
  const nodes=content.querySelectorAll(selector)
  el.querySelectorAll(selector).forEach((node,i)=>{
   if(!node.isEqualNode(nodes[i]))node.replaceWith(nodes[i])
  })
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
    .replace('>Q W R<','>'+['KeyQ','KeyW','KeyR'].map(keyName).join(' ')+'<')
    .replace('>1–6<','>'+[1,2,3,4,5,6].map(i=>keyName('Digit'+i)).join(' ')+'<')
  }
  const stable=panel==='hero'||panel==='curse'||(panel==='service'&&markup.includes('class="studyStatus"')&&el.querySelector('.studyStatus'))
  const updated=id==='top'?updateTop(el,markup):id==='panel'&&stable&&updateProgressPanel(el,markup)
  if(!updated){
   const focus=id==='panel'&&el.contains(document.activeElement)&&document.activeElement.dataset.cmd
   el.innerHTML=markup
   if(focus)el.querySelector('button:enabled[data-cmd="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true})
  }
  el.last=value;el.scrollTop=scroll
 }
}
function battlefieldSetting([key,[label,list,,tip]]){
 const {host,config}=room
 const flag=config.waves===lastFlag
 const endless=key==='finale'&&config.waves<=0
 if(endless)tip=flag?flagGoal:'Die letzte Burg spielt weiter, bis auch sie fällt. Es gibt keinen Endgegner.'
 if(key==='waves'&&!config.mode)list=list.filter(n=>n!==lastFlag)
 return `<label data-tip="${tip}" ${host&&!endless?'':'tabindex="0"'}>
  ${label}
  <select data-key="${key}" ${host&&!endless?'data-tip="'+tip+'"':'disabled'}>
   ${endless?'<option>'+(flag?'Letzte stehende Burg':'Bis alle Burgen fallen')+'</option>':opts(list,config[key],typeof list[0]==='number',v=>key==='layout'?mapTitle(v):key==='waves'&&v===0?'Endlosrekord':key==='waves'&&v===lastFlag?'Letzte Fahne':v)}
  </select>
 </label>`
}
function playerText(name){
 return name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function lineupSlot(a){
 const {id,host,config}=room
 const hero=a.bot&&host?
  `<select aria-label="Held" data-hero="${a.id}">${opts(heroes.map(v=>v[0]),a.k)}</select>`:
  '<small>'+heroes[a.k][0]+'</small>'
 const tip='Leicht baut einfache Türme und nutzt die erste Fähigkeit. Mittel verteidigt das Tor, baut Spezialtürme und nutzt Flüche. Schwer stimmt Forschung und Versorgung ab, verteilt Attribute nach Klasse und setzt Tränke und Zauber gezielt ein.'
 const level=a.bot?`<select aria-label="Bot-Stärke für ${playerText(a.name)}" data-bot="${a.id}" data-tip="${tip}" ${host?'':'disabled'}>${opts(botLevels,a.botLevel)}</select>`:''
 const team=config.mode===2?`<select aria-label="Team" data-team="${a.id}" ${host?'':'disabled'}>${opts(Array.from({length:12},(_,i)=>'Team '+(i+1)),a.team-1)}</select>`:''
 return `<div class="slot">${portrait(a.k)}
  <b style="color:${heroColor(a)}">${playerText(a.name)}${a.id===id?' · Du':''}</b>
  ${hero} ${level}${team}${host&&a.bot?button('remove '+a.id,'×','Bot entfernen'):''}</div>`
}
$('roster').closest('section').classList.add('room-choice')
const menu=roomMenu({
  root:$('setup'),start:$('start'),
 side:document.querySelector('#hall .options'),
 game:[$('settings')],rules:[$('advancedSettings')],players:[$('add'),$('lineup')],
 settings:{defaults:()=>defaults,apply(values,now){
  for(const key of Object.keys(defaults)){
   if(typeof values[key]===typeof defaults[key]&&(values[key]!==now[key]||key==='land'&&values.layout!==now.layout))
    send('set',{key,value:values[key]})
  }
 }}
})
// The ready strip moves back to the lobby before this frame is removed.
// Release its transient observer without tearing down a cached page.
window.addEventListener('pagehide',event=>{if(!event.persisted)menu.dispose()})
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
 const cards=heroes.map(([n,r],i)=>button('choose '+i,portrait(i)+'<b>'+n+'</b>',r,false,i===k?'on':''))
 html('roster',cards.join('')+button('randomHero','<b>Zufall</b>','Wählt zufällig eine andere Heldenklasse.'))
 html('identity','<div class="spread"><h3>'+name+' · '+role+'</h3><span>'+hp+' Leben · '+dmg+' Angriff</span></div><small aria-description="'+attacks[k][1]+'">'+attacks[k][0]+' · '+attacks[k][2].toLocaleString('de-DE')+' s</small><div class="spells">'+activeSkills.map(i=>'<span aria-description="'+tips[i]+'">'+icon(k,i)+' '+skills[i]+'</span>').join('')+'</div><div style="margin-top:.55em"><small>Passiv · '+passives.map(i=>'<span aria-description="'+tips[i]+'">'+icon(k,i)+skills[i]+'</span>').join(' &nbsp; / &nbsp; ')+'</small></div>')
 const heroGuide='<h3>'+name+' · '+role+'</h3><dl class="room-option-help"><dt>'+attacks[k][0]+'</dt><dd>'+attacks[k][1]+'</dd>'+
  [...activeSkills,...passives].map(i=>'<dt>'+skills[i]+'</dt><dd>'+tips[i]+'</dd>').join('')+'</dl>'
 html('guide','<small>Wähle deinen Helden per Klick oder Auswahlrahmen. Er kehrt nach 30 Sekunden plus Heldenstufe zurück. Fähigkeiten erhältst du auf Stufe 2, 3, 5, 7 und 10, Varianten auf 4 und 16. Mit vier Stein kannst du einen Vorposten bauen.</small>'+heroGuide)
 for(const [i,choice] of $('roster').querySelectorAll('[data-cmd^="choose "]').entries()){
  choice.setAttribute('aria-label',heroes[i][0])
  choice.setAttribute('aria-pressed',String(i===k))
 }
 rosterBots($('add'),{host,players:seats,isBot:p=>p.bot,
   clear:()=>send('clearBots'),remove:id=>send('remove',{id}),fill:()=>send('bot',{fill:true})})
 const needsTeam=c.mode&&new Set(seats.map(p=>c.mode===1?p.slot:p.team)).size<2
 menu.update(host,c,seats.length+'/12',needsTeam?(seats.length<2?'Füge unter „Spieler“ einen Bot hinzu oder wähle eine gemeinsame Burg.':'Teile die Spieler auf zwei Teams auf.'):'')
 $('start').disabled=!host||!!needsTeam
 const fields=Object.entries(settings)
 const sections=[
  ['Wellen und Ende','Waves and endgame',['boss','finale']],
  ['Wirtschaft','Economy',['gold','xp','speed']],
  ['Burg','Castle',['gate','base']],
  ['Sicht und Darstellung','Vision and presentation',['fog','gore']]
 ]
 html('advancedSettings',sections.map(([de,en,keys])=>
  '<div class="host-title" role="heading" aria-level="3" translate="no">'+(document.documentElement.lang==='en'?en:de)+'</div>'+
  '<div class="host-fields">'+keys.map(k=>battlefieldSetting([k,settings[k]])).join('')+'</div>').join(''))
 html('settings','<div class="grid"><button id="enlarge" aria-haspopup="dialog" aria-label="'+mapTitle(c.layout)+' vergrößern" data-tip="Karte vergrößern"><canvas id="preview" width="416" height="896"></canvas></button>'+fields.filter(([k])=>basic.has(k)).map(battlefieldSetting).join('')+'</div>'+
  (host&&needsTeam&&seats.length===1?button('soloCastle','Alleine spielen · Gemeinsame Burg','Wechselt zum Koop-Modus für einen oder mehrere Spieler.'):'')+
  (c.waves===lastFlag?'<small class="goalNote">'+flagGoal+'</small>':'')+
  (c.mode!==1?'<small class="goalNote">Alt + Klick markiert einen Ort. Halten öffnet die Teamrufe. '+keyName('KeyG')+' springt zum Ruf.</small>':''))
 routePreview($('preview'),mapFor(c.layout,c.land))
 if(c.waves!==lastFlag)$('flagConfirm').close('cancel')
 $('enlarge').onclick=()=>{
  $('tool').hidden=true
  showMap(c)
  $('mapPreview').showModal()
 }
 if($('mapPreview').open)showMap(c)
 html('lineup','<div class="slots">'+seats.map(lineupSlot).join('')+'</div>')
 $('lineup').querySelectorAll('.slot > b').forEach((el,i)=>parent.PARTY.portrait(el,seats[i].id))
}
function showMap(c){
 const map=mapFor(c.layout,c.land),large=$('largeMap'),scale=Math.min(1100/map.W,920/map.H)
 $('mapName').textContent=mapTitle(c.layout)
 const explanation=$('mapGuide')
 explanation.hidden=c.layout<11
 explanation.textContent=map.guide??''
 large.width=Math.round(map.W*scale);large.height=Math.round(map.H*scale)
 routePreview(large,map)
}
$('closeMap').onclick=()=>$('mapPreview').close()
$('add').onclick=()=>send('bot')
const flagConfirm=$('flagConfirm')
flagConfirm.querySelector('p').textContent=flagGoal+' Fallen die letzten Burgen gleichzeitig, gilt die reguläre Wertung.'
flagConfirm.onclose=()=>{
 if(flagConfirm.returnValue==='start'&&room.phase==='setup'&&room.config.waves===lastFlag&&room.host)send('start')
}
$('start').onclick=()=>{
 if(room.config.waves!==lastFlag)return send('start')
 flagConfirm.returnValue=''
 flagConfirm.showModal()
}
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
 const flagWinner=room.config.waves===lastFlag&&state.scores.filter(a=>a.hp).length===1
 battleEnd.classList.toggle('lastFlag',flagWinner)
 battleEnd.dataset.result=room.watch?'watch':won?'won':'lost'
 battleEnd.querySelector('strong').textContent=room.watch?'Schlacht beendet':won?'Sieg':'Niederlage'
 battleEnd.querySelector('small').textContent=(flagWinner?'Letzte Fahne · ':'')+'Welle '+state.wave+' · '+t.kills+' Abschüsse · '+(t.hp?t.hp+' Burg-LP':'Burg gefallen')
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
  const unconfirmed=field?.marker?.status==='pending'
  clearFeedback()
  audio?.stop()
  soundtrack('')
  if([4001,4002,4003,4004].includes(e.code)){toast(e.reason);return}
  toast(unconfirmed?'Verbindung unterbrochen · Befehl unbestätigt':'Verbindung unterbrochen …');setTimeout(connect,1100)
 }
 ws.onmessage=e=>{
  const m=JSON.parse(e.data)
  if(m.type==='decision')return chooseReport(m.round)
  if(m.type==='receipt')return receiveOrder(m)
  if(m.type==='error'){play('error');return toast(m.message)}
  if(m.type==='report'){
   clearFeedback()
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
   if(!waiting)$('mapPreview').close()
   $('setup').hidden=!waiting;$('match').hidden=waiting
   if(waiting){
    timing.reset()
    clearFeedback()
    teamUI.reset(true)
    battleEnd.hidden=true
    raid=homeCamera=null;paceMenu.hidden=warning.hidden=true
    syncPause(null)
    hideDecision()
    if(phase!=='setup')audio?.stop()
    soundtrack('setup')
    stopReport()
    if(field){
     field.dispose()
     for(const id of ['top','actions','status','bag','liveRank','forecast','titanBar','bossCards','decisions'])html(id,'')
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
   const thunderFront=field?.lastThunder
   waveNotice(m.wave,state?.wave)
   if(switching){
    teamUI.reset()
    close()
    field?.dispose()
    field=selected=null
    drag=false
    $('tool').hidden=true
   }
   if(!field){
    field=new Field($('world'),$('mini'),room.config)
    field.pitch=preferredPitch
    if(switching)field.lastThunder=thunderFront
   }
   if(!switching&&t&&m.team.castle>t.castle)toast(castleStages[m.team.castle-1].name+' fertig · Neue Baupläne verfügbar')
   if(!switching&&state&&m.wave>state.wave&&m.wave>1&&m.team.hp&&!m.winners){
    const current=phaseFor(m.wave)
    if(current!==phaseFor(state.wave))toast(current.name+' · '+current.hint)
   }
   const hero=m.team.heroes.find(a=>a.id===(m.view??room.id))
   if(!switching&&h&&hero?.level>h.level){
    const learned=skillOrder.filter(i=>!h.skills[i]&&hero.skills[i]).map(i=>heroes[hero.k][5][i])
    if(capacity(hero)>capacity(h))learned.push('Inventarplatz '+capacity(hero))
    for(const [level,title] of milestones)if(level>h.level&&level<=hero.level)learned.push(title)
    const path=pathLevels.find(level=>level>h.level&&level<=hero.level)
    toast('Stufe '+hero.level+' · '+(path?'Fähigkeitsvariante wählen! · ':'')+'Punkte verteilen ('+keyName('KeyE')+')'+(learned.length?' · '+learned.join(' · '):''))
   }
   if(!switching&&hero&&h){
    const relic=hero.bag.find(k=>k>=relicStart&&!h.bag.includes(k))
    if(relic!=null)toast('Reliquie erhalten · '+inventoryItem(relic)[0])
   }
   const pickup=m.team.fx.find(f=>f.type==='pickup'&&f.actor===hero?.id)
   if(pickup)toast(pickup.artifact!=null?'Legendär · '+artifacts[pickup.artifact][0]:pickup.gold?'Aufgesammelt · +'+pickup.gold+' Gold':pickup.item===repairKit?'Burg repariert · +'+pickup.amount+' LP':'Aufgesammelt · '+goods[pickup.item][0])
   const previous=state
   const returned=!switching&&h?.dead&&hero&&!hero.dead&&!room.watch&&m.view==null
   state=m;t=m.team;h=hero
   const other=hero&&(room.watch||hero.id!==room.id)
   const view=$('view')
   view.toggleAttribute('data-watching',!!other)
   if(hero)view.style.setProperty('--view-color',heroColor(hero))
   else view.style.removeProperty('--view-color')
   if(!h)return
   if(switching||m.winners||!t.hp)clearFeedback()
   field.localSlot=other?undefined:h.slot
   const outcome=!other&&!switching&&!m.winners?rescueOutcome(previous?.team,t,h):null
   if(outcome)showFeedback(outcome.text,outcome.success)
   if(switching){
    if(m.view==null&&homeCamera){
     field.center(homeCamera);field.zoom=homeCamera.zoom;homeCamera=raid=null
    }else if(raid&&h.slot===raid.slot){
     field.center({x:field.map.end.x,y:field.map.end.y-320})
     mode={type:'raid',i:raid.i}
    }else field.center(h)
    if(!previous&&!m.winners&&t.hp&&m.tick<15&&!room.watch)field.intro(h)
    if(!m.winners)selected={kind:'heroes',id:h.id}
   }
   for(const id of ['status','actions','bag'])$(id).inert=!!room.watch||m.view!=null||!t.hp
   soundtrack(battleMusic(room.config.land))
   teamUI.update(m,h,room.watch)
   field.update(m)
   if(returned&&t.hp&&!m.winners)field.focus(h)
    if(raid&&m.view!=null&&(!t.hp||m.winners||!state.scores.some(a=>a.hp&&a.players.some(p=>p[3]===raid.home))))endRaid()
   if(!switching&&m.team.hp===0&&previous?.team.hp&&!m.winners){
    close();cancelBox();drag=false;field.keys.clear()
   }
   if(m.pausedBy||battlePause.open)syncPause(m.pausedBy)
   audio?.frame(previous,m,h,field,room.watch||m.view!=null,outcome?.success)
   hud()
   if(m.winners){
    warning.hidden=true
    if(previous&&!previous.winners&&room.phase!=='finished'&&room.config.waves===lastFlag&&m.scores.filter(a=>a.hp).length===1)audio?.play('hcapture',.36)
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
const patrolButton=()=>button('patrol',pad.inUse?'Patrouille':'P · Patrouille','Zwischen deiner Position und dem Ziel patrouillieren',!!h.dead,h.patrol||mode?.type==='patrol'?'on':'')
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
 return 'Stein für das Team · '+t.stoneProgress+'/'+stoneQuota(t)+' Abschüsse · +10 je Boss'+(pit?' · Steinbruch +1 alle '+quarrySeconds(pit.level)+' s':'')
}
function expandButton(){
 const next=stagesFor(t)[t.castle]
 if(!next)return ''
 const wait=completedWaves(state)<next.wave
 const seconds=Math.ceil(next.seconds*100/room.config.speed)
 const text=t.expansion?'Ausbau · '+Math.ceil(t.expansion)+' s':(wait?'Nach Welle '+next.wave:next.name)+' · '+next.cost+' Stein'
 const missing=Math.max(0,next.cost-t.stone)
 const tip=t.expansionCD?'Ausbau in '+Math.ceil(t.expansionCD)+' s':t.expansion?'Bereits bezahlt':next.name+' · +'+Math.round(100*(keepFactor(t.castle+1)-keepFactor(t.castle)))+' % der Basis-LP · '+seconds+' s · '+next.cost+' Stein'+(missing?' · Es fehlen '+missing+' Stein':'')+(h.dead?' · Held gefallen':'')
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
 if(a.artifact!=null)effects.push([artifacts[a.artifact].join(' · '),structureIcon(artifactTile(a.artifact)).replace('class="tower"','class="ability artifactBuff"')])
 const shrine=field.map.shrine
 if(shrine&&distance(a,shrine)<=shrine.radius)effects.push(['Heilungsschrein · +'+fmt(shrine.rate*100)+' % LP/s',symbol(auraSymbols.shrine)])
 return effects.map(([tip,img])=>'<span data-tip="'+tip+'">'+img+'</span>').join('')
}
function orderBadge(a){
 if(a!==h||state.view!=null||room.watch||!t.hp||state.winners)return ''
 const progress=rescueProgress(t,a)
 if(progress){
  const remaining=Math.ceil(progress.time)
  return '<span class="rescueClock" style="--saved:'+((10-progress.time)*10)+'%">'+(progress.approach?'…':remaining+' s')+'</span>'
 }
 const skill=a.castOrder??seal?.skill
 return skill!=null?'<span class="spellSeal">'+icon(a.k,skill,a.skills[skill])+'</span>':
  seal?'<span class="rescueSeal '+(seal.animate?'done pulse':seal.success?'done':'broken')+'">'+(seal.success?'✓':'×')+'</span>':''
}
function heroPortrait(a){
 const badges=passives.filter(i=>a.skills[i]).map(i=>{
  const tip='Passiv · '+heroes[a.k][5][i]+' · '+skillValue(a,i)
  return '<span data-tip="'+tip+'" aria-label="'+tip+'">'+icon(a.k,i,a.skills[i])+'<b>'+a.skills[i]+'</b></span>'
 })
 return '<section class="heroPortrait">'+focusIcon(a===h?clockFace(portrait(a.k),'respawn',a.dead):portrait(a.k))+orderBadge(a)+'<div class="buffs">'+badges.join('')+'</div></section>'
}
function inspect(c,a){
 const kind=selected?.kind
 let image='',name='',description='',stats='',detail='',actions='',benefits=''
 if(kind==='castle'){
  image=t.castle?keep(t.castle-1):symbol(resourceSymbols.ruin)
  name=t.castle?castleStages[t.castle-1].name+' · Stufe '+t.castle:'Ruine · Vorposten errichten'
  stats=bar(t.hp,t.maxHp,healthColor(t.hp,t.maxHp),t.hp+' / '+t.maxHp)
  if(t.expansion)stats+=progress(t.expansion,stagesFor(t)[t.castle].seconds)
  description=settings.gate[1][c.gate]+' · '+t.breaches+' Durchbrüche'
  const next=stagesFor(t)[t.castle]
  detail=next?'Nächste Stufe · '+next.plans.map(k=>buildings[k][0]).join(', '):'Voll ausgebaut · '+t.kills+' Abschüsse'
  actions=button('open castle',actionLabel('plan','Ausbauplan'))+expandButton()+repairButton()
  if(!t.hp){
   name='Schloss zerstört';image=symbol(resourceSymbols.ruin);actions='';detail=t.kills+' Abschüsse'
   stats=bar(0,t.maxHp,'#952b18','0 / '+t.maxHp)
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
  description=closed?'Portal geschlossen':'Welle '+wave+' · '+waveFor(wave)[0]+(boss?' · '+waveLeader(wave,c):'')
  stats='<p>'+t.mobs.filter(m=>m.path===selected.id&&!m.hidden).length+' sichtbare Gegner auf diesem Weg</p>'
  detail=closed?'Kein weiterer Nachschub':!state.finalBoss&&invisibleWave(wave)?'Unsichtbar · Nur ein Wachauge deckt Geister auf':waveFor(wave)[1]
 }else if(kind==='mobs'||kind==='pets'){
  const enemy=kind==='mobs',row=spriteRow(a,enemy?1:2)
  const model=enemy&&reinforcements[a.skin]
  image=model?'<i class="tower unit" aria-hidden="true" style="background-image:url(art/packs/'+model.id+'.png);background-size:500% auto;background-position:75% 0"></i>':picture('tower unit',position(row,8,4))
  const champion=champions[a.champion]
  name=champion?champion.name:a.flock?'Greif':enemy?invaders[a.raid]?.name??bosses[a.crown]?.[0]??enemyLabel(a):a.royal?'Königsgarde':a.bastion?'Bastionskrieger':a.k===0?'Söldner':a.k===7?'Skelett':'Wächter'
  description=champion?'Verbündeter Boss · bis zum Tod':enemy?[bossName(a)&&model.name,roles[a.role][0],generals[a.order]?.effect,a.fast?'Schnell · 150 % Tempo':'',a.invisible?'Vom Wachauge aufgedeckt':'',a.trait,a.resist?'Resistenz gegen '+a.resist:''].filter(Boolean).join(' · '):(a.bastion?'Wache von ':a.k===0?'Angeworben von ':'Beschworen von ')+playerText(t.heroes.find(o=>o.id===a.owner).name)
  stats=a.max?bar(a.hp,a.max,enemy?'#ba4033':healthColor(a.hp,a.max),a.hp+' / '+a.max):'<p>Noch '+Math.ceil(a.life)+' s</p>'
  detail=a.raid!=null?invaders[a.raid].tip:a.titan!=null?titanHint(a):champion?champion.tip:a.hunt?'Bonusjagd · Entkommene Gegner richten keinen Schaden an':enemy?'Angriff '+a.dmg+' · Reichweite '+(a.crown===2?410:enemyRange(a))+' · '+roles[a.role][1]+(a.boss?' · Folgezauber innerhalb von 2 s verursachen 55 % Schaden':''):(a.life?'Noch '+Math.ceil(a.life)+' s · ':'')+'Reichweite '+petReach+(a.royal?' · Verteidigt die Burg.':a.bastion?' · Verteidigt die Bastion.':' · Bewacht den Helden im Umkreis von 185.')
  if(enemy&&(generals[a.crown]||a.boss&&a.role==='air'))detail=bosses[a.crown][1]+' '+bosses[a.crown][2]
  if(enemy&&a.role==='raiser')detail=a.rite?'Wiederbelebung · '+fmt(a.rite.time)+' s · Mit Stille oder Betäubung unterbrechen.':a.spent?'Wiederbelebung verbraucht. Kämpft im Nahkampf weiter.':roles.raiser[1]
  if(enemy&&a.raised)detail+=' · Keine weitere Beute oder Erfahrung'
 }else if(kind==='heroes'){
  image=portrait(a.k);name=playerText(a.name)
  description=passiveAuras(a)+heroes[a.k][0]+' · Stufe '+a.level
  stats=bar(a.hp,a.max,healthColor(a.hp,a.max),a.hp+' / '+a.max)+bar(a.mp,a.cap,'#225cb2',a.mp+' / '+a.cap)
  detail=a.dead?'Gefallen · Hero Respawn in '+Math.ceil(a.dead)+' s':'Verbündeter · Angriff '+a.damage+' · Reichweite '+attackRange(a,t)
 }else if(kind==='buildings'){
  image=portrait(a.k,'tower',t.heroes.find(o=>o.id===a.owner));name=buildings[a.k][0]
  description=playerText(t.heroes.find(o=>o.id===a.owner).name)+' · Stufe '+a.level
  stats='<p>'+buildings[a.k][2]+(a.k<6?' · Flieger '+airDamage(a.k)*100+' %':'')+'</p>'
  const busy=a.time||a.study||a.project
  detail=busy?'Noch '+Math.ceil(a.time||busy.time)+' s':range(a,t)?'Reichweite '+Math.round(range(a,t)):'Einsatzbereit'
  if(a.k===8&&!busy){
   detail='Enttarnungsradius '+Math.round(range(a,t))+' · Auch ohne Kriegsnebel'
  }else if(a.k===10&&!busy){
   const count=t.pets.filter(p=>p.bastion===a.id).length
   stats='<p>Wache · '+count+' / '+a.level+' Krieger · '+supportPower(10,a.level)+' % Schutz</p>'
   detail='Radius '+Math.round(range(a,t))+' · '+(count<a.level?'Nächster Krieger in '+Math.ceil(a.recruit??guardSeconds)+' s':'Wache vollständig')
  }else if(a.k===16){
   if(!busy)stats=bar(a.mana,spellCapacity,'#225cb2',a.mana+' / '+spellCapacity+' Mana')
   actions=button('open curse','Zaubern','',!!busy)
  }else if(isStore(a.k))actions=button('open service',actionLabel('shop','Handeln'),buildings[a.k][2],!!busy)
  else if(a.k===hall){
   actions=button('open service','Endlosforschung','Forschung für die ganze Burg',!!a.time)
   if(a.project)detail=masteries[a.project.i][0]+' · '+Math.ceil(a.project.time)+' s'
  }else if(a.k===13||a.k===14){
   const available=tech.filter((_,i)=>a.k===(i<6?13:14)&&!researchLock(t,h,i,a)).length
   const info=a.k===13?'Schaltet Türme und Ausbaustufen frei. Verbessert Schaden, Reichweite und Feuerrate.':'Erhöht Kraft, Vitalität und Geist aller Helden.'
   actions=button('open service','Forschung'+(!a.time&&available?' · '+available:''),info,!!a.time,!a.time&&available?'primary':'')
   if(!a.time)detail=a.study?tech[a.study.i][0]+' · noch '+Math.ceil(a.study.time)+' s'+(a.queue?.length?' · '+a.queue.length+' warten':''):info
  }else if((a.k===9||a.k===12)&&!busy){
   stats='<p>Passiv · +'+supportPower(a.k,a.level)+(a.k===9?' LP/s':' MP/s')+'</p>'
   detail=(a.k===9?'Heilt':'Spendet Mana für')+' alle Helden im Radius '+Math.round(range(a,t))+'. Nur die stärkste Aura wirkt.'
  }
  if(a.time&&a.level>1)stats+=progress(a.time,upgradeSeconds(a.level-1,t))
  if(a.owner===h.id||a.k===quarry){
   if(a.k<13||a.k===quarry){
    const max=a.level>=(a.k===quarry?3:5),price=upgrade(a,t),building=a.time&&a.level>1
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
     const rate=(mineIncome(a,c)*(t.goldRush?2:1)*(h.artifact===8?1.25:1)).toLocaleString('de-DE')
     stats='<p>'+(t.goldCurse?'Goldfluch · 0 Gold/s · '+Math.ceil(t.goldCurse)+' s':busy?'Förderung pausiert':rate+' Gold/s · '+(h.dead?'Pausiert':'Aktiv'))+'</p>'
     if(building)stats+=progress(a.time,upgradeSeconds(a.level-1,t))
     detail=busy?detail:lock||'Eine Mine pro Held'
    }
    const heading=building?'Ausbau auf Stufe '+a.level:max?'Voll ausgebaut':'Stufe '+(a.level+1)+' · '+Math.ceil(upgradeSeconds(a.level,t)*100/c.speed)+' s'
    benefits='<div class="upgradeInfo"><strong>'+heading+'</strong>'+lines.map(v=>'<span>'+v+'</span>').join('')+'</div>'
    if(!busy&&!max&&lock&&a.k!==7)detail+=' · '+lock
    actions+=button('upgrade',actionLabel('upgrade',max?'Maximum':'U · Ausbau · '+price+' '+buildingCurrency(a.k)),[heading,...lines,lock].filter(Boolean).join(' · '),!!busy||!!lock)
   }
   if(a.owner===h.id){
    const why=saleLock(field.map.field,t,a,state.waveLeft)
    actions+=button('sell',actionLabel('sell','V · Gebäude verkaufen · '+Math.floor(a.paid/2)+' '+buildingCurrency(a.k)),why||'Gebäude verkaufen · 50 % zurück',!!busy||!!why)
   }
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
 const current=phaseFor(state.wave)
 const count=c.waves<=0?current.name+' · Welle '+state.wave:state.finalBoss?'Endgegner':state.wave>c.waves?'Endlos +'+(state.wave-c.waves):(raidBoss(state.wave,c)?'Boss':waveFor(state.wave)[4]?'Bonus':'Welle')+' '+state.wave+' / '+c.waves
 const label=seconds?(c.waves===lastFlag?'Letzte Fahne':c.waves===0?'Endlosrekord':'Restzeit der aktuellen Welle')+' · '+current.name+' · '+current.hint+(state.wave>=100?' · '+attackGroups(state.wave)+' Gruppen in 50 s':''):'Portale geschlossen · Verbliebene Gegner besiegen'
 return '<span class="waveClock" data-tip="'+label+'">'+count+' <b id="waveTimer" class="'+(seconds<=10?'urgent':'')+'" style="--left:'+(seconds*1000/waveTicks)+'%">'+(seconds?time:'Restkampf')+'</b></span>'
}
function skillsWithBonuses(){
 const tips=heroes[h.k][6].slice()
 for(const [stage,i] of pathSkill.entries())if(h.paths[stage]!=null){
  tips[i]+=' · '+heroChoices(h)[stage][h.paths[stage]].join(' · ')
  if(h.level>=masteryLevel[stage])tips[i]+=' · Verstärkt'
 }
 return tips
}
function experienceBar(h,tick){
 if(h.level===maxLevel)return bar(1,1,'#87571b','Meister')
 const cost=nextXP(h),active=!h.dead&&h.combatTicks>0
 const earned=h.xp+(h.xpHalf ? .5 : 0)
 const progress=earned<cost?String(earned).replace('.',',')+' / '+cost+' EP':h.dead?'EP gespeichert':'Aufstieg in '+Math.max(0,Math.ceil((h.levelReady-tick)/10))+' s'
 const label=h.dead?'Gefallen · 0 % EP':active?'Im Kampf · 100 % EP':'Turmwache · 50 % EP'
 const tip=h.dead?'Bis zur Rückkehr erhältst du keine EP und kein Gold. Deine bisherigen EP bleiben erhalten.':
  'Eigene Treffer, wirksame Heilung, Kontrolle oder Treffer deiner Begleiter geben dir für '+combatXpTicks/10+' Sekunden volle EP. Jeder Beitrag erneuert die Zeit. Türme und Burgwachen allein bringen die Hälfte. Aus 12 EP werden 6. Das gilt nur für deinen Anteil. Gold bleibt gleich.'
 return '<div class="xpInfo" data-tip="'+tip+'">'+bar(Math.min(earned,cost),cost,'#87571b',progress)+
  '<div class="xpState '+(h.dead?'fallen':active?'fighting':'watching')+'">'+label+(active?'<span></span>':'')+'</div></div>'
}
function hud(){
 const c=room.config,skills=heroes[h.k][5],tips=skillsWithBonuses()
 const focus=resolve(selected,t,field.map)
 if(selected&&!focus){selected=null;close()}
 $('hud').dataset.selection=ownSelected()?'hero':selected?.kind??'none'
 const pending=h.dead?0:pathLevels.filter((l,i)=>h.level>=l&&h.paths[i]==null).length+(h.points||0)+(h.talents||0)
 const readyToExpand=t.hp&&!h.dead&&!t.expansionCD&&stagesFor(t)[t.castle]?.wave<=completedWaves(state)&&!t.expansion&&t.stone>=stagesFor(t)[t.castle].cost
 html('top','<div class="economy">'+button('open castle',clockFace(symbol(t.castle?resourceSymbols.castle:resourceSymbols.ruin,'resource'),'castle',t.expansionCD)+(t.hp?(t.castle||'Ruine')+' · '+t.hp+(readyToExpand?' ↑':t.expansion?' ⚒':''):'Burg gefallen'),'Schlossstufe und Burgleben · Ausbauplan öffnen',!t.hp,(readyToExpand?'primary':'')+(field.alerts.has(null)?' alarm':''))+ '<span data-tip="Persönliches Gold für Türme, Forschung, Ausrüstung und Gegenstände">'+symbol(resourceSymbols.gold,'resource')+'Gold <b>'+h.gold+'</b></span><span class="stone" data-tip="'+stoneTip()+'">'+symbol(resourceSymbols.stone,'resource')+'Stein <b>'+t.stone+'</b></span><span data-tip="Lebenskristalle im Team">'+symbol(resourceSymbols.crystal,'resource')+'<span class="crystalLabel">Kristalle </span><b>'+t.crystals+'</b></span></div><div class="waveGroup">'+waveClock(c)+'<span>'+symbol(resourceSymbols.horde,'resource')+'Horde <b>'+t.horde+'</b></span></div><nav>'+
 button('open curse','Spellbringer'+(spellSource(t)?' · '+spellSource(t).mana:''),'Verbündete Bosse rufen, auch bei gefallenem Helden')+button('open score','Tab · Bilanz')+button('open help','?','Steuerung & Hilfe')+button('sound',muted?'Ton aus':'Ton an')+
 (!room.watch&&!state.winners?button('pause','Pause','Für alle pausieren · Jeder Mitspieler kann fortsetzen'):'')+(room.host?button('tempo',(state.tempo||1)+'×','Spieltempo für alle ändern')+button('open reset','Ende'):'')+'</nav>')
 if(!ownSelected())inspect(c,focus)
 else{
  html('status','<div class="row">'+heroPortrait(h)+'<div>'+
  '<h3 style="color:'+heroColor(h)+'">'+passiveAuras(h)+heroes[h.k][0]+' · '+h.level+'</h3>'+bar(h.hp,h.max,healthColor(h.hp,h.max),h.hp+' / '+h.max)+bar(h.mp,h.cap,'#225cb2',h.mp+' / '+h.cap)+experienceBar(h,state.tick)+'</div></div>')
  const meter=$('status').querySelector('.xpState.fighting')
  if(meter){
   meter.style.setProperty('--remaining',h.combatTicks/combatXpTicks)
   meter.firstElementChild.textContent=Math.ceil(h.combatTicks/10)+' s'
  }
  const spells='<div class="row casts">'+activeSkills.map(i=>{
   const s=skills[i],locked=!h.skills[i],info=locked?'Stufe '+skillLevels[i]:mana[i]+' MP'
   return button('cast '+i,actionLabel(h.k,'<em>'+hotkeys[i]+'</em> '+info,i,true),s+' · '+tips[i]+' · '+mana[i]+' Mana · '+recovery(h,i).toLocaleString('de-DE')+' s · '+(locked?info:'Rang '+h.skills[i]),locked||!!h.dead||!!h.cd[i]||h.mp<mana[i],(locked?'locked ':'')+(i===2?'ultimate':''))
  }).join('')+'</div>'
  const build=button('open build',actionLabel('build','B · Bauen'),!t.castle?'Zuerst die Ruine zum Vorposten ausbauen':'Dein Held läuft die Bauplätze der Reihe nach an.',!!h.dead)
  const level=button('open hero',actionLabel('level','E · Aufstieg')+(pending?'<b class="levelBadge">'+pending+'</b>':''),'Fähigkeiten und Entwicklung · '+pending+' offene Entscheidungen')
  const move=button('move',actionLabel('move','M · Bewegen'),'Zum Ziel laufen, ohne unterwegs anzugreifen',!!h.dead,mode?.type==='move'?'on':'')
  const stop=button('stop',actionLabel('stop','S · Stopp'),'Aufträge abbrechen und wieder selbstständig kämpfen',!!h.dead)
  const attack=button('attack',actionLabel('attack','A · Angriff'),'Einen Gegner angreifen oder kämpfend vorrücken',!!h.dead,mode?.type==='attack'?'on':'')
  const hold=button('hold',actionLabel('hold','H · Halten'),'Position halten und Gegner in Reichweite angreifen',!!h.dead,h.hold?'on':'')
  html('actions','<div class="row">'+move+stop+attack+'</div><div class="row">'+build+hold+level+'</div>'+spells)
  html('bag','<div class="spread">'+patrolButton()+button('open gear','Inventar · '+h.bag.filter(i=>i!==null).length+'/'+capacity(h),'Waffen, Rüstungen und Artefakte')+'</div><div class="items">'+h.bag.map((k,i)=>i>=capacity(h)?button('item '+i,'<em>'+(i+1)+'</em> St. '+slotLevels[i],'Ab Stufe '+slotLevels[i],true,'bagLock'):button('item '+i,'<em>'+(i+1)+'</em> '+(k===null?'':itemIcon(k)+'<span class="srOnly">'+inventoryItem(k)[0]+'</span>'),k===null?'Über das Inventar ein Geschäft wählen':inventoryItem(k)[0]+' · '+inventoryItem(k)[2],k===null)).join('')+'</div>')
 }
 if(mode?.type==='build'&&serviceStatus(t,mode.i,h)){
  toast(buildings[mode.i][0]+' · '+serviceStatus(t,mode.i,h))
  close()
 }
 if(mode&&(!['champion','raid'].includes(mode.type)&&h.dead||!t.hp||mode.type==='build'&&buildingFunds(t,h,mode.i)<buildingCost(t,mode.i)))close()
 const stopKey=pad.inUse?pad.label('stop'):keyName('KeyS')
 const introHint=pad.inUse?pad.label('hero')+' Held · '+pad.label('build')+' Bauen · '+pad.label('fine')+' Präzision · '+pad.label('help')+' Hilfe':'Klick, Auswahlrechteck oder '+keyName('F1')+' · ? für Hilfe'
 if(mode?.type==='build'){
  buildHint(field.pointer&&blocked(field.map,t,field.pointer,mode.i,h))
 }else{
  $('hint').textContent=h.constructing&&!mode&&t.hp?'Bau läuft · '+Math.ceil(t.buildings.find(b=>b.id===h.constructing).time)+' s · '+h.orders.length+' weitere Aufträge':h.site&&!mode&&t.hp?'Unterwegs · '+buildings[h.site.k][0]+' · '+(h.orders.length+1)+' geplant · '+stopKey+' bricht ab':mode?(mode.type==='champion'?champions[mode.i].name+' · Rufort':mode.type==='cast'?skills[mode.i]+' · Ziel':mode.type==='move'?'Laufziel':mode.type==='patrol'?'Patrouillenziel':'Angriffsziel')+' mit '+(pad.active?pad.label('select'):'Linksklick')+' wählen · '+(pad.active?pad.label('cancel'):'Esc')+' bricht ab':h.channel?h.channel.approach?'Unterwegs zur Wiederbelebung':'Wiederbelebung · '+Math.ceil(h.channel.time)+' s':h.dead?'Gefallen · Rückkehr in '+Math.ceil(h.dead)+' s · kein Gold und keine EP':!t.hp?'Burg gefallen · Tab für die Bilanz':h.orders.length?h.orders.length+' weitere Aufträge · '+stopKey+' bricht ab':state.tick<95?introHint:''
 }
 if(!mode&&ownSelected()&&!h.dead&&t.hp){
  const leader=h.follow!=null&&t.heroes.find(a=>a.id===h.follow)
  const order=h.patrol?'Patrouille':leader?'Begleitschutz für '+leader.name:h.castOrder!=null?'Unterwegs · '+skills[h.castOrder]:h.hold?'Position halten':''
  if(order)$('hint').textContent=order+' · '+stopKey+' beendet den Befehl'
 }
 teamUI.coach(state,h,room.watch,mode||panel||h.channel||h.castOrder!=null||h.orders.length)
 if(t.hp&&!t.castle&&!mode&&!panel&&!h.channel&&h.castOrder==null&&!h.orders.length){
  if(t.expansion){
   const payer=t.heroes.find(a=>a.slot===t.outpostBy)
   $('hint').textContent=(payer?heroName(payer)+' · ':'')+'Vorposten im Bau · '+Math.ceil(t.expansion)+' s'
  }else if(!$('outpost').hidden&&state.tick<95)$('hint').textContent=''
 }
 const rescueNow=rescueProgress(t,h)
 if(rescueNow&&!mode&&!state.winners){
  const action=rescueNow.receiving?'Du wirst wiederbelebt':'Wiederbelebung'
  $('hint').textContent=rescueNow.approach?(rescueNow.receiving?'Hilfe unterwegs':'Unterwegs zur Wiederbelebung'):action+' · '+Math.ceil(rescueNow.time)+' s'
 }
 if(!t.hp&&!state.winners)$('hint').textContent='Burg gefallen · Über die Rangliste oder „Weiter“ zuschauen'
 if(state.view!=null||room.watch)$('hint').textContent='Zuschauen · '+h.name+' · '+(pad.inUse?pad.label('hero')+(room.watch?' zentrieren':' eigene Ansicht'):keyName('Space')+' zentrieren'+(room.watch?'':' · '+keyName('F1')+' eigene Ansicht'))
 if(raid)$('hint').textContent=invaders[raid.i].name+' · Landekachel außerhalb der 8 Felder wählen · '+(pad.inUse?pad.label('cancel'):'Esc oder Rechtsklick')+' bricht ab'
 const w=state.wave+(state.pause?1:0),[name,tip,,,hunt]=state.finalBoss?finalWave:waveFor(w)
 const lane=bossPath(w,c,field.map.paths.length)
 const direction=field.map.directions[lane]
 const intro=state.finalBoss?name:(hunt?'Bonusjagd':'Welle')+' '+w+' · '+name+(raidBoss(w,c)?' · '+waveLeader(w,c)+' aus '+direction:hunt?' · '+tip:'')
 const effects=curses.filter(a=>t[a[3]]).map(a=>a[0]+' '+Math.ceil(t[a[3]])+' s')
 if(t.protection)effects.push('Fluchschutz '+Math.ceil(t.protection)+' s')
 for(const [key,name] of [['shield',t.divine?'Göttliche Intervention':'Letztes Bollwerk'],['warcry','Kriegsruf'],['eclipse','Sonnenfinsternis'],['goldRush','Goldrausch'],['freeze','Zeitstillstand']]){
  if(t[key]&&!(key==='shield'&&t.ward))effects.push(name+' '+Math.ceil(t[key])+' s')
 }
 if(t.ward)effects.push('Runenzauber '+Math.ceil(t.ward)+' s')
 if(h.beat)effects.push('Kriegstrommel '+Math.ceil(h.beat)+' s')
 html('forecast',previewStrip(state,c))
 if(!state.finalBoss&&w&&state.fastWave===w)effects.unshift('Schnell · 150 % Tempo')
 if(!state.finalBoss&&invisibleWave(w))effects.unshift('Unsichtbar · Wachauge nötig')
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
 const active=t.bosses??[]
 html('titanBar',active.filter(a=>a.titan!=null).map(a=>{
  const phase=a.titan===3?' · Phase '+a.phase:a.meals?' · '+a.meals+' verschlungen':''
  return '<article style="--shine:'+titans[a.titan][3]+'"><strong>'+titans[a.titan][0]+phase+'</strong>'+
   bar(a.hp,a.max,'#a52226',Math.ceil(a.hp).toLocaleString('de-DE')+' / '+a.max.toLocaleString('de-DE'))+
   '<small>'+titanHint(a)+'</small></article>'
 }).join(''))
 const cards=active.filter(a=>a.titan==null).map(a=>{
  const leader=bossName(a)
  const face=a.role==='air'?picture('ability airBoss',position(spriteRow(a,1),8,4)):libraryIcon([114,9,11,15,1041,1043][a.crown]??1,'ability')
   const raider=invaders[a.raid]
   const [name,skill,tip]=raider?[raider.name,raider.tip,a.raid===1?'Komet in '+Math.ceil(a.call/10)+' s':a.raid===2?'Greifenruf in '+Math.ceil(a.call/10)+' s':'Aura durchbrechen!']:bosses[a.crown]||[leader||'Boss',...traits[a.trait]]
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
 if(raid){
  buttons='<small>'+invaders[raid.i].name+' · Landekachel außerhalb des Sperrkreises wählen</small>'+button('close','Abbrechen')
 }else if(watch){
  const next=players[(players.indexOf(h.slot)+1)%players.length]
  buttons='<small>Beobachter · '+playerText(heroName(h))+' · '+t.horde+' Gegner</small>'+
   button('look hero','Held')+button('look castle','Burg')+button('look battle','Gefecht')+
   (next!=null&&next!==h.slot?button('view '+next,'Weiter ›'):'')
 }else{
  if(t.hp>0&&t.hp<=t.maxHp*rescueThreshold&&t.rescue==null)buttons+=button('open rescue','Letzte Verteidigung','Einmal pro Burg',false,'critical')
  if(h.chests.length)buttons+=button('open prize','Bossbeute · '+h.chests.length,'Persönliche Belohnung auswählen',!!h.dead)
  if(available(h)>=0)buttons+=button('open path','Fähigkeitsvariante · Stufe '+pathLevels[available(h)],'Eine von zwei Varianten wählen',!!h.dead)
   if(h.points||h.talents)buttons+=button('train','Aufstieg · '+h.points+' Attribute · '+h.talents+' Fähigkeiten','Punkte vergeben',!!h.dead)
 }
 html('decisions',state.winners?'':buttons)
}
function choicePanel(){
 const stage=available(h),chest=h.chests[0]
 if(panel==='prize'&&chest==null||panel==='path'&&stage<0||panel==='rescue'&&(t.rescue!=null||t.hp>t.maxHp*rescueThreshold))return close()
 const [title,tip,options,icons,token]=panel==='rescue'?
  ['Letzte Verteidigung','Ab 30 % Restleben. Einmal pro Burg. Die erste Wahl im Team zählt.',rescue,[mercenarySymbol,155,108,110],0]:
  panel==='prize'?['Bossbeute','Wähle eine persönliche Belohnung. Kein Inventarplatz nötig.',prizes,[equipmentSymbols[0],equipmentSymbols[6],resourceSymbols.gold],chest]:
  [keyName('Key'+hotkeys[pathSkill[stage]])+' · '+heroes[h.k][5][pathSkill[stage]],'Wähle eine Variante. Du kannst sie einmal an der Burg wechseln.',heroChoices(h)[stage],[skillSymbol(h.k,pathSkill[stage]),skillSymbol(h.k,stage?4:3)],stage]
 const optionsHtml=options.map(([name,detail],i)=>button(panel+' '+i+' '+token,symbol(icons[i])+'<strong>'+name+'</strong><small>'+detail+'</small>',detail,panel!=='rescue'&&!!h.dead)).join('')
 html('panel','<div class="spread"><h2>'+title+'</h2>'+button('close',panel==='path'?'Später':'×')+'</div><p>'+tip+'</p><div class="rewardChoices '+panel+'">'+optionsHtml+'</div>')
}
function nextUnlock(hero,skills){
 const unlocks=[
  ...skillOrder.map(i=>[skillLevels[i],skills[i]]),
  ...slotLevels.map((level,i)=>[level,'Inventarplatz '+(i+1)]),
  ...milestones.filter(([level])=>level!==skillLevels[2]).map(([level,title])=>[level,title])
 ].filter(([level])=>level>hero.level)
 if(!unlocks.length)return
 const level=Math.min(...unlocks.map(([l])=>l))
 return {level,names:unlocks.filter(([l])=>l===level).map(([,name])=>name)}
}
function progressPath(){
 const list=milestones.map(([level,title,tip])=>{
  const stage=pathLevels.indexOf(level),pick=h.paths[stage]
  if(level===10)title=heroes[h.k][5][2]
  if(pick!=null)[title,tip]=heroChoices(h)[stage][pick]
  return '<li class="'+(level<=h.level?'learned':'')+'"><b>'+level+'</b> '+title+' · '+tip+'</li>'
 }).join('')
 return (available(h)>=0?button('open path','Fähigkeitsvariante wählen · Stufe '+pathLevels[available(h)],'',!!h.dead,'primary'):'')+
  '<details class="milestones"><summary>Meilensteine · '+heroes[h.k][0]+'</summary><ul>'+list+'</ul><small>Bossbeute · '+h.prizes.map((n,i)=>prizes[i][0]+' × '+n).join(' · ')+'</small></details>'
}
function showRank(){
 bossHud()
 const scores=liveStandings(state.scores),coop=!room.config.mode
 const mine=room.seats.find(s=>s.id===room.id)?.slot
 const eye=(name,slot)=>`<button class="viewPlayer" data-cmd="view ${slot}" aria-label="Ansicht von ${playerText(name)}" title="Ansicht von ${playerText(name)}" aria-pressed="${slot===h.slot}"><svg aria-hidden="true" viewBox="0 0 16 12"><path fill="currentColor" fill-rule="evenodd" d="M0 5h2V3h2V2h2V1h4v1h2v1h2v2h2v2h-2v2h-2v1h-2v1H6v-1H4V9H2V7H0zM5 4v4h1v1h4V8h1V4h-1V3H6v1zM7 5h2v2H7z"/></svg></button>`
 const rows=scores.flatMap(s=>s.players.map(([name,,,slot,kills,rank])=>({
  ...rankPlayer(slot,name),rank:coop?rank:s.rank,kills:coop?kills:s.kills,hp:s.hp,maxHp:s.maxHp,team:s.id
 })))
 const health=(hp,max)=>`<b style="--hp:${100*hp/max}%;--bar:${healthColor(hp,max)}">${hp.toLocaleString('de-DE')}</b>`
 const castle=coop?`<div><i></i><span>Burg ${t.id}</span>${health(t.hp,t.maxHp)}<strong>${t.kills}</strong></div>`:''
 const detail=rows.map(p=>`<div class="${p.mine?'mine':''}">${eye(p.name,p.slot)}<span style="color:${p.color}">${p.rank}. ${room.config.mode===2?'B'+p.team+' · ':''}${playerText(p.name)}</span>${coop?'':health(p.hp,p.maxHp)}<strong>${p.kills}</strong></div>`).join('')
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
  const hp=Math.max(0,Math.min(100,s.hp/s.maxHp*100))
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
 if(h.dead)return '<p>Einkauf erst nach der Wiederbelebung möglich.</p>'
 if(!canShop(h,shop))return '<p>Dein Held ist zu weit entfernt. '+button('visit','Zum Gebäude laufen')+'</p>'
 if(freeSlot(h)<0)return '<p>Inventar voll · Ein Gegenstand kann im Inventar verkauft werden.</p>'
 return ''
}
function storeLinks(){
 return '<div class="storeLinks">'+stores.map(k=>{
  const site=t.buildings.find(o=>o.k===k),pending=serviceStatus(t,k)
  const lock=buildingLock(t,k),price=buildingCost(t,k)
  const caption=site?site.time?'Im Bau · '+Math.ceil(site.time)+' s':'Öffnen':pending||(lock?'Ab Burg':'Bauen · '+price+' Stein')
  return button((site?'store ':'build ')+k,portrait(k,'tower',site?t.heroes.find(a=>a.id===site.owner):h)+buildings[k][0]+'<small>'+caption+'</small>',buildings[k][2],!site&&(!!pending||!!lock||!!h.dead||t.stone<price),canShop(h,site)?'on':'')
 }).join('')+'</div>'
}
function storePanel(shop){
 const ready=canShop(h,shop)&&freeSlot(h)>=0
 const section=(catalog,type,label)=>{
  const items=catalog.map(([name,price,tip],i)=>{
   if(vendorFor(type,i)!==shop.k)return ''
   const gear=type==='equip',worn=gear&&equipped(h,i)
   const status=worn?'Angelegt':price+' Gold'
   return button(type+' '+i,itemIcon(gear?goods.length+i:i)+name+' · <em>'+status+'</em><small>'+tip+'</small>',tip,!ready||worn||h.gold<price,worn?'on':'')
  }).join('')
  return items?'<p>'+label+'</p><div class="grid">'+items+'</div>':''
 }
 return '<div class="spread"><b>'+h.gold+' Gold</b>'+button('open gear','Inventar & Verkauf')+'</div>'+shopHint(shop)+
  section(equipment,'equip',shop.k===armory?'Waffen & Rüstung':'Magische Ausrüstung')+
  section(goods,'buy',shop.k===armory?'Anwerbung':shop.k===apothecary?'Tränke, Heilmittel & Schriftrollen':'Magische Gegenstände')
}
const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2})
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
  body=expandButton()+repairButton()+(t.expansion?progress(t.expansion,stagesFor(t)[t.castle].seconds):'')+'<p>'+(t.castle?'Jede Stufe erhöht die Burg-LP um 5 % des Grundwerts. Bei 30 % Restleben steht einmal die letzte Verteidigung bereit. Ausbau von überall möglich.':'Ruine · Der Vorposten schaltet die ersten Türme frei.')+' 1 Stein je '+stoneQuota(t)+' reguläre Abschüsse, 10 je Boss. Nach den ersten vier Steinen steigt der Ertrag, später sinkt er. Alle Helden teilen den Vorrat. '+paceFor(t).breakTime+' s Pause nach jedem Ausbau. Ab Festung ist die Reparatur für 20 Stein möglich.</p>'+stagesFor(t).map(({name,wave,seconds,cost,plans},i)=>{
   const stage=i+1
   const info=stage<t.castle?'Fertig':stage===t.castle?'Aktuell':stage===t.castle+1&&t.expansion?'Bezahlt · im Ausbau':(wave?'Nach Welle '+wave+' · ':'')+cost+' Stein · '+Math.ceil(seconds*100/room.config.speed)+' s'
   return '<div class="stage'+(stage===t.castle?' current':'')+'">'+keep(i)+'<div class="spread"><h3>'+stage+' · '+name+'</h3><em>'+info+'</em></div><div class="row">'+plans.map(k=>portrait(k,'tower')).join('')+'</div><small>'+plans.map(k=>buildings[k][0]).join(' · ')+'</small></div>'
  }).join('')+'<p>Gift und Blitz benötigen zusätzlich Mechanik, der Magierturm benötigt Runenkunde.</p>'
 }else if(panel==='build'){
  title='Schloss '+t.castle+' · '+h.gold+' Gold · '+t.stone+' Stein'
  body='<div class="catalog">'+buildings.map(([name,,tip],i)=>{
   const price=buildingCost(t,i)
   const lock=serviceStatus(t,i,h)||buildingLock(t,i)
   const rule=i<6?' · Schaden gegen Flieger '+airDamage(i)*100+' %':i>=13?' · Einmal pro Team im Burghof · maximal 5 Felder vom Schloss':i===7?' · Eine Mine pro Held im Burghof':[9,12].includes(i)?' · Einmal pro Team, Heil- und Manaradien dürfen sich nicht berühren':i>7?' · Abstand 170':''
   return button('build '+i,portrait(i,'tower')+name+'<em>'+(lock||price+' '+buildingCurrency(i))+'</em>',tip+rule+' · '+price+' '+buildingCurrency(i),buildingFunds(t,h,i)<price||!!lock)
  }).join('')+'</div><small><em>'+(pad.inUse?pad.label('queue')+' beim Platzieren halten':'Shift + Klick')+'</em> für mehrere Türme. Gold gehört deinem Helden. Stein teilt ihr für Schloss und gemeinsame Gebäude im Burghof.</small>'
 }else if(panel==='hero'){
  title=heroes[h.k][0]+' · '+(h.level===maxLevel?'Meister · ':'Stufe ')+h.level+' / '+maxLevel
  const upcoming=nextUnlock(h,skills)
  body='<div class="training"><p><b>'+attacks[h.k][0]+'</b> · '+attacks[h.k][1]+'</p>'
  body+=progressPath()
   body+='<p><em>Attributpunkte · '+(h.points||0)+'</em></p><div class="attributes">'+['Angriff','Leben','Mana'].map((name,i)=>{
    const value=[h.k===3?16:h.k===0?10:8,60,24][i]
    return button('attr '+i,name+' +'+value+'<small>'+h.attr[i]+' vergeben</small>',name+' erhöhen',!h.points||!!h.dead)
   }).join('')+'</div><p><em>Fähigkeitspunkte · '+(h.talents||0)+'</em> · ab Stufe 3</p>'
  body+='<div class="heroKit">'+[0,1,2,3,4].map(i=>{
   const rank=h.skills[i],kind=i===2?keyName('KeyR')+' · Ultimativ':hotkeys[i]?'Aktiv · '+keyName('Key'+hotkeys[i]):'Passiv'
   const cost=i<3?' · '+mana[i]+' MP · '+fmt(recovery(h,i))+' s':''
   const cap=rankCap(h,i),ready=rank>0&&rank<cap
   const label=rank>=rankLimit[i]?'Max.':ready?'Rang '+rank+' → '+(rank+1):rank?'Ab Stufe '+(skillLevels[i]+(rank-1)*(i===2?4:3)):'Gesperrt'
   return '<div class="'+(rank?'learned':'locked')+'">'+icon(h.k,i,rank)+'<span><b>'+skills[i]+'</b><small>'+kind+' · '+(rank?'Rang '+rank:'ab Stufe '+skillLevels[i])+cost+'</small>'+tips[i]+'</span>'+button('talent '+i,label,tips[i],!ready||!h.talents||!!h.dead)+'</div>'
  }).join('')+'</div>'
  for(const [stage,pick] of h.paths.entries())if(pick!=null&&!h.changed[stage]){
   const [name,tip]=heroChoices(h)[stage][1-pick]
   const ok=canChange(h,field.map.end,stage)
   body+=button('change '+stage+' '+pick,(ok?'Einmal wechseln zu ':'An der Burg wechseln zu ')+name+'<small>'+tip+'</small>',tip,!ok,'swapPath')
  }
  body+='<small class="upcoming">'+(upcoming?'Ab Stufe '+upcoming.level+' · '+upcoming.names.join(' und '):'Maximalstufe erreicht')+'</small>'
  body+='<details class="milestones statsPanel"><summary>Kampfwerte</summary>'+heroStats()
  body+='<small>Mit Forschung · '+attributes.map((a,i)=>a+' '+(h.attr[i]+(t.tech[i+6]?4:0))).join(' · ')+'</small>'
  if(field.map.relief)body+='<small class="heightInfo">Höhenstufe '+groundHeight(field.map,h)+'</small>'
  body+='</details></div>'
 }else if(panel==='gear'){
  const shop=t.buildings.find(o=>canShop(h,o))
  title='Inventar · '+h.gold+' Gold'
  body=storeLinks()+'<small>Plätze ab Stufe '+slotLevels.join(', ')+'. Ausrüstung wirkt automatisch. Verkauf zum halben Preis bei allen drei Geschäften.</small>'
  const worn=h.artifact
  const exchanges=(t.drops??[]).filter(d=>d.artifact!=null&&distance(h,d)<=pickupRadius&&state.tick>=d.ready)
  body='<section class="artifactSlot"><strong>Legendäres Artefakt</strong>'+
   (worn==null?'<small>Freier Platz · Bossbeute ab Welle 50</small>':structureIcon(artifactTile(worn))+'<b>'+artifacts[worn][0]+'</b><small>'+artifacts[worn][1]+(worn===6&&h.phoenix?' · noch '+Math.ceil(h.phoenix)+' s':'')+'</small>')+
   exchanges.map(d=>button('artifact '+d.id,structureIcon(artifactTile(d.artifact))+(worn==null?'Anlegen':'Tauschen')+' · '+artifacts[d.artifact][0]+'<small>'+artifacts[d.artifact][1]+'</small>','Das bisherige Artefakt bleibt am Boden',!!h.dead)).join('')+'</section>'+body
  const ready=canShop(h,shop)
  body+='<p>'+(swapFrom==null?'Zum Verschieben einen Gegenstand wählen':'Neuen Platz für Position '+(swapFrom+1)+' wählen')+'</p><div class="choices">'+h.bag.map((k,i)=>{
   if(i>=capacity(h))return button('swap '+i,'Platz '+(i+1)+' · Ab Stufe '+slotLevels[i],'',true)
   const item=k===null?null:inventoryItem(k)
   const select=button('swap '+i,(item?itemIcon(k):'')+'<span>'+(i+1)+' · '+(item?.[0]??'Leer')+'</span>',item?.[2]??'',!item&&swapFrom==null,swapFrom===i?'on':'')
   return '<div class="slotItem">'+select+(item&&ready?button('trade '+i,'Verkauf · '+Math.floor(item[1]/2),'Gegenstand zum halben Preis verkaufen'):'')+'</div>'
  }).join('')+'</div>'
 }else if(panel==='service'&&b?.k===hall){
  title=buildings[hall][0]
  const job=b.project,missing=t.tech.flatMap((done,i)=>done?[]:[tech[i][0]])
  body='<div class="studyStatus"><p>'+h.gold+' Gold · '+t.stone+' Stein</p><small>'+
   (missing.length?'Noch erforderlich · '+missing.join(', '):'Dauerhaft für alle im Team. Jede Reihe lässt sich beliebig oft verbessern.')+'</small>'+
   (job?bar(job.total-job.time,job.total,'#a17021',masteries[job.i][0]+' · '+Math.ceil(job.time)+' s'+(t.delay?' · Pause':'')):'')+'</div>'+
   '<div class="grid research">'+masteries.map(([name,percent,stat],i)=>{
    const {lock,gold,stone,total,rank}=project(t,h,b,i,room.config.speed)
    const effect=stat+' +'+rank*percent+' → +'+(rank+1)*percent+' %'
    return button('mastery '+i,symbol(researchSymbols[[3,1,6,8,7,5][i]])+name+' · '+rank+'<small>'+effect+'</small><small>'+gold+' Gold · '+stone+' Stein · '+Math.ceil(total)+' s</small>'+(lock?'<small class="condition">'+lock+'</small>':''),lock||effect,!!lock||!!b.time)
   }).join('')+'</div>'
 }else if(panel==='service'&&b&&(b.k===13||b.k===14||isStore(b.k))){
  title=buildings[b.k][0]
  if(b.time)body='<p>Im Bau · noch '+Math.ceil(b.time)+' s</p>'
  else if(isStore(b.k))body=storePanel(b)
  else{
   const study=b.study,queue=b.queue??[],speed=room.config.speed
   body='<div class="studyStatus"><p>Forschung für das gesamte Team · '+h.gold+' Gold</p>'
   if(b.k===13)body+='<small>Aufträge werden beim Einreihen bezahlt und nacheinander erforscht.</small>'
   if(study){
    const duration=researchSeconds(study.i,t)*100/speed
    body+=bar(duration-study.time,duration,'#a17021',tech[study.i][0]+' · noch '+Math.ceil(study.time)+' s')
    if(queue.length)body+='<div class="studyQueue">'+queue.map(({i,time},n)=>'<span>'+symbol(researchSymbols[i])+(n+1)+'. '+tech[i][0]+' · '+Math.ceil(time)+' s</span>').join('')+'</div>'
   }
   body+='</div><div class="grid research">'+tech.map(([name,,tip],i)=>{
    const price=researchCost(t,i)
    if(b.k!==(i<6?13:14))return ''
    const lock=researchLock(t,h,i,b)
    const status=lock||(study?'Einreihen':'Erforschen')+' · '+Math.ceil(researchSeconds(i,t)*100/speed)+' s'
    return button('research '+i,symbol(researchSymbols[i])+name+' · '+price+' Gold<small>'+tip+'</small><small class="condition">'+status+'</small>',tip+' · '+status,!!lock)
   }).join('')+'</div>'
  }
 }else if(panel==='curse'){
  const source=spellSource(t),mp=source?.mana??0,lock=serviceStatus(t,16)||buildingLock(t,16)
  title='Spellbringer'+(source?' · '+mp+' / '+spellCapacity+' Mana':'')
  const locked=!source||!!state.pause||!!t.spellCD
  const magicIcon=(id,key,seconds)=>clockFace(symbol(id),seconds>=t.spellCD?key:'spell',Math.max(seconds,t.spellCD||0))
  body=source?'<p>Teammana · +2 pro Sekunde · Auch im Tod nutzbar</p>':'<p>Errichtet den Spellbringer im Burghof. Er ruft verbündete Bosse, auch wenn euer Held gefallen ist.</p>'+button('build 16',lock||'Spellbringer bauen · '+buildingCost(t,16)+' Stein','',!!lock||!!h.dead||t.stone<buildingCost(t,16))
  if(t.spellCD)body+='<p class="spellWait">Spellbringer · Noch '+Math.ceil(t.spellCD)+' s für das ganze Team</p>'
  const greatSpells=target=>'<div class="grid">'+highMagic.map(([name,price,tip,id],i)=>{
   if((i<3)!==!!target)return ''
   const reason=magicLock(state.wave,t,h,target,i)
   return button('great '+i+(target?' '+target.id:''),symbol(id)+'<span>'+name+' · '+price+' Mana<small>'+tip+'</small>'+(reason?'<small>'+reason+'</small>':'')+'</span>',reason||tip,!!reason||locked||mp<price)
  }).join('')+'</div>'
  if(source)body+=state.wave<highMagicWave?'<p>Großzauber ab Welle '+highMagicWave+'</p>':'<p><em>Großzauber</em> · '+(t.highCD?'Noch '+Math.ceil(t.highCD)+' s':'Einmal alle 90 s pro Team')+'</p>'+greatSpells()
   const wait=Math.ceil(Math.max(t.championCD||0,t.spellCD))
   body+='<p><em>Verteidigung</em> · '+championCost+' Mana · bis zum Tod</p>'+
   '<small>Wähle einen Boss und klicke auf sichtbaren, freien Boden. '+(wait?'Nächster Ruf in '+wait+' s.':'Ein Ruf pro Burg alle '+championCooldown+' s.')+'</small>'+
   '<div class="choices summons">'+champions.map(({name,k,tip,radius},i)=>button('champion '+i,symbol(heroFaces[k])+'<span>'+name+'<small>'+tip+'</small></span>',name+' · Radius '+radius,!source||!!state.pause||!!wait||mp<championCost)).join('')+'</div>'
   body+='<p>Eigene Burg · Gegenzauber '+(h.counter||t.spellCD?Math.ceil(Math.max(h.counter,t.spellCD))+' s':'bereit')+'</p><div class="grid">'+counters.map(([s,c,tip],i)=>button('counter '+i,magicIcon(counterSymbols[i],'counter',h.counter)+'<span>'+s+' · '+c+' Mana<small>'+tip+'</small></span>',tip,locked||!!h.counter||mp<c||(i?!!(t.shield||t.ward):!t.hasWaveTargets))).join('')+'</div>'
   if(t.competitive){
    body+='<p><em>Angriff</em> · '+championCost+' Mana · bis zum Tod</p><small>Gegner und Boss wählen, dann außerhalb des Sperrkreises landen.</small>'
    body+=state.scores.filter(a=>a.id!==t.id&&a.hp).flatMap(a=>a.players).map(([name,,,slot])=>
     '<details class="raidChoice"><summary>'+playerText(name)+'</summary><div class="choices summons">'+invaders.map(({name,tip},i)=>button('raid '+i+' '+slot,symbol(heroFaces[champions[i].k])+'<span>'+name+'<small>'+tip+'</small></span>',tip,locked||!!wait||mp<championCost)).join('')+'</div></details>').join('')
   body+='<p>Langflüche wirken 30 s und schützen das Ziel ab Beginn 90 s vor weiteren Flüchen. Sonst 12 s, Portal nach 4 s. Gebäude 8 s · Flüche 30 s · Gegenzauber 25 s.</p>'
   body+=state.scores.filter(a=>a.id!==t.id&&a.hp).map(a=>'<p><em>Burg '+a.id+'</em> · '+a.players.map(p=>playerText(p[0])).join(', ')+(a.ward||a.protection?' · Geschützt '+Math.ceil(Math.max(a.ward,a.protection))+' s':'')+'</p><div class="grid">'+curses.map(([s,c,tip,key],i)=>button('curse '+i+' '+a.id,magicIcon(curseSymbols[i],'curse',h.sabotage)+'<span>'+s+' · '+(a[key]?Math.ceil(a[key])+' s':c+' Mana')+'<small>'+tip+'</small></span>',tip,locked||!!a.ward||!!a.protection||!!a[key]||!!h.sabotage||mp<c)).join('')+'</div>'+(source&&state.wave>=highMagicWave?'<p>Großzauber · 90 s Zielschutz</p>'+greatSpells(a):'')).join('')
  }
 }else if(panel==='reset'){title='Schlacht beenden?';body='<p>Den bisherigen Stand mit Auszeichnungen auswerten oder ohne Wertung zur Heldenwahl zurückkehren?</p><div class="row">'+button('finish','Jetzt auswerten','',false,'primary')+button('reset','Partie verwerfen')+'</div>'}
 else if(panel==='help'){
  title='Verteidige die Burg'
  body='<p><em>Gold</em> gehört dir und bezahlt Türme, Minen, Forschung, Ausrüstung und Gegenstände. <em>Stein</em> gehört der Burg. Für die ersten vier Steine braucht ihr je drei reguläre Abschüsse, danach zwei, im späteren Spiel wieder mehr. Ein Boss bringt zehn Stein. Beschwörungen, Kopien und Bonusjagden zählen nicht. Mit vier Stein errichtet ihr den Vorposten. Ab Schloss 2 fördert ein Steinbruch im Burghof zusätzlich Stein. Stein bezahlt alle Schlossstufen, Reparaturen, Steinbruch, Schmiede, Akademie, Waffenkammer, Apotheke, Arkanladen, Spellbringer und Halle der Ahnen. Welle 17 und danach einzelne Gruppen laufen mit 150 % Tempo. Alle 25 Wellen kommt ein Titan hinzu. Ab Welle 50 können Bosse ein legendäres Artefakt hinterlassen. In der Nähe über das Inventar tauschen. Ab Welle 75 gibt es Großzauber. Ab Welle 100 erscheinen häufiger Gegnergruppen. Überlebe alle Wellen oder verteidige die letzte Burg. Bei mehreren stehenden Burgen entscheiden Burgleben plus Auszeichnungen. Im Koop erhält jeder Held eine eigene Platzierung. Bei Gleichstand teilen sich die Teams den Sieg.</p><p><em>Linksklick</em> wählt Helden, Gegner, Gebäude und Portale. Ziehe mit der linken Maustaste ein Rechteck um deinen Helden. F1 wählt ihn, erneut F1 zentriert ihn. Das Schloss oben öffnet den Ausbauplan. Die Fähigkeiten schalten sich von Heldenstufe 2 bis 10 frei. Rechtsklick mit ausgewähltem Helden bewegt, greift an und belebt am Leichnam in 10 s mit einem Bosskristall wieder. Helden greifen automatisch an.</p><p><em>M</em> bewegen · <em>P</em> patrouillieren. Rechtsklick auf einen lebenden Mitspieler gibt Begleitschutz. Ein Klick auf das Porträt zentriert die Auswahl. Alt + Linksklick markiert eine Stelle auf Karte oder Minikarte für fünf Sekunden. Halte die Maustaste für „Ich halte“, „Hilfe“ oder „Ich baue“. Ein Klick auf das Schild bestätigt einen Ruf oder zieht deinen eigenen zurück. Bis zu drei Rufe bleiben zwölf Spielsekunden sichtbar. Zwischen eigenen Rufen liegen drei Spielsekunden. <em>G</em> zeigt die letzte Angriffsmeldung oder Teammarkierung. Zauber mit Ziel lassen den Helden zuerst in Reichweite laufen.</p><p><em>B</em> bauen · <em>E</em> Heldenentwicklung · <em>Q W R</em> zaubern · <em>1–6</em> Gegenstand · <em>F1</em> Held wählen</p><p><em>A</em> vorrücken und angreifen · <em>S</em> stoppen · <em>H</em> halten · <em>Esc</em> abbrechen · <em>Tab</em> Bilanz</p><p>Leertaste zentriert den Helden. Pfeile, mittlere Maustaste oder Ziehen auf der Minikarte verschieben die Sicht. Rechtsklick auf die Minikarte schickt deinen Helden dorthin. Das Mausrad zoomt. Bewege die Maus an den Fensterrand, um zu scrollen. F2 → Maus ändert Tempo und Mausbindung.</p><p>Bei Neubauten bleibt dein Held bis zur Fertigstellung am Bauplatz. Ausbauen und Forschen geht von überall. Stopp oder ein neuer Lauf- oder Angriffsbefehl bricht den Bau ab und erstattet offene Aufträge. Halte Umschalt beim Bauen, Laufen oder Angreifen, um Aufträge in dieser Reihenfolge anzuhängen. Türme greifen automatisch das nächste sichtbare Ziel an, das sie treffen können. Schmiede, Akademie und Geschäfte dienen dem Team. Untote widerstehen Eis, Dämonen Feuer.</p>'
 }else return close()
 if(panel==='help'){
  body=pad.help()+qualityControl(field.graphics.mode)+(field.noDepth?'<p>Die 3D-Ansicht braucht WebGL 2. Die Kamera bleibt in der Draufsicht.</p>':
   '<label class="row"><strong>Kameraneigung</strong><input id="cameraPitch" type="range" min="0" max="'+maxPitch+'" step="1" style="flex:1;min-width:3em;accent-color:#e8bc66"><output id="tiltDegrees" for="cameraPitch"></output>'+button('flat','Draufsicht')+'</label><small>Umschalt + Mausrad kippt die Kamera. Mausrad allein zoomt.</small>')+body
  body='<p><em>Kriegsnebel · '+settings.fog[1][room.config.fog]+'</em> · '+(room.config.fog?'Nur die aktuelle Sicht eurer Einheiten und Gebäude zählt.':'Die ganze Karte ist sichtbar.')+' Die ersten unsichtbaren Geister kommen in Welle 23. Nur ein Wachauge deckt sie in seinem Radius auf. Es ist ab der Burg verfügbar.</p>'+body
  body+='<p><em>Spielphasen</em> · Der Ausbau folgt immer dem 100-Wellen-Plan. Ein Wellenlimit beschleunigt ihn nicht.</p>'+phases.filter(p=>room.config.waves<=0||room.config.finale===2||p.from<=room.config.waves).map(p=>'<p><em>Ab Welle '+p.from+' · '+p.name+'</em> · '+p.hint+'</p>').join('')
  body+=teamUI.settings(button)
  if(!room.watch)body='<div class="row">'+button('timing','Eingabezeit messen · '+(timing.enabled?'An':'Aus'))+'</div>'+
   (timing.enabled?'<div id="orderTiming">'+timing.summary()+'</div><small>Die letzten 100 Zielbefehle auf diesem Gerät. Der nächste Bildtakt schätzt die Anzeigezeit. Beim Ausschalten werden die Messwerte gelöscht.</small>':'')+body
  if(room.config.waves===lastFlag)body+='<p><em>Letzte Fahne</em> · '+flagGoal+'</p>'
  else if(room.config.waves===0)body+='<p><em>Endlosrekord</em> · Alle Burgen spielen bis zu ihrem Fall. Die letzte Burg spielt weiter. Es zählt die Überlebenszeit. Heldentode erlauben weiterhin einen Respawn.</p>'
  else body+='<p><em>Endphase · '+settings.finale[1][room.config.finale]+'</em> · '+['Verbliebene Gegner besiegen und die Burgen werten.','Nach der letzten Gruppe kommt ein Belagerungsfürst.','Nach der letzten Welle steigt der Gegnerdruck bis zum Fall der Burg oder dem Sieg über die anderen Teams.'][room.config.finale]+'</p>'
  body+='<p><em>'+mapTitle(room.config.layout)+' · '+settings.gate[1][room.config.gate]+'</em><br>'+settings.gate[3]+'</p>'
  if(field.map.guide)body+='<p>'+field.map.guide+' Klicke auf die Minikarte, um den Blick zu versetzen.</p>'
  body+='<p>Welle 4 bringt leichte Wyvern. Ab Welle 24 kommen alle zehn Wellen Flieger, ab Welle 44 alle 20 Wellen ein Luftboss. Flugabwehr gibt es ab der Burg. Sie verursacht 150 % Schaden gegen Flieger, Kanonen 0 %, andere Angriffstürme 50 %. Fernkampf und Magie der Helden behalten ihre Wirkung.</p><p>Verlasse rote Feuerkreise oder unterbrich den Magier. Besiege Heiler und Beschwörer zuerst. Ab Welle 38 holen Seelenrufer Gefallene mit 35 % Leben zurück. Unterbrich das violette Ritual binnen zwei Sekunden mit Donnerkeil oder Betäubung. Orange markierte Gegner schlagen unter einem Sturmgeneral stärker zu. Blau markierte Truppen schützt ein Schildgeneral. Schalte den General zuerst aus. Die Bossroute wechselt bei jedem Boss. Neben dem Lebenskristall kann Beute fallen. Laufe mit einem freien Inventarplatz innerhalb von 90 Sekunden darüber. Treffen mehrere Schadenszauber innerhalb von zwei Sekunden, erleidet der Boss ab dem zweiten Treffer nur 55 % Zauberschaden. Nahkampftreffer geben drei Mana zurück.</p><p>Bis Stufe '+maxLevel+' gibt jeder Aufstieg +20 LP, +4 Mana, +'+([0,3].includes(h.k)?7:3)+' Angriff, +'+Math.round(100*spellGrowth(h.k))+' % Zauberkraft, drei freie Attributpunkte und ab Stufe 3 einen Fähigkeitspunkt. Auf Stufe 4 und 16 wählst du je eine Variante, die du einmal nahe der Burg wechseln kannst. Überschüssige EP bleiben erhalten. Nur lebende Helden teilen Gold und EP. Unter dem EP-Balken siehst du deinen persönlichen Anteil. In der Turmwache erhältst du 50 % deiner EP. Treffer von dir oder deinen Begleitern, wirksame Heilung und Kontrolle wie Spott oder Wurzeln sichern dir für '+combatXpTicks/10+' Sekunden 100 %. Jeder Beitrag startet die Zeit neu. Gold und die Anteile deiner Mitspieler bleiben gleich. Hero Respawn nach 30 Sekunden plus Heldenstufe. Das Inventar führt zu allen drei Geschäften. Waffen, Rüstungen und Söldner gibt es in der Waffenkammer, Tränke und Schriftrollen in der Apotheke, magische Ausrüstung, Heimkehrbuch und Seelenstein im Arkanladen. Schmiede, Geschäfte und Akademie baut ihr je einmal im Burghof, bis zu fünf Felder vom Schloss. Dort ist auch Platz für eine Goldmine pro Held. Mit <em>U</em> baut ihr die Auswahl aus, mit <em>V</em> verkauft ihr das gewählte Gebäude. Aufgesammeltes Werkzeug repariert bis zu 10 % der Burg.</p>'
  body+='<p>Der Spellbringer ruft auch bei gefallenem Helden einen verbündeten Boss. Die Bastion stellt alle zwölf Sekunden einen Krieger auf, bis ihre Wache vollständig ist. Persönliche Begleiter sterben mit ihrem Helden.</p>'
  body+='<p>Der Runenzauber macht die eigene Burg 15 s immun gegen Schaden und blockiert neue Flüche. Zeitspalte hält vorhandene Welleneinheiten 15 s an.</p>'
 }
 html('panel','<div class="spread"><h2>'+title+'</h2>'+button('close','×')+'</div>'+body)
 if(panel==='help')syncPitch()
 syncClocks()
}
function close(){swapFrom=null;mode=null;panel='';$('panel').hidden=true;$('tool').hidden=true;if(field)field.tip=null}
function open(name){const was=panel;close();if(name!==was){panel=name;showPanel()}}
function act(cmd,shift=false,input){
 cancelBox()
 const [key,arg,extra]=cmd.split(' '),i=+arg
 if(key==='randomHero'){
  const me=room.seats.find(s=>s.id===room.id)
  if(!me||room.watch)return
  const offset=1+Math.floor(Math.random()*(heroes.length-1))
  return send('choose',{id:room.id,k:(me.k+offset)%heroes.length})
 }
 if(key==='choose')return send(key,{id:room.id,k:i})
 if(key==='soloCastle')return send('set',{key:'mode',value:0})
 if(key==='remove')return send(key,{id:arg})
 if(!h)return
 if(key==='timing'&&panel==='help'){
  timing.toggle()
  showPanel()
  $('panel').querySelector('[data-cmd="timing"]')?.focus()
  return
 }
 if(key==='pause')return send('pause')
 if(key==='tempo'&&room.host){
  if(arg){send('tempo',{value:i});paceMenu.hidden=true;return}
  paceMenu.innerHTML=tempos.map(n=>button('tempo '+n,n+'×','Spieltempo',false,n===(state.tempo||1)?'on':'')).join('')
  paceMenu.hidden=!paceMenu.hidden;return
 }
 if(key==='close'&&!paceMenu.hidden){paceMenu.hidden=true;return}
 if(key==='close'&&teamUI.dismiss())return
 if(key==='toggleCoach'||key==='toggleCalls'){
  teamUI.toggle(key)
  hud()
  return
 }
 if(raid&&['view','hero','close','open'].includes(key))return endRaid()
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
 if(key==='train'){selected={kind:'heroes',id:h.id};return open('hero')}
 if(key==='attr'||key==='talent')return send(key,{i})
 if(key==='raid'){
  close()
  homeCamera={x:field.x,y:field.y,zoom:field.zoom}
  raid={i,slot:+extra,home:h.slot}
  send('view',{slot:raid.slot});return
 }
 if(key==='change'&&ownSelected()){send(key,{i,b:+extra});return}
 if(['rescue','prize','path'].includes(key)){
  send(key,{i,b:+extra});close();return
 }
 if(key==='event'){
  const point=t.signals.at(-1)??field.eventPoint
  if(point)field.center(point)
  else toast('Noch keine Meldung')
  return
 }
 if(key==='focus'){
  const target=resolve(selected,t,field.map)
  if(target)field.center(target)
  return
 }
 if((key==='open'&&arg==='gear')||(panel==='curse'&&key==='build'&&i===16))selected={kind:'heroes',id:h.id}
 if(!ownSelected()&&(['item','cast','patrol','move','hold','stop','attack','build'].includes(key)||key==='open'&&['hero','build'].includes(arg)))return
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
 if(key==='store'&&isStore(i)){
  const site=t.buildings.find(o=>o.k===i)
  if(site){selected={kind:'buildings',id:site.id};open('service');hud()}
  return
 }
 if(key==='visit'){
  const shop=selectedBuilding()
  if(shop&&isStore(shop.k)&&!shop.time&&!h.dead)send('move',{x:shop.x,y:shop.y})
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
 if(key==='trade')send(key,{i,b:t.buildings.find(o=>canShop(h,o))?.id})
 if(['counter','item','buy','equip','research','mastery','artifact','great','curse','sell','upgrade'].includes(key))send(key,{i,bulk:shift,b:selectedBuilding()?.id,team:+extra})
 if(key==='sell'){selected=null;close()}
 if(['hold','stop','patrol','move','attack','build','cast','champion'].includes(key)){
  close()
  if(key==='hold'||key==='stop')send('stop',{hold:key==='hold'})
  else if(key==='cast'&&!aimed(h.k,i))send('cast',{i},input)
  else mode={type:key,i,repeat:key==='build'&&i<13&&i!==7&&shift}
  if(key==='build'&&courtyardOnly(i))field.center(field.map.end)
 }
 hud()
}
document.onclick=e=>{
 const b=e.target.closest('button[data-cmd]')
 if(e.target.closest('button:not(#setupSound):not([data-cmd="sound"])'))play('button')
 if(b&&!b.disabled){$('tool').hidden=true;act(b.dataset.cmd,e.shiftKey,e.timeStamp)}
}
function tooltip(e,msg){
 const el=$('tool')
 el.hidden=!msg
 if(!msg)return
 el.textContent=msg
 el.style.left=Math.max(2,Math.min(innerWidth-el.offsetWidth-5,e.clientX+13))+'px'
 el.style.top=Math.max(3,Math.min(innerHeight-el.offsetHeight-6,e.clientY-el.offsetHeight-14))+'px'
}
function rememberBuildError(message){
 mode.rejection={message,until:performance.now()+2400}
 buildHint(field.pointer&&blocked(field.map,t,field.pointer,mode.i,h))
}
function buildHint(reason){
 const i=mode.i,price=buildingCost(t,i),radius=buildings[i][3]?Math.round(range({k:i,level:1,owner:h.id},t)):0
 const rejected=mode.rejection
 if(rejected&&performance.now()>=rejected.until)mode.rejection=null
 const action=reason&&mode.rejection?.message===reason?'Anderes Feld wählen':reason||(mode.repeat?'Mehrfachbau · '+Math.floor(buildingFunds(t,h,i)/price)+' bezahlbar':courtyardOnly(i)?'Im Burghof platzieren':pad.active?pad.label('select')+' zum Bauen':'Linksklick zum Bauen')
 const text=buildings[i][0]+' · '+price+' '+buildingCurrency(i)+(radius?' · Radius '+radius:'')+' · '+action+' · '+(pad.active?pad.label('cancel'):'Esc oder Rechtsklick')+' beendet'
 const hint=$('hint')
 const last=mode.rejection?'× Letzter Versuch · '+mode.rejection.message:''
 if(hint.textContent===last+text)return
 hint.textContent=text
 if(last){
  const line=document.createElement('strong')
  line.className='buildRejection'
  line.textContent=last
  hint.prepend(line)
 }
}
function hover(){
 const e=field.cursor
 if(!e)return
 const p=field.position(e)
 field.pointer=p
 const active=ownSelected()&&!h.dead
 const target=pick(t,field.map,p,field.poses,field.depth,active&&!mode?h.id:undefined)
 let action=context(target,active,t,field.map),msg=''
 if(field.box?.active||!mode&&same(target,'heroes',h.id))action='select'
 else if(mode?.type==='build'){
  const reason=blocked(field.map,t,p,mode.i,h)
  buildHint(reason)
  action=reason?'blocked':'build'
 }else if(!inside(p,field.map))action='blocked'
 else if(mode?.type==='raid'){
  const error=landingError(field.map,t,buildSite(p))
  action=error?'blocked':'cast'
  msg=error||invaders[mode.i].name+' hier beschwören'
 }else if(mode){
  action=mode.type==='champion'?'cast':mode.type
  if(mode.type==='champion')msg=champions[mode.i].name+' · Sichtbaren, freien Boden wählen'
  if(action==='cast'&&distance(h,p)>castRange(h))msg='Der Held läuft zuerst in Zauberreichweite'
 }
 else if(t.drops?.some(d=>distance(d,p)<24)){
  const drop=t.drops.find(d=>distance(d,p)<24)
  if(drop.artifact!=null)msg=artifacts[drop.artifact].join(' · ')+' · '+Math.ceil((drop.until-state.tick)/10)+' s · '+(h.artifact==null?'Zum Aufsammeln hinlaufen':'In der Nähe im Inventar tauschen')
  else msg=(drop.gold?'Goldschatz · +'+drop.gold+' Gold':drop.item===repairKit?'Werkzeug · repariert bis zu 10 % Burgleben':goods[drop.item][0])+' · '+Math.ceil((drop.until-state.tick)/10)+' s · '+(drop.item===repairKit&&t.hp>=t.maxHp?'Burg unbeschädigt':drop.gold||drop.item===repairKit||freeSlot(h)>=0?'Zum Aufsammeln hinlaufen':'Inventar voll')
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
  tooltip(e,pad.active?msg.replaceAll('Rechtsklick',pad.label('order')).replaceAll('Linksklick',pad.label('select')):msg)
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
 if(raid){
  if(e.button===2)return endRaid()
  if(e.button!==0||state.view==null||h.slot!==raid.slot)return
  const p=buildSite(field.position(e)),error=landingError(field.map,t,p)
  if(error)return toast(error)
  send('champion',{...p,i:raid.i,targetSlot:raid.slot})
  return endRaid()
 }
 if(state.view!=null||room.watch||!t.hp)return
 if(field.box){cancelBox();return}
 const p=field.position(e),target=pick(t,field.map,p,field.poses,field.depth,e.button===2?h.id:undefined)
 if(!inside(p,field.map)){
  if(e.button===0&&mode?.type==='build')rememberBuildError(blocked(field.map,t,p,mode.i,h))
  if(e.button===2&&mode){close();hud()}
  return
 }
 if(e.altKey&&e.button===0)return teamUI.press(e,p)
 if(e.button===0&&!mode&&teamUI.hit(p,h.slot))return
 if(e.button===2){
  if(mode&&!(mode.type==='build'&&e.shiftKey)){close();hud();return}
  if(!ownSelected()||h.dead)return
  const command=context(target,true,t,field.map)
  close()
  if(['attack','revive','follow'].includes(command))send(command,{i:target.id,append:command!=='revive'&&e.shiftKey},e.timeStamp)
  else if(command==='service'){selected=target;const shop=selectedBuilding();open(shop?.k===16?'curse':'service');if(isStore(shop?.k)&&!shop.time&&!canShop(h,shop))act('visit')}
  else send('move',{...p,append:e.shiftKey},e.timeStamp)
 }else if(mode){
  if(mode.type==='build'){
   const error=blocked(field.map,t,p,mode.i,h)
   if(error){play('error');rememberBuildError(error);return}
   mode.rejection=null
   $('toast').hidden=true
  }
  if(mode.type==='move'||mode.type==='patrol')send(mode.type,{...p,append:e.shiftKey},e.timeStamp)
  else if(mode.type==='attack'){
   if(target?.kind==='mobs')send('attack',{i:target.id,append:e.shiftKey},e.timeStamp)
   else send('move',{...p,attack:true,append:e.shiftKey},e.timeStamp)
  }else send(mode.type,{i:mode.i,...(mode.type==='build'?{...buildSite(p),append:mode.repeat||e.shiftKey}:{...p,append:e.shiftKey})},e.timeStamp)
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
let preferredPitch=readPitch()
function syncPitch(){
 const slider=$('cameraPitch')
 if(slider){
  slider.value=field.targetPitch??field.pitch
  $('tiltDegrees').textContent=slider.value+'°'
 }
}
function tilt(value){
 if(field.noDepth)return toast('3D-Ansicht benötigt WebGL 2')
 preferredPitch=savePitch(value)
 field.targetPitch=preferredPitch
 syncPitch()
 if(!panel)toast(preferredPitch?'Kameraneigung · '+preferredPitch+'°':'Draufsicht')
}
$('panel').addEventListener('input',e=>{
 if(e.target.id==='castleGraphics')field.graphics.set(e.target.value,true)
 if(e.target.id==='cameraPitch')tilt(+e.target.value)
})
$('world').onwheel=e=>{
 e.preventDefault()
 if(!field)return
 const delta=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?field.canvas.clientHeight:1)
 if(e.shiftKey){
  if(e.deltaY||e.deltaX)tilt(wheelPitch(field,e))
  return
 }
 zoomAt(e,delta)
}
function zoomAt(e,delta){
 field.travel=null
 field.camera()
 const p=field.position(e)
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
mini.onpointerdown=minimapPress
function minimapPress(e){
 if(!field||!h||e.button!==0&&e.button!==2)return
 if((state.view!=null||room.watch||!t.hp)&&(e.button!==0||e.altKey))return
 const p=miniPoint(e)
 if(e.button===0&&e.altKey)return teamUI.press(e,p)
 if(e.button===2&&mode){close();hud();return}
 if(mode?.type==='champion'){send('champion',{...p,i:mode.i});close();hud();return}
 if(e.button===2||['attack','move','patrol','cast'].includes(mode?.type)){
  const type=mode?.type==='patrol'?'patrol':mode?.type==='cast'?'cast':'move'
  if(ownSelected()&&!h.dead)send(type,{...p,i:mode?.i,attack:mode?.type==='attack',append:e.shiftKey},e.timeStamp)
  close();hud()
 }else{
  if(e.pointerId!=null)mini.setPointerCapture(e.pointerId)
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
const keys={KeyG:'event',KeyP:'patrol',KeyM:'move',KeyB:'open build',KeyE:'open hero',KeyQ:'cast 0',KeyW:'cast 1',KeyR:'cast 2',KeyA:'attack',KeyH:'hold',KeyS:'stop',Space:'home',Escape:'close',F1:'hero',Tab:'open score'}
window.onkeydown=e=>{
 if(battlePause.open)return
 if(field&&e.code==='Escape'){field.vx=field.vy=0;field.travel=null}
 if(e.target.id==='castleGraphics'&&e.code!=='Escape')return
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
 if(cmd){e.preventDefault();if(!e.repeat)act(cmd,false,e.timeStamp)}
}
window.onkeyup=e=>field?.keys.delete(bindings?.action('castle',e.code)??e.code)
window.onblur=()=>{if(field){field.keys.clear();field.vx=field.vy=0}drag=false;cancelBox()}
window.addEventListener('lancade-keys',()=>{
 releasePad()
 pad.reload()
 field?.keys.clear()
 for(const id of ['identity','actions','bag','panel','status','guide'])$(id).last=null
 if(room&&!h)setup()
})
function padFrame(now){
 const world=field?.canvas
 const was=pad.active
 const ready=world&&h&&!panel&&!state.pausedBy&&!state.winners&&!drag&&!field.box&&
  !$('match').hidden&&$('result').hidden&&!document.querySelector('dialog[open]')
 const input=pad.poll(now,ready&&world)
 if(!input){
  if(was&&field)world.onmouseleave()
  return
 }
 const {point,target,pressed,pan,zoom}=input
 const map=target===mini
 const over=target===world
 if(zoom){
  const box=world.getBoundingClientRect()
  zoomAt(over?point:{clientX:box.left+box.width/2,clientY:box.top+box.height/2},-zoom*860)
 }
 if(over){
  field.cursor=point
  hover()
 }else if(field.cursor)world.onmouseleave()
 const action=over?world.dataset.cursor:'select'
 const order={move:'Laufen',follow:'Folgen',attack:'Angreifen',service:'Öffnen',revive:'Wiederbeleben'}[action]
 const direct=order&&!mode&&!raid
 pad.hint(action,direct?'order':'select',direct?order:map?'Minikarte':!over?'Wählen':
  action==='blocked'?'Gesperrt':mode||raid?'Bestätigen':'Auswählen')
 if(pressed('cancel'))act('close')
 else if(pressed('pause')&&!room.watch)act('pause')
 else if(pressed('help'))act('open help')
 else if(pressed('hero')){
  if(room.watch)act('home')
  else{
   act('hero')
   if(state.view==null){
    field.center(h)
    pad.center(world)
   }
  }
 }else if(pressed('select')||pressed('order')){
  const right=pressed('order')&&!mode&&!raid
  if(over||map){
   if(right&&!ownSelected()&&!room.watch&&state.view==null)act('hero')
   const e={...point,button:right?2:0,detail:1}
   field.travel=null;field.vx=field.vy=0
   if(map)minimapPress(e)
   else {world.onmousedown(e);window.onmouseup(e)}
  }else if(!right)pad.button?.click()
 }else if(!raid&&state.view==null&&!room.watch){
  const cmd=pressed('build')?'open build':pressed('level')?'open hero':pressed('stop')?'stop':
   pressed('first')?'cast 0':pressed('second')?'cast 1':pressed('ultimate')?'cast 2':null
  if(cmd){
   if(!ownSelected())act('hero')
   act(cmd,point.shiftKey,now)
  }
 }
 return pan
}
function releasePad(){
 if(!pad.inUse)return
 pad.reset()
 field?.canvas.onmouseleave()
}
for(const type of ['pointermove','pointerdown','keydown','wheel','blur'])window.addEventListener(type,releasePad,true)
function frame(now){
 const stick=padFrame(now)
 if(field&&h&&$('result').hidden&&(!state.pausedBy||!field.last)){
  const pan=drag||mini.matches(':active')||panel||state.winners||teamUI.choosing()?false:stick||parent.PARTY?.mouse?.velocity()||null
  if(field.cursor&&!state.winners&&!stick)hover()
  if(pan&&(pan.x||pan.y))$('tool').hidden=true
  if(!document.hidden&&field.last)field.graphics.sample(now-field.last)
  field.labelObstacles=labelObstacles
  field.traceSeq=timing.active?.seq
  field.draw(h,mode,selected,now,pan)
  const thunder=thunderCue(field)
  if(thunder&&!state.winners&&!document.hidden)audio?.thunder(thunder)
  if(field.drawnSeq&&!document.hidden&&!panel)timing.drawn(field.drawnSeq,performance.now(),afterFrame)
  teamUI.position(field)
  if(state.winners&&battleEnd.hidden&&!field.travel&&!decision.open&&room.phase!=='finished')showBattleEnd()
 }
 requestAnimationFrame(frame)
}
await ready
connect();requestAnimationFrame(frame)

parent.PARTY?.tv?.(window,()=>({players:room?.seats,round:state?.round}),(p,cut)=>{
  if(cut)send('view',{slot:p.slot})
  const hero=t?.heroes.find(a=>a.slot===p.slot)
  if(hero&&field)field.center(hero)
})
