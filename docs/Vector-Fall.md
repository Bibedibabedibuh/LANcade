# VECTOR FALL

In der Party-Lobby **VECTOR FALL** öffnen. Allein beginnt das freie Spiel mit **Endless Solo**. Mit **+ Bot**, **Auffüllen** oder einem zweiten Spieler wird ein Wettbewerb möglich. Die Raumleitung legt Modus, Startsektor, Tempo, Startschutz und Ereignisse fest. Alle wählen ihren Gleiter und melden sich bereit. Nach dem Start laufen drei Sekunden Countdown.

## Startsektor und Wechsel

Die Raumleitung kann einen der acht Sektoren oder **Zufall** wählen. Nach jeweils vier Blöcken geht es in der Reihenfolge der Auswahlliste weiter. Auf Canopy Run folgt wieder Metroplex. Alle Spieler sehen dieselbe Abfolge. Der Wechsel richtet sich nach der erreichten Streckenposition.

## Die erste Fahrt

Der Gleiter beschleunigt selbst. Ein Kreuz sperrt eine Spur, ein leeres Quadrat zeigt einen Durchlass. Gelbe Dreiecke verlangen einen Sprung, cyanfarbene Dreiecke nach unten das Absenken. Warte beim Springen auf **JETZT**. Vor Schluchten erscheint der Hinweis früher und Magnetic Lift trägt dich länger. Der Gleiter fängt die Landung sanft ab. Der zweite Hinweis **Danach** kündigt bei dichten Folgen bereits das nächste Manöver an.

| Aktion | Tastatur | Gamepad |
| --- | --- | --- |
| Eine Spur wechseln | A / D oder ← / → | Steuerkreuz oder Stick, dann zurück zur Mitte |
| Magnetic Lift | W, ↑ oder Leertaste | A |
| Compression, in der Luft schneller landen | S oder ↓ halten | B halten |
| Fähigkeit wechseln | Q | Y |
| Fähigkeit einsetzen | E | X |

Über **F2** lässt sich die Belegung ändern. Spurwechsel funktionieren auch im Sprung. Andere Fahrer blockieren die Spur nicht. Nach einem Unfall siehst du die Ursache und einen Tipp. Bei einem zu niedrigen Sprung zeigt die Flugbahn, ob du früher oder später abspringen solltest. Bei knappen Manövern, einer Abwehr oder einem Treffer erscheint eine kurze Rückmeldung. Ein durch das Finale abgebrochener Angriff zählt dabei nicht als Abwehr.

Die Darstellung zwischen zwei Simulationstakten folgt der laufenden Spurbewegung. [steering.js](../app/public/vectorfall/steering.js) dämpft den seitlichen Versatz, die Drehung des Gleiters und die Kamerafahrt getrennt. Bei Warp und Fahrerwechsel setzt die Kamera direkt am neuen Ziel an. Eingabepuffer, Kollisionsprüfung und Zeit für den Spurwechsel bleiben gleich.

### Y-Gabelung

Etwa drei Sekunden vor der Trennung kündigen die Portale die Wege an. Die cyanfarbene Galerie erkennst du am Schildsymbol und einer ausgefüllten Raute. Der orange Außenring hat ein Warnsymbol und drei ausgefüllte Rauten. Die Karten zeigen die mögliche Energieausbeute und die zwei Boostfelder auf B. In der letzten halben Sekunde hebt sich die gewählte Seite stärker ab.

Sobald die beiden Routenkarten erscheinen, hast du **1,8 Sekunden** Zeit. Einmal links oder rechts drücken genügt von jeder Spur aus. Du kannst auch direkt auf eine Karte tippen. Häkchen, Leuchtlinie und Richtungston zeigen deine Wahl. Bis zur weißen Trennlinie kannst du sie ändern. Ohne Eingabe bleibt der markierte Weg gewählt. Von rechts ist B vorausgewählt, sonst A.

Die Quadrate und Kreuze zeigen die erste Durchfahrt beider Wege. An der Trennlinie bestätigt ein zweiter Ton die Route. Der Gleiter folgt der Kurve automatisch. Links und rechts wechseln jetzt wieder die Spur. Am ersten Hindernis bleiben nach der Entscheidung 1,6 Sekunden zum Reagieren.

| Weg | Bei Spursperren | Reguläre Energiezellen | Erste und letzte Durchfahrt |
| --- | --- | --- | --- |
| A · Galerie, cyan | Zwei freie Spuren auf 14,5 m Breite | 2 oder 5 | Ohne Tempofeld |
| B · Außenring, orange | Eine freie Spur auf 12 m Breite | 5 oder 10 | Grünes Boostfeld auf der freien Spur |

Die Breiten gelten nach vollständiger Trennung. An jeder Itemposition erscheint nur eine Zelle. Eine hoch schwebende Zelle erreichst du ausschließlich mit einem Sprung. Bleibst du unten, kannst du stattdessen das Tempofeld mitnehmen. In Pure Skill und Hardcore bleiben die zusätzlichen Boostfelder auf B verfügbar. Die Wahl gilt nur für deinen Gleiter. Beim Zuschauen steuerst du weiterhin die Kamerawahl.

Im Mehrspieler zeigen farbige Punkte die Routenwahl der Piloten an derselben Gabelung. Die eigene Markierung ist hervorgehoben. Nach der Zusammenführung erscheinen kurz der Platz und die Veränderung seit Beginn der Wahl. Gleichstände teilen sich einen Platz. Diese Anzeige hat keinen Einfluss auf die Wertung.

