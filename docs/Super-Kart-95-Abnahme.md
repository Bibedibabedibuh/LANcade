# Super Kart ’95 – Messstand der ersten Abnahme

Für die SNES-Mechanik gilt der [GigaLeak-Quellcode](Super-Kart-95-ASM.md). Bestehende ROM-Messungen bleiben als Gegenprobe dokumentiert. Ein übereinstimmender Messwert allein belegt noch keine vollständige Zuordnung zum Quellcode.

Die Tabelle trennt neue Kontrollfahrten (K), bekannte Regressionen (R) und Funktionstests der Erweiterungen (E). Die Brüche zeigen bestandene Fälle der genannten Reihe. Ein Fall zählt nur dann, wenn alle zugehörigen Messgrößen stimmen. Ein Fehler in einem Schritt genügt zum Durchfallen. Die Gesamtfreigabe bleibt für alle zehn Bereiche offen. Die [92 Prüfpunkte](Super-Kart-95-Rennpruefung.md) reichen über die hier ausgewerteten Stichproben hinaus.

| Bereich | Ziel | Messreihe | Classic | Horizons | Unter anderem noch offen |
|---|---:|---|---:|---:|---|
| Geschwindigkeit und Beschleunigung | 95 % | K · Bremsen und erneutes Gasgeben | 40 / 40 | 40 / 40 | Andere Klassen und Münzstände in der Kontrolle |
| Lenkung, Schlupf und Drift | 95 % | K · Richtungswechsel und Drift | 80 / 80 | 80 / 80 | Lange Drifts auf wechselndem Untergrund |
| Sprünge und Fahrerunterschiede | 95 % | K · Zwei Sprungeingaben pro Fahrt | 40 / 40 | 40 / 40 | Sprung unter Kartkontakt |
| Kollisionen und Rückstoß | 95 % | R · Kartkontakt mit Spiegelung | 232 / 232 | 232 / 232 | Mehrfachstöße und Randblöcke |
| Kamera und HUD | 90 % | R · Kameraposition und Projektion mit Spiegelung | 74 / 74 | 62 / 62 | HUD-Masken und vollständige Übergänge |
| Kamera und HUD | 90 % | R · Fünf Schritte um den Münzverlust in beiden Ansichten | 32 / 32 | 32 / 32 | Nur deckende Pixel von Uhr, Itemfenster und Münzzähler |
| Kamera und HUD | 90 % | R · 15 Schritte nach Rangwechsel in beiden Ansichten | 14 / 14 | 14 / 14 | Nur deckende Pixel von Uhr, Itemfenster und Münzzähler |
| Kamera und HUD | 90 % | R · Blitz im Duell, 72 Schritte pro Ansicht | 2 / 2 | 2 / 2 | Nur deckende Pixel von Uhr, Itemfenster und Münzzähler |
| Kamera und HUD | 90 % | R · Duellbilder mit Uhr, Itemfenster und Münzzähler | 288 / 306 | 272 / 296 | Fotofinish und Kontakt, enthält einzelne Blitzbilder |
| Itemverhalten | 95 % | R · Itemfelder und Flugbahnen | 62 / 62 | 62 / 62 | Kombinierte Treffer und Abwehr im Mehrspielerfeld |
| KI-Fahrverhalten | 85 % | R · GP-Feld mit Bremsen und Gegenlenken einschließlich Spiegelung | 32 / 32 | 32 / 32 | Langstrecken und KI-Angriffe |
| KI-Fahrverhalten | 85 % | R · Kurze GP-Starts, alle vier Cups | 768 / 768 | 768 / 768 | Weitere Rennphasen und lange Verfolgungen |
| Wasser, Abstürze und Lakitu | 90 % | R · Lava und Bergung | 5 / 5 | 5 / 5 | Wasser, Leere und Rückkehr nach Folgekontakten |
| Rundenzählung und Wertung | 100 % | R · Zeitfahrziel mit Spiegelung | 16 / 16 | 16 / 16 | GP-Zwischenrang, Battle und Punktgleichheit |
| Rundenzählung und Wertung | 100 % | R · Zwischenränge derselben GP-Starts | 768 / 768 | 768 / 768 | Zieleinlauf und volle GP-Rennen getrennt prüfen |
| KI-Fahrverhalten | 85 % | R · Dritter Cup mit geänderten Driftzeiten | 64 / 64 | 64 / 64 | 50 und 150 cc, nur Rennbeginn |
| Rundenzählung und Wertung | 100 % | R · Dritter Cup mit geänderten Driftzeiten · Zwischenränge | 64 / 64 | 64 / 64 | Die gleichen Fahrten wie im KI-Vergleich |
| KI-Fahrverhalten | 85 % | K · Dritter Cup mit neuen Lenkfolgen | 64 / 64 | 64 / 64 | 50 und 150 cc, nur Rennbeginn |
| Rundenzählung und Wertung | 100 % | K · Dritter Cup mit neuen Lenkfolgen · Zwischenränge | 64 / 64 | 64 / 64 | Die gleichen Fahrten wie im KI-Vergleich |
| Rundenzählung und Wertung | 100 % | R · Erster Cup, fünf Rennen in beiden Richtungen | 10 / 10 | 10 / 10 | 50 cc, Positionen, KI-Steuerung und Ränge bis zum Ziel des Spielers |
| Rundenzählung und Wertung | 100 % | R · Weitere Rennen in Cup zwei und drei mit Mirror | 20 / 20 | 18 / 18 | Einschließlich Wiederholungen, Startzustand pro Lauf |
| KI-Fahrverhalten | 85 % | R · Special Cup 100 cc, KI-Position und Steuerung mit Mirror | 8 / 8 | 4 / 8 | Vier Versuche auf der ersten Strecke pro Paket, einschließlich Folgefehlern |
| Rundenzählung und Wertung | 100 % | R · Special Cup 100 cc, Runden, Zeiten und Ränge mit Mirror | 8 / 8 | 6 / 8 | Freie Simulation ab Start, weitere Strecken offen |
| Rundenzählung und Wertung | 100 % | R · Erster Cup durch den Spielserver mit Endwertung | 1 / 1 | 1 / 1 | Ein Solocup je Paket, sieben KI-Fahrer, kontrollierte Serverzeit |
| Rundenzählung und Wertung | 100 % | R · Zwischenränge bei vorgegebenen ROM-Positionen | 768 / 768 | 768 / 768 | Isolierte Prüfung ohne KI-Bewegung und Zieleinlauf |
| Rundenzählung und Wertung | 100 % | R · Solo-Cup mit Wiederholung und Punktgleichheit | 4 / 4 | 7 / 7 | Konstruierte Zwischenstände ohne ROM-Fahrt |
| Rundenzählung und Wertung | 100 % | E · LAN-Cup mit Punktgleichheit | 11 / 11 | 11 / 11 | Rechentest je Feldgröße, keine vollständigen Rennen |
| Rundenzählung und Wertung | 100 % | E · LAN-Arena mit Zeitlimit und Trefferwertung | 8 / 8 | 8 / 8 | Separate Regel ohne Ballons |
| Rundenzählung und Wertung | 100 % | R · Erster Ballonverlust mit Stern, einschließlich Mirror | 12 / 12 | 12 / 12 | Sechs Trefferfahrten je Paket, jeweils nur erster Verlust |
| Rundenzählung und Wertung | 100 % | R · Ballonverluste bis zum Ende und knappe Vorbeifahrten mit Mirror | 6 / 6 | 22 / 22 | Nur Stern im Zweierfeld, acht zusätzliche Vorbeifahrten in Horizons. Endanimation offen |
| Rundenzählung und Wertung | 100 % | E · Letzter Ballon, Gleichstand und Aufgabe | 8 / 8 | 8 / 8 | Gezielt gesetzte Treffer, keine ROM-Endsequenz |
| LAN-Synchronisation | 100 % | E · Zwölf lokale Verbindungen und Zuschauer | 1 / 1 | 1 / 1 | Mehrere physische Geräte und weitere Unterbrechungen |

