// The games own their controls, validation and network messages.
export function roomMenu({side,game,rules,players,footer=[],defaults,apply,help,layout}){
  const en=document.documentElement.lang==='en'
  const t=(de,english)=>en?english:de
  const make=(tag,cls,label)=>{
    const node=document.createElement(tag)
    node.className=cls
    if(label)node.textContent=label
    return node
  }
  const id=document.body.dataset.ui
  const root=layout?.root||side.closest('#setup,#hangar')
  root.classList.add('room-menu')
  side.classList.add('room-side')
  if(!layout)side.previousElementSibling.classList.add('room-choice')
  const tabs=make('div','room-tabs')
  const content=make('div','room-content')
  const dock=make('div','room-dock')
  const status=make('div','room-status')
  status.setAttribute('role','status')
  const start=layout?layout.start:root.querySelector('#start')
  const names=[t('Spiel','Game'),t('Regeln','Rules'),t('Spieler','Players')]
  const panels=[game,rules,players].map((nodes,i)=>{
    const panel=make('div','room-page')
    panel.id='room-page-'+i
    panel.append(...nodes)
    const button=make('button','room-tab',names[i])
    if(id==='castle')button.id=['rules','advanced','players'][i]
    button.setAttribute('aria-controls',panel.id)
    button.onclick=()=>open(i)
    tabs.append(button)
    content.append(panel)
    return panel
  })
  function open(index){
    panels.forEach((panel,i)=>{
      panel.hidden=i!==index
      tabs.children[i].setAttribute('aria-pressed',String(i===index))
    })
    content.scrollTop=0
  }
  open(0)
  const management=make('div','room-management')
  const leader=make('span','')
  leader.translate=false
  const end=make('button','soft',t('Raum schließen','Close room'))
  end.onclick=()=>parent.PARTY.closeRoom()
  management.append(leader,end)
  panels[2].append(management)
  function showLeader(){
    const party=parent.PARTY
    const name=party.roomLeader
    const label=name?t('Raumleitung · ','Room leader · ')+name:''
    if(leader.textContent!==label)leader.textContent=label
    end.hidden=!party.canCloseRoom
    management.hidden=!label&&end.hidden
  }
  showLeader()
  const actions=make('div','room-actions')
  const reset=make('button','',t('Standard','Defaults'))
  const restore=make('button','',t('Letzte Runde','Last round'))
  const info=make('button','',t('Spielhilfe','How to play'))
  const dialog=make('dialog','room-help')
  const close=make('button','',t('Schließen','Close'))
  dialog.append(make('h2','lc-heading',info.textContent),make('strong','',document.body.dataset.goal),...help.map(p=>make('p','',p)),close)
  document.body.append(dialog)
  close.onclick=()=>dialog.close()
  info.onclick=()=>{dialog.showModal();dialog.scrollTop=0}
  actions.append(info,restore,reset)
  dock.append(...footer,status)
  if(start)dock.append(start)
  side.replaceChildren(tabs,content,actions,dock)
  if(document.body.classList.contains("lc-pre"))parent.PARTY.placeReady(window,dock)
  reset.dataset.tip=t('Setzt die Spielregeln auf die Standardwerte zurück.','Restore the default game rules.')
  restore.dataset.tip=t('Lädt die zuletzt auf diesem Gerät gestarteten Spielregeln.','Load the rules last used on this device.')
  const key='lancade.round.'+id
  let last,current
  const controls=layout?.controls
  defaults??={}
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(saved&&(controls||Object.keys(defaults).every(k=>typeof saved[k]===typeof defaults[k])))last=saved
  }catch{}
  start?.addEventListener('click',()=>{
    if(!current||start.inert||start.disabled)return
    last=controls?controls.read():{...defaults,...current}
    try{localStorage.setItem(key,JSON.stringify(last))}catch{}
  })
  function load(values){
    if(!current||!values)return
    if(controls)controls.apply(values)
    else apply(values,current)
    open(0)
  }
  reset.onclick=()=>load(controls?controls.defaults:defaults)
  restore.onclick=()=>load(last)
  let blocked
  function ready(){
    const text=parent.PARTY.ready?(current&&blocked||''):!current?t('Warte auf den Host','Waiting for host'):blocked||''
    const hint=layout&&footer.some(el=>!el.hidden&&el.textContent.trim()&&el.matches('#waiting,#wait,#note,#ready,.start-note'))
    if(status.textContent!==text)status.textContent=text
    status.hidden=!text||hint
  }
  const refresh=()=>{showLeader();if(layout)layout.refresh(update);else ready()}
  window.addEventListener('partyreadychange',refresh)
  // A guest may still be reading the guide when the host launches.
  const observer=new MutationObserver(()=>{
    if(root.hidden){dialog.close();open(0)}
  })
  observer.observe(root,{attributes:true,attributeFilter:['hidden']})
  function update(host,settings,count,reason=''){
    current=host?settings:null
    blocked=reason
    const label=names[2]+(count?' · '+count:'')
    if(tabs.lastChild.textContent!==label)tabs.lastChild.textContent=label
    reset.hidden=!host||!!layout&&!controls?.defaults
    restore.hidden=reset.hidden||!last
    if(!layout)start.hidden=!host
    ready()
  }
  if(!layout)return update
  refresh()
  return {refresh,reset(){dialog.close();open(0)},dispose(){
    window.removeEventListener('partyreadychange',refresh)
    observer.disconnect()
    dialog.remove()
  }}
}
