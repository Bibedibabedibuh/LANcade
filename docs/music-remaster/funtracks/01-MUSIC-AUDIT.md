# Turbo Rally · Bestandsaufnahme der Musik

Stand vor der Konzeptfreigabe. Untersucht wurde der lokale Arbeitsbaum mit Git-Basis `51ce646` einschließlich der noch nicht versionierten Spielfassung. Die sechs Dateien blieben unverändert. [Klangprofile und Entwurf](02-MUSIC-BIBLE.md) · [Produktionsbeispiele](03-PRODUCTION-BRIEFINGS.md) · [Messdaten mit vollständigen SHA-256-Werten](measurements.json).

## Herkunft und Umfang

Die [Projektdokumentation](../../Fun-Tracks.md) nennt die bereitgestellte CD und die durch den Projektinhaber bestätigte Weitergabe der Originalmusik mit LANcade. Die Referenzen bleiben lokal. Daraus ergibt sich keine automatische Freigabe für eine externe Verarbeitung oder für neu erzeugtes Material. Geprüft wurde das Laufzeitpaket `resources/turbo-rally/music/` gegen `resources/turbo-rally/sha256.json`. Alle sechs Einträge werden verwendet. Die Zahlen sind Datei-IDs. Separate Werktitel sind für das Mapping nicht erforderlich.

Im Rennmodul gibt es keine weitere erkennbare Musikbank, keinen Stems-Player, keine ungenutzte Musikdatei und keinen eigenen musikalischen Sieges- oder Pausen-Cue. Die Motorbank und die kurzen Start-, NOS- und Ereignissignale sind Effekte. Gemeinsame Musik der Plattform und der Siegerehrung bleibt außerhalb des Auftrags.

## Abspielweg und Zustände

- [Streckennamen](../../../app/public/funtracks/tracks.js), [raceAsset](../../../app/games/funtracks/engine.mjs) und [HTTP-Route](../../../app/server.mjs) bilden die Streckennummern 0–7 fest auf 2, 3, 4, 5, 6, 6, 7, 5 ab. Beispielsweise liefert `/funtracks/music/7` die Datei `5.ogg`. Zugriff mit Profil oder TV-Berechtigung, `audio/ogg`, privat ohne HTTP-Cache. Gleiche Belegung bei Spiegelung und allen Fahrmodi.
- [Client](../../../app/public/funtracks/client.js), Funktionen `live` und `sound`. Musik im Countdown und Rennen, auch als Zuschauer. In der Lobby nur bei aktiver Raummusik. Der lokale Schalter, das globale Musikflag, ein sichtbares Dokument und eine aktive Verbindung sind maßgeblich. Effekte lassen sich unabhängig schalten. Kein eigener Musiktakt für Countdown, Runden, Führung, Turbo oder Ziel. Das Ende der aktiven Rennphase beendet diese Musik. Keine Zufallswahl oder Synchronisation zwischen Geräten.
- [Mixer](../../../app/public/funtracks/audio.js), Funktionen `song`, `play` und `stop`. Bei unveränderter Streckennummer läuft die Quelle weiter. Bei Wechsel endet die alte Quelle mit 9 ms Zeitkonstante und Stopp nach 50 ms, die neue startet nach Abruf und Dekodierung mit 12 ms Zeitkonstante. Das ist keine echte Überblendung. Auch zwei verschiedene Strecken mit derselben Datei lösen einen Neustart aus. Bei Abschalten wird die Position nicht gespeichert. AbortController und Zustandsprüfung verhindern verspätete Starts. Ein bereits laufender Decoder kann trotzdem vorübergehend Speicher belegen.
- Vollständige Dekodierung per Web Audio im Kontext der Effekte, kein Streaming, kein Vorladen der gesamten Playlist. Eigener Gain mit Faktor 0,59 (−4,58 dB) direkt zum Ausgang. Der Effektmixer begrenzt diesen Musikpfad nicht. Loop vom ersten bis zum letzten Sample, keine Schnittmarken. Dadurch laufen auch stille Enden mit. Der Kontext wird beim Verlassen geschlossen.

## Vollständige Dateimessung

Ogg Opus, Stereo, 48 kHz, Encoderkennung Lavc/libopus. Eine feste PCM-Bittiefe ist bei diesem Codec nicht anzugeben. Die Speicherspalte gilt für zwei dekodierte Float32-Kanäle bei 48 kHz, ohne temporäre Kopien oder Browser-Overhead.

