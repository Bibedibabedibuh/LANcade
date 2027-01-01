import {rosterBots,botLevelValue} from '../bot-controls.js'
import {maps,levels,colors,ranked,charge,clamp,steer,weapons,available,inventory,tiers,rarity,W,surface,teleportLanding,
  remoteShot,BOUNCE,STRIKE,SHEEP,BANANA,TELEPORT,HZ,TEAMS,LIVES,ROULETTE,modes,chargePreview,CHARGE_TICKS} from './rules.js'
import {feedback,rivalry} from './feedback.js'
import {painter,hazards,muzzleStatus,muzzleLayout} from './paint.js'
import {camera} from './camera.js'
import {turnHelp,configureTurns,ruleLabel,turnHud,turnBanner} from './turn-ui.js'
import {audio} from './audio.js'
import {icons,specials} from './icons.js'
import {gameReport,statistics} from '../ceremony.js'
import {tr,shotLine,koLine,preview,versus} from './recap.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const element=(tag,str)=>{const el=document.createElement(tag);el.textContent=str;return el}
const display=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
const podium=gameReport('Tank Tantrum'),art=painter($('field'))
const prefs={music:true,sound:true,say:true,light:true,compare:true}
try{const saved=JSON.parse(localStorage.getItem('kessel.v1'));for(const key of Object.keys(prefs))if(typeof saved?.[key]==='boolean')prefs[key]=saved[key]}catch{}
Object.defineProperty(prefs,'reduced',{get:()=>LANcadeMotion.matches,enumerable:true})
function updateMotion(){
  $('play').classList.toggle('reduced',prefs.reduced)
  $('light').disabled=prefs.reduced
  $('light').checked=prefs.light&&!prefs.reduced
}
LANcadeMotion.addEventListener('change',updateMotion)
const sound=audio(prefs),cam=camera($('mapNav'))
const badges=feedback($('awards'),$('field'),sound,prefs)
const duels=rivalry($('rivalry'),sound,prefs)
$('mode').onclick=()=>action('mode',true)
$('home').onclick=cam.home
$('fit').onclick=cam.fit
function save(){
  for(const key in prefs)if($(key))$(key).checked=prefs[key]
  $('audio').textContent=prefs.sound||prefs.music?'♫ Ton':'♫ Aus'
  try{localStorage.setItem('kessel.v1',JSON.stringify(prefs))}catch{}
  updateMotion()
}
let ws,state,id,visitor=false,watch=false,follow=0,received=0,seq=0,stopped=false,retry,noticeTimer,fresh=true
let lastEvent=0,mark,phrase='',until=0,lastDanger=-100,frame=0,lastSent=0
let refillUntil=0
const own=()=>state?.players.find(p=>p.id===id)
const focus=()=>watch?state.players[follow]||state.players[0]:own()
const myTurn=()=>!!state?.turn&&!watch&&state.turn.slot===own()?.slot
const acting=()=>!state?.turn||myTurn()&&state.turn.stage==='aim'
const preparing=()=>!!state?.turn&&!watch&&!!state.settings.turnPlan&&(!myTurn()||state.turn.stage==='intro')
const canAim=()=>acting()||preparing()
const canDrive=()=>acting()||myTurn()&&state.turn?.stage==='escape'
let planning=false
$('planView').onclick=()=>{
  if(!preparing())return
  planning=!planning
  cam.home()
}
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
function notice(str,ms=0){
  clearTimeout(noticeTimer);$('notice').hidden=!str;display('notice',str)
  if(ms)noticeTimer=setTimeout(()=>notice(''),ms)
}
save()
turnHelp()
$('pass').onclick=()=>action('pass',true)
display('compareLabel',tr('Schussvergleich','Shot comparison'))
for(const key of ['music','sound','say','light','compare'])$(key).onchange=()=>{prefs[key]=$(key).checked;save()}
$('audio').onclick=()=>{prefs.music=prefs.sound=!(prefs.sound||prefs.music);save()}
$('options').onclick=$('settings').onclick=()=>{reset();$('prefs').showModal()}
$('keys').onclick=$('bind').onclick=()=>{$('prefs').close();party.openKeys()}
$('help').onclick=$('read').onclick=()=>{
  display('lastLifeHelp',tr('In Last Tank Standing bekommst du beim Start ins letzte Leben einen Teleport zurück, falls du keinen mehr hast. Wähle ihn in der Reserve und suche mit dem Fadenkreuz einen freien Platz.',
    'In Last Tank Standing, you get a teleport when you respawn on your last life if you have none left. Select it in your reserve and aim the crosshair at a clear landing spot.'))
  display('gunHelp',tr('↻ zeigt die Stärke für einen kurzen Wiederholungsschuss. … bedeutet, dass die Bestätigung noch aussteht. Beim Blocken siehst nur du die abgefangene Schadensmenge. Der Schütze sieht ein Schildsymbol.',
    '↻ marks the power of a repeat shot. … means confirmation is pending. Only you see how much damage you blocked. The shooter sees a shield icon.'))
  display('comparisonHelp',tr('Der Schussvergleich zeigt zehn Sekunden lang Winkel und Stärke der letzten Salve und wie weit deine Einstellung davon abweicht. Die Kerbe markiert den Abschussort. Bei Streumunition zählt die Hauptladung oder der mittlere Einschlag von links nach rechts.',
    'Shot comparison shows the last salvo’s angle and power and your changes for ten seconds. The notch marks your firing position. For split shots, the cross marks the main charge or the middle impact from left to right.'))
  display('lossHelp',tr('Die helle Kontur zeigt, welcher Panzer HP verloren hat. Nach einem K.o. siehst du die letzten HP-Verluste. Bei einem Sturz zählt der letzte gegnerische Treffer oder Bodenbruch innerhalb von vier Sekunden. Ohne Panzersprüche steht der Rückblick nur in der Statistik.',
    'A bright outline marks a tank that lost HP. After a KO you see the final HP losses. Falls are credited to the last opponent who hit you or broke the ground within four seconds. With tank chatter off, the recap is only shown in your stats.'))
  const key=k=>party.keys.label('rohrkrepierer',k)
  display('controls',document.documentElement.lang==='en'?
    key('left')+' and '+key('right')+' drive. Aim with the mouse or '+key('aimL')+' and '+key('aimR')+'. Hold '+key('fire')+' to charge, release to fire. Tap to repeat power. Fine tune with '+key('more')+' and '+key('less')+'. Shield with '+key('shield')+'. Switch weapons with '+key('prev')+' and '+key('next')+', super weapons with '+key('w4')+'. Scroll to zoom. Toggle all tanks with '+key('tanks')+'. Cycle map, active tanks and normal view with '+key('fit')+'. Restore auto camera with '+key('home')+'.':
    key('left')+' und '+key('right')+' fahren. Mit Maus oder '+key('aimL')+' und '+key('aimR')+' zielen. '+key('fire')+' hält die Ladung bis zum Loslassen. Kurz drücken wiederholt die Stärke. '+key('more')+' und '+key('less')+' für Feinkorrekturen. '+key('shield')+' aktiviert den Schild. '+key('prev')+' und '+key('next')+' wechseln die Waffe. '+key('w4')+' wechselt zwischen den Superwaffen. Das Mausrad zoomt. '+key('tanks')+' zeigt alle Panzer, ein zweiter Druck kehrt zurück. '+key('fit')+tr(' wechselt zwischen ganzer Karte, allen aktiven Panzern und Normalansicht. ',' cycles through the full map, all active tanks and normal view. ')+key('home')+' stellt die automatische Kamera wieder her.')
  $('guide').showModal()
}
for(const name of ['pointerdown','keydown'])window.addEventListener(name,sound.unlock)
function start(){
  if(state.plan?.blocked){
    if(state.phase==='finished'){
      preview($('rematchTeams'),state,true,send)
      $('rematchTeams').showModal()
    }
    return
  }
  send({type:'start',round:state.round})
}
const bot=(action,id,level=Number($('level').value))=>send({type:'bot',action,id,level})
$('start').onclick=start
$('add').onclick=()=>bot('add')
$('clear').onclick=()=>bot('clear')
$('fill').onclick=()=>bot('fill')
function choices(node,value){
  levels.forEach((name,i)=>node.add(new Option(name,i)))
  node.value=value
}
choices($('level'),1)
function showPlan(){
  $('setup').classList.toggle('teamPending',!!state.plan?.blocked)
  preview($('lineup'),state,state.hostId===id,send,Number($('level').value))
}
$('level').addEventListener('change',showPlan)
function menu(){
  const host=state.hostId===id,all=state.players,n=all.filter(p=>p.online).length
  $('count').textContent=all.length+' / 12'
  $('bots').hidden=$('start').hidden=!host
  rosterBots($('add'),{host,players:all,isBot:p=>p.bot!=null,
    clearButton:$('clear'),remove:id=>bot('remove',id),fill:$('fill')})
  $('clear').disabled=!all.some(p=>p.bot!=null)
  showPlan()
  $('start').disabled=n<2||!!state.plan?.blocked
  $('waiting').textContent=state.plan?.blocked?versus(state.plan.sizes)+tr(' · Teamwahl unter Spieler prüfen',' · Check teams under Players'):
    !host?'Warte auf den Host':n<2?'Lade jemanden ein oder füge einen Bot hinzu.':''
  const rows=all.map((p,i)=>{
    const row=element('div',''),name=element('strong',p.name+(p.bot!=null||p.online?'':' · offline'))
    row.className='person'+(p.id===id?' me':'')
    const mark=element('em',String(i+1))
    mark.style.background=p.profileColor||colors[i]
    if(state.plan&&p.online){
      const team=state.plan.members.find(m=>m.id===p.id).team
      mark.style.setProperty('background',colors[team],'important')
      mark.style.setProperty('color','#091425','important')
      mark.textContent='T'+(team+1)
      row.title=p.name+' · Team '+(team+1)
    }
    party.portrait(name,p.id)
    row.append(mark,name)
    if(p.bot!=null){
      if(host){
        const select=element('select',''),remove=element('button','×')
        choices(select,p.bot)
        select.dataset.bot=p.id
        select.setAttribute('aria-label',p.name+' Stufe')
        select.onchange=()=>bot('level',p.id,Number(select.value))
        remove.setAttribute('aria-label',p.name+' entfernen')
        remove.onclick=()=>bot('remove',p.id)
        row.append(select,remove)
      }else row.append(botLevelValue(levels[p.bot]))
    }else if(p.id===state.hostId)row.append(element('small','Host'))
    return row
  })
  $('roster').replaceChildren(...rows)
  $('teamField').hidden=state.settings.mode!==TEAMS
  configureTurns(state.settings,host,send)
  for(const k of ['map','duration','wind','bounty','mode','teams','tiebreak']){
    const el=$(k==='mode'?'variant':k)
    el.disabled=!host
    const prop=el.type==='checkbox'?'checked':'value'
    el[prop]=state.settings[k]
    el.onchange=()=>send({type:'settings',[k]:Number(el[prop])})
  }
  $('region').textContent=maps[state.settings.map]
  document.body.style.backgroundImage='url('+state.settings.map+'.png)'
  document.querySelector('.preview img').src=state.settings.map+'.png'
}

