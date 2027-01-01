'use strict'
const isTV=/^\/tv\/?$/.test(location.pathname)
if(isTV)document.documentElement.classList.add('television')
const titles={kickring:'Kickring',dagebaem:'Dagestan Octagon – Jeder gegen jeden',jetoni:'Jetoni Wars',galopp:'Galopp Blitz',aimgott:'Aim Gott',galaxy:'Galaxy Brawl',panic:'Panel Panic',bugbusters:'Pixel Plague',brickstorm:'BRICKSTORM'}
const genres={kickring:'Arena-Fußball',dagebaem:'Jeder gegen jeden',jetoni:'Münzschieber',galopp:'Rhythmusrennen',aimgott:'Reflex-Shooter',galaxy:'Arcade-Shooter',panic:'Puzzle-Battle',bugbusters:'Pixel-Puzzle',brickstorm:'Block-Battle'}
titles.chaosconquer='Chaos & Conquer'
genres.chaosconquer='Strategie · Solo oder Teams'
titles.kronenkrawall='Clan Wars'
genres.kronenkrawall='Echtzeitstrategie'
titles.vectorfall='VECTOR FALL'
genres.vectorfall='3D-Endless-Runner'
titles.jumpprix='Jump Prix'
titles.kart95='Super Kart ’95'
genres.kart95='Kartrennen'
genres.jumpprix='Jump & Run'
titles.rohrkrepierer='Tank Tantrum'
genres.rohrkrepierer='Panzerartillerie'
titles.rtminigolf='Minigolf Mayhem'
genres.rtminigolf='Echtzeit-Minigolf'
titles.tauziehen='Gib ihm Tauziehen'
genres.tauziehen='Teamduell'
titles.cableclash='Cable Clash'
genres.cableclash='Snake · Kabeljagd'
titles.castle='Castle Carnage'
titles.funtracks='Turbo Rally'
genres.funtracks='Arcade-Rennen'
titles.motocross='Mini Motocross'
genres.motocross='Stuntrennen'
titles.jetpackjumble='Jetpack Jumble'
genres.jetpackjumble='Jetpack-Rennen'
titles.hoehenrausch='POGO RUSH'
genres.hoehenrausch='Sprungrennen'
titles.triggerfriends='Trigger Squad'
genres.triggerfriends='Taktik · Arena · Koop'
titles.toyboxtnt='Toybox TNT'
genres.toyboxtnt='Bomben & Cartoon-Blut'
genres.castle='Hero Defence · PC'
const cards=[...document.querySelectorAll('[data-game]')]
cards.sort((a,b)=>titles[a.dataset.game].localeCompare(titles[b.dataset.game],'de'))
document.querySelector('#series').after(...cards)
function inviteGame(url){
  if(url.searchParams.get('spiel')==='bombenstimmung')url.searchParams.set('spiel','toyboxtnt')
  if(url.searchParams.get('spiel')==='kabelsalat')url.searchParams.set('spiel','cableclash')
  if(url.searchParams.get('spiel')==='duesenchaos')url.searchParams.set('spiel','jetpackjumble')
  return url.searchParams.get('spiel')
}
function requested(){
  const url=new URL(location.href)
  const id=inviteGame(url)
  if(url.href!==location.href)history.replaceState(null,'',url)
  if(id===null||Object.hasOwn(titles,id))return id
  history.replaceState(null,'','/')
  return null
}
let pending=requested(), game='', me, state, socket, reconnect, wait=400, toastTimer, lastPong
let up=false, lastPeople='', pageHidden=false
let watching=false
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
// Game frames use public lobby IDs, never Dashboard tokens or display names.
// Keep portraits for disconnected participants until their match ends.
const appearances=new Map()
const playerNames=new Set()
function portrait(label,id){
  if(!label)return
  if(id)label.dataset.lcPlayer=id
  else delete label.dataset.lcPlayer
  const look=appearances.get(id)
  tintPlayer(label,look?.profileColor)
  const src=look?.avatarUrl
  const old=label.querySelector(':scope > .lc-portrait')
  if(old?.getAttribute('src')===src)return
  old?.remove()
  if(!src)return
  const img=label.ownerDocument.createElement('img')
  img.className='lc-portrait'
  img.alt=''
  img.onerror=()=>img.hidden=true
  img.src=src
  label.prepend(img)
}
function updatePictures(users){
  playerNames.clear()
  for(const p of users)playerNames.add(p.name)
  const changed=new Set()
  for(const p of users)for(const id of [p.id,p.portraitKey]){
    const prev=appearances.get(id)
    const profileColor=p.profileColor||undefined
    if(!id||prev?.avatarUrl===p.avatarUrl&&prev?.profileColor===profileColor)continue
    changed.add(id)
    if(p.avatarUrl||profileColor)appearances.set(id,{avatarUrl:p.avatarUrl,profileColor})
    else appearances.delete(id)
  }
  if(!changed.size)return
  const doc=$('#game iframe')?.contentDocument
  for(const label of doc?.querySelectorAll('[data-lc-player]')||[]){
    if(changed.has(label.dataset.lcPlayer))portrait(label,label.dataset.lcPlayer)
  }
}
const readyStrip=$('#readyStrip')
const readyPart=id=>readyStrip.querySelector('#'+id)
function parkReady(){
  readyStrip.hidden=true
  $('#gameKeys').hidden=false
  $('#game').before(readyStrip)
}
const party=window.PARTY={
  placeReady(source,dock){
    if(source!==roomView?.frame.contentWindow)return
    $('#gameKeys').hidden=!!dock?.classList.contains('room-dock')
    if(dock){
      if(readyStrip.parentElement!==dock)dock.insertBefore(readyStrip,dock.querySelector('.lc-start'))
    }else if(readyStrip.ownerDocument!==document)parkReady()
    renderReadiness()
  },
  // Use the card art unless the room needs a separate wallpaper composition.
  gameInfo(id){
    const card=cards.find(el=>el.dataset.game===id)
    if(!card)return
    const canvas=card.querySelector('.art canvas')
    return {title:titles[id],genre:genres[id],range:card.dataset.playerRange??'1–12',
      wallpaper:canvas.dataset.wallpaper??('/'+canvas.id+'.webp')}
  },
  // Match this document's party socket to its game frames, even after
  // reconnects. A second tab shares the cookie, but gets its own tag.
  tabProtocol:'lancade.'+crypto.getRandomValues(new Uint32Array(4)).join('.'),
  get watching(){return watching},
  // The Android companion reads this tab's public lobby data. No second socket or seat.
  companion(){
    const votes=party.roomVotes()
    return {online:!!up,phase:state?.active?.[game]?.phase,game,host:!!me?.host,
      players:(state?.users||[]).map(p=>({name:p.name,host:p.host,self:p.id===me?.id,
        status:p.game?(p.watching?'Zuschauer · ':'')+titles[p.game]:'Lobby',ready:votes.get(p.id)})),
      messages:chat.recent()}
  },
  get rating(){return roomView?.rating},
  rateGame(stars){
    if(game&&!watching&&roomView?.rating?.canRate&&roomView.received&&!roomView.displaced)send({type:'rateGame',game,stars})
  },
  get roomSeats(){
    const room=state?.active?.[game]
    if(Number.isInteger(room?.count)&&Number.isInteger(room.max))return room.count+'/'+room.max
  },
  get roomLeaderId(){return state?.active?.[game]?.leaderId},
  get roomLeader(){return state?.users.find(p=>p.id===state.active[game]?.leaderId)?.name},
  get canCloseRoom(){return !!game&&!state?.series&&(party.host||me.host)},
  closeRoom(){if(party.canCloseRoom)confirmClose(game)},
  get ready(){return state?.active?.[game]?.ready??null},
  roomVotes(){
    const votes=new Map(party.ready?.players.map(({id,ready})=>[id,ready]))
    // Some rooms identify their public roster portraits by key.
    for(const {id,portraitKey} of state?.users??[]){
      if(portraitKey&&votes.has(id))votes.set(portraitKey,votes.get(id))
    }
    return votes
  },
  confirmReady(){
    const ready=party.ready, mine=ready?.players.find(p=>p.id===me.id)
    if(mine&&!mine.ready&&!watching&&!roomView?.displaced)send({type:'ready',game,key:ready.key,ready:true})
  },
  syncStart(start){
    // Keep an individual game's own disabled state (e.g. minimum team size).
    const ready=party.ready
    start.inert=!!ready&&!ready.all&&ready.players.some(p=>p.id===me.id)
    start.toggleAttribute('data-awaiting-ready',start.inert)
  },
  isPlayerName(name){return playerNames.has(name)},
  portrait,gameSocket,playerInk,
  // Canvas games use the same local image as the roster. A profile change
  // replaces the appearance, so no frame can keep drawing an old avatar.
  playerPortrait(id){
    const look=appearances.get(id)
    if(!look?.avatarUrl)return
    if(!look.image){
      look.image=new Image()
      look.image.src=look.avatarUrl
    }
    if(look.image.complete&&look.image.naturalWidth)return look.image
  },
  playerColor(id){return appearances.get(id)?.profileColor},
  tintName(node,id){return tintPlayer(node,party.playerColor(id))},
  openKeys(command){
    if(!me?.name||document.querySelector('dialog[open]'))return
    party.keys.open(game||'lobby',command)
  },
  get id(){return me?.id},
  isLocalPlayer(id){return !!id&&(me?.id===id||me?.portraitKey===id)},
  get linked(){return !!me?.linked},
  get preferenceProfile(){
    return me?.keyProfile?'dashboard.'+me.keyProfile:me?.name&&'local.'+me.name.toLowerCase()
  },
  keys:window.LANcadeKeys,
  get session(){return !!state?.series},
  get roundResult(){
    const series=state?.series
    if(series?.phase!=='result'||series.list[series.round]!==game||!series.roundResult)return
    return {result:watching?null:series.roundResult.find(row=>row.id===me?.id),
      next:titles[series.list[series.round+1]],canContinue:!!me?.host&&!watching&&series.canSettle}
  },
  continueRound(){
    if(!party.roundResult?.canContinue||socket?.readyState!==1)return false
    send({type:'series',action:'settle',key:state.series.key})
    return true
  },
  get name(){return me?.name},get host(){return game?!!me&&!watching&&state?.active[game]?.leaderId===me.id:me?.host},
  get url(){
    if(state?.hostingMode==='internet')return 'https://'+state.externalHost+'/'+(game?'?spiel='+game:'')
    if(location.protocol==='https:')return ''
    const origin=!me?.host?location.origin+'/':state?.chosen
    return origin?origin+(game?'?spiel='+game:''):''
  },
  invite(network=false){
    const settings=network===true&&me?.host
    $('#invite').classList.toggle('networkView',settings)
    $('#inviteTitle').textContent=settings?'Netzwerk & Hosting':'Mitspieler einladen'
    renderInvites();show('invite')
  },
  back(){back()}
}
function show(id){const dialog=$('#'+id);if(!dialog.open)dialog.showModal()}
function toast(text,roomLead=false){
  $('#toast').classList.toggle('room-lead',roomLead===true)
  clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').hidden=false
  toastTimer=setTimeout(()=>$('#toast').hidden=true,3600)
}
function send(data){
  if(socket?.readyState!==1){toast('Verbindung wird wiederhergestellt …');return}
  socket.send(JSON.stringify(data))
}
const inviteUI=window.createInvites({send,openGame,copy,titles,show})
const adminDebug=window.createAdminDebug({send,show,titles})
const chat=window.createLobbyChat({send,connected:()=>socket?.readyState===1,player:id=>state?.users.find(p=>p.id===id)})

