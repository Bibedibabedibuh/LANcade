# Super Kart ’95 – Vergleich der 40 Rennstrecken

[Messaufbau und Befehle](Super-Kart-95-Messfahrten.md) · [Prüfliste](Super-Kart-95-Rennpruefung.md)

Zeitfahren, erster Fahrer, 100 cc, keine Münzen am Start, 720 Frames nur Gas. Die Messung endet auch dann nach 720 Frames, wenn noch eine Bergung läuft. Alle Positionsfehler sind euklidische Abstände in Kartenpixeln. Die Werte für „vorher“ stammen aus `course-before-navigation.json`, die für „jetzt“ aus `course-comparison.json`. Beide Dateien liegen lokal unter `out/kart95-snes`. Die Vergleichsfahrten prüfen die ersten Sekunden jeder Strecke. Weitere Abschnitte und ganze Runden bleiben gesonderte Aufgaben.

Die Ereignisspalten nennen abwechselnd Beginn und Freigabe durch Lakitu. Ein Strich steht für kein Ereignis bzw. keine Abweichung. Als erste Abweichung zählt ein Positionsfehler über 0,00000001 Kartenpixel, damit die Umrechnung aus Fließkommazahlen keine Treffer auslöst. Die SNES-Schrittweite beträgt 1/256 Kartenpixel.

## Classic

| Strecke | ROM | Spiel jetzt | Ø vorher | Max. vorher | Ø jetzt | Max. jetzt | Erster Fehler vorher / jetzt |
|---|---|---|---:|---:|---:|---:|---:|
| Mario Circuit 1 | – | – | 10,890 | 35,469 | 0 | 0 | 250 / – |
| Donut Plains 1 | – | – | 17,470 | 56,574 | 0 | 0 | 290 / – |
| Ghost Valley 1 | 329 / 610 | 329 / 610 | 48,305 | 145,990 | 0 | 0 | 277 / – |
| Bowser Castle 1 | – | – | 4,251 | 23,245 | 0 | 0 | 303 / – |
| Mario Circuit 2 | – | – | 15,230 | 45,133 | 0 | 0 | 177 / – |
| Choco Island 1 | – | – | 11,418 | 45,199 | 0 | 0 | 379 / – |
| Ghost Valley 2 | 208 / 423 / 656 | 208 / 423 / 656 | 54,714 | 202,738 | 0 | 0 | 171 / – |
| Donut Plains 2 | – | – | 11,386 | 41,677 | 0 | 0 | 294 / – |
| Bowser Castle 2 | – | – | 18,704 | 63,078 | 0 | 0 | 204 / – |
| Mario Circuit 3 | – | – | 21,377 | 67,589 | 0 | 0 | 207 / – |
| Koopa Beach 1 | 426 / 681 | 426 / 681 | 44,911 | 230,624 | 0 | 0 | 427 / – |
| Choco Island 2 | – | – | 7,179 | 35,502 | 0 | 0 | 421 / – |
| Vanilla Lake 1 | – | – | 26,354 | 138,893 | 0 | 0 | 234 / – |
| Bowser Castle 3 | – | – | 4,104 | 16,546 | 0 | 0 | 187 / – |
| Mario Circuit 4 | – | – | 10,492 | 35,471 | 0 | 0 | 286 / – |
| Donut Plains 3 | – | – | 16,456 | 56,607 | 0 | 0 | 302 / – |
| Koopa Beach 2 | 425 / 628 | 425 / 628 | 33,723 | 152,281 | 0 | 0 | 162 / – |
| Ghost Valley 3 | 232 / 491 / 720 | 232 / 491 / 720 | 79,240 | 436,033 | 0 | 0 | 185 / – |
| Vanilla Lake 2 | – | – | 16,366 | 48,785 | 0 | 0 | 221 / – |
| Rainbow Road | 224 / 429 / 654 | 224 / 429 / 654 | 90,621 | 389,394 | 0 | 0 | 225 / – |

## Horizons

| Strecke | ROM | Spiel jetzt | Ø vorher | Max. vorher | Ø jetzt | Max. jetzt | Erster Fehler vorher / jetzt |
|---|---|---|---:|---:|---:|---:|---:|
| Alpine Pass 1 | – | – | 10,981 | 35,465 | 0 | 0 | 247 / – |
| Sparkle Oasis 1 | – | – | 2,925 | 16,669 | 0 | 0 | 260 / – |
| Frigid Mine 1 | 175 / 418 / 629 | 175 / 418 / 629 | 233,214 | 674,071 | 0 | 0 | 176 / – |
| Jungle Ruins 1 | – | – | 4,594 | 14,188 | 0 | 0 | 184 / – |
| Evening Isles 1 | 451 / 719 | 451 / 719 | 38,578 | 218,782 | 0 | 0 | 188 / – |
| Sparkle Oasis 2 | – | – | 31,435 | 165,182 | 0 | 0 | 264 / – |
| Sunrise Ridge 1 | – | – | 3,469 | 16,953 | 0 | 0 | 310 / – |
| Alpine Pass 2 | – | – | 25,374 | 132,585 | 0 | 0 | 192 / – |
| Frigid Mine 2 | 155 / 388 | 155 / 388 | 49,023 | 167,508 | 0 | 0 | 216 / – |
| Jungle Ruins 2 | – | – | 23,362 | 67,602 | 0 | 0 | 194 / – |
| Rice Terrace 1 | – | – | 18,199 | 56,628 | 0 | 0 | 281 / – |
| Evening Isles 2 | – | – | 25,165 | 92,372 | 0 | 0 | 186 / – |
| Sunrise Ridge 2 | 135 / 353 / 498 / 703 | 135 / 353 / 498 / 703 | 117,825 | 279,263 | 0 | 0 | 136 / – |
| Alpine Pass 3 | – | – | 26,314 | 71,020 | 0 | 0 | 188 / – |
| Frigid Mine 3 | 247 / 490 / 685 | 247 / 490 / 685 | 65,125 | 198,848 | 0 | 0 | 200 / – |
| Jungle Ruins 3 | – | – | 5,446 | 24,020 | 0 | 0 | 117 / – |
| Sparkle Oasis 3 | 290 / 511 | 290 / 511 | 56,328 | 283,768 | 0 | 0 | 291 / – |
| Rice Terrace 2 | – | – | 11,235 | 35,440 | 0 | 0 | 211 / – |
| Sunrise Ridge 3 | 138 / 377 | 138 / 377 | 93,068 | 190,467 | 0 | 0 | 139 / – |
| Rainbow Road | 159 / 363 / 536 | 159 / 363 / 536 | 106,663 | 332,749 | 0 | 0 | 220 / – |

