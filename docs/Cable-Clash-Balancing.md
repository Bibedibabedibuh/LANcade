# Cable Clash · Balancing für 2 bis 12 Spieler

Für die Standardrunde empfehle ich weiterhin **120 Sekunden, normales Tempo und Kabelabwurf**. Im direkten Vergleich mit abgeschaltetem Abwurf sanken die Crashs pro Bot von 3,60 auf 3,38. Die mittlere Punktzahl stieg dabei von 24,74 auf 25,04. Das spricht für einen nützlichen Fluchtweg bei überschaubarem Einfluss auf die Wertung.

## Vergleich der Spielstände

Die Abschlussserie umfasst 18.540 vollständige Serverpartien mit Bots. Pro Stand wurden dieselben 9.270 Kombinationen aus Startwert, Besetzung und Regeln simuliert. Der Zufallsverlauf kann ab der ersten abweichenden Entscheidung auseinanderlaufen. Für diese Serie wurden neue Startwerte verwendet. Die Versuche zur Abstimmung sind separat ausgewertet.

| Messgröße in gemischten Standardrunden | Vorher | Jetzt |
| --- | ---: | ---: |
| Punkte pro Bot | 22,79 | 25,11 |
| Crashs pro Bot | 4,84 | 3,34 |
| Abwürfe pro Bot | 1,49 | 1,18 |
| Sofort genutzte Abwurflücken | 11,00 % | 52,29 % |
| Crash binnen 2 s nach Abwurf | 79,92 % | 7,39 % |
| Crash binnen 2 s nach Wiedereinstieg | 3,60 % | 0,64 % |
| Wiedereinstiege nach rechts | 54,75 % | 29,08 % |
| Wartezeit, die 95 % der Wiedereinstiege einhalten | 2,67 s | 2,80 s |
| Durch Schnitte erzielte Punkte | 9,92 % | 7,69 % |
| Partien mit geteiltem ersten Platz | 2,04 % | 2,87 % |

## Unterschiede nach Spielerzahl

Je Stand wurden 1.080 Duelle und 324 Standardpartien je weiterer Spielerzahl simuliert. Punkte, Crashs, Schnitte und Abwürfe sind Mittelwerte pro Bot und Partie. Die beiden rechten Spalten zeigen die Crashquote innerhalb von zwei Sekunden nach dem jeweiligen Ereignis im neuen Stand.

| Plätze | Punkte | Crashs vorher → jetzt | Schnitte | Abwürfe | Nach Abwurf | Nach Rückkehr |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 26,61 | 3,11 → 2,65 | 0,57 | 1,22 | 5,69 % | 0,40 % |
| 3 | 26,72 | 3,20 → 1,80 | 0,32 | 0,98 | 3,92 % | 0,18 % |
| 4 | 25,84 | 4,79 → 3,13 | 0,53 | 1,37 | 7,38 % | 0,28 % |
| 5 | 25,97 | 4,35 → 2,78 | 0,49 | 1,13 | 6,25 % | 0,32 % |
| 6 | 25,25 | 5,16 → 3,50 | 0,67 | 1,27 | 7,68 % | 0,71 % |
| 7 | 25,88 | 4,65 → 3,01 | 0,57 | 1,07 | 6,00 % | 0,47 % |
| 8 | 25,34 | 5,41 → 3,70 | 0,68 | 1,23 | 7,95 % | 0,68 % |
| 9 | 25,00 | 4,73 → 3,22 | 0,60 | 1,13 | 7,64 % | 0,64 % |
| 10 | 24,44 | 5,19 → 3,66 | 0,73 | 1,20 | 7,88 % | 0,75 % |
| 11 | 24,49 | 5,15 → 3,57 | 0,68 | 1,12 | 7,92 % | 0,79 % |
| 12 | 23,78 | 5,49 → 3,89 | 0,80 | 1,22 | 8,65 % | 0,79 % |

