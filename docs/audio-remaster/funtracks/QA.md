# Turbo Rally · Messprotokoll des SFX-Remasters

## Methode

Zwei isolierte Windows-Rennen mit zwölf Fahrzeugen und identischen aufgezeichneten Bewegungsdaten pro A/B-Paar, je 340 Schritte à 28 ms, Chrome mit 48 kHz. Die Daten stammen aus der nativen Simulation mit aktivierten Hindernissen, Autopilot und Expanded. Der Test übernimmt die für Audio relevanten Posen samt Orts- und Ereigniseinträgen. Der Controller sendet alle 28 ms ein Paket an den produktiven Web-Audio-Mixer. Die alte Fassung von audio.js stammt direkt aus der Sicherung. Ein Testabgriff des Stereosignals speichert nur die Effekte. Diese Messung prüft keine Netzwerklaufzeit.

| Messwert | Alpine vorher | Alpine jetzt | Moosebit vorher | Moosebit jetzt |
|---|---:|---:|---:|---:|
| Erstes start() ab Testbeginn, ms | 29,9 | 25,7 | 23,6 | 20,9 |
| Einzelereignisse bis start(), P95, ms | 0,5 | 0,4 | 0,4 | 0,4 |
| JS-Zeit pro Update, Mittel, ms | 0,087 | 0,105 | 0,096 | 0,093 |
| JS-Zeit pro Update, P95, ms | 0,1 | 0,2 | 0,2 | 0,2 |
| Tatsächlich verwendete PCM-Puffer, Bytes | 1.533.148 | 943.820 | 3.131.232 | 1.469.236 |
| Maximal gleichzeitig laufende Quellen | 11 | 11 | 29 | 15 |
| Starts einschließlich Schleifen | 25 | 25 | 154 | 81 |
| Spitze, linear | 0,318 | 0,279 | 0,223 | 0,213 |
| RMS, linear | 0,0497 | 0,0481 | 0,0398 | 0,0393 |
| Größte Verspätung des Test-Timers, ms | 2,4 | 5,5 | 2,4 | 7,8 |
| Übersteuerungen / offene Quellen nach Stopp | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

Budgets im aufgezeichneten Startfeld sind 1 ms pro synchronem Mix-Update am 95. Perzentil, Beginn der ersten Quelle innerhalb von zwei 28-ms-Schritten, höchstens 20 aktive Stimmen im Test und kein ausgelassener 28-ms-Termin. Alle vier Durchläufe hielten die Zeitbudgets ein. Nur die alte Moosebit-Fassung überschritt das Stimmenziel. Hier erzeugten allein die Leitplanken 122 Meldungen in der Aufzeichnung. Der neue Mixer begrenzt überlappende Aufprallgeräusche. Die Spitze der Timer-Verspätung stieg in beiden Vergleichsrennen, blieb im letzten Lauf unter 8 ms. Ein einzelnes Messpaar erlaubt keine Aussage zur statistischen Signifikanz. Die 73 Starts weniger sind keine Zählung einzeln abgebrochener Stimmen.

Puffergröße ist die Summe der je Lauf tatsächlich gestarteten unterschiedlichen AudioBuffer, kein Prozess-RAM. Die JS-Zeit enthält weder asynchrones Laden noch die Audio-Thread-CPU. Die Zeit bis start() enthält keine Lautsprecherausgabelatenz. Die Messwerte schließen sporadische Geräteaussetzer nicht aus. Die vier JSON-Protokolle liegen neben den WAV-Dateien.

## Prüfung und Bewertung

- 188 bestehende Tests mit vollen und gemischten Startfeldern bestanden. Zusätzlich drei neue Tests für alle 105 Effekte, 22 Motoren und den Ablauf mit NOS, Zuschauerwechsel, Wiederholung, Distanzgrenze, Mute und Revanche bestanden. Zwei Paketprüfungen bestanden.
- Die Windows-EXE 1.33.0.0 lief mit zwei unabhängigen Fahrern, WebGPU und WebGL2, Nacht und Expanded. Synchronisierte Flaschen, Rangliste und Ergebnis wurden geprüft. Die Live-Aufnahme enthält den SFX-Bus dieses Laufs.
- Der längere Browser-Test mit echten Raumverbindungen bestand nach Anpassung veralteter Erwartungen an die gemeinsame Siegerehrung bei beidseitiger Aufgabe. Getestet wurden unter anderem Zuschauer, Reconnect, Botfeld, Revanche und Cup. Musik und Motor liefen parallel, die Motorprüfung meldete 70 verschiedene Ratenkombinationen und keine stille Messung. Die Änderungen an der Siegerehrung betreffen ausschließlich den Test.
- Android ARM64 wurde mit TestOffline gebaut, Paketinhalt und Signatur wurden geprüft. Kein Hörtest am physischen Android-Gerät. Kein kalibrierter Lautsprecher- oder Kopfhörervergleich.
- Technisch geprüft wurden alle exportierten Master, gültige Puffer, Spitzen, Loopanschlüsse und die unveränderten Quellhashes. Kurze Mono-Hörprüfungen der Aufnahmen umfassten Starts auf beiden Strecken, Aufprall, Landung, Nitro, Turbo, Explosion und Plattdrücken. Kein Einzelhörtest aller 127 Clips. Die stereofonen Dateien stehen zur Abnahme bereit.

Interne Einschätzung der gehörten Ausschnitte von 1 bis 5. Die Werte sind subjektiv. Ein Strich bedeutet fehlende Hörgrundlage.

| Gruppe | Klang | Identität | Feedback | Stil | Technik | Mix |
|---|---:|---:|---:|---:|---:|---:|
| Startsignale und Motor | 4 | 5 | 5 | 5 | 5 | 4 |
| Turbo und NOS | 4 | 5 | 5 | 5 | 5 | 4 |
| Treffer und Landung | 4 | 5 | 4 | 5 | 5 | 4 |
| Explosion und Verformung | 4 | 5 | 5 | 5 | 5 | 4 |
| Weitere Umweltgeräusche und Fallen | – | – | – | – | 4 | – |

Der Turboschub bleibt deutlich im Vordergrund. Auf Moosebit ist nach der Startwelle wieder mehr Platz für die Umgebungsgeräusche. Bei den kurzen Geräuschen sind die Veränderungen dezent. Auf realen Geräten ist vor allem das Verhältnis von Turbo und Motor zu bewerten.

## Wiederholung

Im Projektstamm mit Playwright in NODE_PATH zuerst `node tools/funtracks/sfx-trace.mjs`, dann `node tools/funtracks/sfx-masters.mjs` und `node tests/funtracks-audio-bench.cjs before` sowie `node tests/funtracks-audio-bench.cjs after` ausführen. Die Baseline setzt das lokale Backup voraus. Die Dateien unter `out/funtracks/sfx-remaster/` heißen before7.wav und after7.wav für Alpine, before0.wav und after0.wav für Moosebit, Live-Alpine.wav für das echte Mehrspielerrennen und Vergleich.wav für die Einzelpaare. Reihenfolge der Einzelpaare ist Bande, Landung, NOS, Turbo, Explosion, Plattdrücken, Aufrichten, Holz, Lawine. Je Paar läuft die Vorlage zuerst.

Technischer Stand mit dokumentierten Einschränkungen abnahmefähig. Die persönliche Hörabnahme ist offen.
