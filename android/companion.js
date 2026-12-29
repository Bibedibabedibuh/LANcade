// Evaluated only in the main LANcade document. Return display data, never credentials.
(action => {
  const p=window.PARTY
  if(!p||!document.getElementById('home'))return null
  const get=id=>document.getElementById(id)
  const frame=document.querySelector('#game iframe')
  const room=frame?.contentDocument
  const detail=p.companion?.()||{}
  const game=detail.game||frame?.getAttribute('src')?.split('/')[1]||''
  const offline=document.documentElement.dataset.handheld==='offline'
  const locked=!!document.querySelector('dialog[open]')||!!room?.querySelector('dialog[open]')
  const ready=room?.getElementById('readyToggle')
  const canReady=!!ready?.getClientRects().length&&!ready.disabled&&!p.watching
  const cards=game||get('gameCards')?.hidden?[]:[...document.querySelectorAll('#gameCards article[data-game]')]
    .filter(card=>!card.hidden&&!card.hasAttribute('data-incompatible'))
  if(action){
    if(locked)return
    if(action==='ready'&&canReady)ready.click()
    if(action==='invite'&&!offline&&p.name&&p.url)p.invite()
    if(action==='chat'&&!offline&&p.name){
      if(get('chatPanel').inert)get('chatToggle').click()
      get('chatInput').focus()
    }
    if(action==='keys'&&p.name)p.openKeys()
    if(action.startsWith('game-')){
      const button=cards.find(c=>c.dataset.game===action.slice(5))?.querySelector('.enter')
      if(button&&!button.disabled&&button.getClientRects().length)button.click()
    }
    return
  }
  const players=detail.players||[...document.querySelectorAll('#onlinePlayers>div')].map(row=>({
    name:row.querySelector('b span')?.textContent,status:row.querySelector('small')?.textContent,
    host:!!row.querySelector('b svg'),self:row.querySelector('b')?.textContent.endsWith('(du)')
  }))
  const messages=detail.messages||[...document.querySelectorAll('#chatLog .chatLine')].slice(-12)
    .map(row=>({name:row.querySelector('b')?.textContent,text:row.querySelector('p')?.textContent}))
  let address=''
  if(!offline&&p.name&&p.url)try{address=new URL(p.url).host}catch{}
  return {game,title:frame?.title||get('playing')?.textContent,offline,address,locked,
    online:detail.online!==false,name:p.name,host:detail.host??!get('role')?.hidden,
    canReady,ready:canReady&&ready.getAttribute('aria-pressed')==='true',
    count:canReady?room.getElementById('readyCount')?.textContent.trim():'',
    leader:p.roomLeader,seats:p.roomSeats,watching:p.watching,phase:detail.phase,players,messages,
    controls:p.keys?.padGuide?.(game)||[],session:p.session,
    games:cards.map(c=>({id:c.dataset.game,title:p.gameInfo(c.dataset.game).title,
      action:c.querySelector('.enter').textContent.trim(),disabled:c.querySelector('.enter').disabled,
      open:!!c.dataset.room,info:c.querySelector('.facts span').textContent}))}
})