## Slalom mit Gegenlenken und Bremsen

Die USA-ROM und die gepatchte Kopie laufen in Snes9x 1.63 af870e0. Zeitfahren, erster Fahrer, 100 cc, keine Münzen, kein ergänzender Turbo. Auf jedem der 40 Kurse zunächst 83 oder 107 Schritte Gas, dann in beide Richtungen derselbe Ablauf. 42 Schritte Springen mit Gas und Lenken, 23 Gegenlenken bei gehaltener Sprungtaste, 16 Gas, 27 Bremsen mit Gegenlenken, 58 Gas mit Gegenlenken, 24 Gas in der ursprünglichen Richtung und 63 Gas. Der Vergleich prüft jeden Schritt auf Position, Geschwindigkeit, Ausrichtung und Bewegungswinkel. Alle vier Differenzen müssen unterhalb der Rundungstoleranz von 1e-8 Kartenpixeln bzw. internen Einheiten bleiben. Die spiegelverkehrte Wiederholung vertauscht die Lenkeingaben und spiegelt die Koordinaten und Winkel zurück.

| Paket | Vorher exakt | Nachher exakt | Ø Positionsfehler vorher | Maximal vorher | Maximal nachher |
| --- | ---: | ---: | ---: | ---: | ---: |
| Classic | 75/80 | 80/80 | 0,03131 | 14,40063 | < 0,00000001 |
| Horizons | 77/80 | 80/80 | 0,00379 | 0,31098 | < 0,00000001 |

55 680 verglichene Schritte je Richtung. Der Bremsknopf verändert beim Überspringen von Wasser den Lenkeinschlag. Ohne Gas darf er dabei keinen neuen seitlichen Schlupf aufbauen. Beim Wasserkontakt wird auch bei bereits gerader Karosserie der Restwinkel abgebaut. Ein beim Eintauchen verbrauchter Wandstoß wird am Ufer kein zweites Mal angewandt. Die Variante mit 107 Schritten diente nach einer ersten Abweichung ebenfalls zur Korrektur.

### Zusätzliche Uferfahrten

Classic 1, 10, 15 und 18 sowie Horizons 1 und 4, jeweils ab Index null. Der erste Lenkimpuls folgt nach 81, 85, 105 oder 109 Schritten. Die Bremsphase wird zusätzlich mit losgelassenen Pedalen und mit der Sprungtaste wiederholt. Nach Korrekturen am Absprung und an der Landung auf einer Uferwand stimmen 93/96 Classic- und 44/48 Horizons-Fahrten in allen vier Größen überein. Spiegelung ergibt dieselben sieben offenen Fälle. Die 137/144 gelten nur für diese Serie. Die größte Abweichung liegt auf Donut Plains 1 bei 16,21 Kartenpixeln. Die Steuerung der sieben offenen Fälle ist im Test verzeichnet. Der Test meldet diese Fälle weiterhin und schlägt bei neuen Abweichungen fehl.

Zum Reproduzieren für beide ROMs die Messung mit `build/kart95-snes.py` und `--navigation --slalom` sowie erneut mit zusätzlichem `--banks` starten. Danach `node tests/kart95-slalom.mjs` jeweils ohne und mit `--banks` ausführen und beide mit `--mirror` wiederholen. Die lokalen Dateien in `out/kart95-snes` heißen `slalom-before-water.json`, `slalom-results.json` und `banks-results.json`. Für ein Einzelprotokoll den Fallschlüssel anhängen, etwa `node tests/kart95-slalom.mjs --banks classic-1-R-109-rL`.

## Acht Fahrer und vier Profile bei 100 cc

Für beide ROMs wählt `build/kart95-snes.py` mit `--navigation --slalom --slalom-driver N` den Menüplatz N von 0 bis 7. Vor jeder Serie werden Fahrerkennung und Geschwindigkeitswert im RAM kontrolliert. Der Spieltest verwendet die Zuordnung der acht Basisfahrer zu den vier Profilen. Gastfahrer und abweichende Profilentscheidungen für zusätzliche Figuren sind damit nicht geprüft.

Die Slalomserie mit 83 und 107 Schritten Anfahrt umfasst je Fahrer und Strecke beide Lenkrichtungen. Vor der Korrektur stimmten 638/640 Classic- und 630/640 Horizons-Läufe. Der größte Abstand in Rice Terrace 1 betrug 78,3594 Kartenpixel. In Ghost Valley 3 und Frigid Mine 1 war die Drehung beim Transport einen Schritt zu spät, mit einem Fehler von 192 Winkeleinheiten. Auf Evening Isles 1 und 2 fehlte nach Fischkontakt eine halbe Geschwindigkeitseinheit.

