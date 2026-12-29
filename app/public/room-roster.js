// Games own the seats, native inputs and network commands. Only decorate
// existing nodes, so a ready vote never replaces a focused control.
const rows={
  aimgott:'#players>.line',bugbusters:'#roster>.player',brickstorm:'#roster>.player',cableclash:'#players>.line',
  castle:'#lineup .slot',dagebaem:'#roomPlayers>.room-player',galaxy:'#pilots>.person',
  galopp:'#riders>li',hoehenrausch:'#roster>.person',jetoni:'#waiting>span',
  jetpackjumble:'#roster>.person',jumpprix:'#players>.player',kart95:'#players>div',
  kickring:'#roster>.who',funtracks:'#roster>.seat',motocross:'#roster>.seat',panic:'#names>span,#botList>div',
  rohrkrepierer:'#roster>.person',rtminigolf:'#roster>.who',tauziehen:'#teams .seat',
  thronewars:'#seats>.seat',toyboxtnt:'#players>.line',triggerfriends:'#players>.line'
}
const names={
  galopp:'span',tauziehen:'strong',funtracks:'span',motocross:'span',kart95:'span',
  kickring:'#nick,.nick',thronewars:'b',toyboxtnt:'b',triggerfriends:'b',panic:'.bot-name'
}

// A network update can replace the entire list while a seat is open.
const openSeats=new WeakMap()
function seatControls(row,name,lineup,t,index){
  const fields=[...row.querySelectorAll(':scope > select:not([hidden])')]
  let button=row.querySelector('.room-seat-toggle')
  if(!fields.length||fields.length===1&&fields[0].matches('.team,.handicap')){
    button?.remove()
    for(const caption of row.querySelectorAll('.room-seat-label'))caption.remove()
    row.classList.remove('seat-expanded','seat-multiple')
    return
  }
  const key=row.dataset.roomPlayer??name?.dataset.lcPlayer??index
  if(!openSeats.has(lineup))openSeats.set(lineup,new Set())
  const opened=openSeats.get(lineup)
  if(!button){
    button=document.createElement('button')
    button.type='button'
    button.className='room-seat-toggle'
    row.insertBefore(button,fields[0])
  }
  const render=()=>{
    row.classList.toggle('seat-expanded',opened.has(key))
    button.ariaExpanded=String(opened.has(key))
  }
  button.onclick=()=>{
    if(opened.has(key))opened.delete(key)
    else opened.add(key)
    render()
  }
  row.classList.toggle('seat-multiple',fields.length>1)
  const label=fields.map(el=>el.selectedOptions[0]?.textContent).join(' · ')
  button.title=label
  button.ariaLabel=t('Platzdetails','Seat details')+' · '+(name?.textContent||'')+' · '+label
  for(const field of fields){
    if(field.previousElementSibling?.classList.contains('room-seat-label'))continue
    const caption=document.createElement('span')
    caption.className='room-seat-label'
    caption.ariaHidden='true'
    const key=field.dataset.key
    caption.textContent=field.matches('.handicap')?'Handicap':
      key==='race'?t('Volk','Faction'):key==='castle'?t('Burg','Castle'):
      field.matches('[data-hero]')?t('Held','Hero'):
      field.matches('.team,[data-team],[data-key=team],[data-role=team]')?'Team':
      field.hasAttribute('data-style')&&document.body.dataset.ui==='galopp'?t('Reitstil','Riding style'):
      field.getAttribute('aria-label')?.match(/^(Schiff|Ship) /i)?t('Schiff','Ship'):t('Bot-Stärke','Bot difficulty')
    field.before(caption)
  }
  const summary=fields.length===1?label:'Details'
  if(button.textContent!==summary)button.textContent=summary
  render()
}

function decorate(row,id,party,t,votes,lineup,index){
  const name=row.matches('[data-lc-player]')?row:row.querySelector('[data-lc-player]')??
    (names[id]?row.querySelector(names[id]):null)
  const player=row.dataset.roomPlayer??name?.dataset.lcPlayer
  const ready=votes.get(player)
  row.classList.add('room-member')
  row.parentElement.classList.add('room-list')
  if(name){
    name.classList.add('room-name')
    if(player&&!name.matches('input'))party.portrait(name,player)
    else if(player)party.tintName(name,player)
    if(party.isLocalPlayer(player)&&!name.matches('input')&&!name.hasAttribute('data-room-self')){
      // Retain icons, team prefixes and the live profile portrait.
      const text=[...name.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.data.trim())
      if(text){
        name.dataset.roomSelf=''
        name.translate=false
        const base=text.data.replace(/ (?:· (?:du|you)|\((?:du|you)\))$/i,'')
        text.data=base+t(' · Du',' · You')
      }
    }
  }
  for(const badge of row.querySelectorAll(':scope > small,:scope > em,:scope > .tag,:scope > span:last-child:not(.room-name)')){
    if(badge===name||badge.classList.contains('me')&&row.querySelector('#nick'))continue
    const label=badge.textContent.trim()
    if(/^(host|raumleitung|du|you|online|lan|gast|guest|verbunden|connected)$/i.test(label)||
      /^bot$/i.test(label)&&/\bbot\b/i.test(name?.textContent))badge.classList.add('room-duplicate')
  }
  if(name&&!name.matches('input')&&ready===undefined&&row.querySelector('select,.room-remove')&&['cableclash','toyboxtnt','rohrkrepierer','triggerfriends'].includes(id)){
    const text=[...name.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&/ · Bot$/i.test(n.data))
    if(text){
      name.title=text.data
      text.data=text.data.replace(/ · Bot$/i,'')
      name.classList.add('room-bot-name')
    }
  }
  if(!row.hasAttribute('data-room-inline'))seatControls(row,name,lineup,t,index)
  if(name&&!name.matches('input')&&!name.title)name.title=name.textContent
  const color=party.playerColor(player)
  if(color)row.style.setProperty('--room-color',color)
  else row.style.removeProperty('--room-color')
  row.classList.toggle('room-colored',!!color)
  if(ready===undefined)delete row.dataset.roomReady
  else row.dataset.roomReady=ready?'ready':'pending'
  for(const button of row.querySelectorAll(':scope > button')){
    if(button.textContent.trim()!=='×')continue
    button.classList.add('room-remove')
    if(!button.hasAttribute('aria-label'))button.setAttribute('aria-label',t('Bot entfernen','Remove bot')+' · '+(name?.textContent??''))
  }
}

export function refreshRoster(lineup,id,party,playerCount,t){
  const votes=party.roomVotes()
  let occupied=0
  for(const row of lineup.querySelectorAll(rows[id])){
    decorate(row,id,party,t,votes,lineup,occupied)
    if(!row.classList.contains('empty'))occupied++
  }
  // Some servers report only humans. Count real seats, including bots,
  // even when a guest has no bot toolbar. Respect mode-specific limits.
  const source=playerCount??lineup.querySelector('#count')?.textContent??party.roomSeats
  const modeLimit=String(source).match(/\/\s*(\d+)/)?.[1]
  const max=lineup.querySelector('#size option:last-child')?.value??modeLimit??party.gameInfo(id)?.range.split('–').at(-1)
  if(!occupied)return party.roomSeats??''
  return occupied+'/'+max
}
