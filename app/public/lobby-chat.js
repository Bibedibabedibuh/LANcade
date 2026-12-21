'use strict'

window.createLobbyChat=({send,connected,player})=>{
  const toggle=$('#chatToggle'),panel=$('#chatPanel')
  const log=$('#chatLog'),input=$('#chatInput'),notice=$('#chatNotice')
  const badge=$('#chatUnread'),submit=$('#chatSend')
  const narrow=matchMedia('(max-width:719px)')
  const clock=new Intl.DateTimeFormat('de-DE',{hour:'2-digit',minute:'2-digit'})
  let self,unread=0,lastId,frame

  // Keep the composer above the on-screen keyboard without resizing the games.
  function fit(){
    const view=window.visualViewport
    if(panel.inert||!view||view.scale!==1)return
    panel.style.setProperty('--chat-top',view.offsetTop+'px')
    panel.style.setProperty('--chat-bottom',Math.max(0,innerHeight-view.height-view.offsetTop)+'px')
  }
  window.visualViewport?.addEventListener('resize',fit)
  window.visualViewport?.addEventListener('scroll',fit)

  function count(n){
    unread=Math.min(n,50)
    badge.hidden=!unread
    badge.textContent=unread===50?'50+':String(unread)
    toggle.setAttribute('aria-label',unread?'Chat öffnen, ungelesen: '+badge.textContent:'Chat öffnen')
  }
  function latest(){
    log.scrollTop=log.scrollHeight
    count(0)
  }
  function close(){
    panel.inert=true
    lockBackground()
    toggle.setAttribute('aria-expanded','false')
  }
  function lockBackground(){
    const locked=narrow.matches&&!panel.inert
    for(const el of [$('#home'),$('#stage'),$('#serverBar')])el.inert=locked
  }
  narrow.addEventListener('change',lockBackground)
  function dismiss(){
    close()
    const target=frame||toggle
    target.focus({preventScroll:true})
  }
  toggle.onclick=()=>{
    if(frame){
      const doc=frame.contentDocument
      if(doc?.pointerLockElement)doc.exitPointerLock()
    }
    panel.inert=false
    lockBackground()
    fit()
    toggle.setAttribute('aria-expanded','true')
    latest()
    input.focus({preventScroll:true})
  }
  function shortcut(e){
    if(!frame||e.code!=='F3'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open]'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(!e.repeat)panel.inert?toggle.click():dismiss()
  }
  window.addEventListener('keydown',shortcut,true)
  function room(next){
    close()
    frame=next
    if(frame){
      $('#stage').append(toggle)
      toggle.title='Chat (F3)'
      toggle.setAttribute('aria-keyshortcuts','F3')
      frame.contentWindow.addEventListener('keydown',shortcut,true)
    }else{
      $('#miniInvite').after(toggle)
      toggle.removeAttribute('title')
      toggle.removeAttribute('aria-keyshortcuts')
    }
  }
  $('#chatClose').onclick=dismiss
  document.addEventListener('keydown',e=>{
    if(!panel.inert&&e.key==='Escape'&&!e.isComposing&&!document.querySelector('dialog[open]')){
      e.preventDefault()
      dismiss()
    }
  })
  document.addEventListener('pointerdown',e=>{
    if(panel.inert||!narrow.matches||panel.contains(e.target)||e.target.closest('dialog'))return
    e.preventDefault()
    dismiss()
  },true)

  function availability(){
    submit.disabled=!connected()||!input.value.trim()
  }
  function status(text){
    notice.hidden=!text
    notice.textContent=text
    availability()
  }
  input.oninput=availability
  $('#chatForm').onsubmit=e=>{
    e.preventDefault()
    const text=input.value.trim()
    if(!text||!connected())return
    send({type:'chat',text})
    input.value=''
    status('')
    input.focus({preventScroll:true})
  }

  function append(entry){
    const {author,text,time}=entry
    const own=author.id===self
    const row=document.createElement('div')
    row.translate=false
    row.className=own?'chatLine own':'chatLine'
    const name=document.createElement('b'),stamp=document.createElement('time'),body=document.createElement('p')
    name.textContent=author.name
    stamp.dateTime=new Date(time).toISOString()
    stamp.textContent=clock.format(time)
    body.textContent=text
    const avatar=avatarFor({...author,avatarUrl:player(author.id)?.avatarUrl})
    row.append(avatar,tintPlayer(name,author.profileColor),stamp,body)
    log.append(row)
    if(log.childElementCount>50)log.firstElementChild.remove()
    if(panel.inert&&!own&&lastId!==undefined&&entry.id>lastId)count(unread+1)
  }
  function receive(m){
    if(m.type==='chatError'){
      if(!input.value&&m.text)input.value=m.text
      status(m.message)
      return
    }
    const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<32
    if(m.type==='chatHistory'){
      log.replaceChildren()
      for(const entry of m.messages)append(entry)
      lastId=m.messages.at(-1)?.id??0
      status('')
    }else{
      append(m.entry)
      lastId=m.entry.id
    }
    if(!panel.inert&&(bottom||m.entry?.author.id===self))latest()
  }
  function identify(me){
    toggle.hidden=!me.name
    if(self!==me.id||toggle.hidden){
      close()
      count(0)
      log.replaceChildren()
      input.value=''
      lastId=undefined
      self=me.id
    }
  }
  return {identify,receive,close,room,offline:()=>status('Verbindung wird wiederhergestellt …')}
}
