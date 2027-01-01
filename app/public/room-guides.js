// Bilingual pairs in DE / EN order. Only fixed formats need a hand-written label.
export const roomGuides={
  aimgott:{
    intro:["Ziele auf die roten Scheiben und schieße vor den anderen. Nur der erste Treffer zählt.","Aim at the red targets and shoot before your rivals. Only the first hit counts."],
    score:["Jeder rote Treffer zählt einen Punkt. Nach sechs Runden entscheidet die Summe.","Each red hit scores one point. Add up all six rounds."],
    tips:[
      ["Warte auf den vollen Balken neben der Waffe, bevor du erneut schießt.","Wait for the bar next to your weapon to refill before firing again."],
      ["Teste deine Empfindlichkeit am Fadenkreuz. Nutze das AWP-Zielfernrohr für entfernte Ziele.","Test sensitivity on the crosshair. Use the AWP scope for distant targets."]
    ]
  },
  brickstorm:{
    intro:["Drehe und verschiebe die fallenden Blöcke. Volle Reihen verschwinden und schaffen Platz für neue Steine.","Rotate and move falling blocks. Full rows disappear and make room for more."],
    tips:[
      ["Nutze die Vorschau, um schon beim Ablegen eine Lücke für den nächsten Block zu lassen.","Check the preview and leave room for the next piece as you place the current one."],
      ["Lass eine senkrechte Lücke für einen langen Block, um vier Reihen auf einmal zu räumen.","Leave a vertical gap for a long piece to clear four rows at once."]
    ],
    score:["Wer zuerst die eingestellte Zahl an Runden gewinnt, holt die Partie.","The first to reach the required round wins takes the match."]
  },
  bugbusters:{
    intro:["Verbinde waagerecht oder senkrecht vier gleichfarbige Chips oder Viren. Sie verschwinden und nachrutschende Chips können eine Kette starten.","Line up four matching chips or viruses horizontally or vertically. They disappear and falling chips can start a chain."],
    tips:[
      ["Lege einen Chip über eine fast fertige Reihe. Fällt er nach dem Abräumen in eine zweite Reihe, entsteht eine Kette.","Place a chip above a nearly complete line. If it drops into another line as the first clears, it starts a chain."],
      ["Halte die Mitte unter dem Einwurf frei, damit das nächste Paar Platz hat.","Keep the middle clear so the next pair can enter."]
    ],
    score:["Eine Kette entsteht, wenn nachrutschende Chips erneut eine Reihe auflösen. Nutze das für mehrere Treffer mit nur einem Zug.","A chain starts when falling chips clear another line. Use it to score multiple hits in a single move."]
  },
  cableclash:{
    intro:["Lenke dein Kabel zu Chips, Rollen und Goldsteckern, damit es wächst. Bei Zusammenstößen verlierst du Länge.","Steer into chips, reels and gold plugs to grow your cable. Crashes cost you length."],
    tips:[
      ["Plane zwei Kurven im Voraus. Direkt umkehren kannst du nicht.","Plan two turns ahead. You cannot reverse directly."],
      ["Schneide anderen den Weg ab, ohne dich mit dem eigenen Kabel einzuschließen.","Cut across another cable’s path without boxing yourself in."]
    ],
    scores:{
      length:["Beim Abpfiff zählt die aktuelle Länge, während des Wiedereinstiegs null.","At the whistle, respawning cables count as zero length."],
      collected:["Bei einem Crash bleibt deine Sammelsumme erhalten.","Crashes do not erase your collection total."],
      combined:["Beispiel mit 30 gesammelten und 10 verbliebenen Gliedern ergibt 30 + 3 × 10 = 60 Punkte.","Collect 30 links and finish with 10 to score 30 + 3 × 10 = 60 points."],
      lms:["Jeder ungeschützte Crash kostet ein Leben. Nach dem letzten Leben schaust du zu. Gleichzeitig ausgeschiedene Kabel teilen sich den Platz.","Each unprotected crash costs one life. Watch after losing your last life. Cables eliminated together share a place."]
    }
  },
  castle:{
    intro:["Stelle deinen Helden am Weg auf, damit er automatisch angreift. Baue Türme und verbessere sie mit Gold, um deine Burg zu schützen.","Position your hero beside the path to attack automatically. Build towers and upgrade them with gold to defend your castle."],
    score:["Fällt eine Burg, scheidet ihre Besatzung aus.","A fallen castle eliminates its defenders."],
    tips:[
      ["Stelle Türme an Kurven und den Helden davor. So bleiben Gegner länger in Reichweite.","Place towers on bends and your hero just ahead to keep enemies in range."],
      ["Halte Gold für Verbesserungen an der nächsten gefährdeten Stelle bereit.","Save gold to reinforce the next weak spot."]
    ]
  },
  dagebaem:{
    intro:["Geh in Schlagweite und greife an. Gegen mehrere Gegner hilft ein Rundumschlag.","Get within striking distance and attack. Use a sweep against groups."],
    score:["Bei Zeitablauf entscheiden die übrigen Lebenspunkte.","Remaining health breaks ties when time runs out."],
    tips:[
      ["Probiere die Spezialattacke in der Vorschau aus, bevor du dich für einen Kämpfer entscheidest.","Test the special attack in the preview before picking a fighter."],
      ["Ducke dich gegen normale Treffer und steh zum Kontern auf.","Crouch against regular hits and stand up to counter."]
    ]
  },
  galaxy:{
    intro:["Fliege durch Lücken im Beschuss und zerstöre feindliche Schiffe. Sammle Kapseln, um deine Waffen auszubauen.","Fly through gaps in enemy fire and destroy ships. Collect capsules to upgrade your weapons."],
    tips:[
      ["Beobachte beim Ausweichen dein Schiff, damit du Lücken im Beschuss früh erkennst.","Watch your ship as you dodge so you can spot gaps in the barrage."],
      ["Warte mit der Spezialwaffe, bis mehrere Gegner in ihrer Reichweite sind.","Save your special weapon until several enemies are within reach."]
    ],
    score:["Auch Bodenziele und vollständig zerstörte Staffeln bringen Punkte.","Ground targets and cleared formations also earn points."],
    scores:{
      survival:["Nach zwei und vier Minuten verfällt jeweils ein ungenutztes Ersatzleben.","One unused spare life expires at two minutes and another at four."],
      boss:["Bei gleicher Bosszahl zählen auch normale Abschüsse und Auszeichnungen.","Regular kills and awards help break boss-count ties."],
      sabotage:["Störangriffe zählen zusätzlich zu deinen Abschüssen.","Sabotage points are added to your kill score."]
    }
  },
  galopp:{
    intro:["Nutze die Gerte einmal pro Blitz und setze in den Pausen aus. Springe auf Zuruf und zünde den Turbo bei voller Leiste.","Use the whip once per flash and pause between beats. Jump on cue and use turbo when the bar fills."],
    format:["Rennen","Race","Wer zuerst die Ziellinie überquert, gewinnt.","First across the finish line wins."],
    tips:[
      ["Hör dir vor dem Start die Taktprobe an und achte auf die Pausen.","Try the beat preview before the start and listen for pauses."],
      ["Acht Treffer im Takt hintereinander geben dir zusätzliches Tempo.","Hit eight beats in a row for extra speed."]
    ],
    score:["Ein Seitenhieb kurz vor dem Ziel kann die Reihenfolge noch ändern.","A last-second strike can still change the finishing order."]
  },
  hoehenrausch:{
    intro:["Lenke deine hüpfende Figur von Plattform zu Plattform und sammle Uran. Mit geladener Feder kannst du in der Luft erneut springen.","Steer your bouncing character between platforms and collect uranium. A charged spring lets you jump again in midair."],
    score:["Für jedes Uran bekommst du 25 Punkte.","Every uranium pickup earns 25 points."],
    tips:[
      ["Zünde den Doppelsprung am höchsten Punkt, um eine weit entfernte Plattform zu erreichen.","Use the second jump at the peak of the first to reach a distant platform."],
      ["Suche dir schon beim Aufstieg den nächsten sicheren Landeplatz.","Pick the next safe landing spot on the way up."]
    ]
  },
  jetoni:{
    intro:["Wähle eine Bahn mit vielen Jetonis an der Kante. Wirf im Takt des Schiebers ein, um Münzen in deine Schale zu schieben.","Choose a lane with coins near the edge. Time each drop with the pusher to knock coins into your tray."],
    format:["Münzschieber","Coin pusher","Wer nach Abzug der Schulden am meisten hat oder als Einziger noch Jetonis besitzt, gewinnt.","Win by having the most coins after debts or being the only player with coins left."],
    tips:[
      ["Beobachte einen ganzen Schub, bevor du deine erste Münze einwirfst.","Watch one full push before dropping your first coin."],
      ["Wechsle die Bahn, wenn die nächste Münze seitlich am Stapel vorbeirutschen würde.","Switch lanes if your next coin would slide past the pile."]
    ],
    score:["Beim Gong endet der Einwurf. Münzen aus dem letzten Schub zählen noch.","The gong ends betting. Coins from the last push still count."]
  },
  jetpackjumble:{
    intro:["Du läufst automatisch und steigst, solange du Schub gibst. Lass los, um durch tiefe Lücken zu fliegen.","You run automatically and climb while thrusting. Release to fly through low gaps."],
    score:["Solo zählt deine persönliche Beststrecke.","Solo runs count towards your distance record."],
    tips:[
      ["Halte nach einer Münzreihe die Spur, um die nächste Serie zu erreichen.","Stay on course after a line of coins to extend your streak."],
      ["Fliege vor engen Passagen auf mittlerer Höhe, um in beide Richtungen ausweichen zu können.","Stay near the middle before narrow passages so you can dodge either way."]
    ]
  },
  jumpprix:{
    intro:["Wähle ein Level auf der Weltkarte und prüfe seine Aufgabe. Übertriff dort die Leistung deiner Mitspieler.","Pick a level on the world map and check its objective. Beat the other players’ results there."],
    tips:[
      ["Klicke den Stern auf der Karte an, um direkt zu einem Level zu reisen.","Click the star on the map to travel straight to a level."],
      ["Halte die Greiftaste gedrückt, wenn du einen Gegenstand tragen willst.","Hold the grab button to carry an object."]
    ],
    scores:{
      mixed:["Die beste Leistung erobert das Gebiet. Sammle bis zum Ende die meisten Gebietspunkte.","The best result captures a territory. Finish with the most territory points."],
      speed:["Unterbiete die Zeit des Besitzers. Auch hier bringen Eroberungen und gehaltene Gebiete Punkte.","Beat the owner’s time. Captures and holding territory still earn points."],
      missions:["Bei einem Zieleinlauf im selben Bild bekommen beide einen Punkt. Gebietsboni entfallen.","Finish in the same frame and both players get a point. Territory bonuses do not apply."]
    }
  },
  kart95:{
    variants:{
      trial:{
        intro:["Drifte durch Kurven und suche die kürzeste Linie. Nutze jede Runde, um deine Zeiten zu verbessern.","Drift through turns and find the shortest line. Refine your route on each lap."],
        tips:[
          ["Lenke vor dem Scheitelpunkt ein, um am Ausgang früh zu beschleunigen.","Turn before the apex so you can accelerate early on exit."],
          ["Vergleiche deine Linie Runde für Runde und ändere jeweils nur eine Kurve.","Compare each lap and adjust one corner at a time."]
        ]
      },
      arena:{
        intro:["Sammle Items und triff andere Karts. Weiche Gegenangriffen mit schnellen Richtungswechseln aus.","Pick up items and hit other karts. Change direction to dodge incoming attacks."],
        tips:[
          ["Meide die Mitte, wenn sich mehrere Karts nähern.","Avoid the centre as several karts approach."],
          ["Bewahre einen Panzer oder eine Banane zur Abwehr auf.","Save a shell or banana for defence."]
        ]
      }
    },
    intro:["Lenke in die Kurve und springe zum Driften. Sammle Items für Angriff und Abwehr.","Steer and hop into a drift. Collect items to attack or defend."],
    tips:[
      ["Gib beim zweiten roten Licht Gas, wenn der Start-Turbo eingeschaltet ist.","Accelerate at the second red light if start boost is enabled."],
      ["Halte bei einem roten Warnpfeil die Itemtaste mit Banane oder Panzer zur Abwehr gedrückt.","When a red arrow appears, hold the item button with a banana or shell to defend."]
    ],
    score:["Im Einzelrennen entscheidet der Zieleinlauf. Bei Teamwertung oder aktivierten Bonuspunkten zählt die Punktesumme.","Finishing order decides a single race. In team races or with bonus scoring, total points decide."],
    scores:{
      trial:["Bestzeiten werden pro Strecke verglichen.","Personal bests are compared on the same track."],
      arena:["Im Trefferduell zählt jeder Treffer bis zum Abpfiff. Im Ballonduell kostet dich ein Treffer einen Ballon.","In a timed battle each hit counts until the whistle. In balloon battle each hit costs a balloon."],
      cup:["Auch gegen sieben Bots gilt in der LAN-Lobby die LAN-Punktetabelle.","LAN scoring also applies against seven bots in this lobby."],
      series:["Alle Rennen fließen in die Gesamtwertung ein.","Every race counts towards the total."]
    }
  },
  kickring:{
    intro:["Ziele auf ein fremdes Tor und halte den Schuss zum Aufladen. Grätschen und Rettungen erhöhen den Wert deines nächsten Tors.","Aim at another goal and hold to charge your shot. Tackles and saves increase the value of your next goal."],
    score:["Jedes Tor bringt einen Punkt plus einen je zwei Serienfelder. Danach beginnt deine Serie neu. Jedes Gegentor kostet dich einen Punkt.","A goal earns one point plus one per two streak bars and resets the streak. Each goal conceded costs one point."],
    format:["Alle gegen alle","Free for all","Erziele mit Toren und Serien die meisten Punkte.","Score the most points with goals and streaks."],
    tips:[
      ["Nutze Abpraller am Pfosten oder Torwart für ein schnelles Tor.","Follow up rebounds from the post or keeper for a quick goal."],
      ["Grätsche früh, damit dein Gegner dir nicht zuvorkommt.","Tackle early to beat your opponent to the ball."]
    ]
  },
  chaosconquer:{
    intro:["Schicke deine Trupps zu den Fabriken. Halte die Sektoren frei von Gegnern, um Verstärkung für den Angriff aufs Hauptquartier zu erhalten.","Send squads to factories. Keep enemies out of their sectors to gain reinforcements for your attack on headquarters."],
    score:["Bei Zeitablauf zählen die Sektoren, der Zustand der Hauptquartiere und die Zeit im Besitz der Sektoren.","At timeout, compare sectors, then headquarters health, then time holding sectors."],
    tips:[
      ["Halte den Kreis 1,5 Sekunden allein, um die laufende Produktion zu übernehmen.","Hold the circle alone for 1.5 seconds to take over ongoing production."],
      ["Schicke Infanterie über Stege und sichere die Panzerfabrik mit einem zweiten Trupp.","Send infantry across walkways and guard the tank factory with a second squad."]
    ]
  },
  kronenkrawall:{
    intro:["Baue zuerst das kostenlose Sägewerk, dann Goldmine, Hof und Kaserne. Bilde Milizen aus und schicke sie über die Weltkarte.","Build the free sawmill, then a mine, farm and barracks. Train militia and send them across the map."],
    tips:[
      ["Wähle auf der Weltkarte ein nahes Ziel und schicke nur einen Teil deiner Miliz auf den ersten Marsch.","Choose a nearby target on the world map and send only part of your militia on the first march."],
      ["Prüfe vor dem nächsten Angriff, welche Truppen deine Burg noch schützen.","Check which troops are still guarding your keep before your next attack."]
    ],
    scores:{
      crown:["Erobere früh eine Burg und sichere danach die Festung. Am Ende zählt dein gesammelter Ruhm.","Capture a keep early, then secure the fortress. Your total glory decides the result."],
      hill:["Zehn Sekunden mit der Krone im Finale sind so viel wert wie zwanzig davor.","Ten seconds holding the crown in the finale are worth twenty seconds earlier."],
      gold:["Wähle lohnende Überfallziele. Für den Sieg zählt die Beute aus deinen Angriffen.","Pick valuable raid targets. Loot from your attacks decides the winner."],
      last:["Der Verlust deiner Burg beendet deine Teilnahme, auch wenn noch Truppen unterwegs sind.","Losing your keep ends your run even if troops are still on the march."],
      team:["Verteidige auch die Burgen deiner Verbündeten. Der Ruhm aller Teammitglieder zählt zusammen.","Guard allied keeps too. Glory from everyone on your team is added together."],
      wonder:["Ein früher Bau verschafft dir mehr Zeit zum Punkten, solange du das Weltwunder verteidigst.","Building early gives you more time to score as long as you protect the wonder."],
      siege:["Für die Angreifer zählt der Fall der ersten Burg vor Ablauf der Zeit. Die Verteidigung gewinnt, wenn sie standhält.","Attackers must bring down the first keep before time runs out. The defender wins by holding out."],
      horde:["Schütze im Zweifel die letzte verbündete Burg. Sie kann den Sieg für alle sichern.","Protect the last allied keep if necessary. It can secure victory for everyone."]
    }
  },
  vectorfall:{
    variants:{
      pure:{intro:["Wechsle die Spur und springe über Lücken. Tauche unter Trägern hindurch, um Kollisionen zu vermeiden.","Switch lanes and jump over gaps. Duck under beams to avoid collisions."]},
      hard:{intro:["Wechsle die Spur und springe über Lücken. Tauche unter Trägern hindurch, um Kollisionen zu vermeiden.","Switch lanes and jump over gaps. Duck under beams to avoid collisions."]}
    },
    intro:["Wechsle die Spur, springe über Lücken und tauche unter Trägern hindurch. Sammle farbige Zellen für deine Fähigkeiten.","Change lanes, jump over gaps and duck under beams. Collect coloured cells to power your abilities."],
    tips:[
      ["Gelb kündigt einen Sprung an. Bei Cyan musst du dich absenken.","Yellow signals a jump. Duck when you see cyan."],
      ["Grüne Bodenpfeile beschleunigen dich kurz, rote bremsen dich ab.","Green arrows briefly boost your speed and red ones slow you down."]
    ],
    score:["Ein Schild fängt einen Treffer ab, schützt aber nicht vor Schluchten.","A shield absorbs one hit but cannot save you from a pit."],
    scores:{
      hard:["Ein schwerer Fehler beendet deinen Flug sofort.","A serious mistake ends your flight immediately."],
      solo:["Deine Distanz zählt bis zum Ausscheiden.","Your distance counts until you crash."],
      pure:["Verbrauchte Schilde lassen sich nicht aufladen.","Spent shields cannot recharge."]
    }
  },
  funtracks:{
    intro:["Zünde auf Geraden den Turbo zum Überholen. Sammle unterwegs Nitroflaschen für den nächsten Schub.","Use turbo on straights to overtake. Collect nitro bottles for your next boost."],
    tips:[
      ["Schalte vor engen Kurven auf eine Kamera um, mit der du den Kurvenausgang früh siehst.","Before a tight turn choose a camera that shows the exit early."],
      ["Sammle auch mit vollem Tank oder aktivem Turbo Flaschen für die blaue Reserve.","Collect bottles even with a full tank or an active boost to fill your blue reserve."]
    ],
    score:["Im Einzelrennen zählt die Summe aus Platzierung und Auszeichnungen. Im Cup werden die Rennpunkte über alle acht Strecken addiert.","Your finish and awards determine the race total. In the cup your points add up across all eight tracks."],
    scores:{
      sprint:["Fahre vor Ablauf der Zeit über die Ziellinie. Eine angefangene Runde verbessert deine Bestzeit nicht.","Cross the line before time expires. An unfinished lap cannot improve your best time."],
      last:["Beim Ausscheiden zählt die Position zum Stichtag. Überhole das nächste Auto vor dem Countdown-Ende.","Your position at the cutoff matters. Pass the next car before the countdown ends."]
    }
  },
  motocross:{
    intro:["Gib vor Schanzen Gas und lehne dich beim Absprung zurück. Richte das Motorrad zum Landen parallel zum Hang aus.","Accelerate towards ramps and lean back at takeoff. Match the slope to land on both wheels."],
    tips:[
      ["Nutze den Windschatten, um vor der nächsten Schanze Nitro zu sammeln.","Draft behind another rider to build nitro before the next jump."],
      ["Lass die Neigung vor dem Aufsetzen los. Eine saubere Landung nach einer Drehung bringt 1,5 Sekunden Turbo.","Release lean before touching down. A straight landing after a flip grants 1.5 seconds of boost."]
    ],
    score:["Tricks geben Schub. Ihre Punkte ändern die Rennplatzierung nicht.","Tricks give boost. Trick points do not change your race position."],
    scores:{
      freestyle:["Ein Salto zählt 100, ein doppelter 250 und ein dreifacher 450 Punkte. Ein Richtungswechsel bringt 300, ein Wheelie 25 pro Sekunde. Punkte werden bei der Landung gesichert.","A flip scores 100, a double 250 and a triple 450. A change of direction earns 300 and a wheelie earns 25 per second. Land to bank the points."],
      elimination:["Passiert die Spitze eine markierte Flagge, scheidet der letzte Fahrer aus. Bleibe bis zur nächsten Flagge vor dem Schlusslicht.","When the leader passes a marked flag, the last rider drops out. Stay ahead of the back marker until the next flag."],
      sudden:["Wer stürzt oder zehn Meter in sechs Sekunden verfehlt, scheidet aus. Gewinne im Ziel oder als letzter Fahrer.","Crash or miss ten metres in six seconds and you are out. Win at the finish or as the last rider left."]
    }
  },
  panic:{
    intro:["Tausche benachbarte Steine, um mindestens drei gleiche Farben waagerecht oder senkrecht zu verbinden. Die Steine verschwinden und der Stapel sinkt.","Swap adjacent tiles to match three or more of one colour horizontally or vertically. They disappear and the stack drops."],
    tips:[
      ["Baue unten eine Dreierreihe so, dass beim Nachrutschen oben gleich die nächste entsteht.","Clear a line of three low down so falling tiles complete the next line."],
      ["Räume zuerst die höchste Säule ab, wenn du der Decke zu nahe kommst.","Clear the tallest column first when you get close to the ceiling."]
    ],
    score:["Drei Steine bringen 30 Punkte, vier bringen 60. Eine zweite Reihe durch Nachrutschen bringt 50 Kettenpunkte extra.","Three tiles earn 30 points and four earn 60. A second match from falling tiles adds 50 chain points."],
    scores:{
      training:["Probiere Ketten ohne Zeitdruck und Zielpunktzahl aus.","Practise chains without a timer or score target."],
      royale:["Treffe mehrere Reihen in einer Kette, um deine Gegner mit Störblöcken unter Druck zu setzen.","Clear several lines in a chain to pressure opponents with garbage blocks."]
    }
  },
  rohrkrepierer:{
    intro:["Ziele auf einen Panzer und halte den Schuss für mehr Kraft. Lass los und nutze den Einschlag zur Korrektur.","Aim at a tank and hold to build power. Release to fire and use the impact to correct your aim."],
    score:["Nach Ablauf der Zeit oder aller Runden gewinnt die höchste Punktzahl.","Highest score wins when time or rounds run out."],
    tips:[
      ["Drücke die Feuertaste kurz, um mit der letzten Stärke erneut zu schießen.","Tap fire to repeat the previous shot power."],
      ["Ändere nach einem Fehlschuss zuerst nur Winkel oder Kraft. So erkennst du die Wirkung des Winds.","Change just the angle or the power after a miss to see how wind affects the shot."]
    ],
    scores:{
      1:["Jeder zerstörte Panzer kostet ein Leben. Nach dem dritten Verlust scheidest du aus.","Each tank lost costs a life. Your third loss eliminates you."],
      2:["Addiere die Punkte aller Panzer deiner Mannschaft. Das Team mit der höheren Summe gewinnt.","Add all tank scores on each side. The team with the higher total wins."],
      3:["Der Waffenwechsel betrifft alle gleichzeitig. Deine bisherigen Punkte bleiben erhalten.","Weapons change for everyone at once. Your points carry over to the next weapon."]
    }
  },
  rtminigolf:{
    intro:["Alle spielen gleichzeitig. Finde deinen Ball am Doppelring, bestimme Richtung und Kraft und loche mit möglichst präzisen Schlägen ein.","Everyone plays at once. Find your double-ringed ball, set direction and power and aim for the hole."],
    tips:[
      ["Lege den Ball seitlich auf die Abschlagmatte, um eine freie Linie am Hindernis vorbei zu finden.","Place the ball to one side of the tee to find a clear path past an obstacle."],
      ["Spiele schräg gegen die Bande, um ein Hindernis mit einem Schlag zu umgehen.","Bank a shot off the wall to get around an obstacle in one stroke."]
    ],
    scores:{
      strokes:["Alle Schläge zählen, auch Fehlversuche an früheren Bahnen.","Every stroke counts, including misses on earlier holes."],
      time:["Ein schneller Zusatzschlag kann Zeit sparen, wenn du damit ein Hindernis umgehst.","A quick extra shot can save time by going around an obstacle."]
    }
  },
  tauziehen:{
    intro:["Ziehe ab dem Signal so schnell wie möglich und lass nach jedem Zug los. Jeder Zug bewegt das rote Band zu deinem Pfosten.","Pull as fast as you can after the signal, releasing between pulls. Each pull moves the red band towards your post."],
    format:["Blau gegen Orange","Blue vs Orange","Erarbeitet euch 18 Züge Vorsprung und haltet ihn, bis die Gegenseite fällt.","Build a lead of 18 pulls and hold it until the other side falls."],
    tips:[
      ["Beobachte das rote Band, um einen Rückstand sofort zu erkennen.","Watch the red band to spot a deficit."],
      ["Finde ein gleichmäßiges Tempo, das du auch bei einem knappen Duell durchhältst.","Find a steady pace you can sustain through a close duel."]
    ],
    score:["Jeder gegnerische Zug gleicht einen eurer Züge aus.","Each opposing pull cancels one of yours."]
  },
  toyboxtnt:{
    variants:{hot:{
      intro:['Berühre einen anderen Spieler, um die tickende Bombe weiterzugeben. Lauf sofort weg, denn die Lunte brennt beim Wechsel weiter.','Touch another player to pass the ticking bomb. Move away immediately because the fuse keeps burning.'],
      tips:[
        ['Schneide dem nächsten Spieler an einer Kreuzung den Weg ab.','Cut off the next player at a junction.'],
        ['Meide Sackgassen, wenn dir der Bombenträger folgt.','Avoid dead ends when the bomb carrier follows you.']
      ]
    }},
    intro:["Lege Bomben neben Kisten, um Extras freizulegen. Flüchte vor der Explosion um die nächste Ecke.","Plant bombs beside crates to uncover items. Get around a corner before they explode."],
    score:["Nach drei Runden zählen die Rundensiege.","Most wins across three rounds takes the match."],
    tips:[
      ["Warte hinter der Ecke, bis die kreuzförmige Explosion erloschen ist.","Wait around the corner until the cross-shaped blast clears."],
      ["Behalte auch die Bomben hinter dir im Blick, damit dein Rückweg frei bleibt.","Watch bombs behind you to keep your escape route open."]
    ]
  },
  triggerfriends:{
    intro:["Ziele aus der Deckung und feuere auf Gegner. Wechsle danach die Stellung, damit sie dich nicht umzingeln.","Aim and shoot from cover. Reposition after firing to avoid being surrounded."],
    tips:[
      ["Wechsle das Magazin hinter Deckung, bevor du den nächsten Raum betrittst.","Reload behind cover before entering the next room."],
      ["Sichere einen zweiten Zugang, während dein Team das Ziel erledigt.","Cover a second entrance while your team completes its objective."]
    ],
    score:["Auch das Ausschalten des Gegners zählt. Eine gelegte Bombe muss trotzdem entschärft werden.","Eliminating the opposition also counts. A planted bomb must still be defused."],
    scores:{
      0:["Jeder Abschuss bringt einen Punkt. Ein tödlicher Selbsttreffer kostet einen Punkt.","Each kill earns one point. Killing yourself costs one point."],
      1:["Spare dein letztes Leben für das Finale. Eine hohe Abschusszahl schützt dich nicht vor dem Ausscheiden.","Save your last life for the finale. Even a high kill count cannot prevent elimination."],
      2:["Jede gemeinsam überstandene Welle verbessert das Ergebnis. Schütze deshalb auch verletzte Mitspieler.","Each wave survived improves the result. Protect wounded teammates too."]
    }
  }
}
