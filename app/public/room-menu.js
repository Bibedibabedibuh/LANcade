import {buildRoomHelp} from './room-help.js'
import {roomTools} from './room-tools.js'
import {arcadeOptions} from './options-arcade.js'
import {battleOptions} from './options-battle.js'
import {raceOptions} from './options-race.js'

export const roomOptions={...arcadeOptions,...battleOptions,...raceOptions}
const menus=new WeakMap()
export const roomMenuFor=root=>menus.get(root)

const rosterRows={
  aimgott:'#players>.line',bugbusters:'#roster>.player',brickstorm:'#roster>.player',cableclash:'#players>.line',
  castle:'#lineup .slot',dagebaem:'#roomPlayers>.room-player',galaxy:'#pilots>.person',
  galopp:'#riders>li',hoehenrausch:'#roster>.person',jetoni:'#waiting>span',
  jetpackjumble:'#roster>.person',jumpprix:'#players>.player',kart95:'#players>div',
  kickring:'#roster>.who',motocross:'#roster>.seat',panic:'#names>span',
  rohrkrepierer:'#roster>.person',rtminigolf:'#roster>.who',tauziehen:'#teams .seat',
  thronewars:'#seats>.seat',toyboxtnt:'#players>.line',triggerfriends:'#players>.line'
}

const normalize=value=>value.trim().replace(/[.!…]+$/,'').replace(/\s+/g,' ').toLowerCase()
const opponent='Lade jemanden ein oder füge einen Bot hinzu.'
const waiting='Warte auf den Host'
const watching='Du schaust zu.'