## Neue ROM-Kontrolle bei 100 cc

Die Eingabefolgen wurden vor der Aufnahme festgelegt. Pro Paket und Strecke fahren zwei Originalfahrer je vier kurze Manöver im Zeitfahren ohne Items und Zusatzschub. Alle acht Originalfahrer kommen pro Paket vor. Keine Eingabefolge mit demselben Kurs und Fahrer wiederholt sich aus den sechs verglichenen früheren Manöverreihen. Verwendet man einen Fall später zur Abstimmung, ist er als Regression zu führen.

Gemessen werden Position, Tempo, Kraft, beide Geschwindigkeitskomponenten, Karosserie- und Bewegungswinkel, Lenkung, Schlupf, Neigung, Höhe, Vertikalgeschwindigkeit, Linienübertritte und Runde. Die Rechentoleranz von 1e-8 liegt unterhalb des kleinsten erfassten Festkommaschritts. Die Spiegelprüfung verwendet dieselbe ROM-Spur mit angepassten Vorzeichen und zählt nicht als zweite unabhängige Fahrt.

| Paket | Fahrtrichtung | Bestanden | Schritte | Mittlerer Ortsfehler in Kartenpixeln | Maximum |
|---|---|---:|---:|---:|---:|
| classic | Normal | 160 / 160 | 21080 | 2.331e-14 | 5.147e-13 |
| classic | Mirror | 160 / 160 | 21080 | 2.331e-14 | 5.147e-13 |
| horizons | Normal | 160 / 160 | 21080 | 1.733e-14 | 6.821e-13 |
| horizons | Mirror | 160 / 160 | 21080 | 1.733e-14 | 6.821e-13 |

## Koopa Beach 1 bei 150 cc

Die freie Simulation zählt für die Abnahme. Die letzte Spalte verwendet ausschließlich zur Diagnose die Unterbrechungen der SNES-KI-Schleife. Das Spiel übernimmt keine Zeitpunkte aus den Messfahrten.

