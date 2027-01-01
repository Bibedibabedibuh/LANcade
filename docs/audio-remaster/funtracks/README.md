# Turbo Rally · SFX-Remaster

**Aktiv ist die [ElevenLabs-Neuproduktion](ElevenLabs.md) mit 127 vorproduzierten Effekten.** Die folgenden Abschnitte und das alte Messprotokoll dokumentieren den vorherigen DSP-Stand. Er dient als A im Hörvergleich. Die Mixerregeln gelten weiterhin.

## Konzept und Klangregeln

Der Spieler soll beim Einlenken die Reifen, beim Beschleunigen sein eigenes Auto und im Gedränge noch die Startampel und den getroffenen Gegenstand erkennen. Referenz ist der kompakte, überzeichnete Klang der späten 90er mit kurzen trockenen Anschlägen und räumlich klaren Umweltgeräuschen. Die Freigabe zur selbstständigen Umsetzung liegt im Auftrag vor.

Die lokale Web-Audio-Mischung verarbeitet 105 Effekte und 22 Motorschleifen. Elf Kennfelder bestimmen Drehzahl und Pegel. Die 138 Dateien belegen zusammen 3.662.209 Bytes. Das [Manifest](manifest.json) trennt diese Quellen von 168 Zuordnungen zu Ereignissen, Schleifen und Steuerkurven. Eine Zuordnung ist kein Beleg dafür, dass ein bestimmtes Ereignis in jedem Rennen auftritt. Die Listen der beobachteten Strecken stammen aus zwölf Fahrzeugen pro Strecke mit aktivierten Hindernissen. Leere Listen kennzeichnen mögliche native Aufrufe ohne Treffer im Messlauf. Für acht Bankeinträge fehlt eine aktive Zuordnung. Sie bleiben als Reserve erhalten, darunter die separate Sirene, die bereits als identisches Fahrzeuggeräusch vorliegt.

| Familie | Gestaltung und Funktion |
|---|---|
| Eigener Antrieb, 22 Schleifen | Die beiden Motorebenen behalten ihre Kennlinien und die Überblendung der Enden. Ein modellspezifischer Schwerpunkt im Tiefmittelton unterscheidet baugleiche Aufnahmen etwa bei Jeep, Bus und Lkw. |
| Reifen, 5 Roll- und 5 Rutschgeräusche | Asphalt bleibt glatt. Die vier identischen Rohaufnahmen erhalten unterschiedliche Körnung, nasse Impulse, Sandreibung und gedämpfte Schneetextur. Nur die bereits aktiven Kontakte lösen sie aus. |
| 10 Kollisionen | Blech mit kurzem metallischem Nachklang, dumpfere Landung, abfallende Druckwelle samt kurzen Splittern bei Explosionen, elastische Tonbewegung beim Plattdrücken und Aufrichten. |
| 16 Booster- und 6 allgemeine Effekte | Bestehende Fahrzeugrufe, Countdown und grünes Signal behalten das Timing. Der Turbo erhält eine Luftschicht. Die bestätigte NOS-Aufnahme hat einen Ventilklick. Ein leiserer, tieferer Impuls quittiert einmalig den im HUD sichtbaren Übergang der Reserve in den Tank. |
| 63 Streckensamples | Weniger scharfe Höhen bei Wind, Wasser und Motoren. Beim Holzbruch bleibt der erste verwendete Schlag ab Sample 4160. Für Schnee, Stämme, Bahn, Düsen und Lawinen gelten weiterhin die jeweiligen Positions- und Zeitfenster. |
| Plattform | Lobby, Ready, Bedienung und Siegerehrung verwenden das gemeinsame LANcade-Audio. Es bleibt unangetastet. Keine dauernden Zusatzsignale für Kamera, Rangwechsel, Flaschenrotation, leere Eingaben oder versteckte Fallen. |

## Signalweg und Produktion

Die Host-Simulation und die Spielregeln bleiben unverändert. `tools/funtracks/bridge.c` liefert -801 für Orte und -802 für Ereignisse. `app/games/funtracks/alpine*.mjs` ergänzt die Passstrecke. `client.js` wählt das beobachtete Fahrzeug und berücksichtigt Sichtbarkeit, Verbindung und Stummschaltung. `scene.js` liefert die Bewegungsdaten. `audio.js` wertet sie aus und lädt über die bisherigen numerischen Routen in `engine.mjs`. Der alte Alias sound/6 und fx/48 verweisen auf dieselbe Booster-Datei. Ein gemeinsamer Cacheeintrag genügt. Die übrigen sound-Aliasse bleiben kompatibel.

