// The simulation and both settings views use the same event names and option keys.
export const WARNING_MS=5000,DUEL_RESULT_MS=3000
export function eventDuration(name){
  return name==='Blitzduell'?20000:name==='Erdbeben'?1500:12000
}

export const chaosOptions=[
  ['Goldrausch','Alle erhalten 12 Sekunden lang doppelte Spielpunkte. Zusammen mit Fever bleibt es bei 2×.',
    'Gold Rush','Everyone earns double points for 12 seconds. With Fever the multiplier stays at 2×.'],
  ['Kernschmelze','Nur bei Power-ups. Für 12 Sekunden erscheint alle 3 bis 5 Steine ein magischer Kern.',
    'Meltdown','Power-ups only. A magic core appears every 3 to 5 pieces for 12 seconds.'],
  ['Schwerelosigkeit','Für 12 Sekunden fallen die Steine mit einem Drittel des normalen Tempos.',
    'Zero Gravity','Pieces fall at one third of their normal speed for 12 seconds.'],
  ['Adrenalin','Für 12 Sekunden fallen die Steine doppelt so schnell.',
    'Adrenaline','Pieces fall twice as fast for 12 seconds.'],
  ['Erdbeben','Alle gesetzten Quadrate fallen einmalig in die Lücken darunter. Volle Reihen werden abgeräumt.',
    'Earthquake','All placed blocks drop into gaps below them once. Completed lines are cleared.'],
  ['Formenwahnsinn','Für 12 Sekunden zieht ihr nur Sonderformen, auch wenn Extraformen ausgeschaltet sind.',
    'Shape Frenzy','For 12 seconds you draw only special shapes, even when extra shapes are off.'],
  ['Stromausfall','Für 12 Sekunden verschwindet die Vorschau der nächsten Steine für alle.',
    'Blackout','The next piece preview disappears for everyone for 12 seconds.'],
  ['Blitzduell','Wer in 20 Sekunden zuerst 4 Reihen abräumt, erhält 1.000 Punkte. Bei Gleichstand bekommen alle Schnellsten den Bonus.',
    'Flash Duel','Be first to clear 4 lines within 20 seconds to earn 1,000 points. Tied winners each get the full bonus.']
].map(([name,hint,english,explanation])=>({name,key:'chaos'+name,hint,english,explanation}))

export function availableEvents(rules){
  return chaosOptions.filter(({name})=>name!=='Kernschmelze'||rules==='storm')
}