Das Duellfeld misst jetzt 18 × 11 Felder. Im Vorversuch mit je 360 gemischten Duellen und identischer KI stiegen die Schnitte pro Bot beim Wechsel von 20 × 12 auf 18 × 11 von 0,29 auf 0,48. Auf 16 × 10 gab es 0,50 Schnitte, die Crashs stiegen aber von 2,70 auf 3,59. Für drei bis zwölf Plätze bleiben die bisherigen Größen erhalten. Zu dritt läuft die Partie am ruhigsten.

## Bot-Stärken

| Stufe | Punkte vorher → jetzt | Crashs vorher → jetzt | Schnitte jetzt |
| --- | ---: | ---: | ---: |
| Leicht | 10,06 → 19,88 | 9,15 → 4,56 | 0,50 |
| Mittel | 27,47 → 26,56 | 3,00 → 2,90 | 0,62 |
| Schwer | 30,84 → 28,88 | 2,35 → 2,55 | 0,81 |

Leichte Bots prüfen vor jeder Bewegung den verfügbaren Raum und schauen vier Schritte voraus, im Duell fünf. Mittel plant sechs, Schwer zwölf Schritte. Die stärkeren Stufen versuchen häufiger, dem Gegner den Weg abzuschneiden. Alle Stufen nutzen ausschließlich den sichtbaren Spielzustand. Die Eingabewarteschlangen der Gegner bleiben privat.

| Bessere Platzierung im direkten Vergleich | Duell | 3–6 Plätze | 7–12 Plätze |
| --- | ---: | ---: | ---: |
| Mittel vor Leicht | 80,28 % | 80,67 % | 77,61 % |
| Schwer vor Mittel | 77,22 % | 60,68 % | 58,36 % |
| Schwer vor Leicht | 93,19 % | 87,70 % | 83,58 % |

Jedes Paar der jeweiligen Stufen innerhalb einer Partie zählt einmal, Gleichstände zählen halb. Im Duell gab es je 360 Partien pro Paarung. Zuvor gewann Mittel alle Duelle gegen Leicht. Der Abstand zwischen Mittel und Schwer ist in großen Gruppen kleiner. Wie anspruchsvoll die Stufen für Einsteiger sind, bleibt in menschlichen Spielrunden zu prüfen.

## Wertung

* In den 396 Runden über 90 Sekunden fiel die letzte Längenwertung vorher immer auf Sekunde 80. Nun zählt die Länge bei 18, 36, 54, 72 und 90 Sekunden. Die anderen Rundendauern behalten den 20-Sekunden-Takt. Die Punkte pro Bot über 90 Sekunden stiegen von 15,13 auf 20,44. Dazu trägt auch die geänderte KI bei.
* Ein Schnitt zählt bis zum dritten zurückliegenden Kopffeld, wenn der Verursacher selbst überlebt. Neu platzierte Körperteile geben keine kostenlosen Schnittpunkte. Die Länge bleibt die wichtigste Punktequelle.
* Bei sieben bis zwölf Plätzen hätten ohne Schnittpunkte 34,36 % der Partien andere Erstplatzierte. Sechs statt drei Punkte hätten die Erstplatzierten in 25,72 % verändert. Diese Nachrechnung verwendet dieselben Fahrten und berücksichtigt geteilte Siege. Drei Punkte geben dem Abschneiden bereits Einfluss, ohne den Wert einer ganzen Längenwertung bei maximaler Länge zu erreichen.
* Geteilte Siege kommen bei 60 Sekunden mit hohem Tempo in 6,23 % und bei 90 Sekunden in 7,58 % der Runden vor. Bei 120 Sekunden sind es 2,87 %. Die Entscheidung über weniger Crashs und danach die Rekordlänge sowie die Session-Wertung bleiben unverändert.

## Abwurf und Wiedereinstieg

Die Bots vergleichen die erreichbaren Wege mit und ohne Abwurf. Der erste Schritt muss auch mit dem ungekürzten Kabel gelingen. Kurz vor der Wertung verzichten sie auf einen vermeidbaren Punktverlust, sofern ein Ausweg bleibt. Mindestlänge 7, Kosten von drei Gliedern, ein Warnschritt, zehn Sekunden Sperre und sechs Sekunden Futter für andere bleiben erhalten.

