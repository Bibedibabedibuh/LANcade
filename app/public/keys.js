'use strict'
;(()=>{
  const directions = {
    up:['Nach oben','KeyW','ArrowUp'],left:['Nach links','KeyA','ArrowLeft'],
    down:['Nach unten','KeyS','ArrowDown'],right:['Nach rechts','KeyD','ArrowRight']
  }
  const games = {
    lobby:{left:['Nach links','KeyA','ArrowLeft'],right:['Nach rechts','KeyD','ArrowRight'],
      jump:['Springen','Space','ArrowUp'],punch:['Faustschlag','KeyJ'],push:['Schubsen','KeyK'],
      throw:['Aufheben / Werfen','KeyE'],burp:['Rülpsen','KeyB'],fart:['Furzen','KeyF']},
    galopp:{crop:['Gerte im Takt','Space'],left:['Jockey links','KeyA','ArrowLeft'],right:['Jockey rechts','KeyD','ArrowRight'],
      jump:['Über die Hürde','KeyW','ArrowUp']},
    aimgott:{...directions,shoot:['Schießen','Space'],zoom:['AWP-Zoom','KeyZ']},
    kickring:{...directions,play:['Schuss / Tackling','Space'],sprint:['Sprint','ShiftLeft','ShiftRight'],
      ranks:['Rangliste','KeyR'],pause:['Pause (Host)','KeyP']},
    dagebaem:{...directions,jump:['Springen','Space'],crouch:['Ducken','ShiftLeft','ShiftRight'],
      normal:['Angriff','KeyJ'],area:['Flächenangriff','KeyK'],special:['Spezialangriff','KeyL']},
    jetoni:{left:['Bahn nach links','ArrowLeft'],right:['Bahn nach rechts','ArrowRight'],
      drop:['Einwerfen','ArrowDown','Space'],trayLeft:['Schale nach links','KeyA'],trayRight:['Schale nach rechts','KeyD'],
      ...Object.fromEntries([1,2,3,4,5].map(i=>['slot'+i,['Wurf auf Bahn '+i,'Digit'+i,'Numpad'+i]])),
      spin:['Glücksrad','Enter','NumpadEnter']}
  }
  const names={
    ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Space:'Leertaste',ShiftLeft:'Shift L',ShiftRight:'Shift R',
    Enter:'Enter',NumpadEnter:'Num ↵',NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',
    NumpadDivide:'Num ÷',NumpadDecimal:'Num ,',Home:'Pos 1',End:'Ende',PageUp:'Bild ↑',PageDown:'Bild ↓',Insert:'Einfg',
    Minus:'ß',Equal:'´',BracketLeft:'Ü',BracketRight:'+',Backslash:'#',Semicolon:'Ö',Quote:'Ä',Backquote:'^',
    Comma:',',Period:'.',Slash:'−',IntlBackslash:'<'
  }
  const valid=code=>typeof code==='string'&&(/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code)||Object.hasOwn(names,code))
  const el=id=>document.getElementById(id)
  const dialog=el('keySettings'), rows=el('keyRows'), note=el('keyNote')
  const tabs=[...el('keyGames').children]
  let selected='kickring', owner=null, bindings={}, glyphs={}, capture=null
  const profiles=new Map()
  const storageKey=()=> 'lancade.keys.v1.'+owner.toLowerCase()
  function defaults(game){
    return Object.fromEntries(Object.entries(games[game]).map(([id,[,a,b]])=>[id,[a,b||null]]))
  }
  function restore(game,saved){
    const base=defaults(game),seen=new Set()
    for(const id of Object.keys(base)){
      const pair=saved?.[id]
      if(game==='galopp'&&id==='jump'&&!pair){
        // Keep custom 1.5 controls, even when W or Up is already in use.
        const free=['KeyW','ArrowUp','KeyJ','KeyK','KeyL','Enter','KeyF','ShiftRight'].filter(code=>!seen.has(code))
        base.jump=[free[0],free[1]||null]
        continue
      }
      if(!Array.isArray(pair)||pair.length!==2||!valid(pair[0])||!(pair[1]===null||valid(pair[1])))return defaults(game)
      for(const code of pair.filter(Boolean)){
        if(seen.has(code))return defaults(game)
        seen.add(code)
      }
      base[id]=pair
    }
    return base
  }
  function notify(){
    window.dispatchEvent(new Event('lancade-keys'))
    const frame=document.querySelector('#game iframe')?.contentWindow
    if(frame)frame.dispatchEvent(new frame.Event('lancade-keys'))
  }
  function profile(name){
    if(name===owner)return
    owner=name
    let saved=profiles.get(storageKey())
    if(!saved)try{saved=JSON.parse(localStorage.getItem(storageKey()))}catch{}
    bindings={}
    for(const game of Object.keys(games))bindings[game]=restore(game,saved?.bindings?.[game])
    glyphs={}
    for(const [code,char] of Object.entries(saved?.glyphs||{})){
      if(valid(code)&&typeof char==='string'&&/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(char))glyphs[code]=char
    }
    if(dialog.open)render()
    notify()
  }
  function save(message){
    const data={bindings,glyphs}
    profiles.set(storageKey(),data)
    try{localStorage.setItem(storageKey(),JSON.stringify(data))}
    catch{message+=' Nur für diese Sitzung gespeichert.'}
    render(message)
    notify()
  }
  const keyName=code=>glyphs[code]||names[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
  const codes=(game,id)=>(bindings[game]?.[id]||[]).filter(Boolean)
  const label=(game,id)=>codes(game,id).map(keyName).join(' / ')
  function action(game,code){
    if(!code)return null
    for(const [id,pair] of Object.entries(bindings[game]||{}))if(pair.includes(code))return id
    return null
  }
  function hint(){
    return matchMedia('(pointer:coarse)').matches?'Zum Ändern eine Tastatur anschließen. Touch bleibt aktiv.':'Feld wählen und neue Taste drücken. Belegte Tasten tauschen die Plätze.'
  }
  function cancel(){
    if(capture){
      const {button,previous}=capture
      button.textContent=previous
      button.classList.remove('waiting')
      capture=null
    }
    note.textContent=hint()
  }
  function listen(button,id,index){
    const again=capture?.button===button
    cancel()
    if(again)return
    capture={button,id,index,previous:button.textContent}
    button.classList.add('waiting')
    button.textContent='Drücken …'
    note.textContent='Esc bricht ab.'+(index&&bindings[selected][id][1]?' Entf löscht die zweite Taste.':'')+' Du kannst auch eine bereits belegte Taste tauschen.'
  }
  function render(message){
    cancel()
    el('keyOwner').textContent=owner+' · Gespeichert in diesem Browser'
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.bind===selected))
    const scroll=rows.scrollTop
    rows.replaceChildren()
    for(const [id,[title]] of Object.entries(games[selected])){
      const row=document.createElement('div'),text=document.createElement('span')
      row.dataset.action=id
      text.textContent=title
      row.append(text)
      bindings[selected][id].forEach((code,index)=>{
        const btn=document.createElement('button')
        btn.dataset.slot=index
        btn.textContent=code?keyName(code):'+'
        btn.classList.toggle('empty',!code)
        btn.setAttribute('aria-label',title+' · '+(index?'Zweittaste':'Taste')+' · '+(code?keyName(code):'Hinzufügen'))
        btn.onclick=()=>listen(btn,id,index)
        row.append(btn)
      })
      rows.append(row)
    }
    rows.scrollTop=scroll
    if(message)note.textContent=message
  }
  function select(game){
    selected=game
    render()
    rows.scrollTop=0
  }
  window.addEventListener('keydown',e=>{
    if(!capture||!dialog.open)return
    if(e.key==='Tab'){cancel();return}
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat||e.isComposing)return
    const code=e.code
    if(code==='Escape'){cancel();return}
    const {id,index}=capture, map=bindings[selected],old=map[id][index]
    const remove=index&&(code==='Delete'||code==='Backspace')
    if(!remove&&(!valid(code)||e.ctrlKey||e.altKey||e.metaKey)){
      note.textContent='Bitte eine einzelne Spieltaste drücken. Esc bricht ab.'
      return
    }
    const other=action(selected,code)
    if(other===id&&old!==code){cancel();note.textContent='Schon für diese Aktion belegt.';return}
    let message=remove?'Zweittaste entfernt.':'Taste gespeichert.'
    if(other&&other!==id){
      const pair=map[other],slot=pair.indexOf(code)
      if(!old&&!pair[1]){
        note.textContent='Belegt für „'+games[selected][other][0]+'“. Wähle eine freie Taste oder tausche über die erste Spalte.'
        return
      }
      pair[slot]=old
      if(!pair[0])pair.reverse()
      message='Zuordnung für „'+games[selected][other][0]+'“ angepasst.'
    }
    if(!remove&&/^(Key|Digit)/.test(code)&&/^[\p{L}\p{N}]$/u.test(e.key))glyphs[code]=e.key.toUpperCase()
    map[id][index]=remove?null:code
    save(message)
    rows.querySelector('[data-action="'+id+'"] [data-slot="'+index+'"]').focus({preventScroll:true})
  },true)
  for(const tab of tabs)tab.onclick=()=>select(tab.dataset.bind)
  el('keyReset').onclick=()=>{bindings[selected]=defaults(selected);save('Standardtasten für dieses Spiel wiederhergestellt.')}
  el('keyDone').onclick=()=>dialog.close()
  dialog.addEventListener('close',cancel)
  profile('')
  window.LANcadeKeys={profile,action,label,codes,open(game){
    select(game||selected)
    dialog.showModal()
    tabs.find(tab=>tab.dataset.bind===selected).focus({preventScroll:true})
    notify()
  }}
})()