const guestPicker=createGuestPicker()
const guestProfileKey='lancade.guestProfile.v1'
let guestSubmission
function savedGuest(){
  try{
    const p=JSON.parse(localStorage.getItem(guestProfileKey))
    if(typeof p?.name!=='string'||!p.name.trim()||[...p.name].length>14)return
    if(typeof p.color!=='string'||!/^#[0-9a-f]{6}$/i.test(p.color))return
    const avatarUrl=typeof p.motif==='string'&&/^[a-z0-9-]+\.png$/.test(p.motif)?'/avatars/'+p.motif:''
    return {name:p.name,profileColor:p.color,avatarUrl}
  }catch{} // Storage may be disabled or contain an unreadable entry.
}
function rememberGuest(player){
  // Only persist a confirmed edit from this window, never a login or reconnect.
  if(!guestSubmission)return
  const {connection,motif,color}=guestSubmission
  guestSubmission=null
  if(connection!==socket||player.linked||!player.name||player.profileColor!==color)return
  if((player.avatarUrl||'')!==(motif?'/avatars/'+motif:''))return
  try{localStorage.setItem(guestProfileKey,JSON.stringify({name:player.name,motif,color}))}catch{}
}
function editName(){
  if(me.linked)return dashboardUI.open('account')
  for(const node of document.querySelectorAll('#dashboardOpen,#who .accountLinks,#who .accountHint,#who .guestDivider'))node.hidden=!!me.playOnly
  const fresh=!me.name||(me.host&&me.name==='Host'&&!me.profileColor)
  const profile=(fresh&&savedGuest())||me
  $('#nick').value=profile.name
  $('#whoTitle').textContent=me.playOnly?'Gastprofil':me.name&&me.name!=='Host'?'Dein Konto':'Anmelden'
  $('#intro').textContent=!me.name&&titles[pending]?'DIREKT ZU '+titles[pending].toUpperCase():'LANCADE'
  $('#saveName').textContent=me.name?'Gastprofil speichern':'Als Gast spielen'
  $('#cancelName').hidden=!me.name
  $('#hostSettings').hidden=!me.host
  $('#nameError').textContent=me.nameConflict?'Dein bisheriger Name ist inzwischen vergeben. Bitte wähle einen neuen.':''
  $('#guestColor').value=profile.profileColor||swatches[me.avatar][0]
  show('who')
  guestPicker.open(profile.avatarUrl)
  $(me.playOnly?'#nick':'#dashboardOpen').focus()
}
$('#nameForm').onsubmit=e=>{
  e.preventDefault()
  if(!up){$('#nameError').textContent='Warte auf den Party-Server …';return}
  const motif=guestPicker.value,color=$('#guestColor').value
  guestSubmission={connection:socket,motif,color}
  send({type:'name',name:$('#nick').value,motif,color})
}
$('#who').oncancel=e=>{if(!me?.name)e.preventDefault()}
$('#profile').onclick=$('#gameProfile').onclick=editName
const dashboardUI=window.createDashboardUI({send,show,toast,connected:()=>socket?.readyState===1})
$('#rosterButton').onclick=$('#gamePing').onclick=()=>show('rosterDialog')
let pings={}
function renderPings(values){
  pings=values
  const ping=id=>(pings[id]??'–')+' ms'
  $('#myPing').textContent=$('#gamePing').textContent=ping(me.id)
  for(const el of document.querySelectorAll('#onlinePlayers .ping'))el.textContent=ping(el.dataset.id)
}
const brawler=window.createBrawl({
  keys:party.keys,send,editName,toast,
  active:()=>up&&!game&&!!me?.name&&!pageHidden&&socket?.readyState===1
})
const plan=window.createSeriesUI({titles,send,openGame,toast,confirmChoice,show,svg,render})
function renderPeople(){
  const key=JSON.stringify([state.users,me.id])
  if(key===lastPeople)return
  lastPeople=key
  $('#total').textContent=state.users.length+' online'
  brawler.roster(state.users,me.id)
  $('#onlinePlayers').replaceChildren()
  state.users.forEach(p=>{
    const self=me.id===p.id
    const node=document.createElement('div')
    const label=document.createElement('b'),name=document.createElement('span')
    if(p.host)label.innerHTML=svg('crown')
    name.translate=false
    name.textContent=p.name;label.append(tintPlayer(name,p.profileColor))
    const image=avatarFor(p)
    const status=document.createElement('small')
    if(self)label.append(' (du)')
    status.textContent=p.game?(p.watching?'Zuschauer · ':state.active[p.game]?.leaderId===p.id?'Raumleitung · ':'')+titles[p.game]:'Lobby'
    const latency=document.createElement('span')
    latency.className='ping'
    latency.dataset.id=p.id
    node.append(image,label,status,latency)
    $('#onlinePlayers').append(node)
  })
  renderPings(pings)
}
function renderServer(){
  if(!window.LANcadeDesktop || !me?.host)return
  const bar=$('#serverBar')
  const internet=state?.hostingMode==='internet'
  const url=up?(internet?party.url:state?.chosen):''
  const adapter=state?.origins?.find(n=>n.url===url)
  const count=state?.users.filter(u=>!u.host).length||0
  document.body.classList.add('desktop')
  bar.hidden=false
  bar.classList.toggle('waiting',!up)
  $('#serverState').textContent=up?'Server läuft':'Verbinde …'
  $('#serverVersion').textContent=state?.version?'v'+state.version+(state.offlineCheck?' · Offline':''):''
  $('#serverVersion').title=state?.offlineCheck?'Die Online-Prüfung war beim Start nicht möglich.':'Installierte Version'
  $('#hostAddress b').textContent=location.host
  $('#serverNetwork').textContent=!up?'':internet?'Internet':state.hostingMode==='both'?'LAN + Internet':adapter?.name||'Nur lokal'
  $('#serverGuests b').textContent=!up?'–':count===1?'1 Gast':count+' Gäste'
  $('#localGuest').disabled=!up||internet
  $('#watchTV').disabled=!up
  $('#ownTV').hidden=internet||!state?.tv?.enabled
  $('#localGuest').title=internet?'Für das Gastfenster LAN oder LAN + Internet wählen':'Als zweiter Spieler an diesem PC beitreten'
  $('#guestAddress').hidden=!url
  $('#guestAddress b').textContent=url?new URL(url).host:''
}
function renderInvites(){
  renderServer()
  if(!me||!state)return
  const url=party.url
  const address=$('#handheldAddress')
  if(address){
    address.hidden=!me.host||!up||!state.chosen
    if(!address.hidden){
      address.querySelector('b').textContent=new URL(state.chosen).host
      address.onclick=()=>party.invite()
    }
  }
  const internet=state.hostingMode==='internet'
  $('#hostingActions').hidden=!me.host||!up
  const remote=location.protocol==='https:'
  $('#status span').textContent=!up?'Verbinde …':internet?'Internet':remote?'HTTPS':!url?'Kein LAN':'Verbunden'
  $('#status').classList.toggle('bad',!up||!url&&!remote)
  inviteUI.render({game,state,me,url})
  const tv=state.tv
  $('#tvSettings').hidden=!me.host||!tv||internet
  if(me.host&&tv&&!internet){
    const list=$('#tvGame'),ids=Object.keys(state.active)
    if(list.dataset.games!==ids.join()){
      list.dataset.games=ids.join()
      list.replaceChildren(new Option('Automatisch',''),...ids.map(id=>new Option(titles[id],id)))
    }
    list.value=tv.game
    list.disabled=!!state.series||!tv.enabled
    $('#tvEnabled').checked=tv.enabled
    $('#tvDelay').value=tv.delay
    $('#tvCount').textContent=tv.enabled?'· '+tv.screens+' verbunden':'· Aus'
    $('#tvLink b').textContent=(state.chosen||location.origin+'/')+'tv'
    $('#tvLink').disabled=!tv.enabled
  }
  const select=$('#network')
  const origins=me.host&&!internet?state.origins||[]:[]
  select.hidden=origins.length<2
  if(select.dataset.list!==JSON.stringify(origins)){
    select.replaceChildren()
    for(const o of origins)select.add(new Option(o.name+' · '+new URL(o.url).hostname,o.url))
    select.dataset.list=JSON.stringify(origins)
  }
  select.value=state.chosen
}
function render(){
  if(!state||!me)return
  const signIn=!me.linked&&me.host&&me.name==='Host'
  $('#accountIcon').toggleAttribute('hidden',!signIn)
  $('#accountChevron').toggleAttribute('hidden',signIn)
  $('#icon').hidden=signIn
  $('#username').translate=signIn
  $('#username').textContent=signIn?'Anmelden':me.name
  $('#icon').replaceChildren(avatarFor(me))
  const profile=$('#gameProfile')
  profile.hidden=!me.linked
  if(me.linked){
    const name=document.createElement('span')
    name.textContent=profile.title=me.name
    profile.replaceChildren(avatarFor(me),tintPlayer(name,me.profileColor))
  }else profile.replaceChildren()
  dashboardUI.decorate()
  $('#profile').hidden=!me.name
  $('#role').hidden=$('#other').hidden=!me.host
  $('#pick').textContent=me.host?'Spiel wählen':'Spiele'
  const any=Object.keys(state.active).length
  $('#hint').textContent=any?'Wähle eine offene Runde oder öffne ein Spiel.':''
  $('#tip').textContent='Wer einen Raum öffnet, legt die Regeln fest und startet die Runde.'
  if(opening&&(!me.name||opening.seriesKey!==state.series?.key))stopLoading()
  const building=plan.render(state,me)
  for(const card of cards){
    const id=card.dataset.game,room=state.active[id]
    if(card.hasAttribute('data-incompatible'))continue
    if(id==='castle'||id==='chaosconquer')card.hidden=building||!!state.series
    if(card.hidden)continue
    const btn=card.querySelector('.enter'),sub=card.querySelector('.facts span'),watch=card.querySelector('.watch')
    watch.hidden=true
    styleRoom(card,building?null:room)
    const count=card.querySelector('.card-count')
    count.hidden=!building&&!room
    count.textContent=building?plan.count(id)+' ×':room?room.count+' / '+room.max:''
    if(building){
      card.classList.remove('open')
      card.querySelector('.end').hidden=true
      btn.disabled=!up||plan.full()
      btn.setAttribute('aria-label',titles[id]+' hinzufügen')
      btn.innerHTML=svg('plus')+'<span>Hinzufügen</span>'
      sub.textContent=genres[id]
      continue
    }
    const running=room?.phase==='running',full=room?.count>=room?.max&&!room?.replaceable
    const own=room&&ownsSeat(room)
    card.classList.toggle('open',!!room)
    sub.textContent=room?.debug?'TEST · Debug':room?running?'Runde läuft':room.phase==='finished'?'Runde beendet':full?'Voll':room.training?'Training · offen':'Offen':genres[id]
    card.querySelector('.end').hidden=!room||!(me.host||room.leaderId===me.id)
    const viewOnly=room?.quitIds?.includes(me.id)||room?.watchOnly&&!own
    btn.toggleAttribute('data-watch',!!viewOnly)
    watch.hidden=!room||!!own||viewOnly
    watch.disabled=btn.disabled=!up||!!opening||!me.name
    const label=!up?'Verbinde …':!room?'Spiel öffnen':own?'Zum Spiel':viewOnly?'Zuschauen':'Beitreten'
    btn.innerHTML=(btn.disabled?'':svg(viewOnly?'eye':'play'))+'<span>'+label+'</span>'
    btn.setAttribute('aria-label',titles[id]+' · '+label)
  }
  renderPeople();renderInvites()
  if(game)renderAudience()
  if(!me.name){if(!$('#who').open)editName();return}
  if(game&&(!state.active[game]||plan.stale(state.series))){
    const shared=!!state.series||plan.inRound()
    exit(false,true)
    if(!shared)toast('Der Spielraum wurde geschlossen.')
  }
  if(state.series){
    if(party.roundResult)roomView?.frame.contentWindow?.dispatchEvent(
      new roomView.frame.contentWindow.Event('lancadeseriesresult'))
    const watchInvite=pending&&state.active[pending]&&new URLSearchParams(location.search).get('zuschauen')==='1'
    const invited=pending
    pending=null
    const target=plan.autoEnter(state.series,me)
    if(target&&!game)enter(target)
    else if(!game&&watchInvite)openGame(invited,true,true)
    else if(!game&&requested())history.replaceState(null,'','/')
    return
  }
  if(pending&&!game){
    const id=pending;pending=null
    if(state.active[id])openGame(id,true,new URLSearchParams(location.search).get('zuschauen')==='1')
    else{history.replaceState(null,'','/');toast('Diese Runde ist geschlossen. Du bist in der Party-Lobby.')}
  }
}
function confirmChoice(title,text,action,accept){
  $('#confirmTitle').textContent=title
  $('#confirmText').textContent=text
  $('#accept').textContent=action
  $('#accept').onclick=()=>{$('#confirm').close();accept()}
  show('confirm')
}
function updateTitle(){
  const appName='LANcade v'+state.version
  document.title=game?titles[game]+' · '+appName:appName+' · Party-Lobby'
}
const loadDialog=$('#roomLoad')
let opening,roomView,loadTimer,showTimer,requestNumber=0
function ownsSeat(room){return !room.quitIds?.includes(me.id)&&(room.leaderId===me.id||hasSeat(room))}
function hasSeat(room){
  return room.playerIds?.includes(me.id)||room.portraitKeys?.includes(me.portraitKey)
}
function stopLoading(){
  clearTimeout(loadTimer);clearTimeout(showTimer)
  showTimer=null
  opening=null
  loadDialog.close()
}
function showLoading(id,reconnecting=false){
  clearTimeout(loadTimer);clearTimeout(showTimer)
  const card=document.querySelector('[data-game="'+id+'"]')
  loadDialog.style.setProperty('--tone',getComputedStyle(card).getPropertyValue('--tone')||'var(--accent)')
  $('#roomTitle').textContent=titles[id]
  $('#roomStatus').textContent=reconnecting?'Verbindung wird wiederhergestellt …':'Verbindung zum Spielraum wird hergestellt …'
  $('#roomRetry').hidden=true
  loadDialog.classList.remove('slow')
  show('roomLoad')
  loadTimer=setTimeout(()=>{
    loadDialog.classList.add('slow')
    $('#roomStatus').textContent=up?'Der Spielraum antwortet noch nicht. Du kannst es erneut versuchen oder zur Lobby zurückkehren.':'Die Verbindung zum Party-PC ist unterbrochen. Prüfe dein WLAN.'
    $('#roomRetry').hidden=false
  },8000)
}
function openGame(id,invite=false,watch=false){
  if(opening||game||!Object.hasOwn(titles,id))return
  opening={id,invite,watch,seriesKey:state.series?.key}
  for(const button of document.querySelectorAll('.card .enter,.card .watch'))button.disabled=true
  showLoading(id)
  if(up&&socket?.readyState===1)requestEntry()
  else probe()
}
function requestEntry(){
  opening.socket=socket
  opening.request=++requestNumber
  send({type:'open',game:opening.id,invite:opening.invite,watch:opening.watch,request:opening.request})
}
function returnToCard(id){
  if(state?.series)return $('#series').scrollIntoView({block:'nearest'})
  const card=document.querySelector('[data-game="'+id+'"]')
  card.scrollIntoView({block:'nearest'})
  const target=card.querySelector('.enter:enabled')||card
  if(target===card)card.tabIndex=-1
  target.focus({preventScroll:true})
}
function cancelOpening(){
  const id=opening.id
  stopLoading()
  history.replaceState(null,'','/')
  render()
  returnToCard(id)
}
$('#roomBack').onclick=()=>opening?cancelOpening():back()
loadDialog.oncancel=e=>{e.preventDefault();$('#roomBack').click()}
$('#roomRetry').onclick=()=>{
  if(opening){
    const {id,invite,watch}=opening
    opening=null
    openGame(id,invite,watch)
  }else if(game){
    showLoading(game,true)
    mountGame(game)
  }
}
// A loaded document alone could be an error page. Wait for data from the
// current game's socket too, ignoring callbacks from replaced frames.
function roomReady(view){
  if(view!==roomView||!view.loaded||!view.received)return
  renderAudience()
  stopLoading()
  if(!document.querySelector('dialog[open]'))view.frame.focus()
}
function gameSocket(source){
  const view=roomView
  if(!view||view.frame.contentWindow!==source)return
  const scheme=location.protocol==='https:'?'wss://':'ws://'
  const ws=new source.WebSocket(scheme+location.host+'/socket/'+game+(watching?'?watch=1':''),party.tabProtocol)
  view.ws=ws
  view.received=false
  const current=()=>view===roomView&&view.ws===ws
  ws.addEventListener('message',()=>{
    if(!current())return
    view.received=true
    roomReady(view)
  },{once:true})
  ws.addEventListener('close',({code})=>{
    if(!current())return
    view.received=false
    $('#backToRoom').hidden=true
    adminDebug.update(game,false,!!state.active[game]?.debug)
    if(code===4002){
      view.displaced=true
      chat.channel(null)
      renderReadiness()
      stopLoading()
      toast('Du spielst in einem anderen Tab.')
      return
    }
    // Let brief reconnects finish silently. A retry loop must not reset
    // the timeout or hide the two recovery actions.
    if(!loadDialog.open&&!showTimer)showTimer=setTimeout(()=>showLoading(game,true),1200)
  },{once:true})
  return ws
}
function gameUrl(){return '/?spiel='+game+(watching?'&zuschauen=1':'')}
function renderAudience(){
  adminDebug.update(game,!!me.host&&!state.series&&!!roomView?.received,!!state.active[game]?.debug)
  renderReadiness()
  const keys=state.active[game]?.viewerKeys||[]
  if(roomView?.received&&!watching&&keys.includes(me.portraitKey)){
    watching=true
    history.replaceState(null,'',gameUrl())
  }
  $('#backToRoom').hidden=!returnKey()
  const btn=$('#audience')
  btn.hidden=!watching&&!keys.length
  btn.classList.toggle('watching',watching)
  btn.querySelector('span').textContent=watching?'Du schaust zu':'Zuschauer'
  btn.querySelector('b').textContent=keys.length||''
  btn.title=(watching?'Du schaust zu · ':'')+keys.length+' Zuschauer · Alle anzeigen'
  btn.setAttribute('aria-label',btn.title)
}
// These games include bots in their roster and need at least two occupied seats.
const needsOpponent=new Set(['brickstorm','hoehenrausch','jetpackjumble','rohrkrepierer','toyboxtnt','triggerfriends'])
const missingOpponent=room=>room.needsBot||!room.soloStart&&room.count<2&&needsOpponent.has(game)
let invitedRoom=''
$('#gameOffer').addEventListener('close',()=>{invitedRoom='';if(state&&me)render()})
function styleRoom(card,room){
  const badge=card.querySelector('.roomBadge'),faces=card.querySelector('.roomFaces')
  if(!room){
    delete card.dataset.room
    badge.hidden=faces.hidden=true
    faces.replaceChildren()
    return
  }
  const own=ownsSeat(room)
  const kind=invitedRoom===card.dataset.game?'invite':own?'mine':room.phase==='running'?'live':
    room.phase==='finished'?'done':room.count>=room.max&&!room.replaceable?'full':'open'
  card.dataset.room=kind
  badge.textContent={invite:'Einladung',mine:'Dein Raum',live:'Live',done:'Beendet',full:'Voll',open:'Offen'}[kind]
  badge.hidden=false
  const players=state.users.filter(p=>room.playerIds?.includes(p.id)||room.portraitKeys?.includes(p.portraitKey))
  const leader=players.find(p=>p.id===room.leaderId)
  if(leader){players.splice(players.indexOf(leader),1);players.unshift(leader)}
  faces.replaceChildren()
  faces.hidden=!players.length
  for(const p of players.slice(0,3)){
    const face=avatarFor(p)
    face.title=p===leader?'Raumleitung · '+p.name:p.name
    faces.append(face)
  }
  if(players.length>3){
    const more=document.createElement('small')
    more.textContent='+'+(players.length-3)
    more.title=players.slice(3).map(p=>p.name).join(', ')
    faces.append(more)
  }
}
function renderReadiness(){
  const leader=state.active[game]?.leaderId
  const name=party.roomLeader
  $('#playing').title=name?'Raumleitung · '+name:''
  const ready=party.ready, strip=readyStrip, button=readyPart('readyToggle')
  const mine=ready?.players.find(p=>p.id===me.id)
  // Keep the parked strip hidden between the game and result frames.
  strip.hidden=!mine||watching||!!roomView?.displaced||strip.ownerDocument===document
  const frame=roomView?.frame
  const marker=JSON.stringify([ready,strip.hidden,party.host,leader,name,party.roomSeats,state.users.map(p=>p.profileColor)])
  if(roomView?.loaded&&roomView.lastReady!==marker){
    roomView.lastReady=marker
    frame.contentDocument.querySelectorAll('.lc-start').forEach(party.syncStart)
    frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('partyreadychange'))
  }
  if(strip.hidden)return
  const all=readyPart('readyAll')
  all.hidden=!party.host
  all.disabled=ready.all
  strip.dataset.all=String(ready.all)
  const waiting=ready.players.filter(p=>!p.ready)
  const label=(el,value)=>{if(el.textContent!==value)el.textContent=value}
  label(readyPart('readyCount'),(ready.players.length-waiting.length)+' / '+ready.players.length)
  const room=state.active[game]
  const needsBot=party.host&&missingOpponent(room)
  const notice=needsBot?'opponent':ready.all&&party.host?'start':waiting.length?'pending':'host'
  if(strip.dataset.notice!==notice)strip.dataset.notice=notice
  label(readyPart('readyHint'),needsBot?'Lade jemanden ein oder füge einen Bot hinzu.':
    ready.all?party.host?'Alle bereit · Du kannst starten':'Alle bereit · Warte auf den Host':waiting.length?'Noch nicht bereit':'Warte auf den Host')
  const names=readyPart('readyNames')
  const listed=needsBot?[]:waiting.length?waiting:name&&!party.host?[{id:leader,name}]:[]
  const key=JSON.stringify([!!waiting.length,listed.map(p=>[p.id,p.name,party.playerColor(p.id)])])
  if(names.dataset.list!==key){
    names.dataset.list=key
    names.replaceChildren()
    for(const [index,p] of listed.entries()){
      if(index)names.append(' · ')
      if(!waiting.length)names.append(window.lancadeText?.('Raumleitung')??'Raumleitung',' · ')
      const nick=document.createElement('span')
      nick.translate=false
      nick.textContent=p.name
      names.append(tintPlayer(nick,party.playerColor(p.id)))
    }
  }
  readyPart('readyStatus').title=names.textContent
  label(button,mine.ready?'Bereit':'Bereit?')
  button.setAttribute('aria-pressed',String(mine.ready))
  button.title=mine.ready?'Bereit zurücknehmen':'Ich bin bereit'
}
readyPart('readyToggle').onclick=()=>{
  const ready=party.ready, mine=ready?.players.find(p=>p.id===me.id)
  if(!mine||watching||roomView?.displaced)return
  send({type:'ready',game,key:ready.key,ready:!mine.ready})
  roomView?.frame.focus()
}
readyPart('readyAll').onclick=()=>{
  const ready=party.ready
  if(!party.host||watching||roomView?.displaced||ready?.all||!ready?.players.some(p=>p.id===me.id))return
  send({type:'readyAll',game,key:ready.key})
  roomView?.frame.focus()
}
$('#audience').onclick=()=>show('rosterDialog')
function enter(id,watch=false){
  if(!Object.hasOwn(titles,id)||game)return
  brawler.stop()
  window.BrawlAudio.setLobby(false)
  clearTimeout(toastTimer);$('#toast').hidden=true
  game=id
  chat.channel(id,titles[id])
  watching=watch
  plan.play(state.series)
  history[state.series||requested()===id?'replaceState':'pushState']({fromLobby:true},'',gameUrl())
  renderAudience()
  for(const el of document.querySelectorAll('dialog[open]:not(#roomLoad)'))el.close()
  if(!opening)showLoading(id)
  opening=null
  $('#home').hidden=true;$('#stage').hidden=false
  $('#playing').textContent=titles[id];updateTitle()
  mountGame(id)
  renderInvites()
}
function mountGame(id){
  LANcadeRetro.mount(id)
  parkReady()
  const frame=document.createElement('iframe')
  const view=roomView={frame}
  frame.title=titles[id];frame.allowFullscreen=true
  frame.allow='fullscreen; gamepad; autoplay'
  frame.src='/'+id+'/'
  frame.onload=()=>{
    if(view!==roomView||!frame.contentDocument)return
    frame.contentWindow.addEventListener('keydown',leaveShortcut,true)
    frame.contentWindow.addEventListener('keydown',adminDebug.shortcut,true)
    LANcadeRetro.attach(frame)
    chat.room(frame)
    party.mouse?.attach(frame)
    plan.frame(frame,id)
    view.loaded=true
    roomReady(view)
  }
  $('#game').replaceChildren(frame)
}
const pendingLeaves=[]
function exit(notify=true,rendering=false){
  if(!game)return
  adminDebug.update('',false,false)
  parkReady()
  chat.channel(null)
  chat.room(null)
  LANcadeRetro.mount(null)
  const id=game;game=''
  watching=false
  roomView=null
  stopLoading()
  plan.leave()
  if(notify){
    const message={type:'leave',game:id,round:state?.series?.round}
    if(socket?.readyState===1)send(message)
    else pendingLeaves.push(message)
  }
  for(const el of document.querySelectorAll('dialog[open]'))el.close()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  $('#game').replaceChildren()
  $('#home').hidden=false;$('#stage').hidden=true;updateTitle()
  window.BrawlAudio.setLobby(true)
  history.replaceState(null,'','/')
  if(rendering)renderInvites()
  else render()
  returnToCard(id)
}
function leaveShortcut(e){
  if(!game||e.code!=='F8'||e.ctrlKey||e.altKey||e.metaKey||e.repeat||document.querySelector('dialog[open]'))return
  e.preventDefault();e.stopImmediatePropagation()
  back()
}
window.addEventListener('keydown',leaveShortcut,true)
function returnKey(){
  if(up&&game&&party.host&&!state.series&&roomView?.received&&!roomView.displaced)
    return state.active[game]?.returnKey
}
function releaseGamePointer(view){
  const doc=view?.frame.contentDocument
  if(doc?.pointerLockElement)doc.exitPointerLock()
  if(doc?.fullscreenElement)doc.exitFullscreen().catch(()=>{})
}
function backToRoom(){
  const key=returnKey(),view=roomView
  if(!key)return
  releaseGamePointer(view)
  const accept=()=>{
    if(view===roomView&&key===returnKey())send({type:'backToRoom',game,key})
  }
  if(state.active[game].phase==='finished')return accept()
  confirmChoice('Zurück zur Spiellobby?',
    'Die laufende Runde wird für alle abgebrochen und nicht gewertet. Ihr bleibt im selben Spielraum.',
    'Zur Spiellobby',accept)
}
function back(){
  if(!game)return
  if(roomView?.displaced)return exit(false)
  const room=state?.active[game]
  if(room?.phase!=='running')return exit()
  const view=roomView
  releaseGamePointer(view)
  const info=watching?'Du beendest das Zuschauen. Die Runde läuft für die anderen weiter.':
    'Du gibst deinen Platz für diese Runde auf. Die anderen spielen weiter. Wenn du als Letzter gehst, endet die Runde.'+
    (state.series?' Du erhältst für diese Runde keine Session-Punkte.':'')
  confirmChoice(titles[game]+' verlassen?',info,'Zur Lobby',()=>{
    if(view===roomView&&!view?.displaced)exit()
  })
}
window.onpopstate=()=>{
  if(opening)cancelOpening()
  else if(game&&requested()!==game){history.replaceState(null,'',gameUrl());back()}
  else if(!game&&requested()){pending=requested();render()}
}
const exitRating=$('#exitRating')
$('#rateLater').onclick=()=>exitRating.close()
exitRating.onchange=()=>{$('#sendRating').disabled=false}
function offerRating(id,ws){
  if(game||opening||document.querySelector('dialog[open]')){
    send({type:'exitRating',game:id})
    return
  }
  const form=exitRating.querySelector('form')
  form.reset()
  exitRating.returnValue=''
  $('#exitRatingGame').textContent=titles[id]
  $('#sendRating').disabled=true
  exitRating.onclose=()=>{
    if(ws!==socket||ws.readyState!==1)return
    const stars=exitRating.returnValue==='send'?Number(form.elements.stars.value):undefined
    send({type:'exitRating',game:id,stars})
  }
  show('exitRating')
}
const cardRatings=new Map()
window.addEventListener('lancadelanguage',()=>{
  for(const [card,rating] of cardRatings)showCardRating(card,rating)
})
function showCardRating(card,{average,count,global,cached,names}){
  const badge=card.querySelector('.card-rating')
  const en=document.documentElement.lang==='en'
  const score=count?average.toFixed(1).replace('.',en?'.':','):'–'
  badge.firstElementChild.textContent=score
  badge.lastElementChild.textContent='('+count+')'
  const label=count?score+(en?' out of 5 · ':' von 5 · ')+count+
    (en?(count===1?' rating':' ratings'):(count===1?' Bewertung':' Bewertungen')):
    (en?'No ratings yet':'Noch keine Bewertungen')
  const source=global?(cached?(en?'LANdash · last update':'LANdash · letzter Stand'):'LANdash'):(en?'Local':'Lokal')
  badge.ariaLabel=source+' · '+label
  badge.dataset.tip=badge.ariaLabel+(names?.length?'\n'+(en?'Rated by ':'Bewertet von ')+names.join(', '):'')
  badge.hidden=false
}
for(const card of cards){
  const id=card.dataset.game
  const rating=document.createElement('span')
  rating.className='card-rating'
  rating.translate=false
  rating.hidden=true
  rating.setAttribute('role','img')
  rating.append(document.createElement('strong'),document.createElement('span'))
  card.querySelector('.facts').append(rating)
  if(card.hasAttribute('data-incompatible')){
    card.title=card.querySelector('.facts span').textContent='Windows-Host erforderlich'
    const button=card.querySelector('.enter')
    button.disabled=true
    button.textContent='Inkompatibel'
    button.setAttribute('aria-label',titles[id]+' · Inkompatibel')
    continue
  }
  const watch=document.createElement('button')
  watch.hidden=true
  watch.className='watch soft'
  watch.innerHTML=svg('eye')+'Zuschauen'
  watch.setAttribute('aria-label',titles[id]+' · Zuschauen')
  watch.onclick=()=>openGame(id,false,true)
  card.querySelector('.enter').after(watch)
  const badge=document.createElement('span'),faces=document.createElement('div')
  badge.className='roomBadge';faces.className='roomFaces'
  badge.hidden=faces.hidden=true
  card.querySelector('.art').append(badge,faces)
  card.querySelector('.enter').onclick=e=>plan.building()?plan.add(id):openGame(id,false,e.currentTarget.hasAttribute('data-watch'))
  card.querySelector('.art').onclick=()=>card.querySelector('.enter').click()
  card.querySelector('.end').onclick=()=>confirmClose(id)
}
function confirmClose(id){
  confirmChoice(titles[id]+' für alle schließen?','Der Spielraum wird geschlossen. Alle kehren zur Party-Lobby zurück und der aktuelle Spielstand geht verloren.','Für alle schließen',()=>send({type:'close',game:id}))
}
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||game||!document.activeElement?.matches('.enter')||document.querySelector('dialog[open]')||!['ArrowLeft','ArrowRight'].includes(e.key))return
  const buttons=cards.filter(c=>!c.hidden).map(c=>c.querySelector('.enter')).filter(b=>!b.disabled)
  const index=buttons.indexOf(document.activeElement)
  if(buttons.length){e.preventDefault();buttons[index<0?0:(index+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length].focus()}
})
async function copy(value=party.url){
  try{
    if(navigator.clipboard)await navigator.clipboard.writeText(value)
    else throw Error()
  }catch{
    const t=document.createElement('textarea');t.value=value;t.style.cssText='position:fixed;top:3px;left:0;opacity:.01'
    ;(document.querySelector('dialog[open]')||document.body).append(t)
    t.focus();t.select()
    let ok=false
    try{ok=document.execCommand('copy')}catch{}
    t.remove()
    if(!ok){prompt('Link zum Kopieren',value);return}
  }
  if($('#invite').open){
    inviteUI.feedback('Link kopiert!')
  }else toast('Link kopiert!')
}
$('#network').onchange=e=>send({type:'network',url:e.target.value})
$('#tvLink').onclick=()=>copy($('#tvLink b').textContent)
$('#tvSettings').onchange=()=>send({type:'tv',enabled:$('#tvEnabled').checked,game:$('#tvGame').value,delay:Number($('#tvDelay').value)})
$('#localGuest').onclick=()=>window.open(location.origin+'/#lancade-guest','_blank','noopener')
$('#guestAddress').onclick=()=>{
  if(party.url)copy(new URL('/',party.url).href)
  $('iframe')?.focus()
}
$('#miniInvite').onclick=$('#share').onclick=party.invite
$('#hostingNotice').onclick=()=>{
  if($('#accessCheck').hidden||state.proxy?.error||state.proxy?.warning)return $('#hosting').click()
  party.invite()
  $('#externalSettings').open=false
  $('#testAccess').click()
}
$('#hosting').onclick=()=>{
  party.invite(true)
  $('#externalSettings').open=true
  $('#invite').scrollTop=0
  $('#modeOptions [aria-pressed=true]').focus({preventScroll:true})
}
$('#back').title='Zur Party-Lobby (F8)'
$('#back').onclick=back
$('#backToRoom').onclick=backToRoom
$('#lobbyKeys').onclick=()=>party.keys.open('lobby')
$('#gameKeys').onclick=()=>party.keys.open(game)
$('#max').hidden=!document.fullscreenEnabled
$('#max').onclick=party.toggleFullscreen=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Vollbild auf diesem Gerät nicht verfügbar.')}
  $('iframe')?.focus()
}
$('#help').onclick=()=>show('support')
$('#readLicences').onclick=async()=>{
  if(!window.LANcadeWindow&&!window.LANcadeDesktop)return window.open('/lizenzen.txt','_blank','noopener')
  const text=$('#licences pre')
  show('licences')
  try{text.textContent=await (await fetch('/lizenzen.txt')).text()}
  catch{text.textContent='Lizenzen konnten nicht geladen werden.'}
}
let partySearch,tvPicker
$('#other').onclick=async()=>{
  $('#invalid').textContent=''
  show('joinParty')
  if(!window.LANcadeDesktop||!me?.host)return
  const {createHostSearch}=await import('/desktop-search.js')
  if(!$('#joinParty').open)return
  $('#partySearch').hidden=false
  partySearch??=createHostSearch($('#joinParty'),send,'findParty',host=>{
    $('#server').value=host
    $('#addressForm').requestSubmit()
  })
  partySearch.scan()
}
$('#watchTV').onclick=async()=>{
  if(!window.LANcadeDesktop||!me?.host)return
  const {createTVPicker}=await import('/desktop-tv.js')
  tvPicker??=createTVPicker(send)
  tvPicker.open()
}
$('#addressForm').onsubmit=async e=>{
  e.preventDefault()
  try{
    const {partyAddress}=await import('/invite-address.js')
    const url=partyAddress($('#server').value)
    const to=new URL(url.origin)
    const id=inviteGame(url)
    if(Object.hasOwn(titles,id))to.searchParams.set('spiel',id)
    if(url.searchParams.get('zuschauen')==='1')to.searchParams.set('zuschauen','1')
    location.assign(to.href)
  }catch{$('#invalid').textContent='Bitte eine interne IPv4-Adresse oder eine öffentliche HTTPS-Adresse mit IPv4 eingeben.'}
}
for(const el of document.querySelectorAll('dialog:not(#roomLoad)')){
  const dismiss=()=>{if(el.id!=='who'||me?.name)el.close()}
  el.querySelector('.x')?.addEventListener('click',dismiss)
  el.addEventListener('click',e=>{
    if(e.target!==el)return
    const r=el.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()
  })
  el.addEventListener('close',()=>{if(game&&!document.querySelector('dialog[open]'))$('iframe')?.focus()})
}
$('#cancel').onclick=()=>$('#confirm').close()
function connect(){
  if(isTV||pageHidden||socket?.readyState<2)return
  clearTimeout(reconnect)
  const scheme=location.protocol==='https:'?'wss://':'ws://'
  const ws=socket=new WebSocket(scheme+location.host+'/socket/party',party.tabProtocol)
  ws.onopen=()=>{
    for(const message of pendingLeaves.splice(0))send(message)
    lastPong=Date.now()
    if(location.protocol==='https:'&&/^#check=[a-f0-9-]{36}$/.test(location.hash)){
      send({type:'checkAccess',id:location.hash.slice(7)})
      history.replaceState(null,'',location.pathname+location.search)
    }
  }
  ws.onmessage=e=>{
    if(socket!==ws)return
    lastPong=Date.now()
    const m=JSON.parse(e.data)
    if(m.type==='partyHost'){
      partySearch?.receive(m)
    }else if(m.type==='tvHost'){
      tvPicker?.receive(m)
    }else if(m.type==='adminDebug'){
      adminDebug.receive(m)
    }else if(m.type==='brawl'){
      brawler.frame(m)
    }else if(m.type==='me'){
      rememberGuest(m)
      me=m
      LANcadeRetro.profile(party.preferenceProfile)
      chat.identify(me,party.preferenceProfile)
      if(me.name)party.keys.profile(me.name,me.keyProfile)
      if(me.name&&$('#who').open)$('#who').close()
      // The first complete lobby state follows name confirmation. Wait for
      // it before resolving a direct game invitation via link.
      if(up&&(!me.name||state.users.some(u=>u.id===me.id)))render()
    }else if(['chat','chatHistory','chatError'].includes(m.type)){
      chat.receive(m)
    }else if(m.type==='ratingOffer'){
      if(m.game&&me?.linked)offerRating(m.game,ws)
      else exitRating.close()
    }else if(m.type==='cardRatings'){
      for(const card of cards){
        const rating=m.ratings[card.dataset.game]
        if(rating){
          cardRatings.set(card,rating)
          showCardRating(card,rating)
        }
      }
    }else if(m.type==='gameRating'&&roomView&&m.game===game){
      roomView.rating=m
      const target=roomView.frame.contentWindow
      target.dispatchEvent(new target.Event('partyratingchange'))
    }else if(m.type==='dashboard'||m.type==='dashboardError'){
      dashboardUI.update(m,me)
    }else if(m.type==='accessTest'){
      if(me?.host)inviteUI.accessTest(m)
      else if(m.success)$('#nameError').textContent='HTTPS und WebSocket bestätigt. Du kannst jetzt beitreten.'
    }else if(m.type==='publicIp'&&me?.host){
      inviteUI.publicIp(m)
    }else if(m.type==='pings'&&me){
      renderPings(m.values)
    }else if(m.type==='state'){
      const versionChanged=state?.version!==m.version
      updatePictures(m.users)
      const oldLeader=game&&state?.active[game]?.leaderId
      state=m;up=true;wait=400;$('#offline').hidden=true
      if(versionChanged){
        $('#lobbyVersion').textContent='v'+state.version
        updateTitle()
      }
      render()
      if(game&&oldLeader&&state.active[game]?.leaderId!==oldLeader&&party.host)toast('Du leitest jetzt den Spielraum.',true)
      // Reissue a lost request once the new party socket has a fresh snapshot.
      if(opening&&opening.socket!==ws)requestEntry()
    }else if(m.type==='gameInvite'){
      if(!opening&&!game&&inviteUI.receive(m,state)){
        invitedRoom=m.game;render()
      }
    }else if(m.type==='inviteStatus'){
      inviteUI.status(m)
    }else if(m.type==='confirmStart'&&me.host&&state?.series?.key===m.key){
      confirmChoice('Ohne alle starten?',m.missing.join(', ')+' – noch nicht im Spielraum. Wer zu spät kommt, kann diese Runde verpassen.',
        'Trotzdem starten',()=>send({type:'series',action:'confirmStart',key:m.key,request:m.request}))
    }else if(m.type==='denied'){
      if(m.request!=null&&m.request!==opening?.request)return
      if(opening?.id===m.game)cancelOpening()
      if(game===m.game)exit(false)
      if(!game&&requested()===m.game)history.replaceState(null,'','/')
      toast(titles[m.game]+' · '+m.message)
    }else if(m.type==='error'){
      guestSubmission=null
      if($('#who').open)$('#nameError').textContent=m.message
      else toast(m.message)
    }else if(m.type==='enter'&&opening?.id===m.game&&opening.request===m.request)enter(m.game,m.watch)
  }
  ws.onclose=e=>{
    if(socket!==ws||pageHidden)return
    exitRating.close()
    adminDebug.update(game,false,!!state?.active[game]?.debug)
    dashboardUI.offline()
    partySearch?.close()
    tvPicker?.close()
    inviteUI.offline()
    chat.offline()
    brawler.stop()
    if(e.code===4003){location.reload();return}
    up=false;$('#offline').hidden=false
    $('#backToRoom').hidden=true
    if(me)renderPings({})
    renderServer()
    $('#status span').textContent='Verbinde …'
    for(const button of document.querySelectorAll('.card .enter,.card .watch'))button.disabled=true
    reconnect=setTimeout(connect,wait);wait=Math.min(wait*1.6,4000)
  }
}
function probe(){
  if(pageHidden)return
  if(socket?.readyState===1){
    if(Date.now()-lastPong>19000){socket.close();socket=null;up=false;connect()}
    else send({type:'ping'})
  }else if(socket?.readyState!==0)connect()
}
addEventListener('pagehide',()=>{pageHidden=true;socket?.close()})
addEventListener('pageshow',e=>{pageHidden=false;if(e.persisted)location.reload()})
addEventListener('online',probe)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)probe()})
setInterval(probe,6500)
import('./mouse.js').then(({setupMouse})=>{
  party.mouse=setupMouse(()=>({id:game,running:state?.active[game]?.phase==='running'}))
  const frame=$('#game iframe')
  if(frame?.contentDocument?.readyState==='complete')party.mouse.attach(frame)
})
skyline($('#skyline'))
if(isTV){
  watching=true
  me={id:'tv',name:'LANcade TV',host:false}
  party.invite=party.back=party.openKeys=()=>{}
  import('./tv.js').then(({startTV})=>startTV({party,titles,brawler,avatarFor,update(data){
    game=data.game
    state={users:data.users,series:data.series,active:game?{[game]:data.room}:{}}
    updatePictures(data.users)
  }}))
}else{covers();connect()}
