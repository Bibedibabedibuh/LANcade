# Turbo Rally · Hörvergleich und technische Abnahme

Stand 31.12.2026 · LANcade 1.33.0 · **mit dokumentierten Einschränkungen abnahmefähig (Zustimmung erforderlich)**. Sechs von sechs Musikdateien und acht von acht Strecken sind belegt. Die Nummern entsprechen den vorhandenen Datei-IDs. [Zuordnung und SHA-256](04-TRACK-MANIFEST.json) · [Bestand](01-MUSIC-AUDIT.md) · [Produktion](03-PRODUCTION-BRIEFINGS.md) · [Herkunft](05-RIGHTS-AND-CREDITS.md) · [Rückweg](07-CHANGELOG-ROLLBACK.md). Hörbeispiele und Protokolle unter out sind lokal und gehören nicht in die Distribution.

## Umfang und Kosten

Gesamtspielzeit 1870,849 Sekunden. Das Musikpaket geht von 26,47 auf 25,27 MiB zurück (−4,5 %). PCM gibt die Nutzdaten eines vollständig dekodierten Stereo-Float32-Puffers bei 48 kHz an. Jeder neue Titel bleibt unter seinem bisherigen Speicherbedarf. Die Messung erfasst weder den ganzen Prozess noch temporäre Überlappungen beim Wechsel.

| ID | Strecke | Neuer Titel | Sekunden alt → neu | MiB alt → neu | PCM MiB alt → neu | Decode ms alt → neu |
|---|---|---|---|---|---|---|
| 2 | Moosebit Falls | Timberline Torque | 308,2 → 296,8 | 4,07 → 4,01 | 112,88 → 108,69 | 490,0 → 483,9 |
| 3 | Gold Rush ’88 | Prospector Shuffle | 422,6 → 410,9 | 5,72 → 5,55 | 154,76 → 150,47 | 678,7 → 690,9 |
| 4 | Snakebyte Island | Mango Slalom | 305,5 → 294,7 | 4,40 → 3,98 | 111,89 → 107,94 | 472,4 → 494,4 |
| 5 | Lost Pixel Ruins / Alpine Overdrive | Switchback Current | 278,8 → 266,0 | 3,62 → 3,59 | 102,09 → 97,43 | 429,5 → 433,9 |
| 6 | Yodel Peaks ’94 / Cape Thor 16-Bit | Basalt Clutch | 293,1 → 280,6 | 4,09 → 3,79 | 107,35 → 102,76 | 458,8 → 447,5 |
| 7 | Tokyo Bullet EX | Midnight Relay | 336,1 → 321,8 | 4,57 → 4,35 | 123,10 → 117,85 | 534,3 → 516,7 |

In Chrome wurde die Dekodierung nach dem Laden pro Titel dreimal je Fassung in wechselnder Reihenfolge gemessen. Die Tabelle zeigt Mediane aus [36 Messungen](../../../out/funtracks/music-remaster/benchmark.json). Zusätzlich je 24 Starts in drei Streckenfolgen mit dem echten Audiomodul in einem frischen, isolierten Chrome. Jede vierte Wiedergabe wurde gestoppt. Bisher 513,0 ms und 14,11 CPU-Sekunden, neu 505,5 ms und 13,91 CPU-Sekunden. Das sind Median bis zum erkannten Start mit lokaler Testauslieferung und kumulierte CPU-Zeit der Browserprozesse einschließlich Testbetrieb. Ein Durchlauf pro Fassung erlaubt keine belastbare Aussage über kleine Unterschiede. Pro Auswahl genau ein Start, maximal eine aktive Musikquelle, nach jedem Stopp null. [Wechseltest](../../../out/funtracks/music-remaster/cycles.json).

## Hörurteil

Eigene Bewertung mit 1 für unbrauchbar, 3 für überarbeitungsbedürftig, 4 für gut und 5 für sehr gut. Die technische Note betrifft die geprüfte Windows-Fassung. Eigenständigkeit ist ein Höreindruck. Die A/B-Paare enthalten je zwölf Sekunden Bestand und Neufassung am selben Zeitversatz bei rund 41 % der neuen Laufzeit, auf −22 LUFS angenähert und bei Bedarf gemeinsam abgesenkt. Naht enthält je sechs Sekunden vor und nach dem Sprung. Last mischt die energiereichsten neun Sekunden jeder Neufassung mit dem gleichen Zwölf-Fahrzeuge-Mitschnitt von Moosebit Falls beim Spielpegel 0,59.