| Datei | Strecken-ID | Länge s | MiB PCM | LUFS-I | LRA in LU | dBTP | L/R-Korrelation | Leise am Anfang / Ende in s |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 2.ogg | 0 | 308,227 | 112,9 | −17,7 | 4,4 | −0,5 | 0,842 | 0,8 / 8,6 |
| 3.ogg | 1 | 422,600 | 154,8 | −15,0 | 5,7 | −0,6 | 0,621 | 0,0 / 6,4 |
| 4.ogg | 2 | 305,547 | 111,9 | −15,2 | 3,4 | −0,3 | 0,882 | 0,9 / 8,3 |
| 5.ogg | 3, 7 | 278,787 | 102,1 | −16,6 | 8,5 | 0,0 | 0,876 | 0,4 / 8,6 |
| 6.ogg | 4, 5 | 293,147 | 107,4 | −17,6 | 4,7 | +0,4 | 0,679 | 0,7 / 9,7 |
| 7.ogg | 6 | 336,133 | 123,1 | −17,7 | 4,6 | +0,2 | 0,907 | 0,7 / 7,4 |

Messweg mit lokalem FFmpeg, `ebur128=peak=true` und NumPy. Leise Ränder sind zusammenhängende 100-ms-Fenster unter −50 dBFS RMS in der Monosumme, auf 0,1 s aufgelöst. Die letzten Fenster aller Titel sind stumm. Positive True Peaks sind ein Risiko bei der Wiedergabe ohne Reserve. Sie belegen für sich keine Übersteuerung des Spiels.

Im JSON stehen `sections` für Mono-RMS in zwölf gleich langen Teilen in dBFS, `edges` für leise Ränder in Sekunden und `energyPercent` für den ungewichteten Energieanteil der Monosumme unter 150, 150–500, 500–2000, 2000–6000 und über 6000 Hz. Diese Werte beschreiben den spektralen Schwerpunkt, keine wahrgenommene Lautheit. Die Tempokandidaten geben Puls und normierte Autokorrelation positiver spektraler Änderungen bei 10 ms Schrittweite an. Vergleich mit der Periodizität von Bass, Mitten und Höhen in den ersten 165 Sekunden und dem Höreindruck. Unterteilungen und Synkopen können stärker als der Grundschlag sein.

Die Messung erfasst alle Dateien vollständig. Pro Stück wurden drei kurze Hörfenster ab 8 Sekunden sowie bei 41 und 78 Prozent geprüft, zusätzlich der Rennstart mit Effekten. Monokontrolle bei 16 kHz, keine durchgehende Studioabhöre. Klangquellen und Puls sind Schätzungen. Breite und Höhen wurden zusätzlich am Stereosignal gemessen.

## Rennstart im Browser

Je Strecke wurden 340 aufgezeichnete Schritte im Abstand von 28 ms aus der lokalen Simulation mit zwölf Fahrzeugen, Hindernissen und Expanded über den produktiven Mixer in Chrome wiedergegeben. Der lokale Testserver lieferte die Titel über die echte Profilroute. Pro Start eine Messung bei 48 kHz. Die dekodierten Längen passten jeweils innerhalb 1 ms zu den sechs Quelldateien. Startzeit bis zum Aufruf von start() der Musik, ohne Endgerätelatenz. Spitze des gemeinsamen Signals als linearer Betrag, 1 entspricht Vollaussteuerung.

| Strecke | Musikstart in ms | Mixspitze |
|---|---:|---:|
| Moosebit Falls | 483,5 | 0,257 |
| Gold Rush ’88 | 656,0 | 0,486 |
| Snakebyte Island | 483,9 | 0,325 |
| Lost Pixel Ruins | 432,8 | 0,293 |
| Yodel Peaks ’94 | 460,9 | 0,342 |
| Cape Thor 16-Bit | 458,6 | 0,337 |
| Tokyo Bullet EX | 574,5 | 0,441 |
| Alpine Overdrive | 449,2 | 0,362 |

Kein übersteuerter Samplewert und keine noch aktive Quelle am Ende der acht Durchläufe. In den Hörfenstern von Sekunde 4 bis 8 blieb der Countdown erkennbar. Besonders bei Moosebit und Cape Thor teilen sich die verzerrten Stimmen und der ansteigende Motor ähnliche Frequenzen. Gold Rush lässt den Start durch die kurzen Schlagzeugpausen gut durch. Die Startfenster enthalten noch nicht die lautesten Spätteile, insbesondere bei 5.ogg. Zusätzlich lief bei der [SFX-Prüfung](../../audio-remaster/funtracks/QA.md) ein Browser-Rennen mit Musik und laufendem Motor. Die acht Wiederholungen belegen weder ein ganzes Rennen noch die Latenz auf Android oder über WLAN. Lokale Analyse und Testaufzeichnungen liegen unter out/funtracks/music-remaster/.
