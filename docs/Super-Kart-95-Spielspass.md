# Super Kart ’95 – Vorschläge für mehr Spielspaß

Diese Vorschläge sind Ideen für Spieltests. Die Zahlen sind Startwerte für den Vergleich. Die bestehenden Classic-Regeln bleiben als Referenz wählbar.

## Im LANcade-Spiel umgesetzt

- **Abwehr.** Bei einem roten Panzer zeigen Pfeil und Warnton die Annäherung an. Der Hinweis beginnt bei einer geschätzten Restzeit von höchstens 0,8 Sekunden. Auf kurze Entfernung bleibt weniger Zeit. Bei „Halten“ die Itemtaste mit Banane oder Panzer gedrückt lassen. Gegen den blauen Stachi die Super-Hupe einsetzen, sobald „Hupe!“ erscheint. Der Balken zeigt die Zeit bis zur Explosion. Erfolgreiche Abwehr wird mit einem eigenen Ton bestätigt.
- **Erholung.** In eigenen und erweiterten Rennen schützt ein blinkendes Kart während eines erzwungenen Drehers und noch 36 Simulationsschritte nach Rückkehr der Kontrolle vor weiteren gegnerischen Items. Arena und SNES-Voreinstellung behalten ihre bisherigen Schutzzeiten.
- **Linienwahl.** Unter „Regeln“ lässt sich „Münzlinie außen“ für Schnellrennen und Grand Prix aktivieren. An einer Kurve pro Strecke gibt es drei türkis markierte Münzen, die jedes Kart pro Runde selbst sammeln kann. Der Weg innen ist kürzer. Außen gibt es bei drei Münzen und eingeschaltetem Drift-Turbo einen blauen Schub von bis zu einer halben Sekunde. Eine stärkere Ladung bleibt erhalten.
- **Zuschauen.** Nach der Zielsequenz folgt die Kamera dem Verfolger im engsten laufenden Duell. Die Pfeile und die Fahrerliste wechseln zum Wunschfahrer. „Auto“ schaltet zurück. Beim Zuschauen ist die maximale Restzeit zu sehen, im Cup danach der Countdown zum nächsten Start. Im Schnellrennen zeigt der Endstand das knappste Zielpaar bis 0,1 Sekunden Abstand.
- **Revanche.** Am Endstand eines Schnellrennens kann der Host die gleiche Strecke erneut oder gespiegelt starten. Der Klick bestätigt die eigene Bereitschaft und wartet bei Bedarf auf die übrigen Fahrer. „Andere Strecke“ führt zur Auswahl. Party-Sessions folgen weiterhin dem Spielplan.

## KI im LANcade-Rennen

Die KI steuert über die normalen Tasten. Bei identischem Fahrer, Zustand und gleichen Eingaben gelten dieselben Regeln für Tempo, Schlupf, Rampen, Wandkontakte, Abstürze und Bergung. Das gilt auch bei ausgewähltem SNES-Regelpaket. Der separate Referenz-Core behält seine eigenen CPU-Abläufe.

Die Raumleitung stellt unter **Spieler** für jeden Bot **Leicht**, **Mittel** oder **Schwer** ein. Der erste Bot startet auf Mittel. Weitere Bots übernehmen die zuletzt gewählte Stufe des vorherigen Bots. Bei einem Karttausch oder einer neuen Startaufstellung im Cup bleibt die Stufe beim Bot. Im Zeitfahren gibt es keine Bots.

| Bot-Stärke | Reaktion ab Warnung | Umgang mit der Münzlinie |
| --- | --- | --- |
| Leicht | 24 Schritte, etwa 400 ms | Nimmt gut erreichbare Linien bei niedrigem Münzstand. |
| Mittel | 14 Schritte, etwa 233 ms | Ordnet sich früher ein und nutzt größere seitliche Abstände. |
| Schwer | 7 Schritte, etwa 117 ms | Prüft bis zu vier Anfahrten mit der Fahrphysik auf einer Kopie des eigenen Karts. Verwirft ungeeignete Wege. |

Die Reaktionszeit beginnt erst mit der Warnung für das eigene Kart. Das Item muss vorhanden und einsetzbar sein. Die Hupe braucht zusätzlich Reichweite. Ein kurzer Angriff kann die Abwehr unterlaufen. Bei roten Panzern lässt die KI kreisende Items zur Deckung stehen und hält einzelne Bananen oder Panzer nur dort, wo es auch für Spieler erlaubt ist.

Die Münzlinie wird nur bei aktivierter Regel berücksichtigt. Jeder Bot muss die Münzen tatsächlich berühren. Verkehr, ein Treffer oder ein zu später Spurwechsel können den Versuch scheitern lassen. Ein voller Münzstand ohne verfügbaren Drift-Turbo bietet keinen Grund für den Umweg.

## Drei Änderungen für den ersten Testabend