function report(){
  const host=state.hostId===id&&!watch
  const teams=state.settings.mode===TEAMS,lives=state.settings.mode===LIVES
  const sizes=[]
  if(teams)for(const p of state.players)sizes[p.team]=(sizes[p.team]??0)+1
  const rows=ranked(state.players).map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':teams?'Team '+(p.team+1):levels[p.bot],
    detail:p.kills+' Abschüsse · '+p.assists+' Vorlagen · '+p.self+' Selbstunfälle'+(p.bonus?' · +'+p.bonus+' Kopfgeld':''),
    values:teams?[p.kills,p.score,p.total]:lives?[p.kills,p.lives,p.score]:[p.kills,p.assists,p.score]}))
  podium.present({host,rows,session:state.session,report:state.report,canAdvance:!watch,send,
    columns:teams?['Abschüsse','Einzel','Team']:['Abschüsse',lives?'Leben':'Vorlagen','Punkte'],
    meta:maps[state.settings.map]+' · '+modes[state.settings.mode]+ruleLabel(state.settings)+(teams?' · '+versus(sizes):'')+(state.sudden?' · Sudden Death':''),
    summary:teams?leaders=>({label:'Sieg',name:[...new Set(leaders.map(p=>'Team '+(p.team+1)))].join(' & '),info:leaders.map(p=>p.name).join(' · ')}):undefined,
    description:'3 Punkte je Abschuss, 1 je Vorlage, −1 je Selbstunfall.'+(rows.some(p=>p.bonus)?' Je Kopfgeld kommen 2 Punkte dazu.':'')+' Titel sind punktfrei.',
    again:host&&start,againLabel:'Revanche',back:host?()=>send({type:'lobby'}):()=>party.back(),
    stats:box=>{
      const ko=state.personal?.lastKO
      if(ko){
        const detail=element('details','')
        detail.id='lastKO'
        detail.append(element('summary',tr('Mein letzter K.o.','My last KO')),element('p',koLine(ko,state.players,own().slot)))
        box.append(detail)
      }
      box.append(statistics(['#','Name','Schüsse','Abschüsse','Vorlagen','Verluste','Unfälle','Gestein','Luft','Distanz','Kopfgeld','Punkte'],
        rows.map(p=>({values:[p.rank||'–',(teams?'T'+(p.team+1)+' · ':'')+p.name,p.shots,p.kills,p.assists,p.losses,p.self,p.earth,p.airHits,p.long,p.bonus,p.score]}))))
    }})
}
function cycle(d){
  badges.reset();duels.reset()
  cam.home()
  for(let i=0;i<state.players.length;i++){
    follow=(follow+state.players.length+d)%state.players.length
    if(!focus().out&&!focus().dnf)break
  }
  mark=null
}
$('prev').onclick=()=>cycle(-1)
$('next').onclick=()=>cycle(1)
$('score').onclick=()=>$('ranking').hidden=!$('ranking').hidden
$('ranking').onclick=()=>$('ranking').hidden=true
function receive(next){
  const old=state,changed=fresh||old?.phase!==next.phase||old?.round!==next.round
  if(next.phase==='running'&&!next.columns){
    if(changed||!old?.columns||next.base!==old.rev)return
    next.columns=old.columns
    for(const [index,slice] of next.changes)next.columns[index]=slice
  }
  state=next;received=performance.now();fresh=false
  if($('rematchTeams').open&&(!next.plan?.blocked||next.plan.revision!==old?.plan?.revision))$('rematchTeams').close()
  const prevWatch=watch
  watch=visitor||next.phase==='running'&&!!own()?.out
  if(changed){
    planning=false;adjust=false
    badges.reset();duels.reset()
    cam.home();reset(false);seq=0;lastEvent=0;mark=null;follow=0;phrase='';lastDanger=-100;refillUntil=0
    $('setup').hidden=next.phase!=='lobby'
    $('play').hidden=next.phase!=='running'
    document.querySelector('header').hidden=next.phase!=='lobby'
    $('ranking').hidden=true
    if(next.phase!=='finished')podium.stop()
    if(next.phase!=='lobby'){$('guide').close();$('prefs').close()}
    if(next.phase==='running'){
      const p=focus()
      if(p){angle=p.angle;power=p.power;weapon=p.weapon}
      $('watch').hidden=!watch
      save()
    }
  }
  if(next.phase==='lobby')return menu()
  if(next.phase==='finished'){if(changed)sound.cue('end');return report()}
  if(watch&&(focus()?.out||focus()?.dnf))cycle(1)
  if(prevWatch!==watch||next.sudden!==old?.sudden||next.last!==old?.last){
    reset(false);cam.home();mark=null;phrase=''
    if(prevWatch!==watch){badges.reset();duels.reset()}
    if(next.last)cam.fit()
    else if(watch||next.sudden)cam.tanks()
    $('watch').hidden=!watch
    save()
    if(next.sudden){weapon=0;angle=focus()?.angle??52;sound.chime([330,494,660,988])}
    if(next.last)sound.chime([660,494,330])
  }
  const me=focus()
  if(!me)return
  seq=Math.max(seq,me.seq)
  const u=next.turn
  if(u&&(changed||old.turn?.id!==u.id||old.turn?.stage!==u.stage)){
    holding=false;armed=null;confirming=false;pendingFire=null
    if(changed||old.turn?.id!==u.id){
      mark=null;planning=false
      if(watch)follow=u.slot
      if(!changed&&prefs.say)sound.chime(myTurn()?[440,660,880]:[330,440])
    }
    if(u.stage==='resolve'&&!myTurn())planning=false
    if(!canAim()){targetX=null;adjust=false}
    if(!watch&&(!canAim()||!next.settings.turnPlan)){
      angle=me.angle;weapon=me.weapon;power=me.power
    }
    if(myTurn()&&u.stage==='aim'){
      planning=false
      adjust=true
      transmit()
      sound.cue('go')
    }
  }
  if(!watch){
    if(next.sudden)weapon=0
    else if(next.roulette!=null&&next.roulette!==old?.roulette)weapon=next.roulette
    else if(weapon>=4&&weapon!==next.roulette&&!available(me,weapon))weapon=next.roulette??0
    if(!preparing()&&!holding&&(me.seq>=seq||pendingFire&&me.seq>=pendingFire.seq)&&!adjust&&!held('more')&&!held('less'))power=me.power
    if(me.dead){pressed.clear();holding=false;armed=null;pendingFire=null}
    if(!targeting()){targetX=null;confirming=false}
    if(pendingFire&&(me.seq>=pendingFire.seq||next.tick-pendingFire.tick>30))pendingFire=null
  }
  if(!u&&!changed&&old.tick<0&&next.tick>=0)sound.cue('go')
  const seconds=Math.ceil((next.end-next.tick)/HZ)
  if(!changed&&seconds>0&&seconds<=10&&seconds!==Math.ceil((old.end-old.tick)/HZ))sound.chime([seconds<=3?1047:740])
  const inbound=state.packs.find(a=>a.contested&&a.air)
  $('incoming').hidden=!inbound
  const wanted=next.players[next.wanted]
  $('wanted').hidden=!wanted
  if(wanted){
    display('wanted','WANTED · '+wanted.name+'  +2 ★')
    if(old?.wanted!==wanted.slot)sound.chime([523,392,659])
  }
  if(inbound&&!old?.packs?.some(a=>a.id===inbound.id))sound.chime([392,523,784])
  const tags=[]
  for(const e of next.events){
    if(e.id<=lastEvent)continue
    lastEvent=e.id
    const self=e.i===me.slot
    if(e.type==='rival'){
      if(self&&(!watch||visitor)&&next.tick-e.t<30)duels.add(e,next.players)
      continue
    }
    if(e.type==='feat'){
      if(self&&(!watch||visitor)&&next.tick-e.t<30)tags.push(...e.tags)
      continue
    }
    if(self&&!watch&&e.teleportRestored)refillUntil=e.t+3*HZ
    if(self&&(e.type==='warp'||e.type==='fire'&&e.w===TELEPORT))refillUntil=0
    if(e.t<next.tick-9)continue
    if(self&&e.type==='warp'){cam.respawn();mark=null;phrase='Teleport';until=next.tick+75}
    if(self&&e.type==='refund'){phrase='Kein Landeplatz · Teleport zurück';until=next.tick+125}
    if(e.type==='block'){
      if(self&&!watch){
        if(phrase==='„Hier ist zu!“')phrase=''
        sound.cue('block')
      }
      continue
    }
    if(e.type!=='hit'||self)sound.cue(e.type,clamp((e.x-me.x)/550,-1,1),e.w)
    if((e.type==='impact'||e.type==='signal'||e.type==='deploy')&&(u?e.i===u.slot:self))mark=e
    if(e.type==='spawn'&&self){cam.respawn();mark=null}
    if(e.type==='loot'&&self){
      phrase=tiers[rarity(e.w)].name+' · '+weapons[e.w].name
      until=next.tick+165
    }
    if(e.type==='ko'&&(self||e.by===me.slot)){
      phrase=e.by===e.i?'':self?'Treffer von '+next.players[e.by].name:'Abschuss · '+next.players[e.i].name
      until=next.tick+110
    }else if(prefs.say&&self&&until<=next.tick&&(e.type==='shield'||e.type==='impact'&&Math.abs(e.x-me.x)<60)){
      phrase=e.type==='shield'?'„Hier ist zu!“':'„War Absicht.“'
      until=next.tick+72
    }
  }
  if(tags.length)badges.show(tags,next.tick)
  if(!$('ranking').hidden)$('ranking').replaceChildren(...ranked(next.players).map(p=>{
    const row=element('div','');row.className='line';row.style.color=p.color
    row.append(element('span',(p.rank||'–')+'.  '+p.name+'  ·  #'+(p.slot+1)+(p.team!=null?' T'+(p.team+1):'')),element('b',(p.lives!=null?p.lives+' ♥  ':'')+p.total))
    return row
  }))
}

