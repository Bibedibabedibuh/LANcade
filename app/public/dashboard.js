'use strict'
window.createDashboardUI=function({send,show,toast,connected}){
  const el=id=>document.getElementById(id)
  const dialog=el('dashboardDialog')
  let info,me,mode,popup,launching=false,cancelOnReconnect=false
  const handheld=navigator.userAgent.includes('LANcadeHandheld/1')
  if(handheld)el('loginBrowser').target='_self'
  function closePendingTab(){
    // Only the local waiting page belongs to us. Leave the Dashboard tab alone.
    try{if(popup?.location.href==='about:blank')popup.close()}catch{}
    popup=null
    launching=false
    dialog.removeAttribute('data-login')
  }
  function prepareLogin(){
    closePendingTab()
    launching=true
    dialog.setAttribute('data-login','')
    el('loginHint').textContent='Melde dich im Browser an und bestätige nur, wenn beide Codes übereinstimmen. LANcade übernimmt dein Profil automatisch.'
    try{
      if(handheld){
        // The app opens only a tapped, validated LANdash link in the system browser.
        return
      }else if(window.LANcadeWindow){
        // The desktop handles this user gesture and opens the verified URL in the default browser.
        window.open(location.origin+'/#lancade-login','_blank','noopener')
      }else{
        // Reserve the tab during the click, before the asynchronous loginStart reply.
        popup=window.open('about:blank','_blank')
        if(popup){
          popup.opener=null
          popup.document.title='LANDashboard · Anmelden'
          popup.document.body.textContent='LANDashboard wird geöffnet …'
        }
      }
    }catch{
      closePendingTab()
      el('loginHint').textContent='Öffne das LANDashboard unten. Bestätige nur, wenn beide Codes übereinstimmen.'
    }
  }
  function offline(){
    if(mode!=='login'||!dialog.open)return
    closePendingTab()
    el('dashboardFeedback').textContent='Verbindung zur Party unterbrochen. Warte auf die Wiederverbindung.'
    el('loginRetry').hidden=true
  }
  function launchLogin(url){
    if(!launching)return
    launching=false
    if(window.LANcadeWindow)return
    try{
      if(popup&&!popup.closed&&popup.location.href==='about:blank'){
        popup.location.replace(url)
        popup=null
        return
      }
    }catch{}
    closePendingTab()
    el('loginHint').textContent='Öffne das LANDashboard unten. Vergleiche den Code vor der Freigabe. Dein Profil wird automatisch übernommen.'
  }
  const request=(action,fields={})=>{
    el('dashboardFeedback').textContent='Wird geprüft …'
    send({type:'dashboard',action,...fields})
  }
  function open(next){
    mode=info?.linked?'account':next
    show('dashboardDialog')
    if(mode==='login'&&connected())prepareLogin()
    if(info)update(info,me)
    if(mode==='login'&&!connected())return offline()
    if(mode==='login'&&!info?.login){
      el('loginRetry').hidden=true
      request('loginStart')
    }
    if(mode==='code')el('pairCode').focus()
    if(mode==='event')el('eventToken').focus()
  }
  el('dashboardOpen').onclick=el('loginRetry').onclick=()=>open('login')
  el('openCode').onclick=()=>open('code')
  el('hostSettings').onclick=()=>open('event')
  el('dashboardBanner').onclick=()=>open(me?.host?'event':'login')
  el('pairForm').onsubmit=e=>{
    e.preventDefault()
    request('pair',{code:el('pairCode').value})
    e.target.reset()
  }
  el('eventForm').onsubmit=e=>{
    e.preventDefault()
    request('connect',{token:el('eventToken').value.trim()})
    e.target.reset()
  }
  el('dashboardDialog').addEventListener('close',()=>{
    closePendingTab()
    if(mode==='login'){
      if(connected())send({type:'dashboard',action:'loginCancel'})
      else cancelOnReconnect=true
      if(info)delete info.login
    }
    mode=null
    el('pairForm').reset()
    el('eventForm').reset()
    el('dashboardFeedback').textContent=''
  })
  for(const [id,action] of Object.entries({profileRefresh:'profile',profileUnlink:'unlink',eventRefresh:'status',eventUnlink:'disconnect'}))
    el(id).onclick=()=>request(action)
  function decorate(){
    tintPlayer(el('username'),info?.profile?.color)
  }
  function update(m,user){
    if(m.type==='dashboardError'){
      closePendingTab()
      el('dashboardFeedback').textContent=m.message
      if(mode==='login'&&!info?.login)el('loginRetry').hidden=false
      return
    }
    me=user
    if(cancelOnReconnect&&connected()){
      cancelOnReconnect=false
      if(!m.linked){
        send({type:'dashboard',action:'loginCancel'})
        delete m.login
      }
    }
    const signedOut=info?.linked&&!m.linked
    const signedIn=dialog.open&&mode==='login'&&m.linked&&m.profile
    info=m
    if(signedOut&&dialog.open)dialog.close()
    if(m.linked)mode='account'
    const p=m.profile,identity=el('dashboardIdentity'),avatar=identity.querySelector('img')
    el('dashboardFeedback').textContent=''
    el('dashboardTitle').textContent=m.linked?'Dein Konto':mode==='event'?'LAN einrichten':mode==='code'?'Profil koppeln':'Anmelden'
    el('profileSection').hidden=!m.linked
    identity.querySelector('strong').translate=!p?.nickname
    identity.querySelector('strong').textContent=p?.nickname||(m.linked?'Profil gespeichert':'')
    tintPlayer(identity.querySelector('strong'),p?.color)
    tintPlayer(avatar,p?.color)
    const swatch=el('accountColor')
    swatch.hidden=!p?.color
    swatch.style.setProperty('--swatch',p?.color||'')
    swatch.querySelector('span').textContent=p?.color?.toUpperCase()||''
    el('accountName').translate=false
    el('accountName').textContent=p?.realName||''
    identity.querySelector('small').textContent=p?(p.checkedIn?'Eingecheckt':'Noch nicht eingecheckt'):m.linked?'Profil aktuell nicht erreichbar.':''
    avatar.hidden=!p?.avatarUrl
    avatar.onerror=()=>{avatar.hidden=true}
    if(p?.avatarUrl)avatar.src=p.avatarUrl
    else avatar.removeAttribute('src')
    const login=mode==='login'&&dialog.open&&m.login
    el('loginPanel').hidden=!login
    el('loginRetry').hidden=mode!=='login'||!!login||launching
    if(login){
      if(el('loginBrowser').href!==login.url){
        el('loginBrowser').href=login.url
        el('loginCode').textContent=login.code.slice(0,4)+' '+login.code.slice(4)
      }
      launchLogin(login.url)
    }else{
      el('loginBrowser').removeAttribute('href')
      el('loginCode').textContent=''
    }
    el('pairForm').hidden=m.linked||mode!=='code'
    el('linkActions').hidden=!m.linked
    el('dashboardHost').hidden=!me?.host||!['account','event'].includes(mode)
    el('eventForm').hidden=m.connected
    el('eventActions').hidden=!m.connected
    const status=m.playing?.length?m.playing.join(' · '):m.grant?
      (m.grant.fun?'Spaß':'Cup')+' · '+(m.grant.mode==='single'?'Einzelspiel':'Party-Session')+' für '+m.grant.count+' Personen vorbereitet':
      'Ohne passende Freigabe nur Spaßwertung'
    const waiting=m.waiting?m.waiting+' ausstehend':''
    const last=m.last?'Zuletzt gesendet um '+new Date(m.last).toLocaleTimeString('de-DE'):''
    el('eventStatus').textContent=[m.title||'Keine LAN verbunden',m.connected?status:'',waiting,last,m.warning].filter(Boolean).join(' · ')
    const banner=el('dashboardBanner')
    banner.hidden=!m.connected&&!m.warning&&!m.waiting
    banner.querySelector('span').textContent=me?.host?['LANDashboard',m.title,m.connected?status:'',waiting,m.warning].filter(Boolean).join(' · '):
      'LANDashboard · Namen und Ergebnisse werden übertragen'+(p?'':' · Profil koppeln')
    el('dashboardPrivacy').textContent=m.connected?'Der Host meldet Spielnamen, Teilnahme und Ergebnisse an die verbundene LAN. Spiele ohne Freigabe bleiben Spaßrunden.':
      'Ohne verbundene LAN bleiben die Ergebnisse lokal.'
    decorate()
    if(signedIn){
      dialog.close()
      toast('Angemeldet als '+(me?.name||p.nickname))
    }
  }
  return {update,decorate,open,offline}
}
