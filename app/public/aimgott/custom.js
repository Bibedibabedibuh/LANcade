import { ATTACKS, BUFFS, FREQUENCIES, ITEMS, MAX_GOAL, NORMAL_RATES, SPECIALS, description } from './perks.js'

const el=id=>document.getElementById(id)

// Keep the host's draft local across roster updates. Only a submitted set
// of rules is shared with the room and used for the next match.
export function customRules(send){
  const dialog=el('customRules'),form=el('ruleForm'),goal=el('roundGoal')
  const open=el('openRules'),close=el('closeRules'),apply=el('applyRules')
  const fields=[],sliders={}
  let host,rules,padLabel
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
      const hint=document.createElement('small'),box=document.createElement('input')
      symbol.textContent=item.symbol
      symbol.style.color=item.color
      symbol.setAttribute('aria-hidden','true')
      text.append(item.name+(item.ms?' · '+item.ms/1000+' s':''),hint)
      box.type='checkbox'
      box.value=kind
      box.setAttribute('aria-label',item.name)
      row.append(symbol,text,box)
      section.append(row)
      fields.push({kind,box,hint})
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
    for(const {kind,hint} of fields)hint.textContent=description(kind,'custom',current)
  }
  function hints(){
    const pad=!el('padSetup').hidden
    open.textContent=(pad?padLabel('rules')+' · ':'')+(host?'Regeln anpassen':'Regeln ansehen')
    el('customHint').textContent=!host?'Der Host legt die Regeln für alle fest.':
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
  form.onsubmit=e=>{
    e.preventDefault()
    if(host)send({type:'custom',...draft()})
    dialog.close()
  }
  close.onclick=()=>dialog.close()
  dialog.onpointerdown=()=>dialog.classList.remove('pad')
  open.onclick=()=>{
    populate()
    dialog.classList.remove('pad')
    dialog.showModal()
    el('ruleGroups').scrollTop=0
    if(!host)close.focus()
    else if(!matchMedia('(pointer:coarse)').matches)goal.focus()
  }
  return {
    show(custom,isHost){
      host=isHost
      rules=custom
      open.hidden=!rules
      if(!rules){dialog.close();return}
      hints()
      if(dialog.open&&!host)populate()
    },
    setPad(label){padLabel=label;hints()},
    close(){dialog.close()},
    controller(hit){
      if(!dialog.open){
        if(open.hidden||!hit('rules'))return false
        open.click()
        dialog.classList.add('pad')
        if(host)goal.focus()
        return true
      }
      if(hit('map'))close.click()
      else if(hit('rules'))host?form.requestSubmit():close.click()
      else if(hit('up')||hit('down')){
        const dir=hit('up')?-1:1
        if(!host)el('ruleGroups').scrollBy(0,dir*100)
        else{
          dialog.classList.add('pad')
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
