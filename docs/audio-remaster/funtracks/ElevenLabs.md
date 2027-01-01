# Turbo Rally · Neue Soundeffekte

**Mit dokumentierten Einschränkungen abnahmefähig.** Alle 127 Klänge sind als eigene PCM16-WAVs aktiv. Der alte [DSP-Stand](README.md) ist die unmittelbare Referenz A. B spielt die Neuproduktion. Weder der Soundtrack noch die Fahrphysik wurden für diesen Vergleich geändert.

## Aktualisierter Turboschub

Für FX 48 wurden zwei neue ElevenLabs-Aufnahmen kombiniert. `boost-thrust.wav` liefert den Druckluftstoß und das Ausklingen, `boost-rise.wav` die hochdrehende Turbine. Der lokale Schub spielt auf allen acht Strecken mit Faktor 0,28. Die sieben Strecken mit zusätzlichem Fahrzeugsignal behalten dessen Faktor 0,145. Gegnerpegel, Dauer und Simulationsuhr bleiben gleich.

Die Einzelmessung für FX 48 in `elevenlabs.json` bezieht sich auf den neuen Master. Die Rennmessungen und das folgende Hörarchiv dokumentieren den ersten Remaster. Der neue Vergleich mit Motor liegt lokal in `out/funtracks/boost-v2/Turbo-AB.wav`.

## Hörvergleich

Im lokalen Ordner `out/funtracks/eleven-sfx/` öffnet `index.html` den Vergleich mit Suche, Kategorien und wahlweisem RMS-Abgleich. Dieser senkt beim Anhören die lautere Seite ab. Ohne Haken gelten die tatsächlichen Pegel der Puffer bzw. Aufnahmen. Das ist ein Energieabgleich, keine Messung der wahrgenommenen Lautheit. Die Seite läuft offline. Zum Übertragen das komplette Archiv `Turbo-Rally-Hoervergleich.zip` entpacken.

- `Hoerprobe.wav` spielt jeweils A, dann B. Die Reihenfolge ist Leitplanke, NOS, Turbo, Explosion, Plattdrücken, Aufrichten und Respawn.
- `Alle-127-AB.wav` enthält alle 127 Paare mit RMS-Abgleich in 10 Minuten und 42 Sekunden. `Zeitmarken.tsv` nennt die Startzeiten in Sekunden.
- `current0.wav` bis `current7.wav` und `new0.wav` bis `new7.wav` sind Stereoaufnahmen des Web-Audio-Mixers ohne Musik. `Live-Alpine.wav` stammt aus einem separaten Rennen der Windows-EXE mit zwei Teilnehmern und synchronisierter NOS-Aufnahme.
- A und B bei den Einzelklängen sind Exporte der tatsächlich decodierten Mono-Puffer. Die Motoren hört man hier jeweils für einen Zyklus bei Grundtempo. Im Rennen ändern die originalen Kennfelder Drehzahl und Pegel.

## Produktion und Herkunft

ElevenLabs Sound Effects v3, textbasierte Generierung mit 30 % Einfluss und automatischer Prompt-Verbesserung. 127 Ausgangsaufnahmen und fünf Ergänzungen, zusammen 132 unterschiedliche WAV-Downloads mit 48 kHz und 16 Bit. Für den Turbo, das grüne Startsignal und den Respawn sind zwei neue Aufnahmen kombiniert. Für Lachen und Heulen wurden die ersten Fassungen ersetzt. Somit gehen 130 Aufnahmen in 127 fertige Klänge ein. Die 8-Bit-Samples aus der Simulation dienen ausschließlich als Referenz für die Bearbeitung und liegen außerhalb des Laufzeitpakets in der lokalen CD-Extraktion. Die Kennlinien der elf Modelle liegen gemeinsam in motors.json.

Das [Produktions- und Messmanifest](elevenlabs.json) erfasst Zuordnung, Herkunft, Dateinamen, Prüfsummen, Zeiten, Pegel, Schleifen und Messergebnisse. Die Cue-IDs verweisen auf die 157 Sample-Zuordnungen und elf Steuerkurven im [Referenzmanifest](manifest.json). Acht Reserveplätze ohne aktive Zuordnung haben ebenfalls neue Sounds. Das erzeugt keine zusätzlichen Spielereignisse.

