# VECTOR FALL · Grafikprüfung 01–15

Lokaler Stand 1.31.0 unter Windows. [Zur Spielbeschreibung](Vector-Fall.md). Die [interaktive Bildstrecke](../out/vectorfall/shadows/Vergleich.html) liegt im lokalen Ausgabeordner. Die Trennlinie zeigt jeweils denselben Tick mit identischer Kamera. Für die isolierte Schattenänderung links „Ausgangsbild“ und rechts „01 · Schatten“ wählen. „Ohne Dunst“ und „Endstand“ enthalten zusätzlich die vier Ansichten mit der Endung „720“. Für eine vollständige Ansicht stehen die Originalbilder unter der Trennlinie bereit.

Die 43 gemeinsamen Ansichten umfassen die Garage, alle Sektoren, Absenkung, Sprung, fünf Lückenpositionen, Kontakt, Schild, Angriff, Unfall, alle vier Spielmodi und acht Geschwindigkeiten. Die Kamera, die Spielregeln, die Streckenerzeugung und das Netzwerk blieben unverändert. Die frühere Anzeige von HUD-Hinweisen ist unten separat erklärt. Es kamen keine fremden Bilddateien oder Online-Abhängigkeiten hinzu.

## Entscheidungen in Auftragsreihenfolge

