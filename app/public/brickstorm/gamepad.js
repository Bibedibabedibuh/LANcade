// Fallbacks for standalone use without the shared bindings.
const standard={up:[0],ccw:[1],hold:[2],target:[3],slot1:[4],slot2:[5],drop:[12,6],
  slot3:[7],ranks:[8],start:[9],left:[14,32],right:[15,33],down:[13,35]}
const navigation={...standard,drop:[6],previous:[12,34]}

export function padActions(pad,previous,menu=false,layout=standard){
  const active=new Set()
  for(const [action,codes] of Object.entries(menu?navigation:layout)){
    const pressed=codes.some(code=>{
      if(code<32)return pad.buttons[code]?.pressed
      const axis=pad.axes[(code-32)>>1]||0
      return axis*(code%2?1:-1)>(previous.has(action) ? .35 : .55)
    })
    if(pressed)active.add(action)
  }
  if(active.has('left')&&active.has('right')){
    active.delete('left')
    active.delete('right')
  }
  return active
}

// Follow the same focus order as the keyboard, including dynamic roster rows.
export function menuAction(panel,action){
  if(panel.matches('dialog')&&action==='ccw')return panel.close()
  if(panel.id==='menu'&&action==='start'){
    const start=panel.querySelector('#start')
    if(!start.hidden)start.click()
    return
  }
  const controls=[...panel.querySelectorAll('button:enabled,select:enabled,input:enabled,summary')]
    .filter(el=>el.getClientRects().length)
  if(!controls.length)return
  const i=controls.indexOf(document.activeElement)
  const current=controls[i]
  const side=action==='right'?1:action==='left'?-1:0
  if(side&&current?.matches('select,input[type=range]')){
    if(current.matches('select')){
      current.selectedIndex=Math.min(current.length-1,Math.max(0,current.selectedIndex+side))
    }else current.value=Number(current.value)+side*5
    current.dispatchEvent(new Event('input',{bubbles:true}))
    current.dispatchEvent(new Event('change',{bubbles:true}))
    return
  }
  if(action==='up'&&current){
    if(!current.matches('select,input[type=range]'))current.click()
    return
  }
  const step=side||({previous:-1,down:1,slot1:-1,slot2:1})[action]
  if(!step&&action!=='up')return
  const first=controls.find(el=>['add','nextAward','skipReport','again'].includes(el.id))||controls[0]
  const next=i<0?first:controls[(i+step+controls.length)%controls.length]
  next.focus({preventScroll:true})
  next.scrollIntoView({block:'nearest',inline:'nearest'})
}

export function watchPad(surface,press,release,disconnected,getLayout){
  if(!navigator.getGamepads)return
  let previous=new Set(),connected=false,suspended=false,lastPanel,lastLayout
  window.addEventListener('blur',()=>{suspended=true})
  function poll(){
    requestAnimationFrame(poll)
    const panel=surface()
    if(!panel||document.hidden||!document.hasFocus()){
      for(const action of previous)release(action)
      previous.clear()
      suspended=true
      return
    }
    let pad
    try{
      pad=Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')
    }catch{ /* The browser may block access to controllers. */ }
    const layout=getLayout(panel)
    if(panel!==lastPanel||layout!==lastLayout){
      for(const action of previous)release(action)
      lastPanel=panel
      lastLayout=layout
      previous.clear()
      suspended=true
    }
    const active=pad?padActions(pad,previous,!layout&&panel.id!=='play',layout):new Set()
    for(const action of previous)if(!active.has(action))release(action)
    // Require a fresh press after a dialog, countdown or focus change.
    if(!suspended)for(const action of active)if(!previous.has(action))press(action,panel)
    suspended=false
    if(connected&&!pad)disconnected()
    connected=!!pad
    previous=active
  }
  requestAnimationFrame(poll)
}
