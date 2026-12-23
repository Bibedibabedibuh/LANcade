import {chaosOptions} from './brickstorm/chaos-options.js'

// Current value in the setup pane, German label and hint, English label and hint.
// An empty selector means the controls have no single value in the pane.
export const arcadeOptions = {
  aimgott: [
    ['#mapChoices [aria-pressed=true]', 'Karte', 'Wählt den Schießstand oder spielt mit Zufall jede Runde auf einer anderen Karte.', 'Map', 'Pick one shooting range or choose Random for a different map each round.'],
    ['#modeChoices [aria-pressed=true]', 'Spielmodus', 'Arcade bringt Extras, Chaos dazu Sabotage und Eskalation verdoppelt die Häufigkeit der Extras.', 'Mode', 'Arcade adds power-ups, Chaos adds sabotage and Escalation doubles the rate of extras.'],
    ['#ruleLimit', 'Rundenziel', 'Die Runde endet beim Zielwert oder nach drei Minuten.', 'Round target', 'Each round ends at the target score or after three minutes.'],
    ['#teams', 'Teammodus', 'CT und T sammeln jeweils gemeinsam Punkte und brauchen beide mindestens einen Schützen.', 'Team mode', 'CT and T each share a score and need at least one shooter per side.'],
    ['[data-side][aria-pressed=true]', 'Deine Seite', 'Als CT spielst du die Gewehrrunden mit der M4, als T mit der Kalaschnikow.', 'Your side', 'Use the M4 as CT or the Kalashnikov as T in the rifle rounds.'],
    ['', 'Eigene Regeln', 'Im eigenen Modus wählt der Host 1 bis 99 Punkte und regelt, welche Extras wie oft erscheinen.', 'Custom rules', 'In Custom mode the host sets a target of 1 to 99 points and chooses which extras appear and how often.']
  ],
  brickstorm: [
    ['#minutes', 'Rundendauer', 'So lange läuft eine Runde vor einer möglichen Verlängerung.', 'Round length', 'This sets the time per round before any overtime.'],
    ['#rules [aria-pressed=true]', 'Spielregeln', 'Klassisch spielt ihr ohne Angriffe, Battle schickt Störreihen und Power-ups bringt zusätzlich Extras.', 'Rules', 'Classic has no attacks, Battle sends garbage lines and Power-ups adds special items.'],
    ['#goal [aria-pressed=true]', 'Spielziel', 'Spielt ums Überleben, um die meisten Punkte oder als Team Blau gegen Rot.', 'Objective', 'Play for survival, the highest score or a team victory as Blue or Red.'],
    ['#wins', 'Gewinnrunden', 'Wer zuerst so viele Runden gewinnt, holt die Partie.', 'Wins needed', 'Win this many rounds first to take the match.'],
    ['#speed', 'Starttempo', 'Je höher die Stufe, desto schneller fallen die ersten Steine.', 'Starting speed', 'Higher levels make the first pieces fall faster.'],
    ['#strength', 'Störreihen', 'Der Faktor vervielfacht die Störreihen pro Angriff auf höchstens zehn.', 'Garbage lines', 'The multiplier increases the number of garbage lines per attack, up to ten.'],
    ['#same', 'Gleiche Folge', 'Alle bekommen die Steine in derselben Reihenfolge, bis ein Angriff sie verändert.', 'Same sequence', 'Everyone gets the same piece sequence unless an attack changes it.'],
    ['#extra', 'Extraformen', 'Zu je sieben normalen Steinen kommt eine zufällige Sonderform.', 'Extra shapes', 'Each set of seven regular pieces gets one random special shape.'],
    ['#chain', 'Kettenreaktion', 'Nach dem Abräumen fallen einzelne Quadrate in Lücken und können weitere Reihen schließen.', 'Chain reactions', 'After a clear, individual blocks fall into gaps and can complete more rows.'],
    ['#sudden', 'Sudden Death', 'Nach Ablauf der Uhr steigt der Boden alle drei Sekunden, außer bei Score Attack.', 'Sudden Death', 'When time runs out the floor rises every three seconds, except in Score Attack.'],
    ['#chaos', 'Chaosmodus', 'Alle 30 bis 60 Sekunden ein ausgewähltes Ereignis für alle mit 5 Sekunden Vorwarnung. Ohne Auswahl finden keine Ereignisse statt.', 'Chaos mode', 'One selected event every 30 to 60 seconds with a five-second warning. No events occur if none are selected.'],
    ...chaosOptions.map(({key,name,hint,english,explanation})=>['#'+key,name,hint,english,explanation]),
    ['#feverMode', 'Fever', 'Räume mit drei Steinen in Folge jeweils mindestens eine Reihe ab. Dann zählen deine Spielpunkte 10 Sekunden lang doppelt.', 'Fever', 'Clear at least one line with each of three consecutive pieces to earn double points for 10 seconds.'],
    ['#comeback', 'Comeback', 'Erreicht dein Stapel die obersten fünf Reihen, hast du einmal pro Runde 5 Sekunden, um zwei Reihen abzuräumen. Gelingt das, verschwinden zusätzlich die beiden untersten spielbaren Reihen.', 'Comeback', 'Once per round, when your stack reaches the top five rows, clear two lines within 5 seconds to remove the bottom two playable rows as well.'],
    ['#finale', 'Finale', 'Die letzten beiden Gegner spielen auf gleich großen Feldern mit Finalmusik. Ab drei Startspielern steigt nach 45 Sekunden im Finale der Boden, außer bei Score Attack. Ein kürzeres Zeitlimit hat Vorrang.', 'Finale', 'The last two opponents play on equal-sized boards with finale music. With three or more starting players, the floor rises after 45 seconds in the finale, except in Score Attack. A shorter time limit takes priority.'],
    ['#roster .mine ~ select.handicap', 'Dein Handicap', 'Jede Stufe füllt zu Beginn eine Reihe bis auf eine Lücke, bei null bleibt das Feld leer.', 'Your handicap', 'Each level adds one starting row with a gap, while zero leaves your board empty.'],
    ['#auto', 'Auto-Handicap', 'Nach einem Sieg startest du mit einer Reihe mehr, nach einer Niederlage mit einer weniger.', 'Auto handicap', 'Start with one extra row after a win or one fewer after a loss.'],
    ['#roster .mine ~ select[data-team]', 'Dein Team', 'Im Team Battle teilt der Host die Plätze auf Blau und Rot auf.', 'Your team', 'In Team Battle the host assigns players to Blue and Red.'],
    ['#arenaName', 'Arena', 'Die Arena bestimmt die Kulisse und Musik für alle.', 'Arena', 'The arena sets the scenery and music for everyone.']
  ],
  cableclash: [
    ['#duration', 'Rundendauer', 'Nach dieser Zeit wertet das Spiel alle Kabel gleichzeitig aus.', 'Round length', 'When time runs out, all cables are scored at once.'],
    ['#mode', 'Spielmodus', 'Endlänge, gesammelte Glieder oder beides mit dreifacher Endlänge.', 'Mode', 'Final length, links collected, or links collected plus triple final length.'],
    ['#maps label:has(:checked)', 'Arena', 'Wähle eine von sechs Arenen. Danach kannst du Ränder, Tunnel und Hindernisse anpassen.', 'Arena', 'Pick one of six arenas, then adjust edges, tunnels and obstacles.'],
    ['#powers', 'Power-ups', 'Magnet, Firewall, Ghost Mode, Netzwerk-Lag und Overclock wirken beim Einsammeln.', 'Power-ups', 'Collect Magnet, Firewall, Ghost Mode, Network Lag and Overclock to activate them.'],
    ['#events', 'Ereignisse', 'Zwei oder drei angekündigte Ereignisse pro Runde, zum Schluss System Overload.', 'Events', 'Two or three announced events per round, ending in System Overload.'],
    ['#retain', '25 % Restlänge', 'Starte nach einem Crash mit einem Viertel deiner Länge, mindestens vier Gliedern.', 'Keep 25%', 'After a crash, keep a quarter of your length, with at least four links.'],
    ['#speed', 'Tempo', 'Je schneller die Kabel fahren, desto weniger Zeit bleibt zum Abbiegen.', 'Speed', 'Faster cables give you less time to turn.'],
    ['#wrap', 'Offene Ränder', 'Fährst du über den Rand, kommst du auf der anderen Seite wieder rein.', 'Open edges', 'Cross an edge to reappear on the opposite side.'],
    ['#tunnels', 'Tunnel', 'Gleichfarbige Öffnungen sind verbunden. Die Fahrtrichtung bleibt gleich.', 'Tunnels', 'Matching colors link two spots without changing your direction.'],
    ['#obstacles', 'Hindernisse', 'Orange gestreifte Blöcke versperren den Weg und lassen dich bei Kontakt crashen.', 'Obstacles', 'Orange striped blocks get in your way and cause a crash on contact.']
  ],
  castle: [
    ['#settings [data-key=mode]', 'Spielmodus', 'Verteidigt eine gemeinsame Burg, jeder seine eigene oder eine Burg pro Team.', 'Mode', 'Defend a shared castle, your own castle or one castle per team.'],
    ['#settings [data-key=layout]', 'Karte', 'Die Karte legt Wege, Brücken und Engstellen für die Gegner fest.', 'Map', 'The map sets the routes, bridges and chokepoints enemies use.'],
    ['#settings [data-key=waves]', 'Wellen', 'Wählt eine feste Zahl von Wellen oder kämpft endlos bis zum Fall der letzten Burg.', 'Waves', 'Choose a set number of waves or play Endless until the last castle falls.'],
    ['#settings [data-key=difficulty]', 'Schwierigkeit', 'Höhere Stufen schicken mehr Gegner mit mehr Leben und stärkeren Angriffen.', 'Difficulty', 'Higher levels send more enemies with more health and stronger attacks.'],
    ['#roster [aria-pressed=true] b', 'Dein Held', 'Jeder Held hat eigene Werte und Fähigkeiten für Angriff, Schutz oder Heilung.', 'Your hero', 'Each hero has distinct stats and abilities for attacking, protecting or healing.'],
    ['#settings [data-key=wait]', 'Vorbereitung in Sekunden', 'So viel Zeit bleibt vor der ersten Welle, um deinen Helden in Stellung zu bringen.', 'Preparation in seconds', 'This gives you time to position your hero before the first wave.'],
    ['#settings [data-key=finale]', 'Endphase', 'Nach der letzten Welle folgt die Burgwertung, ein Endgegner oder ein immer stärkerer Gegnerstrom.', 'Final phase', 'The final wave leads to castle scoring, a final boss or an endless rush of tougher enemies.'],
    ['#settings [data-key=boss]', 'Boss-Abstand', 'Bei fünf erscheint alle fünf Wellen ein Boss, sofern keine Bonusjagd ansteht.', 'Boss interval', 'A setting of five brings a boss every five waves unless a bonus hunt takes its place.'],
    ['#settings [data-key=base]', 'Burgleben', 'Jede Burg startet mit diesen Lebenspunkten und fällt bei null.', 'Castle health', 'Each castle starts with this much health and falls at zero.'],
    ['#settings [data-key=gate]', 'Torregel', 'Bei Belagerung greifen Gegner das Tor an, bei Durchbruch kosten sie sofort Burgleben und verschwinden.', 'Gate rule', 'In Siege enemies attack the gate, while in Breach they damage the castle once and disappear.'],
    ['#settings [data-key=fog]', 'Kriegsnebel', 'Mit Nebel seht ihr nur den Bereich, den eure Helden und Gebäude aufdecken.', 'Fog of war', 'With fog enabled you only see areas revealed by your heroes and buildings.'],
    ['#settings [data-key=gold]', 'Gold in Prozent', 'Bei 200 % bringen Abschüsse und Minen doppelt so viel Gold.', 'Gold percentage', 'At 200% kills and mines yield twice as much gold.'],
    ['#settings [data-key=xp]', 'Erfahrung in Prozent', 'Bei 200 % verdienen lebende Helden pro Gegner doppelt so viel Erfahrung.', 'Experience percentage', 'At 200% living heroes earn twice the experience per enemy defeated.'],
    ['#settings [data-key=speed]', 'Bautempo in Prozent', 'Bei 200 % dauern Bau, Ausbau und Forschung halb so lange, bei 50 % doppelt so lange.', 'Build speed percentage', 'Building, upgrades and research take half as long at 200% and twice as long at 50%.'],
    ['#settings [data-key=land]', 'Landschaft', 'Die Landschaft ändert das Aussehen der Karte, die Wege und Bauplätze bleiben gleich.', 'Scenery', 'Scenery changes how the map looks while routes and building sites stay the same.'],
    ['#settings [data-key=gore]', 'Gore', 'Höhere Stufen zeigen mehr Blut und Trümmer, wenn Gegner fallen.', 'Gore', 'Higher levels show more blood and debris when enemies fall.'],
    ['', 'Aufstellung', 'Im Teamkampf teilt der Host die Helden unter Aufstellung den Burgen zu.', 'Line-up', 'In team mode the host uses the line-up to assign heroes to castles.']
  ],
  dagebaem: [
    ['#settings [data-mode][aria-pressed=true]', 'Spielmodus', 'Kämpf für dich oder in automatisch verteilten Teams mit zwei, drei oder vier Kämpfern.', 'Mode', 'Fight solo or in automatically assigned teams of two, three or four.'],
    ['#settings [data-size][aria-pressed=true]', 'Arenagröße', 'Kleine Arenen erzwingen Nahkämpfe, große lassen mehr Platz zum Ausweichen.', 'Arena size', 'Small arenas force close combat and larger ones give you room to dodge.'],
    ['#combatantCount', 'Kämpfer im Ring', 'Wählt die Anzahl der Kämpfer, freie Teamplätze übernehmen Bots.', 'Fighter count', 'Choose how many fighters enter the ring, with bots filling empty team slots.'],
    ['#selectedName', 'Dein Kämpfer', 'Jeder Kämpfer hat einen eigenen Spezialangriff und andere Werte für Kraft, Tempo und Reichweite.', 'Your fighter', 'Each fighter has a unique special attack and different power, speed and reach.']
  ],
  galaxy: [
    ['#settings label:nth-child(3) select', 'Spielzeit', 'Die Uhr läuft beim Wiedereinstieg weiter, im Endlosmodus beendet der Host die Runde.', 'Time limit', 'The clock keeps ticking during respawns and the host ends the round in Endless.'],
    ['#settings label:nth-child(1) select', 'Modus', 'Je nach Modus zählen Punkte, Flugstrecke, besiegte Bosse oder das Teamergebnis.', 'Mode', 'Compete for points, distance, boss kills or the best team score.'],
    ['#settings label:nth-child(2) select', 'Startsektor', 'Alle starten im selben Sektor mit dem dazugehörigen Endboss.', 'Starting sector', 'Everyone starts in the same sector and faces its boss.'],
    ['#ships [aria-pressed=true] b', 'Dein Jäger', 'Jedes Schiff hat eine eigene Spezialwaffe, Energie und Fluggeschwindigkeit.', 'Your fighter', 'Ships differ in their special weapons, energy and flight speed.'],
    ['#settings label:nth-child(4) select', 'Wiedereinstieg', 'So viele Sekunden wartest du nach einem Abschuss, bevor du mit voller Energie zurückkehrst.', 'Respawn delay', 'After getting shot down, wait this many seconds to return with full energy.'],
    ['#settings label:nth-child(5) select', 'Gegner', 'Auf höheren Stufen feuern die Gegner im Sektor häufiger und ihre Schüsse fliegen schneller.', 'Enemies', 'At higher levels enemies fire more often and their shots travel faster.'],
    ['#settings label:nth-child(6) select', 'Aufholhilfe', 'Wähle bessere Beute bei Rückstand, mehr Sabotage gegen die Spitze oder beides.', 'Catch-up help', 'Choose better loot for trailing pilots, more sabotage against leaders or both.'],
    ['', 'Teams', 'Im Team Battle verteilt der Host die Piloten auf Blau und Rot und jedes Team sammelt gemeinsam Punkte.', 'Teams', 'In Team Battle the host assigns pilots to Blue and Red and each team shares its score.']
  ],
  galopp: []
}
