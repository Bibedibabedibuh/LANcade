import {NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD,TELEPORT} from './rules.js'
// Weapon silhouettes remain recognisable even without colour.
const marks=[
  '<g transform="rotate(-42 29 22)"><path fill="#9ab3c9" d="M7 12H36V32H7Z"/><path fill="#ffb238" d="M36 12Q49 12 56 22Q49 32 36 32Z"/><path fill="#293d59" d="M13 12H18V32H13ZM31 12H35V32H31Z"/><path fill="#fff9" d="M8 14H40V18H8Z"/></g>',
  '<g transform="rotate(-42 29 22)"><rect x="4" y="12" width="21" height="20" rx="3" fill="#627796"/><path fill="#e1efff" d="M22 10L56 22 22 34Z"/><path stroke="#304462" stroke-width="4" d="M26 10L32 32M36 14L40 29M44 17L47 26"/></g>',
  '<g fill="#b49af2" stroke="#483665" stroke-width="2"><circle cx="30" cy="12" r="10"/><circle cx="18" cy="31" r="10"/><circle cx="42" cy="31" r="10"/></g><path stroke="white" stroke-linecap="round" stroke-width="4" d="M25 10l3-3M13 29l3-3M37 29l3-3"/>',
  '<g transform="rotate(22 29 22)"><rect x="15" y="10" width="19" height="34" rx="4" fill="#d2eafb"/><path fill="#39cee2" d="M15 16H34V38H15Z"/><path stroke="#fff" stroke-width="4" d="M24 9V4H35"/><g fill="#fff6ae"><circle cx="39" cy="6" r="4"/><circle cx="46" cy="5" r="6"/><circle cx="53" cy="10" r="6"/></g></g>',
  '<path fill="#ffc756" stroke="#572a11" stroke-width="2" d="M8 6H52V41H8Z"/><path stroke="#60391e" stroke-width="5" d="M7 15H53M15 5V42M45 5V42"/><path fill="#071729" d="M30 14L34 21 42 23 36 29 38 37 30 33 22 37 24 29 18 23 26 21Z"/>'
]
export const icons=marks.map(s=>'<svg viewBox="0 0 60 46" aria-hidden="true">'+s+'</svg>')
export const specials={
  [TELEPORT]:'<g stroke="#74edff" fill="none" stroke-width="3"><ellipse cx="30" cy="10" rx="22" ry="7"/><ellipse cx="30" cy="36" rx="22" ry="7"/><path d="M13 18v10M47 18v10" stroke-dasharray="3 2"/></g><path fill="#ffffff" d="M30 7L42 22H34V34H26V22H18Z"/>',
  [SHEEP]:'<path stroke="#97bedf" stroke-width="5" d="M17 29L14 41M34 29L38 41"/><g fill="#f3fbff"><circle cx="18" cy="24" r="11"/><circle cx="26" cy="16" r="11"/><circle cx="32" cy="26" r="11"/></g><path fill="#435676" stroke="#90ffee" stroke-width="2" d="M32 13L44 9 54 18 51 30 39 31 33 23Z"/><path stroke="#8affef" stroke-width="4" d="M40 19H51"/><circle cx="23" cy="22" r="5" fill="#ff5246"/>',
  [BANANA]:'<path fill="#ffcb21" stroke="#fff094" stroke-width="2" d="M8 29Q39 41 44 8L51 10Q50 47 15 38Z"/><path fill="#fffaa5" d="M9 29Q38 37 45 8Q40 41 9 29"/><path stroke="#9cd543" stroke-width="6" d="M47 10L45 3"/><path stroke="#77482e" stroke-width="5" d="M9 29L13 34"/>',
  [SQUAD]:'<g fill="#92d765" stroke="#102838" stroke-width="2"><path d="M4 35V20L9 14H20L25 20V35ZM35 35V20L40 14H51L56 20V35Z"/><path d="M17 38V12L23 5H37L43 12V38Z"/></g><path fill="#19384d" d="M20 14H40V26H20ZM6 21H16V28H6ZM44 21H54V28H44Z"/><path stroke="#ceffff" stroke-width="4" d="M23 18H37M7 24H15M45 24H53"/>',
  null:marks[4],
  4:'<path stroke="#fff" stroke-width="3" d="M7 25L50 42"/><circle cx="32" cy="21" r="13" fill="#ff9249"/><circle cx="32" cy="21" r="6" fill="#48282d"/>',
  5:'<g fill="#ff67aa"><circle cx="30" cy="9" r="6"/><circle cx="16" cy="21" r="6"/><circle cx="44" cy="21" r="6"/><circle cx="23" cy="35" r="6"/><circle cx="37" cy="35" r="6"/></g>',
  6:'<g fill="none" stroke="#48ffe3" stroke-width="3"><circle cx="30" cy="23" r="15"/><path d="M30 2V15M30 31V44M9 23H22M38 23H51"/></g><circle cx="30" cy="23" r="4" fill="white"/>',
  7:'<path fill="#ff5236" d="M8 17L22 18 23 3 33 16 47 7 42 21 55 29 38 30 35 44 26 33 12 38 17 26Z"/><circle cx="30" cy="24" r="8" fill="#fff493"/>',
  [NAPALM]:'<path fill="#ff6a1e" d="M30 2Q49 18 44 32C39 48 10 45 14 23L21 12L23 22Q32 16 30 2"/><path fill="#ffed72" d="M32 17Q44 39 29 41Q17 36 27 26L28 32Z"/>',
  [NUKE]:'<circle cx="30" cy="23" r="20" fill="#ddff52"/><g fill="#162435"><circle cx="30" cy="23" r="4"/><path d="M24 23H13A17 17 0 0 1 21.5 8L27 18ZM36 23H47A17 17 0 0 0 38.5 8L33 18ZM27 28L21.5 38A17 17 0 0 0 38.5 38L33 28Z"/></g>',
  [BOUNCE]:'<path stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="4 3" d="M6 17Q18 -8 28 39Q39 8 52 28"/><circle cx="41" cy="18" r="11" fill="#9dff68"/><path stroke="#324b26" stroke-width="4" d="M31 18H51"/>',
  [STRIKE]:'<path fill="#71dfff" stroke="#ceffff" d="M30 2L34 7 35 16 54 28 54 32 35 27 34 36 41 41H19L26 36 25 27 6 32 6 28 25 16 26 7Z"/>'
}
