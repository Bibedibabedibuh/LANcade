# Castle Wars · Armeen und Zauber

Jeder Spieler behält seine vier Bauplätze und seine eigene Flagge. Die Fraktion gehört dem Spieler. Daher können an derselben Burg menschliche und orkische Gebäude stehen. Das „i“ neben dem Bauangebot zeigt die Wirkung vor dem Kauf an.

| Menschen | Orks | Bau und Ausbau je | Wirkung |
|---|---|---:|---|
| Kaserne · Schwertkämpfer | Kriegerhütte · Axtkrieger | 100 Gold | Der Schild halbiert das erste Geschoss. Der erste Axtschlag pro gegnerischer Einheit trifft 50 % stärker. |
| Schießplatz · Bogenschütze | Wurflager · Axtwerfer | 100 Gold | Der Bogen reicht 25 % weiter und macht auf große Distanz 40 % mehr Schaden gegen Truppen. Die Axt springt mit einem Drittel Schaden auf genau einen weiteren Feind. |
| Stall · Ritter | Ogerlager · Oger | 150 Gold | Der Ritter stürmt beim ersten Kontakt vor und betäubt 1,5 s. Jeder dritte Treffer des Ogers gegen Truppen trifft auch einen benachbarten Feind. |
| Kapelle · Heiler | Tempel · Schamane | 150 Gold | Alle 6 s heilt der Heiler einen Verbündeten um bis zu 36 oder 47 LP. Der Schamane beschleunigt zwei Verbündete für 4 s um 30 oder 39 %. Der Effekt addiert sich nicht. |
| Werkstatt · Balliste | Schmiede · Katapult | 200 Gold | Beide bevorzugen die Zielburg und können sie aus größerer Entfernung beschießen als Truppen. Bolzen verursachen fünffachen, Steine vierfachen Burgschaden. Steine verursachen zusätzlich ein Drittel des Grundschadens bei bis zu drei nahen Feinden. |

**Ausbau.** Die Bauzeit beträgt fünf Sekunden. Der Ausbau belegt denselben Baumeister und pausiert die Produktion dieses Platzes. Rechtzeitig zum Wellensignal fertiggestellte Aufträge zählen bereits für diese Welle. Stufe II erhöht LP und Grundschaden neuer Truppen um 30 % auf ganze Punkte gerundet. Bei Unterstützern verbessert sie statt des Schadens die Fähigkeit. Verkauf bringt die Hälfte der Investition zurück. Einheiten im Feld behalten ihre Werte und ihren Auftrag.

**Marschwege.** Bei zwei Burgen mit jeweils mindestens vier Spielern gibt es zwei Angriffswege. Ab fünf Spielern auf jeder Seite gibt es drei. Die Spieler jeder Burg verteilen sich in Sitzreihenfolge auf die Wege. Die gestrichelte Linie zeigt den Weg der eigenen nächsten Welle. Bei anderen Aufteilungen bleibt das bisherige Straßennetz erhalten.

## Nahkampf und Gegenwehr

Schwertkämpfer, Axtkrieger, Ritter und Oger suchen neben einer besetzten Front einen freien Weg zum Gegner. Nach einem Treffer können Einheiten den Angreifer bis zu sechs Spielsekunden lang auch außerhalb ihrer üblichen Sichtweite verfolgen. Gegner in Schlagweite haben Vorrang. Fernkämpfer schießen aus dem Stand, sobald ihr Ziel in Reichweite ist. Nach dem Kampf gilt der bisherige Marschauftrag.

## Zauber wirken

Ein goldener Balken füllt sich während der Abklingzeit. Das abgedunkelte Symbol wird im Uhrzeigersinn wieder sichtbar. Die verbleibenden Sekunden stehen direkt auf der Schaltfläche. Aktiver Belagerungsschutz erscheint als drei Schilde vor der Burg.

