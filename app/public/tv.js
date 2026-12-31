import {director} from './tv-director.js'

export function startTV({party,titles,brawler,avatarFor,update}){
  document.title='LANcade TV'
  const root=document.createElement('main')
  root.id='broadcast'
  root.innerHTML=`
    <div class="tv-bar"><strong>LANcade <i>TV</i></strong><span id="tvSignal"></span>
      <b id="tvTitle"></b><span id="tvRound"></span></div>
    <div id="tvStage">
      <div id="tvFeed"></div>
      <section id="tvSlate">
        <div id="tvCover"></div><div id="tvPodium" hidden></div>
        <div class="tv-info"><small id="tvKicker"></small><h1 id="tvHeadline"></h1>
          <div id="tvRows"></div><p id="tvNext"></p></div>
      </section>
      <aside id="tvSide"><small>NAHAUFNAHME</small>
        <div id="tvInset" hidden><canvas></canvas><b></b></div>
        <div id="tvLeaders"></div>
      </aside>
    </div>
    <div class="tv-bar"><div id="tvPlayer"></div><div id="tvRanks"></div></div>
    <button id="tvFull" type="button">Vollbild ↗</button>`
  document.body.append(root)
  const el=id=>document.getElementById(id)
  const set=(id,value)=>{if(el(id).textContent!==value)el(id).textContent=value}
  el('tvSlate').append(el('brawlStage'))
  const feed=el('tvFeed'),slate=el('tvSlate'),rows=el('tvRows')
  let ws,frame,channel,pending=[],camera,data,retry,idle,page=0,lastRank='',lastFocus='',loaded=false
  const label=(p)=>p.name||'Spieler '+(1+p.slot)
  function person(p){
    return data.users.find(u=>p.id!=null&&(p.id===u.id||p.id===u.portraitKey)||p.name===u.name)||
      {...p,avatar:Number.isInteger(p.avatar)?p.avatar:p.slot||0}
  }
  function focus(p,ranking){
    const names=ranking.map((q,i)=>(q.dnf?'DNF':q.rank>0?q.rank:i+1)+'. '+label(q))
    const text=names.join('     ')
    if(lastRank!==text){
      lastRank=text
      set('tvRanks',text)
      el('tvLeaders').replaceChildren(...names.map((name,i)=>{
        const entry=document.createElement('div')
        entry.append(avatarFor(person(ranking[i])),name)
        return entry
      }))
    }
    const key=p&&[p.id,label(p)].join()
    if(lastFocus===key)return
    lastFocus=key
    el('tvPlayer').replaceChildren(...(p?[avatarFor(person(p)),label(p)]:[]))
  }
  function row(p,left,right){
    const line=document.createElement('div')
    const name=document.createElement('b'),value=document.createElement('em')
    name.textContent=left
    name.translate=false
    value.textContent=right
    if(p)line.append(avatarFor(person(p)))
    line.append(name,value)
    rows.append(line)
  }
  function podium(players){
    const stage=el('tvPodium')
    if(stage.dataset.roster===JSON.stringify(players))return
    stage.dataset.roster=JSON.stringify(players)
    stage.replaceChildren()
    for(const i of [1,0,2]){
      const p=players[i]
      if(!p)continue
      const step=document.createElement('div'),num=document.createElement('strong'),name=document.createElement('b')
      step.dataset.rank=num.textContent=String(1+players.findIndex(q=>q.points===p.points))
      name.textContent=p.name
      step.append(avatarFor(person(p)),name,num)
      stage.append(step)
    }
  }
  function render(){
    const {game,users,room,series:s,delay}=data
    const pick=s?.phase==='pick',done=s?.phase==='done',pause=s?.phase==='break'
    const live=game&&room&&['running','finished'].includes(room.phase)&&loaded
    const lobby=!game&&!s
    const title=titles[game]
    const ending=s?.phase==='result'||room?.phase==='finished'
    set('tvTitle',title||(s?'Party-Session':'Party-Lobby'))
    set('tvSignal',delay?'−'+delay+' s':'LIVE')
    set('tvRound',s&&!pick?'Runde '+(s.round+1)+' / '+s.list.length:ending?'Siegerehrung':'')
    root.dataset.phase=live?(ending?'results':'play'):game?'setup':s?.phase||'lobby'
    root.classList.toggle('split',!!live&&!ending&&['kickring','tauziehen','dagebaem','toyboxtnt','cableclash','brickstorm'].includes(game))
    slate.hidden=!!live
    feed.style.visibility=live?'visible':'hidden'
    el('brawlStage').hidden=!lobby
    if(live){
      if(ending){el('tvInset').hidden=true;focus(null,[])}
      return
    }
    el('tvInset').hidden=true
    focus(null,[])
    const players=s?.players||users
    el('tvPodium').hidden=!done
    if(done)podium(players)
    const roster=game?players.filter(u=>room?.playerIds?.includes(u.id)||room?.portraitKeys?.includes(u.portraitKey)||users.some(v=>v.id===u.id&&v.game===game&&!v.watching)):players
    if(game)for(const name of room?.names??[]){
      if(!roster.some(p=>p.name===name))roster.push({name,avatar:roster.length})
    }
    const art=game||(s&&!done?s.list[pause?s.round+1:page%s.list.length]:'')
    const cover=el('tvCover')
    cover.hidden=!art
    if(art)cover.style.backgroundImage='url("'+party.gameInfo(art)?.wallpaper+'")'
    set('tvKicker',game?party.gameInfo(game)?.genre||'Spielraum':pick?'Party-Session  /  '+s.list.length+' Runden':
      done?'Party-Session  /  Finale':pause?'Nach Runde '+(s.round+1):users.length+' online')
    set('tvHeadline',title||(pick?'Priowahl':done?'Gesamtwertung':pause?'Zwischenstand':'Party-Lobby'))
    rows.replaceChildren()
    const list=pick?s.list:roster
    const start=page%Math.max(1,Math.ceil(list.length/6))*6
    list.slice(start,start+6).forEach((p,i)=>{
      const index=start+i
      if(pick){
        const votes=players.filter(u=>u.priority===index).length
        row(null,(index+1)+'. '+titles[p],votes+' ×')
      }else if(pause||done){
        const rank=1+players.findIndex(q=>q.points===p.points)
        row(p,rank+'. '+p.name,p.points+' Pkt.')
        if(rank===1)rows.lastChild.classList.add('gold')
      }else{
        const ready=room?.ready?.players.find(q=>q.id===p.id)?.ready
        row(p,p.name,game?(ready?'Bereit':''):p.host?'Host':'')
      }
    })
    set('tvNext',pause?'Als Nächstes  /  '+titles[s.list[s.round+1]]:
      done?'Gewonnen  /  '+players.filter(p=>p.points===players[0]?.points).map(p=>p.name).join(' · '):
      pick?players.length+' Prio-Stimmen':game?(room?.count??0)+' am Start  ·  '+(room?.ready?.all?'Alle bereit':'Vorbereitung'):'Warten auf das nächste Spiel')
    if(lobby)brawler.roster(users,'tv')
  }
  function status(message){
    root.dataset.phase='waiting'
    slate.hidden=false
    feed.style.visibility='hidden'
    root.classList.remove('split')
    for(const id of ['tvCover','tvInset','brawlStage','tvPodium'])el(id).hidden=true
    for(const id of ['tvTitle','tvRound','tvNext','tvSignal'])set(id,'')
    rows.replaceChildren()
    focus(null,[])
    set('tvKicker','LANcade TV')
    set('tvHeadline',message)
  }
  function clear(){
    if(channel)channel.readyState=3
    frame?.remove()
    frame=channel=camera=null
    loaded=false
    pending=[]
    focus(null,[])
    el('tvInset').hidden=true
  }
  function deliver(packet){
    if(!channel?.readyState){
      if(pending.length>=600)return ws.close(4011)
      pending.push(packet)
      return
    }
    channel.onmessage?.({data:packet})
  }
  // Existing game clients expect a WebSocket interface. Their input stays
  // local except for games with server-rendered spectator views.
  party.gameSocket=source=>{
    if(source!==frame?.contentWindow)return
    const stream=channel={readyState:0,OPEN:1,bufferedAmount:0,
      close(){stream.readyState=3},
      send(raw){if(channel===stream&&['jumpprix','castle'].includes(data.game)&&ws.readyState===1)ws.send(raw)}}
    queueMicrotask(()=>{
      if(stream!==channel||stream.readyState===3)return
      stream.readyState=1
      stream.onopen?.()
      const backlog=pending
      pending=[]
      for(const packet of backlog)deliver(packet)
      loaded=true
      render()
    })
    return stream
  }
  party.tv=(source,read,follow)=>{
    if(frame?.contentWindow===source)camera=director(data.game,read,follow,focus,el('tvInset'))
  }
  function mount(){
    frame=document.createElement('iframe')
    frame.title=titles[data.game]
    frame.inert=true
    frame.allow='autoplay'
    frame.src='/'+data.game+'/?tv=1'
    frame.onload=()=>{
      const doc=frame?.contentDocument
      if(!doc)return
      const style=doc.createElement('link')
      doc.documentElement.dataset.tv=data.game
      style.rel='stylesheet'
      style.href='/tv-game.css'
      doc.head.append(style)
    }
    feed.append(frame)
  }
  function connect(){
    status('Verbinde …')
    ws=new WebSocket('ws://'+location.host+'/socket/tv')
    ws.binaryType='arraybuffer'
    ws.onmessage=({data:packet})=>{
      if(typeof packet!=='string'||packet[0]!=='@')return deliver(packet)
      const msg=JSON.parse(packet.slice(1))
      if(msg.type==='brawl')return brawler.frame(msg)
      if(msg.type==='buffer')return status(msg.delay?'Zeitversatz  /  '+msg.delay+' s':'Verbunden')
      if(msg.type!=='programme')return
      if(msg.cut)clear()
      data=msg.data
      update(data)
      page=0
      render()
      if(data.game&&!frame)mount()
    }
    ws.onclose=({code})=>{
      clear()
      data=null
      status(code===4013?'TV am Host ausgeschaltet':code===4014?'Alle TV-Plätze belegt':'Verbindung unterbrochen')
      retry=setTimeout(()=>code===1006?location.reload():connect(),code===4013?5000:1800)
    }
  }
  setInterval(()=>{
    if(data&&!slate.hidden&&(data.series?.phase==='pick'||data.room?.names?.length>6||(data.series?.players??data.users).length>6)){
      page++
      render()
    }
  },6500)
  let next=0
  function tick(now){
    requestAnimationFrame(tick)
    if(camera&&root.dataset.phase==='play'&&now>=next){
      next=now+(root.classList.contains('split')?32:180)
      camera(now)
    }
  }
  requestAnimationFrame(tick)
  connect()
  addEventListener('pagehide',()=>{clearTimeout(retry);ws.onclose=null;ws.close()})
  const full=el('tvFull')
  // The native Windows and Android receivers manage their own full screen.
  if(navigator.userAgent.includes('LANcadeTV/1')){
    full.remove()
    root.style.cursor='none'
    return
  }
  function reveal(){
    clearTimeout(idle)
    full.hidden=false
    root.style.cursor='auto'
    idle=setTimeout(()=>{full.hidden=true;root.style.cursor='none'},3500)
  }
  full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>set('tvFull','F11 · Vollbild'))
  document.addEventListener('fullscreenchange',()=>set('tvFull',document.fullscreenElement?'Vollbild beenden':'Vollbild ↗'))
  root.addEventListener('pointermove',reveal)
  root.addEventListener('pointerdown',reveal)
  root.ondblclick=()=>full.click()
  reveal()
}