- Beim Wandkontakt während eines Sprungs über flaches Wasser wird die Abprallrichtung nach der Landung aufgelöst. Bei direktem Weiterspringen zählt der Geschwindigkeitswert nach der Beschleunigung bzw. nach dem Rückstoß. Bei geringem Tempo behält das Kart im Sprung den Lenkeinschlag.
- Nach Fischkontakt ergibt sich der ganzzahlige Geschwindigkeitswert aus dem abgelenkten Vektor mit der DSP-Rundung. Der vorherige Nachkommaanteil bleibt erhalten.
- Die Drehung an Lakitus Angel hat laut ROM-Routine bei `$80:B346` eine asymmetrische Grenze. Bei 512 Einheiten bis zum Ziel in positiver Richtung erreicht das Kart sofort den Zielwinkel, in negativer Richtung dreht es zunächst um 320 Einheiten.
- In Ghost Valley 3 kann ein vorhandener Wandstoß das Kart über eine Lücke an einen zweiten Block tragen. Bei der Anfahrt mit 104 Schritten endet der erste Stoß sechs Schritte nach Beginn des Sturzes. Früher blieb das Kart bei (41,09375 / 41,18359375) stehen. Jetzt bewegt es sich wie die ROM nach dem zweiten Treffer bis (32,59375 / 36,18359375). Der vorherige maximale Abstand von 9,8615 Kartenpixeln entfällt. Lakitu gibt das Kart in Schritt 498 frei.

Für die zwei ergänzenden Serien jeweils denselben Schalter bei Python und Node verwenden. `--slalom-check` nutzt 82, 84, 106 und 108 Schritte Anfahrt. `--slalom-confirm` nutzt 80, 86, 104 und 110 Schritte. Die Kursindizes sind 2, 10, 16, 17 für Classic und 2, 4, 10, 11 für Horizons. Die erste Serie zeigte 14 Abweichungen auf Rice Terrace 1, die zweite zwei beim Sturz auf Ghost Valley 3. Beide Serien dienten der Korrektur und zählen zur Regression.

Als separate Kontrolle fährt `--slalom-rescue` auf Classic mit N gleich 3 und 7 jeweils elf Anfahrten von 99 bis 109 Schritten. Nach dem Slalom fahren die Karts 200 Schritte geradeaus, dann 100 Schritte geradeaus, links oder rechts und nochmals 60 geradeaus. Neben den vier Bewegungsgrößen werden Beginn und Ende jeder Bergung verglichen. 66/66 Läufe über 43 164 Schritte pro Richtung stimmen überein. Alle enthalten eine vollständige Bergung. Sechs wiederholen den korrigierten Doppelkontakt vor der Verzweigung. Die Fälle mit 99, 100, 101, 102, 103, 105 und 109 Schritten verwenden bislang ungenutzte Anfahrten.

Zum Nachspielen je Fahrer `node tests/kart95-slalom.mjs --driver N` ausführen, anschließend mit `--mirror` wiederholen. Die optionalen Serienschalter kommen jeweils hinzu. Ergebnisse liegen unter `out/kart95-snes/slalom*-results.json`. Die vorigen Messwerte der Fahrer 1 bis 7 sind in `slalom-dN-before.json` abgelegt.

| Serie nach den Korrekturen | Classic exakt | Horizons exakt | Schritte pro Richtung |
| --- | ---: | ---: | ---: |
| Slalom auf allen Kursen | 640/640 | 640/640 | 445 440 |
| Erste Zusatzserie | 256/256 | 256/256 | 178 176 |
| Zweite Zusatzserie | 256/256 | 256/256 | 178 176 |
| Ghost Valley 3 mit Bergung | 66/66 | entfällt | 43 164 |
| Uferfahrten des ersten Fahrers, erneute Prüfung | 93/96 | 47/48 | 50 112 |

Die Spiegelung ergibt für jede Serie dasselbe Ergebnis. Die frühere Uferserie verbesserte sich durch den korrigierten Fischkontakt von 137 auf 140 Treffer. Offen sind `classic-1-R-109-rL`, `classic-18-L-81-rR`, `classic-18-L-85-rR` und `horizons-4-R-81-rL`.

## Grand Prix bei 50 und 150 cc

Auf Mario Circuit 1 und Alpine Pass 1 starten alle acht Basisfahrer einzeln gegen die sieben regulären Gegner. Die USA-ROM bzw. die im Speicher gepatchte Horizons-Kopie läuft in Snes9x 1.63 af870e0. Für die Auswahl von 150 cc setzt das Messprogramm den Freischaltstand im flüchtigen Spielstand. Die ROM bleibt unverändert. Ab Grün zählt jeder Simulationsschritt. Die Startreihenfolge ergibt sich aus der Fahrerauswahl, der Startwert des Zufallsgenerators wird einmal angeglichen. Der dreistufige Zusatzturbo ist ausgeschaltet.

Pro Fahrer und Klasse gibt es zwei Lenkrichtungen und zwei Anfahrzeiten. Die Hauptserie fährt zunächst 75 oder 95 Schritte mit Gas, die unabhängige Kontrolle 69 oder 101. Danach folgen 42 Schritte mit Sprungtaste, Gas und Lenkung, 23 mit Gegenlenken bei gehaltenen Tasten, 16 nur Gas, 27 mit Bremse und Gegenlenken, 58 mit Gas und Gegenlenken, 24 mit Gas und ursprünglicher Lenkung und 63 nur Gas. Die ROM muss jede Eingabe im selben Schritt einlesen. Geprüft werden beide Koordinaten aller acht Karts, alle acht Plätze, Geschwindigkeit, Ausrichtung, Bewegungswinkel und Münzstand des Spielers. Die Toleranz beträgt 1e-8 in Kartenpixeln und internen Einheiten für Fließkommaumrechnungen. Plätze und Münzen müssen exakt stimmen. Jeder Lauf zählt einmal. Mirror ist eine separate Wiederholung mit umgekehrter Lenkung und zurückgespiegelten Messwerten.

