# Arbeitsauftrag für Super Kart ’95

Arbeite im Projekt `D:\Codex\LANcade` am Spiel `kart95`. Bringe Fahrgefühl, Fahrphysik, Fahrerunterschiede, Sprünge, Drifts, Kamera, Items und Rennregeln von Super Kart ’95 so nah wie messbar an **Super Mario Kart für das SNES, USA-Version**. Setze die Änderungen im Spiel um, teste sie und dokumentiere die verbleibenden Unterschiede. Alle bereits ausgewählten Erweiterungen sollen auf dieser gemeinsamen Grundlage weiter funktionieren.

## Referenz und Arbeitsweise

**Verbindliche Referenz für die Originalmechanik ist der Super-Mario-Kart-Quellcode aus dem GigaLeak.** Verwende die zur USA-Fassung passende aktive Routine. Halte Datei, Einsprungpunkt, Variante und wesentliche Zustandsänderungen fest. Die [Quellenübersicht](Super-Kart-95-ASM.md) beschreibt den geprüften Bestand und die Grenzen der Zuordnung.

Verwende die bereitgestellte Originaldatei `Privatarchiv\Quellen\SMK\Super Mario Kart (USA).sfc` als unveränderte Messgrundlage. Prüfe die CRC32 `cd80db86`. Wende `Privatarchiv\Quellen\SMK\HORIZONS\Super Mario Kart - Horizons.bps` ausschließlich auf eine Kopie im Speicher an. Prüfe abweichende Horizons-Inhalte gegen diese gepatchte Fassung. Bei Widersprüchen gilt die eindeutig zugeordnete ASM-Routine. Dokumentiere die abweichende Messung, prüfe die Build-Variante und halte den Fall bis zur Klärung offen. Fehlt der Quelltext oder ist die Zuordnung unklar, kennzeichne aus der ROM erschlossenes Verhalten als vorläufig.

Lies zuerst die Projektregeln und den aktuellen Code. Nutze die vorhandene Messumgebung in `build/kart95-snes.py` und `tests/kart95-replay.mjs`, die Tabellen in `build/kart95-rules.mjs` und die tatsächliche Spielsimulation auf Host und Client. Erweitere die Messumgebung, wo sie für die folgenden Prüfungen noch nicht ausreicht. Sichere die Vorherwerte. Die bisherigen 20 Eingabefolgen auf Mario Circuit 1 bilden den ersten Regressionstest.

1. Starte die ROM in einer reproduzierbaren SNES-Emulation. Protokolliere Kern, Version, Spielmodus, Startzustand, Kamerabereich, Fahrer, Klasse, Strecke, Münzen und Eingaben pro Konsolenframe. Berücksichtige Unterschiede zwischen NTSC-Bildrate, Simulationstakt und Bildschirmfrequenz.
2. Spiele dieselben Eingaben in Super Kart ’95 über den regulären Eingabepfad ab. Gleiche die Ausgangslage einmalig an. Lass beide Simulationen danach unabhängig laufen. Übernimm keine späteren Referenzpositionen und hinterlege keine Sonderkorrekturen für einzelne Testfahrten.
3. Vergleiche Spielzustand und Bild getrennt. Erfasse Weltposition, Geschwindigkeitsvektor, Beschleunigung, Lenkeinschlag, Ausrichtung des Karts, tatsächliche Bewegungsrichtung, Schlupfwinkel, Höhe, Bodenkontakt, Kameraposition, Itemzustand und Ereigniszeitpunkte. Verwende dieselben Einheiten in beiden Protokollen.
4. Suche jeweils den ersten abweichenden Frame. Kläre die Ursache anhand von Tabellen, Zustandswechseln, Rechenreihenfolge, Festkommawerten, Rundung, Grenzwerten und Timern. Implementiere die Korrektur in der gemeinsamen Simulation. Wiederhole die Messung und prüfe unabhängige Eingabefolgen, die nicht zur Abstimmung verwendet wurden.

## Was genau übereinstimmen soll