1. Im Reiter **Zauber** eine **Zielburg** über die Liste oder auf der Karte wählen. Der **Feldbote** zeigt an, wie viele eigene Einheiten er umlenken kann. Ein Klick schickt alle freien Marschgruppen zur gewählten Burg. Wachen, Kämpfende, Helden und Truppen, die bereits dorthin ziehen, behalten ihren Auftrag. Die nächste Welle folgt der Flagge. Der Bote kann nach 45 Spielsekunden wieder aufbrechen.
2. **Belagerungsschutz** schützt mit einem Klick die eigene Burg unabhängig von der Zielauswahl. Sie erhält zehn Sekunden lang nur die Hälfte des Schadens, aufgerundet. Die Abklingzeit von 90 Spielsekunden beginnt beim Wirken und gilt für den Spieler und die Burg. Ein blauer Ring zeigt die verbleibende Wirkung an.

3. **Eilmarsch** beschleunigt eigene freie Marschtruppen für acht Spielsekunden um 20 %. Die Zielauswahl spielt dabei keine Rolle. Wachen, Helden und bereits erschöpfte Truppen sind ausgenommen. Der Zauber ist nach 45 Sekunden wieder bereit.
4. **Erschöpfung** markiert die gewählte Feindburg für 15 Spielsekunden. Der nächste frisch produzierte Nachschub, der in dieser Zeit ausrückt, läuft sechs Sekunden lang 20 % langsamer. Bei einer gemeinsamen Burg betrifft das alle Einheiten, die im selben Simulationsschritt ausrücken. Nach 60 Sekunden darf der Spieler erneut zaubern und die Burg kann erneut markiert werden.

Beide Tempoeffekte enden pro Einheit beim ersten Feindkontakt und lassen sich nicht stapeln. Alle vier Zauber stehen von Beginn an zur Verfügung. Ohne gültiges Ziel entsteht keine Abklingzeit.

## Schatzkisten

Nach zwei Spielminuten erscheint die erste Kiste, danach alle 90 Sekunden eine weitere. Der Fundort ist zehn Sekunden im Voraus auf der Minikarte sichtbar. Ein Klick auf die Schatzanzeige zeigt den Ort. Mit Rechtsklick auf die Kiste auf der Karte oder Minikarte schickst du deinen Helden dorthin. Er sammelt sie automatisch ein. Nach 60 Sekunden verschwindet sie.

Die Kiste enthält mit 60 % Wahrscheinlichkeit 25 Gold, mit 30 % einen Heiltrank und mit 10 % 50 Gold. Wer bereits einen Trank trägt oder keinen freien Rucksackplatz hat, erhält anstelle des Tranks 25 Gold. Bei gleichzeitiger Ankunft gewinnt der nähere Held, bei gleichem Abstand entscheidet das Los. Die Belohnung erhält nur der Besitzer dieses Helden.

Beim Einsammeln erscheint die Belohnung sechs Sekunden lang oben links. Andere Meldungen können sie nicht verdrängen.

## Umsetzung und Tests

- [Katalog und Balancing](../../app/public/thronewars/kingdoms.js), [Treffer und Fähigkeiten](../../app/games/thronewars/abilities.mjs), [Zauber und Wegberechnung](../../app/games/thronewars/spells.mjs)
- [Darstellung der Einheiten und Gebäude](../../app/public/thronewars/arsenal.js) mit Grafiken von Castle Carnage und vier zusätzlichen Bildsätzen aus dem vorhandenen lokalen Export. Die Anwendung benötigt keine weiteren Installationen.
- `node --test tests/castle-wars*.test.mjs` prüft unter anderem die zehn Bauketten, Treffer, Heilung und Abklingzeiten.
- `node tests/castle-wars-balance.mjs` spielt für jede der sechs Teamgrößen 30 Karten mit vertauschten Völkern. Die Ergebnisse sind eine Stichprobe für die Bot-Strategien.
- `node tests/thronewars-lan.cjs runtime/LANcade.exe` prüft zwölf lokale Verbindungen, alle vier Zauber und den gemeinsamen Zustand von Burg und Schatzkiste beim Wiedereinstieg.
- `node tests/castle-wars-browser.cjs runtime/LANcade.exe` prüft beide Völker, Oberfläche, Ausbau, Zauber und Schatzanzeige im Browser.
