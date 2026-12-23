// All rooms share the lobby socket. An invitation is an offer, never a seat
// reservation. The normal open request rechecks capacity when it is accepted.
window.createInvites=function({send,openGame,copy,titles,show,qrImage}){
  const el=id=>document.getElementById(id)
  const list=el('invitePlayers'),dialog=el('gameOffer'),settings=el('externalSettings')
  const address=el('publicAddress'),detect=el('detectIp'),result=el('ipResult')
  const port=el('httpsPort'),existing=el('ownProxy'),agree=el('certAgree')
  let gateway={},localIp='',testUrl,testTimer
  function portHelp(){
    const lan=mode==='lan'
    port.disabled=lan
    el('termsLine').hidden=lan||existing.checked||!!gateway.expires
    el('externalForm').querySelector('.primary').disabled=!lan&&!!gateway.configuring
    const number=Number(port.value)||'…'
    el('portTarget').textContent=(existing.checked||number===443?'TCP '+number:'TCP 80 + TCP '+number)+(localIp?' → '+localIp:'')
    el('portInfo').textContent=existing.checked?'Der eigene Proxy übernimmt Zertifikat und WebSockets.':
      number===443?'Nur TCP 443 an Port 443 weiterleiten. LANcade holt und erneuert das Zertifikat automatisch über denselben Port.':
      'Für diesen HTTPS-Port benötigt LANcade zusätzlich TCP 80 für die automatische Zertifikatsprüfung. Innen und außen dieselben Portnummern verwenden.'
  }
  function setAddress(host){
    const [ip,number]=host.split(':')
    address.value=ip
    port.value=number||443
    existing.checked=!!host&&!gateway.integrated
    agree.checked=false
    try{agree.checked=localStorage.getItem('lancade.letsencrypt')==='accepted'}catch{}
  }
  port.oninput=existing.onchange=portHelp
  function endTest(text=''){
    clearTimeout(testTimer)
    testUrl=''
    el('testCode').hidden=el('copyTest').hidden=true
    el('testCode').removeAttribute('src')
    el('testMessage').textContent=text
  }
  function accessTest(msg){
    if(msg.success)return endTest('Testgerät verbunden. HTTPS und WebSocket funktionieren.')
    endTest('WLAN am Handy ausschalten und den QR-Code über Mobilfunk öffnen. Der Testlink gilt zwei Minuten.')
    testUrl=msg.url
    el('testCode').src=qrImage(testUrl)
    el('testCode').hidden=el('copyTest').hidden=false
    testTimer=setTimeout(()=>endTest('Keine Bestätigung. Prüfe Portfreigabe, Firewall und öffentliche IPv4.'),120000)
    el('accessCheck').scrollIntoView({block:'nearest'})
  }
  el('testAccess').onclick=()=>send({type:'checkAccess'})
  el('copyTest').onclick=()=>copy(testUrl)
  const modes={lan:'LAN',internet:'Internet',both:'LAN + Internet'}
  let mode='lan',lookup=0
  function cancelLookup(){
    lookup++
    detect.disabled=false
    result.textContent=''
  }
  function lookupIp(){
    detect.disabled=true
    result.textContent='IPv4 wird über ipify ermittelt …'
    send({type:'publicIp',request:++lookup})
  }
  function publicIp(msg){
    if(msg.request!==lookup)return
    detect.disabled=false
    if(!msg.ip){
      result.textContent='IP nicht ermittelbar. Bitte manuell eintragen.'
      return
    }
    address.value=msg.ip
    result.textContent='IPv4 ermittelt. Bitte Adresse und Port prüfen.'
  }
  function selectMode(next,automatic=false){
    mode=next
    for(const button of settings.querySelectorAll('[data-mode]'))
      button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
    const lan=mode==='lan'
    el('ipSettings').hidden=lan
    address.disabled=lan
    portHelp()
    el('modeHint').textContent=lan?'Nur Gäste im lokalen Netzwerk.':
      mode==='internet'?'Nur der Host und Gäste über den HTTPS-Link.':'Gäste können über das LAN und den HTTPS-Link gleichzeitig spielen.'
    el('modeWarning').textContent=mode==='internet'?'LAN-Gäste werden beim Wechsel getrennt.':
      lan&&settings.dataset.host?'Internet-Gäste werden beim Wechsel getrennt.':
      lan?'Bei jedem Start ist LAN aktiv.':'Jeder mit Zugriff auf den HTTPS-Link kann beitreten.'
    if(lan)cancelLookup()
    else if(automatic&&!address.value.trim()&&!detect.disabled)lookupIp()
  }
  for(const button of settings.querySelectorAll('[data-mode]'))
    button.onclick=()=>selectMode(button.dataset.mode,true)
  detect.onclick=lookupIp
  address.oninput=cancelLookup
  address.onchange=()=>{
    cancelLookup()
    const pasted=/^(?:https:\/\/)?([\d.]+):(\d{1,5})\/?$/i.exec(address.value.trim())
    if(pasted){
      address.value=pasted[1]
      port.value=pasted[2]
      portHelp()
    }
  }
  let rosterKey,room,externalLink,offer,expiry,feedbackTimer
  function addressButton(id,link){
    const button=el(id)
    button.hidden=!link
    button.querySelector('b').textContent=link
    button.onclick=link?()=>copy(link):null
  }
  function feedback(text){
    clearTimeout(feedbackTimer)
    el('inviteFeedback').textContent=text
    feedbackTimer=setTimeout(()=>{el('inviteFeedback').textContent=''},4000)
  }
  function render({game,state,me,url,wifiOrigin}){
    room=game
    if(offer&&(room||!state.active[offer.game]||!state.users.some(p=>p.id===offer.from&&p.game)))dialog.close()
    const available=state.users.filter(p=>p.id!==me.id&&!p.game)
    const key=JSON.stringify([game,state.active[game]?.watchOnly,available])
    if(key!==rosterKey){
      rosterKey=key
      list.replaceChildren()
      el('inviteRoom').textContent=titles[game]||'Party-Lobby'
      el('inviteHint').textContent=!game?'Öffne ein Spiel, um jemanden aus der Lobby einzuladen.':
        !available.length?'Gerade wartet niemand in der Lobby.':state.active[game]?.watchOnly?'Zur laufenden oder vollen Runde zum Zuschauen einladen.':'Wähle die Spieler aus, die du einladen möchtest.'
      if(game)for(const player of available){
        const row=document.createElement('div'),name=document.createElement('b'),button=document.createElement('button')
        name.translate=false
        name.textContent=player.name
        button.className='soft'
        button.textContent='Einladen'
        button.dataset.target=player.id
        button.setAttribute('aria-label',player.name+' einladen')
        button.onclick=()=>send({type:'invitePlayer',game,target:player.id})
        row.append(avatarFor(player),tintPlayer(name,player.profileColor),button)
        list.append(row)
      }
    }
    const host=state.externalHost||''
    const current=state.hostingMode||'lan',internet=current==='internet'
    externalLink=host?'https://'+host+'/'+(game?'?spiel='+game:''):''
    const suffix=game?'?spiel='+game:''
    const wifiGuest=!me.host&&me.playOnly&&location.protocol==='http:'
    const home=me.host?state.homeOrigin:''
    const lanLink=internet||wifiGuest?'':me.host?(home&&home!==wifiOrigin?home+suffix:''):url
    const wifiLink=internet?'':wifiGuest?url:me.host&&wifiOrigin?wifiOrigin+suffix:''
    el('lanLabel').hidden=internet||wifiGuest
    el('missingLan').hidden=internet||wifiGuest||!!lanLink
    addressButton('copyLink',lanLink)
    el('wifiLabel').hidden=internet||(!me.host&&!wifiGuest)
    el('missingWifi').hidden=internet||!me.host||!!wifiLink
    addressButton('copyWifi',wifiLink)
    el('httpsLabel').hidden=!host
    el('copyExternal').hidden=!host
    el('copyExternal').querySelector('b').textContent=externalLink
    el('missingExternal').hidden=!!host||me.host
    settings.hidden=!me.host
    if(!me.host)return
    gateway=state.proxy||{}
    localIp=home?new URL(home).hostname:''
    const message=gateway.configuring?'HTTPS wird eingerichtet. Bitte bis zu zwei Minuten warten.':
      gateway.error||(gateway.warning?'Erneuerung fehlgeschlagen. LANcade versucht es erneut.':
      gateway.expires?'HTTPS · Automatische Erneuerung aktiv · Zertifikat gültig bis '+new Date(gateway.expires).toLocaleString(document.documentElement.lang):
      host?'Eigener HTTPS-Proxy':'')
    el('proxyState').hidden=!message
    el('proxyState').textContent=message
    el('accessCheck').hidden=!host||gateway.configuring||gateway.integrated&&!gateway.expires
    const notice=el('hostingNotice')
    notice.hidden=!host&&!gateway.configuring&&!gateway.error
    const activePort=host.split(':')[1]||'443'
    notice.textContent=gateway.configuring||gateway.error||gateway.warning?message:
      (gateway.integrated&&activePort!=='443'?'Portfreigabe · TCP 80 + TCP ':'Portfreigabe · TCP ')+activePort+' · Erreichbarkeit testen'
    if(settings.dataset.host!==host||settings.dataset.modeActive!==current||settings.dataset.integrated!==String(gateway.integrated)){
      endTest()
      cancelLookup()
      settings.dataset.integrated=String(gateway.integrated)
      settings.dataset.host=host
      settings.dataset.modeActive=current
      settings.open=false
      el('currentMode').textContent=modes[current]
      setAddress(host)
      selectMode(current)
    }else portHelp()
  }
  el('invite').addEventListener('close',()=>{
    cancelLookup()
    settings.open=false
    setAddress(settings.dataset.host||'')
    selectMode(settings.dataset.modeActive||'lan')
  })
  el('copyExternal').onclick=()=>copy(externalLink)
  el('externalForm').onsubmit=e=>{
    e.preventDefault()
    if(mode!=='lan'&&!address.value.trim())return feedback('Bitte eine öffentliche IPv4-Adresse eingeben.')
    if(!el('termsLine').hidden&&!agree.checked)return feedback('Bitte zuerst die Bedingungen von Let’s Encrypt bestätigen.')
    cancelLookup()
    if(mode!=='lan'&&!existing.checked&&agree.checked){
      try{localStorage.setItem('lancade.letsencrypt','accepted')}catch{}
    }
    const ip=address.value.trim().replace(/^https:\/\//i,'').replace(/\/$/,'')
    send({type:'external',mode,address:mode==='lan'?'':ip+':'+port.value,
      proxy:existing.checked?'existing':'integrated',agree:agree.checked})
  }
  function status(msg){
    if(msg.game&&msg.game!==room)return
    feedback(msg.message)
    if(!msg.sent)return
    const button=[...list.querySelectorAll('button')].find(b=>b.dataset.target===msg.target)
    if(!button)return
    button.disabled=true
    button.textContent='Gesendet'
    setTimeout(()=>{button.disabled=false;button.textContent='Einladen'},8000)
  }
  function receive(msg,state){
    const from=state?.users.find(p=>p.id===msg.from&&p.game)
    if(room||!from||!state.active[msg.game]||!Object.hasOwn(titles,msg.game))return
    clearTimeout(expiry)
    offer=msg
    el('offerTitle').textContent=titles[msg.game]
    const name=document.createElement('b')
    name.translate=false
    name.textContent=from.name
    el('offerText').replaceChildren(name,msg.watch?' lädt dich zum Zuschauen ein.':' lädt dich zum Mitspielen ein.')
    el('acceptOffer').textContent=msg.watch?'Zuschauen':'Beitreten'
    show('gameOffer')
    expiry=setTimeout(()=>dialog.close(),30000)
    return true
  }
  dialog.onclose=()=>{clearTimeout(expiry);offer=null}
  el('declineOffer').onclick=()=>dialog.close()
  el('acceptOffer').onclick=()=>{
    if(!offer)return
    const {game,watch}=offer
    dialog.close()
    openGame(game,true,watch)
  }
  return {render,receive,status,feedback,publicIp,accessTest,offline(){endTest();dialog.close();el('invite').close()}}
}
