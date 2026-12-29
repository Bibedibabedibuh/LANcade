import {registerRoomSettings} from '../room-settings.js'
import {gameReport,statistics} from '../ceremony.js'
import {botControls} from '../bot-controls.js'
import {lands,races,colors,troops,numberList,checkSetup,waveTicks,spells,unitStats,botLevels,fortStages,fortBuildTicks,goreLevels,killGold} from './kingdoms.js'
import {WarView} from './war-view.js'
import {CommandFeedback} from './command-feedback.js'
import {blueprint,fighter} from './arsenal.js'
import {champions} from './champions.js'
import {inventoryPanel} from './inventory.js'
import {shopOpen,shopCost,builderBusy} from './gear.js'
import {buildTimer,firstWave} from './production.js'
import {marchTable,marchKinds,marchLabel} from './march.js'
import {teamTotals,balancedLineup} from './lineup.js'
import {heroStats,nextLevel,points,rankLimit,skillText,thresholds,upgrades} from './hero-levels.js'
import {biome} from '../castle/art.js'
import {libraryIcon,resourceSymbols,commandSymbols,goodsSymbol} from '../castle/symbols.js'
import {gameAudio} from './war-audio.js'
import {healthColor} from '../castle/selection.js'

const $=id=>document.getElementById(id)
const text=(el,v)=>{if(el.textContent!==String(v))el.textContent=v}
const node=(tag,label='')=>{const el=document.createElement(tag);el.textContent=label;return el}
const tr=(de,en)=>document.documentElement.lang==='en'?en:de
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
const podium=gameReport('Castle Wars','result')
let room,state,ws,noticeTimer,finaleTimer,plot=0,confirmSale=false
let marchTimes
const sound=gameAudio()
const feedback=new CommandFeedback()
const send=m=>{
  if(room?.watch||ws?.readyState!==1)return
  const enemy=m.type==='hero'&&m.action==='attack'&&view.current.get(m.unit)
  const point=enemy?{x:enemy[3],y:enemy[4]}:m.action==='castle'?view.byId.get(m.to)?.gate:
    m.action==='move'?{x:m.x,y:m.y}:null
  m=feedback.begin(m,point,performance.now())
  if(!m)return
  if(m.seq)refreshFeedback()
  // Keep the ceremony's explicit round. Older servers ignore the extra field.
  ws.send(JSON.stringify({round:room?.round,...m}))
  sound.command(m,room,state)
}
const icon=(el,key)=>el.insertAdjacentHTML('afterbegin',libraryIcon(key,'resource'))
icon($('keepFocus'),resourceSymbols.castle)
icon($('gold').parentNode,resourceSymbols.gold)
const goldHint='25 Gold alle 15 s · '+killGold.unit+' pro Einheit · '+killGold.hero+' pro Held'
let goldTimer,earned=0
function showBounty(amount){
  clearTimeout(goldTimer)
  earned+=amount
  const badge=$('goldGain')
  badge.hidden=false
  text(badge,'+'+earned+' Gold')
  goldTimer=setTimeout(()=>{earned=0;badge.hidden=true},1600)
}
icon($('population').parentNode,1017)
icon($('status'),resourceSymbols.castle)
icon($('fortify'),commandSymbols.upgrade)
for(const [i,key] of [commandSymbols.build,213,1112,resourceSymbols.castle].entries())icon($('warTabs').children[i],key)
for(const [id,key] of [['heroFocus',commandSymbols.move],['heroStop',commandSymbols.stop],['heroHome',resourceSymbols.castle]])icon($(id),key)
const name=i=>room.seats[i]?.name||'Bot '+(i+1)
function notice(msg){
  text($('notice'),msg)
  $('notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$('notice').hidden=true,3600)
}
const view=new WarView($('world'),$('mini'),to=>{
  if(!state||room.watch)return
  if(!$('magicPanel').hidden){
    if(!state.forts.some(f=>f.id===to&&f.hp))return
    $('redirect').value=to
    magic(state.players[room.side])
    return
  }
  send({type:'target',to})
})
view.captureError=()=>notice('Mausbindung ist hier nicht verfügbar.')
view.feedback=feedback
function refreshFeedback(){
  const {ward,skill}=feedback
  $('ward').classList.toggle('awaiting',!!ward?.pending)
  $('heroCast').classList.toggle('awaiting',!!skill?.pending)
  $('heroCast').classList.toggle('invalid',!!skill?.error)
  $('skillError').hidden=!skill?.error
  text($('skillError'),skill?.error??'')
  const receipt=$('wardReply')
  receipt.hidden=!ward
  if(!ward)return
  receipt.dataset.tone=ward.pending?'pending':ward.error?'error':'success'
  text(receipt,ward.pending?tr('Schutz angefordert …','Requesting protection …'):
    ward.blocked?tr('Schon geschützt · Zauber frei','Already protected · Spell available'):
    ward.error||tr('✓ Du schützt Burg ','✓ You protect castle ')+(ward.to+1))
}
function clearFeedback(){
  feedback.reset()
  refreshFeedback()
  $('fortEffects').hidden=true
}
function commandResult(m){
  const key=feedback.receive(m,performance.now())
  if(!key)return
  if(key==='route'&&m.message)notice(m.message)
  refreshFeedback()
  if(key==='ward'||key==='skill'&&m.message){
    setTimeout(()=>{
      if(feedback[key]?.seq!==m.seq)return
      feedback[key]=null
      refreshFeedback()
    },key==='ward'?2000:1800)
  }
}
view.onTilt=angle=>notice(angle==null?'3D benötigt WebGL 2. Die Draufsicht bleibt aktiv.':angle?'Kameraneigung · '+angle+'°':'Draufsicht')
const command=(action,args={})=>send({type:'hero',action,...args})
const inventory=inventoryPanel(command)
let preferredShop=null
view.visitShop=id=>{
  if(room.watch||!state?.players[room.side].hero)return
  showTab('heroPanel')
  preferredShop=id
  heroPage(false,true)
}
const shopButtons=[$('buildShop'),$('inventoryBuildShop')].map(button=>{
  icon(button,commandSymbols.shop)
  const body=node('span'),title=node('strong'),hint=node('small'),meter=node('span')
  meter.className='plot-meter build'
  body.append(title,hint,meter)
  button.append(body)
  button.onclick=()=>{
    const p=state.players[room.side]
    if(shopOpen(state.forts.find(f=>f.id===p.castle),state.tick))view.visitShop(p.castle)
    else send({type:'shop'})
  }
  return {button,title,hint,meter}
})
$('fortify').onclick=()=>send({type:'fortify',level:+$('fortify').dataset.level})
function fortPanel(p,home,busy){
  const action=$('fortify'),timer=$('fortTimer'),next=fortStages[home.level]
  const stage=fortStages[home.level-1]
  action.dataset.level=home.level+1
  action.disabled=!next||!!home.expansion||busy||p.gold<next.cost
  const build=buildTimer(home.expansion,state.tick,fortBuildTicks)
  timer.hidden=!build
  $('fortBonus').hidden=!!build
  if(build){
    text($('fortAction'),next.name+' im Bau')
    text(timer,'Ausbau '+build.seconds+' s')
    timer.style.setProperty('--done',build.progress*100+'%')
    return
  }
  text($('fortAction'),next?'Zur '+next.name+' · '+next.cost+' Gold':'Zitadelle · Höchststufe')
  const bonus=next?(next.hp-stage.hp)*view.byId.get(home.id).owners.length:0
  text($('fortBonus'),next?'+'+bonus+' LP · +'+(next.damage-stage.damage)+' Abwehr · '+fortBuildTicks/10+' s':
    home.max+' LP · '+stage.damage+' Schaden pro Schuss')
}
function shopPanel(p,home,busy){
  const timer=buildTimer(home.shop,state.tick),ready=shopOpen(home,state.tick)
  for(const {button,title,hint,meter} of shopButtons){
    button.hidden=ready&&button.id==='inventoryBuildShop'
    button.disabled=ready?!p.hero:!!timer||busy||p.gold<shopCost
    text(title,ready?(p.hero?'Zum Händler':'Händler bereit'):timer?'Händler im Bau':'Händler bauen · '+shopCost+' Gold')
    hint.hidden=!!timer
    text(hint,ready?'Ausrüstung für Helden':'Pro Burg · eigener Bauplatz')
    meter.hidden=!timer
    if(timer){
      text(meter,'Bau '+timer.seconds+' s')
      meter.style.setProperty('--done',timer.progress*100+'%')
    }
  }
}
view.selectHero=()=>{showTab('heroPanel');sound.selectHero(state.players[room.side])}
view.heroOrder=(point,fort,enemy)=>{
  if(!view.ownHero())return
  if(enemy)command('attack',{unit:enemy[0]})
  else if(fort)command('castle',{to:fort.id})
  else command('move',point)
}
$('heroFocus').onclick=()=>{
  const h=view.ownHero()
  if(h)view.focus({x:h[3],y:h[4]})
}
$('heroStop').onclick=()=>command('stop')
$('heroHome').onclick=()=>command('castle',{to:room.slots[room.side].castle})
$('heroCast').onclick=()=>command('skill')
function heroPage(ranks,shop=false){
  if((ranks||shop||!view.heroMode)&&feedback.skill){
    feedback.skill=null
    refreshFeedback()
  }
  $('heroOrders').hidden=$('heroHelp').hidden=ranks||shop
  $('heroRanks').hidden=$('xpHelp').hidden=!ranks
  $('inventory').hidden=!shop
  $('heroXP').hidden=$('heroProfile').hidden=shop
  $('heroOrdersTab').ariaPressed=String(!ranks&&!shop)
  $('heroRanksTab').ariaPressed=String(ranks)
  $('inventoryTab').ariaPressed=String(shop)
  if(!shop)preferredShop=null
  else if(state?.players[room.side].hero)heroPanel(state.players[room.side])
  $('scrollPanel').scrollTop=0
}
$('heroOrdersTab').onclick=()=>heroPage(false)
$('heroRanksTab').onclick=()=>heroPage(true)
$('inventoryTab').onclick=()=>heroPage(false,true)
for(let branch=0;branch<3;branch++){
  const b=node('button')
  b.append(node('b'),node('small'),node('span'))
  b.onclick=()=>command('specialize',{branch})
  $('rankChoices').append(b)
}
function progress(hero){
  const available=points(hero),next=nextLevel(hero)
  const bar=$('heroXPBar')
  text($('heroLevel'),'Stufe '+hero.level)
  text($('heroXPText'),next?hero.xp+' / '+next+' EP':'Maximum · '+hero.xp+' EP')
  bar.max=next??thresholds.at(-1)
  bar.value=hero.xp
  text($('heroRanksTab'),available?'Ausbau · +'+available:'Ausbau')
  $('heroRanksTab').classList.toggle('available',available>0)
  text($('rankPoints'),available===1?'1 Punkt verfügbar':available?available+' Punkte verfügbar':next?'Nächster Punkt in '+(next-hero.xp)+' EP':'Alle Punkte vergeben')
  const key=[hero.kind,hero.level,...hero.ranks,...hero.inventory.slice(0,3)].join()
  if($('rankChoices').dataset.key===key)return
  $('rankChoices').dataset.key=key
  const spec=champions[hero.kind],stats=heroStats(hero)
  text($('rankTitle'),spec.skill)
  text($('heroInfo'),skillText(hero)+' Abklingzeit '+stats.cooldown/10+' s.')
  text($('heroStats'),stats.damage+' Schaden · '+spec.range+' Reichweite')
  $('heroBar').max=stats.max
  for(const [i,choice] of upgrades(hero).entries()){
    const b=$('rankChoices').children[i]
    b.disabled=!available||choice.next==null
    text(b.children[0],choice.label)
    text(b.children[1],choice.rank+' / '+rankLimit)
    text(b.children[2],choice.current+(choice.next==null?' · Maximum':' → '+choice.next))
  }
}
function portrait(cv,kind,team){
  cv.width=cv.height=76
  const c=cv.getContext('2d')
  c.imageSmoothingEnabled=false
  fighter(c,champions[kind].row,0,.8,38,61,73,colors[team],kind)
}
function heroChoices(p){
  $('heroChoices').replaceChildren()
  $('heroPortrait').dataset.kind=''
  champions.forEach((s,kind)=>{
    if(s.race!==p.race)return
    const b=node('button'),cv=node('canvas'),desc=node('span')
    portrait(cv,kind,p.team)
    desc.append(node('strong',s.name+' · '+s.role),node('b',s.skill),node('small',s.info))
    b.append(cv,desc)
    b.onclick=()=>command('recruit',{kind})
    b.title=s.max+' LP · '+s.damage+' Schaden · '+s.range+' Reichweite'
    $('heroChoices').append(b)
  })
}
function heroPanel(p){
  const hero=p.hero,h=view.ownHero(),tick=state.tick
  $('heroChoices').hidden=!!hero
  $('heroCard').hidden=!hero
  const available=hero?points(hero):0
  $('heroTab').classList.toggle('available',!!p.heroUnlocked&&!hero||available>0)
  text($('heroLabel'),available?'Held +'+available:'Held')
  for(const btn of $('heroChoices').children)btn.disabled=!p.heroUnlocked
  if(!hero){
    text($('heroGuide'),p.heroUnlocked?'Wähle einen Helden für diese Runde. Die Wahl ist kostenlos und endgültig.':'Baue ein eigenes Gebäude auf Stufe II aus, um einen Helden freizuschalten.')
    return
  }
  const s=champions[hero.kind],cd=hero.ready-tick
  if($('heroPortrait').dataset.kind!==String(hero.kind)){
    portrait($('heroPortrait'),hero.kind,p.team)
    $('heroPortrait').dataset.kind=hero.kind
    text($('heroName'),s.name+' · '+s.role)
    text($('heroSkill'),s.skill)
  }
  progress(hero)
  if(!$('inventory').hidden){
    const open=state.forts.filter(f=>view.byId.get(f.id).team===p.team&&shopOpen(f,tick))
    const target=open.find(f=>f.id===preferredShop)??open.find(f=>f.id===p.castle)??open[0]
    inventory.update(p,h,tick,target?.id??null)
  }
  text($('heroHealth'),(h?.[8]||0)+' / '+$('heroBar').max+' LP')
  $('heroBar').value=h?.[8]||0
  const waiting=feedback.route?.pending&&performance.now()-feedback.route.since>=350
  text($('heroGuide'),!h?'Rückkehr zur Burg in '+seconds(Math.max(tick,hero.spawn),tick):
    !$('inventory').hidden?s.name+' · '+h[8]+' / '+h[12]+' LP':
    waiting?tr('Warte auf Bestätigung …','Awaiting confirmation …'):
    hero.foe!=null?'Verfolgt einen Gegner':hero.fort!=null?'Angriff auf Burg '+(hero.fort+1):hero.goal?'Unterwegs zum Ziel':'Hält die Stellung')
  for(const id of ['heroStop','heroHome','heroFocus'])$(id).disabled=!h
  $('heroCast').disabled=!h||cd>0
  cooldown('heroCast',hero.ready,tick,heroStats(hero).cooldown)
  text($('heroCast'),cd>0?'Bereit in '+seconds(hero.ready,tick):'Fähigkeit einsetzen')
}
const options=(el,names,offset=0)=>el.replaceChildren(...names.map((n,i)=>new Option(n,i+offset)))
options($('size'),numberList(11).map(i=>i+2),2)
options($('land'),lands)
options($('gore'),goreLevels)
$('gore').onchange=e=>send({type:'gore',value:+e.target.value})
$('land').onchange=e=>send({type:'land',value:+e.target.value})
$('duration').onchange=e=>send({type:'duration',value:+e.target.value})
$('grouped').onchange=e=>send({type:'grouped',value:!!+e.target.value})
$('size').onchange=e=>send({type:'size',count:+e.target.value})
const chooseMode=mode=>send({type:'mode',mode,teams:+$('teams').value})
for(const button of $('warModes').children)button.onclick=()=>chooseMode(button.dataset.layout)
$('teams').onchange=()=>chooseMode(room.mode)

registerRoomSettings('thronewars',{
  defaults:()=>({layout:'shared',teamCount:2,speed:1}),
  read:()=>({layout:room?.mode,teamCount:room?.teams,speed:room?.speed}),
  apply(values){
    if(['shared','single','ffa'].includes(values.layout)){
      const teams=Math.min(room.seats.length,values.teamCount??room.teams)
      if(values.layout!==room.mode||teams!==room.teams)send({type:'mode',mode:values.layout,teams})
    }
    if([1,2].includes(values.speed)&&values.speed!==room.speed)send({type:'speed',speed:values.speed})
  }
})
const playerRace=$('playerRace')
options(playerRace,races)
playerRace.onchange=()=>send({type:'assign',index:room.side,key:'race',value:+playerRace.value})

function showBalance(){
  const {slots,seats,shared,host,watch,revision}=room
  const totals=teamTotals(slots),plan=balancedLineup(slots,seats,shared)
  const review=$('reviewBalance'),preview=$('balancePreview')
  const allowed=host&&!watch&&!!plan
  $('teamBalance').hidden=!!checkSetup(slots)
  const solo=totals.length===slots.length
  const table=$('teamTotals')
  const headers=['Team',tr('Plätze','Seats'),tr('Burgen','Castles'),tr('Start-LP','Start HP')]
  headers.forEach((value,i)=>text(table.tHead.rows[0].cells[i],value))
  table.ariaLabel=tr('Aktuelle Aufstellung','Current lineup')
  table.tBodies[0].replaceChildren(...(solo?totals.slice(0,1):totals).map(t=>{
    const row=node('tr'),team=node('th',solo?tr('Je Team','Per team'):'Team '+(t.team+1))
    team.scope='row'
    if(!solo)row.style.setProperty('--team',colors[t.team])
    row.append(team,node('td',t.places),node('td',t.forts.size),node('td',t.hp))
    return row
  }))
  $('balanceHint').hidden=!plan&&!(solo&&slots.length>=6)
  text($('balanceWarning'),plan?tr('Ungleiche Teams','Uneven teams'):tr('Frühes Ausscheiden möglich','Early elimination possible'))
  text($('balanceReason'),plan?tr('Mehr Plätze bringen mehr Gold und Bauplätze.','More seats mean more gold and building slots.'):
    tr('Mit zwei Gruppenburgen spielen alle bis zum Schluss.','With two shared castles everyone plays to the end.'))
  preview.hidden=true
  review.hidden=review.disabled=!allowed
  $('applyBalance').disabled=!allowed
  text(review,tr('Ausgleich ansehen','Preview balance'))
  text($('balanceTitle'),tr('Vorgeschlagener Ausgleich','Proposed balance'))
  text($('balanceReset'),tr('Danach müssen alle erneut „Bereit“ wählen.','Everyone must select “Ready” again afterwards.'))
  text($('applyBalance').querySelector('span'),tr('Übernehmen','Apply'))
  text($('cancelBalance'),tr('Abbrechen','Cancel'))
  if(!allowed)return
  review.onclick=()=>{
    const changes=plan.flatMap((s,i)=>{
      if(slots[i]?.team===s.team)return []
      const change=node('li'),from=node('span'),to=node('span'),arrow=node('span','→')
      const source=slots[i]?'T'+(slots[i].team+1):tr(botLevels[s.difficulty],['Easy','Medium','Hard'][s.difficulty])
      from.append(node('b',slots[i]?name(i):'+ Bot '+(i+1)),node('span',' · '+source))
      to.append(node('b','Team '+(s.team+1)),node('span',tr(' · Burg ',' · Castle ')+(s.castle+1)))
      change.append(from,arrow,to)
      return [change]
    })
    const after=teamTotals(plan)
    const size=after[0].places
    text($('balanceResult'),after.length===2?size+tr(' gegen ',' vs ')+size:
      after.length+tr(' Teams à ',' teams of ')+size)
    $('balanceChanges').replaceChildren(...changes)
    preview.hidden=false
    review.hidden=true
    preview.focus({preventScroll:true})
    preview.scrollIntoView({block:'nearest'})
  }
  $('cancelBalance').onclick=()=>{preview.hidden=true;review.hidden=false;review.focus()}
  $('applyBalance').onclick=()=>send({type:'balance',revision})
}

function assignments(){
  const {slots,seats,host,watch,side}=room
  const size=seats.length,humans=seats.filter(Boolean).length
  $('playerRaceSetting').hidden=watch||!seats[side]
  playerRace.disabled=watch||!seats[side]
  if(slots[side])playerRace.value=slots[side].race
  const error=checkSetup(slots)
  showBalance()
  text($('seed'),lands[room.options.land]+' · '+view.map.castles.length+' Burgen · '+new Set(slots.map(s=>s.team)).size+' Teams')
  $('composition').replaceChildren(node('b',error||$('seed').textContent),
    node('span','B = Burg · T = Team · '+(room.options.grouped?'Verbündete zusammen':'Freie Verteilung')+' · '+room.options.duration/60+' Min. · '+room.speed+'×'))
  $('size').value=size
  for(const opt of $('size').options)opt.disabled=+opt.value<humans
  if($('teams').options.length!==size-1)options($('teams'),numberList(size-1).map(i=>i+2),2)
  $('teams').value=room.teams
  for(const button of $('warModes').children){
    button.disabled=!host
    button.ariaPressed=String(button.dataset.layout===room.mode)
  }
  const manual=room.mode==='custom',solo=room.mode==='ffa'
  $('teams').disabled=!host||solo||manual
  $('teams').closest('.row').hidden=solo||manual
  text($('layoutInfo'),manual?'Individuelle Aufstellung · Ein Modus verteilt die Plätze neu.':
    solo?'Jeder spielt allein mit eigener Burg.':room.shared?'Eine gemeinsame Burg pro Team.':'Jeder Spieler im Team hat eine eigene Burg.')
  $('duration').value=room.options.duration
  $('land').value=room.options.land
  $('gore').value=room.options.gore
  $('grouped').value=+room.options.grouped
  for(const id of ['size','duration','land','grouped','gore'])$(id).disabled=!host
  botControls($('botControls'),{host,count:size-humans,limit:12-humans,min:humans===1?1:0,onChange:action=>send({type:'bot',action})})
  text($('guide'),error||'')
  $('guide').dataset.invalid=!!error
  const offset=$('seats').closest('.room-content')?.scrollTop
  $('seats').replaceChildren(...slots.map((s,i)=>{
    const row=node('div')
    row.className='seat'
    if(seats[i])row.dataset.roomPlayer=seats[i].id
    row.style.setProperty('--team',colors[s.team])
    const heading=node('b',name(i)+(side===i&&!watch?' · Du':''))
    if(seats[i])parent.PARTY.portrait(heading,seats[i].id)
    row.append(heading)
    if(!seats[i]){
      const input=node('select')
      options(input,botLevels)
      input.value=s.difficulty??1
      input.dataset.key='difficulty'
      input.ariaLabel='Schwierigkeit für '+name(i)
      input.title='Schwierigkeit · Leicht reagiert langsamer, Schwer passt den Bau an die Gegner an.'
      input.disabled=!host||watch
      input.onchange=()=>send({type:'assign',index:i,key:'difficulty',value:+input.value})
      row.append(input)
    }
    for(const [key,title,values] of [['race','Volk',races],['team','Team',numberList(12).map(j=>'Team '+(j+1))],['castle','Burg',numberList(12).map(j=>'Burg '+(j+1))]]){
      const input=node('select')
      options(input,values)
      input.value=s[key]
      input.dataset.key=key
      input.ariaLabel=title+' für '+name(i)
      input.disabled=watch||!host||key==='race'&&i===side
      input.onchange=()=>send({type:'assign',index:i,key,value:+input.value})
      row.append(input)
    }
    return row
  }))
  if(offset)$('seats').closest('.room-content').scrollTop=offset
}
function setup(){
  const waiting=room.phase==='setup'
  document.body.id=waiting?'':'match'
  document.body.classList.toggle('sidebar',!waiting)
  document.body.classList.toggle('setup',waiting)
  $('setup').hidden=!waiting;$('battle').hidden=waiting
  $('admin').hidden=!waiting||!room.host
  $('reroll').hidden=$('speed').disabled=!room.host
  $('controls').hidden=waiting||!room.host
  $('orders').hidden=$('warTabs').hidden=$('economy').hidden=room.watch
  $('burgList').querySelector('small').hidden=$('wave').hidden=room.watch
  $('navHome').hidden=waiting||room.watch
  view.captureMode(!waiting)
  view.load(room)
  text($('speed'),'Tempo '+room.speed+'×')
  text($('rate'),room.speed===1?'':'2×')
  if(waiting){
    clearFeedback()
    clearTimeout(goldTimer)
    earned=0;$('goldGain').hidden=true
    clearTimeout(finaleTimer)
    finaleTimer=null
    sound.setup()
    $('treasure').hidden=true
    $('treasureReward').hidden=true
    $('forecast').hidden=true
    state=null;plot=0;confirmSale=false
    inventory.reset()
    $('redirect').replaceChildren()
    view.update(null);view.fit();showTab('play')
    podium.stop();$('notice').hidden=true;$('cancel').click()
    assignments()
    return
  }
  if(!state){view.home();showTab(room.watch?'burgList':'play')}
  const p=room.slots[room.side]
  marchTimes=room.watch?null:marchTable(view.map,room.side,p)
  heroChoices(p)
  const targets=[],buttons=[]
  for(const f of view.map.castles){
    const type=p.castle===f.id?tr('Verteidigen','Defend'):f.team===p.team?tr('Unterstützen','Support'):tr('Angreifen','Attack')
    const option=new Option(tr('Burg ','Castle ')+(f.id+1),f.id)
    option.dataset.base=option.text
    option.dataset.action=type+'\u00a0·\u00a0T'+(f.team+1)
    targets.push(option)
    const b=node('button')
    b.style.setProperty('--team',colors[f.team])
    b.title=f.owners.map(name).join(', ')
    b.append(node('span','B'+(f.id+1)+' · T'+(f.team+1)+' · '+b.title),node('b'))
    b.onclick=()=>view.focus(f)
    buttons.push(b)
  }
  $('standings').replaceChildren(...buttons)
  if(!state){
    $('redirect').replaceChildren()
    for(const f of view.map.castles){
      const label='Burg '+(f.id+1)+' · '+(f.id===p.castle?'Eigene Burg':'Team '+(f.team+1))
      $('redirect').add(new Option(label,f.id))
    }
    $('redirect').value=p.castle
  }
  $('destination').replaceChildren(...targets)
  $('blueprints').replaceChildren(...troops.map((spec,kind)=>{
    const row=node('div'),b=node('button'),cv=node('canvas')
    b.className='build'
    if(kind===0)b.classList.add('recommended')
    b.ariaLabel=spec.house[p.race]+' bauen · '+spec.name[p.race]+' · '+spec.cost+' Gold'
    blueprint(cv,kind,p.race,biome(room.options.land),colors[p.team])
    const label=node('span')
    label.append(node('strong',spec.house[p.race]),node('small',spec.name[p.race]))
    b.append(cv,label,node('b',spec.cost))
    b.title=spec.ability[p.race]+' · '+spec.info[p.race]
    const basic=unitStats(kind,p.race,1)
    b.onclick=()=>send({type:'build',kind,plot})
    const more=node('button','i'),details=node('p',b.title+' '+basic.max+' LP · '+basic.damage+' Schaden · '+basic.range+' Reichweite')
    more.ariaLabel='Fähigkeit von '+spec.name[p.race]
    more.ariaExpanded='false'
    details.hidden=true
    more.onclick=()=>{
      details.hidden=!details.hidden
      more.ariaExpanded=String(!details.hidden)
    }
    row.append(more,b,details)
    return row
  }))
}
function showTab(id){
  view.heroMode=id==='heroPanel'
  view.magicMode=id==='magicPanel'
  heroPage(false)
  for(const tab of $('warTabs').children){
    const target=tab.getAttribute('aria-controls')
    tab.ariaPressed=String(target===id)
    $(target).hidden=target!==id
  }
  $('scrollPanel').scrollTop=0
  confirmSale=false
}
view.clearHero=()=>showTab('play')
for(const tab of $('warTabs').children)tab.onclick=()=>{
  if(tab.id==='heroTab')view.selectHero()
  else showTab(tab.getAttribute('aria-controls'))
}
const seconds=(until,now)=>Math.ceil((until-now)/10)+' s'
for(const [id,s] of Object.entries(spells))$(id).title=s.info+' · '+s.cooldown/10+' s Abklingzeit'
icon($('courier'),commandSymbols.move)
icon($('ward'),60)
icon($('wardState'),60)
icon($('exhaustState'),112)
icon($('rush'),130)
icon($('exhaust'),112)
$('rush').onclick=()=>send({type:'spell',spell:'rush'})
$('exhaust').onclick=()=>send({type:'spell',spell:'exhaust',to:+$('redirect').value})
$('upgrade').onclick=()=>{confirmSale=false;send({type:'upgrade',plot})}
$('courier').onclick=()=>send({type:'spell',spell:'courier',to:+$('redirect').value})
$('ward').onclick=()=>send({type:'spell',spell:'ward',to:state.players[room.side].castle})
$('redirect').onchange=()=>magic(state.players[room.side])
function cooldown(id,until,tick,duration=spells[id].cooldown){
  const el=$(id),left=until-tick
  el.classList.toggle('cooling',left>0)
  if(left>0)el.style.setProperty('--charged',Math.max(0,100-100*left/duration).toFixed(2)+'%')
}
function magic(p){
  const {tick,forts,units}=state
  const target=$('redirect'),courier=$('courier'),ward=$('ward')
  const home=forts.find(f=>f.id===p.castle)
  for(const option of target.options)option.disabled=!forts.find(f=>f.id===+option.value)?.hp
  if(target.selectedOptions[0]?.disabled)target.value=''
  const inactive=room.watch||!home.hp||!!state.order
  target.disabled=inactive
  let marching=0,eligible=0,swift=0
  for(const u of units)if(u[1]===p.id&&u[13]){
    marching++
    if(!u[19])swift++
    if(u[9]!==+target.value)eligible++
  }
  const cd=p.cooldowns.courier,ready=Math.max(p.cooldowns.ward,home.wardReady)
  courier.disabled=inactive||cd>tick||!eligible||target.value===''
  view.courierTarget=courier.disabled?null:+target.value
  text($('courierPreview'),tr('Nur freie Marschierende. Flagge, Wachen, Kämpfende und Held bleiben unverändert.',
    'Only free marchers. Flag, guards, combatants and hero stay unchanged.'))
  text(courier.querySelector('small'),cd>tick?'Bereit in '+seconds(cd,tick):
    !marching?'Keine Truppen unterwegs':target.value===''?'Zielburg wählen':
    !eligible?'Schon auf dem Weg':eligible===1?'1 Einheit umlenken':eligible+' Einheiten umlenken')
  ward.disabled=inactive||ready>tick
  const rush=$('rush'),exhaust=$('exhaust')
  const foe=target.value!==''&&view.byId.get(+target.value)?.team!==p.team&&forts.find(f=>f.id===+target.value)
  const fatigue=Math.max(p.cooldowns.exhaust,foe?.exhaustReady??0)
  cooldown('courier',cd,tick)
  cooldown('ward',ready,tick)
  cooldown('rush',p.cooldowns.rush,tick)
  cooldown('exhaust',fatigue,tick)
  rush.disabled=inactive||p.cooldowns.rush>tick||!swift
  text(rush.querySelector('small'),p.cooldowns.rush>tick?'Bereit in '+seconds(p.cooldowns.rush,tick):
    swift?'+20 % Tempo · 8 s':'Keine freien Truppen')
  exhaust.disabled=inactive||!foe||fatigue>tick
  text(exhaust.querySelector('small'),foe?.exhaustUntil>tick?'Nachschub markiert · '+seconds(foe.exhaustUntil,tick):
    p.cooldowns.exhaust>tick?'Bereit in '+seconds(p.cooldowns.exhaust,tick):!foe?'Feindliche Burg wählen':
    fatigue>tick?'Immun · '+seconds(fatigue,tick):'Nachschub −20 % · 6 s')
  text(ward.querySelector('small'),home.shield>tick?'Geschützt · '+seconds(home.shield,tick):
    ready>tick?'Bereit in '+seconds(ready,tick):'Eigene Burg · −50 % für 10 s')
}
$('plots').replaceChildren(...numberList(4).map(i=>{
  const b=node('button')
  b.append(node('span'))
  for(const key of ['build','unit']){
    const meter=node('span')
    meter.className='plot-meter '+key
    meter.hidden=true
    b.append(meter)
  }
  b.onclick=()=>{plot=i;confirmSale=false;sound.selectPlot(state.players[room.side],i);panel()}
  return b
}))
$('sell').onclick=()=>{
  if(confirmSale){send({type:'sell',plot});confirmSale=false}
  else confirmSale=true
  panel()
}
$('destination').onchange=e=>send({type:'target',to:+e.target.value})
function flagPreview(to,kinds){
  if(!state||room.watch)return
  const p=state.players[room.side],guards=state.reserves?.length??0
  const marches=state.units.filter(u=>u[1]===p.id&&u[13]).length
  const home=to===p.castle,same=to===p.target
  const gate=home?tr('Wachen bleiben','Guards stay'):same?tr('Ziel aktiv','Already set'):
    guards+(guards===1?tr(' Wache startet',' guard leaves'):tr(' Wachen starten',' guards leave'))
  const reserve=guards===1?tr('1 freie Wache','1 free guard'):guards+tr(' freie Wachen',' free guards')
  const eta=to==null?'':marchLabel(marchTimes.get(to),kinds??marchKinds(p,state),room.speed)
  const label=to==null?(guards?tr('Nachschub + ','Recruits + ')+reserve:tr('Flagge für neue Einheiten','Flag for new recruits')):
    tr('Burg ','Castle ')+(to+1)+(eta?' · '+eta:'')+' · '+(home||same||guards?gate:tr('nur Nachschub','recruits only'))
  text($('flagPreview'),label+(marches?' · '+marches+tr(' weiter auf Kurs',' keep marching'):''))
}
view.previewFlag=flagPreview
$('locate').onclick=()=>view.focus(view.byId.get(+ $('destination').value))
function buildingTip(p,chosen,busy,counter){
  const buildings=p.plots.filter(Boolean)
  if(counter){
    const house=troops[0].house[p.race]
    return tr('Ritter oder Oger im Anmarsch. Baue eine zweite '+house+' und sammle Wachen am Tor.',
      'Heavy troops incoming. Build a second '+(p.race?'war hut':'barracks')+' and gather guards at the gate.')
  }
  if(p.target===p.castle&&state.units.some(u=>u[1]===p.id&&u[10]!==5&&u[9]===p.castle)){
    return 'Wähle ein Marschziel oder klicke mit rechts auf eine andere Burg. Freie Wachen am Tor rücken sofort aus.'
  }
  if(!buildings.length&&p.gold>=troops[0].cost){
    return 'Das Ziel ist gewählt. Rechtsklick auf eine andere Burg ändert es.'
  }
  if(busy)return 'Erst nach dem Bau beginnt die Ausbildung. Sie dauert 15 Sekunden pro Einheit.'
  if(chosen){
    if(chosen.level===2)return 'Das Gebäude ist voll ausgebaut. Es schickt bis zu drei Einheiten gleichzeitig ins Feld.'
    return p.heroUnlocked?'Stufe II stärkt alle neuen Einheiten aus diesem Gebäude.':'Mit Stufe II werden deine Truppen stärker und du kannst einen Helden wählen.'
  }
  if(p.gold<troops[0].cost)return goldHint
  if(buildings.length===1){
    const support=troops[buildings[0].kind===1?0:1]
    return 'Tipp für die nächste Einheit · '+support.house[p.race]+' für '+support.name[p.race]+'. Für den Ausbau wählst du dein erstes Gebäude.'
  }
  return 'Wähle einen freien Platz zum Bauen oder ein Gebäude zum Ausbauen.'
}
let rewardTimer
function showReward(reward){
  const panel=$('treasureReward'),potion=reward==='potion'
  panel.querySelector('i')?.remove()
  icon(panel,potion?goodsSymbol(0):resourceSymbols.gold)
  text(panel.querySelector('strong'),potion?'+1 Heiltrank im Rucksack':'+'+reward+' Gold')
  panel.hidden=false
  clearTimeout(rewardTimer)
  rewardTimer=setTimeout(()=>panel.hidden=true,6000)
}
$('treasure').onclick=()=>{
  if(!state?.chest)return
  if(view.ownHero()&&!room.watch)showTab('heroPanel')
  view.focus(state.chest)
}
function panel(){
  const me=room.side,p=state.players[me],own=state.forts.find(f=>f.id===p.castle)
  const {tick}=state
  const protectedHome=own.shield>tick,marked=own.exhaustUntil>tick
  $('fortEffects').hidden=room.watch||!own.hp||!!state.order||!protectedHome&&!marked
  $('wardState').hidden=!protectedHome
  $('exhaustState').hidden=!marked
  const prefix=tr('Burg ','Castle ')+(own.id+1)+' · '
  if(protectedHome)text($('wardState').lastElementChild,prefix+tr('Schutz ','Protection ')+seconds(own.shield,tick))
  if(marked)text($('exhaustState').lastElementChild,prefix+tr('Erschöpfung ','Exhaustion ')+seconds(own.exhaustUntil,tick)+
    tr('\nNächster Nachschub langsamer','\nNext reinforcements slowed'))
  const chest=state.chest
  $('treasure').hidden=!chest||!!state.order
  if(chest)text($('treasure').querySelector('small'),tick<chest.at?'Erscheint in '+seconds(chest.at,tick):'Fundort zeigen · '+seconds(chest.expires,tick))
  text($('timer'),clock(Math.ceil((state.end-tick)/10)))
  text($('wave'),'Gold in '+Math.ceil((waveTicks-tick%waveTicks)/10)+' s')
  if(room.watch){
    if($('burgList').hidden)showTab('burgList')
    $('forecast').hidden=true
    $('status').hidden=true
    text($('flag'),tr('Zuschauen · Burg zum Anzeigen wählen','Spectating · Select a castle to view'))
    updateStandings()
    return
  }
  $('status').hidden=false
  text($('gold'),p.gold+' Gold')
  $('purse').title=goldHint+' · Im Kampf verdient: '+p.bounty+' Gold'
  text($('population'),state.units.filter(u=>u[1]===me&&u[10]!==5).length+'/12 Truppen')
  const stage=fortStages[own.level-1].name
  text($('myKeep'),stage+' '+(p.castle+1)+' · Team '+(p.team+1))
  $('myKeep').style.color=colors[p.team]
  text($('health'),own.hp?own.hp+' / '+own.max+' LP':'Gefallen')
  text($('keepLife'),stage+' '+(p.castle+1)+' · '+own.hp)
  const setLife=(el,f)=>{
    const fraction=f.hp/f.max
    el.style.setProperty('--life',fraction*100+'%')
    el.style.setProperty('--fill',healthColor(fraction,1))
  }
  setLife($('health'),own)
  const target=state.forts.find(f=>f.id===p.target)
  $('forecast').hidden=!own.hp||!target||!!state.order
  if(!$('forecast').hidden){
    const ally=view.byId.get(target.id).team===p.team
    text($('targetName'),(p.target===p.castle?'Verteidigen':ally?'Unterstützen':'Angreifen')+' · '+fortStages[target.level-1].name+' '+(target.id+1))
    text($('targetLife'),target.hp+' / '+target.max+' LP')
    setLife($('targetLife'),target)
  }
  const inactive=!own.hp
  for(const tab of $('warTabs').children)tab.disabled=inactive&&tab.getAttribute('aria-controls')!=='burgList'
  if(inactive&&$('burgList').hidden)showTab('burgList')
  $('destination').disabled=inactive
  $('flagPreview').hidden=inactive
  const kinds=marchKinds(p,state)
  if(!inactive)flagPreview(view.hoverFort,kinds)
  const busy=builderBusy(p,own,tick)
  fortPanel(p,own,busy)
  shopPanel(p,own,busy)
  const opening=!p.plots.some(Boolean)&&!p.heroUnlocked
  $('plots').hidden=opening
  const wave=!inactive&&!state.order&&globalThis.lcPersonal?.firstWave!==false&&firstWave(p,tick,state.end,room.speed)
  $('firstBuild').hidden=!wave
  if(wave){
    const starter=troops[0].house[p.race]
    text($('firstChoice'),wave.plot==null?
      (busy||p.gold<troops[0].cost?tr('Erste Einheit','First unit'):tr('Zum Start „'+starter+'“ anklicken.','Start with '+starter+'.')):
      troops[p.plots[wave.plot].kind].name[p.race]+' · '+(p.target===p.castle?tr('Wache','Guard'):tr('Burg ','Castle ')+(p.target+1)))
    text($('firstTiming'),wave.status||wave.timing+(wave.plot==null?' → '+tr('Burg ','Castle ')+(p.target+1):''))
  }
  $('heroTab').hidden=opening&&!view.heroMode
  p.plots.forEach((b,i)=>{
    const btn=$('plots').children[i]
    btn.ariaPressed=String(i===plot)
    const title=!b?'Frei':troops[b.kind].house[p.race]+(b.level===2?' II':' I')
    text(btn.firstChild,(i+1)+' · '+title)
    const timers=own.hp&&view.timers[i]
    for(const [key,meter] of [['build',btn.children[1]],['unit',btn.children[2]]]){
      const timer=timers?.[key]
      meter.hidden=!timer
      if(!timer)continue
      text(meter,timer.status||timer.label+' '+timer.seconds+' s')
      meter.style.setProperty('--done',timer.progress*100+'%')
    }
    btn.title=b?title+' · '+troops[b.kind].name[p.race]+(p.full?.[i]?' · Drei Einheiten im Feld, Produktion wartet.':''):''
  })
  const chosen=p.plots[plot]
  $('blueprints').hidden=!!chosen
  $('estateInfo').hidden=!chosen
  if(chosen){
    const {kind,level,ready}=chosen,s=troops[kind],race=p.race
    const stats=unitStats(kind,race,level)
    text($('houseName'),s.house[race]+' '+(level===2?'II':'I')+' · '+s.name[race])
    text($('talent'),s.ability[race])
    text($('abilityText'),s.info[race])
    text($('strength'),stats.max+' LP · '+stats.damage+' Schaden · '+stats.range+' Reichweite')
    $('upgrade').disabled=busy||p.gold<s.cost||level===2
    text($('upgrade'),ready>tick?(chosen.upgrading?'Ausbau':'Bau')+' · '+seconds(ready,tick):level===2?'Stufe II erreicht':'Stufe II · '+s.cost+' Gold')
    $('sell').disabled=ready>tick
    text($('sell'),confirmSale?'Verkauf bestätigen':'Verkaufen · +'+s.cost*level/2+' Gold')
  }
  troops.forEach((s,i)=>$('blueprints').children[i].querySelector('button.build').disabled=busy||p.gold<s.cost)
  const counter=!inactive&&!busy&&!chosen&&p.plots.filter(Boolean).length===1&&p.plots.some(b=>b?.kind===0)&&
    state.units.some(u=>u[10]===2&&u[9]===p.castle&&room.slots[u[1]].team!==p.team)
  $('blueprints').querySelector('.recommended').classList.toggle('available',counter)
  $('buildHint').hidden=!!wave&&!chosen&&!counter
  text($('buildHint'),own.expansion?'Die Ausbildung deiner Truppen läuft beim Burgausbau weiter.':
    own.shop?.ready>tick?'Nach dem Bau können alle verbündeten Helden an dieser Burg handeln.':buildingTip(p,chosen,busy,counter))
  magic(p)
  heroPanel(p)
  const basis=kinds.length?tr('Ab Tor','From gate'):tr('Infanterie','Infantry')
  text($('marchBasis'),inactive?'':basis+(room.speed===2?tr(' · Echtzeit',' · real time'):tr(' · ohne Kampf',' · no combat')))
  const hint=tr('Ab dem Burgtor in Echtzeit, ohne Ausbildung, Kämpfe oder Zauber. ',
    'Real time from the gate, excluding training, combat and spells. ')+
    (kinds.length?kinds:[0]).map(k=>troops[k].name[p.race]).join(', ')
  if($('marchBasis').title!==hint)$('marchBasis').title=hint
  state.forts.forEach((f,i)=>{
    const option=$('destination').options[i]
    option.disabled=!f.hp
    // Visible inside the native selector too, where there is no map hover.
    const guards=state.reserves?.length
    const suffix=!inactive&&f.hp&&guards&&f.id!==p.target&&f.id!==p.castle?
      ' · +'+guards+(guards===1?tr(' Wache',' guard'):tr(' Wachen',' guards')):''
    const eta=inactive||!f.hp?'':marchLabel(marchTimes.get(f.id),kinds,room.speed)
    const action=f.hp?option.dataset.action:tr('Gefallen','Fallen')
    text(option,option.dataset.base+(eta?' · '+eta:'')+'\u2003'+action+suffix)
  })
  updateStandings()
  $('destination').value=p.target
  text($('flag'),own.hp?'Burg '+(p.target+1)+' · '+view.byId.get(p.target).owners.map(name).join(', '):'Du kannst die Schlacht weiter verfolgen.')
}
function updateStandings(){
  const {tick,forts}=state
  forts.forEach((f,i)=>text($('standings').children[i].lastChild,
    !f.hp?'Gefallen':f.shield>tick?'Schutz '+seconds(f.shield,tick):f.hp+' LP'))
}
function finale(m){
  if(!state||state.order||view.scene.reduced.matches)return
  const fallen=m.forts.find((f,i)=>!f.hp&&state.forts[i].hp)
  if(!fallen)return
  // Let the last fort fall before the report covers the map. The server
  // clock keeps running, including any report updates during the blast.
  view.z=Math.max(1,view.z)
  view.focus(view.byId.get(fallen.id))
  finaleTimer=setTimeout(()=>{
    finaleTimer=null
    showResult()
  },1250)
}
function showResult(){
  const rows=state.order.map((id,i)=>{
    const p=state.players[id]
    return {id,name:name(id),partyId:room.seats[id]?.id,rank:state.places[i],own:room.side===id&&!room.watch,
      detail:'Team '+(p.team+1)+' · Burg '+(p.castle+1),values:[p.damage,p.kills]}
  })
  const report=state.report&&{...state.report,elapsed:state.report.elapsed+performance.now()-view.received}
  podium.present({rows,host:room.host,report,send,again:room.host&&(()=>send({type:'reset'})),
    onCue:step=>sound.result(step,room.watch),
    stats:box=>box.append(statistics(['Platz','Spieler','Team','Burgschaden','Besiegt'],rows.map(r=>({values:[r.rank,r.name,state.players[r.id].team+1,...r.values]})))),
    columns:['Burgschaden','Besiegt'],meta:lands[room.options.land]+' · '+clock(Math.floor(state.tick/10)),
    description:'Gemeinsame Teamwertung nach verbleibendem Anteil der Burg-LP und Überlebenszeit.'})
}
const keys=parent.PARTY?.keys
window.onkeydown=e=>{

  if((e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey)return
  const key=keys?.action('thronewars',e.code)
  if(!key||!room||e.target.matches('input,textarea,select')||e.target.isContentEditable)return
  if(e.code==='Space'&&document.activeElement?.matches('button:focus-visible'))return
  e.preventDefault()
  if(key==='home')view.home()
  else if(key==='fit'){if(!e.repeat)view.toggleOverview()}
  else if(key==='zoomIn')view.scale(1.3)
  else if(key==='zoomOut')view.scale(1/1.3)
  else view.keys.add(key)
}
window.onkeyup=e=>view.keys.delete(keys?.action('thronewars',e.code))
window.onblur=()=>view.keys.clear()
function keyHints(){
  view.keys.clear()
  for(const [id,action,label] of [['navHome','home','Eigene Burg'],['fit','fit','Kartenübersicht'],['in','zoomIn','Vergrößern'],['out','zoomOut','Verkleinern']]){
    $(id).title=label+' · '+keys.label('thronewars',action)+(action.startsWith('zoom')?' · Umschalt + Mausrad zum Neigen':'')
  }
}
window.addEventListener('lancade-keys',keyHints)
keyHints()
$('in').onclick=()=>view.scale(1.3)
$('out').onclick=()=>view.scale(1/1.3)
$('fit').onclick=()=>view.toggleOverview()
$('navHome').onclick=()=>view.home()
$('keepFocus').onclick=()=>{view.home();sound.play('hchant')}
$('speed').onclick=()=>send({type:'speed',speed:3-room.speed})
$('reroll').onclick=()=>send({type:'map'})
$('start').onclick=()=>send({type:'start'})

$('reset').onclick=()=>{
  if(!$('cancel').hidden){send({type:'reset'});return}
  $('cancel').hidden=false;text($('reset'),'Runde beenden')
}
$('cancel').onclick=()=>{
  const restore=!$('cancel').hidden&&room?.phase==='running'
  $('cancel').hidden=true
  text($('reset'),'Zur Aufstellung')
  if(restore)$('reset').focus({preventScroll:true})
}

function connect(){
  if(!parent.PARTY)return location.replace('/?spiel=thronewars')
  ws=parent.PARTY.gameSocket(window)
  ws.onclose=e=>{
    clearFeedback()
    sound.stop()
    if(e.code>=4000&&e.code<=4004){notice(e.reason||'Verbindung beendet');return}
    notice('Verbindung wird wiederhergestellt …');setTimeout(connect,1000)
  }
  ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.type==='commandResult')return commandResult(m)
    if(m.type==='error'){sound.play('error');notice(m.message)}
    if(m.type==='orderResult'&&room&&!room.watch){
      const n=m.affected
      const action=m.flag?(n===1?tr('Eine Wache rückt aus','One guard dispatched'):n?n+tr(' Wachen rücken aus',' guards dispatched'):
        tr('Nachschub · 0 Wachen','Recruits · 0 guards')):tr('Feldbote · ','Courier · ')+n+tr(' umgelenkt',' redirected')
      if(m.flag)sound.play('hchant')
      notice(action+tr(' → Burg ',' → Castle ')+(m.to+1))
    }
    if(m.type==='room'){room=m;setup()}
    if(m.type==='state'&&room){
      const before=state?.players[room.side],now=m.players[room.side]
      if(m.order||room.watch||!m.forts.find(f=>f.id===now.castle)?.hp)clearFeedback()
      else if(before?.hero?.id!==now.hero?.id){
        feedback.clearHero()
        refreshFeedback()
      }
      if(!room.watch&&before&&m.tick>state.tick&&now.bounty>before.bounty)showBounty(now.bounty-before.bounty)
      if(before&&!room.watch){
        const home=m.forts.find(f=>f.id===now.castle)
        if(home.level>state.forts.find(f=>f.id===now.castle).level)notice(fortStages[home.level-1].name+' fertig · '+home.max+' maximale LP')
        if(!before.heroUnlocked&&now.heroUnlocked)notice('Held verfügbar · Wähle im Reiter „Held“')
        if(now.hero?.id&&!before.hero?.id){
          notice(champions[now.hero.kind].name+' ist am Burgtor bereit.')
          if(!before.hero||view.heroMode)view.focus(view.byId.get(now.castle).gate)
        }
        if(before.hero?.id&&!now.hero?.id)notice('Held gefallen · Rückkehr in 30 Sekunden')
        if(now.hero?.ready>before.hero?.ready)notice(champions[now.hero.kind].skill+' gewirkt')
        if(now.hero?.level>before.hero?.level)notice(champions[now.hero.kind].name+' · Stufe '+now.hero.level+' erreicht · Ausbau verfügbar')
      }
      if(before&&!room.watch&&now.cooldowns.rush>before.cooldowns.rush)notice('Eilmarsch · +20 % Tempo für bis zu 8 s')
      if(before&&!room.watch&&now.cooldowns.exhaust>before.cooldowns.exhaust)notice('Erschöpfung · Nächster Nachschub markiert')
      if(before&&m.chest&&!state.chest)notice('Schatzkiste angekündigt · Fundort auf der Minikarte')
      if(!room.watch&&now.treasure&&now.treasure.tick!==before?.treasure?.tick&&m.tick-now.treasure.tick<60)
        showReward(now.treasure.reward)
      if(before&&!room.watch&&before.target!==now.target&&!m.forts.find(f=>f.id===before.target)?.hp)
        notice(tr('Neues Ziel · Burg ','New target · Castle ')+(now.target+1))
      if(before&&!before.firstTrained&&now.firstTrained&&!room.watch&&globalThis.lcPersonal?.firstWave!==false)
        notice(tr('✓ Erste Einheit am Tor','✓ First unit at the gate'))
      if(before&&!room.watch&&!before.plots[plot]&&now.plots[plot]){
        const next=now.plots.indexOf(null)
        if(next>=0)plot=next
        confirmSale=false
      }
      sound.frame(state,m,room,view)
      if(m.order)finale(m)
      state=m
      view.update(m);panel()
      if(m.order&&!finaleTimer)showResult()
    }
  }
}
function draw(ms){
  view.draw(ms)
  $('fit').ariaPressed=String(view.overview)
  const overview=!!state&&view.overview&&!state.order
  const hint=$('overviewHint')
  if(overview===hint.hidden){
    hint.hidden=!overview
    // The sidebar has room where the minimap normally sits. Move the live
    // regions instead of covering castle labels or duplicating notices.
    const messages=[$('treasure'),$('treasureReward'),$('battleInfo')]
    if(overview)hint.after(...messages)
    else $('field').append(...messages)
  }
  $('heroHint').hidden=overview||!view.heroMode||!view.ownHero()||!!state?.order
  requestAnimationFrame(draw)
}
connect()
requestAnimationFrame(draw)
