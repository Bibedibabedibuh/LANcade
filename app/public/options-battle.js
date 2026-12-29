export const battleOptions = {
  panic: [
    ['#modes button[aria-pressed=true]', 'Spielmodus', 'Spielt auf Punkte oder ums Überleben und probiert solo auch Endless oder Training aus.', 'Game mode', 'Play for points or survival, or try Endless and Training solo.'],
    ['#speedRow:not([hidden]) #speed', 'Starttempo', 'Je höher die Stufe, desto schneller schieben sich die ersten Reihen nach oben.', 'Starting speed', 'Higher levels make the first rows rise faster.'],
    ['#gameLevel', 'Spielstufe', 'Höhere Stufen lassen dir weniger Zeit für Ketten, auf Schwer kommt eine sechste Farbe dazu.', 'Difficulty', 'Higher levels give you less time for chains and Hard adds a sixth color.']
  ],
  rohrkrepierer: [
    ['#variant', 'Spielmodus', 'Spielt auf Punkte, mit drei Leben, in Teams oder mit einer gemeinsamen Zufallswaffe.', 'Game mode', 'Play for points, with three lives, in teams or with a shared random weapon.'],
    ['#teamField:not([hidden]) #teams', 'Teams', 'Prüft unter Spieler, wer in welchem Team startet. Bei ungleichen Teams kann der Host die Aufstellung vor dem Start anpassen.', 'Teams', 'Check the lineup under Players. The host can adjust uneven teams before the round starts.'],
    ['#tiebreak', 'Sudden Death', 'Bei Gleichstand kämpfen die Führenden bis zu 30 Sekunden mit 40 HP und Standardkanonen weiter.', 'Sudden Death', 'Tied leaders play up to 30 more seconds with 40 HP and standard cannons.'],
    ['#duration', 'Rundendauer', 'Ihr habt zwei bis fünf Minuten, um mit Abschüssen und Vorlagen zu punkten.', 'Round length', 'You have two to five minutes to score kills and assists.'],
    ['#map', 'Schauplatz', 'Derselbe Schuss reißt auf Eisbruch die größten Krater und auf Glutstrom die kleinsten.', 'Map', 'The same shot leaves the biggest craters on Icebreaker and the smallest on Ember Flow.'],
    ['#wind', 'Wind', 'Wählt die maximale Stärke. Der Wind bleibt die ganze Runde gleich. Der Windsack zeigt die Richtung.', 'Wind', 'Choose the maximum strength. The wind stays constant throughout the round. The windsock shows its direction.'],
    ['#bounty', 'Kopfgeld', 'Ab sechs Punkten Vorsprung bringt der Abschuss des führenden Panzers zwei Extrapunkte.', 'Bounty', 'Take out a leader who is ahead by at least six points to earn two bonus points.']
  ],
  rtminigolf: [
    ['#tour', 'Kurs', 'Wählt ein einzelnes Loch, eine kurze Runde mit drei oder einen Kurs mit neun Bahnen.', 'Course', 'Pick a single hole, a quick three-hole round or a full nine-hole course.'],
    ['#scoreMode', 'Wertung', 'Es gewinnen die wenigsten Schläge oder die kürzeste Gesamtzeit aller Bahnen.', 'Scoring', 'The fewest strokes or shortest total time across all holes wins.'],
    ['#seconds', 'Zeit pro Bahn', 'Für jedes Loch habt ihr 60, 80 oder 100 Sekunden.', 'Time per hole', 'You get 60, 80 or 100 seconds for each hole.'],
    ['#contacts', 'Ballkontakte', 'Mit Kontakt stoßt ihr andere Bälle weg, ohne Kontakt rollt ihr durch sie hindurch.', 'Ball collisions', 'Turn collisions on to knock other balls away or off to roll right through them.']
  ],
  tauziehen: [],
  thronewars: [
    ['#size','Plätze','Freie Plätze werden von Bots übernommen.','Slots','Bots fill empty seats.'],
    ['#land','Grafikset','Die Landschaft verändert nur die Darstellung.','Theme','Terrain changes the appearance only.'],
    ['#grouped','Verteilung','Verbündete Burgen starten nebeneinander oder zufällig verteilt.','Placement','Allied castles start together or at random.'],
    ['#teams','Zuordnung','Lege unter Regeln eine Aufteilung fest und passe die Plätze unter Spieler an. Eine Burg gehört zu genau einem Team.','Teams','Apply a preset, then assign each player a faction, team and castle.'],
    ['#speed','Tempo','Doppeltes Tempo beschleunigt auch den Wellentakt.','Speed','Double speed also speeds up waves.']
  ],
  toyboxtnt: [
    ['#mode', 'Spielmodus', 'Classic, Revenge mit Geistern ab drei Plätzen, Team TNT oder Hot Potato mit einer Wanderbombe.', 'Game mode', 'Classic, Revenge with ghosts for 3+ players, Team TNT or Hot Potato with one shared bomb.'],
    ['#switches', 'Weichen', 'Ab vier Spielern könnt ihr auf eine Weiche treten, um Druckwellen umzulenken.', 'Switches', 'With four or more players, step on a switch to redirect blasts.']
  ],
  triggerfriends: [
    ['#friendlyFire','Friendly Fire','Teammitglieder können einander verletzen. Teamabschüsse bringen keine Punkte oder Prämien.','Friendly Fire','Teammates can damage one another. Team kills grant no points or rewards.'],
    ["#winTarget","Rundensiege","So viele Runden muss ein Team zum Matchsieg gewinnen.","Wins required","Rounds required for victory."],
    ["#roundTime","Einsatzdauer","Nach Ablauf gewinnen in DE die CTs ohne aktive Bombe, in CS die Terroristen.","Round time","When time runs out CT win in DE before planting, T win in CS."],
    ["#buyTime","Kaufzeit","Vor jeder Runde steht das Kaufmenü zur Verfügung.","Buy time","Shop before each round."],
    ["#switchAt","Seitenwechsel","Nach dieser Runde wechseln die Rollen. Teamwertung bleibt, Geld und Ausrüstung werden zurückgesetzt.","Switch sides","Swap roles once and reset equipment and money."],
    ["#fuse","Bombentimer","Zeit ab Platzierung bis zur Explosion.","Bomb timer","Countdown after planting."],
    ["#plantTime","Platzieren","So lange am Ziel stehen bleiben und E halten.","Plant time","Stand still and hold E at the site."],
    ["#defuseTime","Entschärfen","Ein Entschärfungskit halbiert die Dauer.","Defuse time","A kit halves this time."],
    ['#mode','Spielmodus','Spiele um Bombenplätze oder Geiseln, sammle Abschüsse oder überlebe.','Mode','Fight for bomb sites, rescue hostages or play arena and survival modes.'],
    ['#teams','Aufteilung','Spielt einzeln oder in zwei Teams. Der Host kann die Teams bei den Spielern ändern.','Teams','Play solo or in two teams. The host can assign teams in the player list.'],
    ['#waveDuration','Wellendauer','Nach jeder Welle wird die Horde stärker. Auto berücksichtigt alle aktiven Spieler und Bots beim Start.','Wave length','The horde grows stronger each wave. Auto counts active players and bots at the start.'],
    ['#zombieCount','Zombies pro Welle','Eine feste Zahl gilt für jede Welle. Auto zählt aktive Spieler und Bots beim Start und erhöht die Zahl pro Welle um 20 % des Startwerts.','Zombies per wave','A fixed number applies to each wave. Auto counts active players and bots at launch and adds 20% of the starting number per wave.'],
    ['#strength','Zombie-Stärke','Beeinflusst Lebenspunkte, Bissschaden und Tempo. 100 % entspricht der ursprünglichen Stärke.','Zombie strength','Adjusts health, bite damage and speed. 100% is the original strength.'],
    ['#lives','Leben pro Spieler','Nach dem letzten Leben schaust du bis zum Rundenende zu.','Lives per player','After losing your last life you watch until the end of the round.'],
    ['#duration','Rundendauer','Automatisch richtet sich die Spielzeit nach der Anzahl aktiver Spieler und Bots.','Round length','Automatic duration follows the number of active players and bots.'],
    ['#goal','Abschusslimit','Automatisch passt sich das Ziel an Dauer und Besetzung an. Ohne Limit zählt nur die Uhr.','Kill limit','Auto adapts to duration and player count. No limit ends the round on time alone.'],
    ['#layout','Waffenverteilung','Ändert die Waffen an den Fundorten.','Weapon placement','Changes the weapons at pickup locations.'],
    ['#arenaChoice', 'Karte', 'DE und CS bieten je fünf Karten. In den drei anderen Modi stehen alle zehn zur Wahl.', 'Map', 'DE and CS each have five maps. The other three modes offer all ten.']
  ]
}
