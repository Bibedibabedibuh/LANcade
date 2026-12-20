'use strict'
const titles={kickring:'Kickring',dagebaem:'DAGEBÄM!',jetoni:'Jetoni Wars',galopp:'Galopp Blitz',aimgott:'Aim Gott'}
const genres={kickring:'Arena-Fußball',dagebaem:'Cage Chaos',jetoni:'Münzschieber',galopp:'Rhythmusrennen',aimgott:'Reflex-Shooter'}
const capacity={kickring:'2–8',dagebaem:'2–8',jetoni:'2–12',galopp:'1–12',aimgott:'1–12'}
const cards=[...document.querySelectorAll('[data-game]')]
const requested=()=>new URLSearchParams(location.search).get('spiel')
let pending=requested(), game='', me, state, socket, qrUrl, qrData, reconnect, wait=400, avatar, toastTimer, lastPong
let up=false, lastPeople='', pageHidden=false
let wifiPhase='off', wifiOrigin=''
const wifiRunning=()=>['starting','on','stopping'].includes(wifiPhase)
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
function qrImage(value){
  const code=qrcode(0,'M');code.addData(value);code.make()
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(code.createSvgTag(12).replace('<svg ','<svg shape-rendering="crispEdges" '))
}
const party=window.PARTY={
  keys:window.LANcadeKeys,
  get session(){return !!state?.series},
  get name(){return me?.name},get host(){return me?.host},
  get url(){
    const origin=!me?.host?location.origin+'/':wifiRunning()?wifiOrigin:state?.chosen
    return origin?origin+(game?'?spiel='+game:''):''
  },
  qr(){
    if(!party.url)return ''
    if(qrUrl!==party.url){
      qrData=qrImage(party.url)
      qrUrl=party.url
    }
    return qrData
  },
  invite(){
    if(me?.host&&wifiRunning())return openWifi()
    renderQr();show('invite')
  },
  back(){back()}
}
function show(id){const dialog=$('#'+id);if(!dialog.open)dialog.showModal()}
function toast(text){
  clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').hidden=false
  toastTimer=setTimeout(()=>$('#toast').hidden=true,3600)
}
function send(data){
  if(socket?.readyState!==1){toast('Verbindung wird wiederhergestellt …');return}
  socket.send(JSON.stringify(data))
}