| Paket und Klasse | Hauptserie vor Korrektur | Hauptserie danach | Unabhängige Kontrolle |
| --- | ---: | ---: | ---: |
| Classic 50 cc | 30/32 | 32/32 | 32/32 |
| Classic 150 cc | 32/32 | 32/32 | 32/32 |
| Horizons 50 cc | 32/32 | 32/32 | 32/32 |
| Horizons 150 cc | 32/32 | 32/32 | 32/32 |

Bei 50 cc nach 95 Schritten Anfahrt und Linkssprung beginnt die Abweichung für Koopa bei Schritt 190, für Toad bei 192, Grün ist Schritt 0. Bei Geschwindigkeit 254 endet der Schlupf. Die ROM wählt beim Übergang unter 256 kurz die Beschleunigungstabelle, obwohl die Bremse gedrückt bleibt. Der nächste Wert ist 262 statt 250. Vorher betrug der mittlere Positionsfehler 0,7204 bzw. 0,7852 Kartenpixel, maximal 2,2180 bzw. 3,1064. Nachher bleibt die maximale Positionsabweichung über alle 86 528 Schritte je Richtung unter 2e-12 Kartenpixeln. Die gespiegelten Läufe bestehen ebenfalls. Geprüft sind die ersten Rennsekunden auf zwei Strecken. Dies ist kein Nachweis für ganze Cups, alle KI-Entscheidungen oder die zusätzliche Klasse 200 cc.

Für beide Pakete mit `build/kart95-snes.py` und `--launch --gp-slalom` erfassen, dann erneut mit zusätzlichem `--gp-slalom-control`. Für den Vergleich `node tests/kart95-gp-slalom.mjs` ohne und mit `--control` ausführen und jeweils mit `--mirror` wiederholen. Optional erzeugt `classic-0-7-L-95` als weiteres Argument das Einzelprotokoll für Toad. Lokale Daten unter `out/kart95-snes/gp-slalom-before.json` und `out/kart95-snes/gp-slalom*-results.json`.

## Weitere drei Cup-Starts im Grand Prix

Je Paket und Serie 192 kurze Fahrten mit acht Fahrern auf den ersten Kursen der Cups 1 bis 3 (nullbasiert). Die ersten beiden Cups dieser Reihe laufen bei 50 und 150 cc, der Special Cup bei 100 und 150 cc. Für jede Kombination werden vier Lenkfolgen geprüft. Aufnahme mit `build/kart95-snes.py` und den Optionen `--launch --gp-slalom --cup-index N`, zweite Serie zusätzlich mit `--gp-slalom-control`. Auswertung mit `node tests/kart95-gp-slalom.mjs --cup-index N` bzw. zusätzlich `--control`. Der Test meldet jede Abweichung als Fehler.

| Abweichende Fahrten von 192 | Bewegung | Münzen | KI-Position | Zwischenrang |
| --- | ---: | ---: | ---: | ---: |
| Classic vorher | 60 | 9 | 45 | 27 |
| Classic danach | 0 | 0 | 5 | 5 |
| Horizons vorher | 0 | 0 | 0 | 64 |
| Horizons danach | 0 | 0 | 0 | 0 |
| Classic Kontrolle | 1 | 0 | 8 | 8 |
| Horizons Kontrolle | 6 | 0 | 4 | 0 |

- Jungle Ruins 3 prüft auf Zellen mit gesetztem Bit 7 jedes Mal die Reihenfolge, selbst im gleichen Sektor. Die ROM ruft über $80:8934 und $80:8994 die Rangprüfung $80:A01F auf. In Schritt 73 bei Mario mit 100 cc betrifft das die Plätze zwei und drei.
- Choco Island 1 berücksichtigt beim Münzkontakt die Höhe am Anfang des Schritts. Bei 150 cc rechts nach 95 Schritten steigt der Zähler nach dem Sprung in Schritt 115 statt 113.
- Koopa Beach 1 in Classic hat beim Solostart im GP einen eigenen Eingabetakt. Der Zusatzlauf mit `--gp-pad-scan` bei Cup 2 wechselt 480 Schritte lang die Lenkrichtung. Bei 23 von 24 Kombinationen aus Fahrer und Klasse bleibt die Eingabe in Schritt 7 und danach alle acht Schritte erhalten, bei Peach mit 50 cc nie. Das ist ein beobachteter Effekt dieses Startfelds. Die Ursache des Sonderfalls und das Verhalten über die Messdauer hinaus bleiben offen.

Die 13 Abweichungen beim Zwischenrang betreffen Classic. Die Kontrollserie zeigt außerdem sieben abweichende Spielerbewegungen bei 150 cc. Diese Kurztests belegen weder Endwertungen noch vollständige Runden.

### KI-Abstand, Folgekontakt und Wasserlenkung

Die zuvor dokumentierten 768 Fahrten der Cups 1 bis 3 wurden erneut ausgeführt. Die Kontrollserie hat inzwischen zur Fehlersuche gedient. Für eine unabhängige Abnahme sind weitere Eingabefolgen nötig.

| Fälle ohne Abweichung | Classic vorher → jetzt | Horizons vorher → jetzt |
| --- | ---: | ---: |
| Spielerbewegung | 383 → 384 | 378 → 380 |
| Münzen | 384 → 384 | 384 → 384 |
| KI-Positionen | 371 → 383 | 380 → 382 |
| Zwischenrang | 371 → 383 | 384 → 384 |