| Nr. | Beobachtung und Umsetzung |
| --- | --- |
| 01 | Die alte Ellipse blieb starr und hing am Abstand zur Hindernismitte. [shadows.js](../app/public/vectorfall/shadows.js) verarbeitet nur die vorhandenen Fahrbahnvierecke. Die Schattenbreite, Weichheit und Dichte folgen der sichtbaren Höhe. Compression senkt den Rumpf von 0,99 auf 0,49 m, Lift addiert bis zu 2,8 m zum Bezugspunkt. An einer Lücke fehlen die empfangenden Dreiecke. Es gibt genau einen solchen Schatten für die verfolgte Maschine. Stützen, Brüstung, Überbauten und feste Hindernisse erhalten lokale Abdunklung. Bewegte Fracht hinterlässt keine statische Sperre auf der Nachbarspur. |
| 02 | [horizon.js](../app/public/vectorfall/horizon.js) setzt acht vorberechnete Panoramen auf einen gebogenen Hintergrund mit 24 Abschnitten. Er folgt der absoluten Trassenlage und blendet beim Wechsel über 94 Ticks. Metroplex erhält Viadukte und Kräne. Ein durchgehendes Hallendach, tragende Rahmen und Rohre verbinden Foundry. In Meltdown stehen vereinzelte rote oder cyanfarbene Anlagen vor kühlen Gehäusen. Das Licht steckt in Vertexfarben und Texturen. Die Panoramen liefern auch die gefilterten Reflexionsfarben der Gleiter. |
| 07 | [materials.js](../app/public/vectorfall/materials.js), [art.js](../app/public/vectorfall/art.js) und [craft.js](../app/public/vectorfall/craft.js) teilen sich matte und metallische Helligkeitsverläufe, gedämpfte Keramik, verrußte Düsen, Beton, verwitterten Asphalt und Rost. KEST, VOLTA und IRON verwenden eigene Zeichen. Ein vorhandener 1024²-Atlas mit 128er Zellen, vier Pixeln Rand und 120er Nutzfläche vermeidet mehrere 512er Texturwechsel. Trilineare Mipmaps, gerätebegrenzt bis 2× Anisotropie auf Mobilgeräten und 4× am Desktop, Nearest nur bei Vergrößerung. Profilfarbe und Startnummer kommen aus demselben Modell für Vorschau und Fahrt. |
| 06 | Lineares Arbeiten mit aktiviertem ColorManagement, sRGB für Farbkarten und Ausgabe. Die Grafik bleibt im normalen Helligkeitsbereich. Linear bei Exposure 1 ähnelt dem Original. Reinhard schwächt Gelb, AgX entsättigt Rot, ACES betont die hellen Düsen. Gewählt wurde NoToneMapping mit Exposure 1. Keine zweite Gammaumrechnung. Das vorhandene 5-Bit-Raster betrifft nur die ersten beiden Materialzeilen. Pfeile, Nummern und Schilder bleiben frei davon. Ein Überlauf heller Farbwerte im Raster ist korrigiert. |
| 08 | Brüstung, gefalzte Wartungsbleche und seitliche Fahrbahnfugen nutzen gezeichnete Licht- und Schattenkanten. Die Düsenringe erhalten richtungsabhängige Facetten. Für das verwendete MeshBasicMaterial liefern diese Details den gewünschten Kontrast direkt in der Garage und in der tiefen Kamera. Keine zusätzliche Normal- oder Höhenmap, keine Tangenten und kein zusätzlicher Datenkanal. |
| 11 | Dunkel umrandete Energiezellen mit Pluszeichen, zwei kleine Schildanzeigen und helle Kerne sind getrennt von den Aktionszeichen. Die bisherige undurchsichtige Immunitätsplatte entfällt. Scanner, Zellen und Drohnen richten sich nach dem Spielzustand. Pure Skill behält seinen tatsächlich vorhandenen passiven Schild. Hardcore und Sudden Death zeigen keine deaktivierten Fähigkeiten. Der Stabilisator bleibt an die vorhandene HUD-Logik gebunden. |
| 13 | [effects.js](../app/public/vectorfall/effects.js) schreibt den Liftimpuls, den seitlichen Ausstoß bei Compression und Funken bei bestätigtem Kontakt in den vorhandenen Instanzpuffer. Helle Schildfunken nutzen den Immunitätszustand. Die Effekte für Kontakt und Unfall dauern höchstens 20 und 41 Ticks. Bis zu 22 Fragmente, im Kompaktprofil sieben. Zeit, kosmetische Mischwerte und analytische Verläufe ersetzen einen Partikelspeicher. Kameraschnitt, Streckenwechsel, Pause und Rücksprung löschen die lokale Ausstoßhistorie. Keine Ghost-Schweife. |
| 05 | Die vorberechnete Nahverschattung liegt in Atlasvertiefungen, an Stützenfüßen und Düsenringen. Sie benötigt weder einen zweiten UV-Satz noch einen Bildschirmfilter. Die funktionalen Zeichen sind ausgenommen. |
| 03 | Der lokale Düsenschein teilt sich eine gepolsterte Textur und den additiven Zeichenaufruf mit dem kurzen Strahl. Tiefentest aktiv, Tiefenschreiben aus. Keine Aura auf Warnungen, Ghosts oder Nummern. Kompakt lässt die Leuchtvierecke weg. |
| 04 | Die Luftperspektive verwendet Three.js Fog und gebackene Aufhellung an Industrieanlagen. Bewegte Fahrhinweise werden erst am hinteren Rand der Sichtweite ausgeblendet. Die Kontrollvariante deaktiviert Dunst und Aufhellung. Keine transparenten Nebelflächen im Fahrweg. |
| 09 | [route.js](../app/public/vectorfall/route.js) ergänzt nahe Stützenköpfe, Auflager und Streben im Instanzpuffer. Es werden ausschließlich dekorative Bauteile ergänzt. Die Kanten der Lücken und die Öffnungen der Hindernisse bleiben gleich. |
| 10 | Eine helle, profilfarben multiplizierte Lackfacette trennt die Außenhaut von den dunklen Einbauten. Die Nummer bleibt frei. Ein zusätzlicher Physical-Shader oder eine Klarlackschicht ist für diese kleinen Flächen entbehrlich. |
| 12 | Keine geeignete durchscheinende Oberfläche. Die Lichtabdeckungen sind gefärbte Flächen. Transmission würde Lichtdurchgang simulieren, die gewünschte Streuung im Material erfordert hier keinen eigenen Shader. Ghosts behalten ihre transparente Darstellung. |
| 14 | Längliche Auflager außerhalb der Spur, klare Fugen und geschwindigkeitsabhängige kurze Schweife geben den seitlichen Maßstab. Keine Unschärfe, keine Bildhistorie, keine Änderung der Kamerawinkel. Bei reduzierter Bewegung entfallen Impulse, animierte Trümmer und variable Schubstrahllänge. |
| 15 | Die Trasse hat keine geeignete ebene Spiegelfläche. Es bleiben die einfachen Materiallichter auf Metall und Lack. Ohne Reflexionskamera können weder doppelte Warnungen noch gespiegelte Ghosts entstehen. |

## Direkter Renderpfad und Schattenversuch

[scene.js](../app/public/vectorfall/scene.js) prüft Revision 160 und WebGL 2. Der bestehende Kontext zeichnet die Welt einmal pro Bild. BufferGeometry, InstancedMesh, DynamicDrawUsage, CanvasTexture, MeshBasicMaterial und onBeforeCompile verwenden den lokalen Three.js-Core. Das native HUD bleibt außerhalb. Die Schatten verwenden zwei zusätzliche vec4-Attribute je Plattenvertex und zwei Uniforms pro Bild. Acht feste Puffer belegen dafür zusammen höchstens 540 KiB zusätzliche Attributdaten auf der CPU und dieselbe Nutzdatenmenge auf der GPU. Die Kompaktstufe lässt die schrägen Schattenstreifen aus. Die Schließroutine gibt Meshes, Instanzen, Programme über die Materialien, Texturen und den Renderer frei. Es gibt keine zusätzlichen Renderziele im Spiel.

