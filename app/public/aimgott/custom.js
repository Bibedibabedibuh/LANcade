import { ATTACKS, BUFFS, FREQUENCIES, ITEMS, MAX_GOAL, NORMAL_RATES, SPECIALS, itemDetails, pools } from './perks.js'

const el=id=>document.getElementById(id)

function preset(mode){
  return {
    goal:mode==='classic'?3:5,
    enabled:mode==='classic'?[]:Object.values(pools(mode)).flat(),
    rates:mode==='escalation'?{buffs:2,attacks:2,specials:2}:NORMAL_RATES
  }
}

export function customRules(send){
  const editor=el('customRules'),form=el('ruleForm'),goal=el('roundGoal')
  const open=el('openRules')
  const fields=[],sliders={}
  let host,rules,padLabel,active=false,pending
  goal.max=MAX_GOAL
  function group(parent,name,key,items){
    const section=document.createElement('section'),title=document.createElement('h3')
    title.textContent=name
    title.append(document.createElement('output'))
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
  const controls=[goal,...el('ruleGroups').querySelectorAll('input')]
  const draft=()=>({
    goal:goal.valueAsNumber,
    enabled:fields.filter(f=>f.box.checked).map(f=>f.kind),
    rates:Object.fromEntries(Object.entries(sliders).map(([key,input])=>[key,FREQUENCIES[input.valueAsNumber]]))
  })
  function describe(){
    const current=draft()
    for(const section of el('ruleGroups').querySelectorAll('section')){
      const count=section.querySelectorAll('input[type=checkbox]:checked').length
      section.querySelector('h3 output').textContent=count+' / '+section.querySelectorAll('input[type=checkbox]').length
    }
    for(const {kind,meta} of fields){
      const {type,duration}=itemDetails(kind,'custom',current)
      meta.textContent=type+' · '+duration
    }
  }
  function hints(){
    const pad=!el('padSetup').hidden
    open.textContent=(pad?padLabel('rules')+' · ':'')+'Eigene Regeln'
    el('customHint').textContent=!host?'':
      pad?padLabel('up')+' / '+padLabel('down')+' wählen · '+padLabel('left')+' / '+padLabel('right')+' ändern · '+padLabel('map')+' zurück':
      '1 bis '+MAX_GOAL+' Punkte. Die Häufigkeit gilt pro Gruppe. Neu freigeschaltete Scheiben erscheinen immer zuerst.'
  }
  function populate(){
    if(goal.valueAsNumber!==rules.goal)goal.value=rules.goal
    goal.disabled=!host
    el('less').hidden=el('more').hidden=!host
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
  function update(){
    if(!host||!goal.validity.valid)return
    const next=draft()
    const key=JSON.stringify(next)
    if(key===JSON.stringify(rules))return
    rules=next
    pending=key
    describe()
    send({type:'custom',activate:true,...next})
  }
  function step(delta){
    const value=Number.isInteger(goal.valueAsNumber)?goal.valueAsNumber:rules.goal
    goal.value=Math.min(MAX_GOAL,Math.max(1,value+delta))
    update()
  }
  el('less').onclick=()=>step(-1)
  el('more').onclick=()=>step(1)
  form.oninput=update
  goal.onblur=()=>{if(!goal.validity.valid)goal.value=rules.goal}
  function selectTab(index){
    document.querySelector('.room-tab[aria-controls="room-page-'+index+'"]')?.click()
  }
  window.addEventListener('lancaderoomtab',event=>{
    active=event.detail==='room-page-1'
    editor.classList.remove('pad')
  })
  form.onsubmit=e=>e.preventDefault()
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
  }
  return {
    show(mode,isHost,custom){
      const changedHost=host!==isHost
      host=isHost
      editor.hidden=false
      open.disabled=false
      open.setAttribute('aria-pressed',String(!!custom))
      hints()
      // Earlier replies must not undo newer edits while typing or dragging.
      const next=custom??preset(mode)
      const key=JSON.stringify(next)
      if(host&&!changedHost&&pending&&pending!==key)return
      pending=null
      if(!changedHost&&JSON.stringify(rules)===key)return
      rules=next
      populate()
    },
    setPad(label){padLabel=label;hints()},
    close(){active=false;pending=null},
    controller(hit){
      if(!active||editor.hidden){
        if(open.disabled||!hit('rules'))return false
        open.click()
        editor.classList.add('pad')
        if(host)goal.focus()
        return true
      }
      if(hit('map')||hit('rules'))selectTab(0)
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
            field.dispatchEvent(new Event('input',{bubbles:true}))
          }
          else if(field.type==='checkbox'&&field.checked!==hit('right'))field.click()
        }else if(hit('shoot')&&field!==goal)field.click()
      }
      return true
    }
  }
}