- Bei leerem Vorgänger in der Sprite-Liste fließen die letzten Projektionswerte in die Abstandsprüfung ein. Die Simulation berücksichtigt dafür nun auch die Maulwürfe und den Fischschwarm mit seiner schrittweisen Sortierung. In Donut Plains 3, 100 cc, Peach, links ab 95, liefert die Projektion in Schritt 128 die Werte 72 und 496. Der erste Gegner wechselt wie in der ROM von Fahrstil 8 auf 0. Zuvor wich seine Position ab Schritt 130 ab.
- In Choco Island 1, Yoshi, 150 cc, links ab 69, unterbricht ein zweiter Kartkontakt die gerade auslaufende Sperre. Der ausstehende Bremsimpuls bleibt bis zum ersten freien Schritt erhalten. Tempo in Schritt 223 jetzt 477,03125 statt 545,03125 in ROM-Einheiten.
- Beim Eintauchen während eines Wandabprallers verwendet der Freigabeschritt den beim Aufprall gespeicherten Lenkbefehl. Bei Peach und Yoshi auf dem ersten Horizons-Kurs von Cup 1 entfällt der Winkelfehler von 128 Einheiten in Schritt 151.
- Koopa Beach 1, Peach, 150 cc, rechts ab 69 bleibt offen. Beim dritten Gegner bleibt die Kraft in der ROM in Schritt 90 bei +10, im Spiel wechselt sie auf −4. Die erste Position weicht in Schritt 92 ab, der Rang in Schritt 225. In Horizons bleiben bei 150 cc zwei Uferfälle ab Schritt 183 und zwei Abpraller ab Schritt 165 offen.

Die Aufnahmeoption `--gp-slalom-probe` protokolliert zusätzlich die Projektionsregister $18 und $1C sowie pro Kart Fahrstil, Zielwinkel, Ausrichtung, Kraft und Tempo. Die Werte dienen nur der Diagnose. Zum Auslesen nach der Aufnahme beispielsweise `node tests/kart95-gp-slalom.mjs --cup-index 2 --control classic-2-1-R-69` ausführen und im erzeugten Einzelprotokoll das Feld `probe` prüfen.

### Uferkontakt und Maulwurf im Flug

Bei den bisherigen vier Cup-Starts bestehen nach der Änderung 1 023 von 1 024 kurzen Messfahrten mit allen abgefragten Werten. Die Spielerbewegung ist in 1 024 Fällen exakt. Die verbleibende Abweichung ist die KI auf Koopa Beach 1 mit Peach bei 150 cc und Lenkeinsatz nach 69 Schritten. Die gespiegelte Funktionsprüfung zeigt dieselbe Verteilung. Das sind keine vollständigen Rennen.

| Messung | Vorher | Jetzt |
| --- | --- | --- |
| Horizons Cup 1, Fahrer 3 und 7 rechts, Schritt 183 | Geschwindigkeit 18 und Kursfehler 358 Winkeleinheiten | 17 und kein Kursfehler |
| Horizons Cup 2, Fahrer 1 und 5 links, Schritt 165 | Bewegungsrichtung um 16 694 Einheiten versetzt | Wie in der ROM 5 002 nach Freigabe mit gehaltenem Bremsbefehl |
| Donut Plains 3, Hauptreihe, Fahrer 4 | Bewegungsrichtung ab Schritt 1 779 abweichend | Alle zwölf abgefragten Fahrwerte exakt |
| Donut Plains 3, Zusatzreihe, Fahrer 0 | Zu früher Ufersprung in Schritt 2 066 | Kart bleibt beim Rückstoß im Schwimmzustand |
| Donut Plains 3, Zusatzreihe, Fahrer 3 | Eintauchen trotz trockenem Boden in Schritt 1 888 | Rückstoß läuft an Land weiter |
| Donut Plains 3, Zusatzreihe, Fahrer 4 | Maulwurfkontakt setzt in Schritt 1 697 die Sprunghöhe auf 0 | Höhe 103 und sieben weitere gesperrte Schritte, Landung bei 1 705 |

Bei einem Treffer im Flachwasser entscheidet die Sprungphase darüber, ob der Maulwurf den Start unterbrechen kann. Im laufenden Sprung bleiben Impuls und Lenkung über den Kontakt erhalten. Erst der nächste freie Schritt nach der Landung bestimmt Bewegungsrichtung und Betrag aus dem Fahrvektor. Bei einem Wandkontakt im Wasser unterscheidet die Simulation den von Land mitgebrachten Rückstoß von einer neuen Kollision im Wasser.

Reproduktion mit `LANCADE_KART95_PACKS=app/kart95-packs` als Umgebungsvariable und `node tests/kart95-gp-rivals.mjs --cup-index 3` jeweils mit `--fast`, `--fast-check` und `--fast-audit`. Über alle drei Serien stimmen in Classic und Horizons je 24 von 24 Spielertrajektorien und die zwölf verglichenen Fahrwerte. Die strengere Prüfung inklusive KI und weiterer Zustände besteht in 12, 12 und 13 von jeweils 16 Fällen. Für Cup 2 sind alle drei Serien mit je 16 von 16 exakt. Mirror wurde separat ausgewertet. Die vier bekannten Abweichungen der Zeitfahr-Uferserie mit `node tests/kart95-slalom.mjs --banks` bleiben offen.

### Unabhängige GP-Serie mit geänderter Drift- und Bremsdauer

