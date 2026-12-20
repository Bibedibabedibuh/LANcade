'use strict'
window.createDashboardUI=function({send,show,qrImage}){
  const el=id=>document.getElementById(id)
  const dialog=el('dashboardDialog')
  let info,me,mode,timer
  const request=(action,fields={})=>{
    el('dashboardFeedback').textContent='Wird geprüft …'
    send({type:'dashboard',action,...fields})
  }
  function open(next){
    mode=info?.linked?'account':next
    show('dashboardDialog')
    if(info)update(info,me)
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
    clearInterval(timer)
    timer=null
    if(mode==='login')send({type:'dashboard',action:'loginCancel'})
    mode=null
    el('pairForm').reset()
    el('eventForm').reset()
    el('dashboardFeedback').textContent=''
  })
  for(const [id,action] of Object.entries({profileRefresh:'profile',profileUnlink:'unlink',eventRefresh:'status',eventUnlink:'disconnect'}))
    el(id).onclick=()=>request(action)
  function decorate(){
    el('username').style.color=info?.profile?.color||''
  }
  function update(m,user){
    if(m.type==='dashboardError'){
      el('dashboardFeedback').textContent=m.message
      if(mode==='login'&&!info?.login)el('loginRetry').hidden=false
      return
    }
    me=user
    const signedOut=info?.linked&&!m.linked
    info=m
    if(signedOut&&dialog.open)dialog.close()
    if(m.linked)mode='account'
    const p=m.profile,identity=el('dashboardIdentity'),avatar=identity.querySelector('img')
    el('dashboardFeedback').textContent=''
    el('dashboardTitle').textContent=m.linked?'Dein Konto':mode==='event'?'LAN einrichten':mode==='code'?'Profil koppeln':'Anmelden'
    el('profileSection').hidden=!m.linked
    identity.querySelector('strong').textContent=p?.nickname||(m.linked?'Profil gespeichert':'')
    identity.querySelector('strong').style.color=p?.color||''
    el('accountName').textContent=p?.realName||''
    identity.querySelector('small').textContent=p?(p.checkedIn?'Eingecheckt':'Noch nicht eingecheckt'):m.linked?'Profil aktuell nicht erreichbar.':''
    avatar.hidden=!p?.avatarUrl
    avatar.onerror=()=>{avatar.hidden=true}
    if(p?.avatarUrl)avatar.src=p.avatarUrl
    else avatar.removeAttribute('src')
    const login=mode==='login'&&dialog.open&&m.login
    el('loginPanel').hidden=!login
    el('loginRetry').hidden=mode!=='login'||!!login
    if(login){
      if(el('loginBrowser').href!==login.url){
        el('loginQr').src=qrImage(login.url)
        el('loginBrowser').href=login.url
        el('loginCode').textContent=login.code.slice(0,4)+' '+login.code.slice(4)
      }
      timer??=setInterval(()=>send({type:'dashboard',action:'loginPoll'}),3100)
    }else{
      clearInterval(timer)
      timer=null
      el('loginBrowser').removeAttribute('href')
      el('loginQr').removeAttribute('src')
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
  }
  return {update,decorate,open}
}
