# Clan Wars – Verteidigung und Grafiken

## Referenz

Für den Mechanikvergleich wurden die folgenden Dateien aus [Sir-Teo/web-coc, Stand 98c1808](https://github.com/Sir-Teo/web-coc/tree/98c18084e9552c45d4405acf7f346186e9c13d05) gelesen. Der [Projektvermerk](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/README.md) und die [Asset-Dokumentation](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/docs/ASSETS.md) unterscheiden eigenes Material und Inhalte des ursprünglichen Spiels. Die Spiellogik bleibt eine eigenständige Umsetzung. Die verwendeten Originalgrafiken stammen aus dem anschließend vom Projektinhaber bereitgestellten Archiv `web-coc-main.zip`.

| Untersuchte Mechanik | Umsetzung in Clan Wars |
|---|---|
| [Auswahl](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/wall-selection.ts) und [Versetzen von Mauern](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/wall-movement.ts) | Ein, drei oder fünf Segmente mit gemeinsamer Mitte. Der Host prüft die komplette Reihe. Bei Gefahr bleibt die Aufstellung fest. |
| [Mörser](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/mortar-attack.ts) | Flugzeit nach Entfernung, Zielpunkt beim Abschuss, Flächenschaden am Boden und ein sichtbarer Nahbereich auf dem 28-mal-28-Raster. |
| [Fallen](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/traps.ts) und [Garnison](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/practice-defense.ts) | Auslösung und Schaden berücksichtigen Flugziele. Die vorhandene Heimatreserve erhält direkte Rückrufbefehle und eine laufende Lageanzeige für die LAN-Partie. |

## Spielregeln aus dem bereitgestellten Archiv

Für den zweiten Abgleich wurden die Dateien direkt aus `web-coc-main.zip` gelesen. Die folgenden Pfade sind relativ zu `web-coc-main/src/game/`.

| Quelle | Anpassung an die gleichzeitige LAN-Partie |
|---|---|
| `grid.ts`, `model.ts` mit `canPlace`, `findSwapTarget` und `dragTo` | [Grundflächen und Tauschprüfung](../app/public/kronenkrawall/defense.js) für die kompakte Karte mit 28 × 28 Feldern. Die Burg bleibt zentral. Die vier Angriffsseiten beginnen außerhalb des Baugebiets. |
| `building-job.ts`, `../../reference/hud/building-cancellation-19.json`, `model.ts` mit `wallUpgradeTargets` | Auftragsnummer für den Abbruch eines laufenden Ausbaus mit 50 Prozent Erstattung. Sofortige Reihenverstärkung bezahlt nur ausbaufähige Segmente. |
| `subtile-path.ts`, `model.ts` mit `breachTarget` | [A*-Suche](../app/public/kronenkrawall/routes.js) in Halbfeldern bis zur Angriffsreichweite. Ein Mauerübergang kostet regulär sechs zusätzliche Felder. Sprenger suchen unter den Wegen zu den fünf nächsten Bauten nach einer Barriere. |
| `model.ts`, `healing.ts`, `healer-windup.ts` | [Host-Simulation](../app/games/kronenkrawall/engine.mjs) für Zielbindung, Angriffsphasen, Flächentreffer, Sprengung und Heilung. Jeder Verband handelt als Gruppe in Schritten von 50 Millisekunden. Der Host überträgt den Spielstand alle 250 Millisekunden. |

[Taktiktests](../tests/kronenkrawall-tactics.test.mjs) prüfen die Bau- und Kampfregeln mit festen Aufstellungen. Die [Browserprüfung](../tests/kronenkrawall-browser.cjs) umfasst einen Gebäudetausch durch Ziehen und die Routenvorschau.

### Größen und Platzierung

Die Grundflächen stammen aus `reference/full-client/progression.json`. Der [Import](../tools/clan-wars-balance.py) liest die Kantenlängen und Geschützreichweiten ein. Bei der LAN-Baufläche von 28 × 28 Kacheln ergeben sich 112 Startpunkte am Rand.

| Grundfläche | Gebäude |
|---|---|
| 4 × 4 | Burg, Heerlager, Werkstatt |
| 3 × 3 | Goldmine, Sägewerk, Hof, Kaserne, Schießplatz, Stall, Wachturm, Kanone, Magiergilde, Tempel, Schmiede, Wunder, Markt, Runenturm, Lagerhaus, Flak, Mörser |
| 2 × 2 | Bauhütte |
| 1 × 1 | Mauer, Tor, Falle |

Für Sägewerk und Hof gelten die Maße eines Sammlers, für Schießplatz und Stall die einer Kaserne. Tempel, Markt und Tor orientieren sich an Zauberfabrik, Goldlager und Mauer. Aufwertungen ändern die belegten Kacheln nicht. Die Bauvorschau markiert die gesamte Fläche. Versetzen, Tausch, Wegfindung und Angriff prüfen dieselben Kacheln. Bei gerader Kantenlänge liegt der Mittelpunkt zwischen den vier mittleren Kacheln.

Die Modelle verwenden die Projektion aus `world-portraits.ts` und `village-projection.ts` mit einem Maßstab von 1,2 bei 32 Pixeln halber Kachelbreite. Die sichtbaren Teile dürfen je Ausbaustufe unterschiedlich groß sein. Für jede Mauerstufe gibt es vier Varianten für einzelne Pfosten, die beiden Anschlussrichtungen und Ecken. Die dekorativen Dorfwege entfallen. Die Angriffsvorschau zeigt weiter den geplanten Anmarsch.

## Wirtschaft und Truppenstärke

Der [Import](../tools/clan-wars-balance.py) liest `reference/shop/construction-19.json`, `reference/full-client/combat.json` und die Änderungen aus `reference/troops/research-gaps-19.json` direkt aus dem bereitgestellten Archiv. Zum Erneuern der [Wertetabellen](../app/public/kronenkrawall/balance-data.js) im Projektverzeichnis `python tools/clan-wars-balance.py C:/Temp/web-coc-main.zip` ausführen. Die Umrechnung für LAN-Partien steht in [rules.js](../app/public/kronenkrawall/rules.js).

### Produktion und Bau

Alle starten mit leerem Lager und einer Burg. Die ersten Lieferungen erhält man einmalig während des Aufbaus. Eine Mine, ein Sägewerk oder ein Hof auf Stufe 1 produziert vor Boni pro Minute 360 Einheiten bei 10 Minuten Spielzeit, 120 bei 30 Minuten und 60 bei 60 Minuten. Die Ausbaustufen entsprechen den Archivstufen 1, 2 und 4. Jeder Ausbau verdoppelt den Grundertrag. Ein Gebäude pausiert während des Ausbaus. Fällt der letzte Produzent eines Rohstoffs aus, liefert die Burg nach dem Einstieg 18 Prozent einer einfachen Produktion zur Überbrückung.

Für Gebäude mit direkter Entsprechung bestimmen die archivierten Preise und Zeiten die Kostenkurve. Die Beträge sind für kurze Runden komprimiert und auf Gold und Holz verteilt. Die Burg kann in jeder Stufe ohne zusätzliches Lager ausgebaut werden. Ein bezahlter Ausbau läuft während der Reparatur weiter. Das Gebäude wird aktiv, sobald beides abgeschlossen ist.

| Ziel | Gold | Holz | Lager je Rohstoff nach Ausbau |
|---|---:|---:|---:|
| Dorf | 220 | 165 | 900 |
| Stadt | 350 | 265 | 1.050 |
| Festung | 635 | 485 | 1.200 |
| Imperium | 1.150 | 875 | 1.350 |

### Ausbildung und Kampfrhythmus

In `src/game/model.ts` dauert die reguläre Ausbildung in web-coc null Sekunden. In der LAN-Partie bleiben Brot, Gold und eine kurze Warteschlange für den Nachschub relevant. Bei normalem Tempo und einer Kaserne der Stufe 1 dauert ein Auftrag über fünf Milizen nach dem Einstieg 3, 5 oder 8 Sekunden bei 10, 30 oder 60 Minuten. Während des Einstiegs dauert jeder Schritt höchstens sechs Sekunden ab Auftragsbeginn.

Die Truppenkarten zeigen Lebenspunkte, Schaden oder Heilung pro Sekunde, Platzbedarf, Bewegungstempo, Reichweite und Angriffstakt. Miliz und Bogenschützen belegen jeweils einen Platz, Schildwachen drei und Drachen acht. Auch Aufträge, entsandte Verbände und Rückkehrer zählen. Der Platzbedarf beschränkt die Armeegröße. Jede Einheit hat die vollständigen Lebenspunkte und Schadenswerte aus dem Archiv. Rammbock und Katapult haben eigene Platzkosten, da web-coc Belagerungsmaschinen separat begrenzt. Der Sprenger hat den 40-fachen Schadensfaktor gegen Hindernisse, der Plünderer den doppelten gegen Rohstoffgebäude.

In der Belagerung gleicht der Gebäudeschutz des Verteidigers die Zahl der angreifenden Armeen aus. Er sinkt im Laufe der Partie und im letzten Viertel schneller. Die Spieler sehen den Schutz und die Zeit bis zum Schlussangriff in der eigenen Burg und bei der Zielauswahl. Wer endgültig aufgibt, zählt für Gebäudeschutz, Burgschutz und den bestehenden Feuerkraftbonus nicht mehr mit. Eine Verbindungsunterbrechung innerhalb der Rückkehrfrist ändert daran nichts.

- **Duell** – Der anfängliche Schutz gegen Truppen nimmt in den ersten 45 % der Spielzeit zusätzlich ab. Im letzten Viertel verliert die Burg schneller Schutz. Es gibt keinen zusätzlichen Feuerkraftbonus. Erdbeben treffen die Burg mit dem vollen regulären Anteil.
- **Garnison im Duell** – Die Heimtruppen pausieren beim ersten Ausbau der verteidigten Burg höchstens 60 Sekunden, beim zweiten höchstens 90 Sekunden. Für die letzten beiden Ausbauten beträgt die Grenze in 25- und 35-Minuten-Duellen 165 Sekunden. Pro Minute Abstand zu diesen Spielzeiten sinkt die Grenze um 25 Sekunden bis auf 90 Sekunden. Die Pause endet spätestens mit dem Ausbau. Die Burgansicht zeigt die tatsächliche Pause vor dem Ausbau und die Restzeit währenddessen. Dauert der Ausbau länger, feuern sie anschließend auf der bisherigen Stufe weiter. Erst mit Bauende steigen die Burgstufe und ihre Lebenspunkte. Reparatur und Frost blockieren weiterhin das Feuer. Ohne Heimtruppen schießt die Burg nie.
- **Drei bis sechs Spieler** – Weil die Armeen selten gleichzeitig angreifen, zählt jede weitere Armee für den Gebäudeschutz etwas weniger. Bei vier und fünf Angreifern berücksichtigt ein Zuschlag in kurzen Runden, dass mehrere Wellen schon früh zusammen eintreffen können. Ab 25 Minuten entfällt der Zuschlag.
- **Lagerkapazität** – Der Schutzbonus durch die Lagerkapazität erreicht bei Gruppen ab einer Partiedauer von 30 Minuten mit 116 Plätzen sein Maximum. Im Duell steigt er langsamer und erreicht dasselbe Maximum bei 130 Plätzen ab einer Partiedauer von 35 Minuten.
- **Ab fünf angreifenden Armeen** – Die Burg erhält zusätzlichen Schutz gegen Truppen, damit aufeinanderfolgende Wellen sie seltener schon während des Ausbaus zerstören. Für fünf, sechs, sieben und ab acht Armeen steigt der bisherige Burgschutzfaktor um bis zu 40, 50, 60 bzw. 70 Prozent. Andere Gebäude, Erdbeben, Feuerkraft und Kampfdaten bleiben unverändert. Endgültig ausgeschiedene Spieler zählen sofort nicht mehr mit.
- **Partiedauer** – Der Zuschlag steigt zwischen 10 und 20 Minuten von null auf seinen vollen Wert. Bis 25 Minuten bleibt er dort. Bei 30 Minuten beträgt er ein Viertel, da der Schutz aus der Lagerkapazität hier bereits sein Maximum erreicht. Von 35 bis 45 Minuten gelten drei Viertel des Zuschlags, bei 60 Minuten ein Viertel. Dazwischen ändert er sich linear. Während einer Partie sinkt der Schutz wie bisher mit der Zeit und im letzten Viertel schneller.

In der Horde berücksichtigt die Wellenstärke den Platzbedarf. Wellen mit Belagerungsgerät bringen eine Maschine und auf den anderen Wegen Begleittruppen.

### Lebenspunkte und Schaden

Die Werte gelten vor Forschung, Rüstung, aktiven Fähigkeiten und Zaubern. Der Host übernimmt die Gebäudestufen aus `reference/full-client/progression.json`. Der Burgschutz in Belagerungen verringert eingehenden Truppenschaden. Der HP-Wert der Burg bleibt derselbe wie in allen anderen Modi. [Automatisierte Tests](../tests/kronenkrawall-health.test.mjs) prüfen alle Stufen und messen den tatsächlichen Schaden im Kampf.

| Gebäudetypen | HP ab Stufe 1 |
|---|---|
| Burg | 400 / 800 / 1.600 / 2.000 / 2.400 |
| Goldmine, Sägewerk, Hof | 75 / 150 / 300 |
| Kaserne, Schießplatz, Stall | 100 / 200 / 250 |
| Werkstatt | 1.000 / 1.100 / 1.200 |
| Wachturm | 380 / 420 / 460 |
| Kanone | 300 / 360 / 420 |
| Magiergilde | 500 / 550 / 600 |
| Tempel | 425 / 470 / 520 |
| Schmiede | 700 / 800 / 900 |
| Wunder (Clanburg) | 600 / 1.200 / 1.800 |
| Markt, Lagerhaus | 150 / 300 / 450 |
| Runenturm | 4.747 / 5.050 / 5.353 |
| Mauer, Tor | 100 / 200 / 400 |
| Falle | 1 / 1 / 1 |
| Heerlager | 100 / 150 / 200 |
| Flak | 800 / 850 / 900 |
| Bauhütte | 250 / 1.000 / 1.300 |
| Mörser | 400 / 450 / 500 |

| Einheit auf Stufe 1 | HP | Schaden/s | Je Treffer |
|---|---:|---:|---:|
| Miliz | 45 | 9 | 9 |
| Schildwache | 400 | 12 | 24 |
| Bogenschützen | 22 | 8 | 8 |
| Keilerreiter | 270 | 60 | 60 |
| Plünderer | 25 | 11 | 11 |
| Sprenger | 20 | 10 | 10 plus 6 bei Tod |
| Rammbock | 5.500 | 250 | 325 |
| Katapult | 1.700 | 127 | 674,624 je Dreiersalve |
| Magier | 75 | 50 | 75 |
| Heiler | 500 | 36 Heilung | 25,2 Heilung |
| Lakaien | 58 | 38 | 38 |
| Drachen | 1.900 | 140 | 175 |

Gegen Mauern und Tore gilt der 40-fache Schaden des Sprengers, der zehnfache des Rammbocks und der achtfache Direktschaden des Katapults. Der Heiler erreicht bei Helden 55 Prozent seiner üblichen Wirkung. Katapulte verlieren im Kampf 17 HP pro Sekunde. Ihre Brandflächen wirken während des Angriffs bis zu 75 Mal im Abstand von 0,4 Sekunden. Jeder Impuls verursacht einen Schadenspunkt, an Mauern und Toren 25. Der zusätzliche Brandschaden steigt über fünf Sekunden auf 80 pro Sekunde. Überlappende Flächen teilen sich diese Grenze je Gebäude.

Die acht Rollen verwenden fünf Heldenprofile. Jede Zelle enthält HP und Grundschaden pro Sekunde. Die Spalten nennen jeweils die LAN-Stufe und die entsprechende Archivstufe.

| Rolle | 1 → 1 | 2 → 5 | 3 → 10 | 4 → 15 | 5 → 20 |
|---|---:|---:|---:|---:|---:|
| Königin | 580 / 136 | 630 / 150 | 699 / 169 | 775 / 192 | 861 / 217 |
| Paladin, Barbar | 1.445 / 102 | 1.595 / 110 | 1.805 / 122 | 2.042 / 134 | 2.309 / 148 |
| Erzmagier, Ingenieur | 850 / 43 | 923 / 49 | 1.025 / 61 | 1.148 / 77 | 1.275 / 94 |
| Waldläuferin, Händlerin | 2.508 / 340 | 2.678 / 375 | 2.890 / 402 | 3.103 / 432 | 3.315 / 456 |
| Nekromant | 200 / 173 | 368 / 191 | 578 / 216 | 788 / 244 | 998 / 277 |

### Bewegung und Angriff

Der [Import](../tools/clan-wars-balance.py) liest die Kampfwerte aus `reference/full-client/combat.json`. Tempo und Reichweite sind dort in Hundertsteln einer Kachel angegeben, die Zeit zwischen zwei Angriffen in Millisekunden. Die fünf Heldenprofile stammen aus `reference/heroes/catalog.json`. Die Schildwache verwendet weiterhin das Kampfprofil Giant. Ein Verband hat die Summe der Lebenspunkte seiner Mitglieder. Jeder noch lebende Kämpfer trägt seinen eigenen Treffer bei.

| Einheit | Kacheln/s | Reichweite in Kacheln | Erster Treffer nach Zielbindung in s | Abstand in s |
|---|---:|---:|---:|---:|
| Miliz | 2,2 | 0,4 | 1 | 1 |
| Schildwache | 1,5 | 1 | 1,5 | 2 |
| Bogenschützen | 3 | 3,5 | 1 | 1 |
| Keilerreiter | 3 | 0,6 | 1 | 1 |
| Plünderer | 4 | 0,4 | 1 | 1 |
| Sprenger | 3 | 0,5 | 1 | einmalig |
| Rammbock | 1,5 | 1,5 | 0,75 | 1,3 |
| Katapult | 0,8 | 10,05 | 4,48 | 5,312 je Salve |
| Magier | 2 | 3 | 1,5 | 1,5 |
| Heiler | 2 | 4,5 | 0,2 | 0,7 |
| Lakaien | 4 | 2,25 | 1 | 1 |
| Drachen | 2 | 2,5 | 1,25 | 1,25 |
| Königin | 3 | 5 | 0,75 | 0,75 |
| Paladin, Barbar | 2 | 1 | 1,2 | 1,2 |
| Erzmagier, Ingenieur | 2 | 7 | 0,75 | 1,8 |
| Waldläuferin, Händlerin | 3 | 3 | 0,4 | 1,2 |
| Nekromant | 3 | 4,5 | 0,45 | 0,85 |

Die Werte gelten ohne Fähigkeiten, Ausrüstung und Zauber. Sie sind unabhängig von der Partiedauer. Der Marsch zwischen Inseln und Burgen bleibt von der gewählten Partiedauer abhängig. Die [Wegsuche](../app/public/kronenkrawall/routes.js) misst die Entfernung zum nächsten Punkt der Gebäudegrundfläche. Sie kürzt den letzten Wegabschnitt an der Reichweitengrenze, auch bei Bruchteilen einer Kachel.

Die erste Angriffsphase und die anschließende Erholung folgen `garrison-kinds.ts`. Beim Katapult runden `native-flame-flinger.ts` und `native-burst-timing.ts` die Pause von 5 Sekunden auf 79 Schritte zu je 64 Millisekunden. Zusammen mit zwei Abständen von 128 Millisekunden zwischen den drei Schüssen ergibt das 5,312 Sekunden von Salvenbeginn zu Salvenbeginn. Der Host verrechnet Treffer im nächsten 50-Millisekunden-Schritt und behält die genauen Zeitpunkte für die nächste Salve, die Animation und den Ton bei.

### Verteidigungsgebäude

Der [Import](../tools/clan-wars-balance.py) liest die Standardwaffen der Stufen 1 bis 3 aus der bereitgestellten ZIP. Die Werte stammen aus `reference/full-client/progression.json` und `combat.json`. Die Tabelle zeigt die Grundwerte vor Forschung, Zaubern, Heldenfähigkeiten, Rüstung und dem Mehrspielerbonus des Belagerungsmodus. Die drei Schadenswerte je Spalte stehen für die drei Ausbaustufen.

| Gebäude | Ziele | Kacheln | Abstand in s | Schaden/s | Schaden pro Treffer |
|---|---|---:|---:|---|---|
| Wachturm | Boden und Luft | 10 | 0,5 | 11 / 15 / 19 | 5,5 / 7,5 / 9,5 |
| Kanone | Boden | 9 | 0,8 | 7 / 10 / 13 | 5,6 / 8 / 10,4 |
| Runenturm (Monolith) | Boden und Luft | 11 | 1,5 | 150 / 175 / 193 | 225 / 262,5 / 289,5 plus Bonus |
| Flak | Luft | 10 | 1 | 80 / 110 / 140 | 80 / 110 / 140 |
| Mörser | Boden | 4–11 | 5 | 4 / 5 / 6 | 20 / 25 / 30 |
| Falle (Bombe) | Boden | 1,5 | einmalig | – | 20 / 24 / 29 |

Die Reichweite gilt ab der Gebäudemitte einschließlich beider Grenzen. Der Wachturm spannt den Bogen beim Anvisieren 5 von 24 Bildern einer Sekunde lang. Der Monolith lädt 0,75 Sekunden und trifft ein Ziel. Sein Bonus beträgt je nach Stufe 11, 12 oder 13 Prozent der maximalen Lebenspunkte eines einzelnen Soldaten oder Helden. Der Bonus bleibt bei Raserei gleich.

Mörsergranaten fliegen fünf Kacheln pro Sekunde zum anvisierten Punkt und treffen Bodenziele im Umkreis von 1,5 Kacheln. Die Bombe explodiert 1,5 Sekunden nach Auslösung im Umkreis von drei Kacheln um ihren Standort. Wer rechtzeitig aus dem Bereich läuft, entgeht dem Treffer. Die Burg hat in den fünf spielbaren Stufen keine eigene Waffe. Die stationierte Reserve verteidigt sie weiterhin als LAN-Garnison.

Die [Verteidigungstests](../tests/kronenkrawall-defense.test.mjs) messen Schusszeitpunkte, Reichweitengrenzen und tatsächlichen Verlust an Lebenspunkten im Host.

### Gemessener Fortschritt

Median der erreichten Zeitpunkte in Minuten und Sekunden bei „Kampf um die Krone“ mit Standardeinstellungen. Je Dauer wurden vier Partien mit zwölf Bots und gleichmäßig verteilten Schwierigkeitsgraden simuliert. Die Startwerte des Zufallsgenerators waren 7351, 912, 8031 und 224. Alle 48 Bots je Dauer erreichten das Imperium. Die Zeitpunkte sind Beobachtungen aus der Simulation. Menschliche Spieler können die Altersstufen jeweils erreichen, sobald sie die Bauvoraussetzungen erfüllen und die Kosten bezahlen.

| Partie | Dorf | Stadt | Festung | Imperium |
|---|---:|---:|---:|---:|
| 10 Minuten | 1:17 | 3:10 | 5:33 | 7:51 |
| 30 Minuten | 3:54 | 9:40 | 17:29 | 24:14 |
| 60 Minuten | 7:50 | 19:27 | 35:37 | 49:04 |

Die [Balancingtests](../tests/kronenkrawall-balance.test.mjs) prüfen unter anderem eine vollständige Entwicklung bis zum Weltwunder mit 70 Prozent Startvorräten und 75 Prozent Bautempo ohne Beute, Inseln, Helden oder Ereignisse.

## Gesamtvergleich mit web-coc

Das Archiv enthält 54 Baueinträge, 90 Truppeneinträge einschließlich Varianten, 23 Zauber, sechs Heldenprofile, 19 Übungen und 109 Kampagnenabschnitte. Diese Zahlen beschreiben den Datenbestand. Sie sind keine Liste regulär gleichzeitig spielbarer Inhalte. Die LAN-Partie beginnt für alle mit derselben Ausgangslage und endet nach spätestens 10 bis 60 Minuten. Es gibt keine dauerhafte Dorfentwicklung, Kampagne oder langfristige Clanverwaltung.

| Bereich | Umsetzung und Grenze des Vergleichs |
|---|---|
| Aufbau und Fortschritt | 24 Bautypen auf 28 × 28 Feldern. Die fünf Zeitalter ersetzen die langfristige Rathausentwicklung. Preise und Wartezeiten skalieren mit dem Partietempo. |
| Bewegung und Kampf | Zwölf Truppentypen bewegen sich in Verbänden. Reichweite, Mauerbruch, Heilung und Geschützfeuer werden vom Host berechnet. Das Archiv bildet auch einzelne Figuren ab. |
| Weltkarte und Angriffe | Aufklärung, Aufstellung am Rand, Wellen, Rückruf und Reaktion auf laufende Angriffe sind Teil derselben Echtzeitpartie. Die 109 Kampagnenabschnitte werden nicht nachgespielt. |
| Bedienung und Spielerführung | Baupläne, Ausbildung, Angriffe, Verteidigung und Ausrüstung werden situationsbezogen angeboten. Die Übungen des Archivs dienen als Grundlage für Hinweise während der Partie. |
| Darstellung und Ton | Die lokale Bibliothek hält das Bildmaterial für den Vergleich vor. Das Spiel lädt die verwendeten Grafiken, Animationen und Tonaufnahmen. Die Zuordnungen und Ergänzungen sind unten dokumentiert. |
| Helden und Zauber | Acht Heldenrollen mit fünf Ausrüstungspaaren, zwei wechselbaren Hauptfähigkeiten und sechs Zaubern. Jeder Held kämpft als eigenständige Einheit und kann die eigene oder eine verbündete Burg verteidigen. |
| KI und Mehrspieler | Die KI spielt in denselben acht Modi wie die Menschen. Freischaltungen, Kosten und Kampfregeln gelten für beide. Der Host synchronisiert bis zu zwölf Plätze und Zuschauer. |

Der [Archivvergleich](../tools/clan-wars-check.py) prüft mit `python tools/clan-wars-check.py C:/Temp/web-coc-main.zip` die 100 direkt verwendeten Grafiken und erzeugt 176 Dateien in einem temporären Verzeichnis neu. Wenn die lokale Bibliothek vorhanden ist, prüft er zusätzlich 5.085 Dateien gegen ZIP und Prüfsummen. Das prüft die Herkunft und Reproduzierbarkeit der Daten. Die Spielregeln werden separat getestet.

Die [Partiesimulation](../tools/clan-wars-simulate.mjs) läuft mit `node tools/clan-wars-simulate.mjs` für acht Modi mit je zwölf Bots über 10, 30 und 60 Minuten oder bis zum vorzeitigen Sieg. Sie prüft unter anderem Ressourcen, Lebenspunkte, Zauberstufen und Platzierungen. Mit `node tools/clan-wars-simulate.mjs --balance` lassen sich die Medianwerte und die Belagerungen wiederholen.

### Belagerung im Vergleich

Die Tabelle zeigt Siege der Angreifer gegen einen gleich starken Verteidiger bei den Standardeinstellungen. Jeder Durchlauf nutzt eine der drei Stufen aus der Lobby. Der Verteidiger spielt auf Platz eins, die Helden folgen der Platzreihenfolge. Für jede Kombination bleiben die acht Startwerte gleich. Zur Wiederholung dient `node tools/clan-wars-simulate.mjs --siege 2 all --extended --minutes=10,15,20,25,30,35,40,45,50,55,60`. Statt `all` sind einzelne Stufen von 0 bis 2 oder `mixed` für wechselnde Stufen möglich. Bei wechselnden Stufen verteidigt immer ein leichter Bot.

| Duell | Leicht | Mittel | Schwer | Gesamt |
|---|---:|---:|---:|---:|
| 10 Minuten | 3/8 | 6/8 | 6/8 | 15/24 |
| 15 Minuten | 5/8 | 6/8 | 5/8 | 16/24 |
| 20 Minuten | 4/8 | 4/8 | 2/8 | 10/24 |
| 25 Minuten | 4/8 | 4/8 | 5/8 | 13/24 |
| 30 Minuten | 5/8 | 4/8 | 5/8 | 14/24 |
| 35 Minuten | 5/8 | 4/8 | 3/8 | 12/24 |
| 40 Minuten | 4/8 | 6/8 | 3/8 | 13/24 |
| 45 Minuten | 4/8 | 5/8 | 3/8 | 12/24 |
| 50 Minuten | 2/8 | 3/8 | 4/8 | 9/24 |
| 55 Minuten | 6/8 | 4/8 | 5/8 | 15/24 |
| 60 Minuten | 5/8 | 6/8 | 4/8 | 15/24 |
| Gesamt | 47/88 | 52/88 | 45/88 | 144/264 |

Im direkten Vergleich über 10, 15, 20, 25, 30, 45 und 60 Minuten gewann zuvor in acht von 21 Kombinationen immer dieselbe Seite. Jetzt gewann in jeder Kombination jede Seite mindestens einmal. Der früheste Fall einer Burg in den 264 Duellen lag bei 31 % der Spielzeit.

Ein Kontrolllauf mit den zusätzlichen Startwerten 21893, 503781, 819023 und 723123 über dieselben elf Spielzeiten ergab 79 Angreifersiege in 132 Duellen. Ein weiterer Durchlauf mit dem Startwert 673041 deckte jede einzelne Minute von 10 bis 60 auf allen drei Stufen ab. Dort gewannen die Angreifer 101 von 153 Duellen. Dieser Lauf prüft die Zwischenzeiten mit einer einzigen Ausgangslage pro Kombination.

### Ausbaupause bei 25 und 35 Minuten

Bei der bisherigen Pause von 90 Sekunden erreichte die nächste Welle die Burg oft erst, als die Heimtruppen schon wieder feuerten. Die längere Pause gibt einer einzelnen Armee mehr Zeit für einen Folgeangriff. Bauzeit, Lebenspunkte, Schaden, Angriffstakt, Schutz und Zauber bleiben unverändert.

Vergleich mit denselben 24 Startwerten je Botstärke, jeweils Siege der Angreifer bei gleicher Botstärke auf beiden Seiten.

| Duell | Vorher | Jetzt | Leicht | Mittel | Schwer |
|---|---:|---:|---:|---:|---:|
| 25 Minuten | 14/72 | 33/72 | 11/24 | 9/24 | 13/24 |
| 35 Minuten | 20/72 | 35/72 | 16/24 | 10/24 | 9/24 |

Die ersten zwölf Startwerte umfassen die acht Startwerte der Tabelle und den Kontrolllauf. Für 24, 26, 34 und 36 Minuten stiegen die Angreifersiege mit diesen zwölf Startwerten von zusammen 47 auf 70 in 144 Duellen.

```sh
node tools/clan-wars-simulate.mjs --siege 2 all --minutes=25,35 --seeds=7351,912,8031,224,2333,4950,101,518,21893,503781,819023,723123,778,41191,7271,59337,786423,20491,20261231,761,1010,21420,914829,30012
```

### Gruppen

Für `node tools/clan-wars-simulate.mjs --siege 3 all` die Platzzahl auch auf 4, 6 und 12 setzen. Jede Stufe spielt mit vier Startwerten über 10, 30 und 60 Minuten. Die Angaben zählen wieder die Siege der Angreifer.

| Botstärke | Vor dem zusätzlichen Burgschutz | Jetzt | 10 Minuten | 30 Minuten | 60 Minuten |
|---|---:|---:|---:|---:|---:|
| Leicht | 27/48 | 24/48 | 9/16 | 5/16 | 10/16 |
| Mittel | 26/48 | 23/48 | 9/16 | 5/16 | 9/16 |
| Schwer | 23/48 | 21/48 | 8/16 | 4/16 | 9/16 |
| Gesamt | 76/144 | 68/144 | 26/48 | 14/48 | 28/48 |

In der zusätzlichen Gruppenstichprobe mit 3, 4, 6 und 12 Spielern gewannen die Angreifer bei 25 Minuten 21 von 48 und bei 35 Minuten 23 von 48 Partien. Zuvor waren es jeweils 32 von 48. Bei zwölf Spielern über beide Spielzeiten sank die Zahl der Angreifersiege von 24 auf 13 in 24 Partien. Die längere Garnisonspause gilt nur bei einem verbliebenen Angreifer.

### Burgschutz bei mindestens fünf Angreifern

Die folgenden 210 Vergleichspartien nutzen vor und nach der Anpassung dieselben Besetzungen, Helden und Startwerte. Die Tabelle zählt Angreifersiege. Die Stichproben überschneiden sich mit den obigen Messungen.

| Partiedauer | Teilnehmer einschließlich Verteidiger | Vor dem zusätzlichen Burgschutz | Jetzt |
|---|---|---:|---:|
| 15 Minuten | 6, 9, 12 | 12/18 | 11/18 |
| 20 Minuten | 6, 9, 12 | 17/18 | 8/18 |
| 25 Minuten | 6 bis 12 | 50/54 | 22/54 |
| 30 Minuten | 6, 12 | 16/24 | 9/24 |
| 35 Minuten | 6 bis 12 | 43/54 | 25/54 |
| 45 Minuten | 6, 9, 12 | 16/18 | 12/18 |
| 60 Minuten | 6, 12 | 13/24 | 12/24 |
| Gesamt | | 167/210 | 99/210 |

Zur Wiederholung für jede angegebene Platzzahl `node tools/clan-wars-simulate.mjs --siege 6 all --minutes=25,35 --seeds=7351,912` ausführen und die Dauer entsprechend wählen. Bei 6 und 12 Spielern über 25, 30, 35 und 60 Minuten entfällt `--seeds`, damit alle vier Standardstartwerte verwendet werden.

In dieser Stichprobe gewannen die Angreifer auf Leicht 29 von 70 Partien, auf Mittel und Schwer jeweils 35 von 70. Bei zwölf Spielern und 30 Minuten fielen in der Vergleichsreihe drei von zwölf Burgen. Mit den vier weiteren Startwerten 2333, 4950, 101 und 518 fielen fünf von zwölf.

Bei neun Spielern verteilen die Bots ihre Angriffe neu. Zuvor konnten zwei Armeen gleichzeitig die Heimreserve binden. Im Kontrolllauf mit sechs Startwerten gewannen die Angreifer 52 von 108 Partien. Zur Wiederholung dient `node tools/clan-wars-simulate.mjs --siege 9 all --minutes=15,20,25,30,35,45 --seeds=7351,912,8031,224,2333,4950`.

Bei vier Spielern und 30 Minuten gewann der Angriff zunächst nur einmal in zwölf Partien. Mit zwölf weiteren Startwerten kamen 15 Siege in 36 Partien hinzu. Einzelne Startwerte, Helden und Aufstellungen können die Ergebnisse stark beeinflussen. Die Stichproben erlauben keine Vorhersage für Partien mit Menschen.

### Mittlere Botstärke in großen Belagerungen

Für den Vergleich des Eisblock-Einsatzes bleiben der zusätzliche Burgschutz, die Kampfwerte und die übrigen KI-Entscheidungen in beiden Durchläufen gleich. Die 70 Partien der Stufe Mittel aus der obigen Tabelle bilden die erste Reihe. Alle Plätze spielen auf Mittel. Jede Zeile nennt die Siege der Angreifer.

| Vergleich | Bisher | Mit Eisblock bei koordinierten Angriffen |
|---|---:|---:|
| Erste Reihe | 43/70 | 35/70 |
| Weitere Besetzungen und Startwerte | 40/62 | 31/62 |
| Sechs zusätzliche Startwerte | 21/36 | 12/36 |
| Gesamt | 104/168 | 78/168 |

Die Ergebnisse unterscheiden sich je nach Dauer. Bei 25 Minuten gewannen die Angreifer 19 von 56 Partien, bei 35 Minuten 32 von 56. Andere Spielzeiten sind mit weniger Partien vertreten.

Zur Wiederholung `node tools/clan-wars-simulate.mjs --siege 6 1 --minutes=25,35 --seeds=2333,4950` jeweils für die folgenden Einstellungen ausführen. Die Ergebnisse enthalten die erste Reihe nur einmal.

- Über 25 und 35 Minuten mit 6 und 12 Spielern die Startwerte 2333 und 4950 verwenden. Bei 8, 10 und 11 Spielern zusätzlich 8031 und 224 einbeziehen.
- Bei 12 Spielern über 30 Minuten die Startwerte 2333, 4950, 101 und 518 verwenden.
- Bei 9 Spielern über 15, 20, 25, 30, 35 und 45 Minuten mit 8031, 224, 2333 und 4950 spielen. Für 30 Minuten zusätzlich 7351 und 912 einbeziehen.
- Für die dritte Reihe über 25 und 35 Minuten mit 6, 9 und 12 Spielern die Startwerte 303752, 91207, 86238, 721, 80817 und 27991 verwenden.

## Helden und Zauber

[Der Import](../tools/clan-wars-magic.py) liest mit `python tools/clan-wars-magic.py C:/Temp/web-coc-main.zip` die Kataloge unter `reference/heroes` und `reference/troops` sowie die Zauber-, Helden- und Ausrüstungswerte aus `reference/full-client/combat.json`. Die [Rohwerte](../app/public/kronenkrawall/magic-data.js) und [Spielregeln](../app/public/kronenkrawall/magic.js) verwenden dieselben Stufen für Anzeige und Kampf.

### Helden als Einheiten

Der [Host](../app/games/kronenkrawall/champions.mjs) führt ab dem Dorf pro Spieler genau eine Figur. In der eigenen Burg hält sie Wache. Beim Marsch kann der Spieler sie mit ★ allein oder mit Truppen entsenden. Bei gemischter Aufstellung hat sie einen eigenen Einsatzpunkt am Rand. Die Wegvorschau berücksichtigt ihre Reichweite und Flugfähigkeit. Auf einer Insel kämpft die Figur gegen fremde Verbände und kann das Ziel selbst erobern. An einer verbündeten Burg übernimmt sie die Wache. Ein eigener Rückruf holt nur den Helden zurück und lässt den übrigen Angriff weiterlaufen.

Die Wache sucht Ziele im Umkreis von zwölf Feldern um die Burgmitte, merkt sich den Gegner und kehrt danach zu einem freien Wachposten zurück. Der Barbar und der Paladin treffen nur Bodenziele. Der fliegende Nekromant überquert Mauern. Gewöhnliche Kampftruppen können die gegnerische Wache in Waffenreichweite angreifen. Plünderer, Sprenger und Belagerungsgeräte konzentrieren sich weiter auf Gebäude. Die Entscheidung zwischen Ausfall und Verteidigung gilt auch für Bots. Im Teamkrieg helfen erfahrene Bots bedrohten Verbündeten ohne eigene Wache.

| ZIP-Quelle | Übernahme |
|---|---|
| `reference/heroes/catalog.json`, `src/game/native-heroes.ts` | [Kampfwerte](../app/public/kronenkrawall/champions.js) aus fünf Profilen auf den Archivstufen 1, 5, 10, 15 und 20. Die Rollen übernehmen die Lebenspunkte und den Schaden pro Sekunde dieser Stufen direkt. Die originalen Abstände zwischen Angriffen bleiben auf allen fünf Stufen erhalten. |
| `src/game/defending-heroes.ts`, `src/game/native-hero-regeneration.ts` | Zielbindung, Reichweite, Luftziele, Frost und Erholung. Für LAN-Partien gilt eine eigene Erholungszeit. Nach einem Rückruf bleiben Verletzungen erhalten. Außerhalb eines Angriffs heilt die Figur daheim in höchstens 15 Sekunden. Bei 0 HP kehrt sie nach 26 bis 51 Sekunden vollständig geheilt zurück. Sie belegt keinen Lagerplatz. |
| `public/assets/heroes-native`, `src/game/hero-native-scene.ts` | [Animationen](../app/public/kronenkrawall/champion-art.js) aus 19 Originalbögen mit 3.240 Einzelbildern in acht Richtungen für Stand, Bewegung, Angriff und Niederlage. Königin, Barbar, Erzmagier, Waldläuferin und Nekromant verwenden Queen, King, Warden, Champion und Prince. Paladin, Ingenieur und Händlerin nutzen farblich abgesetzte Varianten von King, Warden und Champion. |
| `reference/heroes-journey/catalog.json`, `src/game/heroes-journey.ts` | Die 15 Sterne der langfristigen Aufgabe sind für eine Runde auf drei gekürzt. Einmalig 60 Erfahrung für drei verschiedene Erfolge. Es gibt keinen Übertrag auf die nächste Partie. |

Zur Heldenreise zählen Inseln und Angriffssterne bei Anwesenheit des Helden, je Ziel und Erfolg nur einmal. Dazu kommen jeweils ein Stern für einen persönlich besiegten Verband, ein selbst zerstörtes Gebäude und eine Aktivierung unter 75 Prozent Lebenspunkten. In „Die Horde“ zählen stattdessen verschiedene vollständig abgewehrte Wellen. Die [Tests](../tests/kronenkrawall-heroes.test.mjs) decken die acht Rollen, Zielprüfung, eigene Flanke, Verbündete, Sturz, Heilung, Rückruf und Belohnungen ab.

### Fähigkeiten und Zauber

Ab dem Dorf aktiviert der Spieler die Fähigkeit im Rat oder im Kampf. Die Heldenstufe steigt alle 60 Erfahrungspunkte bis Stufe fünf. Abschüsse geben je einen Punkt, Eroberungen zwölf, Raubzüge zwanzig und jeder Burgausbau nach dem Dorf dreißig. Die Heldenstufen verwenden die Ausrüstungsstufen 1 bis 5 aus der ZIP. Die Aktivierung heilt den Helden um seine eigene Regeneration plus die Heilwerte seiner beiden Gegenstände, höchstens bis zu seinen maximalen HP. Bei einem tödlichen Treffer aktiviert sich eine bereite Fähigkeit automatisch.

| LAN-Rolle | Standardfähigkeit und zweiter Gegenstand |
|---|---|
| Königin | 4,2 bis 4,8 Sekunden unsichtbar und 340 bis 730 zusätzlicher Schaden pro Treffer. Sie ruft 5 oder 10 vorübergehend unsichtbare Bogenschützen. |
| Paladin, Barbar | Die Wutphiole gibt zehn Sekunden lang 120 oder 130 % zusätzlichen Schaden und 2,25 oder 2,8 Felder pro Sekunde mehr Tempo. Dazu kommen 8 oder 16 Barbaren in Gruppen von bis zu fünf. |
| Erzmagier, Ingenieur | Der Ewige Foliant schützt im Radius 9 für 2,2 bis 3,7 Sekunden mit einer Sekunde Nachwirkung. Das Lebensjuwel gibt Verbündeten im Kreis 50 bzw. 60 % zusätzliche HP, höchstens 640 bzw. 750 pro Einheit. Alle 0,3 Sekunden gilt der stärkste erreichbare Schutz. Verbrauchter Schutz füllt sich innerhalb der Aura nicht wieder auf. |
| Waldläuferin, Händlerin | Der Wurfschild trifft nach 933 ms Vorbereitung bis zu vier verschiedene Ziele für je 1.000 oder 1.250 Schaden. Die automatische Rettung überspringt die Vorbereitung. Das königliche Juwel heilt zusätzlich um 1.200 oder 1.450 HP. |
| Nekromant | Die Dunkle Kugel durchdringt eine Reihe von Gegnern mit Radius 5 und 45 oder 55 Schaden. Sie verlangsamt Bewegung und Angriffe acht bzw. neun Sekunden lang um 20 bzw. 25 %. Zwei fliegende Helfer erscheinen und der Held tarnt sich eine Sekunde lang. |

Für die durchgehende LAN-Partie bleibt die Fähigkeit nach 45 bis 41 Sekunden erneut nutzbar. Verstärkungen gehören zum jeweiligen Helden und verschwinden bei Rückruf, Sturz oder Ablösung. Sie kosten keine Lagerplätze. Ab der Stadt kann der Spieler in einer aktiven Schmiede die Hauptfähigkeit durch Wutphiole oder Ewigen Folianten ersetzen und durch erneute Auswahl zur Standardfähigkeit zurückkehren. Die zweite Fähigkeit bleibt erhalten. Während Hinmarsch, Rückkehr und Erholung ist die manuelle Aktivierung gesperrt.

Der erste Impuls folgt beim Blitz nach 0,9 Sekunden, bei allen anderen Zaubern nach 1,5 Sekunden. Die Radien sind in Kartenfeldern angegeben. Mehrere Werte in einer Zelle gelten in Reihenfolge für die drei Zauberstufen.

| Freischaltung | Zauber | Radius | Wirkung ab dem ersten Impuls |
|---|---|---|---|
| Dorf | Heilung | 5 | 41 Impulse alle 0,3 s über 12 s für 615 / 820 / 1.025 HP. Helden erhalten 55 %. |
| Dorf | Eisblock | 5 | Friert beide Seiten 7 s ein. Verbündete erleiden 86 / 88 / 90 % weniger Schaden. |
| Stadt | Blitz | 2 | 150 / 180 / 210 Schaden und 0,1 s Betäubung. Burg, Wunder und Lager bleiben verschont. |
| Stadt | Frost | 3,5 | Gegnerische Truppen und Geschütze stoppen für 2,5 / 3 / 3,5 s. |
| Festung | Raserei | 5 | 60 Impulse in 18 s, 130 / 140 / 150 % zusätzlicher Schaden und 2,5 / 2,75 / 3 zusätzliche Felder pro Sekunde. Eine Sekunde Nachwirkung je Impuls. Helden erhalten den halben Bonus. |
| Imperium | Beben | 3,5 / 3,8 / 4,1 | Fünf Impulse alle 0,4 s treffen beim ersten Beben für insgesamt 14,5 / 17 / 21 % der maximalen Gebäude-HP. Weitere Beben verwenden die eigene Mauerkurve bzw. die ungeraden Teiler 3, 5, 7 usw. für andere Gebäude. Lager bleiben verschont. |

Beim Ausbau zum Dorf steht für den ersten Zauber mindestens eine Ladung bereit. Jeder Zauber kostet 35 Mana und löst eine gemeinsame Sperre von sechs Sekunden aus. Für entfernte Ziele müssen eigene Truppen vor Ort sein. Verbesserungen auf Stufe zwei und drei erfordern mindestens Stadt beziehungsweise Festung und eine aktive Schmiede. Der Rat zeigt Kosten und Wirkungswerte vor dem Kauf. Der [Host](../app/games/kronenkrawall/magic.mjs) speichert die Stufe beim Wirken, damit nachträgliche Verbesserungen laufende Felder unverändert lassen. [Regeltests](../tests/kronenkrawall-magic.test.mjs) prüfen unter anderem Mehrfachklicks, verbündete Ziele und ausgeschaltete Spieloptionen.

## Spielerführung

[Die Einstiegshilfe](../app/public/kronenkrawall/tutorial.js) folgt dem Prinzip von `src/game/opening-missions.ts` und `reference/campaign/opening-raid-19.json`. Erst eine abgeschlossene Aktion im Spielstand zählt. Die zwölf Originalmissionen umfassen auch einen geskripteten Überfall, Namenseingabe und Rohstoffgeschenke. In der LAN-Partie beginnt jeder mit der Burg und leeren Vorräten. Das Tutorial pausiert die gemeinsame Uhr nicht und vergibt keine zusätzlichen Belohnungen.

- **Aufbau.** Der Hinweis unterscheidet Auswahl, Platzierung und Bauzeit. Der orange Pfeil markiert einen Vorschlag. Das Gebäude lässt sich auch auf einem anderen freien Feld platzieren. Auf Sägewerk, Goldmine, Hof und Kaserne folgt die Miliz.
- **Erste Expedition.** Der Stern auf der Weltkarte empfiehlt ein Ziel. Auf einer freien Insel genügen anfangs fünf Milizionäre für den Vorschlag. Sind mehr verfügbar, kann ein Teil zu Hause bleiben. Entsenden bleibt ein eigener Befehl. Nach dem Aufbruch erklären die Hinweise Ankunft, Kampf, Halten und Rückruf. In der Horde und als Verteidiger einer Belagerung steht die Burgwache im Vordergrund.
- **Erster Burgangriff.** Die vier Schritte betreffen Truppen, Zugang, Befehl und Kontrolle der Route. Vorschläge berücksichtigen die Heimreserve, Angriffe auf die eigene Burg, Mauern und aktive Geschütze. Die manuelle Bedienung bleibt jederzeit verfügbar. Bei einer Mauer und passenden Einheiten erklärt der Hinweis die Reihenfolge von Schildwachen und Sprengern aus den Übungen 91 und 93.
- **Freischaltungen.** Neue Gebäudetypen erscheinen im Ausbauplan. Sobald die benötigte Ausbildungsstätte oder Schmiede einsatzbereit ist, führt „Ausprobieren“ zur passenden Karte. „Verstanden“ blendet den Hinweis für die laufende Spielansicht aus. Nach erneutem Laden können Hinweise wieder erscheinen. Das Freischaltungsjournal bleibt zugänglich.

Der [Import](../tools/clan-wars-tutorial.py) liest die Grafik und Bewegungsdaten des Übungspfeils aus `reference/hud/battle-controls-19.json` und die Einsatzmengen aus `reference/practice/catalog.json`. Zum Aktualisieren im Projektverzeichnis `python tools/clan-wars-tutorial.py C:/Temp/web-coc-main.zip` ausführen. Die Einstellung für reduzierte Bewegung hält den Pfeil ruhig. Die [Tests zur Spielerführung](../tests/kronenkrawall-tutorial.test.mjs) ergänzen die [Browserprüfung](../tests/kronenkrawall-browser.cjs).

## Bot-Strategie

Die ZIP von web-coc enthält Kampagnendörfer, Armeevorlagen und skriptgesteuerte Übungen. Die [Bot-KI](../app/games/kronenkrawall/bots.mjs) überträgt diese Vorlagen auf laufende Mehrspielerpartien. Der Host prüft die Befehle der Bots über dieselben Regeln für Bauplätze, Kosten, Freischaltungen und Marschzeiten wie bei menschlichen Spielern.

- **Basenbau** folgt den relativen Gebäudeabständen der Übungen 91, 93, 95 und 94. Die Bots drehen die Pläne, passen sie an das 28×28-Feld an und halten Platz für fünfteilige Mauerreihen frei. Sie verteilen Geschütze so, dass sich ihre Schussfelder an den Zugängen überlappen.
- **Ausbildung** orientiert sich an den Truppenverhältnissen dieser Übungen und der Armeevorlage `EV_TH12_HotHogSummer`. Bereits ausgebildete, bestellte und entsandte Einheiten zählen mit. Bei starker Flak setzen Bots stärker auf Bodentruppen. Außer bei Belagerungen bestellen sie Sprenger erst nach Sichtung einer Mauer am gewählten Zugang.
- **Angriffe** richten sich nach dem Spielziel. Im Goldrausch zählen erreichbare Rohstoffe, beim König des Hügels die zentrale Insel. Schildwachen können vorangehen, gefolgt von Sprengern nach einer Sekunde oder anderen Truppen nach zwei Sekunden. Bei Belagerungen koordinieren die Angreifer ihre Abmärsche über die reguläre Startverzögerung. Ab vier angreifenden Armeen bekämpft eine gezielt die Heimreserve. Erst ab neun angreifenden Armeen ist eine zweite für die Heimreserve vorgesehen. Dann steht ein weiterer Platz für den Angriff auf Türme zur Verfügung. Nach einer endgültigen Aufgabe verteilen die Bots ihre Rollen neu. Menschliche Spieler wählen ihre Befehle weiterhin selbst. Ein einzelner Angreifer wechselt ab dem Dorf zwischen Türmen und Burg und konzentriert sich im Schlussangriff auf die Burg. Ab Festung und 180 Lagerplätzen sammelt er bis zu 80 % der Kapazität für eine Welle. Kurz vor Ablauf entfällt diese erhöhte Schwelle.
- **Verteidigung** beginnt mit einer Heimreserve. Bei drohender Übermacht können Bots Truppen zurückrufen und rechtzeitig vor dem Einschlag eine Mauer oder Flak bauen. Unter Beschuss verschieben sie den Ausbau der Burg kurzzeitig, damit diese weiterfeuert.
- **Fähigkeiten und Zauber** setzen Bots am jeweiligen Einsatzort ein. Sie nutzen die Standardausrüstung ihres Helden. Vor der eigenen Burg zielen sie bei Blitz und Frost auf Gruppen, halten starke Angreifer mit Eisblock auf oder heilen den verwundeten Helden.

Leicht, Mittel und Schwer reagieren alle vier, drei bzw. zwei Spielsekunden. Leichte Bots schicken eine Welle und verzichten auf Zauber. Mittlere Bots staffeln ihre Angriffe und nutzen defensive Zauber. Bei Belagerungen zaubern sie auch im Angriff. Verteidigt ein mittlerer Bot gegen mindestens fünf Armeen, kann er Eisblock vor der Heldenheilung einsetzen, sobald mindestens drei verschiedene Gegner gleichzeitig die Basis angreifen. Dafür muss die anvisierte Gruppe über 300 Lebenspunkte haben und darf noch nicht eingefroren sein. Der Zauber muss freigeschaltet und einsatzbereit sein. Schwere Bots prüfen zusätzlich den Laufweg durch gegnerische Schussfelder, verbessern Zauber und setzen bei der Burgverteidigung in der Belagerung auch Eisblock ein.

In der Belagerung planen Bots ihre Wirtschaft mit einem vom Startwert und Platz abhängigen Zeitversatz. Sekundenbruchteile gehen zwischen Entscheidungen nicht verloren. Im Duell verschiebt sich der Sparbeginn für den Burgausbau um bis zu vier Prozent der Partiedauer. Der Angreifer prüft die Ausbildung zusammen mit dem Ausbau. Bei gemeinsamen Angriffen füllen die Bots ihre Warteschlange auch zwischen den Bauentscheidungen auf. Reguläre Wellen starten frühestens mit 55, 60 bzw. 65 Prozent der Lagerkapazität und mindestens neun belegten Plätzen.

## Grafikbestand und Laufzeit

[Der Import](../tools/clan-wars-art.py) erfasst alle 4.501 Bilddateien des bereitgestellten Archivs. 4.231 liegen im öffentlichen Spielverzeichnis, die übrigen in Entwürfen, Tests und Dokumentation. Dazu kommen 584 JSON-Dateien mit Grafikdaten, der Zuordnung der Truppenbilder und den beiden Geschützmodellen. Das lokale Verzeichnis `out/kronenkrawall/web-coc/` behält die Quellpfade und ein SHA-256-Verzeichnis. Das ZIP wird als Datenquelle gelesen. Es werden keine Programme aus dem Archiv gestartet.

Für einen erneuten Import mit Python und Pillow genügt `python tools/clan-wars-art.py C:/Temp/web-coc-main.zip`. Ohne Archivargument wird die lokale Bibliothek verwendet. Der Import kontrolliert die Prüfsummen, kopiert 100 verwendete Bilddateien unverändert nach `app/public/kronenkrawall/art/` und schreibt [catalog.js](../app/public/kronenkrawall/catalog.js). Die Auswahl folgt der Reihenfolge von [rules.js](../app/public/kronenkrawall/rules.js). [art.js](../app/public/kronenkrawall/art.js) zeichnet die Bilder mit ihren tatsächlichen Seitenverhältnissen. Die Laufzeit lädt sie bei Bedarf aus dem lokalen Spielpaket. Die vollständige Bibliothek, die Quellarchive und der fremde Programmcode bleiben außerhalb des Pakets.

| Bereich | Zuordnung |
|---|---|
| Burg | Die fünf Zeitalter verwenden die Rathausmotive 1, 5, 8, 12 und 15. Weltkarte, Heimat und Zeitraffer zeigen die erreichte Stufe. |
| Ausbau | Für 16 weitere Gebäude sind je drei Stufen aus dem Katalog ausgewählt. Die übrigen sieben Gebäudetypen behalten ihr eigenes Motiv mit Stufenmarkierung. |
| Verteidigung | Wachturm mit Bogenschützin, Kanone, Mörser, Luftabwehr, Monolith als Runenturm, Mauer und Bombe. Trümmer bleiben während der Reparatur sichtbar. |
| Armee | Alle zwölf Typen erhalten eigene Porträts und Bewegungssequenzen. Während des Ladens stehen die Bildstreifen aus `camp-troops` zur Verfügung. |
| Rat | Vier gelieferte Heldenporträts und vier Ergänzungen. Das gleiche Symbol kennzeichnet einen Zauber im Journal, im Rat und beim Auslösen. |
| Gelände | Die Lichtung stammt aus `environment/terrain-field-v4.webp`. Die Weltkarte verwendet weiterhin das Meer und die Inseln von Clan Wars. |

[Der Browsertest](../tests/kronenkrawall-browser.cjs) lädt auch die seltenen Motive aus der laufenden Version, kontrolliert die Grenzen aller Bildausschnitte und die sichtbaren Pixel und zeichnet Gebäude und Truppen in den unterschiedlichen Zuständen.

## Animationen aus dem Archiv

Nach dem Import erzeugt `node tools/clan-wars-motion.cjs` mit Node.js und `sharp` die [Bildfolgen](../app/public/kronenkrawall/motion/) und den [Index](../app/public/kronenkrawall/motion-data.js). Der Konverter prüft die verwendeten Dateien gegen das lokale Verzeichnis der Prüfsummen. Er setzt die Dreiecksnetze, Transformationen, Farbebenen und verschachtelten Zeitabläufe der Szenen zusammen. Die 79 WebP-Dateien enthalten 1.551 ausgewählte Einzelbilder. Die Flagge aus `decorations-native/white-flag` verwendet einen Holzmast mit Beschlägen und sieben Stoffbilder. Auf Burg, Insel und Weltkarte trägt nur das Tuch die Spielerfarbe. Der Zyklus dauert 875 Millisekunden. Der Spielbetrieb benötigt dafür weder das ZIP noch das Konvertierungswerkzeug.

| Daten im Archiv | Verwendung im Spiel |
|---|---|
| `public/assets/troops-native`, `src/game/character-poses.ts` | Je drei Blickrichtungen und horizontale Spiegelung für Warten, Laufen oder Fliegen und Angreifen. Keilerreiter und Lakaien verwenden die zu ihren Kampfwerten gehörenden Figuren. Ein Bauarbeiter hämmert am Gerüst. |
| `public/assets/village-native` | Burg, Mine, Kaserne, Magiergilde, Heerlager, Bauhütte, Werkstatt, Schmiede, Runenturm, Mauer, Falle, Lagerhaus und Flak mit den gewählten Ausbaustufen. Drei Gerüstvarianten begleiten den Bau. |
| `public/assets/field-spells-native` | Krater, Lichtstrahlen, Eiskristalle, Bodenrisse, Aura und Schneering kennzeichnen die sechs Wirkungsbereiche. |
| `reference/cannon/runtime.json`, `reference/mortar/runtime.json` | Je drei Stufen und acht Schussrichtungen. Die Stellung bleibt zwischen Schüssen kurz erhalten. |
| `public/assets/effects-native`, `public/assets/projectiles-native` | Pfeile, Kugeln, Feuer, Zauber, Rauch, Funken, Splitter und Frost. Treffer, Heilung und Abschluss eines Bauauftrags nutzen unterschiedliche Effekte. |

Der Host übermittelt beim Ausholen den Zielpunkt sowie Beginn und Ende der Vorbereitung. Die [Darstellung](../app/public/kronenkrawall/motion.js) richtet den Aktionsframe am Abschuss aus. [Die Szene](../app/public/kronenkrawall/scene.js) interpoliert die Bewegung zwischen zwei Netzwerkständen und erkennt bereits empfangene Effekte an ihrer ID. Für direkte Treffer ist die kurze Flugbahn rein visuell. Beim Mörser bestimmt der Host auch Flugzeit und Einschlag. Mit reduzierter Bewegung bleiben Trefferhinweise und Zielmarkierungen erhalten.

### Maßstab der Figuren

Die [Darstellung](../app/public/kronenkrawall/art.js) nutzt für Gebäude, Truppen und Helden denselben Maßstab aus `src/game/world-scale.json`. Bei 32 Pixeln halber Kachelbreite entspricht eine Modelleinheit 1,2 Bildschirmpixeln. Beim Zoomen ändern sich alle Maße proportional. Die Auflösung einer Bildfolge bestimmt nur ihre Schärfe.

- Die zwölf Truppentypen und der Bauarbeiter behalten beim Import die Ausdehnung und den Ursprung ihrer Szenen. Der Rammbock hat in den drei Animationszuständen den Faktor 0,9. Für die übrigen Modelle gilt der Faktor 1. Die Bogenschützin auf dem Turm hat dieselbe Größe wie im Feld.
- Die Ersatzbilder während des Ladens übernehmen Größe und Fußpunkt aus `reference/troops/camp-metrics-19.json`. Die Körpermaße bestimmen auch den Abstand im Lager, die Höhe der Treffer und die Position der Truppenzähler.
- Acht Heldenrollen teilen sich fünf Figuren. Der Heldenatlas gibt den Bezugspunkt für jedes Bild vor. Beim fliegenden Helden kommen 46 Pixel Flughöhe bei 32 Pixeln halber Kachelbreite hinzu. Bei normalen Flugtruppen ist die Flughöhe bereits im Modell enthalten.

Die [Animationsprüfung](../tests/kronenkrawall-motion.cjs) läuft über den Browsertest. Sie dekodiert die Bildfolgen, prüft Größen und Bezugspunkte bei drei Zoomstufen, Richtungen, Phasen und Effektdauer und zeichnet ein isoliertes Testgefecht. Mit `LC_SHOTS=1` liegt die Aufnahme unter `out/kronenkrawall/animations.jpg`.

## Baumenü, Ausbildung und Angriff

Die Bedienelemente orientieren sich an `shop-cards.ts`, `build-catalog.ts`, `floating-placement.ts`, `training-card.ts`, `army-roster.ts`, `deployment-card.ts` und `deployment-pager.ts` aus `src/ui/` im bereitgestellten Archiv. `python tools/clan-wars-ui.py C:/Temp/web-coc-main.zip` übernimmt die ausgewählten Karten, Schaltflächen, Symbole und die Überschriftenschrift aus dem Archiv nach `app/public/kronenkrawall/ui/`. Im Spiel werden alle Dateien lokal geladen.

- **Bauen.** Die ersten fünf Schritte behalten ihre direkte Bedienung. Danach zeigt der Baukatalog freigeschaltete Gebäude mit Kosten, Bauzeit und Bestand im Verhältnis zum Limit. Der Stern markiert den nächsten Ausbau. Über das Infozeichen lässt sich der Zweck nachlesen. Ein Klick, ein Tipp oder das Ziehen mit der Maus öffnet die Vorschau. Auf der Karte lässt sich der Standort ändern. Das grüne Häkchen bestätigt, das rote Kreuz verwirft den Entwurf.
- **Armee.** Die Karten zeigen Einheiten im Dorf, Werte, Einsatzgebiet sowie Preis und Dauer für die gewählte Menge. „Max.“ berücksichtigt freie Plätze, Gold und Brot. Die Menge wird beim Abschicken festgelegt und vom Host geprüft. Ein zweiter Tipp auf denselben laufenden oder wartenden Auftrag storniert ihn und erstattet die Kosten bis zum Lagerlimit. Nur die folgenden Aufträge desselben Gebäudetyps rücken vor.
- **Angreifen.** Das Truppenbild wählt den jeweiligen Typ ganz hinzu oder ab. Plus und Minus ändern die Anzahl einzeln. Die Leiste lässt sich wischen oder mit den Pfeilen durchblättern. Erst „Entsenden“ übermittelt den Marsch an den Host.

## Weltkarte und Burgangriffe

Der [Import](../tools/clan-wars-raids.py) übernimmt aus der freigegebenen ZIP die Markierungen aus `goblin-map-19.json`, Gold aus `battle-loot-19.json`, Sterne und Fortschrittsbalken aus `battle-score-19.json` sowie die Zeitabstände aus Übung 91 in `reference/practice/catalog.json`. Zum Aktualisieren im Projektverzeichnis `python tools/clan-wars-raids.py C:/Temp/web-coc-main.zip` ausführen. Die ZIP wird im Spiel nicht benötigt.

1. **Ziel suchen.** „Alle“ zeigt die gesamte Karte. „Offen“ beschränkt die Auswahl auf angreifbare Gegner, „Inseln“ auf die vier Versorgungsinseln und die Königsfestung. „Nächstes Ziel“ überspringt Verbündete, geschützte und ausgeschiedene Spieler. Die Vorschau schätzt die Goldbeute der Burg aus dem aktuellen Vorrat. Andere Gebäude können zusätzliche Beute liefern.
2. **Verteidigung prüfen.** Ein Tipp auf einen Turm oder die Schaltfläche „Türme“ zeigt Reichweite und Trefferpunkte. Rot markierte Türme erreichen den geplanten Anmarsch der ausgewählten Kampfeinheit. Bei Mörsern berücksichtigt die Berechnung die Mindestreichweite. Intakte Fallen sind für Angreifer verborgen.
3. **Truppen aufstellen.** Bei Burgen lassen sich pro Seite 28 Punkte wählen. Auf dem kompakten Feld liegen alle außerhalb der Bebauung. „Alle“ setzt den gemeinsamen Startpunkt. Bei mehreren Typen lässt sich im Einsatzmenü ein einzelner Typ markieren und danach sein Punkt durch Antippen am Rand oder mit den Pfeilen verschieben. Die goldene Linie zeigt die geplante Route. Gegner können während des Marsches weiterbauen. Auf Inseln bleibt die Landung am Strand.
4. **In Wellen angreifen.** „Durchbruch“ ist bei gemeinsamer Auswahl von Schildwachen und Sprengern verfügbar. Eine Wache startet zuerst, bis zu zwei Sprenger nach 0,5 Sekunden und die restlichen Soldaten nach 5,5 Sekunden. Die gewählten Einsatzpunkte gelten auch für die späteren Gruppen. Alle Wellen müssen innerhalb der regulären 15 Sekunden losziehen. Ein Rückruf erfasst auch wartende Gruppen.
5. **Angriff auswerten.** Der Host erfasst Verluste, eigenes Beutegold und zerstörte Gebäude pro menschlichem Angreifer und Ziel. Verstärkungen gehören zum laufenden Angriff. Die beim Abmarsch stehenden Gebäude zählen jeweils einmal, auch wenn sie repariert werden. Mauern, Tore und Fallen bleiben unberücksichtigt. Je ein Stern steht für mindestens 50 Prozent Zerstörung, den Fall der Burg und 100 Prozent. Sobald die Burg fällt, kehren die Überlebenden zurück. Der Bericht bleibt bis zum nächsten Angriff auf diese Burg sichtbar. Sterne verändern weder Moduspunkte noch Platzierung.

Die [Angriffstests](../tests/kronenkrawall-raids.test.mjs) prüfen die gemeinsamen [Regeln für Vorschau und Host](../app/public/kronenkrawall/raids.js). Der [LAN-Test](../tests/kronenkrawall-lan.test.mjs) vergleicht die Positionen und den Rückruf eines Angriffs über zwei Flanken bei zwölf Spielern und einem Zuschauer.

## Ton und Atmosphäre

Der [Audioimport](../tools/clan-wars-audio.py) liest mit `python tools/clan-wars-audio.py C:/Temp/web-coc-main.zip` die bereitgestellten Aufnahmen und Tabellen direkt aus dem Archiv. Die [Zuordnung](../app/public/kronenkrawall/audio-data.js) enthält 109 lokale OGG-Dateien für Geräusche und kurze Signale sowie drei Dorfaufnahmen und eine Kampfaufnahme. Zusammen belegen sie rund 3,9 MB. Der Import nutzt ausschließlich lokale Daten und vergleicht die gelieferten SHA-256-Werte, soweit sie im Katalog stehen.

* Die Angaben aus `reference/village-sounds` und `reference/troop-sounds` bestimmen Varianten, Lautstärke und Tonhöhen. Für Keilerreiter und Lakaien werden weiterhin die Tonaufnahmen von Ruinenritter und Phönix genutzt. Eisblock verwendet die Aufnahmen des Zaubers Ice Block.
* Kanone und Mörser verwenden die Effektlisten aus `reference/cannon` und `reference/mortar`. Die [Ereigniszuordnung](../app/public/kronenkrawall/sound-events.js) folgt dem Blick auf die gewählte Burg oder Insel. Der Host gibt den Mörsereinschlag vor. Direkte Geschosse verwenden dieselbe Flugdauer wie die Animation. Beim Bau einer Mauerreihe genügt ein gemeinsames Signal.
* [Die Wiedergabe](../app/public/kronenkrawall/audio.js) mischt bis zu 14 Geräusche, verteilt sie im Stereobild und blendet lange Explosionen aus. Ein Angriff auf die eigene Basis löst auch bei entfernter Kamera eine Warnung aus. Auf der Weltkarte spielt die Dorfaufnahme leiser. Das Notensymbol schaltet die Musik separat, der Lautsprecher den gesamten Spielton. Die Einstellungen der Party-Lobby gelten weiterhin.
* [Ereignistests](../tests/kronenkrawall-audio.test.mjs) prüfen unter anderem wiederholte Netzwerkpakete, Kamerafokus, Bauabbruch und Mörser. Der [Browsertest](../tests/kronenkrawall-audio.cjs) prüft die lokalen Aufnahmen, misst das Ausgangssignal und testet beide Schalter.

## Ergänzungen mit Imagegen

[Die erste Grafik](../app/public/kronenkrawall/village.png) enthält Sägewerk, Hof, Schießplatz und Stall, darunter Tempel, Markt, Tor und Lagerhaus, zuletzt Ritter, Greif, Holz und Brot. Die Referenzen sind die vier Katalogbilder für Rathaus, Schmiede, Kaserne und Goldmine auf Stufe 1.

> Create one precise production SPRITE SHEET for an isometric strategy game, landscape 4:3 ratio with a rigid grid of FOUR columns by THREE rows of equal square cells, 12 isolated objects, TRANSPARENT background. Match these supplied miniature game assets exactly in perspective, texture, proportions and warm daylight with occlusion shadows, style of Clash of Clans classic low level village art. Render like pre-rendered 3D models. Chunky forms, vivid colors, warm golden timber, crisp edges, clear silhouettes readable at 60 pixels. Each object fully contained, centered in its own equally sized cell, with 10% clear padding all sides. Isometric diamond footprint. 
> Row 1 left to right: (1) small sawmill, brass toothed circular saw and logs on wooden workbench, timber shed with a turquoise roof. (2) wheat farm, bright golden sheaves and little red tile barn. (3) archery range, large wooden red-white bullseye target with arrows and small thatched shelter. (4) stable, brown horse head peeking out of stall, blue sloped tile roof.
> Row 2 left to right: (1) sacred healing temple, white columns and large glowing sky-blue crystal. (2) market stall with red and white striped awning, crates of fruit. (3) reinforced gatehouse, closed heavy oak doors with iron bands between two stone posts. (4) supply warehouse, blue roof with open front full of barrels, sacks of grain and crates.
> Row 3 left to right: (1) individual stout medieval knight riding a brown horse, blue plume, lance, facing lower right. (2) individual flying golden griffin with white eagle head and spread wings, facing lower right. (3) resource icon of three short cut logs tied together. (4) resource icon of a loaf of golden brown bread with slashes in crust.
> No terrain, no typography, no visible grid lines, no borders, no scenery or surrounding decorations, no extra objects. Clear gutters between all 12 sprites.

[Die zweite Grafik](../app/public/kronenkrawall/council.png) ergänzt Paladin, Händlerin, Ingenieur und Nekromant. Als Referenzen dienten die Porträts der Bogenschützenkönigin, des Barbarenkönigs und des Magiers.

> A square game asset sheet on true transparent background, a strict grid of TWO columns by TWO rows with no visible grid lines. Four separate original fantasy hero portraits, one centered in each equal square quadrant, large faces looking toward the viewer in expressive three-quarter views from the chest up. Match the uploaded Clash of Clans game portrait renders in lighting, chunky stylized proportions, bold brows, simple vivid colors and clean smooth 3D surfaces. Strong clear shapes readable as tiny menu icons. Keep hair, headgear and shoulders inside each quadrant with clear transparent gutters, top margin and bottom margin. Top left: a male paladin with a short brown beard, determined face, blue and gold heavy plate armor with white winged silver helmet, rim of a blue shield. Top right: a cheerful clever female merchant with warm brown skin, emerald turban with gold brooch, golden hoop earrings and gold coin. Bottom left: a grinning male engineer with red mustache, leather cap, bright brass goggles on forehead, work apron. Bottom right: a sinister male necromancer with a black pointed goatee, indigo hood, glowing green eyes, green wisps around his collar. No text, no numbers, no buttons, no borders, no scenery, no background.