Nach den Korrekturen wurden alle vier Cup-Starts erneut mit anderen Befehlsfolgen aufgenommen. Die Lenkung setzt nach 73 oder 89 Schritten ein. Drift, Gegenlenken, Bremsung und Ausrollen unterscheiden sich von beiden bisherigen Serien. Gleiche Prüfgrenzen und Messgrößen. Für beide Pakete mit `--launch --gp-slalom --gp-slalom-reserve --cup-index N` aufnehmen und mit `node tests/kart95-gp-slalom.mjs --reserve --cup-index N` für N von 0 bis 3 auswerten. Mirror zusätzlich mit `--mirror`.

| Paket | Alle Werte exakt | Bewegung | Münzen | KI-Positionen | Zwischenrang |
| --- | ---: | ---: | ---: | ---: | ---: |
| Classic | 256/256 | 256 | 256 | 256 | 256 |
| Horizons | 254/256 | 254 | 256 | 256 | 256 |

Bei Koopa und Toad auf dem ersten Kurs von Horizons Cup 2 bei 50 cc links nach 73 Schritten weicht die Spielerbewegung ab Schritt 270 ab. Der Abstand zur Referenz beträgt im Mittel 1,163 und maximal 12,890 Kartenpixel. Die maximale Tempodifferenz beträgt 230 interne Einheiten. Die strenge Prüfung für diesen Cup schlägt daher fehl. Gleiche Ergebnisse in Mirror. Die 512 Spiegelungen zählen als Funktionsprüfung und nicht als weitere unabhängige ROM-Fahrten.

### Uferserie für die acht Originalfahrer bei 100 cc

Aufnahme mit `build/kart95-snes.py` und `--navigation --slalom --banks --slalom-driver N` je Paket, für N von 0 bis 7. Auswertung mit `node tests/kart95-slalom.mjs --banks --driver N`, gespiegelt zusätzlich mit `--mirror`. Auf vier Classic- und zwei Horizons-Kursen fährt jeder Fahrer je 24 Manöver. Vier Zeitpunkte, zwei Richtungen und drei Befehle nach dem Sprung ergeben 144 Fälle pro Fahrer. Die Prüfroutine vergleicht jetzt zusätzlich zur Position, Geschwindigkeit, Ausrichtung und Bewegungsrichtung die Höhe in 1/256 Kartenpixeln, den Lenkeinschlag und den sichtbaren Kartwinkel. Die vier bisherigen Ausnahmen wurden entfernt.

| Messung | Classic | Horizons |
| --- | ---: | ---: |
| Ursprüngliche vier Messgrößen bei Mario vor der Korrektur | 93/96 | 47/48 |
| Vier Messgrößen bei Mario danach | 96/96 | 48/48 |
| Sieben Messgrößen über alle Fahrer vor Korrektur der Höhe | 764/768 | 384/384 |
| Sieben Messgrößen danach | 768/768 | 384/384 |
| Separate Funktionsprüfung in Mirror | 768/768 | 384/384 |

Die normale Serie umfasst 400 896 Simulationsschritte. Höhe und Lenkeinschlag stimmen exakt, die maximale Positionsdifferenz liegt bei 1,73 × 10⁻¹² Kartenpixeln. Die ROM-Fahrten der sieben weiteren Fahrer wurden nach den ersten Driftkorrekturen aufgenommen. Die Höhenmessungen dienten anschließend zur Abstimmung.

- In Vanilla Lake 2 und Evening Isles 1 entscheidet beim Sprung ins Wasser das nach dem Wasserkontakt verbleibende Tempo über den weiteren Schlupf. Beim Überspringen mit gehaltener Sprungtaste bleibt die Schwelle von 448 aktiv.
- Bei Donut Plains 1 bleibt beim Streifkontakt ohne Gas der gespeicherte Steuerbefehl einschließlich Sprungtaste erhalten. In Schritt 210 erreicht die Bewegungsrichtung jetzt 11 251 statt 11 606.
- Bei Koopa Beach 1 ergaben die Radien 528 und 487 im ersten Schritt des Wassersprungs vertikale Impulse von 102 und 94 statt 103 und 95. Über alle 496 Starts mit positivem Impuls, Wasserzustand 2, Höhe null und eindeutig aus dem horizontalen Tempo rekonstruierbarem Radius stimmte der Faktor 6 392 / 32 768 in allen 105 beobachteten Radien. Mit 6 393 wichen vier Starts ab, mit 6 391 elf. Die größte Höhenabweichung vor der Korrektur betrug 6/256 Kartenpixel.
- Die beiden GP-Fälle von Koopa und Toad bei 50 cc in Horizons setzen nach einem Wandkontakt im letzten gesperrten Schritt auf. Die Simulation bestimmt die Bewegungsrichtung jetzt beim nächsten freien Schritt. Damit bestehen alle 512 Fälle der dritten GP-Serie. Sie wurde nun ebenfalls zur Fehlersuche verwendet.

### Koopa Beach 1 – Zwischenrang und KI-Kraft getrennt prüfen

`node tests/kart95-gp-ranking.mjs` wertet die 1 536 kurzen GP-Fahrten mit den X/Y-Koordinaten der acht Karts aus. Startreihenfolge und Sektoren kommen aus dem Spiel. Die Rangfolge wird durchgehend fortgeschrieben. Alle 4 198 400 Einzelränge stimmen, einschließlich 8 087 Änderungen gegenüber dem vorigen Schritt. Dieser Test umfasst weder den Zieleinlauf noch die eigenständige Bewegung der Karts.

Beim vollständigen Lauf `node tests/kart95-gp-slalom.mjs --cup-index 2 --control classic-2-1-R-69` erreicht Kart 4 in Schritt 225 nur X = 398,27734375 statt 400,96875 Kartenpixel. Damit bleibt es einen Schritt länger vor der Zellgrenze bei 400. Die Zwischenränge weichen in Schritt 225 sowie 272 bis 315 ab. Der integrierte Test bleibt rot.