Der separate Vergleich in [vectorfall-shadows.cjs](../tests/vectorfall-shadows.cjs) aktiviert eine DirectionalLight mit nachgeführtem, am Texelraster stabilisiertem 72 × 72 m großem Schattenbereich. Nah- und Ferngrenzen 1 und 154 m, Bias −0,00032, Normal Bias 0,035. Nur PCF verwendet Radius 1,5. Die nahe Architektur, Hindernisinstanzen und der eigene Rumpf werfen Schatten. Ghosts bleiben ausgeschlossen. Die Testvariante enthält den alten Kontaktfleck und einen Lambert-Empfänger. Die Kosten umfassen diese Umstellung und den Schattenpass zusammen. Das Texturlimit lag bei 16.384. Alle vier Varianten mit PCF und PCF Soft in 1024² und 2048² ergaben in M1 22 Aufrufe und 13.288 Dreiecke gegenüber 17 und 8.804 vorher. Die zusätzliche Kante an der Brüstung rechtfertigte den Aufwand gegenüber dem gezielten Kontaktverfahren nicht. In der isolierten Fassung 01 blieben 16 Aufrufe und 8.802 Dreiecke.

## Gemessene Leistung

Windows, Chrome mit ANGLE und Direct3D 11 auf GeForce RTX 4080, Seed 31415, DPR 1. Standard 1280 × 720, Kompakt 640 × 360. Nach 36 Aufwärmbildern wurden 160 Bildintervalle gemessen, in S1 alle 227 Ticks der Manöverfolge. Die Zähler von renderer.info werden einmal vor der gesamten Ausgabe zurückgesetzt. Aufrufe und Dreiecke beziehen sich auf das erste Messbild. Die Bildzeiten sind Abstände zwischen Animationsframes. Die CPU-Spalte misst nur den Renderaufruf in JavaScript.

| Fahrt | FPS vorher → final | p50 ms | p95 ms | CPU p95 ms | Aufrufe | Dreiecke |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | 59,95 → 59,95 | 16,7 → 16,7 | 16,8 → 16,8 | 0,4 → 0,4 | 17 → 16 | 8.804 → 10.676 |
| F1 | 59,95 → 59,95 | 16,7 → 16,7 | 16,8 → 16,9 | 0,4 → 0,4 | 17 → 16 | 10.130 → 13.844 |
| S1 | 59,95 → 59,95 | 16,7 → 16,7 | 16,8 → 16,8 | 0,6 → 0,5 | 21 → 20 | 10.758 → 12.702 |
| N1, drei Ghosts | 59,95 → 59,95 | 16,7 → 16,7 | 16,8 → 16,8 | 0,5 → 0,5 | 24 → 23 | 14.268 → 15.816 |
| N1, kompakt | 59,95 → 59,95 | 16,7 → 16,7 | 16,8 → 16,8 | 0,4 → 0,5 | 24 → 23 | 12.408 → 13.400 |

Bei wiederholter gleicher Belastung blieben nach dem Aufwärmen 39 Geometrien, fünf Texturen und sechs Programme konstant, vorher 40, sechs und sechs. Bei elf Durchläufen mit wechselnden Gleitern, Unfall und Neustart stabilisierte sich die getrennte Testfolge bei 35, fünf und sechs. Der Kompakttest zeichnet zur Belastungsprüfung ohne das 30-FPS-Limit des Clients. Die 60-Hz-Grenze lässt keine Aussage über die maximale GPU-Leistung zu. Besonders die zusätzliche Foundry-Geometrie kostet auf schwächeren Geräten möglicherweise mehr Zeit.

Die gebaute Windows-EXE lief als Server mit Chrome-Clients, einem Fahrer, elf Bots und einem separaten Zuschauer mit Kamerawechsel. Bei 1114 × 616 internen Pixeln entstanden 750 Host-Bilder über 12,5 s, entsprechend 59,95 FPS, p50 16,7 ms und p95 17,0 ms. Der Test der GUI simuliert die WebView-Hostkennung in Chrome. Es liegen keine eigenständige WebView2-GPU-Messung und keine Messung auf Android-Hardware vor. Der Offline-Test des unsignierten lokalen Android-Pakets öffnete alle 24 Räume. Die 17 Dateien des öffentlichen VECTOR-FALL-Ordners stimmen im Paket bytegenau mit dem Projekt überein.

## Sichtbarkeit, Spielregeln und Grenzen