| Sektor | A · Galerie | B · Außenring |
| --- | --- | --- |
| Metroplex | Verglaste Leitstände | Hochstraße mit separater Gegenfahrbahn |
| Foundry | Versorgungstunnel mit Rohrleitungen | Brücke über flüssigem Metall mit Gießanlagen und Funken |
| Meltdown | Schutzfeld mit achteckigen Rippen | Offener Reaktorring mit elektrischen Entladungen |
| Polar Rift | Verglaste Galerie im Gletscher | Außenstrecke zwischen Eiswänden und Forschungsstationen |
| Tidal Lock | Technische Galerie im Unterwasserlabor | Außenstrecke mit Blick auf Kuppeln und Fischschwärme |
| Solar Spine | Versorgungsgalerie im Canyon | Außenstrecke am Spiegelfeld |
| Orbital Relay | Geschütztes Stationsdeck | Außendeck mit Blick ins All |
| Canopy Run | Galerie an der Staumauer | Außenstrecke mit Vegetation und Wasserfällen |

### Finale verfolgen

Sind noch mindestens zwei Piloten unterwegs, beginnt nach deinem Absturz automatisch die Übertragung. Mit der Sprungtaste oder **Finale verfolgen** kannst du sofort umschalten. Auch wer direkt zum Zuschauen beitritt, erhält die Bildregie. Die Wahl der Kamera gilt nur für den eigenen Bildschirm.

| Eingabe beim Zuschauen | Funktion |
| --- | --- |
| Links / rechts oder ◀ / ▶ | Vorherigen oder nächsten Piloten verfolgen und fixieren |
| Hoch / runter oder ▲ / ▼ | Perspektive wechseln und fixieren |
| Q / Y oder Automatik | Zwischen Fixierung und automatischer Regie wechseln |
| Leertaste / A oder ★ | Zum aktuellen Highlight springen und die Regie wieder einschalten |

Sobald nur noch Bots fliegen, kann die Raumleitung **Bot-Finale überspringen** drücken oder die Taste für „Fähigkeit einsetzen“ nutzen (standardmäßig E oder X). Der Server berechnet das Rennen mit denselben Regeln zu Ende und zeigt allen direkt die Siegerehrung.

Die Regie wählt zwischen Verfolgerkamera, tiefer Heckansicht, Seitenfahrt, Frontansicht, Streckenposten, Luftaufnahme, Cockpit und Orbit. Metroplex bietet hohe Blickwinkel, Foundry tiefe Einstellungen über der Fahrbahn und Meltdown Kamerabögen entlang der Reaktoren. Bei eingeschränkter Sicht weicht die Kamera aus. Mit reduzierter Bewegung entfallen schnelle Vorbeischwenks, Kameraerschütterungen und Kreisfahrten.

Eine Einstellung dauert normalerweise vier bis sieben Sekunden. Engstellen, Überholmanöver, Boosts, Sprünge, Gabelungen, Gefahren und Unfälle können frühere Wechsel auslösen. Bei einem Sprung hält die Automatik den Piloten bis zur Landung im Bild. Beim Wechsel blenden die Ansichten kurz aus und ein. Die Anzeige oben links nennt die aktive Kamera.

Das Finalduell zeigt beide Namen, Startnummern, Profilfarben, Schilde und den aktuellen Meterabstand. Bei einem eindeutigen Sieg bleiben nach dem letzten Crash insgesamt 2,4 Sekunden für die Schlussbilder einschließlich der Siegeraufnahme. Rennzeit, Platzierung und Meterstand sind dabei schon festgeschrieben. Bei gleichzeitigem Ausscheiden und im Solomodus bleibt die bisherige Schlusszeit von 0,9 Sekunden.

### Revanche und Statistik

Nach der Siegerehrung siehst du deine Bestweite und ab der zweiten Fahrt die Distanzänderung zur vorherigen Fahrt. **Statistik** zeigt außerdem deine sauberen Manöver und im Mehrspielerbetrieb Siege, Niederlagen und Remis gegen die einzelnen Gegner. Die Veränderung deiner Platzierung erscheint nur bei demselben Gegnerfeld.

Bestweite und Höchstzahl sauberer Manöver bleiben bei aktivem lokalem Speicher je Profil, Regelstand, Modus, Tempo, Startschutz, Startsektor und Ereigniseinstellung erhalten. Die Vergleiche zur letzten Fahrt und gegen andere Piloten gelten bei denselben Einstellungen im aktuellen Tab. Zuschauer führen keine eigene Statistik. Die Vergleiche verändern weder die Rangfolge noch die Cup-Punkte.

## Modi und Wertung

- **Last Pilot Standing** für 2–12 Fahrer beginnt mit einem Schild und ohne Energie. Sammle Zellen im Wert von 2, 5 oder 10. Knappe Manöver bringen 2 und perfekte Abschnitte 5 Energie. Maximal sind 100 verfügbar.
- **Pure Skill** hat denselben Streckenablauf mit Schild, ohne Energie und Fähigkeiten.
- **Hardcore** beginnt 20 % schneller und ohne Schild oder Fähigkeiten. Nach dem Startschutz beendet der erste schwere Fehler die Fahrt.
- **Endless Solo** läuft bis zum Unfall. Der lokale Distanzrekord gilt je Profil, Regelstand, Tempo, Startschutz, Startsektor und Ereigniseinstellung. Über **Aufstellung → Seed wiederholen** fährst du dieselbe Strecke. Beim selben Seed und Regelprofil erscheint die letzte gespeicherte Fahrt als Ghost, sofern Ghosts aktiviert sind. Der Browser muss lokale Speicherung erlauben. Solo steht nur im freien Spiel zur Verfügung.