Für die Diagnose die USA-ROM mit `build/kart95-snes.py` und den Optionen `--launch --gp-slalom --cup-index 2 --gp-force-scan` aufzeichnen. Danach `node tests/kart95-gp-slalom.mjs --cup-index 2 --gp-force-scan` einmal direkt und einmal mit `--sampled` ausführen. Die 64 Kurzfahrten mit Peach bei 150 cc beginnen nach 56 bis 87 Schritten Gas einen 42 Schritte langen Drift nach links oder rechts. In beiden Auswertungen weichen genau zwei Fälle ab. Bei Rechtsdrift ab Schritt 61 oder 69 hält die ROM für Kart 4 in Schritt 90 noch die Kraft +10, die Simulation setzt bereits −4. Die erste Positionsdifferenz folgt in Schritt 92. Die acht verzögerten Eingaben betreffen andere Fahrten. Die Ursache des unterschiedlichen Kraftwechsels bleibt offen. Die Diagnosefahrten zählen nicht als unabhängige Abnahme.

### Unterbrechung der KI-Schleife

Die längere Messung auf Koopa Beach 1 umfasst bei 150 cc je 64 Fahrten mit Peach und Yoshi. Nach 56 bis 87 Schritten Gas folgen ein Drift, Gegenlenken, Bremsen und weitere Richtungswechsel. Yoshi verwendet andere Abschnittslängen. Die USA-ROM läuft unverändert. Ein zweiter Prozess hält für die Diagnose eine temporäre Kopie beim Interrupt an. Die Messung erfasst ausschließlich die rückwärts laufende ungerade KI-Gruppe 7, 5, 3, jeweils bei (337 + Schritt) modulo 4 gleich 3. Pro Fahrer sind das 5 184 von 20 768 Schritten. Diese Gruppe schließt das noch laufende Kart ab und prüft vor dem nächsten Kart das Interrupt-Flag.

| Peach, Driftbeginn | Schritt | Unterbrochene Adresse | Kartindex | Erster Positionsfehler | Erster Rangfehler |
|---|---:|---|---:|---:|---:|
| Links 66 | 90 | $80:B036 | 3 | keiner | keiner |
| Rechts 61 | 90 | $80:AD60 | 5 | 92 | 154 |
| Rechts 69 | 90 | $80:AD6F | 5 | 92 | 225 |
| Rechts 84 | 146 | $80:AD5E | 5 | 148 | keiner |

Die Kartindizes beginnen bei null. Bei Index 5 entfällt der Bewegungsauftrag für Index 3. Die ROM hält dort die Kraft +10 bzw. +13, während die freie Simulation auf −4 wechselt. Bei Index 3 entfällt nur die Stilaktualisierung ohne messbaren Positionsfehler. Für Yoshi lag der Programmzähler bei allen Stichproben bereits in der Warteschleife. Die Kontrollserie besteht frei in 64 von 64 Fällen.

Im Diagnosemodus stellt der Test ausschließlich für entfallene Aufträge Kraft, Zielrichtung oder Stil aus dem vorherigen eigenen Simulationszustand wieder her. Damit bestehen bei Peach 64 statt 61 Fahrten und alle Zwischenränge statt 62. Das gilt auch bei gespiegelter Fahrt und mit den vom SNES übernommenen Tastenwerten. Der Befund erklärt den Fehler, liefert aber noch keine allgemeine Vorhersage des benötigten Rechenaufwands. Die Produktion übernimmt keine Testdaten. Die freien Fehler bleiben offen.

Reproduktion mit der USA-ROM und der vorhandenen Snes9x-Umgebung über `build/kart95-snes.py` mit `--launch --gp-slalom --cup-index 2 --gp-force-scan --gp-force-irq`. Für Yoshi zusätzlich `--gp-force-check`. Anschließend `node tests/kart95-gp-slalom.mjs --cup-index 2 --gp-force-irq` für Peach und mit zusätzlichem `--gp-force-check` für Yoshi. Beide Reihen jeweils frei und mit `--replay-irq` sowie separat mit `--mirror` und `--sampled` ausführen. Freie Peach-Vergleiche schreiben die Ergebnisse und melden die Abweichungen per Assertion. `node tests/kart95-evidence.mjs` prüft die Vollständigkeit der Diagnoseintervalle und erzeugt die Vergleichstabelle.

### Zeitfenster vor der KI-Aktualisierung

Die Diagnose auf Koopa Beach 1 misst für die Schritte 90 und 146 jeder der 64 Fahrten pro Fahrer den ersten beobachteten Programmzähler im Bereich `$80:A200` bis `$80:B8FF` ab Bildzeile 116. Eine kurzlebige Kopie hält für jede Bildzeile separat im Interrupt an. Alle 256 Endpunkte bei der regulären Bildzeile 211 stimmen in sämtlichen erfassten Registern mit der separaten IRQ-Aufnahme überein. Das Verfahren misst in ganzen Bildzeilen. Es ermittelt keine exakten CPU-Zyklen.

| Serie | Erste Beobachtung im KI-Bereich | Anzahl | Befund bei Zeile 211 |
| --- | ---: | ---: | --- |
| Peach | bis 175 | 124 | Warteschleife |
| Peach | 177 | 1 | Letzter Bewegungsauftrag läuft noch |
| Peach | 179 | 3 | Vorletzter Bewegungsauftrag läuft noch |
| Yoshi | bis 174 | 128 | Warteschleife |