Die lokale Prüfung [vectorfall-visibility.mjs](../tests/vectorfall-visibility.mjs) stellt die Aktionszeichen bei einem kontrollierten Abstand von 14 m vor die echte Fahrkamera. Eine zweite Aufnahme ohne Hindernis isoliert geänderte Pixel. Die Tabelle enthält die kleinsten gemessenen Leuchtdichteverhältnisse über Tag, Tunnel, Halle und Ausfallzone sowie drei Qualitätsprofile. Die Berechnung verwendet die mittleren linearen Farben der erkannten Innenflächen und eine Graustufenbewertung sowie drei vereinfachte Farbsehschwäche-Simulationen. Dies ist eine technische Stichprobe, kein Test mit betroffenen Spielern oder Nachweis der Lesbarkeit jeder einzelnen Entfernung.

| Zeichen und Bezugsfläche | Grauwert | Protanopie | Deuteranopie | Tritanopie |
| --- | ---: | ---: | ---: | ---: |
| Gelb und dunkler Sprungpfeil | 10,30 | 9,58 | 10,74 | 10,12 |
| Cyan und dunkler Absenkpfeil | 8,83 | 9,72 | 8,24 | 9,32 |
| Rot und helles Kreuz | 5,01 | 7,13 | 4,20 | 4,42 |
| Orange und Untergrund | 2,40 | 2,03 | 2,64 | 2,21 |

Orange ist am schwächsten. Richtung, Wiederholung, Spurposition und die gesonderte Symbolanzeige im HUD bleiben wichtig. Die Referenzpalette orientiert sich an Asphalt #343A42, Beton #A4A79F, Keramik #E5E5D9, Stahl #68747C, Rot #ED3025, Gelb #F5CE21 und Cyan #00C8DE. Die Atlasfarben berücksichtigen zusätzlich die eingebrannte Abschattung.

Bei der ersten HUD-Prüfung fehlte bei 11 von 179 Anfahrten der Hinweis am Prüfzeitpunkt, allesamt bei 180 oder 240 km/h. [ui.js](../app/public/vectorfall/ui.js) zeigt die bestehende Ankündigung und Folgeanzeige deshalb bei Bedarf früher an. Der Zeitpunkt „JETZT“, die Eingabeannahme und der Kollisionstick bleiben gleich. Die Nachprüfung umfasst 179 Anfahrten bei konstanten Geschwindigkeiten von 180, 240, 320, 400, 480, 560, 640 und 720 km/h. Alle hatten am Prüfzeitpunkt einen passenden Anzeigeslot, 144 davon die Folgeanzeige. Die 27 Anfahrten bei 720 km/h nutzen mindestens 170 m Vorwarnung plus 100 m Vorbereitung, auf breiteren Abschnitten bis 323 m insgesamt. Die unveränderte Zeichengrenze liegt dort bei 415 m. Die Sichtprüfung misst Zeichengrenze und HUD-Verfügbarkeit. Sie garantiert keine freie Sicht durch jede Kuppe, in jeder Beschleunigungsphase oder bei gleichzeitiger Angriffswarnung.

In S1 passierte die wiedergegebene Eingabefolge zwei seitliche Sperren, Lift und Compression ohne Treffer. Die interpolierten Positionen und Höhen stimmen vorher und nachher überein. 88 automatisierte Tests umfassen unter anderem drei Profile mit je 1.000 Seeds, die vier Modi, gleichzeitige Unfälle und je zehn Revanchen bei zwei, vier, acht und zwölf Fahrern mit Zuschauer. Zusätzlich liefen Solo, Revanche, Ghost, Tastatur, synthetischer Controller, Duell, Siegerehrung und die wiederholte Party-Session in der gebauten Runtime. Mehrspielerlast, Wiederholungen und gezielte visuelle Ereignisse sind getrennte Versuche.

## Reproduktion

Mit lokalem Playwright und Chrome aus dem Projektstamm ausführen. Die Messdaten, Originalbilder und die HTML-Seite liegen unter `out/vectorfall/shadows/` und werden nicht ausgeliefert. Der Test benötigt für den Endstand keine historischen Quellkopien. Für eine neue Vorher-Aufnahme vor dem Eingriff den Ordner `app/public/vectorfall/` nach `out/vectorfall/shadows/vectorfall/` kopieren. Die zusätzlich lokal erhaltenen Arbeitsstände liegen jeweils in `sNN/vectorfall/`. Die vier Farbversuche verwenden s07.

~~~powershell
node tests/vectorfall-shadows.cjs before pcf-1024 soft-1024 pcf-2048 soft-2048
node tests/vectorfall-shadows.cjs s01 s02 s07 linear reinhard aces agx s06 s08 s11 s13 s05 s03 s04 s09 s10 s14
node tests/vectorfall-shadows.cjs clear after
node tests/vectorfall-browser.cjs ./runtime/LANcade.exe --full-grid
node tests/vectorfall-comparison.cjs
~~~

