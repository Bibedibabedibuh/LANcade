'use strict'
;(()=>{
  // Only these menus use the shared navigator. The game clients own live input.
  const menus={
    bugbusters:[['results'],['setup']],
    kart95:[['results'],['setup']],
    rohrkrepierer:[['setup','header'],['results']],
    rtminigolf:[['results'],['setup'],['watchBar']],
    tauziehen:[['setup','header']],
    cableclash:[['results'],['menu']],
    chaosconquer:[['setup','header']],
    kronenkrawall:[['setup','header']],
    vectorfall:[['setup','header']],
    funtracks:[['setup','header']],
    motocross:[['setup','header']],
    jetpackjumble:[['setup','header']],
    hoehenrausch:[['setup','header']],
    galaxy:[['results','header .tools,#race'],['hangar','header .tools']],
    castle:[['result'],['panel'],['setup']]
  }
  const selector='button:enabled,select:enabled,input:is([type=checkbox],[type=radio],[type=range]):enabled,summary'
  function navigate(panel,extra,action){
    const doc=panel.ownerDocument
    const roomNav=panel.querySelector('.room-lobby')&&doc.querySelector('body > .room-rail:not([hidden]) > .room-tabs:not([hidden])')
    const sections=[...(roomNav?[roomNav]:[]),panel,...(extra?doc.querySelectorAll(extra):[])]
    const list=sections.flatMap(root=>[...root.querySelectorAll(selector)])
      .filter(el=>el.getClientRects().length&&!el.closest('[hidden],[inert]')&&el.getAttribute('aria-disabled')!=='true')
    if(action==='back'){
      if(panel.matches('dialog'))return panel.close()
      const close=list.find(el=>el.dataset.cmd==='close'||el.id==='cancel'||el.id==='reportBack')
      if(close)close.click()
      else doc.activeElement?.blur()
      return
    }
    if(!list.length)return
    if(action==='start'){
      const button=['start','nextAward','skipReport','again'].map(id=>doc.getElementById(id)).find(el=>list.includes(el))
      button?.click()
      return
    }
    const index=list.indexOf(doc.activeElement),el=list[index]
    const side=action==='left'?-1:action==='right'?1:0
    if(side&&el?.matches('select,input[type=range]')){
      const old=el.value
      if(el.matches('select')){
        let i=el.selectedIndex+side
        while(el.options[i]?.matches(':disabled,[hidden]'))i+=side
        if(el.options[i])el.selectedIndex=i
      }else if(side>0)el.stepUp()
      else el.stepDown()
      if(old!==el.value){
        el.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}))
        el.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}))
      }
      return
    }
    if(action==='confirm'&&el){
      if(!el.matches('select,input[type=range]'))el.click()
      return
    }
    const step=side||({up:-1,previous:-1,down:1,next:1})[action]
    if(!step&&action!=='confirm')return
    const next=index<0?list[step<0?list.length-1:0]:list[(index+step+list.length)%list.length]
    next.focus({preventScroll:true})
    next.scrollIntoView({block:'nearest',inline:'nearest'})
  }

  function attach(frame){
    const doc=frame.contentDocument,win=doc?.defaultView,game=doc?.body?.dataset.ui
    if(!Object.hasOwn(menus,game)||!win.navigator.getGamepads)return
    let panel,layout,previous=new Set(),blocked=true,selection
    function reload(){
      layout=Object.entries(window.PARTY.keys.padLayout(game+'Menu'))
      blocked=true
    }
    reload()
    win.addEventListener('lancade-keys',reload)
    win.addEventListener('blur',()=>{blocked=true})
    const clear=()=>{
      selection=null
      doc.body.classList.remove('lc-pad-focus')
    }
    win.addEventListener('pointerdown',clear,true)
    win.addEventListener('keydown',clear,true)
    function poll(){
      if(!frame.isConnected||frame.contentDocument!==doc)return
      win.requestAnimationFrame(poll)
      if(!doc.hasFocus()||doc.hidden||document.querySelector('dialog[open]')){
        blocked=true
        return
      }
      let next=doc.querySelector('dialog[open]'),extra
      // The practice board uses the player's in-game bindings, including A/B for rotation.
      if(game==='bugbusters'&&next?.id==='practice'){blocked=true;panel=null;return}
      if(!next)for(const [id,other] of menus[game]){
        const node=doc.getElementById(id)
        if(node&&!node.hidden){next=node;extra=other;break}
      }
      if(!next){panel=null;selection=null;return}
      let pad
      try{pad=Array.from(win.navigator.getGamepads()).find(p=>p&&p.connected!==false&&p.mapping==='standard')}
      catch{return}
      if(!pad){
        if(previous.size||selection)clear()
        previous.clear()
        return
      }
      // Some games replace their menus after each server acknowledgement.
      // Restore only the same setting, never an unrelated neighbouring button.
      if(selection&&!selection.isConnected&&panel===next&&doc.activeElement===doc.body){
        const key=['data-key','data-hero','data-team','data-bot','aria-label'].find(k=>selection.hasAttribute(k))
        if(key){
          const matches=panel.querySelectorAll('select:enabled['+key+'="'+CSS.escape(selection.getAttribute(key))+'"]')
          if(matches.length===1)matches[0].focus({preventScroll:true})
        }
        selection=null
      }
      const down=new Set()
      for(const [id,codes] of layout){
        if(codes.some(code=>code<32?pad.buttons[code]?.pressed:
          pad.axes[(code-32)>>1]*(code%2?1:-1)>(previous.has(id) ? .35 : .55)))down.add(id)
      }
      if(!blocked&&panel===next){
        const action=[...down].find(id=>!previous.has(id))
        if(action){
          doc.body.classList.add('lc-pad-focus')
          selection=doc.activeElement?.matches('select')?doc.activeElement:null
          navigate(next,extra,action)
        }
      }
      previous=down
      panel=next
      blocked=false
    }
    win.requestAnimationFrame(poll)
  }
  document.addEventListener('load',event=>{
    if(event.target instanceof HTMLIFrameElement&&event.target.matches('#game iframe'))attach(event.target)
  },true)
})()