Standardmäßig schützen die ersten 15 Sekunden vor Schaden. Danach verbraucht ein schwerer Treffer einen Schild und gewährt 1,25 Sekunden Kontaktschutz. Ein Absturz durch eine Lücke beendet die Fahrt auch mit Schild. Mit zwei verbleibenden Fahrern beginnt nach der Einführung das Finalduell. Angriffe enden, neue Schilde sind gesperrt. Nach sechs Minuten fallen im Wettbewerb auch bestehende Schilde und alle Fähigkeiten weg.

Der letzte Überlebende gewinnt. Bei gemeinsamem Ausscheiden entscheiden nacheinander Flugzeit bis zum Kollisionspunkt, fehlerfreie Hindernisse, perfekte Abschnitte und gesammelte Energie. Vollständige Gleichstände teilen den Platz. Ehrentitel bringen keine Punkte. In einer Party-Session gelten die gemeinsamen Prio- und Punkteregeln. Im freien Spiel führen **Revanche** direkt zum nächsten Start und **Aufstellung** zurück zu den Einstellungen.

| Fähigkeit | Kosten | Wirkung |
| --- | ---: | --- |
| Schild | 70 | Eine fehlende Ladung ersetzen |
| Scanner | 35 | Vier Sekunden lang eine Route markieren |
| Stabilisator | 40 | Einen angekündigten Angriff neutralisieren |
| Impuls | 50 | Bis zu 20 gegnerische Energie entfernen |
| Drohne | 60 | Eine zusätzliche Spur sperren, wenn ein Ausweg geprüft ist |

Solo bietet Schild und Scanner. Im Standardwettbewerb wählt der Server unter angreifbaren Piloten die höchste Energie und rotiert bei Gleichstand. Die Vorwarnung dauert 1,6 Sekunden, der Schutz danach acht Sekunden. Scheitert die Ziel- oder Routenprüfung, bleibt die Energie erhalten.

## Aufbau

| Bereich | Einstieg und Aufgabe |
| --- | --- |
| Grafik | [scene.js](../app/public/vectorfall/scene.js) und [art.js](../app/public/vectorfall/art.js) nutzen Vanilla JavaScript mit direkten ES-Modul-Imports. Three.js r160 aus dem bestehenden Trigger-Squad-Verzeichnis zeichnet mit WebGL 2, WebGLRenderer und InstancedMesh. Keine zusätzliche Engine, kein Frontend-Bundler und kein CDN. |
| Strecke | [rules.js](../app/public/vectorfall/rules.js) berechnet Tempo, Meter, Spurwechsel, Sprünge, Treffer und Streckenblöcke aus Seed und Einstellungen. Jeder Block dauert zwölf Sekunden. Pro Lauf werden bis zu sieben Blöcke zwischengespeichert. |
| Inhalt | Acht Sektoren wechseln alle vier Blöcke. Zwölf Gleitervarianten haben dieselbe Trefferform. Zehn Aktionsfolgen und acht seitliche Routen ergeben 80 Kombinationen. Die 18 Hindernisvarianten nutzen gemeinsame Kollisionsregeln für Ausweichen, Springen und Absenken. Spureneinbruch, Schleusenfolge, Güterzug, Energiezone, Tiefflug und Überlastung verändern den Ablauf. |
| Netzwerk | [index.mjs](../app/games/vectorfall/index.mjs) und [engine.mjs](../app/games/vectorfall/engine.mjs) simulieren serverseitig mit 60 Hz und versenden regulär 20 Zustände pro Sekunde. Eingaben enthalten Runde, Sequenz und Tick. Der Server entscheidet über Schaden, Energie und Rang. Der Client sagt eigene Bewegungen kurzzeitig voraus. |
| Bedienung und Ton | [client.js](../app/public/vectorfall/client.js) verbindet LANcade-Raum, persönliche Einstellungen, Zuschauer, Ghost und gemeinsame Siegerehrung. [ui.js](../app/public/vectorfall/ui.js) stellt deutsche und englische Anzeigen bereit. [audio.js](../app/public/vectorfall/audio.js) nutzt Web Audio für Spielgeräusche und Signaltöne ohne synthetische Sprachansagen. |
| Integration | Registrierung in Server, Spielauswahl und Party-Session. Die technische Kennung lautet `vectorfall`. Für die LANdash-Übertragung gelten der [Vertrag](LANDashboard.md) und das [Schema](landashboard/session-v1.schema.json). |

Die Streckenprüfung untersucht die Anfahrt aus jeder ruhenden Spur mit der Spielphysik. Bei einer fehlgeschlagenen Prüfung wechselt der Generator zum Ersatzmuster. Der Kollisionstest interpoliert beim Überqueren einer Ebene zwischen zwei Ticks. Bewegte Hindernisse richten sich am Durchfahrtzeitpunkt aus. Das ist eine vereinfachte Treffergeometrie. Ein mathematischer Nachweis für beliebige bereits begonnene Manöver liegt nicht vor.

## Grafik und Leistung

Die drei Grafikprofile betreffen ausschließlich die lokale Darstellung. Die Simulation bleibt bei 60 Hz. Die maximale Renderbreite passt sich dem Seitenverhältnis und der verfügbaren Fläche an. Die Pixeloptik reduziert sie bei der Fahrt zusätzlich um 13 %. Anzeigen, Menüs und Tastenhinweise bleiben in der Bildschirmauflösung.