- **Fahrer und Tempo.** Miss alle acht Originalfahrer einzeln bei 50, 100 und 150 cc in den jeweils verfügbaren Modi. Vergleiche Start, Fehlstart, Startboost, Beschleunigung je Geschwindigkeitsbereich, Höchstgeschwindigkeit, Rollen, Bremsen, Rückwärtsfahrt und Erholung nach Treffern. Prüfe 0, 1, 5, 10 und mehr als 10 Münzen. Leite gleiche oder unterschiedliche Profile aus den Messergebnissen ab. Die Werte der Fahrerauswahl müssen zur Simulation passen.
- **Lenkung und Haftung.** Vergleiche kurzes Antippen, Volleinschlag, Loslassen, Gegenlenken, schnelle Richtungswechsel, S-Kurven und lange Haarnadeln. Miss Kurvenradius, Lenkaufbau, Rückstellung, seitliche Bewegung, Ausbrechen, Dreher und Wiedererlangen der Haftung. Prüfe Asphalt, Gras, Sand, Schlamm, Holz, Eis, Wasser und Übergänge zwischen Belägen.
- **Sprung und Drift.** Untersuche das Verhalten bei Druck, Halten und Loslassen der Schultertaste. Variiere Gas, Bremse, Richtung und Geschwindigkeit vor dem Absprung, in der Luft, bei der Landung und während des Drifts. Miss Sprunghöhe, Flugzeit, Luftkontrolle, Driftbeginn, Gegenlenken, Driftende, Dreher und etwaigen Originalschub. Prüfe auch Rampen, Feder und Abkürzungen.
- **Kollisionen und Bergung.** Miss frontale, schräge und streifende Treffer an Wänden sowie Kartkontakte verschiedener Gewichtsklassen. Prüfe Impuls, Geschwindigkeitsverlust, versetztes Lenken, Münzverlust, Schutzzeiten und Kontakte ohne Münzen. Prüfe in Ghost Valley die zerbrechlichen Randblöcke, den sichtbaren Fall, Lakitus Angel, die Rückführung, den Absetzpunkt und den ersten wieder steuerbaren Frame. Vergleiche ebenso Wasser, Lava und Rainbow Road.
- **Kamera und Bild.** Vergleiche identische Standbilder und bewegte Sequenzen der Fahransicht. Miss Horizont, Kartgröße, Bodenpunkt, sichtbare Strecke, seitlichen Versatz, Blickrichtung und Kameranachlauf bei Drift, Sprung, Treffer, Bergung und Ziel. Berücksichtige die Größe des originalen SNES-Fahrfensters. Erhalte die Bildkomposition im Vollbild und erweitere bei Breitbild den seitlichen Sichtbereich. Prüfe die Ausgabe bei unterschiedlichen Fenstergrößen, 60 und 120 Hz sowie beiden Zoomgrenzen. Vermeide flimmernde Kanten, springende Sprite-Pixel und wiederholte Streckenkopien am Horizont.
- **Originales Renn-HUD.** Übernimm die während des Rennens sichtbaren Anzeigen in Classic und Horizons aus der jeweiligen ROM. Prüfe je Modus und Rennphase die originalen Grafiken, Schrift, Farben, Transparenz, Abstände, Ankerpunkte und den Wechsel einzelner Frames. Vergleiche insbesondere Rennuhr, Itemfenster und Roulette, Rangliste mit Fahrerporträts, große Platznummer, Münzsymbol und Zähler, Rundenhinweise, Warnungen und Zielanzeige. Erfasse, wann jedes Element erscheint, blinkt, sich ändert oder ausgeblendet wird. Berücksichtige Start, Rangwechsel, Überrundung, Treffer, Münzverlust, Bergung, letzte Runde, Ausrollen, Ergebnis und Zuschauerwechsel. Erhalte Vollbild ohne lokalen Splitscreen, beide Zoomgrenzen, Mirror, Minikarte und bis zu zwölf Fahrer samt Gästen, Varianten und Extra-Items. Dokumentiere Anpassungen für Breitbild, weitere Plätze und ergänzende LANcade-Anzeigen. Belege die Umsetzung mit synchronisierten Bildpaaren **einschließlich des im Spiel sichtbaren HUDs**, Pixelvergleichen der einzelnen Anzeigen und Tests mit der gebauten Runtime.
- **Items.** Prüfe alle neun SNES-Items einzeln. Vergleiche Fundorte, Wiederverfügbarkeit der Felder, Roulette, vorzeitigen Stopp, Verteilung nach Strecke, Modus, Runde und Platz sowie Auslösen, Halten, Ablegen, Vorwärts- und Rückwärtswurf. Miss Flugbahn, Geschwindigkeit, Zielwahl, Abpraller, Haltbarkeit, Trefferbereich, Abwehr, Immunität, Trefferfolgen und Effektzeit. Vergleiche Zufallsergebnisse bei gleichem Zufallszustand oder statistisch über ausreichend viele Ziehungen. Prüfe auch Besonderheiten der CPU-Fahrer.
- **Rennablauf.** Vergleiche Grand Prix, Match Race, Zeitfahren und Battle jeweils in ihrem eigenen Regelkontext. Prüfe Startaufstellung, Ampel, Münzen, Reihenfolge, Runden, Kontrollpunkte, Abkürzungen, Überrundungen, Ziellinie, Wertung und KI-Verhalten. Trenne bewusst abweichende LANcade-Regeln von den Originalregeln.