| Gruppe | Anzahl | Erkennungsmerkmale |
|---|---:|---|
| Antrieb | 22 | Je Modell ein gleichmäßig laufender Leerlauf und eine Lastschleife. Die vier Kennlinien pro Modell sind als Stützpunkte gespeichert. |
| Reifen | 10 | Getrenntes Rollen und Rutschen auf Asphalt, Kies, Schlamm, Sand und Schnee. Beim Asphaltdrift betont die Bearbeitung den Bereich um 760 Hz. |
| Kollision | 10 | Kurzer Anschlag an der Leitplanke, dumpfe Landung, abwärts gerichtetes Verformen, aufwärts gerichteter Rücksprung, Wasser und Explosion. |
| Turbo und NOS | 16 | Druckstoß mit aufsteigender Turbine, vier NOS-Impulse bei etwa 2,23 kHz vor der Abspieltransposition. Modellsignale reichen von der Dreifachhupe über Sirene bis zu Lachen und Heulen. |
| Start und Status | 6 | Bereit bei rund 416 Hz, längeres Grün bei rund 523 Hz. Separater Schaltimpuls, Respawn, Geisterauto und Schnee. |
| Umgebung und Wetter | 63 | Moosebit 13, Gold Rush 9, Snakebyte 8, Ruins 8, Yodel 8, Cape Thor 9, Tokyo 8. Alpine verwendet bestehende Zuordnungen, etwa den Holzbruch ab Tick 4160 der 11025-Hz-Quelle. |

Im Hörvergleich blieben Start und NOS auch mit mehreren Motoren unterscheidbar. Die neue Explosion hat einen kompakteren Ausklang, der neue Turbo trennt Luftstoß und ansteigendes Pfeifen. Der Holzbruch ist kurz und trocken. Das Wüstengeräusch wurde nach dem ersten Durchhören von einem klingelnden Grundton befreit. Die vertraute Tonhöhe des ersten Startsignals führt bewusst zu hoher Wellenformähnlichkeit. Alle 127 neuen PCM-Prüfsummen sind verschieden und keine stimmt mit einem alten Sample überein. Alle Paare wurden angehört, längere Passagen teils beschleunigt. Eine unabhängige Erkennungsstudie mit erfahrenen Spielern steht aus.

