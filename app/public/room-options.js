import {arcadeOptions} from './options-arcade.js'
import {raceOptions} from './options-race.js'
import {battleOptions} from './options-battle.js'

const optionsByGame={...arcadeOptions,...raceOptions,...battleOptions}

// Keep each game's original control as the source of truth. In particular,
// never hold onto detached controls when a game rebuilds its settings.
export function roomOptions(pane,id,lang,openFull){
  const entries=optionsByGame[id]
  if(!entries?.length)return
  const en=lang==='en'
  const host=parent.PARTY.host&&!parent.PARTY.watching
  const personal={
    aimgott:'[data-side]',brickstorm:'select.handicap,select[data-team]',
    castle:'#roster b',dagebaem:'#selectedName',galaxy:'#ships b',
    jumpprix:'#skin',kart95:'#driver,#automatic'
  }[id]
  const editable=el=>!el.matches(':disabled')&&(host||
    !parent.PARTY.watching&&personal&&el.matches(personal))
  // These values are kept in sync even when a game hides the host tools.
  const shared={rtminigolf:'#seconds',thronewars:'#size,#speed'}[id]
  const box=document.createElement('div')
  box.className='lc-options lc-row-item'
  // Several games style and scan all buttons and selects in their room.
  const root=box.attachShadow({mode:'open'})
  root.innerHTML=`<link rel="stylesheet" href="/room-options.css">
    <details><summary>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>
      <b></b><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </summary>
    <div class="list"></div>
    <button type="button"></button></details>`
  pane.append(box)
  const details=root.querySelector('details'),list=root.querySelector('.list')
  const summary=root.querySelector('summary span')
  root.querySelector('summary b').textContent=en?'Game options':'Spieloptionen'
  const full=root.querySelector('button')
  full.textContent=en?'All settings →':'Alle Einstellungen →'
  full.onclick=()=>openFull()
  const on=en?'On':'An',off=en?'Off':'Aus'
  const label=el=>(el.querySelector('b')||el).textContent.trim().replace(/\s+/g,' ')
  const read=el=>{
    if(!el)return ''
    if(el.tagName==='SELECT')return el.selectedOptions[0]?.textContent.trim()||''
    if(el.type==='checkbox')return el.checked?on:off
    if(id==='hoehenrausch'&&el.id==='course'&&!el.value)return en?'Random':'Zufällig'
    if(el.tagName==='INPUT')return el.value
    if(id==='dagebaem'&&el.matches('[data-mode]'))return Array.from(el.childNodes,n=>n.textContent.trim()).filter(Boolean).join(' ')
    if(id==='thronewars'&&el.matches('#heroes,#magic'))return el.getAttribute('aria-pressed')==='true'?on:off
    if(id==='kart95'&&el.matches('#driver,#track,#items'))return label(el).replace(/^.*? · /,'').replace(/\s*›$/,'')
    return label(el)
  }
  // Adapt standard choices only. Rich editors (maps, drivers, loadouts)
  // keep their own dialogs and validation, reached via the current value.
  function choices(el){
    if(!el||!editable(el))return
    if(el.tagName==='SELECT'){
      return Array.from(el.options).filter(opt=>!opt.hidden).map(opt=>({
        text:opt.textContent,active:opt.selected,disabled:opt.disabled,
        pick(){el.selectedIndex=opt.index;el.dispatchEvent(new Event('change',{bubbles:true}))}
      }))
    }
    if(el.type==='checkbox')return [false,true].map(value=>({
      text:value?on:off,active:value===el.checked,pick(){if(el.checked!==value)el.click()}
    }))
    if(id==='kickring'&&el.matches('.steps>button')){
      return Array.from(el.parentElement.children,button=>({
        text:label(button),active:button===el,disabled:button.disabled,pick(){button.click()}
      }))
    }
  }
  const rows=entries.map(([selector,de,hint,english,explanation],index)=>{
    const row=document.createElement('div')
    row.className='option'
    row.innerHTML='<div><strong></strong><small></small></div><div class="value"></div>'
    const name=en?english:de
    row.querySelector('strong').textContent=name
    const help=row.querySelector('small')
    help.textContent=en?explanation:hint
    help.id='hint-'+index
    const cell=row.lastChild
    list.append(row)
    const source=()=>selector?pane.querySelector(selector):null
    let previous
    function update(el,value){
      const picks=choices(el)
      const key=JSON.stringify([value,picks,el?.disabled])
      if(previous===key)return
      previous=key
      row.hidden=!el&&!!source()?.hasAttribute('data-room-checkbox')
      if(el?.matches('input[type=checkbox][data-room-checkbox]')){
        const input=cell.querySelector('input')||document.createElement('input')
        input.type='checkbox'
        input.checked=el.checked
        input.disabled=!editable(el)
        input.title=help.textContent
        input.setAttribute('aria-label',name)
        input.setAttribute('aria-describedby',help.id)
        input.onchange=()=>{
          const current=source()
          if(current&&editable(current)&&current.checked!==input.checked)current.click()
          previous=null
          refresh()
        }
        if(!input.isConnected)cell.replaceChildren(input)
      }else if(picks?.length){
        const select=cell.querySelector('select')||document.createElement('select')
        select.setAttribute('aria-label',name)
        select.setAttribute('aria-describedby',help.id)
        select.replaceChildren(...picks.map(({text,active,disabled},i)=>{
          const opt=new Option(text,String(i),false,active)
          opt.disabled=!!disabled
          return opt
        }))
        select.onchange=()=>{
          // Resolve the current node again in case a remote update replaced it.
          const pick=choices(source())?.[select.selectedIndex]
          if(pick&&!pick.disabled&&pick.text===select.selectedOptions[0].textContent)pick.pick()
          previous=null
          refresh()
        }
        if(!select.isConnected)cell.replaceChildren(select)
      }else if(value&&editable(el)){
        const button=document.createElement('button')
        button.type='button'
        button.textContent=value+' ›'
        button.setAttribute('aria-label',name+' · '+value)
        button.onclick=()=>openFull(source())
        cell.replaceChildren(button)
      }else cell.textContent=value
    }
    return {name,source,update}
  })
  function refresh(){
    const labels=[]
    for(const row of rows){
      const el=row.source()
      const current=el&&(!el.closest('[hidden]')||(!host&&shared&&el.matches(shared)))?el:null
      const value=read(current)
      if(value&&labels.length<2)labels.push(row.name+' '+value)
      if(details.open)row.update(current,value)
      else if(labels.length===2)break
    }
    const text=labels.join('  ·  ')
    if(summary.textContent!==text)summary.textContent=text
  }
  details.ontoggle=refresh
  let interval
  return {active(show){
    clearInterval(interval)
    if(!show){details.open=false;return}
    // Castle renders the roster and rules in mutually exclusive tabs.
    if(id==='castle')pane.querySelector('#rules[aria-pressed=false]')?.click()
    refresh()
    // Native value/checked property changes from remote players don't fire
    // change events or DOM mutations. Only watch while setup is on screen.
    interval=setInterval(refresh,350)
  }}
}
