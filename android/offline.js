'use strict'
;(() => {
  // Menu focus belongs to the room once its iframe is mounted.
  const home = document.querySelector('#home')
  if(document.documentElement.dataset.handheld === 'lan'){
    document.querySelector('#who .accountHint').textContent='Dein LANdash-Profil gilt für diese Party. Die Anmeldung endet mit dem Android-Host.'
    // The handheld has no desktop network settings. Use its LAN address
    // and the shared TV controls, never the private WebView loopback URL.
    const address=document.getElementById('handheldAddress')
    const tv=document.createElement('button')
    tv.id='handheldTV'
    tv.className='soft'
    tv.textContent='LANcade TV'
    tv.setAttribute('aria-haspopup','dialog')
    tv.onclick=()=>{
      if(address.hidden||!window.PARTY.host)return
      window.PARTY.invite(true)
      document.getElementById('inviteTitle').textContent='LANcade TV'
      document.getElementById('tvSettings').open=true
      document.getElementById('invite').scrollTop=0
    }
    address.after(tv)
  }
  if(document.documentElement.dataset.handheld === 'offline') home.querySelector('h1').textContent='Offline spielen'
  if (!navigator.userAgent.includes('LANcadeHandheld/1')) return
  const cards = [...document.querySelectorAll('#gameCards article .enter')]
  let previous = []
  function poll() {
    requestAnimationFrame(poll)
    const pad = navigator.getGamepads()[0]
    if (!pad) return
    const down = pad.buttons.map(button => button.pressed)
    down[12] ||= pad.axes[1] < -.55
    down[13] ||= pad.axes[1] > .55
    down[14] ||= pad.axes[0] < -.55
    down[15] ||= pad.axes[0] > .55
    const pressed = down.map((value,i) => value && !previous[i])
    previous = down
    if (home.hidden || document.hidden || document.querySelector('dialog[open]')) return
    const step = pressed[12] ? -4 : pressed[13] ? 4 : pressed[14] ? -1 : pressed[15] ? 1 : 0
    const current = cards.indexOf(document.activeElement)
    if (!step && !pressed[0] && !pressed[9]) return
    if (!step && current >= 0) return cards[current].click()
    let index = current < 0 ? 0 : current+step
    while (step && cards[index]?.disabled) index += step
    const next = cards[index]
    if (!next || next.disabled) return
    next?.focus({preventScroll:true})
    next?.closest('article').scrollIntoView({block:'nearest'})
  }
  requestAnimationFrame(poll)
})()