| Profil | Android bis | Windows bis | Ziel für die Darstellung |
| --- | ---: | ---: | ---: |
| Kompakt | 640 px | 640 px | 30 FPS |
| Standard | 960 px | 1280 px | 60 FPS |
| Hoch | 1280 px | 1920 px | 60 FPS |

- [Strecke](../app/public/vectorfall/route.js) nutzt acht wiederverwendbare Abschnitte von je 64 Metern. Die Fahrbahn besteht aus verbundenen Vierecken. Gebäude, Träger und Warnzeichen teilen sich Instanzpuffer. Die Ferne spart Kleinteile aus. In Kurven neigt sich die Oberfläche unter dem Gleiter. Die Sichtweite für Hindernisse ist in allen Profilen gleich.
- [Gleiter](../app/public/vectorfall/craft.js) sind aus facettierten Rümpfen, Flügeln und einem bis drei Triebwerken aufgebaut. Pro Ghost reicht ein Zeichenaufruf. Der eigene Gleiter hat zusätzlich einen separaten Schubstrahl. Sein Schatten wird beim Zeichnen der Fahrbahn berechnet. Die Form verändert die Trefferprüfung nicht.
- [Materialien](../app/public/vectorfall/art.js) verwenden einen gemeinsamen Texturatlas mit 1024 × 1024 Pixeln, vorberechneten Helligkeitswerten, gerasterten Oberflächen, gepolsterten Texturrändern und Mipmaps. Die drei Panoramen entstehen beim Laden. Metroplex erhält Betonterrassen und eine Hochbahn, Foundry Kräne und Schmelzöfen, Meltdown geneigte Reaktortürme und glühende Trümmer.
- Die Verfolgerkamera verzögert die Seitwärtsbewegung leicht und weitet das horizontale Sichtfeld von 89 auf 99 Grad. Bei reduzierter Bewegung bleiben 94 Grad fest. Kameraneigung und Vibration lassen sich gemeinsam ausschalten. Beim Passieren verschwinden Überkopfhindernisse aus der Sichtlinie. Die Bewegungsvorhersage ignoriert negative Countdown-Ticks.

### Aktueller Grafiktest

Der [Vorher-Nachher-Vergleich der drei Sektoren](../out/vectorfall/dusk/Vergleich.html) zeigt je zehn Kamerapositionen mit identischem Seed 31415, Tick und Bildformat. [Alle Sektoren nebeneinander](../out/vectorfall/dusk/Sektoren.png) und [Messdaten](../out/vectorfall/dusk/after.json) liegen lokal unter `out/vectorfall/dusk/`. Die [15 ursprünglichen Grafikaufträge](Vector-Fall-Grafik.md) dokumentieren den Ausgangsstand. Der [Vergleich der Multiplayer-Mechaniken](Vector-Fall-Spielspass.md) enthält Gestaltungsvorschläge für spätere Spieltests.

Metroplex nutzt einen bewölkten Nachmittagshimmel, beleuchtete Fenster und zusätzliche Hochtrassen. In Foundry stehen glühende Ofentüren und Arbeitsleuchten vor dunklen Stahlrahmen. Meltdown verbindet tiefblaue Flächen mit roten Reaktoröffnungen. Die Panoramen enthalten gemalte Kühltürme und Dampffahnen. Die Trassenbeleuchtung wird an den Plattenecken im vorhandenen Abschnittspuffer berechnet. Leuchtflächen und Rohrleitungen verwenden freie Zellen desselben Atlas. Die Entsättigung um 15 Prozent betrifft ausgewählte Instanzen der Kulisse. Die Palette der Aktionszeichen, Profilfarben, HUD, Kamera und Regeln blieben erhalten.

Die Bildhelligkeit ist eine Stichprobe der sRGB-Bildwerte mit den Gewichten 0,2126 / 0,7152 / 0,0722 im Raster von acht Pixeln über zehn Aufnahmen pro Sektor. Der untere mittlere Bereich um den Gleiter ist ausgenommen. Es handelt sich um einen Bildvergleich, keine photometrische Messung.

| Sektor | Mittlere Bildhelligkeit, 0 bis 255 | Dreiecke im ersten Messbild | Aufrufe | p95 vorher → nachher |
| --- | ---: | ---: | ---: | ---: |
| Metroplex | 109,7 → 81,7 | 10.676 → 10.784 | 16 → 16 | 16,8 → 16,8 ms |
| Foundry | 69,4 → 55,3 | 13.844 → 13.880 | 16 → 16 | 16,8 → 16,8 ms |
| Meltdown | 69,5 → 52,1 | 11.700 → 12.108 | 16 → 16 | 16,8 → 16,8 ms |

Jeweils 36 Aufwärm- und 160 Messbilder unter Windows mit Chrome, ANGLE D3D11, RTX 4080 und 1280 × 720 internen Pixeln. Die drei Fahrten lagen bei rund 60 FPS und p50 16,7 ms. Im Belastungstest mit drei Ghosts blieben es 23 Aufrufe und p95 16,8 ms. Im stabilen Vergleichssatz waren es jeweils 39 Geometrien, fünf Texturen und sechs Programme. Der Test der gebauten EXE mit Chrome als Client und zwölf Piloten plus Zuschauer ergab 750 Host-Bilder über 12,5 Sekunden, 59,95 FPS und p95 17,0 ms. Der Bildschirmtakt begrenzt die Aussagekraft für höhere Bildraten.

