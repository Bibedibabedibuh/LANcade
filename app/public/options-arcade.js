import {chaosOptions} from './brickstorm/chaos-options.js'

// Current value in the setup pane, German label and hint, English label and hint.
// An empty selector means the controls have no single value in the pane.
export const arcadeOptions = {
  aimgott: [
    ['#mapChoices [aria-pressed=true]', 'Karte', 'Wählt den Schießstand oder spielt mit Zufall jede Runde auf einer anderen Karte.', 'Map', 'Pick one shooting range or choose Random for a different map each round.', {group:'field'}],
    ['#modeChoices [aria-pressed=true]:not(#openRules)', 'Spielmodus', 'Arcade bringt Extras, Chaos dazu Sabotage und Eskalation verdoppelt die Häufigkeit der Extras.', 'Mode', 'Arcade adds power-ups, Chaos adds sabotage and Escalation doubles the rate of extras.', {overview:true,group:'round'}],
    ['#ruleLimit', 'Rundenziel', 'Die Runde endet beim Zielwert oder nach drei Minuten.', 'Round target', 'Each round ends at the target score or after three minutes.', {group:'rules'}],
    ['#teams', 'Teammodus', 'CT und T sammeln jeweils gemeinsam Punkte und brauchen beide mindestens einen Schützen.', 'Team mode', 'CT and T each share a score and need at least one shooter per side.', {group:'teams'}],
    ['[data-side][aria-pressed=true]', 'Deine Seite', 'Als CT spielst du die Gewehrrunden mit der M4, als T mit der Kalaschnikow.', 'Your side', 'Use the M4 as CT or the Kalashnikov as T in the rifle rounds.', {group:'personal'}],
    ['#openRules', 'Eigene Regeln', 'Im eigenen Modus wählt der Host 1 bis 99 Punkte und regelt, welche Extras wie oft erscheinen.', 'Custom rules', 'In Custom mode the host sets a target of 1 to 99 points and chooses which extras appear and how often.', {group:'rules',modes:['custom']}]
  ],
  bugbusters: [
    ['#mode','Spielmodus','Sechs Wettkämpfe und drei Koop-Modi. Unter Hilfe stehen Ziel und Wertung der gewählten Variante.','Mode','Six competitive and three co-op modes. See Help for the selected objective and scoring.', {overview:true,group:'round'}],
    ['#bugs','Besatz','So viele Viren sitzen zu Beginn auf jeder Platine.','Viruses','Number of viruses on each board at the start.', {group:'round'}],
    ['#speed','Starttempo','Die Chips fallen alle 30 Sekunden etwas schneller.','Starting speed','Chips fall slightly faster every 30 seconds.', {group:'round'}],
    ['#seconds','Zeitlimit','Endlos schaltet das Zeitlimit aus. Virus Rush braucht eine feste Rundendauer. Im Sprint, Kurzschluss und bei Infektionsherden bleiben nach dem ersten Zielabschluss maximal zehn Sekunden.','Time limit','Endless disables the timer. Virus Rush needs a duration. Sprint, Short Circuit and Hotspots give up to ten seconds after the first finish.', {group:'rules'}],
    ['#four','4. Farbe · Giftgrün','Eine vierte Farbe mit Pluszeichen erschwert das Bilden von Reihen.','4th colour · Toxic green','Adds a fourth colour with a plus symbol, making matches harder.', {group:'rules'}],
    ['#repeat','Gleiches Feld bei Revanche','Für die direkte Revanche bleiben Viren, Ziele und Chipfolge gleich.','Same board on rematch','Keep viruses, targets and chip order for the next rematch.', {group:'field'}]
  ],
  brickstorm: [
    ['#minutes', 'Rundendauer', 'So lange läuft eine Runde vor einer möglichen Verlängerung.', 'Round length', 'This sets the time per round before any overtime.', {group:'round'}],
    ['#rules [aria-pressed=true]', 'Spielregeln', 'Klassisch spielt ihr ohne Angriffe, Battle schickt Störreihen und Power-ups bringt zusätzlich Extras.', 'Rules', 'Classic has no attacks, Battle sends garbage lines and Power-ups adds special items.', {overview:true,group:'round'}],
    ['#goal [aria-pressed=true]', 'Spielziel', 'Spielt ums Überleben, um die meisten Punkte oder als Team Blau gegen Rot.', 'Objective', 'Play for survival, the highest score or a team victory as Blue or Red.', {overview:true,group:'rules'}],
    ['#wins', 'Gewinnrunden', 'Wer zuerst so viele Runden gewinnt, holt die Partie.', 'Wins needed', 'Win this many rounds first to take the match.', {group:'rules'}],
    ['#speed', 'Starttempo', 'Je höher die Stufe, desto schneller fallen die ersten Steine.', 'Starting speed', 'Higher levels make the first pieces fall faster.', {group:'round'}],
    ['#strength', 'Störreihen', 'Der Faktor vervielfacht die Störreihen pro Angriff auf höchstens zehn.', 'Garbage lines', 'The multiplier increases the number of garbage lines per attack, up to ten.', {group:'rules'}],
    ['#same', 'Gleiche Folge', 'Alle bekommen die Steine in derselben Reihenfolge, bis ein Angriff sie verändert.', 'Same sequence', 'Everyone gets the same piece sequence unless an attack changes it.', {group:'rules'}],
    ['#extra', 'Extraformen', 'Zu je sieben normalen Steinen kommt eine zufällige Sonderform.', 'Extra shapes', 'Each set of seven regular pieces gets one random special shape.', {group:'extras'}],
    ['#chain', 'Kettenreaktion', 'Nach dem Abräumen fallen einzelne Quadrate in Lücken und können weitere Reihen schließen.', 'Chain reactions', 'After a clear, individual blocks fall into gaps and can complete more rows.', {group:'rules'}],
    ['#sudden', 'Sudden Death', 'Nach Ablauf der Uhr steigt der Boden alle drei Sekunden, außer bei Score Attack.', 'Sudden Death', 'When time runs out the floor rises every three seconds, except in Score Attack.', {group:'rules'}],
    ['#chaos', 'Chaosmodus', 'Erster Effekt nach 30 Sekunden, danach alle 30–60 Sekunden. Die Warnung kommt 5 Sekunden vorher. Ohne Auswahl passiert nichts.', 'Chaos mode', 'First event after 30 seconds, then every 30–60 seconds. A warning appears 5 seconds ahead. No selection means no events.', {group:'extras'}],
    ...chaosOptions.map(({key,name,hint,english,explanation})=>['#'+key,name,hint,english,explanation, {group:'extras'}]),
    ['#feverMode', 'Fever', 'Räume mit drei Steinen in Folge jeweils mindestens eine Reihe ab. Dann zählen deine Spielpunkte 10 Sekunden lang doppelt.', 'Fever', 'Clear at least one line with each of three consecutive pieces to earn double points for 10 seconds.', {group:'extras'}],
    ['#comeback', 'Comeback', 'Erreicht dein Stapel die obersten fünf Reihen, hast du einmal pro Runde 5 Sekunden, um zwei Reihen abzuräumen. Gelingt das, verschwinden zusätzlich die beiden untersten spielbaren Reihen.', 'Comeback', 'Once per round, when your stack reaches the top five rows, clear two lines within 5 seconds to remove the bottom two playable rows as well.', {group:'extras'}],
    ['#finale', 'Finale', 'Die letzten beiden Gegner spielen auf gleich großen Feldern mit Finalmusik. Ab drei Startspielern steigt nach 45 Sekunden im Finale der Boden, außer bei Score Attack. Ein kürzeres Zeitlimit hat Vorrang.', 'Finale', 'The last two opponents play on equal-sized boards with finale music. With three or more starting players, the floor rises after 45 seconds in the finale, except in Score Attack. A shorter time limit takes priority.', {group:'rules'}],
    ['#roster .mine ~ select.handicap', 'Dein Handicap', 'Jede Stufe füllt zu Beginn eine Reihe bis auf eine Lücke, bei null bleibt das Feld leer.', 'Your handicap', 'Each level adds one starting row with a gap, while zero leaves your board empty.', {group:'personal'}],
    ['#auto', 'Auto-Handicap', 'Nach einem Sieg startest du mit einer Reihe mehr, nach einer Niederlage mit einer weniger.', 'Auto handicap', 'Start with one extra row after a win or one fewer after a loss.', {group:'rules'}],
    ['#roster .mine ~ select[data-team]', 'Dein Team', 'Im Team Battle teilt der Host die Plätze auf Blau und Rot auf.', 'Your team', 'In Team Battle the host assigns players to Blue and Red.', {group:'teams'}],
    ['#scenes button[aria-pressed=true]', 'Arena', 'Die Arena bestimmt die Kulisse und Musik für alle.', 'Arena', 'The arena sets the scenery and music for everyone.', {group:'field'}]
  ],
  cableclash: [
    ['#cableStyle', 'Kabeldesign', 'Wähle die Oberfläche deines Kabels. Alle Mitspieler sehen das Muster.', 'Cable design', 'Choose the pattern everyone sees on your cable.', {group:'personal'}],
    ['#plugStyle', 'Steckerdesign', 'Wähle den Stecker an der Spitze deines Kabels. Seine Trefferfläche bleibt gleich.', 'Plug design', 'Pick the plug at the head of your cable. Its hitbox stays the same.', {group:'personal'}],
    ['#highlight', 'Eigenes Kabel hervorheben', 'Eine leuchtende oder pulsierende Kontur hilft dir, dein Kabel zu verfolgen.', 'Highlight your cable', 'Use a glowing or pulsing outline to track your cable.', {group:'personal'}],
    ['#nameTags', 'Spielernamen anzeigen', 'Zeige Namen neben den Steckern, wenn dort Platz ist. Die Rangliste bleibt sichtbar.', 'Show player names', 'Show names beside plugs when there is room. The leaderboard stays visible.', {group:'personal'}],
    ['#gridStyle', 'Spielfeldraster', 'Ändere den Kontrast der Rasterlinien oder blende das Raster aus. Die Durchgänge bleiben markiert.', 'Board grid', 'Adjust the contrast or hide the grid. Edge openings stay marked.', {group:'personal'}],
    ['#duration', 'Rundendauer', 'Nach dieser Zeit wertet das Spiel alle Kabel gleichzeitig aus.', 'Round length', 'When time runs out, all cables are scored at once.',{group:'round',modes:["length","combined","collected"]}],
    ['#mode', 'Siegbedingung', 'Wähle Endlänge, gesammelte Glieder, die Kombination oder Last Cable Working.', 'Win condition', 'Choose final length, collected segments, a combination or Last Cable Working.', {overview:true,group:'rules'}],
    ['#lives', 'Leben pro Spieler', 'Alle Kabel starten mit gleich vielen Leben. Ohne Leben scheidest du aus.', 'Lives per player', 'Everyone starts with the same number of lives. Lose your last life and you’re out.',{group:'rules',modes:["lms"]}],
    ['#maps label:has(:checked)', 'Arena', 'Wähle Classic, Infinity, Serverroom oder The Maze. Die Regeln gelten für jede Arena.', 'Arena', 'Choose Classic, Infinity, Serverroom or The Maze. The rules work in every arena.', {group:'field'}],
    ['#powers', 'Power-ups', 'Magnet, Firewall, Ghost Mode, Netzwerk-Lag und Overclock wirken beim Einsammeln.', 'Power-ups', 'Collect Magnet, Firewall, Ghost Mode, Network Lag and Overclock to activate them.', {group:'extras'}],
    ['#events', 'Ereignisse', 'Zwei oder drei angekündigte Ereignisse pro Runde, zum Schluss System Overload.', 'Events', 'Two or three announced events per round, ending in System Overload.', {group:'extras'}],
    ['#retain', '25 % Restlänge', 'Starte nach einem Crash mit einem Viertel deiner Länge, mindestens vier Gliedern.', 'Keep 25%', 'After a crash, keep a quarter of your length, with at least four links.', {group:'rules'}],
    ['#speed', 'Tempo', 'Je schneller die Kabel fahren, desto weniger Zeit bleibt zum Abbiegen.', 'Speed', 'Faster cables give you less time to turn.', {group:'round'}],
    ['#wrap', 'Offene Ränder', 'Markierte Durchgänge sind jeweils eine Kachel breit und führen zur gegenüberliegenden Seite.', 'Open edges', 'Each marked passage is one tile wide and takes you to the opposite edge.', {group:'field'}],
    ['#tunnels', 'Wormholes', 'Gleichfarbige Portale verbinden zwei Felder. Die Fahrtrichtung bleibt gleich.', 'Wormholes', 'Matching portals link two tiles without changing your direction.', {group:'field'}],
    ['#obstacles', 'Hindernisse', 'Orange gestreifte Blöcke versperren den Weg und lassen dich bei Kontakt crashen.', 'Obstacles', 'Orange striped blocks get in your way and cause a crash on contact.', {group:'field'}]
  ],
  castle: [
    ['select[data-key=mode]', 'Spielmodus', 'Verteidigt eine gemeinsame Burg, jeder seine eigene oder eine Burg pro Team.', 'Mode', 'Defend a shared castle, your own castle or one castle per team.', {overview:true,group:'round'}],
    ['select[data-key=layout]', 'Karte', 'Die Karte legt Wege, Brücken und Engstellen für die Gegner fest.', 'Map', 'The map sets the routes, bridges and chokepoints enemies use.', {group:'field'}],
    ['select[data-key=waves]', 'Wellen', 'Wählt eine feste Zahl von Wellen oder kämpft endlos bis zum Fall der letzten Burg.', 'Waves', 'Choose a set number of waves or play Endless until the last castle falls.', {group:'round'}],
    ['select[data-key=difficulty]', 'Schwierigkeit', 'Höhere Stufen schicken mehr Gegner mit mehr Leben und stärkeren Angriffen.', 'Difficulty', 'Higher levels send more enemies with more health and stronger attacks.', {group:'round'}],
    ['#roster [aria-pressed=true] b', 'Dein Held', 'Jeder Held hat eigene Werte und Fähigkeiten für Angriff, Schutz oder Heilung.', 'Your hero', 'Each hero has distinct stats and abilities for attacking, protecting or healing.', {group:'personal'}],
    ['select[data-key=wait]', 'Vorbereitung in Sekunden', 'So viel Zeit bleibt vor der ersten Welle, um deinen Helden in Stellung zu bringen.', 'Preparation in seconds', 'This gives you time to position your hero before the first wave.', {group:'round'}],
    ['select[data-key=finale]', 'Endphase', 'Nach der letzten Welle folgt die Burgwertung, ein Endgegner oder ein immer stärkerer Gegnerstrom.', 'Final phase', 'The final wave leads to castle scoring, a final boss or an endless rush of tougher enemies.', {group:'rules'}],
    ['select[data-key=boss]', 'Boss-Abstand', 'Bei fünf erscheint alle fünf Wellen ein Boss, sofern keine Bonusjagd ansteht.', 'Boss interval', 'A setting of five brings a boss every five waves unless a bonus hunt takes its place.', {group:'rules'}],
    ['select[data-key=base]', 'Burgleben', 'Jede Burg startet mit diesen Lebenspunkten und fällt bei null.', 'Castle health', 'Each castle starts with this much health and falls at zero.', {group:'rules'}],
    ['select[data-key=gate]', 'Torregel', 'Bei Belagerung greifen Gegner das Tor an, bei Durchbruch kosten sie sofort Burgleben und verschwinden.', 'Gate rule', 'In Siege enemies attack the gate, while in Breach they damage the castle once and disappear.', {group:'rules'}],
    ['select[data-key=fog]', 'Kriegsnebel', 'Mit Nebel seht ihr nur den Bereich, den eure Helden und Gebäude aufdecken.', 'Fog of war', 'With fog enabled you only see areas revealed by your heroes and buildings.', {group:'field'}],
    ['select[data-key=gold]', 'Gold in Prozent', 'Bei 200 % bringen Abschüsse und Minen doppelt so viel Gold.', 'Gold percentage', 'At 200% kills and mines yield twice as much gold.', {group:'rules'}],
    ['select[data-key=xp]', 'Erfahrung in Prozent', 'Bei 200 % verdienen lebende Helden pro Gegner doppelt so viel Erfahrung.', 'Experience percentage', 'At 200% living heroes earn twice the experience per enemy defeated.', {group:'rules'}],
    ['select[data-key=speed]', 'Bautempo in Prozent', 'Bei 200 % dauern Bau, Ausbau und Forschung halb so lange, bei 50 % doppelt so lange.', 'Build speed percentage', 'Building, upgrades and research take half as long at 200% and twice as long at 50%.', {group:'rules'}],
    ['select[data-key=land]', 'Landschaft', 'Die Landschaft ändert das Aussehen der Karte, die Wege und Bauplätze bleiben gleich.', 'Scenery', 'Scenery changes how the map looks while routes and building sites stay the same.', {group:'field'}],
    ['select[data-key=gore]', 'Gore', 'Höhere Stufen zeigen mehr Blut und Trümmer, wenn Gegner fallen.', 'Gore', 'Higher levels show more blood and debris when enemies fall.', {group:'personal'}],
    ['', 'Aufstellung', 'Im Teamkampf teilt der Host die Helden unter Aufstellung den Burgen zu.', 'Line-up', 'In team mode the host uses the line-up to assign heroes to castles.', {group:'teams'}]
  ],
  dagebaem: [
    ['#settings [data-mode][aria-pressed=true]', 'Spielmodus', 'Kämpf für dich oder in automatisch verteilten Teams mit zwei, drei oder vier Kämpfern.', 'Mode', 'Fight solo or in automatically assigned teams of two, three or four.', {overview:true,group:'round'}],
    ['#settings [data-size][aria-pressed=true]', 'Arenagröße', 'Kleine Arenen erzwingen Nahkämpfe, große lassen mehr Platz zum Ausweichen.', 'Arena size', 'Small arenas force close combat and larger ones give you room to dodge.', {group:'field'}],
    ['#combatantCount', 'Kämpfer im Ring', 'Wählt die Anzahl der Kämpfer, freie Teamplätze übernehmen Bots.', 'Fighter count', 'Choose how many fighters enter the ring, with bots filling empty team slots.', {group:'teams'}],
    ['#selectedName', 'Dein Kämpfer', 'Jeder Kämpfer hat einen eigenen Spezialangriff und andere Werte für Kraft, Tempo und Reichweite.', 'Your fighter', 'Each fighter has a unique special attack and different power, speed and reach.', {group:'personal'}]
  ],
  galaxy: [
    ['select[data-option=minutes]', 'Spielzeit', 'Die Uhr läuft beim Wiedereinstieg weiter, im Endlosmodus beendet der Host die Runde.', 'Time limit', 'The clock keeps ticking during respawns and the host ends the round in Endless.', {group:'round'}],
    ['#modeChoices button', 'Modus', 'Je nach Modus zählen Punkte, Flugstrecke, besiegte Bosse oder das Teamergebnis.', 'Mode', 'Compete for points, distance, boss kills or the best team score.', {overview:true,group:'round'}],
    ['#sectorChoices button', 'Startsektor', 'Alle starten im selben Sektor mit dem dazugehörigen Endboss.', 'Starting sector', 'Everyone starts in the same sector and faces its boss.', {group:'field'}],
    ['#ships [aria-pressed=true] b', 'Dein Jäger', 'Jedes Schiff hat eine eigene Spezialwaffe, Energie und Fluggeschwindigkeit.', 'Your fighter', 'Ships differ in their special weapons, energy and flight speed.', {group:'personal'}],
    ['select[data-option=respawn]', 'Wiedereinstieg', 'So viele Sekunden wartest du nach einem Abschuss, bevor du mit voller Energie zurückkehrst.', 'Respawn delay', 'After getting shot down, wait this many seconds to return with full energy.', {group:'rules'}],
    ['select[data-option=difficulty]', 'Gegner', 'Auf höheren Stufen feuern die Gegner im Sektor häufiger und ihre Schüsse fliegen schneller.', 'Enemies', 'At higher levels enemies fire more often and their shots travel faster.', {group:'round'}],
    ['select[data-option=catchup]', 'Aufholhilfe', 'Wähle bessere Beute bei Rückstand, mehr Sabotage gegen die Spitze oder beides.', 'Catch-up help', 'Choose better loot for trailing pilots, more sabotage against leaders or both.', {group:'rules'}],
    ['', 'Teams', 'Im Team Battle verteilt der Host die Piloten auf Blau und Rot und jedes Team sammelt gemeinsam Punkte.', 'Teams', 'In Team Battle the host assigns pilots to Blue and Red and each team shares its score.', {group:'teams',modes:['team']}]
  ],
  galopp: [
    ['#course','Rennstrecke','Die Strecke legt Distanz, Takt, Hürden und Sonderregeln für alle fest.','Race track','The track sets distance, tempo, hurdles and special rules for everyone.', {group:'field'}],
    ['#riders select[data-style]','Reitstil','Wähle die Taktik pro Bot unabhängig von seiner Stärke. Abwechslung verteilt die Stile der Reihe nach.','Riding style','Choose each bot’s tactics independently of difficulty. Mixed assigns different styles in order.', {group:'teams'}]
  ]
}
