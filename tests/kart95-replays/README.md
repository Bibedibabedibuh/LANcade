# Super Kart ’95 – Referenzfahrten v2

Die acht bisherigen Fehler im Raumtest hatten dieselbe Ursache. Der Test erwartete für eine fest aufgezeichnete Tastensequenz auch mit aktivem LAN-Münzimpuls den Zielzeitpunkt und alle Ausrollpositionen der ROM. Bereits der Impuls allein erklärt in diesen Fahrten jede gemessene Abweichung. Das Spiel bleibt unverändert.

## Was genau abweicht

Jeweils zwei menschliche Eingabeports, 100 cc, fünf Runden, Kurs 1 des angegebenen Pakets. Alle Angaben sind Simulationsticks ab Grün, beginnend mit 0. Die Aufnahme bezeichnet die erste Münze, die Kraft den ersten veränderten Beschleunigungswert. Zeiten sind Sekunden ab Grün. Die letzte Spalte beschreibt den Stand am Ende der ursprünglichen Eingabe, keine Prognose über ein späteres Rennende.

| Paket | Ausrichtung | Fall | Aufnahme | Kraft | Tempo | Position | ROM-Sieger und Zeit | LAN mit denselben Tasten |
|---|---|---|---:|---:|---:|---:|---|---|
| Classic | Normal | Foto | 212 | 213 | 214 | 215 | P2 · 88,3020 | 2 und 3 Runden abgeschlossen |
| Classic | Normal | Kontakt | 212 | 213 | 214 | 215 | P1 · 88,2954 | 2 und 3 Runden abgeschlossen |
| Classic | Mirror | Foto | 233 | 234 | 235 | 236 | P1 · 90,4600 | 0 und 4 Runden abgeschlossen |
| Classic | Mirror | Kontakt | 233 | 234 | 235 | 236 | P2 · 89,9554 | 0 und 4 Runden abgeschlossen |
| Horizons | Normal | Foto | 268 | 269 | 270 | 271 | P2 · 124,2244 | 4 und 3 Runden abgeschlossen |
| Horizons | Normal | Kontakt | 268 | 269 | 270 | 271 | P1 · 124,2012 | 4 und 3 Runden abgeschlossen |
| Horizons | Mirror | Foto | 298 | 310 | 311 | 312 | P1 · 122,1992 | P2 · 122,1594 |
| Horizons | Mirror | Kontakt | 298 | 310 | 311 | 312 | P2 · 121,7444 | P2 · 121,6946 |

Ein festes Eingabeband lenkt auch nach einer Abweichung der Fahrlinie zum ursprünglich aufgezeichneten Zeitpunkt. Schon ein Unterschied von wenigen Tausendstel Kartenpixeln kann später andere Kollisionen auslösen. Die Rundenzahlen sagen daher nichts über die Fahrbarkeit für Menschen aus.

[collect](../../app/games/kart95/items.mjs) setzt bei einer Münze den Zähler auf 12. [advanceKart](../../app/public/kart95/track-core.js) zählt pro Tick herunter. [Die Motorberechnung](../../app/public/kart95/physics.js) gibt bei passendem Gas und Untergrund bis zu zwei zusätzliche Krafteinheiten, abhängig von Restdauer und Tempolimit. Bei Classic normal steigt der Kraftwert für P2 in Tick 213 von 0,5 auf 2,3333. Danach ändern sich Tempo und erst im folgenden Schritt die Position. Bei Horizons Mirror erfolgt die erste wirksame Änderung bei fünf Münzen und sechs verbleibenden Impulsticks.

## Nachweis und Fehlersuche

1. **Archiv** – Die ursprünglichen SNES-Eingaben und die Prüfsumme über beide Fahrer einschließlich 336 Ausrollticks stammen aus den vier unabhängigen Aufzeichnungen photo/stripe für Classic/Horizons. Der optionale Abgleich prüft auch Paketversion, Fahrerklassen und Zufallsstartwert.
2. **Identische Tasten** – Der Test spielt 51.178 Eingabepaare im SNES-Core, im Core mit ausschließlich dem Impuls bei Münzzuwachs und im regulären LAN-Spiel ab. Der Kontrolllauf verwendet die ursprüngliche Geschwindigkeitsgrenze und keine losen Münzen. Er stimmt mit dem LAN-Spiel in jedem geprüften Tick überein. Verglichen werden Kartenposition, Tempo, Bewegungsvektor, Kraft, Münzen, Rang, Linienpassagen und Zielzeit. Die normale Raumübertragung wird zusätzlich an jedem gesendeten Zustand geprüft.
3. **Gegenrichtung** – Der LAN-Pfad entspricht bei abgeschalteten Münzerweiterungen der archivierten Messreihe einschließlich Ausrollen.
4. **Echte Zielszenarien im Raum** – Acht eigene LAN-Bänder führen mit den regulären Raumoptionen vom Start zum Fotofinish oder zum Kontakt direkt auf der Linie. Die Eingaben wurden mit Lenk- und Bremsversuchen erzeugt. Es werden keine Positionen oder Rennstände eingesetzt. Geprüft werden unter anderem die 10-ms-Korrektur beim Fotofinish, Kontaktsperre, beide Zielstempel, Kamera-Siegerkennung, gemeinsamer Zeitwert, Ausrollen, verspätete Eingaben, Wiederbeitritt und Endwertung. Zwei virtuelle Sockets und der Zuschauerpfad nutzen die echte JSON-Verarbeitung. Der Test misst keine physische Netzwerklatenz.

## Ausführung ab Projektwurzel

- node --test tests/kart95-photo-room.mjs
- node --test --test-concurrency=4 tests/kart95*.test.mjs
- node tests/kart95-replays/check-archive.mjs (optional, benötigt die vier lokalen Exporte unter out/kart95-snes)
- node tests/kart95-photo.mjs --core und node tests/kart95-photo.mjs --core --stripe (zusätzliche lokale Archivfälle)

## Referenzpflege

Die LAN-Fahrten in Version 2 wurden nach dem Entfernen des Windschattens neu gefahren. Die ROM-Fahrten und ihre Prüfsummen aus [Version 1](v1.json) bleiben unverändert.

[v2.json](v2.json) enthält ausschließlich Eingabedaten, Metadaten, Prüfsummen und Sollwerte. Keine ROM und keine Grafiken. Die beiden Vier-Bit-Tastenmasken teilen sich je ein Byte. Die Eingaben sind mit Deflate Raw komprimiert und Base64-kodiert. Die Folgen archive + branch bzw. approach + arrival werden ab Tick 0 abgespielt. [format.mjs](format.mjs) normalisiert gespiegelte Koordinaten und quantisiert Bewegungswerte auf 1/65536 der jeweiligen Einheit. Zielzeiten im SNES-Ergebnis sind in Zehntelmillisekunden, LAN-Stempel in Millisekunden. Für die gerundeten Weltkoordinaten der Netzwerkpakete gilt die halbe letzte Nachkommastelle als Toleranz.

Bei einer beabsichtigten Regeländerung zuerst die erste Abweichung im [Test](../kart95-replays.test.mjs) erklären, dann eine neue Referenzversion für das geänderte Verhalten erstellen. Die archivierten ROM-Werte bleiben unverändert. Kein Test aktualisiert Sollwerte automatisch.
