// All rooms share the lobby socket. An invitation is an offer, never a seat
// reservation. The normal open request rechecks capacity when it is accepted.
window.createInvites=function({send,openGame,copy,titles,show}){
  const el=id=>document.getElementById(id)
  const list=el('invitePlayers'),dialog=el('gameOffer'),settings=el('externalSettings')
  let rosterKey,room,externalLink,offer,expiry,feedbackTimer
  function feedback(text){
    clearTimeout(feedbackTimer)
    el('inviteFeedback').textContent=text
    feedbackTimer=setTimeout(()=>{el('inviteFeedback').textContent=''},4000)
  }
  function render({game,state,me,url}){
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
    externalLink=host?'https://'+host+'/'+(game?'?spiel='+game:''):''
    el('missingLan').hidden=!!url
    el('copyExternal').hidden=!host
    el('copyExternal').querySelector('b').textContent=externalLink
    el('missingExternal').hidden=!!host||me.host
    settings.hidden=!me.host
    if(settings.dataset.host!==host){
      settings.dataset.host=host
      settings.open=false
      el('publicAddress').value=host
      el('disableExternal').hidden=!host
      settings.querySelector('summary').textContent=host?'Zugang ändern':'Öffentliche IP einrichten'
    }
  }
  el('copyExternal').onclick=()=>copy(externalLink)
  el('externalForm').onsubmit=e=>{
    e.preventDefault()
    const address=el('publicAddress').value.trim()
    if(!address)return feedback('Bitte eine öffentliche IPv4-Adresse eingeben.')
    send({type:'external',address})
  }
  el('disableExternal').onclick=()=>send({type:'external',address:''})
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
  }
  dialog.onclose=()=>{clearTimeout(expiry);offer=null}
  el('declineOffer').onclick=()=>dialog.close()
  el('acceptOffer').onclick=()=>{
    if(!offer)return
    const {game,watch}=offer
    dialog.close()
    openGame(game,true,watch)
  }
  return {render,receive,status,feedback,offline(){dialog.close();el('invite').close()}}
}
