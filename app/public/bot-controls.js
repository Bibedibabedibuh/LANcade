import {botLevelNames} from './bot-levels.js'

// Native templates retain their game's initial selection and can be cloned per seat.
function fillBotLevels(select, level) {
  const labels = botLevelNames(document.documentElement.lang)
  select.replaceChildren(...labels.map((label, i) => new Option(label, i, i === level, i === level)))
}

if (typeof document !== 'undefined') {
  for (const select of document.querySelectorAll('select[data-bot-level]')) {
    fillBotLevels(select, Number(select.dataset.botLevel))
  }
}

// The server owns the seats. Keep the buttons (and their keyboard focus)
// across roster updates and only change their enabled state after a reply.
const controls = new WeakMap()

function create(container, add, remove, fill, clear) {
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
  if(!clear){
    clear=document.createElement('button')
    clear.type='button'
    clear.id='clearBots'
    clear.onclick=()=>controls.get(container).onChange('clear')
    container.after(clear)
  }
  clear.classList.add('room-clear-bots')
  clear.translate=false
  const view = {number, buttons, clear}
  controls.set(container, view)
  container.dispatchEvent(new Event('lancadebots',{bubbles:true}))
  return view
}

export function botControls(container, {host, count, limit, min = 0, onChange, disabled = false, addButton, removeButton, fillButton, clearButton}) {
  const view = controls.get(container) || create(container, addButton, removeButton, fillButton, clearButton)
  container.hidden = !host
  view.onChange = onChange
  if (view.number.textContent !== String(count)) view.number.textContent = count
  const locked = !host || disabled
  view.buttons.add.disabled = view.buttons.fill.disabled = locked || count >= limit
  view.buttons.remove.disabled = view.clear.disabled = locked || count <= min
  view.clear.hidden = !host
  const en=document.documentElement.lang==='en'
  const label=min>0?(en?'Remove extra bots':'Zusätzliche Bots entfernen'):(en?'Remove all bots':'Alle Bots entfernen')
  if(view.clear.textContent!==label)view.clear.textContent=label
}

// Some games create the toolbar before room-layout moves it to the player column.
export function mountBotActions(lineup){
  for(const bar of lineup.querySelectorAll('.lc-bots')){
    const clear=controls.get(bar)?.clear
    if(clear&&!lineup.contains(clear))bar.after(clear)
  }
}

// Keep native add/fill buttons for existing shortcuts and difficulty settings.
// Each game supplies its roster predicate and its own validated wire commands.
export function rosterBots(addButton, {host, players, isBot, remove, fill, clear, disabled, capacity=12, clearButton}) {
  let container = addButton.closest('.lc-bots')
  if (!container) {
    container = document.createElement('div')
    addButton.before(container)
  }
  const bots = players.filter(isBot)
  botControls(container, {
    host, count: bots.length, limit: capacity - players.length + bots.length, disabled,
    addButton, clearButton, fillButton: typeof fill === 'function' ? null : fill,
    onChange(action) {
      if (action === 'remove' && bots.length) remove(bots.at(-1).id)
      if (action === 'fill') fill()
      if (action === 'clear') clear()
    },
  })
}

// A level reported by the server, without a second editable control.
export function botLevelValue(value){
  const level=document.createElement('span')
  level.className='room-skill'
  level.textContent=value
  level.ariaLabel=(document.documentElement.lang==='en'?'Bot difficulty':'Bot-Stärke')+' · '+value
  return level
}

// An explicit callback lets games validate the stable seat ID and team size.
export function removeBotButton(row,name,remove,disabled=false){
  const button=document.createElement('button')
  button.type='button'
  button.className='room-remove'
  button.textContent='×'
  button.ariaLabel=(document.documentElement.lang==='en'?'Remove bot':'Bot entfernen')+' · '+name
  button.disabled=disabled
  button.onclick=remove
  row.append(button)
}

// Keep native selects directly on the seat so room-roster can collapse several
// controls into one accessible details button at narrow widths.
export function botSeat(row, {host, name, level, change, remove, removeDisabled=false}) {
  const english=document.documentElement.lang==='en'
  const skill=document.createElement('select')
  skill.ariaLabel=(english?'Bot difficulty for ':'Bot-Stärke für ')+name
  fillBotLevels(skill,level)
  skill.disabled=!host
  row.append(skill)
  if(!host)return
  skill.onchange=()=>change(Number(skill.value))
  removeBotButton(row,name,remove,removeDisabled)
}