| ID | Charakter | Eigenständigkeit | Mix | Spielidentität | Profil | SFX | Technik | Hörbefund | Hörproben |
|---|---|---|---|---|---|---|---|---|---|
| 2 | 4 | 5 | 4 | 5 | 4 | 4 | 5 | Rauer Saitenklang über federndem Beat. Die neue Gitarre tritt schärfer hervor, im dünneren Zwischenteil bleibt dem Motor Platz. | [A/B](../../../out/funtracks/music-remaster/compare/AB-2.wav) · [Naht](../../../out/funtracks/music-remaster/compare/edge2.wav) · [Last](../../../out/funtracks/music-remaster/compare/Load-2.wav) |
| 3 | 4 | 5 | 4 | 4 | 5 | 4 | 5 | Der luftige Breakbeat bleibt. Tiefere Toms und wechselnde Akzente tragen mehr von der langen Form als die hellen Becken. | [A/B](../../../out/funtracks/music-remaster/compare/AB-3.wav) · [Naht](../../../out/funtracks/music-remaster/compare/edge3.wav) · [Last](../../../out/funtracks/music-remaster/compare/Load-3.wav) |
| 4 | 4 | 5 | 4 | 5 | 4 | 5 | 5 | Der federnde Offbeat bleibt sonnig. Die Percussion ist stärker, die hohe Melodie zurückhaltender. | [A/B](../../../out/funtracks/music-remaster/compare/AB-4.wav) · [Naht](../../../out/funtracks/music-remaster/compare/edge4.wav) · [Last](../../../out/funtracks/music-remaster/compare/Load-4.wav) |
| 5 | 4 | 5 | 4 | 4 | 5 | 4 | 5 | Die Handtrommeln führen zum bewegten Filterbass. Der Wechsel ist weniger extrem, der Rhythmus bleibt im Feld besser greifbar. | [A/B](../../../out/funtracks/music-remaster/compare/AB-5.wav) · [Naht](../../../out/funtracks/music-remaster/compare/edge5.wav) · [Last](../../../out/funtracks/music-remaster/compare/Load-5.wav) |
| 6 | 4 | 5 | 4 | 5 | 5 | 4 | 5 | Schwerer Backbeat und schnelle Unterteilung. Kürzere, funkigere Gitarrenakzente und ein dichterer Verlauf ersetzen den langen Ausklang. | [A/B](../../../out/funtracks/music-remaster/compare/AB-6.wav) · [Naht](../../../out/funtracks/music-remaster/compare/edge6.wav) · [Last](../../../out/funtracks/music-remaster/compare/Load-6.wav) |
| 7 | 4 | 5 | 4 | 5 | 4 | 5 | 5 | Kurze Tastenakzente, präziser Bass und später ein deutlicherer Lead. Die etwas dunklere Farbe passt zur Stadt bei Nacht. | [A/B](../../../out/funtracks/music-remaster/compare/AB-7.wav) · [Naht](../../../out/funtracks/music-remaster/compare/edge7.wav) · [Last](../../../out/funtracks/music-remaster/compare/Load-7.wav) |

Countdown und Motorwechsel bleiben in den gehörten Fenstern erkennbar. Bei 2 und 6 überschneiden sich Gitarren und Motor hörbar. Bei 5 und 6 verändert sich vor allem die Dynamik. Hier sollte die Abnahme den Langzeiteindruck und leise Warnsignale im vollen Feld besonders prüfen. Die Hörkontrolle umfasste Ausschnitte, auch in Mono, und keine vollständige blinde Stereoabhörung aller Titel. Nicht jede Falle wurde mit jeder Musik einzeln abgehört.

## Aussteuerung und Loop

