'use strict'
// An inline party activity. The server owns positions, contacts and the single
// item. This client only animates frames and reports local button presses.
window.createBrawl=function({keys,send,editName,active}){
  const stage=$('#brawlStage'),sky=$('#skyline'),people=$('#people'),prize=$('#prize'),sound=$('#brawlSound')
  const buttons=[...document.querySelectorAll('[data-brawl]')]
  const byAction=Object.fromEntries(buttons.map(b=>[b.dataset.brawl,b]))
  const actors=new Map(),held=new Map()
  const audio=window.BrawlAudio
  const musicButton=$('#lobbyMusic')
  const menu=$('#partyAudio'),track=$('#partyTrack')
  const settings=window.LANcadeAudio={music:true,effects:true}
  track.add(new Option('Zufallswiedergabe','shuffle'))
  const groups=new Map()
  for(const [id,{title,genre}] of Object.entries(audio.tracks)){
    if(!groups.has(genre)){
      const group=document.createElement('optgroup')
      group.label=genre
      groups.set(genre,group)
      track.append(group)
    }
    const duplicate=Object.values(audio.tracks).filter(song=>song.title===title).length>1
    const option=new Option(duplicate?title+' · '+genre:title,id)
    option.translate=false
    groups.get(genre).append(option)
  }
  let self,latest,noticeTimer,driveTimer,moveTimer,lastMove=0,dir=0
  let lastAction=-Infinity,lastJump=-Infinity,tabFocus=false
  const canPlay=()=>active()&&!document.hidden&&!document.querySelector('dialog[open]')&&actors.has(self)
  const nameOf=id=>actors.get(id)?.user.name||'Jemand'
  const own=()=>latest?.players.find(p=>p.id===self)
  // Reuse the game's own pixel drawing, not a second in-world item.
  prize.append(figure(4))
  prize.title=prizes[4]
  function notice(text){
    const n=$('#brawlNotice')
    n.textContent=text;n.hidden=false
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>{n.hidden=true},1650)
  }
  try{
    const saved=JSON.parse(localStorage.getItem('lancade.audio.v1'))
    const muted=localStorage.getItem('lancade.lobby.muted')==='1'
    settings.effects=saved?saved.effects!==false:!muted
    settings.music=saved?saved.music!==false:!muted&&localStorage.getItem('lancade.lobby.jazz')!=='0'
    if(saved?.track==='shuffle'||Object.hasOwn(audio.tracks,saved?.track))track.value=saved.track
    if(saved&&(saved.track!==track.value||'jazzMix' in saved))saveSettings()
  }catch{}
  function describe(state){
    const shuffle=track.value==='shuffle'
    const song=audio.tracks[shuffle?audio.current:track.value]
    const info=shuffle?(state==='playing'?song.title+' · '+song.genre:'Alle Titel in zufälliger Reihenfolge'):song.description
    $('#trackDescription').textContent=state==='loading'?'Musik wird geladen …':state==='error'?'Musik konnte nicht geladen werden.':info
  }
  describe()
  window.addEventListener('lobbytrack',({detail})=>{
    if(detail.id===track.value||track.value==='shuffle')describe(detail.state)
  })
  function volume(save=false){
    audio.mute(!settings.effects)
    audio.setTrack(track.value)
    audio.setMusic(settings.music)
    musicButton.setAttribute('aria-pressed',String(settings.music))
    sound.setAttribute('aria-pressed',String(settings.effects))
    const silent=!settings.effects&&!settings.music
    menu.classList.toggle('silent',silent)
    menu.querySelector('use').setAttribute('href',silent?'#quiet':'#speaker')
    window.dispatchEvent(new Event('lancadeaudiochange'))
    if(save){
      saveSettings()
      unlock()
    }
  }
  function saveSettings(){
    try{localStorage.setItem('lancade.audio.v1',JSON.stringify({...settings,track:track.value}))}catch{}
  }
  volume()
  menu.onclick=()=>$('#audioSettings').showModal()
  track.onchange=()=>{describe();volume(true)}
  musicButton.onclick=()=>{settings.music=!settings.music;volume(true)}
  sound.onclick=()=>{
    settings.effects=!settings.effects
    volume(true)
    if(settings.effects)audio.play('jump')
  }
  function unlock(){if((settings.music||settings.effects)&&!$('#home').hidden)audio.unlock()}
  for(const name of ['pointerdown','keydown'])window.addEventListener(name,unlock,{capture:true,passive:true})

  function addActor(user){
    const mine=self===user.id
    const node=document.createElement(mine?'button':'div')
    node.className='person'+(mine?' self':'')
    node.innerHTML='<b>'+(user.host?'<svg><use href="#crown"/></svg>':'')+'<span></span></b>'+
      '<div class="puppet"><div class="balance"><div class="pose"><i class="limb"></i><i class="puff"></i></div></div></div>'+
      '<small></small><i class="arenaFX" aria-hidden="true"></i>'
    node.querySelector('b span').textContent=user.name
    tintPlayer(node.querySelector('b'),user.profileColor)
    node.querySelector('small').textContent=mine?'Du':user.host?'Host':'Lobby'
    node.title=user.name+(mine?' · Profil ändern':'')
    node.querySelector('.pose').prepend(avatarFor(user))
    node.style.setProperty('--coat',user.profileColor||swatches[user.avatar][0])
    node.style.setProperty('--offset',-(actors.size%9)*.26+'s')
    node.style.setProperty('--shade',user.profileColor?'color-mix(in srgb,var(--coat) 60%,black)':swatches[user.avatar][1])
    if(mine)node.onclick=editName
    node.hidden=true
    people.append(node)
    actors.set(user.id,{user,node,fx:node.querySelector('.arenaFX')})
  }
  function roster(users,id){
    self=id
    const free=users.filter(u=>!u.game)
    const online=new Map(free.map(u=>[u.id,u]))
    for(const [key,a] of actors){
      const u=online.get(key)
      if(!u||a.user.avatar!==u.avatar||a.user.avatarUrl!==u.avatarUrl||a.user.profileColor!==u.profileColor||a.user.name!==u.name){
        a.node.remove();actors.delete(key)
      }
    }
    for(const user of free)if(!actors.has(user.id))addActor(user)
    const busy=users.length-free.length
    $('#rosterButton').dataset.busy=busy?busy+' im Spiel':''
    for(const b of buttons)b.disabled=!actors.has(id)
    if(latest&&actors.has(id)){
      byAction.beer.disabled=latest.drinkCooling
      byAction.jump.disabled=latest.beers===6
    }
    layout()
  }

  // Narrow windows follow the local fighter. Wider windows show the whole platform.
  function layout(){
    const tv=self==='tv',me=tv?latest?.players[0]:own(),w=stage.clientWidth
    if(!me||!w||!latest||!tv&&!actors.has(self)){prize.hidden=true;return}
    const {width,players,item}=latest
    const scale=tv?(w-90)/width:Math.max(w<600?.8:.89,Math.min(1.16,(w-32)/width))
    const offset=width*scale<w?(w-width*scale)/2:Math.min(0,Math.max(w-width*scale,w/2-me.x*scale))
    const screenX=x=>Math.round(offset+scale*x)
    // A little scenery movement gives feedback in a narrow window where
    // the local avatar stays in the middle as the camera scrolls.
    const scroll=width*scale>w?-offset/(width*scale-w):.5
    const slack=Math.max(0,sky.offsetWidth-w)
    const pan=(.5-scroll)*Math.min(124,slack*.45)
    sky.style.translate=(pan-Math.min(95,slack*.27))+'px'
    const size=w<600?49:60
    const ys=w<600?.84:1
    for(const p of players){
      const a=actors.get(p.id)
      if(!a)continue
      const x=screenX(p.x)
      a.node.hidden=x < -70 || x > w+70
      a.node.style.transform='translate3d('+x+'px,0,0)'
      a.node.style.setProperty('--lift',-Math.round(p.y*ys)+'px')
      a.node.style.setProperty('--face',p.face)
      a.node.style.setProperty('--name-x',Math.max(0,44-x)+Math.min(0,w-44-x)+'px')
      a.node.style.zIndex=p.id===self?5:p.act||p.hit?4:p.y>0?3:2
    }
    if(!item)return
    const carried=item.owner!==null, mine=item.owner===self
    const px=screenX(item.x)
    prize.hidden=false
    prize.classList.toggle('loose',!carried&&!item.flight)
    prize.style.transform='translate3d('+px+'px,'+(-Math.round(item.y*ys))+'px,0) rotate('+item.angle+'rad)'
    const grab=byAction.throw
    const close=Math.abs(item.x-me.x)<=70
    const label=mine?'Werfen':carried?'Vergeben':item.flight?'Fliegt …':close?'Aufheben':item.x<me.x?'← Holen':'Holen →'
    const span=grab.querySelector('span')
    if(span.textContent!==label)span.textContent=label
    grab.classList.toggle('ready',mine)
    grab.title=prizes[4]+' · '+(mine?'Werfen':carried?'Bei '+nameOf(item.owner):'In der Nähe aufheben')
    for(const side of ['left','right']){
      const count=players.filter(p=>side==='left'?screenX(p.x)<-size/2:screenX(p.x)>w+size/2).length
      byAction[side].dataset.out=count?String(count):''
    }
  }
  new ResizeObserver(layout).observe(stage)
  function gasBurst(actor){
    const cloud=actor.node.querySelector('.puff')
    if(globalThis.LANcadeMotion?.matches)return
    for(let i=0;i<24;i++){
      const spark=i%3===0,bit=document.createElement('i')
      bit.className=spark?'gasSpark':'gasCloud'
      const angle=(i*2.4)%6.28,spread=42+65*(i%7)/6
      const x=-68+Math.cos(angle)*spread,y=-32+Math.sin(angle)*57
      cloud.append(bit)
      const flight=bit.animate([
        {transform:'scale(.15)',opacity:0},
        {transform:'translate('+x*.42+'px,'+y*.36+'px) scale(1)',opacity:1,offset:.21},
        {transform:'translate('+x+'px,'+(y-28)+'px) scale('+(spark ? .5 : 1.75)+')',opacity:0}
      ],{delay:(i%4)*135,duration:spark?780:1350,easing:'ease-out'})
      flight.onfinish=()=>bit.remove()
    }
    people.animate([{translate:'0'},{translate:'-4px -2px'},{translate:'4px 1px'},{translate:'0'}],
      {duration:105,iterations:3})
  }
  function animate(a,p){
    const previous=a.previous,kind=p.hit||p.act||''
    const changed=!previous||previous.seq!==p.seq
    if(changed||!kind){
      a.node.dataset.action=kind
      if(kind){
        a.fx.textContent=p.hit?(kind==='push'?'HOPP!':kind==='throw'?'PLONK!':'BÄM!'):
          ({burp:'RÖÖÖPS!',fart:'PFFFT!',megaFart:'BRRRÖÖÖMT!',pickup:'MEINS!'})[kind]||''
        if(previous&&active()){
          audio.play(p.hit?'hit':kind)
          if(kind==='megaFart')gasBurst(a)
          if(p.id===self&&!p.hit){
            const ms={push:690,punch:480,throw:520,pickup:240,burp:2000,fart:2000,megaFart:2000}[kind]
            const ids=['fart','burp','megaFart'].includes(kind)?['fart','burp']:kind==='pickup'?['throw']:[kind]
            for(const id of ids)byAction[id]?.animate([{opacity:.42},{opacity:1}],{duration:ms})
          }
        }
      }else a.fx.textContent=''
    }
    if(previous&&!previous.y&&p.y>0&&!p.hit&&active())audio.play('jump')
    a.node.classList.toggle('walking',p.walk)
    a.node.classList.toggle('struck',!!p.hit)
    a.previous=p
  }
  function drinks(msg){
    const n=msg.beers,was=latest?.beers,down=n===6
    byAction.beer.disabled=msg.drinkCooling
    byAction.jump.disabled=down
    if(n===was)return
    people.dataset.beers=n
    people.style.setProperty('--tilt',n*4+'deg')
    people.style.setProperty('--wobble',2.4-n*.21+'s')
    byAction.beer.classList.toggle('pizza',down)
    byAction.beer.querySelector('span').textContent=down?'Pizza für alle':'Bier ausgeben'
    $('#beerCount').textContent=n+'/6'
    hints()
    if(was==null||!active())return
    audio.play(n?'beer':'pizza')
    notice(down?'Sechs Bier! Jetzt wird gerobbt.':n?'Prost!':'Pizza für alle! Wieder fit!')
    if(globalThis.LANcadeMotion?.matches)return
    for(const {node} of actors.values()){
      if(node.hidden)continue
      const treat=document.createElement('i')
      treat.className='roundTreat'
      treat.setAttribute('aria-hidden','true')
      treat.textContent=n?'🍺':'🍕'
      node.append(treat)
      const cheers=treat.animate(n?[{opacity:0,transform:'translate(-8px,16px) rotate(25deg)'},
        {opacity:1,transform:'translate(2px,-9px) rotate(-24deg)',offset:.32},
        {opacity:1,transform:'translate(0,-12px) rotate(-32deg)',offset:.7},
        {opacity:0,transform:'translate(0,-26px) rotate(5deg)'}]:[
        {opacity:0,transform:'translate(18px,-42px) rotate(45deg)'},
        {opacity:1,transform:'translate(0,-12px) rotate(-12deg)',offset:.25},
        {opacity:1,transform:'translate(-14px,0) rotate(-56deg)',offset:.58},
        {opacity:0,transform:'translate(-23px,0) scale(.15)'}],{duration:900})
      cheers.onfinish=()=>treat.remove()
    }
  }
  function frame(msg){
    drinks(msg)
    latest=msg
    for(const p of msg.players){
      const a=actors.get(p.id)
      if(a)animate(a,p)
    }
    layout()
  }

  function transmit(extra={}){
    if(active()){
      send({type:'brawl',dir,...extra})
      lastMove=performance.now()
    }
  }
  function drive(){
    const actions=[...held.values()]
    const next=Number(actions.includes('right'))-Number(actions.includes('left'))
    if(next===dir)return
    dir=next
    clearInterval(driveTimer);clearTimeout(moveTimer)
    const wait=55-(performance.now()-lastMove)
    if(wait>0)moveTimer=setTimeout(()=>transmit(),wait)
    else transmit()
    if(dir)driveTimer=setInterval(()=>canPlay()?transmit():stop(),190)
  }
  function stop(){
    held.clear();clearTimeout(moveTimer);clearInterval(driveTimer)
    if(dir){dir=0;transmit()}
    for(const b of buttons)b.classList.remove('pressed')
  }
  function press(id,token){
    if(!canPlay()||byAction[id]?.disabled)return
    if(id==='left'||id==='right'){
      held.set(token,id);drive()
      return
    }
    if(id==='jump'){
      if(performance.now()-lastJump<180)return
      lastJump=performance.now()
      transmit({jump:true})
      return
    }
    if(id!=='fart'&&performance.now()-lastAction<90)return
    lastAction=performance.now()
    if(id==='throw'){
      const item=latest?.item,p=own()
      if(!item||!p)return
      if(item.owner&&item.owner!==self)return notice(nameOf(item.owner)+' hat den Dildo Deluxe.')
      if(item.flight)return notice('Er fliegt noch!')
      if(item.owner!==self&&Math.abs(item.x-p.x)>70)
        return notice(item.x<p.x?'← Weiter nach links zum Aufheben':'Zum Aufheben weiter nach rechts →')
    }
    transmit({attack:id==='beer'&&latest?.beers===6?'pizza':id})
  }
  function release(token){
    const id=held.get(token)
    if(!id)return
    held.delete(token);drive()
    if(![...held.values()].includes(id))byAction[id].classList.remove('pressed')
  }
  function hints(){
    for(const b of buttons){
      const key=b.dataset.brawl,label=keys.label('lobby',key)
      b.querySelector('kbd').textContent=label.split(' / ')[0].replace('Leertaste','Leer')
      b.title=(b.getAttribute('aria-label')||b.querySelector('span').textContent)+' · '+label
    }
  }
  for(const b of buttons){
    const id=b.dataset.brawl
    b.append(document.createElement('kbd'))
    b.onpointerdown=e=>{
      if(e.button!==0||e.pointerType==='touch')return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      b.classList.add('pressed')
      press(id,e.pointerId)
    }
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
      b.classList.remove('pressed');release(e.pointerId)
    }
    b.oncontextmenu=e=>e.preventDefault()
    b.onclick=e=>{
      if(e.detail!==0)return
      press(id,'assist')
      setTimeout(()=>release('assist'),120)
    }
  }
  hints()
  addEventListener('pointerdown',()=>{tabFocus=false},true)
  addEventListener('keydown',e=>{
    if(e.code==='Tab')tabFocus=true
    if(e.defaultPrevented||e.isComposing||(e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey||!canPlay())return
    if(e.target.closest?.('input,textarea,select,[contenteditable=true]'))return
    if(e.target.closest?.('button')&&(e.code==='Enter'||tabFocus&&e.code==='Space'))return
    if(tabFocus&&e.target.matches?.('.enter')&&['ArrowLeft','ArrowRight'].includes(e.code))return
    const id=keys.action('lobby',e.code)
    if(!id)return
    e.preventDefault()
    if(e.repeat)return
    byAction[id].classList.add('pressed')
    press(id,e.code)
  },true)
  addEventListener('keyup',e=>{
    release(e.code)
    const id=keys.action('lobby',e.code)
    if(id)byAction[id].classList.remove('pressed')
  })
  addEventListener('blur',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  addEventListener('lancade-keys',()=>{stop();hints()})
  const observer=new MutationObserver(()=>{if(document.querySelector('dialog[open]'))stop()})
  for(const dialog of document.querySelectorAll('dialog'))observer.observe(dialog,{attributes:true,attributeFilter:['open']})
  return {frame,roster,stop}
}