const pressed=new Map()
let pad=new Set(),angle=52,power=68,weapon=0,holding=false,pressedAt=0,pressSeq=0,adjust=false,armed,pendingFire
let targetX=null,confirming=false,facing=1
function targeting(){
  if(weapon!==TELEPORT||watch||state?.phase!=='running'||state.last||state.sudden||!canAim())return false
  const p=own()
  return !!p&&!p.dead&&available(p,TELEPORT)
}
function moveTarget(x){
  targetX=clamp(x,state.L/2,W-state.L/2)
}
function initialTarget(){
  const p=own(),direction=p.x<W/2?1:-1
  for(let d=220;d>=state.L;d-=10){
    const x=p.x+direction*d
    if(teleportLanding(state,p,x))return x
  }
  return p.x+direction*220
}
function selectWeapon(w){
  if(preparing())planning=true
  if(w===weapon)return
  if(weapon!==TELEPORT&&w!==TELEPORT){weapon=w;return}
  const cancel=holding||armed
  holding=false;armed=null;confirming=false
  weapon=w
  targetX=targeting()?initialTarget():null
  if(cancel)transmit('cancel')
}
const previewCharge=now=>chargePreview(own(),state.tick,pressSeq,now-pressedAt,now-received>150)
const context=()=>'rohrkrepierer'+(state?.phase!=='running'?'Menu':watch?'Watch':'')
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')||document.querySelector('dialog[open]')
const held=k=>[...pressed.values()].includes(k)||pad.has(k)
const dir=()=>canDrive()?Number(held('right'))-Number(held('left')):0
function transmit(action,shot){
  if(watch||state?.phase!=='running'||state.last||!own()||own().dead)return
  if(state.turn&&(!myTurn()||state.turn.stage==='intro'||state.turn.stage==='resolve'&&action!=='trigger'))return
  send({type:'input',round:state.round,turn:state.turn?.id,tick:state.tick,seq:++seq,dir:dir(),angle,weapon,action,power,adjust,shot,
    targetX:action==='teleport'?targetX:undefined})
  adjust=false;lastSent=performance.now()
}
function fire(action,shotPower){
  transmit(action)
  pendingFire={seq,tick:state.tick,power:shotPower}
  // A second press can reach the server before we see the updated inventory.
  if(weapon>=4&&weapon!==state.roulette&&inventory(own()).filter(w=>w===weapon).length===1)selectWeapon(state.roulette??0)
}
function reset(notify=true){
  pressed.clear();pad.clear();holding=false;armed=null
  confirming=false;targetX=null
  if(!notify)pendingFire=null
  if(notify)transmit('cancel')
}
function action(k,down){
  if(!state||!k)return
  if(state.phase!=='running'){
    if(!down)return
    const node=$(({start:state.phase==='lobby'?'start':'nextAward',add:'add',again:'again',stats:'details'})[k])
    if(node?.getClientRects().length)node.click()
    return
  }
  if(down&&k==='fit')return cam.fit()
  if(k==='tanks'){if(down)cam.tanks();return}
  if(down&&k==='home')return cam.home()
  if(k==='ranks'&&down)return $('score').click()
  if(watch){if(down&&['left','right'].includes(k))cycle(k==='left'?-1:1);return}
  if(!own()||own().dead||state.last)return
  if(state.turn){
    if(k==='pass'){
      if(down&&canDrive()){holding=false;confirming=false;transmit('pass')}
      return
    }
    if(myTurn()&&state.turn.stage==='resolve'){
      const b=remoteShot(state,own())
      if(down&&b&&(k==='mode'||k==='fire'))transmit('trigger',b.id)
      return
    }
    if(!canAim()){
      if(canDrive()&&(k==='left'||k==='right'))transmit()
      return
    }
    if(preparing()){
      if(['fire','shield','mode','left','right'].includes(k))return
      if(down)planning=true
    }
  }
  if(down&&k==='mode'&&(weapon===BOUNCE||weapon===STRIKE))return transmit('mode')
  if(down&&k==='mode'){
    const b=remoteShot(state,own())
    if(b)return transmit('trigger',b.id)
  }
  if(k==='fire'){
    if(down){
      if(state.tick<own().lock||holding||armed||confirming)return
      armed=targeting()?null:remoteShot(state,own())?.id
      pressedAt=performance.now()
      if(targeting()){confirming=true;return}
      holding=true
      pressSeq=seq+1
      if(!armed)sound.cue('load')
      return transmit('down')
    }
    if(confirming){
      confirming=false
      if(targeting()&&state.tick>=own().lock&&teleportLanding(state,own(),targetX)){
        fire('teleport',power)
      }
      return
    }
    const shot=armed
    armed=null
    if(shot&&performance.now()-pressedAt<CHARGE_TICKS*1000/HZ){
      holding=false
      return transmit('trigger',shot)
    }
    if(holding){
      holding=false
      const {since}=previewCharge(performance.now())
      fire('up',charge({since,power},state.tick))
    }
    return
  }
  if(down){
    const extras=[...new Set(inventory(own()))]
    const slots=state.sudden?[0]:state.roulette!=null?[state.roulette,...extras]:[0,1,2,3,...extras]
    if(k==='prev'||k==='next')selectWeapon(slots[(slots.indexOf(weapon)+slots.length+(k==='prev'?-1:1))%slots.length])
    if(/^w[0-3]$/.test(k))selectWeapon(state.sudden?0:state.roulette??Number(k[1]))
    if(k==='w4'&&extras.length)selectWeapon(extras[(extras.indexOf(weapon)+1)%extras.length])
    if(k==='shield'&&!state.sudden)return transmit(k)
  }
  transmit()
}
function press(code,k){
  if(!k||pressed.has(code))return
  pressed.set(code,k);action(k,true)
}
function release(code){
  const k=pressed.get(code)
  pressed.delete(code)
  if(k&&!held(k))action(k,false)
}
window.addEventListener('keydown',e=>{
  if(blocked()||e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return
  const k=party.keys.action(context(),e.code)
  if(k){e.preventDefault();if(!e.repeat)press(e.code,k)}
})
window.addEventListener('keyup',e=>release(e.code))
window.addEventListener('blur',()=>reset())
window.addEventListener('lancade-keys',()=>reset())
const field=$('field')
function point(e){
  if(!own()||watch||!canAim())return
  const r=field.getBoundingClientRect(),p=own()
  if(preparing()&&!planning){
    if(e.type!=='pointerdown')return
    planning=true
    cam.home()
    return
  }
  if(targeting())return moveTarget((e.clientX-r.left)*W/r.width)
  const v=cam.view
  angle=heading(v.x+(e.clientX-r.left)*v.w/r.width-p.x,p.y-state.L*.39-v.y-(e.clientY-r.top)*v.h/r.height)
}
function heading(x,y){
  let a=Math.atan2(y,x)*180/Math.PI
  if(a< -90)a+=360
  return clamp(a,-12,192)
}
field.oncontextmenu=e=>e.preventDefault()
let drag
field.onpointermove=e=>{
  if(drag?.id===e.pointerId)cam.pan(drag.x+(drag.start-e.clientX)*drag.w/field.clientWidth)
  else if(e.pointerType==='mouse'||targeting()&&field.hasPointerCapture(e.pointerId))point(e)
}
field.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
field.onpointerdown=e=>{
  if(blocked())return
  const code='Mouse'+e.button,k=party.keys.action(context(),code)
  if(e.pointerType==='mouse'&&k==='tanks'){
    e.preventDefault();cam.tanks();return
  }
  field.setPointerCapture(e.pointerId)
  if(e.shiftKey||watch){
    drag={id:e.pointerId,x:cam.view.x+cam.view.w/2,start:e.clientX,w:cam.view.w}
    return
  }
  point(e)
  press(e.pointerType==='mouse'?code:'Pointer'+e.pointerId,k)
}
field.onpointerup=e=>{
  if(e.pointerType!=='mouse')release('Pointer'+e.pointerId)
}
field.onpointercancel=e=>{
  // Captured touch/pen gestures may end without a compatibility mouseup.
  const codes=e.pointerType==='mouse'?[...pressed.keys()].filter(k=>k.startsWith('Mouse')):['Pointer'+e.pointerId]
  for(const code of codes){
    if(pressed.get(code)==='fire'){
      pressed.delete(code)
      if(!held('fire')){holding=false;confirming=false;armed=null;transmit('cancel')}
    }else release(code)
  }
}
window.addEventListener('mouseup',e=>release('Mouse'+e.button))
field.onwheel=e=>{
  if(blocked()||e.ctrlKey)return
  e.preventDefault()
  const unit=e.deltaMode===1?32:e.deltaMode===2?field.clientHeight:1
  if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))cam.scroll((e.deltaX||e.deltaY)*unit)
  else cam.zoom(e.deltaY*unit)
}
for(const [i,svg] of icons.entries()){
  const b=element('button','')
  b.innerHTML=svg+'<small></small>'
  b.title=weapons[i].name;b.setAttribute('aria-label',b.title)
  b.onclick=()=>action('w'+i,true)
  $('arsenal').append(b)
}
function gamepad(dt){
  let gp
  try{gp=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!gp&&!pad.size)return
  const next=new Set(),values={}
  for(const [k,codes] of Object.entries(party.keys.padLayout(context()))){
    const value=Math.max(0,...codes.map(n=>n<32?Number(!!gp?.buttons[n]?.pressed):(gp?.axes[(n-32)>>1]||0)*(n%2?1:-1)))
    values[k]=value
    if(value>.38)next.add(k)
  }
  const old=pad;pad=next
  for(const key of next)if(!old.has(key)&&(state.phase==='running'||key==='add'))action(key,true)
  for(const key of old)if(!next.has(key)&&!held(key))action(key,false)
  if(!watch&&state.phase==='running'&&canAim()){
    const x=values.aimR-values.aimL,y=values.aimU-values.aimD
    if(targeting()){
      if(Math.abs(x)>.38)moveTarget((targetX??own().x)+x*Math.abs(x)*dt*800)
    }else if(!pad.has('raise')&&!pad.has('lower')&&Math.hypot(x,y)>.38)angle=heading(x,y)
  }
}
function meter(id,n){$(id).style.setProperty('--pct',clamp(n,0,100)+'%')}
function reserveBar(p){
  const bar=$('reserve'),stock=inventory(p)
  const restored=!watch&&!p.dead&&refillUntil>0&&state.tick<refillUntil
  const key=stock.join(',')+'|'+p.weapon+'|'+watch+'|'+restored+'|'+canAim()
  if(bar.dataset.stock===key)return
  bar.dataset.stock=key
  bar.hidden=!stock.length
  const buttons=[]
  for(const w of new Set(stock)){
    const count=stock.filter(n=>n===w).length
    const b=element('button','')
    b.innerHTML='<svg viewBox="0 0 60 46" aria-hidden="true">'+specials[w]+'</svg>'
    b.append(element('span',weapons[w].name),element('b','×'+count))
    b.dataset.id=w
    b.title=weapons[w].name
    if(restored&&w===TELEPORT){
      b.classList.add('restored')
      b.title=tr('Letztes Leben · Teleport zurück','Last life · Teleport restored')
      b.setAttribute('aria-label',b.title)
      b.querySelector('b').textContent='+1'
    }
    const tier=tiers[rarity(w)]
    b.style.setProperty('--tier',tier?.color||weapons[w].color)
    if(tier)b.title+=' · '+tier.name
    b.disabled=watch||!canAim()
    b.setAttribute('aria-pressed',String(w===p.weapon))
    b.onclick=()=>{
      if(watch||!canAim()||!own()||own().dead||!available(own(),w))return
      selectWeapon(w);transmit()
    }
    buttons.push(b)
  }
  bar.replaceChildren(...buttons)
  const selected=buttons.find(b=>b.classList.contains('restored'))??buttons.find(b=>Number(b.dataset.id)===p.weapon)
  if(selected)bar.scrollLeft=selected.offsetLeft-(bar.clientWidth-selected.offsetWidth)/2
}
function hud(p,t,pow,standings){
  const sec=Math.max(0,Math.ceil((state.end-Math.max(t,0))/60))
  const final=!state.turn&&sec<=30
  $('play').classList.toggle('final',final)
  $('play').classList.toggle('urgent',sec>0&&sec<=10)
  $('play').classList.toggle('locked',!!state.last)
  const status=[]
  if(state.turn?.water!=null)status.push(tr('FLUT','FLOOD')+' −35 HP')
  if(state.sudden)status.push('SUDDEN DEATH')
  else if(state.last)status.push('LAST SHOT!')
  else{
    if(p.team!=null)status.push('Team '+(p.team+1))
    if(p.lives!=null)status.push(p.lives+tr(' Leben',p.lives===1?' life':' lives'))
    if(state.roulette!=null){
      status.push(weapons[state.roulette].name)
      if(!state.turn&&state.spinAt<state.end)status.push('↻ '+Math.ceil((state.spinAt-Math.max(0,t))/HZ)+' s'+(state.nextRoll!=null?' · '+weapons[state.nextRoll].name:''))
    }
    if(final){
      const ahead=standings.filter(q=>q.rank&&q.rank<p.rank).at(-1)
      status.push(ahead?(ahead.lives>p.lives?'+'+(ahead.lives-p.lives)+' ♥':'+'+(ahead.total-p.total)+' ★')+' → #'+ahead.rank:'#1')
    }
  }
  $('phase').hidden=!status.length
  display('phase',status.join(' · '))
  if(!state.turn)display('time',Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'))
  badges.update(t)
  duels.update(t)
  const wind=state.wind
  display('weather',(wind<0?'← ':wind>0?'→ ':'')+Math.abs(wind)+' m/s')
  const sock=$('sock')
  sock.style.display=wind?'':'none'
  sock.style.transform='scaleX('+Math.sign(wind)+')'
  sock.style.setProperty('--sag',(8-Math.abs(wind))*2+'deg')
  sock.style.setProperty('--wave',(1.4-Math.abs(wind)*.11)+'s')
  display('life','♥ '+p.hp)
  meter('hp',p.hp)
  display('score','★ '+p.total+'  ·  #'+p.rank)
  display('angle',Math.round(p.angle)+'°')
  $('needle').style.transform='rotate('+(-p.angle)+'deg)'
  meter('pressure',pow);display('power',p.hint==='…'?'…':(p.hint?'↻ ':'')+pow+' %')
  reserveBar(p)
  for(const [i,b] of [...$('arsenal').children].entries()){
    b.hidden=state.sudden?i!==0:state.roulette!=null&&i>0&&i!==4
    const w=i===4?(state.roulette==null&&p.weapon>=4?p.weapon:p.special):i===0?state.roulette??0:i
    if((i===4||i===0)&&b.dataset.weapon!==String(w)){
      b.dataset.weapon=String(w)
      if(i===0)b.innerHTML=(icons[w]??'<svg viewBox="0 0 60 46">'+specials[w]+'</svg>')+'<small></small>'
      else b.querySelector('svg').innerHTML=specials[w]??specials.null
      b.disabled=w==null
      b.title=w==null?'Fallschirmpaket einsammeln':weapons[w].name+(i===4?' · Superwaffe wechseln':'')
      b.setAttribute('aria-label',b.title)
    }
    b.classList.toggle('chosen',p.weapon===w)
    b.querySelector('small').textContent=i+1
  }
  const shieldTime=Math.ceil((p.shieldReady-Math.max(0,t))/HZ)
  const shield=shieldTime<=0?'Schild':p.shield>t?'Schild aktiv':'Schild '+shieldTime+' s'
  const defense=state.turn?p.shield>t?tr('Schild aktiv','Shield active'):myTurn()&&state.turn.shielded?tr('Schild verbraucht','Shield spent'):tr('Schild bereit','Shield ready'):shieldTime>0?shield:'Schild bereit'
  display('caption',weapons[p.weapon].name+(state.sudden?'':'  ·  '+defense))
  const remote=remoteShot(state,p)
  const mode=p.weapon===BOUNCE?'Zünder · '+p.timer+' s':p.weapon===STRIKE?'Anflug '+(p.approach>0?'→':'←'):
    remote?(remote.w===SHEEP?'Schaf zünden':remote.w===BANANA?'Banane teilen':'Suchfunke aktivieren'):''
  $('mode').hidden=watch||!mode||!!p.dead||targeting()||!acting()&&!(myTurn()&&remote)
  if(mode)display('mode',(party.keys.label('rohrkrepierer','mode')+' · ')+mode)
  display('follow',p.name)
  const me=own(),ko=state.personal?.lastKO
  const down=!visitor&&me?.dead&&ko&&t-ko.t<2*HZ
  const eliminated=down&&me.out&&(me.exit===ko.t||state.sudden&&me.tie===0)
  const following=eliminated&&!p.out&&!p.dnf?tr(' · Du schaust #',' · Watching #')+(p.slot+1)+tr(' zu',''):''
  display('elimination',eliminated?tr('Du bist raus','You’re out')+following:'')
  $('feedback').classList.toggle('knockout',!!down&&(prefs.say||!!eliminated))
  const block=state.personal?.block
  const guarded=!watch&&!p.dead&&block&&t-block.t<39
  $('feedback').classList.toggle('guarded',!!guarded)
  if(guarded)display('feedbackText',block.n+tr(' geblockt',' blocked'))
  else if(down&&prefs.say){
    const text=koLine(ko,state.players,me.slot)
    display('feedbackText',text.length*7>innerWidth*.94?koLine(ko,state.players,me.slot,true):text)
  }else display('feedbackText',!down&&!watch&&t<until?phrase:'')
  const msg=t<0?Math.ceil(-t/60):state.turn?turnBanner(state,t,prefs.say):t<26?'FEUER!':p.dead&&!p.out&&!state.last?'Wiedereinstieg · '+Math.ceil((p.dead-t)/60):''
  turnHud(state,me,watch,t,planning)
  $('banner').hidden=!msg
  if(msg)display('banner',String(msg))
}
function showTarget(active){
  const cursor=$('reticle'),hint=$('destination')
  $('play').classList.toggle('targeting',active)
  cursor.toggleAttribute('hidden',!active)
  hint.hidden=!active
  if(!active)return
  const valid=!!teleportLanding(state,own(),targetX)
  const v=cam.view
  cursor.style.left=field.offsetLeft+(targetX-v.x)*field.clientWidth/v.w+'px'
  cursor.style.top=field.offsetTop+(surface(state,targetX)-v.y)*field.clientHeight/v.h+'px'
  cursor.classList.toggle('blocked',!valid)
  hint.classList.toggle('blocked',!valid)
  display('destination',valid?tr('Ziel wählen','Pick a spot')+'\n'+party.keys.padLabel('rohrkrepierer','fire')+' · '+party.keys.label('rohrkrepierer','fire'):tr('Ziel blockiert','Blocked'))
}
function draw(now){
  requestAnimationFrame(draw)
  const dt=Math.min(.06,(now-frame)/1000);frame=now
  if(!state)return
  if(blocked()){
    if(pressed.size||pad.size||holding)reset()
  }else if(document.hasFocus())gamepad(dt)
  if(document.hidden||state.phase!=='running'||!focus())return
  const aim=!!targeting()&&(!preparing()||planning||myTurn())
  if(aim&&targetX==null)targetX=initialTarget()
  if(!watch&&!state.last&&canAim()&&!blocked()){
    const rotate=Number([...pressed.values()].includes('aimL'))-Number([...pressed.values()].includes('aimR'))
    const lift=Number(held('raise'))-Number(held('lower'))
    if(angle!==90)facing=angle<90?1:-1
    if(aim){
      if(rotate)moveTarget(targetX-rotate*dt*480)
    }else if(lift){
      // Raising stops at vertical. Lower on the side we approached from.
      angle=90-facing*clamp(Math.abs(angle-90)-lift*dt*42,0,102)
    }else if(rotate)angle=clamp(angle+rotate*dt*52,-12,192)
    const change=aim?0:Number(held('more'))-Number(held('less'))
    if(change){power=clamp(power+change*dt*23,10,100);adjust=true}
    if(now-lastSent>48&&(!aim&&(rotate||lift)||change||Math.abs(angle-own().angle)>.12)||now-lastSent>150&&(holding||dir()))transmit()
  }
  if(state.turn?.stage==='escape'&&myTurn()&&dir()&&now-lastSent>150)transmit()
  const steps=clamp((now-received)*(state.turn?.slowUntil>state.tick ? .03 : .06),0,4),t=state.tick+steps
  const g={...state,players:state.players.map(src=>{
    const p={...src}
    if(src===focus()&&!watch&&!state.last&&canAim()){
      p.dir=dir();p.weapon=weapon;p.power=power;p.since=null
      if(holding)Object.assign(p,previewCharge(now))
      else if(pendingFire)p.power=pendingFire.power
      if(state.tick<0||state.turn)p.angle=angle
      else p.angle+=clamp(angle-p.angle,-2.5*steps,2.5*steps)
    }
    if(!p.dead&&state.tick>=0)for(let i=1;i<=steps;i++)steer(state,p)
    p.fired=state.events.findLast(e=>e.i===p.slot&&e.type==='fire')?.t
    return p
  }),shots:state.shots.map(b=>({...b,x:b.x+b.vx*steps/60,y:b.y+b.vy*steps/60}))}
  const p=g.players[focus().slot]
  const standings=ranked(g.players),place=standings.find(q=>q.slot===p.slot)
  p.rank=place.rank;p.total=place.total
  const alerts=hazards(g,p)
  if(alerts.length&&t-lastDanger>38){sound.cue('danger');lastDanger=t}
  const last=state.personal?.comparison
  const comparison=!aim&&!watch&&prefs.compare&&last&&t-last.t<600?last:null
  const followTurn=g.turn&&!watch&&!planning&&!myTurn()
  const cameraTank=followTurn?g.players[g.turn.slot]:p
  cam.update(g,cameraTank,mark,t,dt,prefs.reduced,comparison,!watch&&t<0,aim)
  showTarget(aim)
  const scope=$('scope'),pow=Math.round(charge(p,t))
  display('last',shotLine(comparison,p,pow,!!scope.offsetWidth))
  const v=cam.view,zoom=scope.offsetWidth>0
  const view=zoom?{x:v.x+clamp(p.x-v.x-190,0,v.w-380),y:v.y+clamp(p.y-v.y-103,0,v.h-152),w:380,h:152}:v
  const canvas=zoom?scope:field
  const hideAim=aim||!!g.turn&&(watch||followTurn||!canAim())
  const layout=hideAim?null:muzzleLayout(canvas,view,p,g.L,pow)
  art(g,p,t,{...prefs,watch,targeting:hideAim,ownSlot:own()?.slot,readout:layout?.bounds},alerts,comparison,v)
  if(zoom){
    const k=field.width/v.w,x=view.x-v.x,y=view.y-v.y
    scope.getContext('2d').drawImage(field,x*k,y*k,380*k,152*k,0,0,800,320)
  }
  muzzleStatus(canvas,layout)
  hud(p,t,pow,standings)
  if(t>0)sound.play(state.settings.map,state.end-t<=30*HZ)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(ws!==socket||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;watch=visitor=!!m.watch;notice('');reset(false);fresh=true}
    if(m.type==='error')notice(m.message,3000)
    if(m.type==='state')receive(m.state)
  }
  socket.onclose=({code})=>{
    if(stopped||ws!==socket)return
    if(code>=4001&&code<=4004)return notice(code===4002?'In einem anderen Tab aktiv.':'Raum geschlossen.')
    notice('Verbindung wird wiederhergestellt …')
    retry=setTimeout(connect,650)
  }
}
window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();sound.close()})
requestAnimationFrame(draw)
connect()

parent.PARTY?.tv?.(window,()=>state,(p,cut)=>{
  if(cut){follow=state.players.indexOf(p);cam.home();mark=null}
})
