'use strict'
;(() => {
  // Menu focus belongs to the room once its iframe is mounted.
  const home = document.querySelector('#home')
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
    const next = cards[current < 0 ? 0 : Math.min(cards.length-1, Math.max(0,current+step))]
    next?.focus({preventScroll:true})
    next?.closest('article').scrollIntoView({block:'nearest'})
  }
  requestAnimationFrame(poll)
})()