`sfx.js` bearbeitet jeden geladenen Clip einmal. Mono-PCM bleibt am Quelltakt, XI wird delta-dekodiert und GF1 entsprechend seiner Vorzeichen- und Loop-Flags gelesen. Die Kette entfernt Gleichanteile, reduziert tieffrequentes Rumpeln, gewichtet drei Frequenzbereiche, begrenzt Pegeländerungen und ergänzt bei Bedarf kurze, deterministische Materialschichten. Anschließend werden Spitzen weich begrenzt und Schleifenenden auf den Anfang abgestimmt. Die Quellen behalten ihre Bandbreitengrenzen. Kein zusätzliches Samplepaket und keine kosmetischen Netzwerknachrichten.

Die primären Busse für Motor und Feedback haben Faktoren 1,04 und 1. Fahrbahn, Gegner, Szene und Treffer haben 0,96, 0,80, 0,84 und 0,94. Der Effektbus begrenzt ab 0,27 weich auf unter 0,40 ohne Vorschauverzögerung. Musik läuft getrennt. Der Originalmix der Musik wurde für diesen Arbeitsschritt behalten.

Grenzen in Weltkoordinaten bleiben erhalten. Zwei Gegner bis 1500, vier Umgebungsquellen bis 1500, Einzelereignisse und fremde Zündungen bis 1875, zwei Gegenverkehrswagen bis 1050. Spiegelung kehrt das Panorama um. FX 32, 33, 35, 40 und 41 wechseln lokal zwischen fünf engen Abspielraten von 0,983 bis 1,019. Die Simulation verwendet davon unabhängig ihre eigene Zufallsfolge. Drei gleichzeitige Bandengeräusche, zwei Trümmer und sonst fünf gleiche Kurzgeräusche sind zugelassen. Ab 16 aktiven Kurzgeräuschen verdrängen höher priorisierte oder gleichrangige lautere Signale schwächere. Bis zu vier Zündkanäle und kurze Ausblendungen können zusätzlich laufen. Die Motoren und laufende Warnungen sind separat geführt.

## Herkunft und Wiederherstellung

Die historischen Samples liegen lokal in `out/funtracks/data/`. Die Pfade in `manifest.json` bezeichnen das frühere Paket. Die Rechtebasis LANcade-AGENTS-Turbo-Rally ist die Bestätigung des Projektinhabers in AGENTS.md für Ignition / Bleifuß Fun. Das Paket enthält NOTICES.txt. Für den Klang wurden ausschließlich diese bereitgestellten Daten und selbst entwickelte mathematische Synthese verwendet. Keine neuen fremden Samples, Kosten oder zusätzlichen Lizenztexte. Die lokale Weitergabebestätigung wurde nicht durch einen externen Lizenznachweis ergänzt. Rohdaten und Hörvergleiche verbleiben lokal.

Das geprüfte Backup unter `out/funtracks/sfx-remaster/original` enthält 201 Dateien mit SHA-256 und Ausgangsrevision in backup.json sowie separat den anfänglichen Browser-Test. Ausgangsrevision war 51ce6465388f963d7545b655779eca8c0070bc5b mit nicht versionierten Spielressourcen. Zum reinen SFX-Rollback zuerst spätere Änderungen sichern. Im gesicherten Stand sind nur die SFX-Anteile von `app/public/funtracks/audio.js` zurückzuführen. Bei unverändertem SFX-Stand mit SHA-256 21D946EC06FEC9703A8DDF5C9939A393EF74CDC050EC957EA1F5C0D7BAD810F1 die Datei direkt aus dem gleichnamigen Backup-Pfad zurückkopieren. Bei späteren Musikänderungen die Musikfunktion separat erhalten. Das neue Modul sfx.js wird nach Rücknahme des Imports nicht mehr geladen. Für den heutigen Paketstand gelten zusätzlich die [Hinweise zum Rückbau](ElevenLabs.md). Danach beide Plattformen neu bauen und die Audiotests wiederholen.

## Prüfung und Hörmaterial

`node tools/funtracks/sfx-trace.mjs` erstellt die Ereignislisten und Startsequenzen. `node tools/funtracks/sfx-masters.mjs` erzeugt die Mono-Float32-Master mit dem produktiven Algorithmus, das Manifest und Material-AB.wav. Die Master gehören nur in `out/funtracks/sfx-remaster/masters`. Das Spiel lädt den Algorithmus und die Originaldaten. Die PCM-Prüfsummen beziehen sich auf die generierten Puffer. Für das technische Audit siehe [Messprotokoll](QA.md).