Die lokalen Rohaufnahmen liegen in `raw/` neben `jobs.json` und `downloads.json`. Die Entwürfe der Prompts sind keine Abschrift der intern erweiterten Texte. Die Angaben zum [ElevenLabs-Spieleinsatz](https://elevenlabs.io/sound-effects/game) sind der Anbieterhinweis. Maßgeblich sind die Bedingungen des bei der Generierung verwendeten Kontos. Es erfolgte keine gesonderte rechtliche Prüfung. Credit in `resources/turbo-rally/NOTICES.txt` und im Staging-Skript. Verwendet wurden die freigegebenen vorhandenen Credits, ohne Nachkauf oder Tarifänderung. Bei parallel genutztem Konto ist der genaue Anteil am Kontoverbrauch nicht belastbar. Die automatische Veröffentlichung in Explore wurde deaktiviert.

## Technische Prüfung

Die aktiven Dateien liegen unter `resources/turbo-rally/sfx/`. Im RIFF-Block `lcFX` stehen Zeitbasis und beide Loopmarken in Ticks der jeweiligen Originalquelle. Die Abtastrate im WAV-Header ist davon unabhängig. Die Einzelklänge behalten ihre Dauer. 92 Schleifentakes sowie der auch als Umgebung abgespielte Holzbruch haben an den geprüften Endpunkten identische Samplewerte. Die größte Sample-Spitze liegt bei −0,82 dBFS. Die neue Bank belegt zusätzlich 11,14 MiB unkomprimiert. Die vorherige Laufzeitbearbeitung für Altsamples wird beim Laden neuer Master übersprungen. Die sechs Mixerbusse, Limiter, Distanz, Prioritäten, Motor-Normalisierung, gleichzeitige Stimmen, Variation, NOS- und Turboauslösung bleiben erhalten.

Je Strecke wurden dieselben 340 Schritte à 28 ms mit zwölf Fahrern, Expanded und Hindernissen in Chrome bei 48 kHz wiedergegeben. Der Pegelvergleich ist die Differenz der Stereo-RMS-Werte ohne Musik. Die Pufferangabe betrifft die in diesem Lauf benutzten AudioBuffer, nicht den gesamten Arbeitsspeicher. Bei den Zeiten ist jeweils das 95. Perzentil der Aufrufe vom Paket bis zum Start eines Einzelereignisses angegeben, ohne Hardwarelatenz.

| Strecke | Starts A / B | Pegel B−A | P95 A / B in ms | PCM A / B in Bytes |
|---|---:|---:|---:|---:|
| Moosebit Falls | 80 / 79 | −0,75 dB | 0,5 / 0,3 | 1.469.236 / 1.913.372 |
| Gold Rush ’88 | 114 / 115 | −1,66 dB | 0,4 / 0,3 | 2.511.180 / 3.180.576 |
| Snakebyte Island | 57 / 57 | −0,44 dB | 0,4 / 0,4 | 1.588.288 / 2.204.504 |
| Lost Pixel Ruins | 90 / 90 | −0,60 dB | 0,4 / 0,3 | 1.303.528 / 1.660.856 |
| Yodel Peaks ’94 | 72 / 75 | −0,78 dB | 0,3 / 0,4 | 1.272.000 / 1.529.532 |
| Cape Thor 16-Bit | 102 / 102 | −0,96 dB | 0,4 / 0,3 | 2.156.956 / 2.883.288 |
| Tokyo Bullet EX | 48 / 48 | −0,57 dB | 0,6 / 0,4 | 1.565.976 / 2.027.172 |
| Alpine Overdrive | 25 / 25 | −0,54 dB | 0,4 / 0,5 | 943.820 / 1.002.208 |

Über alle Strecken im Mittel −0,79 dB. Keine Übersteuerungen, keine verbliebenen Stimmen nach dem Stoppen, kein um einen ganzen Schritt verspätetes Update. Höchster P95 der JS-Audioarbeit in beiden Durchläufen 0,2 ms. Die Starts im Echtzeitlauf schwanken durch asynchrone Bereitstellung und Wiedergabe. Im Kontrolllauf mit fester Uhr und synchron bereitgestellten Daten stimmen 596 Starts in beiden Fassungen nach Schritt, Quellzuordnung, Tempo, Offset und Schleifenmodus überein. Gleichzeitige Starts werden ohne Reihenfolge und vormals identische Quellen als Gruppe verglichen. Die kurzen Ausschnitte lösen nicht alle Fallen aus. Die vollständige Abdeckung aller 127 Positionen kommt aus dem Einzeltest.

- 196 von 196 Tests der Turbo-Rally-Suite mit gemischtem und vollem Feld einschließlich Paket und Host/Gast bestanden. Der Browser-Test der Windows-EXE prüfte alle 105 Effekte und 22 Motorschleifen, Rennen, Reconnect, Siegerehrung und Folgepartie. Nach dem letzten EQ- und Pegelabgleich wurden die acht Rennvergleiche, alle Einzelpuffer, acht gezielte Tests, Build und Live-Aufnahme wiederholt.
- Windows 1.33.0.0 und signierte Android-ARM64-APK 1.33.0 lokal gebaut. Das finale APK-Paket ist gegen SHA-256 geprüft. Ein gezielter Test mit den ausgepackten APK-Daten im Handheld-Modus decodierte alle 127 Samples und startete Turbo Rally. Dabei laufen Chrome mit Touch-Emulation und die Windows-Testsimulation. Keine Hörprobe auf physischer Android-Hardware.
- Der abschließende spielübergreifende Android-Offline-Test bestand mit allen 25 Spielen. Ein vorheriger Durchlauf scheiterte nach Turbo Rally am fehlenden Export `pilotEffects` in Vector Fall. Nachdem dieser Export im gemeinsamen Arbeitsstand verfügbar war, wurden beide Pakete erneut gebaut und überprüft. Es erfolgte keine Veröffentlichung.

## Wiederholung und Rückkehr zum vorherigen Stand

1. Im Projektstamm mit dem lokalen Produktionsordner und Python mit NumPy erzeugt `python tools/funtracks/eleven-sfx.py` die Master aus den WAVs. `node build/turbo-rally.cjs` prüft 201 Laufzeitdateien und beide nativen Simulationen. Normale Builds greifen ausschließlich auf das geprüfte Paket zu.
2. Unter `out/funtracks/eleven-sfx/` befinden sich die Prüfskripte. Vom Projektstamm aus mit diesem Pfadpräfix `node capture.mjs new`, `node parity.mjs`, `node race.cjs new 0,1,2,3,4,5,6,7`, `python compare.py` und `node player.cjs` ausführen. Für die Browserläufe muss Playwright im Node-Suchpfad liegen. Die Referenzdateien unter `current/` und `current0.wav` bis `current7.wav` erhalten.
3. Für einen Rückbau im lokalen Ordner `baseline/` die ursprünglichen Fassungen mit dem aktuellen Stand vergleichen. Nur die Audioänderungen in `engine.mjs`, `audio.js`, `build/turbo-rally.cjs`, `stage-release.cjs`, `sfx-masters.mjs`, den zwei Audiopaket-Tests, den Hinweisen und dem Prüfverzeichnis zurücknehmen. Das Verzeichnis `sfx/` außerhalb des Pakets archivieren. Spätere Änderungen anderer Bereiche erhalten. Ein Rückbau auf den historischen DSP-Stand benötigt zusätzlich die 127 Samples aus der lokalen CD-Extraktion unter `out/funtracks/data/`. Die ursprünglichen Pfade und Prüfsummen stehen in `manifest.json`. Die Zuordnung in `sfx.json`, die Datenliste und die Paketprüfung müssen zur gewählten Fassung passen. Erneut das Paket prüfen, beide Plattformen bauen und die Audiotests wiederholen.

