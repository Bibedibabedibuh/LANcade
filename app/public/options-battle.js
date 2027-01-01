export const battleOptions = {
  chaosconquer:[
    ['#battleMode','Spielmodus','Ab drei Plätzen allein oder in festen Teams mit eigenen Hauptquartieren.','Mode','With three or more seats play solo or in teams with individual bases.', {overview:true,group:'round'}],
    ['#teamCount','Teams','Die Aufstellung lässt sich in der Spielerliste ändern.','Teams','Adjust teams in the player list.', {group:'teams'}],
    ['#rotate','Startbuchten wechseln','In jeder Revanche rückt die Aufstellung eine Bucht weiter.','Rotate starts','Shift by one bay each round.', {group:'teams'}],
    ['#landscape','Kartentyp','Wähle die Landschaft von Stahlhafen. Wege und Deckung bleiben gleich.','Map type','Choose the landscape of Stahlhafen. Routes and cover stay the same.', {group:'field'}],
    ['#dayNight','Tag-Nacht-Wechsel','Alle vier Minuten wird es Nacht und wieder Tag. Ausgeschaltet bleibt es hell.','Day/night cycle','Day turns to night and back every four minutes. Turn off for constant daylight.', {group:'field'}],
    ['#weather','Wetter','Sandstürme in der Wüste, Regen im Grünen oder Schneefall im Winter wechseln sich mit klarem Wetter ab.','Weather','Sandstorms in the desert, rain in the forest or snowfall in winter alternate with clear weather.', {group:'field'}],
    ['#minutes','Dauer','Am Ende zählt die Mehrheit der Sektoren.','Duration','Control the most sectors at time limit.', {group:'round'}]],
  kronenkrawall:[
    ['#mode','Spielmodus','Bestimmt das Ziel und die Wertung.','Game mode','Select the objective and scoring rules.', {overview:true,group:'round'}],
    ['#minutes','Dauer','Passt Bauzeiten, Einkommen und Marschzeiten an.','Duration','Scales construction, income and travel times.', {group:'round'}],
    ['#theme','Landschaft','Bestimmt die Farben der Königreiche.','Landscape','Select the colour palette of the kingdoms.', {group:'field'}],
    ['#wealth','Startvorräte','Bestimmt die erste Lieferung von Sägewerk, Goldmine und Hof.','Stockpile','Scale the first delivery from your sawmill, mine and farm.', {group:'rules'}],
    ['#speed','Bautempo','Gilt auch für die Truppenausbildung.','Build speed','Also changes recruitment speed.', {group:'round'}],
    ['#protect','Startschutz','Schützt zunächst nur Heimatburgen.','Truce','Temporarily protects home keeps only.', {group:'rules'}],
    ['#magic','Magie','Erlaubt Zauber auf umkämpften Feldern.','Magic','Cast spells on contested tiles.', {group:'extras'}],
    ['#heroes','Helden','Jeder wählt eine aktive Fähigkeit.','Heroes','Choose a personal active ability.', {group:'extras'}],
    ['#assist','Starthilfe','Gibt nach dem Wiederaufbau zusätzliche Vorräte.','Recovery','Grant extra supplies on rebuilding.', {group:'rules'}],
    ['#events','Weltereignisse','Zeitweilige Boni gelten für alle Reiche.','World events','Temporary bonuses affect all kingdoms.', {group:'extras'}]
  ],
  panic: [
    ['#modes button[aria-pressed=true]', 'Spielmodus', 'Spielt auf Punkte oder ums Überleben und probiert solo auch Endless oder Training aus.', 'Game mode', 'Play for points or survival, or try Endless and Training solo.', {overview:true,group:'round'}],
    ['#speedRow:not([hidden]) #speed', 'Starttempo', 'Je höher die Stufe, desto schneller schieben sich die ersten Reihen nach oben.', 'Starting speed', 'Higher levels make the first rows rise faster.',{live:'#pace',group:'round',modes:["time","endless","royale"]}],
    ['#gameLevel', 'Spielstufe', 'Höhere Stufen lassen dir weniger Zeit für Ketten, auf Schwer kommt eine sechste Farbe dazu.', 'Difficulty', 'Higher levels give you less time for chains and Hard adds a sixth color.', {live:'#levelInfo',group:'round'}]
  ],
  rohrkrepierer: [
    ['#combat','Kampfablauf','Schießt gleichzeitig oder reihum. Beide Abläufe funktionieren mit jedem Spielmodus.','Combat format','Fire together or take turns in any game mode.',{group:'round'}],
    ['#turnPreset','Voreinstellung','Tactical bietet einen Schuss, Chaos zwei und Blitz zehn Sekunden. Eigene Änderungen werden als individuell angezeigt.','Preset','Tactical gives one shot, Chaos two and Blitz ten seconds. Changing a rule produces a custom setup.',{group:'round'}],
    ['#turnRounds','Rundenlimit','Nach dieser Zahl vollständiger Runden zählt die Punktzahl. Im Überlebensmodus zählt der letzte Panzer.','Round limit','Score decides after this many complete rounds. In survival the last tank wins.',{group:'round'}],
    ['#turnTime','Zugzeit','Automatisch gibt je nach Spielerzahl 25, 20, 15 oder 10 Sekunden. Während Geschosse fliegen, pausiert die Uhr.','Turn timer','Automatic gives 25, 20, 15 or 10 seconds depending on player count. The clock pauses during shots.',{group:'round'}],
    ['#turnShots','Schüsse pro Zug','Alle Schüsse eines Zugs teilen sich die Zugzeit. Teleport zählt separat.','Shots per turn','Shots share a single turn timer. Teleport is a free action.',{group:'rules'}],
    ['#turnDrive','Fahrstrecke','Die Strecke gilt für den gesamten Zug und zählt in Panzerlängen. Vorwärts und rückwärts verbrauchen dasselbe Budget.','Driving range','The range covers the whole turn in tank lengths. Both driving directions use the same allowance.',{group:'rules'}],
    ['#turnEscape','Fluchtphase','Nach dem letzten Schuss darfst du in dieser Zeit noch eine Panzerlänge fahren.','Retreat','After the final shot you have this long to drive one extra tank length.',{group:'rules'}],
    ['#turnWind','Windwechsel','Wähle Windstille, gleichbleibenden Wind oder eine neue Brise pro vollständiger Runde.','Wind pattern','Choose calm, constant wind or a new breeze every full round.',{group:'rules'}],
    ['#turnDrops','Paketmenge','Pakete landen zu Rundenbeginn. Ab Runde vier kommen mehr, ab Runde sieben auch goldene.','Supply drops','Drops arrive at the start of each round. Extra crates appear from round four and gold crates from round seven.',{group:'rules'}],
    ['#turnFlood','Flut ab Runde','Ab dieser Runde steigt die Flut. Panzer im Wasser verlieren am Rundenende 35 Lebenspunkte.','Flood from round','The flood rises from this round onward. Submerged tanks lose 35 HP at the end of the round.',{group:'rules'}],
    ['#turnPlan','Zugvorbereitung','Bereite während fremder Züge Winkel, Stärke, Waffe und Teleportziel privat vor.','Plan ahead','Privately prepare your aim, power, weapon and teleport destination between turns.',{group:'rules'}],
    ['#turnSlow','Trefferzeitlupe','Starke Treffer und Abschüsse laufen kurz für alle langsamer ab.','Impact slow motion','Heavy hits and knockouts briefly slow down for everyone.',{group:'rules'}],
    ['#variant', 'Spielmodus', 'Spielt auf Punkte, mit drei Leben, in Teams oder mit einer gemeinsamen Zufallswaffe.', 'Game mode', 'Play for points, with three lives, in teams or with a shared random weapon.', {overview:true,group:'round'}],
    ['#teamField:not([hidden]) #teams', 'Teams', 'Prüft unter Spieler, wer in welchem Team startet. Bei ungleichen Teams kann der Host die Aufstellung vor dem Start anpassen.', 'Teams', 'Check the lineup under Players. The host can adjust uneven teams before the round starts.',{group:'teams',modes:["2"]}],
    ['#tiebreak', 'Sudden Death', 'Bei Gleichstand kämpfen die Führenden bis zu 30 Sekunden mit 40 HP und Standardkanonen weiter.', 'Sudden Death', 'Tied leaders play up to 30 more seconds with 40 HP and standard cannons.', {group:'rules'}],
    ['#duration', 'Rundendauer', 'Ihr habt zwei bis fünf Minuten, um mit Abschüssen und Vorlagen zu punkten.', 'Round length', 'You have two to five minutes to score kills and assists.', {group:'round'}],
    ['#map', 'Schauplatz', 'Derselbe Schuss reißt auf Eisbruch die größten Krater und auf Glutstrom die kleinsten.', 'Map', 'The same shot leaves the biggest craters on Icebreaker and the smallest on Ember Flow.', {group:'field'}],
    ['#wind', 'Wind', 'Wählt die maximale Stärke. Der Windsack zeigt die Richtung.', 'Wind', 'Choose the maximum strength. The windsock shows its direction.', {group:'field'}],
    ['#bounty', 'Kopfgeld', 'Ab sechs Punkten Vorsprung bringt der Abschuss des führenden Panzers zwei Extrapunkte.', 'Bounty', 'Take out a leader who is ahead by at least six points to earn two bonus points.', {group:'rules'}]
  ],
  rtminigolf: [
    ['#tour', 'Kurs', 'Wähle einen Kurs mit 14 Löchern oder spiele im Marathon alle 42 Löcher.', 'Course', 'Choose a 14-hole course or play all 42 holes in the marathon.', {group:'field'}],
    ['#scoreMode', 'Wertung', 'Es gewinnen die wenigsten Schläge oder die kürzeste Gesamtzeit aller Bahnen.', 'Scoring', 'The fewest strokes or shortest total time across all holes wins.', {overview:true,group:'rules'}],
    ['#seconds', 'Zeit pro Bahn', 'Für jedes Loch habt ihr 60, 80 oder 100 Sekunden.', 'Time per hole', 'You get 60, 80 or 100 seconds for each hole.', {group:'round'}],
    ['#contacts', 'Ballkontakte', 'Mit Kontakt stoßt ihr andere Bälle weg, ohne Kontakt rollt ihr durch sie hindurch.', 'Ball collisions', 'Turn collisions on to knock other balls away or off to roll right through them.', {group:'rules'}]
  ],
  tauziehen: [],
  toyboxtnt: [
    ['#mode', 'Spielmodus', 'Classic, Revenge mit Geistern ab drei Plätzen, Team TNT oder Hot Potato mit einer Wanderbombe.', 'Game mode', 'Classic, Revenge with ghosts for 3+ players, Team TNT or Hot Potato with one shared bomb.', {overview:true,group:'round'}],
    ['#switches', 'Weichen', 'Ab vier Spielern könnt ihr auf eine Weiche treten, um Druckwellen umzulenken.', 'Switches', 'With four or more players, step on a switch to redirect blasts.',{group:'field',modes:["classic","revenge","team"]}]
  ],
  triggerfriends: [
    ['#friendlyFire','Friendly Fire','Teammitglieder können einander verletzen. Teamabschüsse bringen keine Punkte oder Prämien.','Friendly Fire','Teammates can damage one another. Team kills grant no points or rewards.',{group:'teams'}],
    ["#winTarget","Rundensiege","So viele Runden muss ein Team zum Matchsieg gewinnen.","Wins required","Rounds required for victory.",{group:'rules',modes:["3","4"]}],
    ["#roundTime","Einsatzdauer","Nach Ablauf gewinnen in DE die CTs ohne aktive Bombe, in CS die Terroristen.","Round time","When time runs out CT win in DE before planting, T win in CS.",{group:'round',modes:["3","4"]}],
    ["#buyTime","Kaufzeit","Vor jeder Runde steht das Kaufmenü zur Verfügung.","Buy time","Shop before each round.",{group:'round',modes:["3","4"]}],
    ["#switchAt","Seitenwechsel","Nach dieser Runde wechseln die Rollen. Teamwertung bleibt, Geld und Ausrüstung werden zurückgesetzt.","Switch sides","Swap roles once and reset equipment and money.",{group:'teams',modes:["3","4"]}],
    ["#fuse","Bombentimer","Zeit ab Platzierung bis zur Explosion.","Bomb timer","Countdown after planting.",{group:'rules',modes:["3"]}],
    ["#plantTime","Platzieren","Bleib am Ziel stehen und halte die Interaktion gedrückt.","Plant time","Stand still and hold interact at the site.",{group:'rules',modes:["3"]}],
    ["#defuseTime","Entschärfen","Ein Entschärfungskit halbiert die Dauer.","Defuse time","A kit halves this time.",{group:'rules',modes:["3"]}],
    ['#mode','Spielmodus','Spiele um Bombenplätze oder Geiseln, sammle Abschüsse oder überlebe.','Mode','Fight for bomb sites, rescue hostages or play arena and survival modes.', {overview:true,group:'round'}],
    ['#teams','Aufteilung','Spielt einzeln oder in zwei Teams. Der Host kann die Teams bei den Spielern ändern.','Teams','Play solo or in two teams. The host can assign teams in the player list.',{group:'teams',modes:["0","1"]}],
    ['#waveDuration','Wellendauer','Nach jeder Welle wird die Horde stärker. Auto berücksichtigt alle aktiven Spieler und Bots beim Start.','Wave length','The horde grows stronger each wave. Auto counts active players and bots at the start.',{group:'round',modes:["2"]}],
    ['#zombieCount','Zombies pro Welle','Eine feste Zahl gilt für jede Welle. Auto zählt aktive Spieler und Bots beim Start und erhöht die Zahl pro Welle um 20 % des Startwerts.','Zombies per wave','A fixed number applies to each wave. Auto counts active players and bots at launch and adds 20% of the starting number per wave.',{group:'round',modes:["2"]}],
    ['#strength','Zombie-Stärke','Beeinflusst Lebenspunkte, Bissschaden und Tempo. 100 % entspricht der ursprünglichen Stärke.','Zombie strength','Adjusts health, bite damage and speed. 100% is the original strength.',{group:'round',modes:["2"]}],
    ['#lives','Leben pro Spieler','Nach dem letzten Leben schaust du bis zum Rundenende zu.','Lives per player','After losing your last life you watch until the end of the round.',{group:'rules',modes:["1"]}],
    ['#duration','Rundendauer','Automatisch richtet sich die Spielzeit nach der Anzahl aktiver Spieler und Bots.','Round length','Automatic duration follows the number of active players and bots.',{group:'round',modes:["0"]}],
    ['#goal','Abschusslimit','Automatisch passt sich das Ziel an Dauer und Besetzung an. Ohne Limit zählt nur die Uhr.','Kill limit','Auto adapts to duration and player count. No limit ends the round on time alone.',{group:'rules',modes:["0"]}],
    ['#layout','Waffenverteilung','Ändert die Waffen an den Fundorten.','Weapon placement','Changes the weapons at pickup locations.',{group:'extras',modes:["0","1","2"]}],
    ['#arenaChoice', 'Karte', 'DE und CS bieten je fünf Karten. In den drei anderen Modi stehen alle zehn zur Wahl.', 'Map', 'DE and CS each have five maps. The other three modes offer all ten.', {group:'field'}]
  ]
}