Die Messung der Lückennutzung erfasst nur, ob der abwerfende Bot in den ersten drei Bewegungen ein zusätzlich geöffnetes Feld betritt. Sie nimmt für das ungekürzte Kabel kein weiteres Wachstum an. Auch ein Abwurf, der erst später Platz verschafft, kann nützlich sein. Die Folgecrashquote beschreibt den zeitlichen Zusammenhang. Der Vergleich mit deaktiviertem Abwurf im ersten Absatz umfasst 1.584 gepaarte Spiele pro Variante.

Wiedereinstiege prüfen vier freie Schritte, zwei seitliche Ausgänge und Abstand zu anderen Köpfen vor dem Einsetzen des Kabels. Die Suche variiert die Richtung und wechselt die Reihenfolge der Wartenden. Aktive Spieler können weiterhin durch eine angekündigte Bahn fahren. Bei Gefahr wird eine neue Bahn gesucht. In Standardrunden betrug die längste gemessene Wartezeit 4,73 Sekunden.

Ein separater Vergleich mit je 2.880 gemischten Runden grenzt den Effekt ein. Mit neuer KI und alter Platzsuche lag die schnelle Folgecrashquote bei 0,73 %. Mit zusätzlichem Abstand zum Kabelende und wechselnden Richtungen lag sie bei 0,76 %, mit der zusätzlichen Prüfung drei Felder voraus bei 0,67 %. Der große Rückgang gegenüber dem ursprünglichen Spiel hängt überwiegend mit der Fahrweise zusammen. Die kleinen Unterschiede zwischen den Platzierungen allein sind kein belastbarer Nachweis eines großen Sicherheitsgewinns.

## Prüfumfang und Wiederholung

Pro Version liefen 4.320 gemischte Standardpartien, 594 je reiner Bot-Stufe, 1.584 mit deaktiviertem Abwurf, 594 über 60 Sekunden bei hohem Tempo, 396 über 90 Sekunden bei normalem Tempo und 594 über 180 Sekunden bei niedrigem Tempo. Alle elf Spielerzahlen kommen in jeder Gruppe vor. Bei den kurzen und langen Runden ändern sich Dauer und Tempo gemeinsam.

Die Mittelwerte der Standardrunden gewichten jeden Bot gleich. Die Folgecrashquoten verwenden nur Ereignisse mit zwei vollen Sekunden bis zum Rundenende. Vorher wurden 30.893 Crashs nach 38.656 Abwürfen sowie 4.410 nach 122.427 Wiedereinstiegen beobachtet. Jetzt waren es 2.281 nach 30.856 Abwürfen sowie 543 nach 84.549 Wiedereinstiegen.

Die folgenden Befehle starten die Abschlussserie für den aktuellen Spielstand und die Auswertung im Projektverzeichnis.

```powershell
node tests/cableclash-balance.mjs out/cableclash/wiederholung.json 3 9319
node tests/cableclash-report.mjs out/cableclash/wiederholung.json
```

Der optionale vierte Parameter der Simulation ist ein Verzeichnis mit einer anderen Version von `simulation.mjs`, `board.mjs` und `bots.mjs`. Die Auswertung kann mehrere JSON-Dateien vergleichen. Der ursprüngliche Stand liegt lokal in `out/cableclash/stand-20261221-014115`, die Ergebnisse in `out/cableclash/alt.json`, `neu.json` und `vergleich.txt`.

Zusätzlich bestanden 49 automatisierte Regel- und Integrationstests. Gegen die gebaute Windows-EXE liefen ein Browserduell mit Session-Wechsel, ein Trainingsplatz gegen elf Bots, ein gemischter Test mit zwei Browserprofilen und sechs Bots sowie ein Verbindungstest mit zwölf lokalen Clients. Die Browserprüfungen liefen automatisiert, die mobile Ansicht wurde emuliert. Spielgefühl, Bedienung auf echten Handys und die Wirkung von Netzwerkverzögerungen bei einer LAN-Party bleiben offen.