Mit höchstens 34 verbleibenden Zeilen entfällt im Test die Stiländerung, mit höchstens 32 zusätzlich der letzte Bewegungsauftrag. Der Vergleich benutzt dafür nur die erste beobachtete Zeile und den vorherigen Simulationszustand. Die Register des abschließenden Interrupts dienen ausschließlich zur Gegenprüfung. In den beiden Messfenstern reichen diese Annahmen für 64 von 64 Fahrten je Fahrer einschließlich Zwischenrängen. Die separaten Wiederholungen mit Mirror und den abgetasteten Tasten bestehen ebenfalls. Peach diente zur Abstimmung. Yoshi enthält keinen Ausfall und bestätigt daher nur das Ausbleiben falscher Eingriffe.

Die zusätzliche frühe Abtastung bei Peach umfasst die Zeilen 8 bis 107. Dazu stellt die Diagnose bereits das vorangehende Feld wieder her, das den ersten Interrupt vorbereitet. Bei den Rechtsdrifts 61 und 69 fallen je drei Stichproben in den Bereich `$80:BE00` bis `$80:C0FF`, beim Rechtsdrift 84 keine. Dieser einzelne Grafikabschnitt erklärt die drei Ausfälle nicht. Die 37 376 Stichproben einschließlich der späten Messung bleiben lokal. Offen bleibt die Vorhersage des Zeitaufwands allein aus dem laufenden Spielzustand. Der freie GP-Vergleich bleibt unverändert.

Für die späte Messung die oben angegebenen IRQ-Aufnahmen mit zusätzlichem `--gp-line-profile` ausführen, für Yoshi wieder mit `--gp-force-check`. Für die frühe Messung die Aufnahme von Peach zusätzlich mit `--gp-early-lines` wiederholen. Danach `node tests/kart95-irq-lines.mjs` und die beiden Slalomdiagnosen mit `--line-budget` anstelle von `--replay-irq` ausführen. Die Ergebnisdateien tragen den Zusatz `-budget`.

### Freie Vorhersage der KI-Unterbrechung auf Strandkursen

Die [Berechnung der Grafiklast](../app/games/kart95/display-load.mjs) verwendet die projizierten Größen, Blickrichtungen, die vorangegangene Sortierung und die beiden Listen für die Grafikübertragung. Der Kartenbildschirm und die Rennansicht teilen sich den verfügbaren Platz. Jeder Eintrag umfasst sechs Bytes Verwaltungsdaten. Die Übertragung in den Grafikspeicher erfolgt im nächsten Feld. Die Größe der Grafiken und die Zahl der Verwaltungsdaten sind getrennte Größen.

Bei dichter Gruppe in der rückwärts abgearbeiteten ungeraden KI-Reihe wird der letzte Bewegungsauftrag zurückgestellt, wenn die geschätzte Übertragung mindestens 24 Einträge oder mindestens 20 mit Driftqualm erreicht. Dabei müssen alle Karts in der Ansicht liegen und mindestens zwei Rivalen die beiden größten Größenklassen erreichen. Diese Grenzen sind empirisch. Die Berechnung hängt weder von der PC-Geschwindigkeit noch von den Eingabefolgen der Kontrollfahrten ab. Die gesonderte Stilaktualisierung ohne Bewegungsausfall bei Links 66 ist weiterhin nicht separat nachgebildet.

| Peach bei 150 cc | Schritt | Einträge ROM und Simulation | Zusätzliche Rauch-Sprites der ROM | Letzter Bewegungsauftrag |
| --- | ---: | ---: | ---: | --- |
| Rechts 61 | 90 | 20 | 6 | entfällt |
| Rechts 69 | 90 | 20 | 6 | entfällt |
| Rechts 70 | 90 | 20 | 0 | läuft |
| Rechts 84 | 146 | 24 | 0 | entfällt |

Vor der Änderung bestanden 61 von 64 Peach-Fahrten und 62 von 64 Rangfolgen. Jetzt bestehen frei 64 von 64 in beiden Spalten, auch separat bei Mirror und mit abgetasteten Tasten. Die 64 Yoshi-Fahrten bestehen weiterhin. In 8 627 von 9 472 einzelnen Schritten stimmt die Zahl der Übertragungseinträge. Alle 128 Entscheidungen zum letzten Bewegungsauftrag bei den Schritten 90 und 146 stimmen mit der IRQ-Aufnahme überein. Die Spiegelung liefert dieselben Zahlen. Ein exakter Nachbau aller Grafiktransfers ist damit nicht belegt.

Für die Übertragungsprüfung die USA-ROM mit `build/kart95-snes.py` und `--launch --gp-slalom --cup-index 2 --gp-force-scan --gp-transfer-trace` auslesen. Dann `node tests/kart95-irq-lines.mjs` und `node tests/kart95-transfers.mjs` ausführen. Die Zeitfenster stammen aus den früheren Diagnosefahrten. Die Simulation erhält keine gemessenen Grafikspeicherwerte.

Für die neuen GP-Vergleiche je Paket mit `--launch --gp-slalom --cup-index 2` und jeweils `--gp-display-control` oder `--gp-display-holdout` aufzeichnen. Mit `node tests/kart95-gp-slalom.mjs --cup-index 2` und `--display-control` oder `--display-holdout` vergleichen. Jeweils auch separat mit `--sampled` und `--mirror` wiederholen. Die erste Serie mit Driftbeginn 67 und 86 deckte zwei falsch zurückgestellte Aufträge auf und zählt nach der Korrektur als Regression. Die danach aufgenommene Kontrollserie mit Driftbeginn 64 und 80 prüft beide Lenkrichtungen, alle acht Fahrer, 50 und 150 cc und weitere Lenkwechsel. Sie besteht in 64 von 64 Fällen je Paket. Die drei Wiedergabearten zählen als dieselben Fahrten. Die Prüfung umfasst die Rennanfänge und keine vollen GP-Läufe.