## Vollständigkeit des laufenden Rennens

Erstelle vor der Abnahme ein Inventar des gesamten Rennablaufs. Gehe vom Startsignal bis zum abgeschlossenen Ergebnis durch die ROM-Beobachtungen und die tatsächlichen Ausführungspfade in `track.js`, `physics.js`, `rules.js`, `guide.js`, `rescue.js`, `race.mjs`, `rivals.mjs`, `match.mjs`, `fish.mjs`, `items.mjs`, `projectiles.mjs`, `random.mjs`, `packs.mjs`, `index.mjs`, `client.js`, `view.js` und `audio.js`. Ergänze die [Prüfliste](Super-Kart-95-Rennpruefung.md) auch um Mechaniken, die erst beim Vergleich sichtbar werden oder bisher nur in einer der beiden Fassungen existieren. Verfolge für jeden Eintrag Auslöser, Zustandswechsel, Dauer, Wechselwirkungen, Ende und Rücksetzung beim nächsten Rennen.

Prüfe insbesondere die Reihenfolge innerhalb eines Frames. Wiederhole gleichzeitige Aktionen mit vertauschten Startplätzen und vertauschter Eingabereihenfolge. Prüfe, was beim Überfahren von Ziellinie, Itemfeld oder Abgrund im selben Frame wie ein Treffer passiert. Berücksichtige Fahrtrichtung, Höhe, Unverwundbarkeit, gleichzeitige Zieleinfahrten, letzte Runde, Ausrollen, Abbruch und Wiederverbindung. Prüfe dieselben Situationen für den lokalen Fahrer, andere Spieler und Zuschauer. Unterscheide Originalverhalten, beabsichtigte Erweiterungen und Fehler.

Gib für jede einzelne Mechanik den reproduzierbaren Test, Referenz, Erwartung, beobachtetes Ergebnis, Status und noch offene Kombinationen an. Eine bestandene Runde belegt nur die Fahrbarkeit. Ein isolierter Funktionstest belegt nur das getestete Verhalten. Für einen belegten ROM-Abgleich muss auch der entsprechende Referenzlauf vorliegen. Führe nicht messbare oder ungeprüfte Fälle ausdrücklich als offen.

## Erweiterungen auf der gemeinsamen Grundlage

Lege für die Messungen eine reproduzierbare SNES-Konfiguration mit deaktivierten Erweiterungseffekten an. Verwende dieselbe Physik und Itemlogik im regulären Spiel. Aktiviere die Erweiterungen danach einzeln und gemeinsam. Behalte die bisherigen Benutzereinstellungen und mache Änderungen an den Originalregeln nachvollziehbar.

- Erhalte ausschließlich Classic und Horizons als getrennte Streckenpakete. Behalte die zugehörigen Grafiken, Musik, Soundeffekte und schwebenden Münzen. Die Bodenbilder bleiben frei von aufgemalten Münzen.
- Behalte bis zu zwölf Karts, LAN-Betrieb, Vollbild ohne lokalen Splitscreen, Mirror, 200 cc, Mausrad-Zoom und die bisherigen Spielmodi. Die bisherige Nahansicht ist die Zoomgrenze. Der lokale Zoom darf die Simulation nicht verändern.
- Behalte die Gastfahrer, ihre Profile und Varianten. Jede Hauptfigur ist pro Rennen nur einmal verfügbar, einschließlich KI. Aqua-Koopa und Parakoopa gehören zu Koopa. Zeige die Figuren in der Auswahl seitlich und drehe die fokussierte Figur über ihre vorhandenen Ansichten zur Kamera.
- Erhalte die 13 Extra-Items und die Einzelschalter für alle 22 Gegenstände. Bei der SNES-Auswahl müssen die ursprünglichen Verteilungen und Effekte erhalten bleiben. Prüfe die Erweiterungen insbesondere in Kombination mit Stern, Blitz, Feder, Abwehr und Bergung.
- Erhalte den dreistufigen Drift-Turbo mit Blau, Orange und Pink als gezielte Erweiterung. Trenne Aufladung und Schub von der zugrunde liegenden Sprung- und Driftphysik. Dokumentiere unvermeidliche Abweichungen, etwa bei langen Drifts.
- Stelle sicher, dass Host, lokale Vorhersage, Zuschauer und Wiederverbindungen denselben Rennzustand zeigen. Prüfe verzögerte Pakete und volle Startfelder. Glätte die Darstellung unabhängig von Trefferprüfung und Rundenwertung.