| ID | LUFS alt → neu | LRA LU alt → neu | dBTP alt → neu | Korrelation L/R | leiseste 100 ms RMS dBFS | Naht Δ | Last Peak linear |
|---|---|---|---|---|---|---|---|
| 2 | -17,7 → -17,3 | 4,4 → 3,0 | -0,5 → -1,6 | 0,968 | -38,6 | 0,0159 | 0,398 |
| 3 | -15,0 → -16,9 | 5,7 → 4,4 | -0,6 → -1,9 | 0,697 | -45,4 | 0,0130 | 0,450 |
| 4 | -15,2 → -17,0 | 3,4 → 2,7 | -0,3 → -1,6 | 0,876 | -38,0 | 0,0127 | 0,479 |
| 5 | -16,6 → -17,0 | 8,5 → 2,9 | 0,0 → -2,1 | 0,964 | -37,4 | 0,0034 | 0,406 |
| 6 | -17,6 → -17,4 | 4,7 → 1,3 | 0,4 → -3,3 | 0,811 | -52,3 | 0,0232 | 0,372 |
| 7 | -17,7 → -17,1 | 4,6 → 2,0 | 0,2 → -1,8 | 0,958 | -53,9 | 0,0085 | 0,422 |

Volle Dateien per FFmpeg und NumPy ausgewertet. WAV, MP3 und Opus ergeben nach Dekodierung dieselbe Framezahl je Titel. Kein übersteuerter Samplewert im [Lastmix](../../../out/funtracks/music-remaster/compare/stress.json). Maximaler absoluter Sample-Schritt an der Schleifengrenze in Chrome 0,0232. 54 Offline-Wiederholungen über die Naht mit Signal auf beiden Seiten, je eine halbe Sekunde vorher und nachher. Die Player nutzen den vollständigen Puffer. Die angegebenen BPM sind Schnitt- und Schätzwerte, kein durchgehender Beatnachweis.

## Spielbetrieb

Jeweils Bestand / Neufassung im Projekt / Neufassung aus der EXE. Identische gespeicherte Rennzustände je Strecke mit zwölf Fahrzeugen im Web-Audio-Mixer. Start ab Testbeginn bis zum Aufruf von start() einschließlich Abruf. p95 misst die JS-Zeit der Audioaktualisierung. Spät zählt Timer mit mindestens 28 ms Verzug. Das ist keine Messung der Grafik-FPS oder der Latenz am Lautsprecher.

| Strecke | Start ms | p95 ms | Spät | EXE Peak | Mitschnitte |
|---|---|---|---|---|---|
| Moosebit Falls | 483,5 / 779,2 / 623,4 | 0,1 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,408 | [Alt](../../../out/funtracks/music-remaster/test0.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new0.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe0.wav) |
| Gold Rush ’88 | 656,0 / 979,0 / 886,3 | 0,2 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,547 | [Alt](../../../out/funtracks/music-remaster/test1.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new1.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe1.wav) |
| Snakebyte Island | 483,9 / 714,9 / 638,2 | 0,1 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,477 | [Alt](../../../out/funtracks/music-remaster/test2.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new2.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe2.wav) |
| Lost Pixel Ruins | 432,8 / 621,0 / 476,6 | 0,1 / 0,2 / 0,2 | 0,0 / 1,0 / 0,0 | 0,306 | [Alt](../../../out/funtracks/music-remaster/test3.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new3.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe3.wav) |
| Yodel Peaks ’94 | 460,9 / 549,7 / 606,0 | 0,1 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,405 | [Alt](../../../out/funtracks/music-remaster/test4.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new4.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe4.wav) |
| Cape Thor 16-Bit | 458,6 / 538,8 / 605,4 | 0,2 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,404 | [Alt](../../../out/funtracks/music-remaster/test5.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new5.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe5.wav) |
| Tokyo Bullet EX | 574,5 / 720,3 / 719,6 | 0,2 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,438 | [Alt](../../../out/funtracks/music-remaster/test6.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new6.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe6.wav) |
| Alpine Overdrive | 449,2 / 630,3 / 599,8 | 0,1 / 0,2 / 0,2 | 0,0 / 0,0 / 0,0 | 0,325 | [Alt](../../../out/funtracks/music-remaster/test7.wav) · [Neu](../../../out/funtracks/music-remaster/compare/new7.wav) · [EXE](../../../out/funtracks/music-remaster/compare/exe7.wav) |

