// Current value in the setup pane, German label and hint, English label and hint.
export const raceOptions = {
  hoehenrausch: [
    ['#seconds', 'Spielzeit', 'Bei 60 oder 90 Sekunden zählt die Uhr, ab 120 Sekunden könnt ihr das Schiff erreichen.',
      'Time limit', 'At 60 or 90 seconds you climb until time runs out, while longer rounds let you reach the ship.'],
    ['#contact', 'Körperkontakt', 'Mit Kontakt könnt ihr euch schubsen und auf Köpfen abspringen, bei Chaos schubst ihr stärker.',
      'Player contact', 'Enable contact to shove and bounce off heads, or pick Chaos for stronger shoves.'],
    ['#powers', 'Power-ups', 'Bei „Viele“ findest du auf dem Hauptweg alle vier statt alle sieben Plattformen ein Extra.',
      'Power-ups', 'The high setting puts a power-up on every fourth main platform instead of every seventh.'],
    ['#assist', 'Aufholhilfe', 'Bei Rückstand lädt die Feder schneller, im Partymodus greift die Hilfe früher und stärker.',
      'Catch-up help', 'Your spring recharges faster when you fall behind, with earlier and stronger help in Party mode.'],
    ['#hazards', 'Störungen', 'Orange Rauten bringen dich aus dem Takt, bei Chaos können sie sogar die Lenkung umkehren.',
      'Hazards', 'Orange diamonds slow you down or disrupt your jumps, and Chaos can even reverse your steering.'],
    ['#courseRow:not([hidden]) #course', 'Turmcode', 'Gib den siebenstelligen Code für denselben Turm ein oder lass das Feld für einen Zufallsturm leer.',
      'Tower code', 'Enter the seven-character code to replay a tower or leave it blank for a random one.']
  ],
  jetoni: [
    ['#mins', 'Rundendauer', 'Stell die Spielzeit zwischen einer Minute und 24 Stunden ein.',
      'Round length', 'Set the time limit anywhere from one minute to 24 hours.'],
    ['#startCash', 'Start-Jetonis', 'Jeder startet mit dem gleichen Vorrat von 1 bis 50 Jetonis.',
      'Starting chips', 'Everyone starts with the same stack of 1 to 50 chips.'],
    ['#rubberBand', 'Aufholhilfe', 'Ab 10 Jetonis Rückstand bekommst du jeden dritten Einsatz zurück, ab 20 jeden zweiten.',
      'Catch-up help', 'Fall 10 chips behind to get every third chip back, or 20 behind to get every second one back.'],
    ['', 'Training mit Bots', 'Im freien Spiel kann der Host allein trainieren, dabei verlassen die anderen die Runde.',
      'Bot practice', 'Outside a session the host can practise solo, which removes the other players from the round.']
  ],
  jetpackjumble: [
    ['#repeat', 'Gleiche Strecke bei Revanche', 'Spielt die Revanche mit denselben Hindernissen oder lasst eine neue Strecke auslosen.',
      'Replay the course', 'Keep the same obstacles for the rematch or get a new random course.']
  ],
  jumpprix: [
    ['#track', 'Rennstrecke', 'Der Host wählt für alle einen von vier langen Parcours oder einen von zwei Kurzsprints.',
      'Race course', 'The host picks one of four long courses or two short sprints for everyone.'],
    ['#skin', 'Deine Figur', 'Such dir eine freie Figur aus, damit du dich im Rennen schnell wiedererkennst.',
      'Your character', 'Pick an available character you can easily spot in the race.']
  ],
  kart95: [
    ['#mode', 'Spielmodus', 'Wählt ein Rennen, fünf Rennen im Cup, ein Solo-Zeitfahren oder 90 Sekunden auf Treffer in der Arena.',
      'Game mode', 'Pick a single race, a five-race cup, a solo time trial or 90 seconds of scoring hits in the arena.'],
    ['#track', 'Strecke', 'Der Host wählt Kurs, Cup oder Arena. Im Solo-Cup gegen sieben Bots hast du vier Versuche. Erreiche in Classic die Top 4, in Horizons die Top 7.',
      'Course', 'The host picks a course, cup or arena. In a solo cup against seven bots you get four attempts. Finish in the top four in Classic or the top seven in Horizons.'],
    ['#cc', 'Motorenklasse', 'Je höher die Klasse von 50 bis 200 cc, desto schneller fahren alle Karts.',
      'Engine class', 'Higher classes from 50 to 200 cc make every kart faster.'],
    ['#laps:not([hidden])', 'Runden', 'Pro Rennen fahrt ihr eine, drei oder fünf Runden.',
      'Laps', 'Race for one, three or five laps per track.'],
    ['#mirror', 'Strecke spiegeln', 'Aus jeder Linkskurve wird eine Rechtskurve und umgekehrt.',
      'Mirror mode', 'Every left turn becomes a right turn and vice versa.'],
    ['#items:not(:disabled)', 'Items', 'Bestimmt, welche Gegenstände ihr im Rennen oder in der Arena einsammeln könnt.',
      'Items', 'Choose which items you can pick up in races and in the arena.'],
    ['#driver', 'Dein Fahrer', 'Vergleiche die Sterne für Tempo, Beschleunigung und Grip und wähle deinen Fahrer.',
      'Your driver', 'Compare the stars for speed, acceleration and grip to pick your driver.'],
    ['#automatic', 'Dauer-Gas', 'Dein Kart gibt von selbst Gas, du lenkst und bremst weiter selbst.',
      'Auto-accelerate', 'Your kart accelerates automatically while you steer and brake.']
  ],
  kickring: [
    ['#minutes .active', 'Spielzeit', 'Ihr habt eine, zwei, drei oder fünf Minuten Zeit, um Punkte zu sammeln.',
      'Match length', 'You have one, two, three or five minutes to score points.'],
    ['#ballCount .active', 'Bälle', 'Bis zu drei Bälle sind gleichzeitig im Spiel und jeder kann ein Tor erzielen.',
      'Balls', 'Up to three balls are in play at once, and each can score a goal.'],
    ['#stunMs .active', 'Betäubung nach Grätsche', 'Wer von einer Grätsche getroffen wird, bleibt 0,82, 1,3 oder 1,9 Sekunden liegen.',
      'Tackle stun', 'A slide tackle knocks a player down for 0.82, 1.3 or 1.9 seconds.'],
    ['#size .active', 'Spielfeldgröße', 'Auf einem kleinen Feld seid ihr schneller am Ball, auf einem großen habt ihr mehr Platz zum Ausweichen.',
      'Pitch size', 'A small pitch puts you closer to the ball, while a large pitch gives you more room to dodge.'],
    ['#obstacles .active', 'Hindernisse', 'Poller lenken Bälle ab, Flipper lassen Bälle und Spieler stärker abprallen.',
      'Obstacles', 'Posts deflect balls, while bumpers send balls and players bouncing back harder.']
  ],
  motocross: []
}
