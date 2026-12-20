'use strict'
window.createDashboardUI=function({send,show}){
  const el=id=>document.getElementById(id)
  let info
  const request=(action,fields={})=>{
    el('dashboardFeedback').textContent='Wird geprüft …'
    send({type:'dashboard',action,...fields})
  }
  el('dashboardOpen').onclick=el('dashboardBanner').onclick=()=>show('dashboardDialog')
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
    el('pairForm').reset()
    el('eventForm').reset()
    el('dashboardFeedback').textContent=''
  })
  for(const [id,action] of Object.entries({profileRefresh:'profile',profileUnlink:'unlink',eventRefresh:'status',eventUnlink:'disconnect'}))
    el(id).onclick=()=>request(action)
  function decorate(){
    const p=info?.profile,icon=el('icon')
    el('username').style.color=p?.color||''
    icon.querySelector('.dashboardAvatar')?.remove()
    if(icon.firstElementChild)icon.firstElementChild.hidden=false
    if(!p?.avatarUrl)return
    const img=new Image()
    img.alt='';img.className='avatar dashboardAvatar';img.referrerPolicy='no-referrer'
    img.onerror=()=>{img.remove();if(icon.firstElementChild)icon.firstElementChild.hidden=false}
    img.src=p.avatarUrl
    if(icon.firstElementChild)icon.firstElementChild.hidden=true
    icon.append(img)
  }
  function update(m,me){
    if(m.type==='dashboardError'){el('dashboardFeedback').textContent=m.message;return}
    info=m
    const p=m.profile,identity=el('dashboardIdentity'),avatar=identity.querySelector('img')
    el('dashboardFeedback').textContent=''
    el('dashboardOpen').querySelector('span').textContent=p?'LANDashboard · '+p.nickname:m.connected?'LAN verbunden · Profil koppeln':'LANDashboard verbinden'
    identity.querySelector('strong').textContent=p?.nickname||(m.linked?'Profil gespeichert':'Spielerprofil koppeln')
    identity.querySelector('strong').style.color=p?.color||''
    identity.querySelector('small').textContent=p?(p.checkedIn?'Eingecheckt':'Noch nicht eingecheckt')+' · Widerruf im Dashboard-Profil':m.linked?'Profil aktuell nicht erreichbar.':''
    avatar.hidden=!p?.avatarUrl
    avatar.onerror=()=>{avatar.hidden=true}
    if(p?.avatarUrl)avatar.src=p.avatarUrl
    else avatar.removeAttribute('src')
    el('pairForm').hidden=m.linked
    el('linkActions').hidden=!m.linked
    el('dashboardHost').hidden=!me?.host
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
      'Ohne verbundene LAN bleiben die Ergebnisse lokal. Dein Profil kannst du schon jetzt koppeln.'
    decorate()
  }
  return {update,decorate}
}
