import {personalOptions} from './personal-options.js'
import {personalPreview} from './personal-preview.js'

// Only local options live here. Networked choices (seats, teams, heroes)
// remain subject to the game's ownership, availability and server replies.
const nativeFields={
  aimgott:{speed:2.5,padSpeed:2.5},
  brickstorm:{track:-4},
  panic:{track:'random'},
  bugbusters:{shell:'prism',ghost:true,track:'random'},
  cableclash:{cableStyle:'classic',plugStyle:'rj45',highlight:'normal',nameTags:'own',gridStyle:'subtle'},
  kart95:{graphics:'deluxe',automatic:false},
  triggerfriends:{gore:1,mouseAim:1,sensitivity:100,missionHelp:1},
  toyboxtnt:{gore:true}
}
const bridged={
 jetpackjumble:['contrast','large','opacity','nearby'],hoehenrausch:['contrast','landing','large','opacity'],rohrkrepierer:['say','compare']
}
const read=el=>el.type==='checkbox'?el.checked:el.tagName==='BUTTON'?el.ariaPressed==='true':el.value
function apply(el,value){
  if(el.tagName==='BUTTON'){if(read(el)!==value)el.click();return}
  if(el.type==='checkbox')el.checked=value
  else if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===String(value)))return
  else el.value=value
  for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
}
function valid(def,v){
  if(def.choices)return Number.isInteger(v)&&v>=0&&v<def.choices.length
  if(def.step)return Number.isFinite(v)&&v>=def.min&&v<=def.max
  return typeof v==='boolean'
}
export function personalSettings({id,party,personal,make,t}){
  const defs=personalOptions[id]
  if(!personal||!defs)return
  const profile=party.preferenceProfile||'guest'
  const key='lancade.personal.v1.'+id+'.'+profile
  // Only the first profile on a device inherits legacy, device-wide settings.
  let migrate=false
  try{
    const owner='lancade.personal.legacy.'+id
    if(!localStorage.getItem(owner))localStorage.setItem(owner,profile)
    migrate=localStorage.getItem(owner)===profile
  }catch{}
  let saved={}
  try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const values=window.lcPersonal={},links=[],native=[],paint=[]
  const scoped=defs.filter(d=>d.perFigure)
  const byFigure=scoped.length?{...saved.byFigure}:undefined
  let figure
  function selectFigure(index){
    if(index<0||index===figure)return
    figure=index
    for(const def of scoped){
      const value=byFigure[index]?.[def.key]
      values[def.key]=valid(def,value)?value:def.initial
    }
    if(!restoring)refresh()
  }
  const group={castle:'#roster [data-cmd^="choose "]',jumpprix:'#cast button',toyboxtnt:'#characters button'}[id]
  let chosen=saved.chosen,original
  const stop=new AbortController()
  let restoring=false
  function pick(index){
    const button=personal.querySelectorAll(group)[index]
    if(button&&!button.disabled&&!button.closest('[inert],[hidden]')&&button.ariaPressed!=='true')button.click()
  }
  function bindSelection(){
    if(!group||party.watching)return true
    const buttons=[...personal.querySelectorAll(group)]
    const active=buttons.findIndex(b=>b.ariaPressed==='true')
    if(active<0)return
    original=active
    if(byFigure){
      // Bind legacy selections to the previously chosen animal only.
      if(!saved.byFigure&&saved.values)byFigure[chosen??active]=Object.fromEntries(scoped.map(d=>[d.key,saved.values[d.key]]))
      selectFigure(active)
      // Use the server-confirmed selection. A requested animal may be taken.
      const selected=new MutationObserver(()=>selectFigure(buttons.findIndex(b=>b.ariaPressed==='true')))
      for(const button of buttons)selected.observe(button,{attributes:true,attributeFilter:['aria-pressed']})
      stop.signal.addEventListener('abort',()=>selected.disconnect())
    }
    if(Number.isInteger(chosen))pick(chosen)
    personal.addEventListener('click',e=>{
      const button=e.target.closest(group)
      if(!button||button.disabled)return
      chosen=[...personal.querySelectorAll(group)].indexOf(button)
      save()
    },{signal:stop.signal})
    return true
  }
  const local=s=>t(...(s.includes('|')?s.split('|'):[s,s]))
  const node=(tag,cls,label)=>{const el=make(tag,cls,label);el.translate=false;return el}
  const pane=node('div','personal-controls')
  const preview=personalPreview(id,values,node,local,party)
  if(preview?.element)pane.append(preview.element)
  function save(){
    if(restoring)return
    const fields=Object.fromEntries(native.map(([el])=>[el.id,read(el)]))
    const profileValues={...values}
    if(figure!=null){
      byFigure[figure]={}
      for(const {key} of scoped){
        byFigure[figure][key]=values[key]
        delete profileValues[key]
      }
    }
    try{localStorage.setItem(key,JSON.stringify({values:profileValues,fields,chosen,byFigure}))}catch{}
  }
  function refresh(){
    for(const fn of paint)fn()
    preview?.draw?.()
    window.dispatchEvent(new Event('lancadepersonalchange'))
  }
  function set(def,v){
    values[def.key]=v
    const original=links.find(([d])=>def===d)?.[1]
    if(original)apply(original,v)
    refresh();save()
  }
  for(const def of defs){
    const {key:k,choices,initial}=def
    const label=local(def.label)
    values[k]=valid(def,saved.values?.[k])?saved.values[k]:initial
    if(bridged[id]?.includes(k)){
      const el=document.getElementById(k)
      links.push([def,el])
      const sync=()=>{values[k]=def.step?Number(read(el)):read(el);refresh();save()}
      el.addEventListener(id==='rohrkrepierer'?'change':'input',sync,{signal:stop.signal})
    }
    if(def.cards){
      const group=node('div','personal-cards')
      group.setAttribute('role','group');group.ariaLabel=label
      const title=node('h3','personal-label',label)
      const portrait=id==='galopp'||id==='kickring'
      const gallery=node('details','personal-gallery')
      const summary=node('summary','')
      const selected=node('span','')
      const action=portrait?t('Porträt wechseln','Change portrait'):t('Figur wechseln','Change character')
      summary.append(selected,node('span','',action))
      gallery.append(summary,group)
      pane.append(title,gallery)
      let current=-1
      paint.push(()=>{
        if(current===values[k])return
        current=values[k]
        selected.replaceChildren(preview.art(current),node('b','',local(choices[current])))
      })
      const extra=def.extra
      const secondary=i=>extra&&i>=extra.first&&i<=extra.last
      let more
      if(extra){
        const fold=node('details','personal-more')
        more=node('div','personal-cards')
        fold.append(node('summary','',local(extra.label)),more)
        fold.open=secondary(values[k])
        gallery.append(fold)
      }
      choices.forEach((s,i)=>{
        const btn=node('button','personal-card')
        btn.append(preview.art(i),node('span','',local(s)))
        btn.onclick=()=>{
          set(def,i)
          gallery.open=false
          summary.focus({preventScroll:true})
        }
        paint.push(()=>btn.ariaPressed=String(i===values[k]))
        const target=secondary(i)?more:group
        target.append(btn)
      })
      continue
    }
    const field=node('label','personal-field',label)
    const control=node(choices?'select':'input','')
    control.ariaLabel=label
    control.dataset.personal=k
    if(choices){
      choices.forEach((s,i)=>control.add(new Option(local(s),i)))
      control.onchange=()=>set(def,+control.value)
      paint.push(()=>control.value=values[k])
      field.append(control)
    }else if(def.step){
      const output=node('output','')
      Object.assign(control,{type:'range',min:def.min,max:def.max,step:def.step})
      control.oninput=()=>set(def,+control.value)
      paint.push(()=>{control.value=values[k];output.value=values[k]+' %'})
      field.append(control,output)
    }else{
      control.type='checkbox'
      control.dataset.roomCheckbox=''
      control.onchange=()=>set(def,control.checked)
      paint.push(()=>control.checked=values[k])
      field.prepend(control)
    }
    pane.append(field)
  }
  const headers={
    brickstorm:'Spielfeld|Playfield',triggerfriends:'Zieltest|Aim test',aimgott:'Fadenkreuz anpassen|Crosshair style',
    jetoni:'Dein Automat|Your cabinet',panic:'Spielfeld|Playfield',kronenkrawall:'Dein Reich|Your kingdom',vectorfall:'Dein Gleiter|Your glider',funtracks:'Rennansicht|Race view',motocross:'Rennansicht|Race view',
    rtminigolf:'Dein Ball|Your ball',rohrkrepierer:'Dein Panzer|Your tank',toyboxtnt:'Farben deiner Figur|Character colours',
    kart95:'Rennansicht|Race view',jumpprix:'Darstellung|Display',castle:'Darstellung|Display',
    bugbusters:'Darstellung|Display'
  }
  if(headers[id])pane.prepend(node('h3','personal-label',local(headers[id])))
  const reset=node('button','personal-reset',t('Standard','Default'))
  reset.ariaLabel=t('Deine Einstellungen zurücksetzen','Reset your settings')
  reset.onclick=()=>{
    for(const def of defs)values[def.key]=def.initial
    for(const [d,el] of links)apply(el,d.initial)
    for(const [el,v] of native)apply(el,v)
    if(!byFigure){
      if(original!=null)pick(original)
      chosen=undefined
    }
    refresh();save()
  }
  // Keep the native gallery/map in place, below the short controls.
  const before=personal.querySelector(':scope > #coast,:scope > #field,:scope > .arena')
  personal.insertBefore(pane,before)
  personal.append(reset)
  if(id==='galopp')pane.querySelector('[data-personal=beat]').closest('label').before(personal.querySelector('#listen'))
  let initialized=false
  const init=()=>{
    if(initialized)return
    initialized=true
    restoring=true
    if(group&&!bindSelection()){
      const filled=new MutationObserver(()=>{if(bindSelection())filled.disconnect()})
      filled.observe(personal,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed']})
      stop.signal.addEventListener('abort',()=>filled.disconnect())
    }
    for(const [name,v] of Object.entries(nativeFields[id]||{})){
      const el=document.getElementById(name)
      if(!el)continue
      const initial=name==='track'?el.options[0]?.value??'':v
      native.push([el,initial])
      if(name==='mouseAim')document.querySelector('#personalAimLabel').textContent=t('Mausziel','Mouse aim')
      if(name.startsWith('mix-')&&el.type==='range'){
        const out=node('output','')
        el.after(out)
        const show=()=>out.value=el.value+' %'
        show()
        el.addEventListener('input',show)
      }
      let prev=saved.fields?.[name]??(!migrate&&!['aimgott','cableclash'].includes(id)?initial:undefined)
      // Removed tracks must not inherit another profile's current selection.
      if(id==='brickstorm'&&name==='track'&&prev!==undefined&&![...el.options].some(o=>o.value===String(prev)))prev=initial
      if(prev!==undefined&&read(el)!==prev)apply(el,prev)
      el.addEventListener(el.tagName==='BUTTON'?'click':'input',()=>queueMicrotask(save),{signal:stop.signal})
      el.addEventListener('change',save,{signal:stop.signal})
    }
    for(const [def,el] of links){
      if(migrate&&!saved.values){
        const legacy=def.step?Number(read(el)):read(el)
        if(valid(def,legacy))values[def.key]=legacy
      }
      apply(el,values[def.key])
    }
    restoring=false
    refresh()
  }
  init.dispose=()=>stop.abort()
  return init
}