Alle 179 geprüften Anfahrten und 48 Kontrastproben bestanden. Der lokale, unsignierte Android-Build bestand den Offline-Test aller 24 Spielräume. Die 17 Dateien unter `app/public/vectorfall/` stimmen bytegenau mit dem Paket überein. Für die zusätzliche Geometrie auf Android gibt es keine Hardwaremessung.

Für einen neuen Vergleich vor dem Eingriff eine Kopie des öffentlichen Spielordners in `out/vectorfall/dusk/vectorfall/` sichern. Der Messlauf mit `--dusk` verwendet einen eigenen Ausgabeordner. Die bisherige Galerie der 15 Grafikaufträge bleibt erhalten.

~~~powershell
node tests/vectorfall-shadows.cjs --dusk before after
node tests/vectorfall-dusk.cjs
~~~

Die folgenden Werte beschreiben den früheren Umbau auf gepoolte Streckenabschnitte.

### Vergleich der Renderer vor den 15 Grafikaufträgen

Die Messung verwendet Chrome unter Windows mit ANGLE und Direct3D 11 auf einer GeForce RTX 4080. Der Test zeichnet denselben Ausschnitt ab Tick 20286 mit Seed 31415 bei 720 km/h. Im Standardprofil sind es 1280 × 720 Pixel ohne Pixeloptik. Die Zahlen für Zeichenaufrufe und Dreiecke stammen jeweils aus dem ersten Messbild.

| Szene | Zeichenaufrufe vorher → jetzt | Dreiecke vorher → jetzt |
| --- | ---: | ---: |
| Metroplex, allein | 60 → 21 | 19.708 → 10.758 |
| Metroplex, ein Ghost | 162 → 22 | 21.152 → 11.246 |
| Metroplex, drei Ghosts | 364 → 24 | 24.016 → 12.222 |
| Foundry, drei Ghosts | 365 → 24 | 31.588 → 13.698 |
| Meltdown, drei Ghosts | 365 → 24 | 32.020 → 14.202 |

Je Durchgang folgen auf 20 Aufwärmbilder 120 Messbilder. In Metroplex mit drei Ghosts sank das 95. Perzentil der CPU-Zeit für den Renderaufruf von 6,1 auf 0,5 ms. Diese Zeit umfasst das Übergeben der Zeichendaten an WebGL und keine Wartezeit auf die GPU. Beide Renderer erreichten unter diesen Bedingungen rund 60 FPS. Die Messung belegt weniger Zeichenaufwand. Die maximale Bildrate oberhalb des Bildschirmtakts bleibt offen.

Ein separater Test mit der gebauten Windows-EXE als Spielserver, Chrome als Client und elf Bots maß über 12,5 Sekunden 59,95 FPS bei 1114 × 616 internen Pixeln und einem 95. Perzentil von 17,0 ms zwischen den Bildern. Die Tests decken den Windows-Browser und die lokale EXE ab. Für die Android-Ansicht wurde das 4:3-Format 1280 × 960 in Chrome unter Windows verwendet. Dabei ergaben sich ohne Pixeloptik 640 × 480, 960 × 720 und 1280 × 960. Auf einem Android-Gerät wurde keine App installiert und keine Bildrate gemessen.

## Musik und Übergänge

Die neun Instrumentalstücke liegen als Ogg Vorbis mit 48 kHz und zwei Kanälen in [music](../app/public/vectorfall/music/). Diese Dateien sind die einzige Quelle für Musikaufnahmen in VECTOR FALL. Der Server liest keine privaten CD-Titel ein. Auch Android-Testpakete enthalten ausschließlich den eingebauten VECTOR-FALL-Soundtrack für dieses Spiel. Die Lobby und die gemeinsame Siegerehrung verwenden *Lobby Circuit*. Der Schalter im Hilfebereich steuert diese Musik getrennt vom Rennen.

| Sektor | Stück | Loop |
| --- | --- | ---: |
| Metroplex | Seamless Vector | 1:41 |
| Foundry | Seam Runner | 1:32 |
| Meltdown | Locked Circuit | 1:37 |
| Polar Rift | Glassy Seam | 1:44 |
| Tidal Lock | Low Pocket Run | 1:36 |
| Solar Spine | Heatline Circuit | 1:36 |
| Orbital Relay | Seamless Orbit Run | 1:41 |
| Canopy Run | Green Circuit Drift | 1:44 |

Der sichtbare Streckenblock bestimmt die Musik auch bei Zufallsstart, Warp und während der Übertragung nach dem Ausscheiden. [music.js](../app/public/vectorfall/music.js) verwendet höchstens zwei Medienelemente. Beim Wechsel startet die Überblendung erst mit der Wiedergabe des neuen Titels. Sie dauert 1,25 Sekunden und gleicht die Leistung beider Signale an. Ein Wechsel innerhalb desselben Sektors lässt die Musik weiterlaufen. Bei einem Lade- oder Decoderfehler springt das synthetische Ersatzstück *Pressure lock* ein.

Die Rennstücke liegen bei rund −16 LUFS, der Lobby-Loop bei −16,8 LUFS vor dem Spielmixer. [audio.js](../app/public/vectorfall/audio.js) senkt die Musik bei Warnungen, wichtigen Aktionen und Treffern kurz ab. Bei gleichzeitig eintreffenden Signalen gilt die stärkste Absenkung. Der Test `node tests/vectorfall-music.cjs runtime/LANcade.exe` prüft alle neun Dateien, die Sektorfolge, Überblendungen, Loop-Grenzen, Stummschaltung, schnelle Wechsel, Siegerehrung, Revanche und das Freigeben der Audiokanäle.