// Reuse the game's DOM and its event handlers. A state-backed room supplies
// its authoritative snapshot with update(); other rooms read their controls.
export function roomMenu({root,scope=root,side,personal=root.querySelector('.room-choice'),localTools=[],game,rules,guide=[],players,footer=[],start,settings,help}){
  const party=parent.PARTY
  const id=document.body.dataset.ui
  const english=document.documentElement.lang==='en'
  const t=(de,en)=>english?en:de
  const localize=value=>window.lancadeText?.(value)??value
  const messages=(...values)=>new Set(values.flatMap(value=>[normalize(value),normalize(localize(value))]))
  const opponentMessages=messages(opponent)
  const waitingMessages=messages(waiting,'Warte auf den Gastgeber','DEIN HOST STARTET DEN KAMPF')
  const watchingMessages=messages(watching)
  const pendingMessages=messages('Warte, bis alle bereit sind.')
  const make=(tag,cls,label)=>{
    const node=document.createElement(tag)
    node.className=cls
    if(label)node.textContent=label
    if(tag==='button')node.type='button'
    return node
  }
  root.classList.add('room-menu')
  side.classList.add('room-side')

  // Rooms with a preview beside the controls already have a shared grid parent.
  if(personal&&personal.parentElement===side.parentElement)side.parentElement.classList.add('room-grid')

  const tabs=make('nav','room-tabs')
  tabs.setAttribute('aria-label',t('Raumeinstellungen','Room settings'))
  const settingsPane=make('section','room-settings-pane')
  const settingsHeading=make('h2','lc-heading room-settings-title')
  settingsHeading.id='room-settings-title'
  settingsPane.setAttribute('aria-labelledby',settingsHeading.id)
  const readOnly=make('p','room-readonly',t('Die Raumleitung legt die Spielregeln fest.','The room leader sets the game rules.'))
  readOnly.translate=false
  readOnly.hidden=true
  const content=make('div','room-content')
  const lobby=make('section','room-lobby')
  const lobbyHeading=make('h2','lc-heading room-lobby-title',t('Spieler','Players'))
  lobbyHeading.id='room-lobby-title'
  lobbyHeading.tabIndex=-1
  const occupancy=make('span','room-lobby-count')
  lobbyHeading.append(occupancy)
  lobby.setAttribute('aria-labelledby',lobbyHeading.id)
  const roster=make('div','room-content room-roster')
  const dock=make('div','room-dock')
  const status=make('div','room-status')
  status.setAttribute('role','status')
  const names=[t('Einstellungen','Settings'),t('Regeln','Rules'),t('Hilfe','Help')]
  const options=roomOptions[id]??[]
  const panels=[game,rules,guide].map((nodes,i)=>{
    const panel=make('div','room-page')
    panel.id=i===2?'room-page-help':'room-page-'+i
    panel.append(...nodes)
    const button=make('button','room-tab',names[i])
    if(id==='castle'&&i<2)button.id=['rules','advanced'][i]
    button.setAttribute('aria-controls',panel.id)
    button.onclick=()=>open(i)
    tabs.append(button)
    content.append(panel)
    return panel
  })
  const lineup=make('div','room-page')
  lineup.id='room-page-2'
  lineup.append(...players)
  roster.append(lineup)
  lobby.append(lobbyHeading,roster,dock)
  const lobbyLink=make('button','room-lobby-link',t('Spieler','Players'))
  lobbyLink.onclick=()=>{
    lobbyHeading.focus({preventScroll:true})
    lobby.scrollIntoView({block:'start'})
  }
  tabs.append(lobbyLink)

  function open(index){
    panels.forEach((panel,i)=>{
      panel.hidden=i!==index
      tabs.children[i].setAttribute('aria-pressed',String(i===index))
    })
    settingsHeading.textContent=names[index]
    actions.hidden=index===2
    content.scrollTop=0
    window.dispatchEvent(new CustomEvent('lancaderoomtab',{detail:panels[index].id}))
  }

  const management=make('div','room-management')
  const leader=make('span','')
  const leaderName=make('span','room-name')
  leaderName.translate=false
  leader.append(t('Raumleitung · ','Room leader · '),leaderName)
  const end=make('button','soft',t('Raum schließen','Close room'))
  end.onclick=()=>party.closeRoom()
  management.append(leader,end)
  lineup.append(management)

  const actions=make('div','room-actions')
  const reset=make('button','',t('Standard','Defaults'))
  const restore=make('button','',t('Letzte Runde','Last round'))
  actions.append(restore,reset)
  open(0)
  dock.append(...footer,status)
  if(start)dock.append(start)
  settingsPane.append(settingsHeading,readOnly,content,actions)
  if(personal){
    const heading=personal.querySelector(':scope > .lc-heading,:scope > .spread > .lc-heading,:scope > .section-heading h2')
      ??make('h2','lc-heading')
    heading.classList.add('lc-heading','room-player-title')
    heading.textContent=t('Deine Einstellungen','Your settings')
    if(!heading.isConnected)personal.prepend(heading)
  }
  side.replaceChildren(settingsPane,lobby)
  panels[2].replaceChildren(buildRoomHelp({scope,id,make,t,help,options}))
  const tools=roomTools({id,party,t,make,tabs,personal,localTools})
  // Some games use fixed rules or only expose changes for certain modes.
  const fixed=make('button','room-fixed',t('Feste Regeln · Hilfe öffnen','Fixed rules · Open help'))
  fixed.onclick=()=>open(2)
  panels[1].append(fixed)
  if(id==='tauziehen')panels[0].append(make('span','room-format',t('Teamduell · 2 Teams','Team duel · 2 teams')))
  // Wide screens put this navigation against the left edge of the setup.
  // On narrower screens it is the first row of the game panel.
  const grid=personal?.parentElement===side.parentElement?side.parentElement:scope
  const navSlot=make('div','room-nav-slot')
  grid.prepend(navSlot)
  const wide=matchMedia('(min-width:960px) and (min-height:520px)')
  let rail
  const placeNavigation=()=>{
    if(!rail)return
    navSlot.hidden=wide.matches
    const base=wide.matches?document.body:navSlot
    if(rail.parentNode!==base)base.prepend(rail)
    if(tabs.parentNode!==rail)rail.append(tabs)
  }
  tabs.hidden=true
  wide.addEventListener('change',placeNavigation)
  reset.dataset.tip=t('Setzt die Spielregeln auf die Standardwerte zurück.','Restore the default game rules.')
  restore.dataset.tip=t('Lädt die zuletzt auf diesem Gerät gestarteten Spielregeln.','Load the rules last used on this device.')

  function describeOptions(){
    for(const [selector,label,tip,enLabel,enTip] of options){
      if(!selector)continue
      for(const field of scope.querySelectorAll(selector)){
        if(!field.matches('select,input,button'))continue
        field.classList.add('room-control')
        const caption=field.closest('label')??field.labels?.[0]
        if(caption?.contains(field)&&field.matches('select,input:is([type=number],[type=text],[type=range])')
          &&caption.querySelectorAll('select,input').length===1)caption.classList.add('room-field')
        if(field.closest('[data-tip],[title],[aria-description]'))continue
        if(caption?.matches('[data-tip],[title]'))continue
        field.setAttribute('aria-description',t(tip,enTip))
        if(field.matches('select,input')&&!field.labels?.length&&!field.hasAttribute('aria-label'))
          field.setAttribute('aria-label',t(label,enLabel))
      }
    }
  }

  const key='lancade.round.'+id
  let last,current,gameHost,playerCount,reason='',pending,visible=false
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(saved&&typeof saved==='object'&&!Array.isArray(saved))last=saved
  }catch{}
  const isHost=()=>party.host&&!party.watching&&gameHost!==false
  const hasSettings=()=>settings&&(settings.read?settings.available():!!current)
  const startRound=()=>{
    if(!hasSettings()||!isHost()||start.id==='lobby'||start.inert||start.disabled||
      panels.some(panel=>panel.querySelector('[aria-invalid=true]')))return
    settings.cancel?.()
    pending=settings.read?.()??current
    if(pending&&!Object.keys(pending).length)pending=null
  }
  start?.addEventListener('click',startRound,{capture:true})
  start?.addEventListener('lancaderoundrequest',startRound)
  function load(values){
    if(!isHost()||!hasSettings()||!values)return
    pending=null
    settings.apply(values,current)
    open(0)
  }
  reset.onclick=()=>load(settings?.defaults())
  restore.onclick=()=>load(last)

  function refreshNotices(){
    const strip=dock.querySelector('#readyStrip:not([hidden])')
    const shown=strip?.querySelector('#readyHint').textContent??''
    const localNotices=[...footer,...scope.querySelectorAll('[data-room-notice]')]
      .filter(el=>!el.closest('[hidden]'))
    const text=reason||(!strip&&!isHost()?(party.watching?watching:waiting):'')
    const visibleText=new Set(shown?[normalize(shown)]:[])
    let specificBlocker=false
    for(const notice of localNotices){
      const value=normalize(notice.textContent)
      const duplicate=visibleText.has(value)||!!strip&&(waitingMessages.has(value)||
        strip.dataset.notice==='opponent'&&opponentMessages.has(value)||
        strip.dataset.notice==='pending'&&pendingMessages.has(value))
      notice.classList.toggle('room-duplicate',duplicate)
      if(!duplicate&&value){
        visibleText.add(value)
        if(!waitingMessages.has(value)&&!watchingMessages.has(value))specificBlocker=true
      }
    }
    const value=normalize(localize(text))
    const duplicate=visibleText.has(value)||strip?.dataset.notice==='opponent'&&opponentMessages.has(value)
    status.toggleAttribute('hidden',!text||duplicate)
    if(normalize(status.textContent)!==value)status.textContent=localize(text)
    // An individually blocked start, e.g. an empty team, takes precedence
    // over the general "you can start" status of the readiness check.
    dock.classList.toggle('room-blocked',!!start?.disabled&&isHost()&&(specificBlocker||!!reason))
    dock.classList.toggle('room-opponent-detail',strip?.dataset.notice==='opponent'&&!!reason&&!duplicate)
  }

  function markReadyPlayers(){
    const votes=party.roomVotes()
    for(const row of lineup.querySelectorAll(rosterRows[id])){
      row.classList.add('room-member')
      const player=row.dataset.roomPlayer??row.dataset.lcPlayer??row.querySelector('[data-lc-player]')?.dataset.lcPlayer
      const color=party.playerColor(player)
      const name=row.matches('[data-lc-player]')?row:row.querySelector('[data-lc-player],#nick')??
        (id==='kart95'?row.querySelector('span'):id==='thronewars'?row.querySelector('b'):null)
      if(name&&player){
        name.classList.add('room-name')
        party.tintName(name,player)
      }
      if(color)row.style.setProperty('--room-color',color)
      else row.style.removeProperty('--room-color')
      row.classList.toggle('room-colored',!!color)
      const ready=votes.get(player)
      if(ready===undefined)delete row.dataset.roomReady
      else row.dataset.roomReady=ready?'ready':'pending'
    }
  }

  function refresh(){
    const host=isHost()
    const activeRule=node=>node!==fixed&&!node.hidden&&(host||!node.classList.contains('room-host-only'))
    fixed.toggleAttribute('hidden',[...panels[1].children].some(activeRule))
    const name=party.roomLeader
    if(leaderName.textContent!==(name??''))leaderName.textContent=name??''
    leader.hidden=!name
    party.tintName(leaderName,party.roomLeaderId)
    const profile=personal.querySelector('#nickProfile')
    if(profile)party.tintName(profile,party.id)
    end.toggleAttribute('hidden',!party.canCloseRoom)
    management.toggleAttribute('hidden',!name&&end.hidden)
    side.classList.toggle('room-guest',!host)
    scope.classList.toggle('room-client',!host)
    readOnly.toggleAttribute('hidden',host||!hasSettings())
    reset.toggleAttribute('hidden',!host||!hasSettings())
    restore.toggleAttribute('hidden',reset.hidden||!last)
    const count=scope.querySelector('.lc-count')?.textContent.replaceAll(' ','')
    const bots=Number(lineup.querySelector('.lc-bot-count b')?.textContent)||0
    const humans=party.ready?.players.length||0
    const capacity=party.gameInfo(id)?.range.split('–').at(-1)
    const filled=playerCount??party.roomSeats??(count?.includes('/')?count:humans?(humans+bots)+'/'+capacity:'')
    if(occupancy.textContent!==filled)occupancy.textContent=filled
    occupancy.toggleAttribute('hidden',!filled)
    refreshNotices()
    markReadyPlayers()
  }

  const observer=new MutationObserver(records=>{
    if(records.some(entry=>entry.type==='childList'&&entry.addedNodes.length||entry.attributeName==='aria-pressed'))describeOptions()
    refresh()
  })
  observer.observe(side,{childList:true,subtree:true,characterData:true,attributes:true,
    attributeFilter:['aria-pressed','disabled','hidden','data-notice']})
  if(personal)observer.observe(personal,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']})
  window.addEventListener('partyreadychange',refresh)
  window.addEventListener('lancaderoomsettings',refresh)
  const view={
    tabs,dock,
    update(host,values,count,blocked=''){
      gameHost=host
      current=values
      playerCount=count
      reason=blocked
      refresh()
    },
    setVisible(show,roomRail){
      if(roomRail&&roomRail!==rail){
        rail=roomRail
        placeNavigation()
      }
      if(visible===show)return
      visible=show
      tabs.hidden=!show
      tools.show(show)
      if(show){
        describeOptions()
        refresh()
        return
      }
      if(pending){
        last=pending
        try{localStorage.setItem(key,JSON.stringify(last))}catch{}
        pending=null
      }
      settings?.cancel?.()
      open(0)
    },
    dispose(){
      tools.dispose()
      settings?.cancel?.()
      start?.removeEventListener('click',startRound,{capture:true})
      start?.removeEventListener('lancaderoundrequest',startRound)
      window.removeEventListener('partyreadychange',refresh)
      window.removeEventListener('lancaderoomsettings',refresh)
      observer.disconnect()
      wide.removeEventListener('change',placeNavigation)
      tabs.remove()
      if(rail?.parentNode===navSlot)document.body.prepend(rail)
      navSlot.remove()
      menus.delete(scope)
    }
  }
  menus.set(scope,view)
  window.dispatchEvent(new Event('lancaderoommenu'))
  describeOptions()
  refresh()
  return view
}
