// Games own the seats, native inputs and network commands. Only decorate
// existing nodes, so a ready vote never replaces a focused control.
const rows={
  aimgott:'#players>.line',bugbusters:'#roster>.player',brickstorm:'#roster>.player',cableclash:'#players>.line',
  castle:'#lineup .slot',dagebaem:'#roomPlayers>.room-player',galaxy:'#pilots>.person',
  galopp:'#riders>li',hoehenrausch:'#roster>.person',jetoni:'#waiting>span',
  jetpackjumble:'#roster>.person',jumpprix:'#players>.player',kart95:'#players>div',
  kickring:'#roster>.who',chaosconquer:'#roster>.seat',kronenkrawall:'#roster>.seat',vectorfall:'#roster>.seat',funtracks:'#roster>.seat',motocross:'#roster>.seat',panic:'#names>span,#botList>div',
  rohrkrepierer:'#roster>.person',rtminigolf:'#roster>.who',tauziehen:'#teams .seat',
  toyboxtnt:'#players>.line',triggerfriends:'#players>.line'
}
const names={
  jetoni:'b',galopp:'span',tauziehen:'strong',chaosconquer:'span',kronenkrawall:'span',vectorfall:'span',funtracks:'span',motocross:'span',kart95:'span',
  kickring:'.nick',toyboxtnt:'b',triggerfriends:'b',panic:'.bot-name'
}

// The normal row is always name, optional difficulty, optional remove button.
// Additional game controls stay live in the original row, below that line.
const openSeats=new WeakMap()
const secondary='.team,.handicap,[data-team],[data-key],[data-role=team],[data-role=ship],[data-hero],[data-style]'
function seatControls(row,name,lineup,t,index){
  const inline=row.hasAttribute('data-room-inline')
  const fields=[]
  for(const field of row.querySelectorAll(':scope > select:not([hidden])')){
    if(!field.matches(secondary))field.classList.add('room-skill')
    else if(!inline)fields.push(field)
  }
  const level=row.querySelector(':scope > .room-skill')
  if(level&&name)name.classList.add('room-bot-name')
  if(name?.classList.contains('room-bot-name')){
    row.classList.add('room-bot')
    // Preserve the full text for screen readers and style the prefix once.
    const text=[...name.childNodes].find(n=>n.nodeType===3&&/^Bot\s+/i.test(n.data))
    if(text){
      const prefix=document.createElement('span')
      prefix.className='room-bot-prefix'
      prefix.textContent=text.data.slice(0,4)
      text.data=text.data.slice(4)
      name.insertBefore(prefix,text)
      if(inline){
        const nick=document.createElement('span')
        nick.className='room-bot-nick'
        text.replaceWith(nick)
        nick.append(text)
      }
    }
  }
  const extras=[]
  for(const item of row.children){
    if(item===name||item.matches('.room-duplicate,.room-seat-label,.room-remove,.room-skill,.room-seat-toggle,[hidden],button,input,label,select'))continue
    if(item.matches('small,em,i,.team-badge,.face,.ace,.head,.race-portrait,.pilot,canvas,b,span.marker,span.num')){
      if(item.matches('small')&&/^(Offline|AUTO)$/i.test(item.textContent.trim()))continue
      item.classList.add('room-seat-extra')
      // Decorative seat numbers and markers add no second action.
      if(item.matches('small,.team-badge,.face,.ace,.head,.race-portrait,.pilot,canvas'))extras.push(item)
    }
  }
  let button=row.querySelector('.room-seat-toggle')
  if(inline||(!fields.length&&!extras.length)){
    button?.remove()
    for(const caption of row.querySelectorAll('.room-seat-label'))caption.remove()
    row.classList.remove('seat-expanded')
    return
  }
  const key=row.dataset.roomPlayer??name?.dataset.lcPlayer??(name?.textContent||index)
  if(!openSeats.has(lineup))openSeats.set(lineup,new Set())
  const opened=openSeats.get(lineup)
  if(!button){
    button=document.createElement('button')
    button.type='button'
    button.className='room-seat-toggle'
    name?.after(button)
    if(!name)row.prepend(button)
  }
  const render=()=>{
    row.classList.toggle('seat-expanded',opened.has(key))
    button.ariaExpanded=String(opened.has(key))
  }
  button.onclick=()=>{
    if(opened.has(key))opened.delete(key)
    else opened.add(key)
    render()
    if(opened.has(key)){
      const list=row.closest('.room-seats,#teams')??row.closest('.room-list')
      if(list&&list.scrollHeight>list.clientHeight){
        const bounds=list.getBoundingClientRect(),seat=row.getBoundingClientRect()
        if(seat.bottom>bounds.bottom)list.scrollTop+=Math.min(seat.top-bounds.top,seat.bottom-bounds.bottom)
      }
    }
  }
  const details=extras.map(el=>el.title||el.textContent.trim())
  for(const field of fields){
    field.classList.add('room-seat-option')
    let caption=field.previousElementSibling
    if(!caption?.classList.contains('room-seat-label')){
      caption=document.createElement('span')
      caption.className='room-seat-label'
      caption.ariaHidden='true'
      const key=field.dataset.key
      caption.textContent=field.matches('.handicap')?'Handicap':
        key==='race'?t('Volk','Faction'):key==='castle'?t('Burg','Castle'):
        field.matches('[data-hero]')?t('Held','Hero'):
        field.dataset.team==='swap'?t('Platz tauschen mit','Swap seats with'):
        field.matches('[data-role=ship]')?t('Schiff','Ship'):
        field.hasAttribute('data-style')?t('Reitstil','Riding style'):
        document.body.dataset.ui==='funtracks'?t('Partner','Partner'):'Team'
      field.before(caption)
    }
    details.push(caption.textContent+' · '+field.selectedOptions[0]?.textContent)
  }
  button.dataset.tip=[t('Platzdetails','Seat details'),name?.textContent,...details].filter(Boolean).join(' · ')
  button.ariaLabel=button.dataset.tip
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
    if(badge.matches('.room-skill,.room-seat-label')||badge===name)continue
    const label=badge.textContent.trim()
    if(name&&/^bot$/i.test(label)){
      name.classList.add('room-bot-name')
      badge.classList.add('room-duplicate')
    }else if(/^(host|raumleitung|du|you|online|lan|gast|guest|verbunden|connected)$/i.test(label)){
      badge.classList.add('room-duplicate')
    }
  }
  seatControls(row,name,lineup,t,index)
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
