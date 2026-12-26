import { ATTACKS, BUFFS, FREQUENCIES, ITEMS, MAX_GOAL, NORMAL_RATES, SPECIALS, itemDetails } from './perks.js'

const el=id=>document.getElementById(id)

// Keep the host's draft local across roster updates. Only a submitted set
// of rules is shared with the room and used for the next match.
export function customRules(send){
  const editor=el('customRules'),form=el('ruleForm'),goal=el('roundGoal')
  const open=el('openRules'),close=el('closeRules'),apply=el('applyRules')
  const fields=[],sliders={}
  let host,rules,padLabel,active=false
  goal.max=MAX_GOAL
  function group(parent,name,key,items){
    const section=document.createElement('section'),title=document.createElement('h3')
    title.textContent=name
    const row=document.createElement('div'),caption=document.createElement('span')
    const slider=document.createElement('input'),value=document.createElement('output')
    row.className='frequency'
    caption.textContent='Häufigkeit'
    slider.type='range'
    slider.id='rate-'+key
    slider.min=0
    slider.max=FREQUENCIES.length-1
    slider.setAttribute('aria-label','Häufigkeit für '+name)
    value.setAttribute('for',slider.id)
    slider.oninput=()=>{
      const factor=FREQUENCIES[slider.valueAsNumber].toLocaleString('de-DE')+'×'
      value.textContent=['Sehr selten','Selten','Normal','Häufig','Sehr häufig'][slider.valueAsNumber]+' · '+factor
      slider.setAttribute('aria-valuetext',value.textContent)
    }
    sliders[key]=slider
    row.append(caption,slider,value)
    section.append(title,row)
    for(const kind of items){
      const item=ITEMS[kind],row=document.createElement('label')
      const symbol=document.createElement('b'),text=document.createElement('span')
      const box=document.createElement('input')
      symbol.textContent=item.symbol
      symbol.style.color=item.color
      symbol.setAttribute('aria-hidden','true')
      const meta=document.createElement('small')
      text.append(item.name,meta)
      box.type='checkbox'
      box.value=kind
      box.setAttribute('aria-label',item.name)
      row.append(symbol,text,box)
      section.append(row)
      fields.push({kind,box,meta})
    }
    el(parent).append(section)
  }
  group('effectsGroup','Power-ups','buffs',BUFFS)
  group('effectsGroup','Sabotage','attacks',ATTACKS)
  group('specialGroup','Besondere Zielscheiben','specials',SPECIALS)
  const controls=[goal,...el('ruleGroups').querySelectorAll('input'),close,apply]
  const draft=()=>({
    goal:goal.valueAsNumber,
    enabled:fields.filter(f=>f.box.checked).map(f=>f.kind),
    rates:Object.fromEntries(Object.entries(sliders).map(([key,input])=>[key,FREQUENCIES[input.valueAsNumber]]))
  })
  function describe(){
    const current=draft()
    for(const {kind,meta} of fields){
      const {type,duration}=itemDetails(kind,'custom',current)
      meta.textContent=type+' · '+duration
    }
  }
  function hints(){
    const pad=!el('padSetup').hidden
    open.textContent=(pad?padLabel('rules')+' · ':'')+'Eigene Regeln'
    el('customHint').textContent=!host?'':
      pad?padLabel('up')+' / '+padLabel('down')+' wählen · '+padLabel('left')+' / '+padLabel('right')+' ändern · '+padLabel('rules')+' übernehmen · '+padLabel('map')+' zurück':
      '1 bis '+MAX_GOAL+' Punkte. Die Häufigkeit gilt pro Gruppe. Neu freigeschaltete Scheiben erscheinen immer zuerst.'
  }
  function populate(){
    goal.value=rules.goal
    goal.disabled=!host
    el('less').hidden=el('more').hidden=apply.hidden=!host
    close.textContent=host?'Abbrechen':'Schließen'
    for(const [key,slider] of Object.entries(sliders)){
      slider.disabled=!host
      slider.value=FREQUENCIES.indexOf((rules.rates??NORMAL_RATES)[key])
      slider.oninput()
    }
    for(const {kind,box} of fields){
      box.disabled=!host
      box.checked=rules.enabled.includes(kind)
    }
    describe()
  }
  function step(delta){
    const value=Number.isInteger(goal.valueAsNumber)?goal.valueAsNumber:rules.goal
    goal.value=Math.min(MAX_GOAL,Math.max(1,value+delta))
  }
  el('less').onclick=()=>step(-1)
  el('more').onclick=()=>step(1)
  form.onchange=describe
  function selectTab(index){
    document.querySelector('.room-tab[aria-controls="room-page-'+index+'"]')?.click()
  }
  window.addEventListener('lancaderoomtab',event=>{
    active=event.detail==='room-page-1'
    editor.classList.remove('pad')
    if(active&&rules&&!editor.hidden)populate()
  })
  form.onsubmit=e=>{
    e.preventDefault()
    if(host)send({type:'custom',activate:true,...draft()})
    selectTab(0)
  }
  close.onclick=()=>selectTab(0)
  editor.onpointerdown=()=>editor.classList.remove('pad')
  editor.onkeydown=event=>{
    if(event.key!=='Escape')return
    event.preventDefault()
    selectTab(0)
    open.focus()
  }
  open.onclick=()=>{
    selectTab(1)
    if(host)goal.focus()
    else close.focus()
  }
  return {
    show(custom,isHost,savedRules){
      const changedHost=host!==isHost
      const wasHidden=editor.hidden
      host=isHost
      rules=custom??savedRules
      editor.hidden=!rules||(!host&&!custom)
      open.disabled=editor.hidden
      open.setAttribute('aria-pressed',String(!!custom))
      hints()
      if(active&&!editor.hidden&&(!host||changedHost||wasHidden))populate()
    },
    setPad(label){padLabel=label;hints()},
    close(){active=false},
    controller(hit){
      if(!active||editor.hidden){
        if(open.disabled||!hit('rules'))return false
        open.click()
        editor.classList.add('pad')
        if(host)goal.focus()
        return true
      }
      if(hit('map'))close.click()
      else if(hit('rules'))host?form.requestSubmit():close.click()
      else if(hit('up')||hit('down')){
        const dir=hit('up')?-1:1
        if(!host)editor.closest('.room-content')?.scrollBy(0,dir*100)
        else{
          editor.classList.add('pad')
          const pos=Math.max(0,controls.indexOf(document.activeElement))
          controls[(pos+dir+controls.length)%controls.length].focus()
        }
      }else if(host){
        const field=document.activeElement
        if(hit('left')||hit('right')){
          if(field===goal)step(hit('right')?1:-1)
          else if(field.type==='range'){
            field.valueAsNumber+=hit('right')?1:-1
            field.oninput()
          }
          else if(field.type==='checkbox'&&field.checked!==hit('right'))field.click()
        }else if(hit('shoot')&&field!==goal)field.click()
      }
      return true
    }
  }
}