## Zielwerte für die erste Abnahme

Für diese Iteration gelten die folgenden Mindestwerte je Bereich. Zusätzliche Annäherungen darüber hinaus können in späteren Iterationen folgen. Alle bisherigen Erweiterungen und die gesamte Prüfliste bleiben im Umfang. Verwende die exakten ROM-Vergleiche weiterhin zur Diagnose.

| Bereich | Zielgenauigkeit |
| --- | ---: |
| Geschwindigkeit und Beschleunigung | 95 % |
| Lenkung, Schlupf und Drift | 95 % |
| Sprünge und Fahrerunterschiede | 95 % |
| Kollisionen und Rückstoß | 95 % |
| Kamera und HUD | 90 % |
| Itemverhalten | 95 % |
| KI-Fahrverhalten | 85 % |
| Wasser, Abstürze und Lakitu | 90 % |
| Rundenzählung und Wertung | 100 % |
| LAN-Synchronisation | 100 % |

Als Messregel gilt der Anteil bestandener Vergleichsfälle pro Bereich. Ein Fall umfasst ein abgegrenztes Manöver oder Ereignis mit definiertem Startzustand, Eingaben, Messgrößen und Zeitfenster. Lege die Fallauswahl und Kriterien vor der Auswertung fest. Werte alle relevanten Messgrößen im jeweiligen Fall aus. Begründe Rundungstoleranzen mit der Messauflösung. Ein langer gerader Streckenabschnitt darf einzelne Fehlereignisse nicht durch die Anzahl seiner Frames überwiegen. Vergleichsfälle zur Abstimmung und unabhängige Kontrollfälle getrennt ausweisen. Ein nachträglich zur Korrektur benutzter Fall zählt künftig als Regressionstest.

Berichte bestandene, abweichende und offene Fälle je Bereich und Paket. Offene Fälle sind kein Erfolgsnachweis. Ein nachweislich nicht vorhandener Fall entfällt für das betreffende Paket. Kein Bereich gleicht einen anderen aus. Die Zielwerte sind keine prozentuale Erlaubnis für höhere Geschwindigkeiten, längere Zeiten oder falsche Platzierungen. Bei Rundenzählung und Wertung muss jedes geprüfte Ergebnis stimmen. Für LAN gilt der Vergleich zum selben bestätigten Simulationsschritt nach Verarbeitung der Zustandskorrektur. Doppelte Ereignisse und abweichende Ergebnisse sind Fehler. Für Erweiterungen ohne ROM-Gegenstück ist das vereinbarte Verhalten die Referenz.

## Abnahme und Ergebnis

Verwende kurze isolierte Manöver und vollständige Runden. Prüfe alle Strecken in Normal und Mirror auf Fahrbarkeit. Führe für jede Streckenfamilie mindestens einen direkten ROM-Vergleich durch. Halte die bereits erreichte Genauigkeit der Messfahrten auf Mario Circuit 1. Strebe bei diskreten Ereignissen denselben Konsolenframe und bei direkt vergleichbaren Zustandswerten identische Werte an. Begründe abweichende Toleranzen durch die tatsächliche Messauflösung.

Berichte pro Testfall Vorher- und Nachherwerte, mittlere und maximale Abweichung, ersten abweichenden Frame und offene Ursachen. Zeige ausgewählte synchronisierte Bildpaare für Kamera, Drift, Bergung und das vollständige Renn-HUD in beiden Paketen. Unterscheide gemessene Übereinstimmung, gezielte Erweiterungen und ungeprüfte Bereiche. Behaupte keine vollständige 1:1-Übereinstimmung allein aufgrund kurzer Testfolgen.

Führe die Kart-Tests, den ROM-Vergleich und gemäß Projektregeln `./Build.ps1` aus. Prüfe Version, Anleitung und die aktuelle `runtime/LANcade.exe` mit beiden Paketen. Erhalte parallele Arbeiten an anderen Spielen. Veröffentliche nichts ohne gesonderten Auftrag.
