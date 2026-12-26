// Only lobby navigation, chat and the dedicated in-round chip controls accept touch.
{
  const touchEnabled=e=>document.body.dataset.ui==='lobby'&&!e.target.closest?.('[data-game]')||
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
  hint.id='lc-hint'
  hint.className='lc-tip'
  hint.role='tooltip'
  hint.popover='manual'
  document.body.append(hint)
  let current,timer,original
  function hide(){
    clearTimeout(timer)
    if(!current)return
    if(hint.matches(':popover-open'))hint.hidePopover()
    if(original&&!current.hasAttribute('title'))current.title=original
    const ids=(current.getAttribute('aria-describedby')||'').split(' ').filter(id=>id&&id!==hint.id)
    if(ids.length)current.setAttribute('aria-describedby',ids.join(' '))
    else current.removeAttribute('aria-describedby')
    current=null
  }
  function show(e){
    if(e.pointerType==='touch'||!hint.showPopover)return
    const el=e.target.closest?.('[title],[data-tip],button[aria-label]')
    if(current===el)return
    hide()
    if(!el||el.tagName==='IFRAME'||e.type==='focusin'&&!el.matches(':focus-visible'))return
    const text=el.dataset.tip||el.title||(!el.textContent.trim()&&el.getAttribute('aria-label'))
    if(!text)return
    current=el
    original=el.title
    if(original)el.removeAttribute('title')
    timer=setTimeout(()=>{
      if(!el.isConnected||!el.getClientRects().length)return hide()
      el.setAttribute('aria-describedby',[(el.getAttribute('aria-describedby')||''),hint.id].join(' ').trim())
      hint.textContent=text
      hint.showPopover()
      const box=el.getBoundingClientRect()
      const x=box.left+(box.width-hint.offsetWidth)/2,y=box.top-9-hint.offsetHeight
      hint.style.left=Math.max(6,Math.min(x,innerWidth-hint.offsetWidth-6))+'px'
      hint.style.top=Math.max(6,y>=6?y:Math.min(innerHeight-hint.offsetHeight-6,box.bottom+9))+'px'
    },e.type==='focusin'?80:360)
  }
  for(const name of ['pointerover','focusin'])document.addEventListener(name,show)
  for(const name of ['pointerout','focusout'])document.addEventListener(name,e=>{
    if(current&&!current.contains(e.relatedTarget))hide()
  })
  for(const name of ['scroll','resize','blur','pointerdown','keydown'])window.addEventListener(name,hide,true)
})()
