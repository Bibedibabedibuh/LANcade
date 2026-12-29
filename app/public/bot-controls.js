// The server owns the seats. Keep the buttons (and their keyboard focus)
// across roster updates and only change their enabled state after a reply.
const controls = new WeakMap()

function create(container, add, remove, fill) {
  // Super Kart and Turbo Rally have a single level for the whole grid. Other games
  // keep their original select as the template and default for new bots.
  const difficulty=container.parentElement?.querySelector(':scope > select:is(#level,#botLevel,#difficulty)[aria-label]')
  if(['kart95','funtracks'].includes(document.body.dataset.ui)&&difficulty?.id&&!difficulty.labels.length){
    const label=document.createElement('label')
    label.className='lc-bot-level'
    label.htmlFor=difficulty.id
    label.textContent='Bot-Stärke'
    difficulty.before(label)
  }
  container.classList.add('lc-bots')
  container.setAttribute('role', 'group')
  container.setAttribute('aria-label', 'Bots')
  const badge = document.createElement('span')
  badge.className = 'lc-bot-count'
  badge.setAttribute('aria-live', 'polite')
  const number = document.createElement('b')
  badge.append('Bots ', number)
  container.append(badge)
  const buttons = {}
  for (const [action, label, title, existing] of [
    ['add', '+ Bot', 'Bot hinzufügen', add],
    ['remove', '− Bot', 'Letzten Bot entfernen', remove],
    ['fill', 'Auffüllen', 'Alle freien Plätze mit Bots besetzen', fill],
  ]) {
    const button = existing || document.createElement('button')
    button.type = 'button'
    button.dataset.botAction = action
    button.textContent = label
    button.setAttribute('aria-label', title)
    if (!button.dataset.tip) button.dataset.tip = title
    if (!existing) button.onclick = () => controls.get(container).onChange(action)
    buttons[action] = button
    container.append(button)
  }
  const view = {number, buttons}
  controls.set(container, view)
  container.dispatchEvent(new Event('lancadebots',{bubbles:true}))
  return view
}

export function botControls(container, {host, count, limit, min = 0, onChange, disabled = false, addButton, removeButton, fillButton}) {
  const view = controls.get(container) || create(container, addButton, removeButton, fillButton)
  container.hidden = !host
  view.onChange = onChange
  if (view.number.textContent !== String(count)) view.number.textContent = count
  const locked = !host || disabled
  view.buttons.add.disabled = view.buttons.fill.disabled = locked || count >= limit
  view.buttons.remove.disabled = locked || count <= min
}

// Keep native add/fill buttons for existing shortcuts and difficulty settings.
// Each game supplies its roster predicate and its own validated wire commands.
export function rosterBots(addButton, {host, players, isBot, remove, fill, disabled}) {
  let container = addButton.closest('.lc-bots')
  if (!container) {
    container = document.createElement('div')
    addButton.before(container)
  }
  const bots = players.filter(isBot)
  botControls(container, {
    host, count: bots.length, limit: 12 - players.length + bots.length, disabled,
    addButton, fillButton: typeof fill === 'function' ? null : fill,
    onChange(action) {
      if (action === 'remove' && bots.length) remove(bots.at(-1).id)
      if (action === 'fill') fill()
    },
  })
}