Über alle 24 kurzen Mischtests gab es keine übersteuerten Samples und nach dem Stopp keine aktive Quelle. Die neue Musik begann in den Spielmessungen später. Bei Gold Rush dauerte der Start aus der EXE 886 ms gegenüber 656 ms im alten Projektlauf. Der Projektlauf mit der neuen Musik erreichte 979 ms. Die Durchläufe waren zeitversetzt, teilweise bei paralleler Rechnerlast. Der Unterschied lässt sich anhand der isolierten Messungen nicht eindeutig dem Decoder zuordnen. In Lost Pixel Ruins trat in der neuen Projektfassung eine Verspätung von 33,2 ms auf. Im EXE-Lauf trat sie nicht erneut auf. Ein einzelner später Timer belegt keinen Tonaussetzer.

## Builds und Testumfang

- [Spielsuite](../../../out/funtracks/music-remaster/suite.log) mit 167 bestandenen und 26 zunächst übersprungenen Tests. Die [Zusatzläufe](../../../out/funtracks/music-remaster/grids.log) mit LC_FT_FULL_GRID und LC_FT_MIXED_GRID bestanden alle 55 Tests einschließlich der 26 ausstehenden Fälle. Zusammen 193 unterschiedliche bestandene Tests. Enthalten sind volle Felder, Sprints, Teamwertungen, Cup und ein Host mit elf Bots. Die Simulationstests beurteilen keine Tonqualität.
- [Musiktests](../../../tests/funtracks-music.test.mjs) prüfen die Zuordnung und eine verspätete Dekodierung nach einem Wechsel, Stopp, Wiedereinstieg, Rundenwechsel und Verlassen. [EXE-Messung](../../../out/funtracks/music-remaster/exe.log) mit allen acht HTTP-Antworten gegen die SHA-256-Werte. Die URLs und Auswahlregeln blieben gleich. Abruf pro aktiver Strecke, kein zusätzlicher Netzverkehr für Stems oder Synchronisation. Wiedereinschalten startet wie bisher am Anfang. Es gibt keinen eigenen Pausentitel.
- [Browserlauf](../../../out/funtracks/music-remaster/browser.log) gegen die Windows-Runtime mit Fahrern, Zuschauer, Bots, Lobby, Reconnect, DNF, Siegerehrung und Rückkehr. Musik und Motor aktiv, 65 Tonhöhenwerte, keine gemeldeten Ausfälle. 105 Effektsamples und 22 Motorschleifen erfolgreich geprüft. [Live-Aufnahme](../../../out/funtracks/music-remaster/compare/Live-Alpine.wav) aus einem [Lauf mit zwei unabhängigen Fahrern](../../../out/funtracks/music-remaster/live.log) in Alpine Overdrive, Expanded bei Nacht, WebGPU und WebGL2. Die ersten rund elf Sekunden enthalten noch die Lobby mit Moosebit, anschließend Streckenwechsel, Start und Fahrt.
- Windows x64 per Build.ps1, [Buildprotokoll](../../../out/funtracks/music-remaster/build.log), Dateiversion 1.33.0.0 passend zu 1.33.0 und Start-hier.txt vorhanden. Beide [Pakettests](../../../out/funtracks/music-remaster/package.log) bestanden. Die Spielkennung, Physik, SFX, Partiedaten und Ergebnisse blieben unverändert.
- Android ARM64 über Build.ps1 -Release -TestOffline. [Build und Prüfung](../../../out/funtracks/music-remaster/apk2.log) mit 25 Räumen, Signatur und Paketabgleich. Nur [LANcade-1.33.0-Android.apk](../../../out/android/LANcade-1.33.0-Android.apk) verwenden. Eine ältere lokale Datei ohne den Zusatz -Android enthält noch den vorherigen Musikstand und ist beim Abgleich durchgefallen.

## Grenzen der Abnahme

Android offline wurde über den Testaufbau unter Windows geprüft. Physisches Android, macOS, WLAN mit separaten Geräten, längere ununterbrochene Spielsitzungen, kalibrierte Stereoabhöre und ein gesonderter Fokuswechsel auf einem Mobilgerät sind offen. Keine vollständige Prozess-RAM- oder Hardware-Dropout-Messung. Die Startzeiten im fertigen Spiel und die geringere Dynamik bei Titel 5 und 6 bleiben die wichtigsten Punkte für die Hörabnahme. [Herkunft und Vertragsgrenzen](05-RIGHTS-AND-CREDITS.md) vor einer möglichen Veröffentlichung prüfen.
