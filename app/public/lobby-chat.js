'use strict'

window.createLobbyChat=({send,connected,player})=>{
  const toggle=$('#chatToggle'),panel=$('#chatPanel')
  const log=$('#chatLog'),input=$('#chatInput'),notice=$('#chatNotice')
  const badge=$('#chatUnread'),submit=$('#chatSend')
  const narrow=matchMedia('(max-width:719px)')
  const clock=new Intl.DateTimeFormat('de-DE',{hour:'2-digit',minute:'2-digit'})
  const lobbyTab=$('#chatLobby'),roomTab=$('#chatRoom'),channels=$('#chatChannels')
  const create=(game,tab)=>({game,tab,entries:[],draft:'',unread:0,error:''})
  const lobby=create(undefined,lobbyTab)
  let self,frame,local,active=lobby,storageKey=''
  const grip=document.createElement('div')
  grip.id='chatResize'
  grip.tabIndex=0
  grip.setAttribute('role','separator')
  grip.setAttribute('aria-orientation','vertical')
  grip.setAttribute('aria-controls','chatPanel')
  grip.setAttribute('aria-label','Chatbreite')
  grip.title='Chatbreite ändern · Doppelklick für Standardbreite'
  panel.prepend(grip)
  let widthKey='',preferred=0,drag=null
  function bounds(){
    const max=narrow.matches?Math.max(1,innerWidth-44):Math.min(720,Math.floor(innerWidth/2))
    return {min:Math.min(260,max),max}
  }
  function resize(width=preferred){
    const {min,max}=bounds()
    const style=document.body.style
    if(width)style.setProperty('--chat-width',Math.min(max,Math.max(min,Math.round(width)))+'px')
    else style.removeProperty('--chat-width')
    grip.setAttribute('aria-valuemin',min)
    grip.setAttribute('aria-valuemax',max)
    grip.setAttribute('aria-valuenow',panel.offsetWidth)
  }
  function saveWidth(reset=false){
    preferred=reset?0:panel.offsetWidth
    if(reset)resize()
    if(!widthKey)return
    try{
      if(reset)localStorage.removeItem(widthKey)
      else localStorage.setItem(widthKey,String(preferred))
    }catch{}
  }
  window.addEventListener('resize',()=>resize())
  grip.onpointerdown=e=>{
    if(e.button!==0||drag)return
    e.preventDefault()
    grip.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,width:panel.offsetWidth}
    document.body.classList.add('chat-resizing')
  }
  grip.onpointermove=e=>{
    if(drag?.id===e.pointerId)resize(Math.max(1,drag.width+drag.x-e.clientX))
  }
  function stopDrag(e){
    if(!drag||e&&drag.id!==e.pointerId)return
    if(e?.type==='pointerup'&&panel.offsetWidth!==drag.width)saveWidth()
    else resize()
    drag=null
    document.body.classList.remove('chat-resizing')
  }
  grip.onpointerup=grip.onlostpointercapture=grip.onpointercancel=stopDrag
  grip.ondblclick=()=>saveWidth(true)
  grip.onkeydown=e=>{
    const {min,max}=bounds()
    const step=e.shiftKey?40:10
    const width={ArrowLeft:panel.offsetWidth+step,ArrowRight:panel.offsetWidth-step,Home:min,End:max}[e.key]
    if(!Number.isFinite(width))return
    e.preventDefault()
    e.stopPropagation()
    resize(Math.max(1,width))
    saveWidth()
  }
  function remember(open){
    if(!storageKey)return
    try{localStorage.setItem(storageKey,open?'1':'0')}catch{}
  }

  // Keep the composer above the on-screen keyboard without resizing the games.
  function fit(){
    const view=window.visualViewport
    if(panel.inert||!view||view.scale!==1)return
    panel.style.setProperty('--chat-top',view.offsetTop+'px')
    panel.style.setProperty('--chat-bottom',Math.max(0,innerHeight-view.height-view.offsetTop)+'px')
  }
  window.visualViewport?.addEventListener('resize',fit)
  window.visualViewport?.addEventListener('scroll',fit)

  function count(){
    for(const c of [lobby,local]){
      if(!c)continue
      c.unread=Math.min(c.unread,50)
      const n=c.tab.querySelector('b')
      n.hidden=!c.unread
      n.textContent=c.unread===50?'50+':String(c.unread)
      c.tab.setAttribute('aria-pressed',String(c===active))
    }
    const unread=Math.min(50,lobby.unread+(local?.unread||0))
    badge.hidden=!unread
    badge.textContent=unread===50?'50+':String(unread)
    toggle.setAttribute('aria-label',unread?'Chat öffnen, ungelesen: '+badge.textContent:'Chat öffnen')
  }
  function latest(){
    log.scrollTop=log.scrollHeight
    active.unread=0
    count()
  }
  function close(){
    stopDrag()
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
    remember(false)
    close()
    const target=frame||toggle
    target.focus({preventScroll:true})
  }
  toggle.onclick=()=>{
    remember(true)
    if(frame){
      const doc=frame.contentDocument
      if(doc?.pointerLockElement)doc.exitPointerLock()
    }
    expand()
    input.focus({preventScroll:true})
  }
  function expand(){
    panel.inert=false
    lockBackground()
    fit()
    toggle.setAttribute('aria-expanded','true')
    if(local&&active!==local)select(local)
    else latest()
  }
  function shortcut(e){
    if(!frame||e.code!=='F3'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open]'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(!e.repeat)panel.inert?toggle.click():dismiss()
  }
  window.addEventListener('keydown',shortcut,true)
  function room(next){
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
    send({type:'chat',text,game:active.game})
    active.error=''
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
  }
  function select(c){
    active.draft=input.value
    active=c
    input.value=c.draft
    const prompt=c===lobby?'Nachricht an alle':'Nachricht an den Spielraum'
    input.placeholder=prompt+' …'
    input.setAttribute('aria-label',prompt)
    log.replaceChildren()
    for(const entry of c.entries)append(entry)
    status(c.error)
    if(panel.inert)count()
    else latest()
  }
  function channel(game,title){
    local=game?create(game,roomTab):null
    channels.hidden=!local
    roomTab.querySelector('span').textContent=title||''
    roomTab.title=title||''
    $('#chatTitle').textContent=local?'Chat':'Lobby-Chat'
    select(local&&!panel.inert?local:lobby)
  }
  lobbyTab.onclick=()=>select(lobby)
  roomTab.onclick=()=>{if(local)select(local)}
  function receive(m){
    const c=m.game===undefined?lobby:local
    if(!c||m.game!==c.game)return
    if(m.type==='chatError'){
      c.error=m.message
      if(c===active){
        if(!input.value&&m.text)input.value=m.text
        status(c.error)
      }else if(!c.draft)c.draft=m.text||''
      return
    }
    const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<32
    const history=m.type==='chatHistory'
    if(history){
      c.entries=[]
      c.error=''
      if(c===active){log.replaceChildren();status('')}
    }
    for(const entry of history?m.messages:[m.entry]){
      c.entries.push(entry)
      if(c.entries.length>50)c.entries.shift()
      if((panel.inert||c!==active)&&entry.author.id!==self&&c.lastId!==undefined&&entry.id>c.lastId)c.unread++
      if(c===active)append(entry)
    }
    c.lastId=c.entries.at(-1)?.id??0
    if(c===active&&!panel.inert&&(bottom||m.entry?.author.id===self))latest()
    else count()
  }
  function identify(me,profile){
    toggle.hidden=!me.name
    const next=me.name&&profile?'lancade.chat.open.'+profile:''
    if(self===me.id&&storageKey===next)return
    storageKey=next
    close()
    widthKey=next?'lancade.chat.width.'+profile:''
    preferred=0
    try{
      const width=Number(widthKey&&localStorage.getItem(widthKey))
      if(Number.isFinite(width)&&width>0)preferred=width
    }catch{}
    resize()
    if(self!==me.id||toggle.hidden){
      input.value=''
      Object.assign(lobby,create(undefined,lobbyTab),{lastId:undefined})
      channel(null)
      self=me.id
    }
    try{if(storageKey&&localStorage.getItem(storageKey)==='1')expand()}catch{}
  }
  function recent(){
    return [lobby,local].filter(Boolean).flatMap(c=>c.entries.slice(-12).map(({time,author,text})=>
      ({time,name:author.name,text,room:!!c.game}))).sort((a,b)=>a.time-b.time).slice(-12)
  }
  return {identify,receive,room,channel,recent,offline:()=>status('Verbindung wird wiederhergestellt …')}
}