## Triebwerke und Effekte

Für das ursprüngliche Remaster wurden 70 eigenständige Aufnahmen mit ElevenLabs Sound Effects v3 erzeugt. Die bearbeiteten Aufnahmen sind mit den synthetischen Signalen von VECTOR FALL kombiniert. Alle Klänge liegen lokal vor. Das Spiel benötigt weder ein ElevenLabs-Konto noch einen Onlinezugriff und enthält keine Sprachansagen.

Der Spurwechsel kombiniert zwei weitere ElevenLabs-Generierungen zu einem gerichteten Magnetimpuls mit leisem Einrasten. Das seitliche Rauschen bleibt den Vorbeifahrten der Zuschauerkamera vorbehalten. Die Auslösung berücksichtigt die Zielspur auch dann, wenn zwischen zwei schnellen Manövern kein Bild mit gerader Fahrt liegt.

Für Sprung, Landung und Absenken wurden drei weitere Klangfamilien mit ElevenLabs Sound Effects v3 erstellt. Beim Absprung steigt der Ton an, beim Absenken fällt er ab. Das Aufrichten hat einen kürzeren, leiseren Impuls. Beim Schluchtensprung klingt der Schub länger aus. Die Landung federt hörbar nach, bei einer erzwungenen Landung ist der Impuls kürzer und härter. Die sieben Varianten teilen sich die Effektbank mit dem Spurwechsel und nutzen die vorhandene Berechnung der Aufprallstärke.

[engine-audio.js](../app/public/vectorfall/engine-audio.js) mischt vier Schleifen für Motor, Turbine, Luftstrom und Überlast. Die zwölf Gleiter unterscheiden sich in Tonhöhe, Turbinenanteil, Abgasstrahl und Resonanz. Schub, Bremsung, Flug und Tunnel verändern den Klang kontinuierlich. Jeder der acht Sektoren hat eine eigene räumliche Kulisse. Beim Wechsel wird nur die neu angeforderte Kulisse nachgeladen und mit der vorherigen überblendet.

[audio.js](../app/public/vectorfall/audio.js) spielt die 60 Signale über eine gemeinsame Stereodatei mit 24 kHz und einen Index in PCM-Frames ab. Maximal zehn kurze Effekte laufen gleichzeitig. Bei hoher Last haben Warnungen und schwere Einschläge Vorrang vor leisen Begleitgeräuschen. Die vier zusätzlichen Triebwerksspuren werden frühestens alle 24 ms neu eingestellt. Bei fehlender Effektbank stehen die bisherigen synthetischen Signale als Rückfall zur Verfügung.

Der lokale Hörraum unter `out/vectorfall/music-production/Effekte.html` enthält 74 Vergleichspaare. Die Fahrtests beginnen mit Magnetflug und Spurwechseln, jeweils mit und ohne Musik. Mit A und B wechselt die Wiedergabe an derselben Stelle zwischen bisherigem und neuem Mix. Die Hörproben und die unkomprimierten Ausgangsdateien sind kein Bestandteil der Spielpakete.

## Herkunft und Bildgestaltung

| Quelle | Sichtung und Verwendung | Im regulären Paket |
| --- | --- | --- |
| Eigene Grafik | Prozedurale Modelle, Plattentexturen, Betriebszeichen, Ausrüster KEST, VOLTA und IRON. Spielkarte und acht Vorschauen sind Renderings der eigenen Szene. | Ja |
| Soundtrack | Neun neue Instrumentalstücke mit ElevenLabs Music v2.5, für VECTOR FALL geschnitten und eingepegelt. Keine Aufnahmen aus den Referenzspielen im Soundtrack. | Ja |
| Spielton | Neu erzeugte Effekte aus ElevenLabs Sound Effects v3, eigene Synthese und das Ersatzstück *Pressure lock*. | Ja |
| Three.js | Vorhandenes lokales ES-Modul, Revision 160, MIT-Lizenz. | Ja |
| Bereitgestellte PS1-Daten, BIOS und private Vergleichsbilder | Nur lokale Analyse. Keine Freigabe zur Weitergabe vorausgesetzt. | Nein |
| Recomp-Projekte | Abgleich von Konfiguration, Disc-Merkmalen und Importweg. Kein Recomp-Code übernommen. | Nein |

Alle sechs CHDs bestanden die Integritätsprüfung mit chdman. Die getesteten Importwege beider Recomp-Stände verwenden CUE mit referenzierten Tracks. Ein direkter CHD- oder ISO-Start ist nicht nachgewiesen. Eine einzelne ISO belegt bei diesen Mehrspur-CDs keine vollständige Disc. Es wurde kein Recomp-Lauf als erfolgreich vorausgesetzt.

