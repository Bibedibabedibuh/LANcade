# Super Kart ’95 – Messfahrten im Rennen

Diese Ergebnisse gehören zur [Rennprüfung](Super-Kart-95-Rennpruefung.md). Sie decken einzelne Situationen ab. Ein Messwert für den Fahrer ist keine Aussage über Kameraperspektive, Geräusche oder Animation.

## Vergleich wiederholen

PowerShell im Projektverzeichnis mit Python, Node, den beiden lokalen Paketen in `runtime/kart95-packs` und dem für die Messung verwendeten Snes9x-Libretro-Kern 1.63 af870e0 in `out/kart95-snes/snes9x_libretro.dll`. Die ROM bleibt unverändert. Der Importer überprüft den BPS-Patch und erzeugt Horizons im Speicher.

```powershell
$rom = 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc'
$patch = 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
node build/kart95-terrain.mjs $rom $patch
python build/kart95-snes.py $rom
python build/kart95-snes.py $rom --signal
python build/kart95-snes.py $rom --signal --patch $patch
node tests/kart95-signal.mjs
node tests/kart95-clock.mjs --plan
python build/kart95-snes.py $rom --clock
python build/kart95-snes.py $rom --clock --patch $patch
node tests/kart95-clock.mjs
python tests/kart95-clock-hud.py
python build/kart95-snes.py $rom --finish
python build/kart95-snes.py $rom --finish --patch $patch
python build/kart95-snes.py $rom --finish-check
python build/kart95-snes.py $rom --finish-check --patch $patch
node tests/kart95-finish.mjs
node tests/kart95-finish.mjs --check
node tests/kart95-pipes.mjs --plan
python build/kart95-snes.py $rom --pipes
python build/kart95-snes.py $rom --pipes --patch $patch
node tests/kart95-pipes.mjs
node tests/kart95-pipes.mjs --check --plan
python build/kart95-snes.py $rom --pipes-check
python build/kart95-snes.py $rom --pipes-check --patch $patch
node tests/kart95-pipes.mjs --check
python build/kart95-snes.py $rom --launch
python build/kart95-snes.py $rom --launch --patch $patch
node tests/kart95-launch.mjs
$env:KART_EXTERNAL = '1'
node tests/kart95-launch.mjs
$env:KART_EXTERNAL = $null
foreach ($flag in '--gp-check','--gp-validation','--gp-pair','--gp-duel','--gp-holdout','--gp-control','--gp-cross','--gp-follow','--gp-view') {
    python build/kart95-snes.py $rom $flag
    python build/kart95-snes.py $rom $flag --patch $patch
    node tests/kart95-launch.mjs $flag
}
node tests/kart95-projection.mjs
node tests/kart95-start-report.mjs
python build/kart95-snes.py $rom --gp-pictures
python build/kart95-snes.py $rom --gp-pictures --patch $patch
python build/kart95-snes.py $rom --hops
python build/kart95-snes.py $rom --hops --patch $patch
python build/kart95-snes.py $rom --ramps
python build/kart95-snes.py $rom --water
python build/kart95-snes.py $rom --warning
python build/kart95-snes.py $rom --warning --patch $patch
python build/kart95-snes.py $rom --lava
python build/kart95-snes.py $rom --lava --patch $patch
python build/kart95-snes.py $rom --navigation
python build/kart95-snes.py $rom --navigation --patch $patch
python build/kart95-snes.py $rom --fish
python build/kart95-snes.py $rom --fish --patch $patch
python build/kart95-snes.py $rom --hazards
python build/kart95-snes.py $rom --hazards --patch $patch
node build/kart95-import.mjs $rom $patch
node tests/kart95-duel.mjs --plan
node tests/kart95-duel.mjs --check --plan
python build/kart95-snes.py $rom --duel
python build/kart95-snes.py $rom --duel --patch $patch
python build/kart95-snes.py $rom --duel-check
python build/kart95-snes.py $rom --duel-check --patch $patch
node build/kart95-import.mjs $rom $patch
node tests/kart95-duel.mjs
node tests/kart95-duel.mjs --check
node tests/kart95-photo.mjs --plan
python build/kart95-snes.py $rom --photo
python build/kart95-snes.py $rom --photo --patch $patch
node tests/kart95-photo.mjs
node tests/kart95-photo.mjs --stripe --plan
python build/kart95-snes.py $rom --photo --stripe
python build/kart95-snes.py $rom --photo --stripe --patch $patch
node tests/kart95-photo.mjs --stripe
node --test tests/kart95-photo-room.mjs
python build/kart95-snes.py $rom --ice
python build/kart95-snes.py $rom --ice --patch $patch
python build/kart95-snes.py $rom --shell
python build/kart95-snes.py $rom --order
python build/kart95-snes.py $rom --order --patch $patch
python build/kart95-snes.py $rom --contacts
python build/kart95-snes.py $rom --contacts --patch $patch
python build/kart95-snes.py $rom --empty
python build/kart95-snes.py $rom --empty --patch $patch
python build/kart95-snes.py $rom --panels
python build/kart95-snes.py $rom --panels --patch $patch
python build/kart95-snes.py $rom --projectiles
python build/kart95-snes.py $rom --projectiles --patch $patch
python build/kart95-snes.py $rom --traps
python build/kart95-snes.py $rom --traps --patch $patch
node tests/kart95-lightning.mjs --plan
python build/kart95-snes.py $rom --lightning
python build/kart95-snes.py $rom --lightning --patch $patch
node tests/kart95-crush.mjs --plan
python build/kart95-snes.py $rom --crush
python build/kart95-snes.py $rom --crush --patch $patch
python build/kart95-snes.py $rom --boo
python build/kart95-snes.py $rom --boo --patch $patch
python build/kart95-snes.py $rom --feather
python build/kart95-snes.py $rom --feather --patch $patch
python build/kart95-snes.py $rom --star
python build/kart95-snes.py $rom --star --patch $patch
python build/kart95-snes.py $rom --star-audio
python build/kart95-snes.py $rom --star-audio --patch $patch
python build/kart95-snes.py $rom --coins
python build/kart95-snes.py $rom --coins --patch $patch
python build/kart95-snes.py $rom --camera
python build/kart95-snes.py $rom --camera --patch $patch
python build/kart95-snes.py $rom --pictures
python build/kart95-snes.py $rom --pictures --patch $patch
node tests/kart95-trial-maps.mjs $rom $patch
node tests/kart95-ramps.mjs
node tests/kart95-replay.mjs
node tests/kart95-hops.mjs
node tests/kart95-water.mjs
node tests/kart95-water.mjs --mirror
node tests/kart95-warning.mjs
node tests/kart95-lava.mjs
node tests/kart95-lava.mjs --mirror
node tests/kart95-courses.mjs
node tests/kart95-fish.mjs
node tests/kart95-contacts.mjs
node tests/kart95-contacts.mjs --empty
node tests/kart95-contacts.mjs --order
node tests/kart95-hazards.mjs
node tests/kart95-ice.mjs
node tests/kart95-shell.mjs
node tests/kart95-panels.mjs
node tests/kart95-mushroom.mjs
node tests/kart95-projectiles.mjs
node tests/kart95-traps.mjs
node tests/kart95-boo.mjs
node --test tests/kart95-boo-room.mjs tests/kart95-lightning-room.mjs
node tests/kart95-lightning.mjs
node tests/kart95-crush.mjs
node tests/kart95-feather.mjs
node tests/kart95-star.mjs
$env:KART_EXTERNAL = '1'
node tests/kart95-star.mjs
$env:KART_EXTERNAL = $null
node tests/kart95-star-audio.mjs
python tests/kart95-star-spectrum.py
node tests/kart95-mushroom.mjs --coins
node tests/kart95-camera.mjs
node tests/kart95-pairs.mjs
python tests/kart95-camera-images.py
python tests/kart95-signal-media.py
python tests/kart95-finish-media.py
python tests/kart95-duel-media.py
node --test tests/kart95.test.mjs tests/kart95-worlds.test.mjs
```

Bei älteren Paketen vor den Node-Tests den [Import mit vorhandenem Audiocache](Kartkrawall-95.md#import-aus-den-zwei-bereitgestellten-dateien) nach den aktuellen `--navigation`-, `--fish`- und `--hazards`-Läufen wiederholen. Die Navigation liefert jetzt auch den Starttakt der Bruchanimation. Die JSON-Protokolle liegen unter `out/kart95-snes`. Der erste Frame ist der erste Eingabeschritt nach dem gespeicherten Startzustand. Die Messung vergleicht Konsolenframes und Simulationsschritte im Verhältnis 1 zu 1. Sie prüft nicht die Zeitabweichung im Echtzeitbetrieb zwischen NTSC und 60 Hz. Die Tests setzen Startposition und Richtung einmalig, deaktivieren zusätzliche Items und den dreistufigen Turbo und verwenden dann die reguläre Rennsimulation. Im Spiel bleibt der Turbo standardmäßig aktiv.

## F01, F05 und F06 · Sprung, Drift und Gegenlenken

Zeitfahren auf Mario Circuit 1 und Alpine Pass 1. USA-Prüfsumme CD80DB86 und Horizons-Prüfsumme 590679E5. Je acht Fahrerplätze, je sechs Eingabefolgen, zusammen 96 Fahrten und 8.000 Frames. Start bei X 928, Y 572, Tempo und Münzen null. In beiden Paketen wurden der Stand, langsame Anfahrt, Halten, ein zu früher zweiter Tastendruck, erneuter Druck im Landeframe und ein Richtungswechsel in der Luft gemessen.

| Größe in Kartenpixeln | Mittel vorher | Maximum vorher | Mittel jetzt | Maximum jetzt |
|---|---:|---:|---:|---:|
| Höhenfehler | 0,343686 | 3,343750 | 0 | 0 |
| Positionsfehler auf der Karte | 0,001637 | 0,709390 | 0 | 0 |

Die frühere Höhe wurde aus der damaligen Sinusfunktion der Ansicht in Kartenpixel zurückgerechnet. Die neue Höhe und Vertikalgeschwindigkeit stammen aus der Simulation. Der erste alte Höhenfehler im Stand lag in Frame 3. Im zweiten Frame lädt die ROM den Impuls 224, danach sinkt die Vertikalgeschwindigkeit um 26 pro Schritt. Der Scheitel liegt in Frame 10 bei 856/256 Kartenpixeln. Frame 19 erlaubt einen neuen Tastendruck. Durchgehendes Halten löst keinen zweiten Sprung aus. Die gemessenen Vertikalgeschwindigkeiten stimmen in allen 8.000 Frames überein.

Die Berechnung des Bewegungsvektors interpoliert wie der DSP-1 zwischen 256 Winkeln mit ganzzahligen Zwischenwerten. Damit entfällt auch die frühere seitliche Abweichung beim Gegenlenken ab Frame 102 bis 113. Ein Positionsfehler unter 0,00000001 Kartenpixel gilt in diesem Bericht als null. Das liegt weit unter der Auflösung von 1/256 Kartenpixel und deckt die Rundung bei der Umrechnung in Weltkoordinaten ab.

## K01, K02 und F10 · Kontakte und Fahrfehler

In allen 20 Vergleichsfolgen auf Mario Circuit 1 stimmen Position, Tempo sowie die gemessenen Winkel für Lenkung, Schlupf und Darstellung innerhalb der Rechentoleranz überein. Vor der Korrektur des Bewegungsvektors betrug der größte Positionsfehler beim schrägen Wandtreffer 0,016106, beim Zweikartkontakt 0,003906 und in der Kurve 0,033603 Kartenpixel. Die Daten stehen in `comparison.json`.

Bei langsamen Wandtreffern prüft `$80:F9A7` beide ankommenden Geschwindigkeitsanteile. Sind beide Beträge kleiner als 192, folgen in beiden Achsen 256 Einheiten Rückstoß in der jeweiligen Richtung. Die ROM reduziert die Komponenten für den Rückstoßwinkel gemeinsam auf sechs Bit und verwendet eine Winkeltabelle. Bei flachen Treffern unter einer Achteldrehung gleitet das Kart seitlich weiter. Der noch ausstehende Beschleunigungswert bleibt auch bei einem zweiten Kontakt während der acht gesperrten Schritte erhalten. Auf Bowser Castle 1 sind das die Kontakte in Frame 525 und 534. In Innenecken prüft das Spiel die zweite Wand und verhindert nach der Landung die Durchfahrt durch den Streckenrand. Weitere Wandwinkel bleiben offen. Die Messungen aller Profilpaare folgen im nächsten Abschnitt.

## K02, K04, K10 und B08 · Kartkontakt, Sprung und Münzverlust

[Der Kartvergleich](../tests/kart95-contacts.mjs) fährt Match Race auf Mario Circuit 1 und Alpine Pass 1 bei 100 cc. Start sind X 928 und 944, Y 572, null Tempo und je drei Münzen. Der erste Controller wählt einen Fahrer der oberen Reihe, der zweite einen der unteren. Damit treten alle 16 geordneten Profilpaare an. Der schnellere Fahrer gibt zum Teil später Gas, damit die Karts auf gleicher Höhe einlenken. Anfahrt und Startpositionen kommen vollständig aus dem Spiel. Die Simulation übernimmt nur den anfänglichen Zufallszustand, die Portphase und den Takt der Münzanimation.

Die vier ersten Manöver pro Paar sind spätes und frühes gemeinsames Einlenken, ein knapper seitlicher Versatz und ein Vorbeifahren. Zur unabhängigen Kontrolle lenkt der zweite Fahrer drei Frames später ein. Weitere Fahrten enthalten einen Hopser des ersten Fahrers, gleichzeitige Hopser und vier längere Läufe je Paket mit Loslassen der Lenkung. Die Frames stehen in [Classic](../out/kart95-snes/contacts-classic.json) und [Horizons](../out/kart95-snes/contacts-horizons.json). Die zusätzlichen Mirror-Läufe vertauschen Links und Rechts und spiegeln die Messdaten zurück. Das prüft die Erweiterung gegen dieselbe Referenz.

| Stichprobe je Paket | Mittlerer Positionsfehler vorher in Kartenpixeln | Maximum vorher | Mittel und Maximum jetzt |
| --- | ---: | ---: | ---: |
| 64 erste Fahrten Classic | 0,805319 | 46,464013 | 0 / 0 |
| 64 erste Fahrten Horizons | 0,805922 | 46,464013 | 0 / 0 |
| 32 Sprungfahrten Classic | 3,157833 | 71,099958 | 0 / 0 |
| 32 Sprungfahrten Horizons | 3,175329 | 71,099958 | 0 / 0 |

Die [erste Messung](../out/kart95-snes/contacts-before.json) enthält je Paket 44 abweichende Fahrten, davon vier mit fälschlich erkanntem Kontakt. Beim schweren gegen das leichte Kart im Lauf `aligned` lag der erste Kontakt in Frame 120 statt 121 und der erste Positionsfehler in Frame 121. Der größte Fehler betrug 30,170852 Kartenpixel. Bei umgekehrten Profilen betrug er 41,347673. Die [Zwischenmessung](../out/kart95-snes/contacts-prehop.json) enthält die Sprungfahrten nach der Korrektur der Bodenkontakte. Von je 51 Kontakten wurden damals nur zwei erkannt. Die Kontrollfahrten mit versetztem Einlenken und späterem Loslassen besitzen keine Messwerte vor der ersten Änderung.

[Nach der Korrektur](../out/kart95-snes/contacts-comparison.json) stimmen alle 280 Kontakte und 48 kontaktlosen Fahrten der beiden Pakete. Die 232 ROM-Fahrten umfassen 31.584 Simulationsschritte mit 63.168 Fahrerzuständen. Weitere 232 gespiegelte Läufe bestehen. Kein Abweichungsframe bei Position, Geschwindigkeit, Bewegungsvektoren, Lenkeinschlag, Fahr- und Bewegungsrichtung, Körperwinkel, Schlupf, ganzzahliger Kraft, Höhe, Rückstoßzähler und Münzen. Der höchste verbleibende Positionsfehler liegt unter 0,00000001 Kartenpixeln.

- **Trefferfläche**. Die Objektlisten prüfen ganze Kartenkoordinaten beider Karts. Die Richtung der Differenz an der Ecke ist wichtig. Bei vier Pixeln Versatz in X und minus vier in Y kann ein Kart gerade vorbeifahren.
- **Rückstoß**. Bei gleicher Gewichtsklasse tauschen die Karts ihre Bewegungsvektoren aus. Je nach Gewichtsunterschied und Geschwindigkeit gibt es andere Ablenkwinkel. Die sieben folgenden Takte halten den Vektor fest, die Karosserie dreht sich weiter. Starke Ablenkung bremst anders als leichtes seitliches Abdrängen.
- **Hopser**. Ein normaler Hopser hebt die Karts nicht hoch genug, um die Kollisionsprüfung zu umgehen. Beim Kontakt in der Luft ändert sich die Bewegung sofort. Die Anpassung von Tempo und Ausrichtung an den Vektor folgt nach dem Aufsetzen. Die Höhengrenze von fünf Kartenpixeln wird zusätzlich in einem Funktionstest auf allen 40 Kursen geprüft.
- **Münzen**. Im längeren Lauf mit Profilen 0 und 0 berühren sich die Karts in Frame 115, 137 und 172. Der erste Verlust erscheint in Frame 116. Der zweite Stoß prallt ab, während die 48 Takte der ersten Münzanimation noch laufen. Erst beim dritten geht wieder eine Münze verloren. Eine eingesammelte Münze kann diesen Schutz früher beenden, wie in Horizons mit Profilen 1 und 1 in Frame 123.
- **Grafik**. Die lokale Anzeige verwendet drei aus dem jeweiligen Paket importierte Münzansichten. Die Messung vergleicht den Animationszähler und die Position und Kachelnummer beider SNES-Sprite-Listen je Frame, darunter 3.596 sichtbare Münzobjekte in Classic und 3.578 in Horizons. Die Bildausgabe folgt der Liste einen Frame später. In Frame 133 fliegt die Münze in [Classic nach rechts](../out/kart95-snes/pairs/classic-contact-133.png) und in [Horizons nach links](../out/kart95-snes/pairs/horizons-contact-133.png). Die Richtung hängt von der Portphase ab.

Offen bleiben insbesondere Auffahren auf stehende Karts, Wechselwirkungen mit Feder, Stern und Blitz, Dreierkontakte, KI-Kollisionen und die exakte Bildschirmprojektion des Gegners. Im Bildvergleich wird der zweite Fahrer nahe der Kamera noch teilweise transparent dargestellt.

## K06 und K07 · Zerbrechliche Randblöcke und Eis

Der [Vergleich](../tests/kart95-ice.mjs) umfasst 18 Fahrten auf Classic und 15 auf Horizons. Mario fährt im Zeitfahren mit 100 cc. Die ROM erhält ausschließlich Tasteneingaben. In jedem Frame erfasst die Messung den Fahrzustand und Änderungen an der Streckenkarte ab `$7F:0000`. Die Simulation startet mit der aus der Navigation importierten Phase aus `$7F:DE32`. Anschließend laufen beide unabhängig. Der [Einzelbericht](../out/kart95-snes/ice-report.md) nennt die erste Abweichung jeder Fahrt. Die Vorherwerte stammen aus einem erneuten Lauf der gesicherten alten Simulationsmodule mit denselben Eingaben.

| Strecke | Fahrten | Frames | Kontakte | Kachelwechsel | Positionsfehler vorher Ø / max in Kartenpixeln |
| --- | ---: | ---: | ---: | ---: | ---: |
| Vanilla Lake 1 | 3 | 2.100 | 5 | 19 | 22,87015 / 263,95112 |
| Vanilla Lake 2 | 12 | 5.440 | 19 | 73 | 54,76873 / 212,23772 |
| Ghost Valley 1–3 | 3 | 2.160 | 9 | 36 | beide unter 10⁻⁸ |
| Rice Terrace 1 | 8 | 1.953 | 12 | 37 | 1,39012 / 47,26856 |
| Rice Terrace 2 | 5 | 7.010 | 25 | 89 | 268,48317 / 762,80699 |
| Frigid Mine 2 und 3 | 2 | 1.440 | 12 | 48 | beide unter 10⁻⁸ |
| Gesamt | 33 | 20.103 | 82 | 302 | 110,96608 / 762,80699 |

Nach der Änderung bleibt jede Positionsabweichung unter 10⁻⁸ Kartenpixeln. Tempo, Bewegungsvektor, Ausrichtung, Bewegungsrichtung, sichtbare Drehung, Lenkeinschlag, Antriebskraft sowie Zeitpunkt und Feld jedes Kontakts und jedes Kachelwechsels stimmen im Messfenster überein. Einige Aufnahmen enden während der Bruchanimation. Alle 33 gespiegelten Kontrollfahrten bestehen ebenfalls. Diese Kontrolle spiegelt Eingaben und Sollwerte der normalen Fahrt.

- **Eis und Schnee.** Bei `right-176` auf Vanilla Lake 2 trat der erste Fehler im Frame 127 beim Belagwechsel auf. Die Kraft betrug −16 statt +2. Ab Frame 129 wich die Position ab. Die Simulation berücksichtigt nun den Schlupf beim Übergang und die Reihenfolge von Lenkungsrückstellung und Rutschen. An der [Außenecke in Frame 349](../out/kart95-snes/pairs/classic-ice-349.png) kehren sich beide Bewegungskomponenten von (−285, 703) auf (285, −703) um. Die vier Kachelwechsel folgen in Frame 354, 362, 370 und 378. In der Kontrollfahrt `return-176` passiert Mario dasselbe Feld in Frame 384. Insgesamt prüfen sieben Fahrten die erneute Durchfahrt nach dem letzten Wechsel.
- **Zwei Treffer direkt nacheinander.** Auf Rice Terrace 2 wechselt an der Innenecke in [Frame 1306](../out/kart95-snes/pairs/horizons-ice-1306.png) zuerst das Vorzeichen von Y, in [Frame 1307](../out/kart95-snes/pairs/horizons-ice-1307.png) am Nachbarblock das von X. Die Abpraller ergeben (235, −729) und (−235, −729). Die beiden Blöcke beginnen in Frame 1314 und 1315 zu brechen. Vier weitere Fahrten verschieben den Lenkwechsel um einen oder drei Frames in beide Richtungen.
- **Boden nach dem Treffer.** Der [Importer](../build/kart95-import.mjs) liest die vier Grafiken und ihre Bodentypen je Paket. Auf Vanilla Lake liegen unter den Kacheln 123, 124, 125 und 8 viermal Typ 78, auf Rice Terrace die Typen 82, 82, 78 und 72 (dezimal). Die erste Durchfahrt nach dem Bruch kann deshalb je nach Paket eine andere Haftung haben.
- **Absturz.** Auf Ghost Valley 1 prallt Mario in Frame 266 ab. Das Feld wird erst in Frame 268 zur Leere. Die Grafik wechselt nochmals in Frame 276, 284 und 292. Das zweite Feld ist in Frame 309 offen. Beim Fall in Frame 329 steht das Tempo schon auf null, der Y-Vektor bleibt einen Frame bei −178. Vorher öffnete sich die Lücke sofort beim Aufprall und der Vektor fehlte im ersten Fallframe. Der reine Positionsvergleich hatte beides übersehen.

Die [Streckensimulation](../app/public/kart95/track-core.js) verarbeitet wie die Routinen bei `$80:FBF3` und `$80:FC2C` acht Plätze reihum. Vor den Kontakten wird pro Frame ein Platz bearbeitet. Der erste Wechsel erfolgt ein bis acht Frames nach dem Stoß, die drei weiteren im Abstand von je acht Frames. Ein belegter Schreibplatz verhindert einen neuen Eintrag. Der [Funktionstest](../tests/kart95-worlds.test.mjs) prüft volle Belegung, einen neunten Treffer, Wiederherstellung aus einem späteren Zustandsbild und einen neuen Lauf auf allen elf betroffenen Karten in beiden Richtungen. Der [Browser-Test](../tests/kart95-browser.cjs) prüft dort auch sichtbare Änderungen. Frigid Mine 1 und Battle Course 3 haben bislang nur diese Funktionsprüfung.

Offen bleiben gleichzeitige Treffer mehrerer Fahrer, KI, Stern, Feder und Projektile, die Startphase außerhalb des Zeitfahrens und die Anzeige bei realer Netzverzögerung. Im Zweierduell bestimmen die unteren drei Bits des Starttakts die Phase, sonst gilt die importierte Phase oder ersatzweise null. Bei alten Paketen ohne Bruchdaten wechselt das Feld sofort. Die Bildpaare zeigen weiterhin Unterschiede bei Perspektive, Kulisse, Schatten und Effekten.

## K04 · Kontakt ohne Münzen

Im Match Race mit 100 cc fahren Mario und Luigi, Peach und Yoshi, Bowser und Donkey Kong Jr. sowie Koopa und Toad je 360 Frames ab derselben Startaufstellung wie oben. Beide halten Gas und lenken in den Frames 91 bis 126 aufeinander zu. Ab Frame 281 halten sie weiter Gas (`hold`), lassen es los (`coast`) oder lenken bei gehaltenem Gas bis einschließlich Frame 334 auseinander (`steer`). Im zusätzlichen Kontrolllauf `earlier` lenkt das schwere Paar bereits in Frame 88 ein. Es gibt keine nachträgliche Positionskorrektur.

| Vergleich in Kartenpixeln | Mittel vorher | Maximum vorher | Mittel jetzt | Maximum jetzt | Exakte Läufe |
|---|---:|---:|---:|---:|---:|
| Mario Circuit 1, drei Eingaben je Paar | 1,239472 | 15,415591 | 0 | 0 | 12 / 12 |
| Alpine Pass 1, drei Eingaben je Paar | 4,684016 | 77,930741 | 0 | 0 | 12 / 12 |
| Früheres Einlenken in beiden Paketen | nicht erhoben | nicht erhoben | 0 | 0 | 2 / 2 |

Die [Einzelwerte aller 52 Läufe](../out/kart95-snes/empty-report.md) enthalten den ersten abweichenden Frame, die Positionsfehler und die Zeitpunkte der Kontakte. Die [Vorhermessung](../out/kart95-snes/empty-before.json) erfasst 24 Läufe und ihre Spiegelungen. Der damalige Ereigniszähler fasste auch Wandkontakte als Kartkontakte auf. Die Tabelle verwendet deshalb die Positionsfehler beider Fahrer. Der [aktuelle Vergleich](../out/kart95-snes/empty-comparison.json) trennt diese Kontakte über das Ereigniswort und enthält zusätzlich alle Übergänge in und aus dem Dreher. Null in der Tabelle bedeutet weniger als 0,00000001 Kartenpixel. Für die 26 ROM-Fahrten stimmen 224 von 224 Kontaktzeitpunkten. Die 26 Mirror-Kontrollen liefern dieselben Ergebnisse. Die Referenzen für [Classic](../out/kart95-snes/empty-classic.json) und [Horizons](../out/kart95-snes/empty-horizons.json) enthalten Eingaben, Reihenfolge der Objekte und Messwerte für beide Karts.

- **Beide ohne Münze.** Auf Mario Circuit 1 verlieren Mario und Luigi in den Frames 116, 173 und 225 je eine Münze. Beim [Stoß in Frame 248](../out/kart95-snes/pairs/classic-empty-248.png) beträgt der Fahrtwert 186. Vor der Korrektur waren es 63,24 mit einem zusätzlichen Schutz wie nach einem Itemtreffer. Jetzt tauschen die Karts die Bewegungsvektoren, halten den Rückstoß und drehen die Karosserie. In Frame 269 stoppt der nächste Stoß den Drehwinkel bei 14.976 Einheiten. Ab Frame 277 dreht das Kart weiter. Der [Dreher](../out/kart95-snes/pairs/classic-empty-290.png) endet in Frame 320, in Frame 321 beträgt der Fahrtwert 2. Beim Loslassen des Gases fällt er in Frame 322 wieder auf 0.
- **Nur ein Fahrer ohne Münze.** Auf Alpine Pass 1 sammelt Mario in Frame 213 eine Münze ein. Im [Vergleich nach dem Stoß](../out/kart95-snes/pairs/horizons-empty-269.png) hat Mario eine Münze und Luigi keine. Nur Luigi dreht sich. Ein erneuter Kontakt im letzten Sperrschritt in Frame 274 geht in eine gewöhnliche Ablenkung über. Weitere Kontakte folgen in 281 und 288 ohne erneuten Abzug. Der [Funktionstest](../tests/kart95-worlds.test.mjs) prüft beide Abläufe auch ohne Emulator.
- **Korrigierter Grenzfall auf Alpine Pass 1.** Bowser und Donkey Kong Jr. stehen in Frame 231 bei X 933 und 937, beide auf Y 475. Im [Zwischenstand](../out/kart95-snes/empty-before-lists.json) kam der Kontakt einen Frame zu früh. Der maximale Positionsfehler lag in Frame 232 bei 1,203150 Kartenpixeln. Die ROM prüft benachbarte Einträge in den beiden nach projizierter Größe sortierten Objektlisten des vorigen Frames. Im zweiten Blickfeld trennt die schwarze Kugel bei `$1A00` die Karts. Damit entfällt die Prüfrichtung mit −4 Pixeln, während die andere Richtung mit +4 bereits außerhalb liegt. Der Treffer erfolgt in Horizons jetzt in Frame 232, in Classic wie zuvor in Frame 231. Die [Simulation](../app/games/kart95/match.mjs) berechnet die Reihenfolge unabhängig von der Fenstergröße und dem lokalen Zoom.

Die unabhängige Kontrollserie `--order` variiert das Einlenken des schweren Paars nach 85, 86, 88, 89, 91, 92, 93 oder 94 geraden Frames. Jeweils 260 Frames pro Versuch in [Classic](../out/kart95-snes/order-classic.json) und [Horizons](../out/kart95-snes/order-horizons.json). Die [16 Kontrollfahrten](../out/kart95-snes/order-comparison.json) ergeben 112 übereinstimmende Kontakte, mittlerer und maximaler Positionsfehler unter 0,00000001 Kartenpixeln. Für diese neue Serie liegt keine Vorhermessung vor. Über die drei Serien stimmen alle 619 geprüften Kombinationen der beiden Prüfrichtungen im Nahbereich und alle 616 Kartkontakte. Die weiteren 274 Spiegelungen bestehen ebenfalls.

Noch offen sind unter anderem Kontakte ohne Münzen im Sprung, beim Wechsel in Wasser und Leere, mit mehreren Gegnern und beim Auslaufen des Sterns.

## B09 · Startobjekte im Zweierduell

Der [Importer](../build/kart95-import.mjs) liest den zweiten Teil der Objekttabelle ab `$85:C820` für jedes Streckenpaket separat. In Match Race können bereits vor dem Start schwarze Kugeln rollen und Bananen liegen. Der Import prüft die belegten Plätze, Typen und die feste Achse gegen die jeweilige ROM. Aus dem Emulationsprotokoll übernimmt er nur die Startphase und die beim Beginn der Messfahrt belegten Plätze mit Position und Bewegung. Manche Horizons-Plätze bei X 4, Y 4 liegen am äußeren Rand und haben keine nachgewiesene Wirkung auf der Fahrbahn. Die Anzahl hier bezeichnet belegte Plätze.

Die [40 Messfahrten](../tests/kart95-hazards.mjs) verwenden Mario und Luigi ohne Eingabe für 720 Frames. Die Karts bleiben stehen. Die Erfassung beginnt jetzt beim letzten Rot-Schritt mit Zähler 336. Der vorherige Startzustand war je nach Strecke bereits 90 bis 122 Schritte weiter. Für die isolierten Kontaktmessungen wird die jeweilige Wartezeit aus dem Protokoll nachgefahren. Nach dem Start berechnet der Server die Positionen selbst, einschließlich der Reflexion am Bodenfeld unter der Kugel. Die Daten in [Classic](../out/kart95-snes/hazards-classic.json) und [Horizons](../out/kart95-snes/hazards-horizons.json) enthalten die Referenz pro Frame. Ein [Funktionstest](../tests/kart95-worlds.test.mjs) prüft die beiden Itemschalter, die Beschränkung auf Zweierduelle und den Ausschluss im Zeitfahren.

| Paket | Schwarze Kugeln | Bananen | Verglichene Objektpositionen | Richtungswechsel |
|---|---:|---:|---:|---:|
| Classic | 22 | 4 | 18.720 | 317 |
| Horizons | 24 | 21 | 32.400 | 229 |

[Vorher](../out/kart95-snes/hazards-before.json) fehlten alle 51.120 Positionen. Deshalb gibt es keinen numerischen Positionsfehler vor der Änderung. [Jetzt](../out/kart95-snes/hazards-comparison.json) sind ab Frame 1 alle Positionen und die Vektoren der beweglichen Objekte vorhanden. Mittel und Maximum liegen unter 0,00000001 Kartenpixeln. Die gespiegelten 40 Kontrollfahrten bestehen ebenfalls. Noch offen bleiben der Verlauf während der Startampel, die anderen Klassen und die Kontakte mit Bananen.

## K03, K08 und B09 · Seitlicher Treffer auf Bowser Castle 1

Der [Test](../tests/kart95-shell.mjs) startet mit Mario und Luigi im Match Race bei 100 cc. Ein Fahrer hält Gas, der andere bleibt am Start. Die erste Portphase kommt aus dem [Startzustand](../out/kart95-snes/shell-classic.json). Mario wartet 3 bis 14 Frames, Luigi in separaten Läufen 0 bis 3. Vier weitere Fahrten wechseln ab Frame 262 auf Ausrollen oder Lenken. Beim Treffer laufen die Aufzeichnungen bis Frame 430. Bei einer Vorbeifahrt enden sie nach 265 Frames Fahrt.

| Fall | Mittlerer Positionsfehler vorher | Maximum vorher | Mittel und Maximum jetzt |
|---|---:|---:|---:|
| 8 Treffer bei gehaltenem Gas | 35,637893 | 132,936134 | 0 |
| 8 Vorbeifahrten | 0,102824 | 22,730469 | 0 |
| 4 weitere Eingabewechsel | nicht erhoben | nicht erhoben | 0 |

Der [Einzelbericht für alle 40 Läufe](../out/kart95-snes/shell-report.md) nennt die ersten Abweichungen und die tatsächlichen Trefferzeiten. In der [Zwischenmessung](../out/kart95-snes/shell-before.json) mit bewegten Kugeln und der bisherigen Trefferlogik stimmten vier der acht Trefferframes. Drei Treffer fehlten und zwei Vorbeifahrten lösten fälschlich Treffer aus. Die Münzaufnahme war bei dieser Messung um einen Frame versetzt, weil die anfängliche Portphase noch nicht übernommen wurde. Der [aktuelle Vergleich](../out/kart95-snes/shell-comparison.json) umfasst 7.336 Frames und weitere 7.336 in Mirror. Kein abweichender Frame bei Position, Geschwindigkeit, Bewegung, Richtung, Lenkeinschlag, Winkel, ganzzahliger Kraft, Münzen, Dreher und Flug der Kugel. Null in der Tabelle bedeutet weniger als 0,00000001 Kartenpixel.

Bei sechs Frames Wartezeit trifft die Kugel Mario [in Frame 260](../out/kart95-snes/pairs/classic-shell-260.png). Zuvor löste sie bereits in Frame 259 den allgemeinen Itemtreffer aus. Jetzt erhält das Kart die seitliche Bewegung der Kugel und den Fahrtwert 447,5. Die Kugel fliegt mit dem bisherigen Kartvektor weiter. In Frame 261 gehen vier Münzen verloren. Der [Wandkontakt in Frame 274](../out/kart95-snes/pairs/classic-shell-274.png) unterbricht den Rückstoß. Die Drehung beginnt in Frame 285 und klingt mit sinkender Winkelgeschwindigkeit aus. In Frame 354 ist sie beendet. Erst nach 28 weiteren Schritten fährt das Kart bei gehaltenem Gas in Frame 383 wieder an. Luigi wird bei sofortigem Start in Frame 253 getroffen. Er kommt vor der Wand zum Stillstand und fährt in Frame 367 wieder an.

In allen zwölf Trefferläufen stimmen bei der Verlustanimation die 128 Takte, Startverzögerungen, Positionen, Geschwindigkeiten und Abpraller der vier Münzen mit dem Speicher der ROM überein. Das sind 6.144 einzelne Münzzustände. Zusätzlich prüft der Test die Koordinaten und Kachelnummern von 4.938 Münzsprites im SNES-Objektspeicher. Bei Port 2 bleiben Objekte in der ausgeblendeten Zeile 224 dabei außen vor. Die [Aufnahme in Frame 286](../out/kart95-snes/pairs/classic-shell-286.png) zeigt drei bereits gestartete Münzen. Für den Kamerawinkel prüft der Test die Register `$94` und `$96` ab dem zweiten durchgehenden Takt des Treffers sowie den um einen Frame gepufferten Wert ab dem dritten. Beim [Dreher in Frame 320](../out/kart95-snes/pairs/classic-shell-320.png) schwenkt die Kamera jetzt über die Lava. Bildpositionen der Kugel, Größe, Fahrersprite, Bodentextur und Kulisse sind noch nicht pixelgleich.

**Abgrenzung zu I05.** In den Messdateien bezeichnet `shell` intern das bewegliche Streckenobjekt. Die VRAM-Kacheln und die Palette in der ROM zeigen eine schwarze Kugel mit Gesicht. Die Grafik stammt in beiden Paketen aus dem jeweiligen komprimierten Block bei `0x60000`. Die stehenden Bananen stammen aus `0x40594`. Im Zweierduell schaltet der vorhandene Grünpanzer-Schalter auch die rollenden Kugeln, der Bananenschalter auch die platzierten Bananen. Das ist eine Zuordnung für die LANcade-Einstellungen. Der Treffer durch die Kugel liefert keinen Nachweis für abgeschossene Items. Die [Einzelwürfe](#i04-bis-i06--banane-und-panzer) haben eine separate Messreihe. Dreiergruppen, Treffer im Sprung, Abwehr, KI und weitere Anfahrtsrichtungen brauchen eigene Vergleiche.

## W01 bis W04, W08 und W09 · Koopa Beach 1

**Mirror-Kontrolle.** Für alle acht Eingabefolgen werden Anfangslage und Steuerung gespiegelt. Die Auswertung rechnet die simulierten Koordinaten zurück und vergleicht jeden der 5.680 Schritte mit der ursprünglichen Messung. Mit den [von der Konsole abgetasteten Tasten](../out/kart95-snes/water-mirror-pad-comparison.json) liegt der größte Positionsfehler unter 2 × 10⁻¹² Kartenpixeln. Übergänge und sichtbare Wolkenhöhen stimmen. Mit den [externen Eingaben](../out/kart95-snes/water-mirror-comparison.json) sank der größte Fehler in beiden Richtungen von 0,856 auf unter 2 × 10⁻¹² Kartenpixel. Mirror ist eine LANcade-Erweiterung, die gespiegelte Sollfahrt wird aus derselben ROM-Messung berechnet.

Classic, Zeitfahren, erster Fahrer, X 176, Y 272, null Münzen. Nach 160 Frames Gas entweder weiter Gas geben und nach rechts oder links lenken, geradeaus Gas geben oder ausrollen lassen. Die ersten beiden Zustandswechsel liegen in allen vier Fahrten in Frame 161 und 167. Auf den kurzen Sprung an der Wasseroberfläche folgt die langsame, lenkbare Fahrt im tiefen Wasser. Vor der Änderung begann die pauschale Rücksetzung in Frame 162 und endete in Frame 226.

| Eingabe | Ereignis in der ROM und im Spiel | Positionsfehler vorher Ø / max. | Positionsfehler jetzt Ø / max. | Erster abweichender Positionsframe jetzt |
|---|---|---:|---:|---:|
| Gas und rechts | Ufer in Frame 354, Rückkehr zur Bodenfahrt in 373 | 53,808 / 203,332 | 0 / 0 | keiner |
| Gas geradeaus | Lakitu übernimmt in Frame 426 | 88,307 / 257,012 | 0 / 0 | keiner |
| Gas loslassen | Lakitu übernimmt in Frame 426 | 58,591 / 121,706 | 0 / 0 | keiner |
| Gas und links | Lakitu übernimmt in Frame 426 | 56,140 / 157,731 | 0 / 0 | keiner |

Die Positionsfehler in Kartenpixeln gelten bis zum letzten Frame vor dem ersten Uferkontakt oder der Übernahme durch Lakitu. Vorher begann die Positionsabweichung in Frame 163. Die vollständigen vier Verläufe in `water-*.json` enthalten pro Frame Referenzposition, Geschwindigkeit, Terrain und Zustand sowie die simulierte Position, Geschwindigkeit und den Zustand.

Über alle 710 Frames jeder dieser vier Fahrten stimmen Position und Zustandswechsel in `water-comparison.json` überein. Nach gerader Anfahrt, Ausrollen und Linkslenken geben ROM und Spiel das Kart in Frame 681, 644 bzw. 615 frei. Zuvor endeten alle drei Bergungen in Frame 695. Auf Sparkle Oasis 2 wirkt ein unter Wasser ausgelöster Wandstoß bis zur Uferlandung nach. Der erste Bodenschritt in Frame 541 berechnet die Geschwindigkeit aus dem Bewegungsvektor neu. Eintrittsschwellen, Wassereffekte, Itemwirkung und KI-Reaktionen sind weiter offen.

### S04 und W02 · Eingabewechsel im tiefen Wasser

Vier zusätzliche Fahrten nach dem ersten Abgleich isolieren Änderungen während der Wasserfahrt. Bei tiefem Wasser verwendet die Drehung den vorigen Lenkbefehl. Die aktuelle Eingabe verändert bereits den Lenkeinschlag. Vor der Korrektur benutzte die Simulation für beides die neue Eingabe. Die ersten Vergleichswerte dieser vier Kontrollen stehen in `water-before-switches.json`.

| Eingabe über 710 Frames | Erster Positionsfehler vorher / jetzt | Ø vorher / jetzt | Max. vorher / jetzt | Max. mit abgetasteter Eingabe |
|---|---:|---:|---:|---:|
| 195 Gas, 515 Gas rechts | 200 / – | 0,75309 / 0 | 4,35210 / 0 | 0 |
| 223 Gas, 487 Gas links | 226 / 227 | 0,79871 / 0,40132 | 2,69219 / 0,85554 | 0 |
| 175 Gas, 71 rollen, 464 Gas | 178 / 178 | 0,04950 / 0,04950 | 0,06641 / 0,06641 | 0 |
| 179 Gas, 58 Gas links, 473 Gas rechts | 182 / – | 0,48483 / 0 | 2,56364 / 0 | 0 |

Die Hauptmessung in `water-comparison.json` verwendet dieselben externen Tastensignale in beiden Spielen. Bei Linkslenken in Frame 224 und Loslassen in Frame 176 blieb im gelesenen Controllerwort der ROM an Adresse `$0020` für einen Frame der vorangegangene Wert stehen. Die zweite Messung in `water-pad-comparison.json` verwendet ausschließlich die tatsächlich abgetasteten Tasten als Eingabe, ohne Werte der Kartbewegung zu übertragen. Die LAN-Steuerung verwirft keine Eingaben, um diese Verzögerung nachzustellen.

In allen acht Fahrten stimmen die Zustandswechsel bei beiden Eingabepfaden überein. Bei identisch abgetasteter Eingabe ist die Positionsabweichung in allen acht Fahrten null. Bei unterschiedlichem Controllerwort prüft der Test die externe Eingabe separat gegen einen Kartenpixel.

## S01, K06, W06 bis W10 · Start und Bergung auf beiden Paketen

Der [Streckenvergleich](Super-Kart-95-Streckenvergleich.md) zeigt alle 40 Starts mit je 720 Frames Gas im Zeitfahren. Der Test prüft die Startdaten aus dem Paket gegen die ROM und lässt beide Simulationen unabhängig fahren. Über die 28.800 Frames sank der mittlere Positionsfehler von 37,288 auf 0 Kartenpixel, das Maximum von 674,071 auf 0. Die Tests prüfen jeden Frame auf Position, Tempo und Ausrichtung sowie sämtliche 21 Bergungsanfänge und 15 Freigaben. Diese kurzen Geradeausfahrten decken keine kompletten Runden ab.

Die Simulation verwendet die letzte gültige Navigationszone, das Ziel und die Absetzrichtung der Strecke. Sie berechnet Wartezeit, Transport über beide Achsen, Drehung und Absenken. In allen 14 Fahrten mit abgeschlossener erster Bergung stimmen Beginn und Freigabe im selben Frame, Absetzrichtung und Position bis auf Rundungsreste überein. In Ghost Valley 1, 2 und 3 brechen auf der Startlinie der Testfahrt jeweils zwei benachbarte Randblöcke. Der Test prüft auch den gespiegelten Verlauf und den erneuten Aufbau bei einem Neustart.

Auch die Folgeabstürze auf Ghost Valley 3 und Frigid Mine 3 beginnen in Frame 720 bzw. 685 wie in der ROM. Für 6.237 Frames mit Wasser, Bergung oder abfliegendem Lakitu prüft `kart95-courses.mjs` die sichtbare Höhe der Wolke gegen die Sprite-Liste der Konsole. Bei der Bergung prüft der Test zusätzlich die physische Höhe und ab dem ersten Folgeframe den oberen Rand bzw. das Verschwinden des Fahrer-Sprites. Diese Werte stimmen in den geprüften Abläufen überein. Das Bild beim Eintritt kann noch die Federbewegung des vorherigen Bodenframes zeigen.

Auf Ghost Valley fällt das Kart hinter die Fahrbahn. Es verschwindet nach 15 Schritten, die Rückführung beginnt außerhalb des sichtbaren Ausschnitts. Bei der Darstellung berücksichtigt der Renderer die um einen Frame gepufferte Sprite-Liste. Die frühere doppelte Skalierung der Höhe beim Hochziehen ist entfernt. Pakete ohne gültige Zieldaten verwenden weiter eine vereinfachte Rücksetzung.

## B05 · Rampen und Zeitfahrkarten

Alle 40 Grundkarten stimmen in der Prüfsumme mit den 16.384 Kacheln ab `$7F:0000` beim Zeitfahrstart überein. Der Test kontrolliert zusätzlich jeden Bodentyp in beiden Fahrtrichtungen. Zeitfahren verwendet die Grundgrafik und Grundkollision ohne die aufgesetzten Rennfelder. Auf Rainbow Road entfällt damit die zusätzliche Rampe bei Zelle 48, 3. Im Rennen bleibt sie erhalten.

Auf Ghost Valley 3 prüfen 15 Fahrten zu je 756 Frames verschiedene Rollphasen vor dem Sprung und das Loslassen des Gases rund um den Absprung. Die ROM trennt bei `$80:B79E` die Geschwindigkeitsanteile im Winkel `$0E00`. Die Mindestgeschwindigkeit beträgt 736. Die zusätzlichen Messungen auf den Burgen korrigieren die frühere Deutung von 1024. Dieser Wert ist dort die Obergrenze. In der Luft bleibt der Nachkommaanteil der Beschleunigung erhalten. Bei durchgehendem Gas startet der Sprung in Frame 656, die Landung folgt in 677. Die frühere feste Flugzeit verursachte bis zu 12,036 Kartenpixel Positionsfehler auf der 720-Frame-Fahrt. Vor der Korrektur des Nachkommaanteils wichen 12 von 15 Rampenfahrten um bis zu 4,735 Kartenpixel ab. Jetzt stimmen in allen 15 Fahrten Position, Tempo, Absprung, Höhe, vertikales Tempo und Landung überein. Die Protokolle stehen in `ramp-before-fraction.json` und `ramp-comparison.json`.

## W05, W08 und B05 · Lavakontakt und Rückkehr

Zehn Zeitfahrten bei 100 cc mit Mario, darunter vier zusätzliche Kontrollfolgen, umfassen 4.751 Frames. Neun enden nach einem Sturz in Lava. Auf Bowser Castle 3 überquert das Kart zwei Rampen. Der erste Sprung dauert dort von Frame 307 bis 331, der zweite von 337 bis 360. Die vier schwebenden Blöcke bleiben im geprüften Zeitfahren auf Höhe 16. Diese Beobachtung gilt nur für diesen Modus.

| Strecke und Eingabe | Beginn / Freigabe vorher | ROM und korrigierte Simulation | Max. Positionsfehler vorher → jetzt in Kartenpixeln |
| --- | --- | --- | --- |
| Bowser Castle 2, Gas | 360 / 424 | 364 / 563 | 95,575 → 0 |
| Bowser Castle 2, Gas am Haken lösen | 360 / 424 | 364 / 563 | 197,910 → 0 |
| Bowser Castle 3, zwei Rampen | kein Fall | kein Fall | 57,170 → 0 |
| Bowser Castle 2, später Gas geben | 375 / 439 | 379 / 578 | 95,575 → 0 |
| Bowser Castle 2, vor der Kante rollen | 360 / 424 | 364 / 565 | 94,296 → 0 |
| Jungle Ruins 3, Außenkante | 165 / 229 | 165 / 310 | 111,384 → 0 |
| Jungle Ruins 3, Gas am Haken lösen | 165 / 229 | 165 / 310 | 73,536 → 0 |
| Jungle Ruins 3, innen | 181 / 245 | 181 / 371 | 136,095 → 0 |
| Jungle Ruins 3, kurz lenken | 165 / 229 | 165 / 310 | 111,308 → 0 |
| Jungle Ruins 3, früh lenken | 165 / 229 | 165 / 311 | 112,316 → 0 |

`lava-before.json` und `lava-comparison.json` enthalten die jeweiligen Messwerte. [Der Test](../tests/kart95-lava.mjs) prüft in jedem Schritt Position, Geschwindigkeit, Lenkrichtung, Höhe, Vertikaltempo und Übergänge. Zusätzlich vergleicht er Spritzerphasen und Wolkenhöhe mit den Sprite-Einträgen. Die Abweichung liegt unter 0,00000001 in den geprüften Größen. Die [zehn gespiegelten Fahrten](../out/kart95-snes/lava-mirror-comparison.json) auf Bowser Castle 2 und 3 sowie Jungle Ruins 3 ergeben bei umgekehrter Steuerung über alle 4.751 Schritte die gleichen Messwerte wie die normalen Läufe. Der größte Positionsfehler beträgt weniger als 4 × 10⁻¹² Kartenpixel. Die Tonbefehle für Abgrund und Lava sind im Paket enthalten. Der genaue Wiedergabezeitpunkt ist noch nicht akustisch abgeglichen.

## F02, F03, K01 und R02 · Wandkontakt, Dreher und Richtungswarnung

[16 weitere Fahrten](../tests/kart95-warning.mjs) mit Mario auf Mario Circuit 1 und Alpine Pass 1 umfassen 4.232 Frames. Bei einem Wandkontakt rotieren Kartrichtung und Körper auch während der acht Schritte mit festem Rückstoß weiter. Ein streifender Treffer lässt einen kleinen Restwinkel übrig. Nach langem Volleinschlag kann das Kart ausbrechen und bis zum Stillstand schleudern. In der Horizons-Fahrt `late` setzt der Dreher in Frame 283 ein. Das Kart steht ab Frame 320 und nimmt ab Frame 334 wieder Fahrt auf. Der größte Positionsfehler dieser Fahrt sank von 53,894 auf unter 0,00000001 Kartenpixel. In den 16 Fahrten stimmen Position, Tempo, Lenkrichtung, Bewegungsrichtung und Körperausrichtung in jedem Schritt.

Die spätere Kontrollfahrt `control-left` in Horizons deckte eine weitere Abweichung auf. Beim Rückstoß mit den Vektorkomponenten 265 und 195 ergab die bisherige Längenberechnung im Frame 119 Tempo 329 statt 328. Die Position wich ab Frame 128 im Mittel über die ganze Fahrt um 0,03645 und maximal um 0,21878 Kartenpixel ab. Die Simulation nähert die Länge nun über zwei benachbarte Tabellenwerte an. Derselbe Test sowie die danach hinzugefügte unabhängige Folge `check-rebound` in beiden Paketen bleiben unter 0,00000001 Kartenpixeln. Die Näherung ist für diese Vektoren geprüft. Die exakte interne Tabelle des DSP ist noch offen.

Die Warnung vergleicht die Fahrerpose mit der Richtung der Navigationszelle. Außerhalb der Route dient das letzte gültige Ziel als Bezug. Der Test übernimmt beim Start einmalig die Phase des ROM-Zählers für das Abtasten alle acht Frames. Im freien Spiel kann diese Phase je nach Startablauf abweichen. Bei der ersten Classic-Linkskurve wechselt die Warnung nun in Frame 127, 223 und 335, vorher in 127, 207 und 351. Der Test vergleicht den Warnzustand, die Position des Fahnenträgers und den Bildwechsel der Fahne in allen 16 Fahrten sowie den acht Wasserfahrten. Die beiden dokumentierten Unterschiede beim Abtasten der Eingaben im Wasser bleiben bestehen.

Auf Koopa Beach 1 mit 160 Frames Gas und anschließend Gas plus rechts beginnt die Warnung in Frame 472. Lakitu verlässt das Bild, bevor er zur Bergung zurückkehrt. Die Wolke wird in Frame 710 sichtbar, zuvor schon in Frame 674. Die gespiegelte Fahrt mit umgekehrtem Lenkeinschlag trifft dieselben Zeitpunkte. Die Protokolle stehen in `warning-comparison.json` und `water-pad-comparison.json`.

## K08 und B09 · Springende Fische

39 Fahrten auf Koopa Beach 1 und 2 sowie Evening Isles 1 und 2 umfassen 12.840 Frames. Die Simulation startet mit den vier Fischen des jeweiligen Streckenabschnitts und berechnet Bewegung, Höhe, Wechsel des Abschnitts und Treffer. Die Darstellung verwendet neun Größen mit je zwei Phasen aus dem jeweiligen Paket. Der Test vergleicht auch die Zustände des Zufallszahlengenerators. Alle zehn Treffer und 29 Fahrten ohne Treffer stimmen überein. Bei einem Treffer folgen acht Schritte Rückstoß und 56 Schritte Drehung.

Auf Evening Isles 2 begann der Treffer vorher in Frame 184 und endete in 222. Jetzt stimmen 188 und 252 mit der Konsole überein. Der mittlere Positionsfehler über 320 Frames sank von 11,808 auf 0, der größte von 42,631 auf 0. Bei um 24, 40 oder 65 Frames verzögertem Gasgeben entfallen frühere Fehlkontakte mit bis zu 87,199 Kartenpixeln Abweichung.

Vor der Korrektur des Abtastrhythmus stimmten bei gleicher externer Tastensequenz die Kartpositionen in 37 von 39 Fahrten überein. Bei 29 bzw. 93 Frames Startverzögerung auf Evening Isles 2 übernimmt das Spiel auf der Konsole den Tastendruck einen Frame später. Die erste Positionsdifferenz liegt in Frame 32 bzw. 96, der Mittelwert bei 1,221 bzw. 1,108 Kartenpixeln und das Maximum bei 2,582. Mit dem abgetasteten Controllerwort und jetzt auch mit den externen Tasten stimmen alle 39 Verläufe überein. Der größte gemessene Positionsfehler liegt unter 6 × 10⁻¹³ Kartenpixeln. Siehe `fish-comparison.json` und `fish-pad-comparison.json`.

## I01 und I02 · Fragezeichenfelder und Roulette

[24 Match-Race-Fahrten](../tests/kart95-panels.mjs) auf Donut Plains 1 und Sparkle Oasis 1 mit Mario und Luigi, 100 cc und je drei Münzen. Beide Controller fahren je 450 Frames. Für die 21.600 Fahrerzustände werden pro Fahrt die Startwerte des Zufallsgenerators und des aktiven Controllerports aus dem SNES übernommen. Die Items stammen von überfahrenen Feldern. Die Varianten umfassen versetztes Anfahren, Sprünge, automatischen Stopp, gehaltene und neu gedrückte Itemtaste.

| Aufnahme der 32 Items in den ersten 16 Fahrten | Mittlere Verspätung vorher | Maximum vorher | Mittel und Maximum jetzt |
| --- | ---: | ---: | ---: |
| Classic | 17,125 Frames | 33 Frames | 0 Frames |
| Horizons | 1,1875 Frames | 2 Frames | 0 Frames |

[Vorher](../out/kart95-snes/panels-before.json) und [nachher](../out/kart95-snes/panels-comparison.json). Entscheidend sind das Feld von 16 × 16 Kartenpixeln, die Bodenhöhe und die abwechselnde Prüfung der beiden Fahrer. Auch für Münzen zählt das 8 × 8 große Feld. Auf Donut Plains 1 gab es zuvor in Frame 90 eine vierte Münze, jetzt bleiben es wie auf dem SNES drei. In der Sprungkontrolle verhindern selbst 48/256 Pixel Resthöhe den Kontakt.

| Paket und Lauf | Aufnahme P1 / P2 | Blinken ab | Bereit ab |
| --- | --- | --- | --- |
| Classic `both` | 127 / 116 | 349 / 322 | 414 / 387 |
| Classic `stop` | 127 / 116 | 157 / 162 | 222 / 227 |
| Horizons `both` | 130 / 139 | 328 / 341 | 393 / 406 |
| Horizons `stop` | 130 / 139 | 148 / 161 | 213 / 226 |

In diesen Fahrten stimmen Aufnahme, Feldverbrauch, Zufallszustand, Auswahl, Zähler, Anzeige, Münzen, Tempo und Position in jedem Schritt innerhalb der Testgrenzen. Das SNES übernimmt den Anzeigepuffer (`$0C26` bzw. `$0CA6`) abwechselnd für die beiden Fahrer. Der ausgewählte Puffer erscheint im Folgeframe. Das ergibt je nach Phase einen oder zwei Frames Versatz. In [Frame 134](../out/kart95-snes/pairs/classic-1-134.png) erscheint die intern in Frame 132 gewählte Banane. Nach dem Blinkzähler von 64 folgt noch der Nullschritt. Ein Einsatz ist erst im Schritt nach der Freigabe möglich.

Für die Prüfung der sichtbaren Symbole werden zusätzlich die 16 × 14 Pixel im Inneren beider SNES-Itemfenster aus jedem ausgegebenen Bild gelesen. Die Prüfsummen stabiler Symbole dienen der Erkennung. Die anfangs angenommene feste Verzögerung von zwei Frames führte bei 24 von 14.400 Fensterbildern zum falschen Blinkzustand. Die acht zusätzlichen Fahrten `window-0` bis `window-3` variieren den Tastendruck über alle vier Frames des Gewinnsymbols. Sie zeigten weitere 64 von 7.200 abweichenden Fensterbildern. Mit abwechselnder Übernahme stimmt die Symbolkennung in allen 21.600 Fällen. Die Prüfung umfasst die Identität des Symbols und den Zeitpunkt, nicht die grafische Gleichheit mit dem Browser. Für die zusätzlichen acht Fahrten gibt es keine Messung vor der Korrektur der Feldaufnahme. Alle 48 Aufnahmen treffen jetzt den Referenzframe.

Der neue Import erfasst auch Felder der Grundkarte und verwendet die vier Originalgrafiken für verbrauchte Felder. Er enthält 394 Felder in Classic und 763 in Horizons, darunter 143 bisher fehlende Felder der vier Horizons-Arenen. Die Zählung belegt die Erfassung. Das Wiederauffüllen der Arenen, die Reihenfolge bei Konkurrenz um dasselbe Feld, GP und KI bleiben offen. Bei mehr als zwei Fahrern arbeitet die Erweiterung mit zwei abwechselnden Gruppen. Die freie Itemauswahl hat eigene Gewichte.

## I03 · Turbo-Pilz

[22 Messfahrten](../tests/kart95-mushroom.mjs) mit 6.370 Fahrerframes auf denselben Strecken. Vier verfrühte Eingaben bleiben wirkungslos, 18 lösen den Pilz aus. In Classic scheitert der Einsatz in Frame 221 und 222, in Frame 223 gelingt er. Bei der Horizons-Pilzfahrt liegen die entsprechenden Frames bei 230, 231 und 232. Der Pilz setzt den Zähler auf 32, im ersten Schritt stehen noch 31. Die Beschleunigung steigt um 50 interne Einheiten, der letzte Impuls wirkt im Folgeschritt. Beim schnellen Wandtreffer bleibt der Schub im Kontaktframe erhalten und endet im nächsten Schritt.

| Lauf | Erster Positionsfehler vorher | Mittel vorher in Kartenpixeln | Maximum vorher in Kartenpixeln | Schub ab / erster Schritt ohne Schub jetzt |
| --- | ---: | ---: | ---: | --- |
| Classic `first-ready` | 246 | 0,47045 | 14,50000 | 223 / 254 |
| Classic `brake` | 247 | 13,29817 | 185,89063 | 245 / 276 |
| Horizons `brake` | 247 | 13,40036 | 187,25000 | 245 / 276 |
| Classic `wall` | 240 | 0,52565 | 13,39088 | 223 / 251 |
| Horizons `wall` | 244 | 1,68315 | 19,40660 | 232 / 246 |

[Vorher](../out/kart95-snes/mushroom-before.json) wurde nach der Roulette-Korrektur gemessen. Die vier zusätzlichen Kontrollfahrten `check-left` und `check-gas` haben nur [Nachherwerte](../out/kart95-snes/mushroom-comparison.json). In allen 22 Läufen bleibt der maximale Positionsfehler unter 0,00000001 Kartenpixeln. Kein abweichender Frame bei den geprüften Itemzuständen, Zählern, Münzen, Tempo, Richtung, Bewegungsvektoren und ganzzahligen Kraftwerten. Weitere Fahrerprofile, Sprünge mit Schub und gleichzeitige Treffer bleiben offen.

## V01 und F07 · Bodenprojektion und Originalschub

Der [Kameratest](../tests/kart95-camera.mjs) spielt 37 Zeitfahrten in Classic und 31 in Horizons mit Mario auf 100 cc. Die 36.976 Eingabeschritte enthalten alle 40 Starts, Sprung, Drift, Gegenlenken, Kollision, Fahrt ins Wasser, Lava und Absturz. 4.282 Frames liegen in den drei Bergungszuständen. Weitere 68 Läufe prüfen Mirror anhand gespiegelter Eingaben und Sollwerte.

Die ROM liefert pro Frame die Drehmitte aus `$58/$5E`, den Versatz aus `$4C/$52`, die Richtung aus `$94` und die vier Tabellenzeiger ab `$0644`. Die [Kamera](../app/public/kart95/camera.js) berechnet die Tabellen aus zwei Reihen von jeweils 96 Maßstäben und einer ganzzahligen Kosinusfunktion. Beide im Emulator ausgelesenen Speicherbereiche von `$7E:4000` bis `$7E:FFFF` stimmen in allen 24.576 Koeffizienten mit der Berechnung überein. Die Kamera speichert die Position nach der Bewegung und den Winkel vor dem Einlenken. Bei der Anzeige kommt ein weiterer Frame Versatz hinzu. Während Lakitu das Kart bewegt, liest die Kamera die Position vor dem Transport. Eine Übernahme von Referenzpositionen während der Fahrt findet nicht statt.

| Bodenprojektion bei identischen Eingaben | Mittlere Abweichung in Kartenpixeln | Maximum |
| --- | ---: | ---: |
| Frühere Simulation und alte Perspektive | 7,10408 | 206,26118 |
| Korrigierte Simulation und alte Perspektive | 4,92247 | 75,34114 |
| Korrigierte Simulation und neue SNES-Projektion | 0 | 0 |

Die [Einzelwerte](../out/kart95-snes/camera-report.md) umfassen je Fahrt die erste Positionsabweichung sowie die Projektionsfehler. Der Test berechnet die Erwartung direkt aus den vier Speicheradressen, den Tabellen der ROM und den Registern. Er prüft die Spalten 16, 128 und 240 in den Zeilen 30, 36, 47, 63, 80, 93, 100 und 107. Das sind 887.424 Bodenpunkte für die 68 direkten Vergleiche. Zeile 24 wird zusätzlich geprüft. Der frühere Renderer zeigte dort noch Himmel. Die Vorherwerte beruhen auf einem separaten Lauf mit der früheren Simulationslogik und der Projektionsformel für die Standardansicht. Die Werte beschreiben die Abbildung von SNES-Bildpunkten auf die Karte vor Texturfilterung. Die tatsächlichen Bildunterschiede stehen im nächsten Abschnitt.

### Ursachen der Abweichungen

- In 21 der 68 Fahrten wich auch die frühere Kartposition ab. Im Lauf `circle` kam der erste Fehler in Frame 521. Beim [Aufsetzen auf Gras](../out/kart95-snes/pairs/classic-camera-519.png) gilt die Haftung des Absprungbodens noch einen Schritt. In Frame 520 beträgt das Tempo 703 statt zuvor 685. Beim [Aufprall](../out/kart95-snes/pairs/classic-camera-557.png) und der anschließenden Freigabe bleibt der Lenkeinschlag bei gehaltener Schultertaste bei −2816. Zuvor setzte ihn die Simulation auf −2453 zurück.
- Beim Sprung aus dem Stand kann der Fahrer auch unter Tempo 128 den vollen Lenkeinschlag aufbauen. In `charge-L73` ergibt das in Frame 2 einen Einschlag von −272 statt −136. Die Position war vorher ab Frame 4 falsch.
- Die ROM zählt bei gehaltenem Gas, Lenken und Schultertaste in `$CA` die Ladung. Die Routinen bei `$80:B3CA` und `$80:A6B1` erhöhen sie an gewöhnlichen Bodenframes zweimal. Während des Sprungs und der Aufprallsperre entfällt ein Teil der Schritte. Bei der Anfahrt aus dem Stand reichen 72 Frames noch nicht. In [Frame 73](../out/kart95-snes/pairs/classic-camera-73.png) erreicht der Zähler 128. Beim Loslassen in [Frame 74](../out/kart95-snes/pairs/classic-camera-74.png) wechselt der Zustand auf 18 und der Timer von 48 auf 47. Der Originalschub setzt die Beschleunigung auf zwei Einheiten pro Frame. Das kann bei geringem Tempo schwächer als normales Gas sein. In Frame 121 läuft der Timer aus, die letzte Kraft bleibt noch für die folgende Geschwindigkeitsberechnung stehen.
- Die 16 Kontrollläufe mit 72, 73, 74 und 90 Frames prüfen beide Richtungen und Pakete. Hinzu kommen vier Varianten nach einer Kollision mit 78, 79, 80 und 85 Frames gehaltener Schultertaste. Der Test vergleicht Tempo, Lenkeinschlag, Kraft, Ladung, Bereitschaft und aktiven Timer. Ein [Funktionstest](../tests/kart95-worlds.test.mjs) prüft den Übergang zum zusätzlichen blauen Turbo. Ein aktiver Zusatzschub hat Vorrang. Die Zeit beider Schübe wird nicht addiert.

Offen bleiben insbesondere andere Fahrerprofile, Höchstgeschwindigkeit während des Schubs, längere Drifts mit Richtungswechsel, Feder und Itemtreffer, Kameraführung beim Zieleinlauf und die Originalprojektion aller bewegten Objekte. Für Objekte berechnet der Renderer die Position auf den tatsächlich gezeichneten Bodenzeilen, die Größe folgt weiterhin der Entfernung.

## I04 bis I06 · Banane und Panzer

Der [Eingaberekorder](../build/kart95-snes.py) fährt ohne Eingriffe in die Konsole das Zweierduell bei 100 cc auf Donut Plains 1 und Sparkle Oasis 1. Mario nimmt ein echtes Itemfeld auf und stoppt die Auswahl mit A. Luigi bleibt am Start. Die Startverzögerungen betragen für Grün, Banane und Rot in Classic 4, 8 und 20 Frames, in Horizons 6, 10 und 0. Die Aufnahme umfasst Stand, Anfahrt, Links- und Rechtskurve sowie Abbremsen in der Kurve. Jede Variante kommt mit beiden Wurfrichtungen für Banane und Grün sowie mit Rot vor. Beim Auslösen bleibt A drei Frames gedrückt. Die Zuordnung der Eingaben ist für Banane vorwärts ↑+A, Banane ablegen A, Grün vorwärts A, Grün ablegen ↓+A und Rot A. Im Spiel entsprechen E und Q der Vorwärts- und Ablagefunktion.

Der [Abgleich](../tests/kart95-projectiles.mjs) prüft in 50 Fahrten 27.330 Frames mit beiden Karts. Er vergleicht Position, Geschwindigkeit, Bewegungskomponenten und Münzen beider Fahrer sowie Lenk-, Bewegungs- und Blickwinkel des Werfers. Ab dem Wurf prüft er zusätzlich den Zustand des Itemfachs, das Vorhandensein des Objekts, seine drei Ortskoordinaten und drei Geschwindigkeitskomponenten. 50 weitere Läufe spiegeln dieselben ROM-Referenzen mit vertauschten Lenktasten. Die Toleranz von 10⁻⁸ liegt deutlich unter einem 1/256-Kartenpixel. Der größte gemessene räumliche Restfehler liegt unter 2 × 10⁻¹³ Kartenpixeln.

| Item | Fahrten ohne Mirror | Objektframes ROM | Mittel vorher | Maximum vorher | Fehlend / überzählig vorher | Mittel / Maximum jetzt | Fehlend / überzählig jetzt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grün | 20 | 3.837 | 42,23622 | 888,74181 | 627 / 340 | 0 / 0 | 0 / 0 |
| Banane | 20 | 3.693 | 62,77457 | 384,08208 | 220 / 861 | 0 / 0 | 0 / 0 |
| Rot | 10 | 1.397 | 49,09040 | 220,02057 | 1.150 / 0 | 0 / 0 | 0 / 0 |

Die Abstände in Kartenpixeln beziehen sich nur auf Frames mit einem Objekt in beiden Fassungen. Die frühere Anzeigehöhe der Banane war eine reine Zeichenanimation. Für die damalige Simulation zählt daher die Bodenhöhe. Die [Einzelwerte](../out/kart95-snes/projectile-report.md) enthalten den ersten abweichenden Schritt und auch Mirror. Der [Vorherstand](../out/kart95-snes/projectile-baseline.json) stammt aus dem Lauf vor den Änderungen. Die [aktuellen Rohwerte](../out/kart95-snes/projectile-comparison.json) werden mit jedem Vergleich erneuert.

- **Start und Ablage**. Die ersten vier Frames übernehmen die ganze Kartenposition des Karts und behalten die Bruchteile des Objekts. Richtung und Tempo stammen aus dem eintretenden Fahrzustand. Beim Ablegen liegt der Gegenstand acht Kartenpixel hinter dem Kart. Früher wartete das Spiel bis zum Loslassen. Das Halten zur Abwehr bleibt bei eigener Item-Mischung erhalten.
- **Banane**. Die geworfene Banane landet in Schritt 84. Bei der gebremsten Kurvenfahrt bleibt sie in Classic liegen. In Horizons trifft sie nach der Landung auf Feldtyp 34 und fliegt aus dem Spiel. Siehe [Classic](../out/kart95-snes/pairs/classic-banana-turn-85.png) und [Horizons](../out/kart95-snes/pairs/horizons-banana-turn-85.png).
- **Grün**. Im Stand folgt auf den ersten Wandkontakt in Schritt 80 in Classic beziehungsweise 75 in Horizons eine Rückkehr zum Werfer. Der Treffer erfolgt in Schritt 166 beziehungsweise 155. Der seitliche Rückstoß beginnt mit dem Treffer, die drei vorhandenen Münzen gehen im nächsten Schritt verloren. Die Reihe erfasst fünf Eigentreffer, darunter einen schrägen nach mehreren Reflexionen. [Rückflug](../out/kart95-snes/pairs/classic-green-rest-150.png) und [Trefferfolge](../out/kart95-snes/pairs/classic-green-rest-182.png).
- **Rot**. Auch der zurückliegende Gegner ist im Zweierduell ein Ziel. Nach acht geraden Schritten beginnt die [Kurve](../out/kart95-snes/pairs/classic-red-rest-22.png). Beide Würfe aus dem Stand treffen in Schritt 142. Insgesamt sechs Treffer auf Luigi, zwei Wandkontakte mit Zerstörung und zwei Ausflüge über den Streckenrand.
- **Bremsen und Wandkontakt**. Bei der gebremsten Kurve wich vorher der Bewegungsvektor 158 Schritte vor dem Wurf ab. Bremsen allein baut keinen zusätzlichen Schlupf auf. Beim Ausrollen nach einem harten Wandkontakt bleibt die Rückstoßrichtung bis fast zum Stillstand erhalten. Der vorherige Fehler in Horizons trat bei der linken Kurve in Schritt 44 und beim geraden Ausrollen in Schritt 75 auf.

Die Treffer auf abgelegte Items folgen im nächsten Abschnitt. Offen bleiben Abwehr und Kollision mehrerer Items, bewegte Panzer gegen springende Karts, zerbrechliche Blöcke, weitere Klassen und Fahrer sowie die genaue Lebensdauer über die 240 beobachteten Wurfschritte hinaus. Die Begrenzung auf 1.800 Schritte ist vorläufig. Dreier-Items, KI und die Zielwahl im größeren Feld sind separat zu prüfen. Die Darstellung verwendet die zwei Panzerposen und die Banane aus dem jeweiligen Paket in acht Entfernungsstufen. Bei der Projektion fliegender Objekte bleiben Bildunterschiede erkennbar.

## I04 und I05 · Treffer auf abgelegte Items

In 164 Zweierduellen bei 100 cc nimmt das zweite Kart auf Donut Plains 1 und Sparkle Oasis 1 ein Item auf, wechselt die Spur, legt es ab und fährt weiter. Das erste Kart folgt mit unterschiedlichen Gas-, Brems-, Lenk- und Sprungbefehlen. In der [Messreihe](../tests/kart95-traps.mjs) ist Schritt 1 die erste Gaseingabe des auffahrenden Karts. Die Eingaben beginnen bei demselben Starttakt der Konsole. Die Ladezeit der Fahrer kann sich um einen Frame unterscheiden.

Die **104.228 Konsolenframes** umfassen 79 Bananentreffer, 79 Treffer auf liegende Grünpanzer und sechs knappe Vorbeifahrten. Die Simulation wurde zusätzlich mit gespiegelter Fahrtrichtung und vertauschten Lenktasten geprüft. Es gibt 40 gesonderte Kontrollfahrten. Die Konsole fährt ausschließlich in Normalrichtung. Für alle vier Fahrprofile liegen unabhängige Messdaten vor.

| Profil des ersten Karts | Fahrten je Richtung | ROM-Frames | Kontakte | Vorbeifahrten |
| --- | ---: | ---: | ---: | ---: |
| Allround | 68 | 42.500 | 62 | 6 |
| Leicht | 32 | 20.000 | 32 | 0 |
| Schwer | 32 | 21.728 | 32 | 0 |
| Wendig | 32 | 20.000 | 32 | 0 |

Gemessen wurden beide Kartpositionen, die drei Orts- und Geschwindigkeitskomponenten des Items, Treffer und Verschwinden. Beim auffahrenden Fahrer wurden außerdem Geschwindigkeit, Fahrtrichtung, Bewegungsrichtung, sichtbare Ausrichtung, Lenkeinschlag, Bewegungsvektor, Beschleunigung, Sprunghöhe, Münzen, Phase des Itemfachs, Kamera und Drehzustand verglichen. Die Kamera und die Phase des Itemfachs werden ab der ersten Gaseingabe verglichen. Alle geprüften Felder stimmen bei einer numerischen Toleranz von 10⁻⁸ überein. Der größte Positionsfehler liegt unter 10⁻¹² Kartenpixeln. Pro Kontakt erhält der andere Spieler genau einen Treffer in der LANcade-Wertung.

| Erste 52 Fahrten ohne Spiegelung | Positionsfehler vorher im Mittel | Maximum vorher | Mittel und Maximum jetzt | Erkannte Treffer vorher / jetzt |
| --- | ---: | ---: | ---: | ---: |
| Banane | 9,48991 | 99,01089 | 0 | 21 / 23 |
| Liegender Grünpanzer | 1,92235 | 186,25781 | 0 | 21 / 23 |

Die Abstände gelten für sämtliche Frames einschließlich Anfahrt. Die [Einzelwerte](../out/kart95-snes/traps-report.md) zeigen auch den ersten abweichenden Schritt und alle Kontrollen. Nur die ersten 52 Fahrten und deren Spiegelungen wurden vor der Korrektur aufgenommen. Der [Vorherstand](../out/kart95-snes/traps-before.json) bleibt getrennt vom [aktuellen Vergleich](../out/kart95-snes/traps-comparison.json).

**Was sich beim Fahren ändert**

- Eine [Banane](../out/kart95-snes/pairs/classic-banana-gas-201.png) lässt das Kart zunächst weitergleiten. Es kann dabei noch lenken. Die Routine bei $80:B443 begrenzt den ganzzahligen Anteil des Tempos auf 768 und berücksichtigt die bisherige Neigung. Die Rotation läuft mindestens 60 Schritte. Bei weniger als 256 Tempoeinheiten wartet die Routine anschließend auf den Nulldurchgang. Nach weiteren 28 gesperrten Schritten kann der Fahrer wieder beschleunigen.
- Ein [liegender Grünpanzer](../out/kart95-snes/pairs/classic-parked-gas-201.png) setzt den Bewegungsvektor auf null. Die Kameradrehung hängt von der Taktphase ab. Nach dem Dreher entfällt der anfängliche Winkelversatz von 192 Einheiten. Das unterscheidet den Treffer von einem bewegten Panzer.
- Beim Geradeausfahren in Classic liegt der Kontakt in beiden Fällen in Schritt 177. Die drei Münzen gehen in Schritt 178 verloren. Das getroffene Item fliegt aus dem Spiel und verschwindet in Schritt 241. Unter Dauergas fährt das Kart nach der Banane in Schritt 285 und nach dem Grünpanzer in Schritt 278 wieder an. In Horizons liegen diese Ereignisse jeweils zwei Schritte früher.
- Ein niedriger Sprung schützt nicht zuverlässig. In den Sprungläufen mit dem Allround-Profil gehen die Münzen bereits in der Luft verloren. Der Dreher beginnt erst nach der Landung in Schritt 192. Das unterscheidet sich von der früheren pauschalen Unverwundbarkeit während des Sprungs.

**Grenzen der Messung**. Ein zusätzlicher Funktionstest prüft vorplatzierte und abgelegte Bananen, Stern, Geist, Schutz und Feder. Für diese Kombinationen fehlen unabhängige Konsolenfahrten. Weitere offene Fälle sind Treffer bei starkem Schlupf, gleichzeitiger Kartkontakt, mehrere Fallen, Beschuss einer Falle, andere Klassen, KI, Arena und die exakte Spriteprojektion. Im Bildvergleich bleiben Unterschiede bei den Münzen, Schatten und Bodeneffekten sichtbar.

## I07 · Feder, Bande und Absturz

Der [Federvergleich](../tests/kart95-feather.mjs) umfasst 56 Zweierduelle mit Mario gegen einen stehenden Luigi bei 100 cc. Die ROM-Fahrten enthalten 25.024 Frames ab dem gemeinsamen Startzustand. Die Feder stammt in allen Fällen von einem Itemfeld. Nur Starttakt, Zufallszustand und Abfragephase der Felder werden zu Beginn abgeglichen. Der Test wiederholt dieselben 56 Läufe zusätzlich mit gespiegelter Strecke und vertauschten Lenkrichtungen. Der Mirror-Vergleich verwendet die gespiegelten Messwerte der normalen ROM-Fahrt.

| Strecke | Fahrten mit Vorherwert | Frames | Mittel vorher | Maximum vorher | Mittel jetzt | Maximum jetzt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ghost Valley 1 | 25 | 13.296 | 20,61258 | 202,01172 | < 5 × 10⁻¹⁴ | < 1,2 × 10⁻¹² |
| Sparkle Oasis 1 | 25 | 9.391 | 1,45271 | 74,03225 | < 4 × 10⁻¹⁴ | < 7 × 10⁻¹³ |

Die Abstände in Kartenpixeln enthalten Anfahrt, Sprung und Nachlauf. Die Höhe wich im [Vorherstand](../out/kart95-snes/feather-before.json) bereits beim Auslösen ab. Dazu kam die fortlaufende Beschleunigung im Flug. In den [Einzelwerten](../out/kart95-snes/feather-report.md) sind die sechs später ergänzten Kontrollfahrten mit einer bereits vor dem Absprung gehaltenen Lenktaste als `held` gekennzeichnet. Die [aktuellen Werte](../out/kart95-snes/feather-comparison.json) zeigen bei keiner der 112 Fahrten eine Abweichung oberhalb der Rechentoleranz von 10⁻⁸. Der Vergleich prüft Position, Geschwindigkeit, Bewegungskomponenten, Beschleunigung, Lenkeinschlag, Fahrzeug-, Bewegungs- und Blickwinkel, Münzen, Itemphase, Sprung, Fall, Höhe und Vertikalgeschwindigkeit.

- Schritt 1 ist der Tastendruck. Die Feder setzt die Höhe auf 1/256 und den vertikalen Impuls auf 480/256 Kartenpixel pro Schritt. Danach sinkt der Impuls um 26/256 je Schritt. Am Scheitel in Schritt 19 beträgt die Höhe 4195/256 Kartenpixel. Nach 36 Flugschritten setzt das Kart in Schritt 37 auf. Der bisherige Timer stand auf 48. Die ganzzahlige Beschleunigung entfällt im Flug, ihr Bruchteil bleibt erhalten.
- Die vorherige Lenkeingabe oder bei Geradeausfahrt ein Bit des Spieltakts bestimmt die Drehrichtung. Während sich die Figur dreht, lässt sich die Fahrtrichtung weiter steuern. Die Kamera folgt ihr. Die Höhe der Spriteliste stimmt in 2.016 Stichproben überein. Das Bild verwendet die vorhergehende Liste. [Ghost Valley am Scheitel](../out/kart95-snes/pairs/classic-feather-19.png) und [Sparkle Oasis im Sinkflug](../out/kart95-snes/pairs/horizons-feather-32.png) zeigen beide Ansichten. Der Nahzoom begrenzt die sichtbare Höhe, damit die Figur im Bild bleibt.
- Die Kollision verwendet die vorherige Höhe. Ab vier Kartenpixeln kann das Kart über die Bande. Beim Absprung direkt davor unterbricht ein Abpraller auch die Drehung. In `edge-44` kehrt die Y-Komponente beim Aufsetzen von −425 auf +425 um und sinkt im nächsten Schritt auf +212. In `edge-45` landet das Kart in der Randkachel und bewegt sich während der ersten Fallphase noch weiter.
- Bei zehn Abstürzen beginnt der Fall in Schritt 38. Die Leere reicht über den Kartenrand hinaus. Auch die Landung bei negativen Y-Koordinaten führt zur [Bergung über dem Abgrund](../out/kart95-snes/pairs/classic-feather-320.png). Lakitu setzt das Kart je nach Fallpunkt zwischen Schritt 327 und 358 ab. Die Lenkung reagiert dann bereits, die zwei Münzen werden zwei Schritte später abgezogen.

Weitere Fahrerprofile und Klassen, ein Absprung im Drift, das Überspringen anderer Karts, Projektiltreffer, Abkürzungen mit Kontrollpunkten sowie die Landung in Wasser oder Lava sind noch offen. Die Spriteliste belegt die vertikale Position. Blickwinkel der gezeichneten Einzelbilder, Schatten, Kulisse, Ton und sämtliche Zoomstufen sind damit nicht vollständig abgeglichen.

## I08 · Stern und Rammen

Der [Sterntest](../tests/kart95-star.mjs) fährt die zweite Arena je Paket mit Mario gegen einen stehenden Luigi im Battle-Modus. Der Start beider Spieler folgt für alle acht Arenen den jeweiligen ROM-Tabellen. Für größere Felder und Bots bleibt die bisherige Aufstellung aktiv. Der Test gleicht Spieltakt, Zufallszustand und Abfragephasen am Start ab. Die ROM erhält ausschließlich Controller-Eingaben. In der Simulation werden während der Fahrt keine Positionen aus der ROM eingesetzt.

Nach 98 Schritten Warten in Classic bzw. 32 in Horizons folgen 94 Schritte Gas, 186 Bremse und 20 ohne Eingabe. In Schritt 145 ab Gasbeginn wird die Itemtaste kurz gedrückt. Die drei Fahrten mit `control-` warten vor dem Gasgeben 14 bzw. acht Schritte länger. Schritt 1 der nachfolgenden Messung ist das Auslösen des Sterns. Die [Einzelwerte](../out/kart95-snes/star-report.md) umfassen 23 Fahrten in Classic und 24 in Horizons, darunter die nachträglichen Kontrollen `check-brake`, `check-end`, `check-hit` sowie `limit` in Horizons. In 28.599 Konsolenframes beider Pakete gab es zwölf Rammstöße und zwölf beobachtete Schutzenden. 47 zusätzliche Mirror-Kontrollen vergleichen mit den gespiegelten ROM-Werten.

Für die ersten 40 Fahrten liegen [Vorherwerte](../out/kart95-snes/star-before.json) mit angeglichenen Startplätzen vor. Angegeben sind Mittel und Maximum des Positionsfehlers beider Karts in Kartenpixeln einschließlich Anfahrt. Die ersten beiden Messspalten verwenden dieselben externen Tastensequenzen. Die letzte Spalte verwendet die tatsächlich vom Spiel eingelesenen Tasten.

| Paket | Frames | Vorher extern | Jetzt extern | Jetzt nach Abtastung |
|---|---:|---:|---:|---:|
| Classic | 12.752 | 34,13767 / 464,05078 | 0,01624 / 3,26260 | < 10⁻¹² / < 10⁻¹² |
| Horizons | 11.414 | 32,24628 / 322,92578 | < 10⁻¹² / < 10⁻¹² | < 10⁻¹² / < 10⁻¹² |

**Abweichung bei der Eingabe.** Bei [identischen externen Eingaben](../out/kart95-snes/star-external.json) stimmen 44 der 47 Fahrten überein. In Classic übernimmt das Original in `spin-left` und `spin-right` in Schritt 46 sowie in `hit-brake` in Schritt 38 noch einmal Gas. LANcade bremst sofort. Der Unterschied beträgt +2 gegenüber −32 bei der Beschleunigung. Die drei Mirror-Wiederholungen zeigen den gleichen Effekt. 20 weitere Unterschiede bei der Itemtaste während der Auswahl haben keine Auswirkung. Der Test meldet diese Fälle ausdrücklich. Es gibt keine pauschale Eingabeverzögerung.

Mit den [eingelesenen Tasten aus WRAM $20](../out/kart95-snes/star-comparison.json) bleiben in allen 94 Fahrten die geprüften Werte innerhalb von 10⁻⁸. Das umfasst Position, Bewegungsvektor, Geschwindigkeit, Beschleunigung, Einschlag, Fahrzeug-, Bewegungs-, Blick- und Kamerawinkel, Itemphase, Schutz, Restzeit und Dreher.

- Zuvor beschleunigte der Stern selbst im Stand und der Zähler begann bei 511. Jetzt startet er bei 512. Ohne Gas gilt −8, mit Bremse −32. Mit Gas gilt unter 768 der Wert +32, danach +2 bis 1312, dann −32. Beim [Grenztest in Horizons](../out/kart95-snes/pairs/horizons-star-limit-297.png) sinkt das Tempo von 1312 in Schritt 297 auf 1280 in Schritt 298. Grundlage ist die Routine bei `$80:A606`.
- Auf normalem Boden ist Schritt 513 der erste ohne Schutz. Bei Bodenwerten ab `$52` zählt die Routine bei `$80:EA10` zusätzlich herunter. Beim [Wandkontakt](../out/kart95-snes/pairs/horizons-star-wall-66.png) kann der Schutz früher enden. Im Fall `expire` endet er in Classic in Schritt 512 und in Horizons in Schritt 511.
- Beim [Rammen in Classic](../out/kart95-snes/pairs/classic-star-hit-48.png) trifft Mario in Schritt 39 mit Tempo 794 und fällt auf 395 zurück. Luigi wird aus dem Stand auf 825 gestoßen und dreht sich sofort. Der Test prüft auch, dass jeder Stoß nur einmal gewertet wird.
- Jede Strecke liefert die acht Originalpaletten ihres Pakets. Der Bildtest prüft alle acht Farbphasen an Helm und Oberkörper in beiden Paketen, einschließlich der um einen Schritt versetzten Darstellung. Die [erste Bildprobe](../out/kart95-snes/pairs/classic-star-still-2.png) zeigt den Effekt. Gastfahrer behalten ihren bisherigen Farbeffekt.

Ein zusätzlicher Funktionstest prüft vier Fahrerprofile, vier Klassen einschließlich 200 cc, drei Untergründe und Schutz gegen Treffer und Blooper. Offen bleiben ROM-Vergleiche mit beweglichen Zielen, dem Zusammenstoß zweier geschützter Karts, weiteren Profilen, anderen Items und der KI. Die Arena wertet weiterhin Treffer über 90 Sekunden. Die Ballonregeln des Originals sind damit nicht geprüft.

### I08 und V05 · Sternmusik in der Arena

Der [Musiktest](../tests/kart95-star-audio.mjs) beginnt in der zweiten Arena beider Pakete mit Mario und Luigi. Der [ROM-Rekorder](../build/kart95-snes.py) fährt nur mit den beiden Controllern, liest die Musikbefehle in `$0E18` und die Warteschlange in `$0E0C` und nimmt den Stereoton auf. Die gespeicherten Zustände des Audioprozessors liefern außerdem Port 0 und die Sequenzadresse in `$40`. Die Simulation erhält die **externen** Eingaben ab Fahrtbeginn. In Classic unterscheiden sich elf Tastenabfragen von den am Controller ausgegebenen Werten. Bei diesen Fahrten hat das keine messbare Folge für die Position, die Schutzdauer oder den Musikwechsel.

| Versuch | Aktivierung ab Ende der Anfahrt | Erster Schritt mit Arenamusik-Befehl |
|---|---|---:|
| `mario` und `luigi` | Nur Spieler 1 bzw. nur Spieler 2 in Schritt 1 | 513 |
| `together` | Beide in Schritt 1 | 513 |
| `relay` | Spieler 1 in Schritt 1, Spieler 2 in Schritt 100 | 612 |
| `reverse` | Spieler 2 in Schritt 1, Spieler 1 in Schritt 75 | 587 |
| `late` | Spieler 1 in Schritt 1, Spieler 2 in Schritt 493 | 1005 |

Bei den Doppelfahrten warten beide vor dem Gasgeben 90 Schritte in Classic und 14 in Horizons. Mario lenkt in den Schritten 16 bis 85 nach links bzw. rechts, bremst ab Schritt 85 bzw. 77 und sammelt dabei ein anderes Feld ein als Luigi. Luigi startet 21 bzw. vier Schritte nach Mario. Beide tippen in Schritt 145 die Itemtaste an und stehen vor der Aktivierung. Die Läufe mit einander ablösenden Sternen prüfen auch den Fall, dass der zuerst geschützte Fahrer seinen Schutz verliert und die Musik weiterläuft.

| Messwert | Classic | Horizons |
|---|---:|---:|
| Konsolenframes einschließlich längerem Nachlauf | 7.087 | 6.717 |
| Schritte mit falschem Musikstück vorher → jetzt | 3.737 → 0 | 3.737 → 0 |
| Unpassender Wurfton vorher → jetzt | 10 → 0 | 10 → 0 |
| Mittlerer / maximaler Positionsfehler beider Karts, Kartenpixel | 3,45 × 10⁻¹⁴ / 1,14 × 10⁻¹³ | 3,39 × 10⁻¹⁷ / 1,14 × 10⁻¹³ |

[Vorher](../out/kart95-snes/star-audio-before.json) lief die Arenamusik ab dem ersten Stern durch. [Jetzt](../out/kart95-snes/star-audio-comparison.json) startet Befehl 8 die Sternmusik für beide Fahrer neu, auch bei einer zweiten Aktivierung. Zwei gleichzeitige Aufträge erzeugen einen gemeinsamen hörbaren Einsatz. Befehl 4 startet die Arenamusik nach dem letzten Schutz von vorn. Die zusätzlichen 160 Schritte Nachlauf je Fahrt dienen der Messung dieser Rückkehr. Für die Zählung der falschen Musikstücke zählt ein Schritt mit mindestens einer falschen Stimme einmal. Alle 30 Wechsel nach Rennbeginn wurden im erwarteten Simulationsschritt angefordert. Eine dritte Hörposition wechselt den Fahrer und erhält nur jeden elften Zustand. Der Test prüft dort den Einstieg an der richtigen Stelle im Stück.

Der [Offline-Renderer](../build/kart95-apu.c) markiert beim Stern die Phrase an `$10C3`. Der Import entfernt die Wartezeit des frisch gestarteten Audioprozessors und behält drei Phrasen. Der Host gibt ab dem Befehlsframe fünf Schritte Vorlauf an, bei gleichzeitiger Aktivierung sieben und bei der Rückkehr zur Strecke sechs. In den zwölf Fahrten liegt der geplante Start höchstens einen Schritt vom beobachteten Sequenzbeginn entfernt.

Der [Tonvergleich](../tests/kart95-star-spectrum.py) dekodiert die tatsächlich installierten Ogg-Dateien mit dem lokalen FFmpeg aus dem Audioimport. Er vergleicht das Frequenzspektrum mit der Snes9x-Ausgabe bei 32 kHz. Pro Fenster mit 2.048 Samples und 512 Samples Vorschub werden 80 Frequenzbänder von 125 bis 5.125 Hz verglichen. Der Test überspringt die ersten 250 ms nach dem geplanten Einsatz. Er misst die zeitliche Übereinstimmung der folgenden Musikpassage. Der mittlere Kosinuswert am geplanten Start beträgt 0,918 beim Stern und 0,908 bei der Rückkehr zur Arena. Er berücksichtigt auch motorbedingte Unterschiede im ROM-Mix. Die [Einzelmessungen](../out/kart95-snes/star-audio-spectrum.json) suchen zusätzlich in 4-ms-Schritten nach dem besten zeitlichen Versatz. Dieser verändert die Wiedergabe nicht.

| Abschnitt | Anzahl | Mittlerer absoluter Versatz | Maximum |
|---|---:|---:|---:|
| Stern | 18 | 8,44 ms | 16 ms |
| Rückkehr zur Arena | 12 | 4,67 ms | 16 ms |

Die Messung erfasst keine Lautsprecher- oder Netzwerklatenz. Die EXE-Prüfung kontrolliert die gestarteten Web-Audio-Quellen auf zwei Clients. Das Verhalten bei letzter Runde, gleichzeitigem Ziel, KI und mehr als zwei Beteiligten bleibt im ROM-Vergleich offen. Für die LAN-Erweiterung teilen sich alle Teilnehmer einschließlich Bots den Musikwechsel. Die Arena behält ihre eigene Trefferwertung.

## I09 · Münzitem

Der [Vergleich mit der Konsole](../tests/kart95-mushroom.mjs) enthält mit `--coins` 18 Läufe und 6.121 Frames im Zweierduell. In beiden Paketen wurde die Münze mit einem regulären Itemfeld und einem manuellen Stopp des Roulettes gewonnen. Vergleichsgrößen sind die Phase des Roulettes und sein Symbol, das gezogene Ergebnis, der Zähler, Münzen, Kartposition, Geschwindigkeit, Fahrwinkel, ganzzahlige Beschleunigung und beide Bewegungskomponenten.

Beim Druck vor und genau auf der Freigabe bleiben die drei Startmünzen erhalten. Der erste wirksame Druck erhöht den Stand im selben Frame auf fünf. Auf Donut Plains 1 geschieht das im aufgezeichneten Lauf in Schritt 221, auf Sparkle Oasis 1 in Schritt 258. Halten über mehrere Frames bewirkt keine weitere Gutschrift. Auch die Läufe beim Bremsen, Rollen, aus dem Stand und in beiden Lenkrichtungen stimmen überein. Die [Einzelwerte](../out/kart95-snes/coins-comparison.json) zeigen keinen abweichenden Schritt. Die mittlere Positionsabweichung bleibt unter 5 × 10⁻¹⁵, das Maximum unter 3 × 10⁻¹³ Kartenpixeln. Die bestehende Spiellogik brauchte dafür keine Änderung. Zählergrenze, Höchsttempo bei mehr als zehn Münzen, Gutschrift und Verlust im selben Frame sowie die anderen Modi sind noch offen.

## I10 · Blitz im Zweierduell

Der [Fahrvergleich](../tests/kart95-lightning.mjs) beginnt bei 100 cc mit Mario auf Port 1 und Luigi auf Port 2. Die Eingaben für Mario kommen aus der ersten vollständigen Zweierfahrt. Luigi startet in Classic um 125 und in Horizons um 183 Schritte versetzt. Seine erste Spur führt an den Fragezeichen vorbei. In Runde zwei zieht er als Zweiter auf Mario Circuit 1 in Schritt 1684 und auf Alpine Pass 1 in Schritt 2148 am regulären Feld den Blitz. Beide Male ergibt der Zufallszustand den Tabellenplatz 31. Der Vergleich übernimmt ausschließlich den Startwert des Zufallsgenerators. Weder Item noch Position werden gesetzt.

**Umfang.** Snes9x 1.63 af870e0 speichert je Paket eine gemeinsame Anfahrt. Ab der Freigabe des Items werden 32 verschiedene Tastenfolgen eingespielt. Pro Paket sind das 22 erste Messungen inklusive einer Fahrt ohne Auslösung und zehn zusätzliche Kontrollen mit anderen Gas-, Lenk-, Brems- und Sprungzeitpunkten. Zusammen ergeben sich 26.904 aufgezeichnete Konsolenframes einschließlich beider Anfahrten. Die Simulation wiederholt die Anfahrt für jeden Fall und vergleicht damit 199.698 Schritte über beide Pakete, dazu dieselbe Anzahl mit gespiegelter Lenkung und umgekehrter Eingabereihenfolge. Mirror ist eine abgeleitete Kontrolle.

| Paket | Vergleichsschritte je Richtung | Mittlerer Positionsfehler vorher | Maximum vorher | Mittel und Maximum jetzt |
| --- | ---: | ---: | ---: | ---: |
| Classic | 92.425 | 2,71543 | 250,90608 | < 0,00000001 |
| Horizons | 107.273 | 2,14625 | 227,13456 | < 0,00000001 |

Die Fehler sind euklidische Abstände in Kartenpixeln über beide Karts ab Start. Die [ursprüngliche Messung](../out/kart95-snes/lightning-before.json) zeigt 84 fehlerhafte Läufe von 88. Für die [erweiterte Vergleichsgruppe](../out/kart95-snes/lightning-baseline.json) wurde die frühere Regel mit 34 Drehschritten und Faktor 0,62 in einer separaten Kopie nochmals ausgeführt. Alle 88 ursprünglichen Maxima stimmen überein. In allen 124 Läufen mit Auslösung weicht der alte Stand schon im Auslöseschritt ab. Die vier Kontrollen ohne Auslösung stimmen. [Jetzt](../out/kart95-snes/lightning-after.json) stimmen alle 128 Läufe bei den geprüften Größen einschließlich Richtung, Vektor, Antrieb, Lenkung, Höhe, Platz, Runde, Münzen, Itemfreigabe, Größenphase und Kamerawinkel.

- **Treffer.** Der Befehl aus `$80:EA60` wirkt vor der Bewegung beider Karts. Bis zu vier Münzen gehen sofort verloren. Im Stand sinkt der Zähler von neun auf fünf beziehungsweise von sieben auf drei. Der Timer startet bei 1088 und zeigt am Ende des Auslöseschritts 1087.
- **Sprung und Dreher.** Der Größenwechsel läuft auch in der Luft. Bei sieben Schritten Vorsprung des Sprungs setzt die Drehung zwölf Schritte nach dem Blitz ein. Ein Druck im Auslöseschritt verhindert sie nicht. Am Boden beginnt der Dreher ohne Flugimpuls mit der Drehrate 4096. Die Rate sinkt zunächst um 64 pro Schritt. Die Kraft erhält den ganzzahligen Anteil −56. Beim geraden Kart ohne vorherige Neigung greift das Gas ab dem relativen Schritt 69 wieder. Der Winkel des Karts und der Kamerawinkel drehen in entgegengesetzte Richtungen.
- **Klein und wieder groß.** Auf normalem Boden greift die Grenze bei 672 internen Tempoeinheiten. Die Verzögerung verwendet weiter die Differenz zur regulären Höchstgeschwindigkeit. Bei Ablauf des Timers bewegt sich das Kart 28 Schritte mit dem letzten Vektor weiter. Im Fall `resume` bleibt das Tempo von Schritt 1087 bis 1114 auf 590 und steigt in 1115 auf 594. Der Zusatzgegenstand Mini-Pilz behält seine eigenen Werte.
- **Bild.** Das Größenfeld von `$1030` wechselt zu Beginn und vor dem Ende alle acht Schritte zwischen zwei Stufen. Die Auswahl der Blickrichtung nutzt die vorherige Kartausrichtung relativ zur neuen Kamerarichtung. [Classic im Dreher](../out/kart95-snes/pairs/classic-lightning-8.png) und [Horizons nach dem Dreher](../out/kart95-snes/pairs/horizons-lightning-70.png) zeigen dieselben Eingabeschritte. Die Darstellung verwendet skalierte Fahrerbilder, eine Verzögerung um drei Schritte und die vorhandenen 20 Richtungen. Die kleineren Originalbilder, die Wachstumsanimation, die raschen Vollbildfarbwechsel, Schatten und Rauch bleiben grafisch abweichend.
- **Netzwerk.** [Acht Raumtests](../tests/kart95-lightning-room.mjs) vergleichen den gesamten Weg zum Blitz, veraltete Eingaben, beide Clients und Zuschauer sowie einen Socketwechsel im Dreher und beim Großwerden. Die Windows-Version prüft die lokale Fortsetzung ab einem vorgegebenen Trefferzustand separat. Offen sind insbesondere mehrere Blitze, beide Ports als Auslöser, geschützte Ziele, weitere Fahrer und Modi, gleichzeitige Treffer, Bergung, Ton und reale Netzwerkverzögerungen.

## I10 und K02 · Überfahren

Im [Zweiervergleich](../tests/kart95-crush.mjs) folgt Luigi nach der regulären Blitzziehung sieben Fahrlinien. Mario steht, fährt an, lenkt oder springt. Weitere Fahrten ändern den Absprung von Luigi oder lösen den Blitz erst dicht vor dem Kontakt aus. Der Emulator liest beide Controller und protokolliert die Zustände im Arbeitsspeicher. Gemeinsame Abschnitte werden bis 110 Schritte vor der geplanten Begegnung wiederverwendet. Die Zeiten der Bilddateien beziehen sich auf die engste Annäherung der ursprünglichen Fahrlinie. Bei `held` berühren sich die Karts einen Schritt davor.

| Paket bei 100 cc | Überfahren / Vorbeifahrt | Schritte mit Anfahrt je Richtung | Mittlerer Fehler vorher | Maximum vorher | Maximum jetzt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mario Circuit 1 | 29 / 3 | 116.386 | 4,60102 | 530,43160 | < 0,00000001 |
| Alpine Pass 1 | 30 / 2 | 132.267 | 4,04803 | 381,87499 | < 0,00000001 |

[Vorher](../out/kart95-snes/crush-before.json) wichen 39 der 44 ersten Zweierfahrten und ihre Spiegelungen ab. Mittel und Maximum beziehen sich auf die euklidischen Abstände beider Karts in Kartenpixeln über alle Schritte dieser ersten Serie. [Jetzt](../out/kart95-snes/crush-after.json) stimmen alle 44 sowie die 20 zusätzlichen Kontrollfahrten mit anderen Gas-, Sprung- und Blitzzeitpunkten. Auch die 64 abgeleiteten Mirror-Kontrollen mit vertauschter Eingabereihenfolge bestehen. Der Test vergleicht unter anderem Bewegung, Lenkung, Höhe, Antrieb, Münzen, Rang, Runde, Kamerawinkel, Trefferphase, Grafikindex und Wachstumszähler.

- **Kontakt.** Der kleine Fahrer stoppt nach dem letzten Versatz. Luigi behält seinen Eingangsvektor und erhält die Rückstoßsperre. Der Kontakt kostet in diesen Fahrten keine weiteren Münzen. Ein normaler kurzer Sprung reicht in den geprüften Fällen nicht zum Ausweichen. Die Höhenbewegung läuft weiter. Bei ausstehendem Rückstoß wird unmittelbar nach der Landung keine Münze aufgenommen.
- **Rückkehr.** Bei 42 Treffern in ungeraden Schritten beginnt die flache Pose zwei Schritte später, bei 17 in geraden drei Schritte später. Der Blitzrest fällt auf 30. Es folgen 40 Schritte Stillstand, 104 Schritte entgegen der Blickrichtung mit Vektorlänge 64 und 54 Schritte Stillstand. Der Höhenwert 4096 sperrt Kollisionen. In `held` endet die Überfahrphase 200 Schritte nach Kontakt, die Wachstumssperre greift einen Schritt später und das Tempo steigt nach 229 Schritten auf zwei interne Einheiten. Ein unterbrochener Blitzdreher läuft anschließend weiter. Die Wachstumsanimation orientiert sich an der Rückansicht.
- **Bilder.** Je Paket stimmen die 1.024 Grafikbytes aus dem Import mit dem Speicher ab `$7F:D000` überein. Das Spiel bewegt die beiden Hälften getrennt. Der [Bildtest](../tests/kart95-camera-images.py) vergleicht in den Aufnahmen 31, 43, 78 und 146 alle 98 sichtbaren Mario-Pixel pro Pose in fünf Bit je Farbkanal. Alle 784 Stichproben stimmen. Beispiele sind [Classic beim Zurückgleiten](../out/kart95-snes/pairs/classic-crush-78.png) und [Horizons vor dem Aufrichten](../out/kart95-snes/pairs/horizons-crush-146.png). Gastfahrer und ältere Pakete verwenden eine gestauchte Rückansicht.
- **Netzwerk.** Acht weitere [Raumtests](../tests/kart95-lightning-room.mjs) prüfen `held` und `moving` mit einem Zuschauer, veralteten Eingaben und einem Verbindungswechsel während des Überfahrens. Beide Clients sehen denselben Zustand. Der Test kontrolliert zusätzlich die Trefferphase gegen die ROM.
- **Offen.** Umgekehrte Rollen, weitere Fahrer und Gewichte, Frontal- und Seitenstöße, geschützte Ziele, Mehrfachtreffer, Abgründe, andere Modi und größere Felder brauchen eigene Fahrten. Rauch, Trefferfunken, Schatten, Gegnerdarstellung, Übergang zur normalen Pose und Ton sind nicht vollständig abgeglichen.

## I11 und K02 · Buu Huu

Der [Rekorder](../build/kart95-snes.py) fährt im Zweierduell bei 100 cc über zwei verschiedene Itemfelder auf Donut Plains 1 und Sparkle Oasis 1. Mario und Luigi starten vom normalen Raster. Wartezeit und Tastendruck bestimmen, welcher Fahrer Buu Huu erhält. Der [Vergleich](../tests/kart95-boo.mjs) übernimmt nur den anfänglichen Zufallszustand und die Phasen der Feldabfrage und Streckenobjekte. Ab dann liest er die tatsächliche Tastenfolge ein. Beide Fahrer werden in jedem Schritt mit der ROM verglichen. 60 Hauptfälle und 40 Kontrollen ergeben 68.320 Konsolenframes. Die 100 zusätzlichen Mirror-Fahrten kehren Lenkung und Reihenfolge der Eingaben um.

| Messwert ohne Mirror | Vorher | Jetzt |
|---|---:|---:|
| Diebstahl, Timer, Roulette und beide Itemfenster vollständig richtig | 0/68 | 68/68 |
| Abweichende Inventarzustände in 73.072 Fahrerframes | 12.258 | 0 |
| Abweichende sichtbare Itemfenster in 73.072 Fahrerframes | 8.741 | 0 |
| Mittel der mittleren Positionsfehler beim Diebstahl in Kartenpixeln | 0,79617 | < 4,71 × 10⁻¹⁵ |
| Größter Positionsfehler beim Diebstahl | 203,32422 | < 9,10 × 10⁻¹³ |
| Kreuzungsfahrten mit korrektem Kontakt, Bewegung und Münzverlust | 8/32 | 32/32 |
| Mittel der mittleren Positionsfehler beim Kreuzen | 0,49367 | < 1,30 × 10⁻¹⁴ |
| Größter Positionsfehler beim Kreuzen | 35,72817 | < 4,86 × 10⁻¹³ |

**Beide Tasten im selben Schritt.** Im Zweierduell verarbeitet die ROM zuerst Port 2. Drückt Port 2 mit der Münze gleichzeitig mit Buu Huu auf Port 1, erhöht sich der Stand von drei auf fünf und der Diebstahl geht leer aus. Bei vertauschten Gegenständen stiehlt Port 2 die Münze, bevor Port 1 sie einlösen kann. Bei gleichzeitigem Pilzschub erklärte das die großen Positionsfehler. Auf Sparkle Oasis 1 kann ein stehendes Kart sofort ein weiteres Feld belegen. Diese neue Ziehung findet erst nach beiden Eingaben statt.

**Inventar und Fenster.** Die Routine bei `$80:E954` kopiert das laufende Roulette samt Auswahl, Symbolposition und Restzeit. Ein bereits feststehendes Item blinkt erneut mit dem Zähler 64. Bei Auslösung in Schritt 305 wird der Gegenstand in 370 bereit und reagiert ab 371 auf eine neue Eingabe. Das gilt auch, wenn der gestohlene Gegenstand selbst Buu Huu ist. Ein bestohlener Fahrer bekommt den gesperrten Zustand `$9000`. Bei einem leeren Inventar bekommt ihn stattdessen der Anwender. Der Zustand zeigt das [abweichende Symbol](../out/kart95-snes/pairs/classic-boo-1-3.png) mit eigener Blinkphase. Der Import liest die zehnte Kachelgruppe bei `$81:B320` separat. Die sichtbaren Fenster werden über die CRC32 der tatsächlich ausgegebenen 16 × 14 Pixel verglichen.

**Sichtbarkeit.** Der Zähler bei `$1082` oder `$1182` startet im Einsatzschritt bei 1.152. Der [Gegner verschwindet](../out/kart95-snes/pairs/classic-boo-1-160.png) in den Schritten +130 bis +1025 vollständig und [erscheint wieder](../out/kart95-snes/pairs/horizons-boo-1-1155.png). Die eigene Ansicht wechselt auf der Konsole zwischen sichtbarem und verborgenem Kart. LANcade verwendet für diesen Wechsel gleichmäßige halbe Deckkraft. Damit bleibt die Sichtbarkeit bei unterschiedlichen Bildschirmfrequenzen stabil. Ein Test zählt die Helmkontur in 9.200 Paaren benachbarter Konsolenbilder aus beiden Ansichten. Er prüft Sichtbarkeit über zwei Schritte, keine pixelgleiche Darstellung jedes einzelnen Frames. Als LAN-Erweiterung wird auch der Kartenpunkt zusammen mit dem Gegner ausgeblendet.

**Kartkontakt.** In jeweils acht Anfahrten während des Einblendens, der vollständigen Unsichtbarkeit, des Ausblendens und nach Ende der Wirkung bleiben beide Karts kollidierbar. Der erste fehlerhafte Schritt der früheren Regel war der Kontakt selbst, etwa Schritt 417 im ersten Classic-Lauf. Die Karts tauschen Impulse aus und verlieren jeweils im folgenden Schritt eine Münze. Offene Vergleiche betreffen insbesondere Geschosse, Bodenfallen, Stern, Blitz, Bergung, andere Fahrer und Battle. Die eigene Itemmischung verwendet weiterhin die direkte Übergabe mit verbleibenden Ladungen. Die ROM misst nur zwei Fahrer.

Der [Einzelbericht](../out/kart95-snes/boo-report.md) nennt Einsatz, Kontakt, ersten Unterschied, Inventar- und Bildfehler sowie die mittlere und maximale Positionsabweichung. Für die ersten 68 Anfahrten gelten die [ursprünglichen Werte](../out/kart95-snes/boo-before.json). Für die folgenden 32 Kreuzungen gilt der [Zwischenstand mit korrigiertem Inventar](../out/kart95-snes/boo-contact-before.json). Die [neuen Ergebnisse](../out/kart95-snes/boo-comparison.json) enthalten beide Richtungen.

**Mehrspieler.** Die [16 Raumtests](../tests/kart95-boo-room.mjs) verwenden die echte Raumlogik mit simulierter Uhr und Nachrichtenübertragung. Acht wechseln die Verbindung ohne Unterbrechung und prüfen die Fahrt bis nach dem Kartkontakt. Acht unterbrechen die Verbindung des Bestohlenen für fünf Schritte. Dabei pausiert die Itemsperre des abwesenden Fahrers, der bei Rückkehr am sicheren Punkt mit Schutz eingesetzt wird. Ab diesem Zeitpunkt ist die Position kein direkter ROM-Vergleich. Beide Clients und der Zuschauer bekommen denselben Zustand. Veraltete Eingaben lösen keinen erneuten Diebstahl aus.

## R01, R02, R05 und V04 · Ziellinie und Rennuhr

Der [Fahrtest](../tests/kart95-clock.mjs) erzeugt den Eingabeplan vor dem ROM-Lauf. Der [Rekorder](../build/kart95-snes.py) liest die Zähler, den Kartzustand und das obere Zeitfenster direkt aus Snes9x. Beim Abspielen erhält die Simulation nur die Tasten. Die Wiederholung in Mirror spiegelt Kartenkoordinate, Lenkrichtung und Winkel. Sie ist eine zusätzliche Symmetrieprobe.

| Messung im Zeitfahren bei 100 cc | Vorher | Jetzt |
| --- | ---: | ---: |
| Erste Überfahrt zum richtigen Zeitpunkt, stehend gestartet oder mit Sprung, alle 40 Kurse | 50/80 | 80/80 |
| Größte Abweichung der ersten Überfahrt | 51 Schritte | 0 |
| Richtige kumulierte Zeiten am Rundenende | 0/80 | 80/80 |
| Fehler der Zielzeit bei fünf Runden, acht Fahrer je Paket | Ø +422,8 ms, maximal +504,0 ms | 0 ms |
| Gelesene HUD-Zeiten in zwei vollständigen Fahrten einschließlich vier weiterer Bilder | ohne Vergleich | 12.592/12.592 |

- **Runden.** Die Ziellinie hat eine feste Breite und Höhe auf der Karte. Bei der Überfahrt nach vorn zählt die Routine bei `$80:8994` den Stand von `$10C1` hoch, rückwärts herunter. `$10F9` merkt den höchsten Stand. Die beiden Kreisfahrten mit konstantem Linkseinschlag liefern jeweils 0, −1, 0, −1, 0 ab der ersten Überfahrt. Der Fahrer erhält keine zusätzliche Runde. Bei einem großen Startfeld rückt die gesamte Aufstellung auf Koopa Beach 2 und Jungle Ruins 3 so weit zurück, dass alle hinter der Linie starten.
- **Zeit.** `$80:A06C` addiert pro Simulationsschritt 166 Zehntausendstelsekunden in BCD. Das Maximum ist 9:59,9999. Vor der Korrektur wich die laufende Uhr ab Schritt 0 um durchschnittlich 196,44 ms und maximal 489,1 ms über die 107.813 Schritte der ersten Serie ab. Jetzt sind beide Werte null. `$80:8AA0` schreibt den Stand vor der Erhöhung in die Rundentabelle ab `$0F32` und ins Zielzeitfeld `$10F2`. Das obere Zeitfenster aktualisiert sich in Zweierschritten. Der [Bildtest](../tests/kart95-clock-hud.py) liest die weißen Ziffern aus den 64 × 11 Pixeln des Zeitfensters unabhängig vom Speicherprotokoll.
- **Ergebnis.** Auf [Mario Circuit 1](../out/kart95-snes/pairs/classic-clock-5252.png) ergeben 18,67 + 17,13 + 17,15 + 17,13 + 17,10 Sekunden die sichtbare Zeit 1:27,18. Auf [Alpine Pass 1](../out/kart95-snes/pairs/horizons-clock-7330.png) ergeben 25,41 + 24,09 + 24,05 + 24,07 + 24,05 Sekunden 2:01,67. Die Ergebnisliste bildet die Differenz der in Hundertsteln angezeigten Zwischenstände. Die ungekürzte Zeit bleibt für die Platzierung erhalten.
- **Grenze.** In den 98 Eingabefolgen je Richtung stimmen Position, Karosseriewinkel, Tempo und Zeit in 108.813 Schritten. Der Bewegungswinkel stimmt jetzt auch im Zielschritt der 16 Fünf-Runden-Fahrten. Abkürzungen, gleichzeitige Treffer und Zielreihenfolge im Mehrspielerbetrieb bleiben gesondert zu prüfen. [Vorher](../out/kart95-snes/clock-before.json) und [nachher](../out/kart95-snes/clock-comparison.json) unterscheiden sich im Umfang um die zwei nachträglich ergänzten Kreisfahrten je Richtung.

## R05 · Zieleinlauf im Zweierduell

Der [Zweiport-Test](../tests/kart95-duel.mjs) fährt bei 100 cc fünf Runden auf Mario Circuit 1 und Alpine Pass 1. Je Paket gibt es vier Fahrerpaare und zwei Startreihenfolgen. Im [Hauptlauf](../out/kart95-snes/duel-comparison.json) wartet ein Kart 125 Schritte, in der [Kontrolle](../out/kart95-snes/duel-check-comparison.json) 240. Der Bot schreibt beide Tastenspuren vor der Messung. Der [Rekorder](../build/kart95-snes.py) und der Server lesen anschließend dieselben Eingaben. Die Steuerung folgt während der Messung keiner nachträglichen Positionskorrektur.

**32 von 32 Fahrten** erreichen in der ROM und auf dem Host im selben Schritt das Ziel. Der Vergleich umfasst 211.591 Schritte mit je zwei Karts und weitere 211.591 in Mirror. Pro Schritt stimmen Position, Tempo, Fahrtrichtung, Bewegungswinkel, sichtbare Ausrichtung, Lenkung, Münzen, beide Geschwindigkeitsanteile, Kraft, Rang, Zieldurchgänge, Zeitstempel, Radzähler und Kamerawinkel. Der maximale Positionsfehler liegt unter 0,00000001 Kartenpixeln. Mirror vertauscht die Lenkeingaben und spiegelt die Koordinaten der Originalmessung.

- **Rangfolge.** Beim Zonenwechsel kann das eintretende Kart aufrücken. Wenn der Führende zurückfährt und der Verfolger in seiner Zone bleibt, wechselt der Rang dadurch allein nicht. Das zeigen die Aufrufe von `$80:A01F` bei `$80:895E` und `$80:8980` sowie der ältere Classic-Kontrolllauf 2-0 ab Schritt 3094.
- **Streifkontakte und Fahrfehler.** Die zweite Ansicht kann ein Hindernis an der asymmetrischen Vier-Pixel-Grenze in umgekehrter Reihenfolge prüfen. Ein Eckkontakt kehrt beide Komponenten um und verwendet den Dämpfungszweig für die horizontale Wand. Ohne Gas kann derselbe flache Treffer einen Dreher auslösen. Bei einem zweiten Aufprall nach der Lenksperre zählt die inzwischen geänderte Tastenbelegung.
- **Ausrollen.** Ab dem ersten Zieleinlauf steht die Platzierung fest. Beide Karts verlieren pro Achse und Schritt bis zu 8/256 Kartenpixel Bewegung. Ein Wandkontakt wirkt selbst jetzt noch. Die ROM liefert bei gehaltenem Gas, Sprung und gegenläufiger Lenkung dieselben geprüften Fahrwerte wie beim Loslassen. In drei Rennen überquert das zweite Kart beim Ausrollen nach 9, 25 oder 71 weiteren Schritten die Linie. Die Statistik führt dann auch seine eigene Zeit. Sonst bleibt sie leer. Die Rennanzeige zeigt beiden die Siegerzeit.
- **Bild und Ton.** Die [40 Bildpaare](../out/kart95-snes/pairs/index.html) zum Duell zeigen beide Perspektiven über getrennte Durchläufe. Das [Ergebnis](../out/kart95-snes/pairs/classic-duel-0-0-96.png) erscheint ab Schritt 10. Das [zweite Kart](../out/kart95-snes/pairs/horizons-duel-0-1-96.png) behält seine Kamera. Der [Medientest](../tests/kart95-duel-media.py) findet bei 10.827 beständigen hellen Schriftpixeln keine Farbabweichung. Die ROM-Musikbefehle stimmen für alle acht Siegerfiguren. Bei den vier Tonaufnahmen für Mario und Luigi liegt das Ähnlichkeitsmaximum bei Schritt 4, für Luigi in Horizons bei 6. Die gemessene spektrale Ähnlichkeit beträgt 0,8122 bis 0,8663. Die übrigen sechs Einsätze sind zeitlich noch nicht einzeln vermessen.

### Vergleich auf den unveränderten ersten Eingabespuren

Die ersten Spuren stammen aus dem damaligen Fahrmodell. Sieben der 32 Spuren enden vor einem ROM-Zieleinlauf. Für den Vorher-Nachher-Vergleich bleiben sie in voller Länge erhalten. Der Fehler ist der Abstand der Kartmittelpunkte pro Fahrer und Schritt in Kartenpixeln. Die Tabellenwerte verwenden die ungespiegelte Richtung.

| Paket und Startversatz | Schritte | Mittel vorher | Maximum vorher | Mittel und Maximum jetzt |
| --- | ---: | ---: | ---: | ---: |
| Classic 125 | 43.807 | 163,2240 | 1321,9190 | < 0,00000001 |
| Horizons 125 | 60.426 | 140,6148 | 1206,9351 | < 0,00000001 |
| Classic 240 | 43.473 | 193,5718 | 1141,7339 | < 0,00000001 |
| Horizons 240 | 60.646 | 215,7507 | 1257,0211 | < 0,00000001 |

Die früheren Messungen für [125](../out/kart95-snes/duel-before.json) und [240](../out/kart95-snes/duel-check-before.json) Schritte sowie die aktuellen Vergleiche für [125](../out/kart95-snes/pre-duel/duel-comparison.json) und [240](../out/kart95-snes/pre-duel/duel-check-comparison.json) liegen lokal vor. Die Einzelberichte für [Hauptlauf](../out/kart95-snes/pre-duel/duel-report.md) und [Kontrolle](../out/kart95-snes/pre-duel/duel-check-report.md) geben auch die erste Positionsabweichung an. Mit dem vorhandenen Archiv lassen sich die Vergleiche über `node tests/kart95-duel.mjs --historical` und zusätzlich `--check` wiederholen. Die neu geplanten vollständigen Fahrten oben sind eine eigene Serie. Einzelne identische Eingabefolgen kommen in beiden Serien vor.

**Grenzen.** Ein LAN-Rennen entspricht einer einzelnen Entscheidung. Nach 390 Schritten folgt die LANcade-Auswertung. Es gibt keine fortlaufende Serie von Siegen und Niederlagen. Die große farbige Platzziffer der Konsole fehlt. Schatten, Abdunklung und weitere Effekte unterscheiden sich sichtbar. Offen sind insbesondere Bergung oder Itemtreffer auf der Linie und Zielphasen auf weiteren Kursen. Die Regel für Zweierduelle gilt ausschließlich für zwei Menschen im Einzelrennen. Bei größeren Feldern bleibt die bisherige Nachfahrzeit.

## R05 · Fotofinish im Zweierduell

Der [Fahrvergleich](../tests/kart95-photo.mjs) setzt vier Fünfrundenfahrten auf Mario Circuit 1 und Alpine Pass 1 bei 100 cc fort. Beide Ports führen abwechselnd vor dem Ziel. 90 Schritte vor dem ursprünglichen Ziel wird getrennt in der jeweiligen Simulation gespeichert. Von dort variieren nur Spur, Gas und Bremse. Die ROM liefert keine Positionen an die laufende Simulation. Auf 27 Hauptfälle folgen 30 Kontrollen mit anderen Anfahrten. Die 57 Mirror-Wiederholungen spiegeln die Eingaben und kehren die Reihenfolge der Eingabepakete um. Sie sind keine weiteren ROM-Messungen.

| Prüffall je Richtung | Vorher | Jetzt |
|---|---:|---:|
| Platz 1 stimmt mit der ROM überein | 39/57 | 57/57 |
| Siegerzeit stimmt mit der ROM überein | 16/57 | 55/57 |
| Unterschiedliche Zielframes mit einem Schritt Abstand, Rang und Zeit gemeinsam | 16/16 | 16/16 |
| Größter Positionsfehler über beide Karts in Kartenpixeln | < 5,35 × 10⁻¹² | < 5,35 × 10⁻¹² |

**Entscheidung im selben Frame.** Die Routine bei `$80:9D74` vergleicht zuerst die ganzzahlige Kartenzeile im Koordinatensystem der ROM. Das kleinere Y gewinnt. Bei gleicher Zeile gewinnt das Kart mit dem kleineren ganzzahligen Tempo. Sind beide Werte identisch, gewinnt Port 1. Die 41 zeitgleichen Einläufe enthalten 16 gezielte Zeilenvergleiche, 16 Tempovergleiche, sieben Gleichstände und zwei zusätzliche Sekundenwechsel. Der Sieger erhält bei `$80:9DA7` eine Hundertstelsekunde Zeitgutschrift. LANcade führt diese Korrektur auch in der letzten Runde und der Bestzeit mit.

**Zwei bewusste Abweichungen.** In den Schritten 5362 und 5422 erzeugt die ROM beim Abziehen der Hundertstelsekunde ein ungültiges Sekundenwort. LANcade rechnet aus 89,0092 und 90,0052 Sekunden die Werte 88,9992 und 89,9952. In 17 Rennen erhält Port 2 Platz 1, während die ROM bereits Kamera und Musik für Port 1 gewählt hat. Die LAN-Ansichten folgen der Platzierung. Im [Beispiel auf Mario Circuit 1](../out/kart95-snes/pairs/classic-photo-0-y1-96.png) gewinnt Port 2 im Schritt 5320 mit 1:28,30 vor Port 1 mit 1:28,31. Der Kamerawinkel von Port 1 weicht dadurch ab Schritt 5322 vom Original ab. Zum Vergleich ein [Gleichstand auf Alpine Pass 1](../out/kart95-snes/pairs/horizons-photo-1-v0-96.png).

Der [Einzelbericht](../out/kart95-snes/photo-report.md) nennt Zielschritt, Siegerport, Zeit, ersten abweichenden Schritt und Positionsfehler. [Vorherwerte](../out/kart95-snes/photo-before.json) und [neue Werte](../out/kart95-snes/photo-comparison.json) liegen lokal vor. Die [vier Raumtests](../tests/kart95-photo-room.mjs) prüfen die tatsächliche Raumlogik mit simulierter Uhr und Nachrichtenübertragung. Sie vertauschen die Eingabereihenfolge, senden veraltete Pakete nach und verbinden den Sieger drei Schritte nach dem Ziel erneut. Beide Spieler und der Zuschauer erhalten denselben Zustand. Die Auswertung zählt jeden Fahrer genau einmal. Die Tests messen keine physische Netzwerklatenz.

## K02 und R05 · Kartkontakt auf der Ziellinie

Im [Vergleich mit `--stripe`](../tests/kart95-photo.mjs) lenken die Fahrer in den letzten 32 Schritten aus zwei Spuren aufeinander zu. Die 34 Hauptfälle verwenden einen Lenkversatz von null, einem, zwei oder vier Schritten. Die 42 zusätzlichen Fahrten prüfen drei, fünf oder sechs Schritte Versatz mit anderer Reihenfolge der Ausgangsfahrten. Das Programm prüft, dass jede Tastensequenz in ihrer Gruppe nur einmal vorkommt. Die Kontrolle hat eine weitere Abweichung der Fahrerpose aufgedeckt. Für diese zusätzlichen Fahrten gibt es keine historische Messung. Alle 76 Läufe wurden auch gespiegelt und mit vertauschter Eingabereihenfolge geprüft.

| Messung je Richtung | Vorher, 34 Fälle | Jetzt, dieselben 34 | Weitere 42 |
|---|---:|---:|---:|
| Position und Bewegungsvektoren beider Karts durchgehend gleich | 0 | 34 | 42 |
| Mittel der mittleren Positionsfehler je Fahrt in Kartenpixeln | 0,81431 | < 1,40 × 10⁻¹² | < 1,40 × 10⁻¹² |
| Größter Positionsfehler in Kartenpixeln | 65,90394 | < 4,78 × 10⁻¹² | < 4,67 × 10⁻¹² |
| Zielrang und Münzen beider Karts durchgehend gleich | 32 | 34 | 42 |
| Siegerzeit gleich | 34 | 34 | 39 |

**Reihenfolge.** In 16 Läufen beginnt der Kontakt genau beim Zieleinlauf, in 60 Läufen ein bis fünf Schritte davor. Die erste mechanische Abweichung der Hauptserie lag im Zielschritt. Bei einem neuen Kontakt tauschen die beiden gleich schweren Karts noch ihre Bewegungsvektoren aus. Bei laufendem Rückstoß bleibt der vorhandene Vektor bestehen. Wer die Linie passiert, behält für diesen Schritt Tempo, Lenkeinschlag, Bewegungsrichtung und sichtbare Ausrichtung vom Eingang des Schrittes. Ab dem nächsten Schritt wird der Vektor abgebaut. Das zweite Kart erhält bei späterem Überfahren seine eigene Zeit.

**Münzen.** Ein ausstehender Münzverlust wird nur gebucht, wenn das betroffene Kart im Folgeschritt noch vor der Linie ist. Auf [Alpine Pass 1 im Schritt 7335](../out/kart95-snes/pairs/horizons-stripe-1-one-contact0-1.png) fällt der Zähler des ersten Fahrers von fünf auf vier. Dieser Fahrer erreicht das Ziel in Schritt 7336, zwei Schritte nach dem Gegner. In Classic erreicht das zweite Kart in den gemessenen unmittelbaren Einzelkontakten die Linie schon im Folgeschritt und behält die Münze.

**Darstellung.** Beide Fahrer bleiben beim Ausrollen in der Szene, auch wenn beide Zeiten feststehen. Der [Vergleich sechs Schritte nach dem Ziel](../out/kart95-snes/pairs/classic-stripe-0-both-contact-1-6.png) zeigt das zweite Kart links. Das Namensschild, die Schatten und die Platzanzeige unterscheiden sich. Bei 40 Einläufen im selben Schritt greifen dieselben Regeln wie beim Fotofinish. Darunter sind drei ungültige Sekundenüberträge und 21 abweichende Siegerkameras der ROM.

Für die Ansicht des anderen Karts nutzt der Renderer beim Ausrollen die um einen Schritt verzögerte Position beider Fahrer und den Kamerawinkel der zugehörigen Ansicht. Der [Bildtest](../tests/kart95-duel-media.py) findet den zweiten Fahrer in drei Classic-Bildern über die grünen Pixel auf der Straße. Ihr Schwerpunkt liegt je Achse höchstens 2,26 SNES-Pixel neben der Referenz. Die Prüfung mit einer Grenze von drei Pixeln sichert die Sichtbarkeit. Für Pixelgleichheit reicht sie nicht.

Der vollständige [Bildvergleich](../out/kart95-snes/camera-images.md) mit den [Werten vor der Darstellungskorrektur](../out/kart95-snes/pre-stripe-images.md) ergibt bei den 32 Kontaktbildern einen mittleren RGB-Fehler von 18,1480 gegenüber zuvor 18,3628. In 20 Bildern sinkt er, in acht steigt er, bei vier bleibt er gleich. Bei den 28 Fotofinish-Bildern steigt der Mittelwert von 45,1398 auf 45,5443. Hier unterscheidet sich bei einem Teil der Aufnahmen bereits die Siegerkamera von der ROM. Die 40 regulären Duellbilder bleiben im Mittel bei 22,2318.

[Vorherwerte](../out/kart95-snes/stripe-before.json), [neue Werte](../out/kart95-snes/stripe-comparison.json) und [Einzelbericht](../out/kart95-snes/stripe-report.md) dokumentieren beide Richtungen. Vier weitere [Raumtests](../tests/kart95-photo-room.mjs) vergleichen den an Spieler und Zuschauer gesendeten Zustand nach dem Wiederbeitritt. Die auf vier Nachkommastellen gerundeten Weltkoordinaten erlauben pro Achse höchstens 0,000125 Kartenpixel Rundungsfehler. Für die gemeinsame Simulation gilt weiterhin die Genauigkeit der Messfahrten. Ungleiche Gewichte, Sprung, Stern, Schrumpfen und gleichzeitiger Geschosstreffer auf der Linie bleiben offen.

## R05 · Ausrollen und Ergebnis im Zeitfahren

Der [Zieltest](../tests/kart95-finish.mjs) spielt jeweils fünf Runden mit allen acht Fahrern auf Mario Circuit 1 und Alpine Pass 1 bei 100 cc. Die 16 Messfahrten verwenden die Eingaben des Uhrentests. In 16 Kontrollfahrten ersetzen Ausrollen, Bremsen, Gas mit Linkslenken oder Gas mit Rechtslenken die letzten 18 geplanten Eingaben bis zur tatsächlichen Überfahrt. Der Emulator wiederholt ab der Linie mit Gas, Rechtslenken und Sprung gleichzeitig. Das ändert in keiner der 32 Fahrten die gemessenen Kart- und Kamerawerte. LANcade fährt dieselben Eingaben zusätzlich gespiegelt. Die ROM selbst hat keinen Mirror-Modus.

| Vergleich ab der Linie | Ohne Abweichung einschließlich Mirror | Erster Unterschied | Mittlerer / größter Abstand in Kartenpixeln |
| --- | ---: | --- | ---: |
| [Vorher](../out/kart95-snes/finish-before.json) | 0 von 32 | Schritt 0, Bewegungswinkel um 362 bis 384 Einheiten | 327,85664 / 654,93116 |
| [Nachher](../out/kart95-snes/finish-comparison.json) | 32 von 32 | keiner | 2,52 × 10⁻¹² / 4,97 × 10⁻¹² |
| [Andere Anfahrt](../out/kart95-snes/finish-check-comparison.json) | 32 von 32 | keiner | 2,54 × 10⁻¹² / 5,41 × 10⁻¹² |

- **Bewegung.** Zuvor blieb das Kart auf der Linie stehen. Jetzt übernimmt die Automatik im Zielschritt. Sie richtet den Bewegungsvektor an der nächsten Streckenzone aus, lenkt die Karosserie getrennt und wechselt entsprechend Tempo und anstehender Beschleunigung zwischen Gas und Bremse. Die Kamera dreht sich um 180 Grad und bleibt anschließend stehen. Geprüft sind 337 Schritte ab der Linie, insgesamt 10.784 direkte ROM-Schritte und ebenso viele gespiegelte Schritte. Die Toleranz von 10⁻⁸ deckt die Umrechnung von Weltkoordinaten in Kartenpixel ab und liegt deutlich unter einem 1/256-Pixel-Schritt.
- **Fahrer.** Der geschwindigkeitsabhängige Reifenzähler bei `$10C6` wechselt die Palette. Die Konsole aktualisiert pro Bild nur die Hälfte der Kartpaletten. Horizons führt den Farbwechsel auf einem unsichtbaren Eintrag aus. Die Jubelpose wechselt abhängig vom Zeitpunkt der Überfahrt. Der [Medientest](../tests/kart95-finish-media.py) vergleicht die deckenden Pixel der importierten Fahrer mit 448 Konsolenaufnahmen an den Posenwechseln. Bei 140.094 geprüften Pixeln in Classic sinken die Unterschiede durch die Reifenanimation von 1.860 auf null. In Horizons stimmen alle 141.230. Das prüft die Fahrerbilder vor Skalierung, nicht die gesamte gerenderte Szene.
- **Anzeige.** In den [Bildpaaren mit Flagge](../out/kart95-snes/pairs/classic-finish-96.png) prüft der Test 7.517 sichtbare Pixel in 14 Bildern. Bei der [Zeittafel](../out/kart95-snes/pairs/horizons-finish-336.png) prüft er 17.727 in acht Bildern. Die entsprechenden Pixelmitten des Renderers und die importierten Grafiken stimmen dort in RGB565 mit der Konsole überein. Ausgespart bleiben die obere schwarze Kante und Überdeckungen durch die Rennuhr. In Schritt 248 erscheint die erste Kachel, in Schritt 322 die letzte. Beste Runde und Gesamtzeit pulsieren.
- **Ton.** Das Spiel sendet Befehl 9 in Schritt 2. Der hörbare Teil der Aufnahme beginnt im Mixer in Schritt 70 für Classic und 69 für Horizons. Die mittlere Kosinusähnlichkeit der Frequenzbänder am geplanten Start beträgt 0,9090 und 0,9754. Bei einer Suche um vier Schritte in beiden Richtungen liegt das Maximum jeweils am geplanten Start. Der Test prüft auch den Einstieg bei bereits laufender Musik.
- **Grenzen.** Der Vergleich gilt für die genannten zwei Kurse und das Zeitfahren. Der Bildausschnitt beim Herausfahren ist angenähert. Für Gastfahrer dient die vorhandene Frontansicht als Ersatz für die Jubelpose. Die Auswertung nach 390 Schritten ist ein eigener Übergang zur LANcade-Statistik. Die ROM-Messung endet in Schritt 336. Andere Klassen, weitere Strecken, Zieleinläufe mit Treffern und das Verhalten im Grand Prix und Mehrspielerbetrieb sind damit nicht abgenommen.

## K08 · Röhren am Streckenrand

Der [Import](../build/kart95-import.mjs) liest für sieben Classic- und sechs Horizons-Kurse die Umschaltzonen der Röhrengruppen. Pro Fahrer sind vier Positionen gleichzeitig aktiv. Die Mittelpunkte liegen vier Kartenpixel innerhalb der Kachel. `$81:979C` prüft die ganzzahligen Abstände auf beiden Achsen. Frontal kehren die Bewegungskomponenten mit den Grenzen aus `$81:9D11` um. Bei seitlicher Berührung ändert sich die Richtung um eine Sechzehntelumdrehung. Ab Tempo 256 halbiert sich der Radius des neuen Bewegungsvektors. Der zuvor gelesene Gaszustand beeinflusst die Erholung.

Der [Vergleich](../tests/kart95-pipes.mjs) führt auf Mario Circuit 1 und Alpine Pass 1 je vier Profile über fünf Anfahrtslinien und ergänzt je eine längere Kontrollfahrt für die Gruppenwechsel. Die Anfahrtslinien entstehen auf einer freien Strecke. Beim Test sind die Röhren in beiden Fassungen aktiv. Der automatische Fahrer des normalen Rundentests weicht einer Röhre auf der Ideallinie aus.

| Vergleich je Richtung | [Vorher](../out/kart95-snes/pipes-before.json) | [Jetzt](../out/kart95-snes/pipes-comparison.json) |
| --- | ---: | ---: |
| Korrekte Trefferzeitpunkte | 0 von 58, 36 generische Treffer | 58 von 58 |
| Exakte Fahrten einschließlich Folgekontakten | 2 von 42 | 42 von 42 |
| Mittlerer Positionsfehler in Kartenpixeln, Classic / Horizons | 8,72 / 5,16 | jeweils unter 0,00000001 |
| Aktive Vierergruppe stimmt bis auf die Koordinaten | 0 von 18.990 | 18.990 von 18.990 |

In der ersten Serie lag die früheste Abweichung vor der Korrektur bei Schritt 273. Die größten Positionsfehler betrugen 219,94 Kartenpixel in Classic und 139,99 in Horizons. Jetzt liegt das Maximum bei 1,2 × 10⁻¹².

Die [separate Kontrollserie](../out/kart95-snes/pipes-check-comparison.json) prüft die vier weiteren Fahrer mit sechs neu gewählten Anfahrtslinien pro Paket. Zunächst stimmten 42 von 48 Fahrten, die übrigen wichen bei Schritt 323, 337, 358, 413, 414 oder 440 ab. Jetzt stimmen 48 von 48 mit 80 Treffern und 19.680 Schritten je Richtung. Der größte Positionsfehler beträgt 9,1 × 10⁻¹³ Kartenpixel. Die Korrektur verwendet projizierte Viertelpixel und die Grenzen −6 und +6. Sie berücksichtigt gehaltene und neu angeschlagene Lenktasten getrennt. Bei erneutem Kontakt im letzten gesperrten Schritt unterhalb Tempo 64 verdoppelt die Routine bei `$81:9DC6` bei rollendem Kart nur die Y-Komponente.

Die Vergleichsgrößen sind Position, beide Komponenten der Bewegung, Tempo, Ausrichtung, Bewegungswinkel, Trefferzeit und Röhrengruppe. Die horizontale Projektion aus `$81:9E38` wird mit einer Näherung der Konsolenkamera ausgewertet. Weitere Blickwinkel, Sprünge, Münzverlust im GP, KI, Projektilkontakte und zwei Spieler in verschiedenen Abschnitten sind offen.

## S02 und S03 · Startampel und Drehzahlbegrenzer

Der [ROM-Test](../build/kart95-snes.py) beginnt bei `$0038 = 1`. Schritt 0 bezeichnet die erste Fahrberechnung bei Zählerstand 337. Vorher dauerte der Countdown 180 Schritte und zeigte Ziffern und ein zusätzliches Starttor. Die neuen Pakete verwenden 336 Schritte, bei 60 Schritten pro Sekunde also 5,6 Sekunden. Ältere Pakete ohne Ampelbilder behalten den kurzen Countdown.

Der [Starttest](../tests/kart95-signal.mjs) fährt die erste Strecke im Zeitfahren, Grand Prix und Match Race sowie die Arena mit interner Kartennummer 23. Pro Modus und Paket gibt es drei Fahrten. Ohne Gas, Vollgas ab −335 sowie Vollgas mit einer Pause von −108 bis einschließlich −97. Die Eingaben gehen direkt an beide Simulationen. Alle 24 ROM-Fahrten und 24 zusätzliche gespiegelte Kontrollen stimmen für die folgenden Messgrößen überein.

- **Anflug und Abflug.** In 438 aufeinanderfolgenden Schritten je Fahrt stimmen die sieben Objektpositionen, die Kacheln und die Palette mit dem Sprite-Speicher überein. Das Videobild folgt diesem Speicher um ein Bild. Am Ruhepunkt liegt Lakitu bei (36, 5), die Lampen bei (63, 21), (63, 29) und (63, 37). Die erste rote Lampe leuchtet ab −157, die zweite ab −92, die grüne ab −27. Die Hand wechselt gleichzeitig mit Grün. Bei +41 beginnt der sichtbare Aufstieg. Bei +103 sind alle Pixel aus dem Bild.
- **Motor.** In allen 8.040 geprüften Schritten vor der ersten Bewegung stimmen Drehzahl, Überdrehen und Startfreigabe. Die erste Reaktion auf Vollgas liegt beim GP bei −335, im Zeitfahren bei −323, im Match Race bei −317 und in der getesteten Arena bei −321 in Classic bzw. −317 in Horizons. Der erste Zuschlag ergibt 192. Ab 20.224 fällt die Drehzahl alle zwei Rennschritte um 640, bis sie unter 16.128 liegt. Loslassen während dieser Abregelung ändert den Abfall nicht. Danach gilt bei losgelassenem Gas wieder der normale Abzug von 384.
- **Pixel.** Der [Medientest](../tests/kart95-signal-media.py) vergleicht 15 Aufnahmen je Paket, darunter die Übergänge [vor Grün](../out/kart95-snes/pairs/classic-signal--28.png), [bei Grün](../out/kart95-snes/pairs/classic-signal--27.png) und [beim Abflug](../out/kart95-snes/pairs/horizons-signal-70.png). Alle 8.484 sichtbaren Pixelmitten in Classic und 8.139 in Horizons stimmen in RGB565 mit dem ROM-Bild überein. Die drei schwarzen Randzeilen in Classic sind ausgenommen. Auf der Startlinie in Schritt 0 traf zuvor je ein Pixel zufällig die Sollfarbe. Jetzt stimmen [711 von 711 in Classic](../out/kart95-snes/pairs/classic-gp-0.png) und [676 von 676 in Horizons](../out/kart95-snes/pairs/horizons-gp-0.png). Der Vergleich umfasst die undurchsichtigen Pixel von Lakitu und Ampel. Die horizontale Position folgt der Fensterbreite, die Figur behält quadratische Pixel.
- **Ton.** Zuvor verwendete der Import Befehl 1 für alle Modi. Die ROM meldet in `$0E18` für den GP Befehl 3, für die anderen Modi Befehl 2 und ab +79 Befehl 4. Das Spiel plant die hörbare Streckenmusik bei +85 ein. Der [Zeitvergleich](../out/kart95-snes/signal-timing.json) prüft den regulären Einstieg und einen späten Zuhörer mit nur jeder elften Nachricht. Die Tabelle enthält den Einsatz der gekürzten Ogg-Dateien und die mittlere spektrale Kosinusähnlichkeit zum Gesamtton der ROM in den hörbaren Abschnitten. Der beste Versatz innerhalb von ±4 Schritten beträgt jeweils null. Diese Zeiten wurden an denselben Aufnahmen eingestellt. Die Messung belegt weder identische Samples noch die Latenz am Lautsprecher.

| Modus | Classic ab Schritt | Ähnlichkeit | Horizons ab Schritt | Ähnlichkeit |
| --- | ---: | ---: | ---: | ---: |
| Zeitfahren | −143 | 0,9404 | −142 | 0,9370 |
| Grand Prix | −330 | 0,9391 | −329 | 0,9366 |
| Match Race | −139 | 0,9241 | −138 | 0,9287 |
| Arena | −143 | 0,9284 | −138 | 0,9023 |

Die [Classic-Ansicht](../shots/kart95-classic-signal.png) und die [Horizons-Ansicht](../shots/kart95-horizons-signal.png) zeigen den Start in der Windows-Version mit den LANcade-Anzeigen. Kameraanfahrt, Zeitnahme, der zweite Controller bei sehr frühem Gas und die Übertragbarkeit der ersten Drehzahlabfrage auf alle Strecken bleiben offen. Die gespiegelt gefahrenen Proben prüfen die Erweiterung gegen denselben Zeitverlauf.

## S01, S03, S05 und R06 · Rennstart und erste Kartkontakte

[Aufzeichnung](../build/kart95-snes.py) und [Wiedergabe](../tests/kart95-launch.mjs) erfassen 500 Starts mit insgesamt 126.276 Konsolenframes. Die Fahrten beginnen 179 Schritte vor der Freigabe. Schritt 0 entspricht dem Zählerstand 337 in `$0038`. Die Arena endet für diesen Vergleich bei Schritt 27 vor dem mittleren Itemfeld, die anderen Fahrten bei Schritt 79. Jede Eingabefolge wird zusätzlich mit umgekehrter Lenkung gegen die gespiegelten Koordinaten geprüft. Die 500 Spiegelungen sind Kontrollläufe.

Zeitfahren und Grand Prix verwenden Mario Circuit 1 und Alpine Pass 1 mit allen acht Originalfahrern. Die Grand-Prix-Läufe starten im ersten Rennen bei 50 und 100 cc. Zeitfahren, Zweierduell und Battle laufen mit 100 cc. Im Zweierduell auf denselben Strecken und in der zweiten Arena beider Pakete fahren Mario und Luigi mit getrennten Controllern. Die 64 zusätzlichen Zeitfahrten mit den Namen `check-*` prüfen kurze Gaspausen, Lenkung beim Fehlstart und Bremse beim Schnellstart für jeden Fahrer.

| Modus | Starts | Positionsfehler vorher Ø / Maximum in Kartenpixeln | Größter Tempofehler vorher in ROM-Einheiten | Größter Positions- und Tempofehler jetzt bei eingelesenen Tasten |
| --- | ---: | ---: | ---: | ---: |
| Zeitfahren | 168 | 78,08872 / 266,47656 | 1308 | < 10⁻¹² |
| Zweierduell | 62 | 35,38597 / 248,91406 | 1300 | < 10⁻¹² |
| Battle | 62 | 9,25442 / 67,01953 | 1278 | < 10⁻¹² |
| Grand Prix | 208 | 205,03173 / 453,55441 | 1324 | < 10⁻¹² |

Die Tabelle umfasst alle menschlichen Karts ab Schritt 0. Der [Vorherstand](../out/kart95-snes/launch-before.json) benutzte die externen Eingabezeiten und im GP ein anderes Startfeld. Für den direkten Vergleich mit externen Tasten enthält [diese Datei](../out/kart95-snes/launch-external.json) auch die verbleibenden Unterschiede. Der [Vergleich mit eingelesenen Tasten](../out/kart95-snes/launch-comparison.json) prüft zusätzlich vor dem Start Drehzahl, Bereitschaft und Überdrehen, danach Beschleunigung, beide Geschwindigkeitskomponenten, Lenkung, Fahr- und Blickrichtung, Schub und Münzen. Die Toleranz 10⁻⁸ fängt das Zurückrechnen aus Weltkoordinaten ab. Ein Positionsschritt der Konsole beträgt 1/256 Kartenpixel.

- **Drehzahl.** Die Routine bei `$80:9543` prüft jeden zweiten Schritt den bisherigen Wert. Außerhalb der Abregelung erhöht Gas ihn um 192. Loslassen senkt ihn um 384 bis auf 256. Bei durchgehendem Gas ab einem einzigen Tastendruck funktioniert auf den gemessenen hinteren GP-Plätzen, im Zeitfahren und Battle der Beginn von −128 bis −121. Im Zweierduell ist es −126 bis −123. Die Simulation verwendet für die beiden vorderen GP-Plätze das engere Fenster. Die Automatik gibt ab −60 Gas. Manuelle Eingaben bleiben vorher möglich.
- **Fehlstart.** Mario erhält bei durchgehendem Gas ab −179 eine Anfangsbeschleunigung von 0,75 statt 2. Beim Zeitfahren beträgt das Tempo im Schritt 37 damit 27,75 statt zuvor 94. Im Schritt 38 gilt wieder die normale Beschleunigung. Die hörbare Motordrehzahl folgt dem Zähler näherungsweise. Ein Tonhöhenvergleich mit der ROM steht aus.
- **Schub und Kontakt.** Ein erfolgreicher Start setzt den Schubzähler auf 24 und die Beschleunigung auf 50. Bei Mario im Classic-GP mit 50 cc und Gas ab −124 fällt das Tempo beim Kontakt in Schritt 22 von 1050 auf 541. Der Gegner weicht mit dem Vektor (−602, −899) aus. In Schritt 23 fällt der Münzstand von fünf auf vier. Der Schubzähler bleibt bis einschließlich Schritt 29 auf zwei. In Schritt 30 beschleunigt Mario wieder auf 591. In Schritt 45 folgt der zweite Kontakt mit Tempo 133,5. Der Zähler für Münzverlust verhindert einen zweiten sofortigen Abzug.
- **KI.** In den 208 Grand-Prix-Starts dieser Serie stimmen auch die sieben Gegner und alle Platzierungen. Die zusätzlichen Prüfserien unten zeigen die Grenzen dieses Ergebnisses.
- **Abtastung.** Bei identischen externen Eingaben stimmen 494 von 500 Fahrten der menschlichen Karts. In der zweiten Classic-Arena übernimmt die Konsole einzelne Tasten einen Schritt später. Bei `gate-129`, `gate-121`, `second-129`, `release`, `brake` und `steer` beeinflusst das die Simulation. Der größte Fehler beträgt 66,60547 Kartenpixel und 1182 Tempoeinheiten. Bei `lift` hat die verspätete Eingabe während des Schubs keine messbare Folge.
- **Weitere Strecken.** Der [Streckentest](../tests/kart95-worlds.test.mjs) prüft bei acht Teilnehmern für alle 40 Kurse die Plätze, Münzen und den Übergang zur Streckenführung in Normal bei 100 cc und in Mirror bei 200 cc. Er prüft auch andere Startreihenfolgen in allen vier Klassen. Hier fehlen weitere direkte ROM-Messungen, insbesondere spätere GP-Läufe und 150 cc. Die frische Testdatei bietet im GP zunächst 50 und 100 cc an.

### Grand Prix mit einem oder zwei Menschen

Die Messungen beginnen auf dem ersten Kurs beider Pakete bei 50 und 100 cc. Die [Aufzeichnung](../build/kart95-snes.py) wählt die Fahrer mit den beiden Controllern im Menü. Die [Wiedergabe](../tests/kart95-launch.mjs) stellt die Karts aus der normalen Lobbyreihenfolge zusammen. Erst danach vergleicht sie die Besetzung und die Koordinaten mit der ROM. Für die Spieler prüft sie zusätzlich alle oben genannten Werte. Für jedes KI-Kart prüft sie Position, Tempo, Kraft, Bewegungsvektor und Fahrwinkel. Platz, Sektor und KI-Stufe werden getrennt gezählt. Der [Einzelbericht](../out/kart95-snes/gp-report.md) nennt die ersten Abweichungen sowie den mittleren und größten Positionsfehler pro Fahrt. Die Vorherstände stammen aus unterschiedlichen Arbeitsschritten.

| Messreihe | Starts | Alle Menschen exakt vorher → jetzt | Alle KI-Karts exakt vorher → jetzt | Alle Plätze exakt jetzt | Positionsfehler der KI jetzt Ø / Max in Kartenpixeln |
|---|---:|---:|---:|---:|---:|
| Ein Mensch, bisherige Eingaben mit regulärer Lobby | 208 | 192 → 208 | 177 → 208 | 208 | 0 / 0 |
| Loslassen, erneutes Gasgeben, Bremsen, 15 Schritte links | 128 | 108 → 128 | 106 → 128 | 128 | 0 / 0 |
| Zweite Kontrolle mit 10 Schritten rechts, 18 links, Gasimpuls oder 20 Schritten Bremse | 128 | 96 → 128 | 95 → 128 | 128 | 0 / 0 |
| Zwei Menschen, 56 geordnete Fahrerpaare, fünf Eingabefolgen | 1.120 | 864 → 1.023 | 339 → 692 | 1.100 | 0,02894 / 9,62117 |
| Zu zweit, Gegenlenken, Bremsen und frühes Ausrollen | 256 | 94 → 203 | 0 → 38 | 220 | 0,11920 / 16,58527 |
| Zu zweit, späteres Loslassen, Lenken und Wiederanfahren | 192 | 74 → 154 | 20 → 55 | 180 | 0,11816 / 13,95722 |
| Zu zweit, weitere Paare und frühe Lenkung | 192 | 0 → 146 | 0 → 2 | 181 | 0,13709 / 14,91653 |
| Zu zweit, Vergleich der Sprite-Listen (`gp-cross`) | 128 | 37 → 87 | 0 → 4 | 106 | 0,15910 / 17,01473 |
| Zu zweit, weitere Fahrerpaare (`gp-follow`) | 256 | 85 → 210 | 0 → 4 | 228 | 0,13728 / 15,89731 |
| Zu zweit, neue Projektionskontrolle (`gp-view`) | 192 | 90 → 108 | 16 → 16 | 179 | 0,15986 / 17,72413 |

Jede Messreihe läuft zusätzlich gespiegelt. Die ersten Kontrollserien deckten weitere Fehler auf und dienen nach den Korrekturen als Regressionstests. Die Reihe `gp-view` ergänzt die bisherigen Kontrollen um beide Kameraursprünge, alle projizierten Koordinaten, die Nachbarauswahl und die gemessene Entfernung.

- **Rivalen und Rang.** In einem Feld mit den acht Originalfahrern bestimmt die Zeile des letzten menschlichen Fahrers in der Tabelle bei `$81:EE97` die Gegnerfolge. Der Host ordnet die vollständigen Sitze mitsamt Profil und Variante. Ab Lauf zwei gilt das vorherige Ergebnis. Die Rangfolge bei acht GP-Karts nutzt die Navigationssektoren und behält bei Gleichstand die bisherige Reihenfolge. Die [Lobbyprüfung](../tests/kart95-worlds.test.mjs) erfasst Fahrerwechsel, Botwechsel und Start. Der alte Vergleich mit vorgegebener ROM-Besetzung verdeckte die falsche Lobbyreihenfolge. Der frühere [Zwischenstand](../out/kart95-snes/launch-grid.json) bleibt als historische Messung erhalten.
- **Kontaktgrenze.** Bei der Prüfung in der Reihenfolge der Sprite-Liste gilt pro Achse das Intervall −4 bis einschließlich +3 Kartenpixel. Bei Linkslenkung mit Fahrerplatz 1 bleiben in Schritt 23 bei +4 beide Karts frei. Bei Rechtslenkung mit Mario und −4 trifft der letzte Schritt des Startschubs. Der Schub erhöht noch das Gewicht, bleibt bis Schritt 30 auf eins und endet in Schritt 31. Vorher fiel das Tempo in Schritt 23 auf 37 statt 568. Der Münzverlust folgt in Schritt 24. Beide Seiten sind mit und ohne Mirror in einem [separaten Test](../tests/kart95-worlds.test.mjs) festgehalten.
- **Abgeschlossene Rennschritte.** Die Konsole erhöht `$0038` vor der Bewegung. Gelegentlich zeigt ein Bildintervall nur einen Zwischenstand. Die Messung speichert diesen Stand separat und verwendet für die Auswertung den letzten Messpunkt desselben Rennschritts. Das betrifft auch Schritt 79 am Ende der Aufzeichnung. In der Hauptserie mit 290.080 Simulationsschritten gab es 295 zusätzliche Bildintervalle in Classic und 1.835 in Horizons. Davon entfallen 24 auf die zusätzliche Kontrolle am Ende. Die nachträgliche Zuordnung ändert die Zahl der vor der Korrektur vollständig passenden Fahrten nicht.
- **KI-Reihenfolge.** Die Routine bei `$80:A304` wählt anhand des Bildzählers `$0034` die Abfolge der Gegner. Für die sechs KI-Sitze mit Index 2 bis 7 wechseln sich 2–4–6, 6–4, 3–5–7 und 7–5–3 ab. Der Interrupt bei `$80:8B8F` setzt ein Signal bei Bildschirmzeile 211. Wenn die verbleibenden Abfragen entfallen, gelten bisheriges Lenkziel und bisherige Kraft weiter. Die Bewegung läuft weiter. Die KI-Stufe hängt am Rennzähler und kann beim Ausfall bis zum nächsten Durchgang unverändert bleiben. Auf dem Host schätzt [planOpponents](../app/games/kart95/simulation.mjs) das Zeitbudget aus dem aktuellen Zustand der beiden Karts, der Erholung nach Münzverlust, der Lenkung und dem Paket. Die gemessenen Raten sind Näherungen. Es fließen weder spätere ROM-Werte noch Browserzeit oder lokale Bildrate in die Fahrt ein.
- **Rückstoß.** `$80:A0EB` und `$80:A101` behandeln den Winkel −8.192 noch als rollenden Rückstoß. Bei +8.192 beginnt das Rutschen. Bei −8.192 steht der Fahrwinkel im Beispiel mit Peach und Luigi in Schritt 53 bei −8.032 statt beim bisherigen Wert 0. Die gespiegelte Fahrt vertauscht die Vorzeichen. Bei losgelassenem Gas entscheidet das vor dem Kontakt eingelesene Steuerwort. Wer vor dem Kontakt vom Gas geht, verliert den Restschub. Im Lauf mit Mario und Luigi und Loslassen ab Schritt 19 beträgt Luigis Tempo in Schritt 32 bei weiterem Ausrollen 635 statt 693. Bei erneutem Gas ab Schritt 24 beträgt seine Kraft in Schritt 30 bereits 4. Diese Grenzfälle prüft der [Modultest](../tests/kart95-worlds.test.mjs).
- **Ergebnis zu zweit.** In der Hauptserie stimmen beide Menschen in 548 von 560 Classic- und 475 von 560 Horizons-Fahrten. Bei gleichzeitigem Startschub steigt die Zahl von 0 auf 159 von 224. Der durchschnittliche Positionsfehler der Menschen über alle 1.120 Starts sinkt von 0,13548 auf 0,02105 Kartenpixel, der größte Fehler von 25,05460 auf 18,90460. Bei einem einzelnen Startschub des ersten Fahrers bleiben 32 Abweichungen. Die zusätzlichen Serien untersuchen andere Eingaben und andere Paarungen.
- **Abgrenzung der Messreihen.** Im Einzelbericht stehen die frühen Vergleichsstände und die Werte vor der DSP-Umstellung nebeneinander. Die vor dieser Umstellung gesicherten Messreihen enden auf `-projection-before`. Für die neue Reihe `gp-view` lief die vorher gesicherte Version von `race.mjs` in einem separaten Modul.

### K02 und K03 · Zweiter Kontakt im Startfeld

Die ROM prüft die Nachbarn in zwei unabhängigen Sprite-Listen. Pro Liste tauschen die Routinen bei `$81:82E8` und `$81:8328` nur das erste Paar mit umgekehrter Größenfolge. Die Prüfungen bei `$81:9751` und `$81:9777` verwenden die Reihenfolge der Karts und einen Mindestmaßstab von 224. Der Maßstab des eigenen Karts beträgt 264. Bei Maßstäben ab 512 liegen die erneuten Abfragen auf unterschiedlichen Rennschritten. Die Routine bei `$80:C76F` nimmt dabei ganze Kartenpixel, während `$80:C7BA` Viertelpixel nutzt. Die Winkel der beiden Kameras starten mit 192 und 0. Die gemeinsame Simulation verwendet beide Listen unabhängig von Bildschirmformat und Mausrad-Zoom.

- **Treffer an der Grenze.** In Classic bei 50 cc mit Peach und Koopa, Lauf `3-bend`, steht in Schritt 47 in der ersten Liste ein drittes Kart zwischen Fahrer 0 und Gegner 4. In der zweiten sind sie direkt benachbart. Der Abstand auf der X-Achse beträgt −4. Der Rückstoßvektor ist (245, 268). Ein sofortiges vollständiges Sortieren vertauscht die beiden und lässt den Treffer aus.
- **Richtung.** Im Lauf `2-right` mit Koopa und Bowser stehen der zweite Spieler und sein Gegner in Schritt 44 horizontal auf derselben Bildschirmspalte. Die Auswahl der Richtung bei `$81:9C31` hängt von der Bildschirmkoordinate ab. Der horizontale Impuls des Gegners wechselte von −428 auf den gemessenen Wert +469. Beide Beispiele stehen als [eigener Test](../tests/kart95-worlds.test.mjs) einschließlich der Spiegelungen bereit.
- **Lenkung während des Rückstoßes.** Bei zwei gleichzeitig getroffenen Karts kann die Lenkeingabe bereits anliegen, obwohl der Lenkeinschlag noch null ist. Ein Start der Lenkung in Schritt 28 oder 29 führte trotz gleicher Fahrerbewegung bis Schritt 32 zu unterschiedlichen KI-Kräften. Die Simulation merkt sich die gemeinsame Lenkeingabe vor dem letzten gesperrten Schritt. Das Zeitbudget bleibt geschätzt.

### K02 und K03 · Projektion und Ausweichen

- **Rechenweg.** Die [Projektion](../app/games/kart95/projection.mjs) verwendet die bei `$80:ACB6` gesetzten Werte für die beiden GP-Kameras. Die Blickrichtung wird vor der Bewegung erfasst, die Position danach. Beide Ansichten verwenden die Neigung `$3400`, die Entfernungen 256 und Viertelpixel. Die Routine normalisiert beide Achsen zusammen, rundet die Produkte einzeln und berechnet den Kehrwert mit zwei Korrekturschritten. Die Größenfolge nutzt den vorzeichenlosen 16-Bit-Wert. Bei einem Maßstab ab 512 bleibt das letzte Bildkoordinatenpaar stehen, die Größenprüfung erfolgt nur einmal in acht Schritten auf ganzen Kartenpixeln.
- **Einzelprüfung.** [192 zusätzliche Starts](../tests/kart95-projection.mjs) mit je zwei Ansichten, sieben anderen Karts und 79 Übergängen ergeben 212.352 Maßstäbe. Bei identischen Operanden lag die frühere Näherung 1.374 Mal in Classic und 1.411 Mal in Horizons daneben. Jetzt stimmen alle Maßstäbe, 201.633 neu projizierte Koordinatenpaare und die beibehaltenen Werte. Auch 3.840 Nachbarwahlen und 3.648 Abstandsberechnungen lassen sich aus den protokollierten Listen und Positionen reproduzieren. Dieser isolierte Rechentest arbeitet mit den ROM-Operanden. Die nachfolgenden Fahrvergleiche erhalten ausschließlich Eingaben.
- **Ausweichen.** Die Routine bei `$81:B20C` liest den Vorgänger aus der bisherigen Sprite-Liste. Erst zwei Schritte später folgt der Abstand zum gespeicherten Ursprung. Bei `right-10` mit Bowser bleibt in Schritt 68 Gegner 5 ausgewählt. Gegner 6 kommt erst in Schritt 72 an die Reihe. Bei Mario in `left-18` auf Mario Circuit 1 mit 50 cc liegt Gegner 6 in Schritt 73 auf Zeile −120. Erst ab −119 weicht er aus. Der [Modultest](../tests/kart95-worlds.test.mjs) hält beide Grenzfälle auch gespiegelt fest. Damit verschwinden die letzten neun Abweichungen der sieben KI-Karts bei den 464 Einzelstarts.
- **Steuerzeit.** Beim ersten Durchlauf unterscheiden sich zwei schon beim Start entgegengesetzt gelenkte Karts von zwei erst später einlenkenden. Der Host berücksichtigt den Lenkeinschlag beim ersten KI-Durchgang und die Bremse. Die Anzahl der Zweierfahrten mit korrekter KI-Bewegung bis Schritt sieben steigt von 1.969 auf 2.105. Das Rechenzeitmodell bleibt eine Schätzung, besonders nach dem ersten Rückstoß.
- **Direkter Vorhervergleich.** In den 2.144 bisherigen Zweierfahrten stimmen bei allen bis einschließlich Schritt 42 beide Menschen und die acht Plätze. In Schritt 43 weichen jetzt 44 statt 40 Spielerpaare ab. Bis Schritt 79 steigt die Zahl durchgehend passender Spielerpaare von 1.751 auf 1.823, aller sechs KI-Karts von 706 auf 795 und aller Plätze von 1.986 auf 2.015. Der mittlere Positionsfehler fällt bei Menschen von 0,07008 auf 0,04062 und bei der KI von 0,12873 auf 0,07810 Kartenpixel. Das Maximum der Menschen bleibt 25,33644. In `gp-cross` und `gp-follow` stimmen 60.735 statt 60.426 von 61.440 Listen und 441.119 statt 428.469 von 485.376 Maßstäben. Hier wirken sich bereits abweichende Fahrwege weiter aus.
- **Neue Kontrolle.** In `gp-view` starten die Fahrer mit anderer Paarung und sechs Tastenfolgen pro Klasse. Die 192 Läufe werden getrennt von den bisherigen Serien gezählt. Bis Schritt 79 steigen die vollständig passenden Spielerpaare von 90 auf 108, die Rangfolgen von 170 auf 179. Nur in 16 Fahrten stimmen alle sechs Gegner durchgehend. Über alle 192 Fahrten sinkt der mittlere Spielerfehler von 0,33644 auf 0,17374 Kartenpixel, der größte von 25,64964 auf 24,91908. Die Abweichungen beim hinteren Nachbarn sinken von 2.540 auf 692 und bei der zwischengespeicherten Entfernung von 5.758 auf 2.708. Beim Lenken nach außen steigt der mittlere KI-Fehler leicht von 0,16105 auf 0,16251. In allen Serien gelten dieselben Grenzen zusätzlich für Mirror.
- **Grenzen des damaligen Stands.** Der direkte Vergleich betraf nur die ersten 80 Rennschritte auf dem ersten Kurs beider Pakete bei 50 und 100 cc. Ab Reisegeschwindigkeit, besonderen Feldern oder Items griff die bisherige Streckenführung. Längere Überholvorgänge, weitere Strecken und spätere Läufe eines Cups sind offen.

### K01, K02 und R06 · Grand Prix nach dem Start

Der [Fahrvergleich](../tests/kart95-gp-route.mjs) erfasst auf Mario Circuit 1 und Alpine Pass 1 je acht Fahrer bei 50 und 100 cc. Pro Lauf fahren ein Mensch und sieben Rivalen mit den Original-Items ohne Drift-Turbo. Als Eingabe dienen ausschließlich die vom Spiel eingelesenen Tasten. Die 192 Aufzeichnungen mit Snes9x 1.63 af870e0 umfassen ab Grün 136.256 Rennschritte und damit 1.090.048 einzelne Kartzustände. Die zusätzlichen Mirror-Läufe spiegeln Eingaben und Sollkoordinaten derselben Aufnahmen.

**Messumfang.** In jedem Schritt werden für alle acht Plätze Position, beide Vektorkomponenten, Geschwindigkeit, Bewegungswinkel, Beschleunigung, Platz, Zone und Linienüberfahrten geprüft. Bei den sieben KI-Karts kommen Zielrichtung und Fahrstil hinzu. Ein einziger Unterschied ab Grün macht die ganze Fahrt in der Spalte „Exakt“ ungültig. Die Toleranz von 10⁻⁸ fängt nur Rundungsreste der Umrechnung ab. Die Positionsfehler sind nach Karts und Schritten gewichtete Mittel und Maxima in Kartenpixeln. Die Links führen zu den Einzelwerten und zum ersten Fehler je Kart, einschließlich Mirror.

| Serie | Schritte je Fahrt | Exakt vorher → jetzt | Ø vorher → jetzt | Maximum vorher → jetzt |
|---|---|---|---|---|
| [Anfahren, Lenken und Warten](../out/kart95-snes/gp-route-report.md) | 480 oder 1.800 | 0 → 32 von 32 | 139,25662 → 0 | 1.036,05730 → 0 |
| [Gas lösen und wieder anlegen](../out/kart95-snes/gp-route-check-report.md) | 640 | 0 → 32 von 32 | 65,55536 → 0 | 436,43560 → 0 |
| [Bremsen und Gegenlenken](../out/kart95-snes/gp-route-holdout-report.md) | 720 | 0 → 32 von 32 | 73,82239 → 0 | 747,45786 → 0 |
| [Weitere Wandfahrten](../out/kart95-snes/gp-route-wall-report.md) | 720 | 0 → 32 von 32 | 72,27996 → 0 | 468,95178 → 0 |
| [Überholen und Ausrollen](../out/kart95-snes/gp-route-pass-report.md) | 600 | 0 → 32 von 32 | 62,23726 → 0 | 373,65242 → 0 |
| [Unabhängige Kontrolle](../out/kart95-snes/gp-route-mix-report.md) | 768 | 0 → 32 von 32 | 77,30300 → 0 | 498,09069 → 0 |

Die ersten beiden Serien dienten der Abstimmung. Die dritte ergab beim ersten unabhängigen Lauf 26 Treffer. Nach den Korrekturen am Wandkontakt und an der Bremswirkung bei seitlichem Rückstoß stimmten 30. Die vierte und fünfte Serie zeigten jeweils zwei weitere Abweichungen beim Kartkontakt. Erst nach deren Korrektur entstand die sechste Serie mit einer neuen Kombination aus Gas, Gegenlenken, Bremsen und Rollen. Hier stimmten alle 32 Fahrten auf Anhieb. Die Vorherwerte der letzten drei Serien verwenden die frühere KI mit der jeweils aktuellen Wandphysik. Die historischen lokalen Protokolle enthalten jeweils eine Ausführung der früheren Simulation. Deren Item-Zufall kann die Werte beeinflussen. Die Berichte kennzeichnen fehlende Vorherdateien auf neuen Installationen.

**Änderungen.** Der [Import](../build/kart95-import.mjs) liest pro Navigationsziel zwei Bits für das Tempo aus. Die [Rennsimulation](../app/games/kart95/simulation.mjs) berücksichtigt bei der Tempowahl die Zone, den Fahrstil, die Rangfolge, den Abstand und die Runde. Die Reihenfolge bei gleichzeitigen Zonenwechseln beeinflusst die nachfolgende Beschleunigung. Außerhalb des Rasters verwendet die KI die ganzzahlige Winkeltabelle. Die Kontaktsuche prüft die Nachbarn in der bisherigen Reihenfolge mit dem Maßstab nach der Bewegung. Bei einem schwereren KI-Kart entscheidet dessen Position auf der unteren Ansicht über die Abprallseite. Im Einzelspiel wird dafür die horizontale Kartenprojektion angenähert. Der reale Fensterzoom spielt keine Rolle.

**Fahrfehler.** Bei neutralem Steuerwort und streifender Wandberührung bleibt der letzte Kraftwert für den ersten freien Schritt erhalten. Beim erneuten Anstoßen unter drei Geschwindigkeitseinheiten konnte ein noch auf sicherem Boden fahrendes Kart zum Rücksetzpunkt springen. Toad prallt jetzt auch in Classic bei Schritt 304 und in Horizons bei Schritt 301 ab. Der Schutz für Karts, die bereits in einer festen Zelle stehen, bleibt bestehen. Ein streifender Kartkontakt unter Gas kann noch bei der späteren Bremsbetätigung den Motor eingekuppelt halten.

**Kartkontakt.** Bei Peach auf Alpine Pass 1 wich bei 50 cc in Schritt 150 der Bewegungswinkel ab. Ohne Gas bleibt beim Streifen des Gegners während der Sperre nun der Kurs erhalten. Bei 100 cc entscheidet in Schritt 113 die Position des schwereren Gegners auf der unteren Karte über die Seite des Stoßes. Der Winkel stimmt jetzt mit −4.608 statt 2.560 und die Geschwindigkeit mit 768,875 statt 767,875. Bei gleichem Gewicht bestimmt die Reihenfolge der beiden Karts in der Projektionsliste, wer beim Austausch der Geschwindigkeitsvektoren den Zusatzimpuls erhält. Das korrigiert Koopa auf Mario Circuit 1 in Schritt 129 sowie Peach auf Alpine Pass 1 in Schritt 101 der fünften Serie.

**Offen.** Bei Rampen, Gefahren, aktiven Items, längerem Stillstand in einer Zone sowie bei 200 cc und älteren Paketen bleibt die bisherige Streckenführung als Übergang erhalten. Die fahrerspezifischen KI-Angriffe sind im folgenden Abschnitt getrennt geprüft.

**Weitere Prüfungen.** Bei den 2.144 früheren Starts mit zwei Menschen steigen die bis Schritt 79 passenden Spielerpaare von 1.823 auf 1.832, die passenden KI-Felder von 795 auf 911 und die korrekten Platzierungen von 2.015 auf 2.067. Die [zusätzlichen 192 Starts](../out/kart95-snes/gp-report.md) ergeben 110 passende Spielerpaare, 36 vollständige KI-Felder und 181 Rangfolgen. Der [Streckentest](../tests/kart95-worlds.test.mjs) prüft unabhängig von der ROM je eine vollständige Runde mit sieben Gegnern bei 100 cc auf 40 Kursen in beiden Richtungen. Alle 560 Karts erreichen das Ziel. Die vorhandenen 563 Bildpaare decken Ausschnitte der bisherigen Tests ab. Sie sind kein Bildvergleich aller hier beschriebenen Überholvorgänge.

Die Messung benötigt die lokalen Pakete mit Zonentempo. Die Historie bleibt beim erneuten Aufruf erhalten.

```powershell
$rom = 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc'
$patch = 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
foreach ($flag in '--gp-route','--gp-route-check','--gp-route-holdout','--gp-route-wall','--gp-route-pass','--gp-route-mix') {
    python build/kart95-snes.py $rom $flag
    python build/kart95-snes.py $rom $flag --patch $patch
}
node tests/kart95-gp-route.mjs
node tests/kart95-gp-route.mjs --check
node tests/kart95-gp-route.mjs --holdout
node tests/kart95-gp-route.mjs --wall
node tests/kart95-gp-route.mjs --pass
node tests/kart95-gp-route.mjs --mix
```

### I13 · KI-Angriffe im Grand Prix

**Referenz.** Für Mario Circuit 1 und Alpine Pass 1 fahren alle acht Fahrer bei 100 cc sowie in einer zweiten Serie bei 50 cc mit anderen Gasgrenzen. Die Steuerung im [Rekorder](../build/kart95-snes.py) folgt nur während der Aufnahme dem Richtungsgitter. Der [Fahrvergleich](../tests/kart95-gp-rivals.mjs) bekommt den Startzustand einschließlich Zufallswert und die aufgezeichneten Tasten. Er übernimmt weder die Positionen noch die Zielwahl aus dem weiteren ROM-Lauf. Ab Grün zählen maximal 5.300 Rennschritte oder fünf Runden. Die 32 Mirror-Fahrten verwenden gespiegelte Eingaben und Sollwerte. Die zweite Serie wurde nach der ersten auch zur Fehleranalyse verwendet und ist damit kein unberührter Abschlusstest.

**Was im Spiel geändert wurde.** Im Achter-GP mit den neun Original-Items entscheidet der [KI-Code](../app/games/kart95/rivals.mjs) anhand von Platz, Runde, Nachbarkart, Abstand, Bildposition und gemeinsamem Zufallszustand. Die Tabellen stammen aus beiden bereitgestellten Fassungen. Die KI kann einen Stern verwenden oder Banane, grünen Panzer, Ei, Feuerball und Schrumpfpilz einsetzen. Der Wurf zielt vier Navigationszonen voraus. Die zwei Objektplätze werden bei Bedarf wiederverwendet. Der Feuerball übernimmt den Winkel des Platzes. Die Grafiken liegen in jedem Paket separat. Eigene Itemauswahlen und Gastfahrer behalten ihre bisherige Vergabe. Andere Feldgrößen verwenden weiterhin die erweiterte Rennlogik.

**Prüfung der Einzelteile.** Der [Komponententest](../tests/kart95-rival-items.mjs) führt die Wartezeit, Auswahl, Sperre, Zufallsfolge und Sternzeit selbst fort. Rang, Nachbarn, Entfernungen, Projektion, Status und Eingangstempo stammen hier pro Schritt aus der ROM. In 168.259 Schritten stimmen alle 109 Auslösungen, darunter 27 Sterne, und die Sternzähler aller sieben KI-Karts. Für die 82 Objekte liefert die ROM zusätzlich die Bewegung des Werfers und den belegten Platz. Bei 82.069 Schritten stimmen Position, Höhe und Geschwindigkeitsvektor einschließlich der Haltephase. Der Test endet beim Treffer, Verschwinden oder erneuten Belegen. Nach einem neuen Kontakt prüft er den Sperrzähler des Objekts nicht weiter. Die anschließende Trefferwirkung und die Zielwahl aus frei berechneten Kartpositionen sind damit nicht belegt.

**Fahrfehler und Berührungen.** Bei streifendem Kontakt ohne Gas übernimmt die ROM bei `$80:A0F2` das zuvor gehaltene Steuerwort als Schlupfwinkel. Bei niedrigem Tempo bleibt dessen Lenkrichtung bis zur Freigabe wirksam. Beim Lösen der Lenkung bleibt ein exakt negativer Freigabewert von beispielsweise −96 erhalten. Die Münze von Schritt 225 auf Mario Circuit 1 bei Fahrer 7 und 50 cc erhöht die Geschwindigkeitsgrenze bereits in diesem Schritt. Eine KI auf der ursprünglichen Zonenführung verliert bei wiederholtem Kartkontakt nicht die Gewichtsstufe eines menschlichen Fahrers mit null Münzen.

**Freie Simulation vor der Kontaktkorrektur.** [Historischer Ausgangslauf](../out/kart95-snes/gp-rivals-before.json) und [Ereignislisten nach Einführung der KI-Angriffe](../out/kart95-snes/gp-rivals-attack.json). Positionen in Kartenpixeln. Das Mittel ist über alle Rennschritte gewichtet. Die Werte nach dem ersten Fehler enthalten auch den weiteren Verlauf mit unveränderter Tastenspur. Ein passender Angriff erfordert dieselbe Fahrerkennung, denselben Befehl und denselben Schritt. Die ursprüngliche Fassung erzeugte keinen dieser KI-Befehle.

| Kurs und Klasse | Schritte | Erster Positionsfehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt | Befehle jetzt / ROM | Davon passend |
|---|---:|---|---|---|---:|---:|
| Mario Circuit 1, 100 cc | 41.059 | 152 → 1.272 | 317,02 → 193,45 | 1.235,09 → 1.115,69 | 23 / 32 | 16 |
| Mario Circuit 1, 50 cc | 42.400 | 67 → 1.720 | 306,21 → 267,85 | 1.270,97 → 1.255,09 | 13 / 45 | 11 |
| Alpine Pass 1, 100 cc | 42.400 | 95 → 716 | 222,73 → 182,08 | 1.099,62 → 1.099,06 | 4 / 5 | 2 |
| Alpine Pass 1, 50 cc | 42.400 | 102 → 633 | 368,56 → 277,29 | 1.193,36 → 1.271,46 | 11 / 27 | 3 |
| Beide Pakete | 168.259 | 67 → 633 | 303,52 → 230,46 | 1.270,97 → 1.271,46 | 51 / 109 | 32 |

**Zwischenstand vor der Kontaktkorrektur.** Drei statt einer Spielerfahrt stimmen über die gesamte Messdauer in der Position. Keine der 32 Fahrten stimmt bei allen sieben Gegnern durchgehend. Bei Fahrer 3 auf Mario Circuit 1, 100 cc, stimmen alle sieben Befehle und die Spielerposition bis zum Ziel. Ein Gegner weicht in Schritt 4.923 von 4.927 ab. Bei Fahrer 2 auf demselben Kurs bleibt die Spielerposition korrekt, die dritte Sternaktivierung kommt aber in Schritt 4.414 statt 4.518. In Horizons bei 50 cc steigt der maximale Fehler. Offen bleiben insbesondere Kontakte der KI untereinander, die Rückkehr zur Zonenführung nach einem Hindernis, Treffer und Abwehr, Bild und Ton der Angriffe, weitere Kurse, 150 cc und zwei menschliche Fahrer. Die gespiegelten Fahrten ergeben dieselben Befehle und ersten Positionsabweichungen wie die normalen.

#### K02, K03, K05, K07 und I13 · Kontakte im laufenden Grand Prix

**Änderung.** Beide Waffenplätze nehmen am Sortieren der sichtbaren Objekte teil. Die Reihenfolge bestimmt, welche Karts und Gegenstände unmittelbar nebeneinander liegen und an welcher Seite der Trefferbereich endet. Der Abstandsvergleich verwendet die Runde des vorausfahrenden Karts. Im Einzelspieler-GP reicht das Zurücksetzen eines Karts allein nicht aus, um den Hintermann aufrücken zu lassen. Im Zweispieler-GP bleibt der Sektorvergleich erhalten. Der Versuch mit der Einzelspielerregel verursachte in Classic 800 falsche Platzierungswerte statt acht in der Serie mit 1.120 Starts.

Bei einem Streifstoß ohne Gas bleibt die letzte Lenkrichtung wirksam. Beim Sternstoß bleibt die vorhandene Schräglage während der Sperre erhalten. Auf Mario Circuit 1 bei 50 cc, Fahrer 2, trifft die KI in Schritt 1.733. Beim Ende des Drehers in Schritt 1.809 und bei der erneuten Beschleunigung in Schritt 1.838 stimmen die Bewegungswerte. Die Spielerposition stimmt bis zum letzten Schritt. Bei Fahrer 6, 100 cc, verhindert die Kontaktsperre des Schrumpfpilzes einen zusätzlichen Treffer. Hier verschiebt sich der erste Positionsfehler von Schritt 1.544 auf 4.364.

Die KI behält bei einem Wandstoß die Zonensteuerung und beschädigt zerbrechliche Blöcke. Ohne den Blocktreffer blieben im Rundentest sechs Fahrer auf Vanilla Lake 1 hängen. Beim Ausweichen vor einem KI-Item hängt die Entscheidung vom Platz des Werfers und der unteren fünf Bits der Rennuhr ab. Der [Grenztest](../tests/kart95-worlds.test.mjs) stellt Nachbarschaft und Phasen vor und nach 16 beziehungsweise 30 gezielt her. Er prüft beide Pakete, beide Richtungen, eine Sperre von sieben Schritten, den halben Bewegungsvektor beim Schrumpfen und einen Sprung über 36 Schritte mit einem Scheitel von 4.195/256 Kartenpixeln. Das ist ein Test der Simulation. Der unabhängige ROM-Vergleich darunter prüft die tatsächlichen Verläufe.

**Gleiche Eingabefolgen nach der Korrektur.** [Ausgangszustand mit KI-Angriffen](../out/kart95-snes/gp-rivals-attack.json), [gesicherte Ereignislisten nach der Kontaktkorrektur](../out/kart95-snes/gp-rivals-contacts.json). Die ersten drei Fehlerspalten betreffen den Spieler. Ein vollständiges Feld erfordert alle acht XY-Verläufe, alle sieben gegnerischen Höhen und Blickrichtungen und alle Angriffsbefehle ohne zusätzlichen Befehl über die gesamte Messdauer. Die Toleranz für Koordinaten beträgt 10⁻⁸ Kartenpixel und liegt deutlich unter der Messauflösung von 1/256 Pixel.

| Kurs und Klasse | Erster Fehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt | Passende Befehle vorher → jetzt / ROM | Spieler exakt | Feld exakt |
|---|---|---|---|---|---:|---:|
| Mario Circuit 1, 100 cc | 1.272 → 3.638 | 193,45 → 30,14 | 1.115,69 → 923,20 | 16 → 30 / 32 | 4/8 | 2/8 |
| Mario Circuit 1, 50 cc | 1.720 → 2.217 | 267,85 → 90,02 | 1.255,09 → 1.126,43 | 11 → 28 / 45 | 4/8 | 4/8 |
| Alpine Pass 1, 100 cc | 716 → 3.160 | 182,08 → 29,78 | 1.099,06 → 787,64 | 2 → 5 / 5 | 6/8 | 6/8 |
| Alpine Pass 1, 50 cc | 633 → 1.574 | 277,29 → 60,02 | 1.271,46 → 1.050,37 | 3 → 24 / 27 | 5/8 | 5/8 |
| 168.259 Schritte | 633 → 1.574 | 230,46 → 52,67 | 1.271,46 → 1.126,43 | 32 → 87 / 109 | 19/32 | 17/32 |

Bei den sieben Gegnern tritt der erste Positionsfehler in Schritt 1.547 auf. Über alle Gegner und Schritte beträgt der mittlere Fehler 26,55, der größte 1.062,46 Kartenpixel. Von 94 erzeugten Befehlen passen sieben nicht zur ROM. 22 der 109 erwarteten Befehle fehlen oder weichen ab.

**Folgetreffer bei gesperrter Lenkung.** Die [erste Kontrolle](../out/kart95-snes/gp-rivals-control-before.json) mit Gas ab −125 deckte ein Problem bei einem zweiten Stoß im letzten gesperrten Schritt auf. In Classic, Fahrer 7 bei 100 cc, bleibt die Eingabe $8200 bei Schritt 226 erhalten, obwohl das Steuerkreuz inzwischen in die Gegenrichtung zeigt. Die Simulation verwendet jetzt für den Motor dasselbe gespeicherte Steuerwort wie für die Lenkung. In dieser Fahrt verschiebt sich der erste Positionsfehler von Schritt 235 auf 1.081 und bei Fahrer 1 von 245 auf 3.970. Damit zählt die [erste Kontrolle](../out/kart95-snes/gp-rivals-control-contacts.json) jetzt zu den zur Abstimmung verwendeten Vergleichsfahrten. Ein wiederholtes Videointervall bei Horizons wurde separat gezählt.

| Paket | Schritte | Erster Spielerfehler vorher → jetzt | Spieler Mittel vorher → jetzt | Spieler Maximum vorher → jetzt | KI Mittel vorher → jetzt | KI Maximum vorher → jetzt | Passende Befehle vorher → jetzt / ROM |
|---|---:|---|---|---|---|---|---|
| Classic | 42.358 | 235 → 1.081 | 157,84 → 89,09 | 1.014,37 → 1.023,91 | 55,96 → 16,01 | 420,80 → 420,80 | 23 → 25 / 29 |
| Horizons | 42.400 | 1.727 → 1.727 | 76,58 → 65,81 | 1.146,99 → 995,46 | 21,50 → 21,98 | 614,68 → 567,64 | 12 → 12 / 19 |
| Beide | 84.758 | 235 → 1.081 | 117,19 → 77,44 | 1.146,99 → 1.023,91 | 38,72 → 19,00 | 614,68 → 567,64 | 35 → 37 / 48 |

Die acht durchgehend passenden Spielerfahrten und sechs exakten Felder bleiben erhalten. In Classic steigt das Maximum beim Spieler und in Horizons der mittlere Fehler der Gegner leicht. Die KI weicht erstmals bei Schritt 1.089 statt 238 ab.

**Damals unabhängige Kontrolle.** [16 weitere Fahrten](../out/kart95-snes/gp-rivals-holdout-contacts.json) mit Gas ab −126, vertauschten Geschwindigkeitsklassen und anderen Gasgrenzen. Diese Serie diente später zur Untersuchung der Folgetreffer. Die Tabelle zeigt den damaligen Stand. Alle 64 gespiegelten Wiederholungen der drei Serien bestätigen dieselben Fehlerzeitpunkte, Befehle und Positionsstatistiken wie die normalen Läufe.

| Paket | Schritte | Erster Fehler Spieler / KI | Spieler Mittel / Maximum | KI Mittel / Maximum | Passend / erzeugt / ROM | Spieler exakt | Feld exakt |
|---|---:|---|---|---|---|---:|---:|
| Classic | 41.227 | 762 / 764 | 133,41 / 1.181,21 | 64,82 / 1.060,11 | 25 / 25 / 37 | 3/8 | 3/8 |
| Horizons | 42.400 | 241 / 243 | 44,29 / 1.035,21 | 13,36 / 898,95 | 9 / 9 / 11 | 7/8 | 7/8 |
| Beide | 83.627 | 241 / 243 | 88,23 / 1.181,21 | 38,73 / 1.060,11 | 34 / 34 / 48 | 10/16 | 10/16 |

**Stand vor der nächsten Korrektur.** Die größte damalige Abweichung auf Alpine Pass 1 betrifft Fahrer 2 bei 100 cc. Die erste Abweichung in Schritt 241 liegt vor den beiden ausgebliebenen Angriffen. Die Fehlermittel enthalten auch den gesamten weiteren Verlauf mit unveränderter Eingabe. Ausweichen bei mehreren zeitgleichen Treffern, Plattdrücken nach dem Schrumpfpilz, Bergung nach einem Angriff, Folgerennen, 150 cc und weitere Strecken sind nicht vollständig gegen die ROM geprüft. Die 192 kürzeren GP-Vergleiche mit allen acht Karts stimmen weiterhin in beiden Richtungen. Die Prüfung mit zwei Menschen ergab 1.024 von 1.120 passenden Starts für die Spieler und 702 für die KI. Die 102 automatisierten Tests einschließlich aller 320 Strecken-, Klassen- und Richtungskombinationen bestanden. Gleiches gilt für den Fahrbarkeitstest der 560 KI-Karts und die Erzeugung von 563 Bildpaaren. Letztere belegen keine vollständige grafische Übereinstimmung der KI-Angriffe.

#### K02, K03, B07 und R06 · Folgetreffer und Fahrwerte im GP

Bei gleicher Spielerposition können Motor, Richtung oder Münzstand schon abweichen. Deshalb enthält jeder Rennschritt jetzt zwölf weitere Prüfwerte für den Menschen. Der [Vergleich](../tests/kart95-gp-rivals.mjs) erfasst beide Geschwindigkeitskomponenten, Motorkraft inklusive Nachkommastellen, Kartausrichtung, Bewegungsrichtung, Blickrichtung, Lenkeinschlag, Schlupf, Neigung, Tempo, Münzen und Rang. Jede Spalte hat einen eigenen ersten Fehler mit Ist und Soll, Anzahl, Mittel und Maximum. Der Zielschritt zählt mit. Winkel werden als kürzeste Differenz im 16-Bit-Kreis verglichen.

**Nachgestellte Übergänge**

- Bei einem weiteren Treffer während des Rückstoßes bleiben Eingabe und letzte Motorkraft getrennt gespeichert. Am positiven Restwinkel 64 löst sich der Dreher beim Erreichen der Null. Der Motorschub folgt einen Schritt später. Bei einem Kart ohne Münzen wird zwischen GP- und Duellkontakt unterschieden.
- Eine aufgenommene Münze hinterlässt den Belag des jeweiligen Streckenthemas. Auf Alpine Pass 1, Fahrer 2 bei 100 cc mit Gas ab −126, lag der erste Positionsfehler zunächst bei 241. Nach dem korrigierten Rückstoß blieb ein Fehler in Schritt 2.557. Der unmittelbar zuvor aufgenommene Münzplatz lieferte noch Material 82 statt 64. Nun stimmen dort alle 5.300 Schritte. [240 Streckentests](../tests/kart95-worlds.test.mjs) prüfen die Oberfläche beim Host, beim Anwenden des Zustands nach Wiedereinstieg und bei einer erneuten Freigabe mit eigener Itemauswahl. Diese Tests prüfen die Implementierung, keine 240 ROM-Fahrten.
- Bei einer Banane unterscheiden sich die beiden Drehrichtungen beim Anhalten. Die negative Richtung verwendet 1.152 Winkeleinheiten pro Schritt, die positive 2.560. Die Wartezeit von 28 Schritten hängt vom Erreichen der Rückansicht und der Größe des Karts ab. Mirror kehrt die Eingaben und Winkel um.
- Ein neues KI-Item wird direkt hinter dem Werfer einsortiert. Für die Projektion liegt es zunächst vier Schritte acht Kartenpixel hinter dem Kart. Für Treffer gilt die tatsächliche Weltposition des Items. Diese Unterscheidung beeinflusst auch die Reihenfolge der Kartkontakte.
- Bei Gas ab −125 trifft in Classic, Fahrer 2, ein Kart in Schritt 2.459 den bereits drehenden Spieler. In Horizons, Fahrer 4, passiert dasselbe in Schritt 1.747. Die neuen Vektoren betragen (−755, −312) und (−608, 60). Während der acht gesperrten Schritte ruht die Drehung. Der Gegner übernimmt den Nullvektor. Danach gleicht er seine Fahrtrichtung in Schritten von 1.536 Winkeleinheiten an die bisherige Blickrichtung an, bevor er zur Streckenführung zurückkehrt. Beide Läufe stimmen jetzt in allen geprüften Werten bis Schritt 5.299 überein.
- Beim letzten Überqueren der Ziellinie übernimmt die KI bereits die Steuerung des menschlichen Karts. Der alte Schlupf bleibt noch im Register. Die übrigen Karts werden weiterberechnet. Das belegt den Übergang auf der Linie, das weitere Ausrollen im GP ist offen.

**Gleiche Startbedingungen und Tastenfolgen.** Links stehen die Werte vor diesen Änderungen. Die Spalte Feld umfasst die acht Positionen, sieben KI-Höhen und Blickrichtungen sowie die komplette Folge der KI-Befehle. Die letzte Spalte verlangt zusätzlich alle zwölf Fahrwerte des Menschen in jedem Schritt. Hierfür gibt es keinen historischen Vergleich. Mittel und Maximum sind in Kartenpixeln angegeben. Alle Schritte nach dem ersten Fehler bleiben in der Auswertung.

| Messreihe | Schritte | Spieler exakt | Feld exakt | Passende Befehle / ROM | Zusätzliche Befehle | Feld mit Fahrwerten |
|---|---:|---|---|---|---|---:|
| [Gas ab −127](../out/kart95-snes/gp-rivals-spin.md) | 168.259 | 19 → 25 / 32 | 17 → 21 / 32 | 87 → 97 / 109 | 7 → 4 | 20/32 |
| [Gas ab −125](../out/kart95-snes/gp-rivals-control-spin.md) | 84.758 | 8 → 13 / 16 | 6 → 9 / 16 | 37 → 46 / 48 | 2 → 2 | 9/16 |
| [Gas ab −126](../out/kart95-snes/gp-rivals-holdout-spin.md) | 83.627 | 10 → 15 / 16 | 10 → 13 / 16 | 34 → 47 / 48 | 0 → 0 | 13/16 |
| Gesamt | 336.644 | 37 → 53 / 64 | 33 → 43 / 64 | 158 → 190 / 205 | 9 → 6 | 42/64 |

| Gas ab | Erster XY-Fehler Spieler | Spieler Mittel | Spieler Maximum | Erster XY-Fehler KI | KI Mittel | KI Maximum |
|---|---|---|---|---|---|---|
| −127 | 1.574 → 3.416 | 52,67 → 21,23 | 1.126,43 → 1.062,01 | 1.547 → 2.207 | 26,55 → 8,18 | 1.062,46 → 1.062,46 |
| −125 | 1.081 → 3.793 | 77,44 → 7,24 | 1.023,91 → 811,58 | 1.089 → 3.806 | 19,00 → 2,34 | 567,64 → 420,80 |
| −126 | 241 → 2.911 | 88,23 → 11,10 | 1.181,21 → 818,49 | 243 → 2.587 | 38,73 → 2,03 | 1.060,11 → 441,82 |

**Damals separate Kontrolle.** Für [16 weitere Aufnahmen](../out/kart95-snes/gp-rivals-audit-spin.md) beginnt das Gas bei −124, die Klasse wechselt nach jeweils zwei Fahrern. Die Gasgrenzen betragen 785 bzw. 836 plus dreimal Fahrerindex. Diese Reihe wurde zunächst zur Kontrolle mitgeführt und später zur Untersuchung der Rückstöße verwendet. Für die damalige Tabelle fehlt eine Messung des vorigen Entwicklungsstands.

| Paket | Schritte | Erster Fehler Spieler / KI | Spieler Mittel / Maximum | KI Mittel / Maximum | Passend / erzeugt / ROM | Spieler exakt | Feld exakt | Feld mit Fahrwerten |
|---|---:|---|---|---|---|---:|---:|---:|
| Classic | 41.672 | 67 / 116 | 122,16 / 1.163,06 | 16,84 / 418,75 | 30 / 30 / 36 | 5/8 | 5/8 | 5/8 |
| Horizons | 42.400 | keiner / keiner | 0 / 0 | 0 / 0 | 24 / 24 / 24 | 8/8 | 8/8 | 7/8 |
| Beide | 84.072 | 67 / 116 | 60,55 / 1.163,06 | 8,35 / 418,75 | 54 / 54 / 60 | 13/16 | 13/16 | 12/16 |

**Grenzen.** In Classic weicht bei Fahrer 2 in der Kontrolle das Tempo schon bei Schritt 58 um eine Einheit ab, die Position erst bei 67. In Horizons stimmt bei Fahrer 2 die Position, aber ab Schritt 4.288 unterscheiden sich die Neigung und einen Schritt später die Blickrichtung. Über alle 80 Aufnahmen stimmen 66 Spielerbahnen, 56 Felder und 54 Felder mit allen zwölf Fahrwerten. 244 von 265 erwarteten Angriffsbefehlen stimmen, sechs weitere wurden zusätzlich ausgelöst. Alle 80 Mirror-Wiederholungen bestätigen die Fehlerstatistik und Befehlsfolge. Sie sind aus den normalen Aufnahmen abgeleitet. Die langen Läufe gelten nur für die ersten beiden Paketkurse bei 50 und 100 cc, jeweils bis zur fünften Runde oder der Grenze von 5.300 Schritten. Die Eingaben werden auch bei Abweichungen unverändert weiter abgespielt.

#### Rückstoß und Zusammenstöße zwischen Items

**K02 und K03.** Für den Betrag der Rückstoßgeschwindigkeit prüft eine [eigene Diagnose](../build/kart95_distance.py) den DSP-1-Befehl 28 hex im Emulator Snes9x 1.63 af870e0. Die Diagnose erzeugt ihr Testprogramm im Speicher. Die 32.768 Vektoren enthalten alle 24.576 normalisierten Tabellenindizes von 8.192 bis 32.767. Der [Vergleich](../tests/kart95-distance.mjs) ermittelt mit der alten Rundung 527 Abweichungen, im Mittel 0,01608 und maximal eine Einheit. Der korrigierte Stützpunkt 63 beträgt 32.510 statt 32.509. Alle Vektoren stimmen jetzt. Diese Messung prüft die Rechnung im Emulator. Der unabhängige Abgleich des Tempos mit $10EA bei $105E = 7 in den GP-Aufnahmen umfasst 395 Kontakte in Classic und 606 in Horizons. Davon wich vorher einer ab, jetzt keiner. Bei Classic mit Fahrer 2, 100 cc und Gas ab −124 ergaben −5 und −507 im Schritt 58 vorher 506 statt 507. Der Positionsfehler ab Schritt 67 entfällt.

**F01, B07 und R06.** Beim Ausrollen bleiben die Winkel länger erhalten. Gegenlenken berücksichtigt den Belag und beim Abbau des Schlupfs zählt der Übertritt über Null. Ein Wandtreffer während eines Rückstoßes berücksichtigt nun die restliche Sperrzeit. Während eines Bananendrehers kann das Kart im GP Münzen aufnehmen. Bei einem zweiten Treffer unterscheiden sich die verbliebene Sperre und die anschließende Drehung. Ein geschrumpfter menschlicher Fahrer kann überrollt werden und wächst anschließend in 28 Schritten wieder. Ein geschrumpfter Gegner reagiert beim Kontakt mit geändertem Gewicht und Drehung. Bei den Classic-Fahrern 6 und 7 mit Gas ab −124 erfasst die Messung Überrollvorgänge ab Schritt 1.302 bzw. 2.576. Die Fahrwerte und das Feld stimmen jeweils bis zum Messende. Beim Ausrollen nach dem Ziel bleibt der Gegner in der Abstandsprüfung. Die Schwellwerte stammen aus beiden ROMs, einschließlich des vom Programm nach der fünften Runde angesprochenen Eintrags. Rang und Zielzeit bleiben fest.

**I14.** Bei Classic mit Fahrer 6, 50 cc und Gas ab −125 landet ein zweiter Mini-Pilz auf einem früheren desselben Werfers. Beide sind in der Projektionsliste benachbart. $81:982A vergleicht die ganzen Kartenpixel in Listenrichtung von −4 einschließlich bis +4 ausschließlich. Der Test vergleicht beide Speicherplätze von Schritt 4.191 bis 4.256 in jedem Schritt mit der ROM. Bei 4.192 betragen Höhe und vertikale Geschwindigkeit 256 und 248 in den Rohwerten der Konsole. Die horizontale Geschwindigkeit bleibt null, die Sperre beträgt zehn. Nach 64 Schritten verschwinden beide. Der frühere falsche Treffer bei 4.258 und der Positionsfehler ab 4.259 entfallen. Der Test belegt keine allgemeine Impulsübertragung zwischen bewegten Items.

**Freie Simulation.** Dieselben Eingaben laufen ab Grün bis zum Ziel oder zur Obergrenze von 5.300 Schritten. Die Dateien mit der Endung `-spin.json` enthalten die vorherigen Ergebnisse. Die ersten vier Serien dienten der Fehlersuche. Bei der neuen Kontrollreihe ab −123 ist die Klasse gegenüber −124 vertauscht. Die Gasgrenze beträgt 794 bei 50 cc bzw. 829 bei 100 cc plus zweimal Fahrerindex. Für diese Reihe wurde der vorherige Stand ebenfalls gemessen. Sie floss nicht in die Abstimmung ein.

| Gegenüberstellung | Schritte | Spieler XY | Feld | Feld mit zwölf Fahrwerten | Passende Befehle / ROM | Zusätzliche Befehle |
|---|---:|---|---|---|---|---|
| [Gas ab −127](../out/kart95-snes/gp-rivals-impulse.md) | 168.259 | 25 → 29 / 32 | 21 → 27 | 20 → 27 | 97 → 104 / 109 | 4 → 3 |
| [Gas ab −125](../out/kart95-snes/gp-rivals-control-impulse.md) | 84.758 | 13 → 15 / 16 | 9 → 15 | 9 → 15 | 46 → 48 / 48 | 2 → 0 |
| [Gas ab −126](../out/kart95-snes/gp-rivals-holdout-impulse.md) | 83.627 | 15 → 16 / 16 | 13 → 14 | 13 → 14 | 47 → 48 / 48 | 0 → 0 |
| [Gas ab −124](../out/kart95-snes/gp-rivals-audit-impulse.md) | 84.072 | 13 → 16 / 16 | 13 → 16 | 12 → 16 | 54 → 60 / 60 | 0 → 0 |
| [Kontrolle ab −123](../out/kart95-snes/gp-rivals-margin-impulse.md) | 84.399 | 12 → 12 / 16 | 10 → 12 | 8 → 11 | 41 → 41 / 44 | 6 → 6 |
| **Gesamt** | **505.115** | **78 → 88 / 96** | **66 → 84** | **62 → 83** | **285 → 301 / 309** | **12 → 9** |

Die Positionsfehler in Kartenpixeln enthalten alle Folgeschritte. Die erste Abweichung ist der früheste Schritt innerhalb einer einzelnen Fahrt, jeweils für Spieler und KI. Die 96 Mirror-Wiederholungen bestätigen dieselben Fehlerzeitpunkte, Messwerte und Befehle. Sie zählen nicht als unabhängige ROM-Fahrten.

| Paket | Erster XY-Fehler Spieler / KI | Spieler Mittel / Maximum | KI Mittel / Maximum | Spieler exakt | Feld mit Fahrwerten | Passend / erzeugt / ROM |
|---|---|---|---|---:|---:|---|
| Classic vorher | 67 / 116 | 44,729 / 1.163,055 | 13,222 / 1.062,459 | 34/48 | 21/48 | 193 / 203 / 214 |
| Classic jetzt | 2.984 / 1.364 | 8,293 / 923,201 | 4,797 / 800,187 | 43/48 | 38/48 | 208 / 216 / 214 |
| Horizons vorher | 3.793 / 3.517 | 2,457 / 775,653 | 0,763 / 287,351 | 44/48 | 41/48 | 92 / 94 / 95 |
| Horizons jetzt | 4.131 / 3.517 | 1,850 / 775,653 | 0,439 / 287,351 | 45/48 | 45/48 | 93 / 94 / 95 |
| Beide vorher | 67 / 116 | 23,439 / 1.163,055 | 6,947 / 1.062,459 | 78/96 | 62/96 | 285 / 297 / 309 |
| Beide jetzt | 2.984 / 1.364 | 5,048 / 923,201 | 2,602 / 800,187 | 88/96 | 83/96 | 301 / 310 / 309 |

**Offen.** Bei der separaten Kontrolle bleibt die Zahl exakt passender Spielerbahnen gleich. Der mittlere Fehler sinkt von 19,375 auf 13,109 Kartenpixel. In Horizons steigt dort der maximale Spielerfehler von 38,15 auf 91,80 Pixel. Bei Fahrer 2 unterscheidet sich die Bewegungsrichtung ab Schritt 4.352. In Classic, Fahrer 6, weicht die KI ab Schritt 1.364 ab. Bei Fahrer 7 bleibt die Position gleich, die Motorkraft ab 5.205 weicht ab. Die Langstreckenmessung gilt für den ersten Kurs jedes Pakets. Der Nachweis für andere Kurse, Modi und kombinierte Gefahren bleibt offen.

Die Befehle verwenden dieselben lokalen Quelldateien und dieselbe Emulatorumgebung wie die vorangehende Messung.

```powershell
foreach ($flag in '--gp-rivals','--gp-rivals-check','--gp-rivals-control','--gp-rivals-holdout','--gp-rivals-audit','--gp-rivals-margin') {
    python build/kart95-snes.py $rom $flag
    python build/kart95-snes.py $rom $flag --patch $patch
}
node tests/kart95-rival-items.mjs
node tests/kart95-gp-rivals.mjs
node tests/kart95-gp-rivals.mjs --control
node tests/kart95-gp-rivals.mjs --holdout
node tests/kart95-gp-rivals.mjs --audit
node tests/kart95-gp-rivals.mjs --margin
python build/kart95-snes.py --dsp-distance
node tests/kart95-distance.mjs
node --test --test-name-pattern "Original GP" tests/kart95-worlds.test.mjs
```

#### Kombinierte Treffer und GP-Ziel

**Kollisionen.** Im [Lauf ab −123](../out/kart95-snes/gp-rivals-margin-line.md) traf Fahrer 0 in Classic in Schritt 2981 die Wand und in Schritt 2983 ein Kart. Der zweite Kontakt setzt den ersten Impuls zurück. Die Wartezeit von sieben Schritten bleibt während der Kartsperre stehen. Jetzt stimmt die Bewegung ab Schritt 2984 einschließlich der Wiederaufnahme in Schritt 2998. In Horizons erhielt Fahrer 2 im Stand während eines Treffers in Schritt 4352 einen Stoß ohne Bewegung. Die ROM behält in diesem Fall die Ausrichtung 26070 bei (`$81:F6C5`, `$80:A0DB`). Nach dem Wiederanfahren verschwindet der bisherige Fehler von bis zu 91,796 Kartenpixeln. Beim Zieleinlauf von Fahrer 7 in Classic in Schritt 5205 übernimmt die Automatik noch im Schlupf Lenkung, Bodenklasse und Antrieb. Die Kraft beträgt 1 statt −12, die Neigung 288 statt 512.

**Freie Simulation.** Pro Eingabefolge wird ab Grün ohne Berichtigung aus dem ROM-Speicher gefahren. Jede Spalte verlangt Übereinstimmung in jedem Schritt. Das Feld umfasst alle acht Positionen, Höhe und Blickrichtung der sieben Gegner sowie ihre Angriffsbefehle. Die strengste Spalte prüft zusätzlich beide Geschwindigkeitskomponenten, Motorkraft, Bewegungsrichtung, Ausrichtung, Blickrichtung, Lenkeinschlag, Schlupf, Neigung, Tempo, Münzen und Rang des Spielers. Die Dateien mit der Endung `-impulse.json` halten den Stand vor dieser Änderung fest. Die letzte Serie war bei der Korrektur unbenutzt.

| Serie | Schritte | Spielerposition | Feld | Feld mit zwölf Fahrwerten | Passende Angriffe | Zusätzliche |
|---|---:|---:|---:|---:|---:|---:|
| [−127](../out/kart95-snes/gp-rivals-line.md), [−125](../out/kart95-snes/gp-rivals-control-line.md), [−126](../out/kart95-snes/gp-rivals-holdout-line.md), [−124](../out/kart95-snes/gp-rivals-audit-line.md) | 420.716 | 76 / 80 | 72 / 80 | 72 / 80 | 260 / 265 | 3 |
| [−123](../out/kart95-snes/gp-rivals-margin-line.md) | 84.399 | 12 → 14 / 16 | 12 → 14 / 16 | 11 → 14 / 16 | 41 → 42 / 44 | 6 |
| [−122](../out/kart95-snes/gp-rivals-contact-line.md) | 84.105 | 13 / 16 | 13 / 16 | 13 / 16 | 44 / 46 | 0 |
| Gesamt | 589.220 | 101 → 103 / 112 | 97 → 99 / 112 | 96 → 99 / 112 | 345 → 346 / 355 | 9 |

Die strengste Prüfung bestehen 46 von 56 Classic- und 53 von 56 Horizons-Fahrten. Die mittlere Abweichung der Spielerposition sinkt von 7,11523 auf 5,76836 Kartenpixel, die der Gegner von 2,45882 auf 2,21719. Die Maxima bleiben bei 996,23084 und 800,18682. Die erste abweichende Spielerposition verschiebt sich von Schritt 2984 auf 3765. Das erste abweichende KI-Kart bleibt bei Schritt 1364. Die gespiegelten Wiederholungen liefern dieselben Ergebnisse und zählen jeweils nur einmal.

**Ausrollen nach fünf Runden.** Der [Vergleich](../tests/kart95-gp-coast.mjs) umfasst 204.193 Schritte auf Mario Circuit 1 und Alpine Pass 1 bei 50 und 100 cc. Die erste Serie verlängert die Fahrten ab −123, die zweite wechselt die Klasse und setzt Gas ab −121. Beide wurden zur Entwicklung verwendet. Nach der Linie lässt der Spieler in Serie eins los und hält in Serie zwei Gas und lenkt nach rechts. Ausgangspunkt für den Vorher-Wert ist der Stand nach den beiden Kontaktkorrekturen, vor dem Einbau der Zielautomatik.

| Serie | Durchgehend gleiche Anfahrt | Davon vorher über 240 Schritte messbar | Mittlerer / größter XY-Fehler vorher in diesen Läufen | Jetzt komplett gleich ab Grün |
|---|---:|---:|---:|---:|
| [Loslassen](../out/kart95-snes/gp-coast-line.md) | 14 / 16 | 9 | 218,15410 / 470,61994 | 14 / 16 |
| [Gas und rechts](../out/kart95-snes/gp-coast-check-line.md) | 12 / 16 | 10 | 229,14483 / 475,35025 | 12 / 16 |

Bisher blieben die Karts an der Linie stehen. Sieben der 26 passenden Anfahrten endeten vor Ablauf des Messfensters. Keine stimmte bis zum Schluss. Jetzt stimmen in 12 Classic- und 14 Horizons-Läufen die Positionen bis zum Ende. Vom Zielschritt bis einschließlich +240 stimmen an 6.266 Messpunkten auch Fahrwerte, Kontaktsperre und vier HDMA-Werte. Die fünf weiteren Kamerawerte und die Flaggenposition stimmen bei allen 6.240 Vergleichen ab +1. Darunter sind Kontakte bei 0, +124, +166, +196 und +228. Die Zielzeit, Rundenzeiten und Platzierung bleiben fest. Normal und Mirror liefern dasselbe Ergebnis. **Offen** bleiben die Anfahrten der Classic-Fahrer 3 und 6 ab 5182 und 3962 sowie in Serie zwei Classic 1 und 4 ab 1634 und 4638 und Horizons 0 und 1 ab 6030 und 7048. Im letzten Fall wird das Ziel 65 Schritte zu früh erkannt.

Die Siegerkamera dreht ab +2 um 512 Winkeleinheiten je Schritt bis zur halben Drehung. Bei den übrigen qualifizierten Fahrern hält die Kamera an der Linie. Bei den übrigen Plätzen bremst das Kart von +2 bis +81, die Kamera hält nach +84. Die beobachteten Grenzen Platz 4 in Classic und Platz 7 in Horizons steuern nur die Präsentation. LANcade behält seine Punktevergabe und lässt ausgeschiedene Fahrer weiter teilnehmen. Fertige Karts blockieren keine noch fahrenden Menschen. Das Ausrollen dauert höchstens vier Sekunden bis zum Zuschauerwechsel und kann mit dem Rennen früher enden. Diese Dauer ist eine LANcade-Entscheidung.

Der [Tonvergleich](../tests/kart95-gp-coast-media.py) bestätigt die Auswahl von Zielmusik oder Niederlage in allen 32 ROM-Mitschnitten. Der beste Start liegt bei +67 bis +69, die Wiedergabe im Spiel beginnt einheitlich bei +68. Die spektrale Ähnlichkeit liegt dann zwischen 0,8465 und 0,9763. Die [Bildpaare zum Sieg](../out/kart95-snes/pairs/classic-gp-coast-7-5305.png), [Platz fünf](../out/kart95-snes/pairs/horizons-gp-coast-2-7713.png) und [Platz sechs](../out/kart95-snes/pairs/classic-gp-coast-1-5388.png) zeigen verbleibende Unterschiede bei Platznummer, Rangliste, Abdunklung, Kulissen, anderen Karts und Gegenständen. Die Browser-Anzeige wird separat gezeichnet.

Zusätzlich zu den bisherigen Aufnahmen mit denselben Variablen für ROM und Patch ausführen.

```powershell
foreach ($flag in '--gp-rivals-contact','--gp-coast','--gp-coast-check') {
    python build/kart95-snes.py $rom $flag
    python build/kart95-snes.py $rom $flag --patch $patch
}
node tests/kart95-gp-rivals.mjs --contact
node tests/kart95-gp-coast.mjs
node tests/kart95-gp-coast.mjs --check
python tests/kart95-gp-coast-media.py
```

#### Folgekontakte beim Ausrollen

**Fahrphysik und Gegner.** Im Classic-Lauf von Fahrer 1 ab −121 endet in Schritt 1604 eine Drehung bei Restgeschwindigkeit. Die Motorkraft steigt entsprechend `$80:B73B` auf 255/16 statt 4. Die erste Positionsabweichung in Schritt 1634 entfällt. Beim nächsten Treffer bleibt die Richtung während der Pause erhalten. Bei Fahrer 4 löst der Verlust der letzten Münze während des Panzertreffers in Schritt 4637 keine zweite Drehung mehr aus.

Die Projektion des Stoßes zwischen schwerem Spieler und leichtem Gegner verwendet den Kamerawinkel der Konsole (`$81:9C1D`, `$81:9C31`). Beim Treffer in Schritt 1363 in Classic ab −123 erhält der Gegner jetzt die Komponenten −821 und 125. Die vorübergehende Rückansicht nach einem Wurf fließt in die Projektion ein. Beim zweiten Hindernis während eines Sprungs zählt die Höhe des vorigen Schritts (`$81:985A`, `$81:9A8D`). In Schritt 4441 steigt Fahrer 3 von 883 auf 1285 über die Schwelle 1056. Der Gegner merkt sich den Folgesprung bis zur Landung und hebt in Schritt 4475 wieder ab.

**Freie Simulation.** Dieselben sechs Serien mit 589.220 Schritten auf Mario Circuit 1 und Alpine Pass 1, zusätzlich gespiegelt. Die Dateien `-line.json` enthalten die vorherigen Messungen. Für die Zählung gelten die Kriterien im Abschnitt darüber. Der [Lauf ab −123](../out/kart95-snes/gp-rivals-margin-report.md) stimmt jetzt in allen 16 Fällen einschließlich aller 44 Angriffe. Im [Lauf ab −122](../out/kart95-snes/gp-rivals-contact-report.md) bleiben drei Abweichungen.

| Messgröße | Vorher | Jetzt |
|---|---:|---:|
| Spielerposition in jedem Schritt | 103 / 112 | 106 / 112 |
| Ganzes Feld einschließlich zwölf weiterer Fahrwerte | 99 / 112 | 101 / 112 |
| Richtige Angriffe, zusätzlich ausgelöste Angriffe | 346 / 355, 9 | 349 / 355, 3 |
| Spielerfehler in Kartenpixeln, Mittel / Maximum | 5,76836 / 996,23084 | 4,70974 / 996,23084 |
| Gegnerfehler in Kartenpixeln, Mittel / Maximum | 2,21719 / 800,18682 | 0,65415 / 441,81859 |
| Erster abweichender Schritt Spieler / Gegner | 3765 / 1364 | 3765 / 2587 |

Die Spielerposition stimmt bei beiden Paketen in je 53 von 56 Fahrten. Die strengste Prüfung bestehen 48 Classic- und 53 Horizons-Fahrten. Die verbliebenen Ausreißer sind erheblich.

**Fünf Runden und vier Sekunden nach dem Ziel.** In den beiden Entwicklungsserien steigt die Zahl durchgehend identischer Positionen von 26 auf 30 von 32. Bei [Loslassen](../out/kart95-snes/gp-coast-report.md) sind es 16 statt 14, bei [Gas und rechts](../out/kart95-snes/gp-coast-check-report.md) 14 statt 12. In Horizons weichen Fahrer 0 und 1 ab Schritt 6030 und 7048 ab. Die Gegner weichen bereits früher ab. Ob die Konsole unter Last einzelne KI-Schritte auslässt, ist offen.

Die [unabhängige Serie](../out/kart95-snes/gp-coast-probe-report.md) variiert Klasse und Gasgrenze, startet ab −120 und hält nach der Linie Gas und lenkt nach links. Vor und nach der Korrektur stimmen 11 von 16 Läufen. Die erste Abweichung liegt bei Classic in Schritt 2783 und 3432, bei Horizons in Schritt 5952, 5344 und 2013 für Fahrer 0, 2 und 6. Alle drei Serien zusammen enthalten 307.605 Schritte. In 41 von 48 Läufen stimmen die Positionen durchgehend. In diesen Läufen stimmen ab dem Ziel alle 9.881 Vergleiche der Fahrwerte, Kontaktsperre und vier Projektionswerte sowie ab +1 alle 9.840 Kamera- und Flaggenvergleiche. Mirror ergibt denselben Befund. Der Audiotest prüft alle 48 Mitschnitte auf Zielmusik oder Niederlage.

#### Drehungen und Mehrfachkontakte

Beim ersten Vergleich der [Serie ab −120](../out/kart95-snes/gp-coast-probe-report.md) stimmten 11 von 16 Spielerfahrten bis vier Sekunden nach dem Ziel. Nach der Untersuchung dieser Fälle ist die Serie ein Entwicklungstest. Die Rohwerte vor der Anpassung liegen in [gp-coast-probe-line.json](../out/kart95-snes/gp-coast-probe-line.json).

- Classic 0 verlor in Schritt 2781 den letzten anstehenden Motorimpuls beim Übergang vom Rückstoß zur Münzdrehung. Er bleibt jetzt einen Schritt erhalten. Der erste Positionsfehler in Schritt 2783 entfällt. Acht Schritte nach der Ziellinie trifft ein Gegner das ausgeschiedene Kart. Die Komponenten wechseln auf −194 und −612, der Schlupf auf 16896. Die Verzögerung setzt im folgenden Schritt wieder ein.
- Bei Classic 3 friert ein Kartkontakt in Schritt 2696 die laufende Drehung des Gegners ein. Der Gegner behält die Winkelphase und bremst. Bei Horizons 2 erneuert ein Treffer gegen den verkleinerten Gegner die Drehrate. Die KI wechselt nach dem langen Stillstand während der Drehung nicht mehr in die vereinfachte Streckenführung. Die alten Spielerabweichungen ab 3432 und 5344 entfallen.
- Bei Horizons 6 überschreitet das Kart beim Ende der Kontaktsperre die Grenze der langsamen Lenkung. Der vorherige Zugriff außerhalb der Tabelle lieferte einen ungültigen Winkel. In Schritt 2011 stimmen jetzt die Winkel 18411 und 27648. Der alte Positionsfehler ab 2013 entfällt.
- Bei der [neuen Serie ab −119](../out/kart95-snes/gp-coast-verify-report.md) wechseln 50 und 100 cc nach Fahrer, die Gasgrenze liegt bei 801 bzw. 818 plus Fahrerindex. Nach dem Ziel wird gebremst. Zunächst stimmten 10 von 16 Fahrten. Bei Classic 1 und 5 berühren sich in Schritt 337 drei Karts. Die beiden Gegner tauschen zuerst Impulse aus und sperren den Kontakt mit dem Spieler. Die Einzelansicht mit sieben aktiven GP-Gegnern arbeitet deshalb die Nachbarpaare in Projektionsreihenfolge ab. Die gesonderte Mehrspielerlogik bleibt erhalten. Der Test prüft die drei Vektoren auch in Mirror.

**Stand nach der Korrektur.** Die ersten drei Serien erreichen zusammen 45 statt 41 von 48 Spielerfahrten. Die vierte erreicht 12 von 16. In 57 von 64 Rennen stimmen die Spielerpositionen bei jedem Schritt ab Grün bis vier Sekunden nach dem Ziel. Insgesamt wurden 411.504 Schritte geprüft, zusätzlich Mirror. In den passenden Fällen stimmen 13.737 Stichproben der Fahrwerte und Projektion sowie 13.680 Kamera- und Flaggenvergleiche ab +1. Alle 64 Musikvergleiche bestehen. Die vier Serien dienten inzwischen alle der Entwicklung. Die Langstreckenmessung umfasst nur Mario Circuit 1 und Alpine Pass 1 bei 50 und 100 cc. Sieben Abweichungen bleiben. In der vierten Serie beginnen sie in Classic bei Schritt 2075 und 3372, in Horizons bei 5576 und 1733. In der zweiten und dritten Serie sind die drei Horizons-Abweichungen ab 6030, 7048 und 5952 offen.

In den sechs kürzeren Serien steigt die durchgehend identische Spielerposition von 106 auf 107 von 112 Fahrten. Das Feld einschließlich zwölf weiterer Fahrwerte stimmt in 106 statt 101 Fahrten. Es passen 350 statt 349 von 355 Angriffen, drei sind zusätzlich. Der mittlere und maximale Fehler in Kartenpixeln sinkt beim Spieler von 4,70974 und 996,23084 auf 3,32077 und 923,20124. Für die Gegner sinken die Werte von 0,65415 und 441,81859 auf 0,41996 und 287,35133. Der erste Unterschied liegt beim Spieler in Schritt 3767 statt 3765, bei Gegnern in 3204 statt 2587.

Vor dem Audiotest zusätzlich die vierte Serie erzeugen und prüfen.

```powershell
python build/kart95-snes.py $rom --gp-coast-verify
python build/kart95-snes.py $rom --gp-coast-verify --patch $patch
node tests/kart95-gp-coast.mjs --verify
```

#### Treffer und KI-Takt

**Freie Fahrt.** In den vier Fünfrundenserien stimmen nun 62 statt 57 von 64 Spielerfahrten vom Start bis vier Sekunden nach dem Ziel. Classic erreicht 32 von 32, Horizons 30 von 32. In den passenden Fällen stimmen 14.942 Messpunkte für Bewegung und Projektion sowie 14.880 Vergleiche von Kamera und Flagge ab +1. Alle vier Serien wurden zur Entwicklung verwendet. Sie decken zwei Kurse bei 50 und 100 cc ab. Die gespiegelten Wiederholungen liefern dieselben Ergebnisse.

| Serie und Fahrer | Erster XY-Fehler vorher | Korrektur und Ergebnis |
|---|---:|---|
| [Classic −119, 2](../out/kart95-snes/gp-coast-verify-report.md) | 2075 | Der Fallentreffer sperrt den nächsten Kontakt für drei statt acht Schritte. Beim Stoß in Schritt 2074 bleibt der Lenkeinschlag für langsame Fahrt erhalten. Jetzt durchgehend gleich. |
| Classic −119, 7 | 3372 | Das Kart nimmt während der Panzerdrehung in Schritt 1437 die zweite Münze auf. Die korrekte Masse beim späteren Kontakt verhindert eine zusätzliche Drehung. Jetzt durchgehend gleich. |
| Horizons −119, 5 | 1733 | Bei Restgeschwindigkeit unter 128 dreht das Kart während der Erholung mit dem letzten Lenksignal weiter. Der Winkel in Schritt 1704 beträgt −7370. Jetzt durchgehend gleich. |
| [Horizons −121, 1](../out/kart95-snes/gp-coast-check-report.md) | 7048 | Oberhalb der Schwelle bleibt der Lenkeinschlag erhalten. In Schritt 7019 sind Winkel und Einschlag 10278 und 88. Jetzt durchgehend gleiche Spielerposition, einzelne Gegner weichen ab. |
| [Horizons −120, 0](../out/kart95-snes/gp-coast-probe-report.md) | 5952 | Ein KI-Kart mit Stern stößt in Schritt 5948 ein anderes KI-Kart an. Der getroffene Gegner bleibt in der GP-Steuerung und übernimmt den Impuls 177 und 18 vor der Drehung. Jetzt durchgehend gleiche Spielerposition. |

**Offene KI-Schritte.** Die beiden verbleibenden Abweichungen liegen in Horizons bei 50 cc. In Serie −121 bei Fahrer 0 setzt die Simulation in Schritt 5542 für Gegner 3 die Kraft auf −4, die ROM bleibt bei 12. Der Gegner weicht ab Schritt 5544 ab, der Spieler ab 6030. In Serie −119 bei Fahrer 4 wechselt die Kraft von Gegner 4 in Schritt 5204 auf −8, die ROM bleibt bei −4. Der Gegner weicht ab 5206 ab, der Spieler ab 5576. Beide Spieler verpassen im Messfenster das Ziel. Die mittleren und maximalen Positionsfehler im Zielabschnitt liegen bei 227,22069 und 432,48804 bzw. 272,41481 und 452,76467 Kartenpixeln.

Der [Diagnosetest](../tests/kart95-gp-jobs.mjs) zeichnet mit einer separaten ROM-Wiederholung Motorkraft, Fahrstil und Lenkziel aller sieben Gegner auf. Er prüft erst die freie Fahrt. Im zweiten Durchgang behält er einen bisherigen Simulationswert bei, wenn er vorher mit der ROM übereinstimmte und die ROM ihn unverändert ließ. Bei einem bzw. neun zurückgestellten Änderungen bleibt die Spielerposition in beiden Fällen bis zum Ende gleich. Der [Vergleich](../out/kart95-snes/gp-jobs-comparison.json) enthält zusätzlich Fahrer 1 aus Serie −121. Diese Diagnose belegt den Einfluss der Aktualisierungen. Ob die Unterbrechung der KI-Berechnung in Bildschirmzeile 211 jede Änderung erklärt, ist offen. Die Diagnose zählt nicht zur freien Fahrt und läuft ausschließlich im Test.

```powershell
python build/kart95-snes.py $rom --gp-jobs --patch $patch
node tests/kart95-gp-jobs.mjs
```

**Sechs kürzere Serien.** Bei 589.220 Schritten steigt die Übereinstimmung der Spielerposition von 107 auf 109 von 112 Fahrten und die des Feldes mit zwölf weiteren Fahrwerten von 106 auf 108. Von 355 Angriffen passen 351 statt 350, drei sind zusätzlich. Beim Spieler sinkt der mittlere Fehler von 3,32077 auf 1,92185 Kartenpixel. Das Maximum bleibt bei 923,20124, der erste Unterschied verschiebt sich von 3767 auf 3924. Bei den Gegnern sinkt der Mittelwert von 0,41996 auf 0,31477. Das Maximum von 287,35133 und der erste Unterschied in Schritt 3204 bleiben gleich.

#### Sprunghöhe beim Ausweichen im GP

Die erste Ansicht zieht in $80:C91C die Höhe mit DSP-1-Befehl 00 von der projizierten Bildzeile ab. Die Prüfung in $80:C87D überspringt das bei abgeschnittenen Einträgen. Die Tiefensortierung behält den Maßstab am Boden. Ein Sprung kann die Bildzeile noch nach der Landung verändern, weil die Projektion den vorherigen Höhenwert verwendet.

Auf Mario Circuit 1 mit Fahrer 6, 50 cc und sieben Gegnern (Serie `gp-rivals-check`) waren die Bildzeilen des fünften Gegners in Schritt 4846 bis 4848 bei −114, −116 und −119. Jetzt stimmen sie mit −143, −135 und −128 überein. Das Ausweichmanöver bei −119 entfällt. Der mittlere Positionsfehler über alle sieben Gegner sinkt von 0,13671 auf weniger als 10⁻¹² Kartenpixel, das Maximum von 22,78961 auf weniger als 3 × 10⁻¹². Vorher erster Positionsfehler bei 4848, Blickrichtung bei 4870 und falscher Rang in zwei Schritten ab 5070. Jetzt stimmen alle 5.300 Schritte auch gespiegelt. Der [freie Test](../tests/kart95-gp-rivals.mjs) verlangt diese drei Bildzeilen und 30 durchgehend gleiche Fahrten in der ersten Gruppe von 32.

Über alle sechs kurzen Serien stimmen 109 von 112 vollständigen Feldern einschließlich der zwölf Fahrwerte. Der mittlere Gegnerfehler liegt bei 0,31355 Kartenpixeln. 351 von 355 Angriffsbefehlen stimmen, drei sind zusätzlich.

| Freie Fahrt | KI ab | KI Mittel / Maximum | Spieler ab | Spieler Mittel / Maximum | Eingriff nur im Diagnosetest |
|---|---:|---:|---:|---:|---|
| Classic, Fahrer 7, 100 cc | 3204 | 14,24596 / 184,63044 | 3924 | 127,82896 / 923,20124 | Ein zusätzliches Videobild bei 3202 verschiebt die KI-Auswahl |
| Horizons, Fahrer 1, 50 cc | 3517 | 18,12423 / 287,35133 | 4131 | 84,74770 / 775,65323 | Kraft und Lenkziel zweier Gegner bei 3515 und Fahrstil bei 3525 behalten |
| Horizons, Fahrer 0, 50 cc | 4212 | 2,64902 / 84,37674 | 5068 | 2,52967 / 95,85421 | Ein zusätzliches Videobild bei 4210 verschiebt die KI-Auswahl |

Der [Diagnosetest](../tests/kart95-gp-jobs.mjs) vergleicht freie Fahrt, verschobene Videozählung, Beibehalten alter Register und beides zusammen. Mit den genannten Eingriffen stimmen alle Positionen bis zum Ende der Aufzeichnung. Er prüft zusätzlich 303 Projektionen während Sprüngen anhand der ausgelesenen Zeile, Spalte und Größe. Davon entfallen 86 auf die auch frei korrekte Fahrt. Der Host bekommt keine Messdaten. Ein eigenständiges Modell, das diese Unterbrechungen zur richtigen Zeit auslöst, fehlt noch. Die drei verzögerten Uhren in den Zweispieler-Bildpaaren sind ein separater Befund.

```powershell
& $py -B build/kart95-snes.py $rom --gp-jobs-rivals
& $py -B build/kart95-snes.py $rom --gp-jobs-rivals --patch $patch
node tests/kart95-gp-jobs.mjs --rivals
node tests/kart95-gp-rivals.mjs
node tests/kart95-gp-rivals.mjs --control
```

#### Grand Prix mit 150 cc

**Messung.** Beide Pakete starten über den normalen Grand-Prix-Dialog. Für die zusätzliche Auswahl liest $85:87E0 die unteren zwei Bits des Speicherstands bei $30:67F5. Der Test setzt diese Bits vor dem Menü auf 1, ausschließlich im flüchtigen SRAM des frisch gestarteten Emulators. Er prüft die Klasse 4 in $0030 und die je Fahrer um 160 erhöhte Grundgeschwindigkeit in $10B4. Snes9x 1.63 af870e0 verwendet Classic mit CRC32 cd80db86 und die separat im Speicher gepatchte Horizons-Kopie mit 590679e5. Alle 399.759 angeforderten Padwerte ab Grün stimmen mit den eingelesenen überein. Kein wiederholtes Videobild in diesen 64 Einzelspielerfahrten bis zur Ziellinie.

**Korrekturen.** Die Beschleunigungstabelle wird gemäß $81:F04D und $81:EFFF mit Faktor 1,5 erweitert. Sie gilt auch nach Rückstoß und beim Überfahren der Ziellinie. $80:AA54 vergleicht für den Beginn des Schlupfs die Geschwindigkeit zuzüglich 288 mit der Schwelle. Auf Mario Circuit 1 mit Fahrer 0 wechselt die ROM bei 800 in Schritt 16 in den Schlupf und erreicht einen Schritt später 64 Winkel- und 288 Neigungseinheiten. Der alte Stand lieferte jeweils 0. Bei einem Dreher fällt die geschwindigkeitsabhängige Lenkreduktion aus. Gegenlenken kann den Dreher nicht im selben Schritt auslösen. Eine Röhre beendet eine noch laufende Schleuderdrehung. Beim Bremsen der KI bleibt gemäß $80:B061 der Bruchteil der vorherigen Kraft erhalten.

**Ziel.** Die KI bleibt nach der eigenen Überfahrt für Kontakte aktiv. Ein Beispiel ist Fahrer 2 in der ersten Classic-Serie bei Schritt 4962. Der Kontakt verändert seinen Vektor von −816/−27 auf −718/−24. Auch zwei bereits gewertete Gegner können einander treffen. Die LAN-Frist von 1.200 Schritten beginnt im Cup mit dem ersten Menschen im Ziel. Zuvor endete die zweite Classic-Fahrt mit Fahrer 2 bei 5568, obwohl die ROM erst bei 5998 wertet. Rennen mit ausschließlich Bots behalten ihre bisherige Frist.

| Serie und Kurs | Schritte je Richtung | Erster XY-Fehler vorher | Spieler vorher Mittel / Maximum | KI vorher Mittel / Maximum | Jetzt vollständig gleich |
|---|---:|---:|---:|---:|---:|
| Fast, Mario Circuit 1 (ursprünglicher Ausschnitt) | 41.057 | 19 | 463,98806 / 1.262,13373 | 54,10429 / 557,75374 | 8/8 |
| Fast, Alpine Pass 1 (ursprünglicher Ausschnitt) | 42.400 | 19 | 453,78277 / 1.336,56565 | 74,91007 / 504,88575 | 8/8 |
| Fast, Mario Circuit 1 bis Ziel | 42.669 | siehe Ausschnitt | – | – | 8/8 |
| Fast, Alpine Pass 1 bis Ziel | 57.456 | siehe Ausschnitt | – | – | 8/8 |
| Check, Mario Circuit 1 | 42.827 | 1024 | 87,45021 / 1.108,82843 | 14,00014 / 1.045,26216 | 8/8 |
| Check, Alpine Pass 1 | 57.888 | 6558 | 54,44502 / 1.168,82166 | 46,54822 / 929,36859 | 8/8 |
| Audit, Mario Circuit 1 | 42.112 | neue Kontrolle | – | – | 8/8 |
| Audit, Alpine Pass 1 | 56.768 | neue Kontrolle | – | – | 8/8 |
| Coast, Mario Circuit 1 bis Ziel | 42.906 | neue Kontrolle | – | – | 8/8 |
| Coast, Alpine Pass 1 bis Ziel | 57.133 | neue Kontrolle | – | – | 8/8 |

Die Vorherwerte der ersten Serie stammen vom Stand vor der 150-cc-Korrektur, die der zweiten nach der ersten Serie. Audit und Coast wurden nach den Korrekturen aufgenommen und ohne erneute Abstimmung geprüft. Die ursprünglichen Ausschnitte sind in Fast enthalten und zählen nicht doppelt. Der XY-Fehler in Kartenpixeln liegt je Fahrt im Mittel unter 2 × 10⁻¹² und maximal unter 8 × 10⁻¹². Kein erster Unterschied bei Toleranz 10⁻⁸. Die Einzelberichte für [Fast](../out/kart95-snes/gp-rivals-fast-report.md), [Check](../out/kart95-snes/gp-rivals-fast-check-report.md) und [Audit](../out/kart95-snes/gp-rivals-fast-audit-report.md) enthalten die zwölf Fahrwerte und die KI-Positionen, Höhen und Blickrichtungen.

Alle acht Fahrer je Paket, ein Mensch und sieben Gegner, dazu die gespiegelte Gegenprobe. Die erste Serie enthielt zunächst fünf vollständige Fahrten und elf auf 5.300 Schritte begrenzte Fahrten. Beim erneuten Aufzeichnen stimmten alle bisherigen Eingaben und Zustandsfolgen überein. 16.668 Schritte kamen hinzu. Alle vier Serien prüfen jetzt fünf Runden einschließlich Zielschritt, Zeit und fünf Zwischenzeiten. Die acht gemessenen KI-Angriffe stimmen. Die übrigen 38 Kurse und spätere Cup-Rennen bei 150 cc bleiben gesondert zu prüfen.

**Ausrollen bei 150 cc.** [Coast bis zum Ziel](../out/kart95-snes/gp-rivals-coast-fast-report.md) nutzt einen eigenen Eingabeplan mit 121 Schritten Gas vor Grün und einer Fahrerschwelle von 913 + 4 × Fahrerindex. Danach bleiben die Tasten frei. [Ziel und Ausrollen](../out/kart95-snes/gp-coast-fast-report.md) umfassen je Richtung 16 × 241 Messpunkte ab dem Zielschritt. Kein abweichender Schritt bei den geprüften Bewegungswerten, Platzierungen, Kameraregistern und der Zielflagge. Ein Kartkontakt in Classic bei +12. Die mittlere und maximale XY-Abweichung in Kartenpixeln betragen in Classic 7,10 × 10⁻¹³ und 1,93 × 10⁻¹², in Horizons 1,86 × 10⁻¹² und 3,62 × 10⁻¹². Geprüft sind auch Auswahl und Startzeit des Musikbefehls. Ein Hörvergleich oder Bildvergleich ist damit nicht belegt.

```powershell
foreach ($serie in 'fast','fast-check','fast-audit') {
  & $py -B build/kart95-snes.py $rom "--gp-rivals-$serie"
  & $py -B build/kart95-snes.py $rom "--gp-rivals-$serie" --patch $patch
  node tests/kart95-gp-rivals.mjs "--$serie"
}
& $py -B build/kart95-snes.py $rom --gp-coast-fast
& $py -B build/kart95-snes.py $rom --gp-coast-fast --patch $patch
node tests/kart95-gp-rivals.mjs --coast-fast
node tests/kart95-gp-coast.mjs --fast
& $py -B build/kart95-snes.py $rom --gp-pair-fast
& $py -B build/kart95-snes.py $rom --gp-pair-fast --patch $patch
& $py -B build/kart95-snes.py $rom --gp-pair-fast-all
& $py -B build/kart95-snes.py $rom --gp-pair-fast-all --patch $patch
node tests/kart95-launch.mjs --gp-pair-fast-all
```

#### Weitere Cup-Starts bei 150 cc

**Frühere Teilprüfung.** Die [aktuelle Messung](#fahrverhalten-auf-bodenwellen-und-im-wasser) folgt unten. Alle acht Originalfahrer mit sieben Gegnern pro Kurs, je 2.100 Schritte ab Grün, 100.800 Schritte pro Richtung. Kein vollständiger Cup. Vor dem normalen Menü setzt der Emulator zusätzlich die drei bisherigen Goldresultate in $30:67F2–67F4 sowie die Prüfsumme im flüchtigen SRAM. Der Kartentest kontrolliert die tatsächlich geladene Map-ID gegen das Paket. Classic verwendet 18, 13 und 11, Horizons 2, 12 und 9. Bei Koopa Beach 1 hält die Konsole 277-mal die vorherige Eingabe, jeweils in Schritten mit Rest 7 bei Division durch 8. Das Spiel erhält die tatsächlich eingelesenen Tasten. Der Vergleich belegt hier keine Übereinstimmung bei ungefilterter Eingabe. Koordinaten jenseits der Nordkante werden in beiden Messreihen vorzeichenbehaftet gelesen.

| Strecke | Erster XY-Fehler Spieler vorher → jetzt | Erster KI-Fehler XY | Spieler Mittel / Maximum vorher → jetzt | KI Mittel / Maximum vorher → jetzt | Falsche Spielerplätze vorher → jetzt |
| --- | ---: | ---: | --- | --- | ---: |
| Choco Island 1 | 43 → 43 | 54 → 54 | 388,36 / 1186,80 → 382,66 / 1186,80 | 235,33 / 815,45 → 211,29 / 707,06 | 4560 → 3781 |
| Sparkle Oasis 2 | 312 → 312 | 582 → 582 | 80,76 / 1029,97 → 80,76 / 1029,97 | 209,68 / 799,37 → 3,77 / 50,77 | 0 → 0 |
| Koopa Beach 1 | 201 → 802 | 61 → 395 | 375,88 / 1130,51 → 71,55 / 1041,24 | 202,70 / 832,69 → 11,11 / 251,77 | 6871 → 348 |
| Rice Terrace 1 | 237 → 237 | 264 → 264 | 218,37 / 1054,36 → 218,37 / 1054,36 | 114,94 / 712,90 → 57,57 / 712,90 | 804 → 778 |
| Donut Plains 3 | 758 → 758 | 485 → 485 | 74,79 / 651,09 → 74,79 / 651,09 | 275,11 / 776,06 → 188,33 / 650,90 | 0 → 0 |
| Jungle Ruins 3 | 50 → 50 | 39 → 39 | 242,61 / 1117,09 → 241,73 / 1117,09 | 411,93 / 1078,12 → 53,45 / 756,66 | 99 → 99 |

XY in Kartenpixeln einschließlich Folgefehlern. Erster Fehler jeweils über alle acht Fahrten. Koopa Beach 1 und Rice Terrace 1 wurden für die vorzeichenbehaftete Auswertung mit dem rekonstruierten vorherigen Simulationsstand erneut abgespielt. Rang und Fischschwarm verwendeten dasselbe Feld. Die Trennung stellt auf Koopa Beach 1 mit Fahrer 0 bei Schritt 60 Rang 4 statt 7 her. Die KI führt die zonengesteuerte Fahrt über Rampen, Bodenwellen und Wassersprünge fort. Beim nächsten Motorupdate in der Luft setzt die Kraft aus. Auf Koopa Beach 1 springt der vorderste Gegner bei Schritt 325 auf Höhe 640.

**Vor der Folgekorrektur.** Nur 9/48 Spielerbahnen sind über den ganzen Abschnitt positionsgleich. Nur die Fahrt mit Fahrer 7 auf Rice Terrace 1 stimmt auch bei allen geprüften Gegner- und Fahrwerten überein. Unter anderem fehlen der KI-Befehl in Schritt 1388 auf Koopa Beach 1 und die korrekte Schlupfreaktion in Schritt 40 auf Choco Island 1. Die Regressionstests prüfen die Verbesserung separat. Mit `--strict` gelten die vollständigen Kriterien des ersten Cups.

```powershell
foreach ($cup in 1,2,3) {
  & $py -B build/kart95-snes.py $rom --gp-rivals-fast --cup-index $cup
  & $py -B build/kart95-snes.py $rom --gp-rivals-fast --cup-index $cup --patch $patch
  node tests/kart95-gp-rivals.mjs --fast --cup-index $cup
}
```

Einzelmessungen für [Cup 1](../out/kart95-snes/gp-rivals-fast-cup1-report.md), [Cup 2](../out/kart95-snes/gp-rivals-fast-cup2-report.md) und [Cup 3](../out/kart95-snes/gp-rivals-fast-cup3-report.md), jeweils ab Index 0 gezählt.

#### Fahrverhalten auf Bodenwellen und im Wasser

**Aktueller Stand der sechs Cup-Starts.** 25/48 Spielerbahnen sind über 2.100 Schritte positionsgleich, 19/48 stimmen einschließlich der zwölf Fahrwerte, der KI-Positionen, Höhen, Blickrichtungen und Angriffe. Die Tabelle vergleicht mit dem direkt vor dieser Korrektur gesicherten Stand. XY in Kartenpixeln, erste Abweichung ab Grün über die acht Fahrer je Kurs, jeweils Normal und Mirror. „Gleich“ gilt bei 10⁻⁸ Kartenpixeln Toleranz. Die vollständigen fünf Runden bleiben auf diesen Kursen offen.

| Kurs | Erster XY-Fehler Spieler | Erster XY-Fehler KI | Spieler Mittel / Maximum vorher → jetzt | KI Mittel / Maximum vorher → jetzt | Falsche Spielerplätze |
| --- | ---: | ---: | --- | --- | ---: |
| Choco Island 1 | 43 → gleich | 54 → gleich | 382,66 / 1186,80 → 0 / 0 | 211,29 / 707,06 → 0 / 0 | 3781 → 0 |
| Sparkle Oasis 2 | 312 → 578 | 582 → 582 | 80,76 / 1029,97 → 50,59 / 982,22 | 3,77 / 50,77 → 1,96 / 51,82 | 0 → 0 |
| Koopa Beach 1 | 802 → gleich | 395 → gleich | 71,55 / 1041,24 → 0 / 0 | 11,11 / 251,77 → 0 / 0 | 348 → 0 |
| Rice Terrace 1 | 237 → 237 | 264 → 264 | 218,37 / 1054,36 → 59,53 / 779,53 | 57,57 / 712,90 → 16,96 / 236,11 | 778 → 268 |
| Donut Plains 3 | 758 → 1739 | 485 → 487 | 74,79 / 651,09 → 7,25 / 418,85 | 188,33 / 650,90 → 22,62 / 144,94 | 0 → 0 |
| Jungle Ruins 3 | 50 → 143 | 39 → 157 | 241,73 / 1117,09 → 224,59 / 1151,45 | 53,45 / 756,66 → 51,19 / 760,35 | 99 → 0 |

**Ursachen und Grenzen.** Beim Kartstoß blockiert Zustand $16 einen neuen Schlupf. Die Pflanzen in Choco Island 1 stehen in der Mitte ihrer Kacheln und wechseln in Vierergruppen. Die Drehrichtung beim Treffer berücksichtigt die vorherige Neigung. Die KI setzt ihre seitliche Ausweichbewegung in der Luft aus. Erst negative Höhe beendet die Sprungsperre. Bei einem Wandkontakt während des Rückstoßes zählt die verbleibende Sperre nach dem Abprallen weiter. Die Spitzenfehler steigen bei der KI auf Sparkle Oasis 2 und bei beiden Positionsreihen auf Jungle Ruins 3. Abweichungen dort sind weiterhin offen.

Bei flachem Wasser folgt auf die Starthöhe 1 eine vertikale Geschwindigkeit von 128 mit Abzug 26 je Schritt. Die vorherige Bodenhaftung gilt bis zur Landung. Beim schnellen Eintritt ins tiefe Wasser kann ein Kart mehrfach über die Oberfläche springen. Für Fahrer 2 auf Koopa Beach 1 bleiben in Schritt 806 der Lenkeinschlag 2304 und der Kraftbruchteil 0,75 erhalten. Die Geschwindigkeit nach dem zweiten Absprung beträgt 498,75. In Schritt 813 beginnt das Schwimmen.

**KI-Angriffe.** Für den Classic-GP-Start auf Koopa Beach 1 mit einem Menschen, acht Karts und Originalitems wurden die vier Fischpositionen und Geschwindigkeiten samt Startwert des Zufallsgenerators pro Klasse bei Grün erfasst. Der Test kontrolliert den initialen Wert, statt ihn zu überschreiben. Ab Grün teilen sich Fischsprünge und KI-Angriffe den Generator. Schwimmen lässt den Angriffszähler weiterlaufen. Im ersten Plan stimmen Zufallszustand und Wartezähler in allen 16.800 Schritten je Richtung. Der zuvor fehlende Stern folgt in Schritt 1388. Für andere Startbedingungen ist diese Initialisierung nicht belegt.

**Zweiter Eingabeplan.** 32 neue Fahrten auf den ersten vier Kursen dieser Tabelle mit 120 Schritten Gas vor Grün und Geschwindigkeitsgrenze 965 − 5 × Fahrerindex. Der Plan wurde nach der ersten Choco-Korrektur aufgezeichnet und während der weiteren Arbeiten geprüft. Er gilt damit als ergänzender Regressionstest. 25/32 Spielerbahnen und 20/32 vollständige Felder stimmen. Die beiden KI-Angriffe auf Koopa Beach 1 stimmen in Schritt 1231 und 1510. Auf diesem Kurs bleibt bei Fahrer 7 eine abweichende Kraft ab Schritt 1425. Die Einzelberichte zeigen [Cup 1](../out/kart95-snes/gp-rivals-fast-check-cup1-report.md) und [Cup 2](../out/kart95-snes/gp-rivals-fast-check-cup2-report.md).

```powershell
foreach ($cup in 1,2) {
  & $py -B build/kart95-snes.py $rom --gp-rivals-fast-check --cup-index $cup
  & $py -B build/kart95-snes.py $rom --gp-rivals-fast-check --cup-index $cup --patch $patch
  node tests/kart95-gp-rivals.mjs --fast-check --cup-index $cup
}
```

#### Fallende Blöcke auf Jungle Ruins 3

Die folgende Nachmessung aktualisiert die vorherige Tabelle. Beim Rückstoß nach Wandkontakt bleibt die unterbrochene Antriebskraft erhalten. Bei 150 cc entfällt die Geschwindigkeitsprüfung beim Eintritt in den Schlupf. Die vier Blockzustände bleiben beim Wechsel der Objektgruppe erhalten. Der GP überträgt die Höhe an die Anzeige und lässt Karts unter schwebenden Blöcken hindurchfahren.

| 150 cc, acht Starts zu je 2.100 Frames | Vorher | Nachher |
| --- | ---: | ---: |
| Jungle Ruins 3, durchgehend gleiche Spielerposition | 1/8 | 6/8 |
| Erster Positionsfehler ab Startframe 0 | 143 | 180 |
| Spieler, Mittel / Maximum in Kartenpixeln | 224,59 / 1.151,45 | 40,64 / 750,33 |
| KI, Mittel / Maximum in Kartenpixeln | 51,19 / 760,35 | 43,96 / 754,31 |
| Sechs Cup-Starts zusammen, durchgehend gleiche Spielerposition | 25/48 | 31/48 |

Die separate Fahrt mit Fahrer 3 bremst nach dem Rundenwechsel. Über 3.300 Frames stimmen alle vier Höhen, Geschwindigkeiten, Phasen, aktiven Wartezeiten und Gruppennummern mit der gepatchten ROM überein. Höhenfehler im Mittel und Maximum jeweils 0, kein abweichender Frame. Der isolierte Test verwendet den Streckenfortschritt der ROM und prüft zusätzlich Zufallsfolge und Ankerkoordinaten. Der vollständige Lauf verwendet nur Startseed und Eingaben. Mirror spiegelt dieselbe Referenz. Die vorherige Simulation hatte keine vertikalen Blockzustände. Die Messung belegt keinen Treffer. Das Plattdrücken übernimmt vorläufig den Ablauf eines Kartkontakts. Abprallen am ruhenden Block, Zeitsteuerung bei Überlappung und Kontakte während eines Sprungs bleiben zu vermessen.

~~~powershell
& $py -B build/kart95-snes.py $rom --gp-rivals-fast --cup-index 3 --patch $patch --gp-blocks
node tests/kart95-gp-blocks.mjs
node tests/kart95-gp-rivals.mjs --fast --cup-index 3
~~~

Windows 1.21.0.0, SHA-256 A5A433C87773699C9573AF6B6CC7CAB69717579E8E5330BBFB9E96131B670DD9. Die GP-Prüfung mit zwei Browsern und sechs KI-Karts bei 150 cc verglich 24 Classic- und 23 Horizons-Stichproben mit der ROM. Maximale Positionsdifferenz jeweils 0,000177 Kartenpixel. Diese Starts prüfen die Runtime unabhängig von der Blockmessung.

#### Rampen und Rückstoß auf Jungle Ruins 3

Die nächste Messung ergänzt den Blockvergleich. Für den zweiten Lauf startet das Gas zwei Frames später und die Lenkhilfe der ROM-Aufzeichnung verwendet andere Geschwindigkeitsgrenzen. Beide Läufe umfassen alle acht Startfahrer bei 150 cc und je 2.100 Frames ab Grün. Die gepatchte ROM liefert die Eingaben und Sollwerte. Mirror verwendet dieselben Messwerte mit gespiegelter Querachse und Eingabe.

| Messung auf Jungle Ruins 3 | Erster Positionsfehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt |
| --- | --- | --- | --- |
| Spieler, erster Lauf | 180 → keiner | 40,64 → 0 | 750,33 → 0 |
| Spieler, zweiter Lauf | 2021 → keiner | 0,0517 → 0 | 9,1801 → 0 |
| KI, erster Lauf | 935 → 1249 | 39,8130 → 12,8918 | 727,0013 → 722,9967 |
| KI, zweiter Lauf | 940 → 1298 | 65,7063 → 8,9267 | 769,7870 → 601,1888 |

Alle Abstände in Kartenpixeln. Die KI-Ausgangswerte stammen aus der Zwischenmessung nach der Spielerkorrektur, vor der KI-Korrektur. Für die Spieler im zweiten Lauf wurde die vorherige Physik separat mit den neuen Eingaben nachgemessen. In beiden Läufen bleiben alle zwölf erfassten Spielerwerte einschließlich Schlupf, Lenkeinschlag, Blickrichtung, Münzen und Platzierung ohne messbaren Fehler. Das betrifft ausschließlich diese Startabschnitte. Nur im ersten Lauf mit Startfahrer 1 oder 5 stimmen auch die verglichenen KI-Positionen, Höhen und Blickwinkel vollständig überein.

Bei Fahrer 0 unterbricht ein Wandstoß den Kartdrehimpuls. In Schritt 178 bleibt die Kraft −63,5 für einen weiteren Schritt erhalten. Bei Fahrer 2 verhindert das horizontale Tempo nach dem Absprung die falsche Schlupfänderung von 32 auf −96 in Schritt 2025. Für die KI gilt jetzt ebenfalls das Rampenlimit 1024 auf Streckenthema 6. Kart 7 erreicht in Schritt 935 bei Fahrer 2 die Höhe 958 statt 966 in 8.8-Einheiten. Bei Fahrer 7 überfliegt es die Mauer und erreicht in Schritt 1188 die Höhe 2608 statt 2680. Die exakte Grenzhöhe für KI-Mauerkontakte ist aus der Spielerregel übernommen und hier nicht separat vermessen.

~~~powershell
& $py -B build/kart95-snes.py $rom --gp-rivals-fast-check --cup-index 3
& $py -B build/kart95-snes.py $rom --gp-rivals-fast-check --cup-index 3 --patch $patch
node tests/kart95-gp-rivals.mjs --fast --cup-index 3
node tests/kart95-gp-rivals.mjs --fast-check --cup-index 3
~~~

Die entsprechenden Classic-Läufe bleiben offen. Drei bzw. vier Spielerfahrten von acht treffen alle Positionen. Erste Spielerabweichung bei 1739 bzw. 1596, Mittel 7,2495 bzw. 15,4892, Maximum 418,8529 bzw. 457,9765. Der erste KI-Fehler tritt in beiden Läufen in Schritt 487 auf.

Windows 1.21.0.0, SHA-256 4992AC844876549B82947AE7802A6583D6D27325B8CBFDA4DD5557A5F4247B44. Der GP-Test mit zwei Browsern und sechs KI-Karts bei 150 cc verglich 23 Classic- und 25 Horizons-Stichproben. Maximale Abweichung jeweils 0,000177 Kartenpixel. Die 69 Modultests, die Rampenfahrt und die separate Blockfahrt bestanden.

#### Donut Plains 3 und Sparkle Oasis 2 im GP

Die folgenden Messungen erweitern den Vergleich der Cup-Starts. Bei 150 cc wurden für beide Eingabefolgen je acht Startfahrer über 2.100 Frames geprüft. Die Abstände sind Kartenpixel. Für die Spielerposition zählt jeweils die ganze Fahrt. Bei der KI beziehen sich Mittel und Maximum auf die sieben Gegner und der erste Fehler auf den frühesten abweichenden Gegner. Mirror ist ein zusätzlicher Symmetrietest mit denselben ROM-Werten.

| Strecke und Lauf | Wert | Erster Fehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt |
| --- | --- | --- | --- | --- |
| Donut Plains 3, 1 | Spieler | 1739 → keiner | 7,2495 → 0 | 418,8529 → 0 |
| Donut Plains 3, 1 | KI | 487 → 1376 | 22,6211 → 0,1544 | 144,9438 → 26,5788 |
| Donut Plains 3, 2 | Spieler | 1596 → keiner | 15,4892 → 0 | 457,9765 → 0 |
| Donut Plains 3, 2 | KI | 487 → 667 | 18,9220 → 0,6536 | 122,4523 → 41,5719 |
| Sparkle Oasis 2, 1 | Spieler | 578 → 578 | 50,5254 → 30,1843 | 982,2200 → 982,2200 |
| Sparkle Oasis 2, 1 | KI | 582 → 582 | 1,9534 → 1,4884 | 51,8204 → 51,8204 |
| Sparkle Oasis 2, 2 | Spieler | 1149 → 1149 | 20,3827 → 10,5874 | 749,6917 → 749,6917 |
| Sparkle Oasis 2, 2 | KI | 1169 → 1169 | 1,0664 → 0,5057 | 60,1228 → 60,1228 |

Auf Donut Plains 3 stimmen jetzt in beiden Läufen je 8/8 Spielerpositionen und alle zwölf verglichenen Fahrwerte einschließlich Rang und Münzen. Zuvor waren es 3/8 und 4/8 Positionen. Einschließlich der KI bestehen 7/8 und 4/8 Fahrten den vollständigen Vergleich der erfassten Werte. Auf Sparkle Oasis 2 stieg die Zahl der Fahrten mit gleichen Spielerpositionen von 3/8 und 3/8 auf 6/8 und 5/8. Offene Fehler betreffen unter anderem die Wassereinfahrt bei Fahrer 2 im ersten Lauf und die KI-Fahrtrichtung im Classic-Kontrolllauf.

- Bei der höheren Wasserpassage mit Material 34 läuft der KI-Motor weiter. Im ersten Classic-Lauf mit Fahrer 0 bewegt sich Gegner 7 bei Schritt 487 um −964 statt −968 Einheiten zu je 1/256 Kartenpixel in X.
- Fahrer 4 prallt in Schritt 1738 während eines flachen Sprungs über Tiefwasser gegen die Mauer. Die Höhe fällt weiter. Die Y-Komponente kehrt sich von −330 auf +330 um. Beim Eintauchen folgt der gedämpfte Vektor (−285, +165). Die Messung belegt den niedrigen Kontakt, die Grenzhöhe ist aus dem Rampenverhalten abgeleitet.
- Im Kontrolllauf wird Fahrer 2 in Schritt 1562 von Lakitu abgesetzt. Nach dem Kartkontakt in Schritt 1595 sinkt der Münzstand einen Schritt später von zwei auf eins. Der Schutz gegen Items bleibt getrennt.
- Die vier Maulwürfe nutzen im GP den gemeinsamen Zufallsgenerator. Der Vergleich prüft alle vier Bewegungszustände und den Zufallswert pro Frame sowie die Kartenpositionen bis zur ersten abweichenden Spielerposition. Die beiden Startzustände wurden aus dem jeweiligen Paket vor Grün gelesen. Für Donut Plains 2 und Sparkle Oasis 3 wird derselbe Zustand des jeweiligen Pakets angenommen. Eine separate GP-Messung dieser beiden Strecken steht aus.
- Fahrer 1 und 5 treffen im ersten Classic-Lauf bei Schritt 1740 unmittelbar vor einem flachen Wassersprung einen Maulwurf. Die ganzzahlige Geschwindigkeit fällt auf null, der Bruchteil 0,53125 bleibt. Das Schüttelfenster beginnt nach 61 bewegten Schritten neu. Die Zähler $10DA und $10FE wechseln in Schritt 1808 von 60 und 2 auf null. Die Bremswirkung bleibt erhalten, bis der fünfte neue Lenkimpuls im zweiten Fenster in Schritt 1864 den Maulwurf löst. Im Zeitfahren gilt weiterhin das separat gemessene Verhalten.

~~~powershell
foreach ($variant in 'fast','fast-check') {
  & $py -B build/kart95-snes.py $rom "--gp-rivals-$variant" --cup-index 3
  & $py -B build/kart95-snes.py $rom "--gp-rivals-$variant" --cup-index 1 --patch $patch
  foreach ($cup in 1,3) { node tests/kart95-gp-rivals.mjs "--$variant" --cup-index $cup }
}
~~~

Windows 1.21.0.0, SHA-256 84F480F96D90F9617C6AA29CE764C7946E024D63578C3EB9F4EFC9C8087D3413. Die neue EXE bestand den GP-Test mit zwei Browsern und sechs KI-Karts bei 150 cc in Classic und Horizons mit je 24 Stichproben und maximal 0,000177 Kartenpixeln Abweichung. Die 69 Modultests, sechs Zeitfahrserien über je 40 Strecken in Normal und Mirror sowie die Einzelprüfungen für Wasser, Rampen und Blöcke bestanden. Die Zeitfahrserien enthalten auch abgebrochene und unvollständige Runden.

#### Wasser, Rampen und Eisblöcke bei 150 cc

Stand nach den Korrekturen an den sechs Cup-Starts. Bei beiden bekannten Eingabefolgen stimmen jeweils alle 48 Spielerpositionen und alle zwölf verglichenen Fahrwerte über 2.100 Frames ab Grün. Die beiden Serien dienten der Fehlersuche. Insgesamt werden 201.600 Spielerframes und dieselben Manöver gespiegelt geprüft. Mirror ist ein Symmetrietest. Einschließlich der KI und der erfassten Befehle bestehen 41/48 bzw. 33/48 Fahrten die vollständige Prüfung dieser Startabschnitte.

| Messung | Erster Positionsfehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt |
| --- | --- | --- | --- |
| Sparkle Oasis 2, Spieler 1. Serie | 578 → keiner | 30,1843 → 0 | 982,2200 → 0 |
| Sparkle Oasis 2, KI 1. Serie | 582 → keiner | 1,4884 → 0 | 51,8204 → 0 |
| Sparkle Oasis 2, Spieler 2. Serie | 1149 → keiner | 10,5874 → 0 | 749,6917 → 0 |
| Sparkle Oasis 2, KI 2. Serie | 1169 → keiner | 0,5057 → 0 | 60,1228 → 0 |
| Rice Terrace 1, Spieler 1. Serie | 237 → keiner | 52,3067 → 0 | 779,5340 → 0 |
| Rice Terrace 1, KI 1. Serie | 264 → keiner | 15,7876 → 0 | 236,1102 → 0 |
| Rice Terrace 1, KI 2. Serie | 1125 → 1125 | 0,1054 → 0,1054 | 27,6613 → 27,6613 |
| Koopa Beach 1, Spieler 2. Serie | 1430 → keiner | 0,3669 → 0 | 27,7890 → 0 |
| Koopa Beach 1, KI 2. Serie | 1451 → keiner | 0,0132 → 0 | 9,6335 → 0 |

Abstände in Kartenpixeln. Die KI-Werte zählen alle sieben Gegner. Eine Null bei Positionsfehlern bedeutet Übereinstimmung innerhalb von 10⁻⁸ Kartenpixeln nach Rückrechnung. Die ROM erfasst die Positionen in Schritten von 1/256 Kartenpixel.

- Auf Sparkle Oasis 2 bleibt beim Übergang von einer Wand ins Wasser der Rückstoß wirksam. Beim Sprung direkt von der Rampe ins Wasser bleiben Schlupf und Antriebsbruchteil erhalten. Beim erneuten Bodenkontakt wirkt für einen weiteren Schritt die bisherige Haftung.
- Auf Koopa Beach 1 bleibt der volle Antrieb während der Kontaktsperre auf der Rampe erhalten. Fahrer 7 erreicht in der Kontrollfahrt bei Schritt 1429 den Geschwindigkeitswert 693,75 statt 692,75.
- Auf Rice Terrace 1 wartet der Rückstoß beim flachen Sprung bis nach der Landung. Beim Abbau der Eisblöcke zählt die GP-Uhr ab Feld 337. Die ROM-Messung protokolliert Änderungen direkt im Kartenbereich ab $10000. Alle 597 bzw. 712 Änderungen des ursprünglichen Tiles 122 stimmen in Position, Wert und Zeitpunkt. Feld 15559 erreicht bei Fahrer 5 den Endzustand in Schritt 1708 statt 1712.
- Bei fehlendem hinterem Nachbarn liest die ROM in $80:AECF über $80:AF5F die Projektionswerte in $18 und $1C. Für Strecken mit Röhren berücksichtigt die KI jetzt auch die letzte Projektion der Streckenobjekte. Die Auswahl der hintersten Projektion ist eine Annäherung an die Reihenfolge der beiden Sprite-Listen. In der Kontrollfahrt auf Rice Terrace 1 weichen noch drei Gegnerläufe ab. Bei Fahrer 2 während der Bergung liegt Gegner 4 an der Grenze für das Ausweichmanöver. In Schritt 1398 ist seine Bildschirmzeile in der Simulation −119, in der ROM −112. Die genaue Ursache ist offen.

**Unabhängige dritte Eingabefolge.** Nach der Abstimmung wurden Classic und Horizons für Cup-Index 1 neu mit 125 Feldern Gas vor Grün und veränderten Geschwindigkeitsgrenzen aufgezeichnet. Elf der 16 Spielerfahrten stimmen positionsgenau, zehn davon auch mit allen übrigen erfassten Werten einschließlich KI. Die strenge Abnahme scheitert. Classic hat ab Schritt 527 bei der Spielerposition im Mittel 45,0392 und maximal 859,6504 Kartenpixel Abweichung über die ganze Serie. Die KI weicht ab Schritt 373 ab, Mittel 8,7023 und Maximum 460,6729. Keiner der beiden erwarteten KI-Befehle trifft den genauen Frame. Horizons weicht beim Spieler ab Schritt 1352 ab, Mittel 25,8944 und Maximum 752,4903. Die KI weicht ab Schritt 1353 ab, Mittel 0,8144 und Maximum 38,6740. Für diese neue Kontrollserie gibt es keine historische Vorhermessung. Die Berichte werden jetzt auch bei fehlgeschlagener Abnahme vor dem Testabbruch geschrieben.

~~~powershell
foreach ($variant in 'fast','fast-check') {
  & $py -B build/kart95-snes.py $rom "--gp-rivals-$variant" --cup-index 2 --patch $patch
  foreach ($cup in 1,2,3) { node tests/kart95-gp-rivals.mjs "--$variant" --cup-index $cup }
}
& $py -B build/kart95-snes.py $rom --gp-rivals-fast-audit --cup-index 1
& $py -B build/kart95-snes.py $rom --gp-rivals-fast-audit --cup-index 1 --patch $patch
node tests/kart95-gp-rivals.mjs --fast-audit --cup-index 1 --strict
~~~

Die strenge Prüfung mit --strict bestanden beide bisherigen Serien für Index 1 sowie die erste für Index 2. Die sechs Zeitfahrserien, 69 Modultests, Einzeltests für Wasser, Rampen und Blöcke sowie die bisherigen GP-Tests ohne Cup-Auswahl bestanden ihre jeweiligen Grenzwerte. Beim Test mit zwei Menschen und sechs KI-Karts bleiben 88 Rangfehler über 560 Startkombinationen. Windows 1.22.0.0, SHA-256 7A27DA59245F7C71839F7AECD340B7560683C79CA9F42360267AF26E5F9DA0C6. In der gebauten EXE betrug die maximale Positionsabweichung bei je 24 GP-Stichproben in Classic 0,000157 und in Horizons 0,000177 Kartenpixel.

#### Dritte GP-Serie und neue Abnahmeziele

Die dritte Serie für Cup-Index 1 dient nach der Korrektur als Regressionstest. Bei einer Kollision während einer Bodenwelle ruht die Höhenänderung des KI-Karts ab dem Kontakt. Ein Karttreffer beendet die Rotation nach einem Pflanzenkontakt. Die Landung löst den wartenden Bananentreffer rechtzeitig aus. Beim Maulwurf bleiben der Geschwindigkeitsbruchteil und die vorherige Körperneigung erhalten. Über der Sprunghöhe des Hindernisses fährt das Kart vorbei. Der Grenzwert 1024 ist von anderen Hindernissen abgeleitet und noch nicht separat eingegrenzt.

| Cup-Index 1, je acht Fahrer | Erster Positionsfehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt |
| --- | --- | --- | --- |
| Choco Island 1, Spieler | 527 → keiner | 45,0392 → 0 | 859,6504 → 0 |
| Choco Island 1, KI | 373 → keiner | 8,7023 → 0 | 460,6729 → 0 |
| Sparkle Oasis 2, Spieler | 1352 → keiner | 25,8944 → 0 | 752,4903 → 0 |
| Sparkle Oasis 2, KI | 1353 → keiner | 0,8144 → 0 | 38,6740 → 0 |

Abstände in Kartenpixeln. Beide KI-Befehle treffen jetzt den ROM-Frame. Der vollständige Vergleich der erfassten Werte stieg von 10/16 auf 16/16 Fahrten je Richtung. Die neuen Kontrollfahrten für Cup-Index 2 und 3 liefen ohne darauf abgestimmte Physikänderungen und ohne frühere Vergleichsmessung.

| Kontrollstrecke | Spielerposition durchgehend gleich | Mit KI und Ereignissen | Spieler, erster Fehler / Mittel / Maximum | KI, erster Fehler / Mittel / Maximum |
| --- | ---: | ---: | --- | --- |
| Koopa Beach 1 | 8/8 | 6/8 | keiner / 0 / 0 | 1230 / 0,7799 / 227,9961 |
| Rice Terrace 1 | 7/8 | 7/8 | 347 / 4,3973 / 325,2995 | 350 / 1,6038 / 66,2460 |
| Donut Plains 3 | 5/8 | 5/8 | 1706 / 4,4295 / 336,0255 | 1763 / 0,1214 / 32,7957 |
| Jungle Ruins 3 | 8/8 | 3/8 | keiner / 0 / 0 | 644 / 12,0590 / 690,2826 |

Auf Rice Terrace 1 bleibt nach einem zweiten Wandkontakt in Schritt 345 die Kraft in der ROM bei 1,5, im Spiel steigt sie auf 12. Der erste abweichende Eisblock folgt bei Schritt 1129. Zehn Rangabweichungen bleiben offen. Die strenge Prüfung für Index 2 und 3 schlägt fehl. Diese einzelne Startserie ergibt noch keine Gesamtquote für die [neuen Zielwerte](Super-Kart-95-SNES-Prompt.md#zielwerte-für-die-erste-abnahme).

~~~powershell
foreach ($cup in 1,2,3) {
  & $py -B build/kart95-snes.py $rom --gp-rivals-fast-audit --cup-index $cup
  & $py -B build/kart95-snes.py $rom --gp-rivals-fast-audit --cup-index $cup --patch $patch
  node tests/kart95-gp-rivals.mjs --fast-audit --cup-index $cup --strict
}
~~~

Der Windows-Build 1.22.0.0 mit SHA-256 EB4752A8E70855AFB7CA8952876F1833AFD85A52A5EC8E8BD2870C3778A04F62 bestand den GP-Test mit zwei Browsern und sechs KI-Karts. In 25 Classic- und 24 Horizons-Stichproben lag die maximale Positionsabweichung bei 0,000177 Kartenpixeln. Sechs Zeitfahrserien und 69 Modultests bestanden. Beim GP-Vergleich mit zwei Menschen bleiben 88 abweichende Rangmessungen. Das ist ein Vergleich zur ROM und kein Nachweis einer Abweichung zwischen LAN-Clients.

#### Cup-Punkte und Startplätze

Der Import in `build/kart95-rules.mjs` liest ab Dateioffset `0x5BEB4` acht 16-Bit-Werte in Little-Endian-Reihenfolge. Der Code bei `0x5C16A` vergleicht den hochgezählten Wert mit der Tabelle. Die Auswahl erfolgt nach Paket und Größe des Startfelds. Bei acht Karts gilt sie auch mit Gästen und bei 200 cc. Andere Feldgrößen behalten die bisherige LAN-Wertung.

| Wertung | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Classic, acht Karts | 9 | 6 | 3 | 1 | 0 | 0 | 0 | 0 | – | – | – | – |
| Horizons, acht Karts | 9 | 7 | 5 | 3 | 2 | 1 | 0 | 0 | – | – | – | – |
| LAN, zuvor für alle Felder | 15 | 12 | 10 | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 2 | 1 |

Mit `node --test tests/kart95-cup.test.mjs` lassen sich vier Cups mit jeweils fünf Läufen auf dem Spielserver mit simulierter Uhr und nachgebildeten Verbindungen prüfen.

- Acht Karts, 150 cc, erster Cup je Paket. Ohne Eingaben bis zum Zeitlimit werden alle acht Plätze pro Lauf gegen die separat festgehaltenen Tabellen geprüft. Vorher bekam der Achte fünf Punkte, jetzt null. Dies prüft die Buchung und den Übergang, keine gefahrene Zielankunft.
- Zwölf Plätze, 200 cc, Classic normal und Horizons gespiegelt. Die Startreihe, seitliche Position und Münzen richten sich ab dem zweiten Lauf nach der Vorplatzierung. Zuvor startete im Classic-Test der Viertplatzierte wieder ganz vorn. Die Verbindungsreihenfolge bleibt stabil. Bei Gleichstand im Lauf entscheidet für die Aufstellung die Sitzreihenfolge.
- Die Tests vergleichen die versendeten Spielstände mit der Zuschauerausgabe, einschließlich Wiederverbindung, Rückstau, alter Eingabefolge und falscher Rennnummer. Ein Ausfall über 15 Sekunden und ein freiwilliger Ausstieg zwischen zwei Läufen ergeben zwei ausgeschiedene Teilnehmer. Bereits gebuchte Punkte bleiben erhalten. Ausgeschiedene stehen am Ende der nächsten Startaufstellung. Die Abschlussmeldung wird einmal geprüft, einschließlich Gleichständen nach Punkten, Siegen und letztem Platz.

#### Qualifikation und Wiederholung im Solo-GP

Vor der Änderung wechselte der Server auch nach Platz acht zur nächsten Strecke und vergab Punkte. Im Solo-GP mit sieben KI-Karts gilt nun die Qualifikation des jeweiligen Pakets. Der [Regelimport](../build/kart95-rules.mjs) liest den Startwert aus dem Wort an Dateioffset `0x1EE1F` und die Platzgrenze aus `0x1A6B0`, verglichen mit `0x9832` und `0x9BEB`.

| Paket | Letzter qualifizierter Platz | Erster Fehlversuch nach Platzierung | Vier Fahrten auf Platz acht bei 150 cc |
| --- | --- | --- | --- |
| Classic | 4, ein Punkt | 5 | Ziel jeweils bei Rennschritt 5419 |
| Horizons | 7, null Punkte | 8 | Ziel jeweils bei Rennschritt 7028 |

In beiden Aufzeichnungen fällt der Zähler im Arbeitsspeicher bei `$0154` von vier über drei, zwei und eins bis auf null. Die ersten drei Fehlversuche führen zum Neustart derselben Strecke. In dieser Serie bleibt die Reihenfolge gleich. Bei veränderter Reihenfolge gilt die letzte Platzierung wie im folgenden Abschnitt beschrieben. Beim vierten erreicht der Zähler null und wird nach dem Ausscheiden im Original neu initialisiert. Der Server beendet dann den Cup und meldet das Ergebnis einmalig. Die vier zusätzlichen Grenzfälle stammen aus den früheren Ausrollfahrten. Der [Servertest](../tests/kart95-gp-retries.mjs) spielt die Eingaben mit dem jeweiligen Startwert des Zufallsgenerators ab, vergleicht Zielzeit und Platz, prüft die Buchung und den Übergang. Der Test für Horizons trennt ausdrücklich die Qualifikation vom Punktegewinn.

```powershell
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-retries
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-retries --patch $patch
& $py -B build/kart95-snes.py $rom --gp-coast
& $py -B build/kart95-snes.py $rom --gp-coast --patch $patch
node --test tests/kart95-gp-retries.mjs
```

LAN-Regeln bleiben die automatische Pause von 6,5 Sekunden und die gemeinsame Fortsetzung bei mehreren Menschen oder anderer Feldgröße. Ein abgelaufenes Serverzeitlimit ohne Zielankunft zählt im Solo-Achterfeld als Fehlversuch. #### Mehrere GP-Läufe und Gleichstände

Zwei 50-cc-Serien mit fünf Runden je Lauf. Der Rekorder liest vor jeder Fahrt die Positionen, Platzierungen, Punkte und die sortierte Tabelle bei `$0F70` aus. Die Wertungsprüfung übergibt die gemessenen Platzierungen an die Serverfunktionen und vergleicht den nächsten Start. Die separate Fahrprüfung nutzt ausschließlich Startzustand und Eingaben. Sie kontrolliert die XY-Positionen aller acht Karts und den menschlichen Rang für jeden Schritt bis zur Zielankunft. Der Test verlangt bei jedem Aufruf vollständige Übereinstimmung.

| Serie | Wertung mit ROM-Platzierungen | Vollständig gleiche Fahrten | Erste abweichende Spielerposition vor und nach Korrektur |
| --- | --- | --- | --- |
| Classic | 6/6 | 6/6 | Donut Plains 1 ab 586, jetzt exakt. Ghost Valley 1 ab 1417, 57, 57, 5664, zuletzt 4350, 2827, 2485, 5664, jetzt alle vier exakt |
| Horizons | 5/5 | 5/5 | Sparkle Oasis 1 ab 770, 596, 570, 570, jetzt alle vier exakt |

Nach einem Fehlversuch behält die ROM die zuletzt erreichte Reihenfolge bei, ohne Punkte zu buchen. Auf Ghost Valley 1 wechselt der Spieler dadurch von Startplatz vier auf sieben. Bei Punktgleichheit sortiert das Solo-Achterfeld die bisherige Tabelle stabil nach Punkten. Die ROM tauscht den Menschen mit dem ersten punktgleichen Kart (Dateioffsets `0x5C496` und `0x5C512`). Der direkte Grenztest auf Horizons prüft Platz sieben mit null Punkten vor dem ebenfalls punktlosen Gegner. Die LAN-Regel mit Siegen und letztem Platz gilt weiterhin für Mehrspieler.

Die Röhren des zweiten Laufs sitzen in beiden Paketen zehn statt vier Kartenpixel ab der Kachelecke. Am Wasserrand sind beide Achsen einer vorspringenden Ecke relevant. Beim Abprallen im Wasser bleibt die Lenkung über den Rückstoß erhalten. Beim Verlassen des Wassers beeinflusst der Impuls die Geschwindigkeit und den Schlupf. Auf Ghost Valley 1 greift der Kartstoß schon beim Beginn des kleinen automatischen Sprungs.

```powershell
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-series
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-series --patch $patch
node --test tests/kart95-gp-series.mjs tests/kart95-gp-retries.mjs

```

Der durchgehende Servertest prüft beide Pakete bis zum Ausscheiden, einschließlich der Startaufstellung nach jedem Fehlversuch und der einmaligen Ergebnisübergabe. Der separate Vergleich umfasst 45.174 Schritte in Classic und 41.371 in Horizons. Alle 692.360 Kartpositionen auf 1/256 Kartenpixel und alle 86.545 Spielerplatzierungen stimmen mit der jeweiligen ROM überein.

Auf Ghost Valley 1 wich die KI zuvor ab Schritt 2816, 5, 6 und 4450 ab. Die Simulation bestimmt den Abstand zum hinteren Kart bereits bei der Startaufstellung. Beim Landen entscheidet die Höhe vor dem Bewegungsschritt über den Wandkontakt. Bei einem Sturz holt Lakitu auch den KI-Fahrer an seinen Streckenpunkt zurück. Die Rangfolge und Abstände berücksichtigen während der Bergung die Kameraposition. Nach dem Absetzen können gegnerische Fallen den Fahrer bereits während des blinkenden Schutzes treffen. Beide Serien dienen nach der Abstimmung als Regressionstests. Der durchgehende erfolgreiche Serverlauf, weitere Gleichstände und die Darstellung unter realer Netzlast sind noch zu prüfen.

Die Windows-Runtime 1.22.0 bestand zusätzlich den 150-cc-GP-Test mit zwei Browser-Clients auf demselben Rechner und sechs KI-Karts. Der Test verglich 129 gemeinsame Zustände in Classic und 128 in Horizons, davon 25 bzw. 23 mit ROM-Stichproben. Die maximale gemessene Positionsabweichung betrug 0,000177 bzw. 0,000157 Spieleinheiten (aufgerundet). Dieser Test deckt keine Netzstörungen zwischen getrennten Rechnern ab.

#### Erfolgreiche Cups mit fünf Rennen

Die ROM hat in beiden Paketen den ersten 50-cc-Cup ohne Wiederholung beendet. Der Rekorder steuert die Konsole mit Gas und Richtung. Bei Horizons dient ab dem dritten Rennen eine in Vier-Pixel-Abständen abgetastete Linie als Lenkhilfe. Das Nachfahren verwendet nur die gelesenen Controllerwörter. Auf Evening Isles 1 nahm die Konsole Gas einen Schritt später an und las während des Rennens in 102 Schritten andere Tasten als die angeforderten. Im vierten Rennen beider Cups bleibt der Simulationszähler je einen Emulatorframe stehen.

Die isolierte Abrechnung mit den zehn ROM-Ergebnissen bestätigt alle Startplätze, Punkte, Versuche und Tabellen nach jedem Lauf. In Classic ergibt die Folge 1, 4, 2, 2, 3 den zweiten Gesamtrang mit 25 Punkten. In Horizons führt 1, 5, 3, 4, 4 auf Platz drei mit 22 Punkten. Bei Punktgleichheit mit einem KI-Kart steht der Spieler vorn.

Der unabhängige Eingabetest beginnt pro Rennen mit dem jeweiligen Startfeld. Die Tabelle zeigt den ersten abweichenden Schritt ab null. Ein Strich bedeutet Übereinstimmung bis ins Ziel. Die Fehler der Spielerposition sind euklidische Abstände in Kartenpixeln über alle Schritte. Nach einem verpassten Abzweig fährt dieselbe Eingabefolge oft weit an der Strecke vorbei.

| Strecke | Spieler XY vorher | Spieler XY jetzt | KI jetzt | Rang jetzt | Mittel / Max. jetzt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mario Circuit 1 | – | – | – | – | 0 / 0 |
| Donut Plains 1 | – | – | – | – | 0 / 0 |
| Ghost Valley 1 | – | – | – | – | 0 / 0 |
| Bowser Castle 1 | 2293 | 8711 | 8024 | 8736 | 1,32 / 87,37 |
| Mario Circuit 2 | 511 | – | – | – | 0 / 0 |
| Alpine Pass 1 | – | – | – | – | 0 / 0 |
| Sparkle Oasis 1 | 4661 | – | – | – | 0 / 0 |
| Frigid Mine 1 | 1168 | – | – | – | 0 / 0 |
| Jungle Ruins 1 | 2284 | 4005 | 2872 | 3949 | 268,39 / 1251,85 |
| Evening Isles 1 | 2 | – | – | – | 0 / 0 |

Der Vorherwert auf Evening Isles 1 verwendete die angeforderte Gasdauer. Die erste Verbesserung dort beruht auf der Messkorrektur. In Frigid Mine 1 entfällt ein irrtümlicher Treffer an einem inaktiven Hindernis. Nach Wandkontakt endet der Schlupf bei genau +64 früher. Die Höhenprüfung beim KI-Ausweichsprung nutzt die Eingangshöhe. Auf Mario Circuit 2 dreht sich das Kart auf Öl bei weiterlaufender Lenkung. Die Steinblöcke lösen bei seitlicher Berührung Rückstoß aus und verkürzen ihre Bodenpause. Nach dem Quetschen bleibt die Wachstumsphase erhalten.

In der nächsten Iteration wurden der KI-Schub auf Beschleunigungsfeldern, die Sprungrichtung anhand der Sektorflags aus den zwei Paketen, Wasserlandungen, Lava, die Trefferphase der Steinblöcke und die Projektion hinter dem Spieler angepasst. Auf Evening Isles 1 benutzen Fische und KI-Würfe denselben Zufallsstrom. Die Sprungreihenfolge während des ersten belegten Wurfplatzes wird aus der letzten Projektion angenähert. Die Fischpositionen selbst weichen ab Schritt 1372 noch ab. Bei −32 Pixeln Versatz wird der Zufallswert für den GP halbiert. Im Zeitfahren bleibt die bisherige Regel erhalten, da die gemeinsame Änderung auf Koopa Beach 1 ab Schritt 53 zu Abweichungen führte. Die Ursache des Unterschieds bleibt offen. Die Regel ist an dieser Fahrt entwickelt und braucht weitere unabhängige Würfe.

Bei acht von zehn Rennen stimmen alle acht Positionen und der Spielerrang vom Start bis zum Ziel. Über beide Cups stimmen 69.655 von 74.183 Spielerpositionen (93,90 %), 475.626 von 519.281 KI-Positionen (91,59 %) und 70.283 Spielerränge (94,74 %) exakt. Das sind Stichproben zur Trajektorie bei gleichen Eingaben. Sie messen weder die einzelnen Physikziele noch die Korrektheit der Punktevergabe. Beide Serien dienten der Entwicklung.

Der frühere Diagnoselauf vor der [nächsten Korrektur](#ki-takt-und-sektorwechsel-im-vierten-cup-rennen) mit `--measured-clock` übernimmt nur die beiden beobachteten Pausen des SNES-Anzeigetakts in die KI-Planung. Bowser Castle 1 stimmt dann vollständig. In Jungle Ruins 1 sind die ersten Unterschiede bei KI 6838, Rang 7880 und Spieler 7905 mit 6,89 / 433,94 Pixeln mittlerem und maximalem Abstand. Die Diagnose ergibt 73.829 exakte Spielerpositionen und 515.610 exakte KI-Positionen. Diese Messhilfe ist im Spiel und im normalen Test deaktiviert. Ohne sie steigt der maximale Abstand in Jungle Ruins 1 gegenüber der vorigen Iteration trotz späterer KI-Abweichung an.

Die gebaute Windows-Runtime 1.22.0 (SHA-256 beginnt mit C2D9CA1BA0633EBF) bestand den Browserlauf mit zwei Spielern und sechs KI-Karts bei 150 cc für beide Pakete mit 23 ROM-Messpunkten für Classic und 25 für Horizons und höchstens 0,000177 Abweichung. Das ist ein kurzer lokaler Synchronisationstest.

Die beiden strengen Tests mit `--complete` melden weiterhin Fehler. Der durchgehende Serverlauf erreicht bei Classic erstmals in Bowser Castle 1 und bei Horizons in Jungle Ruins 1 die gemessene Zielzeit nicht. Die Abrechnung allein belegt deshalb noch keine vollständige Übereinstimmung im Rennbetrieb.

```powershell
node tests/kart95-gp-lines.mjs
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-complete
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-complete --patch $patch
node tests/kart95-gp-series.mjs --complete
node tests/kart95-gp-series.mjs --complete --measured-clock
node tests/kart95-gp-retries.mjs --complete
```

#### Bonusversuche im Solo-Grand-Prix

Die Routinen bei `$84:D50D` und `$81:D33F` prüfen im Solo-Achterfeld die Platzierungen und erhöhen den Versuchszähler. Dreimal derselbe Platz bringt einen zusätzlichen Versuch. Die Ergebnisse dürfen durch andere Platzierungen getrennt sein. Eine Wiederholung belegt denselben Lauf. Die LAN-Wertung hat keinen Versuchszähler.

Für die isolierte Prüfung erzeugt der Rekorder kurz vor der Ziellinie einen Speicherstand. Er setzt ausschließlich die Laufnummer bei `$0152` und die vorangegangenen Platzierungen ab `$1F3A` im Arbeitsspeicher. Den letzten Zieleinlauf fährt er per Controller. Platzierung, Bonusflag bei `$1064` und Versuchszähler bei `$0154` liefert die jeweilige ROM. Diese kontrollierten Fälle sind keine durchgehend gefahrenen Cups.

| Paket | Letzter Platz im Testlauf | Fälle | Davon Bonus | Zähleränderung nach dem Ziel |
| --- | --- | ---: | ---: | --- |
| Classic | 1 | 5 | 3 | +482 Emulatorframes |
| Classic | 4 | 5 | 3 | +242 Emulatorframes |
| Horizons | 1 | 5 | 3 | +482 Emulatorframes |
| Horizons | 7 | 5 | 3 | +242 Emulatorframes |

Zuvor fehlte in 12 von 20 Fällen je ein Versuch. Der mittlere absolute Fehler sank von 0,6 auf 0, der maximale von 1 auf 0. Jetzt stimmen Bonus und Zählerstand in allen 20 Fällen. Der Server bucht den Bonus bei der Laufabrechnung und zeigt ihn vor dem nächsten Start an. Der genaue Zeitpunkt der Konsolenanimation wird nicht nachgebildet. Der Test prüft zusätzlich fünf Siege, eine Wiederholung und das Ausbleiben des Bonus im Mehrspielerbetrieb.

```powershell
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-bonus
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-bonus --patch $patch
node --test tests/kart95-gp-bonus.mjs
```

#### Zweiter Wandkontakt und Rangfolge bei 150 cc

Die dritte Eingabefolge prüft sechs GP-Starts mit je acht Fahrern über 2.100 Schritte. In Rice Terrace 1 folgte auf den Wandkontakt in Schritt 329 ein weiterer in Schritt 336 während der Drehung. Beim Lösen der Sperre in Schritt 345 bleibt die Antriebskraft noch einen Schritt bei 1,5 statt vorzeitig auf 12 zu springen. Vorher wich die Position ab Schritt 347 um maximal 325,300 Kartenpixel ab und zehn Rangmessungen waren falsch. Jetzt stimmen alle acht Fahrten einschließlich der Gegner in Normal und Mirror überein. Dieser Fall dient nach der Korrektur als Regressionstest.

| Strecke | Spieler-XY exakt | Einschließlich KI und aller Messwerte exakt | Erste Abweichung Spieler-XY / KI | Rangfehler |
| --- | ---: | ---: | --- | ---: |
| Choco Island 1 | 8/8 | 8/8 | – / – | 0 |
| Sparkle Oasis 2 | 8/8 | 8/8 | – / – | 0 |
| Koopa Beach 1 | 8/8 | 6/8 | – / 1230 | 0 |
| Rice Terrace 1 | 8/8 | 8/8 | – / – | 0 |
| Donut Plains 3 | 5/8 | 5/8 | 1706 / 1763 | 0 |
| Jungle Ruins 3 | 8/8 | 3/8 | – / 644 | 0 |

Je Richtung. Reproduktion mit `node tests/kart95-gp-rivals.mjs --fast-audit --cup-index 2 --strict` und entsprechend Index 1 oder 3. Die strenge Gesamtprüfung schlägt bei 2 und 3 noch fehl. Diese Stichprobe belegt keine vollständige GP-Wertung.

#### Zwei Menschen bei 150 cc

Mario Circuit 1 und Alpine Pass 1, je 56 geordnete Fahrerpaare × fünf Eingaben (ohne, beide, erster, zweiter, gemischt). Je 80 Schritte ab Start, zusätzlich der Countdown. Mirror spiegelt dieselben Aufzeichnungen. Die Simulation schätzt anhand von Rückstoß, Münzverlust und Startschub, wann die sechs Gegner ihre Lenkung und Beschleunigung aktualisieren. Die Schätzung ist keine taktgenaue Nachbildung der SNES-Auslastung.

| Paket | Beide Spieler exakt | Alle sechs Gegner exakt | Abweichende Platzierungen | Max. XY Spieler | Max. XY Gegner |
| --- | ---: | ---: | ---: | ---: | ---: |
| Classic vorher | 222/280 | 166/280 | 2.500 | 21,031 | 7,558 |
| Classic Zwischenstand | 255/280 | 166/280 | 88 | 2,785 | 5,750 |
| Classic jetzt | 268/280 | 198/280 | 0 | 2,371 | 3,288 |
| Horizons vorher | 172/280 | 29/280 | 70 | 21,315 | 29,235 |
| Horizons jetzt | 192/280 | 29/280 | 0 | 5,169 | 29,277 |

Werte je Richtung, XY in Kartenpixeln. Jede falsche Platzierung zählt je Kart und Schritt. Das mittlere XY der Gegner sank von 0,058 auf 0,009 in Classic und von 0,195 auf 0,124 in Horizons. Der Spitzenfehler in Horizons stieg leicht. Bei den Paaren 2/6 und 6/2 mit beidseitigem Startschub weicht ab Schritt 40 zuerst die Antriebskraft zweier Gegner ab (8 gegenüber 10). Die Geschwindigkeit eines Menschen weicht ab Schritt 48 ab. Offen bleibt die genaue Aufteilung der Rechenzeit. Bei Classic schätzt die Simulation im ersten Startabschnitt die ausgelassenen KI-Aktualisierungen anhand der beiden Münzverluste, des Tempos und der Verteilung der Fahrerklassen auf die Startreihen. Bei zwölf Starts entfällt dadurch der um einen Schritt vorgezogene Linienübertritt, bei einem weiteren stimmt der Kontakt mit einem Gegner wieder. Alle 560 Starts je Richtung dienen als Regressionstest mit null erlaubten Rangfehlern. Eine unabhängige Bestätigung der Schätzung auf weiteren Startfeldern steht aus. Die Grenzen im Regressionstest sichern den erreichten Stand, die vollständige Abnahme bleibt offen.

```powershell
& $py -B build/kart95-snes.py $rom --gp-pair-fast-all
& $py -B build/kart95-snes.py $rom --gp-pair-fast-all --patch $patch
node tests/kart95-launch.mjs --gp-pair-fast-all
```

[Vorher](../out/kart95-snes/gp-pair-fast-all-before.json) und [aktueller Vergleich](../out/kart95-snes/gp-pair-fast-all-comparison.json) sind lokale Messdateien.

#### Renn-HUD

Der [Importer](../build/kart95-import.mjs) liest Uhr und Itemrahmen ab `$112F8`, Münzziffern ab `$10000`, Porträts und Ranglistenplätze ab `$30000` sowie Zeilenmasken der Platznummer ab `$5E770` je Paket. Beim Vergleich mit den vorherigen Paketen blieb der übrige Inhalt gleich. Das [Renn-HUD](../app/public/kart95/hud.js) setzt diese Grafiken auf ein eigenes Pixelraster. Die Simulation übermittelt Rang, Maskengröße, Farbphase und Münzstand. Ein Platzwechsel vergrößert die Zahl für elf Anzeigeschritte. Beim Ausscheiden im GP wird die Platzfarbe aus den Münzpixeln ausgespart.

[Classic im Ziel](../out/kart95-snes/pairs/classic-gp-coast-4-5118-hud.png) und [Horizons im Ziel](../out/kart95-snes/pairs/horizons-gp-coast-2-7713-hud.png) zeigen die Umsetzung im Breitbild. Der [Bildtest](../tests/kart95-pairs.mjs) vergleicht zusätzlich auf 256 × 112 die vom Spiel vollständig deckend gezeichneten Pixel mit der ROM. Er toleriert pro Farbkanal bis zu acht Stufen wegen der Farbumrechnung. Die Prüfung deckt keine fehlenden Pixel außerhalb der gezeichneten Maske ab. Die additive Platznummer wird nur an Überlagerungen mitgeprüft.

| Anzeige | Bilder ohne Abweichung | Geprüfte Pixel | Davon abweichend |
|---|---:|---:|---:|
| Rennuhr | 105 / 108 | 68.457 | 173 |
| Itemfenster | 108 / 108 | 47.088 | 0 |
| Münzen | 58 / 58 | 8.440 | 0 |
| Rangliste mit Porträts | 30 / 30 | 35.552 | 0 |

Im ersten [Zwischenstand](../out/kart95-snes/pairs/hud-first.json) wichen 9.479 Ranglistenpixel und 1.353 Münzpixel ab. Die [neue Messung](../out/kart95-snes/pairs/hud.json) berücksichtigt die Blinkfolge, den Porträtwechsel und die Verzögerung nach einem Münzverlust. Bei den Horizons-Starts mit zwei Menschen verbleiben Unterschiede der sichtbaren Uhr in `gp-turn` 42 und 45 sowie `gp` 44 bei wiederholten Videobildern. Der [unabhängige Zifferntest](../tests/kart95-clock-hud.py) liest die weiße Schrift aus den Rohbildern mit den Ziffern aus dem Zeitfahren. In Schritt 42 sind 0,64 statt 0,68 Sekunden zu sehen, in den beiden anderen Fällen 0,68 statt 0,71. Die Simulation erhält dafür keine fallbezogenen Zeitkorrekturen.

**Anpassungen und Grenzen.** Ein separater Canvas-Test in beiden Paketen unterscheidet alle zwölf Rangbilder in normaler und großer Darstellung bei 320 × 180 und 224 × 158, prüft den freien Touchbereich und die 13 Zusatzsymbole. Die Vorschau zeigt die Rennanzeigen ohne zusätzliche Browser-Bedienelemente. Im Spiel bleiben Minikarte, Geschwindigkeit, Runde, Zoom, Ton und Touchsteuerung erhalten. Die Karte sitzt links, damit sie den Rang rechts freilässt. Für Platz 9 bis 12 dienen die Ziffern der Uhr. Die linke Rangliste zeigt die ersten vier Zieleinläufe, die LAN-Wertung alle Plätze. Für Gäste und zusätzliche Items werden die vorhandenen Ergänzungen verwendet. Es gibt keine Anzeige fiktiver GP-Leben. Arena, ältere Pakete ohne HUD-Grafik und die Ergebnistafel im Zeitfahren verwenden weiterhin die eigenen Anzeigen. Die vollständige Abnahme aller Phasen, Geräte, Zuschauerwechsel und Farbmasken steht aus.

Zusätzlich zu den obigen Aufnahmen und Tests mit denselben Pfaden ausführen.

```powershell
python build/kart95-snes.py $rom --gp-coast-probe
python build/kart95-snes.py $rom --gp-coast-probe --patch $patch
node tests/kart95-gp-coast.mjs --probe
python tests/kart95-gp-coast-media.py
node tests/kart95-pairs.mjs --hud-only
```

### Gelenkte Streckenfahrten

Für beide Zeitfahrserien startet Mario regulär im Menü. Die Eingaben stammen von der LANcade-Streckensteuerung und werden als Tasten eines menschlichen Spielers abgespielt. Keine Positionskorrekturen während der Fahrt. Die erste Serie endet bei der ersten gewerteten Runde der alten Simulation. Für die zweite Serie wurden vor der letzten Korrektur des Rampenaufpralls neue Eingaben berechnet. 25 von 40 Tastenfolgen änderten sich. Das ist keine unabhängige Stichprobe von 40 weiteren Kursen.

| Messung | Schritte | XY durchgehend gleich | Mittlerer / größter Abstand in Kartenpixeln | Runde SNES / LANcade | Beide im gleichen Schritt |
|---|---:|---:|---:|---:|---:|
| Erste Serie vorher | 72.566 | 11/40 | 142,598 / 1.086,507 | 12 / 40 | 11 |
| Erste Serie nach Rampenkorrektur | 72.566 | 22/40 | 63,651 / 1.007,711 | 12 / 20 | 12 |
| Zweite Serie nach Rampenkorrektur | 72.507 | 22/40 | 74,216 / 1.181,387 | 23 / 37 | 22 |

Werte pro Richtung, Mirror gegen die gespiegelte Referenz mit vertauschten Lenktasten ergibt dieselben Summen. Abstand je Schritt euklidisch, Gleichheit bis 1e-8. Die zweite Serie stimmt bei 22 Fahrten auch in allen weiteren verglichenen Feldern überein, darunter Tempo, Richtung, Lenkung, Schlupf und Rundenstand. Die restlichen 18 bleiben offen. Bei Jungle Ruins 3 zählt das SNES die Runde bei Schritt 2943, LANcade bei 2955. Auf beiden Bowser-Castle-Kursen 2 und 3 bleibt die Bergung nach dem Sprung in die Lava zu prüfen.

Die Spielphysik nutzt für kleine Bodenwellen den Impuls aus $80:B666 und für Rampen $80:B79E. Sie führt den Rampensprung bei blockierter Lenkung weiter. Ein Streckenkreuz allein hebt menschliche Fahrer nicht mehr an. Korrigiert wurden auch Turbofelder, Kraftreste beim Wassersprung, die Rückkehr aus dem Rutschen und die Treffermitte von Streckenobjekten im Zeitfahren.

Auf Koopa Beach und Evening Isles hält die ROM bei einigen Tastenwechseln im achten Schritt das vorige Controllerwort. Die Hauptmessung behält sämtliche vorgegebenen Eingaben bei. Mit den tatsächlich gelesenen Tasten stimmt je eine von vier Fahrten durchgehend in XY. Die 382 bzw. 389 abweichenden Tastenwörter erklären somit nur einen Teil des Fehlers.

Die Datei `tests/kart95-circuit-inputs.json` speichert pro Schritt eine Tastenmaske zur Basis 32. Die folgenden Befehle verwenden die ROM- und Patchpfade aus der Testeinrichtung. `--plan` erzeugt optional neue Eingaben separat. Die ursprünglichen Vorher-Werte liegen lokal in `out/kart95-snes/circuit-before.json`.

```powershell
node tests/kart95-circuit.mjs --restore
node tests/kart95-circuit.mjs --check --restore
foreach ($series in @('--circuit','--circuit-check')) {
  & $py -B build/kart95-snes.py $rom $series
  & $py -B build/kart95-snes.py $rom $series --patch $patch
}
node tests/kart95-circuit.mjs
node tests/kart95-circuit.mjs --check
```

### Rampenaufprall und Bergung in Lava

Die nächste Korrektur betrifft die Wechselwirkung von Bodenhöhe, Wandimpuls und Bergung. Bei einem Wandtreffer in der Luft ändert sich zunächst der Bewegungsvektor. Bleibt das Kart über die acht gesperrten Schritte hinaus in der Luft, übernimmt anschließend wieder der Flug die Bewegung. Bei früherer Landung wirkt der Rückstoß. Die Lenkung berücksichtigt die Mindestgeschwindigkeit der Rampe schon beim Absprung. Beim Eintauchen bleibt die letzte Bewegung erhalten. Ein Wandkontakt in diesem Schritt kann das Kart noch versetzen und beim Losfahren den ersten Lenkwinkel beeinflussen.

| Serie | Alle geprüften Fahrwerte gleich, vorher → jetzt | Abstand je Schritt vorher → jetzt | Maximum jetzt | Runde SNES / LANcade | Zeitgleich |
|---|---:|---:|---:|---:|---:|
| [Erste Serie](../out/kart95-snes/circuit-report.md) | 21 → 26/40 | 63,651 → 58,008 | 1.007,711 | 12 / 20 | 12 |
| [Zweite Serie](../out/kart95-snes/circuit-check-report.md) | 22 → 26/40 | 74,216 → 67,845 | 1.181,387 | 23 / 37 | 23 |
| [Später Start](../out/kart95-snes/circuit-slow-report.md) | 27 → 28/40 | 61,726 → 60,505 | 1.119,656 | 27 / 39 | 27 |

Abstände in Kartenpixeln, je Richtung. Der erste XY-Wert der ersten Serie lag vor diesem Schritt bei 22/40. Die strengere Prüfung umfasst auch die beiden Winkel, Tempo, Kraft, Lenkung, Schlupf, Neigung, beide Vektorkomponenten und die Linienwertung. Höhe und Bildausgabe sind hier nicht mitgezählt. Alle sechs Bowser-Castle- und Jungle-Ruins-Kurse bestehen diese Prüfung in allen drei Serien und gespiegelt.

In der ersten Serie verschwindet der erste Positionsfehler auf Bowser Castle 2 bei Schritt 2079, auf Bowser Castle 3 bei 892, auf Jungle Ruins 2 bei 655 und auf Jungle Ruins 3 bei 2374. In der zweiten Serie zählt Jungle Ruins 3 nun bei Schritt 2943 statt 2955. Die dritte Serie verwendet zwölf leere Eingaben und eine niedrigere Zielgeschwindigkeit. Sie umfasst 74.869 Schritte und war zunächst eine neue Kontrolle. Der Wandkontakt auf Jungle Ruins 3 in Schritt 2268 diente anschließend zur Korrektur. Der erste Positionsfehler bei 2278 entfällt. In dieser Folge erreichen beide Versionen die Linie nicht. Für die spätere Bergung nach langem Wandkontakt ist die zusätzliche Wartezeit von vier Schritten bei acht und zehn Bewegungsschritten beobachtet, die Grenze ist noch mit anderen Anfahrten zu prüfen.

```powershell
node tests/kart95-circuit.mjs --slow --restore
& $py -B build/kart95-snes.py $rom --circuit-slow
& $py -B build/kart95-snes.py $rom --circuit-slow --patch $patch
node tests/kart95-circuit.mjs --slow
```

### Wasser, Fische und Eingaben im Zeitfahren

Die ROM liest auf den beiden Koopa-Beach- und den beiden Evening-Isles-Kursen in jedem achten Simulationsschritt das bisherige Controllerwort. Eine Kontrollfahrt mit zyklisch wechselndem Gas, Bremse, Links und Rechts bestätigte den Zusammenhang mit dem Zähler $0038 auf allen vier Kursen. Die erste steuerbare Bewegung ist bei Zählerstand 337. Die älteren Menüaufnahmen setzen bei 392, 387, 378 bzw. 378 ein. Für diese Aufnahmen berechnet der Test die Zwischenbewegungen der Fische und prüft Startposition, Höhe, Geschwindigkeit und Zufallszustand gegen den früheren Mitschnitt. Der gemeinsame Code für Host und Vorhersage berücksichtigt den Eingaberhythmus ausschließlich im Zeitfahren auf diesen Kursen. Ein Tastendruck, der nur in einem ausgelassenen Schritt anliegt, kann dadurch entfallen.

Der kurze Sprung über Wasser erhält den Schlupf. Beim Eintauchen beginnt die Schwimmlenkung mit dem vorigen Lenksignal. Bremse und Sprungtaste ändern die Lenkgeschwindigkeit, ein Uferkontakt erlaubt frühestens nach 20 Schwimmschritten den Absprung. Bei einer erneuten Wasserlandung kann der vorherige Wandimpuls bis zur Bergung erhalten bleiben. Die Anfangsphase der Fische ist für jedes Paket relativ zu den vier Abschnittsankern gemessen.

| Serie | Übereinstimmende Fahrten vor → nach | Mittel vorher → jetzt in Kartenpixeln | Maximum jetzt | Runde SNES / LANcade | Zeitgleich |
|---|---:|---:|---:|---:|---:|
| [Erste Serie](../out/kart95-snes/circuit-report.md) | 26 → 32 | 58,008 → 19,041 | 785,985 | 12 / 14 | 12 |
| [Zweite Serie](../out/kart95-snes/circuit-check-report.md) | 26 → 31 | 67,845 → 26,801 | 1.181,387 | 23 / 30 | 23 |
| [Später Start](../out/kart95-snes/circuit-slow-report.md) | 28 → 33 | 60,505 → 24,433 | 1.119,656 | 27 / 33 | 27 |
| [Neue Kontrolle](../out/kart95-snes/circuit-coast-report.md) | 33/40 | 25,959 | 1.181,387 | 33 / 40 | 33 |

Alle Werte pro Richtung. Die neue Kontrolle hat 72.012 Schritte mit sieben leeren Eingaben zu Beginn. Nach Abzug dieser sieben Schritte unterscheiden sich 33 von 40 Tastenfolgen von der zweiten Serie. Die Controllerwörter der vier Strandkurse sind in allen vier Serien einzeln geprüft. Die 382, 389, 413 und 387 Abweichungen zwischen Tastenvorgabe und ROM-Abtastung reproduziert die Simulation. Die Vergleichsspalte „Pad“ verwendet zusätzlich die tatsächlich gelesenen Tasten. Keine Tasten werden aus einer späteren Position abgeleitet.

| Kurs | Zweite Serie vor der Korrektur, erster XY-Fehler / Mittel / Maximum | Zweite Serie nachher | Erste Runde der neuen Kontrolle, beide Systeme |
|---|---:|---:|---:|
| Koopa Beach 1 | 82 / 316,666 / 907,637 | kein XY-Fehler | 1201 |
| Koopa Beach 2 | 89 / 558,314 / 954,578 | kein XY-Fehler | 1339 |
| Evening Isles 1 | 74 / 373,286 / 661,342 | kein XY-Fehler | 1594 |
| Evening Isles 2 | 106 / 485,127 / 1.007,711 | kein XY-Fehler | 1736 |

**Offen.** Die ersten drei Serien enden auf diesen vier Kursen in der ROM ohne Rundenwertung. In der dritten Serie auf Koopa Beach 1 bleibt nach einem Fischkontakt ab Schritt 1142 die Kraft für einen Schritt verschieden. Erster Positionsfehler bei 1144, Mittel 0,095 und Maximum 1,220 Kartenpixel. In der neuen Kontrolle weichen Choco Island 1, Sparkle Oasis 1 und 3, Frigid Mine 1 und 3 sowie Sunrise Ridge 2 und 3 ab. Die Prüfung umfasst keine Aussage zur Eingabeabtastung im Grand Prix.

```powershell
node tests/kart95-circuit.mjs --coast --restore
& $py -B build/kart95-snes.py $rom --circuit-coast
& $py -B build/kart95-snes.py $rom --circuit-coast --patch $patch
node tests/kart95-circuit.mjs --coast
& $py -B build/kart95-snes.py $rom --fish
& $py -B build/kart95-snes.py $rom --fish --patch $patch
node tests/kart95-fish.mjs
node tests/kart95-water.mjs
node tests/kart95-water.mjs --mirror
```

### Streckenobjekte und vollständige Kontrollrunden

Die vier bisherigen Serien und zwei zusätzliche Serien nutzen jeweils 20 Classic- und 20 Horizons-Kurse im Zeitfahren mit Fahrer 0 und 100 cc. Die Padfolgen bleiben auch dann unverändert, wenn der neue Stand zum Zeitpunkt der letzten Eingabe die Runde noch nicht beendet hat. Mirror spiegelt Eingaben und Sollwerte der normalen ROM-Fahrt. Das ist eine Symmetrieprüfung. Die ROM besitzt keinen eigenen Mirror-Modus.

| Serie | Schritte je Richtung | Vorher durchgehend gleich | Vorher XY Mittel / Maximum in Kartenpixeln | Jetzt durchgehend gleich | Erste Runde zeitgleich |
|---|---:|---:|---:|---:|---:|
| Basis | 72.566 | 32/40 | 19,041 / 785,985 | 40/40 | 12 |
| Kontrolle | 72.507 | 31/40 | 26,801 / 1.181,387 | 40/40 | 23 |
| Slow | 74.869 | 33/40 | 24,433 / 1.119,656 | 40/40 | 27 |
| Coast | 72.012 | 33/40 | 25,959 / 1.181,387 | 40/40 | 33 |
| Objects | 72.075 | neue Serie | – | 40/40 | 40 |
| Blind | 74.465 | 36/40 | neue Serie | 40/40 | 37 |

In 438.494 Schritten je Richtung liegen die XY-Mittel unter 6 × 10⁻¹³ und die Maxima unter 4 × 10⁻¹² Kartenpixeln. Kein erster Fehler bei 10⁻⁸ Toleranz für Gleitkommarechnungen. Verglichen werden XY, Geschwindigkeit, beide Winkel, beide Geschwindigkeitskomponenten, Lenkausschlag, Schlupfwinkel, Neigung, Antriebskraft, Linienbilanz und Rundengutschrift. Die vollständige Liste der Überfahrten muss gleich sein. Auf den vier Wasserkursen wird zusätzlich mit dem vom SNES gelesenen Controllerwort gefahren. Die 172 gewerteten ersten Runden je Richtung sind in der ROM und in LANcade zeitgleich. Die übrigen 68 Eingabefolgen enden beiderseits vorher.

Die vier sichtbaren Plätze für Röhren, Randmarkierungen, Pflanzen oder Maulwürfe wechseln mit dem Streckenabschnitt. Auf 28 Kursen stimmen alle vier Koordinatenpaare in 48.302 bzw. 49.948 Schritten je Richtung. Auf Donut Plains 2 und 3 sowie Sparkle Oasis 2 und 3 stimmen außerdem Höhe, Sprungphase, Zähler, Vertikalgeschwindigkeit und Zufallszustand in 7.737 bzw. 7.933 Schritten. Der Startzustand gilt für die gemessene Zeitfahr-Uhr 337. Das ist kein Nachweis für die Objektverteilung im GP.

- In Coast verschwinden die ersten Positionsfehler auf Choco Island 1 (639), Sparkle Oasis 1 (995), Frigid Mine 1 (949), Sunrise Ridge 2 (1532), Frigid Mine 3 (2428), Sparkle Oasis 3 (398) und Sunrise Ridge 3 (1432). Geändert wurden unter anderem Rampenlenkung, Pflanzenkontakt, Rückstoß, Wasser und die Wahl des Bergungsorts. Die frühere Abweichung auf Koopa Beach 1 nach dem Fischkontakt ist behoben.
- In der Basisfahrt auf Sparkle Oasis 3 trifft das Kart bei Schritt 1899 einen Maulwurf. Acht Schritte bleiben die Bewegungsvektoren null. Die Geschwindigkeit bleibt intern bei 606, steigt auf 610 und 614 und fällt dann auf 558. Fünf neue Lenkimpulse lösen den Maulwurf bei 1933. Ohne Eingaben endet die Wirkung in einer separaten ROM-Probe bei 1967.
- Objects war während der Abstimmung bereits bekannt. Für Blind wurden danach fünf Leerschritte und eine um 0,5 Welteinheiten versetzte Fahrlinie eingefroren. Vor der Korrektur wich Bowser Castle 2 bei 1843 um maximal 721,78 Pixel ab. Dort hatte die Landung innerhalb einer Mauer das Kart zurückgesetzt. Auf Choco Island 2 und Sunrise Ridge 2 endete die Drehung zu spät (erste Kraftabweichung 1051 bzw. 1645, XY-Maxima 526,74 bzw. 37,80). Auf Jungle Ruins 3 begann der Transport vier Schritte zu spät (2381). Diese Serie dient nach der Korrektur als Regressionstest. Bei acht verbleibenden Rückstoßschritten ist die Zuordnung des 76- bzw. 80-Schritte-Fensters anhand der dominanten Achse vorläufig. Der genaue ROM-Zweig ist offen.
- Die Messung belegt weder vollständige GP-Rennen noch identische Höhen, alle Gegenstände oder die Bildausgabe. Die einzelnen Fahrberichte stehen in `out/kart95-snes/circuit*-report.md`.

```powershell
foreach ($serie in 'objects','blind') {
  node tests/kart95-circuit.mjs "--$serie" --restore
  & $py -B build/kart95-snes.py $rom "--circuit-$serie"
  & $py -B build/kart95-snes.py $rom "--circuit-$serie" --patch $patch
  node tests/kart95-circuit.mjs "--$serie"
}
```

## Bildvergleich

Die [593 lokalen Bildpaare](../out/kart95-snes/pairs/index.html) zeigen je einen identischen Eingabeframe. Zu 108 davon gibt es einen zweiten Vergleich mit Renn-HUD. Für die Erzeugung werden Playwright und Chrome benötigt. Links ist das obere SNES-Fenster mit 256 × 112 Pixeln zu sehen, rechts der 16∶9-Renderer mit 480 × 270 Pixeln ohne Browser-HUD. 30 Paare zeigen die Startampel, 20 die Rundenübergänge, 30 den Zieleinlauf im Zeitfahren, 30 die GP-Zieleinfahrt, 40 das Ende des Zweierduells, 28 das Fotofinish, 32 den Kartkontakt im Zielbereich, 113 weitere das Zeitfahren (davon je 18 an zerbrechlichen Blöcken und zum Kameratest mit Originalschub), 14 die Itemaufnahme, acht einen Kartkontakt, zwölf die Reaktion nach Verlust der letzten Münze, sechs einen seitlichen Treffer durch eine schwarze Kugel, 26 Würfe mit Bananen und Panzern, 32 Trefferabläufe auf abgelegten Items, 15 Aufnahmen des Federsprungs und der Bergung, 41 zum Stern, 32 zu Buu Huu, 34 zum Blitz, 22 zum Überfahren, 16 zum gleichzeitigen Startturbo im Grand Prix und zwölf zum Folgekontakt beim Einlenken. Bei den zwölf Bildern zum Münzverlust enthält die rechte Überschrift die Münzstände beider Fahrer. Die **Kartposition auf der Karte** stimmt in allen Stichproben überein. Diese Messung sagt nichts über die Übereinstimmung der Bilder aus.

Die 16 Aufnahmen zum gemeinsamen Startturbo beim Grand Prix verwenden Mario und Luigi bei 100 cc auf der jeweils ersten Strecke. Der Bildtest gleicht die gesamte separat aufgezeichnete Fahrt mit dem entsprechenden Lauf der Hauptserie ab. Bei wiederholten Videointervallen gilt der Zähler der Rennsimulation. Für jeden der acht Zeitpunkte pro Paket nennt die Bildunterschrift zusätzlich den größten Positionsfehler unter den sechs KI-Karts. In [Classic bei Schritt 44](../out/kart95-snes/pairs/classic-gp-44.png) ziehen Lakitu und die Ampel in beiden Bildern nach oben. Rechts überlagern die Fahrernamen Teile der Karts. [Horizons bei Schritt 79](../out/kart95-snes/pairs/horizons-gp-79.png) zeigt das Feld nach dem Start. Die Bilder vergleichen die Fahransicht ohne das externe Browser-HUD.

Die zwölf weiteren GP-Aufnahmen zeigen Koopa und Bowser bei 50 cc. Beim Rechtslenken stimmen die gemessenen Spielerwerte in beiden Testläufen bis Schritt 79. Die Bilder zeigen noch Unterschiede bei der Münzrotation in [Horizons vor dem Treffer](../out/kart95-snes/pairs/horizons-gp-turn-43.png) und beim fehlenden Trefferfunken in [Classic nach dem Kontakt](../out/kart95-snes/pairs/classic-gp-turn-46.png).

Der [Bildtest](../tests/kart95-camera-images.py) benötigt NumPy und Pillow. Für jedes der 593 Bilder vergleicht er die RGB-Werte der SNES-Aufnahme in den Zeilen 30 bis 106 mit der neuen Ansicht an den entsprechenden Pixelmitten. 135 Aufnahmen haben unter `out/kart95-snes/pre-camera` ein Gegenstück der vorherigen Version. Der mittlere absolute Fehler pro Farbkanal sinkt dort von 22,6434 auf 14,1597 auf einer Skala von 0 bis 255. Der Anteil der Pixel, bei denen alle drei Kanäle um weniger als zehn Stufen abweichen, steigt von 52,92 auf 72,07 Prozent. 134 Bilder verbessern sich im mittleren Fehler. Auf [Koopa Beach 1 in Frame 681](../out/kart95-snes/pairs/classic-10-681.png) steigt der Fehler von 23,5075 auf 23,7089. Sichtbar sind Unterschiede an Wasser, Schatten, Fahrer und Angel. Die [Bildmesswerte](../out/kart95-snes/camera-images.md) enthalten auch die 428 Aufnahmen ohne Vorherwert.

Die mittlere Zoomstufe „SNES“ ist die Voreinstellung. Bei Mario Circuit 1 in Frame 88 nimmt der Fahrer etwa 71 von 270 Bildzeilen ein, vorher etwa 93. Im Original sind es etwa 29 von 112. „Nah“ bleibt die bisherige Nahgrenze. Sichtbare Unterschiede bestehen unter anderem bei Hintergrund, Schatten, Rauch, Wasseroberfläche und Lakitus Animation. Auf [Rice Terrace 2 in Frame 1315](../out/kart95-snes/pairs/horizons-ice-1315.png) fehlen die gelben Funken und links der Fahrbahn ist ein zusätzlicher Pfosten sichtbar. Auf [Mario Circuit 1 in Frame 154](../out/kart95-snes/pairs/classic-0-154.png) fehlen die Funken des Wandkontakts. Auf [Alpine Pass 1 in Frame 300](../out/kart95-snes/pairs/horizons-0-300.png) weichen Rauch und sichtbare Kurvenlinie ab. Weitere Bildbeispiele zeigen den [Sturz auf Ghost Valley 1](../out/kart95-snes/pairs/classic-2-335.png), die [Bergung](../out/kart95-snes/pairs/classic-2-590.png) und die [Richtungswarnung über Wasser](../out/kart95-snes/pairs/classic-10-580.png). Der Nachlauf beim Zieleinlauf, die Bildausgabe auf realen 60- und 120-Hz-Monitoren sowie die Abbildung der Objektgrößen benötigen weitere Prüfungen.

## Was die automatischen Tests belegen

Die 320 Kombinationen aus 40 Rennstrecken, vier Klassen und zwei Fahrtrichtungen wurden je eine Runde mit automatischen Gas-, Brems- und Lenkbefehlen gefahren. Nach der Linie hält der [Streckentest](../tests/kart95-worlds.test.mjs) Gas, Rechts und Sprung. In allen 320 Fällen startet das Ausrollen im Zielschritt, bleiben Zeit und Rundenergebnis erhalten und endet das Zeitfahren genau 390 Schritte später. Die Kamera und die Fahrzeugwerte bleiben währenddessen numerisch gültig. Zusätzlich laufen Tests mit zwölf Karts, den Arenen und den gespiegelten Bergungen. Diese Tests belegen Fahrbarkeit und die jeweils geprüften Zustände. Für Kombinationen aus Absturz und Treffern, Eisbrüche durch Items, weitere Anfahrtswinkel der Gewichtspaare, sämtliche Itemkontakte und die weiteren Punkte der Prüfliste sind noch eigene ROM-Messungen und synchronisierte Bildpaare erforderlich.

## N04 · Windows und zwei lokale Clients

Alle 99 Tests aus `kart95.test.mjs`, `kart95-worlds.test.mjs`, `kart95-photo-room.mjs`, `kart95-boo-room.mjs` und `kart95-lightning-room.mjs` bestanden ohne Überspringen. Auch die Vergleiche `signal`, `signal-media`, `clock`, `clock-hud`, `finish`, `finish --check`, `finish-media`, `duel`, `duel --check`, `duel-media`, `pipes`, `pipes --check`, `trial-maps`, `launch` (mit und ohne `KART_EXTERNAL` sowie mit `--gp-check`, `--gp-validation`, `--gp-pair`, `--gp-duel`, `--gp-holdout`, `--gp-control`, `--gp-cross`, `--gp-follow` und `--gp-view`), `projection`, `replay`, `courses`, `hops`, `ramps`, `water`, `lava`, `warning`, `fish`, `contacts`, `contacts --empty`, `contacts --order`, `hazards`, `ice`, `camera`, `shell`, `panels`, `mushroom`, `projectiles`, `traps`, `feather`, `star` (mit und ohne `KART_EXTERNAL`), `star-audio`, `star-spectrum`, `mushroom --coins`, `lightning`, `crush` und `pairs` liefen erfolgreich. Die Grenzwerte umfassen jeweils nur die im Testcode genannten Größen.

Nach `./Build.ps1` stimmten die Dateiversion 1.19.0.0 von `runtime/LANcade.exe` und die Version 1.19.0 in `app/package.json` überein. Die lokale `Start-hier.txt` stimmt bytegenau mit der Projektdatei überein. Beide Pakete liegen separat unter `runtime/kart95-packs`. Die Versionskennung folgt der ROM und ändert sich bei einem überarbeiteten Import nicht. Die SHA-256-Werte kennzeichnen deshalb die tatsächlich geprüften Dateien.

| Datei | Version | SHA-256 |
| --- | --- | --- |
| LANcade.exe nach parallelem Projektbuild | 1.19.0.0 | `4D1CF3C01777F6F056399A6BF4E1E0763D1D6E3A6C12CC6E67BC6EF7CF05BD02` |
| LANcade.exe mit Fotofinish | 1.19.0.0 | `9D162BA4E60A4936C8CBB9ECB8A2D29D4D4D9D8BE0A4588E861F4B33CBE60575` |
| LANcade.exe mit Kartkontakt am Ziel | 1.19.0.0 | `463689DD2DD9F9967CDFAE7D7C2A1C88B437CCB04E813A03D14D189F5CECCFD4` |
| LANcade.exe mit korrigierter Projektion im Ziel | 1.19.0.0 | `654843524A99F5CCD663D5B635678E2D41E93EEF7032E32496BD38DBD98CE622` |
| LANcade.exe vor parallelem Projektbuild | 1.19.0.0 | `52F111C0071709B5FE094B05218945A8A85480974FE793BAA3014CCFEB261AFE` |
| Start-hier.txt | 1.19.0 | `7FCE3383842FA229FC082978B14F64E3DDC3CE196F9C5B5F399BE489D80B40E0` |
| classic.kart95 vor Buu Huu | cd80db86 | `925AD82703583026185FCFA1A4BF648ECCC1397995219978197F451BF3278E1A` |
| horizons.kart95 vor Buu Huu | 590679e5 | `ACDB9967F6C7CCC61F61189C2CFB9725A568C6E8AADCFCF6A6FC3C202BCA8D03` |
| LANcade.exe mit Blitz | 1.19.0.0 | `9C1784D49539380084832885C441CA928AE392634CCF4924438555D00385C70D` |
| LANcade.exe mit Buu Huu | 1.19.0.0 | `01F6467BF17A4C018998FF6E52AF41F4C55879ADE148BECE134AF26D98D4C9CD` |
| classic.kart95 vor Überfahren | cd80db86 | `AF9BDE8F7FC81875A9836BE9FE2FF2D5ABD4050095C9843BB6A47ADA19A39FCE` |
| horizons.kart95 vor Überfahren | 590679e5 | `AA0FE13A8D3386EC2749CAA50086D0764B3186F8810715BED7AAE45AC4AE0D40` |
| LANcade.exe mit DSP-Projektion | 1.19.0.0 | `18CA3C0915906C4713A70FF401D09A6FAE45D6D4B0B99E68610DFB3C3E37716E` |
| LANcade.exe mit Überfahren | 1.19.0.0 | `DC651B613A5C95FEFD1885CC455E13B8A15DBC5B505D3B2DB229AA6C73E78A22` |
| classic.kart95 vor KI-Zonentempo | cd80db86 | `85D8C18887024F0C8B24BC6D7D2858FCB334FF1D6891E117B2621FE69698427B` |
| horizons.kart95 vor KI-Zonentempo | 590679e5 | `333ADDCE8116EC8F822D747CD9F3C37C0172D59C05433417C452875E93738CD2` |
| LANcade.exe mit KI-Zonentempo | 1.19.0.0 | `87E24C39031D4CDA98D1E7A1AE346A4BB7896482784B5C9C22332C08B6E04DC1` |
| classic.kart95 vor KI-Angriffen | cd80db86 | `7C7222A6245C1581A42BBAFB87941AC988B42FDE767DA577559E201195F3167C` |
| horizons.kart95 vor KI-Angriffen | 590679e5 | `A939B654E98AFF3DA11A37ABB9F89A73ED6334B593FA9FA6B46C4FAA085EE48D` |
| LANcade.exe mit KI-Angriffen | 1.19.0.0 | `B7E9DF9DEF520C4F6847290B556FFF9B61BD663820166C8E30D2349FF6AD82D5` |
| LANcade.exe nach weiterem Projektbuild | 1.19.0.0 | `FDA37E14D1A2495416FC26528197A84160213DB4D32E3E3472570D4578BB196E` |
| LANcade.exe nach Korrektur der GP-Kontakte | 1.20.0.0 | `0850BB494C797AB2A0E1AB7BC8BBACE8E86BE835BEAF477CB63351FE11C20F71` |
| LANcade.exe nach Korrektur der GP-Folgetreffer | 1.20.0.0 | `E5C76131D43EDB9A469D6242304D30AF2DBEC4385CB9F074D2AB91198EE684A9` |
| LANcade.exe nach Korrektur von Rückstoß und Itemkollision | 1.20.0.0 | `83D05246CCA72C59631BACF7332CEC96A11D9C612D4D3468D3F71165AC64E452` |
| LANcade.exe mit GP-Zielautomatik | 1.20.0.0 | `F584B894F5D570A48439A003CC0C6E4E0CC7906E11E83A6BFBB1B8085382B77F` |
| classic.kart95 vor HUD | cd80db86 | `82D7CDDC695A2704EBC0F0A07233F006BA9BF1AA622E6F6A8E3E09AE593496AC` |
| horizons.kart95 vor HUD | 590679e5 | `7EE0CA9F13764C153B4088DB195E962D22291ED531AB9086E873011C02C8D543` |
| LANcade.exe nach Bodenwellen und Wasser | 1.21.0.0 | `32DED91A205B9C741E6EBEE98C2492113370D3D23B67FE1B96FB7E4414F4FD11` |
| LANcade.exe nach weiteren Cup-Starts | 1.21.0.0 | `3392A013D2AD77E40161760D840A41AB94EAFC5EB3E0499D58E3B59661553F01` |
| LANcade.exe nach GP mit 150 cc | 1.21.0.0 | `420DE4F7CC052CDD3294E3AD44A593356F9E35C73D936A2EC8018B4AA812FC60` |
| LANcade.exe nach GP-Sprungprojektion | 1.21.0.0 | `FADA4CB40C194C0FDABEE9A11F763EB81270BE08CA7A28175910F276EBA62E2F` |
| LANcade.exe nach parallelem Versionswechsel | 1.21.0.0 | `E4E4A2BE68EDE97696C71C8EAE170CE4CFC74E26F0405E3B8E23358E4443DF7F` |
| LANcade.exe nach Streckenobjekten | 1.20.0.0 | `B2602A3782C658FC82F477AFE56609838479DEC886AAEF38A81399A8CC897C04` |
| LANcade.exe nach Wasserkorrekturen | 1.20.0.0 | `B44C75D0C867847CF4931054A082D50CF555647DBDE0203D4FCD2A178E8F0897` |
| LANcade.exe nach Lavakorrekturen | 1.20.0.0 | `FD3B200AA869CE6DF3C60F22842B5994F2EF87B7E57D08E055C1FDCA2952752B` |
| LANcade.exe nach Rampenkorrekturen | 1.20.0.0 | `3FFC1EB461B0323D179CF4866F863A1DC1EEA949C3CFFCBD6BA2CAB7CAE43482` |
| LANcade.exe nach Trefferkorrekturen | 1.20.0.0 | `FBF052BA6919252B960E7090338F9F7F803353A713FD5085B39E01FBA4E35F20` |
| LANcade.exe nach Mehrfachkontakten | 1.20.0.0 | `0613DF2E03499DE5B162960115F36C5F9EB56427FBCEE243C0D9589FA12B112D` |
| LANcade.exe mit Renn-HUD | 1.20.0.0 | `8BF734A2E79642FC61952796030E4DA3A452276511F3BA809D185DA1D2A5EAB5` |
| classic.kart95 | cd80db86 | `0D5D6160F37FB69730E517DBE42282361117132659E923012D1B07D2D99519EC` |
| horizons.kart95 | 590679e5 | `B3C597D4CCE56EBF52E84D2D70E46EFA6896C15AF8F35A1E89695E9688762ECB` |

**Windows-Prüfung nach Bodenwellen und Wasser.** 109/109 Tests bestanden. Die EXE enthält alle 19 geprüften Moduldateien bytegleich. Start-hier.txt und Versionsangabe stimmen. Vier 150-cc-Starts auf Mario Circuit 1 und Alpine Pass 1 mit jeweils zwei lokalen Browser-Clients und sechs Gegnern bestanden. Ohne Schub maximal 0,00018 Kartenpixel Abweichung bei 24 und 25 ROM-Stichproben. Mit Schub maximal 0,360 und 0,463 bei je 24 Stichproben. Die Prüfsumme blieb gleich. Die neuen Cup-Starts sind direkte Simulationsvergleiche.

**Windows-Prüfung nach weiteren Cup-Starts.** Alle 19 geprüften Moduldateien sind bytegleich eingebettet, Anleitung und Versionsangabe passen. 108/108 Tests bestanden. Vier Starts auf den beiden ersten GP-Strecken bei 150 cc mit zwei lokalen Browser-Clients und sechs Gegnern bestanden jeweils 24 ROM-Stichproben. Maximale Abweichung ohne Schub unter 0,00018, bei beidseitigem Schub in Classic 0,356 und in Horizons 0,463 Kartenpixel. Die sechs weiteren Strecken wurden im direkten Simulationstest geprüft. Die Prüfsumme der EXE blieb gleich.

**Windows-Prüfung nach GP mit 150 cc.** Version 1.21.0.0, alle 19 geprüften Moduldateien bytegleich enthalten, Start-hier.txt identisch. 107/107 automatisierte Tests bestanden. Acht lokale GP-Starts mit zwei Browser-Clients und sechs Gegnern über die gebaute EXE bestanden die Stichprobenprüfung. Die EXE-Prüfsumme blieb gleich. Kein Test über zwei physische Rechner.

| cc | Paket | Schub | Gemeinsame Meldungen | ROM-Stichproben | Größte Positionsabweichung |
| --- | --- | --- | ---: | ---: | ---: |
| 150 | Classic | aus | 129 | 25 | 0,00018 |
| 150 | Horizons | aus | 130 | 24 | 0,00018 |
| 150 | Classic | beide | 131 | 24 | 0,356 |
| 150 | Horizons | beide | 129 | 24 | 0,327 |
| 100 | Classic | aus | 131 | 24 | 0,00018 |
| 100 | Horizons | aus | 130 | 25 | 0,00018 |
| 100 | Classic | beide | 128 | 24 | 0,469 |
| 100 | Horizons | beide | 129 | 25 | 1,974 |

Für 150 cc beim GP-Kontakttest zusätzlich `KART_FAST=1` setzen. Die Stichproben erfassen einen Teil der Simulationsschritte. Für die vollständigen Starts gilt die Auswertung oben.

**Windows-Prüfung nach GP-Sprungprojektion.** Die gebaute 1.21.0 enthält alle 19 geprüften Dateien. Anleitung und Versionsangabe passen. Die Prüfsumme blieb über vier lokale Starts mit zwei Clients und sechs Gegnern gleich. Ohne Schub kamen 129 gemeinsame Meldungen in Classic und 128 in Horizons an. Bei 25 bzw. 24 Stichproben blieb die maximale Abweichung unter 0,00018 Kartenpixeln. Mit Schub waren es 128 bzw. 129 Meldungen und maximal 0,469 bzw. 1,975 Pixel bei jeweils 24 Stichproben. Alle 105 Spieltests bestanden.

**Windows-Prüfung nach Streckenobjekten.** Der eigene Build 1.20.0 wurde während der ersten Testreihe durch 1.21.0 ersetzt. Für die neuere EXE stimmen Versionsnummer, Anleitung und alle 19 geprüften Dateien einschließlich Maulwurfsteuerung mit dem Projekt überein. Alle vier lokalen GP-Starts mit zwei Clients und sechs Gegnern wurden auf der neuen EXE wiederholt. Classic und Horizons lieferten ohne Schub 131 bzw. 127 gemeinsame Meldungen mit maximal 0,00018 Kartenpixeln Abweichung bei 24 bzw. 25 Stichproben. Mit Schub waren es 129 bzw. 131 Meldungen und maximal 0,469 bzw. 1,910 Pixel bei 25 bzw. 24 Stichproben. Der Hash blieb dabei konstant. 105 Spieltests bestanden einschließlich aller 320 Kurs-, Klassen- und Spiegelkombinationen. Von 593 Bildpaaren wurden 108 Uhren geprüft, 105 stimmen vollständig. Itemfenster (108), Platz (30) und Münzen (58) stimmen in allen geprüften Ausschnitten. Die lokale Mehrspielerprüfung ersetzt keinen Test über getrennte Rechner.

**Windows-Prüfung nach Wasserkorrekturen.** Version, Anleitung und alle 17 geprüften Dateien einschließlich Fischsimulation stimmen. Vier lokale GP-Starts mit zwei Clients und sechs Gegnern bestanden. Beim normalen Start kamen 129 bzw. 130 gemeinsame Meldungen in Classic und Horizons an, mit Schub 131 bzw. 128. Die maximale Abweichung ohne Schub blieb bei 24 bzw. 25 Stichproben unter 0,00018 Kartenpixeln, mit Schub bei je 25 Stichproben unter 0,391 bzw. 1,910 Kartenpixeln. Die EXE behielt ihre Prüfsumme. Die gesonderten 593 Bildpaare zeigen in 105 von 108 geprüften Uhren vollständige Übereinstimmung. Der GP-Test belegt keine vollständige Zeitfahrrunde über mehrere Rechner.

**Windows-Prüfung nach Lavakorrekturen.** Die EXE enthält alle 16 geprüften Dateien einschließlich der Bergungslogik bytegenau. Version und Anleitung stimmen überein. Zwei lokale Clients und sechs Gegner lieferten in Classic und Horizons je 129 gemeinsame Meldungen beim normalen Start und 131 bzw. 129 mit Startschub. In 25 bzw. 24 ROM-Stichproben lag die größte Abweichung ohne Schub unter 0,00018 Kartenpixeln und mit Schub bei 0,547 bzw. 1,783 Kartenpixeln. Die Prüfsumme blieb über alle vier Starts gleich.

**Windows-Prüfung nach Rampenkorrekturen.** Alle 15 geprüften Dateien und die Anleitung stimmen bytegenau. Vier lokale Starts mit zwei Clients und sechs Gegnern bestanden bei unveränderter EXE. Classic und Horizons lieferten beim normalen Start 127 und 131 gemeinsame Meldungen mit 24 und 25 ROM-Stichproben unter 0,00018 Kartenpixeln Abweichung. Mit Startschub waren es 131 und 129 Meldungen, 25 und 23 Stichproben und maximal 0,469 und 1,847 Kartenpixel. Alle 105 Tests bestanden, einschließlich der 320 Kombinationen aus Strecke, Klasse und Richtung. Die lokalen Clients belegen keine Netzqualität über mehrere Rechner.

**Windows-Prüfung nach Trefferkorrekturen.** Die gebaute EXE enthält alle 15 geprüften Dateien bytegenau. Die Anleitung stimmt mit der Projektdatei überein. Bei vier Starts mit zwei lokalen Clients und sechs Gegnern blieb die Prüfsumme der EXE gleich. Beim normalen Start in Classic und Horizons kamen 127 bzw. 130 gemeinsame Meldungen an. In je 24 ROM-Stichproben lag die größte Abweichung unter 0,00018 Kartenpixeln. Beim Startschub waren es 130 bzw. 127 Meldungen und bei 24 bzw. 23 Stichproben maximal 0,46869 bzw. 1,84616 Kartenpixel. Alle 105 Tests und 192 kurzen GP-Vergleiche samt Mirror liefen durch.

**Windows-Prüfung nach Mehrfachkontakten.** Die Datei war beim Ersetzen zunächst gesperrt. Der erneute Build aktualisierte die Runtime erfolgreich. Version, Anleitung, Paketprüfsummen und 15 eingebettete Dateien stimmen. Die EXE blieb in vier Starts mit zwei lokalen Clients und sechs Gegnern unverändert. Normal kamen in Classic und Horizons 129 und 128 gemeinsame Meldungen an. In je 23 ROM-Stichproben lag die größte Abweichung unter 0,00018 Kartenpixeln. Mit Startschub waren es 130 und 125 Meldungen und bei 26 bzw. 23 Stichproben maximal 0,54691 und 1,97419 Kartenpixel. Alle 105 Tests und 192 kurzen GP-Vergleiche samt Mirror liefen durch.

**Windows-Prüfung mit Renn-HUD.** Die EXE enthält alle 15 geprüften Dateien bytegenau. Die Anleitung und beide Pakete stimmen mit den Projektdateien überein. Vier Starts mit zwei lokalen Clients und sechs KI-Karts in [Classic](../shots/kart95-classic-gp.png) und [Horizons](../shots/kart95-horizons-gp.png) prüften die Synchronisation, gezeichnete HUD- und Rangpixel und die additive Mischung. Beim normalen Start kamen je 128 gemeinsame Meldungen an. Bei 23 Classic- und 24 Horizons-Stichproben lag die größte Abweichung zur ROM unter 0,00018 Kartenpixeln. Mit Startschub waren es 128 und 129 Meldungen, bei 22 und 24 Stichproben maximal 0,39059 und 1,78302 Kartenpixel. Die EXE blieb unverändert. Alle 105 Tests, die 192 kurzen GP-Vergleiche samt Mirror und die 593 Bildpaare liefen erneut durch. Zwölf physische Clients stehen aus.

**Windows-Prüfung der Zielautomatik.** Die Version 1.20.0.0 enthält alle elf geprüften Dateien bytegenau. Die Anleitung stimmt mit der Projektdatei überein. Die EXE blieb in vier Starttests unverändert. Zwei lokale Clients mit sechs KI-Gegnern erhielten beim normalen Start je 129 gemeinsame Meldungen in Classic und Horizons. Bei je 24 ROM-Stichproben betrug das Maximum 0,00018 Kartenpixel. Beim gemeinsamen Startschub waren es je 130 Meldungen und bei 24 bzw. 25 Stichproben maximal 0,32813 bzw. 1,97419 Kartenpixel. Das prüft den Start auf einem Rechner. Die Zieleinfahrt mit zwölf menschlichen Plätzen wurde in der Simulation bei 200 cc ohne Items mit drei Vierergruppen auf 40 Kursen in beiden Richtungen geprüft. Ein Lauf mit zwölf physischen Clients steht aus. Alle 104 automatisierten Tests, 192 kurzen GP-Vergleiche samt Mirror und die Erzeugung der 593 Bildpaare liefen erneut durch.

**Windows-Prüfung nach der Korrektur von Rückstoß und Itemkollision.** Die Version 1.20.0.0 enthält alle sieben geprüften Dateien bytegenau. Die Anleitung stimmt mit der Projektdatei überein. Die EXE blieb während der vier Läufe unverändert. Zwei lokale Clients mit sechs KI-Gegnern erhielten beim normalen Start 129 gemeinsame Meldungen in Classic und 131 in Horizons. Bei je 24 ROM-Stichproben betrug das Maximum 0,00018 Kartenpixel. Beim gemeinsamen Startschub waren es 129 bzw. 127 Meldungen und bei 25 bzw. 24 Stichproben maximal 0,54691 bzw. 1,90995 Kartenpixel. Das prüft den Start auf einem Rechner. Die Itemkollision wurde in der gemeinsamen Simulation geprüft. Alle 103 automatisierten Tests, 192 kurzen GP-Vergleiche samt Mirror und die Erzeugung der 563 Bildpaare liefen erneut durch.

**Windows-Prüfung der GP-Folgetreffer.** Nach dem Build stimmen Version, Anleitung sowie die eingebetteten Dateien für Rennen, Projektion, Items, KI-Angriffe, Regeln, Physik und Strecke bytegenau mit dem Projekt überein. Die Prüfsumme der EXE blieb unverändert. Zwei lokale Clients und sechs Gegner lieferten bei normalem Start 129 gemeinsame Meldungen in Classic und 131 in Horizons. Bei 25 bzw. 26 ROM-Stichproben betrug das Maximum jeweils 0,00018 Kartenpixel. Mit gleichzeitigem Startschub stimmten 131 bzw. 130 Meldungen zwischen den Clients überein. Das Maximum gegenüber der ROM betrug in je 24 Stichproben 0,46869 bzw. 1,84616 Kartenpixel. Diese Prüfung erfasst den GP-Start auf einem Rechner. Die späteren Folgetreffer sind über die Simulation geprüft. Alle 103 automatisierten Tests, 192 kurzen GP-Vergleiche mit Mirror und die erneute Erzeugung der 563 Bildpaare liefen durch. Die Bildabweichungen bleiben bestehen.

**Windows-Prüfung der GP-Kontakte.** Die Version 1.20.0.0 stimmt mit `app/package.json` überein. Nach dem Build waren die fünf Dateien für Rennen, Projektion, Items, Physik und Strecke bytegenau in der EXE enthalten. Die beiden Exemplare der Anleitung und die Prüfsumme der EXE vor und nach den Tests stimmen überein. [Zwei lokale Clients](../tests/kart95-browser.cjs) mit je sechs KI-Gegnern wurden mit `KART_CONTACT=1`, `KART_GP=1` und je Paket mit `KART_BOTH_BOOST=0` und `1` geprüft. Ohne gemeinsamen Schub stimmten 129 Meldungen für Classic und 132 für Horizons überein. Der größte Fehler gegenüber der ROM betrug in 24 bzw. 25 Stichproben 0,00018 Kartenpixel. Mit gemeinsamem Schub stimmten 127 bzw. 130 Meldungen überein. Die Maxima der je 24 Stichproben waren 0,46869 bzw. 1,84616 Kartenpixel. Die Messung gilt für den Start auf einem Windows-PC. Ein vollständiges Rennen über mehrere physische Rechner bleibt offen.

Beim Build mit KI-Angriffen stimmen die Dateiversion und die Anleitung. Zwei lokale Clients bestätigten beim normalen GP-Start 130 gemeinsame Meldungen für Classic und 131 für Horizons. In je 25 Stichproben lag die größte Positionsabweichung bei 0,00018 Kartenpixeln. Bei gleichzeitigem Startschub stimmten je 128 Meldungen überein. Das Maximum der je 24 Stichproben lag bei 0,39059 und 1,84616 Kartenpixeln. Diese kurzen Läufe prüfen den Start und die Synchronität auf einem Windows-PC. Die KI-Angriffe später im Rennen sind davon nicht erfasst.

Bei der erneuten Prüfung nach einem weiteren Projektbuild blieben Paketdateien, Anleitung und Version gleich. Ohne Startschub stimmten 129 bzw. 130 Meldungen in Classic und Horizons überein, mit Startschub 128 bzw. 125. Die maximalen Abweichungen für das Feld lagen ohne Schub jeweils bei 0,00018 Kartenpixeln und mit Schub bei 0,46869 und 1,97419.

Beim Build mit KI-Zonentempo stimmten Dateiversion und Anleitung. In zwei lokalen Clients stimmten beim normalen GP-Start 133 gemeinsame Meldungen in Classic und 131 in Horizons überein. 25 und 24 Stichproben lagen im ROM-Zeitfenster. Ohne Startschub betrug der maximale Positionsfehler vor Aufhebung der Rundung in Classic 0,00016 und in Horizons 0,00018 Kartenpixel. Mit gemeinsamem Startschub ergaben sich 133 und 131 gemeinsame Meldungen sowie 25 und 23 ROM-Stichproben. Beide menschlichen Positionen stimmten im Kartenraster. Die größten Abweichungen im Feld lagen bei 0,54691 und 1,78302 Kartenpixeln. Die vier Prüfungen liefen auf einem Windows-PC.

Mit Playwright und Chrome aus dem Projektstamm wiederholen. Die Tests starten die EXE mit `--test` und beenden die jeweilige Testinstanz selbst.

```powershell
$env:KART_CONTACT = '1'
$env:KART_DUEL = '1'
$env:KART_LIGHTNING = '1'
$env:KART_BOO = '1'
foreach ($pack in 'classic','horizons') {
  $env:KART_WORLD = $pack
  node tests/kart95-browser.cjs .\runtime\LANcade.exe
}
$env:KART_LIGHTNING = $null
$env:KART_BOO = $null
$env:KART_DUEL = $null
$env:KART_CONTACT = $null
$env:KART_RUNOUT = '1'
foreach ($pack in 'classic','horizons') {
  $env:KART_WORLD = $pack
  node tests/kart95-browser.cjs .\runtime\LANcade.exe
}
$env:KART_RUNOUT = $null
$env:KART_FINISH = '1'
$env:KART_AUDIO_CHECK = '1'
$env:KART_FISH = '1'
$env:KART_WORLD = 'classic'
$env:KART_DRIVER = 'baby'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
$env:KART_DRIVER = 'catalog'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_FINISH = $null
$env:KART_AUDIO_CHECK = $null
$env:KART_FISH = $null
$env:KART_DRIVER = $null
$env:KART_PANELS = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_PANELS = $null
$env:KART_PROJECTILE = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_PROJECTILE = $null
$env:KART_FEATHER = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_FEATHER = $null
$env:KART_ARENA = '1'
$env:KART_STAR = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_STAR = $null
$env:KART_ARENA = $null
$env:KART_CAMERA = '1'
$env:KART_CONTACT = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_LAUNCH = '1'
$env:KART_CAMERA = $null
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_LAUNCH = $null
$env:KART_GP = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_BOTH_BOOST = '1'
$env:KART_WORLD = 'classic'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_WORLD = 'horizons'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_BOTH_BOOST = $null
$env:KART_GP = $null
$env:KART_CONTACT = $null
$env:KART_CAMERA = $null
$env:KART_WORLD = 'classic'
$env:KART_RESCUE = '1'
node tests/kart95-browser.cjs .\runtime\LANcade.exe
$env:KART_RESCUE = $null
$env:KART_WORLD = $null
```

Die EXE mit DSP-Projektion bestand je zwei GP-Starts mit zwei Browsern und sechs KI-Karts pro Paket. Ohne Startschub stimmten in je 25 Stichproben alle Kartenpositionen auf dem 1/256-Raster. Mit gemeinsamem Startschub stimmten beide Spieler, Münzen, Schub und alle Platzierungen. Der größte Abstand eines Karts zur Referenz betrug in Classic 0,547 Kartenpixel bei 24 Stichproben, in Horizons 1,975 bei 23 Stichproben, jeweils aufgerundet. Zwei frühere Versuche in Horizons verfehlten den gemeinsamen Startschub. Der Browsertest plant den Tastendruck nun anhand des Empfangszeitpunkts des Countdown-Pakets für Schritt −126. Die Drehzahlen unmittelbar vor dem Start lagen in beiden Tests bei 12.352 für beide Spieler. Das Spielfenster selbst blieb unverändert.

Der Build mit Überfahren bestand beide Zweierduelle mit Ton und 126 gemeinsamen Zuständen in Classic sowie 123 in Horizons. Die EXE lud alle acht flachen Fahrerposen pro Paket. Die vier Mario-Stichproben je Paket, je 1.125 Schritte der lokalen Blitzvorhersage und die Sichtbarkeitswechsel bei Buu Huu bestanden ebenfalls.

Der Build mit Blitz bestand die Zweierduelle mit Ton und 126 gemeinsamen Zuständen in Classic sowie 123 in Horizons. Im geladenen Client stimmten ab dem vorgegebenen Treffer in beiden Paketen jeweils 1.125 Vorhersageschritte bei Restzeit, Münzen, Drehwinkel, Antrieb, Sperrzeit und Größenstufe. Den regulären Itemfund prüfen die Raumtests, der Browserlauf prüft die Fortsetzung.

Der Build mit Buu Huu bestand in beiden Paketen das Zweierduell mit je 124 gemeinsamen Zuständen der lokalen Clients. In einer separaten Prüfung im geladenen Browsermodul stimmten alle 224 Pixel des Diebstahlsymbols mit dem jeweiligen ROM-Fenster überein. Verborgene und wieder sichtbare Gegner wurden auf der Fahrbahn und der Minikarte mit vorgegebenen Zuständen geprüft. Der Browserlauf erzwingt keinen natürlichen Buu-Huu-Fund.

Beim Zweierduell steuerte der Host eine Runde über die Tastatur. Das zweite Kart blieb am Start. Vor dem parallelen Projektbuild stimmten in Classic 125 und in Horizons 122 gemeinsame Meldungen beider Browser bei Rang, Zeit, Kameradaten, Position und Sieger überein. Nach dem parallelen Build lief derselbe Test mit der neuen EXE nochmals erfolgreich mit 122 und 124 gemeinsamen Meldungen. Der Build mit der neuen Fotofinish-Regel bestand das reguläre Zweierduell mit 124 und 125 gemeinsamen Meldungen. Der erste Build mit Kartkontakt am Ziel bestand die Prüfung mit 123 und 120 Meldungen. Bei der anschließenden Anpassung der Projektion war die EXE kurz gesperrt. Der erneute Build ersetzte sie erfolgreich. Die Prüfung des letzten Builds mit korrigierter Projektion ergab 125 gemeinsame Meldungen in Classic und 122 in Horizons. Beide Browser spielten die Siegermusik genau einmal. Die Statistik ließ die zweite Zeit frei und beide Spiele kehrten zur Lobby zurück. [Classic mit Sieg](../shots/kart95-classic-duel-win.png) und [Horizons mit Niederlage](../shots/kart95-horizons-duel-loss.png) zeigen die getrennten Ansichten. Der Test läuft auf einem Rechner mit zwei Browserkontexten.

Im Zeitfahren steuerte der Browser über die Tastatur eine Runde bis zum Ziel. Kontrollen für die [Flagge](../shots/kart95-classic-finish-flag.png), den einmaligen Start der Zielmusik, die [Zeittafel](../shots/kart95-horizons-finish-table.png), die unveränderte Zeit in der Statistik und die Rückkehr zur Lobby bestanden in beiden Paketen. Die gemessenen Zeiten von 19,12 und 25,54 Sekunden hängen hier vom Empfang der Zustandsmeldungen ab.

Beim Grand Prix stimmten vor dem parallelen Projektbuild 127 gemeinsame Zustandsmeldungen in Classic und 129 in Horizons überein. Der Test verglich 24 Zeitpunkte in Classic und 25 in Horizons mit der ROM. Die größte Abweichung betrug 0,000177 Kartenpixel.

Die folgenden Messungen zu Start, Kamera und Items stammen aus dem vorigen Build vom Stand der Startampel. Beim Grand Prix mit zwei Browser-Clients und sechs Gegnern stimmten 133 gemeinsame Zustandsmeldungen in [Classic](../shots/kart95-classic-gp.png) und 127 in [Horizons](../shots/kart95-horizons-gp.png) überein. Verglichen wurden Mario und Luigi mit Automatik bei 100 cc ohne Startschub gegen die Fahrt `4-zero` ab Freigabe. Die Automatik gibt schon im Countdown Gas. An 25 gemeinsamen Rennzeitpunkten in Classic und 24 in Horizons stimmten alle acht Positionen und Plätze sowie Tempo, Schub und Münzen der menschlichen Karts mit der ROM überein. Der Host rundet Weltkoordinaten auf vier Nachkommastellen. Der maximale Abstand von 0,000177 Kartenpixeln verschwindet beim Zurückrechnen auf das Raster von 1/256 Kartenpixel. In der separaten vollständigen Horizons-Wiedergabe weichen zwei KI-Winkel in Schritt 4 und 6 um je 32 Winkeleinheiten ab.

Beim gemeinsamen Startschub drückten beide Clients während der Ampelphase Gas. Beide Clients meldeten identische Werte in 128 gemeinsamen Nachrichten in [Classic](../shots/kart95-classic-gp-boost.png) und 129 in [Horizons](../shots/kart95-horizons-gp-boost.png). Bei je 25 gemeinsamen Rennzeitpunkten stimmten die Positionen, das Tempo, der Schub und der Münzstand der menschlichen Karts mit der ROM überein, ebenso alle acht Platzierungen. Bei den KI-Positionen betrug der größte Abstand einschließlich Übertragungsrundung 0,99616 beziehungsweise 1,97419 Kartenpixel.

Bei manuellem Dauergas auf dem ersten und Automatik auf dem zweiten Client stimmten Drehzahl, Fehlstart, Schub, Kraft, Tempo und Position in 126 gemeinsamen Meldungen in Classic und 124 in Horizons überein. Nur der manuelle Fahrer überdrehte. Nach der Anfahrphase erlosch die Sperre. In den GP- und Fehlstartläufen registrierten beide Browser die zum Modus passende, dekodierte Startaufnahme jeweils einmal am Web-Audio-Ausgang.

In beiden Paketen bestanden Beitritt mit zwei Browser-Clients auf demselben Rechner, Sperre einer belegten Hauptfigur, Auffüllen auf zwölf verschiedene Fahrer, Mirror, 200 cc, Itemauswahl, Rennstart, Audio, Zoomgrenzen und Driftbeginn. Beide Clients erhielten die gleichen Fischpositionen. Die EXE 1.19.0 lieferte in beiden Paketen je 50 dekodierbare Audioclips. In zwei separaten Match-Race-Läufen stimmten Feldverbrauch, Roulette, Blinken, Freigabe und Anzeigesymbol in 116 gemeinsamen Zustandsmeldungen aus Classic und 129 aus Horizons auf beiden Clients überein. Die Tests prüften auch die Darstellung im Itemfenster. Beim Kartkontakt stimmten Kamerapuffer, Position, Bewegungsvektor, Rückstoßzähler, Münzen und Animation beider Karts sowie die Startobjekte in allen 50 gemeinsamen Meldungen in [Classic](../shots/kart95-classic-collision.png) und 51 in [Horizons](../shots/kart95-horizons-collision.png) überein. Bei der eigenen Itemauswahl mit nur einem grünen Panzer prüfte der Test das Halten, Loslassen und die vollständigen Objektdaten beider Clients in fünf gemeinsamen Meldungen in [Classic](../shots/kart95-classic-projectile.png) und fünf in [Horizons](../shots/kart95-horizons-projectile.png). Mit der Feder als einzigem Item stimmten Position, Geschwindigkeit, Höhe, Drehung, Anzeigepuffer und Kamera bis zur Landung in jeweils zwölf gemeinsamen Meldungen auf [Donut Plains 1](../shots/kart95-classic-feather.png) und auf [Sparkle Oasis 1](../shots/kart95-horizons-feather.png) überein. Der Browser prüfte sichtbare Bruchstufen in 22 Kombinationen aus Strecke und Richtung. Der gesonderte Lauf in Ghost Valley 1 prüfte zwei zerbrochene Randblöcke, Bergung, Schutz und Weiterfahrt.

Der [Browser-Test](../tests/kart95-browser.cjs) mit `KART_CAMERA` berechnet fünf ganze Schritte bei 60 Bildern pro Sekunde und zusätzlich vier halbe Schritte bei 120. Auf beiden Paketen stimmen alle gemeinsamen Zeitpunkte pixelgenau überein. Alle Zwischenbilder unterscheiden sich von ihren beiden Nachbarn. Die 48 Kombinationen umfassen 800 × 600, 1280 × 720, 1920 × 1080 und 2520 × 1080 CSS-Pixel, drei Zoomstufen, Normal und Mirror in beiden Paketen. Ein separates Lesecanvas verhindert, dass die wiederholte Pixelabfrage im Test die Darstellung beeinflusst. Das ist ein Test der berechneten Zeitpunkte, keine Messung der tatsächlichen Bildfrequenz.

In der gespiegelten Zweispieler-Arena mit dem Stern als einzigem Item stimmten 152 gemeinsame Zustandsmeldungen in [Classic](../shots/kart95-classic-arena-star.png) und 146 in [Horizons](../shots/kart95-horizons-arena-star.png) überein. Beide Clients sahen alle acht Farbphasen, einen gewerteten Treffer, den Dreher und das Ende des Schutzes. Beide Web-Audio-Kontexte spielten die Folge Arena → Stern → Arena. Nach lokalem Stummschalten und Wiedereinschalten stieg der zweite Client in Classic bei 1,383 und in Horizons bei 1,400 Sekunden in die laufende Sternmusik ein. Der erste Client spielte durch.

Mit `$env:KART_FINISH = '1'` vor den beiden Mehrspielertests wartete der Test zusätzlich bis zur Ergebnisanzeige und prüfte die Rückkehr in die Lobby. Beide längeren Läufe bestanden nach dem Einbau der Zielphase mit der Windows-Version vor dem parallelen Projektbuild. Je zwei Clients und zehn KI-Karts fuhren in Mirror mit 200 cc. In beiden Läufen erreichten zehn Karts das Ziel. Der Test verglich für alle zwölf Karts die Runden und die Gesamtzeit in der Statistik mit dem Endstand des Servers. Die Bilder zeigen die Ergebnisse in [Classic](../shots/kart95-baby-classic-splits.png) und [Horizons](../shots/kart95-catalog-horizons-splits.png). Die lokalen Protokolle enthalten die Ergebnisse für [Classic](../out/kart95-snes/classic-finish.txt) und [Horizons](../out/kart95-snes/horizons-finish.txt). Für die Schlussabnahme fehlen unter anderem die Prüfung der Ergebniswerte gegen die ROM, ein zweiter physischer LAN-Rechner und der Abgleich bei Paketverzögerungen.

### Zwölf Eingabekanäle und Wiederbeitritt

[Der Raumtest](../tests/kart95-network.test.mjs) verbindet zwölf simulierte Spielersockets mit dem echten Spielserver des Moduls. Die Fahrbefehle kommen vom Lenkhelfer auf Basis der veröffentlichten Zustände. Der Server erhält ausschließlich gewöhnliche Eingaben. Die Steuerung läuft mit virtueller Zeit und lokalen Ereignissen. Der Zuschauervergleich verwendet den serialisierten Ausgang des Servers. Die Prüfung deckt keine zwölf physischen Geräte oder Netzwerklaufzeiten ab.

- Vor der Korrektur verlor ein wiederverbundener Fahrer auf beiden geprüften Kursen seine Sprunghöhe und Restflugzeit (16 auf 0). Das Zurücksetzen übersprang auch die Bergung. Jetzt übernimmt die neue Verbindung den aktuellen Kartzustand. Beim Verbindungsverlust stoppt die Vorwärtsbewegung weiterhin. Der Sprung oder die Bergung wird nach der Rückkehr fortgesetzt. Die Tests auf den Streckenindizes 2 und 26 trennen beim Countdown, im Sprung und im Absturz. Sie vergleichen nach sechs Schritten den vollständigen Kartzustand vor und nach dem Anmelden, abgesehen vom Online-Status.
- Bei einem einzelnen Stern endete die gemeinsame Musik beim Abbruch auf Mario Circuit 1 in Schritt 513 nach Aktivierung in Schritt 508. Auf Alpine Pass 1 waren es 579 und 574. Die Wirkung selbst blieb eingefroren. Jetzt läuft die Restzeit während der Abwesenheit mit der Rennuhr weiter. Eine Wiederverbindung nach sechs Schritten erhält die Musikphase. Bleibt der Fahrer beim zweiten Abbruch weg, endet das Signal genau zum Ablauf der Restzeit.
- Vier Rennen mit je zwölf Fahrern, nur Sternen und verspäteten Eingaben aus dem falschen Lauf prüfen Mario Circuit 1 und Alpine Pass 1 über eine normale und drei gespiegelte Runden. Erfasst wurden 47 Zielzeiten. Im kurzen Lauf auf Alpine Pass 1 erreichte ein Fahrer das Ziel vor Ablauf der Nachfrist von 1.200 Schritten nicht. Er erhielt Platz zwölf ohne Zielzeit. Alle vier Ergebnislisten wurden genau einmal gemeldet. Die Tests kontrollieren Runden, Bestzeit, Summe der angezeigten Rundensplits, Zielzeiten, Rangfolge und unveränderte Ergebnisse nach dem Wiederbeitritt.
- Der Server nummeriert Zustandsmeldungen auch innerhalb desselben Rennschritts. Der Browser verwirft gleiche und ältere Nummern vor dem Aktualisieren von Bild und Ton. Der Zähler für empfangene Meldungen gehört zur jeweiligen Verbindung. Im [Browserlauf](../tests/kart95-browser.cjs) wird während des Rennens eine frühere Lobbymeldung mit alter und identischer Nummer zugestellt. Beide Male muss die Rennansicht sichtbar bleiben.

Die acht neuen Prüfungen liefen mit den bisherigen 89 Tests. Alle 97 bestanden. Reproduzierbar mit `node --test tests/kart95-network.test.mjs` für die acht zusätzlichen Fälle.

Nach `./Build.ps1` stimmen Paketversion 1.23.0, Dateiversion 1.23.0.0 und Anleitung 1.23.0 überein. SHA-256-Präfixe der geprüften Dateien sind `935489C3056B7DA1` für die EXE und `A70B2A936FE717B3` für Start-hier.txt. Lokale Pakete haben Vorrang vor den eingebetteten Dateien. Die lokalen Kopien enthielten noch keine Sprungmarkierungen. Nach dem Abgleich stimmen die Hashes mit den Projektdateien überein. Classic hat Version cd80db86 und SHA-256-Präfix 79899FAC005A5144, Horizons 590679e5 und 72E1F281EC24328F. Mit KART_CONTACT, KART_FAST und KART_GP jeweils auf 1 sowie KART_WORLD auf classic bzw. horizons prüfte `node tests/kart95-browser.cjs runtime/LANcade.exe` zwei Browser und sechs KI-Karts bei 150 cc. Die Läufe bestanden mit 128 bzw. 127 gemeinsamen Zuständen, je 24 ROM-Messpunkten und höchstens 0,000177 Abweichung.

### Anzeigezeit und lokale Vorhersage

Der [Browser](../app/public/kart95/client.js) benutzt für das eigene Kart, die anderen Fahrer und das HUD eine [gemeinsame Anzeigezeit](../app/public/kart95/prediction.js). Die Untergrenze richtet sich nach dem letzten Paket und der bis zum Empfang verstrichenen Zeit. Sie wird beim Empfang aktualisiert, unabhängig von der Anzahl gerenderter Bilder. Höchstens sechs Rennschritte werden vorausberechnet. Nach einer längeren Unterbrechung bleibt die Anzeige auf dieser Grenze stehen. Für die anderen Karts wird die Position mit drei Schritten Versatz zwischen zwei verschiedenen Serverständen interpoliert. Ein zusätzlicher Status im selben Schritt übernimmt die neuen Daten und erhält die Zeitbasis. Bei einem neuen Rennen beginnt die Uhr wieder mit dem Countdown. Zielzeit, Punkte und Runden bleiben in der Verantwortung des Servers.

Der [Vorhersagetest](../tests/kart95-prediction.test.mjs) reproduziert eine verspätete Meldung bei 90 ms. Die bisherige Rechnung sprang von Schritt 65 auf 63. Das entspricht einem Rücksprung der HUD-Zeit um 33,2 ms vor der Rundung auf Hundertstel. Die Anzeige bleibt jetzt auf 65. Bei 95 ms wird trotz gleichem Rennschritt der neue Verbindungsstatus eines anderen Fahrers angezeigt. Bei 100 ms wird Schritt 66 erreicht.

- Auf den Kursen 2 und 26 in beiden Richtungen wurden zwölf Karts simuliert. Die Vorhersage bei Geradeausfahrt, Sprung und zwei Bergungsphasen stimmt nach 1, 2, 3 und 6 Schritten für die geprüften Bewegungs- und Statusfelder mit der Serverfahrt überein. Für dieselben Paketzeiten stimmen Uhr und Positionen an gemeinsamen Abtastzeitpunkten bei simulierten 30, 60 und 144 Hz überein. Dabei werden 150 ms ohne Meldung überbrückt, die Vorhersage endet nach 100 ms.
- Auf den Kursen 0 und 24 in beiden Richtungen wurde lokal ein Sprung vorhergesagt, während der Server einen Aufprall meldete. Nach der Korrektur stimmen Rückstoß und Position wieder. Wiederholtes Zeichnen verändert den eingegangenen Zustand nicht. Ein weiterer Aufprall auf Kurs 2 mit vier Nachkommastellen wie auf der Leitung bleibt unter 0,000071 Welteinheiten Abstand. Diese Grenze entspricht der Rundung beider Achsen um höchstens 0,00005.
- Die neun Tests vergleichen den vom Browser verwendeten Rechenweg mit der Simulation. Sie prüfen keine physischen Monitore oder zwölf reale Netzwerkgeräte. Bei der Windows-Prüfung mit zwei Browsern und sechs KI-Karts pro Paket bestand die EXE 1.23.0 (SHA-256-Präfix 7754B493C6EC426B) mit 130 gemeinsamen Zuständen für Classic und 128 für Horizons sowie 23 bzw. 24 ROM-Messpunkten. Die größte Abweichung lag unter 0,000177.

Reproduktion mit `node --test tests/kart95-prediction.test.mjs`. Die Tests prüfen die LAN-Erweiterung und fließen nicht in die Bewertung der SNES-Fahrphysik ein.

### Minikarte und Münzflug

Die Minikarte zeichnete bisher die unbeschädigte Grundgrafik, auch wenn die Kollision bereits eine Lücke erkannte. Bei der ersten Änderung legt sie jetzt pro Rennen eine eigene Kopie an und aktualisiert darauf die Bruchstufen und gebrauchten Itemfelder. Das Quellbild bleibt unverändert. Die Anzeige nutzt dieselben Paketgrafiken wie der Streckenboden und spiegelt das aktualisierte Bild als Ganzes.

Mit `KART_MAP_SYNC=1` prüft [der Browsertest](../tests/kart95-browser.cjs) auf der Windows-EXE jeweils einen Ausschnitt der tatsächlich gezeichneten Karte bei einem Bildpunkt pro Quellpixel. Bei elf Strecken in beiden Richtungen stimmen alle vier Bruchstufen einschließlich Kollisionsmaterial. In denselben 22 Varianten stimmt auch der direkte Einstieg mit Stufe vier nach einer verspäteten Stufe zwei und die unversehrte Karte beim nächsten Rennen. Auf 48 Strecken einschließlich Arenen in beiden Richtungen stimmen jeweils ein gebrauchtes und wieder verfügbares Feld pixelgenau. Die Prüfung mit zusätzlichem `KART_RESCUE=1` bestätigt auch den perspektivischen Streckenboden in 22 Varianten und einen Absturz mit vollständiger Bergung auf Ghost Valley 1.

Zwischen zwei Statusmeldungen blieb die Flugbahn verlorener Münzen zuvor stehen. Im Test green-rest zeigte sich der erste Unterschied direkt nach Empfang der Flugphase 19 in Phase 20. Server und lokale Vorhersage verwenden jetzt denselben Zeitfortschritt, weiterhin ohne lokale Änderung des Münzstands. Die Projektion setzt bei einem bestätigten Verlust an und überbrückt höchstens sechs Schritte.

| Test unter tests/ | Fahrten einschließlich Mirror | Zusätzliche Anzeigeprüfungen |
| --- | ---: | --- |
| kart95-contacts.mjs | 464 | 10.316 Einzelmünzen-Posen, zwei Unterbrechungen |
| kart95-contacts.mjs --empty | 52 | 4.392 Posen, sechs Unterbrechungen |
| kart95-contacts.mjs --order | 32 | 1.984 Posen |
| kart95-projectiles.mjs | 100 | 17.854 Objektmesspunkte, 22 Flugphasen mit 308 Vergleichen |
| kart95-shell.mjs | 40 | 24 Treffer, keine Abweichungen im bestehenden ROM-Vergleich |

Die Einzelmünzen-Tests vergleichen Position und Sprite mit der ROM für Fahrer und Zuschauer. Ändert sich der Verluststatus vor Ablauf der sechs Schritte, wird der neue Zustand sofort eingespielt und geprüft. Die 308 Vergleiche der Münzgruppen prüfen gegen den laufenden Server mit gerundeten Eingabedaten der Anzeige. Die Serverfahrt selbst wird im selben Test mit dem ROM-Verlauf der Karts und Projektile verglichen. Dies sind Regressionsfahrten, keine neuen unabhängigen ROM-Aufzeichnungen.

Die 106 Tests der bisherigen Auswahl bestanden. Die neue Windows-EXE 1.23.0 (SHA-256-Präfix AEBD3EA606E62D28) bestand beide GP-Browserläufe mit je 130 gemeinsamen Zuständen, 24 ROM-Messpunkten in Classic und 25 in Horizons. Die größte Abweichung lag unter 0,000177.

### KI-Takt und Sektorwechsel im vierten Cup-Rennen

Der normale Lauf bleibt der Maßstab für das Spiel. Ein zweiter Test trennt den Einfluss der Konsole von der Fahrphysik. In beiden ursprünglichen 50-cc-Cups blieb der SNES-Rennzähler je ein Bild lang stehen, während der Anzeigezähler weiterlief. Nur im Diagnosetest wird die KI-Planung an diesen beiden Stellen um einen Anzeigeschritt versetzt. Der Raumtest verwendet dafür ein temporäres Testmodul unter Node 26.15.1. Die Anwendung liest keine Messdaten. Positionen, Platzierungen und Zeiten werden nicht vorgegeben.

In Jungle Ruins 1 beeinflusst die Projektion einer gegnerischen Waffe die Entfernungsschätzung, wenn der Spieler keinen hinteren Nachbarn in der Projektionsliste hat. Die Konsolenwerte bei Schritt 6858 für Größe und Spalte waren 19 und −157. Sie stimmten mit der Waffe im ersten Platz überein. Das Spiel berücksichtigt bei den Burgstrecken jetzt die Projektion der Waffe. Außerdem fährt ein noch verkleinertes Kart nach dem Dreher ohne zusätzliche 28 Schritte Wartezeit an. Dadurch entfällt die Abweichung der KI ab Schritt 6838 und des Spielers ab 7905 im Test mit Konsolentakt. Für die Kombination mehrerer gleichzeitig projizierter Waffen ist die Regel noch eine Näherung.

- **Mit gemessenen Pausen** stimmen bei den zehn ursprünglichen Rennen alle acht Positionen und Ränge in 74.183 Schritten, also je 593.464 Kartpositionen und Platzierungen. Auch die beiden durchgehenden Serverläufe stimmen bis zum Endergebnis einschließlich Startplätzen, Zielzeiten, Punkten und Gesamtrang.
- **Ohne diese Vorgabe** bleiben acht Rennen exakt. Die erste abweichende Platzierung im gesamten Feld liegt in Bowser Castle 1 bei 8736 und in Jungle Ruins 1 bei 3120. Der Spielerrang weicht dort ab 3949 ab. Die beiden strengen Serverprüfungen erreichen weiterhin im vierten Lauf die geforderte Zielzeit nicht.

Für zwei weitere ROM-Fahrten bleiben die ersten drei Rennen unverändert. Im vierten Rennen wechselt die Gasgrenze des Steuerprogramms in Classic von 900 auf 780 und in Horizons von 670 auf 686. Ein erster Versuch mit 916 in Classic führte zu denselben Tasten wie zuvor und zählt daher nicht. Die neuen Aufnahmen haben separate Dateien und ersetzen die ursprünglichen Eingaben nicht.

In der neuen Horizons-Fahrt fiel das KI-Kart mit Startnummer acht beim Sektorwechsel von 29 nach 31 intern auf −32. An einer Kreuzung lag der nächste Punkt der menschlichen Fahrlinie auf einem anderen Abschnitt. Die KI führt den Sektor jetzt vom vorherigen Sektor aus weiter. Die Rundengutschrift bleibt an die Überfahrt der Ziellinie gebunden. Der erste Fehler beim Spielerrang verschiebt sich von 747 auf 5693, bei der KI-Position von 752 auf 5005 und bei der Spielerposition von 1693 auf 5935. Diese Fahrt ist seit der Korrektur ein Regressionstest.

| Neue Fahrt | Anzeigeaussetzer | Erste KI-Abweichung ohne / mit Takt | Erster Spielerfehler ohne / mit Takt |
| --- | --- | --- | --- |
| Bowser Castle 1 | 2212, 2353 | 2214 / 2361 | 2760 / 2765 |
| Jungle Ruins 1 | keine | 5005 / 5005 | 5935 / 5935 |

Beide Zusatzfahrten bleiben offen. In Classic unterscheiden sich im Schritt 2359 die Beschleunigung und das Steuerziel eines KI-Karts. In Horizons wechselt im Schritt 5001 ein KI-Kart vorzeitig den Fahrstil. In beiden Fällen dreht sich der Spieler nach einem Treffer und beide gegnerischen Objektplätze sind belegt. Ein Aussetzen der späten KI-Aufgaben nur nach der Zahl sichtbarer Karts erklärte die Messungen nicht zuverlässig und wurde nicht ins Spiel übernommen.

```powershell
node tests/kart95-gp-series.mjs --complete --measured-clock
node --experimental-test-module-mocks tests/kart95-gp-retries.mjs --complete --measured-clock
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-castle-control
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-castle-control --patch $patch
node tests/kart95-gp-series.mjs --castle-control
node tests/kart95-gp-series.mjs --castle-control --measured-clock
```

Der Windows-Build 1.23.0 mit SHA-256-Präfix 6B316CD2210813DE bestand die beiden 150-cc-Browserläufe mit zwei verbundenen Spielern, 129 bzw. 128 gemeinsamen Zuständen und 24 bzw. 25 ROM-Messpunkten. Die maximale Abweichung war kleiner als 0,000177. Die 106 bisherigen Basistests und die sechs Streckenprüfungen bestanden ebenfalls.

## Sprung und Wandkontakt

Die USA-ROM und die getrennt gepatchte Horizons-Kopie wurden im Zeitfahren bei 100 cc ohne Münzen ab Grün mit derselben Tastenfolge wie die Simulation geprüft. Pro Schritt zählen Position, Tempo, Kraft, beide Geschwindigkeitskomponenten, Blick- und Fahrtrichtung, Lenkausschlag, Schlupf, Neigung, Höhe, vertikale Geschwindigkeit, Linienübertritt und Rundengutschrift. Die Grenze 1e-8 fängt nur Rundung bei der Koordinatenumrechnung ab. Mirror nutzt dieselbe Referenz mit transformierten Achsen und Eingaben.

| Reihe | Classic | Horizons | Zweck |
|---|---:|---:|---|
| Vier Manöver auf je 20 Kursen mit zwei Fahrern | 160 → 160 | 159 → 160 | Bremsen, Lenken, Sprung, Drift |
| Start des Sprungs zwischen Schritt 73 und 96 außer 78 | 92 → 92 | 65 → 92 | Kalibrierung nach der ersten Korrektur |
| Unabhängige Kontrolle mit umgekehrtem Lenken und allen acht Fahrern | 64/64 | 64/64 | Acht vorab festgelegte Zeitpunkte pro Fahrer |

Die Spiegelprüfung ergab dieselben Zahlen. Auf Donut Plains 3 in Classic enthalten die beiden Zusatzreihen keine Wandtreffer. Auf Jungle Ruins 3 in Horizons erreichen 69 von 92 bzw. 48 von 64 Fahrten ein Wandfeld. Diese Auswahl deckt nur eine Teilmenge der Prüfliste ab.

Beim ersten Fehler auf Jungle Ruins 3 begann Fahrer 7 im Schritt 78 den Sprung und traf im Schritt 92 die Wand. Das Tempo fiel in der Simulation bereits im Schritt 93 von 602 auf 300. Die ROM wartet bis Schritt 97. Der korrigierte Ablauf blockiert neue Sprünge bei Kontakt und während der Sperre. Ein bereits laufender Sprung behält den Schlupf. Endet die Sperre vor der Landung, werden Tempo und Fahrtrichtung aus dem ersten Bodenvektor neu bestimmt. Das gilt auch bei einem zweiten Wandkontakt.

Die Dateien unter out/kart95-snes mit den Endungen -calibrated-before.json und -comparison.json enthalten die erste Abweichung sowie Mittel und Maximum der Beträge je Messgröße. Die erste unkalibrierte Messung ist wegen der Höhenmessung bei Bergung und der Darstellung des Halbkreises ausgeschlossen. Die Berichte -report.md führen jeden Lauf auf. Die Kontrollreihe hat keinen Vorherwert.

~~~powershell
foreach($pair in @(@('','--maneuvers-v1'),@('--wall','--hop-wall-v1'),@('--wall-check','--hop-wall-check-v1'))){
  $mode,$capture=$pair
  node tests/kart95-maneuvers.mjs $mode --plan
  & $py -B build/kart95-snes.py $rom $capture
  & $py -B build/kart95-snes.py $rom $capture --patch $patch
  node tests/kart95-maneuvers.mjs $mode
}
~~~

Der Windows-Build 1.23.0 mit SHA-256-Präfix B90AAAA16CA069FA bestand die Browserprüfung mit zwei Spielern bei 150 cc in Classic und Horizons. 131 bzw. 129 gemeinsame Zustände, jeweils 24 ROM-Messpunkte, maximale Abweichung unter 0,000177. Alle 106 Basistests und die sechs Streckenprüfungen bestanden.

## GP-Rundenzähler und Überqueren der Linie

Die neue Aufnahme gp-laps protokolliert in beiden ersten 50-cc-Cups jeden Wechsel der Bytes $C1 und $F9 aller acht Karts sowie die fünf kumulierten Spielerzeiten ab $0F32. Der Vergleich prüft vorab Strecke, Startaufstellung, Zufallszustand, Eingaben, Ziel, Punkte und Endstand gegen die frühere Aufnahme gp-complete. Die Testdatei kart95-gp-laps.mjs prüft pro Lauf alle Schritte ab Grün bis zum Ziel des Spielers. Die 74.183 Schritte ergeben 593.464 Kartzustände pro Variante.

| Test | Classic | Horizons | Aussage |
|---|---:|---:|---|
| ROM-Fahrweg direkt an die Linienprüfung | 5/5 | 5/5 | Beide Zähler, je fünf Einzelzeiten, Bestzeit und Zielzeit |
| Gespiegelter ROM-Fahrweg | 5/5 | 5/5 | Dieselbe Prüfung mit umgekehrter Y-Achse |
| Eingaben mit gemessener Konsolenpause | 5/5 | 5/5 | Diagnose der KI-Taktung |
| Nur Eingaben und Startbedingungen | 4/5 | 4/5 | Offene Abweichung im vierten Rennen beider Cups |

In Bowser Castle 1 weichen die Zähler ab Schritt 8650 bei Kart 2 ab, in Jungle Ruins 1 ab 3037 bei Kart 7. Die KI-Positionen weichen bereits vorher ab. Insgesamt sind 16 bzw. 3794 Kartzustände betroffen. Im normalen Vergleich fehlen dem Spieler die letzte bzw. die letzten drei Zeitnahmen. Der strenge Test bleibt rot. Bei übereinstimmenden Zieleinläufen bestehen die getrennten Prüfungen der GP-Punkte, Startaufstellungen, Versuche und Endstände. Die beiden vollständigen Cup-Läufe sind damit weiterhin offen.

### Sprünge bei Belagwechseln

Alle acht Originalfahrer, beide Lenkrichtungen, 100 cc, null Münzen. Die Kreisfahrten mit und ohne Sprung auf Kurs 0 enthalten je Paket 74 Vorwärts- und 50 Rückwärtsübertritte. 18 bzw. 22 davon finden oberhalb des Bodens statt. Die zweite Reihe fährt die Kurse 0, 1, 6 und 9 ab Schritt 10 mit Lenkeinschlag und vier Sprüngen. Die unabhängige Reihe lenkt erst ab 14 und springt bei 77, 155, 221 und 272. Je Fahrt müssen alle 14 Messgrößen über das gesamte Fenster stimmen. Die Spiegelprüfung kommt jeweils zum selben Ergebnis.

| Reihe | Classic | Horizons |
|---|---:|---:|
| Kreisfahrten vor und nach Korrektur | 20 → 32 von 32 | 18 → 32 von 32 |
| Belagwechsel nach erster und letzter Korrektur | 56 → 64 von 64 | 42 → 64 von 64 |
| Unabhängige Kontrolle | 62 von 64 | 64 von 64 |

$80:B53D verwendet den Belag vor dem Absprung. Die sechs Grenzwerte ab $80:B561 betragen 592, 288, 496, 560, 576 und 656. Ab der Grenze sinkt das Tempo um 64, nachdem der Bewegungsvektor berechnet wurde. Der aktuelle Belag bestimmt anschließend den Motor und den Schlupf. Die Stichprobe belegt nicht jede einzelne Schwelle. Auf Ghost Valley 2 weicht in der unabhängigen Reihe für Fahrer 2 und 6 bei Schritt 222 die Höhe um eine interne Einheit ab. Maximaler Höhenfehler 846, vertikaler Geschwindigkeitsfehler 192. Die anderen zwölf Messgrößen einschließlich beider Rundenzähler stimmen. Der Test bleibt bei diesen beiden Fehlern streng.

Im Classic-Kalibrierlauf auf Ghost Valley 2 überquert Lakitu im Schritt 297 die Linie. Auf Horizons Kurs 1 kreuzt das Kart im Schritt 260 beim Gleiten über Wasser. In beiden Fällen muss der Linienstand von −1 auf 0 wechseln, ohne eine Runde zu vergeben. Bisher blieb er bei −1. Der neue Test in kart95-worlds.test.mjs prüft beide Abläufe mit und ohne Mirror. Bei der niedrigen Bodenwelle wird jetzt auch die separate vertikale Geschwindigkeit skipV im Vergleich berücksichtigt. Der Vorherwert dieser beiden Classic-Fahrten enthält noch den Messfehler für skipV.

~~~powershell
node tests/kart95-gp-lines.mjs
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-laps
& $py -B build/kart95-snes.py $rom --gp-coast-fast --gp-laps --patch $patch
node tests/kart95-gp-laps.mjs
foreach($mode in '--stripe-check','--terrain-check','--terrain-holdout'){
  node tests/kart95-maneuvers.mjs $mode --plan
  & $py -B build/kart95-snes.py $rom $mode
  & $py -B build/kart95-snes.py $rom $mode --patch $patch
  node tests/kart95-maneuvers.mjs $mode
}
~~~

Die Aufnahmen gp-complete aus der vorherigen GP-Prüfung werden zusätzlich benötigt. Die Berichte liegen lokal unter out/kart95-snes. Der Windows-Build 1.23.0 mit SHA-256-Präfix 8C0587DF18E7357C bestand beide Browserläufe mit zwei verbundenen Spielern, 129 bzw. 128 gemeinsamen Zuständen und 24 bzw. 25 ROM-Messpunkten. Maximalabweichung unter 0,000177. Die 106 Basistests, der zusätzliche Test der Linienübertritte und alle sechs Streckenprüfungen bestanden.

## Bodenwellen beim Absprung und Zeitnahme auf allen Kursen

Die zuvor offene Abweichung auf Ghost Valley 2 bei Schritt 222 entstand am Feld $1E. $80:B69D setzt ab Tempo 256 die Höhe auf 1 und die Vertikalgeschwindigkeit auf 128. Ein unmittelbar zuvor angeforderter Sprung hat noch keine Höhe gewonnen. Er wird von der Bodenwelle verdrängt. Beim Landen eines normalen Sprungs greift die Welle erst im folgenden Schritt. Beim Landen von der Bodenwelle kann die nächste Sprungtaste bereits angenommen werden.

| Reihe | Classic | Horizons |
|---|---:|---:|
| Bisherige Kontrolle terrain-holdout, jetzt zur Abstimmung verwendet | 62 → 64 von 64 | 64 → 64 von 64 |
| Acht Tastzeitpunkte relativ zur ersten Welle je Kurs | 8 → 16 von 16 | 10 → 16 von 16 |
| Neue Kontrollfahrten mit anderem Anlauf | 24 von 24 | 24 von 24 |

Die Zeitpunkte sind −3, −2, −1, 0, +1, +8, +9 und +10. Die ersten Vergleiche verwenden Ghost Valley 1 und 2, Frigid Mine 2 und Sparkle Oasis 3. Die unabhängige Reihe verwendet die Eingaben aus circuit-coast für Ghost Valley 2 und 3, Donut Plains 2, Frigid Mine 2 und 3 sowie Sparkle Oasis 3. Ihre 69.528 Schritte stimmen in allen 14 Messgrößen innerhalb der festgelegten Rundungsgrenze. Mirror besteht dieselben Fälle. Der maximale Höhenfehler der ersten beiden Streckenpaare sank von 856 auf 0, die maximale Abweichung der Vertikalgeschwindigkeit von 294 bzw. 224 auf 0. Die Vergleichsroutine erfasst nun auch die separate Rampenhöhe und -geschwindigkeit im Anlauf. Die ursprüngliche Rohmessung ohne diese Felder ist ausgeschlossen.

~~~powershell
foreach($mode in '--bump-check','--bump-control'){
  node tests/kart95-maneuvers.mjs $mode --plan
  & $py -B build/kart95-snes.py $rom $mode
  & $py -B build/kart95-snes.py $rom $mode --patch $patch
  node tests/kart95-maneuvers.mjs $mode
}
node tests/kart95-maneuvers.mjs --terrain-holdout
node --test --test-name-pattern='Ghost Valley 2 bump' tests/kart95-worlds.test.mjs
~~~

Die sechs Reihen von kart95-circuit.mjs (Standard, --objects, --blind, --slow, --coast und --check) prüfen zusätzlich die Rennuhr nach jedem Schritt und die Zeitnahme vor dem nächsten Zählerschritt. Classic umfasst 197.014 Schritte und 95 gespeicherte Rundenzeiten, Horizons 241.480 Schritte und 77 Zeiten. Alle stimmen, einschließlich der auf Hundertstel abgeschnittenen Summe und des Bestwerts für die Ergebnisanzeige. Die 240 Aufnahmen decken alle 40 Kurse ab. 68 Aufnahmen enden ohne gewertete Runde. Das ist kein zusätzlicher Nachweis für das Layout der Zeittafel oder die vollständigen Grand-Prix-Rennen. Die Mirror-Durchläufe werden separat geprüft und sind in den Zahlen nicht doppelt enthalten.

Windows-Version 1.23.0, SHA-256-Präfix 7943DADAD4134E6C. 108 Basistests bestanden. In den beiden Browserläufen der EXE mit zwei Teilnehmern bei 150 cc wurden 127 bzw. 132 gemeinsame Zustände und 24 bzw. 25 ROM-Messpunkte geprüft. Die maximale Abweichung lag unter 0,000177.

## LAN · Tasten beim Wiederverbinden und Cup-Zwischenwertung

In den Raumtests mit zwölf belegten Plätzen wurden vier Fälle für eine durchgehend gehaltene Drift-Taste mit und ohne Verbindungslücke in beiden Paketen geprüft. Vor der Korrektur begann beim ersten neuen Paket ein weiterer Sprung mit 15 verbleibenden Schritten zum Prüfzeitpunkt. Nun bleibt die Flugzeit bei 0. Ein anschließendes Loslassen, Drücken und Loslassen zwischen zwei Server-Schritten löst weiterhin genau einen Sprung aus. Ein vom vorherigen Socket gesendetes Paket mit höherer Nummer wird verworfen.

Vier weitere Tests halten eine der beiden Itemtasten bereits vor dem Aufnehmen eines Sterns. Nach sechs Schritten ohne Verbindung und fünf Schritten bis zum ersten neuen Paket wurde der Stern zuvor sofort verbraucht. Heute bleibt Item 19 erhalten, bis eine neue Tastenflanke eintrifft. Auch die erste Sequenznummer 0 ist gültig. Zwei gespiegelte Kontrollen auf den Kursen 2 und 26 prüfen, dass der Server weder Gas noch ausstehende Aktionen übernimmt. Ohne frische Eingaben endet die Übernahme der gehaltenen Aktionstasten nach dem normalen Eingabe-Timeout von 500 ms. Nach längerer Funkstille zählt ein erneut gesendeter Tastendruck wieder als neue Eingabe.

Ein langsamer Client mit einem simulierten Sendepuffer von 70.000 Bytes hatte zuvor beim ersten Zwischenstand noch Revision 48 statt 177 in Classic bzw. 199 in Horizons. Der Server stellt den Zwischenstand jetzt einmalig auch bei Rückstau zu. Die beiden Cup-Tests prüfen die Reihenfolge der fünf Rennen, identische Zustandsmeldungen, Verbindungsabbrüche, verspätete Eingaben aus dem vorigen Rennen, Punkte und genau eine Abschlussmeldung. Die Sendepufferprüfung erfasst das Einreihen der Meldung in den Socket. Eine unterbrochene Verbindung garantiert keine Zustellung.

Die acht fehlgeschlagenen Buu-Huu-Tests erwarteten noch einen Schutz von 100 Schritten beim Wiedereinstieg. Sie vergleichen nun das gesamte Kart einschließlich Itemtimer und Schutz vor und nach dem Verbinden. Nur der Online-Status darf sich ändern. Die Vergleiche mit der ROM für die Itemübernahme bleiben erhalten.

### Windows-Prüfung dieses Stands

Der erste Austausch der EXE war gesperrt. Nach Ende der parallel laufenden Tests gelang der erneute Build. Die Dateiversion 1.23.0.0 stimmt mit app/package.json 1.23.0 überein. Anleitung und Paketdateien sind bytegleich mit den Projektdateien.

| Datei | Version | SHA-256 |
|---|---|---|
| runtime/LANcade.exe | 1.23.0.0 | F77796EA9D7B7754131FCCB8D0D39BBD00628FD6EB64636E5DFB065219491E2B |
| runtime/Start-hier.txt | 1.23.0 | A70B2A936FE717B331AFEBEE0598342A23BF26246DC02085E9CDF25142E3EE82 |
| classic.kart95 | cd80db86 | 79899FAC005A5144B4A5E5E30467AD216F4276EA086C14224242758C2B15370D |
| horizons.kart95 | 590679e5 | 72E1F281EC24328FDDC38E4493C5C5B773EA2CC3CB55115DC51571D2ABBFA0B8 |

Die 158 Tests bestanden ohne Überspringen. Der Browserlauf mit zwei verbundenen Clients bei 150 cc verglich in Classic 133 gemeinsame Zustände und 25 ROM-Messpunkte, in Horizons 129 Zustände und 24 Messpunkte. Die maximale Positionsabweichung gegenüber der ROM blieb unter 0,000177. Die Tests mit zwölf simulierten Verbindungen und die zwei lokalen Browser sind getrennte Nachweise.

~~~powershell
node --test tests/kart95-boo-room.mjs tests/kart95-lightning-room.mjs tests/kart95-photo-room.mjs tests/kart95-network.test.mjs tests/kart95-prediction.test.mjs tests/kart95-gp-bonus.mjs tests/kart95.test.mjs tests/kart95-worlds.test.mjs tests/kart95-cup.test.mjs tests/kart95-gp-retries.mjs tests/kart95-gp-series.mjs
./Build.ps1
$env:NODE_PATH="$env:USERPROFILE/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
$env:KART_CONTACT='1'
$env:KART_GP='1'
$env:KART_FAST='1'
foreach($w in 'classic','horizons'){
 $env:KART_WORLD=$w
 node tests/kart95-browser.cjs runtime/LANcade.exe > out/k95-exe-$w.log
 "$w code $LASTEXITCODE"
 Get-Content out/k95-exe-$w.log -Tail 4
}
(Get-FileHash runtime/LANcade.exe).Hash
~~~

## Zweierduell und HUD

### Münzverlust und Rangwechsel

Für V04, V06 und V07 wurden je Paket alle 16 Profilkombinationen zweimal gefahren. Die Eingaben und Zustände der neuen Aufnahmen stimmen mit der bestehenden Kontaktserie überein. Das untere SNES-Fenster zeigt den Münzverlust bereits im Abbuchungsschritt, das obere im Folgeschritt. Das gilt nun ebenso in der lokalen Vorhersage. Die große Platznummer erscheint bei Überholvorgängen im Duell ab dem ersten Schritt nach dem Wechsel für elf Schritte. Vorher begann und endete sie einen Schritt später. Die GP-Anzeige bleibt unverändert.

| Vergleich beider Ansichten | Vorher | Nach Münzkorrektur | Nach Rangkorrektur |
|---|---:|---:|---:|
| Fünf Schritte um 64 Kontaktverluste | 572/640 | 636/640 | 640/640 |
| 15 Schritte nach 28 Rangwechseln | – | 728/840 | 840/840 |
| Münzzähler im bisherigen Duellbestand | 555/602 | 558/602 | 560/602 |

Die beiden neuen Reihen überlappen sich. Geprüft sind deckende Pixel von Uhr, Itemfenster und Münzzähler. Die große Ziffer wird nur an ihrer Überlagerung mit dem Zähler gemessen. 40 der 42 verbleibenden Unterschiede im bisherigen Bestand betreffen die Darstellung bei abweichender Siegerkamera der ROM. Zwei weitere betreffen die Farbe unmittelbar nach einem zeitgleichen Zieleinlauf in Classic. Die tatsächliche Platzierung hat Vorrang. Die kombinierte Abbuchung bei gleichzeitigem Panzer- und Karttreffer ist zwischen Server und Vorhersage geprüft, die genaue HUD-Phase dieses Sonderfalls ist noch ohne eigenen ROM-Bildbeleg.

### Blitzfolge

Nachmessung für V04, V06 und V07. Der Blitz überlagert den Münzzähler in der oberen Ansicht in den Schritten 2 bis 64, in der unteren Ansicht in den Schritten 1 bis 63. Die sechs Farben wechseln alle zwei Schritte mit versetzter Phase. Der Host übermittelt den Auslösezeitpunkt an beide Ansichten. Der Renderer begrenzt die Farbaddition auf die sichtbaren Pixel des Münzzählers. Diese Messung erfasst keine Lichtwirkung auf der Fahrbahn.

Mit `--lightning --bolt-hud` in `build/kart95-snes.py` pro Paket 72 aufeinanderfolgende Bilder ab dem Itemeinsatz aufnehmen. `node tests/kart95-pairs.mjs --bolt-hud` vergleicht beide Spieleransichten. Alle 288 Prüfungen der deckenden Pixel für Uhr, Itemfenster und Münzzähler bestehen. Die längere Folge enthält auch Bilder des bisherigen Duelltests und zählt daher separat. Im bisherigen Test stieg die Zahl passender Münzzähler von 533 auf 555 der 602 Ansichten. Classic erreicht 144/153 oben und 143/153 unten, Horizons 135/148 und 133/148. Uhren und Itemfenster stimmen weiter in allen 602 Ansichten. Die 47 übrigen Abweichungen liegen bei Fotofinish und Kontakt. Beim gleichzeitigen Zieleinlauf mit P2 als Sieger betrifft die vertauschte Farbaddition die Überlagerung mit der großen Rangziffer. Die korrigierte Rangfolge bleibt erhalten.

### Ausgangsmessung vor der Blitzkorrektur

V04, V06 und N04. Mit vorhandenem Referenzbestand und eingerichteter Browserumgebung über `node tests/kart95-pairs.mjs --match-hud` und `node tests/kart95-pairs.mjs --hud-only` reproduzieren. 301 Konsolenbilder werden getrennt für beide Spieler mit den deckenden Pixeln des jeweiligen HUD-Bereichs verglichen. LANcade zeigt pro Client ein Vollbild.

| Paket und Ansicht | Uhr | Itemfenster | Münzen |
| --- | ---: | ---: | ---: |
| Classic P1 | 153/153 | 153/153 | 138/153 |
| Classic P2 | 153/153 | 153/153 | 138/153 |
| Horizons P1 | 148/148 | 148/148 | 129/148 |
| Horizons P2 | 148/148 | 148/148 | 128/148 |

P1 erreichte zu Beginn 228/301 Uhren, 157/301 Itemfenster und 226/301 Münzanzeigen. Bei 14 Uhren lag der Fehler im festen Startwert des Prüfaufbaus. P2 erreichte nach den gemeinsamen Korrekturen vor Anpassung der zweiten Ansicht 80/301 Uhren und 228/301 Itemfenster. Beide Uhren wechseln sich beim Aktualisieren ab. Beim Zieleinlauf von P1 bleibt die Anzeige einen Schritt nach der Zielzeit stehen. Die Wertung verwendet weiter die tatsächliche Zielzeit. Das letzte Item bleibt sichtbar.

533/602 Münzanzeigen stimmen innerhalb der Maske überein (88,5 %). Offen sind Farbüberlagerungen bei Blitz, Rangwechseln, Kontakt und Fotofinish. Die korrigierte Platzierung bleibt maßgeblich. Dieser Vergleich belegt keinen Gesamtwert für Kamera und HUD. Im separaten Bestand bleiben 105/108 Uhren, 108/108 Itemfenster, 58/58 Münzanzeigen und 30/30 Ranglisten deckungsgleich.

Bildpaare und Einzelmessungen liegen unter `out/kart95-snes/pairs/` in `*-match-hud.png` und `match-hud.json`.

Die Prüfungen mit `node tests/kart95-duel.mjs` ohne und mit `--check` sowie `node tests/kart95-photo.mjs` ohne und mit `--stripe` bestanden. Im Regressionstest bestanden 158/158 Tests. Nach erneutem Build wegen einer Dateisperre bestand die Windows-Runtime 1.23.0.0 (SHA256 75DA3B1ADFD371B62223315704164AEA57FAA4EDCBBD66782F3F6A5C72F0BD38) zwei lokale Browserduelle bis ins Ziel mit je 121 verglichenen Zustandspaaren und Audio. Zeiten waren 0:18.97 in Classic und 0:25.29 in Horizons. Ein vollständiger Nachweis für alle LAN-Situationen steht aus.

## Eingaben vor Grün

R01, N01–N04. Auf Kurs 0 (Classic) und 24 (Horizons) sprang das erste Kart nach einem kurzen, längst losgelassenen Driftbefehl im Countdown bei Grün in beiden Fällen. Laufende Eingabepakete mit losgelassener Taste hielten den gespeicherten Tastendruck über die gesamte Ampelphase am Leben. Der Host puffert kurze Aktionen jetzt erst ab dem letzten Schritt vor Grün. Aktuell gehaltene Tasten und das Hochdrehen des Motors werden weiterhin direkt ausgewertet.

`node --test --test-name-pattern=Countdown tests/kart95-network.test.mjs` prüft je Paket drei Fälle. Die beiden ursprünglichen Fehlerfälle bestehen jetzt ohne ungewollten Sprung. Ein frischer kurzer Druck nach Grün löst einen Sprung aus. Im separaten Grenzfall bei Tick −1 springen sowohl der kurz drückende als auch der haltende Fahrer. Das Kontrollkart bleibt am Boden.

Im dritten Fall verbinden sich zwölf Spieler und ein Zuschauer über lokale WebSockets mit dem Partyserver. Spieler zwei verbindet sich während der Ampelphase neu, tippt Drift an und sendet danach alle 100 ms neutrale Eingaben. Die vollständigen ersten drei empfangenen Rennzustände ab Grün stimmen pro Revision auf allen 13 Verbindungen überein. Kein Sprung in beiden Paketen. Das prüft den LAN-Eingabepuffer, keine zusätzliche ROM-Messung oder physische Netzstrecke.

Windows-Build über `./Build.ps1`. Paket 1.23.0, Dateiversion 1.23.0.0, SHA256 der getesteten EXE `88FEE1DA570A2E9AD6E62025171A293E7093C13ECDCA00F8430A480FA6F5868D`, Anleitung `A70B2A936FE717B331AFEBEE0598342A23BF26246DC02085E9CDF25142E3EE82`. Separate Browserduelle mit der EXE und zwei lokalen Clients bis ins Ziel bestanden einschließlich Audio. Classic 0:19.05 mit 123 Zustandspaaren, Horizons 0:25.36 mit 124 Zustandspaaren. Die Duelle prüfen die Runtime unabhängig vom obigen Test des Countdowns.

## Zwölf Spieler bis ins Ziel mit der Windows-Version

N01–N04, R04–R05. Der neue Test `node --test tests/kart95-grid-runtime.mjs` startet die lokale `runtime/LANcade.exe --test`. Getestet wurde Build 1.23.0.0 aus dem Abschnitt „Eingaben vor Grün“ mit Anleitung 1.23.0, Classic cd80db86 und Horizons 590679e5. Zwölf angemeldete Spieler steuern per WebSocket mit automatisch erzeugten Eingaben. Ein zusätzlicher Zuschauer empfängt die Vergleichsdaten. Auf jeder Verbindung werden die vollständigen Nachrichten desselben bestätigten Standes per SHA256 verglichen. Eine fehlende Meldung außerhalb der nachgewiesenen Trennung ist ein Fehler. Ein Spieler trennt nach Überqueren der Ziellinie die Verbindung und steigt wieder ein. Die bereits bestätigte Zielzeit, Platzierung und alle Teilzeiten müssen stabil bleiben. Alle 15 Eingaben folgt eine absichtlich veraltete Sequenznummer.

Feste Auswahl vor dem Lauf waren Kurs 0 und 24, 150 cc, nur Sterne, eine Runde normal und drei Runden gespiegelt. Der zweite Durchgang prüft zusätzlich jeden neuen Rundenzeitstempel gegen das Zeitfenster zwischen zwei bestätigten Spielständen, die Differenz der angezeigten Zeiten, die unveränderten vorherigen Runden und das Ende beim letzten Zieleinlauf oder Ablauf des Zeitlimits. Die Fahrer reagieren auf empfangene Meldungen, daher können die Zeiten verschiedener Durchgänge voneinander abweichen. Maßgeblich ist die Übereinstimmung innerhalb desselben Rennens. Diese neue Messreihe hat keinen früheren Lauf mit identischem Eingabeverlauf. Die Tests verändern die Spielsimulation nicht.

Die lokale Prüfung deckt keine getrennten Geräte, Funkstörungen oder das gerenderte Bild ab. Die gesonderten Prüfungen `node tests/kart95-gp-series.mjs --complete` und `--castle-control` bestätigen weiterhin die beiden korrekten Cup-Abrechnungen bei vorgegebenen ROM-Platzierungen und die offenen Bewegungsabweichungen auf Kurs vier. In der vollständigen Reihe weicht der Spielerrang dort erstmals bei 8736 in Classic und 3949 in Horizons ab. Die zusätzlichen Kontrollfahrten weichen beim Rang ab 2382 und 5693 ab.

| Kurs | Vergleiche erster Lauf | Vergleiche mit Rundenprüfung | Zielankünfte je Lauf | Endschritt je Lauf |
| --- | ---: | ---: | --- | --- |
| Classic normal | 6191 | 7547 | 12 / 12 | 1332 / 1673 |
| Classic Mirror | 17087 | 13763 | 10 / 12 | 4301 / 3421 |
| Horizons normal | 8555 | 9107 | 12 / 12 | 1968 / 2099 |
| Horizons Mirror | 19595 | 19487 | 12 / 12 | 4982 / 4973 |

Acht Rennen bestanden. 101.332 Vergleiche, davon 49.904 im erweiterten Lauf. Mittlere und maximale Anzahl abweichender Nachrichten pro Revision jeweils null, kein erster abweichender Schritt. In jedem Rennen fehlte ausschließlich beim neu verbundenen Fahrer die eine Revision seiner Trennung. Im ersten Classic-Sprint waren zwei Zielzeiten mit 19.023,6 ms identisch. Die Reihenfolge entsprach dem Fortschritt. Im ersten Classic-Mirror-Lauf endete das Rennen bei Schritt 4301, genau 1200 Schritte nach dem ersten Ziel bei 3101. Zwei Karts hatten zu diesem Zeitpunkt keine Zielzeit. Alle 48 Karts des erweiterten Durchgangs fuhren ins Ziel. Protokolle unter `out/k95-grid-runtime.log`, `out/k95-grid-laps-0.log` und `out/k95-grid-laps-24.log`.

## Landekontakt und unterbrochene KI-Aufgaben auf Kurs vier

Zwei volle erste Cups und die beiden Zusatzfahrten aus `gp-castle-control` liefern die Referenz. `node tests/kart95-gp-queue.mjs` schreibt `out/kart95-snes/gp-queue-report.json`. Nur der Modus `strict` bewertet die frei laufende Simulation. `clock` berücksichtigt die beobachteten Wiederholungen des Videobildes. `suffix` prüft zusätzlich, ob eine Unterbrechung der letzten KI-Aufgaben gemäß $80:A304 die Differenz erklären kann. Der Test behält simulierte Vorwerte nur bei, wenn danach Fahrstil, Beschleunigung und Steuerziel aller sieben Gegner gleichzeitig stimmen. Er ändert weder Positionen noch Ränge und beendet diese Diagnose bei der ersten unerklärten Abweichung. Unveränderte Register allein beweisen keine Unterbrechung.

### Bowser Castle 1

Die Kontrollfahrt wurde erneut aus der unveränderten USA-ROM bis zur Landung gefahren. Beim Übergang von Schritt 5196 zu 5197 fällt die Spielerhöhe von 1360 auf 1200 in 1/256 Kartenpixeln. Die Höhe des achten Karts sinkt von 1225 auf 1056. Die WRAM-Kontaktsperre bei Offset $5E bleibt in 5197 für beide null. Erst in 5198 steht sie auf sieben. Zuvor löste die Überlappung in LANcade bereits in 5197 den Rückstoß aus. Der Spielervektor war dadurch bei (−66, 158) statt (222, 681). Der Kontakt mit dem GP-Gegner prüft jetzt auch die Eingangshöhe gegen die Fünf-Pixel-Grenze. Der Test prüft beide Höhen, den Vektor und den Beginn der Kontaktsperre über vier Schritte.

| Kontrollfahrt Classic | Erster Spielerfehler | Erste KI-Abweichung in XY | Mittel / Maximum Spieler in Kartenpixeln |
| --- | ---: | ---: | ---: |
| Frei, vorher und nachher | 2760 | 2214 | 400,895 / 1064,470 |
| Nur gemessener Takt | 2765 | 2361 | 296,124 / 847,788 |
| Mit isolierten KI-Unterbrechungen vor Korrektur | 5198 | 5201 | 254,299 / 1121,776 |
| Mit isolierten KI-Unterbrechungen nach Korrektur | keine in 9109 | keine in 9109 | 0 / 0 |

In der letzten Zeile sind drei von der Referenz abhängige Unterbrechungen bei 2359, 2363 und 8938 enthalten. Keine dieser Schrittnummern ist im Spiel hinterlegt. Die freie Fahrt bleibt wegen der früheren KI-Abweichung offen.

### Jungle Ruins 1

Das Beibehalten des vorherigen Fahrstils beim zweiten Gegner bei 5001 verschiebt im Diagnoselauf die erste KI-Positionsabweichung von 5005 auf 6939 und die erste Spielerabweichung von 5935 auf 7658. Mittel und Maximum sinken von 168,586 / 1091,581 auf 35,610 / 852,048. Bei 6936 wechselt der letzte Gegner in der ROM den Stil von 8 auf 0, während er im Spiel 8 beibehält. Das lässt sich durch Auslassen einer KI-Aufgabe nicht erklären. Der Spieler liegt direkt vor diesem Gegner. Sein Register $1094 für das vorherige Kart ist null. Die Distanzberechnung bei leerem Vorgänger bleibt zu prüfen.

Für beide regulären vierten Cup-Fahrten genügt im Diagnoselauf bereits der gemessene Takt. Der freie Lauf bleibt in beiden Fällen abweichend. Eine pauschale Reduktion der KI-Aufgaben beim Drehen mit zwei aktiven Objekten führte in den Zusatzfahrten zu früheren Fehlern und wurde verworfen.

### Gegenprüfungen der Landung

164/164 Regressionstests, 464 Kontaktfahrten ohne Differenz und 15 Rampenfahrten bestanden. GP-Route je 32/32 normal und gespiegelt, Ausrollen je 16/16, Blockprüfung ohne Differenz. Die Rivalenprüfung erreichte in der Grundreihe je 105/109 erwartete Treffer, in den zusätzlichen Reihen `--control` je 48/48 und `--margin` je 44/44. Kein Nachweis für sämtliche Treffersituationen.

`./Build.ps1` erzeugte Runtime 1.23.0.0 zu Paket 1.23.0, SHA256 `21F4724B3E39177B79703B7BE080F85C5FDE88B9E5740232810EC28A9B5F68E1`. Anleitung unverändert. Zwei lokale Browser am gebauten Server spielten die Duelle einschließlich Audio bis zum Ende. Classic 0:18.95 mit 126 Zustandspaaren, Horizons 0:25.69 mit 123 Zustandspaaren. Die zwölf Spielerverbindungen aus der vorherigen Messreihe gehören zum dort angegebenen früheren Build.

## Jungle Ruins 1 – Projektion und Dreher bei der Landung

Vier neue Fahrten lesen die Projektionsregister $18/$1C, die belegten und verfügbaren Plätze $1EF8/$1EFC, den Vorgänger $1094, den Stil $11C8 und die Kontaktsperre $105E aus. Die Aufzeichnung endet nach der vierten Strecke und hält die vorhandenen vollständigen Fahrten unverändert. Die vier Eingabefolgen stimmen jeweils mit denen des vorherigen Versuchs überein. Das sind Regressionen mit neuen Messgrößen.

~~~powershell
foreach($variant in @('complete','control')){
  $flags = @('--gp-coast-fast','--gp-projection')
  if($variant -eq 'control'){$flags += '--gp-castle-control'}
  & $py -B build/kart95-snes.py $rom @flags
  & $py -B build/kart95-snes.py $rom @flags --patch $patch
}
node tests/kart95-gp-queue.mjs --projection
~~~

In 34.819 Schritten entspricht $1EFC zehn abzüglich der aktiven Gegnerobjekte des vorigen Schritts. Der Solo-GP berücksichtigt diese Grenze beim Zusammenführen der projizierten Karts und Streckenobjekte. Bei fehlendem Hintermann sieht die KI die zuletzt geschriebenen Koordinaten. Auf Jungle Ruins 1 stammen diese bei Schritt 6858 der regulären Fahrt von einem Gegenstand (19, −157). In der Zusatzfahrt bei 6936 und 6944 stammen sie vom hintersten Eintrag der Kartliste (19, −3 und 18, −62). Die freie Projektion ist eine Näherung. Die Übereinstimmung der Platzgrenze belegt keine vollständige Übereinstimmung aller Projektionsregister.

Bei 7657 kollidiert das münzlose Kart der Zusatzfahrt über dem Boden. Beim Aufsetzen wechselt es in die Lenkung für niedrige Geschwindigkeit. Ab 7662 dreht der Körper um 64 statt 179 Winkeleinheiten pro Schritt. Die zuvor verloren gegangene Drehung nach dem Treffer beginnt beim Lösen der Sperre. Geprüft sind die beiden Vektorkomponenten, Körperwinkel, Lenkung, Neigung, Höhe und Sperre von 7657 bis 7669.

| Horizons-Zusatzfahrt | Erste KI-Position falsch | Erster Spielerfehler | Erster Rangfehler | Mittlere / größte Positionsabweichung des Spielers |
| --- | ---: | ---: | ---: | ---: |
| Frei, vorher und nachher | 5005 | 5935 | 5693 | 168,586 / 1091,581 |
| Diagnose vor Änderung | 6939 | 7658 | 8288 | 35,610 / 852,048 |
| Diagnose nach Projektionsänderung | 7663 | 7666 | 8206 | 34,831 / 846,556 |
| Diagnose nach beiden Änderungen | keiner | keiner | keiner | 0 / 0 |

Nur der Diagnoselauf behält bei 5001 den zuvor simulierten KI-Stil nach Registervergleich bei. Damit stimmen alle 8466 Positionen des Spielers sowie die Gegnerpositionen und Ränge durchgehend. Die reguläre Fahrt benötigt weiterhin die beobachtete Bildwiederholung. In Classic bleiben die früheren Unterbrechungen ebenfalls offen. Diese vier Fahrten zählen im freien Vergleich weiterhin als abweichend.

164/164 Regressionstests, 464 Kontaktfahrten und 15 Rampentests bestanden. Die drei zusätzlichen Reihen der Rivalentests erreichen je Richtung 48/48, 44/44 und 46/46 Treffer. Die Grundreihe bleibt bei 105/109. Die GP-Routen stimmen je Richtung in 32/32 Fällen, das Ausrollen in 16/16 Fällen. Windows-Build mit `./Build.ps1`, Version 1.23.0.0, Anleitung und Paket 1.23.0. SHA256 der getesteten EXE `A4AD0EF746929DF903AD4D0EE93FA8FE429191B8BBCEC5828097983FBBAEB068`. Synchronisierte GP-Starts mit zwei Browsern bestanden in Classic und Horizons. 25 und 24 ROM-Stichproben hatten je höchstens 0,000177 Positionsabweichung.

## KI-Unterbrechungen und Würfe über Lava

Für Kurs vier misst `build/kart95_irq.py` in einem zweiten Emulator aus demselben Speicherstand jeweils ein Bild. Ausschließlich dessen temporäre ROM-Kopie hält am Eintritt in die Interrupt-Routine an. Der Rücksprung auf dem Stapel zeigt, welche Anweisung die Konsole unterbrochen hat. Beide Uhren stimmen auch bei wiederholten Bildern mit der Hauptmessung überein. Aus dem zweiten Prozess fließt kein Spielstand zurück.

Für beide Pakete mit `build/kart95-snes.py` die Optionen `--gp-coast-fast --gp-irq` verwenden. Jeweils einmal ohne Zusatz, einmal mit `--gp-castle-control` und einmal mit `--gp-irq-check` aufzeichnen. Für Horizons wie zuvor `--patch` ergänzen.

- `node tests/kart95-gp-queue.mjs --projection --irq` bestätigt in vier bekannten Fahrten 34.819 Schritte mit gleichen Positionen, Rängen und 21 KI-Steuerwerten. Die Diagnose verwendet Konsolentakt und Unterbrechungspunkt. Sie zählt nicht als freie Fahrt.
- `node tests/kart95-gp-queue.mjs --irq-check` bleibt bei zwei geänderten Eingabefolgen rot. Die folgende Tabelle nennt den jeweils ersten Unterschied. Rang bezieht sich auf das gesamte Feld.

| Paket | Takt | KI-Position | Spielerposition | Rang |
| --- | --- | ---: | ---: | ---: |
| Classic | frei | 3179 | 3870 | 3979 |
| Classic | mit Interruptmessung | 7604 | 7619 | 7973 |
| Horizons | frei | 4470 | 4660 | 4570 |
| Horizons | mit Interruptmessung | 5184 | 5270 | 5290 |

In Horizons fiel ein Wurf über Lava bei Schritt 4035 in der ROM sofort auf Höhe null und verschwand im Folgeschritt. Das Spiel hielt das Objekt bis zur nächsten Vergabe aktiv. Nach der Korrektur stimmen die belegten Objektplätze für die Schritte 4034 bis 4467 einschließlich der Wiederverwendung überein. Der erste KI-Positionsfehler verschob sich frei von 4468 auf 4470 und mit Interruptmessung von 4468 auf 5184. Bei 5182 weichen bereits Steuerwerte ab. Eine abweichende KI-Phase direkt vor dem wiederholten Bild ist noch zu untersuchen. Diese Einzelwerte ergeben keinen Prozentwert für die Gesamtabnahme.

Die 164 allgemeinen Tests, 464 Kontaktfahrten und 15 Rampenfahrten bestanden. Die neu gebaute Windows-Version 1.23.0 bestand den synchronisierten GP-Test in Classic und Horizons mit 128 und 131 Stichproben.

## R02 und R03 – Grenzen der Startlinie

Die Prüfung isoliert die Rundenzählung von der Fahrphysik. Der Emulator fährt im Zeitfahren mit Fahrer 0 bei 100 cc bis zum letzten Schritt vor dem ersten Überqueren. Die ROM bleibt unverändert. Im wiederhergestellten Arbeitsspeicher wird die seitliche Position variiert. Auf jeder Strecke wird jede achte Kartenspalte geprüft und an jedem beobachteten Übergang jede Spalte dazwischen. Die beiden Rundenbytes $10C1 und $10F9 liefern die Referenz. In LANcade wird die echte Funktion `advanceLap` mit der gemessenen Bewegung aufgerufen. Vor der ersten Überfahrt entspricht der interne ROM-Wert −1 bei der angezeigten Rundenzahl dem Spielwert 0.

Weitere Versuche setzen Position, Bewegung und Höhe im Arbeitsspeicher gezielt. Wo sich die Zählung zwischen zwei benachbarten Spalten ändert, liegen Start und Ende der Bewegung auf verschiedenen Seiten dieser Grenze. Beide Fahrtrichtungen und beide seitlichen Richtungen werden auf dem Boden und sechs Pixel darüber geprüft. Die Endspalte entscheidet. Diese Höhenprobe belegt keine vollständige Sprungkurve.

| Paket | Kurse | Spaltenproben | Schräge Überfahrten | Schritte beim Pendeln | Abweichungen |
| --- | ---: | ---: | ---: | ---: | ---: |
| Classic | 20 | 2700 | 160 | 180 | 0 |
| Horizons | 20 | 2714 | 176 | 180 | 0 |

Jede Pendelfolge behält die beiden Rundenbytes über neun Schritte. Die erste Überfahrt startet die Zählung. Rückwärts und wieder vorwärts auf der Linie bringt keine neue Runde. Eine Rückfahrt außerhalb des gezählten Bereichs lässt den Zähler unverändert, sodass die nächste Vorwärtsfahrt eine Runde einbringt. Bereits gezählte Runden bleiben beim Zurückfahren erhalten. In allen 40 Folgen ergibt sich 0, 0, 0, 0, 1, 1, 1, 1, 2. Die versetzten Positionen belegen die Regel, jedoch keine auf der Strecke fahrbare Abkürzung.

Alle 6110 Prüfungen wurden zusätzlich gespiegelt wiederholt. Diese Wiederholung nutzt die gespiegelten Koordinaten derselben Referenz. Die Spaltenproben sind Messpunkte innerhalb eines Tests und werden für die Gesamtabnahme nicht als 5414 eigenständige Manöver gewichtet. Die bestehende Spiellogik bestand ohne Änderung.

```powershell
python -B build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --stripe-scan
python -B build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --stripe-scan --patch 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
node tests/kart95-stripe-scan.mjs
```

## R02 und R03 – Freie Überfahrten und Sprünge an der Kante

Im Zeitfahren bei 100 cc erhält der Emulator nur Tastenfolgen. Die Eingaben entstehen vor dem Vergleich. Die Wiedergabe in LANcade übernimmt weder Positionen noch Konsolentakt. Für jeden Schritt vergleicht der Test die Kartenposition mit einer Toleranz von 0,00000001 Pixel und die Zähler $10C1 und $10F9 exakt. Bei jeder Fahrt wird außerdem der erste Absturzschritt aus $10AC = 4 mit dem Beginn der Bergung über dem Abgrund verglichen. Negative Positionen außerhalb der Karte sind im ROM-Protokoll als vorzeichenlose 16.16-Werte gespeichert.

| Eingaben | Classic | Horizons | Schritte zusammen | Fahrten mit Absturz |
| --- | ---: | ---: | ---: | ---: |
| Kurve und Sprung auf allen 40 Kursen | 40 | 40 | 25334 | 12 |
| Sechs verschobene Sprungzeitpunkte auf vier Kursen | 18 | 6 | 10080 | 24 |
| Acht neue Sprungzeitpunkte mit fünf Schritten Gaspause | 24 | 8 | 13440 | 32 |

Von den ersten 80 Fahrten überquerten 72 die Linie rückwärts und 66 anschließend wieder vorwärts. In 35 Fahrten lag die Höhe bei mindestens einer Rückwärtsüberfahrt über dem Boden. Die vier Strecken ohne passende Rückfahrt in der Planung blieben im Vergleich. Die Prüfung deckt dort unter anderem Stürze ab.

Vor der Korrektur wichen drei Fahrwege der ersten Serie ab Schritt 92 ab. In Classic auf dem letzten Kurs war bei Schritt 92 die X-Position 13,18359375 statt 10,88671875. Die Bergung begann einen Schritt zu früh. Beim letzten Schritt eines normalen Sprungs über Leere bleibt jetzt die Lenkung wirksam. Die zweite Serie zeigte außerdem im 18. Classic-Kurs eine Abweichung ab Schritt 77. Beim Absprung ohne erreichte Höhe muss ein Absturz weiterhin möglich sein. Zwei weitere Auffälligkeiten beruhten auf der vorzeichenlosen Auswertung negativer X-Positionen. Wasser und Lava behalten eigene Regeln.

Nach den Änderungen stimmen alle 136 Fahrten in den geprüften Merkmalen, ebenso die gespiegelten Wiedergaben. Nur die letzte Serie mit 32 Fahrten wurde nach beiden Korrekturen erstmals gemessen. Die ersten beiden Serien zählen als Regressionstests. Der Test belegt weder Lakitus Bildfolge noch alle Abkürzungen oder die vollständige Wertung im Mehrspielerbetrieb.

```powershell
$rom='Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc'
$patch='Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
foreach($series in 'drive','control','extra'){
  $flags=@()
  if($series -ne 'drive'){$flags+=("--"+$series)}
  node tests/kart95-stripe-drive.mjs --plan @flags
  python -B build/kart95-snes.py $rom "--stripe-$series"
  python -B build/kart95-snes.py $rom "--stripe-$series" --patch $patch
  node tests/kart95-stripe-drive.mjs @flags
}
```

Die Berichte stehen unter `out/kart95-snes/stripe-*-report.json`. Die Tests für Sprünge, Hindernisse, Wasser, Lava, Warnung, Feder, Liniengrenzen und Rampen sowie 164 allgemeine Tests bestanden. Die neue Windows-Runtime 1.23.0 bestand beide synchronisierten GP-Prüfungen mit je 129 Stichproben.

## Bergung über dem Abgrund und erster steuerbarer Schritt

Die Messung verwendet die freien Anfahrten aus `stripe-drive` im Zeitfahren bei 100 cc. Der Plan bestimmt aus einer früheren Fahrt den Zeitpunkt der Tastenänderung. Die anschließende Simulation erhält nur Eingaben. Die Startkurven und Sprünge werden vollständig neu gefahren. Classic verwendet die Kurse 3, 18 und 20, Horizons den Kurs 20.

In acht von 32 Fahrten fehlte der Sprung direkt beim Absetzen. Auf Classic-Kurs 3 stand der Lenkwert im Schritt 370 bei 120 statt 240, die Sprunghöhe im Schritt 371 bei 0 statt 198 Einheiten von 1/256 Pixel. Beim Absetzen wird die neu gedrückte Sprungtaste jetzt sofort verarbeitet. Während der Bergung wird der vorherige Tastenstand fortgeschrieben. Eine gehaltene Taste löst beim Absetzen keinen zusätzlichen Sprung aus.

Alle 32 Fahrten und 48 nachfolgende Kontrollfahrten bestanden in Normal und Mirror. Die Kontrollserie umfasst andere Anfahrten und Tastenkombinationen sowie Sprungbeginn einen, fünf oder zwölf Schritte vor und einen Schritt nach Freigabe. Geprüft werden beide Kartenkoordinaten, Linienbilanz, Rundenzahl und Bergungszustand ab Start. Vom Absturz bis einschließlich 24 Schritte nach der Freigabe werden zusätzlich Höhe, Kartrichtung, Bewegungsrichtung, Geschwindigkeit, beide Vektorkomponenten, Lenkwert, Motorkraft und sichtbare Wolkenhöhe verglichen. Die Steuerwerte beziehen sich auf die Originalfahrer der jeweiligen Fahrt.

### Darstellung der Bergung

Für die acht Fahrer in Menüreihenfolge liegt die Oberkante von Lakitus Wolke beim Absetzen bei 40, 39, 38, 42, 39, 40, 39 und 40 Bildzeilen. Zuvor verwendete das Spiel durchgehend 40. Für Gastfahrer ohne ROM-Vergleich bleibt der Wert 40. Die Messung betrifft die Bergung aus der Leere. Die Eintrittshöhen bei Wasser und Lava bleiben unverändert.

Der gesonderte Vergleich auf Kurs 3 und 20 beider Pakete umfasst alle acht Originalfahrer und damit 32 Fahrten. Die sichtbaren Positionen des Wolkensprites stimmen in allen 3412 sichtbaren Schritten, die Sichtbarkeit wird auch während der übrigen Schritte bis 75 Schritte nach Freigabe geprüft. Bei den Kartgrafiken bleibt der Test rot. In 14 Fahrten liegt die Oberkante im ersten Absturzschritt bei 70 statt 69. Ab dem zweiten Schritt stimmen die geprüften vertikalen Positionen bis zum Absetzen. Die gespiegelten Wiederholungen zeigen dieselben Abweichungen. Die Prüfung wertet die vorbereitete Sprite-Liste aus. Sie trifft keine Aussage über die Pixel des fertig skalierten Browserbildes.

Die Eingaben und Berichte liegen unter `out/kart95-snes/release-*`. Zum Wiederholen werden zuerst die beiden `stripe-drive`-Aufzeichnungen benötigt.

```powershell
$rom='Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc'
$patch='Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
foreach($series in 'drive','check','roster'){
  $test=if($series -eq 'roster'){'tests/kart95-cloud.mjs'}else{'tests/kart95-release.mjs'}
  $flags=@()
  if($series -eq 'check'){$flags+='--check'}
  node $test --plan @flags
  python -B build/kart95-snes.py $rom "--release-$series"
  python -B build/kart95-snes.py $rom "--release-$series" --patch $patch
  node $test @flags
}
```

## Erstes Absturzbild und letzter Schritt am Haken

Der frühere Versatz um eine Zeile beim Eintritt in die Leere ist behoben. Die ROM-Routine $80:CD9C liest den Boden und die Geschwindigkeit der Anfahrt. Auf Ghost Valley und Frigid Mine startet Material $42 bei mindestens 256 Tempoeinheiten die achtstufige Bewegung der Planken. Auf Rainbow Road greift ab 128 Einheiten die vom Rennzähler und Material abhängige Tabelle. Das Kart übernimmt die vorbereitete Verschiebung in das erste Absturzbild. Diese Änderung betrifft den Übergang in den Fall. Das normale Fahrbild erhält dadurch kein zusätzliches Wackeln.

Der erweiterte Test prüft ebenfalls die um ein Bild verzögerte Darstellung aus `rescueSprites(p,1)`. Beim Absetzen ging die letzte angehobene Pose zuvor in allen 32 Fahrten beim Zurücksetzen des Karts verloren. Beispiel für Fahrer 1 auf Ghost Valley 1 im Schritt 335 waren Wolke und Kart bei 40 und 70 statt 38 und 68 Zeilen. Die Anzeige bewahrt den Höhenversatz für genau ein Bild, während die Steuerung im ursprünglichen Schritt freigegeben wird.

| Versuchsreihe | Fahrten | Abweichendes Eintrittsbild | Abweichende verzögerte Pose beim Absetzen |
| --- | ---: | ---: | ---: |
| Bisherige Fahrten vor den jeweiligen Korrekturen | 32 | 14 | 32 |
| Gleiche Eingaben danach | 32 | 0 | 0 |
| Geänderter Start und Lenkeinsatz danach | 32 | 0 | 0 |

Jede Reihe umfasst beide Pakete, die Kurse 3 und 20 sowie alle acht Originalfahrer. Die neue Serie verzögert Gas um 3, 5, 7 oder 9 Schritte und variiert auf drei Kursen zusätzlich den Lenkeinsatz. Die veränderten Fahrten waren beim Abgleich des Eintrittsbildes unabhängig. Die Verzögerungsprüfung wurde anschließend auf beide Serien angewandt. Die beiden Reihen stimmen auch in Mirror. Pro Reihe wurden 3412 sichtbare Wolkenpositionen und 1920 sichtbare Kartpositionen sowie die Ausblendung geprüft. Erfasst sind vertikale Sprite-Koordinaten und Sichtbarkeit, kein vollständiger Vergleich des skalierten Browserbildes.

```powershell
node tests/kart95-cloud.mjs
node tests/kart95-cloud.mjs --plan --offsets
python -B build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --release-offsets
python -B build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --release-offsets --patch 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
node tests/kart95-cloud.mjs --offsets
```

Die Berichte stehen unter `out/kart95-snes/release-roster-report.json` und `out/kart95-snes/release-offsets-report.json`. Die 80 Steuerungsfahrten beim Absetzen, die 136 Fahrten an der Startlinie und an Kanten sowie die 164 allgemeinen Tests bestanden erneut.

## Bergung im gerenderten Spielbild

[64 synchronisierte Bildpaare](../out/kart95-snes/pairs/rescue.html) zeigen den ersten Fahrer in Ghost Valley 1, Frigid Mine 1 und beiden Fassungen von Rainbow Road bei 100 cc. Die 16 Aufnahmen pro Fahrt reichen vom Schritt vor dem Absturz bis 40 Schritte nach dem Absetzen. Links ist jeweils das obere SNES-Fenster, rechts der 480 × 270 große Browser-Canvas zu sehen. Für jedes Paar gibt es eine zweite Ansicht mit HUD. Die Browserfahrten erhielten nur die aufgezeichneten Tasten. Die Kartenpositionen stimmten an allen 64 Messpunkten mit weniger als 0,00000001 Kartenpixel Abweichung. Bei den deckenden Pixeln von Uhr und Rundenfeld gab es in den 64 Vergleichen keine Farbabweichung über acht Stufen pro Kanal.

Im Bildvergleich endete die Angelschnur vor der Mütze. Das bisherige Schutzblinken machte außerdem das Kart direkt nach der Rettung zeitweise durchsichtig. Die Schnur wird jetzt aus der Spalte 30 des zum Kurs gehörenden Lakitu-Bildes bis zur letzten Sprite-Zeile verlängert. Der Schutz nach der Bergung bleibt wirksam, ohne die Deckkraft des Karts zu verringern.

Die [Auswertung](../out/kart95-snes/pairs/rescue-images.json) misst in 20 Aufnahmen die durchgehende helle Linie über dem Fahrer. Vorher waren es 55 Screenshot-Pixel, jetzt 62 oder 63. Bis zur roten Mütze bleiben die drei Pixel ihrer dunklen Kontur. Die Rotwerte von Schnur und Mütze liegen je Aufnahme innerhalb der RGB565-Auflösung. Beispiel aus Ghost Valley 1 [vorher](../out/kart95-snes/pre-rescue-render/classic-rescue-2-335-hud.png) und [nachher](../out/kart95-snes/pairs/classic-rescue-2-335-hud.png).

Der mittlere absolute RGB-Fehler im gesamten Messbereich der Fahransicht über alle 64 Paare steigt geringfügig von 7,6555 auf 7,6586. Dafür werden die SNES-Zeilen 30 bis 106 mit der Mitte der entsprechenden skalierten Pixel verglichen. Die Messung erfasst auch abweichende Proportionen, Strecke, Schatten und Hintergrund. Sie ist kein Prozentwert für die Gesamtabnahme.

Nach den Aufzeichnungen mit `--release-roster` für beide Pakete ausführen. Für den Bildvergleich müssen Playwright, Chrome und pngjs verfügbar sein.

```powershell
python -B build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --release-pictures
python -B build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --release-pictures --patch 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
$env:LANCADE_KART95_PACKS='app/kart95-packs'
node tests/kart95-pairs.mjs --rescue
node tests/kart95-rescue-images.mjs
```

Der Windows-Build 1.23.0 bestand beide synchronisierten GP-Prüfungen mit 127 Stichproben in Classic und 129 in Horizons.

## Zwölf Spieler über alle acht Cups

`node --test tests/kart95-cup-grid.mjs` prüft acht Cups in Normal und Mirror bei 100 cc, einer Runde und ausgeschalteten Items. Zwölf simulierte Spieler übergeben im Abstand von 50 ms Lenken, Gas und Bremse an den regulären Spielraum. Die Steuerbefehle erzeugt die Fahrhilfe aus dem jeweils letzten gemeldeten Stand. Die Uhr und die Socket-Verbindungen laufen im Testprozess. Die Prüfung umfasst damit die Verarbeitung und Verteilung der Zustände im Raum. Übertragungszeiten im physischen Netzwerk werden hier nicht gemessen.

| Paket | Rennen | Starts | Zielzeiten | Wertungen ohne Zielzeit | Zustandsvergleiche |
| --- | ---: | ---: | ---: | ---: | ---: |
| Classic | 40 | 480 | 466 | 14 | 406320 |
| Horizons | 40 | 480 | 448 | 32 | 485784 |

Die 17 Tests bestanden. Bei 26 der 80 Rennen erreichten einzelne Karts das Ziel vor Ablauf des Zeitlimits nicht. Für diese Karts wurde anhand der Streckenposition geprüft, wer vor ihnen lag. Für die Zielankünfte blieben Einlaufzeit und Platz beim Ausrollen fest. In allen 64 Übergängen stimmten die Startplätze und die übertragenen Punkte. Ein Paket aus dem vorigen Lauf mit hoher Sequenznummer änderte die neue Startaufstellung und Eingabe nicht. Jede der 16 Gesamtwertungen wurde genau einmal übermittelt. Der Test berechnet Platz, Punktestand, Siege und Rangfolge bei Punktgleichheit unabhängig von der Punktefunktion des Spiels. Die Anzahl der verglichenen Nachrichten wird nicht als Anzahl unabhängiger Abnahmefälle gewertet.

Im ersten Durchlauf mit unabhängig gezogenen Startwerten beendeten auf dem zehnten Horizons-Kurs sieben beziehungsweise zehn Karts das Rennen. Für den reproduzierbaren Vergleich verwendet der Test seitdem denselben Startwert pro Cup in beiden Richtungen. Damit stimmten alle Einzelzeiten, Platzierungen, Gesamtpunkte und Startaufstellungen überein. Das Spiel selbst zieht weiter eigene Startwerte.

Die frei gesteuerten Fahrten enthielten keine zeitgleichen Zieleinläufe. Ein separater Versuch setzt auf jedem der 40 Kurse in beiden Richtungen drei wechselnde Vierergruppen unmittelbar vor die Linie. Die Simulation verarbeitet die Überfahrt und das Ausrollen. Für alle 240 Gruppen stimmten die gemeinsamen Plätze 1, 5 und 9, die jeweiligen 15, 8 und 4 Punkte und die eindeutigen Folgeplätze in der Startaufstellung. Die Zwölferwertung ist eine LAN-Erweiterung. Für acht Karts gilt weiterhin die jeweilige Punkteverteilung der ROM.

## Cup-Zwischenstand und Wiedereinstieg in der Windows-Version

Die bisherige LAN-Zwischenanzeige sortierte allein nach Punkten. Jetzt verwenden Anzeige und Server dieselbe Reihenfolge. Ausgeschiedene folgen hinter den aktiven Fahrern. Bei gleicher Punktzahl entscheiden Siege und danach die Platzierung im letzten Rennen. Die Einzelspielerwertung bleibt separat.

Im Browsertest mit einem gezielt eingespeisten Zwischenstand folgt auf Platz 1 mit 36 Punkten zuerst der Sieger unter den drei punktgleichen Fahrern mit 30 Punkten. Danach stehen die beiden übrigen nach ihren letzten Plätzen 3 und 4. Der ausgeschiedene Fahrer mit 43 Punkten erscheint auf dem letzten Platz mit DNF. Auch die separate Solo-Reihenfolge blieb erhalten. Der Test lief in beiden Paketen mit der gebauten Version 1.23.0.0. Im laufenden GP wurden zuvor je 130 gemeinsame Zustände zweier Browser geprüft. Die maximale Positionsabweichung der ROM-Stichproben betrug 0,000177 bei 24 Classic-Proben und 0,000157 bei 25 Horizons-Proben.

Die 18 Tests in `node --test tests/kart95-cup-grid.mjs` prüfen zusätzlich die Zwischentabellen aller Läufe und den Sonderfall mit Ausfall. In `node --test tests/kart95-prediction.test.mjs` bestehen alle 13 Tests. Vier davon vergleichen bei gehaltener Drifttaste ab zwei Schritten vor dem Absetzen jeweils sieben Ausgangszustände mit bis zu sechs vorhergesagten Schritten auf Kurs 2 und 26 in beiden Richtungen. Auch nach wiederholten Abfragen und Zwischenbildern bleibt der empfangene Zustand unverändert.

`node --test tests/kart95-cup-runtime.mjs` startet für jeden Cup die Windows-Anwendung. Zwölf automatisch gesteuerte Teilnehmer und ein Zuschauer verbinden sich über WebSockets auf demselben Rechner. Der erste Classic-Cup läuft normal, der erste Horizons-Cup gespiegelt. Pro Strecke wird eine Runde bei 150 cc gefahren. Nur Sterne sind freigegeben. Nach jedem der vier Zwischenstände trennt der jeweilige Sieger kurz die Spielverbindung. Der Test prüft seine Rückkehr, Startaufstellung, Platzierung und Punkte sowie alte und doppelte Eingaben. Er vergleicht die Zustände pro Revision mit dem Zuschauer außerhalb der protokollierten Verbindungslücken.

Vor der Anzeigekorrektur stimmten 48.572 Vergleiche in Classic und 49.088 in Horizons. 59 und 57 Fahrer erreichten das Ziel. Der Vergleich der übertragenen Daten allein konnte den Sortierfehler in der Anzeige nicht erkennen. Die Fahrten verwenden zufällige Startwerte. Für den direkten Vergleich mit festen Startwerten dient der Test im simulierten Spielraum.

Nach der Korrektur stimmten alle 47.144 Vergleiche in Classic und 46.532 in Horizons. Alle acht Wiedereinstiege gelangen. 58 von 60 und 59 von 60 Starts endeten mit Zielzeit, die übrigen drei wurden bei Zeitablauf nach Fortschritt gewertet. Die lokalen Messdaten in `out/kart95-snes/cup-runtime.json` enthalten die jeweiligen SHA-256-Werte der Windows-Versionen. Offen bleiben insbesondere Verbindungen zwischen getrennten Rechnern und längere Ausfälle während der Fahrt.

## Grand Prix – Wandkontakt ohne Münzen und Panzer auf der Landung

Die beiden unterbrechungsgenauen Kontrollfahrten auf dem vierten Kurs wurden zur Korrektur verwendet. Sie sind jetzt Regressionstests. Die geänderte Aufzeichnung mit `build/kart95-snes.py --gp-coast-fast --gp-irq-check` speichert zusätzlich die Projektionen. Für Classic wurden die ersten vier Läufe erneut von der USA-ROM abgespielt.

In Classic war der erste abweichende Wert der Karosseriewinkel in Schritt 7593 mit −8206 statt −8142. Ein Kart ohne Münzen geriet während der Wandreaktion erneut in einen Kartkontakt. Die langsame Lenkung übernahm dabei eine Richtung, die in der ROM gesperrt blieb. Der Dreher löst die Wandreaktion nach acht Schritten ab und behält die Antriebskraft im ersten freien Schritt. Die falsche Kamerarichtung hatte zuvor einen Wechsel des hinteren Nachbarn ausgelöst. In Schritt 7604 stimmt nun auch der gespeicherte Nachbar mit Adresse $1300 und Entfernung 11. Die zuvor fehlende Bewegung in Schritt 7618 beträgt jetzt wie in der ROM −52 und −51 in den beiden Geschwindigkeitsregistern.

In Horizons wurde in Schritt 5158 beim Kontakt mit dem ruhenden Panzer auf der Rampenlandung die Lenkung zu früh gelöscht. Der Lenkwert 109 dreht das Kart noch um 13 Einheiten von −32644 auf −32631. Im Folgeschritt wird der Lenkwert null. Getrennt davon liest der Diagnosetest beim wiederholten Bild mit bereits zurückgesetztem $0E8C den folgenden Anzeigezähler für die KI. Das Spiel lädt keine Messdaten.

| Paket | Erster Positionsfehler KI vorher | Erster Positionsfehler Spieler vorher | Erster Rangfehler vorher | Schritte ohne diese Fehler nachher |
| --- | ---: | ---: | ---: | ---: |
| Classic | 7604 | 7619 | 7973 | 9434 |
| Horizons | 5184 | 5270 | 5290 | 7686 |

`node tests/kart95-gp-queue.mjs --irq-check` und `node tests/kart95-gp-queue.mjs --projection --irq` bestehen mit erfasstem Konsolentakt. In den sechs Fahrten stimmen alle 51.939 Schritte für Positionen, Ränge, Spielerwinkel und 21 KI-Steuerwerte. Die beiden Kontaktfenster prüfen zusätzlich die Bewegungsvektoren, Lenkwert und Neigung. Im freien Lauf der beiden Kontrollfahrten weichen die KI-Positionen weiterhin ab 3179 und 4470 ab, die Spielerpositionen ab 3870 und 4660. Die Ursache der früheren Abweichungen im freien Lauf bleibt offen. Der Diagnosevergleich liefert keine Abnahmequote für die KI.

Die 168 allgemeinen Tests bestanden. Mit `LANCADE_KART95_PACKS=app/kart95-packs` liefen die Tests kart95-traps, kart95-contacts, kart95-ramps und kart95-shell mit 328, 464, 15 und 40 Fahrten erfolgreich. Die neu gebaute Windows-Version 1.23.0.0 bestand den synchronisierten GP-Browsertest mit 127 gemeinsamen Zuständen in Classic und 128 in Horizons bei je 24 ROM-Stichproben.

## Freie GP-Fahrten mit neuen Gasphasen und Wiederholungen

Für die erste Rennserie beider Pakete mit `build/kart95-snes.py` die Optionen `--gp-coast-fast --gp-road-check` verwenden. Für Horizons wie zuvor `--patch` ergänzen. Dort eine weitere Serie mit `--gp-road-alt` statt `--gp-road-check` aufzeichnen. Die erste Serie verändert die Gasgrenzen um −12, +10, −8, +12 und +8. Sie ergab acht Versuche in Classic und fünf in Horizons, dort mit Ausscheiden im zweiten Rennen. Die zweite Horizons-Serie verändert die Gasgrenzen um −6, −6, +4, −4 und −4 bis zum ersten Fehlversuch. Sie erreichte in sechs Versuchen das Cup-Ende. Damit sind alle fünf Kurse des ersten Cups in beiden Paketen vertreten.

`node tests/kart95-gp-road.mjs` und derselbe Lauf mit `--mirror` prüfen 19 Rennen mit je fünf Runden und insgesamt 153.226 Schritten je Richtung. Vor jedem Rennen werden die Ausgangsaufstellung aus der getrennten Wertungsprüfung und der Zufallsstartwert gesetzt. Im Rennen werden nur Eingaben zugeführt. Jeder Schritt prüft alle acht Positionen, Ränge, Linienüberfahrten, Rundenzähler und die 21 KI-Steuerwerte. Die erste Runde umfasst auch die Startanfahrt. Der Test prüft die fünf Zwischenzeiten, die beste Runde und die Gesamtzeit separat. In der freien Wertung läuft die Simulation nach dem letzten aufgezeichneten Eingabeschritt ohne weitere Eingaben bis zum Rennende. Nach Abweichungen vor dem Ziel ist eine andere Endwertung möglich.

| Vergleich | Classic vorher | Classic jetzt | Horizons vorher | Horizons jetzt |
| --- | ---: | ---: | ---: | ---: |
| Runden ohne Abweichung im Feld | 4/40 | 19/40 | 41/55 | 41/55 |
| Durchgehend gleiche Feldwerte bis zum Spielerziel | 0/8 | 2/8 | 5/11 | 5/11 |
| Alle Spielerzeiten gleich | 1/8 | 3/8 | 6/11 | 6/11 |
| Freie Endplätze, Punkte, Tabelle und Versuche gleich | 1/8 | 3/8 | 7/11 | 7/11 |

Die Vorherwerte stammen aus der normalen Fahrtrichtung. Die Ergebnisberichte beider Richtungen sind nach der Korrektur identisch. Für die isolierte Wertungsprüfung erhalten die Funktionen `scoreHeat` und `nextGrid` die gemessenen Endplätze. In allen 19 Versuchen stimmen Punkte, Gesamtstand, Versuche und die geprüften Folgestarts. Die Prioritäten im Register $DA stimmen ebenfalls. Die isolierte Wertung garantiert keine korrekten Endplätze im freien Rennen.

- $81:EF17 vergibt die KI-Prioritäten ab dem zweiten Lauf nach der Cup-Tabelle und überspringt den Menschen. Eine Wiederholung ändert die Startplätze, behält aber die Prioritäten. Nach dem Wechsel zweier Rivalen trat der erste Steuerfehler zuvor bereits bei Schritt 4 auf.
- In Ghost Valley 1 gilt der Schutz des KI-Ausweichsprungs bis einschließlich des Landeschritts. Die Bergung beginnt in Schritt 4727 statt 4726. Beim erneuten Sturz von Gegner 6 bleibt der zuvor erreichte Bergungswinkel erhalten. Seine zweite Bergung dauert 199 statt 228 Schritte. Die Freigabe erfolgt bei 5988. Auch die Landung auf einem Rampenfeld bei 6163 löst keinen zusätzlichen Sprung aus. Beide geprüften Gegner stimmen bei Höhe und Dauer der Bergung mit der ROM überein.
- Im gespiegelten Horizons-Zusatzlauf wurde eine bereits in Konsolenkoordinaten vorliegende Spalte erneut gespiegelt. Nach Korrektur stimmt ab Schritt 2369 auch hier der Fahrstil. Beim vierten Versuch bleibt die Reihenfolge der beiden hinteren Gegner nach dem Ausrollen abweichend, obwohl die Positionen bis zum Spielerziel übereinstimmen.

Beide Gesamtprüfungen bleiben rot. Die Berichte liegen unter `out/kart95-snes/gp-road-before.json`, `gp-road-report.json` und `gp-road-mirror.json`. Für die geänderten Fälle gelten die Fahrten als Regressionstests. Das Ergebnis ist keine allgemeine KI-Abnahmequote. Die 168 allgemeinen Tests und die sechs bisherigen GP-Diagnosefahrten bestanden vor der abschließenden Spiegelkorrektur. Die danach gebaute Windows-Version 1.23.0.0 bestand beide synchronisierten GP-Browsertests mit 130 bzw. 129 gemeinsamen Zuständen.

## Wertungszeitpunkt und Rückstoß am Ufer

Die Aufzeichnung der drei Serien aus dem vorigen Abschnitt speichert jetzt auch die ersten 941 Anzeigeschritte nach der Spielerankunft. `node tests/kart95-gp-road.mjs --after-line` und der Zusatz `--mirror` vergleichen dazu die Bewegungen bis zum Ende der Simulation. Der erste Stillstand des Rennzählers $38 markiert in allen elf qualifizierten ROM-Fahrten die letzte beobachtete Rennreihenfolge vor der Ergebnisdarstellung. Alle elf Reihenfolgen stimmen mit dem späteren Ergebnis überein. In den acht Fahrten ohne Qualifikation läuft der Zähler über das Messfenster hinaus. Für sie ist der genaue Übergang noch offen.

Im Solo-GP bleibt die Rennbewegung nach dem Sieg 764 Schritte aktiv, auf anderen qualifizierten Plätzen 524. Das wurde in drei Siegen und acht weiteren Qualifikationen bei 50 cc beobachtet und für die übrigen Klassen als gemeinsame Regel übernommen. Der LAN-Zeitraum bleibt unverändert. Im vierten Versuch der alternativen Horizons-Serie tauschten zwei Gegner nach 531, 562, 574, 626 und 713 Schritten die Plätze 6 und 7. Die bisherige Simulation stoppte die Bewegung des Spielers nach 240 Schritten und fuhr mit Gegnern bis Schritt 1200 weiter. Der zusätzliche Platztausch nach Schritt 764 entfällt. Alle sieben qualifizierten freien Fahrten mit korrekten Spielerzeiten erreichen nun das gemessene Ende mit der richtigen Reihenfolge. Die Positionen beim Ausrollen sind teilweise noch verschieden. Beispielsweise weicht die X-Position des vierten Gegners im genannten Versuch nach 45 Schritten ab, die des Spielers nach 674.

In der zweiten Fahrt derselben Serie überquert ein Kart bei Wandrückstoß die Uferkante. Es behält unterhalb der Sprunggeschwindigkeit den Vektor (−228, 367) durch Schritt 534. Die Lenkung bleibt an die vorherige Eingabe gebunden. Beim Verlassen des Wassers während des nächsten Rückstoßes wirkt ab Schritt 607 der gespeicherte Lenkeinschlag. Der Winkel beträgt 7024 statt 7203. Die Sprunghöhe steigt ab Schritt 608 weiter. Beim ersten Antrieb an Land wird die Bewegungsrichtung aus dem Vektor neu bestimmt. Die ersten Positionsfehler verschoben sich von 532 über 613 und 629 bis zur vollständigen Übereinstimmung im Rennen. Der Test vergleicht den Vektor, den Winkel, die Lenkeinstellung und die Wasserhöhe in den Schritten 530 bis 629 für beide Richtungen.

Die beiden Änderungen wurden an der alternativen Horizons-Serie abgestimmt. Die zwei zuvor abweichenden Wiederholungen in der ersten Horizons-Serie stimmen ebenfalls bis zum Ziel. Über beide Pakete steigen die Runden ohne Abweichung von 60 auf 67 von 95, die durchgehend gleichen Rennen bis zum Spielerziel von 7 auf 10 und die korrekten Endwertungen von 10 auf 12 von 19. Normal und Mirror erzeugten identische Ergebnisberichte. Die sieben übrigen Läufe weichen bereits vor dem Ziel ab und bestehen die Gesamtprüfung weiterhin nicht.

Die 168 allgemeinen Tests, die Wasserfahrten, 464 Kontaktfahrten, 15 Rampenfahrten und je 16 Ausrollfahrten in beiden Richtungen bestanden. Die Windows-Version 1.23.0.0 mit SHA-256 `F23F76528C6DF7986F5071B43D24F2EDBE9F10181C2A8CCC732C9BD79113F80A` bestand beide synchronisierten GP-Browsertests mit 130 und 128 gemeinsamen Zuständen.

## Cup-Übergang, Startprojektion und Steinblöcke

Die Varianten von `tests/kart95-gp-road.mjs --after-line` mit und ohne `--mirror` verwenden dieselben drei Eingabeserien wie im vorigen Abschnitt. Für `--gp-road-alt` in Horizons zeichnet der Emulator jetzt zusätzlich den Kameraschwenk vor dem letzten Rennen sowie pro Fisch Position, Geschwindigkeit und Anker auf. Die Simulation bekommt keine Fischpositionen vorgegeben. Auch der Startwert des Zufallsgenerators für dieses Rennen wird direkt aus dem simulierten Ende des vorherigen Rennens übernommen. Die anderen Rennen beginnen weiterhin mit den einzeln erfassten Startwerten und der getrennt geprüften Aufstellung.

- Beim Überrollen eines kleinen Karts in Horizons blieb der Verweis auf einen früher berührten Steinblock erhalten. In Schritt 4983 verkürzte sich die Bodenphase von 48 auf 19. Der nächste Zufallswert wich bei 5068 ab. Die Kontaktbehandlung ersetzt den Verweis nun auch beim Überrollen. Höhe, Phase und aktive Wartezeit aller vier Blöcke stimmen von 4982 bis 6507. Der falsche Rückstoß in Schritt 6506 entfällt. Alle acht Positionen und Ränge stimmen bis zum Ziel.
- Aus der Startprojektion stammen zusätzliche Koordinaten für verdeckte Gegner mit 32 oder 36 Pixeln seitlichem Abstand. Auf dem letzten Classic-Kurs fehlte ab Schritt 528 das Ausweichmanöver des vierten Karts. Für diesen Lauf stimmen jetzt alle geprüften Feldwerte und die Endwertung.
- Die ROM wählt die Verzögerung bei $80:A74A mit drei Bits. Beim Loslassen des Gases nach einem Schub über die Geschwindigkeit 2047 greift wieder die erste Stufe. Bei Tempo 2117 beträgt die Kraft −3,5 statt −119,5. Im vierten Versuch auf dem vierten Classic-Kurs verschob sich der erste Spielerpositionsfehler von 2418 auf 6720. Ab 6578 weichen KI-Steuerwerte ab. Beim folgenden Feuerball unterscheidet sich die Position während des Tragens schon ab 6582.
- Für den letzten Horizons-Kurs ergab sich nach der vorherigen Wertung der Zufallszustand 36528. Nach 505 Schritten der Vorbereitung stimmt der Wert 46567 bei der Startaufstellung. Die ersten Positionen und Geschwindigkeiten aller vier Fische stimmen. Beim dritten Fisch unterscheidet sich in Schritt 749 die vertikale Bewegung auf der Karte. Bei 2972 stimmt die Sprungreihenfolge nicht mehr, bei 2988 der Zufallszustand. Die erste abweichende Spielerposition verschob sich von 2534 auf 3305. Die Weitergabe des Zufallszustands ist bisher für den 50-cc-Übergang mit Classic-Items in diesem Paket geprüft.

Die freien Wertungen verbessern sich von 12 auf 14 von 19, die fehlerfreien Feldvergleiche von 67 auf 77 von 95 Runden und von 10 auf 12 durchgehend gleichen Rennen bis zum Spielerziel. Die Berichte für beide Richtungen sind identisch. Vier Versuche auf dem vierten Classic-Kurs und das letzte Horizons-Rennen liefern noch andere Endwertungen. Beide Gesamtprüfungen bleiben rot. Die verwendeten Fahrten sind Regressionen.

168 allgemeine Tests und die sechs GP-Diagnosefahrten bestanden. Die gezielten Tests gp-blocks, fish, contacts, ramps und gp-coast bestanden ebenfalls. Die gebaute Windows-Version 1.23.0.0 mit SHA-256 `9610C16C2294782D0A16D85B9F16A16B579C43112088B1C3204CA62C07E88751` bestand die synchronisierten GP-Browsertests mit 127 gemeinsamen Zuständen in Classic und 130 in Horizons.

### Horizons – Fischsprünge und Rückstoß im Grand Prix

Die Messung mit `build/kart95-snes.py $rom --gp-coast-fast --gp-road-alt --patch $patch --fish-anchors` verwendet für die Registerprobe eine separate Emulatorinstanz. Die Referenzfahrt bleibt unverändert. Von 1.322 Proben erreichten 1.157 den Haltepunkt $80:E02E. Unterbrochene Proben werden ausgelassen. Die Registerdaten fließen nur in die Prüfung ein.

- In Schritt 749 liegt der dritte Fisch sichtbar 13 Pixel unter dem Zahlenwert seines Y-Ankers. Für den Absprung verwendet die Konsole die zweite Position mit einer Differenz von −33. Die Simulation führt die zweite Position relativ zum Anker mit und behält beim Sektorwechsel die Nachkommastellen.
- Nur beim Vorwärtswurf im ersten gegnerischen Slot wird die Reihenfolge der Fische aus der Projektion übernommen. Der abgelegte Gegenstand änderte vorher in Schritt 2972 die Zuordnung der Sprünge.
- Beim Treffer in Schritt 3304 liefert die Bewegungsrichtung vor dem Kontakt den Rückstoß (569, 248). Mit der Ausrichtung des Karts waren es (571, 243).

`node tests/kart95-gp-road.mjs --after-line` und die Variante mit `--mirror` bestätigen alle 1.157 geprüften Ankerdifferenzen und die Positionen, Geschwindigkeiten, Sprunghöhen und Sprunggeschwindigkeiten aller vier Fische sowie die Zufallsfolge über 6.955 Schritte. Die Berichte sind identisch. 15 statt 14 von 19 Endwertungen, 80 statt 77 von 95 Runden und 13 statt 12 komplette Fahrten bis zum Spielerziel stimmen in den geprüften Feldwerten. Beide Gesamtprüfungen bleiben wegen der vier Classic-Versuche 3 bis 6 rot. Der separate Test `node tests/kart95-gp-series.mjs --complete` weicht in beiden Paketen auf Kurs vier ab. Auf Kurs fünf gibt es dort keine Abweichung. Die korrigierte Horizons-Fahrt ist ein Regressionstest.

168 allgemeine Tests, fish, contacts, ramps, gp-coast und die beiden IRQ-Diagnoseläufe bestanden. Die gebaute Windows-Version 1.23.0.0 mit SHA-256 `8ABA7B3C7EFD48846DFE9624B2A9332A6AB929ABBD050527115E7DA4C5419FBE` bestand die GP-Browsertests mit 129 gemeinsamen Zuständen für Classic und 128 für Horizons.

### Classic – Unterbrechungen, Lava und wiederholter Kartkontakt

Für die vier Versuche auf dem vierten Kurs erfasst `build/kart95-snes.py $rom --gp-coast-fast --gp-road-check --gp-irq` den unterbrochenen Befehl in einem separaten Emulator. Die Register der Kontaktsperren können auch unabhängig mit `--gp-contact-locks` anstelle von `--gp-irq` aufgenommen werden. `node tests/kart95-gp-queue.mjs --road-irq` prüft Eingaben, Streckenkennung, Anzeigezähler und Unterbrechungen und schreibt `out/kart95-snes/gp-queue-road.json`. Nur der Diagnosemodus irq übernimmt die Konsolentakte und die daraus ermittelten ausgelassenen KI-Aufgaben. Im Spiel werden keine Aufzeichnungen geladen.

| Versuch | Schritte | Abgebrochene KI-Durchläufe | Zusätzliche Bildfelder | Erste Abweichung mit gemessenem Takt vor der Korrektur |
| --- | ---: | ---: | ---: | --- |
| 3 | 9.409 | 7 | 0 | KI-Antrieb 6237 |
| 4 | 9.608 | 7 | 1 | keine |
| 5 | 9.892 | 3 | 2 | Spielerwinkel 6047 |
| 6 | 8.587 | 0 | 1 | keine |

- In Versuch 3 fährt der Gegner den letzten Wandrückstoß in Schritt 6237 aus. In 6238 beginnt die Lavabergung. Beim Spieler kehrt der Wandtreffer die Y-Komponente um. Die Hubhöhe erreicht 7 nach 76 Schritten. Die bisherige Schätzung aus den gedämpften Geschwindigkeiten ergab 80. Die Unterscheidung nach Wandachse ist für die gemessenen Fälle belegt, der genaue ROM-Zweig bleibt offen.
- In Versuch 5 unterbricht der Wandkontakt die Abnahme von $5E. Der nächste Kartkontakt kommt bei 6047 statt 6045. Der Lenkeinschlag vor der Wand bleibt für den langsamen Dreher erhalten. Der Winkel beträgt −20357 und anschließend −20421. Erneute Kartkontakte lassen die noch ausstehenden acht Wandschritte bestehen. Ab 6077 zählen sie herunter, ab 6085 beschleunigen beide Karts. Die Prüfung umfasst beide Bewegungsvektoren, Neigung, Lenkwert und die Sperrzähler in 6040 bis 6086.

Mit gemessenen Unterbrechungen stimmen die geprüften Positionen, Ränge, Spielerwinkel und 21 KI-Steuerwerte über 37.496 Schritte. Die sechs bisherigen Diagnosefahrten bestehen ebenfalls. 16 der 17 beobachteten Abbrüche fallen in Schritte mit zwei gegnerischen Objekten. In insgesamt 8.201 Schritten waren zwei Objekte aktiv. Die Zahl der Objekte allein erklärt die Unterbrechung daher nicht. Im freien Lauf bleiben Normal und Mirror bei 15 von 19 Endwertungen und 80 von 95 Runden. Beide Gesamtprüfungen bleiben rot.

Die sechs Zeitfahrserien, 168 allgemeine Tests sowie contacts, ramps, gp-coast, gp-blocks und lava in beiden Lava-Richtungen bestanden. Windows konnte die bisherige EXE beim ersten Build nicht ersetzen. Ihre Prüfsumme blieb unverändert. Der Wiederholungsbuild lieferte Version 1.23.0.0 mit SHA-256 `BCA6EF1656819319B4BC776C5E6CC41A8119849FFC4E8379C71D023BD9AE0B73`. Die GP-Browsertests gegen diese EXE bestanden mit jeweils 129 gemeinsamen Zuständen in Classic und Horizons.

### Solo-Grand-Prix – Versuche nach verpasster Qualifikation

Gilt für einen Menschen und sieben KI-Karts mit Versuchszähler. Zuvor endete die Simulation nach 240 Schritten und der Server startete nach 6,5 Sekunden automatisch neu. Jetzt entscheidet eine neue Bestätigung über den Übergang. Der Server prüft Runde und Fahrer. Das Eingabefenster übersteht eine erneute Verbindung. Enter, ein neuer Druck auf Gas und der anklickbare Knopf lösen die Bestätigung aus. Die LANcade-Oberfläche verwendet dafür einen eigenen deutschen Dialog. Die Automatik sendet keine Bestätigung. Rennen mit mehreren Menschen behalten ihre bisherigen Regeln.

Die unveränderte USA-ROM und die mit dem BPS-Patch im Speicher erzeugte Kopie wurden mit `build/kart95-snes.py $rom --gp-coast-fast --gp-retry-clock` und separat mit `--gp-retry-control` gemessen, für Horizons jeweils mit `--patch $patch`. An der Ziellinie der vier Fehlversuche bei 150 cc wird der Zustand gesichert. Die Wiederholungen verändern nur die nachfolgenden Eingaben. Das Protokoll erfasst Änderungen des Versuchszählers $0154, der Rennuhr $0038 und der Platzierungen. Die Vergleichsreihe ohne alternative Eingaben muss mit den bestehenden vier Aufzeichnungen je Paket übereinstimmen.

| Ereignis | Classic | Horizons |
| --- | ---: | ---: |
| Früheste Bestätigung bei verbleibendem Versuch | 492 | 492 |
| Abbuchung bei verbleibendem Versuch | Bei Bestätigung | Bei Bestätigung |
| Erstes stehendes Bildfeld ab Bestätigung | +72 | +72 |
| Zurücksetzen der Rennuhr ab erstem stehenden Bildfeld | +32 | +42 |
| Letzten Versuch automatisch abbuchen | 264 | 264 |
| Früheste Bestätigung nach Ausscheiden | 565 | 565 |
| Erstes stehendes Bildfeld nach letzter Bestätigung | +42 | +42 |

Gezählt wird ab dem Überqueren der Ziellinie bei Alter null. Die Simulation endet mit dem letzten laufenden Schritt. Das folgende eingefrorene Bildfeld wiederholt diesen Schritt. Die Verzögerung bis zum Neustart beträgt ab diesem Simulationsende deshalb 33 beziehungsweise 43 Felder. Nach endgültigem Ausscheiden übernimmt die LANcade-Ergebnisanzeige.

`node tests/kart95-gp-retries.mjs --retry-clock --retry-control` prüft je Paket 34 einzelne B-Eingaben an den Grenzen und 16 Verläufe mit wiederholtem Start, wiederholtem B, gehaltenem B und ohne Eingabe. In 2.400 Feldern lösen gehaltenes B und Warten keinen Übergang aus. Bei den separaten Kontrollfällen werden einzelne Start-Eingaben nach 473, 512 und 701 Schritten bei verbleibenden Versuchen sowie 612 und 837 beim Ausscheiden verwendet. Der vollständige Verlauf der Abbuchung und das erste stehende Bildfeld stimmen in 11 von 11 Kontrollfällen pro Paket. Diese Fälle prüfen den Übergang, nicht das vorangehende Rennen.

160 allgemeine Tests und 14 Prüfungen der Wiederholungen und Übergänge bestanden. Die Serverläufe prüfen auch eine zu frühe Bestätigung, eine veraltete Rundennummer, den Wechsel der Verbindung, Nachrichten der alten Verbindung, doppelte Eingaben und das Verlassen während des Dialogs. Der Browsertest speist nach dem echten GP-Lauf einen lokalen Abfragezustand ein und prüft Enter, Tastenwiederholung und Klick. Die Windows-Version 1.23.0.0 mit SHA-256 `EC08F80922CBFC4E7E15EBEB410E95CA778F88AC90E39DB4BA5BFABD568A399B` bestand beide Browsertests mit 127 gemeinsamen Zuständen in Classic und 129 in Horizons.

Die fünf verpassten Qualifikationen in den beiden Horizons-Serien mit korrekten Zielzeiten laufen mit dem ersten Start-Tastendruck bei Alter 961 jetzt bis 1032 beziehungsweise beim letzten Versuch bis 1002. Die geprüften Ränge stimmen auch während der verlängerten Fahrt bis zum Ende der Aufzeichnung bei 941. Die freien Endwertungen bleiben bei 15 von 19 in Normal und Mirror. Die vier abweichenden Classic-Fahrten bleiben offen.

## Rückansicht und zweiter Wandkontakt

Die freie Simulation schätzt die zusätzliche Bilddauer auf Burgkursen beim Wechsel zur Rückansicht aus der Projektion des Feldes, der Geschossbelegung und den anstehenden KI-Aufgaben. Diese Näherung ersetzt keine zyklengenaue SNES-Messung. Im Classic-Versuch check 6 erkennt sie das Zusatzfeld bei Schritt 6578. Zuvor wich die Spielerposition ab 6720 und der Rang ab 6813 ab. Nun stimmen Zielzeit und Ergebnis. Die Wiederholung prüft das Ereignis ohne eingespeiste Interrupts.

Bei einer zweiten Wandberührung ersetzt ein seitlicher Abpraller den vorherigen Wandtimer. Die verbleibende Sperre einer Drehung bleibt erhalten. Bei Horizons validation stimmen in Schritt 6171 die Vektorkomponenten 452 und 160 und der Lenkwert 2301 statt zuvor 475, 36 und 2453. Der ältere Classic-Test prüft die Freigabe nach der Drehung bis Schritt 7622.

Mit node tests/kart95-gp-road.mjs --after-line und zusätzlich --mirror stimmen je Richtung 16 statt 15 von 19 Endwertungen und Zielzeiten, 82 statt 80 von 95 Runden und 14 statt 13 komplette Feldverläufe bis zum Spielerziel. Die Gesamtprüfung schlägt weiterhin bei Classic check 3, 4 und 5 fehl. Die KI-Steuerung weicht zuerst bei Schritt 3110, 5105 und 2813 ab. Die gesonderte Auswertung mit vorgegebenem Zieleinlauf besteht für alle 19 Fälle.

Die Diagnose mit node tests/kart95-gp-queue.mjs und jeweils --irq --projection, --irq-check, --road-irq, --validation, --reserve oder --reserve2 trennt gemessene Unterbrechungen vom freien Lauf. Von sechs zusätzlichen Aufnahmen wiederholt Classic reserve2 die Eingaben von complete. Die übrigen fünf enthalten drei mit gemessenem Takt bestandene Verläufe. In Classic reserve weicht der Fahrer bei 8277 nach einem Blockkontakt ab. In Horizons reserve2 weichen KI-Register bei 3903 ab. Die zur Abstimmung verwendeten Aufnahmen gelten künftig als Regressionstests.

170 automatisierte Tests sowie die Einzelprüfungen für Blöcke, Kontakte, Rampen, Ausrollen und Lava bestanden. Die Windows-Runtime 1.23.0.0 mit SHA256 C7918893F9ED442355D262CA99D8E4F7766A38088DD8EB566DD956C29CCEEAC8 bestand die kurzen synchronisierten Grand-Prix-Läufe für Classic und Horizons. Das ist eine Teilprüfung des LAN-Betriebs.

## Reihenfolge der Stampfblöcke in der Rückansicht

Classic reserve ist jetzt ein Regressionstest. Im Schritt 7294 bekamen die Plätze 1 und 2 zuvor 23 und 133 Schritte Wartezeit. Die ROM verteilt die Werte in der Reihenfolge der unteren Objektliste ab $C4, also hier 133 und 23. Der falsche Bodenkontakt führte ab 8277 zu einer abweichenden Fahrerposition und ab 8328 zu einer anderen Platzierung. Im freien Lauf stimmen jetzt alle 9.690 Positionen mit maximaler Abweichung null. Auch die KI-Positionen und Platzierungen haben in diesem Versuch keine erfasste Abweichung.

Die Streckentabellen enthalten direkt hinter den vorderen Zonengrenzen die Grenzen der Rückansicht. Die Simulation projiziert deren vier Anker unabhängig vom vorderen Bild und tauscht pro Schritt höchstens ein benachbartes Paar. Die Zufallszahlen entstehen weiterhin in der Simulation.

Für die Vergleichsdaten build/kart95-snes.py mit der USA-ROM und den Optionen --gp-coast-fast --gp-irq-reserve einmal ohne und einmal mit --gp-block-order ausführen. Für Horizons jeweils --patch mit dem BPS-Pfad ergänzen. Der Befehl node tests/kart95-gp-queue.mjs --reserve --block-order vergleicht Eingaben, die vollständige Classic-Reihenfolge, Blockphasen und aktive Wartezeiten. Der vorherige Nachweis für die 19 Hauptfahrten bleibt separat bei 16 passenden Endwertungen je Richtung.

Beim Rückwechsel zur Karte kann das SNES die Reihenfolge noch weiter verändern. Erste Abweichung der Liste bei Classic check in Schritt 3777 und Horizons reserve in Schritt 1697. Die zusätzliche Horizons-Diagnose reserve2 weicht weiterhin beim KI-Register ab Schritt 3903 ab. Diese Fälle sind offen.

Die 170 automatisierten Tests und die Prüfungen für Blöcke, Kontakte, Rampen, Ausrollen und Lava bestanden. Die neue Windows-Runtime 1.23.0.0 mit SHA256 B6FFD23B4A17998B3FFE27227D652D53AE0EB2F22B104BB4F12E4B1F0CB6ECB1 bestand die synchronisierten Kurzläufe für Classic und Horizons.

## Rückkehr zur Karte und Rampen nach Panzertreffern

Die ROM hinterlegt im unteren Objektplatz bei Offset $0E die projizierte Größe. Beim Rückwechsel zur Karte ersetzen die Kartenwerte die Tiefenwerte der Rückansicht. Die Liste sortiert mit diesen gespeicherten Werten pro Schritt höchstens ein Paar weiter. In Horizons reserve stehen bei Schritt 1696 die Werte 11, 11, 11 und 10. Darauf folgen die Reihenfolgen 1302, 1032 und 1023. Die zweite Änderung übernimmt die neue Ankergruppe am Ende gerader Schritte nach der Bewegung.

Die Reihenfolge stimmt in elf verschiedenen Eingabefolgen über 93.609 Schritte. Davon entfallen 34.819 auf die vier separat geprüften Folgen complete und control beider Pakete. Classic reserve2 ist als Wiederholung von complete abgezogen. Diese Prüfung verwendet die gemessenen Unterbrechungen. Classic reserve besteht zusätzlich im freien Lauf. Die ROM-Vergleiche laufen mit node tests/kart95-gp-queue.mjs --block-order und jeweils einer der Optionen --irq, --irq-check, --validation, --reserve und --reserve2. Die zugehörigen separaten Aufzeichnungen entstehen mit build/kart95-snes.py und --gp-coast-fast --gp-block-order sowie --gp-complete, --gp-castle-control, --gp-irq-check, --gp-irq-validation, --gp-irq-reserve oder --gp-irq-reserve2. Die Messung der Unterbrechungen erfolgt separat ohne --gp-block-order und mit --gp-irq. Horizons benötigt zusätzlich --patch und den BPS-Pfad.

In der Messung am Sprungbefehl $80:AD73 enthält X den Funktionsindex. Der vor dem Sprung auf dem Stapel gesicherte Wert identifiziert das Kart. Nach erneuter Aufzeichnung entfällt die Abweichung im Horizons-Lauf reserve2 bei 3903. Der verbliebene Positionsfehler ab 7434 entstand auf der Rampe. Während der Erholung nach einem Panzertreffer bleibt die ausstehende Beschleunigung 4 bis einschließlich 7432 erhalten. Jetzt beträgt der X-Vektor ab 7433 wie auf dem SNES −830 statt −826. Im Diagnosemodus stimmen die Fahrerpositionen für alle 7.782 Schritte. Der freie Verlauf weicht weiterhin ab.

Die vier Classic-Diagnosen mit --road-irq bestehen. Im freien Lauf mit --after-line bleiben 16 von 19 Endwertungen und 82 von 95 Runden je Richtung exakt. Check 3, 4 und 5 bleiben offen. Die 170 automatisierten Tests und die Prüfungen für Blöcke, Kontakte, Rampen, Ausrollen und Lava bestanden. Die Windows-Runtime 1.23.0.0 mit SHA256 6C6B7EC146E161F1B0AB4302A5E8E2AD35814F3CAA11FF06A5EA2D9DDFFE2CE7 bestand die synchronisierten Kurzläufe beider Pakete.

## Doppelte Geschosse und Abzweigungen vor dem Treffer

Im fünften Wiederholungsversuch der Classic-Prüfserie (check 5) setzt die KI bei der Drehung nach einem Treffer einzelne Lenk- und Beschleunigungsaufgaben aus. Die Schätzung verwendet den Abstand zum nächsten Kart, die sichtbaren Geschosse und die Größen und Anzahl der Objekte in Vorder- und Rückansicht. Sie ist eine Näherung für die zusätzliche Rechenzeit auf der Konsole. Die Simulation liest weder Messdateien noch Streckennummern oder vorgegebene Unterbrechungszeitpunkte.

Zuvor wichen die erste KI-Entscheidung ab 2813, die erste Gegnerposition ab 2815 und die Spielerposition ab 3975 ab. Jetzt stimmen die beiden Zusatzfelder 2827 und 2831 und der freie Verlauf über 9.892 Schritte bis zum Ziel. Die Ergebnisfolge 68753421 stimmt in Normal und Mirror. Mit node tests/kart95-gp-road.mjs --after-line und zusätzlich --mirror ergeben sich je Richtung 17 statt 16 exakte Zielzeiten und Endwertungen, 86 statt 82 exakte Runden und 15 statt 14 vollständig übereinstimmende Feldverläufe bis ins Ziel. Die Hauptprüfung bleibt bei Classic check 3 und 4 offen. Zwei weitere Verläufe haben trotz korrektem Ergebnis einzelne KI-Abweichungen.

Für die Abzweigungen build/kart95-snes.py mit der USA-ROM und --gp-coast-fast --gp-road-check --gp-load-check ausführen. Die Messung stellt den Konsolenzustand unmittelbar vor Schritt 2740 wieder her und variiert ausschließlich den Controller. Der freie Nachlauf im Spiel beginnt jeweils vor dem Start mit denselben Eingaben. Die zwölf Varianten teilen den Anfang und testen je 150 Schritte nach der Verzweigung. Sie zählen nicht als zwölf zusätzliche Rennen.

- node tests/kart95-gp-queue.mjs --load-check prüft sechs Fälle der Abstimmung. Bei tight korrigiert die auf den DSP-Winkel gerundete Bewegungsrichtung nach einem Treffer in der Luft den Vektor bei 2803 von −58/−648 auf −48/−649. Bei wide begann der Wandabpraller zuvor schon vor der Landung. Nun folgt die Reflexion beim Wechsel der Wandkachel und die Bewegung läuft bei Eintritt in die Lava acht Schritte weiter. Alle sechs Spielerpositionen stimmen über die gesamten Vergleichsfenster. Die KI weicht in left, right und tight ab.
- node tests/kart95-gp-queue.mjs --load-verify prüft sechs weitere Eingabefolgen mit zwei, sechs und zehn Lenkfeldern in jeder Richtung. Auch hier stimmen alle Spielerpositionen. Bei BL2 und BL6 wird ein zusätzliches Bildfeld zu viel geschätzt. Bei BR2 weicht die Gegnerposition trotz passender Bildanzahl ab. Beide Prüfungen schlagen bei der gemeinsamen Abnahme des Feldes weiterhin fehl.

Die sechs Diagnosereihen mit gemessenen Konsolenunterbrechungen, die 170 automatisierten Tests und die Einzelprüfungen für Blöcke, Kontakte, Rampen, Ausrollen und Lava bestanden. Die Windows-Runtime 1.23.0.0 mit SHA256 0F86A1E8D965380893B98A59169FAC6FFF67150F9BBFD334175F1140BAF1CD89 bestand die synchronisierten Kurzläufe beider Pakete.

## Volle Rückansicht beim Überholen

Im Classic-Versuch check 4 trafen der schnelle Kameraschwenk nach dem Treffer, zwei Geschosse, ein überholendes Kart und zwei Gruppen von Stampfblöcken zusammen. Die Simulation schätzt anhand der projizierten Größen und der verfügbaren Spriteplätze, ob die ungerade KI-Gruppe nur teilweise zum Zug kommt. Sie unterscheidet den Eintritt in eine überfüllte Ansicht von den folgenden Schritten und berücksichtigt die verzögerte Anzeige bei Überschreitung des gesamten Budgets.

Vorher wichen KI-Steuerung ab 5105, Gegnerposition ab 5110 und Spielerposition ab 5299 ab. Die freie Fahrt stimmt nun bis zum Ziel über 9.608 Schritte einschließlich des Zusatzfeldes 5108 und der Wertung 58763421. Mit node tests/kart95-gp-road.mjs --after-line und zusätzlich --mirror stimmen je Richtung 18 statt 17 von 19 Endwertungen und Zielzeiten, 89 statt 86 von 95 Runden sowie 16 statt 15 Feldverläufe bis zum Ziel. Die Gesamtprüfung schlägt bei Classic check 3 weiterhin fehl.

Für die zwölf Varianten zuerst die Hauptserie mit --gp-coast-fast --gp-road-check aufzeichnen. Dann build/kart95-snes.py mit derselben USA-ROM sowie --gp-coast-fast --gp-road-check --gp-crowd-check aufrufen. Nach dem gemeinsamen Start bis Schritt 5019 werden die nächsten 190 Schritte mit unterschiedlichen Lenkeingaben und Gas geprüft. Die Basisfahrt muss einschließlich aller gemessenen Register mit dem ursprünglichen Ausschnitt übereinstimmen. node tests/kart95-gp-queue.mjs --crowd-check und --crowd-verify prüfen je sechs Eingabefolgen. In allen zwölf stimmen die Spielerpositionen, in sechs auch das Feld und die Anzeigeunterbrechungen. Abweichungen bleiben bei right, wide, tight, BR2, BR6 und BR10. Die Varianten dienten zur Abstimmung und zählen als Regressionstests. Auch die älteren Prüfungen --load-check und --load-verify bleiben wegen der sechs bereits dokumentierten Gegnerabweichungen rot.

Mit node tests/kart95-gp-queue.mjs --road-irq --sensitivity lässt sich in der Diagnose jeweils eine gemessene Unterbrechung auslassen. Die normale Simulation bleibt dabei aktiv. In Classic check 3 führt das Auslassen bei 3110, 3123, 3214, 3691 oder 3951 jeweils zu Platz acht statt fünf beim Zieleinlauf. Bei 3115 und 3953 bleibt die Reihenfolge unverändert. Die Zeitpunkte dienen nur zur Auswertung und sind keine Vorgabe für die Simulation.

Alle sechs Diagnosereihen mit gemessenen Unterbrechungen, die 170 automatisierten Tests und die Einzelprüfungen für Blöcke, Kontakte, Rampen, Ausrollen und Lava bestanden. Die Windows-Runtime 1.23.0.0 mit SHA256 8CC8BADFF28B13F7316EE919744C7703B1EF37FA1E30958A3DAC2EDEFC3F5AC2 bestand die synchronisierten Kurzläufe beider Pakete.

## Eigene Cup-Fortsetzung und gleichzeitige Landungen

Im Classic-Versuch check 3 fielen die zeitkritischen KI-Aufgaben mit mehreren Sprüngen, Landungen, dem Wechsel zur Karte und dem Eintritt einer vollständigen Blockgruppe ins Bild zusammen. Die Schätzung in dualViewLoad verwendet die Bewegungen der Karts, den Stand der beiden Geschosse und die Projektionen. Sie arbeitet ohne geladene Messfahrten. Die Annäherung an die Konsolenlaufzeit ist weiterhin ungenau, wie die zusätzlichen Eingabefolgen zeigen.

Vorher wichen KI-Steuerung ab Schritt 3110, Gegnerposition ab 3125, Durchfahrt ab 3388 und Fahrerposition ab 4045 ab. Jetzt stimmen alle 9.409 Schritte bis ins Ziel. Der Fahrer wird Fünfter statt Achter. Das Ergebnis 58763421 stimmt in Normal und Mirror.

### Hauptserie

node tests/kart95-gp-road.mjs --after-line sowie derselbe Aufruf mit --mirror übernehmen nun Punkte, verbleibende Versuche, Startaufstellung und Prioritäten aus den simulierten Ergebnissen. Die separate Prüfung der ROM-Ergebnisliste beeinflusst die Fortsetzung nicht. Weiterhin werden die aufgezeichneten Eingaben und die Anfangsbedingungen pro Rennen verwendet. Die Prüfung umfasst drei Serien im ersten Cup, davon eine in Classic und zwei in Horizons. Spiegelung prüft die Symmetrie mit vertauschten Lenkeingaben.

- Je Richtung bestehen 19 von 19 Endwertungen und Zielzeiten statt 18 von 19. Rundenzähler und Platzierungen sowie die Spielerposition stimmen über alle 153.226 Schritte bis zum jeweiligen Spielerziel.
- Bei Einbeziehung der Gegnerpositionen und Steuerregister stimmen 17 statt 16 komplette Verläufe und 93 statt 89 Runden. Der vollständige Test bleibt wegen der zwei folgenden Fälle rot. Die JSON-Berichte gp-road-report.json und gp-road-mirror.json unter out/kart95-snes sind inhaltlich identisch. Das Feld position enthält pro Kart den mittleren und maximalen euklidischen Abstand in Kartenpixeln sowie erste Abweichung, Anzahl abweichender Schritte und Zeitpunkt des Maximums.
- Classic check 0 weicht bei der Steuerung ab 4746 und bei der Position ab 4748 ab. Kartindex 3 hat in 829 Schritten abweichende Koordinaten, im Mittel über den Lauf 0,0308 und maximal 0,6176 Pixel bei 5236.
- Horizons alt 2 weicht bei der Steuerung ab 9034 und bei der Position ab 9036 ab. Die Indizes 4 bis 7 haben mittlere Fehler von 0,0015, 0,0564, 0,1143 und 0,0673 Pixeln sowie Maxima von 2,4376, 6,8443, 8,4371 und 2,5357 Pixeln. Das größte Maximum tritt bei 9312 auf.

### Zusätzliche Eingaben

Nach der Hauptserie erzeugt build/kart95-snes.py mit der USA-ROM und --gp-coast-fast --gp-road-check --gp-queue-check zwölf Abzweigungen ab Schritt 3054. Die nächsten 186 Schritte variieren Gas und Lenkung. node tests/kart95-gp-queue.mjs --queue-check und --queue-verify vergleichen je sechs Fälle. Die Basis stimmt mit der entsprechenden Hauptfahrt überein und zählt nicht als zusätzlicher unabhängiger Erfolg. Alle zwölf Spielerpositionen stimmen über das Vergleichsfenster. Nur base und BL10 bestehen auch den strengen Gegnervergleich. Die zusätzlichen Prüfungen --crowd-check, --crowd-verify, --load-check und --load-verify behalten jeweils drei offene Gegnerverläufe. Diese Ergebnisse lassen keine allgemeine Freigabe für die KI zu.

Alle sechs Diagnosereihen mit gemessenen Konsolenunterbrechungen, die 170 automatisierten Tests und die Einzelprüfungen für Blöcke, Kontakte, Rampen, Ausrollen und Lava bestanden. Die Windows-Runtime 1.23.0.0 mit SHA256 C8CB54E56DAB82E1BCBEB33A491508CA5365B21EB0733A3D28A446B22D98C98E bestand beide synchronisierten Kurzläufe.

### Zwölf Fahrer und ein Zuschauer nach dem Start

`node --test tests/kart95-network.test.mjs` bestand in allen 24 Fällen. Auf Strecke 0 und 24 vergleichen zwölf lokale WebSocket-Clients und ein Zuschauer nach Wiederverbindung und Countdown zusätzlich über mindestens 90 Simulationsschritte die Reihenfolge und den vollständigen Inhalt aller empfangenen Zustände je Revision. Alle zwölf Gasbefehle wurden bestätigt. Hinterher gesendete ältere Driftbefehle übernahmen weder die Sequenznummer noch das gehaltene Driftbit. Das Verfahren prüft den Datenempfang. Die lokale Vorhersage nach der Korrektur im Browser und die Übertragung zwischen getrennten Geräten bleiben gesondert zu prüfen.

### Bestätigte Browserzustände nach verzögerter Zustellung

N02 und N04. Windows 1.23.0.0, EXE SHA256 FCA6C1D2B06F118B94EAAE6104BF81972F32EEA7E4F62C5ECDD6E27001645042. Aufruf mit `KART_SYNC=1`, `KART_CONTACT=1`, `KART_GP=1`, `KART_FAST=1` und jeweils `KART_WORLD=classic` und `KART_WORLD=horizons` über `node tests/kart95-browser.cjs runtime/LANcade.exe`. Zwei lokale Chrome-Clients mit sechs CPU-Fahrern bei 150 cc. Der Test ergänzt im Browser einen Messpunkt nach der Spielervorhersage im ausgelieferten Modul prediction.js. Er vergleicht den vollständigen aktuellen und vorherigen Serverzustand der tatsächlich gezeichneten Revisionen bis Schritt 80 mit den aufgezeichneten Nachrichten. Er verlangt keine gleiche Kameraperspektive oder identische lokale Zwischenbilder.

Im ersten Lauf ohne künstliche Verzögerung je 25 gemeinsam dargestellte Revisionen ohne Abweichung. Der reproduzierbare Test hält jetzt beim Gast Meldungen ab Schritt 18 bis zur ersten Meldung ab Schritt 33 zurück und stellt sie in Reihenfolge zu. Beide Gäste erreichten die Grenze von sechs vorhergesagten Schritten und kehrten anschließend unter diese Grenze zurück. 21 gemeinsame Revisionen in Classic und 20 in Horizons, keine Abweichung der bestätigten Zustände. Der begleitende ROM-Vergleich am Start ergab in beiden Paketen maximal 0,000177 Kartenpixel Abstand. Das prüft einen lokalen Zustellstau beim Start. Kontakte, Itemwechsel und zerstörte Blöcke während des Staus sowie getrennte Rechner bleiben offen.

### Verzögerte und doppelte Zustände beim Treffer

N02 und N04. Gleiche EXE wie im vorigen Abschnitt. `node tests/kart95-browser.cjs runtime/LANcade.exe` mit `KART_SYNC=1` für `KART_WORLD=classic` und `KART_WORLD=horizons`. Je Szenario einen neuen Prozess mit den folgenden zusätzlichen Variablen verwenden. Die Zustellung an den Gast stockt ab dem ersten betroffenen Zustand für 15 Simulationsschritte. Dann erhält er die gepufferten Nachrichten jeweils doppelt und anschließend die älteste erneut. Die Messung erfolgt im Testbrowser vor der Übergabe an die Spielsteuerung und in der Vorhersage. Die Serververbindung selbst läuft ungebremst weiter.

| Szenario | Variablen | Erster verzögerter Schritt Classic / Horizons | Gemeinsam gerenderte Revisionen Classic / Horizons |
| --- | --- | --- | --- |
| Kartkontakt | `KART_CONTACT=1` | 116 / 116 | 45 / 47 |
| Sternangriff | `KART_ARENA=1 KART_STAR=1` | 157 / 154 | 184 / 181 |
| GP-Start | `KART_CONTACT=1 KART_GP=1 KART_FAST=1` | 19 / 18 | 19 / 20 |

In jedem der sechs Läufe wurden die fünf Revisionen innerhalb der Verzögerung genau einmal übernommen. Die Vorhersage erreichte sechs Schritte und fiel nach der Korrektur wieder darunter. Keine Abweichung in den 496 gemeinsam gerenderten Revisionen beim Vergleich der bestätigten Zustände. Die Anzahl hängt von Browserlast und Bildrate ab. Die Kontaktprüfung verfolgt Rückstoß, Münzverlust bis auf zwei Münzen und Erholung. Der Sternangriff ergab einen Treffer, eine Drehung des Gegners und die Rückkehr zur Arenamusik nach Ablauf. Der GP-Abgleich erreichte in beiden Paketen maximal 0,000177 Kartenpixel Abstand zur ROM. Die 13 Tests aus `tests/kart95-prediction.test.mjs` bestanden ebenfalls.

Weiter offen sind unter anderem Bergung und zerstörte Blöcke während einer Verzögerung, getrennte Rechner und die Prüfung weiterer Itemtypen. Die Messung der akzeptierten Revisionen erfasst keine einzelnen Audioeffekte innerhalb eines angenommenen Zustands.

### Randblöcke und gleichzeitige Bergung bei verzögerter Zustellung

`KART_SYNC_LIFT=1`, `KART_CONTACT=1`, `KART_SYNC=1`, jeweils `KART_WORLD=classic` und `KART_WORLD=horizons`. Aufruf `node tests/kart95-browser.cjs runtime/LANcade.exe`. Zwei lokale Chrome-Clients fahren in der Windows-Version 1.23.0.0 bei 100 cc mit automatischem Gas geradeaus. Gastnachrichten werden beim ersten Blockbruch, beim Fall und kurz vor der Freigabe um jeweils mindestens 15 Simulationsschritte verzögert, doppelt zugestellt und die älteste Nachricht erneut gesendet. Der Browser muss jede Revision der drei Gruppen genau einmal annehmen, bei jeder Verzögerung die Vorhersage auf sechs Schritte begrenzen und anschließend wieder zum Server aufschließen.

Die Prüfung vergleicht pro gerenderter Revision den aktuellen und vorherigen bestätigten Zustand mit der Übertragung, zusätzlich die Blockliste, die Bruchstufen und die Kollisionsfläche in der Mitte jeder veränderten Kachel. Beim Absetzen prüft sie auf beiden Clients den Zeichenvorgang für Lakitu und die Schnur am eigenen Kart innerhalb des Bildes. Anschließend fahren beide Karts mit Schutzzeit weiter. Die Gastbilder zeigen zwei Bergungen gleichzeitig.

| Strecke | Blocknummern auf Stufe 4 | Verzögerungen in Rennschritten | Gemeinsam gerenderte Revisionen | Beide wieder über Geschwindigkeit 1 |
| --- | --- | --- | --- | --- |
| [Ghost Valley 1](../shots/kart95-classic-sync-lift.png) | 503–506 | 272–289, 330–347, 611–626 | 190 | 643 |
| [Frigid Mine 3](../shots/kart95-horizons-sync-lift.png) | 4–7 | 192–207, 246–263, 491–508 | 151 | 514 |

Alle sechs Gruppen mit je sechs Revisionen bestanden. Keine Abweichung bei den 341 gemeinsamen Revisionen. Aufnahme bei höchstens 16 verbleibenden Bergungsschritten des Gasts, da bei 40 Schritten die Wolke noch außerhalb des Bilds lag. Beide Bilder wurden gesichtet. Kein direkter ROM-Bildvergleich in diesem Netzwerktest. EXE SHA256 FCA6C1D2B06F118B94EAAE6104BF81972F32EEA7E4F62C5ECDD6E27001645042.

### Weitere Grand-Prix-Serien und Haftung nach Belagwechsel

`build/kart95-snes.py` mit der USA-ROM, `--gp-coast-fast --gp-road-check --cup-index 1` sowie Index 2. Beide Aufrufe zusätzlich mit `--patch` und dem Horizons-BPS. Die Namen der Aufzeichnungen beginnen mit gp-road-cup1 und gp-road-cup2. Die Eingaben entstehen ausschließlich per Controller. Der Fahrer scheidet in den vier Serien nach Verbrauch seiner Versuche aus. Die 19 Versuche auf sieben Strecken mit 184.430 Schritten sind damit keine vier durchgespielten Cups. Mehrere Wiederholungen haben übereinstimmende Eingaben.

`node tests/kart95-gp-cups.mjs` und zusätzlich `--mirror`. Der isolierte Test gibt die ROM-Zielreihenfolge an scoreHeat und prüft kumulierte Punkte, Cup-Reihenfolge, Restversuche und Folgeaufstellung samt KI-Prioritäten. 19 von 19 je Richtung bestanden. Getrennt davon startet jede Simulation mit der zugehörigen Aufstellung und dem gemessenen Startwert des Zufallsgenerators. Danach werden nur die Pad-Eingaben übertragen. Die Spiegelung ist eine abgeleitete Kontrolle. Der Vergleich der Rundenübertritte und Platzierungen aller Karts, der Spielerzeiten und des Endergebnisses besteht in fünf von 19 Fällen statt vier. 14 Versuche bleiben rot. Die Auswertung dieser Fehler muss am ersten abweichenden Fahrzustand ansetzen.

Auf Koopa Beach 1 fiel die Kraft in Schritt 120 bei Geschwindigkeit 784 während des Haftungsaufbaus von 0,5 auf −1,5. Die ROM hält 0,5. Die Geschwindigkeitsbegrenzung greift nun bei laufender Schlupfrückführung später. Vergleich der Spielerposition in Kartenpixeln über den gesamten Lauf, einschließlich der Folgefehler bei unveränderten Eingaben. Negative Kartenkoordinaten sind vor dem Vergleich vorzeichenrichtig umgerechnet.

| Strecke und Versuch ab 0 | Erster Fehler vorher / nachher | Mittel vorher / nachher | Maximum vorher / nachher |
| --- | --- | --- | --- |
| Koopa Beach 1, 0 | 122 / keiner | 407,126 / 0 | 936,554 / 0 |
| Evening Isles 2, 1 | 126 / 745 | 493,164 / 479,657 | 1094,556 / 1126,541 |
| Evening Isles 2, 2 | 415 / 509 | 516,581 / 463,257 | 1158,133 / 997,396 |
| Evening Isles 2, 3 | 415 / 509 | 442,383 / 452,901 | 1062,865 / 965,643 |
| Evening Isles 2, 4 | 415 / 509 | 419,135 / 503,164 | 931,359 / 1158,874 |

In Evening Isles 2 bleibt die spätere Fahrt abweichend, teils mit größerem mittlerem Abstand. Auf Koopa Beach 1 stimmen alle 5.255 Spielerpositionen. Gegner 7 weicht ab Schritt 4.295 ab. Rohberichte gp-road-cups-before.json, gp-road-cups.json und gp-road-cups-mirror.json unter out/kart95-snes. Der bisherige erste Cup behält 19 korrekte Wertungen bei zwei offenen KI-Verläufen.

170 allgemeine Tests, Blöcke, Kontakte, Rampen, Ausrollen, Lava, 66 Eisfahrten, Streckenkontrolle sowie terrain-check, terrain-holdout, wall-check, bump-check und bump-control bestanden. Nach ./Build.ps1 stimmen Paket 1.24.0, Dateiversion 1.24.0.0 und Start-hier.txt überein. Beide GP-Kurzläufe mit zwei Browsern bestanden in der Windows-EXE mit SHA256 FC32851A09AF710326766884B49EE2FDE82771E84A1466B1FCA1D82A6B518095.

### Rückstoß an Plankenfugen und Rang an Streckenkreuzungen

Vergleich mit `node tests/kart95-gp-cups.mjs` und `--mirror`. gp-road-cups-pre-landing.json gegen gp-road-cups.json und gp-road-cups-mirror.json unter out/kart95-snes. Die Zusammenfassungen für beide Richtungen sind identisch. Acht von 19 Versuchen bestehen jetzt den Vergleich der Runden, Ränge, Spielerzeiten und Ergebnisse, vorher fünf. Elf bleiben offen. Die isolierte Wertung besteht weiterhin in allen 19 Fällen.

In Ghost Valley 2 erfolgt der Kartkontakt in den Versuchen 2 bis 4 bei Schritt 73 im kurzen Sprung über eine Fuge. Die ROM setzt den Schlupf in Schritt 76 auf 1709. Die Simulation setzte ihn bereits in Schritt 75 auf 1821. Die Differenz von 112 entspricht der Körperdrehung eines Schritts. Die vertikale Bewegung des kurzen Sprungs sperrt jetzt die Berechnung des Rückstoßwinkels bis zur Landung. Der neue Test vergleicht Höhe, Sperrzeit, Schlupf und beide Geschwindigkeitskomponenten in den Schritten 73 bis 82. Alle vier Versuche auf dem Kurs stimmen bei den Positionen aller Fahrer über die gesamte Messfahrt überein.

In Evening Isles 2 wechselte die Projektion auf die Fahrlinie den Streckenast. In Zone 8 wurde dem Menschen Sektor −30 zugeordnet und in Schritt 470 Platz vier statt drei gegeben. Im Grand Prix wird die Zone nun für alle Fahrer vom vorigen Sektor aus weitergezählt. Die Startlinie zählt Runden weiterhin separat. Der Test vergleicht die acht Ränge und den Impuls des Spielers von Schritt 469 bis 510. Die späteren Rangabweichungen beginnen in den Versuchen 2 und 3 bei 1839, in Versuch 4 bei 1050.

| Strecke und Versuch | Erster Positionsfehler vorher / nachher | Mittel in Kartenpixeln | Maximum in Kartenpixeln |
| --- | --- | --- | --- |
| Ghost Valley 2, 2 und 3 | 82 / keiner | 493,80 / 0 | 1005,51 / 0 |
| Ghost Valley 2, 4 | 82 / keiner | 472,51 / 0 | 1005,51 / 0 |
| Evening Isles 2, 2 | 509 / 2095 | 463,26 / 385,54 | 997,40 / 986,73 |
| Evening Isles 2, 3 | 509 / 2095 | 452,90 / 383,18 | 965,64 / 1020,71 |
| Evening Isles 2, 4 | 509 / 1026 | 503,16 / 416,34 | 1158,87 / 1058,52 |

170 Tests sowie gp-blocks, contacts, ramps, gp-coast und lava bestanden. gp-road behält alle 19 Wertungen und zwei offene KI-Verläufe in beiden Richtungen. Der gesonderte gp-laps-Bericht ist mit und ohne die beiden Änderungen bytegleich. Pfad, Spiegelung und Uhr bestehen je zehn Fälle. Bei freien Eingaben bleiben zwei von zehn Fällen im vierten Rennen abweichend. Windows-Build mit ./Build.ps1, Paket und Anleitung 1.24.0, EXE 1.24.0.0 SHA256 73EA4FB7310347E3C2BE716F09BAE747EB27977C8617699B181FB8C4E07F125A. Beide GP-Kurzläufe mit zwei lokalen Browsern bestanden.

### Panzer über Bodenwellen und Kontakte an der Wasserkante

`node tests/kart95-gp-cups.mjs` und `--mirror` vergleichen die zusätzlichen Serien mit gp-road-cups-pre-skip.json als Vorzustand. Die Berichte gp-road-cups.json und gp-road-cups-mirror.json unter out/kart95-snes sind inhaltlich identisch. 13 von 19 freien Fahrten bestehen jetzt die Runden-, Zeit- und Rangprüfung, vorher acht. Classic besteht acht von zehn, Horizons fünf von neun. Der Gesamttest bleibt bei Choco Island 2 und Evening Isles 2 rot.

| Strecke und Versuch | Schritte | Erster Positionsfehler vorher / nachher | Mittel in Kartenpixeln | Maximum in Kartenpixeln |
| --- | ---: | --- | --- | --- |
| Choco Island 1, 0 | 5798 | 3959 / keiner | 75,65 / 0 | 707,17 / 0 |
| Sparkle Oasis 2, 0 | 11303 | 4399 / keiner | 311,51 / 0 | 1076,60 / 0 |
| Sparkle Oasis 2, 1 bis 3 | je 11916 | 3689 / keiner | 358,05 / 0 | 1150,67 / 0 |

In Classic traf ein abgelegter Gegnerpanzer schon beim Absinken von Höhe 1060 auf 1023. Die Kollisionsprüfung verwendet jetzt die Eingangshöhe. Der Treffer in Schritt 3959 hält die eingehende Lenkung, den Schlupf und die Neigung fest. Die Drehung beginnt erst nach der Landung. Beim nächsten Aufsetzen während der Drehung beträgt die Kraft für einen Schritt −15,5 statt −55,5. Der Test prüft die Bewegung in den Schritten 3958 bis 3991.

In Horizons wird bei einem Kartkontakt am Rampenanfang der Impuls vor der Aufteilung in Horizontal- und Vertikalgeschwindigkeit berechnet. Beim Abprallen vom Ufer und anschließendem Sprung über das Wasser wird der letzte gespeicherte Schub einmal verbraucht. Die letzte Lenkrichtung bleibt beim Eintauchen erhalten, der Schlupf beim erneuten Abheben. Zusätzliche Vergleiche von Vektor, Tempo, Kraft, Schlupf und Höhe in den Fenstern 3680–3690, 4394–4400, 6125–6136 und 10870–10877. Die drei Wiederholungen mit gleichartigen Eingaben sind keine unabhängigen Streckenproben.

Die 170 allgemeinen Tests und die Prüfungen water, release, courses, traps, ice, gp-blocks, contacts, ramps, gp-coast, lava, terrain-check, terrain-holdout, wall-check, bump-check und bump-control bestanden. gp-road behält alle 19 Wertungen und die zwei offenen Gegnerverläufe in beiden Richtungen. Windows-Build mit ./Build.ps1, Paket und Anleitung 1.24.0, EXE 1.24.0.0 SHA256 8C1326691463684B68E99DD49D2ED9ED4AA17229863BBAC08299BB9771360486. Beide GP-Kurzläufe mit zwei lokalen Browsern bestanden.

### Choco Island 2 und Evening Isles 2 im 50-cc-GP

Für die Zusatzaufzeichnung den Horizons-Aufruf von build/kart95-snes.py mit --gp-coast-fast --gp-road-check --cup-index 2 --gp-cup-probe und --patch wiederholen. Die Dateien gp-road-cup2-probe-horizons-1 bis -4 einschließlich der jeweiligen -pan.json ergänzen die regulären Cup-Daten. tests/kart95-gp-cups.mjs verwendet den Zufallszustand vor dem Kameraschwenk und prüft den Zustand am Start. Die Übergabe aus dem vorigen frei gefahrenen Rennen ist damit noch nicht belegt.

Nach der Korrektur der Hindernisprojektion stimmen auf Choco Island 2 im zweiten Versuch alle 9.637 Schritte einschließlich der Gegner. Der mittlere Positionsfehler fällt von 516,10 auf 0 Kartenpixel. Im ersten Versuch weicht Gegner 6 ab Schritt 455 ab, der Spieler ab 3.553 statt 1.123. Auf Evening Isles 2 berücksichtigt die Simulation den verkürzten Neustart, die getrennten Sprunganker der Fische, die geteilte Zielzelle und den ersten Schritt nach dem Rutschen. Bei vier Versuchen stimmen jeweils 2.800 Schritte aller vier Fische in Position, Höhe und horizontaler Geschwindigkeit. Die erste Positionsabweichung des Spielers verschiebt sich von 745, 2.095, 2.095 und 1.026 auf 3.680, 5.598, 4.899 und 2.890. Im dritten Versuch steigt der maximale Abstand von 1.020,71 auf 1.078,60 Kartenpixel, obwohl der Mittelwert sinkt.

gp-cups steigt von 13 auf 14 von 19 vollständigen Runden- und Rangvergleichen. Normal und Mirror liefern dieselben Berichte. Alle 19 isolierten Wertungen bestehen. gp-road behält 19 von 19 Wertungsvergleichen und zwei abweichende Gegnerverläufe. Beide Gesamtprüfungen bleiben offen. 170 allgemeine Tests und gp-blocks, contacts, ramps, gp-coast und lava bestanden. Build.ps1 erzeugte Version 1.24.0.0, SHA256 FBB9CC626B2A6C7CD9338594C083F52A525628F19680FFC30305B4585DDEC9F1. Beide lokalen Zwei-Browser-Kurztests der EXE bestanden.

### GP-Regressionsvergleich über 38 Versuche

Die fünf offenen Wertungsfälle aus dem vorigen Abschnitt stimmen nun überein. Bei Pflanzen bestimmt die vorherige Sortierung das letzte Objekt. Dessen aktuelle Projektion steuert die Gegnerentscheidung. Auf Choco Island 2 stimmt damit auch Versuch 1 ab Schritt 453 bis zum Ziel. Auf Evening Isles 2 bleibt beim Fischkontakt die Karosserieneigung erhalten. Sie bestimmt die Drehrichtung unabhängig vom Ablenkwinkel. Ein Treffer während einer Drehung ohne Münzen verwendet die zuvor gespeicherte Lenkrichtung. Nördlich des Kartenrands liest die Gegnerlogik die Entfernung über vorzeichenlose Viertelpixel. Außerhalb der Karte setzt sich das Tiefwasser fort.

| Evening Isles 2 | Erster Positionsfehler vorher | Mittlerer Fehler vorher in Kartenpixeln | Maximum vorher | Mittel und Maximum jetzt | Erste abweichende Gegnerposition jetzt |
| --- | ---: | ---: | ---: | ---: | --- |
| 1 | 3680 | 287,26 | 927,18 | 0 | keine |
| 2 | 5598 | 149,41 | 688,34 | 0 | 10424, Gegner 7 |
| 3 | 4899 | 231,26 | 1078,60 | 0 | keine |
| 4 | 2890 | 273,57 | 780,93 | 0 | 10391, Gegner 7 |

Versuch 3 prüft auch die Münze während der Drehung bei Schritt 4853. Versuch 2 enthält den erneuten Kontakt ab 10245. Die Kontrolle der vier Fische und des Münzstands umfasst nun alle 41.647 Schritte. Die Aufzeichnung gibt den Startzustand des Kameraschwenks vor.

Mit node tests/kart95-gp-cups.mjs und node tests/kart95-gp-road.mjs jeweils ohne und mit --mirror reproduzierbar. Die JSON-Berichte beider Richtungen sind paarweise identisch. 184.430 und 153.226 Schritte ohne Positionsfehler des Spielers. Zeiten, Runden und Rangfolgen bestehen in 19 plus 19 Versuchen. In gp-cups werden Punkte und Folgeaufstellungen separat mit vorgegebenen Ergebnissen geprüft. In gp-road bleiben die strengen Gegnerprüfungen rot. Erste Positionsfehler bei 4748 und 9036. In gp-cups weichen außer den zwei oben genannten Fällen auch die Positionen von Gegner 7 auf Koopa Beach 1 ab Schritt 4295 ab. Diese Versuche dienen als Regressionstests. Sie belegen weder eine unabhängige KI-Quote noch alle Klassen und Modi.

170 allgemeine Tests und gp-blocks, contacts, ramps, gp-coast und lava bestanden. Build.ps1 erzeugte 1.24.0.0 passend zu 1.24.0, SHA256 7205F41C2B880F37A4A5108C41AFCA2EFD48C550D8879B90B87633AA4B3A7690. GP-Kurztests der EXE mit zwei lokalen Browsern bestanden in Classic und Horizons.

### N03 – Zwölf Fahrer an der Abmeldefrist

Vor der Korrektur belegte der ausgeschiedene Fahrer in der ersten Meldung nach 15 Sekunden weiterhin einen Platz, etwa Rang 11 auf dem ersten Classic-Kurs. Erst der nächste Simulationsschritt löschte ihn. Alle vier Prüfungen schlugen fehl. Der Spielraum nimmt jetzt einen aktiven Fahrer beim Fristablauf oder bei ausdrücklicher Aufgabe sofort aus der Rangliste. Die verbleibenden Plätze rücken bei Bedarf in derselben Meldung nach. Abgeschlossene Läufe behalten ihre Wertung.

Der Test mit kontrollierter Uhr trennt die beiden Führenden nach dem Start. Einer kehrt nach 14.994 ms zurück. Der zweite kehrt erst nach dem Ablauf bei 15.000 ms zurück und sendet erneut Gas, Sprung und Item. Der Test prüft die Position während der Unterbrechung, den ersten Stand bei Ablauf, die Rangfolge, den Ausschluss trotz neuer Eingaben und eine einzige Ergebnisübergabe mit zwölf Teilnehmern und genau einem ausgeschiedenen Fahrer. Beide Richtungen der Kurse 0 und 24 bestanden. Insgesamt bestanden 174 allgemeine Tests und gp-blocks, contacts, ramps, gp-coast und lava.

~~~powershell
node --test --test-name-pattern "disconnect deadline" tests/kart95-network.test.mjs
$env:KART_DEADLINE='1'
node --test tests/kart95-grid-runtime.mjs
Remove-Item Env:KART_DEADLINE
~~~

Die zweite Prüfung verbindet zwölf Spieler und einen Zuschauer mit der Windows-Version. Zwei Spielverbindungen schließen ab Schritt 100. Eine kehrt nach mindestens 480 Simulationsschritten zurück, die andere nach der Meldung über die Aufgabe. Die Party-Verbindungen bleiben bestehen. Die Nachrichten werden als SHA-256 pro Revision mit der Zuschauerverbindung verglichen. Fehlende Nachrichten während der tatsächlichen Trennung bis zur ersten neuen Zustellung sind ausgenommen.

| Kurs | Mirror | Revisionen | Übereinstimmende Vergleiche | Zielzeiten | Aufgaben |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | aus | 597 | 6735 | 11 | 1 |
| 0 | an | 649 | 7356 | 11 | 1 |
| 24 | aus | 701 | 7981 | 11 | 1 |
| 24 | an | 699 | 7962 | 11 | 1 |

30.034 Vergleiche ohne Abweichung. Lokale Protokolle unter out/k95-expire-*.log. Die vier Läufe wurden getrennt über --test-name-pattern gestartet. Ein Rechner mit lokalen WebSockets, keine Messung über getrennte Geräte.

Build.ps1 erzeugte 1.24.0.0. Während der Browser-Kurztests wurde die gemeinsame Runtime durch einen weiteren Build ersetzt. Für die vier obigen Rennen war der Stand vor und nach den Tests SHA256 E3D34F8B007A762A4AEEC4217D0BCFAEC2253E40D66FE30F8437283CC116C289, Dateiversion 1.24.0.0, Paket und Start-hier.txt 1.24.0.

### R08 und N03 – Aufgabe zwischen Cup-Läufen

Im Zwölferfeld erschien ein ausgeschiedener Fahrer beim nächsten Countdown erneut als Zwölfter. Die Startplatznummer bleibt für die Aufstellung reserviert. Sein Rennrang bleibt nun durchgehend leer. Außerdem prüft der Spielraum nach der Pause erneut, ob noch ein menschlicher Fahrer am Cup teilnimmt. Wenn alle ausgeschieden sind, beendet er den Cup mit der bereits berechneten Tabelle. Eine vorübergehend getrennte Verbindung innerhalb der Rückkehrfrist zählt weiter.

Vor der Änderung schlugen vier Tests in [kart95-cup.test.mjs](../tests/kart95-cup.test.mjs) fehl. In beiden Paketen war der erste falsche Rang im zweiten Lauf sichtbar. Nach dem Ausstieg der letzten zwei Spieler in der Pause startete in beiden Paketen Lauf zwei mit zehn Bots. Jetzt bestehen beide Fünf-Lauf-Serien und die zwei Abbruchfälle einschließlich genau einer Ergebnisübergabe. Die zehn Bots behalten ihre Plätze in der Ergebnisliste. Die beiden menschlichen Teilnehmer sind als ausgeschieden gemeldet. Die zuvor vergebenen Punkte und Siege bleiben gespeichert.

Die 176 allgemeinen Tests und die fünf Prüfungen gp-blocks, contacts, ramps, gp-coast und lava bestanden. [kart95-cup-grid.mjs](../tests/kart95-cup-grid.mjs) bestand mit 18 Tests einschließlich aller acht Cups in beiden Richtungen. In den 16 vollständigen Serien wurden 890.424 Zustände der simulierten Clients mit der Zuschaueransicht verglichen.

Die Windows-Prüfung mit node --test tests/kart95-cup-exit-runtime.mjs nutzt zwei lokale Party-Spieler, zehn Bots und einen Zuschauer. Die Menschen geben kein Gas und verlassen nach dem Zeitlimit des ersten Laufs über die Party-Verbindung nacheinander den Raum. Der Zuschauer erhält das Endergebnis noch in Runde eins. Die gesamte Cup-Tabelle ist vor und nach den beiden Abmeldungen identisch. Classic Kurs 0 normal schloss mit Revision 2819 und einem bzw. zwei Punkten für die beiden ausgeschiedenen Fahrer ab. Horizons Kurs 24 in Mirror schloss mit Revision 3224 und zwei bzw. einem Punkt ab. Die Läufe wurden mit --test-name-pattern getrennt ausgeführt. Lokale Protokolle unter out/k95-exit-0.log und out/k95-exit-24.log.

Build.ps1 erzeugte die EXE 1.24.0.0, Paket und Anleitung 1.24.0. SHA256 027B09CD989E5D8A161ED1A29FA5C686D6030EAB253FDE69842AF2AA09852A34 blieb vor und nach den Windows-Tests gleich. Die beiden GP-Kurztests mit zwei Browsern bestanden ebenfalls.

### R06 – 44 vollständige GP-Vergleichsfahrten bei 50 cc

Die fünf offenen Gegnerverläufe der 38er-Serie stimmen nun überein. Nach der gewerteten Zieldurchfahrt bleibt Zone null bis zum Verlassen der geteilten Zelle erhalten. Bei einer weiteren Durchfahrt während des Ausrollens folgt die KI dem Raster. Das korrigiert die ersten Abweichungen ab 9036 auf dem dritten Horizons-Kurs der Alternativserie und ab 10424 bzw. 10391 auf Evening Isles 2. Beim zweiten Bildausschnitt für einen gegnerischen Wurf schätzt die Simulation anhand der sichtbaren Objekte, ob die letzte Lenk- und Beschleunigungsabfrage noch stattfindet. Koopa Beach 1 hatte ab 4295 einen Positionsfehler, Mario Circuit 1 ab 4748 mit maximal 0,618 Kartenpixeln. In beiden Fällen beträgt er jetzt null.

Eine zusätzliche Serie mit anderen Gasgrenzen entstand mit build/kart95-snes.py und der USA-ROM über --gp-coast-fast --gp-road-alt. Vor der Abstimmung bestanden die ersten drei Läufe. Im vierten wich die erste KI-Abfrage bei 3874 ab, die erste Gegnerposition bei 3876 und das Spielerkart bei 4225. Die beiden zusätzlichen Bildintervalle bei 3874 und 3923 entstehen in einer Drehung mit zwei gegnerischen Objekten und einer wechselnden Gruppe von Schlossblöcken. Die Schätzung berücksichtigt auch die projizierte Größe der hinteren Objekte. Ohne diese Unterscheidung entstand ein falsches Zusatzintervall in der bisherigen Classic-Serie bei 4068. Nach der Korrektur blieb ein Spielerfehler ab 9198. Beim Anstoß an den Schlossblock in Schritt 9188 blieb eine Bananendrehung aktiv. Jetzt ersetzt der Rückstoß diese Drehung. Die Kraft in Schritt 9196 beträgt wie in der ROM −85 statt −8. Der Test prüft den gesamten Kontakt von 9187 bis 9200 inklusive beider Geschwindigkeitskomponenten, Kraft, Lenkeinschlag, Schlupf, Neigung und Sperrdauer.

| Aufruf ab Projektwurzel, jeweils zusätzlich mit --mirror | Versuche | Simulationsschritte je Richtung |
| --- | ---: | ---: |
| node tests/kart95-gp-road.mjs | 19 | 153226 |
| node tests/kart95-gp-cups.mjs | 19 | 184430 |
| node tests/kart95-gp-road.mjs --classic-alt | 6 | 47362 |

Die Berichte unter out/kart95-snes/gp-road- mit den Endungen report, cups und alt-classic-report stimmen mit den jeweiligen Mirror-Berichten überein. Alle 44 Versuche bestehen über 385.018 Schritte pro Richtung. Keine Abweichung bei den Positionen des Spielers und aller sieben Gegner auf der 1/256-Kartenpixel-Skala, bei Fahrstil, Kraft und Lenkziel der KI, Rang, Rundendurchgängen und den geprüften Zeiten. Die Zusatzserie zählt nach der Anpassung als Regression. Die 19 Versuche von gp-cups beginnen weiterhin mit der jeweiligen ROM-Startaufstellung.

**Offene Kontrollfälle.** Die Schätzung der Bildintervalle ist keine zyklengenaue SNES-Emulation. Bei node tests/kart95-gp-queue.mjs mit --free und jeweils --queue-verify, --crowd-verify und --load-verify stimmen alle 18 Spielerpositionen über die jeweiligen Fenster, aber 5, 3 und 3 Gegnerverläufe weichen weiterhin ab. In vier Fällen ändert sich auch mindestens ein Rang. Die sechs weiteren Fahrten mit --free und --reserve, --reserve2 oder --validation zeigen in fünf Fällen abweichende KI-Positionen und in vier Fällen abweichende Spielerpositionen. Die drei Befehle liefern trotz dieser Unterschiede Exitcode null. Maßgeblich sind die Felder first in den Berichten. Eine allgemeine KI-Quote lässt sich aus den abgestimmten Fahrten nicht ableiten.

Die 176 allgemeinen Tests, gp-blocks, contacts, ramps, gp-coast und lava bestanden. Build.ps1 erzeugte 1.24.0.0, Paket und Anleitung 1.24.0. Beide lokalen GP-Kurztests mit zwei Browsern bestanden mit der EXE SHA256 F889E8544D55A7DDA41E68D5F3292182E0F419082EE5E66A17E67A0C7E64A2ED.

### R06 – Bildrand und Wandkontakt über Lava

Der fünfte Wiederholungsindex der Classic-Serie auf Bowser Castle 1 dient als Startzustand. Die Abzweigungen variieren ab Schritt 2740 die Tasten und vergleichen bis einschließlich 2889. Bei zwei und sechs Schritten Linkslenken kam die erste KI-Abweichung in Schritt 2828, bei zwei Schritten Rechtslenken in 2821. Die Abschätzung unterscheidet nun ein zusätzliches Bildintervall vor der Auswahl der Abfragereihenfolge von einer Unterbrechung während der Abfrage. Dafür werden die Mittelpunkte der Geschosse im 256 Pixel breiten Bild, die Anzahl projizierter Objekte vor dem Beschneiden und die Sichtbarkeit der Schlossblöcke berücksichtigt. In Schritt 2824 liegt die horizontale Koordinate eines Geschosses bei −256 statt −257 in der Basisfahrt. Der Unterschied ist ein Hinweis auf die Last der Anzeige. Die Abschätzung ersetzt keine Messung der exakten Prozessortakte.

Alle sechs Läufe mit --load-verify --free bestehen. Der Test prüft jetzt zusätzlich Fahrstil, Kraft und Lenkziel für alle sieben Gegner in den 150 Schritten nach der Verzweigung. Bei --load-check --free verbessert sich die Zahl der vollständig übereinstimmenden Varianten von drei auf vier. right und tight weichen ab 2853 bzw. 2845 bei Gegnerpositionen und später im Rang ab.

**Neue Stichprobe.** Nach der ersten Änderung zwölf weitere Eingabefolgen mit je 1, 3, 5, 7, 9 oder 11 Schritten nach links und rechts. Die unveränderte USA-ROM mit build/kart95-snes.py und --gp-coast-fast --gp-road-check --gp-load-check --gp-odd-turns ausführen. Voraussetzung sind die bisherigen gp-road-check-classic-Aufzeichnungen. Anschließend node tests/kart95-gp-queue.mjs --load-odd --free ausführen. Beim ersten Durchlauf bestanden sieben von zwölf Fällen. Durch weitere Anpassung an diesen Befund gilt die Serie jetzt als Regressionstest.

In BR11 sinkt das Kart in eine Wand und verlässt sie seitlich über der Lava. Vor der Korrektur behielt es in Schritt 2849 den Vektor (168, −671). Die ROM verwendet bereits (84, −630). Die erste Positionsabweichung entstand bei 2850, das Maximum betrug 11,8266 Kartenpixel. Jetzt beginnt die Dämpfung in der Luft und läuft während des Absturzes weiter. Die Abweichung ist null. Der Test vergleicht beide Komponenten für alle zwölf Varianten von 2847 bis 2857. Bei BR3 verhinderte die Berücksichtigung eines nur teilweise sichtbaren Blocks einen fehlenden KI-Schritt. Alle zwölf Spielerpositionen und Rangverläufe stimmen nun über das Testfenster. Die gemeinsame Prüfung bleibt wegen der Gegnerpositionen in BL9, BL11 und BR1 rot. Erste Abweichungen bei 2815, 2845 und 2842.

Insgesamt stimmen die Spielerpositionen aller 48 kurzen Varianten der Gruppen queue, crowd und load. 21 haben noch Unterschiede bei Gegnerpositionen, davon drei auch beim Rang. Die Varianten teilen sich die Anfahrt und sind keine unabhängige Stichprobe für die Gesamtquote. Alle 44 vollständigen GP-Fahrten bestehen weiterhin in Normal und Mirror. 176 allgemeine Tests, gp-blocks, contacts, ramps, gp-coast und lava bestanden. Build.ps1 erzeugte Version 1.24.0.0, Paket und Anleitung 1.24.0, SHA256 162C7390AB7746D44545992FDB074B460016EAB91E572A63FD505AA338F9A3DA. Die lokalen GP-Kurztests der Windows-Version mit zwei Browsern bestanden in beiden Paketen.

## R06 – Abzweigungen bis zum Ziel in Bowser Castle 1

Classic, 50 cc, GP. Zwei bekannte Fahrten (Lauf 4 und 5) und drei Varianten mit abweichender Reihenfolge aus den kurzen Kontrollen. Nach dem kurzen Abschnitt steuert der ROM-Regler aus dem aktuellen Zustand weiter. Die Simulation erhält die aufgezeichneten Eingaben bis zum Zieleinlauf der ROM. Die beiden unveränderten Kontrollen reproduzieren auch über diese Aufteilung sämtliche Eingaben, Frames, Durchfahrten und Zielränge der früheren ROM-Aufzeichnungen. Beide bestehen in Normal und Mirror. Die drei Varianten scheitern in beiden Richtungen mit denselben Werten.

| Variante | Erste KI-Abweichung | Erste Rangabweichung im Feld | Erster eigener Positionsfehler | Eigener Abstand im Mittel / maximal in Kartenpixeln | Eigene abgeschlossene Runden bei ROM-Ziel |
| --- | ---: | ---: | ---: | ---: | ---: |
| load-right | 2853 | 2880 | 4028 | 299,90 / 1013,38 | 2 |
| load-tight | 2845 | 2882 | 4656 | 184,87 / 785,38 | 2 |
| crowd-BR6 | 5053 | 5209 | 5415 | 240,73 / 1115,19 | 3 |

Die ersten beiden Varianten treffen die zweite Durchfahrt bei 3511 bzw. 3667 exakt. Bei der dritten liegt die dritte Durchfahrt bei 5577 statt 5490. Die Positionsfehler entstehen bei identischen Eingaben über bereits unterschiedliche Fahrlinien. Die eigene Position weicht jeweils vor der ersten abweichenden eigenen Rundenzeit ab. Der jeweils achte Platz zum Ende der Eingabefolge ist kein Endergebnis. Ein isolierter Fehler des Rundenzählers ist damit nicht belegt.

Nur zur Ursachenprüfung übernimmt --diagnostic-irq im kurzen Fenster den gemessenen Zeitpunkt der Unterbrechung der Gegnersteuerung. Damit besteht load-tight bis zum Ziel in allen geprüften Größen einschließlich Rang 3. Bei load-right und crowd-BR6 verschiebt sich der erste eigene Positionsfehler auf 5635 und 6607. Keine Anrechnung auf die Abnahme.

Zur Wiederholung mit vorhandenen gp-road-check-classic-Aufzeichnungen und den zugehörigen Kurztests den ROM-Recorder build/kart95-snes.py mit USA-ROM und folgenden Optionen aufrufen.

```
--gp-coast-fast --gp-road-check --cup-index 0 --gp-load-check --gp-branch-finish base,right,tight
--gp-coast-fast --gp-road-check --cup-index 0 --gp-crowd-check --gp-branch-finish base,BR6
```

Danach node tests/kart95-gp-branch-finish.mjs ohne Zusatz, mit --mirror und separat mit --diagnostic-irq starten. Die Tests schreiben alle fünf Fälle vor dem ersten Abbruch nach out/kart95-snes/branch-finish.json, branch-finish-mirror.json und diagnostic-finish.json. Die drei Aufrufe melden derzeit Fehler. Der bisherige Test node tests/kart95-gp-queue.mjs --load-verify besteht weiterhin.

## R06 – Sichtwechsel im Dreher

Die Lastschätzung in race.mjs merkt sich beim Dreher den Wechsel der Blockgruppe zwischen beiden Ansichten, auch wenn ein Feuerball verschwindet. Bei einer vollständig unterbrochenen kurzen Spur wird nur der zuerst bearbeitete Gegner aktualisiert. Der Zeitpunkt ergibt sich aus der Projektion, Nähe und Scanphase. Diese Schätzung bildet keine CPU-Zyklen nach.

Classic 50 cc, Bowser Castle 1. Gleiche Eingaben wie oben. Für die zusätzlichen langen Fahrten den Recorder nochmals mit --gp-coast-fast --gp-road-check --cup-index 0 --gp-load-check --gp-odd-turns --gp-branch-finish BL11,BR1 starten. Danach node tests/kart95-gp-branch-finish.mjs und nochmals mit --mirror ausführen. --swap grenzt auf die drei Fälle der Tabelle ein. Die beiden neuen Langläufe wurden nach der Änderung erzeugt. Ihre Kurzabschnitte dienten bereits zur Abstimmung. Vorherwerte der beiden neuen Läufe mit abgeschaltetem Sichtwechsel im selben Testprozess ermittelt.

| Fall | Erste KI-Abweichung vorher → jetzt | Erster eigener Ortsfehler vorher → jetzt | Mittel / Maximum vorher → jetzt in Pixeln | Runden bei ROM-Ziel vorher → jetzt |
| --- | --- | --- | --- | --- |
| load-tight | 2845 → keine | 4656 → keine | 184,87 / 785,38 → 0 / 0 | 2 → 5 |
| load-BL11 | 2845 → keine | 4811 → keine | 232,53 / 1191,65 → 0 / 0 | 3 → 5 |
| load-BR1 | 2842 → 6868 | 3480 → 6869 | 392,06 / 1170,01 → 128,54 / 848,37 | 2 → 3 |

Normal und Mirror liefern dieselben Ergebnisse. Die ersten beiden Varianten treffen alle Durchfahrten und Ränge einschließlich Platz 3 und 2. Bei BR1 wechselt die eigene Geschwindigkeit in Schritt 6868 bereits von (−293,661) auf (0,726), während die ROM noch (−293,661) liefert. Gleichzeitig weicht die Position des dritten Gegners trotz gleicher Geschwindigkeitsregister ab. Die Ursache bleibt offen. Beide Testumfänge melden Fehler. Im gesamten Langtest bestehen vier von sieben Läufen einschließlich der beiden Basiskontrollen. load-right und crowd-BR6 bleiben ebenfalls offen.

48 Kurzvarianten mit --free ergeben 48 identische eigene Fahrlinien, 30 statt 27 identische Gegnerfelder und 46 statt 45 identische Rangfolgen. Alle 44 bisherigen GP-Versuche bestehen in Normal und Mirror. 176 allgemeine Tests und fünf Zusatzläufe bestanden. Build.ps1 erzeugte die geprüfte Runtime 1.24.0 mit passender Start-hier.txt. EXE-SHA256 9BEFD6C176F1947BAD53A8733E4B3646D834B097BEF806B03EF0FDA113159F10. Die GP-Browsertests über die EXE bestanden für Classic und Horizons mit 130 und 128 ROM-Stichproben.

## R06 – Münzloser Treffer und Plattfahren über Lava

Classic, Bowser Castle 1, 50 cc. load-BR1 ist ein Regressionstest. Bei Schritt 6833 beginnt die Erholung von einer Banane gleichzeitig mit einem Karttreffer ohne Münzen. Der Treffer hat Vorrang. Die vollen 28 Schritte der Erholung bleiben erhalten. Während der gesperrten Fahrt dreht der bisherige Lenkeinschlag das Kart weiter. Der Vektor wechselt erst in Schritt 6869 von (−293, 661) zu (−22, 726). Allein damit verschiebt sich der erste eigene Positionsfehler von 6869 auf 9334.

In Schritt 9291 wird das Kart während des Flugs plattgefahren. Die Höhe fiel in der ROM von 1056 auf 0 bis Schritt 9296, während sie in LANcade bei 1056 blieb. Nun laufen Fall und Flachzustand gleichzeitig. Beim Transport über Lava wird das Kart ab 9334 zusätzlich zur eigenen Bewegung zuerst horizontal und dann vertikal versetzt. Die Kamera berücksichtigt die verzögerte Position. In Schritt 9363 erreichen beide Höhen 1152, in Schritt 9372 wieder 0. Die Bergung entfernt den Rest der Geschwindigkeit und kostet wie beim normalen Absetzen zwei Münzen. Die genaue Abbuchung ist in dieser Aufzeichnung nur indirekt durch die spätere Höchstgeschwindigkeit geprüft. Die Darstellung von Lakitu während der überlagerten Animation ist noch nicht bildlich abgeglichen.

| Messgröße | Vorher | Jetzt und ROM |
| --- | --- | --- |
| Erster Ortsfehler Gegner / Mensch | 6868 / 6869 | keiner |
| Mittlerer / maximaler Abstand in Kartenpixeln | 128,54 / 848,37 | 0 / 0 |
| Eigene Durchfahrten | 1734, 3655, 5816 | 1734, 3655, 5816, 7912, 9857 |
| Platz am Referenzende | 8, noch im Rennen | 5, im Ziel |

node tests/kart95-gp-branch-finish.mjs --swap besteht auch mit --mirror. Die Zusatzprüfungen vergleichen in 6833 bis 6870 den Vektor, die Ausrichtung, den Lenkeinschlag und die Neigung sowie in 9291 bis 9490 den Vektor, die Ausrichtung und die Höhe. Der vollständige Langtest meldet in beiden Richtungen fünf von sieben Fahrten ohne Abweichung. load-right und crowd-BR6 bleiben offen.

Die 44 GP-Versuche in Normal und Mirror, 176 allgemeine Tests und fünf Zusatzläufe wurden wiederholt. Build.ps1 erstellte Version 1.24.0 mit passender Start-hier.txt. EXE-SHA256 49FB38984B18EF6FF14504BD35FA1482D06C24A659B5C8E619D908B7319BDE22. GP-Browsertests über die Runtime bestanden für Classic und Horizons mit 128 und 130 ROM-Stichproben.

## W08 – Lakitu über dem plattgefahrenen Kart

Classic GP, Bowser Castle 1, 50 cc, Variante load-BR1. Vorher fehlte Lakitu beim Plattfahren über Lava vollständig. Die Simulation führte den Transport getrennt von der normalen Bergung aus, die Ansicht zeichnete nur im normalen Fall die Wolke. Während der Überlagerung folgt Lakitu jetzt der Höhe der flachen Fahrerpose. Beim Abflug bleibt die zuletzt erreichte Höhe als Ausgangspunkt erhalten.

Der ROM-Recorder erfasst für die Schritte 9291 bis 9450 die weißen Bildpunkte in Spalte 127 des oberen Fahrfensters. Die längste zusammenhängende Linie von mindestens acht Pixeln dient als Messung der Angelschnur. In allen 118 auswertbaren Schritten stimmt deren unteres Ende mit der berechneten Spriteposition überein. Das ist eine Messung zur Abstimmung. Für die [14 Bildpaare](../out/kart95-snes/pairs/gp-hoist.html) wurde zusätzlich das gerenderte Browserbild geprüft. In neun Paaren war die Schnur sichtbar, in fünf nicht. Die größte Abweichung ihres Endes nach Skalierung auf 112 Zeilen betrug 0,763 Zeilen. Die Toleranz von einer Zeile berücksichtigt die Rundung auf ganze Ausgabepixel und den unterschiedlich hohen Bildausschnitt. Beispiel mit [Renn-HUD bei Schritt 9364](../out/kart95-snes/pairs/classic-gp-hoist-9364-hud.png).

Der HUD-Vergleich meldet 14 identische Uhren und sechs identische auswertbare Platzierungsfelder. In allen 14 Bildern zeigt das Itemfeld einen Pilz statt einer Münze. In vier Bildern weichen Pixel im Bereich des Münzzählers ab. Die HUD-Abnahme bleibt offen. Der Linienvergleich belegt weder vollständige Bildgleichheit noch das Verhalten in Horizons.

Zur Wiederholung den Recorder build/kart95-snes.py mit der USA-ROM und --gp-coast-fast --gp-road-check --cup-index 0 --gp-load-check --gp-odd-turns --gp-branch-finish BR1 --gp-branch-pictures starten. Dann node tests/kart95-pairs.mjs --gp-hoist ausführen. Die Messdaten liegen unter out/kart95-snes/pairs/gp-hoist.json. Die drei Langfahrten mit --swap bestehen in Normal und Mirror. Die 64 bisherigen Bergungsbilder, 176 allgemeinen Tests und fünf Zusatzläufe wurden geprüft. Build.ps1 erstellte die Runtime 1.24.0 mit passender Start-hier.txt. EXE-SHA256 1549EC3B929972D523DEDAF3C6AE661B8F42CF713A974836F241B0B7AE9415FE. Die GP-Tests über die EXE bestanden mit 128 Classic- und 130 Horizons-Stichproben.

## I01–I02 und V04 – GP-Roulette und Münzen

Im ersten Cup verwenden Burgblöcke und die Fischschwärme im GP denselben Zufallsstrom wie die Itemfelder. Die Ziehung für die Originalauswahl erfolgt jetzt nach deren Aktualisierung. In den acht Classic-Fahrten der Hauptserie waren drei Ziehungen falsch. Die erste Abweichung lag in Lauf 3 bei Schritt 337. Im Lauf 5 ergab der vorherige Wert 27905 mit Index 1 einen Pilz, der richtige Wert 65335 mit Index 23 ergibt die Münze. In Evening Isles 1 der alternativen Horizons-Serie war in Schritt 391 der Index 8 statt 24 aktiv. Die Reihenfolge wurde auch für den gemeinsamen Fischschwarm korrigiert.

| Reihe | Fälle | Ergebnis je Richtung |
| --- | ---: | --- |
| Classic Hauptserie | 8 | 8 bestanden, vorher 5 |
| Classic alternative Eingaben | 6 | 6 bestanden |
| Horizons Hauptserie | 5 | 5 bestanden |
| Horizons alternative Eingaben | 6 | 6 bestanden, vor der Fischkorrektur 5 |

Die sechs alternativen Classic-Ziehungen dienten als Kontrolle der Burgkorrektur. Die betroffene Horizons-Fahrt wurde zur Abstimmung verwendet. Der Test vergleicht Phase, ausgewähltes Item, Timer, gepuffertes HUD-Symbol und Münzzahl über 111925 Classic- und 88663 Horizons-Schritte jeweils in Normal und Mirror. Die 25 Fahrten sind Teil der bekannten GP-Serie. Sie enthalten jeweils eine Ziehung ohne anschließenden Tastendruck zur Verwendung. Weitere Itemfolgen, alle Ranggruppen und die Arena sind damit nicht abgenommen.

Korrektur zum früheren Bericht über load-BR1. Der direkt ausgelesene Münzzähler bei $0E00 fällt erst im Schritt 9492 von zwei auf null. LANcade hatte die Kosten bereits in 9374 abgezogen. Die Abbuchung wartet jetzt bis nach dem Ende des Plattfahrens. Die ROM-Werte von 9200 bis 9857 stimmen überein. In den [14 Bildpaaren](../out/kart95-snes/pairs/gp-hoist.html) bestehen die Vergleiche der vollständig deckenden HUD-Pixel von Uhr, Itemfeld und Münzen jetzt jeweils 14-mal, vorher 14-, 0- und 10-mal. Die Platzierungsanzeige stimmte an allen sechs auswertbaren Stellen. [Bild nach dem Absetzen](../out/kart95-snes/pairs/classic-gp-hoist-9380-hud.png).

Zur Wiederholung den ROM-Recorder mit --gp-coast-fast --gp-panel-audit --cup-index 0 und je einmal --gp-road-check und --gp-road-alt für beide Pakete ausführen. Anschließend node tests/kart95-gp-road.mjs mit --panels classic, --panels classic --classic-alt und --panels horizons jeweils ohne und mit --mirror ausführen. Für die Münzwerte die Aufnahme mit --gp-branch-pictures erneuern und node tests/kart95-gp-branch-finish.mjs --swap sowie node tests/kart95-pairs.mjs --gp-hoist verwenden.

Alle 44 bisherigen GP-Versuche bestanden in Normal und Mirror, ebenso 176 allgemeine Tests und fünf Zusatzläufe. load-right und crowd-BR6 aus der separaten Serie bleiben offen. Build.ps1 erstellte die Runtime 1.24.0 mit passender Start-hier.txt. EXE-SHA256 76888366779B6184BF234982E740EB35F54370216014FAB0C3D7E407A92C5969. Die GP-Tests über die EXE bestanden mit 131 Classic- und 129 Horizons-Stichproben.

## I01–I02 – Wiederholte Itemeinsätze im GP

`build/kart95-snes.py` mit `--gp-coast-fast --gp-road-check --gp-panel-audit --gp-repeat-items --cup-index 0` für die USA-ROM und separat mit Horizons-Patch ausführen. Für den frühen Stopp zusätzlich `--gp-road-alt` setzen. `node tests/kart95-gp-repeat.mjs` und derselbe Lauf mit `--mirror` schreiben die Berichte unter `out/kart95-snes/gp-repeat-report*.json`. Mirror spiegelt die Eingaben und prüft gegen die zurückgespiegelten Koordinaten. Es ist keine zweite unabhängige ROM-Fahrt.

Vier Abstimmungsfahrten mit zusammen 18 Einsätzen. Die GP-Gegner berücksichtigen beim Ausweichen die Platzierung des Werfers und beim Treffer den Bewegungsvektor des Panzers. Zwei wiederverwendbare Objektplätze erhalten ihre Subpixel. Der rote Panzer richtet sich bei einer positiven Winkeldifferenz von genau 2048 direkt aus. Alle acht ausgewählten Flugabschnitte stimmen in Position, Höhe und Geschwindigkeitskomponenten überein. Das gilt auch für die Höhe des ausweichenden Karts in Horizons von Schritt 944 bis 980.

| Fahrt | Erste KI-Abweichung vorher → jetzt | Eigene mittlere Positionsabweichung vorher → jetzt in Kartenpixeln | Eigener Rang jetzt / ROM |
|---|---|---|---|
| Classic automatisch | 5548 → keine | 0 → 0 | 2 / 2 |
| Classic früh | 788 → 1847 | 297,27 → 297,27 | 8 / 3 |
| Horizons automatisch | 945 → 4902 | 290,53 → 70,02 | 6 / 2 |
| Horizons früh | 1042 → 6359 | 28,04 → 0 | 1 / 1 |

Beim ersten Durchlauf war neutrales A auch für Bananen als Vorwärtswurf belegt. Der Test nutzt dafür jetzt die Ablagetaste. Die Differenzen umfassen somit auch die Eingabekorrektur. Classic automatisch besteht vollständig. Horizons früh weicht erstmals um 5/256 Kartenpixel bei der KI ab. In Classic früh ändert sich vor dem ersten Rangfehler die KI-Linie, in Horizons automatisch zuerst die eigene Position bei Schritt 4897. Beide Ergebnisse bleiben offen. Eine abweichende Platzierung bei abweichender Fahrt allein belegt keinen Fehler im Zähler.

Die bisherigen 44 GP-Fahrten bestehen in beiden Richtungen, ebenso die drei Kontrollfahrten mit `--swap`. 176 allgemeine Tests, fünf ergänzende Prüfungen und 100 Projektilfahrten bestehen. Die Windows-Runtime 1.24.0 wurde für beide Pakete mit synchronisiertem GP-Feld getestet.

## Stern während eines laufenden Drifts

Beim automatischen Horizons-Lauf beginnt der Stern in Schritt 4893 bei einem Schlupfwinkel von −2631 und einer Neigung von −6624 in den internen Winkeleinheiten. Die bisherige Sperre der Schlupfberechnung hielt beide Werte fest. Die Traktionsauswahl in $80:A408 und der Übergang in $80:AAFA beenden das Rutschen zuerst. Anschließend sinken die Beträge anfangs um 160 und 224 pro Schritt. Der kleine Restwinkel von −71 bleibt erhalten.

`node tests/kart95-gp-repeat.mjs` und der Durchlauf mit `--mirror` prüfen für die 512 Schritte ab Aktivierung Schlupf, Neigung, Lenkeinschlag und beide Geschwindigkeitskomponenten. Alle fünf Größen stimmen in beiden Richtungen überein. Im vollständigen Rennen sinkt die mittlere Abweichung der eigenen Position von 70,02 auf 0 Kartenpixel, das Maximum von 619,56 auf 0. Der Fahrer erreicht wie in der ROM Platz 2 statt 6. Alle acht Endplätze stimmen nun in drei der vier Fahrten.

Ein zusätzlich geprüfter neunter Flugabschnitt zeigt die nächste Abweichung in Schritt 6770. Der grüne Panzer trifft in der ROM das siebte Kart und übernimmt dessen Vektor (584, −359). In der Simulation weicht der Fahrer aus. Seine Position weicht ab Schritt 6771 ab. Der Gesamttest bleibt rot. Eine pauschal verkürzte Ausweichzeit würde den korrekten Sprung über den roten Panzer in Schritt 2194 verhindern. Die beiden Ereignisse müssen getrennt erklärt werden.

Die Gegenprobe mit `LANCADE_KART95_PACKS=app/kart95-packs` und `node tests/kart95-star.mjs` ergibt 94 Arena-Läufe mit 57.198 Schritten ohne Unterschiede. Die 176 allgemeinen Tests, fünf ergänzenden Prüfungen sowie die bisherigen 44 GP-Fahrten in beiden Richtungen bestehen. Die neu gebaute EXE 1.24.0 besteht den synchronisierten GP-Test in Classic und Horizons.

## Eigentreffer, Ausweichen und Wechsel zur Karte

Die vier ursprünglichen GP-Fahrten mit wiederholtem Itemeinsatz bestehen jetzt in Normal und Mirror. Die 18 Einsätze umfassen elf ausdrücklich geprüfte Flug- und Ablageabschnitte. Im Classic-Lauf mit frühem Stopp sinken Mittel und Maximum der eigenen Positionsabweichung von 297,27 und 1108,82 Kartenpixeln auf null. Die Platzierung verbessert sich von 8 auf den Referenzwert 3. Im automatischen Horizons-Lauf entfällt der KI-Fehler ab Schritt 6771.

- $81:9A76 liest die Platzierung des Werfers über X, die Fahrerkennung des Ziels über Y. Bei identischer Zeitphase 3 springen die Gegner daher unterschiedlich. In Horizons werden die Höhe und beide Geschwindigkeitskomponenten um Schritt 2194 und 6770 geprüft. Die Registerdiagnose verwendete eine separate, nur im Speicher instrumentierte Kopie. Alle Ergebnisvergleiche verwenden die regulären Referenzfahrten.
- Der eigene grüne Panzer trifft in Classic bei Schritt 1844. Der Dreher startet mit der eingehenden Neigung 6880 und verwendet den GP-Zähler. Schlupf, Neigung und Lenkung stimmen bis einschließlich Schritt 1962.
- Der rote Panzer trifft während der Startbewegung in Schritt 3244 die Wand. Der frei werdende Platz enthält nach dem letzten gedämpften Schritt die Restwerte 175 und 63. Die Banane ab 4351 und die kreisende KI-Waffe ab 5398 übernehmen die verbliebenen Koordinatenanteile bzw. den Winkel. Bei Schritt 5823 liefert die letzte Rückansicht den Rückstoß (317, −885) statt (−318, −885).
- Die Zeit bis zur Unterbrechung der KI-Berechnung beim Wechsel zur Karte wird anhand der projizierten Objekte geschätzt. Die Diagnose mit einer separaten Kopie des Emulatorzustands beobachtet in Schritt 6357 bei frühem Stopp $80:B05A, bei coast $80:B085 und bei right $80:805E. Die ersten drei Varianten sind Abstimmungsfälle.

### Kontrollfahrten

Für Horizons mit frühem Stopp die obigen Aufzeichnungsparameter um jeweils einen Schalter ergänzen. Die Eingaben unterscheiden sich ab Schritt 6320. Anschließend `node tests/kart95-gp-repeat.mjs` und `node tests/kart95-gp-repeat.mjs --mirror` ausführen. Die Berichte werden auch bei einem Fehler vollständig geschrieben.

| Schalter | Eingabe ab 6320 | Ergebnis in beiden Richtungen |
|---|---|---|
| `--gp-repeat-coast` | 6 Schritte links ohne Gas | nach Abstimmung exakt |
| `--gp-repeat-right` | 3 Schritte rechts mit Gas | nach Abstimmung exakt |
| `--gp-repeat-straight` | 5 Schritte geradeaus mit Gas | Kontrollfahrt exakt |
| `--gp-repeat-lift` | 3 Schritte links ohne Gas | Kontrollfahrt abweichend |

In allen acht Läufen stimmen die eigene Fahrlinie und die Itemanzeigen mit den ROM-Aufzeichnungen überein. Sieben bestehen vollständig. In lift weicht der KI-Stil ab 6357 ab, die KI-Position ab 6359, die Platzierung ab 6799 und ein Rundenzähler ab 6945. Der Spieler erreicht dadurch Rang 2 statt 3. Die Unterbrechung bei $80:A36D erlaubt noch die Stiländerung. Ohne die Schätzung besteht lift, aber early und coast scheitern dann. Das Gesamtergebnis bleibt offen. Identische Eingaben vor der Abzweigung zählen nur einmal.

Die 44 bisherigen GP-Vergleiche, drei Abzweigungen mit `--swap` jeweils in beiden Richtungen, 176 allgemeine Tests, fünf weitere Rennprüfungen, 94 Arena-Sternläufe und 100 Projektilfahrten bestehen. Die getestete Windows-Runtime 1.25.0 besteht den synchronisierten GP-Test in Classic und Horizons. Der Test öffnet die vollständigen Spieloptionen über das Zahnrad der kompakten Lobby.

## R06 – Kurztests beim Wechsel der Rückansicht

Die Schätzung für die verfügbare KI-Rechenzeit berücksichtigt jetzt, ob ein Kart am Bildrand angeschnitten ist. Dazu werden die zuletzt gespeicherte Bildschirmspalte und die Größe des Karts herangezogen. Das ist eine empirische Näherung. Die Simulation erhält weder Interrupt-Zeitpunkte noch Zustände aus den Aufzeichnungen.

Der zuvor abweichende vollständige Horizons-Lauf lift endet jetzt auf Platz 3 wie in der Referenz. Die Abweichungen ab Schritt 6357 bei KI-Stil, Position, Platz und Rundenzähler entfallen. `node tests/kart95-gp-repeat.mjs` besteht mit und ohne `--mirror` in allen acht Fahrten. Die zur Korrektur benutzte Fahrt lift ist damit ein Regressionstest.

### Reproduktion der kurzen Kontrollfahrten

Für die Horizons-Fahrt mit frühem Stopp die Aufzeichnung mit `--gp-coast-fast --gp-road-alt --gp-panel-audit --gp-repeat-items --gp-map-scan --cup-index 0` und dem separaten Patch ausführen. Für die zweite und dritte Serie zusätzlich jeweils `--gp-map-validation` bzw. `--gp-map-holdout` setzen. Pro Serie wird derselbe Zustand aus dem regulären Rennen bei Schritt 6320 wiederhergestellt. Eine separate Emulatorinstanz ermittelt die Adresse der Unterbrechung für Schritt 6357. Der Hauptlauf bleibt unverändert. `node tests/kart95-gp-map-scan.mjs` wertet die erste Serie aus. Die Schalter `--validation` und `--holdout` wählen die beiden weiteren Serien. Alle Tests auch mit `--mirror` ausführen.

Je Serie gibt es eine unveränderte Fahrt sowie zwölf Längen für jede von drei Eingaben. Links ohne Gas, geradeaus mit Gas und rechts mit Gas ersetzen jeweils ein bis zwölf Eingabeschritte. Der Test spielt den gemeinsamen Vorlauf ab dem Start nach und prüft das Feld unmittelbar vor der Abzweigung und in den folgenden 50 Schritten. Alle acht Positionen und Plätze sowie die sieben KI-Stile müssen exakt passen.

| Beginn der Eingabe | Vorher | Jetzt | Einordnung |
|---|---|---|---|
| 6320 | 28/37 | 33/37 | Abstimmung |
| 6324 | 26/37 | 28/37 | bei Ausarbeitung der Näherung eingesehen |
| 6328 | nicht erhoben | 29/37 | unabhängige Kontrolle einschließlich gemeinsamer Basis |

Nach Abzug der zweimal wiederholten Basisfahrt bestehen 88 von 109 Eingabefolgen. In der unabhängigen Kontrolle bestehen 28 von 36 neuen Eingaben. 21 Fahrten zeigen Positionsabweichungen bei der KI, davon 18 auch beim Fahrstil. Keine Rangabweichung innerhalb dieses kurzen Fensters. Vier Varianten enthalten ein zusätzliches Anzeigebild im ROM-Lauf. Normal und Mirror liefern identische Prüfberichte. Die Kurztests bleiben rot. Die Stichprobe beschreibt eine einzelne Situation und ergibt keinen Gesamtwert für KI oder Wertung.

Die bisherigen 44 GP-Vergleichsrennen und die drei Läufe mit `--swap` bestehen in Normal und Mirror. 176 allgemeine Tests, fünf weitere Rennprüfungen, 100 Projektil- und 94 Sternfahrten bestehen. Windows-Runtime 1.25.0 wurde mit zwei lokalen Clients in beiden Paketen geprüft.

## N02 und N03 – Wiederbeitritt mit gefülltem Sendepuffer

Beim Verbinden sendet der Server zuerst die Begrüßung und danach denselben Spielstand an die Fahrer und die Zuschauer. Ab 65.536 ausstehenden Bytes wurde auch beim Wiederbeitritt der erste Spielstand übersprungen. Während der Cup-Pause fehlt die regelmäßige Übertragung. Dadurch konnte bis zum nächsten Start die gesamte Zwischenwertung fehlen.

Der Server stellt den ersten Stand für die gerade verbundene Person jetzt unabhängig von der Puffergröße direkt hinter die Begrüßung. Der Grenzwert für weitere Aktualisierungen im Rennen gilt unverändert. Ein weiterer langsamer Empfänger bekommt durch den Beitritt keine zusätzliche laufende Aktualisierung.

`node --test tests/kart95-network.test.mjs tests/kart95-cup.test.mjs` prüft mit gesteuerter Uhr und simulierten Verbindungen den Pufferstand direkt nach der Begrüßung. Die Cup-Proben für Classic und gespiegeltes Horizons scheiterten vor der Änderung beide im Rennen bei 65.536 Bytes und in einer getrennten Wiederholung beide während der Pause bei 70.000 Bytes. Jetzt bestehen beide Fünfer-Cups mit zwölf Plätzen. Die Zwischenwertung, der Rundenzustand und sämtliche Fahrerdaten stimmen mit der Zuschaueransicht überein. Beim Sprung, bei der Bergung, mit aktivem Stern und nach der Ziellinie wird die erste Nachricht ebenfalls bei gefülltem Puffer geprüft. Alle 34 Netzwerk- und Cup-Tests bestehen. Der erzwungene Pufferstand ist eine Simulation.

## N01 und N02 – Bergung eines plattgefahrenen Karts

In der Classic-Kontrollfahrt load-BR1 über Lava teilten sich der empfangene Spielstand und die Vorhersage den inneren Zustand der Bergung. Bei Schritt 9297 stieg dessen Zähler in der empfangenen Nachricht allein durch die Abfragen bei 30 Hz von 0 auf 12. Dadurch konnten nachfolgende Bilder je nach Bildrate zu früh den nächsten Abschnitt von Lakitus Bewegung anzeigen. Die Vorhersage kopiert den Zustand der Bergung vor jedem Weiterschalten. Das gilt auch für das zusätzliche Zwischenbild bei gebrochenen Simulationsschritten.

`node tests/kart95-gp-branch-finish.mjs --swap` und zusätzlich `--mirror` prüfen in dieser Fahrt je 75 bestätigte Zustände während der Bergung. Der Test rundet den Spielstand wie der Server und berechnet aus ihm Bilder für 30, 60 und 144 Hz. Nach 100 ms stimmen die vorhergesagten Posen bei allen drei Bildraten überein. Die empfangenen Bergungsdaten bleiben unverändert. Die Position und die Höhe nach den sechs vorhergesagten Schritten entsprechen in allen 150 Proben der jeweiligen ROM-Referenz einschließlich Spiegelung. Die drei vollständigen Fahrten der Serie stimmen weiter bei Positionen, Runden und Zielreihenfolge überein.

### Windows-Prüfung des Wiederbeitritts

`node --test tests/kart95-cup-exit-runtime.mjs` startete die gebaute LANcade.exe 1.25.0.0 mit Classic cd80db86 und Horizons 590679e5. Die beiden lokalen Fahrer, zehn Bots und ein Zuschauer fuhren auf dem Classic-Startkurs und dem gespiegelten Horizons-Startkurs in der 150-cc-Klasse. Während der Pause nach dem ersten Rennen trennte der Gast die Spielverbindung und trat neu bei. Seine Kennung, alle zwölf Kartzustände und die Zwischenwertung blieben erhalten. Gast, Host und Zuschauer meldeten dieselbe Revision und denselben vollständigen Spielstand. Nach dem Austritt beider Menschen blieb die Wertung erhalten, ohne ein weiteres Rennen zu starten. Beide Prüfungen bestanden, zuletzt bei Revision 2820 und 3237. Die echte WebSocket-Verbindung auf dem lokalen Rechner simuliert keine langsame Übertragung. Die Puffergrenzen prüft der gesonderte Raumtest.

### Windows-Prüfung der Bergung

Nach der Änderung an der Vorhersage wurde die EXE mit `./Build.ps1` neu erstellt. Dateiversion 1.25.0.0, Paketversion und Start-hier.txt 1.25.0. SHA-256 der getesteten EXE `CB3DC89FDE8348C4C61527728BD295665CC018CD897931289B4FD1CA1570C36B`. Der Browsertest `node tests/kart95-browser.cjs runtime/LANcade.exe` mit KART_CONTACT, KART_SYNC und KART_SYNC_LIFT jeweils auf 1 sowie KART_WORLD auf classic und horizons prüft den Absturz nach Randblockbruch. Bei drei Gruppen verzögerter und doppelter Zustände je Rennen stimmen 189 gepaarte Revisionen in Classic und 152 in Horizons überein. Beide Browser zeigen die Bergung und fahren nach der Freigabe mit Schutzzeit weiter. Die gleichzeitige Plattfahrt über Lava wird separat mit dem oben beschriebenen ROM-Replay geprüft.

## V04 – Durchgehende Rennuhr bei zwei Fahrern im Grand Prix

Mit `build/kart95-snes.py --gp-pictures` je Paket die oberen 64 × 11 Pixel der ersten 80 Simulationsschritte für beide Starts aufzeichnen. Nach `node tests/kart95-clock.mjs` vergleicht `tests/kart95-clock-hud.py` die Ziffern mit der Ausgabe von displayTime am gleichen Schritt vor dem Ziel. Die Ausschnitte der bisherigen Bildpaare stimmen bytegenau mit der neuen Reihe überein.

| Paket | Start | Abweichende Bilder von 80 | Größter Rückstand der ROM-Anzeige |
| --- | --- | ---: | ---: |
| Classic | gerade | 4 | 0,04 s |
| Classic | Rechtskurve | 2 | 0,04 s |
| Horizons | gerade | 11 | 0,06 s |
| Horizons | Rechtskurve | 23 | 0,13 s |

Alle vier Starts weichen bei exakter Anzeigeprüfung ab. Die bisherigen drei Unterschiede in der Bildauswahl erfassen nur einen Teil davon. Der größte Unterschied liegt bei Schritt 38 in Horizons nach mehreren wiederholten Videointervallen. Der Test begrenzt weitere Verschlechterungen, er bestätigt keine vollständige Übereinstimmung. Diese Messung prüft die Anzeige und sagt nichts über die Ergebniswertung aus.

## R04 und N04 – Fotofinish mit zwölf Fahrern auf Choco Island 2

`node --test tests/kart95-network.test.mjs` besteht mit 29 Tests. Der neue Fall für Kurs 11 wurde durch Suche unter den Einzelrennen gefunden und ist ein Regressionstest der LAN-Erweiterung. Ein Rennen über eine Runde mit zwölf simulierten Verbindungen und Eingaben über das Raumprotokoll, ohne direkte Positionsvorgaben. Der Raum empfängt auch alte Eingaben und verwirft diese. Ein Sternfahrer und der erste Zieleinläufer verbinden sich erneut.

Bei Schritt 1564 erreichen p10 und p4 beide 25.962,4 ms. Der größere Streckenfortschritt von p10 (1216,9242 gegenüber 1216,6201) entscheidet Platz drei vor Platz vier. Beide Verbindungen werden nacheinander getrennt und mit 70.000 Bytes Sendestau wieder aufgenommen. Für den vollständigen Zustandsvergleich gilt jeweils derselbe bestätigte Schritt beim Trennen und Wiederverbinden. Seit dem letzten regulären Paket können bereits weitere Schritte der Ranganimation verstrichen sein. Rang, Zielzeit und Zwischenzeiten bleiben bis zum Ende fest. p8 erreicht die Linie bis zum Ablauf der Nachfrist nicht und bleibt auf Platz zwölf. Die einmalige Ergebnisübermittlung enthält die Reihenfolge aller zwölf Fahrer. Der Fall prüft die LAN-Regel und ist kein ROM-Beleg für zwölf Teilnehmer. Eine wiederholbare zeitgleiche Zieleinfahrt in Horizons und ein Test auf getrennten Rechnern stehen aus.

## R04 und N03 – Fotofinish in Horizons

`node --test tests/kart95-network.test.mjs` besteht mit 37 Tests. Unter den 120 Suchläufen (20 Horizons-Kurse, Normal und Mirror, 50, 150 und 200 cc) gab es die folgenden Zielpaare mit höchstens einem Schritt Abstand. Die acht Fälle sind Regressionstests. Je Kurs und Klasse sind die beiden Ausrichtungen in der Tabelle zusammengefasst.

| Kurs | Klasse | Fahrer in Zielreihenfolge | Plätze | Zeiten in ms |
| --- | --- | --- | --- | --- |
| Frigid Mine 1 | 50 cc | p0, p4 | 8, 9 | 25.879,4 und 25.879,4 |
| Alpine Pass 1 | 150 cc | p4, p7 | 5, 6 | 24.949,8 und 24.949,8 |
| Frigid Mine 1 | 200 cc | p5, p6 | 6, 7 | 21.281,2 und 21.297,8 |
| Sparkle Oasis 3 | 150 cc | p11, p0 | 8, 9 | 37.333,4 und 37.350,0 |

Bei den zeitgleichen Paaren liegt das erste Kart weiter auf der Strecke. Beide Fahrer verbinden sich nach der Zieldurchfahrt erneut mit jeweils 70.000 Bytes Sendestau. Bei allen acht Läufen bleiben Zeiten, Plätze und Splits bis zur einmaligen Übergabe an die Session erhalten. Alle zwölf Karts kommen innerhalb der Frist an. Diese zwölf Fahrer verwenden simulierte Verbindungen mit dem echten Raumprotokoll. Die Prüfung umfasst keine getrennten LAN-Rechner.

## R04 und N01 – Gespiegelte Eingaben auf allen Rennstrecken

PowerShell im Projektverzeichnis

```powershell
$env:KART_GRID_SWEEP='1'
node --test --test-name-pattern='12-seat mirror replay' tests/kart95-network.test.mjs
```

Je Strecke ein Vergleichsfall mit zwölf Raumverbindungen, 100 cc, einer Runde und Stern als einzigem Item. Der normale Lauf zeichnet alle drei Schritte die Tasten auf. Mirror erhält dieselben Tasten mit getauschten Links- und Rechtsbits. Der Zufallsstart ist fixiert. Beide Durchgänge müssen am selben Schritt enden und für alle zwölf IDs gleiche Ränge und Zielzeiten einschließlich fehlender Zielzeiten liefern. Jeder Stand wird an den zwölf simulierten Anschlüssen mit dem Zuschauerpaket verglichen. Die Rangprüfung zählt die vorausliegenden Fahrer einzeln. Der Test prüft außerdem Rundenzeit, Bestzeit, unveränderte Zielergebnisse und genau eine Übergabe an die Session.

| Paket | Übereinstimmende Streckenpaare | Zielankünfte je Richtung | Bei Ablauf der Nachfrist noch unterwegs |
| --- | ---: | ---: | ---: |
| Classic | 20/20 | 234/240 | 6 |
| Horizons | 20/20 | 219/240 | 21 |

Bei vollständigem Zieleinlauf endet das Rennen mit dem letzten Kart. Bei fehlenden Einfahrten endet es exakt 1.200 Schritte nach dem ersten. Alle 80 Rennen bestehen auch die zusätzliche Zeitgrenzenprüfung. Node zählt mit den 40 übergeordneten Vergleichen 120 Tests. Für die Abnahme sind es 40 Streckenpaare. Die Messung belegt die Symmetrie und interne Konsistenz der LAN-Erweiterung. Sie prüft weder die KI gegen die ROM noch die Übertragung über getrennte Rechner.

## N02 und N03 – Ausstieg während der Cup-Pause

Nach einem Rennen gibt es bis zur nächsten Startaufstellung keine regelmäßigen Zustandsmeldungen. Bei 70.000 Bytes Sendestau bekam Platz 6 im Test den ersten Zwischenstand, verpasste aber den anschließenden Ausstieg von p8. Vor der Korrektur scheiterten beide Fünf-Rennen-Tests mit zwölf Plätzen in `tests/kart95-cup.test.mjs` an dieser Stelle. Der Raum reiht jetzt auch die erstmalige Aufgabe während der Pause in die Warteschlange ein. Gewöhnliche Rennmeldungen unterliegen weiterhin der Puffergrenze.

Nach der Änderung bestehen beide Tests einschließlich der bereits vergebenen Punkte, aller weiteren Startaufstellungen und der einmaligen Abschlusswertung. Eine unabhängige Kontrolle lässt drei Fahrer bis zum Zeitlimit stehen. Ein Anschluss verliert etwa zehn Sekunden vor dem Limit die Verbindung. Nach 14.999 ms ist er weiter im Cup, nach 15.000 ms erhält auch der langsame Mitspieler den aktualisierten Zwischenstand. Die Punktetabelle bleibt unverändert. Der zurückkehrende Fahrer sieht das zweite Rennen als Zuschauer mit letzter Startposition und ohne Rang. Beide Pakete bestehen diese Kontrolle.

`node --test tests/kart95-cup.test.mjs` besteht mit acht Tests. Vor Ergänzung der beiden Zeitgrenzenfälle bestanden die 185 Tests der gemeinsamen Kart-Suite sowie gp-blocks, contacts, ramps, gp-coast und lava. Sendestau und Zeitablauf werden in den Raumtests simuliert.

N04. Nach `./Build.ps1` stimmen Paket und Start-hier.txt mit Version 1.25.0 und die Dateiversion mit 1.25.0.0 überein. SHA-256 der EXE vor und nach dem Test `EA02B6CDE9F19DD51E13BDDEB920CCB01231951BD0A59AF9E81357F8C13E5899`. `node --test tests/kart95-cup-exit-runtime.mjs` startet runtime/LANcade.exe mit zwei lokalen WebSocket-Spielern, einem Zuschauer und zehn Bots. Classic (Revision 2831) und Horizons Mirror (Revision 3225) bestehen. Nach Wiederbeitritt während der Pause sehen beide Spieler und der Zuschauer denselben Zwischenstand. Beide Menschen steigen aus. Die Wertung des ersten Laufs bleibt erhalten und der Cup endet ohne zweiten Lauf. Der Windows-Test erzeugt keinen künstlichen Sendestau.

## R06 – KI-Dreher bei der Rampenlandung

Classic, Bowser Castle 1, 50 cc, load-right, Gegner mit Index 6. Nach dem Treffer bei Schritt 3054 bleibt die Drehung über die Rampe aktiv. Die Höhe sinkt von 134 in Schritt 3086 auf null bei 3087. Die Ausrichtung stimmt in beiden Versionen mit −24550 überein. Beim Aufsetzen wählte die Simulation die Schleuderbremse −56. Die ROM setzt die normale Motorregelung mit −8 ein. In Schritt 3088 ergab das vorher eine vertikale Geschwindigkeit von −699 statt −747 und in 3089 einen Positionsunterschied von 48/256 Kartenpixeln. Die KI nutzt nun beim Aufsetzen die normale Regelung und bei der nächsten Berechnung wieder die Schleuderbremse, sofern der Dreher anhält.

`node tests/kart95-gp-branch-finish.mjs --spin-landing` und derselbe Lauf mit `--mirror` prüfen das Manöver. Die Anfahrt nutzt die gemessenen Unterbrechungen der kurzen Aufnahme bis einschließlich Schritt 2889. Im Fenster 2890 bis 6809 erfolgen keine weiteren Eingriffe. Vorher scheiterte die Prüfung in 3087. Jetzt stimmen in allen 3.920 Schritten Fahrstil, Kraft und Lenkziel der sieben Gegner, die Positionen aller Fahrer, die Ränge und die Durchfahrtszähler. Der Test prüft die Höhe, Ausrichtung und beide Geschwindigkeitskomponenten des drehenden Karts zusätzlich von 3084 bis 3095.

Im längeren Diagnoselauf mit `--diagnostic-irq` verschiebt sich der erste KI-Positionsfehler von 3089 auf 6812 und die erste Abweichung beim eigenen Kart von 5635 auf 6846. Die ROM wiederholt in 6810 ein Anzeigeintervall. Für die Abnahme zählt der freie Lauf ohne gemessene Unterbrechungen. Dort bestehen in beiden Richtungen fünf von sieben Fahrten. load-right weicht bei der KI ab 2853 und beim eigenen Rang ab 3453 ab. Zum Zeitpunkt des ROM-Ziels sind erst zwei Runden abgeschlossen. Bei crowd-BR6 sind es drei Runden, mit erster KI-Abweichung in 5053 und Rangfehler ab 5209. Beide Fahrten bleiben offen.

187 Tests, die fünf Zusatzläufe gp-blocks, contacts, ramps, gp-coast und lava sowie die getrennten 44 GP-Fahrten je Richtung bestehen. Nach `./Build.ps1` Dateiversion 1.25.0.0, Paket und Start-hier.txt 1.25.0. SHA-256 der EXE vor und nach Prüfung `3E824C929C24C7ECA2871D88D96E905357C91E0B537A1501CF994CA6FCD9DF55`. Die lokalen Windows-GP-Tests mit zwei verbundenen Clients bestanden mit 128 Classic- und 131 Horizons-Stichproben.

## R04 und R06 – Bowser Castle 1 mit zwei sichtbaren Blockreihen

Classic, 50 cc. Beim freien Lauf load-right wich Gegner 6 im Schritt 2851 mit Kraft 10 und Lenkziel 20736 von −4 und 26624 ab. Die Positionsabweichung begann in 2853, die eigene in 4028. Beim ROM-Ziel 8924 waren zwei Runden abgeschlossen und das Kart lag auf Platz acht statt eins. Die ROM unterbricht bei 2851 im ersten Auftrag der KI-Gruppe bei $80:B03E. Weitere Unterbrechungen in 2853, 2857, 2859 und 2861 ändern die Gegnersteuerung. Je ein Anzeigeintervall wiederholt sich bei 2864 und 6810. Bei 6819 unterbricht $80:AD65 während des letzten Karts. Dessen Fahrtauftrag endet regulär, die Entscheidung zum Fahrstil entfällt.

Die gemeinsame Simulation schätzt die Belastung aus Vorder- und Rückansicht, Kartabstand, sichtbaren Größen, Blockrändern, Kontakt und Landung. Sie liest keine Messdaten und verwendet keine festen Rennzeitpunkte. Die Schätzung ist kein taktgenaues Modell. Jetzt stimmen in Normal und Mirror in load-right alle 8.925 Schritte bei Positionen, Rängen und Durchfahrtszählern überein. Die eigenen Runden enden in 1734, 3511, 5211, 7079 und 8924 auf Platz eins im Ziel. Sechs von sieben Langfahrten bestehen. crowd-BR6 bleibt ab 5053 bei der KI und ab 5415 beim eigenen Kart offen. Beide Gesamttests melden deshalb weiter Fehler. Die kurzen load-check und load-verify bestehen, load-odd hat bei BL9 ab 2815 eine KI-Abweichung.

### Kontrolle am Bildrand

Zur Wiederholung den Recorder mit der USA-ROM und `--gp-coast-fast --gp-road-check --cup-index 0 --gp-load-check --gp-branch-finish right --gp-branch-irq --gp-clip-check` starten. Danach `node tests/kart95-gp-branch-finish.mjs` mit und ohne `--mirror` und `node tests/kart95-gp-clip.mjs` ausführen. Die neue Aufzeichnung beginnt bei 6797 mit Gas geradeaus, Gas rechts oder Loslassen, danach Gas links. Die Simulation startet jeweils auf dem ursprünglichen Startplatz und verwendet nur die Tasten, Startreihenfolge und den Startzufall. Das Fenster umfasst 104 Schritte. Die unveränderte Lenkung und die Varianten über zwei und sechs Schritte sind Abstimmungsfälle. Die 18 übrigen Folgen über einen, drei, vier, fünf, sieben oder acht Schritte dienen als Kontrolle. Alle teilen die Anfahrt.

| Fälle pro Richtung | Vollständig exakt | Eigene Position exakt | Alle Ränge exakt |
| --- | ---: | ---: | ---: |
| Abstimmung vor Berücksichtigung der Randbreite | 1/7 | 7/7 | 4/7 |
| Abstimmung danach | 4/7 | 7/7 | 7/7 |
| Kontrolle vor und nach der Anpassung | 0/18 | 15/18 | 9/18 |

Bei allen 18 Kontrollen weichen mindestens eine KI-Entscheidung und eine Gegnerposition ab. Die Varianten mit einem geänderten Schritt weichen bei der eigenen Position ab 6847 ab. Die pauschale Lastschätzung reicht für diese Fälle noch nicht. Die Kontrolle zählt getrennt und ist kein Nachweis für 85 % KI-Genauigkeit.

187 allgemeine Tests und die fünf Zusatztests bestehen. Die getrennte GP-Serie mit 44 Fahrten und die acht Wiederholungsfahrten bestehen jeweils in Normal und Mirror. Nach `./Build.ps1` Dateiversion 1.25.0.0, Paket und Start-hier.txt 1.25.0. SHA-256 der EXE vor und nach den beiden lokalen Windows-Prüfungen `CDD105FE09D844AD690502FEF33ADF12AB339418BA03A2B151E36EE3BFA76DE2`. Classic mit 132 und Horizons mit 128 Stichproben bestanden im synchronisierten GP-Test mit zwei Clients.

## R04 und R06 – Sprung und Dreher im dichten Feld

Classic, Bowser Castle 1, 50 cc. In crowd-BR6 setzt die ROM in Schritt 5051 die Motorberechnung für Gegner 4 aus. Vor der Korrektur wechselte dessen Kraft von −4 auf 12. Der erste Positionsfehler lag in Schritt 5053, der erste Rangfehler in 5209. Ab Schritt 5415 unterschieden sich die Positionen des Spielers. Beim ROM-Ziel in 9857 waren drei Runden gezählt und Platz acht erreicht. Die ROM hatte fünf Runden und Platz fünf.

Die Simulation schätzt die Unterbrechungen bei einer geneigten Rampenauffahrt und bei einem Dreher anhand der Projektion beider Ansichten. Sie berücksichtigt insbesondere, wie viele Blöcke vollständig oder nur teilweise sichtbar sind. Aus dieser Schätzung ergeben sich die drei zusätzlichen Anzeigeintervalle in 5108, 5136 und 5138. Der Spielcode liest weder Unterbrechungsdaten noch Fahrtnamen aus der Messung.

`node tests/kart95-gp-branch-finish.mjs` besteht mit und ohne `--mirror` in allen sieben vollständigen Langfahrten. In crowd-BR6 stimmen Positionen, Ränge und Durchfahrtszähler in allen 9.858 Schritten. Die fünf Runden enden in 1734, 3498, 5490, 7753 und 9857. Der Spieler ist Fünfter. Der erweiterte Test vergleicht ab Schritt 5020 zusätzlich Fahrstil, Kraft und Lenkziel der sieben Gegner sowie den kumulierten Anzeigeversatz. Die Langfahrt ist ein Regressionstest.

187 allgemeine Tests, fünf Zusatzläufe, die 44 separaten GP-Fahrten und acht Wiederholungsfahrten pro Richtung bestehen. Die 18 kurzen Kontrollvarianten am Bildrand bleiben bei den Gegnerpositionen abweichend. Nach `./Build.ps1` Dateiversion 1.25.0.0, Paket und Start-hier.txt 1.25.0. SHA-256 der EXE vor und nach den beiden lokalen Windows-Prüfungen `62D3DD8F6A253BD91575177E06878FE1CE8D02E4E2443B1C2D7BD9FFA928D337`. Die GP-Tests mit zwei verbundenen Clients bestanden mit je 129 Stichproben in Classic und Horizons.

### Lenkvarianten ohne Gas

Recorder mit USA-ROM und `--gp-coast-fast --gp-road-check --cup-index 0 --gp-crowd-check --gp-lift-turns` ausführen. Für die zusätzliche Kontrolle `--gp-odd-turns` ergänzen. Anschließend `node tests/kart95-gp-queue.mjs --crowd-lift --free` für die geraden Längen und denselben Aufruf zusätzlich mit `--crowd-odd` für die ungeraden Längen verwenden. Beide Serien variieren die Eingabe ab 5020 für ein bis zwölf Schritte, links oder rechts ohne Gas. Sie haben eine gemeinsame Anfahrt. Die Tests bleiben rot.

| Gruppe | Exakt einschließlich Anzeigeversatz | Eigene Position exakt | Alle Ränge exakt |
| --- | ---: | ---: | ---: |
| Gerade Längen, nach Abstimmung | 7/12 | 11/12 | 9/12 |
| Ungerade Längen, unabhängige Kontrolle | 6/12 | 10/12 | 9/12 |

Die erste Fassung verschlechterte L12 bei den Gegnerpositionen. Die Eingrenzung auf geneigte Sprünge stellt die Übereinstimmung wieder her. In der Kontrolle weichen bei L9 und R3 nur Gegnerpositionen ab. Bei R5 und R7 weicht das eigene Kart erstmals in 5113 und 5192 ab. Bei R5, R9 und R11 sind auch Ränge betroffen. Die Ergebnisse reichen nicht aus, um die KI insgesamt abzunehmen.

### R04 und R05 – Wertung nach Erreichen der maximalen Rennzeit

Für beide ROMs mit `build/kart95-snes.py` und den Optionen `--clock --clock-limit` die Zeitfahrpläne für 100 cc nach 36 150 Schritten Stillstand abspielen. Die Referenzen liegen lokal unter `out/kart95-snes/clock-limit-{classic,horizons}.json`. Anschließend `node --test tests/kart95-clock-limit.mjs` ausführen.

Vor der Korrektur scheiterten alle acht Ausgangsfälle. Im Zeitfahren stoppte die Simulation nach Schritt 29 563 bei Classic bzw. 36 063 bei Horizons. Jetzt stimmen die fünf Runden und die Zieldurchfahrt in Schritt 41 402 bzw. 43 480 mit der jeweiligen ROM überein. Beide Uhren bleiben bei 9:59,99 stehen. Mirror wurde mit vertauschten Lenkeingaben geprüft. Als lokale Erweiterungsregel endet die Ghost-Aufzeichnung am Zeitlimit und es wird dann keine neue Bestzeit gespeichert.

In der Mehrspielersimulation konnte ein späterer Zieleinlauf bei gleicher gedeckelter Zeit durch größeren Streckenfortschritt gewinnen. Jetzt entscheidet zuerst der Zieleinlaufschritt. Bei kontrollierten Durchfahrten in den Schritten 36 151 bis 36 153 bleibt die Reihenfolge bis zum Ergebnis erhalten. Alle 16 Fälle bestehen, davon vier Zeitfahrten und zwölf Mehrspielerfälle mit acht oder zwölf Fahrern. Diese Platzierungstests prüfen die Simulation ohne Netzwerktransport.

### R04, R05 und N04 – spätes Ziel im Spielraum

Mit den beiden oben beschriebenen ROM-Aufzeichnungen im Projektverzeichnis ausführen.

```powershell
$env:KART_CLOCK_LIMIT='1'
node --test tests/kart95-network.test.mjs tests/kart95-clock-limit.mjs
```

Der Raumtest verwendet die Nachrichtenverarbeitung von `createGame` und virtuelle Sockets. Nur die anfängliche Wartezeit wird in Sekundenblöcken simuliert. Ab der ersten Eingabe läuft die Uhr in einzelnen Schritten. Vier Zeitfahrten inklusive Mirror und Wiederbeitritt vor der Abfahrt enden nach fünf Runden mit dem Zieleinlaufschritt der Referenz. Die Sitzungswertung erhält kein Ergebnis für das Zeitfahren.

Im Rennen warten zwölf Plätze 475 Sekunden ab Start des Countdowns. Die Steuerung nutzt nur Eingaben anhand der übertragenen Zustände. Der erste Fahrer meldet sich nach dem Ziel mit simulierter überfüllter Sendewarteschlange erneut an. Geprüft werden der Schritt der ersten sichtbaren Zielmeldung, fünf Runden, die unveränderte Zielzeit und Platzierung, die 1200 Schritte Nachfrist, die Übereinstimmung der zwölf Datenströme mit dem Zuschauerstand und die einmalige Meldung aller zwölf Plätze.

| Strecke bei 100 cc | Im Ziel vor Ende der Nachfrist je Richtung | Erster und letzter Zieleinlauf in Schritten |
| --- | ---: | ---: |
| Bowser Castle 1 | 9 | 37 513 – 38 655 |
| Sparkle Oasis 2 | 10 | 36 993 – 38 064 |
| Alpine Pass 2 | 2 | 39 192 – 39 444 |

Alle sechs Läufe bestanden. Auf Alpine Pass 2 erreichte die erste Eingabestrategie nur einen Zieleinlauf bzw. keinen im Spiegelmodus. Die Testfahrer bremsen nun vor der Kurve zur Sprungschanze und geben auf den Turbofeldern Vollgas. Die übrigen zehn Karts werden bei Ablauf der Nachfrist nach Fortschritt gewertet. Diese Eingaben steuern menschliche Plätze im Test. Die Gegnersteuerung im Spiel verwendet eigene Bewegungsroutinen. Die Ergebnisse belegen weder die KI-Quote noch die Übertragung zwischen Rechnern oder die gerenderte Rangliste.

### R05, V01 und N04 – Ergebnisliste nach dem Uhrenlimit

Die Raumtests schreiben zehn abschließende JSON-Nachrichten unter `out/kart95-snes/standings-*.json`. Für die Wiedergabe mit Playwright und Chrome die obigen Raumtests ausführen und danach in einer eigenen PowerShell starten.

```powershell
$env:KART_STANDINGS='1'
node tests/kart95-browser.cjs runtime/LANcade.exe
```

Der Browser öffnet einen Spieler und einen Zuschauer in der Windows-Version. Die gespeicherten Meldungen werden über den jeweiligen Nachrichtenhandler eingespielt. Revisionsnummern, Rundenkennung und lokale Host-ID sind an die Sitzung angepasst. Verglichen werden Rangliste, eigene Markierung, Sieger, Statistik und alle fünf Rundenzeiten. Bei jeweils zehn Ansichten bestanden alle Vergleiche. Die Bilder für Sparkle Oasis 2 liegen lokal in `out/kart95-snes/ranks-false.png` und `ranks-true.png`. Der Test ersetzt keine Übertragung dieser zehn Rennen über ein physisches LAN.

Bei gleicher Gesamtanzeige 9:59,99 ist Schritt 36 144 noch messbar, Schritt 36 145 erreicht die Sättigung. Die Rohwerte der ROM bleiben erhalten. Als bewusste Anpassung wertet die LAN-Statistik nur vollständig gemessene Runden. Sie zeigt für abgeschnittene Zeiten „Limit“. Eine Nullrunde blinkt nicht als Bestleistung. Auf Sparkle Oasis 2 erschien für Player 7 vor der Korrektur der Rest von 14,66 Sekunden als Bestzeit. Nachher gewinnt seine vollständig gefahrene Runde von 28,93 Sekunden. Die separate Grenzprüfung besteht in 17 Fällen einschließlich der beiden benachbarten Schritte. Die geprüfte Windows-Version 1.25.0 hat SHA-256 `990FE04C3F6C9CE78AF974278297D5A57B0A51FE1F195C4F11FC85C67472A9F4`.

## N01 und N02 – Münzverlust zwischen zwei Zustandsmeldungen

Der Host vermerkt den Münzverlust bei Kartkontakt und zieht die Münze vor der nächsten Bewegung ab. Die lokale Vorhersage bewegte das Kart bereits weiter, wartete beim Münzstand und beim Start der Animation aber auf eine weitere Nachricht. Die Simulation überträgt nun die beiden Phasen der Animation. Host und Vorhersage verwenden für bereits bestätigte Ereignisse dieselbe Funktion. Die Anzeige liest den alten Stand noch einen Schritt lang, wie im Original. Treffer und Aufnahmen entscheidet weiterhin der Server.

| Vollgas bei 100 cc, normal | Erster abweichender Schritt | Münzen vorher / Host | Münzen jetzt / Host | Animationszähler vorher → jetzt |
| --- | ---: | ---: | ---: | ---: |
| Classic, zwei Karts | 347 | 3 / 2 | 2 / 2 | fehlte → 48 |
| Horizons, zwei Karts | 343 | 3 / 2 | 2 / 2 | fehlte → 48 |
| Classic, acht und zwölf Karts | 33 | 3 / 2 | 2 / 2 | fehlte → 48 |
| Horizons, acht und zwölf Karts | 33 | 3 / 2 | 2 / 2 | fehlte → 48 |

Für den jeweils ersten Folgeschritt betrugen Mittel und Maximum über diese sechs Fälle vorher eine Münze, danach null. Der zugehörige HUD-Stand bleibt zunächst drei. Bei der nächsten Aktualisierung sind es zwei. Die Vorhersage darf weder den empfangenen Zustand verändern noch bei einer zweiten Anzeige desselben Schritts erneut abbuchen.

`node --test tests/kart95-prediction.test.mjs` enthält 14 neue Fälle. Pro Paket ein Zeitfahren, zwei Spieler, acht KI-Karts, zwei Menschen mit sechs oder zehn KI-Karts und zwölf Spieler. Classic normal und Horizons gespiegelt. Die simulierten Bildraten sind 30, 60 und 144 Hz. Die lokale Ansicht und die Zuschaueransicht werden vom bestätigten Zustand bis sechs Schritte danach abgetastet. Eine weitere Meldung zum selben Schritt und eine Pause bis 220 ms prüfen die Begrenzung der Vorhersage. In zwei separaten Zustandsprüfungen treffen Kart- und Panzerverlust zusammen. Die Startwerte 7 und 3 sinken auf 2 und 0. Die Tests vergleichen auch die Flugphasen der Einzelmünze und der verstreuten Münzen. Diese kombinierten Verluste sind gezielt gesetzte Eingangszustände, keine aus der ROM aufgezeichneten Treffer.
