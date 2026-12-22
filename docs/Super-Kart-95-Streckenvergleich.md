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