| Serie | Frei, alle Messgrößen | Frei, Zwischenränge | Diagnose, alle Messgrößen |
|---|---:|---:|---:|
| Peach · Fehlersuche | 64 / 64 | 64 / 64 | 64 / 64 |
| ↳ Eingaben aus dem Konsolenregister | 64 / 64 | 64 / 64 | 64 / 64 |
| ↳ Mirror | 64 / 64 | 64 / 64 | 64 / 64 |
| Yoshi · Kontrollfahrt | 64 / 64 | 64 / 64 | 64 / 64 |
| ↳ Eingaben aus dem Konsolenregister | 64 / 64 | 64 / 64 | 64 / 64 |
| ↳ Mirror | 64 / 64 | 64 / 64 | 64 / 64 |

Die Varianten verwenden dieselben Aufzeichnungen. Sie zählen nicht als zusätzliche Fahrten. [Messverfahren und Reproduktion](Super-Kart-95-Streckenvergleich.md#unterbrechung-der-ki-schleife).

## Abweichungen und Grenzen

- `node tests/kart95-gp-ranking.mjs` prüft dieselben Starts nur anhand der ROM-Koordinaten. Bei 4198400 Einzelrängen mit 8087 Rangwechseln einzelner Karts gab es 0 Abweichungen. Die integrierte Prüfung bleibt separat gewertet.
- classic hatte 499 gemeinsam bestätigte Zustände mit zwölf Spielern und einem Zuschauer. Die Zeitpunkte der Zustellung dürfen voneinander abweichen.
- horizons hatte 659 gemeinsam bestätigte Zustände mit zwölf Spielern und einem Zuschauer. Die Zeitpunkte der Zustellung dürfen voneinander abweichen.

Die Reihen berühren 30 der 92 Prüf-IDs. Keine ID wird allein dadurch geschlossen. Für folgende IDs enthält diese Auswertung keine eigene Reihe, auch wenn im Rennprotokoll Teilnachweise vorliegen.

S01, S02, S03, S04, S06, F03, F04, F08, F09, F10, K01, K04, K05, K06, K07, K08, K09, K10, W01, W02, W03, W04, W06, W07, W09, W10, B01, B02, B03, B04, B05, B06, B07, B08, B09, I03, I07, I08, I09, I10, I11, I12, I13, I14, R03, R07, R09, R11, V02, V03, V05, V08, E01, E02, E03, E04, E05, E06, E07, E08, E09, E10.

## Reproduktion

Je Paket `build/kart95-snes.py` mit `--star --balloons` ausführen, anschließend `node tests/kart95-star.mjs --balloons`. Die Ausgabe von `node --test --test-reporter=tap tests/kart95-balloons.test.mjs` als UTF-8 in `out/k95-balloons.tap` sichern.

Die Ausgabe von `node --test --test-reporter=tap tests/kart95-scoring.test.mjs` als UTF-8 in `out/k95-scoring.tap` sichern. In jeder Arena müssen Uhr, Startaufstellung, gleichzeitige Treffer, Schutz und Schlusswertung gemeinsam bestehen.

Die beiden Kontaktserien benötigen die vorhandenen ROM-Kontaktfahrten. Je Paket `build/kart95-snes.py` mit `--contacts --contact-hud` und `--contacts --rank-hud` ausführen. Anschließend `node tests/kart95-pairs.mjs` jeweils mit `--contact-hud` und `--rank-hud` starten. Ein Fehler in einer Ansicht lässt das ganze Manöver durchfallen. Die Rangmaske wird nur an der Überlagerung mit dem Zähler geprüft.

Für die Blitzfolge je Paket `build/kart95-snes.py` mit `--lightning --bolt-hud` aufrufen. Die Bildvergleiche `node tests/kart95-pairs.mjs --bolt-hud` und `node tests/kart95-pairs.mjs --match-hud` benötigen die ROM-Aufnahmen und die Browserumgebung. Die Reihen überschneiden sich und werden getrennt ausgewiesen.

Die Eingaben erzeugt `node tests/kart95-maneuvers.mjs --acceptance-v1 --plan`. Anschließend `build/kart95-snes.py` mit der USA-ROM und `--acceptance-v1` einmal ohne und einmal mit `--patch` und dem Horizons-Patch ausführen. Die Aufnahmen bleiben lokal. `node tests/kart95-maneuvers.mjs --acceptance-v1` vergleicht beide Pakete. [Einzelwerte](../out/kart95-snes/acceptance-v1-comparison.json) enthalten Mittelwert, Maximum und ersten Fehler je Messgröße. Die neue Serie wurde ohne vorherige Korrektur aufgenommen.

Die übrigen Reihen werden über die Skripte kart95-contacts, kart95-camera, kart95-panels, kart95-projectiles, kart95-gp-route mit --holdout, kart95-lava und kart95-finish mit --check in tests erzeugt. Für kart95-gp-slalom alle vier Cup-Indizes jeweils ohne Zusatz, mit --control und mit --reserve verwenden. Die Ausgabe von `node --test tests/kart95-runtime-field.mjs` als UTF-8 in `out/k95-runtime-field.log` sichern. `node tests/kart95-evidence.mjs` wertet die gespeicherten Ergebnisse aus und führt die Messfahrten selbst nicht erneut aus.