- **WipEout 1995, Europa, SCES-00010.** Der Rev-1-Ordner enthält die referenzierten Tracks. Der erste Datentrack aus Ordner, CHD und 7z stimmt überein. Das Startprogramm unterscheidet sich vom [Zielstand der ersten Recomp](https://github.com/alexbeavs-ps1-ports/wipeout-recomp/blob/5b94bf1e1e3dad45279a05675c931899c8d0916d/game.toml). Das RAR mit CCD/IMG/SUB enthält dagegen das passende Startprogramm mit Einstieg `80078420`. Auch das rekonstruierte Inhaltsverzeichnis passt. Die SHA-1-Werte von Datentrack und gesamtem IMG weichen vom [Disc-Profil](https://github.com/alexbeavs-ps1-ports/wipeout-recomp/blob/5b94bf1e1e3dad45279a05675c931899c8d0916d/disc_probe.json) ab. Das separat geprüfte europäische BIOS passt zur erwarteten Prüfsumme. Keines dieser Ergebnisse bestätigt einen erfolgreichen Start des ersten Spiels.
- **WipEout 2097 und XL.** Bei SLES-00327 und SCUS-94351 ließen sich CMP-Pakete entpacken. Keine gestalterische Vorlage.
- **Wip3out und Special Edition.** Dateisysteme von SCES-01909 und SLUS-00865 gelesen, SBI-Datei für die europäische Ausgabe vorhanden. Bei SCES-02845 passen Disc-SHA-1 und 14 Tracks zum [Profil der Special Edition](https://github.com/mstan/Wipeout-3-Special-Edition-Recomp/blob/0934830820c7ca18f3195f3b297f90112227cd0b/disc_probe.json). 44 Streckenpakete identifiziert. Ein Vergleich von LOD und Sichtweite im laufenden Original bleibt offen.

Für den visuellen Vergleich diente der mit der 1995er CHD abgeglichene erste BIN-Track. Der lokale Leser erfasste bei TRACK01 1.710 Punkte, 1.378 Flächen und 319 Abschnitte sowie Materialien aus LIBRARY, SCENE und ALLSH. Die sechs Ansichten stammen aus einem vereinfachten lokalen Renderer mit eigener Kamera bei 320 × 240. Der Himmel, einzelne Szenenobjekte, Beleuchtung und PSX-Rasterung sind nur näherungsweise dargestellt. Die folgenden Schätzungen beschreiben diese Bilder. Sie sind keine Messungen an einer PS1 oder der Recomp.

| Motiv | Gleiterhöhe und Fluchtbereich | Fahrbahn, Kontrast und Sicht |
| --- | --- | --- |
| Start | ca. 20 %, y ≈ 95 | Breite Fahrbahn, niedrige Ränder, helle und dunkle Startfelder, rote Schilder vor langer Geraden |
| Offene Kurve | ca. 24 %, y ≈ 80 | Breite, abgenutzte Platten, schräge erhöhte Außenwand, Sicht entlang der Kurve |
| Tunnel | ca. 20 %, y ≈ 90 | Enge, hohe Seitenflächen, kurze Sicht, dichter Takt heller Warnflächen vor dunklem Stahl |
| Brücke | ca. 20 %, y ≈ 90 | Offener Querschnitt mit niedriger Begrenzung, Gitterstrukturen und kühlem Wasser im Hintergrund |
| Heck | ca. 30 %, nähere Kamera | Großes mattes Heck, dunkle Öffnungen und Finnen nehmen einen Teil der Spuransicht ein |
| Schilderfolge | Träger im oberen Bilddrittel | Kurze Abstände, matte Tafeln, dunkle Fahrbahn und wenig leuchtende Fläche |

Drei Änderungen prägen die eigene Szene besonders. Die tiefere Kamera betont das helle Heck mit Nummer und dunklen Düsen. Unterschiedlich abgenutzte Platten und geneigte Seitenwände geben der Trasse einen Maßstab. Ein blasser Himmel und matte Baukörper halten die gesättigten Signalfarben für Hindernisse frei.

## Testprotokoll des lokalen Stands 1.31.0

| Prüfung | Ergebnis |
| --- | --- |
| Gemeinsame Node-Tests einschließlich Spiel und LANdash | 92 bestanden. Synthetische Profile in vier Modi, keine Live-Rangliste. |
| Generator | Seeds 0–999 in Standard, Pure Skill und Hardcore, Tempo 85/100/115 % im Wechsel. 32 Blöcke je Lauf, 96.000 Blöcke insgesamt. Durchgehende Testfahrt über die Übergänge, alle 80 Kombinationen, 18 Typen und sechs Ereignisse erfasst. Kein Fehler-Seed in dieser Stichprobe. |
| Simulation | Identische Ergebnisse bei simulierten 30/60/120 Zeichenzyklen pro Sekunde. Idealfahrt über sieben Minuten. Verspätete und doppelte Eingaben, Impuls, Drohne, Abwehr, Finalwechsel und Gleichstand geprüft. |
| Simulierte Verbindungen | 2, 4, 8 und 12 Plätze mit Zuschauer, Leitungswechsel, Rückkehr und je zehn Revanchen. |
| Chrome mit Windows-EXE | Reguläre Tastatureingaben, Solo, Ergebnis, Revanche, Aufstellung, Seed-Wiederholung, Ghost-Aufzeichnung, simulierter Stick und A-Taste, Gast, Finale und Statistik. Zweimal VECTOR FALL in einer Party mit unterschiedlichen Prio-Wahlen, englischem Gast und Zuschauer. Nach 10 zu 5 endete die Session bei 15 zu 15. |
| Mehrere Spiele | Spielkarten, Bereitschaft, Einstellungen, Layout, Raumklang, Siegerehrung und Desktop geprüft. Zwei veraltete Testannahmen wurden an das bestehende Verhalten angepasst. Jetoni unterstützt Touch. Panel Panic verwendet in der geprüften Einstellung 667 PAL-Frames für 13,34 Sekunden. |
| 3D-Szene | Tageslicht, Tunnel, Ausfahrt, 720 km/h, Graustufen und reduzierte Effekte. Elf direkt überlagerte Ghosts änderten das gerenderte Einzelbild nicht. |
| Finale und Revanche | [Ausscheiden](../out/vectorfall/eliminated.png), sofortiger und automatischer Wechsel ins [Finale](../out/vectorfall/finale.png), Wechsel des Piloten, Rückkehr zur Automatik, 800 × 600, [Direktvergleich mit Remis](../out/vectorfall/comparison.png). 48 Signalprüfungen und 179 Warnhinweise im separaten Darstellungstest bestanden. |
| Bildrate bei zwölf Piloten | Ein Host mit elf Bots und einem Zuschauer im zweiten Browserfenster. Windows, Chrome mit der EXE als lokalem Server, RTX 4080 mit Direct3D 11. Bei 1114 × 616 Renderpixeln während 12,5 Sekunden 750 Frames, im Mittel 59,95 FPS. Median 16,7 ms, 95. Perzentil 17,0 ms zwischen Renderaufrufen. [Messwerte](../out/vectorfall/broadcast-grid.log) |
| Pakete | Windows-EXE 1.31.0.0 und passende Start-hier.txt geprüft. Unsignierter Android-Testbuild, Offline-Inhalte aller 24 Räume in Chrome geöffnet. SHA-256 aller 19 Client- und zwei Serverdateien von VECTOR FALL im APK mit dem Arbeitsstand abgeglichen. |

Offen sind Bildraten, Latenz, Bediengefühl und Langzeitstabilität auf echter Android-ARM64-Hardware, ein physischer Controller, zwölf echte LAN-Geräte und das Balancing mit menschlichen Spielern. Software-WebGL und simulierte Bildraten liefern keine Hardware-Benchmarks. Die Reaktionsfenster sind nicht für jede Kurve und jedes Gerät vermessen. Die Annahme der neuen Spielkennung durch das separate LANdash-System ist vor Veröffentlichung zu bestätigen. Es gab keine Veröffentlichung.

### Bildvergleich der Y-Gabelung

Für einen neuen Vergleich vor dem Umbau eine Kopie von `app/public/vectorfall` unter `out/vectorfall/twin/before/vectorfall` sichern. Die vier Ansichten pro Sektor verwenden dieselbe Kamera und denselben Seed. Die Zeitmessungen laufen nacheinander in Chrome auf Windows. Das Android-Profil nutzt den mobilen Renderpfad auf derselben GPU. Für den Bericht wird zusätzlich das Node-Modul `sharp` benötigt.

~~~powershell
node tests/vectorfall-branches.cjs
node tests/vectorfall-branches-perf.cjs --before
node tests/vectorfall-branches-perf.cjs
node tests/vectorfall-branches-report.cjs
~~~

Die Dateien `Vergleich.html` und `Sektoren.png` liegen anschließend in `out/vectorfall/twin`.

### Erneut prüfen

Im Projektverzeichnis mit Node, den LANcade-Testabhängigkeiten einschließlich Playwright und installiertem Chrome ausführen. Für Android werden zusätzlich die in der [Android-Anleitung](../android/README.md) beschriebenen lokalen Werkzeuge benötigt.

~~~powershell
node --test tests/room-options.test.mjs tests/readiness.test.mjs tests/presentation.test.mjs tests/dashboard-games.test.mjs tests/vectorfall.test.mjs tests/guest-boundary.test.mjs tests/game-ratings.test.mjs
./Build.ps1
$env:LC_ALL_ROOMS = '1'
$env:LC_ROOM_AUDIO = '1'
node tests/room-scores.cjs
node tests/game-launchers.cjs ./runtime/LANcade.exe
node tests/room-ready-browser.cjs ./runtime/LANcade.exe
node tests/room-settings-browser.cjs ./runtime/LANcade.exe
node tests/room-host-layout.cjs ./runtime/LANcade.exe
node tests/ceremony-rooms.cjs ./runtime/LANcade.exe
node tests/ceremony-browser.cjs ./runtime/LANcade.exe
node tests/desktop.cjs ./runtime/LANcade.exe
node --test tests/vectorfall-fork.test.mjs
node tests/vectorfall-fork-browser.cjs
node tests/vectorfall-broadcast.cjs
node tests/vectorfall-broadcast-perf.cjs
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe --party
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe --finale
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe --finale --follow-now
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe --full-grid
node tests/vectorfall-scenes.cjs
node tests/vectorfall-perf.cjs
node tests/vectorfall-perf.cjs --android-layout
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe --full-grid
./android/Build.ps1 -Unsigned -TestOffline
~~~

Der Leistungsvergleich setzt lokal installiertes Chrome und für die hier gezeigten Messwerte einen Hardwarekontext voraus. Der zusätzliche Schalter `--before` verwendet eine lokal gesicherte Fassung von `out/vectorfall/before/vectorfall/`. Im normalen Checkout genügt der Test ohne diesen Schalter. Der Rundentest kontrolliert die tatsächlich gezeichneten Pixel während Countdown und Fahrt.

Die Spielbilder landen unter `out/vectorfall/`. Mit `--covers` aktualisiert der Szenentest Spielkarte und acht WebP-Vorschauen. `--world-covers` aktualisiert nur die fünf neuen Sektoransichten. Danach ist ein neuer Build erforderlich.

