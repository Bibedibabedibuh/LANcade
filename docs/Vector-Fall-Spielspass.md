# VECTOR FALL · Spielspaß und Wettbewerb

**Umsetzungsstand**  
[Finale verfolgen, Finalduell, Rückmeldungen und persönliche Vergleiche](Vector-Fall.md#finale-verfolgen) sind eingebaut. Die folgenden Vorschläge beschreiben den ursprünglichen Entwurf. Die Trainingsfahrt und die Auswahl eines Rivalen bleiben Ideen für spätere Spieltests.

**Empfehlung für den ersten Spieltest**  
Nach dem Ausscheiden eine verständliche Rückmeldung geben und eine freiwillige, kurze Wiederholung der Fehlerstelle anbieten. Danach ein persönliches Duell ohne Zusatzpunkte testen. Beides passt zu einer LAN-Runde, in der Einsteiger und erfahrene Spieler zusammenbleiben wollen. Das sind Vorschläge für Spieltests. Der Grafikumbau hat die Regeln nicht geändert.

## Was an VECTOR FALL besonders ist

Die Gleiter fahren im selben Takt. Solange zwei Piloten im Rennen sind, haben sie praktisch dieselbe Längsposition. Ein ständig wechselnder Sekundenabstand oder eine künstliche Platzierung würde eine Führung suggerieren, die es nicht gibt. Die spannenden Unterschiede sind sichtbar verbrauchte Schilde, gemeisterte Manöver, überstandene Gefahren und schließlich der Zeitpunkt des Ausscheidens.

Ein frühes Aus kann für den Betroffenen eine lange Wartezeit bedeuten. Nach gut einer Sekunde wechselt [client.js](../app/public/vectorfall/client.js) zur Zuschaueransicht. Die automatische Kamera wechselt alle sechs Sekunden, eine manuelle Auswahl existiert bereits. Der Ergebnisbildschirm zeigt die Unfallursache und mehrere Statistiken. Das erklärt den Ausgang oft erst deutlich später.

Die Arbeit von [Ryan, Rigby und Przybylski zur Motivation in Videospielen](https://selfdeterminationtheory.org/SDT/documents/2006_RyanRigbyPrzybylski_MandE.pdf) verbindet unter anderem erlebte Kompetenz und Entscheidungsspielraum mit Spielspaß. Für VECTOR FALL ergeben sich daraus drei prüfbare Fragen. Verstehe ich meinen Fehler? Kann ich selbst entscheiden, was ich als Nächstes mache? Gibt es einen Mitspieler, dessen Rennen mich persönlich interessiert? Die folgenden Ideen sind Hypothesen für dieses Spiel.

## Was vergleichbare Spiele tun

| Vorbild | Belegte Mechanik | Übertragung auf die LAN-Runde |
| --- | --- | --- |
| [F-ZERO 99](https://en-americas-support.nintendo.com/app/answers/detail/a_id/63249/~/how-to-update-f-zero-99) | Gewinne gegen Rivalen beeinflussen die Fähigkeitswertung. | Einen persönlichen Gegner aus dem Mittelfeld hervorheben. Wer seinen Rivalen schlägt, hat auch als Siebter etwas erreicht. |
| [Trackmania · Cup of the Day](https://doc.trackmania.com/play/how-to-play-cotd/) | Die Qualifikation führt zu Leistungsgruppen. Die erste K.-o.-Runde ist eine Aufwärmrunde ohne Ausscheiden. | Die LAN-Gruppe zusammenlassen. Bei neuen Spielern eine gemeinsame kurze Einführungsfahrt anbieten. Der vorhandene Startschutz reicht für eingespielte Gruppen. |
| [SpeedRunners](https://store.steampowered.com/app/207140/SpeedRunners/) | Bis zu vier Läufer können sich mit Gegenständen und Waffen gegenseitig aus dem Bild drängen. | Ursache und Wirkung eines Angriffs für beide Seiten zeigen. Die vorhandenen Abwehrzeiten erhalten. Ein allein durch die Kamera verursachtes Aus passt nicht zur persönlichen Verfolgerperspektive. |
| [Fall Guys · Explore](https://www.fallguys.com/news/fall-forever-update) | Spieler können eine Strecke überspringen oder nach dem Ziel direkt die nächste suchen. | Nach einem frühen Aus eine Beschäftigung anbieten, ohne die laufende Runde zu verlassen. Explore ist ein Beispiel für Wahlfreiheit außerhalb des Wettkampfs. |

## Erste drei Versuche

### 1 · Fehler verstehen und die Stelle erneut fahren

Beispiel für die eigene Auswertung nach einem Unfall an einem Querträger

> **Platz 8 · Querträger**  
> Beim Durchflug war dein Gleiter zu hoch.  
> **Stelle üben**　 **Finale ansehen**

War Compression bereits aktiv und der Gleiter noch im Sprung, muss der Text auf die Fluglage hinweisen. Dem Spieler einen fehlenden Tastendruck zu unterstellen, wäre in diesem Fall falsch. Auf den genauen Eingabezeitpunkt nur verweisen, wenn er tatsächlich rekonstruiert werden kann. Die Position im letzten Clientbild allein genügt dafür nicht.

- Die bestätigte Ursache und Platzierung verwenden. Noch während der Runde die übrigen Fahrer unbehelligt lassen. Kein automatischer Zeitlupeneffekt.
- Für einen ersten Prototyp nur vorherige, bereits gefahrene Streckenabschnitte wiedergeben. Vom letzten stabilen Zustand vor dem Hindernis starten. Die Stelle beim Originaltempo üben, ohne Vorschau auf kommende Gefahren.
- Dasselbe Canvas nutzen und den Kameramodus wechseln. Die Trainingsfahrt bleibt lokal, ohne Eingaben an den Server, Wertung, Ghost-Rekord oder Einfluss auf andere Fahrer. Bei Rundenende sofort zur gemeinsamen Siegerehrung wechseln.
- Nach einer gegnerischen Attacke ohne rekonstruierbaren Zustand die Zuschaueransicht anbieten. Sie bleibt jederzeit mit einem Tastendruck erreichbar.

### 2 · Ein Rivale pro Runde

Ab vier menschlichen Piloten freiwillig einen Rivalen wählen oder einen Vorschlag aus dem benachbarten Ergebnis der letzten Runde anzeigen. Bei zwei Fahrern reicht das vorhandene Finale. Bots klar kennzeichnen. Bei einem geteilten Rang bleibt auch der Vergleich unentschieden.

Beispiel für das Ergebnis

> **Platz 7 · Vor Mika**  
> Du hast den nächsten Querträger noch geschafft.  
> **Direktvergleich heute 2 – 1**

Die zweite Zeile nur zeigen, wenn das tatsächlich zutrifft. Während der Fahrt genügt eine dezente Markierung in der bestehenden Pilotenleiste. Die Zuschauerautomatik kann beim Rivalen beginnen und nach dessen Ausscheiden zum Finale wechseln. Keine zusätzlichen Ghosts, Zielhilfen, Angriffsprioritäten oder Cup-Punkte. Maßgeblich bleibt die serverseitige Platzierung aus [engine.mjs](../app/games/vectorfall/engine.mjs).

### 3 · Angriffe verständlicher machen

Die bisherige Logik erlaubt eine Abwehr und blockiert Angriffe im Finale. Beides beibehalten. Nach bestätigter Abwehr erscheint beim Angreifer kurz „Drohne abgewehrt“, beim Verteidiger „Stabilisator erfolgreich“. Für eine eindeutige Zuordnung muss der Server Angreifer, Ziel und bestätigtes Ergebnis zusammenführen. Ein bloß verschwundenes Warnsymbol kann auch den Übergang ins Finale bedeuten. Bei gleichzeitigem Streckenhinweis hat die Fahranweisung Vorrang.

Erst wenn sich die Wartezeit trotz Übung als störend erweist, würde ich im freien Spiel eine kurze Serie mit drei Läufen vergleichen. Für ein solches Format müssten Zeitlimit und Gleichstände vorab feststehen. Eine zweite, parallel zur Party-Session laufende Cup-Wertung würde die gemeinsamen Ergebnisse unnötig erschweren.

## So würde ich den Nutzen prüfen

Zunächst dieselben Gruppen mit vier, acht und zwölf Personen spielen lassen, möglichst mit unterschiedlichem Können. Die Reihenfolge zwischen Ausgangsversion und Testversion wechseln. Für jeden Versuch nur eine neue Mechanik aktivieren. Vergleichbare Seeds und identische Tempoeinstellungen nutzen.

| Frage | Beobachtung |
| --- | --- |
| Lernen die Fahrer aus einem Fehler? | Vor der Erklärung nach der vermuteten Ursache fragen. Beim nächsten ähnlichen Hindernis die Erfolgsquote vergleichen. |
| Wollen früh Ausgeschiedene weiterspielen? | Freiwillige Revanchen im zuerst ausgeschiedenen Drittel, Zeit bis zur nächsten eigenen Eingabe und Wahl zwischen Zuschauen und Üben vergleichen. |
| Entsteht ein persönlicher Wettbewerb? | Nach dem Gegner fragen, an den sich die Spieler erinnern. Prüfen, ob ein Duell auch ohne Gesamtsieg motiviert und ob einzelne Personen gezielt bedrängt werden. |
| Bleibt das Spiel fair und lesbar? | Fehlreaktionen bei gleichzeitigen Hinweisen und subjektiv empfundene Fairness vergleichen. Framezeiten und Anzahl der Ghosts kontrollieren. |

Es liegen noch keine Daten aus einem solchen Spielertest vor. Automatisierte Fahrten belegen technische Funktion und Bildzeiten. Ob eine Änderung mehr Spaß macht, entscheiden hier die beobachteten Entscheidungen und Rückmeldungen der Spieler.