| Priorität | Was die Spieler erleben | Was sich damit prüfen lässt |
| --- | --- | --- |
| 1. Abwehr im LAN | Ein kurzer ansteigender Warnton meldet einen roten Panzer hinter dem eigenen Kart. Ein kleiner Pfeil zeigt die Seite. Wer eine Banane hält, kann den Treffer abfangen. | Können auch Neulinge nach dem zweiten Rennen erklären, wie sie sich schützen? |
| 2. Zeitgewinn im Solo | An drei festen Punkten erscheint für eine Sekunde der Abstand zum eigenen Geist, etwa „−0,18 s“. Nach dem Ziel lässt sich die beste Kurve mit der vorigen Fahrt vergleichen. | Finden Fahrer selbst eine Stelle, an der sie bei der nächsten Fahrt Zeit gewinnen wollen? |
| 3. Faire Erholung | Nach dem letzten erzwungenen Dreher schützt ein kurzes Blinken vor dem nächsten Item. Wer wieder normal lenken kann, erhält zunächst 0,6 Sekunden Schutz. | Wie oft verliert jemand zweimal die Kontrolle, bevor er wieder vernünftig fahren kann? |

## Solo – Fortschritt spürbar machen

- **Kurventraining als freiwillige Wiederholung.** Nach einer Runde darf man eine schwierige Kurve direkt vor der Einfahrt neu starten. Zwei Linien lassen sich mit gleicher Startgeschwindigkeit vergleichen. Trainingsfahrten bekommen keine Bestzeit. Das verkürzt die Zeit zwischen dem Fehler und dem nächsten Versuch.
- **Eine Entscheidung pro Drift.** Die drei Funkenfarben bekommen kurze, unterscheidbare Töne. Die Strecke sollte an einzelnen Kurven zwei lohnende Optionen bieten. Ein früher blauer Turbo ermöglicht die enge Innenlinie. Wer länger lädt, gewinnt auf der folgenden Geraden, riskiert aber die Außenkante. Die beste Linie darf je nach Fahrerprofil wechseln.
- **Ein Rivale in Reichweite.** In einem Cup markiert die Punkteübersicht den nächsten Gegner, den man noch einholen kann. Bei Platz sieben bleibt ein konkretes Ziel für den letzten Lauf. Die KI darf unterschiedliche Linien, Risikobereitschaft und Item-Taktiken haben. Ihre Geschwindigkeit sollte denselben nachvollziehbaren Grenzen wie die der Spieler folgen.
- **Ein persönliches Ziel je Strecke.** Auf Ghost Valley etwa eine Runde ohne Bergung, auf Vanilla Lake eine Runde ohne Wandkontakt. Einsteiger wählen ein Ziel, Fortgeschrittene können die Einblendung ausblenden. Die Platzierung im Rennen bleibt davon unabhängig.

## Multiplayer – Spannung ohne lange Kontrollverluste

- **Gegenwehr braucht Vorlauf.** Die rote Warnung startet erst, wenn der Panzer auf dem eigenen Streckenabschnitt näher kommt. Als Testwert eignen sich 0,8 Sekunden bis zum erwarteten Einschlag. Prallt er an einer Ecke ab, endet die Warnung sofort. Eine gelungene Abwehr bekommt ein kurzes, eigenes Geräusch.
- **Trefferketten begrenzen.** Den Schutz aus dem ersten Test nur auf weitere gegnerische Items anwenden. Wände, Abstürze und Fahrfehler bleiben wirksam. Bestehende Schutzzeiten mit dem längeren Wert übernehmen. Kein zusätzliches Aufsummieren. Für den Ballonkampf separat testen.
- **Aufholen über Entscheidungen.** Ein sicherer Außenweg mit Münzen und ein enger Innenweg bieten unterschiedliche Chancen. Ein zurückliegender Fahrer kann das Risiko selbst wählen. Zuerst auf einer optionalen Übungsstrecke testen, damit Classic und Horizons ihre Strecken behalten.
- **Die Zeit nach dem Zieleinlauf nutzen.** Nach der kurzen Siegerfahrt automatisch das engste noch laufende Duell zeigen. Ein Tastendruck wechselt zum gewünschten Freund. Die Zeit bis zum nächsten Lauf bleibt sichtbar. Ein knapper Zieleinlauf kann mit beiden Porträts und der Zeitdifferenz hervorgehoben werden.
- **Revanche mit einem Tastendruck.** Nach einem Einzelrennen „Noch einmal“, „Mirror“ oder „Andere Strecke“ anbieten. Fahrer und Einstellungen bleiben erhalten. Bei einer geplanten Party-Session hat der Spielplan Vorrang.

## So würde ich testen

Zwei vergleichbare Gruppen fahren dieselben Strecken mit identischen Motoren, Fahrerprofilen und Item-Pools. Eine Gruppe beginnt mit den bisherigen Regeln, die andere mit der Änderung. Danach wechseln sie. Pro Vergleich wird nur eine Regel verändert.

Nach jedem Paar reichen drei kurze Fragen.

1. An welcher Stelle hattest du das Gefühl, durch dein Können etwas entschieden zu haben?
2. Welcher Zeitverlust fühlte sich unfair an, und warum?
3. Auf welche Strecke würdest du freiwillig sofort zurückkehren?

Zusätzlich zählen wir geglückte Abwehrversuche, Sekunden ohne Kontrolle, Positionswechsel in der letzten Runde und freiwillige Wiederholungen. Die Antworten von Einsteigern und erfahrenen Fahrern werden getrennt betrachtet. Wenn die Abwehr nur für Profis funktioniert, testen wir zuerst einen früheren Hinweis. Wenn der Schutz gute Angriffe entwertet, verkürzen wir die Dauer. Bei den Zeitzielen entscheidet, ob Spieler eine bessere Linie finden und von sich aus erneut starten.
