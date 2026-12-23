// Describe actions rather than fixed keys so the guide also fits touch and gamepads.
const guides = {
  aimgott: {
    de: [
      'Ziele auf die rote Scheibe und triff sie vor den anderen, auch wenn sie sich bewegt.',
      'Wer nach sechs Runden die meisten Punkte hat, gewinnt – allein oder als Team.'
    ],
    en: [
      'Aim at the red target and hit it before anyone else, even when it moves.',
      'The player or team with the most points after six rounds wins.'
    ]
  },
  brickstorm: {
    de: [
      'Dreh und verschieb die fallenden Blöcke, bis eine Reihe lückenlos ist und verschwindet.',
      'Hol die meisten Punkte oder halte je nach Modus allein oder als Team am längsten durch.'
    ],
    en: [
      'Rotate and slide falling blocks to fill a row and clear it.',
      'Depending on the mode, score the most points or outlast the other players or teams.'
    ]
  },
  cableclash: {
    de: [
      'Lenk dein Kabel zu Chips, Rollen und Goldsteckern und weich den Kabeln aus, auch deinem eigenen.',
      'Je nach Modus zählen die Endlänge, gesammelte Glieder oder die Sammelsumme plus dreifache Endlänge.'
    ],
    en: [
      'Steer towards chips, reels and gold plugs while dodging every cable, including your own.',
      'Win on final length, total links collected, or links collected plus three times your final length.'
    ]
  },
  castle: {
    de: [
      'Führe deinen Helden gegen die Wellen, baue Türme und setze deine Fähigkeiten ein.',
      'Übersteht im Koop alle Wellen. Im Wettkampf gewinnt die letzte Burg, sonst zählen Punkte.'
    ],
    en: [
      'Lead your hero into battle, build towers and use your abilities to fend off waves of enemies.',
      'Survive every wave in co-op, or win by points or as the last castle standing in versus mode.'
    ]
  },
  dagebaem: {
    de: [
      'Weich Schlägen aus, geh in den Nahkampf und erwisch mehrere Gegner mit einem Rundumschlag.',
      'Wer allein oder als Team zuletzt steht, gewinnt. Bei Zeitablauf zählt die übrige Gesundheit.'
    ],
    en: [
      'Dodge punches, close in and hit several opponents at once with a sweeping attack.',
      'Be the last fighter or team standing. If time runs out, remaining health decides.'
    ]
  },
  galaxy: {
    de: [
      'Steuere deinen Jäger durch die Geschosse, schieß Gegner ab und sammle Extras ein.',
      'Hol die meisten Punkte, flieg in Survival am weitesten oder besiege in Boss Rush die meisten Bosse.'
    ],
    en: [
      'Weave through bullets, shoot down enemies and pick up power-ups.',
      'Score the most points, fly furthest in Survival or beat the most bosses in Boss Rush.'
    ]
  },
  galopp: {
    de: [
      'Setz die Gerte an den Blitzlinien ein, lass die Pausen frei und spring über die Hürden.',
      'Wer die 1.600 Meter zuerst schafft, gewinnt – im Takt wirst du schneller.'
    ],
    en: [
      'Tap Whip on each lightning mark, skip the gaps and jump the hurdles.',
      'Be first across the line after 1,600 metres – hitting the beat builds speed.'
    ]
  },
  hoehenrausch: {
    de: [
      'Lenke von Tritt zu Tritt. Neue Höhen füllen den Flow. Bei voller Feder kannst du einen Supersprung auslösen.',
      'Hol dir die Krone mit 10 Punkten pro Meter Besthöhe und 25 pro Uran. Auf riskanten Wegen winkt Superuran für 150 Punkte.'
    ],
    en: [
      'Steer from ledge to ledge. Higher landings build Flow. Trigger a super jump when the spring is charged.',
      'Take the crown with 10 points per metre of peak height and 25 per uranium crystal. Risky routes can offer super uranium worth 150 points.'
    ]
  },
  jetoni: {
    de: [
      'Wähle eine Bahn, wirf einen Jetoni ein und schieb die grüne Fangschale unter die Münzen.',
      'Gewinne mit dem höchsten Guthaben nach Kreditabrechnung oder als Einziger mit Jetonis.'
    ],
    en: [
      'Pick a lane, drop a Jetoni and slide the green tray under the falling coins.',
      'Have the highest balance after loans are settled or be the last player with Jetonis.'
    ]
  },
  jetpackjumble: {
    de: [
      'Halte gedrückt zum Steigen, lass los zum Sinken und sammle zehn Münzen für Extraschub.',
      'Wer in zwei Minuten am weitesten fliegt, gewinnt – jeder Zentimeter zählt.'
    ],
    en: [
      'Hold to climb, release to drop and grab ten coins for a burst of speed.',
      'Fly the furthest in two minutes to win – every centimetre counts.'
    ]
  },
  jumpprix: {
    de: [
      'Nimm Anlauf und halte den Sprung länger, um über Röhren und große Lücken zu kommen.',
      'Erreiche als Erster das Ziel – Münzen helfen unterwegs, am Ende zählt die Zeit.'
    ],
    en: [
      'Get a running start and hold jump longer to clear pipes and wide gaps.',
      'Reach the finish first – coins help along the way, but your time decides your place.'
    ]
  },
  kart95: {
    de: [
      'Gib Gas, drifte durch die Kurven und lass den Drift für einen Turbo los.',
      'Gewinn das Rennen, hol den Cup, knack deine Bestzeit oder lande in der Arena die meisten Treffer.'
    ],
    en: [
      'Accelerate, drift through corners and release the drift to boost.',
      'Finish first, win the cup, beat your best time or score the most hits in the arena.'
    ]
  },
  kickring: {
    de: [
      'Grätsch dir den Ball, halte den Schuss für mehr Wucht und ziel auf ein fremdes Tor.',
      'Hol die meisten Punkte – Tore bringen je nach Grätschserie 1 bis 3, jedes Gegentor kostet 1.'
    ],
    en: [
      'Slide tackle to steal the ball, hold to charge your shot and aim for a rival goal.',
      'Score the most points – goals earn 1 to 3 based on your tackle streak, conceding costs 1.'
    ]
  },
  motocross: {
    de: [
      'Gib Gas, lehn dich in der Luft für Saltos vor oder zurück und lande auf den Rädern.',
      'Die kürzeste Gesamtzeit gewinnt – jeder gelandete Salto bringt 100 Punkte und spart eine Sekunde.'
    ],
    en: [
      'Hit the gas, lean forward or back to flip in mid-air and land on your wheels.',
      'The lowest total time wins – each flip you land earns 100 points and cuts one second.'
    ]
  },
  panic: {
    de: [
      'Tausch zwei Steine nebeneinander, um mindestens drei gleiche Symbole in einer Reihe oder Spalte zu löschen.',
      'Halte das Feld frei, hol in Time Attack die meisten Punkte oder überlebe im Battle Royale.'
    ],
    en: [
      'Swap two tiles side by side to clear three or more matching symbols in a row or column.',
      'Keep the stack down, score the most in Time Attack or be the last one standing in Battle Royale.'
    ]
  },
  rohrkrepierer: {
    de: [
      'Fahr in Stellung, achte beim Zielen auf den Wind, halte zum Laden und lass zum Feuern los.',
      'Hol die meisten Punkte – Abschuss +3, Vorlage +1, selbst verschuldeter Verlust −1.'
    ],
    en: [
      'Drive into position, aim with the wind in mind, hold to charge and release to fire.',
      'Score the most points – earn 3 for a kill and 1 for an assist, lose 1 for blowing yourself up.'
    ]
  },
  rtminigolf: {
    de: [
      'Stell Richtung und Stärke ein und schlag deinen Ball mit dem Doppelring zur Fahne.',
      'Schaff die meisten Löcher – bei Gleichstand zählen zuerst weniger Schläge.'
    ],
    en: [
      'Find your ball by its double ring, set the direction and power, then hit towards the flag.',
      'Complete the most holes – fewer strokes break a tie first.'
    ]
  },
  tauziehen: {
    de: [
      'Drück nach dem Countdown so schnell du kannst auf Ziehen – Halten zählt nur einmal.',
      'Zieht das rote Band zu eurem Pfosten – 18 Züge Vorsprung reichen für den Sieg.'
    ],
    en: [
      'Tap Pull as fast as you can after the countdown – holding it down only counts once.',
      'Pull the red ribbon to your post – a lead of 18 pulls sends the other team into the ravine.'
    ]
  },
  thronewars: {
    de: [
      'Bau deine Burg aus, rekrutiere Truppen und schick sie gegen ein feindliches Tor.',
      'Die letzte Burg gewinnt. Bei Zeitablauf zählen erst die übrigen Burgpunkte, dann der Burgschaden.'
    ],
    en: [
      'Upgrade your castle, recruit troops and send them to attack an enemy gate.',
      'The last castle wins. At timeout, castle health comes first, then damage dealt to enemy castles.'
    ]
  },
  toyboxtnt: {
    de: [
      'Spreng Kisten und sammle Extras. Bei Hot Potato gibst du die Bombe durch Berührung weiter.',
      'Überlebe allein oder mit deinem Team. Wer in drei Durchgängen die meisten Siege holt, gewinnt.'
    ],
    en: [
      'Blow up crates and grab power-ups. In Hot Potato, tag another player to pass the bomb.',
      'Survive alone or with your team. Win the most rounds out of three to win the match.'
    ]
  },
  triggerfriends: {
    de: [
      'Such mit dem Licht deiner Waffe nach Gegnern, schieß und rutsch zurück in Deckung.',
      'Hol die meisten Punkte – jeder Abschuss bringt 1, jeder tödliche Selbsttreffer kostet 1.'
    ],
    en: [
      'Use your weapon light to spot rivals, take a shot and slide back into cover.',
      'Score the most points – each kill earns 1 and taking yourself out costs 1.'
    ]
  }
}

export function roomGuide(id, lang = 'de') {
  const [play, goal] = guides[id][lang === 'en' ? 'en' : 'de']
  return {play, goal}
}
