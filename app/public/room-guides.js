// Each entry reads in play order: aim, first action, follow-up, scoring.
// Describe actions rather than assuming a particular key binding.
export const roomGuides={
  aimgott:{
    de:['Triff die roten Scheiben vor den anderen.',
      'Bewege das Fadenkreuz auf eine Scheibe und schieße. Nur der erste Treffer zählt.',
      'Mit jeder Waffe schießt du zuerst auf feste, dann auf bewegliche Ziele.',
      'Im normalen Spiel gewinnt, wer über alle sechs Runden die meisten Treffer sammelt. Im Team zählen eure Treffer zusammen.'],
    en:['Hit the red targets before anyone else.',
      'Move your crosshair onto a target and fire. Only the first hit counts.',
      'With each weapon, shoot stationary targets first, then moving ones.',
      'In a standard match, the most hits across six rounds wins. In team play, your hits are added together.']
  },
  brickstorm:{
    de:['Halte den Stapel niedrig. Wenn oben kein neuer Block mehr Platz hat, scheidest du aus.',
      'Verschiebe und drehe den fallenden Block so, dass er eine Lücke schließt.',
      'Volle waagerechte Reihen verschwinden. Räumst du im Battle mehrere auf einmal ab, schickst du den anderen Störreihen.',
      'Je nach Spielziel gewinnt, wer am längsten durchhält oder die meisten Punkte erzielt. Im Team Battle zählt das letzte Team im Spiel.'],
    en:['Keep the stack low. If the next piece has no room to appear, you are out.',
      'Move and rotate the falling piece to fill a gap.',
      'Full horizontal rows disappear. Clear several at once in Battle to send garbage rows to rivals.',
      'Depending on the objective, survive the longest or score the most points. In Team Battle, the last team standing wins.']
  },
  bugbusters:{
    de:['Befreie dein Spielfeld von Viren.',
      'Drehe und verschiebe das fallende Paar. Lege eine Hälfte neben oder auf ein gleichfarbiges Virus.',
      'Vier oder mehr gleiche Farben waagerecht oder senkrecht verschwinden zusammen mit den Viren in der Reihe. Nachrutschende Hälften können weitere Reihen bilden.',
      'Im Sprint gewinnt, wer zuerst alle Viren entfernt. In Virus Rush zählt die Anzahl beseitigter Viren. Im Koop löst ihr die Aufgabe gemeinsam.'],
    en:['Clear the viruses from your board.',
      'Move and rotate each falling pair. Place one half beside or above a virus of the same colour.',
      'Line up four or more of one colour horizontally or vertically to clear them, including matching viruses. Falling halves can start a chain.',
      'In Sprint, clear all viruses first. In Virus Rush, clear the most viruses. In co-op, complete the objective together.']
  },
  cableclash:{
    de:['Lass dein Kabel wachsen und vermeide Zusammenstöße.',
      'Dein Kabel fährt von selbst. Lenke es zu Chips, Kabelrollen und goldenen Steckern.',
      'Lass Platz zum Abbiegen. Wenn du dich selbst oder ein anderes Kabel rammst, verlierst du Länge und startest wieder.',
      'Je nach Regel zählt deine Länge am Ende, die insgesamt gesammelte Länge oder beides. Bei der Kombination zählt die Endlänge dreifach.'],
    en:['Grow your cable and avoid crashes.',
      'Your cable moves automatically. Steer towards chips, cable reels and golden plugs.',
      'Leave room to turn. Crash into your own cable or another player’s cable and you lose length before returning.',
      'Depending on the rule, your score is your final length, the total length collected or both combined. In the combined score, final length counts triple.']
  },
  castle:{
    de:['Verhindere, dass die Gegnerwellen deine Burg zerstören.',
      'Schicke deinen Helden per Rechtsklick an den Weg oder direkt auf einen Gegner. Im Stand greift er selbst an.',
      'Baue Türme entlang der Wege. Gib Gold für Verbesserungen aus und schalte mit Erfahrung neue Fähigkeiten frei.',
      'Im Koop verteidigt ihr dieselbe Burg. Im Wettkampf gewinnt die letzte stehende Burg oder die gewählte Endwertung entscheidet.'],
    en:['Stop waves of enemies from destroying your castle.',
      'Right-click a path or an enemy to send your hero there. Your hero attacks automatically when standing still.',
      'Build towers along the paths. Spend gold on upgrades and earn experience to unlock abilities.',
      'In co-op, defend one castle together. In competitive play, keep your castle standing the longest or win on the selected final score.']
  },
  dagebaem:{
    de:['Besiege die anderen Kämpfer im Ring und schütze deine Lebenspunkte.',
      'Geh nah an einen Gegner heran und schlage nach vorn. Bist du umzingelt, nutze den Rundumschlag.',
      'Geh in die Hocke, um weniger Schaden zu nehmen. Sobald deine Spezialattacke wieder bereit ist, kannst du sie erneut einsetzen.',
      'Der letzte Kämpfer oder das letzte Team im Ring gewinnt. Bei Zeitablauf entscheiden die übrigen Lebenspunkte.'],
    en:['Defeat the other fighters in the ring while protecting your health.',
      'Move close and strike forwards. If surrounded, use your sweep to hit in all directions.',
      'Crouch to reduce incoming damage. Use your special attack again once it has recharged.',
      'The last fighter or team standing wins. If time runs out, remaining health decides the winner.']
  },
  galaxy:{
    de:['Fliege durch die Gegnerwellen und besiege die Bosse.',
      'Steuere deinen Jäger in freie Lücken und schieße auf die Schiffe vor dir.',
      'Sammle Verbesserungen ein. Setze die Spezialwaffe deines Jägers gegen starke Gegner ein.',
      'Meist zählen deine Punkte oder die deines Teams. In Survival gewinnt das letzte Schiff, in Boss Rush zählt die Zahl besiegter Bosse.'],
    en:['Fly through enemy waves and defeat the bosses.',
      'Steer your fighter into gaps between shots and fire at the ships ahead.',
      'Collect upgrades. Use your fighter’s special weapon against powerful enemies.',
      'Most modes use individual or team points. The last ship wins Survival. Boss Rush counts defeated bosses.']
  },
  galopp:{
    de:['Bring dein Pferd im Takt auf Tempo.',
      'Drücke bei jedem Blitz genau einmal die Taste für die Gerte. In den Pausen setzt du aus.',
      'Springe bei „Spring!“. Aktiviere den Turbo bei voller Leiste. Pariere Angriffe mit der grün aufleuchtenden Seitentaste.',
      'Wer zuerst die Ziellinie überquert, gewinnt.'],
    en:['Keep the beat to get your horse up to speed.',
      'Press the whip button once on each flash. Skip the pauses.',
      'Jump at the prompt. Use turbo when the bar fills. Parry attacks by pressing the side button when it lights up green.',
      'First across the finish line wins.']
  },
  hoehenrausch:{
    de:['Springe möglichst hoch und sammle unterwegs Uran.',
      'Deine Figur hüpft von selbst. Lenke sie in der Luft so, dass sie auf der nächsten Plattform landet.',
      'Ist die Feder voll geladen, kannst du in der Luft noch einmal springen und größere Lücken überwinden.',
      'Im Sprint zählt jeder Meter 35 Punkte, ohne Power-ups 40 (außer bei Aufholhilfe „Party“). Ab 120 s zählen 10 Punkte je Meter und 125 je Restsekunde beim Andocken. Uran bringt je 25 Punkte.'],
    en:['Climb as high as possible and collect uranium.',
      'You bounce automatically. Steer in mid-air to land on the next platform.',
      'When the spring is fully charged, jump again in mid-air to cross wider gaps.',
      'Sprints award 35 points per metre, or 40 without power-ups unless catch-up is set to Party. From 120 s, earn 10 per metre and 125 per second left at docking. Uranium gives 25 each.']
  },
  jetoni:{
    de:['Schiebe Jetonis über die vordere Kante, um deinen Vorrat zu vergrößern.',
      'Wähle eine Bahn, auf der schon viele Jetonis nahe an der Kante liegen.',
      'Beobachte den Schieber und wirf einen Jetoni ein. Wenn der Schieber vorfährt, drückt er die Münzen zur Kante.',
      'Am Ende gewinnt der größte Vorrat nach Abzug der Schulden. Wenn nur noch du Jetonis hast, gewinnst du sofort.'],
    en:['Push coins over the front edge to grow your stash.',
      'Pick a lane with plenty of coins near the edge.',
      'Watch the moving shelf and drop in a coin. As the shelf moves forward it pushes the coins towards the edge.',
      'The largest stash after repaying debts wins. If you are the only player with coins left, you win immediately.']
  },
  jetpackjumble:{
    de:['Fliege in zwei Minuten so weit wie möglich.',
      'Du läufst automatisch. Halte die Flugtaste zum Steigen und lass sie zum Sinken los.',
      'Fliege mit kurzen Schüben durch Lücken. Hindernisse bremsen dich. Im Partymodus kannst du zusätzlich Gegenstände einsammeln.',
      'Wer bei Zeitablauf am weitesten gekommen ist, gewinnt. Solo versuchst du, deine beste Strecke zu übertreffen.'],
    en:['Travel as far as you can in two minutes.',
      'You run automatically. Hold the jetpack button to rise and release it to descend.',
      'Use short bursts to fly through gaps. Obstacles slow you down. In Party mode you can also collect items.',
      'Whoever travels farthest before time runs out wins. Solo, try to beat your best distance.']
  },
  jumpprix:{
    de:['Erobere Flaggen auf der Weltkarte und verteidige deine Rekorde.',
      'Folge den Wegen oder reise über den Stern zu einem Eingang. Betritt das Level und prüfe die Zielzeit oder Punktzahl.',
      'Überbiete den Rekord, um die Flagge zu übernehmen. Holt sie sich jemand zurück, kannst du erneut antreten.',
      'Du punktest beim Erobern und bekommst pro gehaltener Flagge 10 Punkte je Minute. Wer die meisten Punkte hat, gewinnt.'],
    en:['Capture flags on the world map and defend your records.',
      'Follow the paths or use the star to reach an entrance. Enter the level and check the time or score to beat.',
      'Beat the record to claim the flag. If a rival takes it back, you can retry the level.',
      'Earn points for captures and 10 points per minute for each flag you hold. Highest score wins.']
  },
  kart95:{
    de:['Überhole deine Rivalen auf der Strecke oder triff sie in der Arena.',
      'Gib Gas und lenke durch die Kurven. Halte beim Einlenken die Sprungtaste zum Driften.',
      'Sammle Münzen und fahre durch Itemboxen. Nutze die Gegenstände zum Angreifen oder zur Abwehr.',
      'Im Rennen zählt die Reihenfolge im Ziel, im Cup die Gesamtpunktzahl. In der Arena zählen je nach Regel Treffer oder verbleibende Ballons.'],
    en:['Overtake your rivals on the track or hit them in the arena.',
      'Accelerate and steer through bends. Hold the hop button while turning to drift.',
      'Collect coins and drive through item boxes. Use items to attack or defend.',
      'Finish order decides a race. Total points decide a cup. Arena rules reward hits or remaining balloons.']
  },
  kickring:{
    de:['Schieße den Ball in fremde Tore und verteidige dein eigenes.',
      'Laufe zum Ball und ziele auf ein Tor. Halte die Schusstaste für mehr Kraft und lass sie zum Schießen los.',
      'Ein Grätschtreffer füllt ein Serienfeld, die Rettung eines fremden Tors zwei. Wirst du umgegrätscht, verlierst du die Serie.',
      'Dein Tor bringt einen Punkt plus einen je zwei Felder. Danach beginnt die Serie neu. Gegentore kosten je einen Punkt. Die höchste Punktzahl gewinnt.'],
    en:['Score against your rivals and defend your own goal.',
      'Run to the ball and aim at a goal. Hold the shoot button for more power and release to shoot.',
      'A tackle fills one streak bar. Saving another goal fills two. Getting tackled clears your streak.',
      'Scoring earns one point plus one per two bars and clears your streak. Each goal conceded costs one point. Highest score wins.']
  },
  funtracks:{
    de:['Fahre Einzelrennen oder Cups solo oder im Team. Bei Last Car Driving scheidet regelmäßig der Letzte aus.',
      'Wähle Auto und Grafikpaket. Starte bei Grün. Das Mausrad wechselt die Kamera.',
      'In Expanded lädt der Turbo halb so schnell. N₂O × zählt gesammelte Flaschen. Bei vollem Tank oder aktivem Turbo füllen sie die blaue Reserve.',
      'Platz und Boni zählen im Cup und Einzelrennen. Bei Sprints zählt die schnellste Runde.'],
    en:['Race solo or in pairs. Last Car Driving periodically eliminates the last car.',
      'Pick your car and graphics pack. Accelerate on green. Scroll to switch between top-down and first-person views.',
      'Turbo recharges at half speed in Expanded. N₂O × counts collected bottles. With a full tank or active turbo, they fill the blue reserve.',
      'Races and cups score position and awards. Your fastest lap wins in Sprints.']
  },
  motocross:{
    de:['Fahre über die Schanzen und lande sicher.',
      'Gib Gas und lehn dich vor dem Absprung zurück, um das Vorderrad anzuheben.',
      'Richte das Motorrad in der Luft parallel zum Hang aus, damit beide Räder zusammen aufsetzen. Tricks laden deinen Nitro auf.',
      'Im klassischen Rennen gewinnt der Schnellste, im Freestyle die höchste Punktzahl. Im Ausscheidungsrennen musst du den letzten Platz vermeiden.'],
    en:['Race over ramps and land safely.',
      'Accelerate and lean back before takeoff to lift the front wheel.',
      'Match the angle of the slope in mid-air so both wheels touch down together. Tricks charge your nitro.',
      'Finish first in Classic, score the most points in Freestyle or stay out of last place in Elimination.']
  },
  panic:{
    de:['Räume Steine ab, bevor der steigende Stapel die Decke erreicht.',
      'Schiebe den Rahmen über zwei nebeneinanderliegende Steine und tausche ihre Plätze.',
      'Mindestens drei gleichfarbige Steine waagerecht oder senkrecht verschwinden. Bilden fallende Steine gleich wieder eine Reihe, entsteht eine Kette.',
      'Im Time Attack zählt die höchste Punktzahl. Im Battle Royale gewinnt, wer am längsten durchhält.'],
    en:['Clear tiles before the rising stack reaches the top.',
      'Move the cursor over two neighbouring tiles in the same row and swap them.',
      'Match at least three of one colour horizontally or vertically to clear them. If falling tiles make another match, you start a chain.',
      'Score the most points in Time Attack or be the last player standing in Battle Royale.']
  },
  rohrkrepierer:{
    de:['Zerstöre gegnerische Panzer und weiche ihren Schüssen aus.',
      'Alle spielen gleichzeitig. Fahre in eine gute Position und richte das Rohr mit der Maus aus.',
      'Halte die Feuertaste für mehr Schusskraft und lass sie zum Feuern los. Korrigiere den nächsten Schuss je nach Wind und Einschlag.',
      'Im klassischen Modus bringt ein Abschuss 3 Punkte, eine Vorlage 1. Selbstunfälle kosten 1 Punkt. In Last Tank Standing gewinnt der letzte Panzer.'],
    en:['Destroy enemy tanks and dodge their shots.',
      'Everyone plays at once. Drive into position and aim the barrel with your mouse.',
      'Hold fire to charge your shot and release to shoot. Adjust for wind and where the last shot landed.',
      'Classic awards 3 points per kill and 1 per assist. Destroying yourself costs 1 point. In Last Tank Standing, the last tank wins.']
  },
  rtminigolf:{
    de:['Loche deinen Ball auf jeder Bahn ein. Du erkennst ihn am doppelten Ring.',
      'Alle spielen gleichzeitig. Auf der Matte ziehst du den Ball. Bewege die Maus zum Zielen. Ein Linksklick außerhalb des Abschlags schlägt sofort.',
      'Nutze die Banden, um Hindernisse zu umspielen. Ziele am Loch genau und schlage mit wenig Kraft.',
      'Je nach Wertung gewinnt, wer für alle Bahnen die wenigsten Schläge oder die kürzeste Gesamtzeit braucht.'],
    en:['Sink your ball on every hole. Look for the double ring around it.',
      'Everyone plays at once. Drag the ball on the mat. Move the mouse to aim. Left-click outside the tee to shoot immediately.',
      'Bounce off walls to get around obstacles. Near the hole, line up carefully and use a gentle shot.',
      'Depending on the scoring rule, the fewest strokes or the shortest total time across all holes wins.']
  },
  tauziehen:{
    de:['Zieht das rote Band am Seil bis zu eurem Pfosten.',
      'Warte auf das Startsignal. Drücke dann so schnell wie möglich immer wieder die Taste zum Ziehen.',
      'Lass die Taste nach jedem Zug los. Gedrückt halten zählt nur einmal. Alle Züge deines Teams werden addiert.',
      'Erarbeitet euch 18 Züge Vorsprung und haltet ihn, bis die Gegenseite fällt.'],
    en:['Pull the red ribbon on the rope to your team’s post.',
      'Wait for the start signal. Then press the pull button repeatedly as fast as you can.',
      'Release after each pull. Holding the button counts only once. All pulls on your side add up.',
      'Build a lead of 18 pulls and hold it until the other side falls.']
  },
  thronewars:{
    de:['Erobere gegnerische Burgen und schütze die eigene.',
      'Baue mit deinem Gold eine Kaserne oder Kriegerhütte. Deine Truppen marschieren in Wellen los und kämpfen selbst.',
      'Setze die Zielflagge per Rechtsklick auf eine Burg. Wähle deine eigene, wenn die nächste Welle sie verteidigen soll.',
      'Das letzte Team mit einer Burg gewinnt. Bei Zeitablauf zählt, welches Team den größten Anteil seiner anfänglichen Burglebenspunkte behalten hat.'],
    en:['Capture enemy castles and defend your own.',
      'Spend gold on a barracks or warrior hut. Your troops march out in waves and fight automatically.',
      'Right-click a castle to place the target flag. Choose your own castle to have the next wave defend it.',
      'The last team with a castle wins. At timeout, the team with the largest share of its starting castle health wins.']
  },
  toyboxtnt:{
    de:['Überlebe als Letzter in der schrumpfenden Arena.',
      'Lege eine Bombe neben eine Kiste. Lauf um die nächste Ecke, denn die Explosion breitet sich kreuzförmig aus.',
      'Sammle Extras aus den Kisten ein. Versperre anderen den Weg mit Bomben und halte dir selbst einen Fluchtweg frei.',
      'Nach drei Runden zählen die Rundensiege. Bei Gleichstand gewinnt die kleinere Summe der Platzierungen.'],
    en:['Be the last player alive in the shrinking arena.',
      'Place a bomb beside a crate. Run around a corner because the blast spreads in a cross.',
      'Collect power-ups from crates. Block rivals with bombs and leave yourself an escape route.',
      'Most wins in three rounds takes the match. Ties go to the lowest sum of finishing positions.']
  },
  triggerfriends:{
    de:['DE und CS spielen Terroristen gegen Counter-Terroristen. Gewinne die nötigen Runden mit deinem Team.',
      'Bewege dich durch die Arena, ziele auf Gegner und schieße. Halte E im Stand zum Platzieren, Entschärfen oder Retten.',
      'Geh hinter Kisten in Deckung und wechsle die Position, bevor dich Gegner umzingeln.',
      'Im Deathmatch zählen Abschüsse. In Last Tail Standing musst du als Letzter noch Leben haben. In Zombie Survival überlebt ihr gemeinsam möglichst viele Wellen.'],
    en:['In DE and CS, terrorists and counter-terrorists compete for round wins.',
      'Move through the arena, aim at enemies and shoot. Hold E while stationary to plant, defuse or rescue.',
      'Take cover behind crates and change position before enemies surround you.',
      'Kills decide Deathmatch. In Last Tail Standing, be the last with lives left. In Zombie Survival, survive as many waves as you can together.']
  }
}
