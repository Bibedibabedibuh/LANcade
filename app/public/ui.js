// Android handhelds use native controller events even over plain LAN HTTP,
// where the browser's Gamepad API may be unavailable. All rooms share one pad.
if (navigator.userAgent.includes('LANcadeHandheld/1')) {
  if (parent === window) {
    const viewport = document.querySelector('meta[name=viewport]')
    if (viewport) viewport.content = 'width=1280, user-scalable=no'
    let pad
    window.LANcadePad = (values, axes) => {
      pad = {
        id: 'LANcade Android', index: 0, connected: true, mapping: 'standard',
        timestamp: performance.now(), axes,
        buttons: values.map(value => ({ value, pressed: value > .5, touched: value > 0 }))
      }
    }
    Object.defineProperty(navigator, 'getGamepads', {value: () => [pad || null]})
  } else if (parent.origin === location.origin) {
    Object.defineProperty(navigator, 'getGamepads', {value: () => parent.navigator.getGamepads()})
  }
}

// Each game opens in a fresh frame after the party audio settings are chosen.
if(parent!==window)window.LANcadeAudio=parent.LANcadeAudio

// The parent supplies the profile preference. Standalone games follow the OS.
{
  const system=matchMedia('(prefers-reduced-motion: reduce)')
  const motion=window.LANcadeMotion=new EventTarget()
  let preference
  function update(){
    const reduced=preference??system.matches
    if(reduced===motion.matches)return
    motion.matches=reduced
    document.documentElement.toggleAttribute('data-reduced-effects',reduced)
    motion.dispatchEvent(new Event('change'))
  }
  motion.use=value=>{preference=value;update()}
  motion.use(parent!==window?parent.LANcadeMotion?.matches:undefined)
  system.addEventListener('change',update)
}

// The handheld also needs touch for game cards and room controls.
if (!navigator.userAgent.includes('LANcadeHandheld/1')) {
  const touchEnabled=e=>e.target.closest?.('.room-rating')||['jetoni','kronenkrawall'].includes(document.body.dataset.ui)||
    document.body.dataset.ui==='lobby'&&(!e.target.closest?.('[data-game]')||e.target.closest?.(':is([data-game="jetoni"],[data-game="kronenkrawall"]) .enter'))||
    document.body.dataset.ui==='bugbusters'&&e.target.closest?.('#play:not([hidden]) :is([data-act],#switch)')
  const ignoreTouch=e=>{
    if(touchEnabled(e))return
    if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents)return
    if(e.cancelable)e.preventDefault()
    e.stopImmediatePropagation()
  }
  for(const name of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','contextmenu'])
    window.addEventListener(name,ignoreTouch,true)
  window.addEventListener('touchstart',e=>{if(!touchEnabled(e))e.preventDefault()},{capture:true,passive:false})
}

if(parent!==window && parent.PARTY?.gameInfo){
  const style=document.createElement('link')
  style.rel='stylesheet'
  style.href='/room-menu.css'
  document.head.append(style)
  import('/start-menu.js')
}

// Delegation also covers controls replaced by a live roster or a new dialog.
;(() => {
  window.addEventListener('keydown',async e=>{
    if(e.code!=='F2'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!parent.PARTY)return
    e.preventDefault()
    if(document.pointerLockElement)document.exitPointerLock()
    if(parent!==window&&document.fullscreenElement)await document.exitFullscreen()
    parent.PARTY.openKeys()
  },true)
  const hint=document.createElement('div')
  if (!hint.showPopover) return
  hint.id='lc-hint'
  hint.className='lc-tip'
  hint.role='tooltip'
  hint.popover='manual'
  document.body.append(hint)
  let current,timer,original
  const liveTip=new MutationObserver(()=>{
    if(current?.dataset.tip){
      hint.textContent=current.dataset.tip
      position(current)
    }
  })
  function hide(){
    clearTimeout(timer)
    if(!current)return
    current.removeEventListener('wheel',scrollVoters)
    liveTip.disconnect()
    if(hint.matches(':popover-open'))hint.hidePopover()
    if(original&&!current.hasAttribute('title'))current.title=original
    const ids=(current.getAttribute('aria-describedby')||'').split(' ').filter(id=>id&&id!==hint.id)
    if(ids.length)current.setAttribute('aria-describedby',ids.join(' '))
    else current.removeAttribute('aria-describedby')
    current=null
  }
  function show(e){
    if(e.pointerType==='touch'||!hint.showPopover)return
    const el=e.target.closest?.('[title],[data-tip],button[aria-label],select:has(option[data-tip])')
    if(current===el)return
    hide()
    if(!el||el.tagName==='IFRAME'||e.type==='focusin'&&!el.matches(':focus-visible'))return
    const selected=el.selectedOptions?.[0]
    const text=selected?.dataset.tip||el.dataset.tip||el.title||(!el.textContent.trim()&&el.getAttribute('aria-label'))
    if(!text)return
    current=el
    original=el.title
    if(original)el.removeAttribute('title')
    timer=setTimeout(()=>{
      if(!el.isConnected||!el.getClientRects().length)return hide()
      el.setAttribute('aria-describedby',[(el.getAttribute('aria-describedby')||''),hint.id].join(' ').trim())
      const rating=!!el.closest('.room-rating,.card-rating')
      hint.translate=!rating
      hint.classList.toggle('rating-tip',rating)
      hint.textContent=rating?el.dataset.tip:text
      if(rating){
        liveTip.observe(el,{attributes:true,attributeFilter:['data-tip']})
        el.addEventListener('wheel',scrollVoters,{passive:false})
      }
      hint.showPopover()
      hint.scrollTop=0
      position(el)
    },e.type==='focusin'?80:360)
  }
  function position(el){
    const box=el.getBoundingClientRect()
    let x=box.left+(box.width-hint.offsetWidth)/2,y=box.top-9-hint.offsetHeight
    // An open native picker is in the top layer. Leave its other rows readable.
    if(el.tagName==='OPTION'||hint.classList.contains('rating-tip')&&hint.offsetHeight>innerHeight/3){
      const right=box.right+10,left=box.left-hint.offsetWidth-10
      if(right+hint.offsetWidth<=innerWidth-6||left>=6){
        x=right+hint.offsetWidth<=innerWidth-6?right:left
        y=Math.max(6,Math.min(innerHeight-hint.offsetHeight-6,box.top+(box.height-hint.offsetHeight)/2))
      }
    }
    hint.style.left=Math.max(6,Math.min(x,innerWidth-hint.offsetWidth-6))+'px'
    hint.style.top=Math.max(6,y>=6?y:Math.min(innerHeight-hint.offsetHeight-6,box.bottom+9))+'px'
  }
  for(const name of ['pointerover','focusin'])document.addEventListener(name,show)
  for(const name of ['pointerout','focusout'])document.addEventListener(name,e=>{
    if(current&&!current.contains(e.relatedTarget))hide()
  })
  // Keep the pointer over the stars while scrolling a long list of voters.
  function scrollVoters(e){
    if(hint.scrollHeight<=hint.clientHeight||e.ctrlKey)return
    e.preventDefault()
    hint.scrollTop+=e.deltaY*(e.deltaMode===1?18:1)
  }
  for(const name of ['scroll','resize','blur','pointerdown','keydown'])window.addEventListener(name,e=>{
    if(e.target!==hint)hide()
  },true)
})()