const wifiErrors={
  PROTECTION:'Windows konnte den Zugriff auf den Host-PC nicht ausreichend einschränken. Das Party-WLAN bleibt aus.',
  CANCELLED:'Die Windows-Abfrage wurde abgebrochen. Für den temporären Netzwerkfilter sind Administratorrechte nötig.',
  BUSY:'Windows nutzt bereits ein Direktnetz. Beende gegebenenfalls den mobilen Hotspot oder die drahtlose Anzeige und versuche es erneut.',
  NO_WIFI:'Für das Party-WLAN braucht der Host-PC einen WLAN-Adapter mit Wi-Fi Direct.',
  RADIO_OFF:'Schalte WLAN am Host-PC ein und deaktiviere den Flugmodus.',
  ACCESS_DENIED:'Windows verweigert den Zugriff. Prüfe, ob du das Party-WLAN und den Netzwerkfilter auf diesem PC starten darfst.',
  UNSUPPORTED:'Dieser PC unterstützt das benötigte Wi-Fi Direct nicht.',
  TIMEOUT:'Windows hat zu lange gebraucht. Bestätige die Windows-Abfrage beim nächsten Versuch direkt.',
  NO_IP:'Windows hat dem Party-WLAN keine eindeutige private Adresse zugewiesen.',
  ABORTED:'Windows hat das Party-WLAN unterbrochen. Prüfe den WLAN-Adapter.',
  IP_LOST:'Die Adresse des Party-WLANs ist nicht mehr verfügbar. Das WLAN wurde beendet.',
  LISTENER:'Windows kann hier keine Handys annehmen. Prüfe den WLAN-Treiber.',
  HELPER:'Der Windows-Helfer für das Party-WLAN konnte nicht gestartet werden.',
  DISABLED:'Starte LANcade auf einem Windows-PC mit WLAN, um diese Funktion zu nutzen.',
  FAILED:'Windows konnte das Party-WLAN nicht aufbauen. Prüfe, ob WLAN und Wi-Fi Direct verfügbar sind.'
}
function clearWifiCodes(){
  $('#wifiCards').hidden=true
  for(const id of ['#wifiNetworkQr','#wifiGameQr'])$(id).removeAttribute('src')
  for(const id of ['#wifiName','#wifiPassword','#wifiLink'])$(id).textContent=''
  $('#wifiCards details').open=false
}
function updateWifi(message){
  const {phase,ip,error}=message, previous=wifiPhase, dialog=$('#wifiDialog')
  wifiPhase=phase
  wifiOrigin=phase==='on'?'http://'+ip+':'+location.port+'/':''
  if(wifiRunning()&&$('#invite').open)$('#invite').close()
  const ready=phase==='on', stopping=phase==='stopping', failed=phase==='failed'
  dialog.dataset.phase=phase
  $('#wifiStart span').textContent=ready?'WLAN-Codes':phase==='starting'?'WLAN startet …':stopping?'WLAN endet …':'Party-WLAN starten'
  $('#wifiReset').hidden=!wifiRunning()
  $('#wifiReset').disabled=$('#wifiStop').disabled=stopping
  $('#wifiRetry').hidden=!failed
  $('#wifiStop').hidden=$('#wifiFooter span').hidden=failed
  $('#wifiPrivacy').hidden=!ready
  if(!ready||!dialog.open)clearWifiCodes()
  if(phase==='off'){
    dialog.close()
    if(previous==='stopping')toast('Party-WLAN beendet. Die vorherige Netzwerkauswahl gilt wieder.')
  }else if(failed){
    $('#wifiTitle').textContent='Party-WLAN ist aus'
    $('#wifiStatus').textContent=wifiErrors[error]||wifiErrors.FAILED
    if(previous!=='off'&&!dialog.open)show('wifiDialog')
  }else if(ready){
    $('#wifiTitle').textContent='Handys verbinden'
    $('#wifiStatus').textContent='Auch bei „Kein Internet“ im WLAN bleiben. Schon verbunden? Nur Code 2 scannen.'
    // Keep the session key out of the URL cache and remove it when the dialog closes.
    if(dialog.open&&message.ssid&&message.password){
      if($('#wifiName').textContent!==message.ssid||$('#wifiPassword').textContent!==message.password){
        $('#wifiNetworkQr').src=qrImage('WIFI:T:WPA;S:'+message.ssid+';P:'+message.password+';;')
        $('#wifiName').textContent=message.ssid
        $('#wifiPassword').textContent=message.password
      }
      $('#wifiCards').hidden=false
    }
  }else{
    $('#wifiTitle').textContent=stopping?'Party-WLAN wird beendet …':'Party-WLAN wird eingerichtet …'
    $('#wifiStatus').textContent=stopping?'Windows trennt die Handys und entfernt den temporären Netzwerkfilter.':'Bestätige die Windows-Abfrage. LANcade richtet den temporären Netzwerkfilter für den Host-PC ein, bevor die Handys beitreten können.'
    if(phase==='starting'&&message.stage==='filter'){
      $('#wifiTitle').textContent='Zugriff auf den PC absichern …'
      $('#wifiStatus').textContent='Die Windows-Freigabe ist da. LANcade richtet die Filter für das Party-WLAN ein und prüft sie.'
    }else if(phase==='starting'&&message.stage==='address'){
      $('#wifiTitle').textContent='WLAN-Adresse wird ermittelt …'
      $('#wifiStatus').textContent='Die Filter sind aktiv. Sobald Windows dem Party-WLAN eine Adresse zuweist, erscheinen beide Codes.'
    }
  }
  renderQr()
}
function openWifi(){
  if(!me?.host||!up)return
  $('#invite').close()
  if(!wifiRunning()){
    updateWifi({phase:'starting'})
    show('wifiDialog')
    send({type:'wifi',action:'start'})
  }else{
    show('wifiDialog')
    send({type:'wifi',action:'status'})
  }
}
function forgetWifi(){
  clearWifiCodes()
  $('#wifiDialog').close()
  $('#wifiActions').hidden=$('#inviteStartWifi').hidden=true
  wifiPhase='off';wifiOrigin=''
}
$('#wifiDialog').addEventListener('close',()=>{if(!$('#wifiDialog').open)clearWifiCodes()})
$('#wifiStart').onclick=$('#inviteStartWifi').onclick=$('#wifiRetry').onclick=openWifi
$('#wifiReset').onclick=$('#wifiStop').onclick=()=>{
  if(me?.host&&wifiRunning())send({type:'wifi',action:'stop'})
}
function iconPicker(i){
  avatar=i
  Array.from($('#avatars').children).forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)))
}
for(const [i,[name]] of swatches.entries()){
  const b=document.createElement('button');b.type='button';b.title=name;b.setAttribute('aria-label',name)
  b.append(avatarSprite(i));b.onclick=()=>iconPicker(i);$('#avatars').append(b)
}
function editName(){
  if(me.linked)return dashboardUI.open('account')
  $('#nick').value=me.name
  $('#whoTitle').textContent=me.name&&me.name!=='Host'?'Dein Konto':'Anmelden'
  $('#intro').textContent=!me.name&&titles[pending]?'DIREKT ZU '+titles[pending].toUpperCase():'LANCADE'
  $('#saveName').textContent=me.name?'Gastprofil speichern':'Als Gast spielen'
  $('#cancelName').hidden=!me.name
  $('#hostSettings').hidden=!me.host
  $('#nameError').textContent=''
  iconPicker(me.avatar);show('who')
  $('#dashboardOpen').focus()
}
$('#nameForm').onsubmit=e=>{
  e.preventDefault()
  if(!up){$('#nameError').textContent='Warte auf den Party-Server …';return}
  send({type:'name',name:$('#nick').value,avatar})
}
$('#who').oncancel=e=>{if(!me?.name)e.preventDefault()}
$('#profile').onclick=editName
const dashboardUI=window.createDashboardUI({send,show,qrImage})
$('#rosterButton').onclick=()=>show('rosterDialog')
const brawler=window.createBrawl({
  keys:party.keys,send,editName,toast,
  active:()=>up&&!game&&!!me?.name&&!pageHidden&&socket?.readyState===1
})
const plan=window.createSeriesUI({titles,send,toast,confirmChoice,show,svg,render})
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
    name.textContent=p.name;label.append(name)
    const image=avatarFor(p)
    const status=document.createElement('small')
    if(self)name.textContent+=' (du)'
    status.textContent=p.game?titles[p.game]:'Lobby'
    node.append(image,label,status)
    $('#onlinePlayers').append(node)
  })
}
function renderServer(){
  if(!window.LANcadeDesktop || !me?.host)return
  const bar=$('#serverBar'),ready=wifiPhase==='on'
  const url=up?(wifiRunning()?wifiOrigin:state?.chosen):''
  const adapter=state?.origins?.find(n=>n.url===url)
  const count=state?.users.filter(u=>!u.host).length||0
  document.body.classList.add('desktop')
  bar.hidden=false
  bar.classList.toggle('waiting',!up)
  $('#serverState').textContent=up?'Server läuft':'Verbinde …'
  $('#serverVersion').textContent=state?.version?'v'+state.version+(state.offlineCheck?' · Offline':''):''
  $('#serverVersion').title=state?.offlineCheck?'Die Online-Prüfung war beim Start nicht möglich.':'Installierte Version'
  $('#hostAddress b').textContent=location.host
  $('#serverNetwork').textContent=!up?'':ready?'Party-WLAN':wifiRunning()?'WLAN wird umgestellt …':adapter?.name||'Nur lokal'
  $('#serverGuests b').textContent=!up?'–':count===1?'1 Gast':count+' Gäste'
  $('#guestAddress').hidden=!url
  $('#guestAddress b').textContent=url?new URL(url).host:''
}
function renderQr(){
  renderServer()
  if(!me||!state)return
  const url=party.url,qr=party.qr()
  const active=me.host&&wifiRunning(), ready=wifiPhase==='on'
  const joined=ready&&me.host?state.wifiGuests||0:0
  $('#wifiJoined').hidden=!joined
  $('#wifiJoined').textContent=joined?'✓ '+joined+(joined===1?' Gast':' Gäste')+' in der Lobby':''
  $('#wifiActions').hidden=!me.host||!up
  $('#inviteStartWifi').hidden=!me.host||!up||active
  $('#status span').textContent=!up?'Verbinde …':active?'Party-WLAN':!url?'Kein LAN':'Verbunden'
  $('#status').classList.toggle('bad',!up||!url)
  for(const id of ['#miniQr','#bigQr']){
    const node=$(id);node.hidden=!qr
    if(qr&&node.getAttribute('src')!==qr)node.src=qr
    if(!qr)node.removeAttribute('src')
  }
  if(ready&&!$('#wifiCards').hidden&&$('#wifiLink').textContent!==url){
    $('#wifiTarget').textContent=game?titles[game]+' öffnen':'Lobby öffnen'
    $('#wifiGameQr').src=qr
    $('#wifiLink').textContent=url
  }
  $('#noLan').hidden=!!qr
  $('#noLan').textContent=active?'Bitte warten …':'Kein privates LAN gefunden'
  $('#invites p').textContent=active?ready?'Im Party-WLAN scannen.':'Party-WLAN wird umgestellt …':!qr?'Party-WLAN starten oder LAN verbinden.':me.host?'Eigenes LAN · ohne Party-Schutz':'Im selben WLAN den Code scannen.'
  for(const id of ['#smallCopy','#copyLink']){
    $(id).hidden=!url
    $(id+' b').textContent=url?.replace('http://','').replace(/\/$/,'')||''
  }
  $('#inviteTitle').textContent=game?titles[game]+' beitreten':'Der Party beitreten'
  $('#inviteText').textContent=qr?me.host?'Diesen Code nur im vertrauten LAN nutzen. Der Schutz des Party-WLANs gilt dort nicht.':'Im selben WLAN scannen oder die Adresse im Browser öffnen.':'Starte das Party-WLAN oder verbinde den Host-PC mit einem privaten LAN.'
  const select=$('#network')
  const origins=me.host&&!active?state.origins||[]:[]
  select.hidden=$('#networks').hidden=origins.length<2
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
  $('#username').textContent=signIn?'Anmelden':me.name
  $('#icon').replaceChildren(avatarFor(me))
  dashboardUI.decorate()
  $('#profile').hidden=!me.name
  $('#role').hidden=$('#other').hidden=!me.host
  $('#pick').textContent=me.host?'Spiel wählen':'Spiele'
  const any=Object.keys(state.active).length
  $('#hint').textContent=me.host?'':any?'Wähle eine offene Runde.':'Der Host wählt gleich ein Spiel.'
  $('#tip').textContent=me.host?'Nach dem Öffnen legst du die Spielregeln fest und startest die Runde.':'Für eine neue Runde einfach in der Lobby bleiben.'
  const building=plan.render(state,me)
  for(const card of cards){
    const id=card.dataset.game,room=state.active[id]
    const btn=card.querySelector('.enter'),sub=card.querySelector('.facts span')
    if(building){
      card.classList.remove('open')
      card.querySelector('.end').hidden=true
      btn.disabled=!up||plan.full()
      btn.setAttribute('aria-label',titles[id]+' hinzufügen')
      btn.innerHTML=svg('plus')+'<span>Hinzufügen</span>'
      sub.textContent=genres[id]
      card.querySelector('.facts b').textContent=plan.count(id)+' ×'
      continue
    }
    const running=room?.phase==='running',full=room?.count>=room?.max
    const own=room&&(me.host||room.names.includes(me.name))
    card.classList.toggle('open',!!room)
    sub.textContent=room?running?'Runde läuft':room.phase==='finished'?'Runde beendet':full?'Voll':room.training?'Training · offen':'Offen':genres[id]
    card.querySelector('.facts b').textContent=room?room.count+' / '+room.max:capacity[id]
    card.querySelector('.end').hidden=!me.host||!room
    const waiting=id==='jetoni'&&room&&!own&&(running||full||room.phase==='finished')
    btn.disabled=!up||!me.name||(!room&&!me.host)||!!waiting
    const label=!up?'Verbinde …':!room?(me.host?'Spiel öffnen':'Warte auf Host'):own?'Zum Spiel':waiting?full?'Voll':'Nächste Runde':(running||full)&&room.spectate?'Zuschauen':'Beitreten'
    btn.innerHTML=(btn.disabled?'':svg('play'))+'<span>'+label+'</span>'
    btn.setAttribute('aria-label',titles[id]+' · '+label)
  }
  renderPeople();renderQr()
  if(!me.name){if(!$('#who').open)editName();return}
  if(game&&(!state.active[game]||plan.stale(state.series))){
    const shared=!!state.series||plan.inRound()
    exit(false)
    if(!shared)toast('Der Host hat das Spiel geschlossen.')
  }
  if(state.series){
    pending=null
    const target=plan.autoEnter(state.series,me)
    if(target&&!game)enter(target)
    else if(!game&&requested())history.replaceState(null,'','/')
    return
  }
  if(pending&&!game){
    const id=pending;pending=null
    if(titles[id]&&state.active[id])send({type:'open',game:id})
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
function enter(id){
  if(!titles[id]||game===id)return
  brawler.stop()
  clearTimeout(toastTimer);$('#toast').hidden=true
  game=id
  plan.play(state.series)
  if(requested()!==id)history[state.series?'replaceState':'pushState']({fromLobby:true},'','/?spiel='+id)
  for(const el of document.querySelectorAll('dialog[open]'))el.close()
  const frame=document.createElement('iframe')
  frame.title=titles[id];frame.allowFullscreen=true
  frame.allow='fullscreen; gamepad; autoplay'
  frame.src='/'+id+'/'
  $('#home').hidden=true;$('#stage').hidden=false
  $('#playing').textContent=titles[id];document.title=titles[id]+' · LANcade'
  $('#game').replaceChildren(frame)
  frame.onload=()=>{if(frame.isConnected){plan.frame(frame,id);frame.focus()}}
  renderQr()
}
function exit(notify=true){
  if(!game)return
  const id=game;game=''
  plan.leave()
  if(notify)send({type:'leave',game:id})
  for(const el of document.querySelectorAll('dialog[open]'))el.close()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  $('#game').replaceChildren()
  $('#home').hidden=false;$('#stage').hidden=true;document.title='LANcade · Party-Lobby'
  history.replaceState(null,'','/')
  renderQr()
  if(state?.series)$('#series').scrollIntoView({block:'nearest'})
  else document.querySelector('[data-game="'+id+'"] .enter').focus({preventScroll:true})
}
function back(){
  if(!game)return
  if(state?.active[game]?.phase==='running'&&!me.host){
    const info=game==='jetoni'?'Die Runde läuft weiter. Du kannst im selben Browser wieder einsteigen.':'Wenn du gerade mitspielst, gibst du deinen Platz in dieser Runde auf.'
    confirmChoice('Zur Party-Lobby?',info,'Verlassen',()=>exit())
  }else exit()
}
window.onpopstate=()=>{
  if(game&&requested()!==game){history.replaceState(null,'','/?spiel='+game);back()}
  else if(!game&&requested()){pending=requested();render()}
}
for(const card of cards){
  const id=card.dataset.game
  card.querySelector('.enter').onclick=()=>plan.building()?plan.add(id):send({type:'open',game:id})
  card.querySelector('.art').onclick=()=>card.querySelector('.enter').click()
  card.querySelector('.end').onclick=()=>confirmChoice(titles[id]+' schließen?','Alle kehren zur Party-Lobby zurück. Die Spielstände dieser Runde gehen verloren.','Schließen',()=>send({type:'close',game:id}))
}
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||game||!document.activeElement?.matches('.enter')||document.querySelector('dialog[open]')||!['ArrowLeft','ArrowRight'].includes(e.key))return
  const buttons=cards.map(c=>c.querySelector('.enter')).filter(b=>!b.disabled)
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
    $('#inviteText').textContent='Link kopiert!'
    setTimeout(renderQr,1800)
  }else toast('Link kopiert!')
}
$('#network').onchange=e=>send({type:'network',url:e.target.value})
$('#copyLink').onclick=$('#smallCopy').onclick=()=>copy()
$('#guestAddress').onclick=()=>{
  if(party.url)copy(new URL('/',party.url).href)
  $('iframe')?.focus()
}
$('#miniInvite').onclick=$('.qrBox').onclick=$('#networks').onclick=$('#share').onclick=party.invite
$('#back').onclick=back
$('#lobbyKeys').onclick=()=>party.keys.open('lobby')
$('#gameKeys').onclick=()=>party.keys.open(game)
$('#max').hidden=!document.fullscreenEnabled
$('#max').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Vollbild auf diesem Gerät nicht verfügbar.')}
  $('iframe')?.focus()
}
$('#help').onclick=()=>show('support')
$('#readLicences').onclick=async()=>{
  if(!window.LANcadeDesktop)return window.open('/lizenzen.txt','_blank','noopener')
  const text=$('#licences pre')
  show('licences')
  try{text.textContent=await (await fetch('/lizenzen.txt')).text()}
  catch{text.textContent='Lizenzen konnten nicht geladen werden.'}
}
$('#other').onclick=()=>show('joinParty')
$('#addressForm').onsubmit=e=>{
  e.preventDefault()
  try{
    const s=$('#server').value.trim().replace(/^http:\/\//i,'')
    const url=new URL('http://'+s)
    const h=url.hostname
    if(!/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.)\d+(?:\.\d+){1,2}$/.test(h)||url.username||url.password)throw Error()
    const to=new URL('http://'+h+':'+(url.port||8787))
    if(Object.hasOwn(titles,url.searchParams.get('spiel')))to.search=url.search
    location.assign(to.href)
  }catch{$('#invalid').textContent='Bitte eine gültige private IPv4-Adresse eingeben.'}
}
for(const el of document.querySelectorAll('dialog')){
  const dismiss=()=>{if(el.id!=='who'||me?.name)el.close()}
  el.querySelector('.x')?.addEventListener('click',dismiss)
  el.addEventListener('click',e=>{
    if(e.target!==el)return
    const r=el.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()
  })
  el.addEventListener('close',()=>{if(game)$('iframe')?.focus()})
}
$('#cancel').onclick=()=>$('#confirm').close()
function connect(){
  if(pageHidden||socket?.readyState<2)return
  clearTimeout(reconnect)
  const ws=socket=new WebSocket('ws://'+location.host+'/socket/party')
  ws.onopen=()=>{lastPong=Date.now()}
  ws.onmessage=e=>{
    if(socket!==ws)return
    lastPong=Date.now()
    const m=JSON.parse(e.data)
    if(m.type==='brawl'){
      brawler.frame(m)
    }else if(m.type==='me'){
      me=m
      if(me.name)party.keys.profile(me.name)
      if(!me.host)forgetWifi()
      if(me.name&&$('#who').open)$('#who').close()
      if(up)render()
    }else if(m.type==='dashboard'||m.type==='dashboardError'){
      dashboardUI.update(m,me)
    }else if(m.type==='wifi'&&me?.host){
      updateWifi(m)
    }else if(m.type==='state'){
      state=m;up=true;wait=400;$('#offline').hidden=true
      render()
    }else if(m.type==='error'){
      if($('#who').open)$('#nameError').textContent=m.message
      else toast(m.message)
    }else if(m.type==='enter')enter(m.game)
  }
  ws.onclose=e=>{
    if(socket!==ws||pageHidden)return
    brawler.stop()
    forgetWifi()
    if(e.code===4003){location.reload();return}
    up=false;$('#offline').hidden=false
    renderServer()
    $('#status span').textContent='Verbinde …'
    for(const c of cards)c.querySelector('.enter').disabled=true
    reconnect=setTimeout(connect,wait);wait=Math.min(wait*1.6,4000)
  }
}
function probe(){
  if(pageHidden)return
  if(socket?.readyState===1){
    if(Date.now()-lastPong>19000){forgetWifi();socket.close();socket=null;up=false;connect()}
    else send({type:'ping'})
  }else if(socket?.readyState!==0)connect()
}
addEventListener('pagehide',()=>{pageHidden=true;forgetWifi();socket?.close()})
addEventListener('pageshow',e=>{pageHidden=false;if(e.persisted)location.reload()})
addEventListener('online',probe)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)probe()})
setInterval(probe,6500)
skyline($('#skyline'));covers();connect()

